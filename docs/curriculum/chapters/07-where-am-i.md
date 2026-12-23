# Chapter 7: Where am I?

Chapter slug `where-am-i`. Six items (two lessons, three labs, one project), 109 minutes.

## Arc

- **Opening failure.** The last step of 6.5, recalled: told to go back to its dock, the vacuum wanders until it happens to cross it, which took anywhere from no time at all to almost 5 minutes in 20 tries. The dock is where it started, so it knows where home is. What it does not know is where it is now.
- **Through-line.** A robot can keep track of where it is by adding up its own moves. Each pass of the loop the encoders give two short wheel distances; their average is how far the rover moved and their difference over the wheel base is how far it turned (3.1); the across-and-up rule (3.3) turns that move into a change in x and y. Nothing in this looks at the world, so every small error is kept, and errors in heading grow fastest, because a wrong heading sends every later metre the wrong way. A gyro measures turning directly and slows the drift; only something at a known place, a landmark, takes drift back, and only for what it measures. Sensors report what they see from the robot, while maps live in the room: a reading becomes a map point by turning it through the robot's heading and shifting it by the robot's position. When the robot does not know where it started, it can keep a chance for every place it might be, raise the chances of places that explain what it senses (multiply, then rescale) and blur them when it moves. A particle filter does the same with a few hundred guesses of the full pose: move them all as the wheels say, score each by how well it explains the scan, and keep copies of the good ones, while a few fresh guesses keep it able to change its mind.
- **True at the end.** (1) Counting wheel turns 20 times a second, the clean rover's estimate stays within 3 mm of the truth through a 30 s wander and it parks within 2 cm of its dock; the three realistic rovers of 3.5 stop between about 40 and 70 cm from it. (2) Over 2 m with one tyre 0.6% larger, the estimate ends 0.4 cm out along the way and 8.6 cm out across it; twice the distance gives four times the sideways error (34 cm at 4 m). With the gyro's heading the realistic rovers stop 4 to 5 cm from the dock after 3 minutes of wandering, but the gyro drifts about 1° a minute and after 10 minutes they are about 20 cm off again. Round a taped loop, the distance count drifts by up to 77 cm in 20 laps; resetting it at four stripes keeps it within 2.5 cm. (3) A reading of d at angle a, taken by a rover at (x, y) facing θ, is the room point (x + d·cos(θ + a), y + d·sin(θ + a)); `math.atan2(up, across)` is the direction of a point. (4) In a loop corridor of 10 places with 4 doorways, one "doorway" reading from a sensor that is right 9 times in 10 raises each doorway place from 0.10 to 0.21 and drops each wall place to 0.02; after five readings and four moves, 0.63 sits on the true place. (5) 300 guesses scored on 9 scanner readings find a rover set down anywhere in a furnished 2.4 × 2.0 m room, to within about a centimetre, in 14 of 20 starts within a minute; replacing 15 guesses with fresh ones at every step makes it 20 of 20 and lets it recover when it is picked up and moved.
- **Misconceptions defused.** "The encoders tell the robot where it is" (7.1: they tell it how far each wheel turned; position is added up from that, and every error is added in too). "Small errors average out" (7.2: a tyre difference pushes the same way every metre, and heading errors grow rather than cancel). "A landmark fixes everything" (7.2: a stripe fixes the distance along a track; in a room it does nothing for heading). "The rover's left is the map's left" (7.3: a reading's address changes when the rover turns; the point does not move). "If a place is unlikely, rule it out" (7.4: multiply by 0 and one wrong reading deletes the truth for good; 7.5: a cloud with no doubt left cannot recover when the robot is moved). "The more certain the score, the better" (7.5: a score that is too strict lets one lucky guess win too early).
- **Scope fences.** No Kalman filter beyond a `Reveal` that names it; no covariance, no matrices, no derivation of the bell-shaped score (it is used, not derived); belief bars in one dimension only; no mapping while localising (a `Reveal` names SLAM); no compass or accelerometer; the motion model for particles is "move like the wheels, plus a little wobble". `math` arrives in 7.1 (`cos`, `sin`, `pi`, `hypot`); `atan2` is used inside a given function in 7.1 and written by the learner in 7.3. No classes, no numpy.
- **Failure that leads on.** The last step of 7.6: localised, the rover is told to go to its dock, which sits behind a bookshelf. It turns to face the dock and drives straight at it, meets the bookshelf, slides along it to the point nearest the dock and stays there, pressing; from 14 of 20 starting places in our runs. It knows where it is, and where the dock is, and still cannot get there.

## Shared setup for this chapter

- **The rover.** The standard rover of chapter 6: bumper, status light and buzzer; the front range sensor with the `first-room` cone (20 readings a second, noise 0.01 m); the 36-reading scanner, measured from the rover's centre (noise 0.01 m, nothing seen reads `robot.RANGE_MAX`, 2 m; api-requests.md A5); four line sensors; encoders with 360 counts a wheel turn, so one count is 2π × 0.033 ÷ 360 = 0.000576 m of wheel (3.4); and the gyro (5.3).
- **Clean and realistic.** A clean rover has matched tyres, no slip and a perfect gyro. The realistic rovers are 3.5's three: "Realistic 1" to "Realistic 3", seeds 1 to 3, the right tyre +0.6%, −0.3% and +0.9% larger than the left, 2% wheel slip, and now a gyro that drifts 1° a minute (`gyroDrift: 0.0003` rad/s) with a little wobble (`gyro: 0.001`). `BatchRunner`'s twenty rovers each draw their own tyre difference (`wheelBias: 0.005`) and gyro drift (`gyroDrift: 0.0003`, requested in widgets.md W7), with 2% slip.
- **The room's frame.** Every position in this chapter is in the room's frame, as in 3.3: origin at the room's centre, x to the right, y up the screen, headings anticlockwise from +x in radians. A program learns where it starts from `task.start` (api-requests.md A8) and keeps its estimate as a tuple, `pose = (x, y, theta)`. Plotting `est_x`, `est_y` and `est_theta` draws the estimate as a violet ghost rover beside the blue one (A9).
- **Colours.** Blue for the true rover, violet for belief (the ghost, belief bars, particles), cyan for what the sensors see (scan dots), yellow for goals (the dock), as everywhere in the course.
- **Loop rates.** Odometry runs 20 passes a second (`sleep(0.05)`). The particle filter updates 4 times a second (`sleep(0.25)`, or every fifth pass of a 20-pass loop in 7.6).
- **Numbers used all chapter.** One count: 0.000576 m. `dock-room` (2.4 × 2.0 m, empty, dock at the start (−0.85, −0.65), facing 0.5 rad): 6.3's wander for 30 s then home; clean rover: estimate within 3 mm, parks within 2 cm; Realistic 1 to 3: estimate 37, 9 and 43 cm out at 30 s, stops 43, 38 and 68 cm from the dock; twenty rovers: 7 to 91 cm. With the gyro's heading: 1 to 3 cm after 30 s; 4 to 5 cm after 180 s (twenty rovers: 0.4 to 14 cm, about 4 cm in the middle); 19 to 23 cm after 600 s. Straight 2 m with a 0.6% tyre difference: 0.4 cm along, 8.6 cm across; 4 m: 34 cm across. `station-loop`: count behind by 10 to 77 cm after 20 laps (25 cm on the clean rover, from cutting the corners); with resets at four stripes, within 2.5 cm. Blend: 1.10 m (wobble 0.06 m) and 1.00 m (wobble 0.02 m) give 1.01 m (wobble 0.019 m). `particle-room`: plain filter (300 guesses, 9 beams, spread 0.10 m): found in 13 of 20 starts by 30 s, 14 by 60 s, to within about 1 cm and 2°; with 15 fresh guesses a step: 19 and 20 of 20; with 50 guesses: 5 of 20; spread 0.02, 0.10, 0.50 m: 7, 10 and 8 of 10; picked up at 30 s: found again in 4 of 10 without fresh guesses, 10 of 10 with. `lost-flat`: the 7.5 filter without fresh guesses passes 5 of 20 starts; with them, 20 of 20; the reference (500 guesses, 12 beams, 15 fresh, median), 20 of 20 within 2 cm.
- **Widgets.** `CodeLab` with the violet ghost (A9), `PredictPanel`, `BatchRunner`, `FrameExplorer`, `FlightRecorder`, `ClipQuiz`, `ExplainMoment`, `Quiz`, `NumericAnswer`, `Order`, `Reveal`. New in this chapter: `OdometryView` (W21: one move at a time, two ghosts on a straight drive, the distance count round a taped loop), `BeliefBars` (W22), `ParticleView` (W23), `FrameExplorer`'s "reading" and "direction" modes (W11), `BatchRunner`'s tiles (W7); for code labs, the estimate check (C19), labs with no robot (C20, `kind="python"`) and a rover the lesson drives while the program only senses (C21, `autopilot`); `plot` drawing points and clouds on the stage (A12); `task.start`, `task.scan_at` and `task.random_pose` (A8); picking the rover up mid-run (S24). Lesson-local: `BlendLine` (7.2).
- **Worlds** (widgets.md section 6): `dock-room`, `station-loop`, `particle-room`, `lost-flat`. 7.4 uses no world: its corridor is drawn by `BeliefBars`.

---

## 7.1 `dead-reckoning`: Counting your way home

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Add up the wheels' moves to keep track of where the rover is, then use that estimate to drive home.
- **Objective.** The learner can turn two wheel distances into a move (forward distance and turn) and a move into a new pose with the across-and-up rule; write `update_pose(pose, left_ticks, right_ticks)`; keep the estimate up to date on every pass of a loop from the change in the counts since the last pass; and say why a realistic rover's estimate and the truth part company.
- **Prerequisites.** `robot-vacuum`, `whose-left`, `counting-turns`.
- **Python introduced.** `import math`, `math.cos`, `math.sin`, `math.pi`, `math.hypot` (the length of a move: √(across² + up²)); a pose as a tuple `(x, y, theta)`, returned from a function and unpacked (3.4 unpacked two values; this is three); `task.start` (api-requests.md A8); plotting `est_x`, `est_y`, `est_theta` to draw the estimate (A9).

### Steps

1. **Lost at home time.** "In 6.5 the vacuum, told to go home, wandered until it happened to cross its dock."
   Interactive: `Quiz` "To drive home on purpose, what must the vacuum know that it does not?" Options: (a) "Where its dock is" — feedback: "It knows: the dock is where it started. Knowing the destination is no use if you do not know where you are." (b) "Where it is now" (correct) (c) "How far it has driven" — feedback: "Its encoders know that (3.4), but not in which directions." Explain: "It knows where it started. If it kept track of every move since, it would know where it is now."
2. **One move.** "Each pass of the loop the wheels turn a little. In 3.1 you turned two wheel distances into a forward distance and a turn; in 3.3 you turned a distance and a heading into across and up. Put them together."
   Interactive: `OdometryView` (W21) in `step` mode: the rover at (1.00, 0.50) facing 30°, both wheels set to roll 0.10 m, the new estimate hidden. `NumericAnswer` "What is the rover's new x?" answer 1.09, unit m, tolerance 0.01. Explain: "Both wheels rolled 0.10 m, so the middle moved 0.10 m and did not turn. Across: 0.10 × cos 30° = 0.087 m, so x = 1.087. Up: 0.10 × sin 30° = 0.05 m, so y = 0.55." The widget then plays the move and shows the new pose.
3. **A move that turns.** Interactive: the same `OdometryView`, the left wheel set to 0.03 m and the right to 0.05 m. `NumericAnswer` "How many degrees does the rover turn?" answer 8.2, unit °, tolerance 0.3. Explain: "It turns by the difference over the wheel base: (0.05 − 0.03) ÷ 0.14 = 0.143 rad, which is 8.2°. The middle moves the average, 0.04 m." Then the learner drags the two wheel sliders freely (each −0.10 to 0.10 m) and watches move after move add up (gate `moved`).
4. **Name it.** "Adding up wheel moves to keep track of position is <Term>odometry</Term>. Working out where you are from a known start and the moves made since, without looking at the world, is <Term>dead reckoning</Term>: it is how ships' navigators worked before satellites, from speed, heading and time. What the robot believes is its <Term>estimate</Term>; where it really is, the simulator calls the truth."
5. **Code it: one move.** "Write `update_pose`. The program below wanders for 30 s, as your 6.3 vacuum did, and keeps the estimate up to date on every pass." (Task 1.)
6. **Watch the ghost.** The run: the violet ghost sits on the blue rover the whole time. Under the stage, the estimate check (C19) reads "Your estimate stayed within 0.3 cm of the truth." Text: "On a clean rover, counting is enough."
7. **Code it: go home.** "Now add the reason for all this. After 30 s, turn toward home and drive there, using your estimate. `turn_to_face` is given: it says how far to turn to face a point. Lesson 7.3 opens it up." (Task 2.)
8. **Predict: three real rovers.** "The same program on the three realistic rovers from 3.5: tyres a fraction of a percent different, wheels that slip a little."
   Interactive: `PredictPanel` wrapping the lab's "Realistic 1 to 3" variants. Options: (a) "They park on the dock, as the clean rover did" — feedback: "They would, if their counts matched the ground they covered." (b) "A few centimetres off" — feedback: "Watch how far apart the ghost and the rover get during the wander." (c) "Tens of centimetres off" (correct). Run: the ghost and the rover drift apart during the wander, and each rover stops where its ghost thinks home is: 43, 38 and 68 cm from the dock in our runs. Explain: "Each rover went exactly where its estimate said home was. The estimate was wrong: its error had been growing since the start, and nothing in the program could notice. The next lesson finds out where the error comes from."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `robot-vacuum`).
11. **Recall question 3** (brings back `whose-left`).

### Code

World `dock-room` (widgets.md section 6): 2.4 × 2.0 m, walled, empty; the dock, a yellow pad (goal "dock", radius 0.06 m), at the start (−0.85, −0.65), the rover on it facing 0.5 rad. Clean rover. `recorder: ["est", "wheels"]`; the ghost is drawn from `est_x`, `est_y`, `est_theta` (A9). `saves: ["update_pose"]`, so 7.2, 7.3, 7.5 and 7.6 can `from toolbox import update_pose` (C4). Variants for step 8: "Realistic 1" to "Realistic 3" (shared setup). `maxTime: 60`.

**Task 1 (step 5): one move.** Lab id `dead-reckoning`.

Starter:

```python
import math
import random

TICK = 2 * math.pi * robot.WHEEL_RADIUS / robot.TICKS_PER_REV   # metres per count: 0.000576

def update_pose(pose, left_ticks, right_ticks):
    x, y, theta = pose
    left = left_ticks * TICK            # how far each wheel rolled, m
    right = right_ticks * TICK
    d = ___                             # how far the middle of the rover moved
    turn = ___                          # how far it turned, in radians (3.1)
    x = x + ___                         # across (3.3)
    y = y + ___                         # up
    return (x, y, theta + turn)

WANDER = 30                             # seconds of wandering

pose = task.start                       # where the rover starts, in the room: (x, y, theta)
last_left, last_right = robot.encoders()
state = "explore"
started = clock()
turn_time = 0
while clock() < WANDER:
    left, right = robot.encoders()
    pose = update_pose(pose, left - last_left, right - last_right)   # the move since the last pass
    last_left, last_right = left, right
    x, y, theta = pose
    plot("est_x", x)                    # these three draw the ghost
    plot("est_y", y)
    plot("est_theta", theta)

    distance = robot.range()            # the wander from 6.3
    if state == "explore":
        robot.drive(0.4, 0)
        if distance < 0.30:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
    elif state == "turn":
        robot.drive(0, 2)
        if clock() - started > turn_time and distance > 0.45:
            state = "explore"
            started = clock()
    sleep(0.05)
robot.stop()
```

Reference solution: the blanks are `(left + right) / 2`, `(right - left) / robot.WHEEL_BASE`, `d * math.cos(theta)` and `d * math.sin(theta)`.

- **Pass criteria.** C19 `estimate`, `within: 0.02` (label "Your estimate stays within 2 cm of the truth"), compared at every plotted moment. The reference stays within 0.3 cm for the whole 30 s. In this empty room the wander never touches a wall.
- **Hints.** (1) "The middle of the rover moves the average of the two wheels. It turns by their difference divided by the wheel base (3.1): right minus left, so a turn to the left is positive." (2) "A move of d at heading θ goes d·cos θ across and d·sin θ up (3.3). In Python: `math.cos(theta)`, with θ in radians, which is what the pose holds." (3) "`d = (left + right) / 2`, `turn = (right - left) / robot.WHEEL_BASE`, `x = x + d * math.cos(theta)`, `y = y + d * math.sin(theta)`."
- **Likely wrong programs and what the learner sees.**
  - `update_pose(pose, left, right)`, the counts since the start rather than since the last pass: every pass adds the whole distance so far again, and the ghost leaves the room within a second. The check says how far off the estimate was and when: "Your estimate was more than 3 m from the truth after 1 s. Pass the change in the counts since the last pass."
  - `turn = (left - right) / robot.WHEEL_BASE`: the ghost turns right where the rover turns left; it follows for the first straight, then heads off on a mirror path.
  - `d = left + right`: the ghost runs twice as far as the rover on every straight.
  - Forgetting `TICK` (counts used as metres): a pass's 30 or so counts become 30 m, and the ghost leaves the room on the second pass; the check reports it.
  - Updating with the new heading, `theta + turn`, inside the cosine and sine: also right, to within a millimetre over 30 s at 20 passes a second. It passes.

**Task 2 (step 7): go home.** Lab id `dead-reckoning-home`.

Starter: Task 1's program with these changes (Task 1's reference included):

