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

import array as _array
import ast as _ast
import builtins as _builtins
import collections as _collections
import difflib as _difflib
import inspect as _inspect
import itertools as _itertools
import json as _json
import math as _math
import numbers as _numbers
import random as _random
import re as _re
import sys as _sys
import time as _time
import traceback as _traceback
import types as _types

import _setpoint_host as _h
from pyodide.ffi import JsException as _JsException
from pyodide.ffi import run_sync as _run_sync
from pyodide.ffi import to_js as _to_js

__all__ = ["robot", "arm", "motor", "task", "sleep", "clock", "plot", "RobotError"]

_FILE = "main.py"
# Code from the toolbox is compiled under this name followed by the function's own: "toolbox:forward".
_TOOL_FILE = "toolbox:"


class RobotError(RuntimeError):
    """The robot cannot do what was asked."""


class _RunEnded(BaseException):
    """Raised inside sleep() when the run is over. It is not an error."""


class _Stuck(BaseException):
    """Raised inside a while loop that has kept the program busy for too long. Holds the loop, and what its condition gave."""

    def __init__(self, loop, value):
        BaseException.__init__(self, "the program was still running")
        self.loop = loop
        self.value = value


_state = {"backend": "sim", "kind": "rover", "caps": {}, "max_time": None, "drove": False, "loops": [], "notes": set(), "tools": {}, "tool_problems": {}, "tool_names": None, "no_task": None, "piloted": False, "task": {}, "arm": False, "armed": False, "patience": 4.0, "beat": 0, "spent": 0.0, "now": 0.0, "half": None, "searching": False}
_last_namespace = None
_last_source = ""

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
_arm_look = _h.arm_look
_motor_set = _h.motor_set
_motor_angle = _h.motor_angle
_motor_speed = _h.motor_speed
_sleep = _h.sleep
_sleep_async = _h.sleep_async
_clock = _h.clock
_plot = _h.plot
_plot_dot = _h.plot_dot
_plot_cloud = _h.plot_cloud
_plot_line = _h.plot_line
_plot_grid = _h.plot_grid
_plot_nothing = _h.plot_nothing
_out = _h.out
_trace = _h.trace
_labels = _h.labels
_task_start = _h.task_start
_task_scan = _h.task_scan
_task_random = _h.task_random

_THING = {"rover": "rover", "arm": "arm", "motor": "motor"}
_A_THING = {"rover": "a rover", "arm": "an arm", "motor": "a motor"}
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


_NO_ROBOT = "This lab has no robot: it is about the numbers."


def _no_robot():
    """Why a program without a robot cannot use one. In a settings search there is a rover, and the search has it."""
    if _state["searching"]:
        return "The search drives the rover in this lab. Your program only says what a moment of a run is worth, with " + _code("reward(s)") + "."
    return _NO_ROBOT


def _need(kind):
    have = _state["kind"]
    if have == "python":
        raise RobotError(_no_robot())
    # An arm can stand on something else, such as a rover: what counts is whether this run has one.
    if have != kind and not (kind == "arm" and _state["arm"]):
        raise RobotError(
            "This lab has no " + _THING[kind] + ". It has " + _A_THING[have] + ": use " + _OBJECT[have] + " here."
        )


def _part(cap, missing):
    if not _state["caps"].get(cap):
        raise RobotError("This robot has no " + missing + ".")


def _unknown(owner, obj, name):
    if _state["kind"] == "python":
        return RobotError(_no_robot())
    public = [n for n in dir(type(obj)) if not n.startswith("_")]
    close = _difflib.get_close_matches(name, public, n=1, cutoff=0.6)
    hint = " Did you mean " + owner + "." + close[0] + "?" if close else ""
    return AttributeError(owner + " has nothing called " + repr(name) + "." + hint)


# --------------------------------------------------------------------------
#  Notes: advice about a beginner's mistake, as a line in the console
# --------------------------------------------------------------------------


def _code(text):
    """Mark a piece of code inside a message. The console shows it in the code font."""
    return chr(96) + text + chr(96)


def _plain(value):
    """A number the way a learner would have typed it: 50, not 50.0."""
    value = float(value)
    if value == int(value) and abs(value) < 1e15:
        return str(int(value))
    return repr(round(value, 6))


def _grouped(value):
    value = float(value)
    if value == int(value) and abs(value) < 1e15:
        return format(int(value), ",")
    return format(round(value, 3), ",")


def _user_line():
    """The line of the learner's program that is running right now, or None."""
    frame = _sys._getframe(1)
    while frame is not None:
        if frame.f_code.co_filename == _FILE:
            return frame.f_lineno
        frame = frame.f_back
    return None


def _note(key, text, line=None):
    """Say something once per run. Shown in the console as a line from the lab, not from the program."""
    if key in _state["notes"]:
        return
    _state["notes"].add(key)
    _out("system", ("Line " + str(line) + ": " if line else "") + text)


def _long_sleep(seconds, limit):
    text = _code("sleep(" + _plain(seconds) + ")") + " waits " + _grouped(seconds) + " seconds"
    if seconds >= 120:
        minutes = seconds / 60
        if minutes >= 120:
            hours = minutes / 60
            text += ", which is " + ("" if hours == int(hours) else "about ") + _grouped(round(hours)) + " hours."
        else:
            text += ", which is " + ("" if minutes == int(minutes) else "about ") + str(round(minutes)) + " minutes."
    else:
        text += ", but this lab stops after " + _plain(limit) + "."
    # Thousands of seconds are almost always milliseconds from another language.
    if seconds >= 100 and seconds / 1000 <= limit:
        return text + " " + _code("sleep()") + " takes seconds: did you mean " + _code("sleep(" + _plain(seconds / 1000) + ")") + "?"
    return text + " " + _code("sleep()") + " takes seconds."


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
        left = _num(left, "robot.wheels(left, right)", "left")
        right = _num(right, "robot.wheels(left, right)", "right")
        if abs(left) > 1.000001 or abs(right) > 1.000001:
            over = left if abs(left) > 1.000001 else right
            _note(
                "wheels-range",
                "Wheel commands go from -1 to 1, so "
                + _plain(over)
                + " was treated as "
                + ("1 (full speed)." if over > 0 else "-1 (full speed backwards)."),
                _user_line(),
            )
        if _state["piloted"]:
            _note("piloted", "The lesson is driving in this lab. Your drive commands are ignored.")
        elif left != 0 or right != 0:
            _state["drove"] = True
        _wheels(left, right)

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
        return float(_heading())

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
        if q is None:
            raise TypeError(
                call + " needs a list of joint angles, such as [0.5, -1.0], and got None. None is what a function gives back "
                "when it found nothing, or when it ends without a " + _code("return") + "."
            )
        if isinstance(q, (str, bytes)) or not hasattr(q, "__iter__"):
            raise TypeError(call + " needs a list of joint angles, such as [0.5, -1.0], not " + _show(q) + ".")
        values = [_num(v, call, "joint " + str(i + 1)) for i, v in enumerate(q)]
        joints = len(self.LINKS)
        if len(values) != joints:
            raise ValueError("This arm has " + str(joints) + " joints: give " + str(joints) + " angles, in radians. " + call + " got " + str(len(values)) + ".")
        return values

    def joints(self):
        """Current joint angles, radians."""
        _need("arm")
        return [float(a) for a in _arm_joints().to_py()]

    def set_joints(self, q):
        """Command joint targets. The joints take time to get there, so sleep() afterwards."""
        _need("arm")
        _state["armed"] = True
        _arm_set(_to_js(self._angles(q, "arm.set_joints(q)")))

    def move_joints(self, q):
        """Command joint targets and wait until the arm arrives, or stops short: at a limit, or against something."""
        _need("arm")
        _arm_set(_to_js(self._angles(q, "arm.move_joints(q)")))
        while not _arm_arrived():
            sleep(0.01)

    def tip(self):
        """(x, y) of the end of the arm, metres: on the bench the wrist, from which the gripper hangs."""
        _need("arm")
        x, y = _arm_tip().to_py()
        return (float(x), float(y))

    def grip(self, closed=True):
        """Close (True) or open (False) the gripper. It takes 0.2 s on the bench, and this does not wait."""
        _need("arm")
        _arm_grip(bool(closed))

    def holding(self):
        """Name of the held object, or None."""
        _need("arm")
        return _arm_holding() or None

    def look(self):
        """(colour, kind, x) of what is on the pad, or None while the pad is empty."""
        _need("arm")
        seen = _arm_look()
        if seen is None:
            return None
        colour, kind, x = seen.to_py()
        return (colour or None, kind, float(x))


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


# The simulator writes a scan for task.scan_at() straight into this, one number a beam. A list of 36 readings made
# from it costs a quarter of what turning a JavaScript array into one does, and a particle filter asks for 120,000.
_task_out = _array.array("d", bytes(8 * 36))
_h.task_buffer(_task_out)


def _task_beams(count):
    """Make room for a scan of this many readings."""
    global _task_out
    if count != len(_task_out):
        _task_out = _array.array("d", bytes(8 * count))
        _h.task_buffer(_task_out)


