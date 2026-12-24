# Proposed additions to the robot API

`docs/authoring/robot-api.md` (v1) is the contract between learner code, the simulator and real robots. Its names are final. This file proposes what the curriculum needs on top of it, keeping the vocabulary small: two additions to existing calls, one import, one read-only namespace for lesson data, and some clarifications of what existing calls do. Each entry gives the signature, units, simulator and hardware behaviour, the lesson that introduces it, and why the existing calls are not enough.

Status words as in [widgets.md](widgets.md): **Must-have (R1)** for chapters 1 to 3, **Must-have (R2)** for chapters 4 to 6, **Needed later (R3, R4)** for chapters 7 to 11. Every chapter file is written now, so every entry below is firm.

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
| A8 | `task`: read-only lesson data | new namespace | 7.1 | Needed later (R3); `task.stations` R4 |
| A9 | `plot("est_x", ...)`: the believed pose | naming convention | 7.1 | Needed later (R3) |
| A10 | Arm: what the calls do, on the bench and on the rover | clarification | 9.1 | Needed later (R4) |
| A11 | `robot.bumper()`: which way it faces | clarification | 6.1 | Must-have (R2), documentation only |
| A12 | `plot` draws dots, clouds, routes and grids on the stage | extends `plot` | 7.3 | Needed later (R3) |
| A13 | `arm.look()`: what is on the pad, or on a docked station | new call | 9.6 | Needed later (R4) |

Nothing in chapters 1 and 2 needs an API change. Every call they use is in v1: `robot.wheels`, `robot.stop`, `robot.range`, `robot.line`, `robot.encoders`, `robot.bumper`, `robot.heading`, `robot.led`, `sleep`, `clock`, `plot`, `print`, `motor.set`, `motor.angle`, `motor.speed`, `motor.MAX_INPUT`.

Chapter 5 adds no calls either. It relies on A6 and A7; on `robot.drive` scaling both wheels down together when a turn asks for more than full speed (v1 already does this, and 5.7's chattering D term slows the rover through it); and on `motor.MAX_INPUT` for 5.6's guard against windup.

Chapter 6 adds no calls. It relies on A2 (6.3's random turns and 6.5's random escape direction must repeat exactly for a seed) and A3 (every state machine plots its state as text), and on four things v1 already does: `robot.bumper()` raises "This robot has no bumper." on a kit without one, and 6.3 and 6.5 give such kits a second timeout instead; encoders keep counting while the wheels spin against something (6.3 asks why they report 12 m in 30 s while the rover is wedged); `robot.line()` reads 0 over a drop (widgets.md S14), which lets 6.5 use the line sensors as cliff sensors; and `random` works as standard Python (`random.uniform`, `random.choice`). A11 records which way the simulated bumper faces, because 6.5's reference depends on reading it only while driving forward.

Chapter 7 adds the `task` values it needs (A8: `task.start`, `task.scan_at`, `task.random_pose`), makes A9 firm, and extends `plot` once more (A12). It also relies on: A6 (7.2's heading is `task.start[2] + robot.heading()`, which is right only if the gyro starts at 0); A2 (7.5's wobble and resampling use `random.gauss`, `random.choices` and `random.randrange`, which must repeat for a seed); `robot.encoders()` counting wheel turns before slip and tyre differences, which is why counting drifts (widgets.md S8); `robot.WHEEL_BASE`, `robot.WHEEL_RADIUS` and `robot.TICKS_PER_REV`; `robot.pose()` as the simulator's truth (7.3 draws its first map from it, then replaces it with the estimate); and the standard `math` module (`cos`, `sin`, `atan2`, `hypot`, `exp`, `pi`).

Chapter 8 adds the map values (A8: `task.map`, `task.cell`, `task.top_left`, `task.goal`) and draws routes and grids with `plot` (A12). It also relies on: `collections.deque` and `heapq` from Python's standard library (both are in Pyodide); tuples as dictionary keys; the toolbox carrying a saved function with the helpers and constants it uses (8.3's `astar` brings `guess`, `neighbours`, `is_free` and `STEPS`); `robot.range()` measuring from the front of the body, 0.09 m ahead of the middle (A4), which 8.5 adds back to place a reading in the room; and time passing only inside `sleep()` (codelab.md), so planning again takes no simulated time.

