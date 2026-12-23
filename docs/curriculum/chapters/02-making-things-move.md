# Chapter 2: Making things move

Chapter slug `making-things-move`. Four lessons, 53 minutes.

## Arc

- **Opening failure.** The last step of 1.5: the pad-parking program from 1.4 parks an empty rover on the pad (0.50 m) and stops a loaded rover 10 cm short (0.40 m). Same code, same commands.
- **Through-line.** A command is a request, not a result. Between the number in the code and the wheel on the floor sit a battery, a motor driver switching power in pulses, a motor that trades strength for speed along a straight line, gears that move along that trade, and the load. A servo is a motor that measures its own result and corrects it: the first feedback loop in the course, and the word "setpoint".
- **True at the end.** (1) Commands are requests; measure what happened. (2) Average voltage = duty cycle × supply voltage. (3) A motor's speed falls in a straight line as the load torque rises, to zero at stall; more voltage moves the line but does not remove the trade. (4) A gear ratio divides speed and multiplies torque by the same number; it does not create power. (5) A servo holds a setpoint by pushing back in proportion to its error.
- **Misconceptions defused.** "A command is a result" (2.1: the loaded rover and the bench motor's lag). "More voltage means more strength at any speed" (2.3: the weight that a fast-spinning motor cannot lift). "Gears create power" (2.3: the ramp race and the power readout that stays level). "Position, speed and torque control are the same" (2.4: three jobs sorted by the kind of control they need).
- **Scope fences.** No circuit theory, Ohm's law or back-EMF equations (one `Reveal` in 2.3 at most). No PID terms: the servo loop in 2.4 is "push back in proportion to the error", and the word "gain" waits until 5.2. No encoders on the rover (3.4); the bench motor's `motor.angle()` is allowed in 2.4. No turning maths.
- **Failure that leads on.** The last step of 2.4: told to drive 3 m straight through a 0.5 m doorway, the rover curves left and clips the wall beside the doorway, because its right wheel covers 1% more ground than its left (in 3.4 the encoders show which part is to blame).

## Shared setup for this chapter

- **The bench motor.** The `motor` object in code (robot-api.md) is configured in this chapter as one of the rover's wheel motors, gearbox included, on a test stand with its wheel attached. `motor.MAX_INPUT` = 6 V (four AA cells). Steady speed = 2.5 rad/s per volt × (input − load), so 6 V gives 15 rad/s at the wheel shaft, which is a rim speed of 15 × 0.033 = 0.495 m/s (the rover's 0.5 m/s full speed). Motor lag (time constant) 0.03 s with only its wheel to turn, and 0.10 s when it also turns a flywheel standing in for the loaded rover's weight (the "Package load" switch). Braking is quicker: 0.01 s and 0.02 s. Lesson 2.2 keeps the flywheel on so the pulses are easier to see. Deadband 0.6 V: below that, a motor at rest does not start (static friction). `motor.speed()` is in rad/s; lessons show rim speed (m/s) beside it.
- **Torque numbers.** Stall torque at the wheel is 0.10 N·m at 6 V and scales with voltage (0.05 N·m at 3 V). The package adds a load equivalent to 0.485 V (8% of the 6 V stall torque, 0.008 N·m), which costs 1.21 rad/s, a rim speed of 0.04 m/s, at every command. This is the same payload preset the rover uses.
- **Widgets.** `MotorBench` (widgets.md) for 2.1, 2.3 and 2.4; `PwmScope` and `HBridge` (lesson-local) in 2.2; `GearRace` (lesson-local) in 2.3.

---

## 2.1 `same-command`: Same command, different result

- **Kind** lesson. **Minutes** 13. **Hardware** yes.
- **Summary** Run one program on an empty rover and a loaded one, and measure what the motors really did.
- **Objective.** The learner can explain why a motor command is a request, read a motor's lag and steady speed from a plot, and predict that the same extra load costs a larger share of a slow command than of a fast one.
- **Prerequisites.** `first-program`, `first-loop`.
- **Python introduced.** `clock()` and `plot(name, value)`.

### Steps

1. **Watch it fail.** "Last lesson ended here." Two rovers side by side run `robot.wheels(0.5, 0.5)`, `sleep(2)`, `robot.stop()`: the empty one stops on its pad at 0.50 m, the loaded one at 0.40 m.
   Interactive: `BatchRunner` with two lanes (empty, loaded), a ruler along each lane, readouts "Distance: 0.50 m" and "0.40 m".