def _places(told):
    """(name, numbers) of each place the lesson gives, as Python's own numbers."""
    return [(name, tuple(map(float, at))) for name, at in told.items()]


def _no_change(self, *args, **kwargs):
    raise RobotError("task values are given by the lesson and cannot be changed.")


class _Named(dict):
    """Things in the room by name: the bins, the stations. A dictionary to read."""

    def __init__(self, what, things):
        super().__init__(things)
        self.__dict__["_what"] = what

    __setitem__ = __delitem__ = __ior__ = clear = pop = popitem = setdefault = update = _no_change

    def __missing__(self, key):
        error = KeyError(key)
        # For _explain, which can say what there is.
        error.named = (self._what, list(self))
        raise error


class _Task:
    """What the lesson tells the robot: where it starts, and what is on the map. Read-only."""

    def __repr__(self):
        return "<what this lesson tells the robot>"

    def __getattr__(self, name):
        raise _unknown("task", self, name)

    def __setattr__(self, name, value):
        raise RobotError("task values are given by the lesson and cannot be changed.")

    def __delattr__(self, name):
        raise RobotError("task values are given by the lesson and cannot be changed.")

    @property
    def start(self):
        """(x, y, theta) where the rover starts, in the room's frame."""
        if _state["no_task"]:
            raise RobotError(_state["no_task"])
        pose = _task_start()
        if pose is None:
            raise RobotError("This rover is set down at random, so the lesson cannot say where it starts. Working that out is the program's job.")
        x, y, theta = pose.to_py()
        return (float(x), float(y), float(theta))

    def _given(self, what):
        """One of the facts about the room that hold for the whole run, or why the lesson does not have it."""
        if _state["no_task"]:
            raise RobotError(_state["no_task"])
        value = _state["task"].get(what)
        if value is None:
            if what == "goal":
                raise RobotError("There is no goal in this lesson's room, so there is no task.goal.")
            raise RobotError("This lesson gives no map of its room, so there is no task." + what + ".")
        return value

    @property
    def map(self):
        """The room as text, one string a row, the top row first: "#" is blocked, "." is free."""
        return self._given("map")

    @property
    def cell(self):
        """The size of one cell of the map, metres."""
        return self._given("cell")

    @property
    def top_left(self):
        """(x, y) of the map's top-left corner, in the room."""
        return self._given("top_left")

    @property
    def goal(self):
        """(x, y) of the middle of the goal, in the room."""
        return self._given("goal")

    @property
    def bins(self):
        """Where each bin is, by its colour: (x of its middle, height of the tops of its lips), metres."""
        bins = _state["task"].get("bins")
        if bins is None:
            if _state["backend"] != "sim" or _state["kind"] == "python":
                raise RobotError(_state["no_task"])
            raise RobotError("There are no bins in this scene.")
        return bins

    @property
    def stations(self):
        """The dock at each station, by its name: (x, y, theta), where to park and which way to face."""
        if _state["no_task"]:
            raise RobotError(_state["no_task"])
        stations = _state["task"].get("stations")
        if stations is None:
            raise RobotError("There are no stations in this scene.")
        return stations

    def scan_at(self, pose):
        """The readings a perfect scanner would give from pose = (x, y, theta), on the lesson's map."""
        if _state["no_task"]:
            raise RobotError(_state["no_task"])
        try:
            x, y, theta = pose
            # Adding 0.0 turns away text, which JavaScript would take for a number.
            seen = _task_scan(x + 0.0, y + 0.0, theta + 0.0)
        except (TypeError, ValueError):
            seen = False
        if not seen:
            raise RobotError("scan_at needs a pose: (x, y, theta).")
        return _task_out.tolist()

    def random_pose(self):
        """A random (x, y, theta) on open floor, at least 0.15 m from anything."""
        if _state["no_task"]:
            raise RobotError(_state["no_task"])
        _task_random()
        return (_task_out[0], _task_out[1], _task_out[2])


robot = _Rover()
arm = _Arm()
motor = _Motor()
task = _Task()


def sleep(seconds):
    """Let time pass. Simulated time in the simulator, real time on a robot."""
    seconds = _num(seconds, "sleep(seconds)", "seconds")
    if seconds < 0:
        raise ValueError("sleep(seconds): seconds cannot be negative.")
    if _state["kind"] == "python":
        _note("no-sleep", ("The runs are over when " + _code("reward(s)") + " looks at them, so " if _state["searching"] else "There is no robot here to wait for, so ") + _code("sleep()") + " does nothing in this lab.", _user_line())
    limit = _state["max_time"]
    if limit and seconds > limit:
        _note("long-sleep", _long_sleep(seconds, limit), _user_line())
    if _state["backend"] == "sim":
        ended = _sleep(seconds)
        if seconds > 0 and _state["kind"] != "python":
            _time_moved()
    else:
        ended = _run_sync(_sleep_async(seconds))
    if ended:
        raise _RunEnded()


def _time_moved():
    """Start counting again how long the program has been busy without time passing in the simulator."""
    _state["beat"] += 1
    _state["spent"] = 0.0
    _state["half"] = None
    _state["now"] = _time.perf_counter()


def clock():
    """Seconds since the program started."""
    if _state["searching"]:
        raise RobotError("There is no " + _code("clock()") + " in this lab: a search scores runs that are over. What a moment of a run was like is all in " + _code("s") + ".")
    return _clock()


def plot(name, value):
    """
    Show value under the name given: a number as a line over time, text as a band. In the room: (x, y) as a dot, a list
    of (x, y, theta) as a cloud, a list of (x, y) as a line, a list of strings as a grid over the map.
    """
    if _state["searching"]:
        raise RobotError(_code("plot()") + " has nowhere to draw in this lab. The chart shows what each run scored.")
    if _state["kind"] == "python":
        raise RobotError("This lab has no robot and no chart: it is about the numbers. Show one with " + _code("print()") + ".")
    if not isinstance(name, str):
        raise TypeError('plot(name, value): name must be text, such as "speed", not ' + _show(name) + ".")
    if isinstance(value, str):
        _plot(name, value)
        return
    if isinstance(value, (tuple, list, set, dict, range)) or hasattr(value, "__next__"):
        _draw(name, value)
        return
    if not isinstance(value, _numbers.Real):
        raise TypeError('plot(name, value): value must be a number or text, such as 0.25 or "follow", not ' + _show(value) + ".")
    _plot(name, _num(value, "plot(name, value)", "value"))


_DRAWS = "plot draws a dot from (x, y), a cloud from a list of (x, y, theta), a line from a list of (x, y) and a grid from a list of strings."


def _are_numbers(values):
    for value in values:
        if isinstance(value, str) or not isinstance(value, _numbers.Real):
            return False
    return True


def _draw(name, value):
    """Something for the stage. Each kind is told by its shape."""
    if not isinstance(value, (tuple, list)):
        raise TypeError(_DRAWS)
    if len(value) == 2 and _are_numbers(value):
        _plot_dot(name, _num(value[0], "plot(name, (x, y))", "x"), _num(value[1], "plot(name, (x, y))", "y"))
        return
    if len(value) == 0 and isinstance(value, list):
        # Nothing to draw: whatever stood under this name goes.
        _plot_nothing(name)
        return
    texts = sum(isinstance(one, str) for one in value)
    if value and texts == len(value):
        _plot_grid(name, "\n".join(value))
        return
    try:
        sizes = set(map(len, value))
        if texts == 0 and sizes in ({2}, {3}):
            draw = _plot_cloud if sizes == {3} else _plot_line
            draw(name, _array.array("f", [number for one in value for number in one]))
            return
    except (TypeError, OverflowError):
        pass
    raise TypeError(_DRAWS)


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
    _state["searching"] = bool(config.get("searching"))
    _state["max_time"] = config.get("maxTime")
    # Seconds of real time a program may be busy with no time passing in the simulator. With no robot, seconds in all.
    _state["patience"] = float(config.get("patience") or 4.0)
    _time_moved()
    _state["drove"] = False
    _state["arm"] = bool(config.get("arm"))
    _state["armed"] = False
    _state["piloted"] = bool(config.get("piloted"))
    _state["loops"] = []
    _state["notes"] = set()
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
    told = config.get("task") or {}
    # Why there is nothing about a room in the task object in this run, if there is nothing.
    if config["backend"] != "sim":
        _state["no_task"] = "This lesson's task data is only available in the simulator."
    elif config["kind"] == "python":
        _state["no_task"] = _no_robot()
    elif config["kind"] != "rover" and told.get("bins"):
        _state["no_task"] = "This lab has no rover. What the lesson tells the arm here is " + _code("task.bins") + "."
    elif config["kind"] != "rover":
        _state["no_task"] = "This lab has no rover, so there is nothing for " + _code("task") + " to say. It has " + _A_THING[config["kind"]] + ": use " + _OBJECT[config["kind"]] + " here."
    else:
        _state["no_task"] = None
        _task_beams(int(config.get("beams") or 36))
    _state["task"] = {
        "map": tuple(told["map"]) if told.get("map") else None,
        "cell": float(told["cell"]) if told.get("map") else None,
        # JavaScript has one kind of number, so a 1 would come as an int beside the floats of task.start.
        "top_left": tuple(map(float, told["topLeft"])) if told.get("map") else None,
        "goal": tuple(map(float, told["goal"])) if told.get("goal") else None,
        "bins": _Named("bins", _places(told["bins"])) if told.get("bins") else None,
        "stations": _Named("stations", _places(told["stations"])) if told.get("stations") else None,
    }


