# Setpoint course plan: Introduction to robotics

The master plan. It takes about 20 minutes to read. Lesson authors work from the chapter files in [chapters/](chapters/), the shared interactives in [widgets.md](widgets.md), the API changes in [api-requests.md](api-requests.md) and the video shot list in [videos.md](videos.md). The machine-readable outline is [outline.json](outline.json); it, the table in section 3 and the chapter files must always agree.

Built from [course-recommendation.md](../research/course-recommendation.md). Where this plan departs from it, section 4 says why.

---

## 1. The course in one paragraph

You teach one small rover to deliver a package in a building it has never seen. It starts as two motors and a distance sensor in an empty room, and every chapter opens with the rover failing at something new: it cannot do one exact thing, then the same command gives different results, then its square never closes, then it sees the wall and still hits it, and so on, until it plans a route through a strange building, picks up a package with its arm and delivers it. Each failure is fixed with one idea, a little maths only when the robot needs it, and Python that runs in the browser against a simulated rover, with the same code able to drive a real one over USB. There are 11 chapters and 61 steps on the course map (lessons, labs, projects and checkpoints), about 17 hours in all, and chapters 1 to 6 stand on their own as an 8.8-hour course that ends with a working robot vacuum.

### The promise made in lesson one

Lesson 1.1 ends (step 11) with a 20-second replay of the finished capstone: the rover leaves its dock, crosses two rooms, stops at a shelf, lifts the package with its arm and sets it down in another room. Under it, in plain words:

> This is the rover you drove a minute ago. By the end of the course it will do this in buildings it has never seen, running code you wrote. Every chapter starts with it failing at something. You will fix each failure, and keep the fix.

The promise is specific (a delivery, in unseen buildings, by your code), and the course keeps it: lesson 11.2 is that delivery, scored over 20 unseen buildings.

### Naming the rover

**Decision: no name. It is "the rover" everywhere.** Chapter 1 spends a lesson taking apart the idea that robots see and understand like people; a pet name pulls the other way, and the persona we design for (an adult who has quit a tutorial once) is better served by plain words than by a mascot.

---

## 2. The mission, chapter by chapter

Each chapter's first lesson opens with the previous chapter's finished solution, run unchanged, failing at a new job. The learner's own code is used where they have written it (the code lab keeps it; see "toolbox" in [widgets.md](widgets.md)).