2. **Predict.** "Where did the 10 cm go?"
   Interactive: `Quiz`. Options: (a) "The code ran differently on the loaded rover" — feedback: "Same code, line for line. The difference is after the code." (b) "The wheels turned more slowly under the extra weight" (correct) (c) "The simulator adds randomness" — feedback: "Noise is off. Run it again and you get 0.40 m every time." (d) "The wheels slipped on the floor" — feedback: "No slip in this world; the wheels gripped. They turned less."
   Explain: "The command asks the motor for a speed. What the motor delivers depends on what it is pushing."
3. **Play.** "Take one wheel motor off the rover and put it on a test stand."
   Interactive: `MotorBench` in speed mode. Controls: command slider 0 to 100% (shown with volts, 0 to 6 V); a switch "Package load". Plot: commanded rim speed (dashed, stepped) and actual rim speed (solid) against time, 3 s window; readouts "Commanded" and "Actual" in m/s. Button "Step to 50%". Gate: run a step with the load off and with it on. Surprise: the actual speed never jumps; it curves up, and with the load it curves up more slowly and levels off lower (0.25 against 0.21 m/s).
4. **Name it.** A program that never checks what happened is <Term>open loop</Term>. The time a motor takes to get about two thirds of the way to a new speed is its <Term>motor lag</Term> (its time constant): 0.03 s here with only the wheel to turn, 0.10 s with the load. What the robot carries is its <Term>payload</Term>. A command is a request.
   Interactive: the plot from step 3 gains a marker at 63% of the final speed with the time printed under it.
5. **Code it: measure the motor.** "Measure it yourself. Run this, then read the plot."

   ```python
   motor.set(3.0)              # half of the 6 V supply
   while clock() < 1.0:
       plot("speed", motor.speed())
       sleep(0.02)
   motor.set(0)
   ```

   Interactive: `CodeLab` with the bench motor (no rover world; the stage shows the wheel spinning and the live plot). `clock()` and `plot()` are introduced in one sentence each. Then `NumericAnswer`: "From your plot, what speed does the motor settle at?" answer 7.5, unit rad/s, tolerance 0.3. Explain: "7.5 rad/s × 0.033 m = 0.25 m/s at the rim, the rover's half speed."
6. **Twist: a tired battery.** "50% of what? Run the same code with a fresh battery (6.4 V) and a tired one (5.2 V)."
   Interactive: the code lab gains a "Battery" segmented control (5.2, 6.0, 6.4 V). The learner runs all three. Settled speeds: 6.5, 7.5, 8.0 rad/s. Text: "The code asks for a fraction of whatever the battery has. A tired battery slows the rover as much as the package does. Next lesson shows how the fraction is made."
7. **Predict: a very small command.** "`motor.set(0.3)`: 5% of the supply. What happens?"
   Interactive: `PredictPanel` on the bench. Options: (a) "It turns at 5% of full speed"; (b) "It does not turn at all" (correct); (c) "It turns at full speed briefly, then stops". Run: the wheel stays still; readout shows 0.3 V applied, 0 rad/s. Explain: "Below about 0.6 V this motor cannot overcome the friction holding it still. Real motors all have a dead zone like this. It will matter in chapter 5, when a controller asks for tiny corrections."
8. **Break it.** "Fix the delivery: make the loaded rover stop on the pad 0.5 m away."
   Interactive: `CodeLab` with the rover world `pad-strip` and payload on, program A from 1.4 loaded. The learner changes the time (about 2.46 s: 0.5 ÷ 0.21 = 2.38 s of driving, plus 0.08 s lost while the loaded motors spin up) and passes; any time from 2.25 to 2.7 s lands within the pad. Then a switch "Remove the package" re-runs the same fixed program on the empty rover: it overshoots to 0.61 m. Text: "A fix that depends on knowing the load is not a fix. The rover needs to measure how far its wheels have turned. That arrives in chapter 3."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `first-loop`).
11. **Recall question 3** (brings back `two-wires`).

### Questions

