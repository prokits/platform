// A pretend Arduino core, just big enough to run the rover sketches on a desktop computer.
//
// Time is simulated: nothing here waits. host.cpp advances the clock, feeds the serial port and
// wiggles the pins; the sketch under test cannot tell the difference. This is not an emulator and
// proves nothing about real pins or timers. It checks the logic: the protocol, the watchdog, the
// telemetry schedule and the arithmetic.

#ifndef HOST_ARDUINO_H
#define HOST_ARDUINO_H

#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <deque>
#include <string>
#include <vector>

#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define CHANGE 1
#define RISING 2
#define FALLING 3
#define LED_BUILTIN 13
#define A0 14
#define A1 15
#define A2 16
#define A3 17
#define A4 18
#define A5 19
#define _BV(bit) (1 << (bit))
#define F(text) text
#define IRAM_ATTR

typedef uint8_t byte;

namespace host {
const int PINS = 64;
extern uint64_t clockUs;
extern int mode[PINS];
extern int level[PINS];
extern int pwm[PINS];
extern int adc[PINS];
extern void (*handler[PINS])();
extern std::deque<uint8_t> serialIn;
extern std::string serialOut;
extern unsigned toneHz;
extern unsigned long toneMs;
extern uint32_t serialReadCostUs;
void advance(uint64_t us);
void setInput(int pin, int value);
void wrote(int pin, int before, int after);  // defined by host.cpp, which knows the sketch's pins
uint8_t portD();
}  // namespace host

uint32_t millis();
uint32_t micros();
void delay(uint32_t ms);
void delayMicroseconds(uint32_t us);
void pinMode(int pin, int mode);
void digitalWrite(int pin, int value);
int digitalRead(int pin);
void analogWrite(int pin, int value);
int analogRead(int pin);
void tone(int pin, unsigned hz, unsigned long ms = 0);
void noTone(int pin);
void attachInterrupt(int number, void (*routine)(), int mode);
int digitalPinToInterrupt(int pin);
void noInterrupts();
void interrupts();

struct HostSerial {
  void begin(long) {}
  int available();
  int read();
  size_t write(const uint8_t *data, size_t length);
};
extern HostSerial Serial;

// The few ATmega328P registers the Uno sketch touches.
#define PIND (host::portD())
extern uint8_t PCMSK2;
extern uint8_t PCIFR;
extern uint8_t PCICR;
#define PCIF2 2
#define PCIE2 2
#define ISR(vector) void vector()
void PCINT2_vect();

#endif  // HOST_ARDUINO_H
