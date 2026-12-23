# Chapter 3: Driving

Chapter slug `driving`. Six items (two lessons, three labs, one project), 99 minutes.

## Arc

- **Opening failure.** The last step of 2.4: `robot.wheels(0.5, 0.5)`, `sleep(12)` in the `doorway` world. The rover curves 32 cm to the left over 3 m and hits the wall beside the 0.5 m gap, because its right wheel covers 1% more ground than its left.
- **Through-line.** Every path a two-wheeled robot drives is made of arcs, and two wheel speeds decide each one: their average is the forward speed, their difference divided by the wheel base is the turn rate. A turn is an angle in radians divided by a turn rate. Where a move ends on the floor depends on the heading: cosine for how much goes across, sine for how much goes up, so small heading errors become large misses. Counting wheel turns with encoders beats timing, because it ignores load and battery. But encoders count turns, not ground: a tyre difference or slip still grows into a miss, and a robot that never looks at the world cannot close a square.
- **True at the end.** (1) $v = \frac{v_R + v_L}{2}$, $\omega = \frac{v_R - v_L}{b}$, radius $R = v / \omega$; equal speeds drive straight, opposite speeds spin on the spot. (2) A 1% wheel difference drives a circle 28 m across, which is 32 cm sideways over 3 m, at any speed. (3) Time for a turn = angle in radians ÷ turn rate; a quarter turn at `robot.wheels(-0.5, 0.5)` takes 0.44 s, plus about 0.02 s for the motors to spin up. (4) Across = $d \cos\theta$, up = $d \sin\theta$; 2° of heading error is 10 cm sideways after 3 m. (5) One tick is 0.576 mm of wheel rim; 1 m is 1,736 ticks; a quarter turn on the spot is 191 ticks per wheel. (6) Encoder moves land the same loaded or empty, but they cannot see tyre differences or slip.
- **Misconceptions defused.** "Driving slower fixes drift" (3.1: the same circle at half speed). "The faster wheel's side is the way it turns" (3.1: it turns away from the faster wheel). "Left is the left of the screen" (3.3: the rover facing down the screen). "The turn at a triangle's corner is 60°" (3.6: it is 120°, the outside angle). "Encoders tell the robot where it is" (3.4: equal tick counts on a curved path; 3.5: twenty rovers spread out).
- **Scope fences.** No inverse trigonometry or `atan2`: pointing angles come from the `FrameExplorer` or from shapes with known angles; `atan2` waits for 7.3. No running position updates (that is dead reckoning, 7.1). No heading correction while driving (5.3). No `math` module: π is written as 3.1416. The word "odometry" waits for 7.1.
- **Failure that leads on.** The last step of 3.5: `forward(4)` with encoders, down a corridor 0.8 m wide. Both wheels count exactly the same, and the rover scrapes the left wall after 2.9 m. Counting is not enough; the rover must look.

## Shared setup for this chapter

- **The rover.** Default rover: wheel base 0.14 m, wheel radius 0.033 m, full speed 0.5 m/s, 360 ticks per wheel turn, motor lag 0.03 s speeding up and 0.01 s braking (widgets.md S1). Noise off unless a step says otherwise. Payload preset (S2) where stated: each wheel loses 0.04 m/s, lag 0.10 s and 0.02 s.
- **Numbers used all chapter.** `robot.wheels(0.5, 0.5)` drives at 0.25 m/s. `robot.wheels(-0.5, 0.5)` spins left at ω = 0.5 ÷ 0.14 = 3.571 rad/s (205° per second). A quarter turn is 1.571 rad, so 0.44 s; because the motors take 0.03 s to spin up and 0.01 s to brake, 0.44 s gives about 86° and 0.46 s gives 90°. Loaded, the spinning wheels reach only 0.21 m/s (ω = 3.0 rad/s) and spin up in 0.10 s, so 0.46 s gives 65°. One tick is 2 × 3.1416 × 0.033 ÷ 360 = 0.000576 m; 1 m is 1,736 ticks; in a quarter turn each wheel rolls 0.07 × 1.571 = 0.110 m, which is 191 ticks. After `robot.stop()` the wheels roll on for about 4 ticks (2.5 mm while braking, at 0.25 m/s).
- **The 1% difference.** Wheel bias 0.01 makes the right wheel cover 1% more ground per turn than the left. The encoders cannot see it: the simulator applies it between the wheel and the floor, like a slightly larger tyre. It drives a circle of radius 14.1 m, turns the heading by 4.1° for every metre driven, and drifts sideways by about $d^2 \div 28$ m: 0.32 m over 3 m.
- **Widgets.** `ArcPad`, `DrawPrediction`, `FrameExplorer`, `PredictPanel`, `DriveRoom`, `BatchRunner`, `OrderAndRun`, `CodeLab` with the toolbox (C4) and the pen (C7), `ExplainMoment` (widgets.md). Lesson-local: `EncoderWheel` (3.4), `ShapePlanner` (3.6).
- **Worlds** (definitions also in widgets.md section 6): `doorway`, `pad-strip`, `circle-post`, `l-route`, `angle-pad`, `square-floor`, `encoder-corridor`, `drawing-floor`.

---

## 3.1 `arcs`: Every path is made of arcs

- **Kind** lesson. **Minutes** 13. **Hardware** no.
- **Summary** Set two wheel speeds and find the circle the rover is driving around.
- **Objective.** Given two wheel speeds, the learner can say whether the rover drives straight, spins or arcs, and which way; compute its forward speed, turn rate and turning radius; and explain why a 1% wheel difference drifts the same distance at any speed.
- **Prerequisites.** `servos`, `same-command`.
- **Python introduced.** `robot.drive(v, w)`.

### Steps

1. **Watch it fail.** "Chapter 2 ended here." The doorway run replays: both wheels commanded 0.5, the rover curves left and hits the wall beside the gap. Text: "Both wheels were told the same thing. The right one covered 1% more ground each second. To see how 1% becomes 32 cm, you need to know what two different wheel speeds do."
   Interactive: `DriveRoom` with `scene="doorway"`, `control="auto"`, behaviour `{ type: "timed", steps: [[0.5, 0.5, 12]] }`, trail on, Run and Reset. The red contact badge appears at about 11.6 s.
2. **Predict: draw it.** "Left wheel 0.2 m/s, right wheel 0.4 m/s, for 6 seconds. Draw the path you expect."
   Interactive: `PredictPanel` with `draw`, wrapping `ArcPad` (`initial: [0.2, 0.4]`, `ghost: false` until the drawing is locked, `ghostSeconds: 6`). The rover drives a tight circle to the left of radius 0.21 m, going round about 1.4 times. Most drawings are a gentle curve. Explain: "A difference of 0.2 m/s between wheels only 0.14 m apart turns the rover fast: 1.43 radians, about 82°, every second. You will meet radians properly next lesson."
3. **Play.** "Find each kind of path: straight, spinning on the spot, an arc, and an arc driven backwards."
   Interactive: `ArcPad` with the ghost on, `gate: { type: "tried", kinds: ["straight", "spin", "arc", "backwards-arc"] }`. Surprise for most: with one wheel stopped the rover pivots around that wheel, on a circle of radius 0.07 m (half the wheel base).
4. **Name it.** A robot that steers by running two side-by-side wheels at different speeds is a <Term>differential drive</Term>. At every moment it is circling a point, its <Term>turning centre</Term>. How fast its heading changes is its <Term>turn rate</Term>, in radians per second.
   `Callout tone="math"`: "Forward speed is the average of the wheel speeds: $v = \frac{v_R + v_L}{2}$. Turn rate is their difference divided by the wheel base: $\omega = \frac{v_R - v_L}{b}$, with $b$ = 0.14 m. The radius of the circle is $R = v / \omega$. A positive $\omega$ turns left (counter-clockwise)."
   Interactive: the `ArcPad` readouts now show $v$, $\omega$ and $R$ with their symbols; the turning centre is labelled.