| # | Chapter | Opens with this failure | The learner builds | The rover gains | Failure that leads on |
|---|---|---|---|---|---|
| 1 | What makes it a robot? | (No earlier rover.) A rover sits still; the learner drives it, then watches it drive itself and asks what changed. | The sense, think, act loop; a first program; a loop that stops before a wall. | A front distance sensor and a control loop. | Asked to deliver a package to a pad 0.5 m away, the timed program from 1.4 parks on the pad when the rover is empty and stops 10 cm short when it carries the package. |
| 2 | Making things move | The same program, run empty and loaded: 0.50 m against 0.40 m. | A model of what a motor does with a command: lag, load, pulses, the torque and speed trade, gears, a servo's inner loop. | A package lift driven by a servo-style motor. | Two motors built to the same spec still differ. Told to drive 3 m straight through a doorway, the rover curves into the wall beside it. |
| 3 | Driving | The straight-line program curves 32 cm to the left over 3 m because one wheel covers 1% more ground than the other. | Arcs, turns by time, robot and world frames, encoder distance, a square. | Wheel encoders. | The square never closes. Twenty rovers with tiny differences end their 1 m squares up to 20 cm from where they started, and an encoder-driven run down a 4 m corridor scrapes the wall. |
| 4 | Sensing a messy world | The encoder-driven corridor run from 3.5 scrapes the wall after 3 m. Counting is not enough; the rover must look. | Models of what sensors miss, statistics of noise, average and median filters, scans, stopping distance. | A filtered distance signal and a 360-degree scanner. | Stopping is not holding. Told to keep 0.30 m from a box that a person pushes toward it and pulls away, the stop rule from 4.5 stops once, and the box runs into it. |
| 5 | Feedback | The stop rule from 4.5 meets a box that moves: it stops once, the box keeps coming, contact. | On-off, P, heading hold, line following, PD, PI, a tuning method. | A gyro, line sensors and controllers that measure and correct. | A box sits on the line. The line follower, which does one thing well, pushes into it forever. |
| 6 | Deciding what to do | The line race winner from 5.8 meets a box on the track and bumps it forever. | State machines, priorities, hysteresis, recovery, debugging from a flight record; a robot vacuum. | A bumper, a status light and a mind with states. | Told "go back to your dock", the vacuum wanders: it has no memory of where it is. |
| 7 | Where am I? | The vacuum from 6.5, told to go back to its dock, wanders until it happens to cross it: anywhere from no time to almost 5 minutes. | Odometry, drift and landmark correction, frames, belief as bars, a particle filter. | A position estimate from counted wheel turns and the gyro, then from scans on a known map. | It knows where it is but not how to get there: driving straight at the dock, it pins itself against a bookshelf. |
| 8 | Finding a way | The localised rover from 7.6 is sent to its dock, faces it, drives, and ends pinned against the bookshelf, 0.7 m short. | Grid maps, breadth-first search, A*, obstacle inflation, path following, replanning. | A map and a planner. | It reaches the shelf and stops: it has no way to pick anything up. |
| 9 | Arms and hands | The route from 8.5 ends at the shelf. The package is 12 cm away and the rover has no hand. | Forward and inverse kinematics, joint space against workspace, awkward poses, grasping; a sorting arm. | A two-joint arm with a self-levelling gripper. | The sorting program, written for boxes and cans, meets a bottle lying on its side. Gripped 1 cm above the table like the rest, it squirts out of the fingers and rolls off the table. A rule for bottles fixes it, until the next new object: writing a rule for every object does not scale. |
| 10 | Robots that learn | The sorting arm from 9.6 drops the bottle lying on its side: it squirts out of the fingers and rolls off the table. A rule for bottles would fix it, until the next new object. Can a robot learn from being shown, or from trying? | A gain fitted to the learner's steering, a network trained from their driving round a corridor, recovery data, a reward for a search, a test in varied worlds. | A driving skill it learned rather than was told. | The learned policy is judged over 50 starts, and that is a measurement. The hand-written programs of chapters 6 to 9 were each judged on a handful of rooms, flats or feeds: how often do they work? |
| 11 | Fetch and deliver | A delivery program put together from the toolbox (8.5's route, 9.5's pick, 9.6's place) delivers in the practice flat, then in about 12 of 20 buildings it has never seen (target). | Success-rate measurement, whole-robot debugging, the capstone, safety. | Everything, packaged as one tested program and a shareable replay. | (End of course.) |

The rover's growing parts are shown on the course map as the learner's progress: distance sensor (ch 1), package lift (2), encoders (3), scanner (4), gyro and line sensors (5), bumper and status light (6), position estimate (7), map and planner (8), arm (9), learned skill (10). Progress means new abilities, not points.

---

## 3. Chapters and lessons

Kinds: **lesson** (concept with interactives, some code), **lab** (built around a code task), **project** (open task scored by behaviour over many seeds), **checkpoint** (mixed review, no new ideas). "HW" means the lesson has an optional real-robot part; every lesson is complete without it.

| # | Chapter slug | Lesson slug | Title | Kind | Min | HW |
|---|---|---|---|---|---|---|
| 1.1 | what-is-a-robot | sense-think-act | Sense, think, act | lesson | 12 | no |
| 1.2 | what-is-a-robot | only-numbers | Seeing only numbers | lesson | 12 | no |
| 1.3 | what-is-a-robot | two-wires | Two wires, two personalities | lesson | 12 | no |
| 1.4 | what-is-a-robot | first-program | Your first program | lab | 14 | yes |
| 1.5 | what-is-a-robot | first-loop | A loop that looks | lab | 15 | yes |
| 2.1 | making-things-move | same-command | Same command, different result | lesson | 13 | yes |
| 2.2 | making-things-move | pulses | Power in pulses | lesson | 13 | no |
| 2.3 | making-things-move | strong-or-fast | Strong or fast | lesson | 14 | no |
| 2.4 | making-things-move | servos | A motor that holds its place | lesson | 13 | no |
| 3.1 | driving | arcs | Every path is made of arcs | lesson | 13 | no |
| 3.2 | driving | turning | Turning by the numbers | lab | 15 | yes |
| 3.3 | driving | whose-left | Whose left? | lesson | 12 | no |
| 3.4 | driving | counting-turns | Counting wheel turns | lab | 14 | yes |
| 3.5 | driving | square | The square that never closes | lab | 15 | yes |
| 3.6 | driving | draw-a-shape | Project: draw a shape | project | 30 | yes |
| 4.1 | sensing | blind-spots | What a distance sensor sees | lesson | 13 | yes |
| 4.2 | sensing | noise | Every reading wobbles | lab | 14 | yes |
| 4.3 | sensing | smoothing | Smoothing costs time | lab | 15 | no |
| 4.4 | sensing | scans | A ring of distances | lesson | 13 | no |
| 4.5 | sensing | too-late | Seeing the wall is not stopping | lab | 14 | yes |
| 4.6 | sensing | checkpoint | Checkpoint: what went wrong? | checkpoint | 12 | no |
| 5.1 | feedback | you-are-the-controller | You are the controller | lesson | 13 | no |
| 5.2 | feedback | proportional | Push harder when further away | lab | 15 | yes |
| 5.3 | feedback | drive-straight | Driving straight at last | lab | 14 | yes |
| 5.4 | feedback | follow-the-line | Following a line | lab | 15 | yes |
| 5.5 | feedback | the-d-term | Braking before you arrive | lesson | 14 | no |
| 5.6 | feedback | the-i-term | The error that will not go away | lesson | 14 | no |
| 5.7 | feedback | tuning | Tuning is a search | lab | 15 | yes |
| 5.8 | feedback | line-race | Project: line race | project | 30 | yes |
| 6.1 | deciding | state-machines | One job at a time | lesson | 14 | no |
| 6.2 | deciding | priorities | When behaviours disagree | lab | 15 | no |
| 6.3 | deciding | getting-unstuck | Getting unstuck | lab | 15 | yes |
| 6.4 | deciding | reading-the-record | Reading the flight record | lesson | 13 | no |
| 6.5 | deciding | robot-vacuum | Project: robot vacuum | project | 45 | yes |
| 7.1 | where-am-i | dead-reckoning | Counting your way home | lab | 15 | yes |
| 7.2 | where-am-i | drift-and-landmarks | Drift, and how a landmark fixes it | lesson | 15 | yes |
| 7.3 | where-am-i | frames | Same point, three addresses | lab | 14 | no |
| 7.4 | where-am-i | belief | Where might I be? | lesson | 15 | no |
| 7.5 | where-am-i | particles | A cloud of guesses | lab | 15 | no |
| 7.6 | where-am-i | lost-robot | Project: the lost robot | project | 35 | no |
| 8.1 | finding-a-way | grid-maps | A map the robot can use | lesson | 14 | no |
| 8.2 | finding-a-way | search | Searching outward | lab | 15 | no |
| 8.3 | finding-a-way | a-star | A hint saves work | lesson | 14 | no |
| 8.4 | finding-a-way | robot-size | Planning needs a body | lesson | 13 | no |
| 8.5 | finding-a-way | follow-the-plan | Following the plan | lab | 15 | yes |
| 8.6 | finding-a-way | checkpoint | Checkpoint: what went wrong? | checkpoint | 12 | no |
| 9.1 | arms | two-joints | Two joints, one hand | lesson | 14 | no |
| 9.2 | arms | working-backwards | Working backwards | lab | 15 | no |
| 9.3 | arms | two-views | Two views of one motion | lesson | 14 | no |
| 9.4 | arms | awkward-poses | Where arms struggle | lesson | 13 | no |
| 9.5 | arms | holding-on | Holding on | lesson | 14 | no |
| 9.6 | arms | sorting-arm | Project: sorting arm | project | 35 | no |
| 10.1 | learning | policies | A policy is a function | lab | 14 | no |
| 10.2 | learning | teach-by-driving | Teach by driving | lesson | 15 | no |
| 10.3 | learning | errors-that-grow | Errors that grow | lesson | 15 | no |
| 10.4 | learning | rewards | You get what you reward | lab | 15 | no |
| 10.5 | learning | beyond-the-demo | Big models, real floors | lesson | 14 | no |
| 10.6 | learning | teach-test-fix | Project: teach, test, fix | project | 40 | no |
| 11.1 | fetch-and-deliver | many-rooms | One run proves nothing | lesson | 14 | no |
| 11.2 | fetch-and-deliver | deliver | Project: fetch and deliver | project | 60 | no |
| 11.3 | fetch-and-deliver | what-next | Safety, people, and what comes next | lesson | 14 | no |

**Totals.** 61 items: 30 lessons, 22 labs, 7 projects, 2 checkpoints. 20 have an optional hardware part. 1,028 minutes, about 17.1 hours.

| Chapter | Items | Minutes |
|---|---|---|
| 1 What makes it a robot? | 5 | 65 |
| 2 Making things move | 4 | 53 |
| 3 Driving | 6 | 99 |
| 4 Sensing a messy world | 6 | 81 |
| 5 Feedback | 8 | 130 |
| 6 Deciding what to do | 5 | 102 |
| 7 Where am I? | 6 | 109 |
| 8 Finding a way | 6 | 83 |
| 9 Arms and hands | 6 | 105 |
| 10 Robots that learn | 6 | 113 |
| 11 Fetch and deliver | 3 | 88 |
| **Chapters 1 to 6 (launch slice)** | **34** | **530 (8.8 h)** |
| **Whole course** | **61** | **1,028 (17.1 h)** |

---

## 4. What changed from the research syllabus, and why

The research proposed 11 chapters of about 50 lessons plus 7 projects (about 57 items, 14 to 18 hours). This plan keeps the 11 chapters, the order, the mission and all 7 projects, and lands at 61 items and 17.1 hours. The changes:

1. **Chapter 1 grows from 4 to 5 lessons.** The Python on-ramp lives inside it as two labs (1.4 commands and variables, 1.5 `while` and `if`), taught by moving the rover. A separate on-ramp would put a detour in front of the first win; inside the chapter it is the chapter's natural end.
2. **No light sensor in the API.** The Braitenberg lesson (1.3) uses light, but as a self-contained interactive with its own light model. Adding `robot.light()` for one lesson would grow the vocabulary and has no match on the recommended XRP kit. The crossed-wire idea returns in code as the line follower in 5.4 ("turn toward the darker sensor").
3. **Gyro and accelerometer blending (research row 17) is dropped.** It needs an IMU tilt model and a phone or micro:bit, and a bare micro:bit cannot be a Setpoint rover under the protocol (two driven wheels and a range sensor are required). The idea it teaches, two poor sources make one good one, is taught in 7.2 with odometry and a floor landmark, where the rover needs it.
4. **The gyro arrives in chapter 5, not chapter 4.** `robot.heading()` is introduced in 5.3, where a proportional controller on heading finally drives straight. It is the cleanest payoff for chapter 3's curved line, and its drift is then taught in 7.2.
5. **The D and I terms each get a lesson, plus a separate heading-hold lab.** Chapter 5 has 7 lessons and a project instead of 6 lessons. The research calls feedback "the most useful idea in robotics"; heading hold is the payoff of chapters 2 and 3, and each extra term needs its own failure to motivate it.
6. **The I term uses the package lift, not a rover on a slope.** A lift fighting gravity is a constant, visible load (the package sags 1 cm), the motor API already models it, and it reuses the lift added in chapter 2. A slope needs a new rover physics feature for one lesson.
7. **A dedicated debugging lesson in chapter 6 (6.4).** The brief asks to teach debugging as a skill; the flight recorder is introduced in code labs from chapter 3, and 6.4 teaches a method for reading it before the vacuum project needs it.
8. **Two checkpoints (4.6 and 8.6).** Each shows short failing runs and asks for the cause, mixing chapters. This is the interleaved practice the evidence supports (61% against 38% a month later) and practises course outcome 1, "say which part failed".
9. **Chapter 7 merges "two overlapping guesses" (row 31) into the drift lesson (7.2)** as the way a landmark correction is weighted, and orders frames before belief. Chapter 7 stays at 5 lessons and a project, because it is where the course is most likely to lose people.
10. **Chapter 9 has 5 lessons, not 6.** Reach-costs-torque (row 41) joins awkward poses (row 39) in 9.4: both answer "why do arms avoid full stretch?".
11. **Chapter 10 has 5 lessons and starts with fitting a line (10.1).** Fitting one gain to the learner's own steering shows that a learned policy can rediscover a P controller. It introduces "a curve fitter with knobs" with one knob before a network with 113. Compounding error and data variety share 10.3, because both are fixed the same way: examples from the places the policy goes wrong. (Changed when chapter 10 was written: from 10.2 on, the network steers round a walled corridor from five scanner readings instead of along the tape. Steering along a tape by hand gives examples that barely say where the rover is, since the bar reads nothing near the middle and ±1 away from it, and a copied tape follower recovered too well to show its errors growing; in the corridor the readings say where the rover is all the way across.)
12. **Chapter 11 has two lessons around the capstone**: reliability and whole-robot debugging first (11.1), safety, society and next steps last (11.3). (Changed when chapter 11 was written: 11.1 measures over 20 buildings, the capstone's own test, instead of 100 rooms; the buildings are sized to the table-top arenas, 2.6 to 3.4 m by 2.0 to 2.6 m; and the arm reaches a station only when the rover is docked at it, api-requests.md A10.)
13. **The arm is a two-joint arm seen from the side** (links 0.15 m and 0.20 m, reaching 0.35 m) with a self-levelling gripper, so two joints fully describe the hand's position and the triangle rules solve it. The links make a 3-4-5 triangle with a point 0.25 m from the shoulder, where the elbow is exactly 90°. Seen from the side, the table, gravity, grasp heights and bin lips are all visible, which 9.4 to 9.6 need; the built top-down arm scenes stay for other uses. Chapter 9 puts the arm on a bench; chapter 11 mounts the same arm on the rover, where its reach is about twice the rover's width. A 0.76 m arm (the reference demo's size) on an 18 cm rover would be physically silly. (Changed when chapter 9 was written: the first sketch had links of 0.12 m and 0.09 m, too short to reach over a bin's lip with a gripper hanging below the wrist.)

---

## 5. Learning outcomes

### After this course you can

1. Break a robot into sensing, deciding and acting, and say which part failed in a run you are shown.
2. Predict the path two wheel speeds produce, and drive set distances and turns using encoders.
3. Explain why a motor command is a request, and measure what the motor really did.
4. Predict where a distance sensor will be wrong, clean a noisy signal, and say what each filter costs.
5. Write P, PD and PI controllers, and tune them with a method rather than by copying numbers.
6. Build a state machine that switches behaviours and recovers when stuck, and find a bug from a flight record.
7. Track a rover's position, explain why the estimate drifts and how a landmark corrects it, and update a belief from motion and sensing.
8. Plan a path on a grid map with breadth-first search or A*, allowing for the robot's size, and drive it with your own controller.
9. Solve a two-joint arm both ways, spot targets it cannot reach or should avoid, and choose a grasp that holds.
10. Train a small policy from your own driving, find where it fails, fix it with better data, and explain how a reward can backfire.
11. Measure how often a robot program succeeds, explain one failure from its record, and ask the right questions about a robot demo video.
12. Optionally, connect a real robot from the browser, run the same code, and compare its trace with the simulation.

### After each chapter you can

| Ch | Observable outcomes |
|---|---|
| 1 | Sort machines by what they sense, decide and do. Drive to a goal from sensor numbers alone. Write a Python loop that stops the rover within 5 cm of 0.30 m from a wall. |
| 2 | Measure the gap between a motor command and the motor's real speed. Predict the average voltage of a pulse train. Choose a gear ratio that climbs a ramp, and say what it costs on the flat. |
| 3 | Predict the turning centre and radius from two wheel speeds. Write `turn()` and `forward()` functions that use encoders. Explain, with numbers, why an open-loop square does not close. |
| 4 | Name three situations where a distance sensor reports something false. Compute a mean, a spread and a median from a list of readings. Choose a filter window from the delay it adds. Compute a stopping distance. |
| 5 | Write P control for distance, heading and line position. Add D to cut overshoot and I to remove leftover error. Tune a controller in under ten runs with the method from 5.7. |
| 6 | Draw a state machine for a task and implement it. Use hysteresis to stop flicker. Add stuck detection and recovery. Find the moment a run went wrong in its flight record. Clean 80% of an unseen room. |
| 7 | Write an odometry update. Explain why heading error causes the most drift. Convert a sensor reading into a world point. Update belief bars by hand and in code. Run a particle filter that recovers from being moved. |
| 8 | Build a grid map from a room and from scans. Write breadth-first search. Explain what A*'s guess buys. Inflate obstacles by the robot's radius. Follow a planned path and replan when blocked. |
| 9 | Compute the hand position from joint angles. Solve both inverse-kinematics answers with the triangle rules, or report that a point is out of reach. Move the hand in a straight line. Explain why a grasp holds or slips. |
| 10 | Fit a policy to demonstrations. Train, test and improve a driving policy and report its success rate. Write a reward and find its loophole. List what a demo video leaves out. |
| 11 | Report a success rate with its uncertainty. Debug a whole-robot failure from its record. Deliver a package in unseen buildings. Describe the safety features a robot needs near people. |

---

## 6. Ladders that run through the course

### 6.1 Maths ladder

Every row arrives after the robot has needed it. Symbols, once chosen, never change: $v_L$, $v_R$ for wheel speeds, $b$ for wheel base, $v$ and $\omega$ for forward speed and turn rate, $\theta$ for heading, $e$ for error, $k_p$, $k_i$, $k_d$ for gains, $q_1$, $q_2$ for joint angles, $L_1$, $L_2$ for link lengths. Matrices appear only inside "Under the hood" `Reveal` panels.

| Ch | Maths | Lesson | The job it does |
|---|---|---|---|
| 1 | distance = speed × time | 1.4 | Decide how long to drive to reach a pad |
| 1 | comparisons (greater than, less than) | 1.5 | Decide when to stop |
| 2 | percentages as an average (duty cycle × supply voltage) | 2.2 | Predict what a pulse train does to a motor |
| 2 | a straight-line graph (the torque and speed line) | 2.3 | Predict speed under load and where a motor stalls |
| 2 | ratios (speed ÷ N, torque × N) | 2.3 | Choose gears |
| 3 | average and difference: $v = \frac{v_R + v_L}{2}$, $\omega = \frac{v_R - v_L}{b}$ | 3.1 | Turn two wheel speeds into a path |
| 3 | radians: angle = arc ÷ radius; time = angle ÷ turn rate | 3.2 | Time a turn |
| 3 | sine and cosine as "how much of the move goes across, how much goes up" | 3.3 | Predict where a move ends on the floor |
| 3 | circumference $2\pi r$; distance per tick | 3.4 | Turn wheel rotation into distance |
| 4 | distance = 343 m/s × echo time ÷ 2 | 4.1 | Understand an ultrasonic reading |
| 4 | mean and spread (spread as "typical distance from the mean") | 4.2 | Describe noise |
| 4 | median; a window's delay ≈ (N − 1) ÷ 2 samples | 4.3 | Choose a filter |
| 4 | reading angle = index × 360° ÷ count | 4.4 | Read a scan |
| 4 | stopping distance = speed × reaction time + speed × motor lag | 4.5 | Decide when to brake |
| 5 | a proportion with units (command = $k_p \times e$) | 5.2 | Proportional control |
| 5 | rate of change (change in error ÷ time between readings) | 5.5 | The D term |
| 5 | a running sum (error × time, added up) | 5.6 | The I term |
| 7 | the dead-reckoning update $x \mathrel{+}= d\cos\theta$, $y \mathrel{+}= d\sin\theta$ | 7.1 | Track position |
| 7 | a weighted average, weights from how much each source wobbles | 7.2 | Blend odometry with a landmark |
| 7 | rotating and shifting a point; `atan2` as "the direction of a point" | 7.3 | Turn a reading into a map point |
| 7 | chance as bars that add to 1; multiply, then rescale | 7.4 | Belief about position |
| 7 | a bell-shaped score for how well a guess explains a reading (used, not derived) | 7.5 | Weigh particles |
| 8 | a cell from a position: the whole part of (distance from the map's corner ÷ cell size), with rows counted down from the top | 8.1 | Put the world on a grid |
| 8 | length of a route = steps × cell size (35 steps of 0.10 m = 3.5 m) | 8.2 | Compare routes |
| 8 | steps across plus steps up as a guess that is never too big; a diagonal step is √2 = 1.41 cells (Pythagoras), in the widget only | 8.3 | A* |
| 8 | the radius in whole cells, rounded up (0.09 m on 0.10 m cells: 1) | 8.4 | Inflation |
| 8 | the distance to a point (`math.hypot`) against a lookahead | 8.5 | Path following |
| 9 | each link as across and up, L cos and L sin, with the forearm at the sum of the two angles | 9.1 | Forward kinematics |
| 9 | the law of cosines (a 3-4-5 triangle first) and `atan2` | 9.2 | Inverse kinematics |
| 9 | stepping evenly between two points (interpolation) | 9.3 | Straight-line hand motion |
| 9 | a speed from two nearby values (change ÷ time); torque = weight × distance across | 9.4 | Why arms avoid full stretch |
| 9 | friction carries 2 × μ × squeeze; friction cone half-angle = $\tan^{-1}\mu$; the tilt on a round side, $\sin^{-1}$(offset ÷ radius) | 9.5 | Will this grasp hold? |
| 10 | fitting a line through the origin: $k = \frac{\sum xy}{\sum x^2}$ | 10.1 | Learning from examples, one knob |
| 11 | a success rate and its rough uncertainty, about $\pm\sqrt{p(1-p)/n}$ | 11.1 | How sure is "85%"? |

Chapter 6 adds no new maths on purpose: it is the breather before chapter 7.

### 6.2 Python and code ladder

The rungs: **move a slider → change a number → fill a gap → order lines → write a function → fix broken code**. Each Python idea is introduced by moving the rover, never by printing strings.

| Ch | Python introduced | Rungs used | Example task |
|---|---|---|---|
| 1 | calls, numbers, `sleep`, comments, variables (1.4); `while`, `if`/`else`, comparisons, `print` (1.5) | slider (1.1 to 1.3), change a number, fill a gap, order lines (1.4); order lines, fill a gap, first three-line program (1.5) | Park on a pad by changing one number; stop before a wall with a `while` loop |
| 2 | `plot`, `clock`, `for` with `range` | change a number (2.1), order lines that run (2.2), fill a gap (2.4) | Build a software pulse train; fill in the servo's three-line loop |
| 3 | `def` with parameters (3.2); `return`, tuple unpacking (3.4); calling your own functions (3.5) | write a function (3.2), fix broken code (3.4, 3.5) | `turn(degrees)`, `forward(metres)` with encoders |
| 4 | lists, `append`, `len`, `sum` (4.2); `sorted`, slicing `[-5:]` (4.3); `min`, `.index`, `enumerate` (4.4) | write a function, fix broken code | `average(values)`, `median_of(values)`, the nearest gap in a scan |
| 5 | `elif` (5.4); variables that carry over between passes of a loop (previous error, 5.5; running sum, 5.6) | fill a gap, write a function, fix broken code (sign errors) | P, PD and PID controllers; a tuned line follower |
| 6 | strings as state names, `==` on strings, `and`, longer `if`/`elif` chains, `plot("state", name)` (6.1); `import random`, `random.uniform`, `random.choice` (6.3); `or` (6.5) | fill a gap (a missing transition, 6.1), fix broken code (two rules in the wrong order, 6.2; a missing progress line, 6.4), extend a program (hysteresis, 6.2; a bumper rule and a timeout, 6.3), write from your own earlier program (6.5) | A state machine with recovery |
| 7 | `import math` (`cos`, `sin`, `hypot`, `pi`), a pose as a tuple of three (7.1); `math.atan2`, `range` with a step, `%`, plotting a point (7.3); building a list with `append`, `[0] * n`, `+=`, a lab with no robot (7.4); `math.exp`, `random.gauss`, `random.choices`, `random.randrange`, unpacking in a `for` loop, plotting a cloud (7.5) | fill a gap, write a function, assemble a program from parts (7.6) | Odometry update, sense and move updates, the score of a guess, a filter and a wander in one loop |
| 8 | strings as the rows of a grid (`grid[row][col]`), `int()` to drop a fraction (8.1); `collections.deque`, dictionaries (`came_from`), tuples as keys, `None`, returning two values (8.2); `heapq`, tuples compared item by item, `abs` (8.3); a loop in a loop in a loop, building a new grid line by line (8.4); `while not arrived:`, unpacking three returned values (8.5) | write a function (8.1), order lines that run (8.2), fill a gap in a given search (8.2 to 8.4) and in a given follower (8.5) | `to_cell()`, `bfs()`, `astar()`, `inflate()`, a follower that replans |
| 9 | `arm.move_joints`, `arm.tip()`, `math.radians` (9.1); `math.acos`, returning `None` and testing `is None` (9.2); stepping evenly with `t = i / steps`, `arm.set_joints` with `sleep` (9.3); a speed as a difference over a short time, `abs` (9.4); `arm.grip`, `arm.holding()`, a function that reports what happened (9.5); `arm.look()`, waiting in a `while` loop, unpacking three values (9.6) | fill a gap in a given function (9.1 to 9.5), order lines that run (the pick, 9.5), assemble a program from parts (9.6) | `hand_at()`, `ik()`, `move_straight()`, `pick()`, a sorting program that recovers from a miss |
| 10 | a list of pairs taken apart in the `for` line, two running totals in one loop (10.1); a function the program never calls itself, the named parts of a value (`s.speed`, 10.4) | fill a gap (10.1), write a function (10.4) | `fit_gain()`, `reward(s)` |
| 11 | `task.stations[name]`, a tuple taken apart into three names, a program built mostly of calls to functions written earlier (11.2) | read a program and its record (11.1), fill a gap, then fix from the failures (11.2) | The delivery program |

**The toolbox.** Functions the learner writes in a lab are saved by the code lab and can be imported in later labs with `from toolbox import ...`. If a learner skipped a lab, the toolbox holds the reference version and says so in the console. This is how earlier code is reused, not rewritten:

| Function | Written in | Reused in |
|---|---|---|
| `forward(metres)`, `turn(degrees)` (timed) | 3.2 | 3.3 |
| `forward(metres)`, `turn(degrees)` (encoders) | 3.4 | 3.5, 3.6 |
| `median_of(values)` | 4.3 | 4.5, 5.2 |
| `stop_distance(speed)` | 4.5 | 5.1 |
| `line_error()` | 5.4 | 5.7, 5.8, 6.1, 10.1 |
| `update_pose(pose, left_ticks, right_ticks)` | 7.1 | 7.2, 7.3, 7.5, 7.6, 8.5, 11.1, 11.2 |
| `to_world(pose, distance, angle)` | 7.3 | 8.5 |
| `turn_to_face(pose, x, y)` | 7.3 (given in 7.1) | 7.6, 8.5 |
| `score(expected, measured, spread)` | 7.5 | 7.6 |
| `to_cell(x, y)`, `to_xy(cell)` | 8.1 | 8.2 to 8.5, 11.1, 11.2 |
| `bfs(grid, start, goal)` | 8.2 | 8.3 |
| `neighbours(grid, cell)`, `is_free(grid, cell)`, `draw(path)` | 8.2 | 8.3 to 8.5 |
| `astar(grid, start, goal)` | 8.3 | 8.4, 8.5, 11.1, 11.2 |
| `inflate(grid, cells)` | 8.4 | 8.5, 11.1, 11.2 |
| `go_to(goal, pose)`, with `follow(path, pose, grid, goal)` | 8.5 | 11.1, 11.2 |
| `hand_at(q1, q2)` | 9.1 | 9.2 |
| `ik(x, y, elbow)` | 9.2 | 9.3 to 9.6, 11.1, 11.2 |
| `move_straight(x, y, elbow, speed)` | 9.3 | 9.4, 9.5, 9.6, 11.1, 11.2 |
| `pick(x, y)` | 9.5 | 9.6, 11.1, 11.2 |
| `place(x, y)` | 9.6 | 11.1, 11.2 |

In chapter 11 the learner imports three names, `go_to`, `pick` and `place`; each brings the functions it calls with it (codelab.md, toolbox), which is how the chapter 7 to 9 rows reach 11.1 and 11.2.

### 6.3 Robot API ladder

The calls the learner meets, where. All exist in [robot-api.md](../authoring/robot-api.md) except `task` and the string form of `plot`, which are requested in [api-requests.md](api-requests.md). The rover vocabulary is twelve calls; `motor` appears only in chapters 2 and 5, `arm` only in chapters 9 and 11.

| Call | Introduced | Used again in |
|---|---|---|
| `robot.wheels(left, right)` | 1.4 | everywhere |
| `sleep(seconds)` | 1.4 | everywhere |
| `robot.stop()` | 1.4 | everywhere |
| `print(...)` | 1.5 | everywhere |
| `robot.range()` | 1.5 (named in 1.2) | 4.1 to 4.5, 5.1, 5.2, 6.2 to 6.5, 7.1, 7.6, 8.5, 11.1, 11.2 (inside `go_to`) |
| `clock()` | 2.1 | 4.5, 5.3, 5.5, 5.6, 6.1 to 6.5, 7.1, 7.6 |
| `plot(name, value)` | 2.1 | everywhere |
| `motor.set(volts)`, `motor.speed()`, `motor.MAX_INPUT` | 2.1 | 2.2, 5.5, 5.6 |
| `motor.angle()` | 2.4 | 5.5, 5.6 |
| `robot.drive(v, w)` | 3.1 | 3.2 onward |
| `robot.WHEEL_BASE`, `robot.MAX_SPEED` | 3.2 | 3.4, 7.1 |
| `robot.encoders()`, `robot.TICKS_PER_REV`, `robot.WHEEL_RADIUS` | 3.4 | 3.5, 3.6, 7.1, 7.2, 7.3, 7.5, 7.6, 8.5, 11.1, 11.2 (inside `go_to`) |
| `robot.pose()` (simulator only) | 3.5 | 7.3 (draws the first map, then is replaced by the estimate), never to steer |
| `robot.RANGE_MAX` | 4.1 | 4.4 |
| `robot.scan()` | 4.4 | 6.2, 7.3, 7.5, 7.6 (10.2 to 10.6's network reads five of its beams, inside `TeachRecorder`) |
| `robot.heading()` | 5.3 | 7.2, 7.3, 8.5, 11.1, 11.2 |
| `robot.line()` | 5.4 | 5.7, 5.8, 6.1, 6.5 (over the top of the stairs the sensors read 0), 7.2 |
| `robot.bumper()` | 6.1 | 6.3 to 6.5, 7.6 |
| `robot.led(r, g, b)` | 6.1 | 6.2 to 6.5, 7.6 |
| `robot.beep(hz, seconds)` | 6.3 | 6.5 |
| `plot("state", name)` (string values; requested) | 6.1 | 6.2 to 6.5, 9.6, 11.1, 11.2 |
| `task.start` (requested) | 7.1 | 7.2, 7.3, 8.1 to 8.5, 11.1, 11.2 |
| `plot("est_x", ...)`, `est_y`, `est_theta`: the violet ghost (requested) | 7.1 | 7.2, 7.3, 7.5, 7.6, 8.5, 11.1, 11.2 |
| `plot(name, (x, y))` dots and `plot(name, [poses])` clouds (requested) | 7.3 | 7.5, 7.6 |
| `plot(name, [(x, y), ...])` routes and `plot(name, grid)` grids (requested) | 8.2, 8.4 | 8.3, 8.5, 11.1, 11.2 |
| `task.scan_at(pose)`, `task.random_pose()` (requested) | 7.5 | 7.6 |
| `task.map`, `task.cell`, `task.top_left` (requested) | 8.1 | 8.2 to 8.5, 11.1, 11.2 |
| `task.goal` (requested) | 8.1 | 8.2 to 8.5 (11.2 goes to `task.stations` instead) |
| `arm.LINKS`, `arm.joints()`, `arm.move_joints(q)`, `arm.tip()` | 9.1 | 9.2 to 9.6, 11.1, 11.2 |
| `arm.set_joints(q)` | 9.3 | 9.4 to 9.6, 11.1, 11.2 |
| `arm.grip(closed)`, `arm.holding()` | 9.5 | 9.6, 11.1, 11.2 |
| `arm.look()` (requested) | 9.6 | 11.1, 11.2 (at a docked station) |
| `task.bins` (requested) | 9.6 | (none) |
| `task.stations` (requested) | 11.1 | 11.2 |
| `from toolbox import ...` (code-lab feature) | 3.4 | everywhere after |

### 6.4 Vocabulary (becomes the glossary)

Each term is highlighted with `<Term>` in the lesson that defines it, after the learner has seen the thing it names. Definitions here are the glossary text; lessons may say more.

| Term | Defined in | Plain definition |
|---|---|---|
| robot | 1.1 | A machine that senses, decides and acts in a loop, without a person steering each move. |
| sensor | 1.1 | A part that turns something about the world into a number. |
| actuator | 1.1 | A part that turns a number into motion, such as a motor. |
| control loop | 1.1 | Read the sensors, decide, command the motors, and repeat. Also called the sense, think, act loop. |
| loop rate | 1.1 | How many times per second a control loop runs. |
| reading | 1.2 | One number from a sensor at one moment. |
| distance sensor | 1.2 | A sensor that reports how far away the nearest thing in front of it is. Also called a range sensor. |
| bumper | 1.2 | A switch on the front of the robot that closes when it touches something. |
| Braitenberg vehicle | 1.3 | A vehicle whose sensors are wired directly to its motors, with no program in between. |
| program | 1.4 | A list of instructions the robot carries out in order. |
| command | 1.4 | An instruction to an actuator. On the rover a command stays in force until another replaces it. |
| simulator | 1.4 | A program that imitates a robot and its world closely enough to test code on. |
| variable | 1.4 | A name that stands for a value, so it can be changed in one place. |
| threshold | 1.5 | The value at which a decision flips, such as "stop when closer than 0.3 m". |
| open loop | 2.1 | Acting without measuring the result. |
| motor lag | 2.1 | The time a motor takes to reach a new speed; the time constant is the time to get about two thirds of the way there. |
| payload | 2.1 | What the robot carries. |
| pulse-width modulation (PWM) | 2.2 | Setting a motor's average power by switching it fully on and off very fast. |
| duty cycle | 2.2 | The fraction of each on-off cycle that the power is on. |
| H-bridge | 2.2 | A set of four switches that lets a circuit reverse a motor. |
| torque | 2.3 | A turning force: how hard a shaft twists. |
| stall | 2.3 | When the load is so large that the motor cannot turn at all. |
| gear ratio | 2.3 | How many turns of the motor make one turn of the wheel. It divides speed and multiplies torque by the same number. |
| servo | 2.4 | A motor with a position sensor and a small controller inside, so it moves to and holds an angle. |
| setpoint | 2.4 | The value you want a controlled thing to reach, such as an angle or a distance. |
| error | 2.4 | The setpoint minus the measurement: how far off you are, with a sign. Chapter 5 picks the order so that a positive error needs a positive command (in 5.2, range − 0.30). |
| feedback | 2.4 | Using a measurement of the result to change the command. |
| closed loop | 2.4 | Control that uses feedback. |
| differential drive | 3.1 | A robot that steers by running two side-by-side wheels at different speeds. |
| turning centre | 3.1 | The point the robot is circling at this moment. |
| turn rate | 3.1 | How fast the heading changes, in radians per second. |
| radian | 3.2 | The angle at which the arc length equals the radius. A full turn is 2π, about 6.28, radians. |
| function | 3.2 | A named piece of code you can run with different inputs. |
| frame | 3.3 | A choice of origin and axes for giving positions. |
| robot frame | 3.3 | The robot's own frame: x straight ahead, y to the robot's left. |
| world frame | 3.3 | The room's fixed frame, the same however the robot moves. |
| heading | 3.3 | The direction the robot faces, as an angle from the world's x axis, counter-clockwise positive. |
| pose | 3.3 | Position and heading together: x, y and θ. |
| cosine | 3.3 | For a move at some heading, the share of each metre that goes across (along x). |
| sine | 3.3 | For a move at some heading, the share of each metre that goes up (along y). |
| encoder | 3.4 | A sensor that counts how far a wheel has turned. |
| tick | 3.4 | One count of an encoder. The rover counts 360 per wheel turn. |
| wheel slip | 3.5 | When a wheel turns without the robot moving the matching distance. |
| time of flight | 4.1 | Measuring distance by timing how long a pulse takes to come back. |
| blind spot | 4.1 | A place or angle where a sensor cannot detect something that is there. |
| noise | 4.2 | Random wobble in readings of a thing that is not changing. |
| sample rate | 4.2 | How many new readings a sensor produces per second. |
| mean | 4.2 | The sum of the readings divided by how many there are; the average. |
| spread | 4.2 | How far readings typically sit from their mean. The standard deviation is one way to measure it. |
| histogram | 4.2 | A bar chart of how many readings fell in each range of values. |
| outlier | 4.2 | A reading far from all the others, often caused by a glitch. |
| filter | 4.3 | A calculation that turns raw readings into a cleaner signal. |
| moving average | 4.3 | The mean of the last few readings, recomputed each time a new one arrives. |
| median | 4.3 | The middle value once the readings are sorted. One wild reading cannot move it far. |
| lag | 4.3 | How far behind the real signal a filtered signal runs. |
| scanner | 4.4 | A distance sensor that spins and measures in many directions. Lidar is a scanner that uses light. |
| scan | 4.4 | One full ring of readings from a scanner. |
| reaction time | 4.5 | The time between something happening and the robot's command changing because of it. |
| stopping distance | 4.5 | How far the robot travels between seeing a reason to stop and standing still. |
| controller | 5.1 | The part of a program that computes a command from a measurement and a setpoint. |
| on-off control | 5.1 | Full command one way or the other, depending on which side of the setpoint you are. Also called bang-bang control. |
| proportional control | 5.2 | A command that grows in proportion to the error. |
| gain | 5.2 | The number that multiplies the error. A bigger gain reacts harder. |
| overshoot | 5.2 | Going past the setpoint before settling. |
| gyro | 5.3 | A sensor that measures how fast the robot turns, added up to give heading. |
| heading hold | 5.3 | Steering to keep the heading at a setpoint. |
| line sensor | 5.4 | A downward-facing sensor that reads floor brightness; dark tape reads low. |
| derivative term | 5.5 | A part of the command proportional to how fast the error is changing. It brakes before arrival. |
| damping | 5.5 | Anything that calms oscillation. |
| delay | 5.5 | Time between a command and its effect, or between an event and the reading that shows it. |
| integral term | 5.6 | A part of the command proportional to the running sum of the error. It removes leftover error. |
| steady-state error | 5.6 | The error that remains after the system has settled. |
| windup | 5.6 | When the running sum grows huge while the motor is maxed out, causing a big overshoot later. |
| PID controller | 5.6 | A controller that adds proportional, integral and derivative terms. |
| tuning | 5.7 | Choosing gains by testing, with a method. |
| state machine | 6.1 | A set of states, one active at a time, and rules for when to switch. |
| state | 6.1 | One mode of behaviour, such as "follow line" or "back up". |
| transition | 6.1 | A rule for switching from one state to another. |
| behaviour | 6.2 | A small piece of control that does one job, such as avoiding walls. |
| priority | 6.2 | Which behaviour wins when two want different commands. |
| hysteresis | 6.2 | Using two thresholds, one to switch on and another to switch back, so a noisy signal cannot make the robot flicker. |
| recovery behaviour | 6.3 | What the robot does when it detects that it is stuck. |
| timeout | 6.3 | A limit on how long something may take, such as a state or a stretch without progress, before the robot gives up and does something else. |
| flight record | 6.4 | A record of everything the robot sensed, decided and commanded, which you can replay. |
| coverage | 6.5 | The fraction of a floor the robot has passed over. |
| cliff sensor | 6.5 | A small downward-facing sensor near a robot's front that tells it the floor has ended, such as at the top of stairs. |
| odometry | 7.1 | Estimating position by adding up wheel motion. |
| dead reckoning | 7.1 | Estimating position from a known start and the moves made since, without looking at the world. |
| estimate | 7.1 | What the robot believes a value is, as opposed to the true value. |
| drift | 7.2 | Error in an estimate that grows over time. |
| landmark | 7.2 | Something with a known position that the robot can detect. |
| uncertainty | 7.2 | How far off an estimate might be. |
| transform | 7.3 | Turning a position given in one frame into the same position given in another. |
| belief | 7.4 | The robot's chances for each place it might be, which add up to 1. |
| localisation | 7.4 | Working out where the robot is on a map. |
| particle | 7.5 | One guess of the robot's pose. |
| particle filter | 7.5 | Tracking many guesses: move them all, score each against the sensors, keep copies of the good ones. |
| resampling | 7.5 | Making a new set of particles by copying good ones more often than poor ones. |
| occupancy grid | 8.1 | A map that divides the floor into cells marked free or blocked. |
| SLAM | 8.1 | Building a map and finding yourself on it at the same time. Named, not built, in this course. |
| breadth-first search | 8.2 | Searching outward from the start, one ring of neighbours at a time. |
| frontier | 8.2 | The cells a search has found but not yet checked. |
| heuristic | 8.3 | A quick guess of the distance left, used to check the most promising cells first. |
| A* | 8.3 | Search that checks next the cell with the smallest steps so far plus guessed steps left. |
| configuration space | 8.4 | The set of positions the robot's centre can take. Walls grow by the robot's radius in it. |
| inflation | 8.4 | Growing the obstacles on a map by the robot's radius plus a margin. |
| waypoint | 8.5 | A point along a path that the robot drives to in turn. |
| replanning | 8.5 | Planning again when the world turns out different from the map. |
| joint | 9.1 | A place where an arm can bend. |
| link | 9.1 | A rigid piece of an arm between two joints. |
| forward kinematics | 9.1 | Working out where the hand is from the joint angles. |
| workspace | 9.1 | Every point the hand can reach. |
| inverse kinematics | 9.2 | Working out joint angles that put the hand on a chosen point. |
| joint space | 9.3 | A map whose axes are the joint angles, where each point is one arm pose. |
| interpolation | 9.3 | Working out points evenly spaced between two others. |
| singularity | 9.4 | A pose where the hand loses the ability to move in some direction, such as full stretch. |
| gripper | 9.5 | The fingers at the end of the arm. |
| friction cone | 9.5 | The range of push directions a contact can resist without slipping. |
| grasp | 9.5 | Where and how the fingers hold an object. |
| policy | 10.1 | A rule from what the robot observes to what it does. |
| observation | 10.1 | The sensor values a policy receives. |
| action | 10.1 | The command a policy produces. |
| imitation learning | 10.2 | Learning a policy by copying demonstrations. Behaviour cloning is its simplest form. |
| neural network | 10.2 | A curve fitter with many adjustable knobs. |
| training | 10.2 | Adjusting the knobs until the policy's outputs match the examples. |
| compounding error | 10.3 | Small mistakes that take a copied policy into situations it never saw, where it makes bigger ones. |
| reward | 10.4 | A score the robot gets for what it does, which training tries to maximise. |
| reinforcement learning | 10.4 | Learning by trial and error to maximise a reward. |
| reward hacking | 10.4 | Earning a high reward in a way the designer did not intend. |
| vision-language-action model | 10.5 | A large network that takes camera images and an instruction and outputs robot actions. |
| sim-to-real gap | 10.5 | The differences between a simulator and the real world that make working code fail. |
| domain randomisation | 10.5 | Training in many slightly different simulated worlds so the result copes with the real one. |
| success rate | 11.1 | The fraction of trials in which the robot completed the task. |
| emergency stop | 11.3 | A control that cuts the robot's motion at once, whatever the program is doing. |
| ROS | 11.3 | Robot Operating System, the widely used set of tools that lets robot programs pass messages. Named as a next step. |

---

## 7. Spaced review

Every lesson ends with a recall step of three questions: one on this lesson, then two that bring back earlier lessons, one near (usually the same or the previous chapter) and one far (usually two or more chapters back). Far questions put an old idea in a new setting rather than repeating the old question. The chapter files hold the actual questions. Projects end with their written "explain one moment" prompt plus the two recall questions. Checkpoints are all review.

| Lesson | Brings back (near) | Brings back (far) | The link |
|---|---|---|---|
| 1.1 | (1.1 itself) | (1.1 itself) | First lesson: two more questions on the loop |
| 1.2 | 1.1 | 1.1 | Sensor or actuator; loop rate |
| 1.3 | 1.2 | 1.1 | Numbers in, numbers out; wiring as a loop |
| 1.4 | 1.3 | 1.1 | Which part of the loop a program replaces |
| 1.5 | 1.4 | 1.2 | Latched commands; what `range()` reports |
| 2.1 | 1.5 | 1.3 | Loop timing; reaction without a program |
| 2.2 | 2.1 | 1.4 | Lag; distance = speed × time |
| 2.3 | 2.2 | 1.5 | Duty cycle; thresholds |
| 2.4 | 2.3 | 1.1 | Torque; the loop inside a servo |
| 3.1 | 2.4 | 2.1 | Feedback; command against result |
| 3.2 | 3.1 | 2.2 | Turn rate; percent commands as speed |
| 3.3 | 3.2 | 1.2 | Radians; driving from the robot's point of view |
| 3.4 | 3.3 | 2.1 | Frames; why counting beats timing under load |
| 3.5 | 3.4 | 2.4 | Ticks to distance; open against closed loop |
| 3.6 | 3.5 | 2.3 | Drift; speed against strength in turns |
| 4.1 | 3.5 | 1.5 | Why look at the world; thresholds |
| 4.2 | 4.1 | 3.4 | Blind spots; encoders are sensors too |
| 4.3 | 4.2 | 2.1 | Spread; filter lag against motor lag |
| 4.4 | 4.1 | 3.3 | Echo angles; directions in the robot frame |
| 4.5 | 4.3 | 2.1 | Filter delay; motor lag in stopping |
| 4.6 | chapters 2 to 4 | chapters 2 to 4 | Checkpoint |
| 5.1 | 4.5 | 1.1 | Reaction time; the loop |
| 5.2 | 5.1 | 4.3 | On-off chatter; filtering the measurement |
| 5.3 | 5.2 | 3.5 | Gain; the square that drifted |
| 5.4 | 5.3 | 1.3 | Heading hold; the crossed-wire vehicle |
| 5.5 | 5.2 | 4.3 | Overshoot; noise in a difference |
| 5.6 | 5.5 | 2.3 | Damping; load torque |
| 5.7 | 5.6 | 2.1 | Leftover error; a heavier rover lags |
| 5.8 | 5.7 | 4.2 | Tuning method; sensor noise on the line |
| 6.1 | 5.8 | 1.5 | Line following; `if` in a loop |
| 6.2 | 6.1 | 4.2 | States; noise makes thresholds flicker |
| 6.3 | 6.2 | 3.4 | Priorities; encoders show the wheels turning while stuck |
| 6.4 | 6.3 | 5.2 | Stuck detection; reading a controller's trace |
| 6.5 | 6.4 | 4.4 | Reading a record; scans |
| 7.1 | 6.5 | 3.3 | Memory of place; the across-and-up rule |
| 7.2 | 7.1 | 3.5 | Odometry; twenty drifting squares |
| 7.3 | 7.2 | 4.4 | Landmarks; scan angles |
| 7.4 | 7.3 | 4.2 | Frames; noisy sensors as chances |
| 7.5 | 7.4 | 3.5 | Belief; many slightly different rovers |
| 7.6 | 7.5 | 4.3 | Particles; average against median |
| 8.1 | 7.6 | 7.3 | Localisation; readings to world points |
| 8.2 | 8.1 | 6.2 | Grids; priorities in a queue |
| 8.3 | 8.2 | 7.4 | Breadth-first search; bars that add to 1 |
| 8.4 | 8.3 | 7.2 | A*; uncertainty asks for margin |
| 8.5 | 8.4 | 5.3 | Inflation; heading hold |
| 8.6 | chapters 5 to 8 | chapters 5 to 8 | Checkpoint |
| 9.1 | 8.5 | 3.3 | Following a path; across and up |
| 9.2 | 9.1 | 7.3 | Forward kinematics; `atan2` |
| 9.3 | 9.2 | 8.4 | Two solutions; growing obstacles |
| 9.4 | 9.3 | 2.3 | Joint space; torque and stall |
| 9.5 | 9.4 | 6.1 | Awkward poses; a sequence of states |
| 9.6 | 9.5 | 6.3 | Grasps; recovery after a miss |
| 10.1 | 9.6 | 5.4 | Rules that break; the line follower as a policy |
| 10.2 | 10.1 | 5.7 | Fitting; training as a search like tuning |
| 10.3 | 10.2 | 7.2 | Imitation; drift that compounds |
| 10.4 | 10.3 | 5.7 | Recovery data; a score to search on |
| 10.5 | 10.4 | 2.1 | Rewards; command against result again |
| 10.6 | 10.5 | 3.5 | Sim-to-real; one run against many |
| 11.1 | 10.6 | 6.4 | Success rates; reading a record |
| 11.2 | 11.1 | 8.5 | Reliability; following a plan |
| 11.3 | 11.2 | 1.1 | The whole robot; back to the loop |

Every lesson from 1.1 to 10.6 is brought back at least once after it is taught. Ideas that matter most come back most: command against result (2.1) six times, drift (3.5) six times, the loop (1.1) five times.

---

## 8. Projects and checkpoints

Projects are scored by behaviour over several random seeds, never by matching code. Each project ends with the same written prompt: "Pick one moment in one run, give its time, and explain why your robot did what it did." The flight recorder (see [widgets.md](widgets.md)) supplies the moment. Each project produces a replay link that re-simulates the run from its seed and code, so learners can share a robot, not a certificate.

| Where | Project | Pass criteria (checked by the code lab) | Reuses |
|---|---|---|---|
| 3.6 | **Draw a shape.** The learner lists 3 to 8 corners (each side at least 0.3 m, all inside a 3 × 3 m floor) and drives them. | Clean rover (no motor mismatch, no slip): the trail stays within 0.10 m of the declared outline everywhere, and a closed shape ends within 0.10 m of its start. One run. Stretch, shown but not required: the realistic rover (±1% motor mismatch, 2% slip) in 5 seeds. | `forward()` and `turn()` with encoders (3.4); the across-and-up rule (3.3) to compute side lengths and turn angles |
| 4.6 | **Checkpoint: what went wrong?** Eight replays of failing runs from chapters 2 to 4. | No pass mark. Each answer shows its replay again with the cause marked. | Chapters 2 to 4 |
| 5.8 | **Line race.** Three unseen closed tracks, 5 to 8 m long, curves no tighter than 0.25 m radius, 4 cm tape. | On each of 3 tracks: three laps without leaving the line (off the tape for more than 0.5 s, judged from the simulator's truth), every lap no slower than par. Par is the reference PD solution's first lap on that track × 1.05: every tuned PD tried lapped within 3.1% of the reference, and no P-only follower came within 6%. | `line_error()` (5.4), PD (5.5), the gains and method from 5.7 |
| 6.5 | **Robot vacuum.** Ten random rooms from 2.4 × 2.0 m to 3.0 × 2.4 m (S16 `vacuumRoom`): a box set 0.3 m from a wall, 0 or 1 more box, 1 or 2 stools whose legs are closer together than the rover is wide, and the top of a staircase along one wall. One practice room comes first. | In at least 8 of 10 rooms: 80% of reachable floor covered within 600 simulated seconds, and never stuck (the centre moves at least 5 cm in every 20 s). In all 10 rooms: no fall down the stairs. In our model the reference passes 59 of 60 rooms and never falls. | The state pattern (6.1), priorities and hysteresis (6.2), the bumper rule and the progress timeout (6.3), reading the flight record (6.4), the line sensors (5.4) as a floor check |
| 7.6 | **The lost robot.** Known map: `lost-flat`, a 2.6 × 2.2 m flat with a bookshelf, a cabinet, a table and a pillar. The rover is set down at a random free pose and not told where; in 10 of the 20 runs it is picked up at 30 s and set down somewhere else. | At 60 simulated seconds, the learner's estimate (`plot` series `est_x`, `est_y`, `est_theta`) is within 0.20 m and 20° of the truth in at least 16 of 20 runs (widgets.md C19, `require: 16`). The reference passes 20 of 20, every estimate within 2 cm. | `update_pose()` (7.1), `score()` and the particle filter with fresh guesses (7.5), wandering with recovery (6.3), the median (4.3) |
| 8.6 | **Checkpoint: what went wrong?** Eight replays from chapters 5 to 8. | No pass mark, as 4.6. | Chapters 5 to 8 |
| 9.6 | **Sorting arm.** A feeder brings ten items (3 cm boxes and 4 cm cans, red, blue or yellow) to a pad one at a time; three bins on the other side of the arm. | All 10 items in the right bins, nothing dropped, no contact with anything, within 180 simulated seconds, in 3 of 3 feeds. In our model the reference takes 61 to 62 s per feed. | `ik()` (9.2), `move_straight()` (9.3), `pick()` (9.5), waiting and recovery after a miss (6.1, 6.3) |
| 10.6 | **Teach, test, fix.** `corridor-l`, a walled corridor 0.4 m wide round an L-shaped block, six corners (one of them turning right), 6.29 m round; the policy is trained in the page from the learner's driving. | The platform tests each version from the same 50 starts (up to 45° off the corridor's direction, either way round) in the same varied worlds (S32). Pass: a written report (one failed run of the first version, at least 15 words on what went wrong, what was added) and a version that gets round from at least 45 of 50 starts, or from at least 8 more than the first version (15 points). In our model: 39 to 45 from three laps one way, 47 to 49 with one lap the other way added. | The teaching tool (10.2), recovery data (10.3), varied worlds (10.5) |
| 11.2 | **Fetch and deliver.** 20 unseen buildings of 2 to 4 rooms (2.6 to 3.4 m by 2.0 to 2.6 m, doorways 0.40 to 0.50 m wide), a pickup shelf and a drop table, each with a dock pose (S33). | Delivered (package on the drop table, fingers open) within 300 simulated seconds without touching anything (`no-collisions`) in at least 14 of 20 buildings, plus the written explanation of one failed run at a stated time. | `go_to()` (8.5, bringing `update_pose()`, `to_cell()`, `astar()`, `inflate()` and `follow()`), `pick()` (9.5), `place()` (9.6), `arm.look()` (9.6), the state pattern (6.1), the five steps (6.4) |

Labs check behaviour too. A lab's check runs 3 to 5 seeds and must finish within about 10 seconds on a mid-range laptop; projects run 10 to 20 seeds in the background with a progress bar.

---

## 9. Hardware map

Every lesson is complete in the simulator. Safari, iPhone and iPad cannot connect to USB or Bluetooth from the browser, and most learners own no robot. The hardware part of a lesson is a `Callout tone="hardware"` box at its end plus the connection panel; the same program runs unchanged.

**Kit tiers, matched to the protocol** ([protocol.md](../hardware/protocol.md) requires two driven wheels with direction control and a front distance sensor):

| Tier | Kit | About | Parts the course uses |
|---|---|---|---|
| 0 | None | $0 | Whole course |
| 1 | Basic rover: micro:bit v2 with Maqueen Lite and its ultrasonic sensor, or any rover running the reference firmware | $55 | Wheels, distance sensor, 2 line sensors on the Maqueen. No encoders, no gyro. |
| 2 | XRP kit (recommended) | $120 | Wheels, encoders, distance sensor, line sensors, gyro |
| Arm | SO-101 | $250 to $415 | Not supported in v1: the arm API is simulator-only. Chapters 9 and 10 have no hardware parts yet. |

No supported kit has a 360-degree scanner, so 4.4, 7.3, 7.5, 7.6 and chapter 8's mapping stay in the simulator.

| Lesson | What the learner does with the real robot | What they compare with the simulation | Tier |
|---|---|---|---|
| 1.4 | Run the pad-parking program from the lab | Where the real rover stops against the simulated 0.50 m | 1 |
| 1.5 | Run the stop-before-the-wall loop, then the "shy robot" that backs away from a hand | Stopping distance from the wall at the same speed | 1 |
| 2.1 | Drive 2 s at half power on a hard floor and on carpet, with and without a 500 ml bottle on board; measure with a tape measure | The simulated 0.50 m (empty) and 0.40 m (loaded) | 1 |
| 3.2 | Run the timed quarter turn | The angle reached, read against floor tiles or a printed protractor | 1 |
| 3.4 | Drive 1 m by encoders, empty and loaded | Distance error against the timed version from 1.4 | 2 |
| 3.5 | Drive the encoder square four times from a taped start mark | The gap at the end of each square against the spread of the twenty simulated rovers | 2 |
| 3.6 | Drive your shape with tape marks at the corners | Corner positions against the declared shape | 2 |
| 4.1 | Point the rover at a box and turn the box | The angle at which the reading jumps to its maximum, against the simulated 20° | 1 |
| 4.2 | Record 200 readings of a still wall | The real histogram and spread against the simulated 1 cm | 1 |
| 4.5 | Measure the stopping distance at three speeds | The stopping-distance formula's prediction | 1 |
| 5.2 | Park 0.30 m from a wall with P control at three gains | Overshoot and settling against the simulated runs | 1 |
| 5.3 | Drive 3 m with and without heading hold | Sideways drift at the end | 2 |
| 5.4 | Follow a taped line with one sensor, two sensors and P control | Wobble and lap time | 1 (Maqueen line sensors) or 2 |
| 5.7 | Tune the real line follower with the method | Real and simulated traces overlaid in the flight recorder | 2 |
| 5.8 | Race a taped track | Lap times against the simulated track of the same shape | 2 |
| 6.3 | Let the rover wander near a trap made of two books or a chair | Time to escape with and without recovery; kits without a bumper use a second timeout instead | 1 |
| 6.5 | Run the vacuum in a cleared space with a tape strip as the top of the stairs (never near real stairs or a table edge) | How long it takes to escape the chair and whether it ever crosses the tape; behaviour only, since coverage cannot be measured | 1 |
| 7.1 | Drive a U-shaped route (1 m, 0.5 m, 1 m) from a taped start, updating the estimate as it goes | The estimate's error at the end, measured with a tape measure | 2 |
| 7.2 | Follow a 2 m tape line with two stripes across it and stop by the count; then reset the count at the stripes | Where it stops, with and without the resets | 2 |
| 8.5 | Lay a taped floor grid with 0.3 m cells, enter the map and drive the plan | Path followed against the plan | 2 |

The most valuable four, to build first: 3.5 (the square that does not close), 4.2 (real sensor noise), 5.7 (tuning a real line follower), 7.2 (drift against a landmark).

---

## 10. Launch slice and build order

**Ship chapters 1 to 6 first: 34 items, 8.8 hours, ending with the robot vacuum.** It is a complete course on its own: a robot that senses, is controlled, decides, and does a job.

Build order:

1. **Platform must-haves** (see the must-have list in [widgets.md](widgets.md)): the code lab with toolbox, seeds and behaviour checks; the flight recorder; predict-then-run; the drive pad; the batch runner; and the simulator features for payload, sensor realism and sample rates.
2. **Prototype the three riskiest launch lessons** (below) with five beginners each before writing the rest of their chapters.
3. **Chapter 1**, then **chapter 3** and **chapter 2** in parallel (chapter 2 depends only on the motor bench widget). Release 1 is chapters 1 to 3, ending with the first project, "draw a shape". Chapters 1 and 2 are also the free preview that decides whether people stay.
4. **Chapters 5 and 4 in parallel**, then **chapter 6**. Release 2 completes the slice with the vacuum.
5. Before writing chapters 7 and 10, prototype 7.4 (belief as bars) and 10.2 (teach by driving), the riskiest lessons of the second half, as the research suggested.
6. **Chapters 7 and 8** (release 3), then **chapter 9**, then **chapters 10 and 11** (release 4).

**The three riskiest launch-slice lessons, to prototype first:**

1. **1.4 Your first program.** The first code anyone writes, and the first Python load. If a learner who has never coded cannot get the rover onto the pad in five minutes, nothing after it matters. Prototype: Pyodide preloaded during 1.1 to 1.3, the `Order` puzzle before any typing, and plain-English error messages.
2. **3.3 Whose left?** The first trigonometry. Elena's floor. Prototype: the across-and-up triangle that the learner drags, numeric questions with calculator use allowed, and no identities.
3. **6.5 Robot vacuum.** The first open project, at the point where the slice ends. If it feels like "draw the rest of the owl", completion collapses. Prototype: the skeleton, the local test room before the batch, the coverage map, and the three hints.

### Lessons most likely to lose people, and what this plan does about each

| Lesson | Why it is hard | What the plan does |
|---|---|---|
| 1.4 Your first program | First code, possibly ever | Order lines before typing; one change per step; behaviour checks that accept many answers; errors translated into plain English; phones can watch and continue later |
| 3.3 Whose left? | First sine and cosine | Taught as "across and up" with a draggable triangle; values shown live; a calculator is fine; the unit circle stays in a `Reveal` |
| 5.5 Braking before you arrive | Rate of change is abstract | The error's slope is drawn as a line on the plot; D is computed from two readings in code; "braking" is the image throughout |
| 5.6 The error that will not go away | The I term is "mysterious" (16k views on Stack Exchange) | The leftover error is shaded as an area that grows; the package visibly sags 1 cm; windup is shown, not described |
| 7.4 Where might I be? | Probability | Bars only, no formula; two buttons, move and sense; multiply then rescale shown as two separate animations; code works on a list of 10 numbers |
| 7.5 A cloud of guesses | Builds on 7.4 at speed | `ParticleView` steps through one round at a time before any code; the learner writes only the score, then adds fresh guesses; the rest is given and readable |
| 9.2 Working backwards | Law of cosines | A 3-4-5 triangle first (links 0.15 m and 0.20 m, the pad 0.25 m away, the elbow exactly 90°); `atan2` was met in 7.3; code fills gaps before writing |
| 10.2 Teach by driving | Driving well on a phone; waiting for training | Steering only, speed fixed, round a corridor 0.4 m wide rather than along a tape; "Use the sample driving" for anyone who can't or would rather not drive; training takes under 3 seconds; the failure is the lesson, not the learner's fault |
| 6.5 and 11.2 | Long open projects | A skeleton, a single test room before the batch, staged hints, and partial credit shown room by room |

---

## 11. Open questions, with recommendations

1. **Python load time.** `pyodide` 0.29.5 is already in the project. Recommendation: start loading it in a worker during 1.1 to 1.3, which have no code, so 1.4 opens ready; test on a low-cost Chromebook and a five-year-old phone before release 1.
2. **Replay links without accounts.** Recommendation: encode the code, world id, seed and simulator version in the URL (compressed). The deterministic simulator re-runs it. Old links name their simulator version so they can still be replayed or say plainly that they cannot.
3. **Code labs on phones.** Recommendation: on narrow screens a lab shows the task, runs the starter and reference so the learner can watch, offers the `Order` and gap steps, and says "Continue this lab on a laptop"; progress carries over by a short link the learner can send themselves, since there is no account.
4. **An AI tutor.** The research says AI may ask and explain but not write graded answers. Recommendation: not in the launch slice. The three authored hints per task come first. If added later, it explains error messages and asks questions; it never edits the learner's code.
5. **Line sensor count.** The simulated rover has 4 line sensors; kits have 2 to 5. Recommendation: lessons use the outer pair, `robot.line()[0]` and `robot.line()[-1]`, which works on any count.
6. **A light sensor.** Decided against for v1 (section 4). Revisit only if the micro:bit-only tier becomes a supported robot.
7. **Course length.** 17.1 hours is near the research's upper bound. If the first cohort's drop-off is steep after chapter 6, candidates to fold into other lessons: 4.4 into 7.3, 5.3 into 5.2, 9.4 into 9.3 as a `Reveal`, 10.5 into 11.3. Each cut saves about 13 minutes without losing an outcome.
8. **Simulated time in labs.** Recommendation: labs run in real time by default with a speed control (1×, 4×, instant) and checks always run headless and fast. Learners see their run before the check result.
9. **Should checkpoints gate progress?** Recommendation: no. They show results and link each miss to the lesson that teaches it.
10. **"Setpoint" as a word.** The product name is defined in 2.4. Recommendation: one plain sentence there ("This course is named after it"), nothing more.
11. **Hardware arm.** The SO-101 is popular with newcomers, but the arm API is simulator-only and planar. Recommendation: no arm hardware until after release 4, then a guided motor check first, since calibration is where owners get stuck.
