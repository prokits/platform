# The learner-facing robot API (v1)

This is the contract between the code lab (Python in the browser), the simulator, and real hardware.
The same learner program must run unchanged against the simulated rover and a real one.
Names here are final; if you need to add something, add it, but do not rename or change the meaning of what is listed.

Design intent: small, honest, physical. Units are SI (metres, seconds, radians) unless a name says otherwise.
Nothing is hidden behind magic: the "convenience" moves are built from the primitives, and later lessons have
learners re-implement them.

## Rover (two-wheeled differential-drive robot)

```python
from setpoint import robot, sleep, clock, plot   # also available as globals without importing

# --- acting -----------------------------------------------------------------
robot.wheels(left, right)     # wheel commands as a fraction of full speed, each -1.0 .. 1.0
robot.drive(v, w)             # forward speed in m/s and turn rate in rad/s (positive = counter-clockwise / left)
robot.stop()                  # same as robot.wheels(0, 0)
robot.led(r, g, b)            # status light, each 0..1
robot.beep(hz=880, seconds=0.1)

# --- sensing ----------------------------------------------------------------
robot.range()                 # front distance sensor, metres. Returns robot.RANGE_MAX when nothing is in range
robot.line()                  # list of reflectance readings, left to right: 1.0 = bright floor, 0.0 = dark tape
robot.encoders()              # (left_ticks, right_ticks) since the program started; go negative in reverse
robot.bumper()                # True while the robot is pressed against something
robot.heading()               # gyro heading in radians: 0 when the program starts, counter-clockwise positive, unbounded (it drifts when noise is on)
robot.scan()                  # list of distances from a 360° scanner, starting straight ahead, counter-clockwise (when the robot has one)

# --- simulator only ---------------------------------------------------------
robot.pose()                  # (x, y, theta) ground truth. On real hardware this raises: a real robot does not know where it is

# --- constants (the robot's own spec sheet) ---------------------------------
robot.WHEEL_BASE              # distance between the wheels, m
robot.WHEEL_RADIUS            # m
robot.TICKS_PER_REV           # encoder counts per wheel revolution
robot.MAX_SPEED               # wheel rim speed at full command, m/s
robot.RANGE_MAX               # m

# --- time and output --------------------------------------------------------
sleep(seconds)                # let time pass. In the simulator this advances simulated time; on hardware it really waits
clock()                       # seconds since the program started
plot(name, value)             # add a point (clock(), value) to the series called `name`. A number is charted; text ("follow") is drawn
                              # as bands of colour in the lab's recorder strip. One kind per series: mixing them is an error
print(...)                    # goes to the console panel
```

Semantics that both backends must honour:

- Commands are **latched**: `robot.wheels(0.5, 0.5)` keeps the wheels turning until another command arrives. Time only passes in `sleep()`.
- When the program ends (normally, by error, or because the learner pressed Stop) the robot is stopped. On hardware this is also enforced by a firmware watchdog: no command for 500 ms means stop.
- Sensor calls return the latest reading and take no (simulated) time.
- `robot.wheels` clamps to ±1. `robot.drive` scales both wheels down together when a wheel would exceed full speed, so the commanded curvature is preserved.
- `robot.drive(v, w)` always takes both numbers. Called with one, the error names the call and what is missing: "robot.drive(v, w): missing 1 required positional argument: 'w'."

From lesson 5.4 on, the steering signal of every line follower is a toolbox function the learner writes there, and the course keeps a copy of (`src/lib/python/course-toolbox.ts`):

```python
def line_error():
    s = robot.line()
    return s[-1] - s[0]       # right outer reading minus left outer: positive means the tape is to the left, so turn left
```

It is -1 to 1 on any number of sensors, and 0 both when the rover is centred and when it has lost the tape altogether.

What the code lab adds around a program, without changing what any call means (the exact wording is in [codelab.md](./codelab.md#beginner-slips)):

- When `robot.wheels` clamps, the console says so once per run, with the line: "Wheel commands go from -1 to 1, so 50 was treated as 1 (full speed)."
- A `sleep()` longer than the lab's time limit runs until the limit, and the console says how long was asked for.
- A function named on a line by itself but not called (`robot.stop` without brackets) does nothing, as in any Python; the console points at the line and shows the call.
- `robot.heading()` is the turn since the program started, not a direction in the room: a rover that starts facing up the screen reads 0, as a real gyro does when it is switched on. The simulator's ground truth (`robot.pose()`, the Heading readout, the `heading` signal that checks and the recorder read, the `final-heading` check) stays in room coordinates.
- In the simulator Python's `random` module starts from the same seed on every run (1, or the `seed` of the variant being run), so a program that uses it behaves the same each time it is checked. A run on a real robot starts from seed 1 too.

## The toolbox (functions the learner wrote in earlier labs)

`from toolbox import forward, turn` brings in functions the learner saved in earlier labs, or the course's version of one they have not finished. The lab builds the `toolbox` module at the start of every run, the same way in the simulator and on a real robot, from the names in its `toolbox` prop. A lab without that prop has no such module, and importing it is an error that says so. The names are fixed by the course (course-plan.md §6.2). How saving, versions and the drawer work is in [codelab.md](codelab.md#the-toolbox-functions-kept-between-labs).

## Arm (planar arm used in the manipulation chapters; simulator only in v1)

```python
from setpoint import arm

arm.joints()                  # current joint angles, radians, as a list
arm.set_joints([q1, q2, ...]) # command joint targets; joints move at a limited speed, so sleep() to let them get there
arm.move_joints([q1, q2, ...])# blocking: command and wait until the arm arrives
arm.tip()                     # (x, y) of the tool tip, m
arm.grip(True | False)        # close / open the gripper
arm.holding()                 # name of the held object, or None
arm.LINKS                     # list of link lengths, m
arm.LIMITS                    # list of (min, max) joint limits, rad
```

## Motor (single DC motor with an encoder, for the feedback-control chapters; simulator only in v1)

```python
from setpoint import motor

motor.set(u)                  # drive input in volts, clamped to ±motor.MAX_INPUT
motor.angle()                 # shaft angle, rad
motor.speed()                 # shaft speed, rad/s
motor.MAX_INPUT
```

## Hardware link (what the firmware must be able to do for the rover API)

Minimum for a kit to count as a "Setpoint rover": two driven wheels with direction control, one forward-facing distance sensor.
Optional and feature-detected: wheel encoders, line sensors (2 to 5), bumper switch, gyro/IMU, RGB LED, buzzer.
If a learner calls a method the connected robot lacks, raise a clear Python error that names the missing part
("This robot has no line sensor.").
