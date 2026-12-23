/**
 * The Python side of the code lab: the `setpoint` module learners import, and the runner that
 * executes their program and turns exceptions into plain-language errors.
 *
 * Written to /home/pyodide/setpoint.py inside the worker. It talks to the simulator (or, on
 * hardware, to the page) through `_setpoint_host`, a JavaScript object registered by worker.ts.
 *
 * Keep this file free of backticks and of dollar-brace sequences: it lives inside a template literal.
 */
export const SETPOINT_PY = String.raw`
"""setpoint: the robot API used throughout the course. See docs/authoring/robot-api.md."""

import builtins as _builtins
import difflib as _difflib
import json as _json
import math as _math
import numbers as _numbers
import random as _random
import re as _re
import sys as _sys
import time as _time
import traceback as _traceback

import _setpoint_host as _h
from pyodide.ffi import JsException as _JsException
from pyodide.ffi import run_sync as _run_sync
from pyodide.ffi import to_js as _to_js

__all__ = ["robot", "arm", "motor", "sleep", "clock", "plot", "RobotError"]

_FILE = "main.py"


class RobotError(RuntimeError):
    """The robot cannot do what was asked."""


class _RunEnded(BaseException):
    """Raised inside sleep() when the run is over. It is not an error."""


_state = {"backend": "sim", "kind": "rover", "caps": {}}
_last_namespace = None

# The host functions never change identity, so look each one up once.
_wheels = _h.wheels
_led = _h.led
_beep = _h.beep
_range = _h.range
_line = _h.line
_encoders = _h.encoders
_bumper = _h.bumper
_heading = _h.heading
_scan = _h.scan
_pose = _h.pose
_arm_joints = _h.arm_joints
_arm_set = _h.arm_set
_arm_arrived = _h.arm_arrived
_arm_tip = _h.arm_tip
_arm_grip = _h.arm_grip
_arm_holding = _h.arm_holding
_motor_set = _h.motor_set
_motor_angle = _h.motor_angle
_motor_speed = _h.motor_speed
_sleep = _h.sleep
_sleep_async = _h.sleep_async
_clock = _h.clock
_plot = _h.plot
_out = _h.out
_trace = _h.trace

_THING = {"rover": "rover", "arm": "arm", "motor": "motor"}
_OBJECT = {"rover": "robot", "arm": "arm", "motor": "motor"}


def _show(value):
    if value is None:
        return "None"
    if isinstance(value, str):
        text = value if len(value) <= 24 else value[:24] + "..."
        return "the text " + repr(text)
    if isinstance(value, (list, tuple, dict, set)):
        return "a " + type(value).__name__
    return "a value of type " + type(value).__name__


def _num(value, call, name):
    if isinstance(value, str) or not isinstance(value, _numbers.Real):
        raise TypeError(call + ": " + name + " must be a number, not " + _show(value) + ".")
    value = float(value)
    if value != value or value in (_math.inf, -_math.inf):
        raise ValueError(call + ": " + name + " must be an ordinary number, not " + str(value) + ".")
    return value


def _need(kind):
    have = _state["kind"]
    if have != kind:
        raise RobotError(
            "This lab has no " + _THING[kind] + ". It has a " + _THING[have] + ": use " + _OBJECT[have] + " here."
        )


def _part(cap, missing):
    if not _state["caps"].get(cap):
        raise RobotError("This robot has no " + missing + ".")


def _unknown(owner, obj, name):
    public = [n for n in dir(type(obj)) if not n.startswith("_")]
    close = _difflib.get_close_matches(name, public, n=1, cutoff=0.6)
    hint = " Did you mean " + owner + "." + close[0] + "?" if close else ""
    return AttributeError(owner + " has nothing called " + repr(name) + "." + hint)


class _Rover:
    """A two-wheeled differential-drive robot."""

    WHEEL_BASE = 0.14
    WHEEL_RADIUS = 0.033
    TICKS_PER_REV = 360
    MAX_SPEED = 0.5
    RANGE_MAX = 2.0

    def __repr__(self):
        return "<the rover>"

    def __getattr__(self, name):
        raise _unknown("robot", self, name)

    # --- acting ---

    def wheels(self, left, right):
        """Wheel commands as a fraction of full speed, each -1.0 .. 1.0."""
        _need("rover")
        _wheels(_num(left, "robot.wheels(left, right)", "left"), _num(right, "robot.wheels(left, right)", "right"))

    def drive(self, v, w):
        """Forward speed in m/s and turn rate in rad/s (positive turns left)."""
        v = _num(v, "robot.drive(v, w)", "v")
        w = _num(w, "robot.drive(v, w)", "w")
        half = w * self.WHEEL_BASE / 2
        left = v - half
        right = v + half
        # Scale both wheels together so the curve keeps its shape when a wheel would exceed full speed.
        over = max(abs(left), abs(right)) / self.MAX_SPEED
        if over > 1:
            left /= over
            right /= over
        self.wheels(left / self.MAX_SPEED, right / self.MAX_SPEED)

    def stop(self):
        """Same as robot.wheels(0, 0)."""
        self.wheels(0, 0)

    def led(self, r, g, b):
        """Status light, each 0..1."""
        _need("rover")
        _part("led", "LED")
        call = "robot.led(r, g, b)"
        _led(
            min(1.0, max(0.0, _num(r, call, "r"))),
            min(1.0, max(0.0, _num(g, call, "g"))),
            min(1.0, max(0.0, _num(b, call, "b"))),
        )

    def beep(self, hz=880, seconds=0.1):
        _need("rover")
        _part("beep", "buzzer")
        call = "robot.beep(hz, seconds)"
        _beep(_num(hz, call, "hz"), max(0.0, _num(seconds, call, "seconds")))

    # --- sensing ---

    def range(self):
        """Front distance sensor, metres. robot.RANGE_MAX when nothing is in range."""
        _need("rover")
        return _range()

    def line(self):
        """Reflectance readings, left to right: 1.0 is bright floor, 0.0 is dark tape."""
        _need("rover")
        _part("line", "line sensor")
        return _line().to_py()

    def encoders(self):
        """(left_ticks, right_ticks) since the program started."""
        _need("rover")
        _part("encoders", "wheel encoders")
        left, right = _encoders().to_py()
        return (int(left), int(right))

    def bumper(self):
        """True while the robot is pressed against something."""
        _need("rover")
        _part("bumper", "bumper")
        return bool(_bumper())

    def heading(self):
        """Gyro heading in radians, counter-clockwise positive, unbounded."""
        _need("rover")
        _part("heading", "gyro")
        return _heading()

    def scan(self):
        """Distances from the 360 degree scanner, starting straight ahead, counter-clockwise."""
        _need("rover")
        _part("scan", "360° scanner")
        return _scan().to_py()

    def pose(self):
        """(x, y, theta) ground truth. Simulator only."""
        _need("rover")
        if _state["backend"] != "sim":
            raise RobotError("A real robot does not know where it is. robot.pose() only works in the simulator.")
        x, y, theta = _pose().to_py()
        return (x, y, theta)


class _Arm:
    """A planar arm with a gripper."""

    LINKS = []
    LIMITS = []

    def __repr__(self):
        return "<the arm>"

    def __getattr__(self, name):
        raise _unknown("arm", self, name)

    def _angles(self, q, call):
        if isinstance(q, (str, bytes)) or not hasattr(q, "__iter__"):
            raise TypeError(call + " needs a list of joint angles, such as [0.5, -1.0], not " + _show(q) + ".")
        values = [_num(v, call, "joint " + str(i + 1)) for i, v in enumerate(q)]
        if len(values) != len(self.LINKS):
            raise ValueError(
                call + " needs " + str(len(self.LINKS)) + " joint angles, one per joint, but got " + str(len(values)) + "."
            )
        return values

    def joints(self):
        """Current joint angles, radians."""
        _need("arm")
        return _arm_joints().to_py()

    def set_joints(self, q):
        """Command joint targets. The joints take time to get there, so sleep() afterwards."""
        _need("arm")
        _arm_set(_to_js(self._angles(q, "arm.set_joints(q)")))

    def move_joints(self, q):
        """Command joint targets and wait until the arm arrives."""
        _need("arm")
        _arm_set(_to_js(self._angles(q, "arm.move_joints(q)")))
        while not _arm_arrived():
            sleep(0.01)

    def tip(self):
        """(x, y) of the tool tip, metres."""
        _need("arm")
        x, y = _arm_tip().to_py()
        return (x, y)

    def grip(self, closed=True):
        """Close (True) or open (False) the gripper."""
        _need("arm")
        _arm_grip(bool(closed))

    def holding(self):
        """Name of the held object, or None."""
        _need("arm")
        return _arm_holding() or None


class _Motor:
    """A DC motor with an encoder on its shaft."""

    MAX_INPUT = 12.0

    def __repr__(self):
        return "<the motor>"

    def __getattr__(self, name):
        raise _unknown("motor", self, name)

    def set(self, u):
        """Drive input in volts, clamped to plus or minus motor.MAX_INPUT."""
        _need("motor")
        _motor_set(_num(u, "motor.set(u)", "u"))

    def angle(self):
        """Shaft angle, rad."""
        _need("motor")
        return _motor_angle()

    def speed(self):
        """Shaft speed, rad/s."""
        _need("motor")
        return _motor_speed()


robot = _Rover()
arm = _Arm()
motor = _Motor()


def sleep(seconds):
    """Let time pass. Simulated time in the simulator, real time on a robot."""
    seconds = _num(seconds, "sleep(seconds)", "seconds")
    if seconds < 0:
        raise ValueError("sleep(seconds): seconds cannot be negative.")
    if _state["backend"] == "sim":
        ended = _sleep(seconds)
    else:
        ended = _run_sync(_sleep_async(seconds))
    if ended:
        raise _RunEnded()


def clock():
    """Seconds since the program started."""
    return _clock()


def plot(name, value):
    """Add the point (clock(), value) to the plot series called name."""
    if not isinstance(name, str):
        raise TypeError('plot(name, value): name must be text, such as "speed", not ' + _show(name) + ".")
    _plot(name, _num(value, "plot(name, value)", "value"))


def _no_input(prompt=""):
    raise RobotError("input() does not work here. A robot program runs by itself and cannot wait for typing.")


# Programs written with the habit of "import time; time.sleep(1)" should behave the same.
_time.sleep = sleep


class _Stream:
    """Stands in for sys.stdout and sys.stderr: sends whole lines to the console panel."""

    encoding = "utf-8"

    def __init__(self, stream):
        self._stream = stream
        self._buffer = ""

    def write(self, text):
        text = str(text)
        self._buffer += text
        if "\n" in self._buffer:
            parts = self._buffer.split("\n")
            self._buffer = parts.pop()
            for part in parts:
                _out(self._stream, part)
        return len(text)

    def flush(self):
        pass

    def isatty(self):
        return False

    def finish(self):
        if self._buffer:
            _out(self._stream, self._buffer)
            self._buffer = ""


class _Quiet:
    def write(self, text):
        return len(str(text))

    def flush(self):
        pass


def _configure(config):
    _state["backend"] = config["backend"]
    _state["kind"] = config["kind"]
    _state["caps"] = config.get("caps") or {}
    # Forget anything a previous program stored on the objects.
    robot.__dict__.clear()
    arm.__dict__.clear()
    motor.__dict__.clear()
    for key, value in (config.get("constants") or {}).items():
        setattr(_Rover, key, value)
    if config.get("arm"):
        _Arm.LINKS = list(config["arm"]["links"])
        _Arm.LIMITS = [tuple(pair) for pair in config["arm"]["limits"]]
    if config.get("motor"):
        _Motor.MAX_INPUT = float(config["motor"]["maxInput"])


# --------------------------------------------------------------------------
#  Errors in plain language
# --------------------------------------------------------------------------

_PAIRS = {"(": ")", "[": "]", "{": "}"}


_CODE_WORDS = {"robot", "arm", "motor", "sleep", "clock", "plot", "print", "input"}


def _sentence(text):
    """Finish a message with a full stop, and give it a capital unless it starts with a piece of code."""
    text = str(text).strip()
    if not text:
        return text
    first = text.split(" ", 1)[0]
    looks_like_code = first in _CODE_WORDS or any(ch in first for ch in "._()[]'\"")
    if not looks_like_code:
        text = text[0].upper() + text[1:]
    return text if text[-1] in ".?!" else text + "."


def _explain(exc, line, raw, full):
    """What went wrong and what to do about it, for someone who has never seen a traceback."""
    at = "line " + str(line) if line else "your program"
    At = "Line " + str(line) if line else "Your program"
    suggestion = _re.search(r"Did you mean:? '([^']+)'", full)
    forgot = _re.search(r"Did you forget to import '([^']+)'", full)

    if isinstance(exc, RobotError):
        return _sentence(raw)
    if isinstance(exc, TabError):
        return At + " mixes tabs and spaces. Use spaces only: four for each level of indentation."
    if isinstance(exc, IndentationError):
        if "expected an indented block" in raw:
            return (
                At + " should be indented. The lines inside an if, while, for or def "
                "start four spaces further in than the line that opens the block."
            )
        if "unexpected indent" in raw:
            return At + " is indented, but the line above it does not open a block. Remove the extra spaces at the start of " + at + "."
        if "unindent does not match" in raw:
            return "The indentation of " + at + " does not line up with any line above it. Give every line in a block the same number of spaces."
        return "The indentation of " + at + " is not right. " + _sentence(raw)
    if isinstance(exc, SyntaxError):
        if "expected ':'" in raw:
            return At + " needs a colon at the end. Lines that open a block (if, else, while, for, def) end with a colon."
        never = _re.search(r"'(.)' was never closed", raw)
        if never:
            opener = never.group(1)
            return "The " + opener + " on " + at + " is never closed. Add the matching " + _PAIRS.get(opener, "bracket") + "."
        if "unterminated string literal" in raw or "unterminated f-string" in raw:
            return "The text on " + at + " is missing its closing quote."
        if "unterminated triple-quoted" in raw:
            return "The text that starts on " + at + " with three quotes is never closed. End it with three matching quotes."
        if "Maybe you meant '=='" in raw or "cannot assign to" in raw:
            return At + " uses = where Python expects ==. One = stores a value; two compare values."
        if "Missing parentheses in call to 'print'" in raw:
            return "print needs brackets on " + at + ": print(...)."
        if "unmatched" in raw or "does not match opening" in raw:
            return At + " has a closing bracket that does not match an opening one. Count the brackets on that line."
        if "forgot a comma" in raw:
            return "Python could not read " + at + ". A comma is probably missing between two values."
        if raw.startswith("invalid syntax") or "invalid decimal literal" in raw or "invalid character" in raw:
            return "Python could not read " + at + ". Look for a missing bracket, quote, comma or colon on that line or the one above it."
        return "Python could not read " + at + ". " + _sentence(raw)
    if isinstance(exc, UnboundLocalError):
        name = getattr(exc, "name", None) or "a variable"
        return (
            At + " uses " + repr(name) + " inside a function before giving it a value there. "
            "Give it a value first, or add a 'global' line if you mean the one outside the function."
        )
    if isinstance(exc, NameError):
        name = getattr(exc, "name", None)
        if not name:
            found = _re.search(r"name '([^']+)'", raw)
            name = found.group(1) if found else "?"
        start = "Python does not know the name " + repr(name) + "."
        if forgot:
            return start + " Add 'import " + forgot.group(1) + "' at the top of your program."
        if suggestion:
            return start + " Did you mean " + repr(suggestion.group(1)) + "?"
        return start + " Check the spelling, or give it a value before " + at + "."
    if isinstance(exc, TypeError):
        counted = _re.search(r"^(robot|arm|motor)\.(\w+)\(\) takes (?:from \d+ to )?(\d+) positional arguments? but (\d+) (?:was|were) given", raw)
        if counted:
            # Python counts the object itself as an argument. A learner does not.
            takes = int(counted.group(3)) - 1
            given = int(counted.group(4)) - 1
            want = "no arguments" if takes == 0 else "1 argument" if takes == 1 else str(takes) + " arguments"
            return counted.group(1) + "." + counted.group(2) + "() takes " + want + ", but " + str(given) + (" was" if given == 1 else " were") + " given."
    if isinstance(exc, ModuleNotFoundError):
        return "There is no module called " + repr(exc.name) + " here. Python's standard library and setpoint are available."
    if isinstance(exc, ZeroDivisionError):
        return At + " divides by zero. Check the value you divide by before dividing."
    if isinstance(exc, RecursionError):
        return "A function keeps calling itself and never stops (" + at + "). Give it a condition that ends the chain of calls."
    if isinstance(exc, AttributeError):
        if suggestion and "Did you mean" not in raw:
            return _sentence(raw) + " Did you mean " + repr(suggestion.group(1)) + "?"
        return _sentence(raw)
    if isinstance(exc, IndexError):
        return _sentence(raw) + " The position you asked for is past the end. A list of 4 items has positions 0 to 3."
    if isinstance(exc, KeyError):
        return "There is no entry " + raw + " in that dictionary."
    return _sentence(raw) if raw else type(exc).__name__ + " was raised on " + at + "."


def _describe(exc, source):
    lines = source.split("\n")

    def text_of(number):
        return lines[number - 1].strip() if 0 < number <= len(lines) else ""

    kind = type(exc).__name__
    error = {"type": kind}
    trace = []
    line = None
    raw = str(exc)

    if isinstance(exc, SyntaxError) and exc.filename == _FILE:
        line = exc.lineno
        raw = exc.msg or raw
        if exc.offset:
            error["column"] = exc.offset
            if exc.end_offset and exc.end_lineno == exc.lineno and exc.end_offset > exc.offset:
                error["endColumn"] = exc.end_offset
    else:
        last = None
        for frame in _traceback.extract_tb(exc.__traceback__):
            if frame.filename == _FILE:
                trace.append({"line": frame.lineno, "fn": frame.name, "source": text_of(frame.lineno)})
                last = frame
        trace = trace[-6:]
        if last is not None:
            line = last.lineno
            start = getattr(last, "colno", None)
            end = getattr(last, "end_colno", None)
            if start is not None and end is not None and getattr(last, "end_lineno", line) == line and end > start:
                error["column"] = start + 1
                error["endColumn"] = end + 1

    try:
        # Built by hand rather than with format_exception_only(), which drops the traceback and
        # with it Python's "Did you mean ...?" suggestions for misspelt names.
        summary = _traceback.TracebackException(type(exc), exc, exc.__traceback__, compact=True)
        full = "".join(summary.format_exception_only()).strip().split("\n")[-1]
    except Exception:
        full = kind + ": " + raw

    # A learner calls robot.wheels(), not _Rover.wheels(): say it their way.
    for hidden, shown in (("_Rover.", "robot."), ("_Arm.", "arm."), ("_Motor.", "motor.")):
        raw = raw.replace(hidden, shown)
        full = full.replace(hidden, shown)

    if isinstance(exc, _JsException) and str(getattr(exc, "name", "")).startswith("Setpoint"):
        # Raised on purpose by the simulator host, with a message already written for learners.
        kind = str(exc.name)[len("Setpoint"):]
        error["type"] = kind
        message = str(exc.message).replace("{line}", "line " + str(line) if line else "your loop")
        error["title"] = "Stopped on line " + str(line) if line else "Stopped"
    elif isinstance(exc, _JsException):
        message = "Something went wrong inside the simulator. " + _sentence(getattr(exc, "message", raw))
        error["title"] = "Simulator error"
    else:
        message = _explain(exc, line, raw, full)
        error["title"] = kind + " on line " + str(line) if line else kind
        # Python's own wording is worth showing only when the explanation above rephrased it.
        if raw and raw.rstrip(".").lower() not in message.lower():
            error["detail"] = full

    error["message"] = message
    if line:
        error["line"] = line
    if trace:
        error["trace"] = trace
    return error


# --------------------------------------------------------------------------
#  Running a program
# --------------------------------------------------------------------------


def _run(source, config_json):
    """Run a learner program. Returns JSON: {"status": "ok" | "time-limit" | "error", "error": {...}}."""
    global _last_namespace
    _configure(_json.loads(config_json))
    _random.seed(1)
    namespace = {
        "__name__": "__main__",
        "__builtins__": _builtins,
        "robot": robot,
        "arm": arm,
        "motor": motor,
        "sleep": sleep,
        "clock": clock,
        "plot": plot,
        "input": _no_input,
    }
    _last_namespace = namespace
    out = _Stream("stdout")
    err = _Stream("stderr")
    _sys.stdout = out
    _sys.stderr = err
    result = {"status": "ok"}
    try:
        exec(compile(source, _FILE, "exec"), namespace)
    except _RunEnded:
        result["status"] = "time-limit"
    except SystemExit:
        pass
    except BaseException as exc:
        result = {"status": "error", "error": _describe(exc, source)}
    finally:
        out.finish()
        err.finish()
        _sys.stdout = _Quiet()
        _sys.stderr = _Quiet()
    return _json.dumps(result)


class _Sim:
    """Ground truth about the finished run, for 'expr' checks. See docs/authoring/codelab.md."""

    def __init__(self, facts):
        for key, value in facts.items():
            setattr(self, key, tuple(value) if key in ("pose", "tip") else value)

    def __repr__(self):
        return "<sim: " + ", ".join(sorted(k for k in self.__dict__)) + ">"

    def trace(self, signal):
        """A recorded signal as a list of (time, value) pairs."""
        flat = _trace(signal).to_py()
        return list(zip(flat[0::2], flat[1::2]))

    def values(self, signal):
        """Just the values of a recorded signal."""
        return _trace(signal).to_py()[1::2]

    def series(self, name):
        """What the program sent to plot(name, ...), as (time, value) pairs."""
        return self.trace("plot:" + name)


def _check(expression, facts_json):
    """Evaluate one 'expr' check. Returns JSON: {"ok": bool} or {"ok": false, "error": "..."}."""
    namespace = dict(_last_namespace or {})
    namespace["sim"] = _Sim(_json.loads(facts_json))
    namespace.setdefault("math", _math)
    try:
        value = eval(compile(expression, "<check>", "eval"), namespace)
        return _json.dumps({"ok": bool(value)})
    except BaseException as exc:
        return _json.dumps({"ok": False, "error": type(exc).__name__ + ": " + str(exc)})
`;
