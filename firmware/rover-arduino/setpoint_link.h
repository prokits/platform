// Setpoint Link, version 1: the robot's side of the protocol.
//
// The wire format is documented in docs/hardware/protocol.md. This header turns bytes into
// commands and readings into lines. It knows nothing about motors, pins or boards: the sketch
// supplies those through the functions declared under "The sketch provides" below.
//
// Plain C++, no Arduino calls, no dynamic memory, no floating point. That keeps it small on an
// 8-bit board, and it means this exact file is compiled and tested on a desktop computer
// (see firmware/tests). The copies in rover-arduino/ and rover-esp32/ are identical: if you
// change one, copy it over the other.

#ifndef SETPOINT_LINK_H
#define SETPOINT_LINK_H

#include <stdint.h>
#include <string.h>

#define SL_VERSION 1
#define SL_WATCHDOG_MS 500   // stop the motors this long after the last W
#define SL_DEFAULT_HZ 20     // telemetry rate for a bare "R"
#define SL_MAX_HZ 50
#define SL_MAX_COMMAND 48    // longest line a robot must accept, without the line ending
#define SL_MAX_BEEP_MS 5000
#define SL_OUT_SIZE 176      // longest line this robot sends, with checksum and line ending

#define SL_ERR_UNKNOWN 1
#define SL_ERR_ARGUMENTS 2
#define SL_ERR_TOO_LONG 3
#define SL_ERR_CHECKSUM 4
#define SL_ERR_NO_PART 5

// ----------------------------- The sketch provides ----------------------------

// Send bytes to the host (and to every host, if there is more than one way in).
void slWrite(const char *data, uint8_t length);

// One function per command. Fractions arrive in thousandths: 500 means 0.5.
void slOnHello();                                        // stop the motors, then send the hello line
void slOnWheels(int16_t left, int16_t right);            // each -1000..1000; restart the watchdog
void slOnStop();                                         // stop the motors
bool slOnLed(uint16_t r, uint16_t g, uint16_t b);        // each 0..1000; return false if there is no light
bool slOnBeep(uint16_t hz, uint16_t ms);                 // hz 0 means silence; return false if there is no buzzer
uint8_t slOnRate(uint8_t hz);                            // set the telemetry rate; return the rate applied
void slOnSample();                                       // send one telemetry line now
void slOnZero();                                         // zero the encoder counts

// -------------------------------- Sending lines -------------------------------
//
// Build a line piece by piece, then slEnd() adds the checksum and the line ending and sends it:
//
//   slBegin(); slText("T "); slUInt(millis()); slText(" r="); slFixed(rangeMm, 3); slEnd();

static char slOut[SL_OUT_SIZE];
static uint8_t slOutLength = 0;

static inline void slBegin() { slOutLength = 0; }

static inline void slChar(char c) {
  // Always leave room for "*HH\n". A line that would overflow is cut short; its checksum is
  // still right, so the host reads it as a line with a missing tail rather than as garbage.
  if (slOutLength < SL_OUT_SIZE - 4) slOut[slOutLength++] = c;
}

static inline void slText(const char *text) {
  while (*text) slChar(*text++);
}

static inline void slUInt(uint32_t value) {
  char digits[10];
  uint8_t count = 0;
  do {
    digits[count++] = (char)('0' + value % 10);
    value /= 10;
  } while (value != 0);
  while (count > 0) slChar(digits[--count]);
}

static inline void slInt(int32_t value) {
  if (value < 0) {
    slChar('-');
    slUInt((uint32_t)(-(value + 1)) + 1);  // written this way so the most negative number survives
  } else {
    slUInt((uint32_t)value);
  }
}

// Print value / 10^decimals as a plain decimal with trailing zeros removed.
// slFixed(532, 3) prints 0.532, slFixed(-250, 3) prints -0.25, slFixed(2000, 3) prints 2.
static inline void slFixed(int32_t value, uint8_t decimals) {
  uint32_t scale = 1;
  for (uint8_t i = 0; i < decimals; i++) scale *= 10;
  uint32_t magnitude = value < 0 ? (uint32_t)(-(value + 1)) + 1 : (uint32_t)value;
  uint32_t whole = magnitude / scale;
  uint32_t fraction = magnitude % scale;
  if (value < 0) slChar('-');
  slUInt(whole);
  if (fraction == 0) return;
  char digits[9];
  for (int8_t i = (int8_t)decimals - 1; i >= 0; i--) {
    digits[i] = (char)('0' + fraction % 10);
    fraction /= 10;
  }
  uint8_t count = decimals;
  while (count > 0 && digits[count - 1] == '0') count--;
  slChar('.');
  for (uint8_t i = 0; i < count; i++) slChar(digits[i]);
}

