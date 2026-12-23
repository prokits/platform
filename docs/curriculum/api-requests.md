# Proposed additions to the robot API

`docs/authoring/robot-api.md` (v1) is the contract between learner code, the simulator and real robots. Its names are final. This file proposes what the curriculum needs on top of it, keeping the vocabulary small: two additions to existing calls, one import, one read-only namespace for lesson data, and some clarifications of what existing calls do. Each entry gives the signature, units, simulator and hardware behaviour, the lesson that introduces it, and why the existing calls are not enough.

Status words as in [widgets.md](widgets.md): **Must-have (R1)** for chapters 1 to 3, **Must-have (R2)** for chapters 4 to 6, **Needed later (R3, R4)** and provisional for chapters 7 to 11.

## Summary

| # | Proposal | Kind | First used | Status |
|---|---|---|---|---|
| A1 | `from toolbox import ...` | new import | 3.4 | Must-have (R1) |
| A2 | `random` is seeded per run | semantics | 6.3 | Must-have (R1, so labs are fair from the start) |
| A3 | `plot(name, text)` | extends `plot` | 6.1 | Must-have (R2) |
| A4 | `robot.range()`: timing and imperfections | clarification | 4.1 | Must-have (R2) |
| A5 | `robot.scan()`: origin, length, misses | clarification | 4.4 | Must-have (R2) |
| A6 | `robot.heading()` starts at 0 | clarification, small change | 5.3 | Must-have (R2) |
| A7 | `robot.line()`: length varies; use the outer pair | clarification | 5.4 | Must-have (R2) |
| A8 | `task`: read-only lesson data | new namespace | 7.1 | Needed later (R3), provisional |
| A9 | `plot("est_x", ...)`: the believed pose | naming convention | 7.1 | Needed later (R3), provisional |
| A10 | Arm: docking and grasp outcomes | clarification | 9.5, 11.2 | Needed later (R4), provisional |

Nothing in chapters 1 and 2 needs an API change. Every call they use is in v1: `robot.wheels`, `robot.stop`, `robot.range`, `robot.line`, `robot.encoders`, `robot.bumper`, `robot.heading`, `robot.led`, `sleep`, `clock`, `plot`, `print`, `motor.set`, `motor.angle`, `motor.speed`, `motor.MAX_INPUT`.

---

## A1. `from toolbox import ...`. Must-have (R1)

```python
from toolbox import forward, turn        # functions you wrote and passed in earlier labs
forward(0.5)                              # drive 0.5 m using encoders (your 3.4 version)
turn(90)                                  # spin 90 degrees left (your 3.4 version)
```

- **What it is.** A module built at the start of each run from the functions the learner wrote in earlier labs (code lab C4 in widgets.md). It contains only what the learner wrote, or the course's reference version where they have not finished that lab, and the lab says which.
- **Simulator and hardware.** Identical: it is plain Python. Functions inside it use `robot` like any learner code.
- **Introduced.** 3.4, where `forward()` and `turn()` are rewritten with encoders and saved. Then 4.3 (`median_of`), 4.5 (`stop_distance`), 5.4 (`line_error`), 7.1 (`update_pose`), 7.3 (`to_world`), 8.1 to 8.5 (`to_cell`, `to_xy`, `bfs`, `astar`, `inflate`, `go_to`, `follow`), 9.2 (`ik`), 9.6 (`pick`, `place`). The full list is in course-plan.md section 6.2.
- **Why the existing API is not enough.** The course promises that the learner's own code carries forward ("each chapter's first lesson opens with the previous chapter's solution failing"). Pasting old code into every lab clutters the editor and loses fixes. A named import keeps each lab short and makes reuse visible.
- **Rules.** Names are fixed by the course, so `from toolbox import forward` means the same function in every lab. A learner may edit a toolbox function from the drawer; the edited version is used from then on. Errors inside a toolbox function name it and the lesson it came from.

## A2. `random` is seeded per run. Must-have (R1)

- **What changes.** Before each run the code lab calls `random.seed(seed)` with the run's seed (one per variant). `import random` otherwise works as normal.
- **Simulator.** The same code and seed always make the same choices, so a check over five seeds is fair and a replay link replays exactly.
- **Hardware.** Seeded the same way, so a learner can repeat a run; the robot's own randomness (noise, slip) still differs, which is the point.
- **Introduced.** 6.3 (a random turn to escape a trap), then 6.5 and 7.6.
- **Why.** Without seeding, a vacuum that turns by a random angle could pass a check once and fail the next time with the same code.