# --------------------------------------------------------------------------
#  Errors in plain language
# --------------------------------------------------------------------------

_PAIRS = {"(": ")", "[": "]", "{": "}"}

_INDENT_WHY = {
    "while": "so it repeats",
    "for": "so it repeats",
    "if": "so it only runs when the condition is true",
    "elif": "so it only runs when the condition is true",
    "else": "so it runs in that case",
    "def": "so it is part of the function",
}


_CODE_WORDS = {"robot", "arm", "motor", "task", "sleep", "clock", "plot", "print", "input"}


# How an arithmetic sign reads in a sentence: (verb, joining word).
_OPERATIONS = {
    "/": ("divides", "by"),
    "//": ("divides", "by"),
    "%": ("takes the remainder of", "divided by"),
    "*": ("multiplies", "by"),
    "@": ("multiplies", "by"),
    "+": ("adds", "to"),
    "-": ("takes", "away from"),
    "**": ("raises", "to the power of"),
}

_TYPE_WORDS = {
    "list": "a list",
    "tuple": "a tuple",
    "dict": "a dictionary",
    "set": "a set",
    "int": "a number",
    "float": "a number",
    "bool": "True or False",
    "str": "text",
    "NoneType": "None",
    "function": "a function",
    "method": "a function",
    "builtin_function_or_method": "a function",
}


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


def _failing(exc, source):
    """
    The piece of the program an exception came out of, as (expression, what it is part of, the names it can see).
    Python marks the exact columns, so 'grid[row]' is found inside a longer line, and 'grid[row][col]' around it.
    (None, None, {}) when it cannot be said.
    """
    found = None
    trail = exc.__traceback__
    for frame in _traceback.extract_tb(exc.__traceback__):
        file = frame.filename
        if file == _FILE or file.startswith(_TOOL_FILE):
            text = source if file == _FILE else (_state["tools"].get(file[len(_TOOL_FILE):]) or {}).get("source", "")
            found = (frame, trail.tb_frame, text)
        trail = trail.tb_next
    try:
        frame, scope, text = found
        where = (frame.lineno, frame.colno, frame.end_lineno, frame.end_colno)
        names = {**scope.f_globals, **scope.f_locals}
        for outer in _ast.walk(_ast.parse(text)):
            for inner in _ast.iter_child_nodes(outer):
                if isinstance(inner, _ast.expr) and (inner.lineno, inner.col_offset, inner.end_lineno, inner.end_col_offset) == where:
                    return inner, outer, names
    except Exception:
        pass
    return None, None, {}


_PLAIN_NODES = (_ast.Name, _ast.Constant, _ast.BinOp, _ast.UnaryOp, _ast.Subscript, _ast.Tuple, _ast.Load, _ast.operator, _ast.unaryop, _ast.Attribute)


def _worth(node, names):
    """The value of a piece of the program, worked out again. Only for names, numbers, arithmetic and lookups: nothing is called."""
    if not all(isinstance(inner, _PLAIN_NODES) for inner in _ast.walk(node)):
        raise ValueError("not a plain expression")
    return eval(compile(_ast.Expression(body=node), "<value>", "eval"), {"__builtins__": {}}, names)


def _looks_like(node, words):
    """Whether an index is named for a row or for a column: 'row - 1' looks like 'row'."""
    names = [inner.id.lower() for inner in _ast.walk(node) if isinstance(inner, _ast.Name)]
    return any(name in words or any(len(word) > 1 and word in name for word in words) for name in names)


_ROW_WORDS = ("row", "r", "y")
_COL_WORDS = ("col", "c", "x")


def _explain_index(node, around, names):
    """A lookup in a grid, grid[row][col], that missed: which of the two was off, or that they are the wrong way round."""
    try:
        if not isinstance(node, _ast.Subscript):
            return None
        # When the first lookup misses, Python points at that one alone.
        if isinstance(around, _ast.Subscript) and around.value is node:
            node = around
        double = isinstance(node.value, _ast.Subscript)
        grid_node = node.value.value if double else node.value
        first = node.value.slice if double else node.slice
        grid = _worth(grid_node, names)
        if not isinstance(grid, (list, tuple)) or not grid or not all(isinstance(line, (str, list, tuple)) for line in grid):
            return None
        name = _ast.unparse(grid_node)
        row = _worth(first, names)
        if not isinstance(row, int):
            return None
        missed = not -len(grid) <= row < len(grid)
        if missed:
            said = "There is no row " + str(row) + " in " + _code(name) + ": its rows run from 0 to " + str(len(grid) - 1) + "."
        elif double:
            col = _worth(node.slice, names)
            line = grid[row]
            if not isinstance(col, int) or -len(line) <= col < len(line):
                return None
            said = "There is no column " + str(col) + " in " + _code(name) + ": its columns run from 0 to " + str(len(line) - 1) + "."
        else:
            return None
        if double and _looks_like(first, _COL_WORDS) and _looks_like(node.slice, _ROW_WORDS):
            right = _code(name + "[" + _ast.unparse(node.slice) + "][" + _ast.unparse(first) + "]")
            return right + ": the row comes first, because " + _code(name) + " is a list of rows. " + said
        return said + " Check that a cell is on the grid before you look it up."
    except Exception:
        return None


def _explain_lookup(node, names):
    """A list used as a dictionary's key: say which name holds the list."""
    try:
        for inner in _ast.walk(node):
            key = inner.slice if isinstance(inner, _ast.Subscript) else inner.left if isinstance(inner, _ast.Compare) else None
            if key is not None and isinstance(_worth(key, names), list):
                return _code(_ast.unparse(key)) + " is a list, and a dictionary cannot be asked for a list. Look up one thing from it, such as a cell " + _code("(col, row)") + "."
    except Exception:
        pass
    return "A list cannot be a key in a dictionary, or go in a set. Use one thing from it, such as a cell " + _code("(col, row)") + "."


