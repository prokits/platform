# Chapter 5: Feedback

Chapter slug `feedback`. Eight items (three lessons, four labs, one project), 130 minutes.

## Arc

- **Opening failure.** The last step of 4.5, run again with the learner's own `stop_distance()`: the rover stops 0.31 m from a box, the box is pushed toward it, and it is touched at about 6 s. The program stopped once and finished. Holding a distance means measuring and correcting for as long as the job lasts.
- **Through-line.** A controller turns "how far off am I?" into a command, again and again. The learner first does it by hand, then with a rule that only knows "too far or too close" (on-off), which holds but shakes. Making the push grow with the error (P) is smooth, and the same few lines hold a distance, a heading and a line. Every gain is a trade: too small is slow or too weak to follow, too big shakes. Two more terms fix what P cannot: D watches how fast the error is shrinking and brakes before arrival; I adds up the error that is left over and removes it. Tuning is a search with a method, not a guess.
- **True at the end.** (1) On-off control holds the 0.30 m gap within about 3 cm either side but reverses about 8 times a second. (2) P parking with a gain of about 4 /s settles in 2 s; above about 10 /s the wheels shake with the sensor's noise. (3) Heading hold with the gyro cuts the doorway drift from 32 cm to about 1 cm; P always leaves a small heading error, the mismatch ÷ the gain. (4) A line follower needs enough gain to turn as tightly as the track at its speed: a gain of 1 loses the 0.3 m curve at full speed, 3 holds it. (5) On the lift, P alone overshoots to 12 cm on the way to 10 cm; a D term of 0.25 V per cm/s brings it in at 10.1 cm in under 1 s. (6) With the package on, P leaves a sag of load ÷ gain (1.5 V ÷ 1.5 V/cm = 1 cm); the I term removes it; adding up error while the motor is already flat out (windup) throws the package to 12 cm. (7) On the cargo rover, PD laps the test loop in about 11.3 s where the best P lap is about 12.6 s; the good gains form a broad valley, and a method reaches it in about five tests. (8) Gains belong to a robot and its load: on the same robot they carry over to new tracks, but the cargo rover's best gains make the empty rover chatter and crawl.
- **Misconceptions defused.** "A robot that stops in the right place is controlled" (5.1: the moving box). "More gain is always better" (5.2, 5.3: shaking and a leftover error that never quite goes). "If it overshoots, turn the gain down" (5.5: braking, not weakness, is the fix). "Leftover error means the gain is too small" (5.6: it is a constant load, and only adding up the error removes it). "Tuning is trying random numbers" (5.7: a method finds a good pair in under ten runs). "Good gains are good on any robot" (5.7: the crate comes off and the best loaded gains crawl).
- **Scope fences.** No transfer functions, poles, Laplace transforms or Ziegler–Nichols tables (5.7's method is a plain recipe, and a `Reveal` may name Ziegler and Nichols as people who wrote down a similar one). No model of the gyro's drift (7.2). No cascaded or feed-forward control. Units are always shown on gains ("0.25 m/s for each metre of error").
- **Failure that leads on.** The last step of 5.8: the race winner meets a box sitting on the tape. It does one thing well, follow the line, so it drives into the box and pushes, bumper pressed, wheels turning, going nowhere. It needs to decide to do something else.

## Shared setup for this chapter

- **The rover.** As chapter 4 (20 range readings a second, noise 0.01 m), plus a gyro (`robot.heading()`, starting at 0 when the program starts, no drift in this chapter; api-requests.md A6) from 5.3 and four line sensors (`robot.line()`, left to right, 1 bright floor, 0 dark tape) from 5.4. Labs use `robot.line()[0]` and `[-1]`, the outer pair, so the same code runs on a two-sensor kit (A7).
- **The cargo rover** (5.7, 5.8): the same rover carrying a full crate: motor lag 0.3 s speeding up and 0.1 s braking, and 0.04 m/s lost from each wheel, as the package (widgets.md S2, `cargo` preset). It is the "heavier rover" of 5.7.
- **Tape.** Lines are 4 cm wide; the outer sensors are 3 cm either side of the centre and 7.5 cm ahead of the wheels. The steering signal `line[-1] - line[0]` is 0 within 4 mm of the centre, rises to 1 at 16 mm, stays at 1 to about 44 mm, and falls back to 0 past 56 mm, where both outer sensors see floor and the line is lost (`LineSensorZoom`).
- **The lift** (5.5, 5.6): the package lift from chapter 2 as a motor lab: a motor turning a 2 cm spool (height in cm = `motor.angle()` × 2), up to 6 V (`motor.MAX_INPUT`), speed settling at 2.2 rad/s per volt with a lag of 0.25 s. Empty in 5.5; in 5.6 the package pulls down all the time with a load worth 1.5 V. Target 10 cm (5 rad). Gains are in volts per centimetre.
- **Error.** As in 2.4, the error is the setpoint minus the measurement, except where a lesson says otherwise and why: in 5.2 the error is `robot.range() - 0.30`, written the other way round so that a positive error needs a positive (forward) command. Every lesson picks the sign so that a positive error needs a positive command, and says so.
- **Numbers used all chapter.** Parking (`dock-wall`, start 1.31 m from the wall): P with a gain of 2 /s settles within 2 cm by 2.5 s, 4 /s by 2.0 s; at 20 /s the wheel speed jitters by about 0.1 m/s. On-off: the gap swings between about 0.27 and 0.34 m, reversing 7 to 9 times a second. Heading hold at 0.25 m/s over 3 m: drift 32 cm with no control, 9 cm at a gain of 0.5, 2.6 cm at 2, 1.1 cm at 5. Line (test loop, 4.69 m): P at 0.25 m/s laps in 18.7 s with any gain from 1 to 12; at 0.5 m/s a gain of 1 leaves the line on the first curve and 3 laps in 10.3 s. Lift: see 5.5 and 5.6. Cargo rover at 0.5 m/s on the test loop: P weaves (best lap 12.6 s); PD from the valley laps in 11.3 to 11.5 s. Practice tracks: `race-a` 7.08 m, par 17.7 s; `race-b` 7.76 m, par 20.3 s. Par is the reference PD's first lap × 1.05.
- **Widgets.** `DriveRoom`, `PredictPanel`, `CodeLab`, `GainSweep`, `GainMap`, `LineSensorZoom`, `FlightRecorder`, `BatchRunner`, `ExplainMoment`, `FilterScope` (widgets.md). Lesson-local: none. New in this chapter: `DriveRoom`'s throttle, gap trace, `held` gate and `hold-distance` behaviour; `GainSweep`'s `show` and `rover` props; `GainMap`'s value-list axes and cargo rover; code-lab requests C16 (a spread statistic and the true range signal), C17 (a run log), per-variant checks (C3) and lap limits set by each track's par (C8).
- **Worlds** (widgets.md section 6): `moving-box`, `pushed-box`, `dock-wall`, `doorway`, `test-loop`, `race-a`, `race-b`, the track generator (S16), `box-on-line`, and the motor scenes `lift-empty` and `lift-package`.

---

## 5.1 `you-are-the-controller`: You are the controller

- **Kind** lesson. **Minutes** 13. **Hardware** no.
- **Summary** Keep the rover a set distance behind a moving box by hand, then let a simple rule try.
- **Objective.** The learner can describe what they did while holding a distance by hand as measure, compare, push, repeat; identify that as a controller; predict and explain the shaking of on-off control; and say why a faster loop shrinks the shake but does not remove it.
- **Prerequisites.** `too-late`, `sense-think-act`.
- **Python introduced.** None (no code in this lesson).

### Steps

1. **Watch it fail.** "Your program from 4.5 stops 0.30 m from a box. Then someone pushes the box."
   Interactive: read-only `CodeLab` (`scene="moving-box"`, the learner's 4.5 program from the toolbox with `approach(0.25)`, `autoRun`, `recorder: ["wheels", "range"]`, `maxTime: 10`). The rover stops at about 3 s; the box arrives at about 6 s and shoves it back; the range lane falls to 0 while the wheel lane stays flat at zero. The strip's status reads "Contact".
2. **Play: you are the controller.** "Hold the rover 0.30 m behind the box. The box will be pushed toward you and pulled away. Keep the gap inside the green band for 10 seconds in total."
   Interactive: `DriveRoom` (`scene="pushed-box"`, `control: "jog"`, `jog: "throttle"`, `readouts: ["range"]`, `trace: { signal: "range", setpoint: 0.30, band: 0.05 }`, `gate: { type: "held", target: 0.30, within: 0.05, seconds: 10 }`, `badge: "Held for 10 s"`). The throttle is one vertical slider (full forward at the top, full reverse at the bottom, a detent at zero); on a laptop the up and down arrow keys move it. Under the stage, a live trace of the gap with the 0.30 m line and the green band. The box script repeats every 14 s, so the learner sees each move twice.
3. **What were you doing?** "Think back over your run."
   Interactive: `Quiz` "When the gap was much bigger than 0.30 m, what did you do?" Options: (a) "Pushed the throttle hard forward" (correct); (b) "Nudged it forward a little" — feedback: "Most people push hard when far away and ease off as the gap closes. Check your trace: the steepest parts are where the gap was largest."; (c) "Waited for the box to come back" — feedback: "Sometimes that works, if the box is coming your way. When it moves away, waiting loses it." Explain: "You measured the gap, compared it with 0.30 m, and pushed in the direction that made it better, harder when it was further off. Then you did it again, many times a second."
4. **Name it.** The part of a robot's program that computes a command from a measurement and a setpoint is its <Term>controller</Term>. For the last ten seconds, you were one. The loop from 1.1 had a controller too: "turn when the gap is under 0.35 m" is a controller with one rule.
5. **Predict: a rule takes over.** "Now a rule drives instead: full forward when the gap is over 0.30 m, full reverse when it is under. Nothing in between."
   Interactive: `PredictPanel` wrapping `DriveRoom` (`scene="pushed-box"`, `control: "auto"`, `behaviour: { type: "hold-distance", law: "on-off", target: 0.30, speed: 0.5 }`, `trace` as step 2, `readouts: ["range"]`, a recorder strip with the wheel commands, `duration: 14`). Options: (a) "It holds the gap smoothly" — feedback: "Look at the wheel lane: it can only be full forward or full reverse." (b) "It holds the gap, but jerks back and forth all the time" (correct) (c) "It crashes into the box" — feedback: "It reverses every time the gap drops under 0.30 m, so it never gets close enough to touch." Explain: "Each time the gap crosses 0.30 m the rule flips the wheels from full one way to full the other. It cannot stop exactly on the line, so it crosses it, flips, crosses back, about 8 times a second. The gap swings between about 0.27 and 0.34 m."
6. **Name it.** Control that is always full one way or full the other, depending on which side of the setpoint you are, is <Term>on-off control</Term>. A thermostat works this way, and that is fine for a room, which warms slowly. A rover reverses in a hundredth of a second, so it shakes.
7. **Play: can a faster loop fix it?** "Change how often the rule looks, and how fast it drives."
   Interactive: `DriveRoom` as step 5 without the prediction, `sliders: { loopRate: [5, 50], speed: [0.1, 0.5] }`, readouts `["range", "reversals"]` (reversals per second, counted over the last 3 s). Gate: both sliders moved. Surprise: a faster loop shrinks the swing a little but makes it reverse more often, never less; a lower speed shrinks the swing and makes the rover slow to follow the box. The sensor only gives 20 new readings a second, so above 20 checks a second nothing more changes.
8. **Compare.** "Your run and the rule's run, on the same box."
   Interactive: `FlightRecorder` (`mode: "full"`, two recordings overlaid: the learner's run from step 2 and the rule's from step 5, lanes `["range", "wheels"]`). Text under it: "You eased off as the gap closed. The rule cannot: it only knows 'too far' or 'too close'. A controller that pushes harder the further off it is, and gently when it is nearly right, would hold the gap without shaking. That is the next lesson."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `too-late`).
11. **Recall question 3** (brings back `sense-think-act`).

### Questions

1. (This lesson) "An on-off heater switches fully on below 20 °C and fully off above it. The room's temperature changes slowly. What happens?"
   - "The temperature wobbles a little around 20 °C as the heater clicks on and off" (correct)
   - "The temperature sits exactly at 20 °C" — feedback: "It can only be fully on or fully off, so it always crosses 20 °C a little before switching."
   - "The room gets hotter and hotter" — feedback: "Above 20 °C the heater is off, so the room cools back down."
   Explain: "On-off control works well when the thing being controlled changes slowly. A room takes minutes; the rover takes a hundredth of a second, so it shakes instead of wobbling gently."
2. (Brings back `too-late`) "The on-off rule reverses only after the gap has crossed 0.30 m. Which part of 4.5's reaction time explains why it always goes past the line?"
   - "The time to get a new reading and for the loop to check it" (correct)
   - "The motors' braking time alone" — feedback: "Braking takes 0.01 s. Most of the delay is waiting for a reading and for the loop."
   - "The median filter's lag" — feedback: "This rule uses each raw reading, with no median. The waiting is still there."
3. (Brings back `sense-think-act`) "In the on-off rule, which part is the Think box?"
   - "Comparing the gap with 0.30 m and picking full forward or full reverse" (correct)
   - "The distance sensor" — feedback: "That is Sense."
   - "The two wheels" — feedback: "That is Act."

### Recap

- A controller turns a measurement and a setpoint into a command, over and over.
- On-off control holds but shakes: it always crosses the setpoint before it reverses.
- You eased off as you got close. The next lesson writes that down.

### Media

- None beyond the interactives.

---

## 5.2 `proportional`: Push harder when further away

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Make the command grow with the error, and find the gain that is quick without shaking.
- **Objective.** The learner can compute a proportional command (gain × error, with units), choose the sign of the error so the push goes the right way, describe what too small and too large a gain do (slow and stopping short with a load; shaking and overshoot), and write a P controller that parks within 2 cm of 0.30 m.
- **Prerequisites.** `you-are-the-controller`, `servos` (error and the sign of the push), `smoothing`.
- **Python introduced.** None new: `while True:` (1.5) and `robot.drive(v, w)` (3.1) carry the controller.

### Steps

1. **Watch it fail.** "The on-off rule from 5.1, parking at a wall this time." Interactive: read-only `CodeLab` (`scene="dock-wall"`, the on-off rule in Python, `autoRun`, `recorder: ["wheels", "range"]`, `maxTime: 6`). It reaches the wall fast and then buzzes: the wheel lane flips between full forward and full reverse about 8 times a second.
2. **Predict.** "A new rule: speed = 2 × (gap − 0.30). The gap is 0.50 m. How fast does the rover drive?"
   Interactive: `NumericAnswer` answer 0.4, unit m/s, tolerance 0.005. Explain: "The gap is 0.20 m too big. 2 × 0.20 = 0.4 m/s. At 0.35 m it would be 0.1 m/s; at 0.30 m, zero. The push shrinks as the error shrinks."
3. **Play.** "Try gains from very small to very large. Each run is kept as a faint ghost so you can compare."
   Interactive: `GainSweep` (`plant: "park"`, `gains: { kp: [0.5, 30] }`, `log: true`, `initial: { kp: 1 }`, `spec: { settle: 3, band: 0.02 }`, `ghosts: 5`, `view: "both"`, `gate: { type: "tried", count: 4 }`). Readouts: settling time, the closest the rover got, and the wheel shake (the spread of the wheel speed once parked). Surprise: at 0.5 /s it creeps in and is still 6 cm out after 6 s; from about 2 to 8 /s it parks in 2 to 2.5 s; at 20 /s it goes 2 to 3 cm past 0.30 m and its wheels buzz back and forth.
4. **Name it.** A command that grows in proportion to the error is <Term>proportional control</Term>, P for short. The number that multiplies the error is the <Term>gain</Term>: here, metres per second of speed for each metre of error, written /s. Going past the setpoint before settling is <Term>overshoot</Term>.
   `Callout tone="math"`: "command = $k_p \times e$. With $k_p$ = 4 /s and $e$ = 0.25 m, the command is 1.0 m/s, more than the rover can do, so it drives at its 0.5 m/s top speed until the error is under 0.125 m."
5. **Why does a big gain shake?** "Every reading wobbles by about 1 cm (4.2). Watch what the gain does to that wobble."
   Interactive: `FilterScope` (`signal: "still"`, a second trace showing gain × reading error, `sliders: ["noise"]`, a gain slider 1 to 30). Text: "A 1 cm wobble in the reading becomes a 0.04 m/s wobble in the speed at a gain of 4, and 0.3 m/s at 30. The wheels chase the noise." Gate: gain slider moved.
6. **Which way is positive?** "In 2.4 the error was the setpoint minus the measurement, so a positive error needed a positive voltage. Here the measurement is the gap, and driving forward makes the gap smaller."
   Interactive: `Quiz` "The gap is 0.50 m. We want a forward (positive) speed. Which error makes `speed = KP * error` drive forward?" Options: (a) "`error = 0.30 - robot.range()`" — feedback: "That gives −0.20, so the rover backs away from the wall." (b) "`error = robot.range() - 0.30`" (correct) Explain: "Choose the sign so that a positive error needs a positive command. Here that means gap minus setpoint: how much further away than you want to be."
7. **Code it.** "Write the P controller and choose a gain that parks quickly, with or without the package, and keeps up with a box that moves."
   Interactive: `CodeLab` (see Code), three variants.
8. **Break it: the sign.** "Swap the error to `0.30 - robot.range()` and run the empty variant."
   Interactive: `PredictPanel` wrapping the lab with the swapped line. Options: "It parks the same"; "It drives backwards into the back wall" (correct); "It does not move". Run: it reverses at full speed and presses against the back wall, bumper on. Explain: "A controller with the wrong sign pushes the error bigger, not smaller. It is the fastest way to tell: if your robot runs away from where it should go, flip the sign."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `you-are-the-controller`).