## A3. `plot(name, text)`. Must-have (R2)

```python
plot("state", "search")       # a text value: drawn as a band in a lane named "state"
plot("speed", 0.25)           # a number, as before
```

- **Simulator.** A series that receives text is drawn as a lane of coloured bands, one colour per distinct value, labelled. The series called `"state"` also lights up a `StateMachineView` when the lab defines one (widgets.md C10, W18). A series must stay all numbers or all text; mixing raises "plot("state", ...) was given a number earlier and text now. Use one kind per series."
- **Hardware.** The same: plotting happens in the browser.
- **Introduced.** 6.1 (state machines). Used through chapters 6 to 11.
- **Why.** The flight record must show what the robot decided, not only what it measured. `print` puts states in the console, where they cannot be lined up against the readings that caused them. Today `plot` rejects anything that is not a number.

## A4. `robot.range()`: timing and imperfections. Must-have (R2)

No signature change. Add to the v1 semantics:

- The reading is the most recent one the sensor has produced. It updates at the sensor's own rate and holds in between, so calling it twice within one update returns the same number. In the simulator the rate is a scene setting (`rangeRate`; every step in chapters 1 to 3, 20 Hz from chapter 4); on hardware it is whatever the sensor delivers (an HC-SR04 is typically read 15 to 20 times a second).
- A reading may be late (it describes the world a little while ago), may be a missed echo (reads `robot.RANGE_MAX`), or may be falsely short. The simulator models these only when a scene asks (widgets.md S10); real sensors do them anyway.
- It measures from the front of the rover's body, not its centre.
- **Introduced.** 4.1 to 4.5 teach all of this.
- **Why.** Chapter 4 is about exactly these effects. If the API documentation promised a fresh, exact reading, the chapter would be teaching against the contract.

## A5. `robot.scan()`: origin, length and misses. Must-have (R2)

No signature change. Add to the v1 semantics:

