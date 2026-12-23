// Runs a rover sketch on a desktop computer, driven by a script on standard input.
//
// Build (host-tests.mjs does this for you):
//   clang++ -std=c++17 -I mock -I <copy of the sketch folder> -DSKETCH='"rover-arduino.ino"' host.cpp -o rover
//
// Script, one instruction per line:
//   >text        the host sends this line (a line ending is added)
//   x48690a      the host sends these raw bytes, in hex
//   @250         let 250 ms pass
//   echo 5831    from now on the distance sensor answers each ping with a 5831 us echo (0: no echo)
//   enc L 12     the left encoder sees 12 edges (R for the right)
//   adc 14 512   analogRead(14) now returns 512
//   pin 17 0     digital input 17 is now low
//   cost 1500    every Serial.read() takes 1500 us, to model a slow loop
//   mark 7       print "~ mark 7"
//   ?            print "~ motors=<left>,<right> led=<0|1> tone=<hz>,<ms>" (motors in thousandths)
//
// Everything the sketch prints comes out unchanged. Lines starting with "~" are from this harness.

#include "Arduino.h"

// ------------------------------ the pretend board ------------------------------

namespace host {
uint64_t clockUs = 0;
int mode[PINS];
int level[PINS];
int pwm[PINS];
int adc[PINS];
void (*handler[PINS])();
std::deque<uint8_t> serialIn;
std::string serialOut;
unsigned toneHz = 0;
unsigned long toneMs = 0;
uint32_t serialReadCostUs = 20;

struct Edge {
  uint64_t at;
  int pin;
  int value;
};
std::vector<Edge> edges;

uint8_t portD() {
  uint8_t value = 0;
  for (int pin = 0; pin < 8; pin++)
    if (level[pin]) value |= (uint8_t)(1 << pin);
  return value;
}

void setInput(int pin, int value) {
  if (level[pin] == value) return;
  level[pin] = value;
#if defined(__AVR_ATmega328P__)
  if (pin < 8 && (PCICR & _BV(PCIE2)) && (PCMSK2 & _BV(pin))) PCINT2_vect();
#else
  if (handler[pin]) handler[pin]();
#endif
}

// Move the clock forward, delivering any pin changes that fall due at exactly the right instant.
void advance(uint64_t us) {
  uint64_t end = clockUs + us;
  for (;;) {
    int next = -1;
    for (size_t i = 0; i < edges.size(); i++)
      if (edges[i].at <= end && (next < 0 || edges[i].at < edges[next].at)) next = (int)i;
    if (next < 0) break;
    Edge edge = edges[next];
    edges.erase(edges.begin() + next);
    if (edge.at > clockUs) clockUs = edge.at;
    setInput(edge.pin, edge.value);
  }
  clockUs = end;
}
}  // namespace host

uint8_t PCMSK2 = 0;
uint8_t PCIFR = 0;
uint8_t PCICR = 0;
HostSerial Serial;

uint32_t millis() { return (uint32_t)(host::clockUs / 1000); }
uint32_t micros() { return (uint32_t)host::clockUs; }
void delay(uint32_t ms) { host::advance((uint64_t)ms * 1000); }
void delayMicroseconds(uint32_t us) { host::advance(us); }
void pinMode(int pin, int value) {
  host::mode[pin] = value;
  if (value == INPUT_PULLUP) host::level[pin] = HIGH;
}
void digitalWrite(int pin, int value) {
  int before = host::level[pin];
  host::level[pin] = value ? HIGH : LOW;
  host::wrote(pin, before, host::level[pin]);
}
int digitalRead(int pin) { return host::level[pin]; }
void analogWrite(int pin, int value) { host::pwm[pin] = value; }
int analogRead(int pin) {
  host::advance(112);
  return host::adc[pin];
}
void tone(int, unsigned hz, unsigned long ms) {
  host::toneHz = hz;
  host::toneMs = ms;
}
void noTone(int) {
  host::toneHz = 0;
  host::toneMs = 0;
}
void attachInterrupt(int number, void (*routine)(), int) { host::handler[number] = routine; }
int digitalPinToInterrupt(int pin) { return pin; }
void noInterrupts() {}
void interrupts() {}
int HostSerial::available() { return (int)host::serialIn.size(); }
int HostSerial::read() {
  if (host::serialIn.empty()) return -1;
  uint8_t value = host::serialIn.front();
  host::serialIn.pop_front();
  host::advance(host::serialReadCostUs);
  return value;
}
size_t HostSerial::write(const uint8_t *data, size_t length) {
  host::serialOut.append((const char *)data, length);
  return length;
}