11. **Recall question 3** (brings back `smoothing`).
12. **Optional hardware** (callout; see below).

### Code

World `dock-wall` (widgets.md section 6; the wall's face starts 1.31 m from the rover's front). Range noise 0.01 m, 20 readings a second. `recorder: ["wheels", "range"]`. `log: ["KP"]` (C17), so each run's gain and result are listed.

Variants (C3, with per-variant checks):

- "Empty": checks `settles` on signal `range-true` (C16), target 0.30, tolerance 0.02, by 3 s; `trace` on signal `speed`, stat `std`, `after: 3`, max 0.05 (label "Wheels calm once parked"); `no-collisions`. `maxTime: 6`.
- "Package on": as "Empty", with `payload: true`.
- "Box that moves": `scene="moving-box"`, `maxTime: 12`; checks `no-collisions` and `trace` on `range-true`, stat `final`, `near: 0.30`, `tolerance: 0.05` (label "Back at 0.30 m when the box stops").

Starter:

```python
KP = ___      # gain: m/s of speed for each metre of error

while True:
    error = robot.range() - 0.30     # how much further away than 0.30 m
    robot.drive(KP * error, 0)
    plot("error", error)
    sleep(0.05)
```

Reference solution: `KP = 4`.

- **Pass criteria.** All three variants pass with any gain from about 3 to 8 /s. The reference settles by 2.0 s empty and 2.3 s loaded, with a wheel-speed spread of about 0.03 m/s, and trails the moving box by about 4 cm (0.15 m/s ÷ 4 /s) without touching it. At 2 /s the loaded variant fails the 3 s check (it settles at about 4.5 s); at 10 /s the "Wheels calm" check fails (spread about 0.06 m/s).
- **Hints.** (1) "Try a small gain, a large gain and one in between. Watch the settling time and the wheel lane." (2) "Too small: the package variant crawls in and stops short. Too large: the wheels buzz once parked. The window is a few units wide." (3) "`KP = 4`"
- **Likely wrong programs and what the learner sees.**
  - `KP = 50`: parks quickly, then the wheels shake; the "Wheels calm" check fails with "The wheel speed wobbled by about 0.3 m/s after parking. Your gain multiplies the sensor's noise."
  - `KP = 1`: the package variant is still about 4.5 cm out at 6 s (the loaded wheels do not turn below 0.04 m/s, so the rover stops when 1 × error < 0.04); the check says "Never got within 2 cm of 0.30 m." This is the first sight of leftover error (5.6).
  - `error = 0.30 - robot.range()`: drives backwards (step 8).
  - `robot.drive(KP * error)` with one argument: the lab's error "robot.drive(v, w): missing 1 required positional argument: 'w'", with the line marked.

