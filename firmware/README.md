# Setpoint rover firmware

> **This firmware has not been run on physical hardware.** It was written and reviewed without a
> robot on the bench, and without the Arduino, ESP32 or MicroPython toolchains installed.
>
> What has been checked: the two sketches compile as C++17 with all warnings as errors against a
> pretend Arduino core, and all three firmwares pass the protocol tests in `tests/` on a desktop
> computer (hello, telemetry timing, watchdog, encoder counting, sensor scaling, error replies, and
> agreement with the course's own parser on random input).
>
> What has **not** been checked: compiling with the real board packages, anything about real pins,
> timers, interrupts or electrical behaviour, and the ESP32 Bluetooth code, which has never been
> compiled at all. Expect to fix small things the first time you build. Keep the wheels off the
> ground the first time you power up.

Three firmwares, one protocol. Each makes a two-wheeled robot speak
[Setpoint Link](../docs/hardware/protocol.md), which is how the course's browser pages talk to it.

| Folder | Board | Language | Connects over |
| --- | --- | --- | --- |
| [`rover-arduino/`](rover-arduino/) | Arduino Uno, Nano (ATmega328P) | Arduino C++ | USB |
| [`rover-esp32/`](rover-esp32/) | ESP32 DevKit | Arduino C++ | USB and Bluetooth LE |
| [`rover-pico/`](rover-pico/) | Raspberry Pi Pico | MicroPython | USB |

## What every robot needs

- Two driven wheels, each motor wired through a driver with direction control (L298N or TB6612FNG).
- One distance sensor pointing forward (HC-SR04).
- A battery for the motors. USB cannot power motors.

Optional, and switched on in each firmware's settings: wheel encoders, line sensors, a bumper switch,
a status light, a buzzer, battery voltage sensing. The robot tells the course which parts it has, and
lessons that need a missing part say so.

Not in this version of the firmware: gyro heading (`h=` in the protocol) and 360° scanners (`C` lines).
The protocol and the course support both, so you can add them.

## Try it by hand first

Open a serial monitor at **115200 baud** with line ending set to **Newline**. You should see one line
when the board starts:

```
hello link=1 name=rover-arduino fw=1.0.0 caps=led wb=0.13 wr=0.0325 vmax=0.5 rmax=2 wdt=500*67
```

Then type, one per line:

| Type | What happens |
| --- | --- |
| `H` | The robot says hello again. |
| `R 2` | Two telemetry lines a second: `T 5120 r=0.431*35`. `r` is metres to whatever is in front. |
| `W 0.4 0.4` | Both wheels forward at 40% power, for half a second. Then the watchdog stops them. |
| `W 0.4 -0.4` | Spin on the spot. If it spins the other way, your left and right motors are swapped. |
| `S` | Stop. |
| `R 0` | Telemetry off. |

The `*67` at the end of each line is a checksum. The robot adds one to everything it says, and does not
need one on what you type.

**Close the serial monitor before you connect from the course.** Only one program can have the port.

## Set it up for your robot

Each firmware has its settings in one place (`config.h`, or the top of `main.py`). Three numbers matter
for the course, because `robot.drive()` and odometry are computed from them:

1. **Wheel radius** and **wheel base**: measure with a ruler.
2. **Maximum speed**: with the robot on the floor and a full battery, send `W 1 1` in the serial monitor
   and measure how far it travels before the watchdog stops it. That is half a second of driving, so
   double the distance to get metres per second.

If a wheel turns the wrong way, set its `INVERT` setting rather than re-soldering.

## Power, and the brown-out that catches everyone

Motors draw several times their running current at the moment they start. If the motors and the
microcontroller share a weak supply, the voltage dips, the board resets, and from the course's side the
robot "disconnects every time I press forward". The course detects this (it sees the robot say `hello`
again without being asked) and tells you. The fixes, in order of effectiveness:

- Power the motors from the battery through the motor driver, never from the board's 5 V or 3.3 V pin.
- Join the grounds: battery minus, driver GND and board GND must all be connected.
- Use a battery that can deliver the current: 2 lithium cells or 6 fresh AA cells, not a 9 V block.
- Put a 470 µF or larger capacitor across the driver's motor supply terminals.
- Give the board its own regulator from the battery (a 5 V buck converter), not the L298N's 5 V output.

## Tests

```
node scripts/test-hardware-link.mjs --filter="firmware ("
```

run from the repository root, compiles the two sketches against `tests/mock/Arduino.h`, imports the
Pico's `main.py` against a stand-in `machine` module, and drives each through the same script: see
`tests/host-tests.mjs`. It needs `clang++` or `g++`, and `python3`. `setpoint_link.h` is the same file
in `rover-arduino/` and `rover-esp32/`: change one, then copy it over the other.