// ------------------------------- the real sketch -------------------------------

#include SKETCH

// ---------------------------------- the driver ----------------------------------

static uint32_t echoUs = 0;

// A real HC-SR04 raises its echo line about 450 us after the trigger pulse ends.
void host::wrote(int pin, int before, int after) {
  if (pin != PIN_TRIG || before != HIGH || after != LOW || echoUs == 0) return;
  host::edges.push_back({host::clockUs + 450, PIN_ECHO, HIGH});
  host::edges.push_back({host::clockUs + 450 + echoUs, PIN_ECHO, LOW});
}

static void flush() {
  fwrite(host::serialOut.data(), 1, host::serialOut.size(), stdout);
  host::serialOut.clear();
  fflush(stdout);
}

// Call loop() over and over until `ms` of pretend time has gone by. A sketch whose loop takes time
// (the ESP32 one yields for a millisecond) simply gets fewer turns.
static void run(uint32_t ms) {
  uint64_t end = host::clockUs + (uint64_t)ms * 1000;
  while (host::clockUs < end) {
    loop();
    host::advance(250);
  }
}

static int motor(int pwmPin, int in1, int in2) {
  return (host::level[in1] - host::level[in2]) * host::pwm[pwmPin] * 1000 / 255;
}

int main() {
  setup();
  flush();
  char text[1024];
  while (fgets(text, sizeof text, stdin)) {
    size_t length = strlen(text);
    while (length > 0 && (text[length - 1] == '\n' || text[length - 1] == '\r')) text[--length] = '\0';
    if (text[0] == '>') {
      for (size_t i = 1; i < length; i++) host::serialIn.push_back((uint8_t)text[i]);
      host::serialIn.push_back('\n');
      run(2);
    } else if (text[0] == 'x') {
      for (size_t i = 1; i + 1 < length; i += 2) {
        char pair[3] = {text[i], text[i + 1], 0};
        host::serialIn.push_back((uint8_t)strtol(pair, 0, 16));
      }
      run(2);
    } else if (text[0] == '@') {
      run((uint32_t)atoi(text + 1));
    } else if (strncmp(text, "echo ", 5) == 0) {
      echoUs = (uint32_t)atoi(text + 5);
    } else if (strncmp(text, "enc ", 4) == 0) {
#if HAS_ENCODERS
      int pin = text[4] == 'L' ? PIN_ENCODER_LEFT : PIN_ENCODER_RIGHT;
      int count = atoi(text + 6);
      for (int i = 0; i < count; i++) {
        host::setInput(pin, !host::level[pin]);
        host::advance(300);
      }
#endif
    } else if (strncmp(text, "adc ", 4) == 0) {
      int pin = 0, value = 0;
      if (sscanf(text + 4, "%d %d", &pin, &value) == 2 && pin >= 0 && pin < host::PINS) host::adc[pin] = value;
    } else if (strncmp(text, "pin ", 4) == 0) {
      int pin = 0, value = 0;
      if (sscanf(text + 4, "%d %d", &pin, &value) == 2 && pin >= 0 && pin < host::PINS) host::setInput(pin, value);
    } else if (strncmp(text, "cost ", 5) == 0) {
      host::serialReadCostUs = (uint32_t)atoi(text + 5);
    } else if (strncmp(text, "mark ", 5) == 0) {
      flush();
      printf("~ mark %s\n", text + 5);
    } else if (text[0] == '?') {
      flush();
#if HAS_LED
      int led = host::level[PIN_LED_RED];
#else
      int led = 0;
#endif
      printf("~ motors=%d,%d led=%d tone=%u,%lu\n", motor(PIN_LEFT_PWM, PIN_LEFT_IN1, PIN_LEFT_IN2),
             motor(PIN_RIGHT_PWM, PIN_RIGHT_IN1, PIN_RIGHT_IN2), led, host::toneHz, host::toneMs);
    }
    flush();
  }
  return 0;
}
