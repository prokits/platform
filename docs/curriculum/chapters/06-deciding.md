# Chapter 6: Deciding what to do

Chapter slug `deciding`. Five items (two lessons, two labs, one project), 102 minutes.

## Arc

- **Opening failure.** The last step of 5.8, run again: the race winner meets a box sitting on the test loop at about 5 s and stays pressed against it, wheels turning, bumper pressed, for the rest of the run. It does one thing well, follow the line, and that one thing holds it there.
- **Through-line.** A robot that has to do more than one thing needs a way to choose. A state machine names its ways of behaving (states) and the rules for switching between them (transitions); exactly one state is in charge at any moment, and the state lane in the record shows which. When two behaviours want different things, the order of the checks is the priority. A threshold on a reading that wobbles, or that the robot's own turning pushes back and forth, makes it flicker between states; switching on at one value and back at another (hysteresis) stops it. A robot that only reacts can get stuck in two ways: wedged where its sensor sees nothing, or caught in a loop where every step looks fine. The bumper catches the first, a timeout on progress catches the second, and doing something different gets it out. When a run goes wrong, the record says when and why, if it is read with a method. The project puts all of it into a robot vacuum that cleans rooms it has never seen.
- **True at the end.** (1) With three states (follow, back up, turn around), the line follower shuttles round the test loop, meeting the box from each side about every 20 s; without a one-second guard on the turn, it rattles against the box, changing state three times a second. (2) Following the right-hand wall alone, the rover touches the first corner at 5.7 s and pushes into it for good; with "avoid" checked first, it goes round the 2.0 × 1.4 m room in about 22 s without a touch. (3) With one threshold at 0.30 m the state flickers 61 to 83 times a lap; switching back only above 0.45 m cuts that to 22. A status light that switches at 0.30 m, parked 0.30 m from a wall, changes about 10 times a second; with thresholds at 0.27 and 0.33 m, about once every 37 s. (4) A wander that reads only its range sensor drives between a stool's legs and wedges at 1.65 s; the range reads 0.76 m, clear, while the encoders count 0.4 m of wheel travel every second. Backing off when the bumper is pressed gets it out. (5) In the pocket beside a box, the bump-and-turn wander repeats one 3.6 s cycle and is stuck in 19 of 20 seeds; a 10 s timeout on progress frees it in 20 of 20. (6) Without a floor check, the vacuum drives off the top of the stairs in every room, half the time within 90 s; with a floor check and an escape that never reverses onto unseen floor, it covers 80% of the floor within 600 s in 59 of 60 random rooms (median 327 s) and never falls.
- **Misconceptions defused.** "A program can do two jobs at once if you write both" (6.1: one state is in charge at a time; 6.2: the order of the checks decides which). "Flicker means a noisy sensor" (6.2: the corner flicker happens with the noise switched off; the robot's own turning pushes the reading back across the line). "If the sensor says the way is clear, it is" (6.3: the beam passes between stool legs; 6.5: it sees straight over the top of the stairs). "Stuck means not moving" (6.3: in the pocket the rover moves all the time and goes nowhere). "Debugging means reading the code from the top" (6.4: start from the record, at the moment it went wrong). "A fix that works in one room works in every room" (6.5: the escape that freed the pocket reverses down the stairs).
- **Scope fences.** No behaviour trees, and no named architectures beyond a `Reveal` naming Rodney Brooks's subsumption (1986). No maps or planning (chapter 8), no position estimate (chapter 7), no learning (chapter 10). A state machine is a string and an `if`/`elif` chain in one loop: no functions, `global`, classes or dictionaries for the machine. No new maths: this chapter is the breather before chapter 7.
- **Failure that leads on.** The last step of 6.5: the battery runs low at 300 s and the vacuum is told to go back to its dock. It has no idea where the dock is, or where it is itself. All it can do is keep wandering until it happens to cross the dock, which took anywhere from no time at all to almost 5 minutes in 20 tries.

## Shared setup for this chapter

- **The rover.** The standard rover from 6.2 on: the crate is delivered at the end of 6.1, which still uses the cargo rover of 5.7 on `box-on-line`. Front range sensor as chapter 5 (20 readings a second, noise 0.01 m), with the cone of `first-room`: it hears 12° either side of straight ahead (`rangeBeam: 0.21`), so it sees a corner a little off its nose but can look straight between two stool legs. Scanner, 36 readings (used in 6.2). Line sensors: four, used to follow tape in 6.1 and to watch the floor in 6.5. The gyro is fitted but not used.
- **New parts.** A bumper: `robot.bumper()` is `True` while the rover is pressed against anything (in the simulator, on any side: while its next step would hit something; programs here only read it while driving forward, which is also what a real front bumper reports). A status light: `robot.led(r, g, b)`, each 0 to 1; every lab gives each state one colour (green for driving freely, amber for turning, red for backing off, violet for the escape). A buzzer: `robot.beep(hz, seconds)`, sounded when a timeout fires (6.3, 6.5).
- **The state pattern.** Every program in the chapter has the same shape. A string, `state`, names the state in charge. Each pass of the loop runs exactly one branch of an `if`/`elif` chain on `state`, and each branch lists its own transitions, the most important first. A transition always sets two things: `state`, and `started = clock()`, so any state can time itself with `clock() - started`. `plot("state", state)` on every pass draws the state lane (api-requests.md A3). Line following runs 50 passes a second (`sleep(0.02)`), as in chapter 5; everything else runs 20 (`sleep(0.05)`), the range sensor's rate.
- **Stuck, as the simulator judges it** (widgets.md S14): the rover's centre moves less than 5 cm in some 20-second span. Checks use this; programs cannot see it.
- **Numbers used all chapter.** `box-on-line`, cargo rover, the three-state follower (P at 0.3 m/s, gain 3; back up 0.5 s at 0.2 m/s; turn at 2 rad/s until tape, after at least 1 s): meets the box's east face at 8.8 s and its west face at 29 s, about 20 s per trip. `edge-room` (2.0 × 1.4 m): the wall follower (side reading `scan[27]` held at 0.20 m, gain 3, 0.25 m/s) touches the corner at 5.7 s; avoid first: once round in about 22 s, 61 to 83 changes of state a lap; hysteresis at 0.30 and 0.45 m: about 22 s, 22 changes. Threshold light parked at 0.30 m: about 10 changes a second with one threshold, one per 37 s on average with 0.27 and 0.33 m. `stool-room`: wedged at 1.65 s, range 0.76 m. `pocket-room`: a 3.6 s cycle; stuck in 19 of 20 seeds without a timeout, 0 of 20 with one. Vacuum (60 generated rooms, 600 s): no floor check, falls in 60 of 60 (median 88 s); floor check with the 6.3 escape, falls in 13 of 60; the reference, 59 of 60 rooms pass, no falls, 80% covered at a median of 327 s (quartiles 261 and 384 s, slowest 527 s), 84% to 95% covered at 600 s.
- **Widgets.** `CodeLab` with the state lane and `machine` (C10), `StateMachineView`, `PredictPanel`, `Sort`, `FilterScope`, `FlightRecorder` (full mode, `pickMoment`), `ClipQuiz`, `ExplainMoment`. Lesson-local: none. New in this chapter: state checks for code labs (C18: changes of state, states visited, times a state was entered); `FilterScope`'s parked distance and threshold light; drops (floor that ends), the fall check, and coverage with the stuck check (S14); `vacuumRoom` remade small, with stools and stairs (S16).
- **Worlds** (widgets.md section 6): `box-on-line`, `edge-room`, `stool-room`, `pocket-room`, `open-room`, `vacuum-practice`, and the room generator `vacuumRoom` (S16).

---

## 6.1 `state-machines`: One job at a time

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Give the line follower three states, so that when it meets a box it backs off, turns round and follows the line the other way.
- **Objective.** The learner can name the states and transitions of a robot's behaviour; read and complete a state machine written as an `if`/`elif` chain on a `state` string; time a state with `clock() - started`; and explain why a transition that is already true when its state begins fires at once.
- **Prerequisites.** `line-race`, `first-loop`.
- **Python introduced.** A string held in a variable (`state = "follow"`), comparing strings with `==`, `and` (both conditions must be true), `plot("state", state)` with text (api-requests.md A3), `robot.bumper()`, `robot.led(r, g, b)`.

### Steps

1. **Watch it fail.** "Your race program, on the test loop, with a box on the track."
   Interactive: read-only `CodeLab` (`scene="box-on-line"`, the learner's 5.8 program from `storageKey: "pd-line-follower"`, or the 5.8 reference if there is none, `autoRun`, `maxTime: 20`, `recorder: ["wheels", "line", "bumper"]`). As 5.8's last step: it reaches the box at about 5 s and stays pressed against it, wheels turning, the bumper lane red for the rest of the run. Text: "It does one thing, follow the line, and does it well. Here that one thing holds it against the box."
2. **What should it do?** "A person driving would back off, turn round and follow the line the other way."
   Interactive: `Quiz` "What does the rover need that it does not have?" Options: (a) "A better line follower" — feedback: "The following is fine. The trouble is that following is all it can do." (b) "A way to change to a different job when something happens" (correct) (c) "Stronger motors, to push the box out of the way" — feedback: "Some boxes move. A robot vacuum cannot push a sofa." Explain: "It needs more than one way of behaving, and rules for when to change from one to another."
3. **Name it.** "Each way of behaving is a <Term>state</Term>: following the line, backing up, turning round. A rule for changing from one state to another is a <Term>transition</Term>: 'the bumper is pressed' takes the rover from following to backing up. Together they make a <Term>state machine</Term>: a set of states, one active at a time, and rules for when to switch."
4. **Watch one work.** "Here is the follower with three states. Watch which one is lit."
   Interactive: `StateMachineView` (`states: ["follow", "back up", "turn around"]`, `arrows`: follow → back up "bumper pressed"; back up → turn around "0.5 s passed"; turn around → follow "tape again, after 1 s"; `source: { behaviour: "box-on-line" }`, `gate: { type: "took", from: "turn around", to: "follow" }`) beside a stage running the machine on `box-on-line` with the cargo rover. The bubble of the current state is filled; each arrow flashes as it is taken; the state lane builds underneath. The rover meets the box's east face at 8.8 s, backs off, turns round in about 2 s, follows the loop the other way, meets the west face at 29 s and turns round again. Text: "At every moment exactly one bubble is lit. The rover is never a bit following and a bit backing up."
5. **States or transitions?** "Sort these."
   Interactive: `Sort` with buckets "State (something the robot keeps doing)" and "Transition (something that happens)". Items: "Follow the line" (state), "Back up" (state), "Turn around" (state), "Charging" (state), "The bumper is pressed" (transition), "Half a second has passed" (transition), "The line sensors see tape" (transition), "The battery drops below 20%" (transition). Explain: "A state lasts; a transition is a moment. If you can say 'while ...', it is a state. If you can say 'when ...', it is a transition."
6. **Read the code.** "Here is the same machine in Python. One variable, `state`, holds the name of the state in charge. Each pass of the loop runs one branch of the chain."

   ```python
   from toolbox import line_error

   state = "follow"
   started = clock()

   while True:
       if state == "follow":
           robot.led(0, 1, 0)                       # green
           robot.drive(0.3, 3 * line_error())
           if robot.bumper():
               state = "back up"
               started = clock()
       elif state == "back up":
           robot.led(1, 0, 0)                       # red
           robot.drive(-0.2, 0)
           if clock() - started > 0.5:
               state = "turn around"
               started = clock()
       elif state == "turn around":
           robot.led(1, 0.6, 0)                     # amber
           robot.drive(0, 2)
           if clock() - started > 1 and min(robot.line()) < 0.5:
               state = "follow"
               started = clock()
       plot("state", state)
       sleep(0.02)
   ```

   Text under it: "A plain P follower at 0.3 m/s keeps the program short; your race gains would work too. `min(robot.line()) < 0.5` is true when the darkest line sensor sees tape (4.4's `min`). `and` needs both conditions to be true."
   Interactive: `Quiz` "Why does every transition also set `started = clock()`?" Options: (a) "So the new state can tell how long it has been running" (correct) (b) "To restart the program's clock" — feedback: "`clock()` keeps counting from the start of the program. `started` remembers when this state began, and `clock() - started` is how long ago that was." (c) "Python needs it after every `if`" — feedback: "It is not a Python rule. Leave it out, and 'back up' would measure from an older moment and end on its first pass." Explain: "`started` is the state's stopwatch. 'Back up' ends when its stopwatch passes 0.5 s; 'turn around' must run for at least 1 s before tape can end it."
7. **Code it: the missing arrow.** "This version is missing one transition. Run it, find which, and add it."
   Interactive: `CodeLab` (see Code).
8. **Break it: no guard.** "What if 'turn around' ended as soon as the sensors saw tape, without waiting a second?"
   Interactive: `PredictPanel` wrapping the lab's "No guard" variant (read-only; the transition is `if min(robot.line()) < 0.5:`). Options: (a) "The same, a little quicker" — feedback: "Look at where the sensors are when the turn begins." (b) "It turns round and follows the line away from the box" — feedback: "It never gets round." (c) "It rattles against the box" (correct). Run: the sensors are still over the tape when the turn begins, so 'turn around' ends on its first pass, 'follow' drives straight back into the box, 'back up' runs for half a second, and round it goes. It changes state three times a second and never leaves the box's east face; the state lane looks like a barcode. Explain: "A transition that is already true when its state begins fires at once. The one-second guard gives the turn time to carry the sensors off the tape, so the next tape they find is the line behind the rover."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `line-race`).
11. **Recall question 3** (brings back `first-loop`).

### Code

World `box-on-line` (widgets.md section 6) with its two goals for this lesson, "east" and "west", where the rover's centre sits when its bumper meets each face of the box. Cargo rover, line noise off. `machine` (C10): states `["follow", "back up", "turn around"]`, arrows as step 4, so a `StateMachineView` sits beside the viewport and lights up from `plot("state", ...)`. `toolbox: ["line_error"]`. `recorder: ["state", "line", "bumper"]`. `maxTime: 40`. Variants: "Box on the line" (judged) and "No guard" (step 8 only, not judged).

Starter: step 6's program with the last branch cut short:

```python
    elif state == "turn around":
        robot.led(1, 0.6, 0)                     # amber
        robot.drive(0, 2)
        # How does this state end? Add the transition.
```

Reference solution: step 6's program.

- **Pass criteria.** `reach`, goals `["east", "west"]` in that order (label "Met the box from both sides"); C18 `visited`, states `["follow", "back up", "turn around"]`. The reference meets the east face at 8.8 s and the west face at 29 s, and the east face again at 50 s if left running.
- **Hints.** (1) "When should turning round stop? When the sensors find the tape again." (2) "At the start of the turn the sensors are still over the tape. Also wait until the turn has run for a second: `clock() - started > 1`." (3) The three lines: `if clock() - started > 1 and min(robot.line()) < 0.5:`, then `state = "follow"` and `started = clock()`, indented under it.
- **Likely wrong programs and what the learner sees.**
  - The starter run unchanged: it spins beside the box for the rest of the run; the state lane is one long amber band, and the note says "Your rover spent 31 s in 'turn around' and never left it. Every state needs a way out." (C18)
  - No guard, `if min(robot.line()) < 0.5:`: it rattles against the box (step 8); the note says "Your rover changed state 3 times a second. A transition may be true the moment its state begins."
  - `or` in place of `and`: the same rattle, because the tape is under the sensors when the turn begins. The note adds: "`or` is true when either condition is; you need both."
  - Ending the turn on `line_error() == 0`: that is already true a second into the turn, once both outer sensors are off the tape, so the turn ends partway round and the rover drives off across the floor. `line_error()` is 0 both when the rover is centred on the tape and when it sees no tape at all (5.4).

### Questions

1. (This lesson) "A robot vacuum's program has these parts. Which one is a transition?"
   - "The battery drops below 20%" (correct)
   - "Driving back to the dock" — feedback: "That lasts until something happens: it is a state."
   - "Charging" — feedback: "Also a state. The robot keeps doing it until something tells it to stop."
   Explain: "A transition is a moment, written as a condition: when the battery drops below 20%, change from cleaning to going home."
2. (Brings back `line-race`) "Why did the race program push against the box forever?"
   - "It reads only the line sensors, and with the box in front the tape is still under them" (correct)
   - "Its KD was too large" — feedback: "D only shapes how it steers. Nothing in the program reads the bumper or the range sensor."
   - "The box was too heavy to push" — feedback: "Even a light box would not help: the program never asks whether anything is in the way."
3. (Brings back `first-loop`) "Your loop from 1.5 drove forward while the range was above 0.3 m, then stopped. Seen as a state machine, what are its states and its transition?"
   - "States 'drive' and 'stopped'; the transition is 'the range drops below 0.3 m'" (correct)
   - "One state, 'loop', and no transitions" — feedback: "The rover behaves in two different ways, so there are two states."
   - "States 'sense', 'think' and 'act'" — feedback: "Those are the parts of every pass of a loop (1.1), not ways of behaving."
   Explain: "You wrote your first state machine in 1.5: two states and one arrow. The arrow was the `while` condition."

### Recap

- A state machine has states (ways of behaving) and transitions (when to switch). One state is in charge at a time.
- In Python: a `state` string, an `if`/`elif` chain, and `started = clock()` at every transition so a state can time itself.
- A transition that is already true when its state begins fires at once. Guard it.

### Media

- None beyond the interactives.
- Video idea (later): the three bubbles lighting in step with the rover shuttling round the loop, the state lane building underneath.

---

## 6.2 `priorities`: When behaviours disagree

- **Kind** lab. **Minutes** 15. **Hardware** no.
- **Summary** Clean along the walls with two behaviours, follow the wall and avoid what is ahead; decide which one wins, then stop them fighting.
- **Objective.** The learner can describe a behaviour as a small piece of control with one job; combine two behaviours with a priority written as the order of an `if`/`elif` chain; recognise flicker in a state lane and tell whether noise causes it; and remove it with hysteresis, choosing the gap between the two thresholds from the reading's spread.
- **Prerequisites.** `state-machines`, `noise`.
- **Python introduced.** None new. The order of an `if`/`elif` chain decides which true condition wins.

### Steps

1. **Watch it fail.** "A robot vacuum starts by cleaning along the walls, where dust collects. Here is a wall follower: P control, as in 5.2, holding the right-hand wall 0.20 m from the rover's centre."
   Interactive: read-only `CodeLab` (`scene="edge-room"`, `autoRun`, `maxTime: 15`, `recorder: ["wheels", "range", "bumper"]`):

   ```python
   while True:
       side = robot.scan()[27]                # the reading pointing right (27 × 10° = 270°)
       robot.drive(0.25, 3 * (0.20 - side))   # too close: turn left; too far: turn right
       sleep(0.05)
   ```

   The rover follows the bottom wall smoothly, reaches the corner at about 5 s, touches the end wall at 5.7 s and pushes into the corner for the rest of the run, bumper lane red. Text: "It looks only to its right. The wall in front is not its job."
2. **Name it.** "A small piece of control that does one job is a <Term>behaviour</Term>. 'Follow the wall' is one. The rover needs a second: 'avoid', which turns left on the spot while the range sensor reads under 0.30 m."
3. **Predict: who wins?** "At the corner, 'follow' says turn right, toward the wall. 'Avoid' says turn left."
   Interactive: `Quiz` "Which should win?" Options: (a) "Avoid" (correct) (b) "Follow" — feedback: "Following into a wall ends in a crash. Staying safe comes before doing the job." (c) "Add the two turns together" — feedback: "That can work, but when two behaviours pull equally hard in opposite directions they cancel, and the rover drives straight on. More in the box after the next task." Explain: "Which behaviour wins when two want different commands is its <Term>priority</Term>. In code, priority is the order of the checks: in an `if`/`elif` chain the first true condition decides, and the ones after it are never looked at."
4. **Code it: put the checks in order.** "Both behaviours are in this program, but the rover still drives into the corner. Fix it."
   Interactive: `CodeLab`, task 1 (see Code).
5. **Look at a corner.** "Your rover laps the room. Watch its state lane in a corner."
   Interactive: `PredictPanel` wrapping a replay of the learner's passing run, the state lane zoomed on the first corner, with a "Noise off" switch on the replay. Question: "The state flips between follow and avoid a dozen times or more in each corner. Why?" Options: (a) "The range sensor is noisy" — feedback: "Switch the noise off and run it again." (b) "Each behaviour undoes the other: avoid turns until the reading is a little over 0.30 m, then follow steers back toward the wall, and the reading drops under 0.30 m again" (correct) (c) "The loop is too slow" — feedback: "A faster loop catches each crossing sooner and flips even more often." Run: with the noise off the flicker stays (in our runs, 148 changes in 40 s with noise off against 112 to 132 with it on). Explain: "Avoid hands control back the moment the reading crosses 0.30 m, at exactly the spot where follow wants to turn back. The two behaviours trade the rover back and forth: 61 to 83 changes of state a lap. A real vacuum doing this jerks, wears its gearbox and looks broken."
6. **Play: the status light.** "Here is the same trouble in its plainest form. The rover is parked 0.30 m from a wall. Its status light should turn red when anything is closer than 0.30 m."
   Interactive: `FilterScope` (`signal: "still"`, `distance: 0.30`, `noise: 0.01`, `rate: 20`, `threshold: { on: 0.30, gap: [0, 0.05] }`, `gate: { type: "tried-thresholds" }`). With one threshold, the light flickers about 10 times a second: every reading has an even chance of landing either side of 0.30 m. Switch on "Two thresholds" with a gap of 6 cm (red below 0.27 m, green again only above 0.33 m) and the light holds, changing about once every 37 s on average. Explain: "About two thirds of readings land within one spread of the true distance (4.2), and almost all, 997 in 1,000, within three spreads: here 3 cm. Put the two thresholds further apart than that, and noise alone almost never carries a reading across both."
7. **Name it.** "<Term>hysteresis</Term>: using two thresholds, one to switch on and another to switch back, so a wobbling signal cannot make the robot flicker. The robot must remember which side of the gap it is on, which is exactly what a state remembers."
8. **Code it: two thresholds at the corners.** "Turn away below 0.30 m, as before, but hand control back only above 0.45 m."
   Interactive: `CodeLab`, task 2 (see Code).
9. **Other ways to combine behaviours.** `Reveal` "Why not add the commands?": "Adding behaviours' commands together, called blending, is smooth when they roughly agree and fails when they pull equally in opposite directions. In 1986 Rodney Brooks, then at MIT, published a way of building robots from layers of simple behaviours in which a higher layer can override, or 'subsume', a lower one: priority, built into the design. The first Roomba vacuum, sold in 2002 by iRobot, a company he co-founded, ran on behaviours of this kind."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `state-machines`).
12. **Recall question 3** (brings back `noise`).

