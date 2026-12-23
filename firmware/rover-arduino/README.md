# Rover firmware for Arduino Uno and Nano

> Not yet run on a physical board. See the note at the top of [`../README.md`](../README.md).

For boards with an ATmega328P: Uno R3, Nano, and their clones. It uses no libraries beyond the
Arduino core, about a third of the board's memory, and timers 0 (motor PWM, shared with `millis()`)
and 2 (buzzer).

Files: `rover-arduino.ino` (the robot), `config.h` (your wiring and measurements),
`setpoint_link.h` (the protocol).

## Wiring

Motor driver, L298N or TB6612FNG:

| Arduino pin | L298N | TB6612FNG | Notes |
| --- | --- | --- | --- |
| D5 | ENA | PWMA | Left motor speed. On an L298N, remove the jumper from ENA first. |
| D7 | IN1 | AIN1 | Left motor direction. |
| D8 | IN2 | AIN2 | |
| D6 | ENB | PWMB | Right motor speed. Remove the ENB jumper. |
| D9 | IN3 | BIN1 | Right motor direction. |
| D10 | IN4 | BIN2 | |
| 5V | | VCC and STBY | A TB6612FNG needs logic power, and STBY high to run. |
| GND | GND | GND | Also joined to battery minus. |
| | 12V | VM | Battery plus. Not from the Arduino. |

Distance sensor, HC-SR04:

| Arduino pin | HC-SR04 |
| --- | --- |
| 5V | VCC |
| GND | GND |
| D12 | TRIG |
| D2 | ECHO |

Optional parts. Set the matching `HAS_...` line in `config.h` to 1.

| Part | Arduino pin | Notes |
| --- | --- | --- |
| Left encoder signal | D3 | Slotted-disc or magnetic. Power from 5V and GND. |
| Right encoder signal | D4 | |
| Line sensors, left to right | A0, A1, A2 | The analogue output (AO) of each module. Up to 5: add A3, A4 in `LINE_PINS`. |
| Bumper switch | A3 | Other leg of the switch to GND. |
| Buzzer (passive piezo) | D11 | Other leg to GND. |
| Battery sense | A5 | Through a divider: 20 kΩ from battery plus to A5, 10 kΩ from A5 to GND. Never the battery directly. |
| Status light | D13 | Already on the board. |

Pins D2 to D7 share one interrupt, which is why the echo and encoder signals must be among them.
D0 and D1 are the USB serial port: leave them empty.

## Flashing

1. Install the [Arduino IDE](https://www.arduino.cc/en/software) (version 2).
2. Open `rover-arduino.ino`. The three files must stay together in a folder named `rover-arduino`.
3. Edit `config.h`: your wheel measurements, and `HAS_...` for the parts you fitted.
4. Tools > Board > Arduino AVR Boards > **Arduino Uno** (or **Arduino Nano**).
5. Tools > Port: choose the board. If none appears, see below.
6. Press Upload. On a Nano clone that fails with "not in sync", choose
   Tools > Processor > **ATmega328P (Old Bootloader)** and upload again.
7. Open Tools > Serial Monitor, set **115200 baud** and **Newline**. You should see the `hello` line.
   Type `H` and it should answer again.
8. Close the serial monitor. Now connect from the course.

## When it does not work

- **No port in the Tools menu.** The cable may be charge-only: try one you know carries data. Clone
  boards with a CH340 chip need its driver on Windows and older macOS.
- **Gibberish in the serial monitor.** The monitor is not at 115200 baud.
- **Uploads fail while the robot is wired up.** Something is connected to D0 or D1. Disconnect it.
- **A wheel runs backwards.** Set `LEFT_INVERT` or `RIGHT_INVERT` to 1 in `config.h`.
- **Wheels hum but do not turn at low commands.** That is the motors' dead zone, and it is real. The
  course teaches around it; `MOTOR_MIN_PWM` hides it if you prefer.
- **`r=` is always 2.** The sensor is not answering: check TRIG on D12, ECHO on D2, and 5 V power.
- **The board restarts when the motors start.** See "Power" in [`../README.md`](../README.md).
- **Encoder counts go up when driving backwards by hand.** Expected: one signal per wheel cannot sense
  direction, so the firmware uses the direction it last commanded.