### Questions

1. (This lesson) "A P controller has a gain of 3 /s. The gap is 0.42 m and the setpoint 0.30 m. What speed does it command?" `NumericAnswer` answer 0.36, unit m/s, tolerance 0.005. Explain: "3 × (0.42 − 0.30) = 0.36 m/s."
2. (Brings back `you-are-the-controller`) "Why does P control not shake the way on-off control does?"
   - "Near the setpoint its command is small, so crossing the setpoint only flips a small push" (correct)
   - "It checks the sensor more often" — feedback: "Both loops check 20 times a second."
   - "It ignores the sensor near the setpoint" — feedback: "It always uses the reading; near the setpoint the reading leads to a small command."
3. (Brings back `smoothing`) "To calm the shaking at a gain of 20, someone feeds the controller a median of the last 15 readings. What is the risk?"
   - "The median lags 0.35 s, so the controller acts on old gaps and can drive into the wall" (correct)
   - "None: smoother readings are always better" — feedback: "Smoother costs time (4.3). A controller acting 0.35 s late overshoots."
   - "The median makes the noise worse" — feedback: "It makes the noise smaller and the delay bigger."
   Explain: "Lowering the gain to about 4 calms the shaking with no added delay. Filtering is a trade, as in 4.3."

### Recap

- P control: command = gain × error. The push shrinks as you get close.
- Pick the error's sign so a positive error needs a positive command; the wrong sign drives away.
- Too small a gain is slow and stops short under load; too big shakes with the noise. Somewhere between is quick and calm.

### Media

- Video idea (later): a person easing a car up to a stop line, beside the rover's P controller doing the same, with the gap and the speed plotted under both.

### Optional hardware

Any robot with a distance sensor (tier 1). Run the lab on the robot facing a wall 1 m away, with gains of 1, 4 and 20. Measure where it ends and watch for shaking. Real sensors are noisier than the simulator's 1 cm, so the shaking usually starts at a lower gain. Compare the real trace with the simulated one in the recorder.

---

## 5.3 `drive-straight`: Driving straight at last

- **Kind** lab. **Minutes** 14. **Hardware** yes.
- **Summary** Use the gyro and a proportional controller to drive straight with mismatched motors.
- **Objective.** The learner can read the rover's heading from the gyro, write heading hold as P control on heading (turn rate = gain × (setpoint − heading)), predict the small heading error P leaves behind (the mismatch's turn rate ÷ the gain), and explain why heading hold keeps a direction but not a line.
- **Prerequisites.** `proportional`, `arcs`, `square`.
- **Python introduced.** None new.

### Steps

1. **Watch it fail.** "Chapter 2 ended with this run, and chapter 3 explained it: the right tyre covers 1% more ground. The encoders count the wheels, not the floor, so they cannot see it."
   Interactive: read-only `CodeLab` (`scene="doorway"`, `robot.wheels(0.5, 0.5)`, `sleep(13)`, `robot.stop()`, `autoRun`, `maxTime: 14`). The rover curves left and clips the door frame; the strip reads "Contact".
2. **Meet the gyro.** "This rover now has a gyro. Drive it about and watch the heading."
   Interactive: `DriveRoom` (`scene="doorway"`, `control: "jog"`, `readouts: ["heading", "speed"]`, `show: { trail: true }`, `gate: { type: "drove", metres: 1 }`). Turning left raises the heading; turning right lowers it; driving straight ahead, it creeps up by itself, about a degree a second. Text: "A <Term>gyro</Term> measures how fast the robot is turning. The rover adds that up, many times a second, to keep track of its heading: `robot.heading()`, in radians, counter-clockwise positive, 0 where the program started."
3. **Predict the creep.** "The rover drives at 0.25 m/s and the right wheel covers 1% more ground. How fast does its heading creep, in degrees per second?"
   Interactive: `NumericAnswer` answer 1.0, unit °/s, tolerance 0.1. Explain: "The right wheel does 0.2525 m/s, the left 0.25 m/s. Turn rate = difference ÷ wheel base = 0.0025 ÷ 0.14 = 0.018 rad/s, about 1° a second. After the 12 s it takes to reach the doorway, 12°."
4. **Name it.** Steering to keep the heading at a setpoint is <Term>heading hold</Term>. It is P control again, on a new measurement.
   `Callout tone="math"`: "turn rate = $k_p \times (\theta_{set} - \theta)$. The error is setpoint minus measurement, as in 2.4: if the rover has drifted left (heading too big), the error is negative and the turn rate is negative, a turn to the right. $k_p$ is in rad/s of turn for each radian of error, written /s."
5. **Play.** "Try gains, and knock the rover while it drives."
   Interactive: `GainSweep` (`plant: "heading"`, `gains: { kp: [0.1, 50] }`, `log: true`, `initial: { kp: 0.2 }`, `disturbance: "Knock it 20°"`, `ghosts: 5`, `gate: { type: "tried", count: 3 }`). Readouts: sideways drift at the doorway (cm), heading at the end (°). Typical: 17 cm at 0.2 /s, 9 cm at 0.5, 2.6 cm at 2, 1.1 cm at 5, 0.5 cm at 10. Surprise: after a knock, the rover turns back to its old heading but carries on along a new line, beside the old one.
6. **Numbers: the error that stays.** "With a gain of 2 /s, the rover settles with a small heading error that does not go away. How big?"
   Interactive: `NumericAnswer` answer 0.009, unit rad, tolerance 0.001. Explain: "To cancel the 0.018 rad/s creep, the controller must ask for 0.018 rad/s the other way. A gain of 2 only does that when the error is 0.018 ÷ 2 = 0.009 rad, half a degree. A bigger gain shrinks it; no gain makes it zero. Lesson 5.6 is about errors like this."
7. **Code it.** "Hold the starting heading all the way through the doorway."
   Interactive: `CodeLab` (see Code), three variants.
8. **Twist: knocked off course.** "The same program, but at 4 s something knocks the rover 20° to the left."
   Interactive: `PredictPanel` wrapping the lab's "Right tyre 1% large" variant with `knock: { t: 4, angle: 0.35 }` (S3) and the learner's gain. Options: (a) "It turns back and returns to its old path" — feedback: "It turns back to its old heading. Nothing in the program knows where the old path was." (b) "It turns back to its old heading, on a new path a little to the side" (correct) (c) "It keeps the new heading" — feedback: "Heading hold measures the 20° error and steers it away." Run: at a gain of 5 it ends about 2.5 cm to the side, parallel to the first path. Explain: "Heading hold keeps a direction, not a line. To get back onto a line, the rover needs to measure where the line is (the next lesson) or where it is in the room (chapter 7)."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `proportional`).
11. **Recall question 3** (brings back `square`).
12. **Optional hardware** (callout; see below).

### Code

World `doorway` (built: 5 × 2 m, a wall at x = 1.0 with a 0.5 m doorway, goal `through`, wheel bias 0.01). Start (−2.0, 0, 0); the doorway is 3 m ahead. View x −2.3 to 1.5. `log: ["KP"]`.

Starter:

```python
KP = ___      # rad/s of turn for each radian of heading error

while clock() < 16:
    error = 0 - robot.heading()      # setpoint: the heading at the start
    robot.drive(0.25, KP * error)
    sleep(0.05)
robot.stop()
```

Reference solution: `KP = 5`.

Variants: "Right tyre 1% large" (as built); "Left tyre 1% large" (`noise: { wheelBias: -0.01 }`); "Package on" (`payload: true`; at 0.21 m/s it needs about 15 s to get through).

- **Pass criteria.** In all three: `reach` goal "through"; `no-collisions`; `trace` on signal `y`, stat `abs-max`, max 0.03 (label "Never more than 3 cm off the centre line"). Any gain from about 2 /s passes; the reference stays within 1.1 cm. At 1 /s the rover drifts 4.9 cm and fails the last check; with no control (gain 0) it clips the frame.
- **Hints.** (1) "The error is already worked out for you. How hard should the rover turn for each radian of error?" (2) "Try 0.5, 2 and 10, and read the drift in each chip." (3) "`KP = 5`"
- **Likely wrong programs and what the learner sees.**
  - `error = robot.heading() - 0` (sign swapped): the rover steers into the drift and spins away from the doorway within a second; the note says "The rover turned the way it was already drifting. Check the sign of the error."
  - `robot.drive(KP * error, 0.25)` (arguments swapped): it spins on the spot at 0.25 rad/s and creeps forward and back; the lab's message names `robot.drive(v, w)`: "the first number is the forward speed, the second the turn rate".
  - `while clock() < 12:` kept from an earlier draft: the package variant stops about 0.5 m short of the doorway ("Did not reach Through"). The rover is slower with the package (2.1).

### Questions

1. (This lesson) "A rover with a 2% mismatch turns by itself at 0.036 rad/s. Heading hold has a gain of 3 /s. What heading error does it settle at?" `NumericAnswer` answer 0.012, unit rad, tolerance 0.001. Explain: "The controller must cancel 0.036 rad/s: 3 × error = 0.036, so the error is 0.012 rad, about 0.7°."
2. (Brings back `proportional`) "Doubling the gain halves that leftover error. Why not use a gain of 1,000?"
   - "The loop only checks 20 times a second; a huge gain over-corrects between checks and multiplies any noise in the gyro" (correct)
   - "The gyro cannot measure small errors" — feedback: "It can. The trouble is what a huge gain does with them between checks."
   - "The rover would drive more slowly" — feedback: "The forward speed is set separately. The gain only sets how hard it turns."