### Code

World `edge-room` (widgets.md section 6): 2.0 × 1.4 m, empty, start 0.20 m from the bottom wall facing along it. Standard rover; range noise 0.01 m; scanner 36 with noise 0.01 m. Four checkpoints, `right` (0.8, 0), `top` (0, 0.5), `left` (−0.8, 0) and `home` (the start, (−0.5, −0.5)), radius 0.15 m, drawn as faint ticks. `recorder: ["state", "range", "wheels"]`. `machine`: states `["follow", "avoid"]`, arrows follow → avoid "range < 0.30 m" and avoid → follow "range > 0.30 m" (task 2: "range > 0.45 m"). `maxTime: 30`. `storageKey: "edge-cleaner"`: task 2 opens with the learner's task 1 program.

**Task 1 (step 4): priority.**

Starter:

```python
state = "follow"

while True:
    side = robot.scan()[27]      # distance to the wall on the right
    ahead = robot.range()        # distance to anything in front
    # Decide which behaviour is in charge: the first true condition wins.
    if side < 1.0:
        state = "follow"
    elif ahead < 0.30:
        state = "avoid"
    # Act on the decision.
    if state == "follow":
        robot.led(0, 1, 0)
        robot.drive(0.25, 3 * (0.20 - side))
    elif state == "avoid":
        robot.led(1, 0.6, 0)
        robot.drive(0, 2)
    plot("state", state)
    sleep(0.05)
```