def _explain(exc, line, raw, full, node=None, around=None, names=None):
    """What went wrong and what to do about it, for someone who has never seen a traceback."""
    names = names or {}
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
            opener = _re.search(r"after (?:'(\w+)' statement|(function|class) definition) on line (\d+)", raw)
            if opener and line:
                word = opener.group(1) or ("def" if opener.group(2) == "function" else "class")
                why = _INDENT_WHY.get(word, "so it belongs to that block")
                return At + " should be indented under the " + _code(word) + " on line " + opener.group(3) + ", " + why + "."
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
        # Python does not fill in exc.name for this error, so the name is read out of its message.
        name = getattr(exc, "name", None)
        if not name:
            found = _re.search(r"variable '([^']+)'", raw)
            name = found.group(1) if found else None
        what = repr(name) if name else "a name"
        it = repr(name) if name else "that name"
        # Is there one of that name outside the function? Then the learner most likely meant that one.
        frame = exc.__traceback__
        while frame is not None and frame.tb_next is not None:
            frame = frame.tb_next
        outside = bool(name) and frame is not None and name in frame.tb_frame.f_globals
        said = At + " reads " + what + " before the function it is in has given it a value. "
        if outside:
            return (
                said + "A function that sets " + it + " anywhere inside it does not look at the " + it + " outside. "
                "To use that one, make 'global " + name + "' the first line of the function."
            )
        return said + "Move the line that sets " + it + " above " + at + "."
    if isinstance(exc, NameError):
        name = getattr(exc, "name", None)
        if not name:
            found = _re.search(r"name '([^']+)'", raw)
            name = found.group(1) if found else "?"
        start = "Python does not know the name " + repr(name) + "."
        if _state["searching"]:
            what = _reward["name"]
            if name in _FIELDS:
                return start + " It is one of the fields of " + _code(what) + ": write " + _code(what + "." + name) + "."
            if name == "line_error":
                return start + " In this lab it is already worked out: write " + _code(what + ".error") + "."
        if forgot:
            return start + " Add 'import " + forgot.group(1) + "' at the top of your program."
        if suggestion:
            return start + " Did you mean " + repr(suggestion.group(1)) + "?"
        return start + " Check the spelling, or give it a value before " + at + "."
    if isinstance(exc, TypeError):
        counted = _re.search(r"^(robot|arm|motor|task)\.(\w+)\(\) takes (?:from \d+ to )?(\d+) positional arguments? but (\d+) (?:was|were) given", raw)
        if counted:
            # Python counts the object itself as an argument. A learner does not.
            takes = int(counted.group(3)) - 1
            given = int(counted.group(4)) - 1
            want = "no arguments" if takes == 0 else "1 argument" if takes == 1 else str(takes) + " arguments"
            return counted.group(1) + "." + counted.group(2) + "() takes " + want + ", but " + str(given) + (" was" if given == 1 else " were") + " given."
        missing = _re.search(r"^(robot|arm|motor|task)\.(\w+)\(\) (missing \d+ required positional arguments?: .+)$", raw)
        if missing:
            # Say the call as it is written, with its arguments named: robot.drive(v, w).
            owner = {"robot": robot, "arm": arm, "motor": motor, "task": task}[missing.group(1)]
            try:
                names = ", ".join(_inspect.signature(getattr(owner, missing.group(2))).parameters)
            except Exception:
                names = ""
            return missing.group(1) + "." + missing.group(2) + "(" + names + "): " + missing.group(3).rstrip(".") + "."
        if "complex" in raw:
            return (
                At + " has a complex number where an ordinary number is needed. Python makes one when it takes the square root "
                "of a negative number with " + _code("** 0.5") + ". Print the number under the root: it should not be negative."
            )
        operands = _re.search(r"unsupported operand type\(s\) for (\S+): '([\w.]+)' and '([\w.]+)'", raw, _re.I)
        if operands:
            op, left, right = operands.group(1), operands.group(2), operands.group(3)
            op = {"**": "**", "pow()": "**"}.get(op, op.rstrip("="))
            did = _OPERATIONS.get(op, "uses " + _code(op) + " on")
            first, second = _TYPE_WORDS.get(left, "a " + left), _TYPE_WORDS.get(right, "a " + right)
            if op == "-":
                # "a - b" takes b away from a.
                first, second = second, first
            said = At + " " + did[0] + " " + first + " " + did[1] + " " + second + ". Python cannot do that."
            kinds = (left, right)
            if "list" in kinds or "tuple" in kinds:
                return (
                    said + " A list holds many values, and arithmetic works on one number at a time. Make one number from it first, "
                    "for example " + _code("sum(readings) / len(readings)") + " for an average, or go through it with a " + _code("for") + " loop."
                )
            if "NoneType" in kinds:
                return said + " None is what a function gives back when it has no " + _code("return") + " line, and what a name holds before it is given a value."
            if "str" in kinds:
                return said + " Turn text into a number first with " + _code("float()") + " or " + _code("int()") + "."
            if "function" in kinds or "method" in kinds or "builtin_function_or_method" in kinds:
                return said + " A function has to be called to give a value: add brackets after its name."
            return said
        if raw.endswith("object is not callable") and isinstance(node, _ast.Call) and _state["searching"] and _dotted(node.func) in [_reward["name"] + "." + field for field in _FIELDS]:
            return _code(_dotted(node.func)) + " is a number, not a function: write it without the brackets."
        if raw.startswith("unhashable type: 'list'"):
            return _explain_lookup(node, names)
        if "indices must be integers or slices, not tuple" in raw:
            return "A list is looked up with one number at a time. For a cell " + _code("(col, row)") + " of a grid that is " + _code("grid[row][col]") + ": the row first."
        if raw == "'tuple' object does not support item assignment" and _state["task"].get("map"):
            return At + " changes something that cannot be changed. If it is " + _code("task.map") + ", make a copy first with " + _code("list(task.map)") + "."
        if raw == "'str' object does not support item assignment":
            return At + " changes one letter of a piece of text, and Python does not allow that. Build a new one: " + _code('line[:col] + "#" + line[col + 1:]') + "."
        if "NoneType" in raw and ("has no len()" in raw or "is not iterable" in raw or "non-iterable" in raw or "is not subscriptable" in raw):
            return At + " uses None as if it held something. None is what a function gives back when it found nothing, or when it ends without a " + _code("return") + "."
    if isinstance(exc, ValueError) and raw == "Total of weights must be greater than zero":
        return "Every weight is 0, so there is nothing to choose from: every guess scored 0. Make the score less strict, or give every weight a very small number to start from."
    if isinstance(exc, ImportError) and getattr(exc, "name", None) == "toolbox":
        return _explain_toolbox(exc, raw)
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
        grid = _explain_index(node, around, names)
        if grid:
            return grid
        return _sentence(raw) + " The position you asked for is past the end. A list of 4 items has positions 0 to 3."
    if isinstance(exc, KeyError) and getattr(exc, "named", None):
        what, names = exc.named
        names = [repr(name) for name in names]
        by = "colour" if what == "bins" else "name"
        return "There is no " + what[:-1] + " called " + raw + ". " + _code("task." + what) + " is looked up by " + by + ": " + ", ".join(names[:-1]) + " or " + names[-1] + "."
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
    tool = None
    raw = str(exc)

    if isinstance(exc, _Stuck):
        return _describe_stuck(exc, source)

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
                tool = None
            elif frame.filename.startswith(_TOOL_FILE):
                # The error is inside a toolbox function: the line to explain is in there, not in the program.
                tool = frame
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
    for hidden, shown in (("_Rover.", "robot."), ("_Arm.", "arm."), ("_Motor.", "motor."), ("_Task.", "task.")):
        raw = raw.replace(hidden, shown)
        full = full.replace(hidden, shown)

    if isinstance(exc, _JsException) and str(getattr(exc, "name", "")).startswith("Setpoint"):
        # Raised on purpose by the simulator host, with a message already written for learners.
        kind = str(exc.name)[len("Setpoint"):]
        error["type"] = kind
        told = tool.lineno if tool else line
        message = str(exc.message).replace("{line}", "line " + str(told) if told else "your loop")
        outside = _sleep_after_loop(source, line) if kind == "NoSleep" and line and not tool else None
        if outside:
            message += (
                " Your sleep() on line " + str(outside[0]) + " comes after the loop. Line " + str(outside[0])
                + " should be indented under the " + _code(outside[1]) + " on line " + str(outside[2]) + ", so it repeats."
            )
        error["title"] = "Stopped on line " + str(line) if line else "Stopped"
    elif isinstance(exc, _JsException):
        message = "Something went wrong inside the simulator. " + _sentence(getattr(exc, "message", raw))
        error["title"] = "Simulator error"
    else:
        message = _explain(exc, tool.lineno if tool else line, raw, full, *_failing(exc, source))
        error["title"] = kind + " on line " + str(line) if line else kind
        # Python's own wording is worth showing only when the explanation above rephrased it.
        # A call's argument names and a colon are not a rephrasing: "robot.drive(v, w): missing ..." says what Python said.
        plain = lambda text: _re.sub(r"\([^)]*\)|:", "", text).lower()
        if raw and raw.rstrip(".").lower() not in message.lower() and plain(raw.rstrip(".")) not in plain(message):
            error["detail"] = full

    if tool:
        name = tool.filename[len(_TOOL_FILE):]
        # "In forward() from your toolbox, line 6: Line 6 divides by zero" says the line twice.
        start = "Line " + str(tool.lineno) + " "
        if message.startswith(start):
            message = "It " + message[len(start):]
        message = _tool_where(name, tool.lineno) + message
        error["title"] = kind + " in " + name + "()"
        error["toolbox"] = {"name": name, "line": tool.lineno}

    error["message"] = message
    if line:
        error["line"] = line
    if trace:
        error["trace"] = trace
    return error


def _describe_stuck(exc, source):
    """A loop that never ended, as an error that points at the loop."""
    loop = exc.loop
    message = _explain_stuck(exc)
    error = {"type": "Stuck", "title": "Stopped on line " + str(loop["line"])}
    if loop["file"] == _FILE:
        error["line"] = loop["line"]
        outside = _sleep_after_loop(source, loop["line"]) if _state["kind"] != "python" else None
        if outside:
            message += (
                " Your sleep() on line " + str(outside[0]) + " comes after the loop. Line " + str(outside[0])
                + " should be indented under the " + _code(outside[1]) + " on line " + str(outside[2]) + ", so it repeats."
            )
    else:
        name = loop["file"][len(_TOOL_FILE):]
        message = _tool_where(name, loop["line"]) + message
        error["title"] = "Stopped in " + name + "()"
        error["toolbox"] = {"name": name, "line": loop["line"]}
        for frame in _traceback.extract_tb(exc.__traceback__):
            if frame.filename == _FILE:
                error["line"] = frame.lineno
    error["message"] = message
    return error


# --------------------------------------------------------------------------
#  The toolbox: functions from earlier labs, importable as a module
# --------------------------------------------------------------------------


def _tool_owner(name):
    """'forward() from your toolbox (written in 3.4)', or 'the course's forward() (from lesson 3.4)'."""
    entry = _state["tools"].get(name) or {}
    lesson = entry.get("lesson")
    if entry.get("own", True):
        return _code(name + "()") + " from your toolbox" + (" (written in " + lesson + ")" if lesson else "")
    return "the course's " + _code(name + "()") + (" (from lesson " + lesson + ")" if lesson else "")


def _tool_where(name, line):
    return "In " + _tool_owner(name) + ", line " + str(line) + ": "


