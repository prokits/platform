// Setpoint rover firmware for Arduino Uno / Nano (ATmega328P).
//
// It speaks Setpoint Link (docs/hardware/protocol.md) at 115200 baud: lines of text you can read
// and type in the Arduino serial monitor. Try it before you connect the course:
//
//   H            who are you?
//   R 2          two telemetry lines a second, so you can read them
//   W 0.4 0.4    both wheels forward at 40% (they stop by themselves after half a second)
//   S            stop
//
// Wiring and settings live in config.h. The protocol itself lives in setpoint_link.h.
//
// How it is built: loop() never waits for anything. The distance sensor and the encoders are
// timed by interrupts, and everything else is "is it time yet?" checks against millis(). That is
// what lets the robot keep listening for a stop command while it is busy measuring.

#include <Arduino.h>
#include "config.h"
#include "setpoint_link.h"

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

static inline void onEchoEdge(bool high) {
  uint32_t now = micros();
  if (high) {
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
static inline void onEncoderEdge(uint8_t side) {
  encoderCount[side] += encoderDirection[side];
}
#endif

#if defined(__AVR_ATmega328P__) || defined(__AVR_ATmega328PB__) || defined(__AVR_ATmega168__)

// Uno and Nano: one "pin change" interrupt covers D0..D7, and for those pins the Arduino pin
// number is also the bit number in PIND. So the echo pin and both encoder pins share this routine.
#if PIN_ECHO < 2 || PIN_ECHO > 7
#error "On an Uno or Nano PIN_ECHO must be one of D2..D7."
#endif
#if HAS_ENCODERS && (PIN_ENCODER_LEFT < 2 || PIN_ENCODER_LEFT > 7 || PIN_ENCODER_RIGHT < 2 || PIN_ENCODER_RIGHT > 7)
#error "On an Uno or Nano the encoder pins must be among D2..D7."
#endif

static volatile uint8_t lastPortD = 0;

ISR(PCINT2_vect) {
  uint8_t now = PIND;
  uint8_t changed = (uint8_t)(now ^ lastPortD);
  lastPortD = now;
  if (changed & _BV(PIN_ECHO)) onEchoEdge((now & _BV(PIN_ECHO)) != 0);
#if HAS_ENCODERS
  if (changed & _BV(PIN_ENCODER_LEFT)) onEncoderEdge(0);
  if (changed & _BV(PIN_ENCODER_RIGHT)) onEncoderEdge(1);
#endif
}

static void beginInterrupts() {
  uint8_t mask = _BV(PIN_ECHO);
#if HAS_ENCODERS
  mask |= _BV(PIN_ENCODER_LEFT) | _BV(PIN_ENCODER_RIGHT);
#endif
  noInterrupts();
  lastPortD = PIND;
  PCMSK2 |= mask;       // which of D0..D7 may interrupt
  PCIFR |= _BV(PCIF2);  // forget anything that happened before now
  PCICR |= _BV(PCIE2);  // switch the port D pin-change interrupt on
  interrupts();
}

#else

// Any other board: every pin used here must support attachInterrupt().
static void echoInterrupt() { onEchoEdge(digitalRead(PIN_ECHO) == HIGH); }
#if HAS_ENCODERS
static void leftEncoderInterrupt() { onEncoderEdge(0); }
static void rightEncoderInterrupt() { onEncoderEdge(1); }
#endif

static void beginInterrupts() {
  attachInterrupt(digitalPinToInterrupt(PIN_ECHO), echoInterrupt, CHANGE);
#if HAS_ENCODERS
  attachInterrupt(digitalPinToInterrupt(PIN_ENCODER_LEFT), leftEncoderInterrupt, CHANGE);
  attachInterrupt(digitalPinToInterrupt(PIN_ENCODER_RIGHT), rightEncoderInterrupt, CHANGE);
#endif
}

#endif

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
  else tone(PIN_BUZZER, hz < 31 ? 31 : hz, ms);  // 31 Hz is the lowest note an Uno can play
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
  pinMode(PIN_ENCODER_LEFT, INPUT_PULLUP);
  pinMode(PIN_ENCODER_RIGHT, INPUT_PULLUP);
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
  sendHello();  // so a serial monitor shows who is here, and a host can tell the board restarted
}

void loop() {
  // 1. Listen. Every byte goes to the protocol, which calls the slOn... functions above.
  while (Serial.available() > 0) slFeed((uint8_t)Serial.read());

  // Read the clock after listening, so that a command which arrived just now is never "in the future".
  uint32_t now = millis();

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
}
