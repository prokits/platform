// Setpoint rover for Arduino Uno / Nano: everything you may need to change is in this file.
//
// The defaults match the wiring table in README.md: a two-wheel chassis with an L298N or
// TB6612FNG motor driver and an HC-SR04 distance sensor. Optional parts are switched on by
// setting their HAS_... line to 1.

#ifndef ROVER_CONFIG_H
#define ROVER_CONFIG_H

#define FIRMWARE_NAME "rover-arduino"
#define FIRMWARE_VERSION "1.0.0"

// ------------------------------ Your robot's size -----------------------------
// The course uses these numbers for robot.drive() and for turning encoder ticks into distance,
// so measure your own robot with a ruler. Millimetres.

#define WHEEL_BASE_MM 130.0     // between the middles of the two tyres
#define WHEEL_RADIUS_MM 32.5    // half the wheel's diameter
// How fast the edge of a wheel moves at full power, in mm per second. To measure: put the robot
// on the floor and send "W 1 1" once. It drives for half a second, then the watchdog stops it:
// measure how far it went and double that.
#define MAX_SPEED_MM_S 500
// The distance sensor reports this when it sees nothing. An HC-SR04 is good to about 2 m indoors.
#define RANGE_MAX_MM 2000

// -------------------------------- Motor driver --------------------------------
// One PWM pin (speed) and two direction pins per motor. This is the same for an L298N
// (ENA, IN1, IN2 / ENB, IN3, IN4) and a TB6612FNG (PWMA, AIN1, AIN2 / PWMB, BIN1, BIN2).
// The PWM pins must be 5 and 6: they use the same timer as millis(), which leaves the other
// timers free for the buzzer.

#define PIN_LEFT_PWM 5
#define PIN_LEFT_IN1 7
#define PIN_LEFT_IN2 8
#define PIN_RIGHT_PWM 6
#define PIN_RIGHT_IN1 9
#define PIN_RIGHT_IN2 10
#define PIN_STANDBY -1          // TB6612FNG STBY pin, or -1 if you wired STBY to 5V (or use an L298N)

// If a wheel turns backwards when it should go forwards, set its line to 1.
#define LEFT_INVERT 0
#define RIGHT_INVERT 0
// Cheap gear motors do not move at all below some power. 0 passes commands through honestly.
// A value such as 60 (out of 255) makes small commands start from there instead.
#define MOTOR_MIN_PWM 0

// ------------------------------- Distance sensor ------------------------------
// HC-SR04. The echo pin must be one of D2..D7 on an Uno or Nano.

#define PIN_TRIG 12
#define PIN_ECHO 2
#define RANGE_PERIOD_MS 60      // time between pings; the sensor needs about this long to settle

// --------------------------------- Encoders -----------------------------------
// One signal per wheel (a slotted disc with a light gate, or one channel of a magnetic encoder).
// With a single signal the robot cannot see which way a wheel turns, so it assumes the wheel
// turns the way it was last told to. Pins must be D2..D7 on an Uno or Nano.

#define HAS_ENCODERS 0
#define PIN_ENCODER_LEFT 3
#define PIN_ENCODER_RIGHT 4
// Counts per turn of the wheel. Every edge is counted, so a disc with 20 slots gives 40.
#define ENCODER_TICKS_PER_REV 40

// -------------------------------- Line sensors --------------------------------
// Analogue reflectance sensors (TCRT5000 modules, QTR arrays), listed left to right as seen
// from behind the robot. Up to 5.

#define HAS_LINE 0
#define LINE_COUNT 3
#define LINE_PINS {A0, A1, A2}
// What analogRead() gives over bare floor and over dark tape. Find yours by sending "T" in a
// serial monitor with the two values below set to 0 and 1023, then reading the l= numbers.
#define LINE_RAW_BRIGHT 80
#define LINE_RAW_DARK 850

// ----------------------------------- Bumper ------------------------------------
// A switch between the pin and GND that closes when the robot touches something.

#define HAS_BUMPER 0
#define PIN_BUMPER A3

// ------------------------------- Light and sound ------------------------------

#define HAS_LED 1
#define LED_IS_RGB 0            // 0: one light on PIN_LED_RED. 1: three lights, or one RGB LED
#define PIN_LED_RED 13          // 13 is the light already on the board
#define PIN_LED_GREEN -1
#define PIN_LED_BLUE -1

#define HAS_BUZZER 0
#define PIN_BUZZER 11           // a passive piezo buzzer between this pin and GND

// ----------------------------------- Battery -----------------------------------
// A voltage divider from the battery to an analogue pin, so the pin never sees more than 5 V.
// With 20k from battery to pin and 10k from pin to GND the pin sees a third: BATTERY_DIVIDER 3.0.

#define HAS_BATTERY 0
#define PIN_BATTERY A5
#define BATTERY_DIVIDER 3.0
#define ADC_REFERENCE_MV 5000.0
#define ADC_MAX 1023

#endif  // ROVER_CONFIG_H