Reference solution: the two tests swapped, so `ahead < 0.30` is checked first:

```python
    if ahead < 0.30:
        state = "avoid"
    elif side < 1.0:
        state = "follow"
```

- **Pass criteria.** `reach`, goals `["right", "top", "left", "home"]` in that order (label "Once round the room"); `no-collisions`. The starter touches the end wall at 5.7 s and fails both. The reference is home at about 22 s without a touch.
- **Hints.** (1) "Along every wall, `side` is about 0.20 m, so `side < 1.0` is always true. What does that do to the `elif` after it?" (2) "The first true condition wins. Which behaviour must win when both want control?" (3) "Swap the two tests: `if ahead < 0.30:` first, then `elif side < 1.0:`."
- **Likely wrong programs and what the learner sees.**
  - Avoid added as a second, separate `if` after the chain's `if`/`elif` (two `if`s that both set `state`): works, because the later assignment overrides the earlier one, but the note says "Both of your tests set `state`, and the last one wins. That is a priority too, written upside down. An `if`/`elif` chain with the most important test first is easier to read."
  - `robot.drive(0, -2)` in avoid: it turns right, toward the wall it is following. It never touches anything, but it is slow round the first corner and lost at the second, so the lap check fails.

**Task 2 (step 8): hysteresis.**