```python
HOME_X, HOME_Y = task.start[0], task.start[1]

def turn_to_face(pose, x, y):
    # How far to turn, in radians, to face the point (x, y); left is positive. Lesson 7.3 opens this up.
    px, py, theta = pose
    a = math.atan2(y - py, x - px) - theta
    return math.atan2(math.sin(a), math.cos(a))

# ... and the loop becomes `while True:`, with this before the wander's `if`:
    if state != "home" and clock() > WANDER:
        state = "home"
# ... and this branch after the wander's two:
    elif state == "home":
        distance_home = math.hypot(HOME_X - x, HOME_Y - y)
        if distance_home < 0.02:
            robot.stop()
            break
        robot.drive(min(0.3, 2 * distance_home), ___)   # turn toward home, as heading hold did in 5.3
```

Reference solution: the blank is `3 * turn_to_face(pose, HOME_X, HOME_Y)`.

- **Pass criteria.** `stopped-in` goal "dock". The clean rover stops 1 to 2 cm from the dock's centre in our runs (it stops when its estimate says it is within 2 cm). The realistic variants are not required: they are step 8's question.
- **Hints.** (1) "Heading hold in 5.3 turned at gain × (setpoint − heading). Here, 'setpoint − heading' is how far the rover must turn to face home." (2) "`turn_to_face(pose, HOME_X, HOME_Y)` gives that angle. Use the gain from 5.3, 3." (3) "`3 * turn_to_face(pose, HOME_X, HOME_Y)`."
- **Likely wrong programs and what the learner sees.**
  - `-3 * turn_to_face(...)`: the rover turns away from home, then circles it; it never gets within 2 cm, and the run ends at `maxTime` with "The program did not finish. It never got close enough to home to stop."
  - `turn_to_face(pose, x, y)` (its own position as the target): the angle to a point it is standing on is meaningless, and it drives in a circle.
  - A gain of 1: it swings home in a wide arc, slower; it still parks.

### Questions

1. (This lesson) "A rover's estimate is (1.00, 0.50), facing 0°. On one pass both wheels roll 0.05 m. On the next, the left wheel rolls 0.07 m back and the right 0.07 m forward. What is the estimate now?"
   - "(1.05, 0.50), facing about 57°" (correct)
   - "(1.05, 0.57), facing 0°" — feedback: "On the second pass the wheels went opposite ways by the same amount: the middle did not move, so x and y stay put."
   - "(1.12, 0.50), facing about 57°" — feedback: "The average of −0.07 and 0.07 is 0: no forward move on the second pass."
   Explain: "First pass: 0.05 m straight ahead along x. Second: no forward move, and a turn of (0.07 − (−0.07)) ÷ 0.14 = 1 radian, about 57°."
2. (Brings back `robot-vacuum`) "Your 6.5 vacuum took anything from no time to 5 minutes to find its dock. Your 7.1 program on a clean rover drives straight there. What does it have that the vacuum did not?"
   - "An estimate of where it is, added up from its own moves since a known start" (correct)
   - "A map of the room" — feedback: "It has no map. It knows where it started and how its wheels have turned since."
   - "A better wander" — feedback: "The wander is the same. Only the 'home' state is new, and it needs the estimate."
3. (Brings back `whose-left`) "A move of 0.5 m at a heading of 120°: how far across (along x) does it go?"
   Interactive: `NumericAnswer` answer −0.25, unit m, tolerance 0.01. Explain: "cos 120° = −0.5, so 0.5 × −0.5 = −0.25: a quarter of a metre to the left. `update_pose` does this on every pass."

### Recap

- Odometry adds up the wheels' moves: forward distance = average of the wheels, turn = difference ÷ wheel base; then across d·cos θ and up d·sin θ.
- Feed it the change in the counts since the last pass, on every pass.
- On a clean rover the estimate stays within millimetres. On a real one, every small error is kept and adds up, and the rover cannot tell.

