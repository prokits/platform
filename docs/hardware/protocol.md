# Setpoint Link, version 1

Setpoint Link is how the course talks to a real robot. It is a stream of short ASCII lines, the same over
USB serial, Bluetooth, a network socket and the in-browser virtual rover. Open any serial monitor at
115200 baud and you can read every line, and type commands by hand.

The host library is `src/lib/hardware/protocol.ts` (codec) and `src/lib/hardware/link.ts` (client).
The reference firmware is in `firmware/`.

## Why it looks like this

- **Lines of text.** A learner can watch the wire and understand it. `W 0.5 0.5` drives forward.
- **Cheap on an 8-bit AVR.** One-letter commands, no floating point needed to parse or print, a 48-byte
  receive buffer, no dynamic memory.
- **Values on the wire are the values in the API.** `r=0.532` is what `robot.range()` returns. SI units.
- **Safe by default.** The robot stops by itself 500 ms after the last wheel command.

## Framing

- A line is printable ASCII (`0x20`–`0x7E`) ended by `\n`. `\r` also ends a line, so `\r\n` works. Empty lines are ignored.
- Fields are separated by one or more spaces.
- Host to robot: at most **48** characters per line. Robot to host: at most **240**.
- A line that is too long, or that contains any other byte, is dropped whole. The receiver then waits for the
  next line ending and carries on. This is what makes the link survive garbage, a wrong baud rate that gets
  corrected, a cable pulled mid-line, and a host that connects while the robot is mid-sentence.
- **Optional checksum.** A line may end with `*HH`, where `HH` is two hex digits: the XOR of every character
  before the `*`. If it is there, the receiver checks it and drops the line when it is wrong. If it is not
  there, the line is accepted as is, which is what lets you type commands by hand. The host library and the
  reference firmware always send it. `*` is reserved and must not appear anywhere else in a line.
- Numbers are plain decimals: optional sign, digits, optional fraction (`-0.25`, `1`, `0.5`). No exponents.
  A receiver may ignore digits beyond the third decimal place.

Example, with checksums as they appear on the wire:

```
> H*48
< hello link=1 name=rover-arduino fw=1.0.0 caps=enc,bump,led,beep line=3 wb=0.14 wr=0.033 tpr=360 vmax=0.5 rmax=2 wdt=500*76
> R 20*70
< ok R 20*54
< T 10234 r=0.532 e=0,0 l=0.98,0.12,0.97 b=0*7D
> W 0.5 0.5*57
< T 10284 r=0.529 e=14,13 l=0.98,0.11,0.97 b=0*78
```

(`>` is the host, `<` is the robot.)

## Host to robot

Commands are one letter, upper or lower case.

| Line | Meaning | Reply |
| --- | --- | --- |
| `H` | Hello. Stops the motors and asks who is there. | `hello …` |
| `W <left> <right>` | Wheel commands as a fraction of full speed, each −1 to 1. Values outside are clamped. **Restarts the watchdog.** | none (see `T`) |
| `S` | Stop the motors now. | `ok S` |
| `L <r> <g> <b>` | Status light, each 0 to 1. A single-colour light turns on when any channel is 0.5 or more. | `ok L` |
| `B <hz> <ms>` | Beep at `hz` for `ms` milliseconds (at most 5000). `B 0` silences it. | `ok B` |
| `R <hz>` | Telemetry rate, 0 to 50 lines per second. 0 turns it off. `R` alone means 20. | `ok R <hz>` with the rate actually applied |
| `T` | Send one telemetry line now, whatever the rate. | `T …` |
| `Z` | Zero the encoder counts and the heading. | `ok Z` |

`W` is not acknowledged because it is sent many times a second; its effect shows up in the telemetry.

### The watchdog

The robot stops its motors when **500 ms** pass without a valid `W` line, and sends `ev watchdog` once.
This is a firmware rule, not a host courtesy: it must hold when the browser tab crashes, the cable falls out
or the laptop goes to sleep. A host that wants the robot to keep moving repeats its latest `W` line a few
times a second (the host library does this every 150 ms, and only while a program or the jog pad holds the link).

Only `W` restarts the timer. Telemetry requests and LED changes do not keep a robot moving.

## Robot to host

| Line | Meaning |
| --- | --- |
| `hello key=value …` | Who the robot is and what it can do. Sent in reply to `H`, and once by itself when the robot boots. |
| `T <ms> key=value …` | Telemetry. |
| `C <ms> <start> <d>,<d>,…` | Part of a 360° scan (only robots with a scanner). |
| `ok <letter> [value]` | The command was applied. |
| `err <code> <letter> <text>` | The command was not applied. |
| `ev <name> [detail]` | Something happened by itself. Version 1 defines `ev watchdog`. |
| `# text` | A note for humans. Hosts show it in a log and otherwise ignore it. |