3. (Brings back `square`) "The 3.5 encoder square ended 22 cm from its start, mostly because each side bent a little. If each side used heading hold, what would change?"
   - "Each side would stay straight, so the corners would land much closer; small errors in the turns would remain" (correct)
   - "Nothing: the encoders already counted correctly" — feedback: "They counted the wheels correctly. The tyre difference bent each side, and a gyro sees the bend."
   - "It would close exactly" — feedback: "Turns still come out a little off, and a real gyro drifts slowly (7.2). Much better, not perfect."

### Recap

- A gyro measures turning; `robot.heading()` is it added up.
- Heading hold is P control on heading: turn rate = gain × (setpoint − heading). It cut the 32 cm drift to about 1 cm.
- P leaves a small leftover error: the disturbance ÷ the gain.
- Heading hold keeps a direction, not a line.

### Media

- MEMS gyroscope chip photo (CC BY-SA, Wikimedia Commons; author to choose a clear close-up of a small IMU board) as a `Figure` in step 2: "A gyro on a chip, a few millimetres across."

### Optional hardware

A robot with a gyro (tier 2, XRP). On a hard floor, mark a start and a target 3 m away with tape. Run `robot.wheels(0.5, 0.5)` for 12 s, then the heading-hold program, and measure how far each ends from the target. Real motors usually differ by more than 1%, so the open-loop run misses by more. If the rover zig-zags at your gain, the real gyro is noisier than the simulated one: lower the gain.

---

## 5.4 `follow-the-line`: Following a line

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Follow tape on the floor with one sensor, then two, then a proportional controller.
- **Objective.** The learner can say what a line sensor reads over floor, tape and the tape's edge; explain why one sensor can follow an edge but cannot tell which side it is on; follow a line with two sensors and on-off steering; write `line_error()` as the difference of the outer pair and steer with P; and work out the smallest gain that can hold a curve at a given speed.
- **Prerequisites.** `drive-straight`, `proportional`, `two-wires`.
- **Python introduced.** `elif`.

### Steps

1. **Hook.** "Warehouse robots often follow tape on the floor. In 1.3, two wires made a vehicle turn toward light. Wire two floor sensors the same way, and a rover turns toward dark tape."
   Interactive: `DriveRoom` (`scene="test-loop"`, `control: "auto"`, `behaviour: { type: "follow-line", speed: 0.2, gain: 2 }`, `show: { line: true, trail: true }`, `readouts: ["line"]`). It follows the loop; the floor-sensor dots light as they pass over tape.
2. **Play: what the sensors see.** "Drag the rover across the tape and turn it. Watch the four readings and the steering signal."
   Interactive: `LineSensorZoom` (`tapeWidth: 0.04`, `sensors: "outer"`, `showCurve: true`, `gate: { type: "visited", regions: ["dead", "slope", "flat", "lost"] }`). The curve shows the steering signal against sideways offset: flat at zero within 4 mm of the centre, rising to full by 16 mm, full to about 44 mm, back to zero past 56 mm. Surprise: far off the line, the signal says "centred". Both outer sensors see floor either way.
3. **Name it.** A downward-facing sensor that reads floor brightness is a <Term>line sensor</Term>: about 1 over bare floor, near 0 over dark tape, in between over the tape's edge. The rover has four, left to right in `robot.line()`. Labs use the outer two, `robot.line()[0]` and `robot.line()[-1]`, so the code also runs on kits with two.
4. **One sensor.** "This program uses only the leftmost sensor: on the tape, turn left; on the floor, turn right."
   Interactive: read-only `CodeLab` (`scene="test-loop"`, `autoRun`, `recorder: ["wheels", "line"]`), code:

   ```python
   while True:
       if robot.line()[0] < 0.5:     # leftmost sensor on the tape
           robot.drive(0.2, 1.0)     # turn left, off the tape
       else:
           robot.drive(0.2, -1.0)    # turn right, back toward it
       sleep(0.02)
   ```

   It wriggles along the tape's left edge; the wheel lane flips left, right, left without pause; a lap takes about 26.5 s, where driving the line exactly at 0.2 m/s would take 23.4 s.
   Then `PredictPanel` on the same lab, started 5 cm to the right of the tape: "What happens now?" Options: "It finds the tape and follows it"; "It turns away and circles" (correct); "It stops". Run: it circles to the right, never meeting the tape. Explain: "One sensor says 'tape' or 'floor'. It cannot say which side the floor is on."
5. **Code it: two sensors.** "Two sensors can tell which side the line has gone. `elif` adds a second test that runs only when the first one was false."
   Interactive: `CodeLab` task 1 (see Code), two variants (both directions round the loop).
6. **Numbers: one signal for steering.** "The left sensor reads 0.20 and the right reads 0.95. What is `line[-1] - line[0]`?"
   Interactive: `NumericAnswer` answer 0.75, tolerance 0.005. Explain: "0.95 − 0.20 = 0.75. The left sensor is darker, so the line is to the left, and a positive turn rate turns left. Right minus left is positive exactly when the rover should turn left: the sign does the deciding."
7. **Code it: P on the line.** "Write `line_error()` and steer with P. It goes into your toolbox."
   Interactive: `CodeLab` task 2 (see Code), `saves: ["line_error"]`.
8. **Break it: full speed.** "Change the speed to 0.5 m/s and `KP` to 1."
   Interactive: `PredictPanel` wrapping task 2 with those values. Options: "It follows, faster"; "It leaves the line on the first curve" (correct); "It wobbles but stays on". Run: it runs wide on the first curve and loses the tape at about 2 s. Then `NumericAnswer`: "At 0.5 m/s on a curve of radius 0.3 m, what turn rate does the rover need?" answer 1.67, unit rad/s, tolerance 0.02. Explain: "Turn rate = speed ÷ radius = 0.5 ÷ 0.3 = 1.67 rad/s. The steering signal tops out at 1, so with a gain of 1 the rover can turn at most 1 rad/s and runs wide. A gain of 3 gives room to spare: it laps in 10.3 s."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `drive-straight`).
11. **Recall question 3** (brings back `two-wires`).
12. **Optional hardware** (callout; see below).

### Code

World `test-loop`: 2.0 × 1.4 m, walled. A closed loop of 4 cm tape: a rounded rectangle 1.6 × 1.0 m with corners of radius 0.3 m (lap 4.69 m). Start on the middle of the bottom straight, (0, −0.5), heading along the tape; the start line is there. Line noise off. Variants: "Anticlockwise" (start heading 0) and "Clockwise" (start heading π), so the program must turn both ways. `recorder: ["wheels", "line"]`.

**Task 1 (step 5): two sensors.**

Starter:

```python
while True:
    s = robot.line()
    if s[0] < 0.5:              # left sensor on the tape: the line is to the left
        robot.drive(0.2, 2.0)   # turn left
    elif ___:
        robot.drive(0.2, -2.0)  # turn right
    else:
        robot.drive(0.2, 0)     # both on the floor: the tape is between them
    sleep(0.02)
```

Reference solution: the blank is `s[-1] < 0.5`.

- **Pass criteria.** In both variants: `laps` count 1, `maxLapTime` 30 (C8); `stays-on-line` (C8). The reference laps in about 24.5 s.
- **Hints.** (1) "The first test looks at the left sensor. What should the second test look at?" (2) "The right sensor is `s[-1]`. It is on the tape when its reading is low." (3) "`elif s[-1] < 0.5:`"
- **Likely wrong programs.** `s[-1] > 0.5`: true whenever the right sensor sees floor, which is nearly always, so it turns right and leaves the tape in the anticlockwise variant; the chip says "Left the line at 1.2 s." `s[0] < 0.5` copied again: it never turns right; the clockwise variant leaves the line on its first curve.

**Task 2 (step 7): P on the line.**

Starter:

```python
KP = 3          # rad/s of turn for a full-strength error of 1

def line_error():
    s = robot.line()
    return ___          # positive when the line is to the left

# Try it (each check run replaces the lines below with its own test):
while True:
    robot.drive(0.25, KP * line_error())
    sleep(0.02)
```

Reference solution: the blank is `s[-1] - s[0]`.

- **Pass criteria.** In both variants: `laps` count 1, `maxLapTime` 25; `stays-on-line`. The reference laps in 18.7 s, the fastest a lap at 0.25 m/s can be. Any gain from 1 to 12 passes at this speed; at 0.5 the rover loses the line on the first curve.
- **Hints.** (1) "Which sensor reads darker when the line is to the left?" (2) "The left one, `s[0]`, reads lower. So right minus left is positive when the line is to the left." (3) "`return s[-1] - s[0]`"
- **Likely wrong programs and what the learner sees.**
  - `return s[0] - s[-1]`: steers away from the line and loses it within a second; the note says "Your rover turned away from the darker side. Check the sign."
  - `return s[2] - s[1]` (the inner pair): follows at this speed, but loses the line sooner on a hard curve, and on a two-sensor robot `s[2]` does not exist. The lab's note: "Use the outer pair, `s[0]` and `s[-1]`, so it works on any number of sensors."
  - `return s[-1] - s[0]` with `KP = 0.5`: runs wide on the first curve and loses the line ("Left the line at 3.3 s").

### Questions

1. (This lesson) "The rover is centred on 4 cm tape. Its outer sensors are 3 cm either side of the centre. What do they read?"
   - "Both about 1: they are over bare floor" (correct)
   - "Both about 0: they are over the tape" — feedback: "The tape reaches 2 cm either side; the outer sensors are at 3 cm."
   - "One 0 and one 1" — feedback: "That happens when the rover is about 2 cm off to one side."
   Explain: "That is why the steering signal is zero in the middle, and also zero far off the line: the outer pair sees floor in both places. The signal only works within about 5 cm of the tape."
2. (Brings back `drive-straight`) "After a knock, heading hold drove on beside its old path. What does the line follower do after the same knock?"
   - "Steers back onto the tape, because it measures where the line is" (correct)
   - "The same as heading hold: carries on beside it" — feedback: "Heading hold measured a direction. The line follower measures the line's position, so it corrects the position."
   - "Stops" — feedback: "Nothing in the program stops it."