def _explain_toolbox(exc, raw):
    """An import from the toolbox that did not work."""
    names = _state["tool_names"]
    if names is None:
        return "This lab has no toolbox, so there is nothing to import from it. Write the function in this program."
    wanted = getattr(exc, "name_from", None)
    if not wanted:
        found = _re.search(r"cannot import name '([^']+)'", raw)
        wanted = found.group(1) if found else None
    if wanted and wanted in _state["tool_problems"]:
        return _state["tool_problems"][wanted]
    held = [_code(name + "()") for name in names if name not in _state["tool_problems"]]
    if not held:
        holds = "Your toolbox is empty in this lab."
    elif len(held) == 1:
        holds = "Your toolbox in this lab holds " + held[0] + "."
    else:
        holds = "Your toolbox in this lab holds " + ", ".join(held[:-1]) + " and " + held[-1] + "."
    if not wanted:
        return holds
    close = _difflib.get_close_matches(wanted, names, 1)
    return holds + " There is no " + _code(wanted) + " in it." + (" Did you mean " + _code(close[0]) + "?" if close else "")


def _tool_problem(entry, exc):
    """Why a toolbox function could not be loaded, for the learner who then tries to import it."""
    name = entry["name"]
    line = None
    raw = str(exc)
    if isinstance(exc, SyntaxError):
        line = exc.lineno
        raw = exc.msg or raw
    else:
        for frame in _traceback.extract_tb(exc.__traceback__):
            if frame.filename == _TOOL_FILE + name:
                line = frame.lineno
    try:
        full = "".join(_traceback.format_exception_only(type(exc), exc)).strip().split("\n")[-1]
    except Exception:
        full = type(exc).__name__ + ": " + raw
    if isinstance(exc, _JsException):
        why = _sentence(getattr(exc, "message", raw))
    else:
        why = _explain(exc, line, raw, full)
    owner = _tool_owner(name)
    return owner[0].upper() + owner[1:] + " could not be loaded. " + why + (" Open the toolbox to fix it." if entry.get("own", True) else "")


def _listed(words):
    """'a', 'a and b', 'a, b and c'."""
    return words[0] if len(words) == 1 else ", ".join(words[:-1]) + " and " + words[-1]


def _imported_tools(source):
    """The toolbox names a program imports. None when it takes the whole module, or cannot be read."""
    try:
        tree = _ast.parse(source)
    except Exception:
        return set()
    names = set()
    for node in _ast.walk(tree):
        if isinstance(node, _ast.ImportFrom) and node.module == "toolbox" and not node.level:
            for alias in node.names:
                if alias.name == "*":
                    return None
                names.add(alias.name)
        elif isinstance(node, _ast.Import) and any(alias.name == "toolbox" for alias in node.names):
            return None
    return names


def _install_toolbox(entries, source):
    """
    Build this run's toolbox module from the functions the lab hands over: a list of
    {"name", "lesson", "source", "own"}. None means the lab has no toolbox, and importing it is an error.
    """
    _sys.modules.pop("toolbox", None)
    _state["tools"] = {}
    _state["tool_problems"] = {}
    _state["tool_names"] = None
    if entries is None:
        return
    module = _types.ModuleType("toolbox", "Functions from earlier labs.")
    _sys.modules["toolbox"] = module
    _state["tool_names"] = [entry["name"] for entry in entries]
    for entry in entries:
        _state["tools"][entry["name"]] = entry

    # One function may import another, so keep going round for as long as another one loads.
    waiting = list(entries)
    while waiting:
        failed = []
        for entry in waiting:
            name = entry["name"]
            space = {
                "__name__": "toolbox",
                "__builtins__": _builtins,
                "robot": robot,
                "arm": arm,
                "motor": motor,
                "task": task,
                "sleep": sleep,
                "clock": clock,
                "plot": plot,
                "input": _no_input,
                "__setpoint_test__": _tested,
            }
            try:
                exec(_prepare(entry["source"], _TOOL_FILE + name), space)
                if not callable(space.get(name)):
                    raise NameError("there is no function called " + name + " in it")
            except _RunEnded:
                raise
            except BaseException as exc:
                failed.append((entry, exc))
                continue
            setattr(module, name, space[name])
        if len(failed) == len(waiting):
            for entry, exc in failed:
                _state["tool_problems"][entry["name"]] = _tool_problem(entry, exc)
            break
        waiting = [entry for entry, exc in failed]

    # Say so when the course's version stands in for one the learner has not finished.
    used = _imported_tools(source)
    borrowed = [
        entry for entry in entries
        if not entry.get("own", True) and not entry.get("meant") and entry["name"] not in _state["tool_problems"] and (used is None or entry["name"] in used)
    ]
    if borrowed:
        lessons = []
        for entry in borrowed:
            if entry.get("lesson") and entry["lesson"] not in lessons:
                lessons.append(entry["lesson"])
        lessons.sort(key=lambda lesson: [int(part) for part in _re.findall(r"\d+", lesson)])
        text = "Using the course's " + _listed([_code(entry["name"] + "()") for entry in borrowed]) + "."
        if lessons:
            text += " Yours from " + _listed(lessons) + (" isn't" if len(borrowed) == 1 else " aren't") + " finished yet."
        _note("toolbox", text)


def _defines(stmt):
    """The names one top-level statement gives a value to."""
    if isinstance(stmt, (_ast.FunctionDef, _ast.AsyncFunctionDef, _ast.ClassDef)):
        return [stmt.name]
    if isinstance(stmt, _ast.Assign):
        targets = stmt.targets
    elif isinstance(stmt, (_ast.AnnAssign, _ast.AugAssign)):
        targets = [stmt.target]
    elif isinstance(stmt, _ast.Import):
        return [alias.asname or alias.name.split(".")[0] for alias in stmt.names]
    elif isinstance(stmt, _ast.ImportFrom):
        return [alias.asname or alias.name for alias in stmt.names if alias.name != "*"]
    else:
        return []
    names = []
    for target in targets:
        for node in _ast.walk(target):
            if isinstance(node, _ast.Name):
                names.append(node.id)
    return names


def _needs(stmt, tables):
    """
    The names of the program a top-level statement reads. In a function its own parameters and variables are not
    among them, even where the program uses the same word: update_pose(pose, ...) does not need the program's pose.
    """
    if not isinstance(stmt, (_ast.FunctionDef, _ast.AsyncFunctionDef)):
        return [node.id for node in _ast.walk(stmt) if isinstance(node, _ast.Name)]
    # Decorators, defaults and annotations are worked out where the function is written, not inside it.
    args = stmt.args
    every = args.posonlyargs + args.args + args.kwonlyargs + [arg for arg in (args.vararg, args.kwarg) if arg]
    outside = stmt.decorator_list + args.defaults + [d for d in args.kw_defaults if d] + [arg.annotation for arg in every if arg.annotation] + ([stmt.returns] if stmt.returns else [])
    names = [node.id for part in outside for node in _ast.walk(part) if isinstance(node, _ast.Name)]
    first = min([stmt.lineno] + [d.lineno for d in stmt.decorator_list])
    inside = [table for table in tables if table.get_name() == stmt.name and table.get_lineno() in (first, stmt.lineno)]
    while inside:
        table = inside.pop()
        names.extend(symbol.get_name() for symbol in table.get_symbols() if symbol.is_global())
        inside.extend(table.get_children())
    return names


def _extract(source, names):
    """
    The text of each named top-level function with what it needs to stand alone: the functions it calls, the
    module-level values it reads and the imports it uses, in the order the program has them, with the comment
    lines directly above each. Returns {name: text}; a name the program does not define as a function is left out.
    """
    import symtable

    tree = _ast.parse(source)
    tables = symtable.symtable(source, "main.py", "exec").get_children()
    lines = source.split("\n")
    defined = {}
    for stmt in tree.body:
        for name in _defines(stmt):
            defined.setdefault(name, []).append(stmt)

    out = {}
    for wanted in names:
        if not any(isinstance(stmt, (_ast.FunctionDef, _ast.AsyncFunctionDef)) for stmt in defined.get(wanted, ())):
            continue
        keep = set()
        seen = set()
        queue = [wanted]
        while queue:
            name = queue.pop()
            if name in seen:
                continue
            seen.add(name)
            for stmt in defined.get(name, ()):
                first = min([stmt.lineno] + [d.lineno for d in getattr(stmt, "decorator_list", [])])
                if first in keep:
                    continue
                # Comment lines that sit directly on top of it belong to it.
                while first > 1 and lines[first - 2].startswith("#"):
                    first -= 1
                keep.update(range(first, (stmt.end_lineno or stmt.lineno) + 1))
                queue.extend(_needs(stmt, tables))
        # An import from the toolbox brings only the names used here: a function should not depend on what another one needs.
        trimmed = {}
        for stmt in tree.body:
            if stmt.lineno in keep and isinstance(stmt, _ast.ImportFrom) and stmt.module == "toolbox" and not stmt.level and stmt.names[0].name != "*":
                used = [alias for alias in stmt.names if (alias.asname or alias.name) in seen]
                if used and len(used) < len(stmt.names):
                    trimmed[stmt.lineno] = "from toolbox import " + ", ".join(alias.name + (" as " + alias.asname if alias.asname else "") for alias in used)
                    keep.difference_update(range(stmt.lineno + 1, (stmt.end_lineno or stmt.lineno) + 1))
        text = []
        before = None
        for number in sorted(keep):
            if before is not None and number != before + 1:
                text.append("")
            text.append(trimmed.get(number) or lines[number - 1].rstrip())
            before = number
        out[wanted] = "\n".join(text) + "\n"
    return out