1. (This lesson) "On the empty rover, `robot.wheels(0.2, 0.2)` drives at 0.10 m/s. The package costs 0.04 m/s at every command. What speed does the loaded rover reach with the same command?" `NumericAnswer` answer 0.06, unit m/s, tolerance 0.002. Explain: "0.10 − 0.04 = 0.06 m/s. The package costs 40% of this slow command but only 16% of a 0.25 m/s one. Slow commands suffer most."
2. (Brings back `first-loop`) "Your stop-before-the-wall loop from lesson 1.5 runs on the loaded rover. Does it still stop near 0.30 m?"
   - "Yes, roughly: it watches the distance, so it does not care how fast the wheels turn" (correct)
   - "No, it stops 10 cm early like the timed program" — feedback: "The timed program had no idea where it was. The loop reads the distance and stops when it is small enough, whatever the speed."
   - "No, it hits the wall" — feedback: "The loaded rover is slower, not faster, and brakes to a stop within about a centimetre."
   Explain: "Sensing the result made the loop robust to the load. That is the theme of the whole course."
3. (Brings back `two-wires`) "A Braitenberg vehicle carrying a heavy battery still turns away from the light, only more slowly. Why does its behaviour survive the extra load when the timed program's did not?"
   - "Its wheels react to the light continuously, so slower wheels only stretch out the same turn" (correct)
   - "Braitenberg vehicles have stronger motors" — feedback: "The motors are the same kind. The difference is that it never stops sensing."
   - "Light gives it more power" — feedback: "The sensors only steer; the battery powers the motors."

### Recap

- A command is a request. The motor's real speed lags behind and depends on the load and the battery.
- Measure what happened: `plot()` makes the gap visible.
- Small commands can do nothing at all: motors have a dead zone.

### Media

- None beyond the interactives.

### Optional hardware

Mark a start line with tape. Run `robot.wheels(0.5, 0.5)`, `sleep(2)`, `robot.stop()` four times: on a hard floor and on a rug, each with and without a full 500 ml water bottle on board. Measure each distance. Compare with the simulator's 0.50 m and 0.40 m. Most learners see the rug cost more than the bottle.

---

## 2.2 `pulses`: Power in pulses

- **Kind** lesson. **Minutes** 13. **Hardware** no.
- **Summary** Switch a motor fully on and off fast enough and it behaves as if it had half the power.
- **Objective.** The learner can compute the average voltage of a pulse train from its duty cycle, explain why the motor smooths the pulses only above a certain switching rate, and explain how a driver reverses a motor.
- **Prerequisites.** `same-command`.
- **Python introduced.** `for` with `range`.

### Steps

1. **Hook.** "Your code says 50%. A battery is either connected or not. How does a motor get half?" A trace of the voltage at the motor shows a square wave switching between 0 and 6 V at 10 Hz, while the motor's speed ripples up and down.
   Interactive: `PwmScope` (lesson-local): top lane voltage (orange, stepped), bottom lane motor speed (yellow, the controlled thing). Defaults: duty 50%, frequency 10 Hz. Playing, no controls yet.
2. **Predict.** "Switch it on half the time and off half the time, much faster. What will the motor's speed settle at?"
   Interactive: `Quiz`. Options: (a) "Full speed: the pulses are full voltage" — feedback: "Full voltage, but only half the time. In between, the motor coasts." (b) "About half of full speed" (correct) (c) "It jerks between full speed and stopped" — feedback: "At 10 per second it does wobble. Faster switching gives it no time to slow down." (d) "A quarter of full speed".
3. **Play.** "Speed up the switching until the wobble disappears."
   Interactive: `PwmScope` controls: duty 0 to 100% (step 1); frequency 1 Hz to 20 kHz (logarithmic slider); a zoom slider on the time axis (from 1 s down to 1 ms visible). Readouts: average voltage, mean speed, ripple (peak-to-peak as % of mean). Gate: ripple under 2% of the mean with duty between 30 and 70%. For this motor the ripple, as a fraction of the mean speed, is about (1 − duty) × period ÷ lag, so at 50% duty and a 0.10 s lag it needs about 250 Hz or faster (350 Hz at 30% duty). Surprise: zoomed out, the voltage trace becomes a solid band and the speed a flat line, exactly as if the supply were 3 V.
