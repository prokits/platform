# Rover firmware for ESP32

> Not yet run on a physical board, and the Bluetooth part has never been compiled.
> See the note at the top of [`../README.md`](../README.md).

For the common ESP32 DevKit boards (ESP32-WROOM-32), with the Arduino core for ESP32, version 2.0.1 or
newer including 3.x. The robot answers on the USB cable and over Bluetooth LE at the same time, so you
can set it up on the cable and then drive it with no cable.

Files: `rover-esp32.ino` (the robot), `config.h` (your wiring and measurements),
`setpoint_link.h` (the protocol, identical to the Arduino one).

## Mind the voltage

An ESP32's pins are 3.3 V and are damaged by 5 V.

- **HC-SR04 echo** is a 5 V signal. Put a 1 kΩ resistor between ECHO and GPIO 21, and a 2 kΩ resistor
  between GPIO 21 and GND. Or use a 3.3 V sensor (HC-SR04P, RCWL-1601) powered from 3V3 with no resistors.
- **Line sensor and encoder modules**: power them from 3V3, not 5 V, so their outputs stay at 3.3 V.
- **Power the board** from a 5 V regulator (a buck converter from the battery) into the 5V/VIN pin.

## Wiring

Motor driver, TB6612FNG or L298N:

| ESP32 pin | TB6612FNG | L298N | Notes |
| --- | --- | --- | --- |
| GPIO 25 | PWMA | ENA | Left motor speed. On an L298N, remove the jumper from ENA first. |
| GPIO 26 | AIN1 | IN1 | Left motor direction. |
| GPIO 27 | AIN2 | IN2 | |
| GPIO 19 | PWMB | ENB | Right motor speed. Remove the ENB jumper. |
| GPIO 18 | BIN1 | IN3 | Right motor direction. |
| GPIO 23 | BIN2 | IN4 | |
| 3V3 | VCC and STBY | | A TB6612FNG needs logic power, and STBY high to run. |
| GND | GND | GND | Also joined to battery minus. |
| | VM | 12V | Battery plus. Not from the ESP32. |

An L298N reads 3.3 V as "high" only just. It usually works; a TB6612FNG is the better match.

Distance sensor, HC-SR04:

| ESP32 pin | HC-SR04 | Notes |
| --- | --- | --- |
| 5V / VIN | VCC | |
| GND | GND | |
| GPIO 22 | TRIG | |
| GPIO 21 | ECHO | Through the two resistors described above. |

Optional parts. Set the matching `HAS_...` line in `config.h` to 1.

| Part | ESP32 pin | Notes |
| --- | --- | --- |
| Left encoder signal | GPIO 34 | Input-only pins with no pull-up: fine for modules with a push-pull output. |
| Right encoder signal | GPIO 35 | |
| Line sensors, left to right | GPIO 32, 33, 36 | Analogue outputs. Add 39 in `LINE_PINS` for a fourth if you do not use battery sense. |
| Bumper switch | GPIO 13 | Other leg of the switch to GND. |
| Buzzer (passive piezo) | GPIO 4 | Other leg to GND. |
| Battery sense | GPIO 39 | Through a divider: 30 kΩ from battery plus to the pin, 10 kΩ from the pin to GND. |
| Status light | GPIO 2 | Already on most DevKit boards. |

The defaults avoid the boot-mode pins (0, 2 for anything but the light, 5, 12, 15) and the pins used by
the flash chip (6 to 11).

## Flashing

1. Install the [Arduino IDE](https://www.arduino.cc/en/software) (version 2).
2. Tools > Board > Boards Manager: search for **esp32** and install "esp32 by Espressif Systems".
3. Open `rover-esp32.ino`. The three files must stay together in a folder named `rover-esp32`.
4. Edit `config.h`: your wheel measurements, `HAS_...` for the parts you fitted, and `BLE_NAME` if there
   is more than one robot in the room. The name must begin with "Setpoint".
5. Tools > Board > esp32 > **ESP32 Dev Module**. Tools > Port: choose the board.
6. Press Upload. If it stops at "Connecting....", hold the board's BOOT button until the upload starts.
   If it says the sketch is too big, choose Tools > Partition Scheme > **Huge APP (3MB No OTA)**:
   Bluetooth is large.
7. Open Tools > Serial Monitor at **115200 baud** with **Newline**. After the chip's own boot messages
   you should see the `hello` line. Type `H` and it should answer again.
8. Close the serial monitor. Connect from the course over USB, or choose Bluetooth and pick the robot
   by name.

## When it does not work

- **No port in the Tools menu.** The cable may be charge-only, or the board's USB chip (CP210x or
  CH340) needs its driver.
- **The board will not boot with everything wired.** Something is holding a boot-mode pin. Check that
  nothing is on GPIO 0, 5, 12 or 15.
- **Bluetooth: the robot is not in the list.** It only advertises while nothing is connected to it.
  Close other tabs and apps that might hold the connection, then power-cycle the robot.
- **Bluetooth connects but telemetry is slow or stutters.** Move closer. The course asks for 10 lines a
  second over Bluetooth rather than 20 for this reason.
- **`r=` is always 2.** The sensor is not answering: check TRIG, the echo resistors and 5 V power.
- **Line sensor readings jump around while Bluetooth is on.** Use only GPIO 32 to 39 for analogue
  inputs: the ESP32's other analogue pins are shared with the radio.
- **The board restarts when the motors start.** See "Power" in [`../README.md`](../README.md).