5. **Numbers.** "Left 0.3 m/s, right 0.5 m/s."
   Interactive: `NumericAnswer` "What is the turn rate?" answer 1.43, unit rad/s, tolerance 0.02. Explain: "(0.5 − 0.3) ÷ 0.14 = 1.43 rad/s." Then `NumericAnswer` "And the radius of the circle?" answer 0.28, unit m, tolerance 0.01. Explain: "The forward speed is (0.5 + 0.3) ÷ 2 = 0.4 m/s, and 0.4 ÷ 1.43 = 0.28 m. Check it in the pad above."
6. **Code it: a circle round the post.** "`robot.drive(v, w)` takes a forward speed in m/s and a turn rate in rad/s, and works out the wheel speeds for you. Drive once round the post, 0.5 m from its centre, at 0.25 m/s. One lap takes 12.6 s."
   Interactive: `CodeLab` (see Code). Pass: the pen line stays within 8 cm of the 0.5 m circle all the way round and ends within 8 cm of the start.
7. **Twist: one per cent.** "Wheels at 0.2500 and 0.2525 m/s, 1% apart, as in the doorway. What is the radius of the circle?"
   Interactive: `NumericAnswer` answer 14.1, unit m, tolerance 0.3. Explain: "$\omega$ = 0.0025 ÷ 0.14 = 0.0179 rad/s and $v$ = 0.251 m/s, so $R$ = 14.1 m: a circle 28 m across." Then `ArcPad` with `presets: [{ label: "1% difference", left: 0.25, right: 0.2525 }]`, zoomed out to a 4 × 2 m view with a 3 m ruler: at 3 m the arc is 0.32 m to the left of the straight line. Text: "That is the doorway: 32 cm over 3 m."
8. **Break it: slow down.** "Halve both speeds: 0.125 and 0.12625 m/s. Over the same 3 m, the drift is..."
   Interactive: `PredictPanel` wrapping the zoomed `ArcPad` (preset "Half speed, still 1% apart"). Options: (a) "Half as much" — feedback: "The rover takes twice as long to drive 3 m, and turns half as fast. The two cancel." (b) "The same" (correct) (c) "Twice as much" — feedback: "Slower is not worse here; it is exactly the same." Explain: "Halving both speeds halves $v$ and $\omega$ together, so $R = v / \omega$ stays 14.1 m. The path is the same circle, driven more slowly. Drift depends on the ratio of the wheel speeds, not on how fast they turn."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `servos`).
11. **Recall question 3** (brings back `same-command`).

### Code

**Task (step 6): once round the post.**

World `circle-post`: a 2.4 × 2.4 m room, walled. A post (circle, radius 0.05 m) at (0, 0). Start (0, −0.5, 0): on a 0.5 m circle round the post, facing along it. Pen on. Noise off.

Starter:

```python
# Once round the post, 0.5 m from its centre, at 0.25 m/s.
robot.drive(0.25, ___)   # forward speed in m/s, turn rate in rad/s
sleep(12.6)              # one lap
robot.stop()
```

Reference solution:

```python
robot.drive(0.25, 0.5)   # turn rate = speed / radius = 0.25 / 0.5
sleep(12.6)
robot.stop()
```

- **Pass criteria.** `trail-near` with the outline a 0.5 m circle centred on (0, 0) (sampled every 10°), `closed: true`, tolerance 0.08 m; `no-collisions`; finishes within 15 s. One run. The reference ends 1 cm from its start.
- **Hints.** (1) "You know the speed and the radius you want. Which formula from step 4 links speed, radius and turn rate?" (2) "$R = v / \omega$, so $\omega = v / R$." (3) "0.25 ÷ 0.5 = 0.5 rad/s. A positive turn rate circles to the left, which is round the post from where the rover starts."
- **Likely wrong programs and what the learner sees.**
  - `robot.drive(0.25, 2)` (dividing the wrong way round, 0.5 ÷ 0.25): a tight 0.125 m circle beside the start; the check says "Your line never went round the post: the far side of the circle was 0.75 m from it."
  - `robot.drive(0.25, -0.5)`: a circle of the right size, but to the right, away from the post; the rover runs into the wall behind its start (red contact badge).
  - `robot.drive(0.5, 0.5)`: radius 1.0 m; the rover meets the far wall.
  - `robot.drive(0.25, 0.5)` with `sleep(12)`: the right circle, stopping short of closing; the check says "It ended 0.14 m from where it started."

### Questions

1. (This lesson) "The left wheel runs at 0.40 m/s and the right at 0.20 m/s. What does the rover do?"
   - "Arcs to the right" (correct)
   - "Arcs to the left" — misconception: the rover turns toward the faster wheel. Feedback: "The left wheel covers more ground, so the rover swings away from it, to the right."
   - "Spins on the spot" — feedback: "Spinning on the spot needs the wheels to turn in opposite directions. Both are going forward."
   - "Drives straight, only slower" — feedback: "Different wheel speeds always mean a turn."
   Explain: "$\omega$ = (0.20 − 0.40) ÷ 0.14 = −1.43 rad/s. Negative means clockwise, to the right, on a circle of radius 0.3 ÷ 1.43 = 0.21 m."
2. (Brings back `servos`) "The servo in 2.4 and the doorway rover both had an error. Which one corrected it?"
   - "The servo: it measured its angle and pushed back in proportion to the error" (correct)
   - "Both: the rover drifts back toward the middle by itself" — feedback: "Nothing on the rover measures which way it is heading, so nothing pushes it back. The drift only grows."
   - "Neither" — feedback: "The servo did. It reads its angle sensor many times a second and pushes toward the setpoint."
   Explain: "Feedback needs a measurement of the thing that matters. The rover has nothing that measures its heading yet. It gets a gyro in chapter 5."
3. (Brings back `same-command`) "Suppose only the right motor had to carry the package, so it lost 0.04 m/s while the left did not. With `robot.wheels(0.5, 0.5)` the wheels run at 0.25 and 0.21 m/s. What is the turn rate?" `NumericAnswer` answer −0.29, unit rad/s, tolerance 0.01. Explain: "(0.21 − 0.25) ÷ 0.14 = −0.29 rad/s: it turns right, toward the slower, loaded side, about 16° every second. A load on one side is a speed difference."

### Recap

- Forward speed is the average of the wheel speeds; turn rate is their difference divided by the wheel base; the radius is speed ÷ turn rate.
- Equal speeds drive straight, opposite speeds spin on the spot, and the rover turns away from the faster wheel.
- A small difference drives a large circle, and the drift depends on the ratio of the speeds, not on how fast you go.

### Media

- Differential steering diagram (CC BY-SA 3.0, Wikimedia Commons, `File:DifferentialSteering.svg`) beside step 4.
- Roomba from below (CC BY-SA 4.0, `File:IRobot-Roomba-Bottom-view-01.jpg`) as a `Figure` in step 4: "A robot vacuum is a differential drive: two wheels, and a caster to lean on."

---

## 3.2 `turning`: Turning by the numbers

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Work out how long a quarter turn takes, then wrap it in your first Python function.
- **Objective.** The learner can convert degrees to radians, compute a spin's duration from the turn rate, write `turn(degrees)` and `forward(metres)` functions with a parameter, and explain why timed moves change with motor lag and load.
- **Prerequisites.** `arcs`, `pulses`.
- **Python introduced.** `def` with a parameter, calling your own function, `robot.WHEEL_BASE`, `robot.MAX_SPEED`.

### Steps

1. **Hook: half a turn.** "Drive to the far end, turn round, and come back. How long does half a turn take?" The program from 1.4 with one blank, `sleep(___)`, after `robot.wheels(-0.5, 0.5)`.
   Interactive: `CodeLab` (world `pad-strip`, read-only except the blank, no checks). Most learners try 1 or 2: `sleep(1)` turns 201°, so the rover comes back at an angle and misses the start pad; `sleep(2)` turns about 400°. No gate. Text: "Guessing works eventually. Working it out works first time."
2. **Predict.** "`robot.wheels(-0.5, 0.5)` spins the rover on the spot. How long for a quarter turn?"
   Interactive: `PredictPanel` with `guess` (label "Seconds for a quarter turn", min 0.1, max 2.0, step 0.01, unit s, answer 0.44, tolerance 0.05), wrapping step 3's pad.