static inline char slHexDigit(uint8_t nibble) {
  return (char)(nibble < 10 ? '0' + nibble : 'A' + (nibble - 10));
}

static inline void slEnd() {
  uint8_t sum = 0;
  for (uint8_t i = 0; i < slOutLength; i++) sum ^= (uint8_t)slOut[i];
  slOut[slOutLength++] = '*';
  slOut[slOutLength++] = slHexDigit(sum >> 4);
  slOut[slOutLength++] = slHexDigit(sum & 0x0f);
  slOut[slOutLength++] = '\n';
  slWrite(slOut, slOutLength);
  slOutLength = 0;
}

static inline void slOk(char verb) {
  slBegin();
  slText("ok ");
  slChar(verb);
  slEnd();
}

static inline void slOkValue(char verb, int32_t value) {
  slBegin();
  slText("ok ");
  slChar(verb);
  slChar(' ');
  slInt(value);
  slEnd();
}

static inline void slError(uint8_t code, char verb) {
  slBegin();
  slText("err ");
  slUInt(code);
  slChar(' ');
  slChar(verb);
  slChar(' ');
  switch (code) {
    case SL_ERR_UNKNOWN: slText("unknown command"); break;
    case SL_ERR_ARGUMENTS: slText("bad arguments"); break;
    case SL_ERR_TOO_LONG: slText("line too long"); break;
    case SL_ERR_CHECKSUM: slText("bad checksum"); break;
    case SL_ERR_NO_PART: slText("no such part"); break;
    default: slText("error"); break;
  }
  slEnd();
}

static inline void slEvent(const char *name) {
  slBegin();
  slText("ev ");
  slText(name);
  slEnd();
}

// ------------------------------- Receiving lines ------------------------------

static char slIn[SL_MAX_COMMAND + 1];
static uint8_t slInLength = 0;
static uint8_t slInState = 0;  // 0 collecting, 1 too long, 2 contains a byte that is not text

static inline int8_t slHexValue(char c) {
  if (c >= '0' && c <= '9') return (int8_t)(c - '0');
  if (c >= 'A' && c <= 'F') return (int8_t)(c - 'A' + 10);
  if (c >= 'a' && c <= 'f') return (int8_t)(c - 'a' + 10);
  return -1;
}

static inline bool slIsDigit(char c) { return c >= '0' && c <= '9'; }

// Read one plain decimal at *cursor into thousandths (so "0.5" gives 500) and move the cursor
// past it. Returns false for anything that is not a number: "abc", "1e3", "--1", "".
// Digits after the third decimal place are ignored.
static inline bool slParseThousandths(const char **cursor, int32_t *result) {
  const char *p = *cursor;
  bool negative = false;
  if (*p == '+' || *p == '-') {
    negative = (*p == '-');
    p++;
  }
  int32_t whole = 0;
  uint8_t wholeDigits = 0;
  while (slIsDigit(*p)) {
    if (wholeDigits < 9) whole = whole * 10 + (*p - '0');
    wholeDigits++;
    p++;
  }
  int32_t fraction = 0;
  uint8_t fractionDigits = 0;
  if (*p == '.') {
    p++;
    while (slIsDigit(*p)) {
      if (fractionDigits < 3) fraction = fraction * 10 + (*p - '0');
      fractionDigits++;
      p++;
    }
  }
  if (wholeDigits == 0 && fractionDigits == 0) return false;
  if (wholeDigits > 9 || fractionDigits > 9) return false;
  if (*p != ' ' && *p != '\0') return false;
  for (uint8_t i = fractionDigits; i < 3; i++) fraction *= 10;
  if (whole > 2000000) whole = 2000000;  // far beyond any real argument, and safe to multiply
  int32_t value = whole * 1000 + fraction;
  *result = negative ? -value : value;
  *cursor = p;
  return true;
}

static inline int32_t slClamp(int32_t value, int32_t low, int32_t high) {
  return value < low ? low : (value > high ? high : value);
}

