"""Runs rover-pico/main.py on a desktop computer, driven by a script on standard input.

    python3 -I pico_host.py [full] < script

It stands in for MicroPython's `machine` module and clock, then calls the firmware's own setup()
and loop(). Time is simulated: nothing waits. The script language and the output are the same as
host.cpp's, so one set of checks covers all three firmwares (see host-tests.mjs).

"full" switches every optional part on; without it the firmware runs with its shipped settings.
"""

import os
import sys
import types

clock_us = 0
levels = {}
duty = {}
adc_values = {}
handlers = {}
edges = []            # (time_us, pin, level)
echo_us = 0
real_stdin = sys.stdin
real_stdout = sys.stdout


def set_input(pin, value):
    if levels.get(pin, 0) == value:
        return
    levels[pin] = value
    if pin in handlers:
        handlers[pin](Pin(pin))


def advance(us):
    global clock_us
    end = clock_us + us
    while True:
        due = [edge for edge in edges if edge[0] <= end]
        if not due:
            break
        edge = min(due)
        edges.remove(edge)
        if edge[0] > clock_us:
            clock_us = edge[0]
        set_input(edge[1], edge[2])
    clock_us = end


class Pin:
    OUT, IN, PULL_UP, IRQ_RISING, IRQ_FALLING = 1, 0, 2, 1, 2

    def __init__(self, id, mode=None, pull=None, value=None):
        self.id = id
        if pull == Pin.PULL_UP and id not in levels:
            levels[id] = 1
        if value is not None:
            levels[id] = value
        levels.setdefault(id, 0)

    def value(self, new=None):
        if new is None:
            return levels[self.id]
        before = levels[self.id]
        levels[self.id] = 1 if new else 0
        # A real HC-SR04 raises its echo line about 450 us after the trigger pulse ends.
        if self.id == main.PIN_TRIG and before == 1 and not new and echo_us:
            edges.append((clock_us + 450, main.PIN_ECHO, 1))
            edges.append((clock_us + 450 + echo_us, main.PIN_ECHO, 0))

    def irq(self, handler=None, trigger=0, hard=False):
        handlers[self.id] = handler


class PWM:
    def __init__(self, pin):
        self.id = pin.id
        duty.setdefault(self.id, 0)
        self.hz = 0

    def freq(self, hz=None):
        if hz is not None:
            self.hz = hz
            tone["hz"] = hz

    def duty_u16(self, value=None):
        if value is None:
            return duty[self.id]
        duty[self.id] = value


class ADC:
    def __init__(self, id):
        self.id = id

    def read_u16(self):
        advance(10)
        return adc_values.get(self.id, 0)


tone = {"hz": 0}

machine = types.ModuleType("machine")
machine.Pin, machine.PWM, machine.ADC = Pin, PWM, ADC
sys.modules["machine"] = machine

micropython = types.ModuleType("micropython")
micropython.alloc_emergency_exception_buf = lambda size: None
sys.modules["micropython"] = micropython

fake_time = types.ModuleType("time")
fake_time.ticks_ms = lambda: clock_us // 1000
fake_time.ticks_us = lambda: clock_us
fake_time.ticks_diff = lambda a, b: a - b
fake_time.sleep_us = advance
sys.modules["time"] = fake_time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "rover-pico"))
import main  # noqa: E402  (the firmware under test)

if "full" in sys.argv[1:]:
    main.HAS_ENCODERS = True
    main.HAS_LINE = True
    main.HAS_BUMPER = True
    main.HAS_LED = True
    main.HAS_BUZZER = True
    main.HAS_BATTERY = True

inbox = []
main.read_input = lambda: [inbox.pop(0) for _ in range(len(inbox))]
main.write = real_stdout.write


def run(ms):
    end = clock_us + ms * 1000
    while clock_us < end:
        main.loop()
        advance(250)


def motor(pwm_pin, in1, in2):
    return (levels.get(in1, 0) - levels.get(in2, 0)) * duty.get(pwm_pin, 0) * 1000 // 65535


main.setup()
for raw in real_stdin:
    text = raw.rstrip("\r\n")
    if text.startswith(">"):
        inbox.extend(text[1:] + "\n")
        run(2)
    elif text.startswith("x"):
        inbox.extend(chr(int(text[i:i + 2], 16)) for i in range(1, len(text) - 1, 2))
        run(2)
    elif text.startswith("@"):
        run(int(text[1:]))
    elif text.startswith("echo "):
        echo_us = int(text[5:])
    elif text.startswith("enc ") and main.HAS_ENCODERS:
        pin = main.PIN_ENCODER_LEFT if text[4] == "L" else main.PIN_ENCODER_RIGHT
        for _ in range(int(text[6:])):
            set_input(pin, 0 if levels.get(pin, 0) else 1)
            advance(300)
    elif text.startswith("adc "):
        pin, value = text[4:].split()
        adc_values[int(pin)] = int(value)
    elif text.startswith("pin "):
        pin, value = text[4:].split()
        set_input(int(pin), int(value))
    elif text.startswith("mark "):
        real_stdout.write("~ mark %s\n" % text[5:])
    elif text.startswith("?"):
        led = levels.get(main.PIN_LED, 0) if main.HAS_LED else 0
        beeping = main.HAS_BUZZER and duty.get(main.PIN_BUZZER, 0) > 0
        real_stdout.write("~ motors=%d,%d led=%d tone=%d,%d\n" % (
            motor(main.PIN_LEFT_PWM, main.PIN_LEFT_IN1, main.PIN_LEFT_IN2),
            motor(main.PIN_RIGHT_PWM, main.PIN_RIGHT_IN1, main.PIN_RIGHT_IN2),
            led,
            tone["hz"] if beeping else 0,
            (main.beep_until_ms - main.now_ms()) if beeping and main.beep_until_ms is not None else 0,
        ))
    real_stdout.flush()