### Media

- None beyond the interactives.
- Video idea (later): the ghost riding on the rover for 30 s, then the same wander on a realistic rover with the two slowly parting.

### Optional hardware

For robots with encoders (tier 2). Mark a start with an L of tape under the rover's nose and set `pose = (0, 0, 0)` in place of `task.start` (the room's frame is then the start's frame). Drive a route with `forward()` and `turn()` from 3.4: out 1 m, turn 90°, 0.5 m, turn 90°, 1 m. Keep `update_pose` running in the same loop as `forward()`'s, or call it after each move with the counts it moved, and print the estimate at the end. Measure where the rover really is with a tape measure from the start mark, and compare. Expect a few centimetres; the further and the more turns, the more.

---

## 7.2 `drift-and-landmarks`: Drift, and how a landmark fixes it

- **Kind** lesson. **Minutes** 15. **Hardware** yes.
- **Summary** Find out why the estimate drifts, fix most of it with the gyro, and see what a landmark at a known place can and cannot put right.
- **Objective.** The learner can explain why errors in heading cause most of the drift (a wrong heading spoils every metre after it, so the sideways error grows with the square of the distance); take the estimate's heading from the gyro in place of the wheels; say what a landmark measures and so what it can fix; and blend two estimates with weights of 1 ÷ wobble², predicting that the result lies nearer the steadier one.
- **Prerequisites.** `dead-reckoning`, `drive-straight`, `square`.
- **Python introduced.** None. `robot.heading()` is from 5.3.

### Steps

1. **Where did 40 cm come from?** "Your three realistic rovers stopped 38 to 68 cm from the dock. Their estimates had been drifting away from the truth the whole time." Term: "<Term>drift</Term> is error in an estimate that grows over time."
2. **Two kinds of error.** "A count can be wrong in two ways: how far the rover went, and which way it turned. A tyre 0.6% larger than the other makes both kinds."
   Interactive: `PredictPanel` wrapping `OdometryView` in `straight` mode: the rover drives 2 m on equal wheel commands, its right tyre 0.6% larger, with two ghosts: "distance error only" (the counts' total is off, the heading is right) and "heading error only". Options: (a) "The distance ghost ends further from the rover" — feedback: "Its counts are off by 0.3%, the average of the two wheels: 6 mm in 2 m." (b) "The heading ghost ends further from the rover" (correct) (c) "They end about the same distance away" — feedback: "Watch the readouts: one is under a centimetre." Run: the distance ghost ends 0.6 cm behind the rover; the heading ghost ends 8.6 cm to its side. Explain: "The tyre difference turns the rover 2.5° for every metre it drives, and the counts miss that turn. A heading error does not stay put: every metre driven after it goes slightly the wrong way."
3. **Twice as far.** Interactive: `NumericAnswer` "After 2 m the heading ghost was 8.6 cm to the side. How far after 4 m?" answer 34, unit cm, tolerance 3. Explain: "Twice as far, with on average twice the heading error, so four times the sideways error. That is why drift seems to come from nowhere and then grows fast." The `OdometryView` then runs 4 m to show it: 34 cm.
4. **Take heading from the gyro.** "In 5.3 the gyro held a heading while one motor was weaker. It measures turning itself, so a tyre difference cannot fool it. Use its heading in your estimate." (Code, below.)
5. **Twenty rovers.** "Uncertainty is about the spread, not one run."
   Interactive: two `BatchRunner`s, one above the other, each `layout="overlay"`, `count: 20`, `vary: { wheelBias: 0.005, wheelSlip: 0.02, gyroDrift: 0.0003 }`, `show: { endpoints: true, spread: true }`, `miss: "goal"`, `unit: "cm"`, `gate: "ran"`. The first runs the learner's 7.1 program (`program={{ lab: "dead-reckoning" }}`: the wheels' heading, 30 s of wandering); the second runs this lesson's lab (`program={{ lab: "drift-and-landmarks" }}`: the gyro's heading, 3 minutes). Wheels: the twenty stop 7 to 91 cm from the dock. Gyro: 0.4 to 14 cm, about 4 cm in the middle. Term: "How far off an estimate might be is its <Term>uncertainty</Term>. The spread of twenty slightly different rovers, all sure they are home, is a picture of it."
6. **Does drift stop?** "Clean for 10 minutes, then go home, with the gyro's heading."
   Interactive: `PredictPanel` wrapping a read-only `CodeLab`: this lesson's reference with `WANDER = 600` (variants "Realistic 1 to 3", `maxTime: 700`). Options: (a) "Still within 5 cm" — feedback: "That would need a gyro that never drifts." (b) "About 20 cm off" (correct) (c) "More than a metre off" — feedback: "That was the wheels' heading after 3 minutes. The gyro is far better, but not perfect." Run: 19, 21 and 23 cm in our runs. Explain: "This gyro drifts about 1° a minute: 10° after 10 minutes, and a wrong heading spoils every move again. Drift can be slowed but not stopped by counting better. To take it back, the robot has to recognise something whose position it already knows."
7. **Landmarks.** "Something with a known position that the robot can detect is a <Term>landmark</Term>. On the taped loop from chapter 5, stripes cross the tape at four known places."
   Interactive: `OdometryView` in `track` mode (`station-loop`, Realistic 1, built-in line follower at 0.25 m/s, 20 laps at up to 50× speed): the rover follows the loop; a violet tick on the tape marks where its distance count says it is. Readouts: lap, "Count says … m", "Truly … m", "Off by … cm". A switch, "Reset at the stripes". Without resets the tick falls steadily behind: 62 cm after 20 laps (25 cm even on a clean rover, which cuts the corners and so covers less ground than the tape is long). With resets it snaps back at every stripe and stays within 2.5 cm. Gate: `tried-both` (a full lap with each setting). Text: "Factory robots that follow tape on the floor do this: they count wheel turns between markers and reset at each one."
8. **What a stripe cannot do.** Interactive: `Quiz` "Would stripes across the vacuum's floor put right its 10-minute drift?" Options: (a) "Yes: reset the position at each stripe" — feedback: "Try it in your head: the gyro is 10° off. Right after a stripe the position is right, and within a metre it is 17 cm wrong again." (b) "No: a stripe fixes where the rover is across it, but not which way it faces, and the heading error is what grows" (correct) (c) "Only if there are hundreds of stripes" — feedback: "Even then, each reset only fixes one direction, and the heading would still be wrong." Explain: "On the loop, the tape holds the rover's heading for it, so the only drift is distance, which a stripe measures. In a room, a landmark has to tell the robot which way it faces as well; walls seen by the scanner can (7.5). In our runs, snapping the position to stripes in the room did not make the 10-minute miss any smaller."
9. **Snap or blend?** "A landmark's reading wobbles too. If the count says 1.10 m and might be 6 cm off, and the stripe says 1.00 m and might be 2 cm off, which should the robot believe?"
   Interactive: `BlendLine` (lesson-local): a number line with the count (violet dot, a bar 6 cm either side) and the stripe (cyan dot, 2 cm either side); sliders for each wobble; the blend drawn as a violet ring with its own bar. Text: "Give each a weight of 1 ÷ wobble², then take the weighted average." `NumericAnswer` "What is the blend?" answer 1.01, unit m, tolerance 0.005. Explain: "Weights 1 ÷ 0.06² = 278 and 1 ÷ 0.02² = 2,500. (278 × 1.10 + 2,500 × 1.00) ÷ 2,778 = 1.010. The blend sits nearer the steadier source, and its own wobble, 1 ÷ √2,778 = 0.019 m, is smaller than either's." `Reveal` "Where this goes": "Blending with weights of 1 ÷ wobble², and tracking how the wobble grows between landmarks, is the heart of the Kalman filter, published by Rudolf Kálmán in 1960 and used to navigate the Apollo spacecraft to the Moon."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `dead-reckoning`).
12. **Recall question 3** (brings back `square`).

### Code

World `dock-room`, variants "Realistic 1" to "Realistic 3" (gyro drifting 1° a minute). Starter: the learner's 7.1 program (`program={{ lab: "dead-reckoning" }}`; the 7.1 reference if there is none), with the instruction "Use the gyro's heading in place of the wheels', then set `WANDER = 180`." `maxTime: 240`.

Reference solution: the first lines of the loop become

```python
    left, right = robot.encoders()
    x, y, theta = update_pose(pose, left - last_left, right - last_right)
    theta = task.start[2] + robot.heading()     # the gyro starts at 0; the room's heading at the start is task.start[2]
    pose = (x, y, theta)
    last_left, last_right = left, right
```

- **Pass criteria.** `expr` `WANDER >= 180` (label "Wander for 3 minutes", fail "Set WANDER to 180 first."), then in each variant `expr` `math.hypot(sim.x - task.start[0], sim.y - task.start[1]) < 0.08 and sim.stopped` (label "Park within 8 cm of the dock"). In our runs: 3.8, 4.0 and 5.4 cm. With the wheels' heading the same runs stop 1.1 to 2.1 m away.
- **Hints.** (1) "`robot.heading()` is the gyro's heading. Where should it go in your pose?" (2) "The gyro starts at 0 when the program starts (api-requests.md A6), but the rover starts facing `task.start[2]` in the room. Add them." (3) The two lines after `update_pose`, as above.
- **Likely wrong programs and what the learner sees.**
  - `theta = robot.heading()`, without `task.start[2]`: the estimate starts facing 0 while the rover faces 0.5 rad, so the whole ghost path is turned by 29° about the start; the rover misses the dock by tens of centimetres, worse the further it wandered.
  - Setting `theta` but not putting it back into `pose`: nothing changes; the misses are 7.1's.
  - Using the gyro's heading but leaving `WANDER = 30`: the rovers park within 1 to 3 cm, but the first check fails with "Set WANDER to 180 first."

### Questions

1. (This lesson) "One tyre is 0.6% larger than the other. After 1 m the estimate is about 2 cm out to the side. Roughly how far out after 3 m?"
   - "About 6 cm" — feedback: "That would be true if sideways error grew in step with distance. The heading error does; the sideways error grows with its square."
   - "About 19 cm" (correct)
   - "About 2 cm: the errors cancel" — feedback: "The tyre is larger on every turn of the wheel: the error pushes the same way every metre."
   Explain: "Three times as far, nine times the sideways error: 2 × 9 ≈ 19 cm (the 3.3 rule gives 19.3)."
2. (Brings back `dead-reckoning`) "Why does `update_pose` take the change in the counts since the last pass, and not the counts themselves?"
   - "Each call adds one short move; the counts since the start would add every earlier move again" (correct)
   - "The counts reset on every pass" — feedback: "They climb for the whole run (3.4). That is why the program keeps `last_left` and `last_right`."
   - "Smaller numbers are more accurate" — feedback: "A count is exact either way. The question is what the function adds."