4. **Name it.** This is <Term>pulse-width modulation (PWM)</Term>. The <Term>duty cycle</Term> is the fraction of each cycle that the power is on. Average voltage = duty cycle × supply voltage: 50% of 6 V is 3 V. Real motor drivers switch thousands of times a second, partly so the motor does not whine at a frequency you can hear. `robot.wheels(0.5, 0.5)` asks the driver for a 50% duty cycle.
   Interactive: none. The `Duty_Cycle_Examples.png` figure (see Media).
5. **Question.** "A 6 V supply switched at 30% duty. What average voltage does the motor see?" `NumericAnswer` answer 1.8, unit V, tolerance 0.02. Explain: "0.30 × 6 V = 1.8 V."
6. **Code it: make your own pulses.** "Your code can switch the motor itself. Put these lines in order to run the motor at half speed for one second using only full on and off."
   Interactive: `OrderAndRun` attached to the bench motor. Lines (correct order): `for i in range(100):`, `    motor.set(6)`, `    sleep(0.005)`, `    motor.set(0)`, `    sleep(0.005)`. One sentence introduces `for i in range(100):`: "repeat the indented lines 100 times." The run plots speed settling near 7.5 rad/s with a small ripple: 100 Hz software PWM. Wrong orders: both `sleep`s after both `set`s gives a pulse of zero width (the motor never starts); the learner sees a flat zero line and the note "The motor was switched on and off with no time between."
7. **Write it.** "Now a quarter of full speed, still using only full on and off." Code task below.
8. **Twist: reversing.** "Pulses set how much. Something else sets which way."
   Interactive: `HBridge` (lesson-local): a motor between four switches drawn as a letter H, with the battery on top. The learner taps switches. Upper-left with lower-right: the motor spins one way (orange arrow); upper-right with lower-left: the other way. Both lower switches: the motor brakes. Both switches on one side: a red "short circuit" warning ("This connects the battery straight across. Real drivers make this impossible."). Gate: spin it both ways. The <Term>H-bridge</Term> is named. A negative wheel command means "pulses through the other pair of switches".
9. **Break it.** "What if the driver switched too slowly?"
   Interactive: a rover in an empty room driven at 50% by PWM at a chosen frequency (slider 1 to 200 Hz). At 2 Hz the rover lurches forward in visible surges; its trail shows uneven dot spacing. Prompt: "Find the slowest switching rate at which the rover's motion looks smooth." No gate.
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `same-command`).
12. **Recall question 3** (brings back `first-program`).

### Code

**Task: a quarter of full speed from pulses.**
"Run the bench motor at a quarter of full speed (about 3.75 rad/s) for one second, using only `motor.set(6)` and `motor.set(0)`."

Starter:

```python
for i in range(100):
    motor.set(6)
    sleep(0.005)
    motor.set(0)
    sleep(0.005)
```

Reference solution:

```python
for i in range(100):
    motor.set(6)
    sleep(0.0025)     # on for a quarter of each 0.01 s cycle
    motor.set(0)
    sleep(0.0075)     # off for the other three quarters
```

- **Pass criteria.** Mean of `motor.speed()` over the last 0.5 s between 3.3 and 4.2 rad/s; only the values 0 and 6 are ever passed to `motor.set` (the lab records inputs); total run 0.8 to 1.2 s. One seed (no noise).
- **Hints.** (1) "Half speed was on half the time. What fraction of each cycle should the power be on for a quarter?" (2) "Keep each cycle 0.01 s long and change how it is split between the two `sleep()` lines." (3) Worked example: "For three quarters of full speed: on for 0.0075 s, off for 0.0025 s."
- **Likely wrong programs.** On 0.0025 s and off 0.0025 s: still 50% duty, faster switching; the speed settles at 7.5 rad/s and the lab says "Your cycle is on half the time." On 0.005 s, off 0.015 s: a quarter duty but a 50 Hz cycle; it passes, with a visible larger ripple, and the explanation notes that slower switching wobbles more. `motor.set(1.5)` instead of pulses: the speed is right but the input check fails with "Only 0 and 6 V allowed: build it from pulses."

### Questions

1. (This lesson) "A motor driver runs at 50% duty, switching 20 times a second, on a motor whose lag is 0.10 s. What do you expect?"
   - "Smooth half speed" — misconception: duty alone decides smoothness. Feedback: "At 20 per second each pulse lasts 0.025 s, a quarter of the motor's lag. It has time to speed up and slow down each cycle."
   - "Half speed on average, with a visible wobble" (correct)
   - "Full speed" — feedback: "On half the time gives about half the average."