3. (Brings back `two-wires`) "Which 1.3 vehicle does the two-sensor line follower behave like?"
   - "2b, crossed wires: it turns toward what its sensors respond to" (correct)
   - "2a, straight wires: it turns away" — feedback: "2a turns away from the light. The line follower turns toward the dark tape."
   - "3a: it slows down near the line" — feedback: "Its speed stays the same; only its turning depends on the sensors."

### Recap

- Line sensors read floor brightness; dark tape reads low.
- One sensor follows an edge but cannot tell which side it is on. Two sensors can.
- `line_error()` = right − left: positive when the line is to the left. Steer with turn rate = gain × error. It is in your toolbox.
- The gain must allow the tightest turn the track needs at your speed: speed ÷ radius.

### Media

- Line-following robot photo (CC BY-SA, Wikimedia Commons; author to choose a hobby line follower on a taped track) beside step 1.

### Optional hardware

A robot with line sensors (tier 1: the Maqueen's two sensors are its `[0]` and `[-1]`; or tier 2). Make a loop of black tape on a light floor, using tape about as wide as your outer sensors are apart, with curves no tighter than 30 cm. Run task 1 and task 2 at 0.2 m/s, then raise the speed until the P follower leaves the line, and raise `KP` until it holds again. Real sensors read about 0.1 over tape and 0.9 over floor rather than 0 and 1, so the threshold 0.5 still works.

---

## 5.5 `the-d-term`: Braking before you arrive

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Add a term that watches how fast the error is shrinking, and calm the overshoot.
- **Objective.** The learner can explain overshoot as arriving with speed because of delay, compute a rate of change from two readings, add a D term that brakes before arrival, recognise too little D (overshoot) and too much (crawling in), and explain why D on a noisy sensor shakes.
- **Prerequisites.** `proportional`, `servos` (the motor lab and `motor.angle()`), `smoothing`.
- **Python introduced.** A variable that carries a value from one pass of the loop to the next (`prev`).

### Steps

1. **Watch it fail.** "The package lift from chapter 2, raising its empty platform to the 10 cm shelf with P control: 1.5 V for each centimetre below the mark."
   Interactive: read-only `CodeLab` (`kind="motor"`, `scene="lift-empty"`, the P program, `autoRun`, plot of height with a 10 cm line, `maxTime: 3`). The platform shoots up to 12 cm, drops back, and settles at 10 cm after about 1.8 s. Text: "With a package on it, the package would have hit the shelf above."
2. **Predict.** "Would a smaller gain fix it?"
   Interactive: `PredictPanel` wrapping `GainSweep` (`plant: "lift"`, `gains: { kp: [0.25, 5] }`, `initial: { kp: 1.5 }`, no D slider). Options: (a) "Yes: a gentler push arrives gently" — feedback: "Try 0.5: it still goes past, and takes longer to get there." (b) "Partly: less overshoot, but slower" (correct) (c) "No: a smaller gain overshoots more" — feedback: "Less push means less speed on arrival, so a little less overshoot." Run at 0.5 V/cm: it still peaks at 10.6 cm, and takes 2 s to settle. Explain: "The trouble is not that P pushes too hard. It is that P only pulls back once the platform is past the mark."
3. **Why it goes past.** "The lift's motor takes about a quarter of a second to change speed. When the error reaches zero, the platform is still rising fast, and P's push only reverses after it is past the mark."
   Interactive: `GainSweep` (`plant: "lift"`, `show: ["slope"]`, the kp = 1.5 run). The plot draws the error with a short line touching it at the scrubbed moment, labelled with its slope in cm/s. The learner scrubs: at 3 cm short the slope is about −22 cm/s; at the mark it is still −17 cm/s. Text: the time between a command and its effect is a <Term>delay</Term>. The lift's motor needs about a quarter of a second to get most of the way to a new speed. Every robot has delays: in its motors, its sensors and its loop.
4. **Play: add braking.** "Add a term that pushes against the slope: kd × the rate the error is changing. While the error shrinks fast, it brakes."
   Interactive: `GainSweep` (`plant: "lift"`, `gains: { kd: [0, 1] }`, `initial: { kp: 1.5, kd: 0 }`, `show: ["slope", "terms"]`, `spec: { overshoot: 3, settle: 1.3, band: 0.2 }`, `ghosts: 5`, `gate: { type: "met-spec" }`). The terms show P and D as two bars in volts. Surprise: a kd of 0.25 brings it in at 10.1 cm and settles in 0.9 s: calmer and faster. At 0.5 it creeps in, taking 1.7 s; at 1.0, 3 s.
5. **Name it.** A part of the command proportional to how fast the error is changing is the <Term>derivative term</Term>, D. Anything that calms oscillation is <Term>damping</Term>; D adds it.
   `Callout tone="math"`: "rate = (error now − error before) ÷ time between readings. command = $k_p e + k_d \times \text{rate}$. Rising toward the mark, the error shrinks, so the rate is negative and D subtracts: braking. $k_d$ here is in volts per (cm per second)."
6. **Numbers.**
   Interactive: `NumericAnswer` "The error was 3.0 cm; 0.02 s later it is 2.6 cm. With kd = 0.25 V per cm/s, what does the D term add?" answer −5, unit V, tolerance 0.05. Explain: "rate = (2.6 − 3.0) ÷ 0.02 = −20 cm/s. D = 0.25 × −20 = −5 V. P gives 1.5 × 2.6 = 3.9 V, so together −1.1 V: the motor is braking while the platform is still 2.6 cm short."
7. **Code it.** "Add the D term to the lift controller."
   Interactive: `CodeLab` (see Code).
8. **Break it: D on a noisy sensor.** "The lift's angle comes from an encoder and is clean. Try the same idea on the rover's parking controller from 5.2, where every distance reading wobbles by about 1 cm."
   Interactive: `GainSweep` (`plant: "park"`, `gains: { kd: [0, 1] }`, `initial: { kp: 4, kd: 0 }`, readouts including the wheel shake). Gate: kd moved to 0.5 or above. Surprise: at a kd of 0.5 the wheels shake harder than they did at a gain of 10 in 5.2, and at 1.0 almost as hard as at 20, and the parking gets worse, not better: the gap keeps wandering out of the 2 cm band. Explain: "Two readings 0.05 s apart differ by about 1.4 cm from noise alone, which looks like a speed of 0.28 m/s. D multiplies that. On a noisy sensor, keep kd small, or smooth the readings first, and remember that smoothing adds delay (4.3)."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `proportional`).
11. **Recall question 3** (brings back `smoothing`).

### Code

Kind motor, scene `lift-empty`: the motor turns a 2 cm spool (height in cm = angle × 2), gain 2.2 rad/s per volt, lag 0.25 s, `maxInput` 6 V, no load, `visual: "spool"`, target 5 rad (10 cm), tolerance 0.1 rad (2 mm). `maxTime: 3`. `ghosts: 3`.

Starter:

```python
KP = 1.5      # volts for each cm below the mark
KD = ___      # volts for each cm per second of change

prev = 10 - motor.angle() * 2
while clock() < 3:
    error = 10 - motor.angle() * 2       # cm below the 10 cm mark
    rate = (error - prev) / 0.02         # cm per second; negative while closing in
    motor.set(KP * error + KD * rate)
    plot("height", motor.angle() * 2)
    prev = error
    sleep(0.02)
```

Reference solution: `KD = 0.25`.

- **Pass criteria.** `overshoot` on signal `angle`, target 5, `maxPercent` 3 (label "Never above 10.3 cm"); `settles` on `angle`, target 5, tolerance 0.1, by 1.3 (label "Within 2 mm of 10 cm from 1.3 s on"). The reference peaks at 10.08 cm and settles by 0.87 s. Any kd from about 0.2 to 0.35 passes; 0 peaks at 12.0 cm; 0.5 settles too late (1.7 s).
- **Hints.** (1) "Without D it peaks at 12 cm. Add a little braking and run; add more if it still goes over." (2) "Try 0.1, 0.25 and 0.5 and compare the ghosts: one goes over, one crawls in." (3) "`KD = 0.25`"
- **Likely wrong programs and what the learner sees.**
  - `rate = (prev - error) / 0.02` (sign swapped): D pushes harder while closing in; the platform shoots to about 15 cm. The check says "Peaked at 15.4 cm. While the error shrinks, the D term should pull back, not push."
  - `prev = error` moved above the `rate` line: the rate is always 0 and nothing changes ("Peaked at 12.0 cm: your rate was 0 on every pass. Use `prev` before you update it.").
  - `KD = 2`: never overshoots, and is still 1.3 cm short when the run ends ("Too much braking: it was 1.3 cm short at 3 s and still creeping up").

### Questions

1. (This lesson) "A rover parks with P and D. The gap error was 0.20 m and is 0.18 m one reading (0.05 s) later. kd = 0.5 (m/s of speed for each m/s of change). What does the D term add to the speed?" `NumericAnswer` answer −0.2, unit m/s, tolerance 0.005. Explain: "rate = (0.18 − 0.20) ÷ 0.05 = −0.4 m/s. D = 0.5 × −0.4 = −0.2 m/s: it slows the approach."
2. (Brings back `proportional`) "In 5.2 a big gain made the rover go a little past 0.30 m. With D added, what happens to that overshoot?"
   - "It shrinks, because D slows the rover while the gap is closing fast" (correct)
   - "It grows, because D adds to the command" — feedback: "While closing in, the rate is negative, so D takes away from the command."
   - "Nothing, because D only acts when the rover is stopped" — feedback: "D acts most when the error changes fastest, during the approach."
3. (Brings back `smoothing`) "To calm a shaking D term, someone takes the median of the last 9 readings before working out the rate. What does it cost?"
   - "About 0.2 s of delay at 20 readings a second, so the braking comes late" (correct)
   - "Nothing: medians remove noise for free" — feedback: "A window of N lags (N − 1) ÷ 2 readings: 4 readings, 0.2 s here."
   - "It makes the rate twice as big" — feedback: "It does not scale the rate; it delays it."

### Recap

- Overshoot comes from delay: the thing arrives still moving, and P only pulls back after the mark.
- D = kd × rate of change of the error. Closing in, the rate is negative, so D brakes before arrival.
- Too little D overshoots; too much crawls in. D on a noisy sensor shakes.