Reference solution, replacing the decision:

```python
    if state == "follow" and ahead < 0.30:
        state = "avoid"
    elif state == "avoid" and ahead > 0.45:
        state = "follow"
```

- **Pass criteria.** As task 1, plus C18 `state-changes`, `max: 30`, `until: "home"` (label "No more than 30 changes of state in the lap"). The reference changes state 22 times in its lap (5 or 6 per corner) and is home at about 22 s. Task 1's single threshold changes 61 to 83 times and fails. Any switch-back from 0.45 to 0.8 m passes (14 to 22 changes); from 1.0 m up the rover loses the wall.
- **Hints.** (1) "Switch to avoid below 0.30 m, as now. When should avoid hand back? Not at the same number." (2) "Each test must know which state the rover is in: `if state == "follow" and ahead < 0.30:`." (3) The four lines above.
- **Likely wrong programs and what the learner sees.**
  - The two thresholds without the `state ==` part (`if ahead < 0.30: ... elif ahead > 0.45: ...`): between 0.30 and 0.45 m neither test is true, so `state` keeps its value. This is hysteresis too and passes; the note says "That works: between your thresholds nothing changes, so the state remembers."
  - Thresholds the wrong way round (`ahead < 0.45` to start avoiding, `ahead > 0.30` to stop): while the range is between 0.30 and 0.45 m both tests come true in turn, so the state flips on every pass, about 226 times in one lap, and the check fails with the count.
  - A switch-back of 1.0 m or more: no flicker, but the rover turns until it faces across the room and loses the wall, and the lap check fails ("Missed checkpoint top").

### Questions

1. (This lesson) "A status light turns red below 0.25 m and back to green above 0.35 m. It is green, and the reading wobbles between 0.28 and 0.32 m for a minute. How many times does the light change?" `NumericAnswer` answer 0, tolerance 0. Explain: "Turning red needs a reading below 0.25 m, and none comes. The light stays green: that is what the gap is for."
2. (Brings back `state-machines`) "In an `if`/`elif` chain, the first and the third conditions are both true. Which branch runs?"
   - "Only the first" (correct)
   - "The first and the third" — feedback: "That would be two separate `if`s. In a chain, once one branch runs, the rest are skipped."
   - "Only the third" — feedback: "The chain is read from the top, and the first true condition wins."
3. (Brings back `noise`) "Readings of a still wall have a spread of 1 cm. About how far apart should two thresholds be, so that noise alone almost never carries a reading across both?"
   - "About 6 cm: 3 cm either side of the true distance" (correct)
   - "About 1 cm" — feedback: "Readings land more than one spread from the truth about a third of the time."
   - "About 50 cm" — feedback: "That stops the flicker, but a robot that waits 50 cm to change its mind reacts late."
   Explain: "Almost every reading lands within three spreads of the truth. A gap a little wider than six spreads' worth (3 cm either side) holds against noise and still reacts quickly."

### Recap

- A behaviour does one job. When two want different commands, priority decides, and in code priority is the order of the checks.
- Flicker at a threshold can come from noise or from the robot's own motion. Two thresholds, one to switch and one to switch back, stop it either way.
- Set the gap between the thresholds wider than the reading's wobble: about three spreads either side.

### Media

- None beyond the interactives.

---

## 6.3 `getting-unstuck`: Getting unstuck

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Free a wandering rover from two traps: a stool its sensor looks straight through, and a pocket where it repeats the same move forever.
- **Objective.** The learner can explain why a range sensor can report a clear path while the robot is blocked; add a recovery behaviour triggered by the bumper; recognise a loop in which every state looks fine but the robot makes no progress; and add a timeout on progress with an escape that does something different.
- **Prerequisites.** `priorities`, `counting-turns`, `blind-spots`.
- **Python introduced.** `import random`, `random.uniform(a, b)`, `random.choice([-1, 1])`; `robot.beep(hz, seconds)`.

### Steps

1. **Watch it fail: the stool.** "This is a vacuum's wander: drive forward; when something is under 0.30 m ahead, turn on the spot by a random amount and keep turning until the way ahead is clear past 0.45 m (the two thresholds from 6.2). A stool stands in the middle of the room."
   Interactive: `CodeLab`, task 1, run first with its starter (see Code), `scene` variant "Stool". The rover drives at the stool, its range ray passing between the two front legs, and at 1.65 s it wedges between them. The range reads 0.76 m, clear, for the rest of the run; the wheel lane stays at full forward; the bumper lane is solid red; the strip's status reads "Stuck" at 22 s.
2. **Why did it not stop?** "The legs are 15 cm apart. The rover is 18 cm wide."
   Interactive: `Quiz` "Why did the range sensor not see the legs?" Options: (a) "Its cone is narrow, and from close up it looks straight between the two legs at the far wall" (correct) (b) "Stool legs do not reflect" — feedback: "They reflect fine. Further back, the edge of the cone touched them; up close, the cone fits between them." (c) "It was going too fast to stop" — feedback: "It never tried to stop: the reading stayed above 0.30 m the whole way." Explain: "As in 4.1, a sensor reports what its beam hits. A gap narrower than the robot can still be wider than the beam. The bumper does not guess: it reports contact."
   Text: "The `random.uniform(0.8, 2.4)` in this program picks a number between 0.8 and 2.4, different each time: turning at 2 rad/s, that is a quarter to three quarters of a full turn. A vacuum that always turned the same amount would retrace the same lines. The code lab seeds the random numbers for each run (api-requests.md A2), so a run replays exactly."
