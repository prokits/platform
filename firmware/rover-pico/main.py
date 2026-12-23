# Setpoint rover firmware for the Raspberry Pi Pico (MicroPython).
#
# It speaks Setpoint Link (docs/hardware/protocol.md) over the USB cable: lines of text you can
# read and type in Thonny's shell or any serial monitor. Try it before you connect the course:
#
#   H            who are you?
#   R 2          two telemetry lines a second, so you can read them
#   W 0.4 0.4    both wheels forward at 40% (they stop by themselves after half a second)
#   S            stop
#
# Save this file on the Pico as main.py and it starts by itself whenever the Pico has power.
# To stop it and get the Python prompt back, press Ctrl-C (or the Stop button in Thonny).
#
# The loop never waits for anything. The distance sensor and the encoders are timed by
# interrupts, and everything else is "is it time yet?" checks against the clock.

import sys
import time
import select
import micropython
from machine import Pin, PWM, ADC

# Lets MicroPython report an error that happens inside an interrupt routine.
micropython.alloc_emergency_exception_buf(100)

# ================================ Settings ===================================
# Everything you may need to change is here. The defaults match README.md.

FIRMWARE_NAME = "rover-pico"
FIRMWARE_VERSION = "1.0.0"

# Your robot's size: measure it with a ruler. Metres.
WHEEL_BASE = 0.130       # between the middles of the two tyres
WHEEL_RADIUS = 0.0325    # half the wheel's diameter
# How fast the edge of a wheel moves at full power, m/s. To measure: send "W 1 1" once. The
# robot drives for half a second, then the watchdog stops it: double how far it went.
MAX_SPEED = 0.5
RANGE_MAX = 2.0          # the distance sensor reports this when it sees nothing, m

# Motor driver: one PWM pin (speed) and two direction pins per motor. PWMA, AIN1, AIN2 /
# PWMB, BIN1, BIN2 on a TB6612FNG, or ENA, IN1, IN2 / ENB, IN3, IN4 on an L298N. GP numbers.
PIN_LEFT_PWM = 10
PIN_LEFT_IN1 = 11
PIN_LEFT_IN2 = 12
PIN_RIGHT_PWM = 15
PIN_RIGHT_IN1 = 13
PIN_RIGHT_IN2 = 14
PIN_STANDBY = None       # TB6612FNG STBY pin, or None if you wired STBY to 3V3 (or use an L298N)
LEFT_INVERT = False      # set to True if this wheel turns the wrong way
RIGHT_INVERT = False
MOTOR_PWM_HZ = 1000

# HC-SR04 distance sensor. Its echo signal is 5 V: bring it down to 3.3 V with two resistors
# (see README.md) or you will damage the Pico.
PIN_TRIG = 3
PIN_ECHO = 2
RANGE_PERIOD_MS = 60

# Encoders: one signal per wheel. With a single signal the robot cannot see which way a wheel
# turns, so it assumes the wheel turns the way it was last told to.
HAS_ENCODERS = False
PIN_ENCODER_LEFT = 6
PIN_ENCODER_RIGHT = 7
ENCODER_TICKS_PER_REV = 40   # every edge counts: a disc with 20 slots gives 40

# Line sensors: analogue reflectance sensors on the ADC pins, left to right as seen from behind
# the robot. The Pico has three ADC pins: GP26, GP27 and GP28.
HAS_LINE = False
LINE_PINS = (26, 27, 28)
LINE_RAW_BRIGHT = 5000       # read_u16() over bare floor (0..65535)
LINE_RAW_DARK = 55000        # read_u16() over dark tape

# Bumper: a switch between this pin and GND.
HAS_BUMPER = False
PIN_BUMPER = 16

# Light: "LED" is the one already on the board (Pico and Pico W).
HAS_LED = True
PIN_LED = "LED"

# Buzzer: a passive piezo buzzer between this pin and GND.
HAS_BUZZER = False
PIN_BUZZER = 17

# Battery: the Pico can measure its own supply (VSYS) on ADC 3 with no extra parts.
# This is your battery voltage if the battery feeds the Pico's VSYS pin.
HAS_BATTERY = True
BATTERY_ADC = 3
BATTERY_DIVIDER = 3.0        # the board divides VSYS by three before measuring it

# ================================ Protocol ===================================

LINK_VERSION = 1
WATCHDOG_MS = 500            # stop the motors this long after the last W
DEFAULT_HZ = 20
MAX_HZ = 50
MAX_COMMAND = 48
MAX_BEEP_MS = 5000

ERR_UNKNOWN = 1
ERR_ARGUMENTS = 2
ERR_TOO_LONG = 3
ERR_CHECKSUM = 4
ERR_NO_PART = 5
ERROR_TEXT = {1: "unknown command", 2: "bad arguments", 3: "line too long", 4: "bad checksum", 5: "no such part"}

