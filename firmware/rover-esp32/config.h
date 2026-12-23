// Setpoint rover for ESP32: everything you may need to change is in this file.
//
// The defaults match the wiring table in README.md: an ESP32 DevKit (the common 30 or 38 pin
// board), a TB6612FNG or L298N motor driver and an HC-SR04 distance sensor.
// Optional parts are switched on by setting their HAS_... line to 1.
//
// An ESP32's pins work at 3.3 V and are damaged by 5 V. The HC-SR04 echo pin and most line
// sensor modules put out 5 V when powered from 5 V: see README.md before you wire them.

#ifndef ROVER_CONFIG_H
#define ROVER_CONFIG_H

#define FIRMWARE_NAME "rover-esp32"
#define FIRMWARE_VERSION "1.0.0"

// --------------------------------- Bluetooth ----------------------------------
// The robot also answers over Bluetooth LE (Nordic UART Service), so it can drive with no cable.
// The name must start with "Setpoint" for the course to find it. Give each robot in a classroom
// its own name. Set USE_BLE to 0 for USB only.

#define USE_BLE 1
#define BLE_NAME "Setpoint Rover"

// ------------------------------ Your robot's size -----------------------------
// Measure your own robot with a ruler. Millimetres.

#define WHEEL_BASE_MM 130.0     // between the middles of the two tyres
#define WHEEL_RADIUS_MM 32.5    // half the wheel's diameter
// How fast the edge of a wheel moves at full power, in mm per second. To measure: send "W 1 1"
// once. The robot drives for half a second, then the watchdog stops it: double how far it went.
#define MAX_SPEED_MM_S 500
#define RANGE_MAX_MM 2000       // the distance sensor reports this when it sees nothing

// -------------------------------- Motor driver --------------------------------
// One PWM pin (speed) and two direction pins per motor: PWMA, AIN1, AIN2 / PWMB, BIN1, BIN2 on
// a TB6612FNG, or ENA, IN1, IN2 / ENB, IN3, IN4 on an L298N.
// These defaults avoid the ESP32's "strapping" pins (0, 2, 5, 12, 15), which decide how the chip
// boots and can stop it starting when something is wired to them.

#define PIN_LEFT_PWM 25
#define PIN_LEFT_IN1 26
#define PIN_LEFT_IN2 27
#define PIN_RIGHT_PWM 19
#define PIN_RIGHT_IN1 18
#define PIN_RIGHT_IN2 23
#define PIN_STANDBY -1          // TB6612FNG STBY pin, or -1 if you wired STBY to 3V3 (or use an L298N)

#define LEFT_INVERT 0           // set to 1 if this wheel turns the wrong way
#define RIGHT_INVERT 0
#define MOTOR_MIN_PWM 0         // 0..255: where small commands start. 0 is honest about the dead zone

// ------------------------------- Distance sensor ------------------------------
// HC-SR04. The echo signal is 5 V: bring it down to 3.3 V with two resistors (see README.md).

#define PIN_TRIG 22
#define PIN_ECHO 21
#define RANGE_PERIOD_MS 60

// --------------------------------- Encoders -----------------------------------
// One signal per wheel. With a single signal the robot cannot see which way a wheel turns, so it
// assumes the wheel turns the way it was last told to.

#define HAS_ENCODERS 0
#define PIN_ENCODER_LEFT 34
#define PIN_ENCODER_RIGHT 35
#define ENCODER_PULLUP 0        // pins 34..39 have no pull-ups; most encoder modules do not need one
#define ENCODER_TICKS_PER_REV 40  // every edge counts: a disc with 20 slots gives 40

// -------------------------------- Line sensors --------------------------------
// Analogue reflectance sensors, left to right as seen from behind the robot. Up to 5.
// Use pins 32, 33, 34, 35, 36 or 39: the other analogue pins stop working while radio is on.

#define HAS_LINE 0
#define LINE_COUNT 3
#define LINE_PINS {32, 33, 36}
#define LINE_RAW_BRIGHT 300     // analogRead() over bare floor (0..4095)
#define LINE_RAW_DARK 3500      // analogRead() over dark tape

// ----------------------------------- Bumper ------------------------------------

#define HAS_BUMPER 0
#define PIN_BUMPER 13           // a switch between this pin and GND

// ------------------------------- Light and sound ------------------------------

#define HAS_LED 1
#define LED_IS_RGB 0
#define PIN_LED_RED 2           // 2 is the light already on most ESP32 DevKit boards
#define PIN_LED_GREEN -1
#define PIN_LED_BLUE -1

#define HAS_BUZZER 0
#define PIN_BUZZER 4            // a passive piezo buzzer between this pin and GND

// ----------------------------------- Battery -----------------------------------
// A voltage divider from the battery to an analogue pin, so the pin never sees more than 3.3 V.
// With 30k from battery to pin and 10k from pin to GND the pin sees a quarter: BATTERY_DIVIDER 4.0.

#define HAS_BATTERY 0
#define PIN_BATTERY 39
#define BATTERY_DIVIDER 4.0
#define ADC_REFERENCE_MV 3300.0
#define ADC_MAX 4095

#endif  // ROVER_CONFIG_H