3. (Brings back `square`) "In 3.5, twenty rovers ran one square program and ended up to 20 cm apart. In this lesson's words, what were you looking at?"
   - "The uncertainty of dead reckoning: twenty rovers that all counted their way to the same place, and where they really were" (correct)
   - "Noise in the range sensor" — feedback: "The square used no range sensor: only the wheels."
   - "Twenty different programs" — feedback: "One program; twenty rovers with slightly different tyres."

### Recap

- Drift is error that grows. Heading error grows fastest in effect: double the distance and the sideways error is four times as large.
- The gyro measures heading directly and slows drift; it still drifts, about 1° a minute here.
- A landmark at a known place takes drift back, but only for what it measures. Blend with weights of 1 ÷ wobble²: the result sits nearer the steadier source and wobbles less than either.

### Media

- None beyond the interactives.
- Video idea (later): the two ghosts on the 2 m straight, the heading ghost peeling away.

### Optional hardware

For robots with encoders and line sensors (tier 2). Lay a straight line of tape 2 m long and two short stripes across it, at 0.5 m and 1.5 m from the start. Follow the line out with your chapter 5 follower, counting distance as `(left + right) / 2 * TICK` from the start, and stop when the count reaches 1.9 m. Measure where the rover really stopped. Then add a reset: when all your line sensors read dark at once (a stripe, not the line), set the count to the stripe's distance minus the distance from your sensors to your wheels. Repeat and compare. On a short run the difference is a centimetre or two; let it run out and back several times without the reset and watch the count wander.

---

## 7.3 `frames`: Same point, three addresses

- **Kind** lab. **Minutes** 14. **Hardware** no.
- **Summary** Turn a scanner reading into a point in the room, draw the room from a wander, and find which way a point lies with `atan2`.
- **Objective.** The learner can give one point's address as the scanner reports it (distance and angle), as the rover sees it (ahead and to the left) and in the room (x and y); write `to_world(pose, distance, angle)`; explain why a map drawn from a drifting estimate smears; use `math.atan2(up, across)` for the direction of a point; and write `turn_to_face`, including the step that keeps a turn between −180° and 180°.
- **Prerequisites.** `drift-and-landmarks`, `scans`.
- **Python introduced.** `math.atan2`; `range` with a step (`range(0, 36, 4)`); the remainder `%` (`passes % 20 == 0` is true once every 20 passes); `plot(name, (x, y))` draws a dot on the stage (api-requests.md A12).

### Steps

1. **Where is that wall?** "The scanner reports something 0.80 m away at 60°, to the left of the rover's nose. The rover is at (0.50, 0.20), facing 30°. Where is that something in the room?"
   Interactive: `PredictPanel` with `guess` (label "Room y", min −1, max 1.5, step 0.05, unit m, answer 1.00, tolerance 0.05), wrapping `FrameExplorer` (W11) in `reading` mode (rover at (0.50, 0.20), 30°; a cyan beam of 0.80 m at 60°; `hide: ["x", "y"]`). After the guess the room address appears. Explain: "Facing 30°, a beam at 60° to the left points at 30° + 60° = 90° in the room, straight up the screen. 0.80 m straight up from (0.50, 0.20) is (0.50, 1.00)."
2. **Three addresses.** "One point, three ways to say where it is. The scanner's way: how far, and at what angle from the nose. The rover's way: how far ahead and how far to the left (3.3). The room's way: x and y. Turning a position given in one frame into the same position in another is a <Term>transform</Term>."
   Interactive: `FrameExplorer` in `reading` mode with the rover draggable and rotatable and the point fixed in the room. Readouts: "From the scanner: 0.80 m at 60°", "From the rover: 0.40 m ahead, 0.69 m left", "In the room: (0.50, 1.00)". Dragging or turning the rover changes the first two and never the third. Gate: `moved`.
3. **The rule.** "In the room, a reading at angle a from a rover facing θ points along θ + a. From there it is the across-and-up rule from the rover's position: x + d·cos(θ + a), y + d·sin(θ + a)."
   Interactive: `NumericAnswer` "A rover at (−0.30, 0.10) faces 90°. It reads 0.50 m at −90°, to its right. What is the point's room x?" answer 0.20, unit m, tolerance 0.01. Explain: "90° + (−90°) = 0°: the beam points along +x. x = −0.30 + 0.50 = 0.20, and y stays 0.10."
4. **Code it: `to_world`.** "The lesson drives the rover round a furnished room. Your program reads the scan once a second and draws a dot where each reading landed, using the simulator's true pose for now." (Task 1.)
5. **Watch the room appear.** The run: cyan dots collect along the walls, the sofa, the cabinet and the post. In 40 s about 350 dots; drawn from the true pose, half of them lie within 5 mm of a surface. Text: "A scan is a list of distances. Turned into room points, it is a drawing of the room."
6. **Draw from your estimate.** "A real robot has no true pose to call: only its estimate." (Task 2.) After the run: "Now delete the gyro line and run again." The dots smear: drawn from the wheels-only estimate on Realistic 1, half of them land more than 8 cm from any surface and a tenth more than 23 cm, and the walls come out as fans. Text: "A map is only as good as the pose it is drawn from. Put the gyro line back."
   `Reveal` "Drawing a map and finding yourself on it at once": "Here the map came out right because the pose was right. Robots that must do both at once, with no map to start from, solve both problems together. It is called SLAM, simultaneous localisation and mapping, and it is what robot vacuums with a spinning laser on top do."
7. **The direction of a point.** "Now the other way round. The rover knows where a post stands in the room. Which way is it from here?" `math.atan2(up, across)` gives the direction of a move that goes `across` along x and `up` along y.
   Interactive: `FrameExplorer` in `direction` mode: the rover fixed at the origin facing 0°, a draggable point; readouts across, up, and `atan2(up, across)` in degrees. Then `NumericAnswer` "What is `math.atan2(0.5, -0.5)`, in degrees?" answer 135, unit °, tolerance 1. Explain: "Half a metre to the left and half a metre up: up and to the left, 135°. `atan2` takes up first, then across, and uses both signs to get the quarter right. Up ÷ across alone is −1 for both 135° and −45°."
8. **Code it: face the post.** "Write `turn_to_face`, the function 7.1 gave you, and use it to turn the rover on the spot until it faces the post." (Task 3.)
9. **The short way round.** Interactive: `Quiz` "A rover faces 170°. The post lies in the direction −170°. Which way should it turn, and how far?" Options: (a) "340° to the right" — feedback: "That gets there, the long way round." (b) "20° to the left" (correct) (c) "340° to the left" — feedback: "−170° − 170° is −340°: that would be to the right, and still the long way." Explain: "−340° and +20° are the same direction. `math.atan2(math.sin(a), math.cos(a))` gives the version between −180° and 180°, which is the short way round: that is the last line of `turn_to_face`."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `drift-and-landmarks`).
12. **Recall question 3** (brings back `scans`).

### Code

World `particle-room` (widgets.md section 6): 2.4 × 2.0 m, walled; a sofa (rectangle 0.80 × 0.30 m centred at (0.50, 0.70)), a cabinet (0.30 × 0.50 m at (−0.95, −0.30)) and a post (radius 0.06 m at (0.45, −0.45)). Start (−0.60, −0.60), facing 30° (0.524 rad). Scanner 36, noise 0.01 m. `recorder: ["est"]`. Dots from `plot("seen", (x, y))` are drawn in cyan, the last 2,000 kept (A12).

**Task 1 (step 4): `to_world`.** Clean rover, driven by the lesson: `autopilot` (C21) `{ type: "wander", speed: 0.3, near: 0.30, clear: 0.45, turn: "random", backOff: 0.3 }`, which is 6.3's wander with its bumper rule. `saves: ["to_world"]`. `maxTime: 40`.

Starter:

```python
import math

def to_world(pose, distance, angle):
    # A reading `distance` m away, `angle` radians to the left of the rover's nose, as a point in the room
    x, y, theta = pose
    return (___, ___)

while True:
    pose = robot.pose()                    # the simulator's truth, for now
    scan = robot.scan()
    for i in range(0, 36, 4):              # every fourth reading: 40° apart
        if scan[i] < robot.RANGE_MAX:      # a reading of RANGE_MAX saw nothing
            plot("seen", to_world(pose, scan[i], i * math.pi / 18))   # reading i points i × 10° to the left
    sleep(1)
```

Reference solution: `(x + distance * math.cos(theta + angle), y + distance * math.sin(theta + angle))`.

- **Pass criteria.** `expr`, label "0.80 m at 60° from (0.50, 0.20), facing 30°, lands at (0.50, 1.00)": `abs(to_world((0.5, 0.2, math.pi / 6), 0.8, math.pi / 3)[0] - 0.5) < 0.001 and abs(to_world((0.5, 0.2, math.pi / 6), 0.8, math.pi / 3)[1] - 1.0) < 0.001`. A second `expr`, label "0.50 m at −90° from (−0.30, 0.10), facing 90°, lands at (0.20, 0.10)", the same form. The dots are not checked; they are the reward.
- **Hints.** (1) "In the room, the reading points along θ + angle." (2) "Then across-and-up from the rover: across is `distance * math.cos(theta + angle)`, up is `distance * math.sin(theta + angle)`. Add them to x and y." (3) The reference line.
- **Likely wrong programs and what the learner sees.**
  - `math.cos(angle)`, without θ: the room is drawn as if the rover always faced along +x; as it turns, the drawing spins, and the walls come out as circles of dots. The first check says "`to_world` gave (0.90, 0.89), not (0.50, 1.00)."
  - `theta - angle`: the room is drawn mirrored about the rover's path, the sofa on the wrong side. The check gives (1.19, −0.20).
  - `i * 10` in the call, degrees where radians are wanted: the checks pass (they pass radians), but the dots scatter round the room. The step's text under the stage: "`math.cos` wants radians. Reading i is i × π ÷ 18 radians." (It already is in the starter; this appears only if the call is changed.)

**Task 2 (step 6): from your estimate.** Variant "Realistic 1" (gyro drifting 1° a minute), the same autopilot. `maxTime: 40`.

Starter:

```python
import math
from toolbox import update_pose, to_world

pose = task.start
last_left, last_right = robot.encoders()
passes = 0
while True:
    left, right = robot.encoders()
    x, y, theta = update_pose(pose, left - last_left, right - last_right)
    theta = task.start[2] + robot.heading()      # 7.2: heading from the gyro
    pose = (x, y, theta)
    last_left, last_right = left, right
    plot("est_x", x)
    plot("est_y", y)
    plot("est_theta", theta)
    passes = passes + 1
    if passes % 20 == 0:                         # once a second
        scan = robot.scan()
        for i in range(0, 36, 4):
            if scan[i] < robot.RANGE_MAX:
                plot("seen", to_world(___, scan[i], i * math.pi / 18))
    sleep(0.05)
```