_FORMATS = ("{:.0f}", "{:.1f}", "{:.2f}", "{:.3f}", "{:.4f}")


def fmt(value, decimals=3):
    """A plain decimal with trailing zeros removed: 0.5, -0.25, 2."""
    text = _FORMATS[decimals].format(value)
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return "0" if text == "-0" else text


def checksum(text):
    total = 0
    for ch in text:
        total ^= ord(ch)
    return total


def write(text):
    """Send raw text to the host. Replaced by the test harness on a desktop computer."""
    sys.stdout.write(text)


def send(body):
    """Send one line, with its checksum."""
    write("%s*%02X\n" % (body, checksum(body)))


def send_error(code, verb):
    send("err %d %s %s" % (code, verb, ERROR_TEXT[code]))


def parse_number(text):
    """A plain decimal such as -0.25, or None. No exponents, no words."""
    digits = text[1:] if text[:1] in ("+", "-") else text
    whole, _, fraction = digits.partition(".")
    if not whole and not fraction:
        return None
    if (whole and not whole.isdigit()) or (fraction and not fraction.isdigit()):
        return None
    if len(whole) > 9 or len(fraction) > 9:
        return None
    return float(text)


def clamp(value, low, high):
    return low if value < low else (high if value > high else value)


# ================================ Hardware ===================================

left_pwm = right_pwm = None
left_in1 = left_in2 = right_in1 = right_in2 = None
trig = echo = None
line_adcs = ()
bumper = led = buzzer = battery_adc = None

# Shared with the interrupt routines. Lists, so the routines never have to create anything.
ECHO_IDLE, ECHO_WAITING, ECHO_HIGH, ECHO_DONE = 0, 1, 2, 3
echo_state = [ECHO_IDLE, 0, 0]      # state, start (us), width (us)
encoder_count = [0, 0]
encoder_direction = [1, 1]

range_m = RANGE_MAX
last_ping_ms = 0

last_wheels_ms = 0
watchdog_armed = False
telemetry_hz = 0
telemetry_period_ms = 0
next_telemetry_ms = 0
beep_until_ms = None
boot_ms = 0

rx_line = []
rx_state = 0                         # 0 collecting, 1 too long, 2 contains a byte that is not text
poller = None


def echo_irq(pin):
    now = time.ticks_us()
    if pin.value():
        if echo_state[0] == ECHO_WAITING:
            echo_state[1] = now
            echo_state[0] = ECHO_HIGH
    elif echo_state[0] == ECHO_HIGH:
        echo_state[2] = time.ticks_diff(now, echo_state[1])
        echo_state[0] = ECHO_DONE


def left_encoder_irq(pin):
    encoder_count[0] += encoder_direction[0]


def right_encoder_irq(pin):
    encoder_count[1] += encoder_direction[1]


def drive_motor(pwm, in1, in2, command, invert):
    if invert:
        command = -command
    in1.value(1 if command > 0 else 0)
    in2.value(1 if command < 0 else 0)
    pwm.duty_u16(int(min(abs(command), 1.0) * 65535))


def set_motors(left, right):
    """Each side from -1.0 (full reverse) to 1.0 (full forward)."""
    if left != 0:
        encoder_direction[0] = 1 if left > 0 else -1
    if right != 0:
        encoder_direction[1] = 1 if right > 0 else -1
    drive_motor(left_pwm, left_in1, left_in2, left, LEFT_INVERT)
    drive_motor(right_pwm, right_in1, right_in2, right, RIGHT_INVERT)


def now_ms():
    """Milliseconds since this program started."""
    return time.ticks_diff(time.ticks_ms(), boot_ms)


def service_range(now):
    global range_m, last_ping_ms
    if echo_state[0] == ECHO_DONE:
        width = echo_state[2]
        echo_state[0] = ECHO_IDLE
        # Sound covers 343 m a second and the echo travels there and back.
        range_m = min(width * 0.000343 / 2, RANGE_MAX)
    if now - last_ping_ms < RANGE_PERIOD_MS:
        return
    last_ping_ms = now
    # Still waiting for the last ping means it never came back: nothing in range, or no sensor.
    if echo_state[0] != ECHO_IDLE:
        range_m = RANGE_MAX
    # Some sensors hold the echo line high for a long time when they hear nothing. Let it finish.
    if echo.value():
        return
    echo_state[0] = ECHO_WAITING
    trig.value(1)
    time.sleep_us(10)
    trig.value(0)


def read_line(adc):
    value = (adc.read_u16() - LINE_RAW_DARK) / (LINE_RAW_BRIGHT - LINE_RAW_DARK)
    return clamp(value, 0.0, 1.0)