### Media

- Video idea (later): a lift with and without braking side by side, the error's slope drawn as a line that swings flat as D takes over.

---

## 5.6 `the-i-term`: The error that will not go away

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Hold a heavy package at the right height by adding up the error that is left over.
- **Objective.** The learner can predict the sag of P control under a constant load (load ÷ gain), explain why a bigger gain shrinks but never removes it, add an I term that adds up error × time until it supplies the load, recognise windup and prevent it by not adding up while the motor is at its limit, and name the PID controller.
- **Prerequisites.** `the-d-term`, `strong-or-fast`.
- **Python introduced.** A running sum carried between passes (`total = total + error * 0.02`).

### Steps

1. **Watch it fail.** "Your controller from 5.5, with the package on the lift. The package's weight pulls down all the time, as much as 1.5 V of motor effort."
   Interactive: read-only `CodeLab` (`kind="motor"`, `scene="lift-package"`, the 5.5 reference program, KP 1.5 and KD 0.25, running to `clock() < 4`, `autoRun`, `maxTime: 4`). It rises smoothly to 9.0 cm and stays there. The plot shades the gap between the height and the 10 cm line. Text: "No overshoot, no shaking, and 1 cm short for ever."
2. **Predict the sag.** "The package needs 1.5 V to hold it up. P gives 1.5 V for each centimetre of error. At what error does P give exactly 1.5 V?"
   Interactive: `NumericAnswer` answer 1, unit cm, tolerance 0.01. Explain: "1.5 V ÷ 1.5 V/cm = 1 cm. Any higher and P gives less than 1.5 V, so the package sinks; any lower and it gives more, so it rises. It settles where P's push equals the load: 1 cm short."
3. **Predict: a bigger gain?** "Raise the gain to 5 V/cm."
   Interactive: `PredictPanel` wrapping `GainSweep` (`plant: "lift"`, `payload: true`, `gains: { kp: [0.5, 10] }`, `initial: { kp: 1.5, kd: 0.25 }`). Options: (a) "The sag disappears" — feedback: "1.5 ÷ 5 = 0.3 cm. Smaller, not gone." (b) "The sag shrinks to about 3 mm, and the overshoot comes back" (correct) (c) "Nothing changes" — feedback: "The sag is load ÷ gain, so a bigger gain shrinks it." Run: 9.7 cm, with a peak of about 10.5 cm on the way. Explain: "No gain makes the sag zero, and big gains bring back overshoot (and, on a noisy sensor, shaking). Something else has to supply the 1.5 V."
4. **Name it.** The error that remains after everything has settled is the <Term>steady-state error</Term>. The heading hold in 5.3 had one too: half a degree.
5. **Play: add up the error.** "A third term keeps a running total of the error, added up over time. While the package hangs low, the total grows, and so does its push, until it supplies the whole 1.5 V."
   Interactive: `GainSweep` (`plant: "lift"`, `payload: true`, `gains: { ki: [0, 2] }`, `initial: { kp: 1.5, kd: 0.25, ki: 0 }`, `show: ["area", "terms"]`, `spec: { overshoot: 5, settle: 2, band: 0.2 }`, `gate: { type: "tried", count: 3 }`). "area" shades the error over time; "terms" shows the P, I and D bars in volts. Surprise: as the sag closes, P's bar shrinks to nothing and I's bar stands at 1.5 V. The I term holds the package up, and P only has to correct what is left.
6. **Name it.** A part of the command proportional to the running sum of the error is the <Term>integral term</Term>, I. A controller that adds P, I and D is a <Term>PID controller</Term>: the most widely used controller there is, in thermostats, drones, cruise control and the servo from 2.4.
   `Callout tone="math"`: "Each pass: total = total + error × time step. command = $k_p e + k_i \times \text{total} + k_d \times \text{rate}$. $k_i$ is in volts per (cm × second)."
7. **Numbers.**
   Interactive: `NumericAnswer` "The package has hung 1 cm low for 3 s. With ki = 0.5 V per cm·s, what does the I term give?" answer 1.5, unit V, tolerance 0.01. Explain: "The total is 1 cm × 3 s = 3 cm·s; 0.5 × 3 = 1.5 V, exactly what the package needs. From then on the error can be zero."
8. **Code it: add up the error.** "Fill in the running total."
   Interactive: `CodeLab` task 1 (see Code).
9. **Break it: windup.** "It ends at 10 cm now. Look at the plot on the way up."
   Interactive: `PredictPanel` on task 1's last run. Question: "Why did the package fly to 12 cm before settling?" Options: (a) "The I term piled up while the motor was already at full power on the way up" (correct) (b) "The D term is too big" — feedback: "D was the same in 5.5 and did not overshoot. Something new is pushing." (c) "The package is too heavy" — feedback: "Heavier would sag more, not shoot higher." Explain: "For the first half second the motor is at its 6 V limit, and the error is large the whole time, so the total piles up. When the package reaches 10 cm, the total is worth 4.6 V, three times what the package needs, and it takes a second or more to drain. This is <Term>windup</Term>. The fix: only add to the total while the motor has room to obey."
   Then `CodeLab` task 2 (see Code): add the condition. It peaks at 10.1 cm and settles in about 1 s.
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `the-d-term`).
12. **Recall question 3** (brings back `strong-or-fast`).

### Code

Kind motor, scene `lift-package`: as `lift-empty` with `load: 1.5` (the package, drawn hanging from the spool). `ghosts: 3`.

**Task 1 (step 8): the running total.** `maxTime: 5`. `storageKey: "the-i-term-lift"`, shared with task 2.

Starter:

```python
KP = 1.5      # volts for each cm below the mark
KD = 0.25     # volts for each cm per second of change
KI = 1.0      # volts for each cm × second of error added up

prev = 10 - motor.angle() * 2
total = 0                                # error added up over time, in cm × s
while clock() < 5:
    error = 10 - motor.angle() * 2
    rate = (error - prev) / 0.02
    total = ___                          # add this pass's error × time
    command = KP * error + KD * rate + KI * total
    motor.set(command)
    plot("height", motor.angle() * 2)
    prev = error
    sleep(0.02)
```

Reference solution: the blank is `total + error * 0.02`.

- **Pass criteria.** `trace` on `angle`, stat `final`, `near: 5`, `tolerance: 0.1` (label "Ends within 2 mm of 10 cm"). The reference ends at 10.0 cm, after peaking at 12.0 cm (windup, for step 9).
- **Hints.** (1) "Each pass, the total should grow by this pass's error times the time between passes." (2) "The loop runs every 0.02 s. So add `error * 0.02` to what the total already was." (3) "`total = total + error * 0.02`"
- **Likely wrong programs.** `total = error * 0.02` (no adding up): the I term stays tiny and the sag stays ("Ended at 9.0 cm: is the total adding up?"). `total = total + error` (no time step): fifty times too strong; the package shoots past 23 cm and is still far above the mark when the run ends ("Peaked at 23.7 cm"). `total = 0` left inside the loop: the total starts from zero every pass and the sag stays.

**Task 2 (step 9): no windup.** `maxTime: 5`. Same `storageKey`, so the learner's task 1 code opens here.

The change, given as text in the step: replace the `total = ...` line with

```python
    command = KP * error + KD * rate + KI * total
    if abs(command) < motor.MAX_INPUT:   # only add up while the motor has room
        total = total + error * 0.02
```

(and delete the second `command = ...` line).