2. (Brings back `same-command`) "With a tired battery at 5.2 V, a 50% duty cycle gives what average voltage?" `NumericAnswer` answer 2.6, unit V, tolerance 0.02. Explain: "0.5 × 5.2 = 2.6 V, less than the 3 V a fresh 6 V pack gives. That is why the same command is slower on a tired battery."
3. (Brings back `first-program`) "`robot.wheels(-0.5, -0.5)`: what does the motor driver do?"
   - "Switches the other pair of H-bridge switches at 50% duty" (correct)
   - "Applies −3 V from a second battery" — feedback: "There is one battery. Reversing comes from which switches close."
   - "Brakes the wheels" — feedback: "Braking connects both motor ends together. Negative means the other direction."

### Recap

- PWM sets average power by switching full power on and off quickly: average voltage = duty × supply.
- The motor's own lag smooths the pulses, if they come fast enough.
- An H-bridge reverses the motor by choosing which pair of switches pulses.

### Media

- Figure: duty cycles at 25%, 50% and 75% (Wikimedia, `Duty_Cycle_Examples.png`, CC BY-SA 4.0), step 4.
- Figure: H-bridge in both states (Wikimedia, `H_bridge_operating.svg`, CC BY-SA 3.0), in the explanation after step 8.
- Video: explainer V01 "Pulses become power" (videos.md), step 4, after the learner has played with the scope.

---

## 2.3 `strong-or-fast`: Strong or fast

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Load a motor until it stalls, then choose gears that get a rover up a ramp.
- **Objective.** The learner can read a motor's speed under a given load from its torque and speed line, explain why a motor cannot be at its strongest and fastest at once, and choose a gear ratio for a job, stating what it costs.
- **Prerequisites.** `same-command`, `pulses`.

### Steps

1. **Watch it fail.** "The loaded rover meets a ramp." At full command, the rover with the package drives across the flat at 0.46 m/s, reaches a 35° ramp, slows to a crawl and stops halfway up, wheels straining.
   Interactive: `GearRace` (lesson-local) in watch mode, gear fixed at 1:1, side view: 1.0 m ramp at 35° then 2.0 m of flat. A badge "Stalled".
2. **Play.** "Back to the test stand. Hang a weight from the motor's spool and make it lift."
   Interactive: `MotorBench` in load mode: a 2 cm spool on the shaft, a hanging mass slider 0 to 600 g (step 10 g), voltage fixed at 6 V. Right panel: the torque and speed line (x: torque 0 to 0.12 N·m, y: speed 0 to 16 rad/s) with a dot for the current operating point; readouts: load torque (N·m), speed (rad/s), lifting speed (cm/s). Gate: the learner finds the mass at which it stops lifting (about 510 g). Surprise: every 10 g added costs the same speed; the dot slides down a straight line.
3. **Name it.** <Term>Torque</Term> is a turning force, how hard a shaft twists; it is force × distance from the axis (N·m). Speed falls in a straight line as torque rises. With no load this motor spins at 15 rad/s; at 0.10 N·m it stops: <Term>stall</Term>. Between the two, the motor trades one for the other.
   Interactive: the line from step 2 labelled "no-load speed" and "stall torque" at its ends.
4. **Predict.** "At full voltage the motor spins fastest with no load. Can it lift its heaviest weight at that speed?"
   Interactive: `Quiz`. Options: (a) "Yes: full voltage means full strength" — misconception: more voltage means more strength at any speed. Feedback: "At its top speed this motor has no torque left. Its full strength is only available at a standstill." (b) "No: at top speed it has no torque to spare; it is strongest when stalled" (correct) (c) "Yes, if the battery is fresh" — feedback: "A fresher battery lifts the whole line a little. Every point on it still trades speed for strength."
   Then in `MotorBench`, a voltage slider (3 to 6 V) appears: the line moves up and down, staying parallel. Text: "More voltage moves the line. It does not remove the trade."