def send_telemetry():
    parts = ["T %d" % now_ms(), "r=" + fmt(range_m, 3)]
    if HAS_ENCODERS:
        parts.append("e=%d,%d" % (encoder_count[0], encoder_count[1]))
    if HAS_LINE:
        parts.append("l=" + ",".join([fmt(read_line(adc), 2) for adc in line_adcs]))
    if HAS_BUMPER:
        parts.append("b=%d" % (0 if bumper.value() else 1))
    if HAS_BATTERY:
        parts.append("v=" + fmt(battery_adc.read_u16() * 3.3 / 65535 * BATTERY_DIVIDER, 2))
    send(" ".join(parts))


def send_hello():
    caps = []
    if HAS_ENCODERS:
        caps.append("enc")
    if HAS_BUMPER:
        caps.append("bump")
    if HAS_LED:
        caps.append("led")
    if HAS_BUZZER:
        caps.append("beep")
    if HAS_BATTERY:
        caps.append("batt")
    parts = ["hello link=%d" % LINK_VERSION, "name=" + FIRMWARE_NAME, "fw=" + FIRMWARE_VERSION]
    if caps:
        parts.append("caps=" + ",".join(caps))
    if HAS_LINE:
        parts.append("line=%d" % len(LINE_PINS))
    parts.append("wb=" + fmt(WHEEL_BASE, 4))
    parts.append("wr=" + fmt(WHEEL_RADIUS, 4))
    if HAS_ENCODERS:
        parts.append("tpr=" + fmt(ENCODER_TICKS_PER_REV, 2))
    parts.append("vmax=" + fmt(MAX_SPEED, 3))
    parts.append("rmax=" + fmt(RANGE_MAX, 3))
    parts.append("wdt=%d" % WATCHDOG_MS)
    send(" ".join(parts))


# ================================ Commands ===================================

def handle_line(line):
    """One whole line from the host: check it, then do what it asks."""
    global last_wheels_ms, watchdog_armed, telemetry_hz, telemetry_period_ms, next_telemetry_ms, beep_until_ms

    # An optional "*HH" checksum: if it is there it must be right.
    star = line.find("*")
    if star != -1:
        digits = line[star + 1:]
        ok = star == len(line) - 3 and all(c in "0123456789abcdefABCDEF" for c in digits)
        if not ok or int(digits, 16) != checksum(line[:star]):
            send_error(ERR_CHECKSUM, "?")
            return
        line = line[:star]

    words = [word for word in line.split(" ") if word]
    if not words or len(words[0]) != 1:
        send_error(ERR_UNKNOWN, "?")
        return
    verb = words[0].upper()
    if verb not in "HWSLBRTZ":
        send_error(ERR_UNKNOWN, verb if "A" <= verb <= "Z" else "?")
        return
    args = []
    for word in words[1:]:
        value = parse_number(word)
        if value is None:
            send_error(ERR_ARGUMENTS, verb)
            return
        args.append(value)
    count = len(args)

    if verb == "H" and count == 0:
        set_motors(0, 0)
        watchdog_armed = False
        send_hello()
    elif verb == "W" and count == 2:
        left = clamp(args[0], -1.0, 1.0)
        right = clamp(args[1], -1.0, 1.0)
        set_motors(left, right)
        last_wheels_ms = now_ms()
        watchdog_armed = left != 0 or right != 0
    elif verb == "S" and count == 0:
        set_motors(0, 0)
        watchdog_armed = False
        send("ok S")
    elif verb == "L" and count == 3:
        if not HAS_LED:
            send_error(ERR_NO_PART, "L")
            return
        led.value(1 if max(args) >= 0.5 else 0)
        send("ok L")
    elif verb == "B" and 1 <= count <= 2 and min(args) >= 0:
        if not HAS_BUZZER:
            send_error(ERR_NO_PART, "B")
            return
        hz = int(clamp(args[0], 0, 20000))
        ms = int(clamp(args[1], 0, MAX_BEEP_MS)) if count == 2 else 100
        if hz == 0 or ms == 0:
            buzzer.duty_u16(0)
            beep_until_ms = None
        else:
            buzzer.freq(max(hz, 10))
            buzzer.duty_u16(32768)
            beep_until_ms = now_ms() + ms
        send("ok B")
    elif verb == "R" and count <= 1 and (count == 0 or args[0] >= 0):
        telemetry_hz = int(clamp(args[0], 0, MAX_HZ)) if count == 1 else DEFAULT_HZ
        if telemetry_hz > 0:
            telemetry_period_ms = 1000 // telemetry_hz
            next_telemetry_ms = now_ms() + telemetry_period_ms
        send("ok R %d" % telemetry_hz)
    elif verb == "T" and count == 0:
        send_telemetry()
    elif verb == "Z" and count == 0:
        encoder_count[0] = 0
        encoder_count[1] = 0
        send("ok Z")
    else:
        send_error(ERR_ARGUMENTS, verb)