3. **Play.** "Find the time yourself."
   Interactive: `ArcPad` with `presets: [{ label: "Spin left", left: -0.25, right: 0.25 }]`, `runFor: [0.1, 2.0]` (a "Run for" slider in seconds) and a heading readout in degrees. Gate: the learner finds a time that turns 85° to 95°. Most land on 0.46 s.
4. **Name it.** A <Term>radian</Term> is the angle at which the arc is as long as the radius. A full turn is 2π, about 6.28, radians; a quarter turn is about 1.571.
   `Callout tone="math"`: "Time = angle in radians ÷ turn rate. At `robot.wheels(-0.5, 0.5)` each wheel runs at 0.25 m/s in opposite directions, so $\omega$ = 0.5 ÷ 0.14 = 3.571 rad/s, and a quarter turn takes 1.571 ÷ 3.571 = 0.44 s. To turn degrees into radians, multiply by 3.1416 and divide by 180."
   Then: "Why did you need 0.46 s? The motors take 0.03 s to spin up and only 0.01 s to brake, so about 0.02 s of every move is lost. That is worth 4° in a spin."
   Interactive: a `Figure` drawn with the stage kit: a circle with one radius drawn, and an arc of the same length beside it, the angle between marked "1 radian, about 57°".
5. **Numbers.**
   Interactive: `NumericAnswer` "Turn 45° into radians." answer 0.785, unit rad, tolerance 0.005. Then `NumericAnswer` "How long does a 45° spin take at 3.571 rad/s, before adding anything for the motors?" answer 0.22, unit s, tolerance 0.01.
6. **Order it: your first function.** "A function is a named piece of code you can run with different inputs. Put this one in order, then run `turn(90)`."
   Interactive: `OrderAndRun` (kind rover, scene `open-floor`, `after: "turn(90)"`, check `final-heading` 1.571 tolerance 0.05). Lines, in the correct order:
   `def turn(degrees):`, `    radians = degrees * 3.1416 / 180`, `    rate = robot.MAX_SPEED / robot.WHEEL_BASE`, `    robot.wheels(-0.5, 0.5)`, `    sleep(radians / rate + 0.02)`, `    robot.stop()`.
   Text before it: "`def` names the function. `degrees` is its parameter: a name for whatever number you pass in. The indented lines run each time you call `turn()`." Wrong orders and what runs: computing `rate` after the `sleep` that uses it gives Python's error, rewritten as "Line 4 uses `rate` before line 5 gives it a value."; putting `robot.stop()` before `sleep` means the rover never turns. Gate: correct order, or any order that passes the check.
7. **Code it: forward, and a route.** "Write `forward(metres)` the same way, and drive to the pad: 0.6 m, a left turn, 0.4 m." The functions are saved to your toolbox when the lab passes.
   Interactive: `CodeLab` task 1 (see Code), `saves: ["forward", "turn"]`.
8. **Fix it: turning right.** "`turn(-90)` should turn right. Run it."
   Interactive: `CodeLab` task 2 (see Code). The learner's `turn` from step 7 is in the editor. `turn(-90)` computes a negative time, and the lab shows the code lab's error: "sleep(seconds): seconds cannot be negative." The learner adds an `if`: spin the other way and use the size of the angle. Gate: task 2 passes.
9. **Break it: carry the package.** "Same route, with the package on board."
   Interactive: `PredictPanel` wrapping the task 1 lab with payload on. Options: "On the pad, as before"; "A little short, about 2 cm"; "Well off the pad: the turn comes up short" (correct). The rover turns only 65° and ends 11 cm from the pad's centre. Explain: "Loaded, the spinning wheels reach 0.21 m/s instead of 0.25, so the turn rate drops from 3.57 to 3.0 rad/s, and the motors take 0.10 s to spin up. Your timed turn cannot know. You met the same problem with distance in 2.1."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `arcs`).
12. **Recall question 3** (brings back `pulses`).

### Code

**Task 1 (step 7): the L route.**
"Write `forward(metres)` to match `turn(degrees)`, then use them to drive 0.6 m, turn left 90°, and drive 0.4 m to the pad."

World `l-route`: a 2.0 × 1.6 m room, walled. Start (−0.6, −0.4, 0). Pad (goal "pad") at (0.0, 0.0), radius 0.06 m. Noise off.

Starter:

```python
def turn(degrees):
    radians = degrees * 3.1416 / 180
    rate = robot.MAX_SPEED / robot.WHEEL_BASE   # 3.571 rad/s at wheels(-0.5, 0.5)
    robot.wheels(-0.5, 0.5)
    sleep(radians / rate + 0.02)                # 0.02 s for the motors to spin up
    robot.stop()

def forward(metres):
    # Drive at robot.wheels(0.5, 0.5), which is half of robot.MAX_SPEED.
    ___

forward(0.6)
turn(90)
forward(0.4)
```

Reference solution (the body of `forward`):

```python
def forward(metres):
    speed = 0.5 * robot.MAX_SPEED              # 0.25 m/s
    robot.wheels(0.5, 0.5)
    sleep(metres / speed + 0.02)
    robot.stop()
```

- **Pass criteria.** `stopped-in` goal "pad" (rover centre within 0.06 m and at rest); `no-collisions`; finishes within 15 s. One run, noise off. The reference ends 1 mm from the pad's centre; a version without the 0.02 s ends 2.3 cm away, which also passes.
- **Hints.** (1) "`turn` shows the pattern: work out a time, set the wheels, sleep, stop. What time does a distance need?" (2) "Time = distance ÷ speed. At `robot.wheels(0.5, 0.5)` the speed is half of `robot.MAX_SPEED`, which is 0.25 m/s." (3) "Four lines: `speed = 0.5 * robot.MAX_SPEED`, then `robot.wheels(0.5, 0.5)`, then `sleep(metres / speed)`, then `robot.stop()`."
- **Likely wrong programs and what the learner sees.**
  - `sleep(metres / robot.MAX_SPEED)`: drives at 0.25 m/s for half the time, so 0.3 m and 0.2 m; the rover stops 0.36 m from the pad. The check says "Stopped 0.36 m from the pad."
  - `sleep(metres * speed)`: 0.6 × 0.25 = 0.15 s, so the rover moves 4 cm; same kind of message.
  - Calling `forward(0.6)` before `def forward` has run: Python's error rewritten as "Line 9 calls `forward` before it is defined. Put the `def` above the lines that use it."
  - Body not indented: "Line 10 should be indented under `def forward(metres):`, so it belongs to the function."

**Task 2 (step 8): turning right.**
"Make `turn(-90)` turn right, and `turn(90)` still turn left."

World `open-floor`. Program after the functions: `turn(-90)`.

Reference solution:

```python
def turn(degrees):
    radians = abs(degrees) * 3.1416 / 180
    rate = robot.MAX_SPEED / robot.WHEEL_BASE
    if degrees > 0:
        robot.wheels(-0.5, 0.5)
    else:
        robot.wheels(0.5, -0.5)
    sleep(radians / rate + 0.02)
    robot.stop()
```

- **Pass criteria.** Two variants: program `turn(-90)` ends with heading −1.571 rad and program `turn(90)` ends with heading 1.571 rad, each within 0.05 rad (`final-heading`); finishes within 5 s. `abs()` is introduced in the hint.
- **Hints.** (1) "Which way should the wheels turn for a right turn?" (2) "An `if` can choose the wheel commands: one pair when `degrees > 0`, the other pair otherwise." (3) "The time must not be negative: `abs(degrees)` is the size of the angle without its sign."
- **Likely wrong programs.** Swapping the wheels without `abs()` still sleeps a negative time: same error. Using `abs()` without swapping the wheels turns left both times: the check says "`turn(-90)` ended facing 90° to the left."

### Questions

