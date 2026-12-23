# Course brief: Introduction to Robotics

For the curriculum designer. Sections 1–8 take about ten minutes. Sections 9–11 are reference tables to design from.

The evidence is in [landscape.md](landscape.md). Pictures and videos are in [image-and-media-leads.md](image-and-media-leads.md). This brief is opinion built on that evidence. Lesson counts and durations are design targets, not measured facts.

---

## 1. The recommendation in brief

**Teach one simulated rover to deliver a package in a building it has never seen. Each chapter fixes the failure that ended the chapter before.**

- **Start with wheels, not arms.** Two motors in a flat world give visible results at once. The arm comes in chapter 9, when it solves a problem the learner has: the rover arrived and cannot pick anything up.
- **Predict, then run, in every lesson.** Students who only watch a demo learn no more than those who never see it. Prediction makes the difference ([study](https://doi.org/10.1119/1.1707018)).
- **Need first, then idea, then maths.** Learners complain about theory without examples more than anything else.
- **Teach tuning and debugging as real skills.** Other courses leave learners alone with them.
- **No ROS, no installs, no required hardware.** The robot moves within a minute of opening the page.
- **One honest chapter on robot learning,** near the end. By then the learner can see why learned policies fail.

**Size:** 11 chapters, about 50 lessons of 10–15 minutes, plus chapter projects. That is roughly 14–18 hours. Longer online courses have lower completion rates, and the first two weeks decide who stays ([study](https://doi.org/10.19173/irrodl.v16i3.2112)). So put a complete mini-capstone after chapter 6.

**If you must cut scope,** ship chapters 1–6 first. They form a complete course that ends with a working robot vacuum.

---

## 2. Who it is for

| Learner | Situation | What they need | What loses them |
|---|---|---|---|
| **Priya, second-year student** | Mechanical or computer science major, some Python | Intuition before the formal course. Something to show. | Childish tone, or repeating lectures |
| **Marcus, career changer, 34** | Works in software. Tried a ROS tutorial and quit | A clear path and a map of the field | Setup, and unexplained maths |
| **Elena, curious maker, 50s** | Has an Arduino in a drawer. Rusty algebra | Quick wins and respect | Being told something is "easy" |

Design for Marcus. If the course holds a learner who already quit once, it holds the others. Elena sets the floor for maths, and Priya sets the ceiling for depth.

The names are only for discussion. These are proposed personas, not researched customers.

## 3. Prerequisites

**Assume:** school algebra, and comfort with a computer.
**Do not assume:** trigonometry, calculus, physics, electronics, Linux, or a robot.

**Python:** offer a two-minute check. Learners who miss it get a short "Python for robots" on-ramp: variables, `if`, `while`, functions, and lists. Teach it by moving the rover, not by printing strings.

**Keep the robot's vocabulary tiny.** About a dozen calls should cover the course, for example `drive(left, right)`, `range()`, `line()`, `encoders()`, `heading()`, `arm.move_to(x, y)`. The same code must run on the simulator and on real hardware.

**Maths appears only when a robot needs it:**

| Maths | Chapter | The job it does |
|---|---|---|
| Ratios | 2 | Gears |
| Circumference, angles | 3 | Turn wheel rotation into distance |
| Sine and cosine as "how much of the move is across, how much is up" | 3 | Predict where the rover ends |
| Average, median, spread | 4 | Clean a noisy sensor |
| Rate of change | 5 | The D in PID |
| Vectors, rotating a point | 7 | Turn a sensor reading into a map point |
| Chance as bars that add to 1 | 7 | "Where might I be?" |
| Cost of a path | 8 | A* |
| Triangle rules | 9 | Two-joint arm |
| Fitting a curve to points | 10 | Learning from examples |

Show matrices only in an optional "under the hood" panel.

## 4. After this course you can…

1. Break any robot into sensing, deciding and acting, and say which part failed.
2. Predict and explain how two wheel speeds become a path.
3. Say why a motor command is a request, and measure what really happened.
4. Clean a noisy sensor, and name what each filter costs.
5. Write a P, PD and PI controller, and tune it with a method.
6. Build a state machine that recovers when something goes wrong.
7. Track a robot's position, and explain why the estimate drifts and how a landmark fixes it.
8. Plan a path on a map with A*, allowing for the robot's size.
9. Solve a two-joint arm both ways, and spot points it cannot reach or should avoid.
10. Train a small policy from your own driving, find where it fails, and fix it with better data.
11. Watch a robot demo video and ask the right questions.
12. Connect a real robot from the browser and run the same code (optional).

---

## 5. What to include and exclude

**Include:** differential drive, encoders, distance sensors, filtering, feedback, state machines, odometry, 2D frames, probabilistic localization, grid maps, BFS and A*, two-joint arms, grasping basics, behaviour cloning, the gap between sim and real, safety, and debugging.

**Exclude, with the reason:**

| Leave out | Why |
|---|---|
| ROS 2 | A tool, not an idea. One lab instructor loses about a week per semester to its setup. Name it in the last lesson. |
| Denavit–Hartenberg tables, 3D rotation matrices, quaternions | Not needed for a planar arm. |
| Dynamics equations, LQR, MPC | They need calculus. |
| Kalman filter derivation | Teach the idea with two overlapping curves. |
| SLAM algorithms | Show the problem and a demo. Do not implement one. |
| How neural networks work inside | Treat the network as a curve fitter with knobs. |
| RL algorithms | One lesson on rewards and how they go wrong. |
| Soldering, circuit design, C++ | Different course. |
| Legged robots and drones | Use as examples, not as projects. |
| Computer vision pipelines | One detector used as a sensor that is sometimes wrong. |

---

## 6. Chapter syllabus

Each chapter opens with the last chapter's robot failing at something new.

| # | Chapter | Lessons | What it covers | Why it is here | Failure that leads on |
|---|---|---|---|---|---|
| 1 | **What makes it a robot?** | 4 | Sense–think–act loop. Light-following creature. Seeing only numbers. First line of code. | A win in minutes, and the idea every later chapter reuses. | It reacts, but we cannot make it do one exact thing. |
| 2 | **Making things move** | 4 | Motors, power by pulses, torque against speed, gears, servos. | Explains why robots are heavy, slow or weak. | Same command, different result. |
| 3 | **Driving** | 5 | Two wheels to a path, turning, robot view against world view, encoders. | Fewest inputs for the richest behaviour. | The square never closes. |
| 4 | **Sensing a messy world** | 5 | Distance sensors, noise, blind spots, sample rate, average against median, thresholds. | Feedback needs a signal you can trust. | It sees the wall and still hits it. |
| 5 | **Feedback** | 6 | On/off, P, PD, PI, delay, tuning method, line and wall following. | The most useful idea in robotics. Give it the most time. | It does one thing well and nothing else. |
| 6 | **Deciding what to do** | 4 | State machines, priorities, recovery, debugging from logs. **Mini-capstone: robot vacuum.** | Turns skills into a job. A natural stopping point. | It circles forever, because it has no memory of place. |
| 7 | **Where am I?** | 6 | Odometry, drift, frames, landmarks, belief as bars, particle filter. | The first deep idea, now properly motivated. | It knows where it is, but not how to get there. |
| 8 | **Finding a way** | 5 | Grid maps, BFS, A*, robot size, follow the path, replan. | The most visual chapter, and a reward after chapter 7. | It arrives, and cannot touch anything. |
| 9 | **Arms and hands** | 6 | Two-joint forward and inverse kinematics, reach, two solutions, awkward poses, gripping. | Reuses frames from 7 and "grow the obstacles" from 8. | The fixed grasp fails on a new object. |
| 10 | **Robots that learn** | 5 | Teach by driving, compounding error, data variety, rewards that backfire, vision-language-action models, sim against real. | Now the learner can judge the claims. | One demo working is not a robot working. |
| 11 | **Fetch and deliver** | 2 + project | Combine everything. Score over many random rooms. Safety, society, and what to learn next. | Proof of ability, and a portfolio piece. | — |

### The argument for this order

- **Control comes before localization.** Learners feel feedback working in one minute. Probability takes longer to pay off.
- **State machines sit in the middle.** They let the learner finish something real before the harder half.
- **Localization comes before planning.** A path is useless if you do not know where you are on it.
- **Planning comes before arms.** "Make obstacles bigger by the robot's radius" is the simplest form of configuration space. The arm then uses the full idea.
- **Learning comes last.** The learner has already hand-written policies, so "a policy maps observations to actions" is a summary, not a definition.
- **The same loop returns in every chapter.** Georgia Tech's open textbook does this well: same questions, harder robot ([book](https://www.roboticsbook.org/intro.html)).

**The best counter-argument:** many newcomers arrive because of robot arms and AI. Answer it in lesson one. Show the capstone robot picking up the package, then say "you will build this". Chapters 9 and 10 can also have a free preview demo.

---

## 7. Lesson design

### A standard lesson: 8–14 small steps, 10–15 minutes

1. **Watch it fail.** A robot, one sentence, no theory.
2. **Predict.** Pick or draw the outcome. The learner must commit before running.
3. **Play.** One control, one visible effect.
4. **Name it.** Two or three sentences. The term arrives after the experience.
5. **Add one twist.** The second control, or the second idea.
6. **Code it.** The same behaviour, now in Python.
7. **Break it.** Change the world so the solution fails.
8. **Recall.** One question on this lesson and two from older chapters.

### Rules

- **Consequence before correction.** Run the wrong answer and let the robot hit the wall. Then explain that specific error. Never show only "Incorrect".
- **Climb a code ladder.** Move a slider → change a number → fill a gap → order mixed-up lines → write a function → fix broken code. Ordering lines teaches as well as writing them, in less time ([study](https://doi.org/10.1145/3230977.3231000)).
- **Check behaviour, not text.** "Reached the goal, no contact, under 20 seconds" allows many solutions. Run several random seeds so luck does not pass.
- **Hints in three levels.** A question, then where to look, then a worked example of a similar problem. Offer the solution after real attempts, and ask the learner to explain it.
- **Keep old code.** The controller from chapter 5 drives the path in chapter 8. This solves the "draw the rest of the owl" gap.
- **Mix the review.** Bring back old skills in new settings. In one school trial, mixed practice scored 61% against 38% a month later ([study](https://doi.org/10.1037/edu0000367)).
- **AI helps, but does not write graded answers.** It may ask questions and explain errors. End each project with "explain why your robot did this at 0:14".
- **Progress means new abilities.** The rover gains encoders, then lidar, then an arm. Avoid leagues and streak pressure.
- **Never write "simply", "just" or "obviously".**

---

## 8. What would make this clearly better than anything else

1. **Moving in one minute.** No account, no install. Every other route starts with setup or a video.
2. **One robot and one mission from start to finish.** Other courses are a set of topics. This is a machine that grows.
3. **A flight recorder in every lesson.** Scrub time and see sensor values, belief, state and commands together. Bret Victor showed this idea with a [road-following car](https://worrydream.com/LadderOfAbstraction/), and no course I found has built it in.
4. **Tuning taught as a skill.** Overlay past runs, sweep a gain, and click any point to replay it. Tuning is one of the most-viewed topics on Robotics Stack Exchange ([358,000 views](https://robotics.stackexchange.com/q/167)), and it rarely gets a lesson.
5. **Failure on purpose.** Every lesson breaks its own solution with slip, noise, delay or a moved object.
6. **Success rates instead of demos.** Learners run their code in 100 random rooms at once. They leave knowing that one good run proves little.
7. **Robot learning done in the page.** The learner drives, trains a small policy in the browser, and watches it fail in a new room. Hugging Face's own units on this were still unreleased in December 2026.
8. **The same code on a real robot, by USB, from the same lesson.** Never required. The lesson compares the sim trace with the real one, which turns the gap into the lesson.

---

## 9. Misconceptions to defuse

| Ch. | The learner thinks… | Defuse it by… |
|---|---|---|
| 1 | Robots look like people, and understand what they see | Sorting real machines, then driving the rover from its numbers alone |
| 1 | Clever behaviour needs clever code | A two-wire creature that seems afraid of light |
| 2 | More voltage means more strength at any speed | A motor lifting a weight along its torque–speed line |
| 2 | Gears create power | Trading speed for torque on a ramp |
| 3 | Equal commands mean a straight line | Twenty rovers with 1% motor differences |
| 3 | "Left" is the same for me and the robot | Steering a rover that faces you |
| 4 | A sensor reports the truth | An angled wall that sends no echo back |
| 4 | More averaging is always better | Showing the delay it adds |
| 5 | Higher gain means better control | Raising it until the rover shakes |
| 5 | PID gains can be copied from the internet | The same gains on a heavier rover |
| 5 | You always need all of PID | A line follower that is best with PD |
| 6 | If each part works, the whole works | Two good behaviours that undo each other |
| 7 | Counting wheel turns gives position | A believed rover drifting away from the real one |
| 7 | An accelerometer can track position | One second of tiny error, integrated twice |
| 7 | "Uncertain" means "no information" | Bars that sharpen after two vague clues |
| 8 | The shortest path is the best path | A path that scrapes the wall |
| 8 | A* finds something BFS cannot | Same path on a plain grid, far fewer cells checked |
| 9 | Each target has one arm pose | Two ghosts, elbow up and elbow down |
| 9 | Moving joints evenly moves the hand in a line | Drawing both paths |
| 10 | More data fixes everything | 100 copies of the same demo |
| 10 | A policy that copies me will act like me | One small error that grows |
| 10 | A great video means a solved problem | Asking "how many tries?" |
| 11 | If it works in sim, it works | Changing friction and delay |

---

## 10. Interactive moments

48 candidates. **★ marks the 20 to build first.** "2D" means a canvas and a small custom simulator. "3D" means a physics engine such as [Rapier](https://rapier.rs/docs/) or [MuJoCo WASM](https://github.com/google-deepmind/mujoco/tree/main/wasm).

| # | Ch. | The learner… | The moment it teaches | Build |
|---|---|---|---|---|
| 1 ★ | 1 | Wires two light sensors to two motors, straight or crossed, after predicting the result | Fear and attraction from two wires | 2D |
| 2 ★ | 1 | Drives using only the robot's five numbers, then reveals the camera view | Robots do not see a room | 2D |
| 3 | 1 | Slows the sense–think–act loop until the rover hits a wall it can see | Time matters | 2D |
| 4 | 1 | Sorts a thermostat, toy car, dishwasher, vacuum and surgical robot by what they sense and decide | A robot is a loop, not a shape | Cards |
| 5 ★ | 2 | Drags the on-time of a pulse, then zooms out until the pulses blur into "half speed" | Power by switching | 2D |
| 6 | 2 | Adds weight to a motor shaft and slides down the torque–speed line to a stall | Strong or fast, not both | 2D |
| 7 | 2 | Picks a gear ratio, then races up a ramp and along a flat | The trade in gears | 2D |
| 8 | 2 | Opens a servo, pushes its arm by hand and watches it push back | Feedback hides inside a cheap part | 2D |
| 9 ★ | 3 | Sets two wheel speeds and sees the arc and its turning centre move | All driving is arcs | 2D |
| 10 ★ | 3 | Codes a square, then releases 20 rovers with slightly different motors | Open-loop plans fall apart | 2D |
| 11 | 3 | Steers a rover that faces them, with robot axes and world axes switched on and off | Whose left? | 2D |
| 12 | 3 | Rolls a wheel along a ruler while encoder ticks count up | Turns become distance | 2D |
| 13 ★ | 4 | Turns a wall until the ultrasonic echo misses the sensor | Sensors have blind spots | 2D |
| 14 ★ | 4 | Watches readings pile into a histogram, then drags the averaging window | Smooth costs delay | 2D |
| 15 | 4 | Drags a robot around a room and sees the lidar scan, with one glass wall | What a scan is, and what it misses | 2D |
| 16 | 4 | Adds one wild reading and compares average with median | Choosing a filter | 2D |
| 17 | 4 | Tilts a virtual board (or a phone) and blends a drifting gyro with a jittery accelerometer | Two poor sensors make one good one | 2D |
| 18 ★ | 5 | Holds the rover on a line by hand with added delay, then compares with a controller | You are the controller | 2D |
| 19 ★ | 5 | Turns the P gain with ghosts of earlier runs on the plot | Fast, slow, shaky | 2D |
| 20 | 5 | Adds delay until a good controller fails | Delay causes wobble | 2D |
| 21 | 5 | Puts the rover on a slope and sees the leftover error fill an area | Why I exists | 2D |
| 22 ★ | 5 | Sweeps two gains, sees a heat map of lap times and clicks any cell to replay | Tuning is a search | 2D |
| 23 | 5 | Races one sensor, two sensors and proportional control on one track | Better sensing or better control? | 2D |
| 24 ★ | 6 | Draws a state machine that lights up as the rover runs, and finds the missing arrow | Being stuck is a missing transition | 2D |
| 25 | 6 | Places obstacles to trap a simple robot | Reaction without memory has limits | 2D |
| 26 | 6 | Drags two thresholds apart until a flickering robot calms down | Hysteresis | 2D |
| 27 ★ | 7 | Raises wheel slip and watches the believed rover leave the real one, then touches a landmark | Drift and correction | 2D |
| 28 ★ | 7 | Presses "move" and "sense" in a corridor of doors while bars shift and sharpen | Belief, with no formula | 2D |
| 29 ★ | 7 | Picks up the robot mid-run and drops it elsewhere in a particle cloud | Recovering from being lost | 2D |
| 30 | 7 | Drags a robot and one lidar point, with coordinates in three frames | Same point, three addresses | 2D |
| 31 | 7 | Stretches two overlapping guesses and sees the combined one | Trust the sharper source more | 2D |
| 32 ★ | 8 | Paints walls and watches BFS and A* spread, with a count of cells checked | A hint saves work | 2D |
| 33 ★ | 8 | Widens the robot until the path vanishes | Planning needs a body | 2D |
| 34 | 8 | Paints carpet and mud, and sees the route change | Best depends on cost | 2D |
| 35 | 8 | Drives to reveal a map, then turns on drift and sees walls double | Why SLAM is hard | 2D |
| 36 | 8 | Drops a box on the planned path | Plans expire | 2D |
| 37 ★ | 9 | Drags a two-joint arm's hand and sees both solutions as ghosts | None, one or two answers | 2D |
| 38 | 9 | Draws a path in joint space and sees it in the room, with an obstacle in both | Two views of one motion | 2D |
| 39 | 9 | Pulls the hand straight outward and watches joint speeds spike near full reach | Awkward poses | 2D |
| 40 | 9 | Places two fingers on odd shapes and changes friction | What holds and what slips | 2D |
| 41 | 9 | Slides a load outward while the shoulder motor turns red | Reach costs torque | 2D |
| 42 ★ | 10 | Drives three laps, trains a tiny network in the page, then moves the start point | Copying works, until it does not | 2D |
| 43 | 10 | Looks through demos to find why a policy always reaches left | Data carries habits | 2D |
| 44 | 10 | Writes a reward and watches the robot cheat | You get what you reward | 2D |
| 45 | 10 | Changes the instruction, light and cup position for a recorded language-driven robot | Where big models help and break | Pre-recorded |
| 46 ★ | 10 | Moves friction, mass and delay away from the training values | Sim and real differ | 2D or 3D |
| 47 ★ | 11 | Scrubs one run with sensors, belief, state and commands lined up | How to debug a robot | 2D |
| 48 | 11 | Launches 100 tiny rooms at once and reads the success rate | Reliability | 2D |

**Build these two shared tools first,** because most rows depend on them:
- a repeatable 2D rover simulator that can run many copies at once
- the time-scrubbing flight recorder (row 47), then use it from chapter 3 onward

Numbers 22 and 47 come from Bret Victor's work. Number 28 follows Sebastian Thrun's classic lesson. Number 1 follows Valentino Braitenberg's vehicles. Credit them in the lessons.

---

## 11. Projects and hardware

### Projects

| When | Project | Passes when |
|---|---|---|
| Ch. 3 | **Sign your name.** Drive a shape of your choice. | The path matches within a tolerance |
| Ch. 5 | **Line race.** Beat the par time. | Three clean laps on an unseen track |
| **Ch. 6** | **Robot vacuum (mini-capstone).** | Covers 80% of ten random rooms |
| Ch. 7 | **Lost robot.** Find yourself after being moved. | Correct position in most of 20 trials |
| Ch. 9 | **Sorting arm.** | Sorts 10 items without a drop |
| Ch. 10 | **Teach, test, fix.** | A short report: where it failed, what data you added, and the new success rate |
| **Ch. 11** | **Fetch and deliver (capstone).** | Success rate over many unseen buildings, plus an explanation of one failure |

Capstone alternatives: museum guide, warehouse picker, or search and rescue. All use the same skills.

Let learners share a replay link. It is a portfolio item that shows a robot, not a certificate.

### Hardware tiers

Prices seen on 2026-12-23. Every lesson must be complete in the simulator, because Safari and iPad cannot connect to USB or Bluetooth devices.

| Tier | Kit | Cost | Gains a hardware version |
|---|---|---|---|
| **0. None** | Browser only | $0 | Whole course |
| **1. Sensor board** | [micro:bit v2](https://microbit.org/buy/) | about $20 | Ch. 1 (sense–act), Ch. 4 (real noise), row 17 |
| **1+. Cheap wheels** | micro:bit plus [Maqueen Lite](https://www.dfrobot.com/product-1783.html) | about $52 | Adds Ch. 3 open-loop driving, basic line following, Ch. 6. **No encoders, so not Ch. 7.** |
| **2. Recommended** | [XRP kit](https://www.sparkfun.com/experiential-robotics-platform-xrp-kit.html) | about $120 | Ch. 1–8 (chapter 1 reacts to distance instead of light), and a simple servo lift for Ch. 9 |
| **3. Arm** | [SO-101](https://github.com/TheRobotStudio/SO-ARM100) | $250 for motors only, about $415 pre-assembled | Ch. 9 and 10 |

- **Support the XRP first.** Its sensors match chapters 1–8, and its [open-source web editor](https://github.com/Open-STEM/XRPWeb) already connects by USB and Bluetooth.
- **Add the SO-101 second.** Its $250 kit excludes the 3D-printed parts. Offer a guided check of each motor, because calibration and wiring are where owners get stuck.
- **Best hardware lessons,** in order of value: the square that does not close, real sensor noise, tuning a line follower, and drift against a landmark. In each, overlay the real trace on the simulated one.
- **For Ch. 8 on the XRP,** use a taped floor grid. It has no lidar.

### Where next

End with a short map: ROS 2 through [Henki Robotics](https://github.com/henki-robotics/robotics_essentials_ros2), theory through [Modern Robotics](https://hades.mech.northwestern.edu/index.php/Modern_Robotics), learning through [Hugging Face](https://huggingface.co/learn/robotics-course/unit0/1), and a full university course through [Princeton](https://irom-lab.princeton.edu/intro-to-robotics/).

---

## 12. Decisions still open

These need a choice from the product owner, or a test:

1. **Is Python required?** I recommend yes, with an on-ramp and no block-coding mode.
2. **What do the first two chapters cost?** I recommend free and with no account, because early engagement decides completion.
3. **Which Python runtime?** Test load time on a cheap laptop. Pyodide has NumPy. MicroPython is much smaller and matches the XRP.
4. **Do phones count?** Demos can work on a phone. Writing code there is poor. I recommend demos and review on phones, and projects on laptops.
5. **Test the riskiest lesson early.** Prototype number 28 (belief as bars) and number 42 (teach by driving) with five beginners before writing the full chapters.
