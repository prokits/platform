# Rover firmware for Raspberry Pi Pico

> Not yet run on a physical board. See the note at the top of [`../README.md`](../README.md).

One file of MicroPython, `main.py`, for the Pico and Pico W (and Pico 2). Settings are at the top of
the file. It talks over the USB cable only.

## Mind the voltage

The Pico's pins are 3.3 V and are damaged by 5 V.

- **HC-SR04 echo** is a 5 V signal. Put a 1 kΩ resistor between ECHO and GP2, and a 2 kΩ resistor
  between GP2 and GND. Or use a 3.3 V sensor (HC-SR04P, RCWL-1601) powered from 3V3 with no resistors.
- **Line sensor and encoder modules**: power them from 3V3(OUT), so their outputs stay at 3.3 V.
- **Power the Pico** through VSYS (pin 39) with 1.8 to 5.5 V: a 5 V buck converter from the battery,
  or three or four AA cells directly. Never more than 5.5 V.

## Wiring

Motor driver, TB6612FNG or L298N:

| Pico pin | TB6612FNG | L298N | Notes |
| --- | --- | --- | --- |
| GP10 | PWMA | ENA | Left motor speed. On an L298N, remove the jumper from ENA first. |
| GP11 | AIN1 | IN1 | Left motor direction. |
| GP12 | AIN2 | IN2 | |
| GP15 | PWMB | ENB | Right motor speed. Remove the ENB jumper. |
| GP13 | BIN1 | IN3 | Right motor direction. |
| GP14 | BIN2 | IN4 | |
| 3V3(OUT) | VCC and STBY | | A TB6612FNG needs logic power, and STBY high to run. |
| GND | GND | GND | Also joined to battery minus. |
| | VM | 12V | Battery plus. Not from the Pico. |

Distance sensor, HC-SR04:

| Pico pin | HC-SR04 | Notes |
| --- | --- | --- |
| VBUS or VSYS (5 V) | VCC | |
| GND | GND | |
| GP3 | TRIG | |
| GP2 | ECHO | Through the two resistors described above. |

Optional parts. Set the matching `HAS_...` line at the top of `main.py` to `True`.

| Part | Pico pin | Notes |
| --- | --- | --- |
| Left encoder signal | GP6 | |
| Right encoder signal | GP7 | |
| Line sensors, left to right | GP26, GP27, GP28 | The Pico's three analogue inputs. |
| Bumper switch | GP16 | Other leg of the switch to GND. |
| Buzzer (passive piezo) | GP17 | Other leg to GND. |
| Battery voltage | none | Measured on VSYS by the board itself. On by default. |
| Status light | none | The light on the board. On by default. |

Battery voltage reads the Pico's own supply, so it shows your battery only if the battery feeds VSYS
directly. On USB it reads about 5 V. On a Pico W the reading is unreliable while the radio chip is
busy: set `HAS_BATTERY = False` there if it bothers you.

## Flashing

1. Download the MicroPython `.uf2` file for your board from
   [micropython.org/download](https://micropython.org/download/?vendor=Raspberry%20Pi).
2. Hold the BOOTSEL button while plugging the Pico in. It appears as a drive called RPI-RP2.
   Drag the `.uf2` file onto it. The drive disappears and the Pico restarts running MicroPython.
3. Install [Thonny](https://thonny.org). In the bottom-right corner choose
   **MicroPython (Raspberry Pi Pico)**.
4. Open `main.py` in Thonny. Edit the settings at the top: your wheel measurements, and `HAS_...` for
   the parts you fitted.
5. File > Save as > **Raspberry Pi Pico**, and name it `main.py`. That name makes it start by itself.
6. Press the green Run button. The shell shows the `hello` line. Click in the shell, type `H` and press
   Enter: it should answer again.
7. Close Thonny, or press Ctrl-D in its shell and then choose Run > Disconnect. Now connect from the
   course.

To change the settings later, open Thonny and press Stop (Ctrl-C): that halts the firmware and gives
you the files back.

## When it does not work

- **The RPI-RP2 drive never appears.** The cable may be charge-only: try one you know carries data.
- **The course says the port would not open.** Thonny still has it. Close Thonny.
- **Nothing happens when you connect.** `main.py` is not on the Pico, or it stopped with an error:
  open Thonny and look at the shell.
- **`r=` is always 2.** The sensor is not answering: check TRIG, the echo resistors and 5 V power.
- **Counts are missed with fast encoders.** MicroPython handles a few thousand edges a second.
  High-resolution magnetic encoders on fast motors can exceed that; slotted discs do not.
- **The board restarts when the motors start.** See "Power" in [`../README.md`](../README.md).