# --------------------------------------------------------------------------
#  Running a program
# --------------------------------------------------------------------------


# --------------------------------------------------------------------------
#  Reading the program before it runs
# --------------------------------------------------------------------------


def _dotted(node):
    """'robot.stop' for the expression robot.stop, None for anything that is not a plain dotted name."""
    if isinstance(node, _ast.Name):
        return node.id
    if isinstance(node, _ast.Attribute):
        owner = _dotted(node.value)
        return owner + "." + node.attr if owner else None
    return None


def _is_sleep(node):
    if not isinstance(node, _ast.Call):
        return False
    name = _dotted(node.func)
    return name == "sleep" or (name is not None and name.endswith(".sleep"))


def _range_in_centimetres(test):
    """True when a condition compares robot.range() with a number no reading can reach."""
    for node in _ast.walk(test):
        if not isinstance(node, _ast.Compare):
            continue
        sides = [node.left] + list(node.comparators)
        reads = any(isinstance(side, _ast.Call) and _dotted(side.func) == "robot.range" for side in sides)
        big = any(
            isinstance(side, _ast.Constant) and isinstance(side.value, (int, float)) and not isinstance(side.value, bool) and side.value > 5
            for side in sides
        )
        if reads and big:
            return True
    return False


def _hidden(name, args, like):
    call = _ast.Call(func=_ast.Name(id=name, ctx=_ast.Load()), args=args, keywords=[])
    return _ast.copy_location(call, like)


class _Lint(_ast.NodeTransformer):
    """
    Adds two quiet observers to a learner program. Neither changes what it does.
    A line that only names something (robot.stop without brackets) reports itself when it is reached,
    and every while loop counts how often its condition was checked and whether it was ever true.
    """

    def __init__(self, file=_FILE):
        self.file = file
        self.loops = []

    def visit_Expr(self, node):
        self.generic_visit(node)
        if self.file != _FILE:
            return node
        name = _dotted(node.value)
        if name is None:
            return node
        node.value = _hidden("__setpoint_named__", [_ast.Constant(node.lineno), _ast.Constant(name), node.value], node.value)
        return node

    def visit_While(self, node):
        self.generic_visit(node)
        self.loops.append({
            "file": self.file, "line": node.lineno, "end": node.end_lineno or node.lineno, "test": node.test,
            "sleeps": any(_is_sleep(inner) for inner in _ast.walk(node)),
            "tests": 0, "ran": False, "metres": _range_in_centimetres(node.test), "beat": -1, "since": 0,
        })
        node.test = _hidden("__setpoint_test__", [_ast.Constant(len(_state["loops"]) + len(self.loops) - 1), node.test], node.test)
        return node


def _named(line, name, value):
    if callable(value):
        try:
            needed = [
                p.name
                for p in _inspect.signature(value).parameters.values()
                if p.default is p.empty and p.kind in (p.POSITIONAL_ONLY, p.POSITIONAL_OR_KEYWORD)
            ]
        except (TypeError, ValueError):
            needed = []
        _note(
            "named-" + str(line),
            "Line " + str(line) + " names " + _code(name) + " but does not run it. Add brackets to run it: "
            + _code(name + "(" + ", ".join(needed) + ")") + ".",
        )
    return value


def _tested(index, value):
    record = _state["loops"][index]
    record["tests"] += 1
    if value:
        record["ran"] = True
    if record["beat"] != _state["beat"]:
        record["beat"] = _state["beat"]
        record["since"] = 0
    record["since"] += 1
    if record["since"] % 16 == 0 and _state["backend"] == "sim":
        _still_going(record, value)
    return value


def _still_going(record, value):
    """
    Called now and then by a loop that has gone round without time passing. Once the program has been busy for as long
    as the lab allows, it is stopped here, where the loop that never ends can be named. A stretch in which the whole
    page was asleep counts as a second at most.
    """
    now = _time.perf_counter()
    _state["spent"] += min(now - _state["now"], 1.0)
    _state["now"] = now
    if _state["half"] is None:
        if _state["spent"] >= _state["patience"] / 2:
            _state["half"] = [loop["since"] if loop["beat"] == _state["beat"] else 0 for loop in _state["loops"]]
        return
    if _state["spent"] < _state["patience"]:
        return
    # Which loop? The outermost one the program is in that has gone round more than once lately. The loops inside it
    # end, each time; the loops around it have been waiting for it.
    frames = []
    frame = _sys._getframe(1)
    while frame is not None:
        frames.append((frame.f_code.co_filename, frame.f_lineno))
        frame = frame.f_back
    for file, line in reversed(frames):
        for loop, before in zip(_state["loops"], _state["half"]):
            if loop["file"] == file and loop["line"] <= line <= loop["end"] and loop["beat"] == _state["beat"] and loop["since"] > before + 1:
                raise _Stuck(loop, value if loop is record else None)
    raise _Stuck(record, value)


def _explain_stuck(exc):
    """What to look at in a loop that never ended."""
    loop = exc.loop
    test = loop["test"]
    value = exc.value
    shown = _code(_ast.unparse(test))
    moves = _state["kind"] != "python"
    text = "Your program was still running after " + _plain(_state["patience"]) + " s, going round the loop on line " + str(loop["line"]) + ". "
    if isinstance(test, _ast.Constant) and test.value:
        if not moves:
            return text + _code("while " + _ast.unparse(test)) + " never ends by itself: it needs a " + _code("break") + "."
        if loop["sleeps"]:
            return text + "The " + _code("sleep()") + " inside it was never reached, and time only moves inside " + _code("sleep()") + "."
        return (
            text + _code("while " + _ast.unparse(test)) + " never ends by itself. Put " + _code("sleep(0.02)") + " inside it if the robot "
            "should go on, because time only moves there, or a " + _code("break") + " to leave it."
        )
    if any(isinstance(node, _ast.Call) and _dotted(node.func) == "clock" for node in _ast.walk(test)):
        return text + "It repeats while " + shown + ", and the clock only moves inside " + _code("sleep()") + ". Put " + _code("sleep(0.02)") + " inside the loop."
    if isinstance(test, _ast.Name) and hasattr(value, "__len__") and not isinstance(value, str):
        many = len(value)
        text += "It repeats while there is something in " + shown + ", which holds " + ("1 thing" if many == 1 else _grouped(many) + " things") + " by now. "
        if many > 1000:
            return text + "Does the loop put the same things in again and again?"
        return text + "Does the loop take something out of it each time round?"
    called = {id(node.func) for node in _ast.walk(test) if isinstance(node, _ast.Call)}
    names = []
    for node in _ast.walk(test):
        if isinstance(node, _ast.Name) and id(node) not in called and node.id not in names and node.id not in _CODE_WORDS:
            names.append(node.id)
    text += "It repeats while " + shown + ". "
    if _state["searching"] and names and set(names) == {_reward["name"]}:
        what = _code(_reward["name"])
        return text + what + " is one moment of a run that is over, so it never changes. To look at it once, write " + _code("if") + " in place of " + _code("while") + "."
    if len(names) == 1:
        text += "Does " + _code(names[0]) + " change each time round the loop?"
    elif names:
        text += "Does " + ", ".join(_code(name) for name in names[:-1]) + " or " + _code(names[-1]) + " change each time round the loop?"
    if moves and (_state["drove"] or loop["sleeps"]):
        text += " Time only moves inside " + _code("sleep()") + (", and the one in this loop was never reached." if loop["sleeps"] else ".")
    return text.strip()


def _prepare(source, file=_FILE):
    """Compile a learner program, or a toolbox function, with the observers above when they can be added."""
    tree = _ast.parse(source, file, "exec")
    try:
        lint = _Lint(file)
        code = compile(_ast.fix_missing_locations(lint.visit(tree)), file, "exec")
        _state["loops"].extend(lint.loops)
        return code
    except SyntaxError:
        raise
    except Exception:
        return compile(source, file, "exec")


def _sleep_after_loop(source, line):
    """
    For a loop that never sleeps: is there a sleep() straight after it, one level too far out?
    Returns (line of the sleep, "while" or "for", line of the loop) for the innermost loop round the given line.
    """
    try:
        tree = _ast.parse(source)
    except Exception:
        return None
    found = None
    for parent in _ast.walk(tree):
        for field in ("body", "orelse", "finalbody"):
            block = getattr(parent, field, None)
            if not isinstance(block, list):
                continue
            for i, stmt in enumerate(block[:-1]):
                if not isinstance(stmt, (_ast.While, _ast.For)) or not stmt.lineno <= line <= (stmt.end_lineno or stmt.lineno):
                    continue
                after = block[i + 1]
                if not (isinstance(after, _ast.Expr) and _is_sleep(after.value)):
                    continue
                if any(_is_sleep(inner) for inner in _ast.walk(stmt)):
                    continue
                if found is None or stmt.lineno > found[2]:
                    found = (after.lineno, "while" if isinstance(stmt, _ast.While) else "for", stmt.lineno)
    return found