5. **Question.** "This motor spins at 15 rad/s with no load and stalls at 0.10 N·m. With a load of 0.05 N·m, how fast does it turn?" `NumericAnswer` answer 7.5, unit rad/s, tolerance 0.1. Explain: "Half the stall torque costs half the speed: 15 × (1 − 0.05 ÷ 0.10) = 7.5 rad/s."
6. **Twist: gears.** "Add a gear between the motor and the wheel. Two turns of the motor make one turn of the wheel."
   Interactive: `GearRace` with a gear selector: 1:1, 1.5:1, 2:1, 3:1, 5:1 (shown as two meshing gears, animated at the true ratio). The learner predicts the winner (one tap) before each race, then runs. Each race reports ramp time, flat time and total. Model and expected results are in "Gear race model" below. Gate: run at least three ratios and finish the course in under 20 s (only 2:1 does, at 18.9 s).
7. **Name it.** The <Term>gear ratio</Term> is how many turns of the motor make one turn of the wheel. A ratio of N divides the wheel's speed by N and multiplies its torque by N, minus a little lost to friction (about 10% per gear stage here). The best ratio depends on the job: on this course 2:1; on flat floor 1:1 wins.
   Interactive: a "Flat only" course toggle in `GearRace`; the learner reruns and sees 1:1 win (6.6 s against 12.7 s for 2:1).
8. **Predict: do gears add power?** "With the 3:1 gear, the wheel turns with three times the torque. Is it putting out three times the power?"
   Interactive: `Quiz`, then a power readout appears in `GearRace` (power = torque × speed, in watts) for the motor and for the wheel. Options: (a) "Yes, three times" — misconception: gears create power. Feedback: "Three times the torque at a third of the speed. Torque × speed stays the same, minus friction." (b) "The same, or a little less" (correct) (c) "A third" — feedback: "The torque went up as the speed went down." Explain: "The motor puts out at most 0.375 W, at half its stall torque. No gear can raise that; gears only choose where on the line the motor works."
9. **Break it.** "Your 2:1 rover meets a steeper ramp: 40°." With 2:1 the rover now crawls at 8 cm/s and 3:1 is faster (11.1 against 12.6 s per metre of ramp). Text: "Change the world and the best answer changes. Real robots pick gearing for the hardest job they must do, and pay for it everywhere else."
   Interactive: `GearRace` with a 40° ramp course; no gate.
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `pulses`).
12. **Recall question 3** (brings back `first-loop`).

### Gear race model

For the `GearRace` widget author; the widget's computed times are the reference.

- Rover with package: 1.1 kg, two driven wheels of radius 0.033 m, full command (6 V). Motor at the wheel's existing gearbox: speed = 15 − 150 × torque (rad/s, torque in N·m), stall at 0.10 N·m.
- Load torque per wheel: rolling 0.008 N·m everywhere, plus on a ramp 0.5 × 1.1 × 9.81 × sin(angle) × 0.033 = 0.178 × sin(angle) N·m. No wheel slip.
- Extra gear stage of ratio N: motor torque = wheel torque ÷ (N × 0.9) (efficiency 1 for N = 1); wheel speed = motor speed ÷ N; rover speed = wheel speed × 0.033. A motor torque at or above 0.10 N·m is a stall.
- Course A (1.0 m ramp at 35°, then 2.0 m flat): 1:1 stalls; 1.5:1 22.9 s; 2:1 18.9 s; 3:1 22.7 s; 5:1 33.9 s.
- Flat only (3.0 m): 1:1 6.6 s; 2:1 12.7 s.
- Steeper ramp (40°): seconds per metre of ramp: 2:1 12.6 s; 3:1 11.1 s.

### Questions

1. (This lesson) "An extra 3:1 gear stage is added to this motor (ignore friction). It stalled at 0.10 N·m before. What torque can the wheel now hold before stalling?" `NumericAnswer` answer 0.30, unit N·m, tolerance 0.005. Explain: "Torque is multiplied by the ratio: 3 × 0.10 = 0.30 N·m. Its top speed drops from 15 to 5 rad/s."
2. (Brings back `pulses`) "Halving the duty cycle from 100% to 50% does what to this motor's torque and speed line?"
   - "Moves the whole line down: no-load speed and stall torque both halve" (correct)
   - "Halves the speed but keeps the full stall torque" — feedback: "Stall torque depends on voltage too. Half the average voltage, half the stall torque."
   - "Nothing: pulses are always full voltage" — feedback: "Full voltage half the time averages to half the voltage, and the motor responds to the average."