3. **Name it.** "What a robot does when it detects that it is stuck is its <Term>recovery behaviour</Term>. A simple one: back off a little, then turn."
4. **Code it: back off when pressed.** "When the bumper is pressed while exploring, back up for 0.3 s, then turn as usual."
   Interactive: `CodeLab`, task 1 (see Code). Pass: never stuck, in the stool room.
5. **Watch it fail: the pocket.** "Your rover is free of the stool. Now start it in the gap beside a box."
   Interactive: `PredictPanel` wrapping task 1's "Pocket" variant run with the learner's passing program. Options: (a) "It wanders out into the room" — feedback: "Watch the state lane." (b) "It wedges, as at the stool" — feedback: "The bumper rule backs it off each time." (c) "It keeps moving but goes nowhere" (correct). Run: every 3.6 s the same thing happens. It explores for a fifth of a second, its side clips the box's corner, it backs up, it turns, and the turn ends facing the same way as last time, where the range reads about 1.4 m: the cone slips past the corner, but the rover's body does not. The status reads "Stuck" at about 22 s. In our runs it is stuck in 19 seeds of 20. Explain: "Each state does its job, and each transition fires correctly. Together they make a loop: the same situation, the same response, the same result. The bumper cannot catch this, because the rover is not pressed for long. It needs something that notices it is getting nowhere."
6. **Name it.** "A <Term>timeout</Term> is a limit on how long something may take before the robot gives up and does something else. Here, the limit is on progress: if 10 s pass without one full second of driving freely, the robot is stuck, whatever its states say."
7. **Code it: a timeout and an escape.** "Keep `last_good`, the last time the rover had been exploring for a full second. If 10 s pass without that, beep and escape: back up for longer (0.6 s), then turn a random way."
   Interactive: `CodeLab`, task 2 (see Code). Pass: never stuck, in the stool room and in three pocket seeds.
8. **Why random?** "Does the escape need to turn a random way, or would always left do?"
   Interactive: `Quiz` "In 20 pocket seeds, the timeout with an escape that always turns left freed the rover in 18. Turning a random way freed it in 20. What does that say?" Options: (a) "The timeout does most of the work; randomness makes the next try differ from the last" (correct) (b) "Random turns are always better" — feedback: "Not always: random turns make a run harder to predict. Here they help because the trap depends on the rover repeating itself." (c) "Left turns are unlucky" — feedback: "Nothing is wrong with left. Repeating the same response to the same situation is the problem." Explain: "A trap like the pocket works because the robot does the same thing every time. Detecting no progress tells it to try something; making that something different from last time gets it out."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `priorities`).
11. **Recall question 3** (brings back `counting-turns`).
12. **Optional hardware** (callout; see below).

### Code

Standard rover, range noise 0.01 m, cone 12° either side. `recorder: ["state", "range", "bumper", "wheels"]`. `maxTime: 90`. `storageKey: "vacuum"`, shared with 6.5. `machine` (task 1): states `["explore", "back up", "turn"]`; (task 2): adds `"escape"`. Variants (C3): "Stool" (`stool-room`), and in task 2 also "Pocket 1" to "Pocket 3" (`pocket-room`, seeds 1 to 3). Step 5 uses task 1 with a "Pocket" variant that is shown but not judged.

**Task 1 (steps 1 and 4): the bumper.**

Starter:

```python
import random

state = "explore"
started = clock()
turn_time = 0

while True:
    distance = robot.range()
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.4, 0)
        if distance < 0.30:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)   # a quarter to three quarters of a turn
    elif state == "turn":
        robot.led(1, 0.6, 0)
        robot.drive(0, 2)
        if clock() - started > turn_time and distance > 0.45:
            state = "explore"
            started = clock()
    plot("state", state)
    sleep(0.05)
```

Reference solution: the explore branch checks the bumper first, and a new state backs up:

```python
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.4, 0)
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
        ...                                        # as the starter
```

- **Pass criteria.** "Stool": S14 `never-stuck`, `window: 20`, `minMove: 0.05` (label "Never stuck for 20 s"). The starter wedges at 1.65 s and fails at 22 s. The reference backs off at 1.65 s and wanders on, covering about half to two thirds of the room in 90 s.
- **Hints.** (1) "Which sensor knows the rover is touching something? Check it in the explore branch, before the range." (2) "Backing off is a state of its own, with a timer, like 'back up' in 6.1." (3) The `back up` branch above, and the `if robot.bumper():` lines in explore.
- **Likely wrong programs and what the learner sees.**
  - The bumper checked after the range (`if distance < 0.30: ... elif robot.bumper(): ...`): passes here, because wedged at the stool the range reads 0.76 m. The note says "Your bumper check comes second. Put it first: when the rover is touching something, that matters more than what is 0.3 m away."
  - `back up` that never ends (no timer): reverses until the back of the rover meets a wall, and stays pressed there for the rest of the run. The note says "Your rover never left 'back up'. Every state needs a way out."

**Task 2 (step 7): the timeout.**

Reference solution:

```python
import random

state = "explore"
started = clock()
turn_time = 0
direction = 1          # 1 turns left, -1 turns right
last_good = clock()    # the last time the rover had a full second of free driving

while True:
    distance = robot.range()
    if clock() - last_good > 10:                 # timeout: 10 s with no progress
        robot.beep(440, 0.2)
        state = "escape"
        started = clock()
        last_good = clock()
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.4, 0)
        if clock() - started > 1:
            last_good = clock()                  # a full second of driving: progress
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
    elif state == "escape":
        robot.led(0.6, 0, 1)
        robot.drive(-0.2, 0)                     # back off further than usual
        if clock() - started > 0.6:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
            direction = random.choice([-1, 1])   # either way
    elif state == "turn":
        robot.led(1, 0.6, 0)
        robot.drive(0, 2 * direction)
        if clock() - started > turn_time and distance > 0.45:
            state = "explore"
            started = clock()
            direction = 1
    plot("state", state)
    sleep(0.05)
```

- **Pass criteria.** In "Stool" and in "Pocket 1" to "Pocket 3": `never-stuck`, `window: 20`, `minMove: 0.05`. Task 1's program is stuck in the pocket at about 22 to 36 s in 19 seeds of 20; the reference is never stuck in 20 of 20 and covers 40% to 70% of the pocket room in 120 s.
- **Hints.** (1) "Progress here means a full second of exploring. Each time explore has run for more than a second, set `last_good = clock()`." (2) "At the top of the loop, before the chain: if more than 10 s have passed since `last_good`, change to 'escape', and set `last_good` again so the next timeout is 10 s later." (3) The `escape` branch above, and `robot.drive(0, 2 * direction)` in turn.
- **Likely wrong programs and what the learner sees.**
  - `last_good` never updated in explore: the timeout fires every 10 s wherever the rover is, even on open floor. It still passes here; 6.4 uses exactly this bug as its exercise.
  - `last_good` not reset when the timeout fires: once 10 s have passed the condition stays true, so every pass restarts 'escape', its stopwatch never reaches 0.6 s, and the rover reverses into a wall and stays there. "Your rover spent the last 80 s in 'escape'."
  - The escape turning left only: passes in most seeds (in our runs, 18 of 20) and fails some; the hint points at step 8.

### Questions

1. (This lesson) "The timeout counts 10 s without a full second of exploring. Which of these does it catch?"
   - "Clipping the same box corner every 3.6 s" (correct)
   - "Pushing between two stool legs, in 'explore', with no bumper rule" — feedback: "That is 'explore' lasting more than a second, so the timeout counts it as progress. The bumper catches this one."
   - "Cleaning an open floor" — feedback: "Long stretches of free driving keep resetting it, as they should."
   Explain: "Each detector catches one kind of stuck. The bumper catches being pressed; the timeout catches loops. A robot vacuum needs both."