Unknown line types, and unknown keys inside `hello` and `T`, must be ignored. That is how the protocol grows
without breaking old hosts and old robots.

### hello

```
hello link=1 name=rover-arduino fw=1.0.0 caps=enc,bump,led,beep,batt line=3 wb=0.14 wr=0.033 tpr=360 vmax=0.5 rmax=2 wdt=500
```

| Key | Meaning | Required |
| --- | --- | --- |
| `link` | Protocol version. This document is version 1. | yes |
| `name` | Firmware name, no spaces. | no |
| `fw` | Firmware version, no spaces. | no |
| `caps` | Comma-separated optional parts: `enc` wheel encoders, `bump` bumper, `imu` gyro heading, `led` status light, `beep` buzzer, `batt` battery voltage. | no (none) |
| `line` | Number of line sensors, 0 to 8. | no (0) |
| `scan` | Readings per revolution of a 360° scanner, 0 to 720. | no (0) |
| `wb` | Wheel base: distance between the wheels, m. | yes |
| `wr` | Wheel radius, m. | yes |
| `tpr` | Encoder ticks per wheel revolution. | when `enc` is listed |
| `vmax` | Wheel rim speed at full command, m/s. | yes |
| `rmax` | Largest distance the range sensor reports, m. | yes |
| `wdt` | Watchdog timeout, ms. | no (500) |

The robot prints `hello` once when it boots. A host that sees a `hello` it did not ask for knows the robot
restarted, which is the tell-tale of a battery that sags when the motors start.

A host must refuse a robot whose `link` is not a version it speaks, and say so.

### T (telemetry)

```
T 10234 r=0.532 e=1200,-1180 l=0.98,0.12,0.97 b=0 h=1.571 v=7.42
```

The first field is the robot's clock in milliseconds since it booted (it wraps after about 49 days).
The rest are `key=value`, in any order. A robot leaves out the keys for parts it does not have.

| Key | Meaning |
| --- | --- |
| `r` | Front range sensor, m. Equal to `rmax` when nothing is in range. |
| `e` | Encoder ticks, `left,right`. Signed, counted since boot or the last `Z`, negative in reverse. |
| `l` | Line sensors, left to right, each 0 to 1: 1 is bright floor, 0 is dark tape. |
| `b` | Bumper, `1` while pressed. |
| `h` | Gyro heading, rad, counter-clockwise positive, unbounded. |
| `v` | Battery voltage, V. |

### C (scan)

A scan is too long for one line, so it arrives in pieces: `C <ms> <start> <d>,<d>,…` carries consecutive
readings beginning at index `start`, in metres, counter-clockwise from straight ahead. A piece that ends at the
last index (`scan` − 1) completes the scan. Hosts keep the latest complete scan.

### Errors

| Code | Text | When |
| --- | --- | --- |
| 1 | `unknown command` | The first letter is not a command. |
| 2 | `bad arguments` | Wrong number of arguments, or one is not a number. |
| 3 | `line too long` | More than 48 characters arrived before a line ending. |
| 4 | `bad checksum` | A `*HH` was present and wrong. |
| 5 | `no such part` | The robot lacks the part (`L` on a robot with no light, `B` with no buzzer). |

The letter after the code is the command that failed, or `?` when the robot could not tell.

## Connecting

1. Open the byte stream (115200 baud, 8 data bits, no parity, 1 stop bit, no flow control, for serial).
2. Send an empty line, to push out anything half-received.
3. Send `H` every 500 ms until a `hello` arrives. Many boards reset when the port opens and need a second or two
   to boot, so give up only after about 6 s.
4. Check `link`. Send `R <hz>` to start telemetry.

To disconnect politely: send `S`, then `R 0`, then close. The watchdog covers every impolite ending.

A `hello` that arrives later, unasked, means the robot rebooted: telemetry is off again, so send `R <hz>` again.
If telemetry stops for more than 1.5 s, send `H` to find out whether anyone is still there.

## Transports

| Transport | Details |
| --- | --- |
| USB serial (Web Serial) | 115200 8N1. The host asserts DTR, which native-USB boards need before they talk. |
| Bluetooth LE | Nordic UART Service `6e400001-b5a3-f393-e0a9-e50e24dcca9e`. The host writes to whichever characteristic is writable (`…0002` on Nordic and ESP32 firmware) and listens on the one that notifies (`…0003`). Lines are split across 20-byte packets; the line ending, not the packet, marks the end. Default telemetry rate over Bluetooth is 10 Hz. |
| WebSocket | Text or binary frames carrying the same bytes. Frame boundaries mean nothing. |
| Virtual | An in-memory robot in the browser that emits and parses these same bytes. |

## Versioning

`link=1` is this document. Additions that old hosts and robots can ignore (new `caps`, new keys, new `ev` names,
new line types) do not change the number. Anything that changes the meaning of an existing line does.