3. (Brings back `first-loop`) "A rover's stop-before-the-wall loop works on the flat. On a steep ramp, with the wheels stalled, what does `robot.range()` do?"
   - "It stays the same, because the rover is not moving, so the loop keeps commanding forward" (correct)
   - "It drops to 0" — feedback: "The rover is not getting closer to anything. The distance stays put."
   - "The loop ends" — feedback: "The loop ends only when the reading drops below the threshold. A stalled rover never gets there."
   Explain: "A loop can wait forever for a condition that never comes. Chapter 6 adds timeouts for this."

### Recap

- A motor's speed falls in a straight line as its load torque grows, to zero at stall.
- Gears divide speed and multiply torque by the ratio; they never add power.
- The best gear depends on the job.

### Media

- Animated figure: two gears at 1:2 (Wikimedia, `Animated_two_spur_gears_1_2.gif`, CC0), step 7.
- Animated figure: strain wave (harmonic) drive (Wikimedia, `HarmonicDriveAni.gif`, CC0) in a `Reveal` "What is inside a robot arm's joint?", step 7.
- Link in a `Reveal`: Ciechanowski, "Gears", for learners who want more.

---

## 2.4 `servos`: A motor that holds its place

- **Kind** lesson. **Minutes** 13. **Hardware** no.
- **Summary** Push on a servo and feel it push back, then write the three lines of code hidden inside it.
- **Objective.** The learner can name a servo's parts, compute an error from a setpoint and a measurement, write a loop that pushes a motor toward a target angle in proportion to the error, and tell position, speed and torque control apart by the job.
- **Prerequisites.** `same-command`, `strong-or-fast`.
- **Python introduced.** Reusing a variable computed in the loop (`error`).

### Steps

1. **Hook.** "The rover gets a package lift. Its motor is a servo." A side view of the lift holding the package at 10 cm. A draggable hand icon sits on the lift's arm.
   Interactive: `MotorBench` in servo mode: a servo horn (arm) whose angle is drawn as a dial; a setpoint slider 0 to 180° (default 90°); a handle on the horn's tip that the learner can drag. While dragged, the horn moves with the pointer and an orange arrow shows the servo's push, growing with how far the horn is from the setpoint. On release the horn swings back (with a small overshoot). Readouts: setpoint, angle, motor effort (V, ±6). Gate: drag the horn at least 20° away and release.
