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
task.stations                 # {"shelf": (x, y, theta), ...}: each station's dock, where to park and which way to face (a rover with an arm)
```

These are the facts a lesson gives the robot, not things it senses: that is why they are not on `robot`.

- **Read-only.** `task.start = ...` raises "task values are given by the lesson and cannot be changed."
- **`task.start`** is a tuple in the room's frame: origin at the room's centre, x to the right, y up the screen, theta anticlockwise from +x in radians. In a run with `start: "random"` the lesson does not know it either, and reading it raises "This rover is set down at random, so the lesson cannot say where it starts. Working that out is the program's job."
- **`task.scan_at(pose)`** gives the same beams as `robot.scan()`: as many as the rover's scanner has (36 on a rover without one), straight ahead first, then counter-clockwise, from the middle of the rover, `robot.RANGE_MAX` where nothing is in range, and no noise. On a rover whose scanner has no noise, `task.scan_at(robot.pose())` is `robot.scan()`. It knows the walls and the things that stand still; glass and moving objects are not on the map. From inside something, or outside the walls, every reading is 0, so such a guess scores badly by itself. Anything but three numbers raises "scan_at needs a pose: (x, y, theta)."
- **`task.random_pose()`** is drawn evenly over the open floor, facing anywhere from -π to π, from a stream of its own: a run draws the same poses every time, another `seed` draws others, and asking for poses changes nothing else about the run (neither the sensors' noise nor Python's `random`).
- **`task.map`** is a tuple of strings, so it cannot be changed by accident: `grid = list(task.map)` is a copy whose rows can be replaced. `task.map[row][col]` is one cell, the row first; rows count down from the top and columns from the left, both from 0. A cell is blocked when any part of an obstacle lies in it. The walls are the map's edge. In `plan-flat` it is 22 rows of 26, 80 cells blocked. Only some rooms have one: elsewhere `task.map`, `task.cell` and `task.top_left` raise "This lesson gives no map of its room, so there is no task.map." How a scene gets a map is in [codelab.md](codelab.md#the-map-a-lesson-gives-taskmap). A box that is put down while the program runs is not on it.
- **`task.goal`** is the room's first goal, whatever the lab checks. In a room with none it raises "There is no goal in this lesson's room, so there is no task.goal."
- **`task.stations`** can be read and not changed. In a room without stations it raises "There are no stations in this scene.", and for a name that is none "There is no station called 'desk'. `task.stations` is looked up by name: 'shelf' or 'table'."
- **None of them takes time**, and `scan_at` is made to be called a great deal: see "How fast a filter runs" in [codelab.md](codelab.md#how-fast-a-filter-runs).
- **On a real robot** every one of them raises "This lesson's task data is only available in the simulator." In an arm, motor or no-robot lab, the error says that there is no rover.

## The toolbox (functions the learner wrote in earlier labs)

`from toolbox import forward, turn` brings in functions the learner saved in earlier labs, or the course's version of one they have not finished. The lab builds the `toolbox` module at the start of every run, the same way in the simulator and on a real robot, from the names in its `toolbox` prop. A lab without that prop has no such module, and importing it is an error that says so. The names are fixed by the course (course-plan.md §6.2). How saving, versions and the drawer work is in [codelab.md](codelab.md#the-toolbox-functions-kept-between-labs).

## Arm (the bench arm of chapter 9; simulator only in v1)

```python
from setpoint import arm

arm.joints()                  # [shoulder, elbow]: the joint angles now, radians
arm.set_joints([q1, q2])      # start turning to these angles and go straight on; sleep() to let the arm get there
arm.move_joints([q1, q2])     # the same, and wait until the arm arrives, or until something stops it
arm.tip()                     # (x, y) of the hand (the wrist), metres from the shoulder
arm.grip(True | False)        # close / open the fingers; takes 0.2 s and does not wait
arm.holding()                 # what the fingers hold, such as "red box", or None
arm.look()                    # (colour, kind, x) of the item on the pad, or None while the pad is empty (benches with a camera)
arm.LINKS                     # [0.15, 0.20]: the upper arm and the forearm, m
arm.LIMITS                    # [(-0.35, 3.49), (-2.6, 2.6)]: how far the shoulder and the elbow turn, rad
```

```python
from setpoint import task

task.bins                     # {"red": (-0.12, -0.04), ...}: each bin's middle and the height of its lips, m (sorting bench)
```

- **Angles.** The shoulder's is measured from level, pointing right, counter-clockwise; the elbow's from the line of the upper arm, counter-clockwise. So the forearm points at `q1 + q2`. The arm starts straight up, at (π/2, 0), unless the lesson says otherwise.
- **Places** are in metres from the shoulder, x to the right and y up. The table top is at y = -0.10. The gripper hangs straight down from the hand whatever the joints do, and its fingertips meet 5 cm below it.
- **Moves.** Both joints arrive together, the one with further to go at 2 rad/s. `set_joints` while the arm is moving gives it a new place to go from where it is. An angle past a limit is taken as the limit, and the console says so. A move to where the arm already is takes no time.
- **Any pair of numbers will do**: a list, or the tuple `ik` returns. None raises "arm.move_joints(q) needs a list of joint angles, such as [0.5, -1.0], and got None. …" and one number too few "This arm has 2 joints: give 2 angles, in radians. arm.move_joints(q) got 1."
- **Touching.** The arm stops where a part of it, or what it holds, meets the table, a bin or an item it is not gripping; the program goes on. The next move starts from there.
- **Holding.** The fingers hold an item when they close with their tips inside it, at least 5 mm below its top, and friction carries it. A round item gripped far from its middle height squirts out. A joint that would need more than its 0.6 N·m (shoulder) or 0.5 N·m (elbow) gives way, and the arm sinks.
- **`arm.look()`** sees the pad on the table and nothing else, takes no time and has no noise. `colour` is "red", "blue" or "yellow" and `kind` "box", "can" or "bottle". Where there is no such pad it raises "There is no camera over a pad in this scene."
- **`task.bins`** can be read and not changed. Without bins it raises "There are no bins in this scene.", and for a name that is no colour "There is no bin called 'red can'. `task.bins` is looked up by colour: 'red', 'blue' or 'yellow'."
- **On a rover** (`rover="arm"`, chapter 11) the same calls work at a station. `arm.joints()`, `arm.tip()` and `arm.holding()` answer anywhere, and `arm.move_joints([1.571, 0])`, straight up, is allowed anywhere. Everything else needs the rover docked, its middle within 5 cm of the dock spot and its heading within 0.2 rad: otherwise `NotDocked` says "The arm can only reach a station when the rover is docked at it." and how the rover stands. `arm.look()` gives `(None, "package", x)` at the shelf, with x measured across from the shoulder of the rover as it is parked, and `None` where the station is empty. The wheels stay still while either joint is more than 0.05 rad from straight up, and the console says so once. More in [codelab.md](codelab.md#the-rover-with-an-arm-what-chapter-11-adds).
- **An older arm** in the scenes `reach-targets` and `pick-and-place`, seen from above, answers the same calls but `look`, with links of 0.30 and 0.25 m. No lesson uses it.

What a lesson can put on the bench, and what a lab checks and records there, is in [codelab.md](codelab.md#the-arm-on-its-bench-what-chapter-9-adds).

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