def _afterthoughts():
    """The program ended without any time passing. Say why, when the reason is one of the usual two."""
    if _state["backend"] != "sim" or _clock() > 0:
        return
    for record in _state["loops"]:
        if record["file"] == _FILE and record["tests"] == 1 and not record["ran"]:
            text = "Your loop's condition was false the first time it was checked, so its body never ran."
            if record["metres"]:
                text += " " + _code("robot.range()") + " is in metres."
            _note("loop-never-ran", text, record["line"])
            return
    if _state["drove"]:
        _note("no-time", "No time passed while the wheels were on. Time only passes inside " + _code("sleep()") + ".")
    elif _state["armed"]:
        _note("no-time", "No time passed after " + _code("arm.set_joints()") + ", so the arm never moved. Time only passes inside " + _code("sleep()") + ".")


def _names():
    """The names a program starts with."""
    return {
        "__name__": "__main__",
        "__builtins__": _builtins,
        "robot": robot,
        "arm": arm,
        "motor": motor,
        "task": task,
        "sleep": sleep,
        "clock": clock,
        "plot": plot,
        "input": _no_input,
        "__setpoint_named__": _named,
        "__setpoint_test__": _tested,
    }


def _run(source, config_json):
    """Run a learner program. Returns JSON: {"status": "ok" | "time-limit" | "error", "error": {...}}."""
    global _last_namespace, _last_source
    config = _json.loads(config_json)
    _last_source = source
    _configure(config)
    _random.seed(config.get("seed", 1))
    namespace = _last_namespace = _names()
    out = _Stream("stdout")
    err = _Stream("stderr")
    _sys.stdout = out
    _sys.stderr = err
    result = {"status": "ok"}
    try:
        _install_toolbox(config.get("toolbox"), source)
        exec(_prepare(source), namespace)
    except _RunEnded:
        result["status"] = "time-limit"
    except SystemExit:
        pass
    except BaseException as exc:
        result = {"status": "error", "error": _describe(exc, source)}
        # A lab's notes may still have something to say, and they ask what kind of error it was.
        _time_moved()
    finally:
        if result["status"] == "ok":
            try:
                _afterthoughts()
            except Exception:
                pass
        out.finish()
        err.finish()
        _sys.stdout = _Quiet()
        _sys.stderr = _Quiet()
    if result["status"] != "error" and config.get("saves"):
        # A lab that saves functions to the toolbox: hand back their text. The lab keeps it only if the run passes.
        try:
            result["saved"] = _extract(source, config["saves"])
        except Exception:
            pass
    return _json.dumps(result)


# --------------------------------------------------------------------------
#  A settings search: the program's reward(s) says what runs that are over were worth (lesson 10.4)
# --------------------------------------------------------------------------

_FIELDS = ("on_line", "speed", "turn", "progress", "error")
# Lines a search shows of what the program prints. A reward runs three hundred thousand times.
_FEW_LINES = 10
_COUNT_WORDS = ("no", "one", "two", "three", "four", "five")

_reward = {"name": "s", "call": None, "source": "", "earned": [], "calls": 0, "lines": 0, "more": 0, "out": None, "err": None}


class _Moment(_collections.namedtuple("_Moment", _FIELDS)):
    """What reward(s) is given: one moment of a run. It is over, so it can be read and not changed."""

    __slots__ = ()

    def __getattr__(self, name):
        what = _reward["name"]
        raise AttributeError(_code(what) + ' has no field "' + name + '". Its fields are on_line, speed, turn, progress and error.')

    def __setattr__(self, name, value):
        what = _reward["name"]
        raise AttributeError(_code(what + "." + name) + " cannot be changed: " + _code(what) + " is what happened in a run that is over. Read it, and return a number.")

    def __getitem__(self, key):
        what = _reward["name"]
        raise TypeError(_code(what) + " is not a list or a dictionary. Write a field after a point: " + _code(what + "." + (key if key in _FIELDS else "speed")) + ".")

    def __repr__(self):
        return _reward["name"] + "(on_line=" + str(self.on_line) + ", speed=" + format(self.speed, ".3f") + ", turn=" + format(self.turn, ".2f") + ", progress=" + format(self.progress, ".5f") + ", error=" + format(self.error, ".2f") + ")"


def _say(*values, **how):
    """print() in a search: the first few lines, and a count of the rest."""
    if _reward["lines"] < _FEW_LINES or how.get("file") is not None:
        _reward["lines"] += 1
        print(*values, **how)
    else:
        _reward["more"] += 1


def _reward_error(kind, title, message, line=None):
    error = {"type": kind, "title": title, "message": message}
    if line:
        error["line"] = line
    return _json.dumps({"status": "error", "error": error})


def _reward_node(source):
    """The function called reward, as it is written: the last one of that name, which is the one Python keeps."""
    found = None
    try:
        for node in _ast.parse(source).body:
            if isinstance(node, _ast.FunctionDef) and node.name == "reward":
                found = node
    except SyntaxError:
        pass
    return found


def _reward_returns(node):
    """The return lines of a function, without those of a function inside it."""
    found = []
    waiting = list(node.body)
    while waiting:
        one = waiting.pop(0)
        if isinstance(one, _ast.Return):
            found.append(one)
        elif not isinstance(one, (_ast.FunctionDef, _ast.Lambda, _ast.ClassDef)):
            waiting.extend(_ast.iter_child_nodes(one))
    return sorted(found, key=lambda one: one.lineno)


def _reward_shape():
    """What the page wants to know about how the reward is written, for its remarks on a search."""
    shape = {"dead": None, "after": None, "returns": 0, "uses": [], "progress": False}
    node = _reward_node(_reward["source"])
    if node is None:
        return shape
    returns = _reward_returns(node)
    fields = lambda tree: {one.attr for one in _ast.walk(tree) if isinstance(one, _ast.Attribute) and isinstance(one.value, _ast.Name) and one.value.id == _reward["name"]}
    shape["returns"] = len(returns)
    shape["uses"] = [name for name in _FIELDS if name in fields(node)]
    # The last thing written is a return with the progress in it: what somebody adds under a reward that is still there.
    shape["progress"] = bool(returns) and returns[-1].value is not None and "progress" in fields(returns[-1].value)
    for parent in _ast.walk(node):
        for field in ("body", "orelse", "finalbody"):
            block = getattr(parent, field, None)
            for one, below in zip(block, block[1:]) if isinstance(block, list) else ():
                if isinstance(one, _ast.Return) and shape["dead"] is None:
                    shape["dead"] = below.lineno
                    shape["after"] = one.lineno
    return shape


def _reward_open(source, config_json):
    """Run the program once, for the reward function in it. Returns JSON, as _run does."""
    global _last_namespace, _last_source
    config = _json.loads(config_json)
    _reward.update(name="s", call=None, source=source, earned=[], calls=0, lines=0, more=0)
    _last_source = source
    _configure(config)
    _random.seed(config.get("seed", 1))
    namespace = _last_namespace = _names()
    namespace["print"] = _say
    _reward["out"] = _sys.stdout = _Stream("stdout")
    _reward["err"] = _sys.stderr = _Stream("stderr")
    try:
        exec(_prepare(source), namespace)
    except SystemExit:
        pass
    except BaseException as exc:
        return _json.dumps({"status": "error", "error": _describe(exc, source)})
    call = namespace.get("reward")
    node = _reward_node(source)
    line = node.lineno if node else None
    if call is None:
        close = [name for name, value in namespace.items() if callable(value) and "reward" in name.lower()]
        said = "The search looks for a function called " + _code("reward") + ", and your program has none. "
        said += "Is it " + _code(close[0]) + "? The name has to match." if close else "Start it with " + _code("def reward(s):") + "."
        return _reward_error("NoReward", "No reward(s) to search with", said)
    if not callable(call):
        return _reward_error("NoReward", "reward is not a function", _code("reward") + " is " + _show_plain(call) + " in your program. It has to be a function: " + _code("def reward(s):") + ".", line)
    try:
        given = _inspect.signature(call)
        try:
            given.bind(None)
        except TypeError:
            return _reward_error("NoReward", "reward takes one thing", "The search calls " + _code("reward") + " with one thing, the moment to score. Write its first line as " + _code("def reward(s):") + ".", line)
        _reward["name"] = next(iter(given.parameters))
    except (ValueError, StopIteration):
        pass
    _reward["call"] = call
    return _json.dumps({"status": "ok"})