1. (This lesson) "A rover turns at 2.0 rad/s. How long does a half turn (180°) take?" `NumericAnswer` answer 1.57, unit s, tolerance 0.02. Explain: "180° is 3.1416 rad, and 3.1416 ÷ 2.0 = 1.57 s."
2. (Brings back `arcs`) "Which wheel speeds spin the rover on the spot to the right?"
   - "Left 0.25 m/s, right −0.25 m/s" (correct)
   - "Left −0.25 m/s, right 0.25 m/s" — feedback: "That spins it to the left: the right wheel drives forward and the left backward."
   - "Left 0.25 m/s, right 0" — feedback: "That is a right turn, but it pivots around the stopped right wheel instead of turning on the spot."
   Explain: "Opposite speeds spin on the spot. The rover turns away from the wheel that drives forward."
3. (Brings back `pulses`) "`robot.wheels(-0.5, 0.5)` asks for half speed on both motors, in opposite directions. How does the motor driver do it?"
   - "It switches each motor fully on and off with a 50% duty cycle, and the H-bridge sets each motor's direction" (correct)
   - "It halves the battery voltage with a resistor" — feedback: "That would waste half the power as heat. The driver switches instead (2.2)."
   - "A negative command switches the left motor off" — feedback: "Negative means the H-bridge reverses the current, so the wheel turns backwards."

### Recap

- A radian is the angle whose arc equals the radius; a full turn is about 6.28 radians.
- Time for a turn = angle in radians ÷ turn rate, plus a little for the motors to spin up.
- A function names a piece of code and takes inputs; `turn(degrees)` and `forward(metres)` are now in your toolbox.
- Timed moves only work when the load and the battery are the ones you timed them with.

### Media

- None beyond the interactives.

### Optional hardware

Put your robot down with its back edge along a floor-tile line, or on a printed protractor (linked from `/hardware`). Wheels off the ground for the first run. Run your `turn(90)` four times in a row. Read each angle. Most kits turn between 70° and 110° with the simulator's numbers, because their wheel base, tyres and floor differ. Change the `rate` line in your `turn()` (it is one number) until four turns bring the robot back to its starting direction. Then add a water bottle and run it again: it will come up short, as the loaded simulated rover did.

---

## 3.3 `whose-left`: Whose left?

- **Kind** lesson. **Minutes** 12. **Hardware** no.
- **Summary** Tell the robot's left from yours, and predict where a move ends up on the floor.
- **Objective.** The learner can give a point's position in the room's frame and in the rover's frame, predict which way "left" points on the floor for any heading, and use across = d·cos θ and up = d·sin θ to predict where a move ends.
- **Prerequisites.** `turning`, `only-numbers`.
- **Python introduced.** None new; `from toolbox import forward, turn` is used for the first time (the code lab supplies it).

### Steps

1. **Predict.** The rover sits in the middle of the floor facing down the screen. "It turns left 90°. Which way does it face now?"
   Interactive: `PredictPanel` wrapping `DriveRoom` (`scene="open-floor"` with start (0, 0, −1.571), `control="auto"`, behaviour `{ type: "timed", steps: [[-0.5, 0.5, 0.46]] }`). Options: (a) "Toward the left of the screen" — feedback: "That is your left. The rover's left, while it faces down the screen, is the screen's right." (b) "Toward the right of the screen" (correct) (c) "Up the screen" — feedback: "That would take a half turn." (d) "Down the screen" — feedback: "It does turn: 90° to its own left." Explain: "Left means the rover's left. Turn your phone, or your head, to face down the screen with it, and you will see which way that is."
2. **Play: two addresses.** "A point on the floor has two addresses: where it is in the room, and where it is from the rover."
   Interactive: `FrameExplorer` in `two-addresses` mode, rover at (0, 0, 0.5) draggable and turnable, point draggable. Readouts "In the room: x, y" and "From the rover: ahead, left". Prompt: "Put the point 0.5 m straight ahead of the rover. Now turn the rover. Which numbers change?" Gate: `match` ahead 0.5, left 0, tolerance 0.05, reached at least once. Surprise: turning the rover changes only the rover's address for the point; the room's address stays.
3. **Name it.** A <Term>frame</Term> is a choice of origin and axes for giving positions. The <Term>world frame</Term> is the room's: x across (red), y up (green), fixed. The <Term>robot frame</Term> rides on the rover: x straight ahead, y to its left. The direction the rover faces, measured counter-clockwise from the world's x axis, is its <Term>heading</Term>, written θ. Position and heading together are its <Term>pose</Term>: (x, y, θ).
4. **Predict: where does it end?** "The rover at the origin faces 30° and drives 1 m. How far across does it end up?"
   Interactive: `PredictPanel` with `guess` (label "Across", min 0, max 1, step 0.01, unit m, answer 0.87, tolerance 0.05), wrapping `FrameExplorer` in `across-and-up` mode with `hide: ["across", "up"]` until the guess is locked; then the readouts appear and the triangle is drawn.
5. **Play.** "Change the heading and the distance. When are across and up equal? When is across negative?"
   Interactive: `FrameExplorer` in `across-and-up` mode, heading −180° to 180° in 5° steps, distance 0 to 1.5 m. Gate: `moved`. Surprise: across goes negative past 90° (the move goes left in the room), up goes negative below 0°.
6. **Name it.** "For each metre the rover drives, the share that goes across is the <Term>cosine</Term> of its heading, and the share that goes up is the <Term>sine</Term>."
   `Callout tone="math"`: "across = $d \cos\theta$, up = $d \sin\theta$. A calculator has both; set it to degrees. cos 30° = 0.866 and sin 30° = 0.5, so 1 m at 30° goes 0.87 m across and 0.5 m up."
7. **Numbers.** Calculator use allowed; say so above the questions.
   Interactive: `NumericAnswer` "Heading 60°, drive 2 m. How far across?" answer 1.00, unit m, tolerance 0.01. `NumericAnswer` "How far up?" answer 1.73, unit m, tolerance 0.01. `NumericAnswer` "Heading 135°, drive 1 m. How far across? (Left is negative.)" answer −0.71, unit m, tolerance 0.01.
8. **Code it: aim, then drive.** "A pad sits 0.6 m across and 0.8 m up from the rover. In the explorer, turn the rover until the pad is straight ahead, then read its heading and how far ahead the pad is. Then drive there with your toolbox."
   Interactive: `FrameExplorer` in `two-addresses` mode with the point fixed at (0.6, 0.8) and the rover at (0, 0) turnable, `angleStep: 1`, gate `match` left 0, tolerance 0.02 (heading 53°, ahead 1.00 m). Then `CodeLab` (see Code) with `toolbox: ["forward", "turn"]`.
9. **Twist: small angles, big misses.** "Your turn came out 2° short. After driving 3 m, how far are you from where you aimed?"
   Interactive: `NumericAnswer` answer 0.10, unit m, tolerance 0.01. Explain: "The miss is about 3 × sin 2° = 0.105 m. Two degrees is too small to notice by eye and 10 cm on the floor. The doorway rover's 1% difference turned its heading 4° for every metre it drove." Then the `FrameExplorer` across-and-up mode with the rover at 2° and 3 m, a dashed line at 0°, the gap between the ends labelled.
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `turning`).
12. **Recall question 3** (brings back `only-numbers`).

### Code

**Task (step 8): aim and drive.**

World `angle-pad`: a 3 × 2 m room, walled. Start (−1.0, −0.6, 0). Pad (goal "pad") at (−0.4, 0.2), radius 0.10 m: 0.6 m across and 0.8 m up from the start. Noise off. `toolbox: ["forward", "turn"]` (the timed versions from 3.2).

Starter:

```python
from toolbox import forward, turn

turn(___)      # degrees, from the explorer
forward(___)   # metres, from the explorer
```

Reference solution:

```python
from toolbox import forward, turn

turn(53)
forward(1.0)
```

- **Pass criteria.** `stopped-in` goal "pad"; `no-collisions`; finishes within 10 s. One run. With the 3.2 reference functions the rover stops within 1 cm of the centre; a timed `turn` without the 0.02 s correction stops about 7 cm off, which still passes.
- **Hints.** (1) "In the explorer, when the pad is straight ahead, 'left' reads 0. What heading did that take?" (2) "The rover starts facing 0°, so the turn it needs is the heading you read. The distance is the 'ahead' number." (3) "53° and 1.0 m. (A 3, 4, 5 triangle: 0.6 across, 0.8 up, 1.0 along.)"
- **Likely wrong programs.** `turn(37)` (the angle from the y axis): the rover ends 0.27 m to the right of the pad. `forward(1.4)` (adding across and up): the rover goes 0.4 m past the pad toward the wall. Each shows the miss distance and direction.