- Readings start straight ahead and go counter-clockwise, evenly spaced: reading `i` points at `i * 360 / len(scan)` degrees from straight ahead. The simulated scanner has 36 readings, 10° apart. Programs should use `len(robot.scan())`, never a fixed 36, because real scanners differ.
- Distances are measured from the **centre** of the rover, unlike `robot.range()`, which measures from the front of the body. Against a square-on wall, `scan[0]` is about `robot.range() + 0.09`.
- Nothing within range reads `robot.RANGE_MAX`. Glass is invisible to the scanner.
- A robot without a scanner raises "This robot has no 360° scanner." (exists).
- **Introduced.** 4.4. Used in 6.5, 7.4 to 7.6, 8.5, 11.2.
- **Why keep the two origins different.** A scanner sits on top of a robot at its centre; a distance sensor sits on its nose. Keeping each where it physically is makes the 4.4 lesson honest, and the centre origin makes the particle filter in 7.5 simpler (a beam from a particle's position). The documentation must say it, because the 0.09 m difference will otherwise look like a bug.

## A6. `robot.heading()` starts at 0. Must-have (R2)

- **Change.** In the simulator `robot.heading()` currently starts at the world angle of the start pose. Make it start at 0 when the program starts, as a real gyro does, and count counter-clockwise from there (unbounded, drifting when noise is on, as now).
- **Hardware.** Already behaves this way (the gyro zeroes at program start).
- **Introduced.** 5.3 (driving straight with a gyro). Lessons always record the starting heading (`start = robot.heading()`) and work with differences, so they are correct either way; the change makes the two backends agree for learners who print it.
- **Why.** Same program, same numbers on both backends is the v1 promise. A simulated rover that starts at 1.57 rad while a real one starts at 0 breaks it.

## A7. `robot.line()`: length varies. Must-have (R2)

- **Clarify.** The list has one reading per line sensor, left to right; the simulated rover has 4 and kits have 2 to 5. Lessons use the outer pair, `robot.line()[0]` (leftmost) and `robot.line()[-1]` (rightmost), which works on every count.
- **Introduced.** 1.2 (floor brightness, read-only), 5.4 (following a line).
- **Why.** So a lesson written for the simulator runs on any supported kit.

## A8. `task`: read-only lesson data. Needed later (R3), provisional

```python
task.start            # (x, y, theta): where the rover starts, in the room's frame
task.marks            # x positions of floor stripes along the corridor, m (7.2)
task.doors            # list of True/False per 0.5 m corridor cell: is there a door? (7.4)
task.map              # list of rows of 0/1, row 0 at the bottom: 1 is blocked (7.5, 8.1)
task.cell             # size of one map cell, m
task.origin           # (x, y) of the map's lower-left corner, m
task.ray(x, y, angle) # distance from (x, y) along angle (rad) to the nearest wall on the known map, m (7.5)
task.goal             # (x, y) of the goal (8.1)
task.items            # list of (name, x, y) on the arm's table (9.6)
task.bins             # dict of bin name to (x, y) (9.6)
task.stations         # dict: "shelf" and "table" to their dock poses (x, y, theta) (11.2)
```

- **What it is.** The facts a lesson gives the robot: a known map, a goal, where the floor stripes are. Read-only; changing them raises "task values are given by the lesson and cannot be changed."
- **Simulator.** Filled from the scene. `task.ray` is computed in JavaScript (`sensors.ts` `rayRange`), fast enough for 200 particles × 6 beams per step.
- **Hardware.** Filled from a small file the learner downloads with the lesson's floor plan, or absent: then `task` raises "This lesson's task data is only available in the simulator." Chapters 7 to 11 are simulator-only in v1 except 7.1, 7.2 and 8.5, where the hardware parts give the learner the values to type in.
- **Introduced.** 7.1 (`task.start`), then as listed.
- **Why not `robot`.** These are not things the robot senses. Mixing them into `robot` would teach that a robot knows its map and goal by magic. A separate name makes "given by the lesson" visible in the code.
- **Why not plain variables in the starter.** Maps of 80 × 60 cells and particle raycasts do not belong in an editor, and `task.ray` cannot be written in a line.

## A9. `plot("est_x", ...)`: the believed pose. Needed later (R3), provisional

- **Convention.** When a program plots `est_x`, `est_y` and `est_theta` (m, m, rad), the viewport draws a violet ghost rover at that pose, beside the true one. Nothing else changes: these are ordinary plot series.
- **Introduced.** 7.1. The 7.6 project's check reads these series.
- **Why a convention and not a call.** It adds no new name to learn, and the same series appear in the recorder, so the learner can line up belief against truth.

## A10. Arm: docking and grasp outcomes. Needed later (R4), provisional

No new calls; `arm.grip()` and `arm.holding()` exist. Clarify:

- `arm.grip(True)` closes the gripper; whether it holds the object depends on the grasp (widgets.md S28). Check with `arm.holding()`, which returns the object's name or `None`. A lying cylinder grasped off-centre rolls out: `holding()` returns `None` a moment later.
- On the rover (11.2) the arm can act only when the rover is docked at a station (within 0.15 m and 0.2 rad of its dock pose). Otherwise arm calls raise "The arm can only reach the shelf when the rover is docked at it."

---

## Deliberately not added

| Not added | Why |
|---|---|
| `robot.light()` | Chapter 1's Braitenberg vehicles model light inside `WiringBoard`. No later lesson needs a light sensor, and the supported kits do not all have one. Revisit only if a micro:bit-only robot is supported. |
| `robot.forward(d)`, `robot.turn(a)` | Learners write these in 3.2 and rewrite them with encoders in 3.4. Built-in versions would remove the lesson. |
| `robot.reset_encoders()` | Learners subtract a starting count. Working with differences is the skill. |
| `robot.speed()`, `robot.distance()` | Computed from encoders and `clock()` in 3.4. |
| `arm.move_to(x, y)` | Learners write `ik()` in 9.2. |
| `robot.pose()` on hardware | Stays simulator-only and raises on hardware, as v1 says: a real robot does not know where it is, which is chapter 7's subject. |
| A camera or `robot.see()` | Vision is outside this course's scope; 1.2 explains why a camera is many numbers, and the course treats a detector as one more sensor that is sometimes wrong. |