Chapter 9 adds `arm.look()` (A13) and `task.bins` (A8), and pins down what the existing arm calls do on the side-view arm (A10). It also relies on: `math.acos`, `math.atan2`, `math.radians`, `math.degrees` and `math.dist`; `arm.LINKS` being readable inside the learner's functions, so the toolbox's `hand_at` and `ik` need no constants from the lab; `arm.set_joints` returning at once while `arm.move_joints` waits (9.3's `move_straight` is a stream of `set_joints` steps, and 9.6's failure clip is the difference); the toolbox carrying `move_straight` and `pick` with the functions they call; and `plot("state", ...)` (A3) for 9.6's phases on the recorder.

Chapter 10 adds no calls. Its labs use `line_error()` from the toolbox and `robot.drive` (10.1). The `reward(s)` of 10.4 is a function the learner writes for `RewardLab` (widgets.md W28), and its `s` is a read-only value that widget builds, not part of the robot API. Networks are trained in `TeachRecorder` (W27), outside the learner's Python, so no `learn` module is added (below).

Chapter 11 makes `task.stations` firm (A8), pins down the arm's rules on the rover (A10), and lets `arm.look()` see a docked station (A13). It also relies on: the toolbox carrying 8.5's `go_to` with `follow`, `mark`, `LOOKAHEAD` and `SPEED` (A1; chapter 8's plan now saves `go_to(goal, pose)`, with the goal as a parameter, because 11.2 calls it once per station); toolbox functions being able to read `task` (8.5's `follow` reads `task.start` and `go_to` reads `task.map`), so the namespace each toolbox function runs in must hold `task` beside the `robot`, `arm`, `motor`, `sleep`, `clock` and `plot` that codelab.md lists; `robot.heading()` starting at 0 (A6), for 11.2's `face(theta)`; 9.5's `pick` and 9.6's `place` working unchanged at a station; and `sim.delivered` for the delivery check (widgets.md S29).

---

## A1. `from toolbox import ...`. Must-have (R1)

```python
from toolbox import forward, turn        # functions you wrote and passed in earlier labs
forward(0.5)                              # drive 0.5 m using encoders (your 3.4 version)
turn(90)                                  # spin 90 degrees left (your 3.4 version)
```