### Questions

1. (This lesson) "The rover faces up the screen (heading 90°). A box is 0.4 m to the rover's left. Where is the box on the screen?"
   - "0.4 m to the left of the rover, as you see it" (correct)
   - "0.4 m to the right of the rover, as you see it" — feedback: "That would be true if the rover faced down the screen."
   - "0.4 m above the rover" — feedback: "Above the rover is straight ahead of it when it faces up."
   Explain: "Facing up the screen, the rover's left and yours agree. Facing down, they are opposite."
2. (Brings back `turning`) "What is 270° in radians?" `NumericAnswer` answer 4.71, unit rad, tolerance 0.01. Explain: "270 × 3.1416 ÷ 180 = 4.71."
3. (Brings back `only-numbers`) "The rover's distance sensor reads 0.50 m. Where, in the robot frame, is the thing it sees?"
   - "0.50 m straight ahead of the sensor" (correct)
   - "0.50 m from the middle of the room" — feedback: "A reading says nothing about the room's frame. It is measured from the rover."
   - "Somewhere 0.50 m away, in any direction" — feedback: "This sensor points straight ahead. A scanner that looks all round comes in 4.4."

### Recap

- Every position needs a frame. The room's frame stays put; the rover's frame turns with it.
- Left is the rover's left: facing down the screen, that is the screen's right.
- Across = d·cos θ and up = d·sin θ, so a couple of degrees of heading error grows into centimetres, then decimetres.

### Media

- None beyond the interactives.

---

## 3.4 `counting-turns`: Counting wheel turns

- **Kind** lab. **Minutes** 14. **Hardware** yes.
- **Summary** Use encoder ticks to drive exactly one metre, loaded or not.
- **Objective.** The learner can convert encoder ticks to distance, write `forward()` and `turn()` functions that stop on encoder counts with an allowance for coasting, show that they land the same loaded or empty, and explain why equal tick counts can still give a curved path.
- **Prerequisites.** `whose-left`, `same-command`.
- **Python introduced.** `return`; tuple unpacking (`left, right = robot.encoders()`); constants at the top of a program; `robot.encoders()`, `robot.TICKS_PER_REV`, `robot.WHEEL_RADIUS`.

### Steps

1. **Watch it fail.** "Chapter 2 left this open." Two rovers run `forward(0.5)` from your toolbox (the timed version): empty, it stops on the pad at 0.50 m; loaded, at 0.41 m. Text: "Your `forward()` times the trip and hopes. What if the rover counted how far its wheels turned instead?"
   Interactive: `BatchRunner` (`scene="pad-strip"`, program `{ type: "python", code: "from toolbox import forward\nforward(0.5)" }`, variants "Empty" and "Loaded" with `payload: true`, ruler and distances on).
2. **Predict.** "This wheel has radius 0.033 m and a disc with 360 slots that pass a light gate as it turns. It rolls 1 m. How many slots pass?"
   Interactive: `EncoderWheel` (lesson-local): the wheel on a ruler, the slotted disc, a cyan light beam through it and a tick counter; the distance readout is hidden until the question is answered. Then `NumericAnswer` answer 1736, unit ticks, tolerance 15, hint "One wheel turn rolls one circumference: 2 × 3.1416 × 0.033 m." Explain: "One turn rolls 0.207 m. 1 m is 4.82 turns, and 4.82 × 360 = 1,736 ticks."
3. **Play.** "Roll the wheel. Then press 'Ice' and roll it again."
   Interactive: `EncoderWheel` with the distance readout on, a drag to roll along the ruler, and an "Ice" switch under which the wheel spins in place. Gate: rolled at least one full turn with Ice off and spun with Ice on. Surprise: on ice the ticks climb while the ruler distance stays put.
4. **Name it.** An <Term>encoder</Term> counts how far a wheel has turned. Each count is a <Term>tick</Term>; the rover counts 360 per wheel turn. Encoders count turns of the wheel, not distance over the floor.
   `Callout tone="math"`: "Distance per tick = circumference ÷ ticks per turn = 2 × 3.1416 × 0.033 ÷ 360 = 0.000576 m, a little over half a millimetre. Distance = ticks × 0.000576 m."
   `robot.encoders()` gives both counts since the program started, `(left, right)`; they go down when a wheel turns backwards.
5. **Code it: forward by counting.** "Fill the gap so `forward()` drives until the wheels have turned far enough. It has to land on the pad empty and loaded."
   Interactive: `CodeLab` task 1 (see Code), with variants "Empty" and "Loaded". Two new pieces of Python are explained in one sentence each: "`return` hands a value back to whoever called the function" and "`left, right = robot.encoders()` unpacks the pair into two names." Both variants stop within 2 mm of 0.50 m.
6. **Predict: a quarter turn by counting.** "Spinning on the spot, each wheel rolls along a circle whose radius is half the wheel base."
   Interactive: `NumericAnswer` "How far does each wheel roll in a quarter turn?" answer 0.110, unit m, tolerance 0.003. Explain: "0.07 m × 1.571 rad = 0.110 m: arc = radius × angle, from 3.2." Then `NumericAnswer` "How many ticks is that?" answer 191, unit ticks, tolerance 3.
7. **Code it: turn by counting.** "Now write `turn(degrees)` that stops on the tick count, turning left for positive angles and right for negative ones."
   Interactive: `CodeLab` task 2, first check only: `turn(90)` alone ends within 5° of 90°. Most first versions turn 92°, and pass.
8. **Break it and fix it: four turns.** "Four quarter turns should bring the rover back to where it started facing. Run it."
   Interactive: `PredictPanel` wrapping task 2 with the program `for i in range(4): turn(90)`. Options: "Facing exactly where it started"; "About 9° past where it started" (correct); "About 9° short". Run: 368.8°. Explain: "After `robot.stop()` the wheels take 0.01 s to brake, rolling about 2.5 mm (4 ticks), and the loop checks every 0.01 s, so it can be one check late. Each turn overshoots about 2°; four turns, about 9°." Then the learner adds `COAST = 4` and stops at `target - COAST`. Gate: task 2's full checks pass (four turns within 2°). Text: "Measure what your robot does after you tell it to stop, and allow for it. Chapter 4 makes a whole lesson of this."
9. **Twist: the doorway, counted.** "Back to chapter 2's doorway: `forward(3)` with your new function."
   Interactive: `DriveRoom` (`scene="doorway"`, `control="auto"`, behaviour `{ type: "python", code: "from toolbox import forward\nforward(3)" }`, readouts encoders). The rover still curves left and clips the wall beside the gap; the readouts show both encoders at 5,206 ticks. Then `Quiz`: "Both wheels turned 5,206 ticks. Why did it curve?"
   - "The right tyre covers a little more ground per turn" (correct)
   - "The right motor is faster" — feedback: "Then the right encoder would count more ticks. The counts are equal."
   - "The encoders missed some ticks" — feedback: "They counted every slot. They count turns of the wheel, not ground covered."
   Explain: "Equal turns, unequal ground. A tyre 1% larger, or a little softer, or slipping, covers a different distance for the same turns, and an encoder cannot tell. Chapter 2 blamed the motors; the encoders show it was the wheels."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `whose-left`).
12. **Recall question 3** (brings back `same-command`).

### Code

**Task 1 (step 5): forward by counting.**
"Make `forward(metres)` keep driving until the wheels have turned far enough. It must stop on the pad 0.5 m away, empty and loaded."

World `pad-strip` (pad A at 0.5 m). Variants: "Empty"; "Loaded" (`payload: true`). Noise off. `saves: ["forward"]`.

Starter:

```python
TICK = 2 * 3.1416 * robot.WHEEL_RADIUS / robot.TICKS_PER_REV   # metres per tick: 0.000576

def ticks_moved(start):
    left, right = robot.encoders()
    return (abs(left - start[0]) + abs(right - start[1])) / 2   # average of the two wheels

def forward(metres):
    start = robot.encoders()
    robot.wheels(0.5, 0.5)
    while ticks_moved(start) < ___:
        sleep(0.01)
    robot.stop()
    sleep(0.1)

forward(0.5)
```

Reference solution: the blank is `metres / TICK`.

- **Pass criteria.** In both variants: `stopped-in` goal "A" (within 0.05 m); `no-collisions`; finishes within 10 s. The reference stops at 0.500 m empty and 0.502 m loaded; the timed version stopped at 0.50 and 0.41 m.
- **Hints.** (1) "The loop should keep going while the wheels have turned fewer ticks than the trip needs. How many ticks is `metres`?" (2) "One tick is `TICK` metres, so a distance is `metres / TICK` ticks." (3) "`while ticks_moved(start) < metres / TICK:`"
- **Likely wrong programs and what the learner sees.**
  - `metres * TICK`: about 0.0003 ticks, so the loop ends at once and the rover barely moves. The check says "Stopped 0.50 m short of pad A."
  - `while ticks_moved(start) > metres / TICK:` (comparison backwards): the loop never runs; the rover does not move; the lab's note says the loop's condition was false the first time it was checked.
  - `TICKS_PER_REV` written without `robot.`: Python's name error, rewritten: "Line 1 uses `TICKS_PER_REV` on its own. The rover's value is `robot.TICKS_PER_REV`."

**Task 2 (steps 7 and 8): turn by counting.**
"Write `turn(degrees)` so it stops on the tick count: left for positive angles, right for negative. Four `turn(90)` must bring the rover back to where it started facing."

World `open-floor`. Noise off. Empty rover only (loaded, the wheels coast about 7 ticks, so a turn comes out about 1° long; small enough for this chapter, and said so in the lesson). `saves: ["forward", "turn"]` (with `ticks_moved`, `TICK` and `COAST`).

Starter: task 1's code, then:

```python
COAST = 0    # ticks the wheels roll on after robot.stop()

def turn(degrees):
    # Each wheel rolls along a circle of radius robot.WHEEL_BASE / 2.
    # Work out the arc for this angle, then copy the pattern of forward().
    ___

for i in range(4):
    turn(90)
```

Reference solution:

```python
COAST = 4    # ticks the wheels roll on after robot.stop()

def turn(degrees):
    arc = robot.WHEEL_BASE / 2 * abs(degrees) * 3.1416 / 180   # metres each wheel rolls
    start = robot.encoders()
    if degrees > 0:
        robot.wheels(-0.5, 0.5)
    else:
        robot.wheels(0.5, -0.5)
    while ticks_moved(start) < arc / TICK - COAST:
        sleep(0.01)
    robot.stop()
    sleep(0.1)
```

- **Pass criteria.** Variant "Four left turns": final heading within 0.035 rad (2°) of a full turn (`final-heading` 0, compared modulo a full turn). Variant "One left turn" (program `turn(90)`): final heading within 0.035 rad of 1.571. Variant "One right turn" (program `turn(-90)`): final heading within 0.035 rad of −1.571. All finish within 10 s. Step 7 shows only a looser first check (`turn(90)` within 5°). The reference turns 90.1° per turn; without `COAST` it turns 92.2°.
- **Hints.** (1) "How long is the arc each wheel rolls for your angle? Then how many ticks is that?" (2) "arc = `robot.WHEEL_BASE / 2` × the angle in radians; ticks = arc ÷ `TICK`. Use the `while` loop from `forward()`, and choose the wheel directions with an `if`, as in 3.2." (3) "If four turns end about 9° past the start, the wheels are rolling on after `robot.stop()`. Set `COAST = 4` and stop at `arc / TICK - COAST`."
- **Likely wrong programs.**
  - Using the whole wheel base instead of half: each turn is 180°. Four of them end facing the start, so the "One left turn" variant is what catches it: "`turn(90)` ended facing 180°."
  - Forgetting the conversion to radians: `turn(90)` spins for 90 radians' worth of arc (over 14 full turns); the run hits the time limit and the note says "Your turn kept going for 14 turns. Is the angle in radians?"
  - Using `degrees` instead of `abs(degrees)` in the arc: `turn(-90)` needs a negative tick count, so the loop ends at once and the rover does not turn.

### Questions

1. (This lesson) "A kit has wheels of radius 0.03 m and encoders that count 600 ticks per turn. How far does a wheel roll per tick?" `NumericAnswer` answer 0.31, unit mm, tolerance 0.01. Explain: "2 × 3.1416 × 0.03 = 0.188 m per turn, and 0.188 ÷ 600 = 0.000314 m, about 0.31 mm. More ticks per turn means finer counting."
2. (Brings back `whose-left`) "The rover faces 120° and drives 0.5 m. How far up does it move?" `NumericAnswer` answer 0.43, unit m, tolerance 0.01. Explain: "0.5 × sin 120° = 0.5 × 0.866 = 0.43 m. (It also moves 0.25 m to the left: cos 120° is −0.5.)"
3. (Brings back `same-command`) "Why does `forward()` with encoders land on the pad loaded or empty, when the timed version did not?"
   - "It keeps driving until the wheels have turned far enough, however long that takes" (correct)
   - "Encoders make the motors stronger" — feedback: "The motors are the same. The loaded rover still drives more slowly; it drives for longer."
   - "It adds the package's 0.04 m/s back on" — feedback: "Nothing in the code knows about the package. It only counts."
   Explain: "Measuring the result (wheel turns) instead of assuming it (speed × time) makes the move independent of the load and the battery."

### Recap

- An encoder counts wheel turns: 360 ticks per turn here, 0.576 mm of rim per tick.
- Moves that stop on a tick count land the same, loaded or empty.
- Wheels roll on a little after `stop()`: measure it and stop early.
- Encoders measure the wheel, not the floor. Equal counts can still mean a curved path.

### Media

- Incremental encoder disc, animated (public domain, Wikimedia Commons, `File:Incremental_directional_encoder.gif`) as a `Figure` in step 4.
- Encoder teardown photo (CC BY-SA 4.0, `File:Rotary_Pulse_Encoder_Operation_&_Teardown.jpg`) in a `Reveal` "What is inside one?".

### Optional hardware

For robots with encoders (tier 2). Wheels off the ground: open `<LiveEncoders />`, turn one wheel by hand exactly once, and check the count against `robot.TICKS_PER_REV` (it differs between kits, which is why the code uses the constant). Then put the robot on the floor at a tape line and run your `forward(1.0)` twice empty and twice with a full 500 ml bottle on board; measure each distance. Compare with your timed `forward()` from 3.2 under the same load. Expect the encoder version to land within 1 to 2 cm both ways, and the timed one to fall short with the bottle.

---

## 3.5 `square`: The square that never closes

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Drive a square, then release twenty slightly different rovers and watch the corners drift apart.
- **Objective.** The learner can measure a run's closing error, explain with numbers how a 1% wheel difference turns into heading error on the straight sides and then into position error, and predict that slightly different robots running the same open-loop program spread out.
- **Prerequisites.** `counting-turns`, `servos`.
- **Python introduced.** Calling your own functions in a loop; `robot.pose()` (simulator only).

### Steps

1. **Predict.** "Drive a 1 m square with your toolbox: four times `forward(1.0)` and `turn(90)`. Where does it end?"
   Interactive: `PredictPanel` wrapping `CodeLab` (world `square-floor`, `toolbox: ["forward", "turn"]`, pen on, read-only starter `for side in range(4): forward(1.0); turn(90)` written on four lines). Options: "Within 1 cm of the start mark" (correct); "About 5 cm off"; "About 20 cm off". The clean rover ends 7 mm from the mark. Text: "On a perfect rover, counting works."
2. **Predict: twenty rovers.** "Twenty rovers from the same box run your program. Each has its own tiny wheel difference (most within 1%) and a little slip. How far from the start does the worst one end?"
   Interactive: `PredictPanel` with `guess` (label "Worst miss", min 0, max 50, step 1, unit cm, `answer: "measured"`, tolerance 6), wrapping step 3's runner: the guess is compared with the worst miss the runner reports.