- **Pass criteria.** `overshoot` on `angle`, target 5, `maxPercent` 5 (label "Never above 10.5 cm"); `settles` on `angle`, target 5, tolerance 0.1, by 2 (label "Within 2 mm of 10 cm from 2 s on"). The reference peaks at 10.14 cm and settles by 1.04 s. Without the condition (task 1's code) it peaks at 12.0 cm and fails. With the condition, ki from about 0.75 to 1.2 passes; 0.5 creeps in and only reaches the 2 mm band at 3.3 s; 1.5 peaks at 10.6 cm.
- **Hints.** (1) "Where does the total pile up? Look at the command lane: it sits at 6 V for the first half second." (2) "Work out the command first. Then add to the total only if the command is inside the motor's limit." (3) The three lines above.
- **Likely wrong programs.** The condition written as `if command < motor.MAX_INPUT:` (no `abs`): works here, because the command is never at −6 V; the lab's note suggests `abs` for when the error is the other way. The old `total = ...` line left in as well: the total still piles up while the motor is flat out, it peaks at about 12 cm, and the note says "Your total is updated on two lines."

### Questions

1. (This lesson) "A drone's motors must supply 4 N of thrust to hover. Its height controller is P only, with a gain of 20 N per metre. How far below its target height does it hover?" `NumericAnswer` answer 0.2, unit m, tolerance 0.005. Explain: "4 N ÷ 20 N/m = 0.2 m. An I term would build up the 4 N and remove the sag."
2. (Brings back `the-d-term`) "The I term removed the sag but brought back some overshoot. Which term calms that, and how?"
   - "D: it brakes while the height is rising fast" (correct)
   - "I: a bigger total pulls it back down" — feedback: "A bigger total pushes harder, which makes overshoot worse."
   - "P: a bigger gain stops it sooner" — feedback: "A bigger P pushes harder on the way up too."
3. (Brings back `strong-or-fast`) "The motor holds the package with 1.5 V and no movement. In 2.3's terms, what is happening?"
   - "The motor makes a torque that balances the package's weight, at zero speed: it is at its stall point for that voltage" (correct)
   - "The motor is broken" — feedback: "A motor that holds a load still is working: torque with no speed."
   - "No power is needed to hold still" — feedback: "Holding a weight up takes torque, and a motor needs current for torque, even at zero speed."

### Recap

- A constant load leaves P with a sag: load ÷ gain. A bigger gain only shrinks it.
- The I term adds up the error over time and grows until it supplies the load. PID = P + I + D.
- Windup: the total piles up while the motor is at its limit. Only add up while the motor has room.

### Media

- Video idea (later): the shaded area of error growing under the plot while a bar labelled "I" rises to meet a line labelled "package, 1.5 V".

---

## 5.7 `tuning`: Tuning is a search

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Sweep two gains, read a map of lap times, and tune a heavier rover with a method.
- **Objective.** The learner can explain why a slow-responding rover weaves under P control, read a map of lap times over kp and kd and name its regions (leaves the line, weaves, a broad valley), tune a PD line follower with a method (raise kp until the curves hold, add kd until the weave dies, change one number per run and log every run), and explain why gains tuned for one robot and load can fail on another.
- **Prerequisites.** `follow-the-line`, `the-d-term`.
- **Python introduced.** None new.

### Steps

1. **Watch it fail.** "The rover now carries a full crate. Its motors take ten times as long to respond: a lag of 0.3 s instead of 0.03 s. Here is your line follower from 5.4 at full speed, 0.5 m/s with a gain of 3."
   Interactive: read-only `CodeLab` (`scene="test-loop"`, `rover: "cargo"`, the 5.4 program with `robot.drive(0.5, KP * line_error())`, `plot("error", line_error())`, `autoRun`, `maxTime: 30`). On the straights the rover's nose swings through about 20°, side to side, and the error plot is a zigzag. Laps of 13.5 and 14.3 s, where the empty rover took 10.3 s. Text: "With a gain of 2 it weaves wider and leaves the line on the third curve."
2. **Predict.** "Which change calms the weave?"
   Interactive: `Quiz`. Options: (a) "A bigger gain" — feedback: "A bigger gain turns harder and swings past the line sooner. At 8 it still weaves and laps in 13.3 s." (b) "A D term" (correct) (c) "An I term" — feedback: "I removes an error that stays on one side. This one swings both ways; adding it up would only make the swings arrive later." Explain: "The weave is the lift's overshoot again (5.5): the rover is still turning when the line is back under it, because its motors lag. D eases the turn while the error is shrinking."
3. **Play: search the map.** "Two gains, and each test costs a lap. You have 12 tests. Find a pair that laps within 2% of the best."
   Interactive: `GainMap` (`plant: "line"`, `rover: "cargo"`, `axes: { x: { gain: "kp", values: [1, 2, 3, 4, 6, 8, 12, 16] }, y: { gain: "kd", values: [0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1.2] } }`, `score: "lap-time"`, `budget: 12`, `gate: { type: "within", percent: 2 }`). Each tapped cell plays that pair's second lap at 4× in the small stage and colours the cell by its time; cells that left the line are hatched red. After 12 tests the whole map is revealed with the learner's path drawn through it. Surprise: the good region is a broad valley, not a point. Every cell with kd 0.4 or more and kp 2 or more laps between 11.26 and 11.49 s. The kd 0 row weaves (12.6 s at best) or leaves the line; the kp 1 column leaves the line unless kd is 0.8 or more.
4. **Name it.** Choosing a controller's gains by testing them is <Term>tuning</Term>. Text: "On a real robot each test costs a minute and some battery, and nobody gets to see the whole map. So tuning needs a method: a way to walk down into the valley in a few tests."
   `Reveal` "Who wrote a method down first?": "In 1942 John Ziegler and Nathaniel Nichols, engineers at Taylor Instruments, published a recipe for tuning factory controllers: raise the gain until the loop swings steadily, then back off by set fractions. Versions of it are still taught. The method below is gentler: it never asks the rover to swing on purpose."
5. **The method.** "Put the steps in order."
   Interactive: `Order`: (1) "Set kd to 0. Raise kp until the rover holds the tightest curve, even if it weaves." (2) "Raise kd until the weave on the straights dies away." (3) "Run a few laps. If it runs wide on curves, raise kp a little; if it weaves again, raise kd." (4) "Keep the best pair, and write down why." Explain: "Walk it on your map: kp 1 and 2 leave the line, 3 holds it (weaving), kd 0.2 calms it, 0.4 calms it more. Five tests to the valley."
   `Callout tone="tip"`: "Change one number per run, and log every run. Two changes at once tell you nothing about either."
6. **Code it: tune the cargo rover.** "Use the method. Each run's gains and lap times are logged under the code."
   Interactive: `CodeLab` (see Code).
7. **Break it: take the crate off.** "The crate is delivered. Run the map's best pair, kp 8 and kd 1.2, on the empty rover."
   Interactive: `PredictPanel` wrapping the lab's "Crate off" variant (read-only, `KP = 8`, `KD = 1.2`). Options: (a) "Faster than with the crate" — feedback: "The motors are quicker, but the gains were chosen for slow motors." (b) "It shakes and crawls" (correct) (c) "The same as with the crate" — feedback: "The program is the same; the robot is not." Run: the turn command flips from left to right on almost every pass, 50 times a second. `robot.drive` slows both wheels to keep each turn, so the rover crawls at about a third of its speed: a lap of 27.7 s, where plain P took 10.3 s. Explain: "The empty rover obeys within 0.03 s, so each of D's kicks lands within one pass and over-corrects. Gains belong to a robot and its load. Tune on the robot you will race, and tune again when its load changes. A modest pair, kp 3 and kd 0.4, works on both: 10.3 s empty, 11.4 s loaded."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `the-i-term`).
10. **Recall question 3** (brings back `same-command`).
11. **Optional hardware** (callout; see below).

### Code

World `test-loop` (as 5.4) with the cargo rover (`rover: "cargo"`, widgets.md S2). Line noise off. Variants: "Anticlockwise" and "Clockwise" (both cargo), and "Crate off" (the standard rover, used only by step 7 and not part of the pass). `toolbox: ["line_error"]`. `log: ["KP", "KD"]` (C17). `recorder: ["wheels", "line"]`. `maxTime: 26`. `storageKey: "pd-line-follower"`, shared with 5.8.

Starter:

```python
from toolbox import line_error

KP = 3        # rad/s of turn for a full-strength error of 1
KD = 0        # rad/s of turn for each unit per second of change

prev = line_error()
while True:
    error = line_error()
    rate = (error - prev) / 0.02
    robot.drive(0.5, KP * error + KD * rate)
    plot("error", error)
    prev = error
    sleep(0.02)
```

Reference solution: `KP = 3`, `KD = 0.4` (laps of 11.7 and 11.4 s in both directions).

- **Pass criteria.** In both cargo variants: `laps`, `count: 2`, `maxLapTime: 11.9` (label "Two laps, each under 11.9 s"); `stays-on-line`, `maxOff: 0.5` (label "Never off the tape for more than 0.5 s"). Every kd of 0 fails (the best P lap is 12.5 s). With kd 0.2, any kp from 2 to 8 passes; with kd 0.3 or more, any kp from 2 to 16. kd 0.1 comes close and fails (first laps of about 12.0 s). Large kd values (2 or 4) pass on the cargo rover; step 7 shows what they cost.
- **Hints.** (1) "Start where the method starts: is KP big enough to hold the curves? Then add KD a little at a time." (2) "Watch the error plot on a straight. A zigzag means more KD; a slow drift to one side on a curve means more KP." (3) "`KP = 3` and `KD = 0.4`."
- **Likely wrong programs and what the learner sees.**
  - `rate = (prev - error) / 0.02` (sign swapped): D pushes each swing further; the rover leaves the line within 4 s ("Left the tape at 3.2 s").
  - `prev = error` above the `rate` line: the rate is always 0, so it behaves as P and weaves ("Lap 1 took 13.5 s; the limit is 11.9 s. Your rate was 0 on every pass.").
  - Speed lowered to hide the weave, for example `robot.drive(0.35, ...)`: it stops weaving and laps in 16.0 s, outside the limit ("Lap 1 took 16.0 s. Keep 0.5 m/s and calm the weave with KD.").
  - Both gains changed between every run: passes eventually, but the log shows no pattern; the note under the log says "Your last 3 runs each changed more than one number." (C17)

### Questions

1. (This lesson) "Run 1: KP 4, KD 0: weaves on the straights, 13.0 s. Run 2: KP 6, KD 0.4: 11.4 s. What can you conclude about KD?"
   - "Nothing for certain: two numbers changed at once" (correct)
   - "KD fixed the weave" — feedback: "Perhaps. KP changed too, so these two runs cannot tell you which change mattered."
   - "The bigger KP made it faster" — feedback: "Perhaps. KD changed too. Change one number per run."
2. (Brings back `the-i-term`) "A rover follows the line but always runs a little to the left of the tape's centre on long straights, because its right wheel is a little weaker. Which term removes that offset?"
   - "I: it adds up the leftover error until it supplies the difference" (correct)
   - "D" — feedback: "D acts on change. An offset that stays the same has no change for D to act on."
   - "A bigger P" — feedback: "A bigger P shrinks the offset (mismatch ÷ gain) but never removes it."
3. (Brings back `same-command`) "With the same program, why does the crate make the rover weave when the empty rover did not?"
   - "The loaded motors take longer to reach a new speed, so each correction arrives late and overshoots" (correct)
   - "The crate makes the line sensors less accurate" — feedback: "The sensors are the same. What changed is how fast the wheels obey (2.1)."
   - "The crate pulls the rover to one side" — feedback: "A pull to one side would show as an offset, not a swing both ways."

### Recap

- A slow-responding rover weaves under P: each correction arrives late. D calms it.
- The map of gains has a broad valley. A method gets you into it in a few tests: kp until the curves hold, kd until the weave dies, one change per run, log everything.
- Gains belong to a robot and its load. Tune on the robot you will use, and tune again when it changes.

### Media

- None beyond the interactives.
- Video idea (later): the map being uncovered cell by cell along the method's path, with the rover's lap playing beside each new cell.

### Optional hardware

A robot with line sensors and encoders (tier 2). Strap a full water bottle on top, low and centred, and use your 5.4 loop. Run the program at your robot's top speed with `KD = 0`, then tune with the method, writing each run's gains and lap time on paper. Switch the code lab to "Robot" and the flight recorder overlays your real error trace on the simulated one. Real line sensors flicker from reading to reading, so expect to need a smaller `KD` than the simulator's; if the turn command chatters, see the stretch in 5.8.

---

## 5.8 `line-race`: Project: line race

- **Kind** project. **Minutes** 30. **Hardware** yes.
- **Summary** Tune a line follower to beat the par time for three clean laps on tracks it has never seen.
- **Objective.** The learner can build and tune a PD line follower for the cargo rover on practice tracks, make it general enough to lap three unseen tracks within par, and explain one moment of a run from the recorder in terms of P, D and the rover's lag.
- **Prerequisites.** `tuning`.
- **Python introduced.** None new.

### Steps

1. **The brief.** "Race the cargo rover round tracks it has never seen. When you press Race, three new tracks are drawn: closed loops of 4 cm tape, 5 to 8 m long, curves no tighter than 25 cm, with left and right turns. On each track: three laps, never off the tape for more than half a second, and every lap within par. Par is our reference follower's first lap on that track, plus 5%."
   Interactive: a gallery (stage kit) of the two practice tracks, `race-a` (a 2.2 × 1.6 m rounded rectangle, 7.08 m, par 17.7 s) and `race-b` (the same with a bay pushed into one side, 7.76 m, par 20.3 s, its first right-hand turns), and three example generated tracks, each with its length and par. No gate.
2. **Predict.** "Your 5.7 gains were tuned on the test loop. Will they lap `race-b`, with its 25 cm curves both ways?"
   Interactive: `PredictPanel` wrapping the project lab's `race-b` variant with the learner's 5.7 program. Options: (a) "Probably: the rover and its load are the same, and the curves are only a little tighter" (correct) (b) "No: every track needs its own gains" — feedback: "Gains belong to the robot and its load far more than to the track. Look at the result." (c) "Only on the left-hand curves" — feedback: "`line_error()` changes sign when the line is on the other side, so the same gains steer both ways." Run: any pair from the 5.7 valley laps `race-b` within par (kp 3, kd 0.4: 19.5, 19.2 and 19.2 s against 20.3 s). Explain: "On the same robot, gains from the valley carry over. Run 3 laps of a new track before you trust them."
3. **Build and tune.** "Tune on the practice tracks until both pass. Then race."
   Interactive: `CodeLab` (see Code), practice variants `race-a` and `race-b`, with the lap timer showing each lap against par.
4. **Race.** "Press Race. Three new tracks, three laps each."
   Interactive: the code lab's Race button (C9): three tracks from the generator, a progress line ("Track 2 of 3"), each run playable afterwards. Pass: all three tracks. A track that fails keeps its replay, so the learner can see where and why; the next Race draws three new tracks.
5. **Stretch: realistic sensors.** "Real line sensors flicker by a few hundredths from reading to reading. Switch on 'Realistic sensors' and race again. You do not have to pass this."
   Interactive: a switch in the code lab that adds line-sensor noise (`noise: { line: 0.03 }`) to the practice tracks and the race. With kp 3 and kd 0.4, laps on `race-a` slow from 16.6 s to about 18.9 s, outside par; the turn command chatters, and `robot.drive` slows the wheels to keep each turn. The larger the kd, the worse: kp 8 and kd 1.2 laps in about 26 s. Explain: "A flicker of 0.03 between two readings 0.02 s apart looks like a change of 1.5 per second, and D multiplies it. Work the rate out over five passes instead of one, and the flicker shrinks to a fifth while the real swing still shows." The fix, as text:

   ```python
   errors = []
   while True:
       error = line_error()
       errors.append(error)
       if len(errors) > 5:
           rate = (error - errors[-6]) / 0.1    # change over the last 5 passes
       else:
           rate = 0
       robot.drive(0.5, KP * error + KD * rate)
       sleep(0.02)
   ```

   With it, kp 3 and kd 0.4 laps `race-a` in 17.0 to 17.4 s with noise on, back inside par. "Five passes is a window, so it costs about 2 passes of delay (4.3). Here that is cheap."
6. **Explain a moment.** "Pick one moment in one race run, give its time, and explain why your rover did what it did."
   Interactive: `ExplainMoment` attached to the code lab (at least 15 words). Gate: written. Example answer shown after saving: "At 6.2 s, coming out of the first curve, the error swings to −0.4 and back to 0 without crossing to the other side. P turned the rover back toward the tape, and D, seeing the error shrink fast, eased the turn off before the rover crossed the line, so it did not weave the way my P-only run did."
7. **Share it.** "Copy a replay link of your race." The code lab's replay link (C11), which records the three track seeds. No gate.
8. **The failure that leads on: a box on the line.** "Someone leaves a box on the track."
   Interactive: `PredictPanel` wrapping a read-only `CodeLab` (`scene="box-on-line"`, the learner's race program, `maxTime: 20`, `recorder: ["wheels", "line", "bumper"]`). Options: (a) "It steers round the box and finds the line again" — feedback: "Nothing in the program knows about boxes. It only looks at the line." (b) "It drives into the box and keeps pushing" (correct) (c) "It stops at the box" — feedback: "Stopping needs a rule that reads the bumper or the range sensor. This program reads only the line." Run: the rover reaches the box at about 5 s and stays pressed against it, wheels turning, bumper pressed, for the rest of the run. When it slides a little along the box's face, the tape moves off-centre under its sensors and the follower steers it straight back. Explain: "The follower does one thing very well, and that one thing holds it against the box. A robot that has to do more than one thing needs a way to choose what to do. That is the next chapter."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `tuning`).
11. **Recall question 3** (brings back `noise`).
12. **Optional hardware** (callout; see below).

### Code

**Task (steps 3 and 4): the race.**

Cargo rover (`rover: "cargo"`), line noise off unless the stretch switch is on. Practice variants: `race-a` and `race-b` (widgets.md section 6), each anticlockwise. Race: three worlds from the track generator (S16, `trackWorld(seed, { length: [5, 8], minRadius: 0.25, tape: 0.04 })`), seeds drawn when the learner presses Race, each run in a random direction. Every track world carries its `par`: the reference solution's first lap on that track, run headless with line noise off (S18), × 1.05. `toolbox: ["line_error"]`. `log: ["KP", "KD"]`. `recorder: ["wheels", "line"]`. `maxTime: 75`. `storageKey: "pd-line-follower"`: the lab opens with the learner's 5.7 program (or the 5.7 starter if there is none).

Starter (when nothing is saved): the 5.7 starter.

Reference solution (this sets par):

```python
from toolbox import line_error

KP = 4
KD = 0.6

prev = line_error()
while True:
    error = line_error()
    rate = (error - prev) / 0.02
    robot.drive(0.5, KP * error + KD * rate)
    plot("error", error)
    prev = error
    sleep(0.02)
```

- **Pass criteria.** On each of the three race tracks: `laps`, `count: 3`, `maxLapTime: "par"` (C8); `stays-on-line`, `maxOff: 0.5`. The practice variants use the same checks but are not required. Pairs from the 5.7 valley pass with room to spare: on the two practice tracks and eight generated test tracks, every PD pair we tried (kp 2 to 8, kd 0.1 to 1.2) lapped within 3.1% of the reference, against the 5% allowed. No P-only follower passed: its slowest lap was 6% to 28% over the reference.
- **Hints.** (1) "Use the method from 5.7, on `race-b` first: its 25 cm curves are the tightest the race will have." (2) "A curve of radius 0.25 m at 0.5 m/s needs a turn of 0.5 ÷ 0.25 = 2 rad/s, and your turn is at most KP × 1 from the P term. Keep KP above 2 with room to spare: 3 is comfortable." (3) "kp 3 and kd 0.4 pass every track we tested."
- **Likely wrong programs and what the learner sees.**
  - A P-only follower (KD = 0): laps every track but weaves, and misses par by 6% or more ("Lap 2 took 21.1 s; par is 17.7 s").
  - KP below 2: runs wide on a 25 cm curve and leaves the tape. With KD 0.4, KP 1.5 leaves `race-b` in its bay ("Left the tape at 10.1 s, on a right-hand curve"); KP 1 leaves on the first curve.
  - Gains tuned with the empty rover: may chatter and crawl (5.7, step 7).
  - A speed below 0.5 m/s: stays on the line and misses par on every lap.

### Questions

1. (This lesson) "The tightest curve allowed in the race has a radius of 0.25 m. At 0.5 m/s, what is the smallest KP that can steer round it, if the error tops out at 1?" `NumericAnswer` answer 2, tolerance 0.05. Explain: "The curve needs 0.5 ÷ 0.25 = 2 rad/s, and the P term gives at most KP × 1. So KP must be at least 2; 3 leaves room for the D term pulling the other way."
2. (Brings back `tuning`) "Your follower holds every curve of `race-a` but weaves on the long straights. Using the method, what do you change?"
   - "Raise KD a little and change nothing else" (correct)
   - "Raise KP" — feedback: "Holding the curves means KP is enough. A weave on the straights is a damping problem."
   - "Raise KP and KD together" — feedback: "Two changes at once: the next run cannot tell you which one helped."
3. (Brings back `noise`) "On a real kit the line readings flicker by a few hundredths. Which term suffers most?"
   - "D: it divides a small flicker by 0.02 s, which turns it into a large rate" (correct)
   - "P: it multiplies the flicker by KP" — feedback: "P multiplies it by about 3. D divides it by 0.02 s first, which multiplies it by 50, and then by KD."
   - "I: it adds the flicker up" — feedback: "Flicker mostly cancels when added up: about half the readings are high and half low."

### Recap

- On one robot, gains from the valley carry over to new tracks. Test three laps before trusting them.
- Every curve needs a turn of speed ÷ radius; KP must allow it.
- On noisy sensors, work the rate out over a few passes, or use a smaller KD.

### Media

- None beyond the interactives.

### Optional hardware

A robot with line sensors and encoders (tier 2). Tape `race-a` on the floor at full size (a printable plan with dimensions is linked from `/hardware`; 7.1 m of 2 cm to 4 cm black tape). Race it three laps and time each lap from the code lab's lap timer (on hardware the timer counts crossings of a start line you mark with a second piece of tape across the track, read by the line sensors as a short dark bar). Compare your lap times with the simulated run on the same shape. Real sensors flicker, so use the stretch's five-pass rate.