- **What it is.** A module built at the start of each run from the functions the learner wrote in earlier labs (code lab C4 in widgets.md). It contains only what the learner wrote, or the course's reference version where they have not finished that lab, and the lab says which.
- **Simulator and hardware.** Identical: it is plain Python. Functions inside it use `robot` like any learner code.
- **Introduced.** 3.4, where `forward()` and `turn()` are rewritten with encoders and saved. Then 4.3 (`median_of`), 4.5 (`stop_distance`), 5.4 (`line_error`), 7.1 (`update_pose`), 7.3 (`to_world`), 8.1 to 8.5 (`to_cell`, `to_xy`, `bfs`, `neighbours`, `is_free`, `draw`, `astar`, `inflate`, `go_to`, which brings `follow` with it), 9.1 (`hand_at`), 9.2 (`ik`), 9.3 (`move_straight`), 9.5 (`pick`), 9.6 (`place`). The full list is in course-plan.md section 6.2.
- **Why the existing API is not enough.** The course promises that the learner's own code carries forward ("each chapter's first lesson opens with the previous chapter's solution failing"). Pasting old code into every lab clutters the editor and loses fixes. A named import keeps each lab short and makes reuse visible.
- **Rules.** Names are fixed by the course, so `from toolbox import forward` means the same function in every lab. A learner may edit a toolbox function from the drawer; the edited version is used from then on. Errors inside a toolbox function name it and the lesson it came from.
- **What a toolbox function can see.** Each runs in a namespace of its own (codelab.md, toolbox), which holds `robot`, `arm`, `motor`, `sleep`, `clock` and `plot`. From chapter 7 it must also hold `task` (A8): 8.5's `go_to` reads `task.map` and its `follow` reads `task.start`, and 11.2 calls `go_to` from the toolbox.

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
- **Introduced.** 4.4. Used in 6.2 (the side reading `scan[27]` for wall following), then chapters 7, 8 and 11.
- **Why keep the two origins different.** A scanner sits on top of a robot at its centre; a distance sensor sits on its nose. Keeping each where it physically is makes the 4.4 lesson honest, and the centre origin makes the particle filter in 7.5 simpler (a beam from a particle's position). The documentation must say it, because the 0.09 m difference will otherwise look like a bug.

## A6. `robot.heading()` starts at 0. Must-have (R2)

- **Change.** In the simulator `robot.heading()` currently starts at the world angle of the start pose. Make it start at 0 when the program starts, as a real gyro does, and count counter-clockwise from there (unbounded, drifting when noise is on, as now).
- **Hardware.** Already behaves this way (the gyro zeroes at program start).
- **Introduced.** 5.3 (driving straight with a gyro). 5.3's code writes its setpoint as 0 (`error = 0 - robot.heading()`, commented "the heading at the start"), which only means what it says once this change is made. 5.3's worlds start at theta 0, so the lab runs correctly either way, and the change makes the two backends agree for learners who print the heading or start facing another way.
- **Why.** Same program, same numbers on both backends is the v1 promise. A simulated rover that starts at 1.57 rad while a real one starts at 0 breaks it.

## A7. `robot.line()`: length varies. Must-have (R2)

- **Clarify.** The list has one reading per line sensor, left to right; the simulated rover has 4 and kits have 2 to 5. Lessons use the outer pair, `robot.line()[0]` (leftmost) and `robot.line()[-1]` (rightmost), which works on every count.
- **Over a drop.** Over the top of a staircase (widgets.md S14) every line sensor reads 0, as a real downward-facing sensor gets no reflection back. 6.5 uses this as a cliff sensor (`min(robot.line()) < 0.5`). Its hardware section uses a strip of black tape for the edge, never a real one.
- **Introduced.** 1.2 (floor brightness, read-only), 5.4 (following a line), 6.5 (the floor ends).
- **Why.** So a lesson written for the simulator runs on any supported kit.

## A8. `task`: read-only lesson data. Needed later (R3); `task.stations` R4

```python
task.start              # (x, y, theta): where the rover starts, in the room's frame (7.1)
task.scan_at(pose)      # the 36 readings a perfect scanner would give from pose = (x, y, theta) on the known map (7.5)
task.random_pose()      # a random (x, y, theta) on open floor, at least 0.15 m from anything (7.5)
task.map                # the map as strings, one per row, top row first: "#" blocked, "." free (8.1)
task.cell               # the size of one map cell, m: 0.10 (8.1)
task.top_left           # (x, y) of the map's top-left corner, m (8.1)
task.goal               # (x, y) of the goal's middle (8.1)
task.bins               # dict: colour to (x, lip height) of each bin, m (9.6)
task.stations           # dict: "shelf" and "table" to their dock poses (x, y, theta) (11.1, 11.2)
```

- **What it is.** The facts a lesson gives the robot: where it started, a known map, a goal. Read-only; changing them raises "task values are given by the lesson and cannot be changed."
- **`task.scan_at(pose)`.** The same beams as `robot.scan()` (A5: 36 readings, 10° apart, counter-clockwise from straight ahead, from the scanner), the same `RANGE_MAX` for a miss, and no noise. It sees walls and fixed objects only. From inside an object or outside the walls every reading is 0, so such guesses score badly. A pose that is not three numbers raises "scan_at needs a pose: (x, y, theta)."
- **`task.map`.** A tuple of equal-length strings (it reads like a list: `len(task.map)`, `task.map[row][col]`, `list(task.map)` for a copy to mark), so it cannot be changed by accident. Top row first, so printing it row by row shows the room the way the stage draws it; rows count down the page while y counts up the room, so `row = int((TOP - y) / CELL)` with `LEFT, TOP = task.top_left`. A cell is "#" when an obstacle overlaps it (widgets.md S25); the walls are the map's edge, not cells. `plan-flat`: 22 strings of 26 characters, 80 "#". It shows only what the lesson's map holds: 8.5's appearing box is not in it.
- **`task.top_left` and `task.goal`.** `plan-flat`: (−1.30, 1.10) and the dock's middle, (1.00, −0.75). `task.goal` is the scene's first goal; 8.5's second errand has the learner type the shelf's position, so no `task.goals` is needed yet. `task.top_left` replaces the earlier sketch's `task.origin` (a bottom-left corner, with rows counted from the bottom): top first matches a printed map.
- **`task.bins`.** `sorting-bench`: {"red": (−0.12, −0.04), "blue": (−0.21, −0.04), "yellow": (−0.30, −0.04)}: each bin's middle across, and the height of the tops of its lips, so `place(x, y)` can let go 3 cm above them. Keyed by colour, as `arm.look()` reports it (A13). `task.items` from the earlier sketch is dropped: the feeder brings one item at a time.
- **`task.stations`.** Delivery scenes only (`delivery-practice`, `building-<seed>`; widgets.md S29, S33): `{"shelf": (x, y, theta), "table": (x, y, theta)}`, each station's dock pose in the room's frame. Docked there (the rover's middle within 0.05 m of (x, y) and its heading within 0.1 rad of theta, A10), the station is on the rover's right, within the arm's reach. `delivery-practice`: shelf (0.85, −0.30, −1.571), table (0.875, 0.65, 1.571). In any other scene it raises "This scene has no stations." Keyed by name, so the program reads like the errand: `x, y, theta = task.stations["shelf"]`. Where the package is, is not in `task` (below): the program asks `arm.look()` once docked.
- **`task.random_pose()`.** Uniform over the free floor, by the rule of `start: "random"` (widgets.md S24), heading uniform from −180° to 180°; from a generator seeded per run, so a run repeats (A2).
- **Simulator.** Filled from the scene. `task.scan_at` is computed in JavaScript, and it must be fast: 7.6's reference calls it 120,000 times in a 60 s run (budget in widgets.md S24).
- **Hardware.** Filled from a small file the learner downloads with the lesson's floor plan, or absent: then `task` raises "This lesson's task data is only available in the simulator." Chapters 7 to 11 are simulator-only in v1 except 7.1, 7.2 and 8.5, where the hardware parts give the learner the values to type in.
- **Introduced.** 7.1 (`task.start`), 7.5 (`task.scan_at`, `task.random_pose`), 8.1 (`task.map`, `task.cell`, `task.top_left`, `task.goal`), 9.6 (`task.bins`), then as listed.
- **Dropped from the earlier sketch.** `task.marks` (7.2 teaches stripes in `OdometryView`, and no program reads them), `task.doors` (7.4's corridor is a widget and a plain list), and `task.ray(x, y, angle)`: 7.5 compares whole scans, and one call per guess keeps the learner's loop short.
- **Why not `robot`.** These are not things the robot senses. Mixing them into `robot` would teach that a robot knows its map and goal by magic. A separate name makes "given by the lesson" visible in the code.
- **Why not plain variables in the starter.** A 26 × 22 map is 22 lines the learner would scroll past, and it must agree with the world to the cell; `task.scan_at` cannot be written in a line. 8.2's 10 × 6 practice room is in the starter, because it is small enough to read.

## A9. `plot("est_x", ...)`: the believed pose. Needed later (R3)

- **Convention.** When a program plots `est_x`, `est_y` and `est_theta` (m, m, rad), the viewport draws a violet ghost rover at that pose, beside the true one. Without `est_theta` the ghost is a violet dot. Nothing else changes: these are ordinary plot series.
- **Introduced.** 7.1, then every chapter 7 lab. The estimate check (widgets.md C19) reads these series, and the recorder's `est` lane shows the gap between ghost and rover.
- **Why a convention and not a call.** It adds no new name to learn, and the same series appear in the recorder, so the learner can line up belief against truth.

## A10. Arm: what the calls do. Needed later (R4)

No new calls besides A13: `arm.joints`, `arm.set_joints`, `arm.move_joints`, `arm.tip`, `arm.grip`, `arm.holding`, `arm.LINKS` and `arm.LIMITS` exist. Pin down what they do on the side-view arm (widgets.md S27):

- **Angles.** `arm.joints()` is [shoulder, elbow] in radians: the shoulder from straight out to the right, counter-clockwise; the elbow from straight on along the upper arm, counter-clockwise. `arm.LINKS` is [0.15, 0.20] and `arm.LIMITS` is [(−0.35, 3.49), (−2.6, 2.6)].
- **`arm.tip()`.** The wrist, (x, y) in metres from the shoulder, y up. The gripper hangs from it, its fingertips meeting 5 cm below.
- **`arm.set_joints(q)` and `arm.move_joints(q)`.** `set_joints` starts a move and returns at once; `move_joints` returns when the arm has arrived, or has stopped against something or at a limit. Both turn the two joints together so that they arrive at the same time, each at up to 2 rad/s. A target past a limit stops that joint at the limit, and the console says so once per run: "The shoulder can turn from −20° to 200°; it stopped at 200°." A list of the wrong length raises "This arm has 2 joints: give 2 angles, in radians."
- **Contacts.** Touching the table, a lip or an item stops the arm where it touches, as the rover stops at a wall, and the console names what was touched.
- **`arm.grip(True)` and `arm.grip(False)`.** Close the fingers, squeezing 5 N each, or open them; either takes 0.2 s, and neither waits, so a program sleeps 0.2 s before relying on it (9.5).
- **`arm.holding()`.** The held item's name, colour then kind ("red box"), or `None`: before the fingers have closed, when they closed on nothing, after the item squirts or slides out (widgets.md S28) and after it is let go.
- **Effort.** A joint asked for more than its torque limit gives way, and the console says so once (S27).
- **On the rover (11.1, 11.2).** With `rover="arm"` (widgets.md S29) the arm stands on the rover, reaching to its right in an upright plane across it. Arm calls work only when the rover is docked at a station: its middle within 0.05 m of the dock spot and its heading within 0.1 rad of the dock's heading (A8). Otherwise they raise "The arm can only reach a station when the rover is docked at it." Moving the arm back to straight up, [π/2, 0] within 0.05 rad, works anywhere. While the arm is more than 0.05 rad from straight up, `robot.drive` and `robot.wheels` do nothing, and the console says once "The arm is out: move it back to straight up, [1.571, 0], before driving." (11.3 names this an interlock.) In the side view, x is measured across the rover, out from the shoulder, as on the bench, and how far along the rover the package sits is ignored (widgets.md S29), so `pick(x, -0.10)` at the shelf takes the x that `arm.look()` reports. The provisional 0.15 m and 0.2 rad are tightened because a grasp fails 2 cm off (9.5, built): a looser dock would hand the arm packages it cannot reach.
- **Introduced.** 9.1 (`LINKS`, `move_joints`, `tip`, `joints`), 9.3 (`set_joints`), 9.5 (`grip`, `holding`).
- **Why pin these down.** 9.3's straight line is a stream of `set_joints` steps and stays straight only if both joints are slowed together; 9.5's pick sleeps 0.2 s because the fingers take 0.2 s; 9.6's failure clip is `set_joints` returning at once.

---

## A11. `robot.bumper()`: which way it faces. Must-have (R2), documentation only

- **Clarify.** In the simulator the bumper is all-round: `robot.bumper()` is true whenever the rover's next step would collide with something, whichever way it is moving. Kits that have a bumper switch usually have it across the front only. A kit without one raises "This robot has no bumper." (exists).
- **Lessons.** Read the bumper only in states that drive forward: 6.1's 'follow', 6.3's 'explore', 6.5's 'explore' and 'dash'. Then the all-round and the front-only bumper give the same program the same behaviour.
- **Why say it.** In our model of 6.5, a program that read the bumper in every state kept restarting 'back up' while the bumper was still pressed, reversed further than it meant to, and backed down the stairs. Reading it only while driving forward fixed this, so 6.5's reference does that, and the documentation should say why.
- **No change proposed.** A front-only simulated bumper (true only for contact within 90° of straight ahead) would match more kits; no lesson depends on either.

## A12. `plot` draws dots, clouds, routes and grids on the stage. Needed later (R3)

```python
plot("seen", (0.50, 1.00))    # a dot on the stage at room position (0.50, 1.00)
plot("particles", guesses)    # guesses: a list of (x, y, theta), drawn as arrows; replaces the last cloud of this name
plot("route", points)         # points: a list of (x, y), drawn as a yellow line through them (8.2)
plot("grid", grid)            # grid: a list of equal-length strings, shaded over the room (8.4)
```

- **Dots.** A pair of numbers draws a cyan dot at that room position. Dots of one name build up; the last 2,000 are kept (7.3 draws about 1,600 in 40 s).
- **Clouds.** A list of three-number tuples draws each as a small violet arrow. Each `plot` of that name replaces the previous cloud. Up to 1,000 arrows are drawn; a bigger cloud is thinned for drawing only.
- **Routes.** A list of two-number tuples draws a yellow line through them, the colour of goals. Each `plot` of that name replaces the last line, so a replanned route replaces the old one; the replay shows each as it was.
- **Grids.** A list of equal-length strings is laid over the room from `task.top_left` in cells of `task.cell`: "#" cells that are also "#" in `task.map` are dark grey, and "#" cells that are "." there (grown or marked) are light grey. Only on a scene with a map.
- **Recorder.** None of these has a lane. The replay shows them on the stage as they were at each moment.
- **Errors.** Anything else raises "plot draws a dot from (x, y), a cloud from a list of (x, y, theta), a line from a list of (x, y) and a grid from a list of strings." A grid whose size differs from `task.map`'s raises "This grid is not the size of the map: 22 rows of 26."
- **Introduced.** 7.3 (dots: the room as the scanner sees it), 7.5 (clouds), 8.2 (routes), 8.4 (grids).
- **Why extend `plot`.** As A3: one name for everything a program shows.

## A13. `arm.look()`: what is on the pad, or on a docked station. Needed later (R4)

```python
seen = arm.look()          # (colour, kind, x) of the item on the pad, or None while the pad is empty
colour, kind, x = seen     # for example ("red", "box", 0.234)
```

- **What it is.** A stand-in for a camera over the pad with a detector (1.2): the one item on the pad, its colour ("red", "blue" or "yellow"), its kind ("box", "can" or "bottle") and the x of its middle in metres. `None` while the pad is empty, including the second after an item lands in a bin, before the feeder brings the next.
- **Simulator.** Exact: the item's true x. Only on `sorting-bench` and in the delivery scenes (below); elsewhere it raises "There is no camera over a pad in this scene."
- **At a station (11.1, 11.2).** With the rover docked (A10), `arm.look()` reports what stands on the station's surface within reach: `(None, "package", x)` at the shelf, x being the package's middle across from the shoulder (0.21 m when docked exactly), and `None` at the empty table. The package has no colour, so the first value is `None`. In a delivery scene but not docked, it raises A10's docking message.
- **Hardware.** None: the arm is simulator-only (course-plan.md).
- **Introduced.** 9.6; at a station, 11.1 (read) and 11.2 (written).
- **Why not `task.items`.** The earlier sketch listed ten items on the table at once. Seen from the side, ten 3 cm items with room for the fingers between them don't fit within reach, so a feeder brings one at a time and the program must look before it reaches. That makes waiting part of the program, which 9.6 wants.
- **Why on `arm`.** The camera belongs to the arm's station, as the scanner belongs to the rover.

## Deliberately not added

| Not added | Why |
|---|---|
| `robot.light()` | Chapter 1's Braitenberg vehicles model light inside `WiringBoard`. No later lesson needs a light sensor, and the supported kits do not all have one. Revisit only if a micro:bit-only robot is supported. |
| `robot.forward(d)`, `robot.turn(a)` | Learners write these in 3.2 and rewrite them with encoders in 3.4. Built-in versions would remove the lesson. |
| `robot.reset_encoders()` | Learners subtract a starting count. Working with differences is the skill. |
| `robot.speed()`, `robot.distance()` | Computed from encoders and `clock()` in 3.4. |
| `arm.move_to(x, y)` | Learners write `ik()` in 9.2. |
| `arm.move_straight(x, y)` | Learners write `move_straight()` in 9.3. |
| `task.items` | Replaced by `arm.look()` (A13): the feeder brings one item at a time. |
| `robot.pose()` on hardware | Stays simulator-only and raises on hardware, as v1 says: a real robot does not know where it is, which is chapter 7's subject. |
| A camera or `robot.see()` | Vision is outside this course's scope; 1.2 explains why a camera is many numbers, and the course treats a detector as one more sensor that is sometimes wrong. |
| `robot.dock(name)`, or a built-in `go_to` | 11.2 docks with the learner's own `go_to` (8.5) and `face`: getting to a place is chapters 7 and 8's work. |
| `arm.stow()` | `arm.move_joints([math.pi / 2, 0])` does it, and the interlock's message (A10) says which pose. |
| `task.package` (where the package is) | `arm.look()` at the docked shelf says where it is, as a camera would. A position in `task` would let a program pick without looking, and looking is the fix 11.1 finds. |
| A `learn` module (`train()`, a network class) | Chapter 10 trains in `TeachRecorder` and searches in `RewardLab`, outside the learner's Python: its lessons are about data, tests and rewards, and training 113 knobs in Pyodide would take far longer than the 3 s the lessons promise. |
| `robot.estop()` | An emergency stop sits outside the program by definition (11.3); a call for it would teach the opposite. |