3. **Play.** "Release them."
   Interactive: `BatchRunner` with `layout="overlay"`, `count: 20`, `vary: { wheelBias: 0.005, wheelSlip: 0.02 }` (bias clipped to ±1%), program `{ lab: "square-closed" }` (the code lab from step 1), `show: { endpoints: true, spread: true }`, `seed: 7`. Readouts, with typical values for this setup: "Worst miss: 20 cm", "End points up to 33 cm apart", "Average miss: 8 cm". The author picks a seed whose worst miss is between 15 and 25 cm. Gate: ran.
4. **Name it.** When a wheel turns without the robot moving the matching distance, that is <Term>wheel slip</Term>. Your functions are open loop (2.1): they count turns and trust that the floor agreed.
5. **Code it: measure the miss.** "Measure how far your rover ends from where it started. `robot.pose()` gives the simulator's true (x, y, θ)."
   `Callout tone="warning"`: "`robot.pose()` is the simulator telling you the truth. A real robot cannot call it (on hardware it raises an error). Use it to measure, never to steer."
   Interactive: `CodeLab` task 1 (see Code), three realistic variants.
6. **Predict: where did the miss come from?** "On a rover whose right tyre is 1% larger, and with no slip, the square ends 22 cm off and its heading is 19° off. Where did most of that come from?"
   Interactive: `PredictPanel` wrapping `CodeLab` (variant with wheel bias 0.01, no slip, `recorder: ["wheels", "heading"]`). Options: (a) "The four straight sides" (correct) (b) "The four turns" — feedback: "Each turn is counted on the wheels and comes out within a degree. Watch the heading lane during the straight sides." (c) "Both equally" — feedback: "The heading lane shows where it changes." Run: the heading lane creeps up during every straight side. Explain: "While driving 'straight', the larger tyre turns the rover 4.1° for every metre. Four sides add 16°; the turns add about 2°. By the last side the rover is heading 14° off, and across and up (3.3) turns that into most of the 22 cm."
7. **Fix it.** "This program was meant to drive the square. Instead the rover drives straight into the wall. Fix it."
   Interactive: `CodeLab` task 2 (see Code). The learner indents `turn(90)` into the loop.
8. **Break it: the corridor.** "A corridor 4 m long and 0.8 m wide. Your rover, with its 1% larger right tyre, runs `forward(4)` down the middle."
   Interactive: `PredictPanel` wrapping `DriveRoom` (`scene="encoder-corridor"`, behaviour `{ type: "python", code: "from toolbox import forward\nforward(4)" }`, readouts encoders, trail on). Options: "Reaches the far end"; "Scrapes the left wall" (correct); "Scrapes the right wall". Run: contact with the left wall after 2.9 m; both encoders read the same count throughout. Text: "Both wheels counted the same, tick for tick. The walls were right there, and the rover never looked at them. Chapter 4 gives it eyes, and shows what they get wrong."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `counting-turns`).
11. **Recall question 3** (brings back `servos`).

### Code

**Task 1 (step 5): measure the miss.**
"Store how far the rover ended from where it started, in metres, in a variable called `miss`, and print it in centimetres."

World `square-floor`: a 3 × 3 m room, walled. Start (−0.5, −0.5, 0). A start mark (goal "start", radius 0.05) at (−0.5, −0.5). Pen on. `toolbox: ["forward", "turn"]`. Variants: three realistic rovers, seeds 1 to 3, each with its own wheel bias (+0.6%, −0.3%, +0.9%) and 2% slip.

Starter:

```python
from toolbox import forward, turn

x0, y0, theta0 = robot.pose()    # where the rover starts (simulator only)

for side in range(4):
    forward(1.0)
    turn(90)

x, y, theta = robot.pose()
miss = ___                       # distance from (x0, y0) to (x, y), in metres
print(round(miss * 100, 1), "cm")
```

Reference solution: `miss = ((x - x0) ** 2 + (y - y0) ** 2) ** 0.5`.

- **Pass criteria.** In each variant: `expr` check `abs(miss - ((x - x0) ** 2 + (y - y0) ** 2) ** 0.5) < 0.005` (label "`miss` is the distance from the start"); a `console` check that a line was printed; finishes within 40 s.
- **Hints.** (1) "The rover moved `x - x0` across and `y - y0` up. How do you combine two sides of a right triangle into the long side?" (2) "Pythagoras: the long side is the square root of (across² + up²). In Python, `** 2` squares and `** 0.5` takes a square root." (3) "`miss = ((x - x0) ** 2 + (y - y0) ** 2) ** 0.5`"
- **Likely wrong programs.** `miss = (x - x0) + (y - y0)`: can be negative or too big; the check says "`miss` was −0.04 m, but the rover ended 0.11 m from its start." Using `x` and `y` alone (forgetting the start): `miss` is about 0.7 m because the start is not at the origin; the check says so.

**Task 2 (step 7): fix the square.**
"This program drives straight into the wall. Make it drive the square."

World `square-floor`, clean rover (no bias, no slip). `toolbox: ["forward", "turn"]`.

Starter (broken):

```python
from toolbox import forward, turn

for side in range(4):
    forward(1.0)
turn(90)
```

Reference solution: `turn(90)` indented under the `for` line.

- **Pass criteria.** `trail-near` with the outline (−0.5, −0.5), (0.5, −0.5), (0.5, 0.5), (−0.5, 0.5), `closed: true`, tolerance 0.05 m; `no-collisions`; finishes within 40 s.
- **Hints.** (1) "Which lines repeat four times? Only the indented ones." (2) "Each side needs a drive and a turn, so both lines belong inside the loop." (3) "Indent `turn(90)` by four spaces, to line up with `forward(1.0)`."
- **What the learner sees when it is wrong.** The rover tries to drive 4 m in a line, hits the wall after 1.9 m with a red contact badge, then turns once.

### Questions

1. (This lesson) "At the start of a 2 m straight side, the rover's heading is 5° off. Roughly how far from the intended corner does it end, sideways?" `NumericAnswer` answer 0.17, unit m, tolerance 0.01. Explain: "2 × sin 5° = 2 × 0.087 = 0.17 m."
2. (Brings back `counting-turns`) "How many ticks does each wheel count in `forward(0.5)`?" `NumericAnswer` answer 868, unit ticks, tolerance 5. Explain: "0.5 ÷ 0.000576 = 868."
3. (Brings back `servos`) "The servo held its angle because it measured it. What would the rover need to measure to hold a straight line?"
   - "Its heading, from a gyro" (correct)
   - "Its wheel ticks" — feedback: "It already counts those, and both wheels read the same while it curves."
   - "Its battery voltage" — feedback: "That changes its speed, not its direction."
   Explain: "Feedback needs a measurement of the thing you want to hold. Chapter 5 adds a gyro and holds the heading."

### Recap

- On a perfect rover, counted moves close a square to within a centimetre.
- On real rovers, tiny tyre differences and slip turn the heading on every straight side, and heading errors become position errors.
- Twenty slightly different rovers running the same open-loop program end up to 20 cm apart from their start.
- Counting is not looking: a rover that never checks the world drifts into it.

### Media

- None beyond the interactives.

### Optional hardware

For robots with encoders (tier 2). Mark a start point and the rover's heading with tape (an "L" of tape under its nose). Drive your encoder square four times in a row without touching the robot, marking where it stops each time. Measure each mark's distance from the start. Compare with the spread of the twenty simulated rovers. Most kits miss by 5 to 30 cm, and more on carpet than on a hard floor.

---

## 3.6 `draw-a-shape`: Project: draw a shape

- **Kind** project. **Minutes** 30. **Hardware** yes.
- **Summary** Program the rover to trace a shape of your choice, within a measured tolerance.
- **Objective.** The learner can plan a closed shape as corners, turn it into side lengths and turn angles (turn = 180° − inside angle), drive it with their toolbox functions within 0.10 m of the outline, and explain the misses of a realistic rover from the flight record.
- **Prerequisites.** `square`, `whose-left`, `strong-or-fast`.
- **Python introduced.** A list of pairs, and `for metres, degrees in sides:` (unpacking in a loop).