2. **Predict.** "You push the horn 20° below its setpoint and hold it there. What does the motor do?"
   Interactive: `Quiz` (answered before step 1's gate is required, so the learner can check by feel). Options: (a) "Nothing: it has already been told where to go" — feedback: "Feel it: the push grows as you move it away. Something inside is measuring." (b) "Pushes back up toward the setpoint, harder the further you push" (correct) (c) "Gives up and goes limp" — feedback: "Only if its battery is flat. A servo keeps correcting."
3. **Name it.** A <Term>servo</Term> is a motor, a gearbox, a position sensor (usually a potentiometer on the output shaft) and a small controller in one box. The angle you ask for is the <Term>setpoint</Term>; this course is named after it. The setpoint minus the measured angle is the <Term>error</Term>. Using the measured result to change the command is <Term>feedback</Term>, and control with feedback is <Term>closed loop</Term>.
   Interactive: photo of an exploded servo (see Media) with the four parts labelled, tap to highlight.
4. **Question.** "Setpoint 90°, measured angle 70°. What is the error?" `NumericAnswer` answer 20, unit °, tolerance 0.5. Explain: "90 − 70 = +20°. The sign says which way to push: positive means the angle is too small."
5. **Code it: the loop inside the servo.** "Here are the servo's three lines, using the bench motor and its angle sensor. Fill the gap: how hard to push for each radian of error."

   ```python
   target = 1.0                      # radians
   while True:
       error = target - motor.angle()
       motor.set(___ * error)        # push harder when further off
       sleep(0.01)
   ```

   Interactive: `CodeLab` with the bench motor (deadband 0.3 V for this lesson), the horn drawn as a dial, live plot of angle and target. The lab runs 3 s. Pass: within 0.15 rad of the target after 2 s, never past 2.0 rad. Most numbers from 3 to 30 pass; 1 stops short (the push falls inside the motor's dead zone before the target), and 100 overshoots and rings. The learner tries at least two values; the plot keeps a faint copy of each earlier run.
6. **Break it: the sign.** "Someone wrote `error = motor.angle() - target`. Predict, then run."
   Interactive: `PredictPanel` on the code lab with that line changed. Options: "Same as before"; "Moves to the target from the other side"; "Runs away and keeps spinning" (correct). Run: the angle grows without limit. Explain: "With the sign flipped, the motor pushes away from the target, which makes the error bigger, which makes it push harder. Getting a feedback loop's sign wrong turns correction into runaway. You will meet this again; check the sign first."
7. **Twist: three kinds of control.** "A servo controls position. Motors are also run to hold a speed, or a force. Sort these jobs."
   Interactive: `Sort` with buckets "Hold a position", "Hold a speed", "Hold a force (torque)". Items: Keep the package lift at 10 cm (position); Point a camera at a door (position); Keep a fan at 1,200 rpm (speed); Keep a conveyor moving at 0.2 m/s (speed); Press a sponge on a window with a steady push (force); Tighten a screw until snug and no further (force). Explain: "Same motor, different measurement fed back. They feel different too: a position servo snaps back when pushed; a force controller gives way and keeps pushing the same amount."
8. **Watch it fail: the next job.** "The rover now has a lift. Drive 3 m straight through the doorway."
   Interactive: `PredictPanel`, world `doorway`: room 5 × 2 m, start (−2.0, 0, 0), a wall across the room at x = 1.0 with a 0.5 m gap centred on y = 0. Program: `robot.wheels(0.5, 0.5)`, `sleep(12)`, `robot.stop()`. The rover's right wheel covers 1% more ground per second than its left (wheel bias 0.01). Options: "Straight through the middle"; "Curves and clips the wall beside the doorway" (correct); "Stops before the doorway". It drifts 32 cm left over 3 m and hits the wall beside the gap. Text: "Two motors, or two tyres, from the same box are never identical. A 1% difference is normal, and it is enough. Chapter 3."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `strong-or-fast`).
11. **Recall question 3** (brings back `sense-think-act`).

### Questions

1. (This lesson) "A servo's controller pushes with 0.5 V for every degree of error, up to its 6 V limit. Setpoint 120°, measured 110°. What voltage does it apply?" `NumericAnswer` answer 5, unit V, tolerance 0.05. Explain: "Error 120 − 110 = 10°; 10 × 0.5 = 5 V, under the 6 V limit."
2. (Brings back `strong-or-fast`) "The lift's servo holds a heavier package. You push the horn down 10°. Compared with the light package, does it push back harder, less hard, or the same?"
   - "The same push for the same error, but it settles a little lower, because part of its push is now spent holding the weight" (correct)
   - "Harder, because the package is heavier" — feedback: "This servo's push depends only on the error. The weight takes part of that push, so the angle settles a little below the setpoint."
   - "Less hard, because the motor is tired" — feedback: "The motor's strength along its line has not changed; the error decides the push."
   Explain: "Holding a weight needs a steady push, and this servo only pushes when there is an error, so it settles with a small error. Chapter 5 removes that leftover error."
3. (Brings back `sense-think-act`) "Inside the servo, which part is the sensor, which the 'think', and which the actuator?"
   - "Sensor: potentiometer. Think: the controller chip. Actuator: the motor and gears" (correct)
   - "Sensor: the motor. Think: the potentiometer. Actuator: the horn" — feedback: "The potentiometer measures the angle; it is the sensor. The motor acts."
   - "There is no loop inside a servo" — feedback: "Push it and feel it correct. That correction is a loop running hundreds of times a second."

### Recap

- A servo is a motor that measures its own angle and corrects toward a setpoint.
- Error = setpoint − measurement; pushing in proportion to the error is feedback.
- Get the sign wrong and correction becomes runaway.

### Media

- Photo: exploded servo (Wikimedia, `Exploded_Servo.jpg`, CC BY-SA 2.0), step 3, labels added: motor, gears, potentiometer, control board.
- Optional video link: "How a servo motor works", technical animation, 3 min (YouTube), in a `Reveal` after step 3.
- Video: explainer V02 "Inside a servo" (videos.md), step 3, as an alternative to the link once made.
