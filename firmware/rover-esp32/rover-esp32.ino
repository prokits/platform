// Setpoint rover firmware for ESP32 (Arduino core 2.0.1 or newer, including 3.x).
//
// It speaks Setpoint Link (docs/hardware/protocol.md) over the USB cable at 115200 baud and,
// at the same time, over Bluetooth LE using the Nordic UART Service. A command may arrive on
// either; every reply goes out on both.
//
// Try it in the serial monitor before you connect the course:
//
//   H            who are you?
//   R 2          two telemetry lines a second, so you can read them
//   W 0.4 0.4    both wheels forward at 40% (they stop by themselves after half a second)
//   S            stop
//
// Wiring and settings live in config.h. The protocol itself lives in setpoint_link.h, which is
// the same file the Arduino Uno firmware uses.
//
// How it is built: loop() never waits for anything. The distance sensor and the encoders are
// timed by interrupts, Bluetooth bytes are queued, and everything else is "is it time yet?"
// checks against millis().

#include <Arduino.h>
#include "config.h"
#include "setpoint_link.h"

#if USE_BLE
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#endif

// ------------------------------------ State ------------------------------------

// Watchdog: when the last wheel command arrived, and whether the wheels were told to move.
static uint32_t lastWheelsMs = 0;
static bool watchdogArmed = false;

// Telemetry
static uint8_t telemetryHz = 0;
static uint16_t telemetryPeriodMs = 0;
static uint32_t nextTelemetryMs = 0;

// Distance sensor. The interrupt records when the echo pulse starts and how long it lasts.
enum { ECHO_IDLE = 0, ECHO_WAITING = 1, ECHO_HIGH = 2, ECHO_DONE = 3 };
static volatile uint8_t echoState = ECHO_IDLE;
static volatile uint32_t echoStartUs = 0;
static volatile uint32_t echoWidthUs = 0;
static uint32_t lastPingMs = 0;
static uint16_t rangeMm = RANGE_MAX_MM;

#if HAS_ENCODERS
static volatile int32_t encoderCount[2] = {0, 0};
static volatile int8_t encoderDirection[2] = {1, 1};
#endif

#if HAS_LINE
static const uint8_t linePins[LINE_COUNT] = LINE_PINS;
#if LINE_RAW_BRIGHT == LINE_RAW_DARK
#error "LINE_RAW_BRIGHT and LINE_RAW_DARK must be different numbers."
#endif
#endif

// ------------------------------------ Motors -----------------------------------

static void driveMotor(uint8_t pwmPin, uint8_t in1Pin, uint8_t in2Pin, int16_t command, bool invert) {
  if (invert) command = (int16_t)-command;
  uint16_t magnitude = (uint16_t)(command < 0 ? -command : command);  // 0..1000
  uint8_t pwm = 0;
  if (magnitude > 0) pwm = (uint8_t)(MOTOR_MIN_PWM + ((uint32_t)magnitude * (255 - MOTOR_MIN_PWM)) / 1000);
  digitalWrite(in1Pin, command > 0 ? HIGH : LOW);
  digitalWrite(in2Pin, command < 0 ? HIGH : LOW);
  analogWrite(pwmPin, pwm);
}

// Each side from -1000 (full reverse) to 1000 (full forward).
static void setMotors(int16_t left, int16_t right) {
#if HAS_ENCODERS
  // A single-signal encoder cannot tell forwards from backwards, so remember what was asked.
  if (left != 0) encoderDirection[0] = (int8_t)(left > 0 ? 1 : -1);
  if (right != 0) encoderDirection[1] = (int8_t)(right > 0 ? 1 : -1);
#endif
  driveMotor(PIN_LEFT_PWM, PIN_LEFT_IN1, PIN_LEFT_IN2, left, LEFT_INVERT != 0);
  driveMotor(PIN_RIGHT_PWM, PIN_RIGHT_IN1, PIN_RIGHT_IN2, right, RIGHT_INVERT != 0);
}