### Steps

1. **The brief.** "Draw something with the rover. Choose 3 to 8 corners, each side at least 0.3 m long, all inside a 2.4 m square. The rover starts at your first corner, facing along x, and must end where it started."
   Interactive: a gallery of four example outlines drawn with the stage kit (a triangle, a house, an arrow, a five-pointed star), each with its corners listed. No gate.
2. **Predict: the corner turn.** "Each inside corner of an equilateral triangle is 60°. How far must the rover turn at each corner?"
   Interactive: `PredictPanel` wrapping `DriveRoom` (`scene="drawing-floor"`, behaviour `{ type: "python", code: "from toolbox import forward, turn\nfor i in range(3):\n    forward(0.8)\n    turn(120)" }`, trail on). Options: "60°" — misconception: the turn is the inside angle; feedback: "Turning 60° each time draws half a hexagon. The rover turns through the outside angle." "120°" (correct). "180°" — feedback: "That would send it straight back the way it came." Explain: "The turn is 180° minus the inside angle. Three turns of 120° add up to 360°: every closed shape turns the rover once round in total."
3. **Plan.** "Plan your shape."
   Interactive: `ShapePlanner` (lesson-local): a 2.4 × 2.4 m grid with 0.1 m snapping. The first corner is fixed at (0, 0) and the second must lie on the x axis (so the first side runs straight ahead). The learner taps corners. The planner lists each side's length (m, 2 decimals) and each corner's inside angle (degrees, 1 decimal), and warns about sides under 0.3 m, more than 8 corners, or corners outside the square. It does not show turn angles: computing them is the learner's job, with the rule from step 2 (a corner whose inside angle is more than 180° needs a right turn, which is negative). Gate: a valid plan of 3 to 8 corners. A "Copy as Python" button puts the `corners` list on the clipboard.
4. **Build it.** "Write your `sides` list, run it, and adjust until the line lies on your outline."
   Interactive: `CodeLab` (see Code): the pen line drawn over your outline (dashed violet). Pass: the clean rover's line stays within 0.10 m of the outline everywhere and ends within 0.10 m of its start.
5. **Stretch: a real rover.** "Switch to 'Realistic rover' to run your program on five rovers with tiny tyre differences and slip. You do not have to pass this."
   Interactive: a switch in the code lab that runs five realistic variants (seeds 1 to 5) and shows each one's worst distance from the outline. With 1 m sides the worst is typically 10 to 25 cm.
6. **Explain a moment.** "Pick one moment in one run, give its time, and explain why your robot did what it did."
   Interactive: `ExplainMoment` attached to the code lab: the learner scrubs the recorder to a moment, taps "Use this moment", and writes two or three sentences (at least 15 words). Gate: written. After saving, an example answer appears: "At 14.2 s the realistic rover finished its second turn facing about 4° to the left of my outline. Its right tyre is a little larger, so on each straight side it curved left, and the turn added to that."
7. **Share it.** "Copy a replay link to send your drawing to someone." The code lab's replay link (C11). No gate.
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `square`).
10. **Recall question 3** (brings back `strong-or-fast`).

### Code

**Task (step 4): draw your shape.**

World `drawing-floor`: a 3 × 3 m room, walled, no obstacles. Start (−1.2, −1.2, 0). Pen on. Your corners are measured from the start, in the start's frame (x along the rover's first heading, y to its left), so (0, 0) is where the rover starts and the 2.4 m square of allowed corners runs to (2.4, 2.4). `toolbox: ["forward", "turn"]`. Clean rover (no bias, no slip) for the pass; the stretch switch adds five realistic variants.

Starter:

```python
from toolbox import forward, turn

# Corners of your shape in metres, in the order the rover visits them.
# The rover starts at the first corner, facing along x.
corners = [(0, 0), (1.0, 0), (1.0, 1.0), (0, 1.0)]

# For each side: how far to drive, then how far to turn at its end.
# Turn = 180 - inside angle. Left is positive, right is negative.
sides = [(1.0, 90), (1.0, 90), (1.0, 90), (1.0, 90)]

for metres, degrees in sides:
    forward(metres)
    turn(degrees)
```

Reference solution (a house, five corners):

```python
from toolbox import forward, turn

corners = [(0, 0), (1.2, 0), (1.2, 1.0), (0.6, 1.6), (0, 1.0)]
sides = [(1.2, 90), (1.0, 45), (0.85, 90), (0.85, 45), (1.0, 90)]

for metres, degrees in sides:
    forward(metres)
    turn(degrees)
```

(The roof sides are 0.6 × 1.414 = 0.85 m. The inside angles are 90°, 135°, 90°, 135°, 90°, so the turns are 90°, 45°, 90°, 45°, 90°, which add up to 360°.)

- **Pass criteria.** Clean rover, one run: `trail-near` with `shape: { variable: "corners" }`, `closed: true`, tolerance 0.10 m; `no-collisions`; finishes within 120 s. Rule checks (`expr`, each with a plain message): 3 to 8 corners ("Your shape has 9 corners; the limit is 8."); the first corner is (0, 0) ("Your first corner must be (0, 0), where the rover starts."); every side at least 0.3 m ("The side from corner 3 to corner 4 is 0.22 m; make it at least 0.3 m."); every corner within the 2.4 m square. The reference house passes with its line within 1 cm of the outline. Stretch (shown, not required): the same checks on five realistic variants.
- **Hints.** (1) "For each corner, the planner gives the inside angle. The rover turns 180° minus that. Does your list of turns add up to 360°?" (2) "Side lengths for slanted sides come from across and up: a side that goes 0.6 across and 0.6 up is (0.6² + 0.6²) ** 0.5 = 0.85 m long." (3) "If the line peels away at one corner, that corner's turn is wrong. If the whole shape is rotated, the first turns are wrong. Run it and look at where the line first leaves the outline."
- **Likely wrong programs and what the learner sees.**
  - Inside angles used as turns: the line leaves the outline at the second corner; the check reports "Your line is 0.62 m from your outline at 6.1 s."
  - A concave corner turned left instead of right (for example an arrow's notch): the line swings outside the shape at that corner.
  - `sides` that do not match `corners` (a side length typed wrong): the line misses the outline along that side, and ends away from the start ("Ended 0.31 m from where it started.").
  - Turns that add to less than 360° on a closed shape: the last side heads off at an angle.

### Questions

1. (This lesson) "A regular hexagon's inside angles are 120°. How far does the rover turn at each corner?" `NumericAnswer` answer 60, unit degrees, tolerance 0.5. Explain: "180 − 120 = 60. Six turns of 60° make 360°."
2. (Brings back `square`) "Your shape has 1.2 m sides. On a rover whose right tyre is 1% larger, the heading creeps 4.1° for every metre. About how many degrees off is it after two sides?" `NumericAnswer` answer 9.8, unit degrees, tolerance 0.5. Explain: "2 × 1.2 m × 4.1° per metre = 9.8°."
3. (Brings back `strong-or-fast`) "To make the rover spin faster you could gear its motors for more speed. What would you give up?"
   - "Strength: it could stall on carpet or a ramp" (correct)
   - "Nothing: the right gears add power" — feedback: "Gears trade speed for strength. Power stays the same at best (2.3)."
   - "Encoder accuracy" — feedback: "The encoders still count wheel turns. The trade is torque."

### Recap

- A closed shape turns the rover once round in total; each turn is 180° minus the inside angle.
- Your toolbox functions draw a shape within centimetres on a perfect rover.
- On realistic rovers the same program misses by more, for reasons you can now name and measure.

### Media

- None beyond the interactives.

### Optional hardware

For robots with encoders (tier 2). Mark each of your corners on the floor with a small piece of tape, using a tape measure from the start mark. Put the robot on the first corner, facing along the first side, and run your program. Mark where the robot actually turns at each corner (a pencil dot beside a wheel works). Measure how far each actual corner is from its tape. Expect the first corner within a couple of centimetres and the misses to grow corner by corner, as in the simulator's realistic runs.