Reference solution: the blank is `pose`.

- **Pass criteria.** C19 `estimate`, `within: 0.05` (label "Your estimate stays within 5 cm of the truth"). In our runs the gyro estimate stays within 2 cm over 40 s, and its dots sit as close to the walls as the true pose's (half within 7 mm). Without the gyro line the same run is 37 cm out at 30 s and the check fails, which is step 6's experiment.
- **Hints.** (1) "Which pose should the dots be drawn from now?" (2) "The one your program keeps: `pose`." (3) "`to_world(pose, scan[i], i * math.pi / 18)`."
- **Likely wrong programs and what the learner sees.**
  - `robot.pose()` left in the call: the dots are perfect, and the step's text says "Those were drawn from the simulator's truth. Draw them from `pose`, the robot's own estimate."
  - `task.start` in the call: every reading is drawn as if the rover had never left its start; a tangle of dots round the start corner.

**Task 3 (step 8): face the post.** Clean rover, no autopilot. `saves: ["turn_to_face"]`. `maxTime: 10`.

Starter:

```python
import math
from toolbox import update_pose

def turn_to_face(pose, x, y):
    # How far to turn, in radians, to face the point (x, y); left is positive
    px, py, theta = pose
    direction = ___                                    # which way the point lies from the rover, in the room
    turn = direction - theta
    return math.atan2(math.sin(turn), math.cos(turn))  # the same turn, between -180° and 180°

POST_X, POST_Y = 0.45, -0.45

pose = task.start
last_left, last_right = robot.encoders()
while True:
    left, right = robot.encoders()
    x, y, theta = update_pose(pose, left - last_left, right - last_right)
    theta = task.start[2] + robot.heading()
    pose = (x, y, theta)
    last_left, last_right = left, right
    turn = turn_to_face(pose, POST_X, POST_Y)
    if abs(turn) < 0.02:
        break
    robot.drive(0, 3 * turn)
    sleep(0.05)
robot.stop()
```

Reference solution: the blank is `math.atan2(y - py, x - px)`.

- **Pass criteria.** `final-heading`, angle 0.142 (8.1°, the post's direction from the start), tolerance 0.05 (label "Face the post"); `expr`, label "From 170°, a point in the direction −170° is 20° to the left": `abs(turn_to_face((0, 0, math.radians(170)), -0.985, -0.174) - math.radians(20)) < 0.01`. The reference turns 22° to the right and stops facing 8°.
- **Hints.** (1) "From the rover to the post is a move of `x - px` across and `y - py` up." (2) "`math.atan2(up, across)`: up first." (3) "`math.atan2(y - py, x - px)`."
- **Likely wrong programs and what the learner sees.**
  - `math.atan2(x - px, y - py)`, across first: it ends facing 82°, the angle measured from the wrong axis. "Ended facing 82°, not 8°."
  - `math.atan2(y, x)`: the direction of the post from the room's centre, not from the rover; it ends facing −45°.
  - Returning `turn` without the last line: the post check passes (the turn here is only −22°), the second check fails: "From 170°, a point at −170° came out as 340° to the right."

### Questions

1. (This lesson) "A rover at (1.0, 0.0) faces 180°, toward the left of the screen. Its scanner reads 0.5 m at 90°, to the rover's left. Where is the point in the room?"
   - "(1.0, −0.5)" (correct)
   - "(1.0, 0.5)" — feedback: "The rover's left, while it faces the left of the screen, is down the screen."
   - "(0.5, 0.0)" — feedback: "That is straight ahead of the rover, a reading at 0°."
   Explain: "180° + 90° = 270°, straight down the screen: 0.5 m below (1.0, 0.0)."
2. (Brings back `drift-and-landmarks`) "Your map drawn from the wheels-only estimate smeared into fans. Which error did most of the smearing?"
   - "The heading: every dot is drawn along θ + a, so a heading 10° out swings the whole scan by 10°" (correct)
   - "The distance driven" — feedback: "A distance error shifts the dots a little. A turned scan sweeps far-off walls a long way."
   - "The scanner's noise" — feedback: "Drawn from the true pose, the dots sat within millimetres of the walls."
3. (Brings back `scans`) "Readings in a 36-reading scan go anticlockwise from straight ahead. Which way does reading 27 point?"
   - "90° to the right" (correct)
   - "27° to the left" — feedback: "They are 10° apart: reading 27 is 270° anticlockwise."
   - "90° to the left" — feedback: "That is reading 9."
   Explain: "27 × 10° = 270° anticlockwise, which is 90° clockwise: straight out of the right side. 6.2's wall follower used it."

### Recap

- One point, three addresses: from the scanner (distance, angle), from the rover (ahead, left), in the room (x, y). Moving the rover changes the first two.
- To the room: the direction is θ + a, then across-and-up from the rover's position.
- A map is only as good as the pose it is drawn from.
- `math.atan2(up, across)` is the direction of a point; keep a turn between −180° and 180° and it is the short way round.

### Media

- None beyond the interactives.
- Video idea (later): the room appearing dot by dot from the true pose, then the same wander drawn from the wheels-only estimate, smearing.

---

## 7.4 `belief`: Where might I be?

- **Kind** lesson. **Minutes** 15. **Hardware** no.
- **Summary** Keep a chance for every place the robot might be: raise the places that fit what it senses, and blur them all when it moves.
- **Objective.** The learner can represent belief as bars that add to 1; carry out a sense update by hand and in code (multiply each place by how likely the reading would be there, then rescale so the bars add to 1); predict what a move does to the bars (shift them and spread them a little); explain why sensing sharpens belief and moving blurs it; and explain why no place is ever multiplied by 0.
- **Prerequisites.** `frames`, `noise`.
- **Python introduced.** Building a new list in a loop with `append`; `[0] * n` (a list of n zeros); `+=`; `%` wrapping round a corridor that loops (from 7.3); a code lab with no robot (widgets.md C20).

### Steps

1. **Set down somewhere.** "A robot is put down in a corridor that runs in a loop round a building, ten stretches long. Four of the stretches have a doorway; the robot has a map saying which. A sensor on its side tells a doorway from a wall and is right 9 times in 10. Where is it?"
   Interactive: `BeliefBars` (W22): the loop corridor drawn as a strip of 10 places, numbered 0 to 9, doorways at places 1, 4, 5 and 8, the robot hidden; ten violet bars of 0.10 above it. `Quiz` "Before it senses anything, how likely is each place?" Options: (a) "0.1 each" (correct) (b) "0.25 for each doorway, 0 for each wall" — feedback: "It hasn't sensed anything yet." (c) "Nothing can be said" — feedback: "Something can: it is somewhere, and nothing makes one place likelier than another. Ten places, a tenth each." Explain: "The robot's chances for each place it might be, adding up to 1, are its <Term>belief</Term>. With nothing to go on, every place gets the same."
2. **Sense: a doorway.** "The sensor says: doorway."
   Interactive: `PredictPanel` wrapping `BeliefBars` (the Sense button, the reading set to "doorway"). Options: (a) "The doorway places go up and the wall places go down" (correct) (b) "The wall places drop to 0" — feedback: "The sensor is wrong 1 time in 10. The robot might be at a wall." (c) "Every bar goes up" — feedback: "They must still add to 1." Run: the update as two separate animations. Multiply: each doorway bar shrinks to 0.09 (× 0.9) and each wall bar to 0.01 (× 0.1); a total reads 0.42. Rescale: every bar grows by the same factor until they add to 1: 0.21 at each doorway, 0.02 at each wall.
3. **Multiply, then rescale.** Interactive: `NumericAnswer` "What is the chance now that the robot is at place 1?" answer 0.21, tolerance 0.01. Explain: "0.1 × 0.9 = 0.09 at each doorway, 0.1 × 0.1 = 0.01 at each wall. Together 4 × 0.09 + 6 × 0.01 = 0.42. Divide each by 0.42 so they add to 1 again: 0.09 ÷ 0.42 = 0.214."
4. **Move.** "The robot drives on one place. Its wheels are good, not perfect: 8 times in 10 it goes one place, once in 10 two places, once in 10 it stays put."
   Interactive: `PredictPanel` (the Move button). Options: (a) "The bars move one place on and spread a little" (correct) (b) "The bars stay where they are" — feedback: "The robot moved, so each chance moves with it." (c) "The bars move on and get sharper" — feedback: "Moving tells the robot nothing new about where it is, and the wheels add doubt." Run: the bars slide one place and blur into their neighbours. Explain: "Sensing makes the robot more sure. Moving makes it less sure."
5. **Sense again.** The Sense button: "doorway" again. The bar at place 5 rises to 0.49. Text: "Only one doorway comes straight after another: if the robot moved one place, it is at place 5. The bars say so, and keep some doubt for the times it did not move exactly one. Working out where the robot is on a map is <Term>localisation</Term>; the map here is the list of doorways."
6. **Keep going.** Interactive: `BeliefBars` in play mode: the learner presses Move and Sense in turn; the readings come from a hidden robot that started at place 4. After five readings (doorway, doorway, wall, wall, doorway) the bar at place 8 stands at 0.63 and the robot is revealed there. Gate: `one-above: 0.5`.
7. **A wrong reading.** Interactive: the same `BeliefBars` with the sensor set to be wrong once: at place 6 it says "doorway". The bars sag, then recover; place 8 ends at 0.55, still the highest. Text: "One wrong reading costs some certainty, not the answer."
8. **Never say never.** Interactive: `Quiz` "Why multiply the wall places by 0.1 after a 'doorway' reading, and not by 0?" Options: (a) "The sensor is sometimes wrong, and a place at 0 can never come back" (correct) (b) "To keep the numbers from getting too small" — feedback: "Rescaling takes care of size. The question is what a 0 does." (c) "0 would work as well" — feedback: "Turn on 'Trust the sensor completely' and replay the wrong reading." Explain: "With 'Trust the sensor completely' the update multiplies by 0. After the first doorway reading, the wall places hold 0. After the wrong one at place 6, the true place is 0 too, and then every bar is 0: there is nothing left to rescale. A robot should treat every reading as evidence, never as proof."
9. **Code it: sense.** "Write the sense update. The move is written for you; read it." (Code, below.)
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `frames`).
12. **Recall question 3** (brings back `noise`).

### Code

A code lab with no robot (`kind="python"`, widgets.md C20): an editor, Run, the console and the checks.

Starter:

```python
DOORS = [False, True, False, False, True, True, False, False, True, False]   # the map: doorways at places 1, 4, 5, 8
RIGHT = 0.9                     # how often the doorway sensor is right

def sense(belief, saw_door):
    new = []
    for i in range(len(belief)):
        if DOORS[i] == saw_door:
            new.append(belief[i] * ___)     # the reading fits this place
        else:
            new.append(belief[i] * ___)     # it does not
    total = sum(new)
    for i in range(len(new)):
        new[i] = ___                         # rescale, so the bars add to 1
    return new

def move(belief):
    # On one place 8 times in 10, two places 1 in 10, no move 1 in 10. The corridor is a loop.
    n = len(belief)
    new = [0] * n
    for i in range(n):
        new[(i + 1) % n] += belief[i] * 0.8
        new[(i + 2) % n] += belief[i] * 0.1
        new[i] += belief[i] * 0.1
    return new

def show(belief):
    # The bars as a row of blocks, then the highest
    blocks = "▁▂▃▄▅▆▇█"
    top = max(belief)
    row = ""
    for b in belief:
        row += blocks[int(b / top * 7)]
    print(row, "  highest", round(top, 2), "at place", belief.index(top))

# Try it: the robot starts at place 4 and reads doorway, doorway, wall, wall, doorway as it moves.
belief = [0.1] * 10
readings = [True, True, False, False, True]
for k in range(len(readings)):
    if k > 0:
        belief = move(belief)
    belief = sense(belief, readings[k])
    show(belief)
```

Reference solution: the blanks are `RIGHT`, `(1 - RIGHT)` and `new[i] / total`. Its five lines of output end "highest 0.21 at place 1", "0.49 at place 5", "0.5 at place 6", "0.55 at place 7", "0.63 at place 8".

- **Pass criteria.** `expr`, label "One doorway reading: each doorway place goes from 0.10 to 0.21": `abs(sense([0.1] * 10, True)[1] - 0.214) < 0.001`. `expr`, label "The bars still add to 1": `abs(sum(sense([0.1] * 10, False)) - 1) < 0.000001`. `console` contains "at place 8" (label "Five readings find the robot at place 8").
- **Hints.** (1) "Where the reading fits, multiply by how often the sensor is right. Where it does not, by how often it is wrong." (2) "`RIGHT` and `1 - RIGHT`. Then divide each by the total." (3) "`belief[i] * RIGHT`, `belief[i] * (1 - RIGHT)`, `new[i] / total`."
- **Likely wrong programs and what the learner sees.**
  - No rescale (`new[i] = new[i]`): the first check says "gave 0.09, not 0.21"; the second says "The bars add to 0.42. Divide each by the total." The printed bars shrink step by step.
  - `* 0` for the places that do not fit: the first check says "gave 0.25, not 0.21: places that do not fit should keep a little chance." On this lesson's readings the run still finds place 8; step 8 showed when it would not.
  - `RIGHT` in both branches: the bars never change; "gave 0.10, not 0.21."
  - Dividing by `len(new)`: "The bars add to 0.04."

### Questions

1. (This lesson) "Three places, belief 0.5, 0.3 and 0.2. A reading fits places 1 and 2 (multiply by 0.9) and not place 0 (multiply by 0.1). What is place 0's belief after rescaling?"
   Interactive: `NumericAnswer` answer 0.10, tolerance 0.01. Explain: "Multiply: 0.05, 0.27, 0.18. They add to 0.50. Rescale: 0.05 ÷ 0.50 = 0.10. Place 0 was the favourite and is now the least likely, but not ruled out."
2. (Brings back `frames`) "A rover at (0, 0) facing 90° sees the middle of a doorway 0.4 m away at −90°, to its right. Where is the doorway in the room?"
   - "(0.4, 0)" (correct)
   - "(−0.4, 0)" — feedback: "That is the rover's left: facing up the screen, its right is toward +x."
   - "(0, −0.4)" — feedback: "That is −90° in the room. The reading's angle is measured from the rover's nose: 90° + (−90°) = 0°."
3. (Brings back `noise`) "In 4.2 a range sensor parked at 1.00 m gave readings with a spread of 1 cm. It reads 1.03 m. Is the wall at 1.00 m?"
   - "Possibly: a reading 3 spreads out is rare, about 3 in 1,000, but it happens" (correct)
   - "No: the reading says 1.03 m" — feedback: "Readings wobble. One reading is evidence, not proof."
   - "Yes: readings are always right to within a centimetre" — feedback: "Most are. Some land further out."
   Explain: "How likely a reading is, if the robot were at a given place, is the number a sense update multiplies by. 7.5 scores every scanner reading this way."

### Recap

- Belief is a chance for every place, adding up to 1. With nothing known, every place gets the same.
- Sense: multiply each place by how likely the reading would be there, then rescale. It sharpens belief.
- Move: shift every chance with the robot, spread a little for the wheels' doubt. It blurs belief.
- Never multiply by 0: sensors are sometimes wrong, and a place at 0 never comes back.

### Media

- None beyond the interactives.
- Video idea (later): multiply and rescale as two slow animations, then twenty steps of sense and move with the true place revealed at the end.

---

## 7.5 `particles`: A cloud of guesses

- **Kind** lab. **Minutes** 15. **Hardware** no.
- **Summary** Track a few hundred guesses of the rover's pose at once: move them all as the wheels say, score each against the scan, and keep copies of the good ones.
- **Objective.** The learner can describe the three steps of a particle filter (move every guess with a little wobble; weigh each by how well it explains the scan; resample, copying good guesses more often); write the bell-shaped score that turns the difference between an expected and a measured reading into a weight; predict what too strict and too loose a score do; and keep some guesses fresh so the filter can change its mind.
- **Prerequisites.** `belief`, `square`.
- **Python introduced.** `math.exp`; `random.gauss(0, s)` (a random wobble with spread s); `random.choices(items, weights, k=n)` (n picks, heavier items more often); `random.randrange(n)` (a whole number from 0 to n − 1); `for x, y, theta in guesses:` (unpacking in a loop); `task.scan_at(pose)` and `task.random_pose()` (api-requests.md A8); `plot("particles", guesses)` draws the cloud (A12).

### Steps

1. **Bars for a room?** "7.4's corridor had 10 places. Cut a 2.4 × 2.0 m room into 1 cm squares, with 360 headings in each, and there are about 17 million."
   Interactive: `Quiz` "How should the robot keep its belief about all of them?" Options: (a) "A chance for every one, as in 7.4" — feedback: "17 million multiplications four times a second, nearly all for places it plainly is not." (b) "A few hundred guesses, kept where the robot probably is" (correct) (c) "One guess, corrected as it goes" — feedback: "That is dead reckoning: if the one guess starts wrong, it stays wrong." Explain: "A few hundred guesses, moved and checked like bars, and put where the chances are."
2. **Name it.** "Each guess is a <Term>particle</Term>: one guess of the robot's pose, x, y and heading. Moving them all, scoring each against the sensors and keeping copies of the good ones is a <Term>particle filter</Term>. Making the new set by copying good guesses more often than poor ones is <Term>resampling</Term>: it plays the part of 7.4's rescale."
3. **Move, weigh, resample.** Interactive: `ParticleView` (W23) in `step` mode: `particle-room`, 300 violet arrows spread over the open floor, the true rover hidden, three buttons. Move: every arrow moves as the wheels say, each with its own small wobble. Weigh: each arrow's dot grows with its score against the rover's scan. Resample: the big dots are copied, the small ones vanish. The scene is set so that the cloud gathers on one spot within about five rounds; then the true rover is revealed under it. Gate: `rounds: 3`.
4. **Score a guess.** "A guess expects certain readings: what a perfect scanner would read from there on the known map, `task.scan_at(guess)`. The real scan says something else. Score each reading: 1 when they agree, falling away as they differ."
   `Figure`: the bell-shaped score against the difference between expected and measured, in spreads: 1 at 0, 0.61 at one spread, 0.14 at two, 0.01 at three. Interactive: `NumericAnswer` "The spread is 0.10 m. A guess expects 0.80 m; the scanner reads 0.95 m. What is the score?" answer 0.32, tolerance 0.02. Explain: "(0.95 − 0.80) ÷ 0.10 = 1.5 spreads. `math.exp(-1.5 ** 2 / 2)` = `math.exp(-1.125)` = 0.32. A guess's weight is the product of its scores over the readings: a guess that explains every reading keeps a high weight; one that gets a single reading badly wrong ends up with almost none."