// A whole line is in slIn. Check it, work out what it asks for, and call the sketch.
static inline void slHandleLine() {
  uint8_t length = slInLength;
  slIn[length] = '\0';

  // An optional "*HH" checksum: if it is there it must be right.
  char *star = (char *)memchr(slIn, '*', length);
  if (star != 0) {
    uint8_t at = (uint8_t)(star - slIn);
    int8_t high = (at + 3 == length) ? slHexValue(slIn[at + 1]) : -1;
    int8_t low = (at + 3 == length) ? slHexValue(slIn[at + 2]) : -1;
    uint8_t sum = 0;
    for (uint8_t i = 0; i < at; i++) sum ^= (uint8_t)slIn[i];
    if (high < 0 || low < 0 || sum != (uint8_t)((high << 4) | low)) {
      slError(SL_ERR_CHECKSUM, '?');
      return;
    }
    slIn[at] = '\0';
  }

  const char *p = slIn;
  while (*p == ' ') p++;
  if (*p == '\0' || (p[1] != ' ' && p[1] != '\0')) {
    slError(SL_ERR_UNKNOWN, '?');  // nothing there, or a first word longer than one letter
    return;
  }
  char verb = *p++;
  if (verb >= 'a' && verb <= 'z') verb = (char)(verb - 'a' + 'A');
  if (strchr("HWSLBRTZ", verb) == 0) {
    slError(SL_ERR_UNKNOWN, (verb >= 'A' && verb <= 'Z') ? verb : '?');
    return;
  }

  int32_t args[3] = {0, 0, 0};
  uint8_t count = 0;
  for (;;) {
    while (*p == ' ') p++;
    if (*p == '\0') break;
    int32_t value = 0;
    if (!slParseThousandths(&p, &value) || count >= 3) {
      slError(SL_ERR_ARGUMENTS, verb);
      return;
    }
    args[count++] = value;
  }

  bool fine = true;
  switch (verb) {
    case 'H':
      if (count != 0) fine = false;
      else slOnHello();
      break;
    case 'W':
      if (count != 2) fine = false;
      else slOnWheels((int16_t)slClamp(args[0], -1000, 1000), (int16_t)slClamp(args[1], -1000, 1000));
      break;
    case 'S':
      if (count != 0) fine = false;
      else {
        slOnStop();
        slOk('S');
      }
      break;
    case 'L':
      if (count != 3) fine = false;
      else if (slOnLed((uint16_t)slClamp(args[0], 0, 1000), (uint16_t)slClamp(args[1], 0, 1000), (uint16_t)slClamp(args[2], 0, 1000))) slOk('L');
      else slError(SL_ERR_NO_PART, 'L');
      break;
    case 'B':
      if (count < 1 || count > 2 || args[0] < 0 || args[1] < 0) fine = false;
      else if (slOnBeep((uint16_t)slClamp(args[0] / 1000, 0, 20000), (uint16_t)(count == 2 ? slClamp(args[1] / 1000, 0, SL_MAX_BEEP_MS) : 100))) slOk('B');
      else slError(SL_ERR_NO_PART, 'B');
      break;
    case 'R':
      if (count > 1 || args[0] < 0) fine = false;
      else slOkValue('R', slOnRate((uint8_t)(count == 1 ? slClamp(args[0] / 1000, 0, SL_MAX_HZ) : SL_DEFAULT_HZ)));
      break;
    case 'T':
      if (count != 0) fine = false;
      else slOnSample();
      break;
    default:  // 'Z'
      if (count != 0) fine = false;
      else {
        slOnZero();
        slOk('Z');
      }
      break;
  }
  if (!fine) slError(SL_ERR_ARGUMENTS, verb);
}

// Feed every received byte to this. It collects a line and acts on it when the line ends.
// Garbage is dropped quietly; after any damage it picks up again at the next line ending.
static inline void slFeed(uint8_t received) {
  if (received == '\n' || received == '\r') {
    if (slInState == 1) slError(SL_ERR_TOO_LONG, '?');
    else if (slInState == 0 && slInLength > 0) slHandleLine();
    slInLength = 0;
    slInState = 0;
    return;
  }
  if (slInState != 0) return;
  if (received < 0x20 || received > 0x7e) {
    slInState = 2;
  } else if (slInLength >= SL_MAX_COMMAND) {
    slInState = 1;
  } else {
    slIn[slInLength++] = (char)received;
  }
}

// Forget a half-received line, for example when a Bluetooth host disconnects.
static inline void slResetInput() {
  slInLength = 0;
  slInState = 0;
}

#endif  // SETPOINT_LINK_H