2. (Brings back `priorities`) "The bumper is pressed and the range reads 0.76 m. Which should the program believe?"
   - "The bumper: it reports contact directly, while the range sensor can look past a thin leg" (correct)
   - "The range sensor: it is more precise" — feedback: "It is precise about what its beam hits, and its beam missed the legs."
   - "Neither: wait for them to agree" — feedback: "A wedged rover can wait forever."
3. (Brings back `counting-turns`) "Wedged between the stool legs for 30 s, the rover's encoders, converted to distance as in 3.4, report about 12 m. Why?"
   - "Encoders count wheel turns, and the wheels kept turning at 0.4 m/s while the rover went nowhere" (correct)
   - "The encoders are broken" — feedback: "They counted correctly: 0.4 m/s × 30 s = 12 m of wheel turning."
   - "The rover slid 12 m along the legs" — feedback: "It did not move at all. Encoders measure the wheels, not the robot."
   Explain: "Encoders cannot tell turning from moving. That is why the stuck detectors here use the bumper and a timeout, not the encoders."

### Recap

- A clear reading does not mean a clear path: a beam can pass through a gap the robot cannot.
- A recovery behaviour gets a robot out of trouble: back off, then turn. Trigger it from the sensor that knows: the bumper.
- A robot can move all the time and get nowhere. A timeout on progress notices, and an escape that differs from last time gets it out.

### Media

- None beyond the interactives.
- Video idea (later): the pocket loop at quarter speed with the cone drawn, showing the beam slipping past the box's corner while the body clips it, three cycles in a row.

### Optional hardware

Any robot with a distance sensor (tier 1). Clear a space about 2 m across and make a trap from what you have: two books standing 15 cm apart, or a chair whose legs are closer together than your robot is wide. Run the task 1 starter and time how long it stays trapped (stop it after 30 s), then run your task 2 program and time the escape. Most tier 1 kits have no bumper switch; on those, `robot.bumper()` stops the program with "This robot has no bumper." Remove the bumper lines and add a second timeout instead: 'explore' may last at most 8 s, because in a space 2 m across a straight run never takes longer at 0.4 m/s, so anything longer means the robot is pushing against something it cannot see.

---

## 6.4 `reading-the-record`: Reading the flight record

- **Kind** lesson. **Minutes** 13. **Hardware** no.
- **Summary** Learn a method for finding out why a run went wrong, by reading what the robot sensed, decided and did at the moment it went wrong.
- **Objective.** The learner can use a flight record to find the moment a run went wrong, read every lane at that moment, name the rule in the code that fired or failed to fire, and fix a bug in a state machine from that evidence; and can write a two-sentence explanation of one moment in a run.
- **Prerequisites.** `getting-unstuck`.
- **Python introduced.** None new.

### Steps