def feed(ch):
    """Give the protocol one received character. It acts when a line ends."""
    global rx_state
    if ch == "\n" or ch == "\r":
        if rx_state == 1:
            send_error(ERR_TOO_LONG, "?")
        elif rx_state == 0 and rx_line:
            handle_line("".join(rx_line))
        rx_line.clear()
        rx_state = 0
        return
    if rx_state != 0:
        return
    code = ord(ch)
    if code < 0x20 or code > 0x7E:
        rx_state = 2            # garbage: drop the line quietly and wait for the next one
    elif len(rx_line) >= MAX_COMMAND:
        rx_state = 1
    else:
        rx_line.append(ch)


def read_input():
    """Characters waiting on the USB cable, without waiting for more. Replaced by the test harness."""
    received = []
    while len(received) < 64 and poller.poll(0):
        ch = sys.stdin.read(1)
        if not ch:
            break
        received.append(ch)
    return received


# ============================== Setup and loop ================================

def setup():
    global left_pwm, right_pwm, left_in1, left_in2, right_in1, right_in2
    global trig, echo, line_adcs, bumper, led, buzzer, battery_adc, poller, boot_ms

    left_in1 = Pin(PIN_LEFT_IN1, Pin.OUT, value=0)
    left_in2 = Pin(PIN_LEFT_IN2, Pin.OUT, value=0)
    right_in1 = Pin(PIN_RIGHT_IN1, Pin.OUT, value=0)
    right_in2 = Pin(PIN_RIGHT_IN2, Pin.OUT, value=0)
    left_pwm = PWM(Pin(PIN_LEFT_PWM))
    right_pwm = PWM(Pin(PIN_RIGHT_PWM))
    left_pwm.freq(MOTOR_PWM_HZ)
    right_pwm.freq(MOTOR_PWM_HZ)
    set_motors(0, 0)             # before anything else: the wheels must not twitch at power-on
    if PIN_STANDBY is not None:
        Pin(PIN_STANDBY, Pin.OUT, value=1)

    trig = Pin(PIN_TRIG, Pin.OUT, value=0)
    echo = Pin(PIN_ECHO, Pin.IN)
    # hard=True runs the routine the instant the pin changes, which is what makes the timing good.
    echo.irq(echo_irq, Pin.IRQ_RISING | Pin.IRQ_FALLING, hard=True)

    if HAS_ENCODERS:
        Pin(PIN_ENCODER_LEFT, Pin.IN, Pin.PULL_UP).irq(left_encoder_irq, Pin.IRQ_RISING | Pin.IRQ_FALLING, hard=True)
        Pin(PIN_ENCODER_RIGHT, Pin.IN, Pin.PULL_UP).irq(right_encoder_irq, Pin.IRQ_RISING | Pin.IRQ_FALLING, hard=True)
    if HAS_LINE:
        line_adcs = tuple(ADC(pin) for pin in LINE_PINS)
    if HAS_BUMPER:
        bumper = Pin(PIN_BUMPER, Pin.IN, Pin.PULL_UP)
    if HAS_LED:
        led = Pin(PIN_LED, Pin.OUT, value=0)
    if HAS_BUZZER:
        buzzer = PWM(Pin(PIN_BUZZER))
        buzzer.duty_u16(0)
    if HAS_BATTERY:
        battery_adc = ADC(BATTERY_ADC)

    poller = select.poll()
    poller.register(sys.stdin, select.POLLIN)
    boot_ms = time.ticks_ms()
    send_hello()                 # so a serial monitor shows who is here, and a host can tell the board restarted


def loop():
    global watchdog_armed, next_telemetry_ms, beep_until_ms

    # 1. Listen. Every character goes to the protocol.
    for ch in read_input():
        feed(ch)

    now = now_ms()

    # 2. The watchdog: nobody has said "keep going" for half a second, so stop.
    if watchdog_armed and now - last_wheels_ms > WATCHDOG_MS:
        set_motors(0, 0)
        watchdog_armed = False
        send("ev watchdog")

    # 3. Keep the distance sensor pinging.
    service_range(now)

    # 4. Report, if it is time.
    if telemetry_hz > 0 and now >= next_telemetry_ms:
        next_telemetry_ms += telemetry_period_ms
        if now >= next_telemetry_ms:
            next_telemetry_ms = now + telemetry_period_ms   # fell behind: start afresh
        send_telemetry()

    # 5. End a beep when its time is up.
    if beep_until_ms is not None and now >= beep_until_ms:
        buzzer.duty_u16(0)
        beep_until_ms = None


def main():
    setup()
    try:
        while True:
            loop()
    finally:
        # Ctrl-C, or an error: never leave the motors running.
        set_motors(0, 0)
        if buzzer is not None:
            buzzer.duty_u16(0)


if __name__ == "__main__":
    main()