def _show_plain(value):
    if isinstance(value, _numbers.Real) and not isinstance(value, bool):
        return "the number " + _plain(value)
    return str(value) if isinstance(value, bool) else _show(value)


def _bad_reward(moments, earned):
    """Which of the values reward(s) returned cannot be added up, and what to do about it."""
    node = _reward_node(_reward["source"])
    line = node.lineno if node else None
    returns = _reward_returns(node) if node else []
    called = "reward(" + _reward["name"] + ")"
    every = " It has to return a number every time"
    for moment, value in zip(moments, earned):
        if value is None:
            bare = [one for one in returns if one.value is None]
            if node and not returns:
                return _reward_error("NoReturn", called + " returned None", _code(called) + " returned None." + every + ", and it has no " + _code("return") + " line. End it with " + _code("return") + " and a number.", line)
            if bare:
                return _reward_error("NoReturn", called + " returned None", _code(called) + " returned None." + every + ": the " + _code("return") + " on line " + str(bare[0].lineno) + " has nothing after it.", bare[0].lineno)
            said = _code(called) + " returned None." + every + ": is a " + _code("return") + " missing on one path?"
            # The path is easy to name when it goes with being on the line or off it.
            none = {one.on_line for one, given in zip(moments, earned) if given is None}
            some = {one.on_line for one, given in zip(moments, earned) if given is not None}
            if len(none) == 1 and some and none.isdisjoint(some):
                said += " It gave None whenever " + _code(_reward["name"] + ".on_line") + " was " + str(none.pop()) + "."
            return _reward_error("NoReturn", called + " returned None", said, line)
        only = returns[0].lineno if len(returns) == 1 else line
        if isinstance(value, str) or not isinstance(value, _numbers.Real):
            what = _TYPE_WORDS.get(type(value).__name__) or _show(value)
            said = _code(called) + " returned " + (_show(value) if isinstance(value, str) else what) + "." + every + "."
            if isinstance(value, tuple):
                many = _COUNT_WORDS[len(value)] if len(value) < len(_COUNT_WORDS) else str(len(value))
                said = _code(called) + " returned " + many + (" value" if len(value) == 1 else " values") + ", because of the comma. " + every.strip() + ": write its decimals after a point, and add two rewards with " + _code("+") + "."
            elif callable(value):
                said += " Did you leave out the brackets that call it?"
            return _reward_error("NotANumber", called + " did not return a number", said, only)
        number = float(value) if value != value or abs(value) < 1e300 else _math.inf
        if number != number or number == _math.inf:
            return _reward_error("NotANumber", called + " did not return an ordinary number", _code(called) + " returned " + ("a number too big to add up" if number == _math.inf else "nan, which is not a number") + ". Check what it divides by, and what it multiplies.", only)
    return _reward_error("NotANumber", "The rewards do not add up", "The rewards of one run add up to more than a computer number can hold. Make " + _code(called) + " smaller.", line)


def _reward_score(block, room, count):
    """
    What one run earned: the sum of reward(s) over its moments. The run comes as five columns back to back, each with
    space for room moments, of which count are used. Returns the number, or JSON when it cannot be worked out.
    """
    try:
        numbers = block.to_py()
        columns = [numbers[i * room:i * room + count].tolist() for i in range(5)]
        columns[0] = map(bool, columns[0])
        moments = list(map(_Moment._make, zip(*columns)))
        _time_moved()
        earned = list(map(_reward["call"], moments))
        _reward["calls"] += count
    except BaseException as exc:
        return _json.dumps({"status": "error", "error": _describe(exc, _reward["source"])})
    try:
        total = _math.fsum(earned)
    except (TypeError, ValueError, OverflowError):
        total = None
    if total is None or total != total or total in (_math.inf, -_math.inf):
        return _bad_reward(moments, earned)
    _reward["earned"] = earned
    return total


def _reward_climb(every):
    """How the score of the run just added up grew: after each so many moments, and at the end. As JSON."""
    sums = list(_itertools.accumulate(map(float, _reward["earned"])))
    climb = sums[every - 1::every]
    if sums and len(sums) % every:
        climb.append(sums[-1])
    return _json.dumps([round(value, 4) for value in climb])


def _reward_close():
    """The search is over. Returns JSON: how the reward is written, for the page's remarks."""
    if _reward["more"]:
        _reward["out"].finish()
        said = "Your program printed " + format(_reward["more"], ",") + (" more line." if _reward["more"] == 1 else " more lines.")
        if _reward["calls"]:
            said += " A search calls " + _code("reward()") + " for every moment of every run, " + format(_reward["calls"], ",") + " times here, so only the first " + str(_FEW_LINES) + " are shown."
        _out("system", said)
    for name in ("out", "err"):
        if _reward[name]:
            _reward[name].finish()
            _reward[name] = None
    _sys.stdout = _Quiet()
    _sys.stderr = _Quiet()
    try:
        shape = _reward_shape()
    except Exception:
        shape = None
    _reward.update(call=None, earned=[])
    return _json.dumps(shape)


class _Sim:
    """Ground truth about the finished run, for 'expr' checks. See docs/authoring/codelab.md."""

    def __init__(self, facts):
        for key, value in facts.items():
            setattr(self, key, tuple(value) if key in ("pose", "tip") else value)

    def __repr__(self):
        return "<sim: " + ", ".join(sorted(k for k in self.__dict__)) + ">"

    def trace(self, signal):
        """A recorded signal as a list of (time, value) pairs. A series of text gives its text."""
        flat = _trace(signal).to_py()
        return list(zip(flat[0::2], self._named(signal, flat[1::2])))

    def values(self, signal):
        """Just the values of a recorded signal."""
        return self._named(signal, _trace(signal).to_py()[1::2])

    def _named(self, signal, values):
        # A series the program plotted as text is kept as numbers: the place of each piece of text among those it used.
        names = list(_labels(signal).to_py()) if signal.startswith("plot:") else []
        return [names[int(v)] for v in values] if names else values

    def series(self, name):
        """What the program sent to plot(name, ...), as (time, value) pairs."""
        return self.trace("plot:" + name)


def _shape(name):
    """
    The outline a program declares for a 'trail-near' check: a list of (x, y) pairs in a variable.
    Returns JSON: {"points": [[x, y], ...]} or {"error": "..."} in words for the learner.
    """
    space = _last_namespace or {}
    if name not in space:
        return _json.dumps({"error": "Your program has no list called " + _code(name) + ". Write your corners as " + _code(name + " = [(0, 0), (1, 0), (1, 1)]") + "."})
    like = " should be a list of (x, y) pairs, like " + _code("[(0, 0), (1, 0), (1, 1)]") + "."
    try:
        points = []
        for pair in space[name]:
            x, y = pair
            if isinstance(x, bool) or isinstance(y, bool) or not isinstance(x, _numbers.Real) or not isinstance(y, _numbers.Real):
                raise TypeError("not a number")
            if not (_math.isfinite(x) and _math.isfinite(y)):
                raise ValueError("not finite")
            points.append([float(x), float(y)])
    except Exception:
        return _json.dumps({"error": _code(name) + like})
    if len(points) < 2:
        return _json.dumps({"error": _code(name) + " needs at least two corners."})
    return _json.dumps({"points": points})


def _check_space(facts_json):
    """What an 'expr' check, a note or a sentence with {...} in it can see: the learner's names, sim and math."""
    namespace = dict(_last_namespace or {})
    sim = _Sim(_json.loads(facts_json))
    # The program's own text, for a lab that wants to remark on how something was written.
    sim.source = _last_source
    namespace["sim"] = sim
    namespace.setdefault("math", _math)
    return namespace


def _values(names_json):
    """The values of top-level variables, for the run log. Returns JSON: {name: number, truth value or text}."""
    space = _last_namespace or {}
    out = {}
    for name in _json.loads(names_json):
        if name not in space:
            continue
        value = space[name]
        if isinstance(value, bool) or isinstance(value, str):
            out[name] = value
        elif isinstance(value, _numbers.Real) and _math.isfinite(value):
            out[name] = value if isinstance(value, int) and abs(value) < 2**53 else float(value)
        else:
            try:
                out[name] = repr(value)[:40]
            except Exception:
                pass
    return _json.dumps(out)


def _fill(text, facts_json):
    """Fill in the {...} parts of a sentence, as an f-string would, from the learner's names. The text as written if that fails."""
    try:
        return str(eval(compile("f" + repr(text), "<text>", "eval"), _check_space(facts_json)))
    except BaseException:
        return text


def _check(expression, facts_json):
    """Evaluate one 'expr' check. Returns JSON: {"ok": bool} or {"ok": false, "error": "..."}."""
    namespace = _check_space(facts_json)
    _time_moved()
    try:
        value = eval(compile(expression, "<check>", "eval"), namespace)
        return _json.dumps({"ok": bool(value)})
    except _Stuck as exc:
        return _json.dumps({"ok": False, "error": "The loop on line " + str(exc.loop["line"]) + " never ended"})
    except BaseException as exc:
        return _json.dumps({"ok": False, "error": type(exc).__name__ + ": " + str(exc)})
`;
