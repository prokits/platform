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
plot(name, (x, y))            # a cyan dot at that place in the room. Dots of one name build up (nothing is drawn on hardware)
plot(name, [(x, y, theta)])   # a cloud: a small violet arrow for each pose in the list. It replaces the last one of that name
plot(name, [(x, y)])          # a yellow line through these places. It replaces the last one of that name
plot(name, ["..#", ...])      # a grid laid over the room, a string for each row, as task.map is. It replaces the last one of that name
plot(name, [])                # takes the cloud, the line or the grid of that name away
print(...)                    # goes to the console panel
```

Semantics that both backends must honour:

- Commands are **latched**: `robot.wheels(0.5, 0.5)` keeps the wheels turning until another command arrives. Time only passes in `sleep()`.
- When the program ends (normally, by error, or because the learner pressed Stop) the robot is stopped. On hardware this is also enforced by a firmware watchdog: no command for 500 ms means stop.
- Sensor calls return the latest reading and take no (simulated) time.
- `robot.wheels` clamps to ±1. `robot.drive` scales both wheels down together when a wheel would exceed full speed, so the commanded curvature is preserved.
- `plot("est_x", x)`, `plot("est_y", y)` and `plot("est_theta", theta)` are the pose the program believes in, in the room's frame: ordinary series that the lab also draws as a violet ghost rover beside the true one. See [codelab.md](codelab.md#the-ghost-est_x-est_y-est_theta).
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

## Task (what the lesson tells the robot; simulator only in v1)

```python
from setpoint import task     # also available as a global without importing

task.start                    # (x, y, theta): where the rover starts, in the room's frame
task.scan_at(pose)            # the readings a perfect scanner would give from pose = (x, y, theta), on the lesson's map
task.random_pose()            # a random (x, y, theta) on open floor, at least 0.15 m from anything
task.map                      # the room as rows of text, the top row first: "#" is blocked, "." is free
task.cell                     # the side of one cell of the map, m
task.top_left                 # (x, y): the map's top-left corner, in the room's frame
task.goal                     # (x, y): the middle of the goal, in the room's frame
```

These are the facts a lesson gives the robot, not things it senses: that is why they are not on `robot`.

- **Read-only.** `task.start = ...` raises "task values are given by the lesson and cannot be changed."
- **`task.start`** is a tuple in the room's frame: origin at the room's centre, x to the right, y up the screen, theta anticlockwise from +x in radians. In a run with `start: "random"` the lesson does not know it either, and reading it raises "This rover is set down at random, so the lesson cannot say where it starts. Working that out is the program's job."
- **`task.scan_at(pose)`** gives the same beams as `robot.scan()`: as many as the rover's scanner has (36 on a rover without one), straight ahead first, then counter-clockwise, from the middle of the rover, `robot.RANGE_MAX` where nothing is in range, and no noise. On a rover whose scanner has no noise, `task.scan_at(robot.pose())` is `robot.scan()`. It knows the walls and the things that stand still; glass and moving objects are not on the map. From inside something, or outside the walls, every reading is 0, so such a guess scores badly by itself. Anything but three numbers raises "scan_at needs a pose: (x, y, theta)."
- **`task.random_pose()`** is drawn evenly over the open floor, facing anywhere from -π to π, from a stream of its own: a run draws the same poses every time, another `seed` draws others, and asking for poses changes nothing else about the run (neither the sensors' noise nor Python's `random`).
- **`task.map`** is a tuple of strings, so it cannot be changed by accident: `grid = list(task.map)` is a copy whose rows can be replaced. `task.map[row][col]` is one cell, the row first; rows count down from the top and columns from the left, both from 0. A cell is blocked when any part of an obstacle lies in it. The walls are the map's edge. In `plan-flat` it is 22 rows of 26, 80 cells blocked. Only some rooms have one: elsewhere `task.map`, `task.cell` and `task.top_left` raise "This lesson gives no map of its room, so there is no task.map." How a scene gets a map is in [codelab.md](codelab.md#the-map-a-lesson-gives-taskmap). A box that is put down while the program runs is not on it.
- **`task.goal`** is the room's first goal, whatever the lab checks. In a room with none it raises "There is no goal in this lesson's room, so there is no task.goal."
- **None of them takes time**, and `scan_at` is made to be called a great deal: see "How fast a filter runs" in [codelab.md](codelab.md#how-fast-a-filter-runs).
- **On a real robot** every one of them raises "This lesson's task data is only available in the simulator." In an arm, motor or no-robot lab, the error says that there is no rover.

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