// ---------------------------------- Interrupts ---------------------------------
// IRAM_ATTR keeps these routines in RAM, which an ESP32 needs for anything an interrupt runs.

static void IRAM_ATTR echoInterrupt() {
  uint32_t now = micros();
  if (digitalRead(PIN_ECHO) == HIGH) {
    if (echoState == ECHO_WAITING) {
      echoStartUs = now;
      echoState = ECHO_HIGH;
    }
  } else if (echoState == ECHO_HIGH) {
    echoWidthUs = now - echoStartUs;
    echoState = ECHO_DONE;
  }
}

#if HAS_ENCODERS
static void IRAM_ATTR leftEncoderInterrupt() { encoderCount[0] += encoderDirection[0]; }
static void IRAM_ATTR rightEncoderInterrupt() { encoderCount[1] += encoderDirection[1]; }
#endif

static void beginInterrupts() {
  attachInterrupt(digitalPinToInterrupt(PIN_ECHO), echoInterrupt, CHANGE);
#if HAS_ENCODERS
  attachInterrupt(digitalPinToInterrupt(PIN_ENCODER_LEFT), leftEncoderInterrupt, CHANGE);
  attachInterrupt(digitalPinToInterrupt(PIN_ENCODER_RIGHT), rightEncoderInterrupt, CHANGE);
#endif
}

// ------------------------------- Distance sensor -------------------------------

static void serviceRange(uint32_t now) {
  if (echoState == ECHO_DONE) {
    noInterrupts();
    uint32_t width = echoWidthUs;
    echoState = ECHO_IDLE;
    interrupts();
    // Sound covers 343 m a second and the echo travels there and back,
    // so distance in mm = microseconds * 0.343 / 2.
    uint32_t mm = (width * 343UL) / 2000UL;
    rangeMm = mm > RANGE_MAX_MM ? (uint16_t)RANGE_MAX_MM : (uint16_t)mm;
  }
  if ((uint32_t)(now - lastPingMs) < RANGE_PERIOD_MS) return;
  lastPingMs = now;
  // Still waiting for the last ping means it never came back: nothing in range, or no sensor.
  if (echoState != ECHO_IDLE) rangeMm = RANGE_MAX_MM;
  // Some sensors hold the echo line high for a long time when they hear nothing. Let it finish.
  if (digitalRead(PIN_ECHO) == HIGH) return;
  noInterrupts();
  echoState = ECHO_WAITING;
  interrupts();
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
}

// ---------------------------------- Bluetooth ----------------------------------

#if USE_BLE

#define NUS_SERVICE_UUID "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
#define NUS_RX_UUID "6E400002-B5A3-F393-E0A9-E50E24DCCA9E"  // the host writes commands here
#define NUS_TX_UUID "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"  // the robot notifies replies here

#define BLE_PACKET 20         // bytes that fit in one notification on the smallest connection
#define BLE_PACKET_GAP_MS 5   // pause between notifications so the radio keeps up

static BLEServer *bleServer = nullptr;
static BLECharacteristic *bleTx = nullptr;
static volatile bool bleConnected = false;
static volatile bool bleDropped = false;
static uint32_t bleAdvertiseAtMs = 0;
static bool bleAdvertisePending = false;
static uint32_t bleLastPacketMs = 0;

// Bytes from the host, written by the Bluetooth task and read by loop(). One writer, one reader.
static uint8_t bleRx[256];
static volatile uint16_t bleRxHead = 0;
static volatile uint16_t bleRxTail = 0;

// Bytes for the host, filled and emptied by loop() only.
static uint8_t bleOut[1024];
static uint16_t bleOutHead = 0;
static uint16_t bleOutTail = 0;

class RoverServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *server) {
    (void)server;
    bleConnected = true;
  }
  void onDisconnect(BLEServer *server) {
    (void)server;
    bleConnected = false;
    bleDropped = true;
  }
};

class RoverRxCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *characteristic) {
    uint8_t *data = characteristic->getData();
    size_t length = characteristic->getLength();
    for (size_t i = 0; i < length; i++) {
      uint16_t next = (uint16_t)((bleRxHead + 1) % sizeof(bleRx));
      if (next == bleRxTail) break;  // full: the protocol will resynchronise at the next line
      bleRx[bleRxHead] = data[i];
      bleRxHead = next;
    }
  }
};

static void beginBluetooth() {
  BLEDevice::init(BLE_NAME);
  bleServer = BLEDevice::createServer();
  bleServer->setCallbacks(new RoverServerCallbacks());
  BLEService *service = bleServer->createService(NUS_SERVICE_UUID);
  bleTx = service->createCharacteristic(NUS_TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  bleTx->addDescriptor(new BLE2902());
  BLECharacteristic *rx = service->createCharacteristic(NUS_RX_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rx->setCallbacks(new RoverRxCallbacks());
  service->start();
  BLEAdvertising *advertising = BLEDevice::getAdvertising();
  advertising->addServiceUUID(NUS_SERVICE_UUID);
  advertising->setScanResponse(true);
  BLEDevice::startAdvertising();
}

static uint16_t bleOutFree() {
  return (uint16_t)((bleOutTail + sizeof(bleOut) - bleOutHead - 1) % sizeof(bleOut));
}

// Queue a whole line for Bluetooth, or none of it: half a line is worse than a missing one.
static void bleQueue(const char *data, uint8_t length) {
  if (!bleConnected || bleOutFree() < length) return;
  for (uint8_t i = 0; i < length; i++) {
    bleOut[bleOutHead] = (uint8_t)data[i];
    bleOutHead = (uint16_t)((bleOutHead + 1) % sizeof(bleOut));
  }
}

#endif  // USE_BLE

// ----------------------------------- Readings ----------------------------------

#if HAS_LINE
// 0 (dark tape) to 100 (bright floor), in hundredths.
static int32_t readLine(uint8_t index) {
  int32_t raw = analogRead(linePins[index]);
  int32_t value = ((raw - (int32_t)LINE_RAW_DARK) * 100L) / ((int32_t)LINE_RAW_BRIGHT - (int32_t)LINE_RAW_DARK);
  return value < 0 ? 0 : (value > 100 ? 100 : value);
}
#endif

static void sendTelemetry() {
  slBegin();
  slText("T ");
  slUInt(millis());
  slText(" r=");
  slFixed(rangeMm, 3);
#if HAS_ENCODERS
  noInterrupts();
  int32_t left = encoderCount[0];
  int32_t right = encoderCount[1];
  interrupts();
  slText(" e=");
  slInt(left);
  slChar(',');
  slInt(right);
#endif
#if HAS_LINE
  slText(" l=");
  for (uint8_t i = 0; i < LINE_COUNT; i++) {
    if (i > 0) slChar(',');
    slFixed(readLine(i), 2);
  }
#endif
#if HAS_BUMPER
  slText(" b=");
  slChar(digitalRead(PIN_BUMPER) == LOW ? '1' : '0');
#endif
#if HAS_BATTERY
  // Millivolts at the battery, then printed as volts with two decimals.
  uint32_t millivolts = ((uint32_t)analogRead(PIN_BATTERY) * (uint32_t)(ADC_REFERENCE_MV * BATTERY_DIVIDER)) / ADC_MAX;
  slText(" v=");
  slFixed((int32_t)(millivolts / 10), 2);
#endif
  slEnd();
}

static void sendHello() {
  slBegin();
  slText("hello link=");
  slUInt(SL_VERSION);
  slText(" name=" FIRMWARE_NAME " fw=" FIRMWARE_VERSION);
  const char *separator = " caps=";
#if HAS_ENCODERS
  slText(separator);
  slText("enc");
  separator = ",";
#endif
#if HAS_BUMPER
  slText(separator);
  slText("bump");
  separator = ",";
#endif
#if HAS_LED
  slText(separator);
  slText("led");
  separator = ",";
#endif
#if HAS_BUZZER
  slText(separator);
  slText("beep");
  separator = ",";
#endif
#if HAS_BATTERY
  slText(separator);
  slText("batt");
  separator = ",";
#endif
  (void)separator;
#if HAS_LINE
  slText(" line=");
  slUInt(LINE_COUNT);
#endif
  // Metres, from tenths of a millimetre.
  slText(" wb=");
  slFixed((int32_t)(WHEEL_BASE_MM * 10.0 + 0.5), 4);
  slText(" wr=");
  slFixed((int32_t)(WHEEL_RADIUS_MM * 10.0 + 0.5), 4);
#if HAS_ENCODERS
  slText(" tpr=");
  slFixed((int32_t)(ENCODER_TICKS_PER_REV * 100.0 + 0.5), 2);
#endif
  slText(" vmax=");
  slFixed((int32_t)MAX_SPEED_MM_S, 3);
  slText(" rmax=");
  slFixed((int32_t)RANGE_MAX_MM, 3);
  slText(" wdt=");
  slUInt(SL_WATCHDOG_MS);
  slEnd();
}

// ------------------------- What each command does (see setpoint_link.h) ---------

void slWrite(const char *data, uint8_t length) {
  Serial.write((const uint8_t *)data, length);
#if USE_BLE
  bleQueue(data, length);
#endif
}

void slOnHello() {
  setMotors(0, 0);
  watchdogArmed = false;
  sendHello();
}

void slOnWheels(int16_t left, int16_t right) {
  setMotors(left, right);
  lastWheelsMs = millis();
  watchdogArmed = (left != 0 || right != 0);
}

void slOnStop() {
  setMotors(0, 0);
  watchdogArmed = false;
}

bool slOnLed(uint16_t r, uint16_t g, uint16_t b) {
#if HAS_LED && LED_IS_RGB
  analogWrite(PIN_LED_RED, (uint8_t)(((uint32_t)r * 255) / 1000));
  analogWrite(PIN_LED_GREEN, (uint8_t)(((uint32_t)g * 255) / 1000));
  analogWrite(PIN_LED_BLUE, (uint8_t)(((uint32_t)b * 255) / 1000));
  return true;
#elif HAS_LED
  uint16_t brightest = r > g ? r : g;
  if (b > brightest) brightest = b;
  digitalWrite(PIN_LED_RED, brightest >= 500 ? HIGH : LOW);
  return true;
#else
  (void)r;
  (void)g;
  (void)b;
  return false;
#endif
}

bool slOnBeep(uint16_t hz, uint16_t ms) {
#if HAS_BUZZER
  if (hz == 0 || ms == 0) noTone(PIN_BUZZER);
  else tone(PIN_BUZZER, hz < 31 ? 31 : hz, ms);
  return true;
#else
  (void)hz;
  (void)ms;
  return false;
#endif
}

uint8_t slOnRate(uint8_t hz) {
  telemetryHz = hz;
  if (hz > 0) {
    telemetryPeriodMs = (uint16_t)(1000 / hz);
    nextTelemetryMs = millis() + telemetryPeriodMs;
  }
  return hz;
}

void slOnSample() {
  sendTelemetry();
}

void slOnZero() {
#if HAS_ENCODERS
  noInterrupts();
  encoderCount[0] = 0;
  encoderCount[1] = 0;
  interrupts();
#endif
}

// --------------------------------- setup and loop -------------------------------

void setup() {
  pinMode(PIN_LEFT_PWM, OUTPUT);
  pinMode(PIN_LEFT_IN1, OUTPUT);
  pinMode(PIN_LEFT_IN2, OUTPUT);
  pinMode(PIN_RIGHT_PWM, OUTPUT);
  pinMode(PIN_RIGHT_IN1, OUTPUT);
  pinMode(PIN_RIGHT_IN2, OUTPUT);
  setMotors(0, 0);  // before anything else: the wheels must not twitch at power-on
#if PIN_STANDBY >= 0
  pinMode(PIN_STANDBY, OUTPUT);
  digitalWrite(PIN_STANDBY, HIGH);
#endif

  pinMode(PIN_TRIG, OUTPUT);
  digitalWrite(PIN_TRIG, LOW);
  pinMode(PIN_ECHO, INPUT);
#if HAS_ENCODERS
  pinMode(PIN_ENCODER_LEFT, ENCODER_PULLUP ? INPUT_PULLUP : INPUT);
  pinMode(PIN_ENCODER_RIGHT, ENCODER_PULLUP ? INPUT_PULLUP : INPUT);
#endif
#if HAS_BUMPER
  pinMode(PIN_BUMPER, INPUT_PULLUP);
#endif
#if HAS_LED
  pinMode(PIN_LED_RED, OUTPUT);
  digitalWrite(PIN_LED_RED, LOW);
#if LED_IS_RGB
  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_LED_BLUE, OUTPUT);
  digitalWrite(PIN_LED_GREEN, LOW);
  digitalWrite(PIN_LED_BLUE, LOW);
#endif
#endif
#if HAS_BUZZER
  pinMode(PIN_BUZZER, OUTPUT);
#endif

  beginInterrupts();
  Serial.begin(115200);
#if USE_BLE
  beginBluetooth();
#endif
  sendHello();  // so a serial monitor shows who is here, and a host can tell the board restarted
}

void loop() {
  // 1. Listen, on the cable and on Bluetooth. Every byte goes to the protocol, which calls the
  //    slOn... functions above.
  while (Serial.available() > 0) slFeed((uint8_t)Serial.read());
#if USE_BLE
  while (bleRxTail != bleRxHead) {
    uint8_t received = bleRx[bleRxTail];
    bleRxTail = (uint16_t)((bleRxTail + 1) % sizeof(bleRx));
    slFeed(received);
  }
#endif

  // Read the clock after listening, so that a command which arrived just now is never "in the future".
  uint32_t now = millis();

#if USE_BLE
  if (bleDropped) {
    // The Bluetooth host went away. Stop, forget its half-sent line, and become findable again
    // a moment later (the radio needs the pause).
    bleDropped = false;
    setMotors(0, 0);
    watchdogArmed = false;
    slResetInput();
    bleOutHead = bleOutTail = 0;
    bleAdvertiseAtMs = now + 300;
    bleAdvertisePending = true;
  }
  if (bleAdvertisePending && (int32_t)(now - bleAdvertiseAtMs) >= 0) {
    bleAdvertisePending = false;
    BLEDevice::startAdvertising();
  }
  // Send waiting bytes one small packet at a time.
  if (bleConnected && bleOutTail != bleOutHead && (uint32_t)(now - bleLastPacketMs) >= BLE_PACKET_GAP_MS) {
    uint8_t packet[BLE_PACKET];
    uint8_t count = 0;
    while (count < BLE_PACKET && bleOutTail != bleOutHead) {
      packet[count++] = bleOut[bleOutTail];
      bleOutTail = (uint16_t)((bleOutTail + 1) % sizeof(bleOut));
    }
    bleTx->setValue(packet, count);
    bleTx->notify();
    bleLastPacketMs = now;
  }
#endif

  // 2. The watchdog: nobody has said "keep going" for half a second, so stop.
  if (watchdogArmed && (uint32_t)(now - lastWheelsMs) > SL_WATCHDOG_MS) {
    setMotors(0, 0);
    watchdogArmed = false;
    slEvent("watchdog");
  }

  // 3. Keep the distance sensor pinging.
  serviceRange(now);

  // 4. Report, if it is time.
  if (telemetryHz > 0 && (int32_t)(now - nextTelemetryMs) >= 0) {
    nextTelemetryMs += telemetryPeriodMs;
    if ((int32_t)(now - nextTelemetryMs) >= 0) nextTelemetryMs = now + telemetryPeriodMs;  // fell behind: start afresh
    sendTelemetry();
  }

  // 5. Give the radio and the chip's own housekeeping a millisecond. Nothing here needs to run
  //    faster than that, and on single-core ESP32s they would otherwise never get a turn.
  delay(1);
}