1. **Where do you start?** "A vacuum got stuck. Here is its record: the room replay on top, the lanes underneath."
   Interactive: `FlightRecorder` (`mode: "full"`, `source`: the replay of 6.3 task 1's program in "Pocket 1", `lanes: ["state", "range", "bumper", "wheels"]`), with a `Quiz` under it: "What do you do first?" Options: (a) "Read the program from the top" — feedback: "The program is the same on every pass. The record tells you which pass went wrong." (b) "Find the moment it went wrong in the record" (correct) (c) "Change a number and run it again" — feedback: "That is the last step. Without knowing why, you are guessing." Explain: "The record already holds the answer. Start where the trouble starts."
2. **Name it.** "Everything the robot sensed, decided and commanded, kept so that you can replay it, is its <Term>flight record</Term>. Aircraft carry one for the same reason: after something goes wrong, nobody has to guess what happened."
3. **The method.** "Put the steps in order."
   Interactive: `Order`: (1) "Find the symptom and its time: the contact, the stuck mark, the fall." (2) "Step back to the last change of state before it." (3) "Read every lane at that moment: what did the robot sense, and what did it command?" (4) "Find the rule in the program that fired, or should have fired, and check it against those readings." (5) "Change one thing, run again, and compare the records." Explain: "Symptom, state, senses, rule, test. The same five steps work on every robot in this course."
4. **Practice: find the moment.** "This record is the stool run from 6.3. Find the moment the rover became stuck."
   Interactive: `FlightRecorder` (`mode: "full"`, the replay of 6.3 task 1's starter in "Stool", lanes `["state", "range", "bumper", "wheels"]`, `pickMoment: { prompt: "Scrub to the moment it became stuck and tap 'This is the moment'.", window: [1.5, 2.0], feedback: { inside: "Yes: at 1.65 s the bumper lane turns red and never goes back.", outside: "Look for where the bumper lane turns red and stays red." } }`).
   Then `Quiz` "At 1.65 s the range lane reads 0.76 m and the bumper lane is red. Which rule kept the wheels at full forward?" Options: (a) "Explore keeps driving while the range is above 0.30 m, and nothing in the program reads the bumper" (correct) (b) "The turn never ended" — feedback: "The state lane is 'explore' from the start; no turn began." (c) "The wheels were jammed" — feedback: "The wheel lane shows full forward the whole time: the program asked for it." Explain: "Symptom at 1.65 s, no state change before it, senses say 'clear' and 'pressed', and the only rule that reads anything reads the range. Cause: the program trusts a beam that passed between the legs."
5. **Practice: what went wrong?** "Two short replays from this chapter."
   Interactive: `ClipQuiz` (replay: 6.1's "No guard" program on `box-on-line`, `duration: 14`, lanes `["state", "line", "bumper"]`). Question: "Why does the state lane flicker against the box?" Options: "The turn's exit is already true when the turn begins: the sensors are still over the tape" (correct, lesson `state-machines`); "The bumper is noisy" — feedback: "The bumper lane is solid while it pushes. Look at the line lane at the start of each turn." (lesson `state-machines`); "The box keeps moving" — feedback: "The box is fixed. The rover is the thing moving." `cause`: the first turn, at 8.8 s, ringed at the sensors, label "Turn begins with tape under the sensors, so it ends at once."
   Interactive: `ClipQuiz` (replay: 6.2 task 1's reference in `edge-room`, `duration: 8`, lanes `["state", "range"]`). Question: "At 5 s the state lane flickers between follow and avoid. What do the lanes show?" Options: "The range crosses 0.30 m again and again as the two behaviours hand the rover back and forth" (correct, lesson `priorities`); "The range sensor stopped working" — feedback: "Its readings are steady; it is the rover's heading that keeps changing." (lesson `priorities`); "The scanner and the range sensor disagree" — feedback: "They measure different directions. Look at the range lane against the 0.30 m line." `cause`: the first corner at 4.9 s, label "One threshold, two behaviours: each crossing hands control over."
6. **Code it: find the bug.** "Someone's vacuum turns around in the middle of an open floor, over and over. Use the method, then fix it."
   Interactive: `CodeLab` (see Code), with the recorder in full mode under it.
7. **Explain one moment.** "Pick the moment the bug showed itself in your first run and explain it in two or three sentences."
   Interactive: `ExplainMoment` attached to the lab (at least 15 words). Gate: written. Example answer shown after saving: "At 10.0 s, in the middle of the floor with the range at 1.6 m, the state changes from explore to escape. The timeout fired because `last_good` was still 0: explore had been running for 9 s, but the line that records progress was missing, so the robot thought it had been stuck all along."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `getting-unstuck`).
10. **Recall question 3** (brings back `proportional`).

### Code

World `open-room` (widgets.md section 6): 2.4 × 2.0 m, empty. Standard rover. `recorder: ["state", "range", "bumper", "wheels"]`, with the recorder in full mode. `maxTime: 60`. Not saved to the shared `vacuum` key: this is someone else's program.

Starter: 6.3 task 2's reference with one line removed, the progress update in explore:

```python
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.4, 0)
        if robot.bumper():
            state = "back up"
            started = clock()
        elif distance < 0.30:
            ...
```

Reference solution: the line put back (`if clock() - started > 1: last_good = clock()` in explore).

- **Pass criteria.** C18 `state-count`, `state: "escape"`, `max: 1` (label "Escaped at most once in a minute of open floor"). The starter escapes at 10, 20, 30, 40 and 50 s (the timeout restarts at each escape, and nothing else resets it) and fails. The reference never escapes in this room in 60 s (8 seeds of 8).
- **Hints.** (1) "Find the first escape in the record. What were the range and the bumper doing in the second before it? If nothing was near, which rule could have sent it there?" (2) "The timeout fires when `clock() - last_good > 10`. Where in the program does `last_good` change?" (3) "Explore should record progress: `if clock() - started > 1:` then `last_good = clock()`."
- **Likely wrong programs and what the learner sees.**
  - Timeout raised to 100 s to hide it: passes this check (no escape in 60 s), but the note says "You raised the limit instead of finding why it fired. With 100 s, the pocket from 6.3 traps the rover for over a minute and a half." (The pocket loop runs uninterrupted for 100 s.)
  - `last_good = clock()` on every pass of explore (no one-second test): passes here, but a rover that explores for a fifth of a second before each bump, as in the pocket, never times out. The note says "Now every pass of explore counts as progress, even a fifth of a second before a bump. Count only a full second."

### Questions

1. (This lesson) "You have found the symptom: at 31.2 s the rover touched a wall. What is the next step of the method?"
   - "Step back to the last change of state before 31.2 s" (correct)
   - "Read the whole program again" — feedback: "Later. First find which state was in charge and what it saw."
   - "Lower the speed and run again" — feedback: "Testing a change is the last step, once you know the cause."
2. (Brings back `getting-unstuck`) "A record's state lane repeats 'explore, back up, turn' every 3.6 s for 40 s, and the rover's position hardly changes. What kind of stuck is this, and what catches it?"
   - "A loop; a timeout on progress catches it" (correct)
   - "A wedge; the bumper catches it" — feedback: "The bumper lane pulses once a cycle and the rover backs off each time, so the bumper rule is already working."
   - "Noise at a threshold; hysteresis fixes it" — feedback: "Flicker changes state many times a second. This repeats a whole sequence every few seconds."
3. (Brings back `proportional`) "In 5.2's record at a gain of 20, the wheel lane buzzes after the rover has parked, while the range lane wobbles by about 1 cm. What does the record tell you?"
   - "The controller turns the sensor's wobble into a wheel wobble, and the bigger the gain, the bigger the buzz" (correct)
   - "The wheels are faulty" — feedback: "The commanded speed buzzes too. The wheels do what they are told."
   - "The rover has not parked yet" — feedback: "The range is steady at 0.30 m apart from the noise. Read the wheel lane against the range lane."

### Recap

- A flight record holds what the robot sensed, decided and commanded, so you never have to guess.
- The method: symptom, the state before it, every lane at that moment, the rule that fired, then one change and a new run.
- Fix the cause, not the symptom: raising a limit until a bug stops showing hides it.

### Media

- None beyond the interactives.

---

## 6.5 `robot-vacuum`: Project: robot vacuum

- **Kind** project. **Minutes** 45. **Hardware** yes.
- **Summary** Build a robot vacuum that cleans most of ten rooms it has never seen, never gets stuck, and never falls down the stairs.
- **Objective.** The learner can combine states, priorities, recovery and a timeout into one program; add a sensor-triggered behaviour with the highest priority; test in one room before ten; find from the record why a run failed and fix the cause; and explain one moment of a run in terms of the states and the readings that drove them.
- **Prerequisites.** `reading-the-record`, `follow-the-line`.
- **Python introduced.** `or` (either condition is enough).

### Steps

1. **The brief.** "Clean rooms you have never seen. Each room is 2.4 to 3.0 m long and 2.0 to 2.4 m wide, with one or two boxes (one of them 0.3 m from a wall, leaving a gap the rover fits through), one or two stools, and the top of a staircase along one wall: a stretch where the floor ends. A room counts when your vacuum covers 80% of the floor it can reach within 600 simulated seconds (a run takes seconds to compute) and is never stuck for 20 s. You pass with 8 rooms of 10, and no fall in any room: a vacuum that falls down the stairs once is not safe to sell."
   Interactive: a gallery (stage kit) of the practice room and three generated rooms, each with the stairs drawn as a dark hatched strip with a step edge and the floor the rover can reach shaded. No gate.
2. **Predict.** "Your 6.3 vacuum, in the practice room. What happens?"
   Interactive: `PredictPanel` wrapping the project lab's "Practice room" variant run with the learner's program (`storageKey: "vacuum"`). Options: (a) "It cleans 80% of the room" — feedback: "Watch the left wall." (b) "It wedges at a stool" — feedback: "Your bumper rule handles stools." (c) "It drives off the top of the stairs" (correct). Run: it reaches the stairs early (in our runs between 14 and 229 s, half of them within 48 s) and drives straight over the edge. The run ends with "Fell down the stairs at 39.8 s". Explain: "The range sensor looks forward, at walls. The top of a staircase has no wall: the sensor sees straight over it to the wall beyond. Real robot vacuums carry <Term>cliff sensors</Term>, small sensors near the front that look down at the floor. Your rover's line sensors look down too, and over the drop they read dark, 0."
3. **Build and test.** "Add a floor check. Test in the practice room until it passes there, then run all ten."
   Interactive: `CodeLab` (see Code), practice variant first, with the coverage tint and the "Covered" readout live.
4. **Run all ten.** "Press Run all. Ten new rooms."
   Interactive: the code lab's project runner (C9): ten rooms from the generator, a progress line ("Room 3 of 10"), each room's result and replay afterwards, partial results shown room by room. Many first runs lose a room or two to a fall: in our model, the 6.3 program with a floor check added fell in 13 rooms of 60, and in 4 of 10 practice-room seeds.
5. **Read the record of a fall.** "Here is one of those falls. Use the method from 6.4."
   Interactive: `ClipQuiz` (replay: the 6.3 program with a floor check in the practice room, on a seed where it falls in 'escape': seed 4 in our model, falling at 30.6 s; author: pick the seed at `/dev` once built; `duration: 32`, lanes `["state", "line", "wheels"]`). Question: "Which state was the rover in when it went over the edge, and why did the floor check not stop it?" Options: "'escape': it was reversing, and its floor sensors only look ahead" (correct, lesson `reading-the-record`); "'explore': the floor check was too slow" — feedback: "Explore saw the edge earlier and backed off. Read the state lane in the last second." (lesson `getting-unstuck`); "'turn': it turned over the edge" — feedback: "A turn on the spot does not move the rover's centre." (lesson `arcs`). `cause`: the fall at 30.6 s, ringed at the rover's back edge, label "Escape reverses 12 cm onto floor no sensor has looked at."
   Text after answering: "Never drive where your sensors have not looked. 'Back up' after a bump or an edge retraces floor the rover crossed a moment ago, so it is safe. The escape reverses after a turn, onto floor nobody has seen. Escape forwards instead: turn a random way, then drive forward for a second whatever the range says, still watching the bumper and the floor."
6. **Fix and run again.** The same lab. Pass: 8 rooms of 10 and no falls.
7. **Explain a moment.** "Pick one moment in one run, give its time, and explain why your vacuum did what it did."
   Interactive: `ExplainMoment` attached to the lab (at least 15 words). Gate: written. Example answer shown after saving: "At 212.4 s in room 6 the rover is beside the stairs and its left line sensor reads 0. The floor check comes first in explore, so it changed to 'back up', reversed 6 cm along the path it had driven a moment before, and turned away, instead of trusting the range reading of 1.3 m that pointed straight over the edge."
8. **Share it.** "Copy a replay link of your best run." The code lab's replay link (C11), which records the room seeds. No gate.
9. **The failure that leads on: go home.** "At 300 s the battery runs low. The vacuum must go back to its dock, the corner it started from."
   Interactive: `PredictPanel` wrapping a read-only `CodeLab` (`scene="vacuum-practice"`, the reference with a 'go home' state from 300 s that keeps the same wandering rules; the simulator rings the dock when the rover crosses it; `maxTime: 600`). Options: (a) "It turns toward the dock and drives there" — feedback: "Which way is the dock from where it is now? Nothing in the program or its sensors says." (b) "It wanders until it happens to cross the dock" (correct) (c) "It stops where it is" — feedback: "It keeps going: wandering is all it knows." Run: three runs with different seeds; the time from 300 s to crossing the dock differs every time. In 20 of our runs it ranged from no time at all to almost 5 minutes, about a minute in the middle. Explain: "To go home on purpose, a robot has to know where it is and where home is. Your vacuum knows neither. Counting wheel turns can tell it, for a while. That is the next chapter."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `reading-the-record`).
12. **Recall question 3** (brings back `scans`).
13. **Optional hardware** (callout; see below).

### Code

Standard rover; range noise 0.01 m, cone 12° either side; line sensors read 0 over a drop (S14). Practice variant: `vacuum-practice` (widgets.md section 6). Run all: ten worlds from `vacuumRoom(seed)` (S16), drawn when the learner presses Run all from a pool of checked seeds, each recorded in the replay link. `recorder: ["state", "range", "line", "bumper", "wheels"]`. Coverage tint and readout (S14). `maxTime: 600`, run headless with "Skip to the result" (C9). `machine`: states `["explore", "back up", "turn", "escape", "dash"]`. `storageKey: "vacuum"`: the lab opens with the learner's 6.3 program.

Starter (when nothing is saved): 6.3 task 2's reference.

Reference solution:

```python
import random

state = "explore"
started = clock()
turn_time = 0
direction = 1
last_good = clock()

while True:
    distance = robot.range()
    floor_ends = min(robot.line()) < 0.5         # a line sensor sees the drop
    if clock() - last_good > 10:                 # timeout: 10 s with no progress
        robot.beep(440, 0.2)
        state = "escape"
        started = clock()
        turn_time = random.uniform(0.8, 2.4)
        direction = random.choice([-1, 1])
        last_good = clock()
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.4, 0)
        if clock() - started > 1:
            last_good = clock()
        if robot.bumper() or floor_ends:         # touching something, or the floor ends
            state = "back up"
            started = clock()
        elif distance < 0.30:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
    elif state == "back up":
        robot.led(1, 0, 0)
        robot.drive(-0.2, 0)                     # back along the path it came by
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
    elif state == "escape":
        robot.led(0.6, 0, 1)
        robot.drive(0, 2 * direction)            # turn a random way, a random amount
        if clock() - started > turn_time:
            state = "dash"
            started = clock()
    elif state == "dash":
        robot.led(0, 0.6, 1)
        robot.drive(0.4, 0)                      # forward, whatever the range says
        if robot.bumper() or floor_ends:
            state = "back up"
            started = clock()
        elif clock() - started > 1:
            state = "explore"
            started = clock()
    plot("state", state)
    sleep(0.05)
```

- **Pass criteria.** In each room: S14 `coverage`, `min: 0.80`, `by: 600` (label "80% of the floor by 600 s"); `never-stuck`, `window: 20`, `minMove: 0.05`; S14 `no-falls`. The project passes when at least 8 of the 10 rooms meet the first two and no room fails `no-falls`. The reference, over 60 generated rooms: 59 pass, none falls (the one failure is stuck at 194 s); 80% covered at a median of 327 s (quartiles 261 and 384 s, slowest 527 s); 84% to 95% covered by 600 s. In the practice room it passes 9 seeds of 10.
- **Hints.** (1) "What must beat every other rule? Put the floor check where the bumper check is, with `or`: `if robot.bumper() or min(robot.line()) < 0.5:`." (2) "If a room fell, open its record at the fall and read the state lane for the last two seconds. Which way were the wheels turning?" (3) "Never drive where your sensors have not looked. Make the escape turn first and then drive forward for a second (a 'dash'), backing off if the bumper or the floor check fires." With the `escape` and `dash` branches from the reference.
- **Likely wrong programs and what the learner sees.**
  - No floor check: falls in every room, the first usually within a minute or two ("Room 1: fell down the stairs at 14.0 s"). In our model, 60 of 60 rooms, half by 88 s.
  - A floor check in explore, with 6.3's reversing escape: falls in some rooms, always in 'escape' ("Room 4: fell down the stairs at 30.6 s, in 'escape'"). In our model, 13 of 60 rooms.
  - A floor check that stops and waits (`robot.stop()` until the floor comes back): the floor never comes back, because the rover has not moved. "Room 2: stuck at the stairs from 41 s."
  - A `dash` without the floor check: the dash drives over the edge when the escape happens to face the stairs.
  - Turning only until the way is clear, with no random amount (the turn's `clock() - started > turn_time` test removed): the rover turns only far enough to slide along each wall and hugs the edges of the room. In our tests without stairs this covered 49% to 77% in 600 s and passed none of 12 rooms.

### Questions

1. (This project) "Why can the range sensor not see the top of the stairs?"
   - "There is nothing there for its beam to hit: the floor ends, and the beam passes over the edge to the wall beyond" (correct)
   - "The stairs are too far away" — feedback: "The edge can be right in front of the rover. The beam passes over it."
   - "It sees them but the program ignores it" — feedback: "Its reading is the distance to the far wall. Nothing in that number says the floor ends."
2. (Brings back `reading-the-record`) "Room 7 fell at 337.9 s. The state lane shows 'escape' from 337.45 s, and the wheel lane shows both wheels at −0.2 m/s. What happened?"
   - "The escape reversed onto floor the sensors had never looked at, and over the edge" (correct)
   - "The floor check failed" — feedback: "The floor sensors are at the front. While reversing they were looking at floor the rover was leaving."
   - "The rover was turning" — feedback: "Turning sets the wheels to opposite speeds. Both at −0.2 m/s means straight back."
3. (Brings back `scans`) "Would a 36-reading scan, one reading every 10°, be sure to see a 4 cm stool leg 0.3 m away?"
   - "No: at 0.3 m the leg covers only about 8°, less than the 10° between readings, so it can fall between two of them" (correct)
   - "Yes: 36 readings go all the way round" — feedback: "They go all the way round, but each is one thin line. Something narrower than the gap between two lines can hide between them."
   - "Only if it is straight ahead" — feedback: "Straight ahead is reading 0, but the leg can still sit between readings 0 and 1."
   Explain: "The leg's width divided by its distance gives the angle it covers in radians: 0.04 ÷ 0.3 ≈ 0.13 rad, about 8° (3.2). A scan samples directions; it does not sweep them."

### Recap

- A real robot job needs many small behaviours, each with its place in the priorities: the floor first, then contact, then what is ahead.
- Test in one room, then in many: a fix that works in one room can fail in another.
- Never drive where your sensors have not looked.

### Media

- None beyond the interactives.
- Video idea (later): a top-down time-lapse of the reference cleaning a generated room, the coverage tint spreading, the state lane underneath, and the one moment it backs off from the stairs slowed down.

### Optional hardware

A robot with a distance sensor and line sensors (tier 1). Clear a space about 2 m across with books or boxes for furniture and a chair for the stool, and lay a strip of black tape at least 5 cm wide along one side to stand for the top of the stairs. Never test near a real staircase or the edge of a table. Run your vacuum for five minutes and watch it: how long does it take to escape the chair, and does it ever cross the tape? Coverage cannot be measured on a real floor, so compare behaviour only. If your kit has no bumper switch, use 6.3's hardware substitute: 'explore' may last at most 8 s.