5. **Code it: the score.** "The filter is written for you; read it, step by step. Write the score." (Task 1.)
6. **Watch the cloud gather.** The run (the lesson drives): in "Seed 1" to "Seed 3" the cloud gathers on the rover, and by 30 s the ghost, the cloud's average pose, sits on it to within about a centimetre and a degree. `Reveal` "Who thought of this": "Frank Dellaert, Dieter Fox, Wolfram Burgard and Sebastian Thrun described this way of localising a robot in 1999 and called it Monte Carlo localisation, after the casino: it works by drawing random guesses."
7. **How strict a score?** "`spread` says how far a reading may be off and still count as agreeing. The scanner's own noise is 1 cm. Why not use 0.02 m? Or play safe with 0.50 m?"
   Interactive: `PredictPanel` wrapping `BatchRunner` (`layout="tiles"`, new, widgets.md W7; the lab's scene and `program={{ lab: "particles" }}`; thirty variants: seeds 1 to 10, each with `call: "localise(0.02, 0)"`, `"localise(0.10, 0)"` or `"localise(0.50, 0)"`, one row per call; each tile shows the lab's check, ✓ or ✗, with the estimate's error at 60 s). Options: (a) "0.02: the strictest score finds it most often" — feedback: "Strict sounds careful. Watch what happens in the first second." (b) "0.10 finds it most often" (correct) (c) "All three do the same" — feedback: "The spread decides how fast a few guesses take over." Run: found in 7, 10 and 8 of 10 in our runs. Explain: "Too strict, and the first guess that happens to be near a likely place takes over before better ones can show; if that place was wrong, nothing is left to correct it. Too loose, and wrong places score nearly as well as the right one, so the cloud settles slowly and sometimes on a look-alike place. A guess a few centimetres or a degree from the truth disagrees with the scan by several centimetres, so the spread must allow for that, not only for the sensor's noise."
8. **Sure and wrong.** Interactive: Task 2's code lab as it starts (Task 1's program): run it and choose the "Seed 12" chip. The cloud settles on the wrong spot and stays there: 1.3 m from the rover at 30 s, 1.2 m at 60 s. Text: "Every guess is now a copy of a wrong one. Resampling can only copy what is already there."
9. **Code it: keep some guesses fresh.** "After each resample, replace a few guesses with fresh random ones." (Task 2.)
10. **Picked up.** "Robots get picked up: by people, by children, by cats. In these runs, at 30 s the rover is lifted and set down somewhere else."
   Interactive: `PredictPanel` wrapping `BatchRunner` (`layout="tiles"`, the lab's scene and `program={{ lab: "particles-fresh" }}`; twenty variants: seeds 1 to 10 with `scene: { pickup: { at: 30 } }` (S24), each with `call: "localise(0.10, 0)"` or `"localise(0.10, 15)"`, one row per call). Options: (a) "Both find it again" — feedback: "After 30 s of settling, where are the guesses?" (b) "Only the one with fresh guesses finds it again reliably" (correct) (c) "Neither: a pickup cannot be noticed" — feedback: "The scan stops matching. What matters is whether any guess is near the new place." Run: found again by 60 s in 4 of 10 without fresh guesses, 10 of 10 with. Explain: "Without fresh guesses, the cloud only finds the new place if a few guesses happen to be near it. With 15 fresh guesses at every update, a few always land near the truth, score well and are copied."
11. **Recall question 1** (this lesson).
12. **Recall question 2** (brings back `belief`).
13. **Recall question 3** (brings back `square`).

### Code

World `particle-room` (as 7.3), with the rover set down at a random free pose, facing anywhere and at least 0.15 m from anything, drawn from each variant's seed (`start: "random"`, widgets.md S24). Realistic 1: its counts do not exactly match its motion, which is why each guess gets its own wobble. The lesson drives with the same `autopilot` as 7.3 (C21). Variants: "Seed 1" to "Seed 3". `toolbox: ["update_pose"]`. `saves: ["score"]`. `maxTime: 60`. The cloud from `plot("particles", guesses)` is drawn as violet arrows, replaced at each plot (A12); the ghost from `est_x`, `est_y`, `est_theta`.

**Task 1 (step 5): the score.** Lab id `particles`.

Starter:

```python
import math
import random
from toolbox import update_pose

N = 300                         # how many guesses
BEAMS = range(0, 36, 4)         # score 9 of the 36 readings, 40° apart

def score(expected, measured, spread):
    # 1 when the reading is what this guess expects, falling toward 0 as they differ
    return ___

def weight(guess, scan, spread):
    expected = task.scan_at(guess)          # what a perfect scanner would read from this guess, on the known map
    w = 1
    for i in BEAMS:
        w = w * score(expected[i], scan[i], spread)
    return w

def show(guesses):
    # Draw the cloud, and plot the estimate: the average position and the average heading
    plot("particles", guesses)
    sx = 0
    sy = 0
    s = 0
    c = 0
    for x, y, theta in guesses:
        sx += x
        sy += y
        s += math.sin(theta)
        c += math.cos(theta)
    plot("est_x", sx / N)
    plot("est_y", sy / N)
    plot("est_theta", math.atan2(s, c))     # add up every guess's arrow: the total points the average way

def localise(spread, fresh):
    guesses = []
    for k in range(N):
        guesses.append(task.random_pose())  # anywhere on open floor, facing anywhere
    last_left, last_right = robot.encoders()
    while True:
        # 1. Move every guess as the wheels say, each with its own small wobble
        left, right = robot.encoders()
        moved = []
        for g in guesses:
            x, y, theta = update_pose(g, left - last_left, right - last_right)
            moved.append((x + random.gauss(0, 0.01), y + random.gauss(0, 0.01), theta + random.gauss(0, 0.02)))
        last_left, last_right = left, right
        # 2. Weigh every guess by how well it explains the scan
        scan = robot.scan()
        weights = []
        for g in moved:
            weights.append(weight(g, scan, spread))
        if sum(weights) == 0:
            weights = [1] * N               # no guess explains the scan at all: keep them all
        # 3. Resample: N picks, the heavy guesses more often
        guesses = random.choices(moved, weights, k=N)
        # Fresh guesses go here (Task 2)
        show(guesses)
        sleep(0.25)

# Try it
localise(0.10, 0)
```

Reference solution: `return math.exp(-((measured - expected) / spread) ** 2 / 2)`.

- **Pass criteria.** C19 `estimate`, `at: 60`, `within: 0.15`, `heading: 0.26` (label "Found by 60 s, within 15 cm and 15°"), in each variant. In our runs the reference is within 1 cm and 1° at 30 s and at 60 s in all three.
- **Hints.** (1) "How many spreads apart are the two readings? `(measured - expected) / spread`." (2) "The score is `math.exp` of minus half that number squared." (3) The reference line.
- **Likely wrong programs and what the learner sees.**
  - No square, `math.exp(-(measured - expected) / spread)`: a guess that expects a longer reading than the scanner gives scores more than 1, the further the better, so the cloud drifts toward guesses that see far, and the check fails.
  - `abs(measured - expected)`: bigger disagreements score higher; the cloud flees the rover.
  - Multiplying by the spread, `((measured - expected) * spread) ** 2`: every guess scores nearly 1, and the cloud never gathers; the ghost wanders round the middle of the room.
  - Leaving out `/ 2`: the same as a spread of 0.07 m; it passes (in our runs even 0.02 and 0.50 find these three starts; step 7 shows where the spread matters).

**Task 2 (steps 8 and 9): fresh guesses.** Lab id `particles-fresh`. Variants: Task 1's three and "Seed 12". Starter: Task 1's reference, with the instruction "After resampling, replace `fresh` of the guesses with new random ones. Then change the last line to `localise(0.10, 15)`."

Reference solution: under `# Fresh guesses go here (Task 2)`,

```python
        for k in range(fresh):
            guesses[random.randrange(N)] = task.random_pose()
```

and the call `localise(0.10, 15)`.

- **Pass criteria.** As Task 1, in all four variants. In our runs the reference is within 3 to 6 cm at 60 s in all four (Seed 12 within 3 cm by 30 s); the average is pulled a few centimetres by the 15 fresh guesses spread over the room, which is 7.6's step 5. Over 20 seeds: found in 19 by 30 s and 20 by 60 s, against 13 and 14 without fresh guesses.
- **Hints.** (1) "Resampling can only copy guesses that are there. Put a few new ones in after it." (2) "`random.randrange(N)` picks which guess to replace; `task.random_pose()` makes the new one." (3) The two lines, and the new call.
- **Likely wrong programs and what the learner sees.**
  - The call left as `localise(0.10, 0)`: Seed 12 fails: "Seed 12: the estimate was 1.2 m off at 60 s. How many fresh guesses does your call ask for?"
  - `for k in range(N)`: every guess is replaced every update, so the cloud never gathers; it fails everywhere.
  - Fresh guesses added to `moved` before weighing: it works if they are weighed with the rest; added after weighing without weights, `random.choices` raises "The number of weights does not match the population", rewritten as "`weights` and `moved` must be the same length."

### Questions

1. (This lesson) "After resampling, many guesses are exact copies of one another. Why doesn't the cloud shrink to a few dots for good?"
   - "The next move gives every copy its own wobble, so the copies spread out again" (correct)
   - "Resampling makes slightly different copies" — feedback: "`random.choices` makes exact copies. The wobble comes in the move."
   - "It does shrink to a few dots for good" — feedback: "Watch the next Move in `ParticleView`: the copies fan out."
2. (Brings back `belief`) "In 7.4 a sense update multiplied each place by how likely the reading was there, then rescaled. Which steps of the particle filter do that job?"
   - "Weigh and resample: the weight is the likelihood, and picking by weight plays the part of rescaling" (correct)
   - "Move" — feedback: "Move is 7.4's move: shift everything with the robot, with a little blur (the wobble)."
   - "Fresh guesses" — feedback: "They are new. In 7.4's words, they keep every place from reaching 0."
3. (Brings back `square`) "In 3.5 twenty slightly different rovers ran one square program and ended up apart. How is a particle like one of those rovers?"
   - "Each is a 'what if': where the rover would be if its moves had gone slightly differently" (correct)
   - "Each is a real rover" — feedback: "Only one rover is real. The guesses are its doubts about itself."
   - "They are not alike" — feedback: "Both are many copies of one motion, each a little different."

### Recap

- A particle is one guess of the pose. Keep hundreds.
- Move them all as the wheels say, each with its own wobble; weigh each by how well its expected scan matches the real one (the product of bell-shaped scores); resample by weight.
- The spread must allow for how far a nearly right guess disagrees, not only for the sensor's noise. Too strict and too loose both fail.
- Keep a few guesses fresh, and the filter can recover from a wrong start or a pickup.

### Media

- None beyond the interactives.
- Video idea (later): a cloud of 300 arrows gathering in five rounds of move, weigh, resample, played slowly.

---

## 7.6 `lost-robot`: Project: the lost robot

- **Kind** project. **Minutes** 35. **Hardware** no.
- **Summary** The rover is set down somewhere unknown in a furnished flat. It must wander and, within a minute, know where it is, even if it is picked up and moved.
- **Objective.** The learner can combine a wander with recovery (6.3), odometry (7.1) and a particle filter (7.5) in one program that runs each at its own rate; test on one start before twenty; choose the number of guesses, the readings scored and the fresh guesses by testing; report the estimate; explain why the median beats the average when some guesses are fresh; and explain why knowing where it is does not get it to the dock.
- **Prerequisites.** `particles`, `getting-unstuck`, `smoothing`.
- **Python introduced.** None. `sorted` and the middle item (4.3) for the median.

### Steps

1. **The brief.** "A small flat, 2.6 × 2.2 m: a bookshelf standing out from the bottom wall, a cabinet, a table and a pillar. Your program has the map. The rover will be set down somewhere on open floor, facing anywhere, and not told where. Within 60 s its estimate must be within 20 cm and 20° of the truth. Twenty starts: in ten it is set down and left; in ten it is picked up again at 30 s and put down somewhere else. Pass 16 of 20."
   `Figure`: the flat's plan as the map, the dock marked in the bay behind the bookshelf.
2. **Plan one pass.** "Two jobs at two rates: the wander runs every pass, 20 times a second; the filter runs every fifth pass, 4 times a second. One filter update, in order:"
   Interactive: `Order`: "Read the encoders" / "Move every guess by the counts since the last update" / "Weigh every guess against the scan" / "Resample" / "Replace a few guesses with fresh ones" / "Plot the estimate". Explain: "The counts are taken since the last update, five passes ago, not since the last pass: the guesses must move as far as the rover did."
3. **Build it.** "Test on one start until it works: choose the 'Lost 1' chip before pressing Run, and the picture plays that start while the others run in the background." (Code, below; C9.)
4. **Run all twenty.** The lab's own run (C9): every start in the background with a progress line ("Start 7 of 20"), then a tick or a cross on each chip, with the estimate's error at 60 s (C19). In our runs, the starter completed with 7.5's settings passes 20 of 20; without fresh guesses, 5 of 20 (3 of the lost starts, 2 of the picked-up ones).
5. **Average or middle?** "Your estimate is the cloud's average. With 15 fresh guesses scattered over the flat at every update, would the median, the middle x and the middle y, be closer? Predict, then change `estimate` to return the middle x and the middle y (4.3), and run all twenty again."
   Interactive: `PredictPanel` locking the lab's next run (C12). Options: (a) "The average" — feedback: "Where are the fresh guesses? All over the flat." (b) "The median" (correct) (c) "No difference" — feedback: "15 guesses in 300 is 5%. Far from the rover, they pull the average a long way." Run: on the ten lost starts, the average was 1 to 7 cm off and the median within 1 cm, in our runs. Explain: "Fresh guesses are like 4.3's wild readings: few, but far off, and they drag the average toward the middle of the flat. The median ignores how far off they are."
6. **Find a failure.** Interactive: `ClipQuiz` on a "Picked up" run with `FRESH = 0` in which the estimate never recovers (recorded at `/dev`; choose one where the rover is set down more than a metre away): the cloud is gathered on the rover until 30 s; the rover jumps; the cloud stays put. "Why did the estimate stay where it was?" Options: (a) "There were no guesses near the new place, and resampling can only copy what is there" (correct) (b) "The scanner stopped working" — feedback: "Its readings changed at once; look at the scan lane." (c) "The rover was not moved far enough" — feedback: "It was set down more than a metre away, far from every guess."
7. **Explain a moment.** Interactive: `ExplainMoment` on the learner's own "Lost 1" run: pick a moment when the cloud is split in two and explain, in a sentence, why both places explain the scan. Model answer: "Seen from both spots, there is a wall close on one side and open floor ahead; the next turn shows which is right."
8. **Share it.** A replay link to the learner's best run (C11).
9. **The failure that leads on: go to the dock.** "Now it knows where it is. Tell it to go home, with 7.1's 'home' state: face the dock and drive."
   Interactive: `PredictPanel` wrapping a read-only `CodeLab`: the reference, with a 'dock' state from 60 s that drives with `3 * turn_to_face(pose, 1.00, -0.75)` (one lost start in which the rover is left of the bookshelf at 60 s, chosen when built; `maxTime: 120`). Options: (a) "It drives to the dock" — feedback: "Draw the straight line from the rover to the dock." (b) "It drives straight at the dock, meets the bookshelf and stays there" (correct) (c) "It gets lost again" — feedback: "Its estimate stays good. Something else goes wrong." Run: it drives into the bookshelf's side, slides along it until it is level with the dock, at about (0.33, −0.73), and stays there, pressing, about 0.7 m short. Sent home from 20 places around the flat in our runs, it ended pinned there from 14; the 6 that started in the bay docked. Explain: "It knows exactly where it is and exactly where the dock is. Facing the goal and driving is not a plan. To get round the bookshelf it needs a route, worked out from the map before it moves: the next chapter."

### Code

World `lost-flat` (widgets.md section 6): 2.6 × 2.2 m, walled. A bookshelf (rectangle 0.25 × 1.60 m centred at (0.55, −0.30), standing out from the bottom wall to y = 0.50), a cabinet (0.30 × 0.50 m at (−1.10, −0.65)), a table (four legs of radius 0.025 m at (−0.65, 0.45), (−0.25, 0.45), (−0.65, 0.80) and (−0.25, 0.80)), a pillar (radius 0.07 m at (−0.20, −0.55)) and the dock (goal "dock", radius 0.08 m, at (1.00, −0.75), in the bay right of the bookshelf). Realistic 1. Lab id `lost-robot`. Variants: "Lost 1" to "Lost 10" (seeds 1 to 10, `scene: { start: "random" }`, S24); "Picked up 1" to "Picked up 10" (seeds 11 to 20, `scene: { start: "random", pickup: { at: 30 } }`: lifted at 30 s and set down at another random free pose, facing anywhere). `require: 16`. `toolbox: ["update_pose", "score"]`. `maxTime: 60`. Same drawing as 7.5.

Starter:

```python
import math
import random
from toolbox import update_pose, score

N = 300                       # how many guesses
BEAMS = range(0, 36, 4)       # which readings to score
SPREAD = 0.10
FRESH = 15                    # fresh guesses at each update

def weight(guess, scan):
    expected = task.scan_at(guess)
    w = 1
    for i in BEAMS:
        w = w * score(expected[i], scan[i], SPREAD)
    return w

def update_filter(guesses, left_ticks, right_ticks):
    # 7.5's filter as one function: move, weigh, resample, fresh guesses. Returns the new guesses.
    moved = []
    for g in guesses:
        x, y, theta = update_pose(g, left_ticks, right_ticks)
        moved.append((x + random.gauss(0, 0.01), y + random.gauss(0, 0.01), theta + random.gauss(0, 0.02)))
    scan = robot.scan()
    weights = []
    for g in moved:
        weights.append(weight(g, scan))
    if sum(weights) == 0:
        weights = [1] * N
    guesses = random.choices(moved, weights, k=N)
    for k in range(FRESH):
        guesses[random.randrange(N)] = task.random_pose()
    return guesses

def estimate(guesses):
    # The average position and the average heading
    sx = 0
    sy = 0
    s = 0
    c = 0
    for x, y, theta in guesses:
        sx += x
        sy += y
        s += math.sin(theta)
        c += math.cos(theta)
    return (sx / N, sy / N, math.atan2(s, c))

guesses = []
for k in range(N):
    guesses.append(task.random_pose())
last_left, last_right = robot.encoders()
passes = 0
state = "explore"
started = clock()
turn_time = 0
while True:
    passes = passes + 1
    if passes % 5 == 0:
        # Four times a second: update the filter, then plot the cloud and the estimate
        ___
    # Twenty times a second: the wander from 6.3 (explore, back up, turn)
    ___
    sleep(0.05)
```

Reference solution: `N = 500`, `BEAMS = range(0, 36, 3)` (12 readings, 30° apart), `estimate` returning the median position, and the two blocks:

```python
    if passes % 5 == 0:
        left, right = robot.encoders()
        guesses = update_filter(guesses, left - last_left, right - last_right)
        last_left, last_right = left, right
        x, y, theta = estimate(guesses)
        plot("particles", guesses)
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)
    distance = robot.range()
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.3, 0)
        if robot.bumper():
            state = "back up"
            started = clock()
        elif distance < 0.30:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
    elif state == "back up":
        robot.led(1, 0, 0)
        robot.drive(-0.2, 0)
        if clock() - started > 0.3:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
    elif state == "turn":
        robot.led(1, 0.6, 0)
        robot.drive(0, 2)
        if clock() - started > turn_time and distance > 0.45:
            state = "explore"
            started = clock()
```

with the median `estimate`:

```python
def estimate(guesses):
    # The middle x, the middle y (4.3) and the average heading
    xs = []
    ys = []
    s = 0
    c = 0
    for x, y, theta in guesses:
        xs.append(x)
        ys.append(y)
        s += math.sin(theta)
        c += math.cos(theta)
    xs = sorted(xs)
    ys = sorted(ys)
    return (xs[N // 2], ys[N // 2], math.atan2(s, c))
```

- **Pass criteria.** In each of the twenty counted variants: C19 `estimate`, `at: 60`, `within: 0.20`, `heading: 0.35` (20°). Project: at least 16 of 20 (`require: 16`). In our runs: the reference passes 20 of 20, every estimate within 2 cm and 1° at 60 s; the starter completed with 7.5's settings (300 guesses, 9 readings, the average) passes 20 of 20, the worst 19 cm off (a picked-up start); with the median, 20 of 20, the worst 16 cm; without fresh guesses, 5 of 20. 500 guesses and 12 readings are a little over twice the work of 300 and 9 (api-requests.md A8, on speed).
- **Hints** (staged; each opens after a failed run). (1) "Start with the filter alone: fill the first block and leave the wander out. The rover stands still; the cloud should narrow to the few places in the flat that look like where it stands." (2) "In the first block: read the encoders, call `update_filter` with the counts since the last update, keep the new counts, then plot `guesses` and the three `est_` values from `estimate(guesses)`." (3) "Now the wander: 6.3's explore, back up and turn, at the loop's level, so it runs every pass." (4) "Picked-up runs failing? Check `FRESH`. Still short of 20? Try 12 readings (`range(0, 36, 3)`), 500 guesses and the median."
- **Likely wrong programs and what the learner sees.**
  - `last_left, last_right` never updated: each update moves the guesses by every count since the start, and the cloud flies off across the flat; every variant fails with "the estimate was more than 2 m off".
  - The counts since the last pass rather than the last update (reading the encoders every pass but updating every fifth): the guesses move a fifth as far as the rover; the cloud lags and smears; most variants fail.
  - The wander inside the `if passes % 5 == 0:` block: the rover decides only 4 times a second, hits things harder and turns late; it usually still passes.
  - `FRESH = 0`: 5 of 20.

### Questions

1. (This lesson) "The filter runs every fifth pass. Why does it move the guesses by the counts since the last filter update, and not since the last pass?"
   - "The rover moved for all five passes; the guesses must move as far as it did" (correct)
   - "It makes the filter faster" — feedback: "Speed is not the point. Moving by one pass's counts would leave the guesses four fifths of the way behind."
   - "The encoders only change every fifth pass" — feedback: "They change on every pass."
2. (Brings back `particles`) "After a pickup, what lets the cloud find the rover again?"
   - "Fresh guesses: a few land near the new place, explain the scan well and are copied" (correct)
   - "The wobble in the move" — feedback: "A wobble of a centimetre cannot carry a guess across the flat."
   - "The spread" — feedback: "A looser score only makes wrong guesses look better. Something has to be near the new place."
3. (Brings back `smoothing`) "Five readings: 0.30, 0.31, 0.29, 0.30 and 1.90 m. What are the average and the median?"
   - "Average 0.62 m, median 0.30 m" (correct)
   - "Average 0.30 m, median 0.62 m" — feedback: "The other way round: one wild value drags the average."
   - "Both 0.30 m" — feedback: "The average adds 1.90 in: (0.30 + 0.31 + 0.29 + 0.30 + 1.90) ÷ 5 = 0.62."
   Explain: "Fresh guesses are a cloud's wild values. The median ignores how far off they are."

### Recap

- One loop, two rates: drive every pass, update the filter every fifth, with the counts since the last update.
- Test one start, then twenty. Fresh guesses handle pickups; the median keeps them from dragging the estimate.
- Knowing where you are, and where the goal is, is not knowing how to get there.

### Media

- None beyond the interactives.
- Video idea (later): twenty thumbnails of the flat, clouds gathering in each, the picked-up ones scattering and gathering again.
