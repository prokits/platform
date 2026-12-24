# Chapter 10: Robots that learn

Chapter slug `learning`. Six items (three lessons, two labs, one project), 113 minutes.

## Arc

- **Opening failure.** 9.6's last run: the bottle lying on its side squirts out of the fingers and rolls off the table, and the other nine items are sorted by 59.3 s (BenchSim, built). A rule for bottles would fix it, until the next new object. People are not given a rule per object; they learn from being shown and from trying. Can a robot?
- **Through-line.** Every program in the course is a policy: a rule from what the robot observes to what it does. A policy can be written by hand or fitted to examples. Fitting one gain to the learner's own steering gives back a P controller (10.1). A network with 113 knobs, fitted to three laps of the learner's driving, drives the corridor the way they did, but only where they went: its small mistakes take it where no example came from, and the mistakes grow (10.2, 10.3). Examples from those places fix it. Learning from a score instead of examples finds whatever the score pays for, loopholes included (10.4). A policy that works in the simulator can fail in a world that is a little different (10.5). So: teach, test from many starts, fix where it fails, test again (10.6).
- **True at the end.** (1) Nine steering answers, one for each of nine places beside the tape, fit one gain: k = Σ(error × turn) ÷ Σ(error²) = 10.71 ÷ 4.96 = 2.16 rad/s for the sample answers, and the follower with that gain laps the test loop in about 18.7 s, like 5.4's follower with KP 3. (2) Three laps of driving round the corridor loop at 0.25 m/s give about 1,170 examples of five scanner readings and a turn. A network with 113 knobs fits them in a second or two and laps in about 19.5 s from where the driving began; started the other way round, it touches a wall in the first corner at about 3.8 s, and from 30 starts near the middle about four in five get round. (3) Six laps instead of three change little (23, 23 and 27 of 30 against 21, 24 and 25 in our runs). Examples from where it goes wrong, taken by taking over the wheel, and one lap the other way bring it to 30 of 30, both ways round. (4) Rewarded for being on the tape and steering gently, the search stands still on the tape; rewarded only above 0.1 m/s, it crawls at 0.12 to 0.14 m/s; rewarded for distance along the tape, it laps in 10.3 to 11.2 s. (5) In 20 slightly different worlds the three-lap network gets round from 2 to 10 starts; the one taught with takeovers and the other-way lap from 18 to 20. (6) The learner's own network on an L-shaped corridor, tested from 50 starts in 50 varied worlds, taught again where it failed and tested from the same 50.
- **Misconceptions defused.** "A robot that learns understands what it is doing" (it fits knobs to examples, 10.1, 10.2). "A learned policy can copy everything the person did" (only what its sensors show: the floor sensors read the same at 25 mm and 40 mm, 10.1). "More examples always help" (more of the same barely moved it, examples from where it went wrong did, 10.3; adding data can also make it worse, 10.6). "Give it a goal and it does what you meant" (it does what you scored, 10.4). "It worked in the simulator, so it works" (10.5). "It drove a lap, so it can drive" (10.2, 10.6).
- **Scope fences.** One knob fitted by a formula, then one small network (five inputs, 16 hidden units, one output) trained in the page by nudging its knobs; how the nudges are worked out (backpropagation) gets a `Reveal` in words. Steering only, at a fixed 0.25 m/s. The reward lab searches three settings of 5.5's PD follower with a simple search (the cross-entropy method); reinforcement learning with networks is named and described, not done. Vision-language-action models, domain randomisation and the research behind them are described with their numbers, not built. All six items are simulator-only: the course's rover has no camera, and a network trained on simulated scanner readings is not offered for the real rover.
- **Failure that leads on.** The learner's network gets round from 47 of 50 starts, and that is a measurement. The hand-written programs of chapters 6 to 9 were each judged on a handful of rooms, flats or feeds. How often do they work? Chapter 11 measures, and finds that the best errand program passes its one test and fails in many unseen buildings.

## Shared setup

- **The test loop** (10.1, 10.4). The tape loop of 5.4 (`test-loop`, widgets.md section 6), the plain rover (no package), `line_error()` from the toolbox (saved in 5.4): the bar's reading from −1 to 1, positive meaning "turn left", 1.3's straight wiring. The bar reads nothing within 4 mm of the tape's middle, rises steadily from 4 to 16 mm, reads ±1 from 16 to 44 mm, falls away from 44 to 56 mm, and loses the tape beyond (`LineSensorZoom`). The corners have a radius of 0.30 m, so at 0.25 m/s a corner needs 0.25 ÷ 0.30 = 0.83 rad/s. The P follower at 0.25 m/s laps in 18.7 to 18.9 s with any gain from 1 to 12 rad/s (tracks.ts); 5.4's lesson quotes 18.7 s for KP 3.
- **Nine places** (10.1). The rover set down on the long straight, facing along the tape, with the middle of its bar at −40, −25, −12, −6, 0, 6, 12, 25 and 40 mm from the tape's middle (negative: the rover is left of the tape). The bar reads −1, −1, −0.67, −0.17, 0, 0.17, 0.67, 1 and 1. The sample answers, turn rates in rad/s: −2.5, −2.0, −1.2, −0.3, 0, 0.3, 1.2, 2.0, 2.5. With those: Σ(error × turn) = 10.71, Σ(error²) = 4.96, k = 2.16 rad/s, and the total squared miss is 0.41 (rad/s)². Half as firm (every answer halved): k = 1.08.
- **The corridor loop** (10.2, 10.3, 10.5; widgets.md section 6 `corridor-loop`). A walled room 2.0 m × 1.4 m with a box 1.2 m × 0.6 m in its middle, leaving a corridor 0.4 m wide all the way round. Down the corridor's middle the loop is 4.86 m (straights of 1.2 m and 0.6 m, corners of radius 0.2 m): about 19.4 s at 0.25 m/s. The rover is 0.18 m wide, so centred it has 11 cm each side. It starts at (0, −0.5) facing along +x, which takes it round anticlockwise with the box on its left; `corridor-loop-clockwise` starts it in the same place facing the other way.
- **The network** (S30). It sees five scanner readings, to the right, 40° right, ahead, 40° left and left, each capped at 1 m, 20 times a second, and gives a turn rate, clipped to ±3 rad/s; the speed is fixed at 0.25 m/s. Five inputs, 16 hidden units, one output: 16 × (5 + 1) + (16 + 1) = 113 knobs. Training: 300 passes over the examples, in batches of 32, starting from the same knobs every time, so the same examples give the same network (in one browser). For 1,500 examples that is 450,000 small updates; the course promises under 3 s on a phone (to be measured).
- **Driving** (`TeachRecorder`, W27). Steering only: the left and right arrow keys or A and D on a keyboard, a steering slider under the picture on a phone. Both steer at up to 3 rad/s and spring back to straight when let go. Touching a wall sets the rover back 0.3 m along the corridor, in the middle, and drops the examples from the second before the touch. "Use the sample driving" hands the wheel to the sample driver (S30), a modelled person who steers toward the middle of the corridor 8 cm ahead, reacts 0.25 s late and never holds the wheel quite still. Its three laps give 1,166 or 1,167 examples; it comes no nearer a wall than 4.4 to 4.9 cm, is nearer than 6.3 cm one moment in twenty, and half the time is more than 9.6 cm from the nearest wall.
- **A test** (`TeachRecorder`). The network drives from a fixed list of starts, each somewhere along the corridor, up to 6 cm to one side of the middle and turned up to 30° from the corridor's direction (45° in 10.6), going the way it was taught unless the test says otherwise. A run gets round if the rover goes once round, back past where it started, without touching a wall, within 40 s. The results are tiles (`BatchRunner`'s `tiles` layout): "21 of 30 got round". 10.2 and 10.3 use 30 starts (seed list 2024), 10.5 the first 20 of them, 10.6 its own 50.
- **Varied worlds** (S32; 10.5, 10.6). Each world, from its seed: walls moved by up to 2 cm, scanner noise of 2 cm instead of 1 cm, 3 readings in 100 lost (read as nothing in range), every reading scaled by the same factor between 0.97 and 1.03, wheel slip, a motor lag between 0.03 and 0.10 s instead of 0.03 s, and in about half the worlds the network handed readings one step (0.05 s) old.
- **The reward search** (10.4; `RewardLab`, W28; S31). The PD follower of 5.5 to 5.7, `turn = kp × error + kd × (change of error per second)`, at a constant speed, on the test loop, with the plain rover. Three settings are searched: kp from 0 to 10 rad/s, kd from 0 to 1 rad, speed from 0 to 0.5 m/s. A run lasts 20 s, or until the bar has been more than 6 cm from the tape for 0.5 s. The learner's `reward(s)` is worked out every 0.02 s and added up into the run's score. The search: 20 settings drawn around a guess (to begin with kp 5, kd 0.5, speed 0.25 m/s), the 5 best kept, the guess moved to their average and the spread narrowed to theirs; 10 rounds, 200 runs, a few seconds.
- **"In our runs."** Every number in this chapter from the corridor, the trainer, the varied worlds or the search comes from a Python model of S30 to S32 written for this plan, run with the sample driver at three seeds where a range is given; all are to be measured on the built widgets before the lessons are written. The numbers on the test loop with the P follower and the 9.6 bottle are from the built simulator.
- **Numbers used all chapter.** Nine places: k = 2.16 rad/s (sample answers), 1.08 (half as firm), 0.46 for the division turned upside down; a gain of 0.9 still laps in our model and 0.8 leaves the tape at a corner (to be measured). Corridor loop: 4.86 m, about 19.4 s a lap; sample driver, three laps: 1,166 to 1,167 examples. Network from three laps: laps from the start in 19.1 to 19.6 s; clockwise, touches at 3.75 to 3.9 s; 30 starts: 21, 24, 25. Six laps: 23, 23, 27, still touching clockwise. Three laps plus takeovers from 10 practice starts (4 to 8 takeovers, 120 to 240 examples): 29, 27, 30, still touching clockwise. Three laps plus one lap clockwise (389 to 391 examples): 28, 29, 30, and laps clockwise in 18.4 to 19.4 s. All of it: 30, 30, 30. 20 starts, clean against varied: three-lap network 14 to 17 against 2 to 10; the fixed one 20 against 18 to 20. Search: on-the-tape reward, best speed 0.00 to 0.02 m/s, score 1,000 of a possible 1,000; with no reward below 0.1 m/s, 0.12 to 0.14 m/s and 2.45 to 2.75 m in 20 s; distance along the tape, 0.42 to 0.50 m/s, laps of 10.3 to 11.2 s. OpenVLA: about 7 billion knobs, 970,000 robot demonstrations. `corridor-l` (10.6): 50 starts in 50 varied worlds; three laps one way, 39, 44, 45; plus a lap the other way, 47 to 49; plus takeovers as well, 50, 42 and 48.
- **Colours.** As before: the rover blue. The learner's driving is a green trail, the network's driving blue, the person's takeovers orange; a run that touched a wall ends in a red dot. Tiles are green with a tick when the run got round, red with a cross when it did not. In plots of examples, each example is a grey dot and the fitted line or curve blue.
- **Widgets.** `CodeLab` (rover, `test-loop`), `BatchRunner` (tiles), `PredictPanel`, `Quiz`, `NumericAnswer`, `Sort`, `Figure`, `Reveal`, `Term`, `Recap`, `Callout`. New in this chapter: `TeachRecorder` (W27: drive and record, train, test from many starts, take over, keep versions, report); `RewardLab` (W28: write a reward, watch a search use it); the lesson-local `SteerAtSpots` (10.1); the trainer (S30), the reward search (S31), varied worlds (S32); starts along a route (section 6).
- **Worlds** (widgets.md section 6): `test-loop`, `corridor-loop`, `corridor-loop-clockwise`, `corridor-l`, `corridor-l-clockwise`.

---

## 10.1 `policies`: A policy is a function

- **Kind** lab. **Minutes** 14. **Hardware** no.
- **Summary** Fit a line to your own steering and discover that it is a proportional controller.
- **Objective.** The learner can say that every program they have written turns what the robot observes into what it does, and call such a rule a policy, with its observation and its action; give a steering answer for each of nine places beside the tape; fit one gain to those answers with k = Σ xy ÷ Σ x², the line through the origin with the least total squared miss; write `fit_gain(examples)`; run the fitted policy and see it lap like 5.4's follower; and explain why the fitted policy can't copy everything they did: the sensors read the same at 25 mm and 40 mm.
- **Prerequisites.** `sorting-arm`, `follow-the-line`.
- **Python introduced.** A list of pairs, taken apart in the `for` line (`for e, turn in examples:`); two running totals in one loop.

### Steps

1. **The bottle.** The end of 9.6, replayed: the fingertips close 1 cm above the table, the bottle squirts out and rolls off, the console says "Missed the blue bottle", and the other nine are sorted by 59.3 s. Text: "Show a person that once and they hold the next bottle by its middle. Nobody writes them a rule: they learn from seeing it done and from trying. This chapter asks how much of that a robot can do."
   Interactive: `Quiz` "New kinds of object keep arriving on a sorting line. What does its program need?" Options: (a) "A rule for each new object" — feedback: "That is what 9.6 did, and the bottle was the first object without one. A line with a thousand kinds of object would need a thousand rules, each written and tested by someone." (b) "Behaviour it can learn from examples" (correct) (c) "A faster arm" — feedback: "Speed doesn't help an arm that holds the object in the wrong place." Explain: "Then a new object needs new examples, not new code. Grasping from examples needs cameras and very large networks (10.5). Steering a rover from examples needs neither, so this chapter starts there."
2. **Your programs are policies.** Text: "Look back at 5.4's follower: `turn = KP * line_error()`. Each time round the loop it takes what the sensors say and turns it into a command. A rule from what the robot observes to what it does is a <Term>policy</Term>. What it observes is its <Term>observation</Term>; what it does is its <Term>action</Term>. The vacuum of 6.5 and the route follower of 8.5 are policies too, written by hand."
   Interactive: `Sort` into "Observation" and "Action": "`line_error()` reads 0.67" (observation), "`robot.drive(0.25, 1.5)`" (action), "The scanner reads 0.31 m ahead" (observation), "The bumper is pressed" (observation), "Open the fingers" (action), "Turn at 2 rad/s" (action). Explain: "A policy's whole job is the arrow from the first box to the second."
3. **Steer it yourself.** Interactive: `SteerAtSpots` (lesson-local, in the lesson folder): the rover set down on the straight at each of the nine places in turn, in a shuffled order. For each: the two floor sensors close up, the reading `line_error()` gives, a steering slider from −3 to 3 rad/s in steps of 0.1, and the arc the rover would drive in the next 0.5 s at 0.25 m/s, drawn on the floor as the slider moves. "Choose how hard to turn so the rover gets back over the tape." A "Use the sample answers" button fills all nine. Gate: all nine answered.
   Text: "Each answer is an example: what you saw, and what you would do."
4. **One line through your answers.** The same widget, second view: the nine answers as dots, error across (−1 to 1), turn up (−3 to 3 rad/s), and a line through the middle the learner can drag, its slope k shown in rad/s, each dot's miss drawn as a thin upright stick and the total squared miss as a readout. "Drag the line until the total squared miss is as small as you can make it." Gate: within 0.1 rad/s of the best k.
   Text: "The line is a policy with one knob: turn = k × error. Choosing k so the policy's turns match your examples as closely as possible is fitting."
   Interactive: `Quiz` "Why square each miss before adding them up?" Options: (a) "So misses above and below the line can't cancel, and one big miss counts for more than two small ones" (correct) (b) "To make the numbers bigger" — feedback: "Squaring makes a small miss smaller: 0.2² = 0.04." (c) "Because turns are in rad/s" — feedback: "Units don't decide it. Without squaring, a miss of +1 and a miss of −1 would add up to nothing."
5. **The best k, worked out.** Text: "There is a formula for the best k. Multiply each example's error by its turn and add them up. Add up the squares of the errors. Divide: k = Σ(error × turn) ÷ Σ(error²)."
   `Reveal` "Why this formula": "The total squared miss, Σ(turn − k × error)², drawn against k, is a bowl. At its lowest point a small change of k changes it by nothing, which happens when Σ error × (turn − k × error) = 0. Rearranged: k = Σ(error × turn) ÷ Σ(error²)."
   Interactive: `NumericAnswer` "For the sample answers, Σ(error × turn) = 10.71 and Σ(error²) = 4.96. What is k?" answer 2.16, unit rad/s, tolerance 0.01. Explain: "10.71 ÷ 4.96 = 2.16 rad/s. The places with an error of 1 count most: their error multiplies their turn, and their squares are the largest."
6. **Code it.** "Write `fit_gain`, then let it drive." (Code, below.)
7. **What the line can't copy.** Interactive: `Quiz` "The sample answers turned at 2.5 rad/s at 40 mm and 2.0 at 25 mm. What does the fitted policy do at those two places?" Options: (a) "The same at both: the bar reads 1 at both, so it turns at 2.16 × 1 both times" (correct) (b) "Turns harder at 40 mm" — feedback: "Only if the bar could tell the two apart. From 16 mm to 44 mm it reads 1." (c) "Turns harder at 25 mm" — feedback: "Same reading, same turn: the policy has nothing else to go on." Explain: "You saw where the rover was. The policy sees only what its sensors report, so a learned policy can copy only the part of what you did that shows in its observations. Here that costs little. With a camera, deciding what the robot should look at is most of the problem."
8. **Too gentle.** Interactive: `NumericAnswer` "Suppose every sample answer had been half as firm: 1.25 instead of 2.5, and so on. What gain would `fit_gain` give?" answer 1.08, unit rad/s, tolerance 0.01. Explain: "Half the turns, half the gain: 2.16 ÷ 2 = 1.08 rad/s. At full error the rover then turns at 1.08 rad/s, and the corners need 0.83, so it still laps, with less to spare. In our model a gain of 0.9 laps and 0.8 runs off at a corner (to be measured). If your own answers were gentle, the 'Your answers' chip shows what that does."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `sorting-arm`).
11. **Recall question 3** (brings back `follow-the-line`).

### Code

World `test-loop`, the plain rover on the tape, as in 5.4. Lab id `policies`. Kind rover. Variants: "Sample answers" (`call: "drive(SAMPLE)"`) and "Your answers" (`call: "drive(MINE)"`, `checks: []`). `toolbox: ["line_error"]`. `maxTime: 30`. `SteerAtSpots` has "Copy as Python", which copies the learner's nine answers as a line `MINE = [(-1, -2.4), ...]` to paste over the starter's.

Starter:

```python
from toolbox import line_error

# (error, turn) for the nine places
SAMPLE = [
    (-1, -2.5), (-1, -2.0),
    (-0.67, -1.2), (-0.17, -0.3),
    (0, 0),
    (0.17, 0.3), (0.67, 1.2),
    (1, 2.0), (1, 2.5),
]
# Paste yours from the widget here
MINE = []

def fit_gain(examples):
    # The k for turn = k * error
    # with the least squared miss
    sxy = 0
    sxx = 0
    for e, turn in examples:
        sxy = sxy + ___
        sxx = sxx + ___
    return sxy / sxx

def drive(examples):
    K = fit_gain(examples)
    print("K =", round(K, 2))
    while True:
        turn = K * line_error()
        robot.drive(0.25, turn)
        sleep(0.02)
```

Reference solution: `sxy = sxy + e * turn` and `sxx = sxx + e * e`.

- **Pass criteria.** In "Sample answers": `laps` (count 1, `maxLapTime` 25); `stays-on-line`; `expr` `abs(fit_gain([(0.5, 1), (1, 3)]) - 2.8) < 0.001` (label "fit_gain([(0.5, 1), (1, 3)]) is 2.8"; 0.5 × 1 + 1 × 3 = 3.5, 0.25 + 1 = 1.25, 3.5 ÷ 1.25 = 2.8); `expr` `abs(fit_gain(SAMPLE) - 2.16) < 0.01` (label "The sample answers give k = 2.16"). "Your answers" is there to watch (`checks: []`). The sample policy laps in about 18.7 s: any gain from 1 to 12 does at this speed (tracks.ts), so the engine can't decide the lap check.
- **Hints.** (1) "Each example adds its error times its turn to `sxy`." (2) "`sxx` adds up the squares of the errors: `e * e`." (3) The two lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - `sxx = sxx + e`: the errors on the left and right cancel, `sxx` is 0, and Python stops with "division by zero": "`sxx` came to 0 because the errors left and right of the tape cancel. Add up their squares, which are never negative."
  - `sxy = sxy + turn`: the turns cancel too, K = 0.0, and the rover drives straight on and leaves the tape at the first corner: "K = 0.0. Multiply each turn by its error before adding it."
  - `return sxx / sxy`: K = 0.46, below the 0.83 rad/s a corner needs, and the rover runs off at the first corner (about 3.3 s in our model): "K = 0.46, too gentle for a corner, which needs 0.83 rad/s. Is the division the right way up?"
  - "Your answers" run with `MINE` still empty: "division by zero" again: "`MINE` is empty. Press 'Copy as Python' in the widget above and paste the line over `MINE = []`."

### Questions

1. (This lesson) "Two examples: error 0.5 with turn 1.0, and error 1.0 with turn 2.0. What gain does `fit_gain` give?"
   - "2.0" (correct)
   - "1.5" — feedback: "That is the average of the two turns. The fit asks which k makes k × error match each turn, and 2 matches both exactly."
   - "2.5" — feedback: "That is Σ(error × turn): 0.5 + 2.0. Divide by Σ(error²) = 0.25 + 1 = 1.25."
2. (Brings back `sorting-arm`) "In 9.6, why did the bottle get away?"
   - "The fingertips closed 1 cm above the table, below its middle, and it squirted out" (correct)
   - "It was too heavy for the arm" — feedback: "It weighed 2 N, the same as 9.4's package. Where the fingers touched decided it."
   - "`arm.look()` didn't see it" — feedback: "`arm.look()` reported a blue bottle. The program then gripped it like a box."
3. (Brings back `follow-the-line`) "In 5.4, how long did the proportional follower, KP 3 at 0.25 m/s, take to lap the test loop?"
   - "18.7 s" (correct)
   - "25.8 s" — feedback: "That was the follower with one sensor, which wobbles from edge to edge."
   - "24.5 s" — feedback: "That was the two-sensor follower that turns at full rate one way or the other."
   Explain: "The fitted gain, 2.16, laps in the same time. Fitted to examples, the policy came out as a P controller."

### Recap

- A policy is a rule from observation to action. Every program in this course is one, written by hand.
- A policy can be fitted to examples instead: turn = k × error, with k = Σ(error × turn) ÷ Σ(error²), the line with the least total squared miss.
- Fitted to the sample answers, k = 2.16 rad/s, and the follower laps like 5.4's: the examples gave back a P controller.
- A fitted policy copies only what its observations show. The bar reads the same at 25 mm and 40 mm, so no policy on it can copy a difference you made there.

### Media

- None beyond the interactives.
- Video idea (later): nine answers dropping onto a plot one by one, then a line swinging through them until the sticks are shortest.

---

## 10.2 `teach-by-driving`: Teach by driving

- **Kind** lesson. **Minutes** 15. **Hardware** no.
- **Summary** Drive three laps, train a small network in the page, and watch it drive, until you move the start.
- **Objective.** The learner can drive the rover round the corridor loop with the steering keys or slider, or hand the wheel to the sample driver, while the page records five scanner readings and a turn twenty times a second; say what a neural network is here, a curve fitter with 113 knobs that turns five readings into a turn; train one in the page and watch it lap; predict, then see, that from a start nothing in their driving looked like (the other way round, or turned toward a wall) it can fail; and read a test of 30 starts as tiles.
- **Prerequisites.** `policies`, `tuning`.
- **Python introduced.** None.

### Steps

1. **Five numbers in, one out.** Text: "The fitted follower had one observation, the bar's reading, and one knob. Steering round a corridor needs more: how near the walls are, ahead and to each side."
   `Figure`: the corridor loop from above, the rover in it with five scanner beams drawn (right, 40° right, ahead, 40° left, left) and their readings beside them.
   Text: "The rover drives at a steady 0.25 m/s, and only the steering is yours. Twenty times a second, while you drive, the page writes down the five readings and how hard you were turning: one example each time."
2. **Drive.** Interactive: `TeachRecorder` (W27) on `corridor-loop`, drive mode: "Drive three laps, keeping to the middle. Arrow keys or A and D; on a phone, the slider under the picture." Readouts: laps, examples recorded, nearest wall so far. A touch sets the rover back 0.3 m and drops the second before it. "Use the sample driving" drives the three laps for the learner. Gate: `recorded` (three laps, either way).
   Text, once the laps are done: "About 1,170 examples: the sample driver's three laps give 1,166."
3. **Train.** Interactive: the same `TeachRecorder`, train mode: a Train button, a plot of the average squared miss falling over the 300 passes, and "Trained on 1,166 examples in 0.6 s", with the time the learner's own machine took.
   Text: "The page has now fitted a <Term>neural network</Term>: a curve fitter with many knobs, 113 in this one. The five readings go into 16 small units. Each adds up the readings with weights of its own and squashes the sum to between −1 and 1, and the turn is a weighted sum of the 16. <Term>Training</Term> is 10.1's fitting with more knobs: change every knob, a little at a time, in the direction that makes the network's turns miss yours by less. With 113 knobs there is no formula like 10.1's, so it nudges, 300 times over."
   `Reveal` "Counting the knobs": "Each of the 16 units has five weights, one per reading, and an offset: 16 × 6 = 96. The turn has 16 weights, one per unit, and an offset: 17. 96 + 17 = 113."
   `Reveal` "How it knows which way to nudge": "For every knob the page works out how much the total squared miss would change if that knob grew a little, working back from the turn through the units (backpropagation), and moves each knob a small step the other way."
4. **Let it drive.** Interactive: `TeachRecorder` test mode, "Drive it": the network drives from the start, a blue trail over the learner's green ones. In our runs it laps in 19.1 to 19.6 s.
   Text: "It drives like you did, wobbles included. Nobody wrote a rule about walls: it copies. Learning a policy by copying demonstrations is <Term>imitation learning</Term>. Fitting the demonstrations directly, as here, is its simplest form, called behaviour cloning."
5. **The other way round.** "Now start it the other way round, clockwise." Interactive: `PredictPanel` locking the recorder's next test (`gate="committed"`). Options: (a) "It laps clockwise" — feedback: "Every corner you drove turned left, with the box on your left. Clockwise, the box is on the right." (b) "It touches a wall within a few seconds" (correct) (c) "It turns round and goes anticlockwise" — feedback: "Turning round in a corridor 0.4 m wide is nothing like anything in your laps." Run: on `corridor-loop-clockwise` the network touches a wall in the first corner, at about 3.8 s (3.75 to 3.9 s in our runs). Explain: "Nothing in your three laps showed what to do with the box on the right. The network has no idea of a corridor. It has examples, and none of them look like this."
6. **Thirty starts.** "Back to anticlockwise. The test now starts the rover at 30 places along the corridor, each up to 6 cm off the middle and turned up to 30°." Interactive: `PredictPanel` with a guess (0 to 30, `gate="committed"`) wrapping the recorder's 30-start test, shown as tiles; pressing a tile plays that run. In our runs 21, 24 and 25 of 30 get round. Explain: "From the one start it was taught at, it laps. From 30 it was not, about four in five get round. One lap is one start; a test is many."
7. **Where it fails.** Text: "Press a red tile. Most failures in our runs came within 2 s of the start (0.45 to 1.95 s), from starts turned toward a wall or a little off the middle near a corner."
   Interactive: `Quiz` "Why do the failures come there?" Options: (a) "Your driving never pointed at a wall like that, so the network never saw readings like those" (correct) (b) "The network is too small" — feedback: "It fitted your laps closely enough to drive them. Nobody showed it this." (c) "The scanner can't see the wall from there" — feedback: "The readings are there. The network was never shown what to do with them." Explain: "A good driver keeps to the middle, so all the examples come from near the middle. The next lesson takes that on."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `policies`).
10. **Recall question 3** (brings back `tuning`).

### Code

None: `TeachRecorder` (W27) carries the lesson. Recorder id `teach-by-driving`, scene `corridor-loop`, `laps: 3`, `sample: true`, tests: `{ label: "From the start" }`, `{ label: "Clockwise", scene: "corridor-loop-clockwise" }`, `{ label: "30 starts", starts: 30, seed: 2024 }`. Its recording and its network are kept under its id; 10.3 opens with them (`from="teach-by-driving"`).

### Questions

1. (This lesson) "The network has five inputs, 16 hidden units and one output. Where does 113 come from?"
   - "16 × (5 + 1) + (16 + 1) = 96 + 17" (correct)
   - "5 × 16 + 16 = 96" — feedback: "That is the hidden units' weights and offsets. The turn adds 16 weights and an offset of its own: 17 more."
   - "5 + 16 + 1 = 22" — feedback: "That counts the units. Every connection between them has its own weight."
2. (Brings back `policies`) "In 10.1 the sample answers gave k = 2.16 rad/s. What policy was that?"
   - "turn = 2.16 × line_error()" (correct)
   - "turn = line_error() ÷ 2.16" — feedback: "That is the division turned upside down: about 0.46 × line_error(), too gentle for the corners."
   - "speed = 2.16 × line_error()" — feedback: "The speed stayed at 0.25 m/s. The fit chose how hard to turn."
3. (Brings back `tuning`) "5.7's best pair, KP 6 rad/s with KD 0.8 rad, lapped in 11.26 s with the package on. What did 5.7 conclude about gains?"
   - "They belong to a robot and its load: tune on the robot you will use, and again when it changes" (correct)
   - "The highest gains are always fastest" — feedback: "Too much gain wobbled and left the tape on the map's far side."
   - "Once tuned, they suit any rover" — feedback: "The same pair on the empty rover took about 16 s against 11.5 s loaded."
   Explain: "Training is tuning done by the machine, and the same holds: a network belongs to the corridor, the speed and the driving it was trained on."

### Recap

- Imitation learning copies demonstrations: five readings and a turn, twenty times a second, about 1,170 examples from three laps.
- A neural network is a curve fitter with many knobs, 113 here. Training nudges them until its turns match yours.
- It drives where it was shown. Started the other way round, it touches a wall at about 3.8 s; from 30 starts near the middle, about four in five get round.

### Media

- None beyond the interactives.
- Video idea (later): one lap of a person's driving, then the network's first lap drawn over it, the two trails almost the same.

---

## 10.3 `errors-that-grow`: Errors that grow

- **Kind** lesson. **Minutes** 15. **Hardware** no.
- **Summary** See why a copied policy drifts into places it never saw, and fix it with the right demonstrations.
- **Objective.** The learner can explain compounding error: a copied policy is never exact, each small miss takes it a little away from where the examples came from, and there its next miss is bigger; predict that more of the same driving changes little; take over the wheel when the network gets into trouble, so that the examples include what to do from there (the idea of DAgger); add one lap the other way; and compare networks on the same 30 starts.
- **Prerequisites.** `teach-by-driving`, `drift-and-landmarks`.
- **Python introduced.** None.

### Steps

1. **A failure, slowed down.** Interactive: `TeachRecorder` (`from="teach-by-driving"`) replaying one of 10.2's failed tests at half speed, with a lane under it: the nearest wall against time, and a grey band from 6.3 cm upward marking where the learner's own driving was 19 times in 20 (the sample driver's figure; the learner's own if they drove). Gate: `watched`.
   Text: "Watch the line leave the band. In your driving the rover was almost never nearer a wall than 6 cm. Once the network is that near, it is somewhere no example came from, and its turn there is a guess. The guess is a little wrong, which takes it nearer still."
2. **Small mistakes, growing.** Text: "The network never copies you exactly. Each small miss moves the rover a little off the path you drove. A little off, the readings are a little unlike your examples, so the next miss is a little bigger, which moves it further off. In a copied policy, small mistakes take it to situations it never saw, where it makes bigger ones: <Term>compounding error</Term>."
   `Figure`: two paths along a corridor: the demonstrations, a bundle of green lines near the middle, and the network's blue path leaving the bundle, its misses drawn as orange arrows that lengthen as it goes.
3. **More of the same?** "One fix to try: drive more. Three more laps the same way, six in all." Interactive: `PredictPanel` locking the recorder's next test (30 starts). Options: (a) "Many more get round" — feedback: "Six careful laps are six laps near the middle." (b) "About the same" (correct) (c) "Fewer" — feedback: "More examples from the same places seldom hurt much, and seldom help much either." Run: in our runs, six laps give 23, 23 and 27 of 30, against 21, 24 and 25 from three; clockwise it still touches in the first corner. Explain: "The network gets better at what it was already good at. The starts that fail need examples from places your driving never goes."
4. **Take over.** Text: "The examples it needs are from the places it goes wrong. So let it drive, and take the wheel when it gets into trouble: steer, and the network lets go; the page records what you do until you let go and it carries on. This is the idea of DAgger (Ross, Gordon and Bagnell, 2011): run the learned policy, have the teacher say what it should have done in the places it went, add those examples, train again. Letting the person decide when to take over, as here, is a version called HG-DAgger (Kelly and others, 2019)."
   Interactive: `TeachRecorder` takeover mode: ten practice starts; the network drives in blue, the learner's takeovers in orange; readouts: takeovers, examples added. "Use the sample driver" takes over by itself whenever the rover is nearer a wall than 5 cm or turned more than 35° from the corridor, for 1.5 s each time. Then Train and test the same 30 starts. In our runs the sample driver took over 4 to 8 times, adding 120 to 240 examples, and the new network got round from 29, 27 and 30 of 30. Clockwise it still touches.
5. **The other way round.** "Now one lap clockwise, by hand or with the sample driver." Interactive: `TeachRecorder` drive mode on `corridor-loop-clockwise` (one lap: 389 to 391 examples from the sample driver), then Train on everything, then test both ways. In our runs: 30 of 30 anticlockwise, and it laps clockwise. Text: "One lap the other way did as much as the takeovers. Added on its own to the three laps, it gave 28, 29 and 30 of 30 in our runs, and clockwise laps of 18.4 to 19.4 s. Both give the network the same thing: examples from situations the first three laps never showed."
6. **The same starts.** Interactive: `Quiz` "Every comparison in this lesson used the same 30 starts. Why?" Options: (a) "So that a difference comes from the change, not from easier or harder starts" (correct) (b) "To save time" — feedback: "New starts would take no longer to run." (c) "Because the network remembers the starts" — feedback: "It never sees the tests. It learns only from examples." Explain: "Two sets of 30 starts differ by chance: some sets are easier. On the same starts, the only thing that changed is the network."
7. **Recall question 1** (this lesson).
8. **Recall question 2** (brings back `teach-by-driving`).
9. **Recall question 3** (brings back `drift-and-landmarks`).

### Code

None: `TeachRecorder` (W27), recorder id `errors-that-grow`, `from="teach-by-driving"` (the recording and network of 10.2; the sample driver's if 10.2 was skipped), modes drive, train, test and takeover, tests as in 10.2. Each training is kept as a version with what it was trained on and its last test: "3 laps: 24 of 30", "6 laps: 23 of 30", "3 laps + takeovers: 27 of 30", and so on.

### Questions

1. (This lesson) "A copied policy makes a small mistake and ends up 3 cm nearer a wall than any example it was taught. What usually happens next?"
   - "A bigger mistake: no example shows what to do from there" (correct)
   - "It corrects itself, because networks smooth out small errors" — feedback: "It can only do what its examples show, and none show this place."
   - "Nothing much: 3 cm is small" — feedback: "Small for a person. For the network it is somewhere new."
2. (Brings back `teach-by-driving`) "Trained on three anticlockwise laps, what did the network do when started clockwise?"
   - "It touched a wall in the first corner, at about 3.8 s" (correct)
   - "It lapped clockwise, more slowly" — feedback: "Its examples all had the box on the left. Clockwise, the box is on the right."
   - "It turned round and went anticlockwise" — feedback: "Nothing in its examples turns round."
3. (Brings back `drift-and-landmarks`) "In 7.2 one tyre was 0.6% larger. After 2 m the estimate was 8.6 cm out to the side. How far after 4 m?" (Numbers from 7.2's plan, to be measured.)
   - "About 34 cm" (correct)
   - "About 17 cm" — feedback: "That would be true if the heading were wrong by a fixed amount. The heading error itself grows with distance, so the sideways error grows four times when the distance doubles."
   - "8.6 cm again" — feedback: "The error doesn't stop growing while the rover drives."
   Explain: "An error that feeds itself grows faster than the distance. A copied policy's mistakes feed themselves too: each one puts it where the next is bigger."

### Recap

- A copied policy's small mistakes take it to places no example came from, where its mistakes are bigger: compounding error.
- More of the same driving barely helped: 23, 23 and 27 of 30 from six laps, against 21, 24 and 25 from three.
- Examples from where it goes wrong did: taking over when it got into trouble, and one lap the other way. With both, 30 of 30, both ways round.
- Compare networks on the same starts, so that a difference comes from the change.

### Media

- None beyond the interactives.
- Video idea (later): a bundle of green demonstration paths, and a blue path that slips out of the bundle and keeps slipping.

---

## 10.4 `rewards`: You get what you reward

- **Kind** lab. **Minutes** 15. **Hardware** no.
- **Summary** Write a reward, let the computer search for behaviour that earns it, and watch it find a loophole.
- **Objective.** The learner can describe reinforcement learning as trying, scoring and keeping what scores well, with a reward in place of examples; write `reward(s)` from a run's state; predict, then watch, what a search does with it; recognise reward hacking, a high score earned in a way nobody intended; and fix a reward by paying for the result they want (distance along the tape) rather than for signs of it.
- **Prerequisites.** `errors-that-grow`, `tuning`.
- **Python introduced.** A function the program never calls itself: the search calls `reward(s)` every 0.02 s of every run. Reading the named parts of a value with a dot: `s.speed`, `s.on_line`.

### Steps

1. **No teacher, only a score.** Text: "Imitation needs someone to drive. Another way needs only a score: let the robot try something, score how it went, and keep what scored well. That is <Term>reinforcement learning</Term>, and the score is the <Term>reward</Term>. Research robots learn this way with networks and millions of tries. Here a search tries settings for 5.5's PD follower on the test loop: kp, kd and the speed. It makes 200 runs of 20 s, and scores each by adding up your reward every 0.02 s."
   Interactive: `Quiz` "Where does the search's idea of a good run come from?" Options: (a) "Only from the reward you write" (correct) (b) "From watching people drive" — feedback: "That was imitation, in 10.2. Here nobody drives: there is only the score." (c) "From knowing that a line is there to be followed" — feedback: "It knows nothing but the score each run earned."
2. **A first reward.** Text: "A first try: the rover should stay on the tape and steer smoothly." The lab's starter (Code, below): 1 point every 0.02 s on the tape, a little less for turning hard, nothing off it.
   Interactive: `PredictPanel` locking the lab's next search (`gate="committed"`). "The search will try 200 runs. What will the best one do?" Options: (a) "Follow the tape smoothly, lap after lap" — feedback: "Look at what the reward pays for. Does any of it need the rover to move?" (b) "Stand still on the tape" (correct) (c) "Drive off the tape" — feedback: "Off the tape the reward pays nothing, and the search keeps what pays." Run: the search. In our runs its best settings have a speed of 0.00 to 0.02 m/s and score 1,000, the most this reward can give: 1,000 scores of 1 in 20 s. Explain: "Standing on the tape with the wheels straight earns 1 every 0.02 s, and nothing in the reward says 'move'. The search did nothing wrong: it found the best score there is. Earning a high reward in a way its writer didn't intend is <Term>reward hacking</Term>."
3. **Patch it.** "Add two lines at the top of `reward`: below 0.1 m/s, no reward."

   ```python
       if s.speed < 0.1:
           return 0
   ```

   Interactive: `PredictPanel` locking the next search. Options: (a) "It follows the tape at a good speed" — feedback: "Does the reward pay more for a fast step on the tape than a slow one?" (b) "It drives about as slowly as the new rule allows" (correct) (c) "It stands still again" — feedback: "Standing still now earns nothing." Run: in our runs the best speed is 0.12 to 0.14 m/s, and the rover covers 2.45 to 2.75 m in 20 s, about half a lap. Explain: "Slow is the surest way to stay on the tape, and the reward pays the same for every step on it, fast or slow. The patch moved the loophole."
4. **Pay for the result.** "What do you want? Distance along the tape. Replace the body of `reward` with a reward for that." Run: in our runs the best settings drive at 0.42 to 0.50 m/s and lap in 10.3 to 11.2 s, against 18.7 s for 10.1's follower at 0.25 m/s. The lab passes when the best settings lap twice, each lap under 13 s, without losing the tape. Explain: "Now the reward pays for the thing you want, not for signs of it. No examples and no person in the loop: 200 tries and a score."
5. **Cheap here, costly on a real robot.** Text: "200 runs of 20 s is 4,000 s of driving: over an hour on a real rover, much of it off the tape. In the simulator it took seconds."
   Interactive: `Quiz` "Research teams train most reinforcement learning policies in simulation first. From this lab, why?" Options: (a) "Thousands of tries are quick there and break nothing" (correct) (b) "Simulators are more realistic than the world" — feedback: "They are less realistic. 10.5 is about what that costs." (c) "A real robot can't be scored" — feedback: "A real rover's distance along the tape can be measured. The tries are what cost." Explain: "And a policy trained in a simulator has to work outside it. That is 10.5."
6. **A loophole from research.** Text: "This happens to experts too. In 2016 researchers at OpenAI rewarded a game-playing program for its score in a boat race, CoastRunners. It found a lagoon where three targets kept coming back and circled there, crashing and catching fire, and scored more than people who finished the race. Writing a reward that pays for what you mean is a large part of reinforcement learning."
7. **Recall question 1** (this lesson).
8. **Recall question 2** (brings back `errors-that-grow`).
9. **Recall question 3** (brings back `tuning`).

### Code

`RewardLab` (W28) is the lab. Lab id `rewards`, world `test-loop`, the plain rover; the editor holds only `reward(s)`. The search is S31: 20 settings a round, the best 5 kept, 10 rounds; kp 0 to 10 rad/s, kd 0 to 1 rad, speed 0 to 0.5 m/s; first guess kp 5, kd 0.5, speed 0.25; runs of 20 s, ending early if the bar is more than 6 cm from the tape for 0.5 s. The same draws every press, so the same reward gives the same search in one browser. Run is the search: each round's 20 scores appear as dots, the best so far as a line, and at the end the best settings drive the test loop once more, for 30 s, with readouts kp, kd, speed, score, distance along the tape and laps. Each search is listed under the lab with its reward's first line and what the best run did ("stood still", "crawled at 0.13 m/s", "laps of 10.3 s"). The fields of `s` are `on_line` (the bar within 2 cm of the tape's middle), `speed` (m/s, measured), `turn` (rad/s, the follower's command), `progress` (metres along the tape since the last call, negative if backwards) and `error` (`line_error()`).

Starter:

```python
def reward(s):
    # Scored every 0.02 s of a run
    # s.on_line   bar within 2 cm
    # s.speed     m/s
    # s.turn      rad/s
    # s.progress  m along the tape
    #             since last time
    # s.error     line_error()
    if s.on_line:
        return 1 - 0.1 * abs(s.turn)
    return 0
```

Reference solution (the last task):

```python
def reward(s):
    return s.progress
```

- **Pass criteria.** The best settings of the learner's last search, driven for 30 s: `laps` (count 2, `maxLapTime` 13) and `stays-on-line`. In our runs the distance reward's best settings lap in 10.3 to 11.2 s, so the 13 s line leaves room for a different browser's search to land elsewhere. The first two rewards fail, as they should: the best run stands still or crawls.
- **Hints.** (1) "What do you want the rover to do? Say it as a number that grows while it does it." (2) "`s.progress` is how far along the tape the rover went since the last 0.02 s." (3) "`return s.progress`, and nothing else."
- **Likely wrong programs and what the learner sees.**
  - `return s.progress` added at the end, below the old `if s.on_line:` lines: the old `return` runs first whenever the rover is on the tape, and the search stands still again: "Your search stood still again. The first `return` that runs ends the function: is the old one still above the new one?"
  - `return -s.progress`: the best this can do is 0, by not moving: "A reward that falls as the rover goes along the tape makes standing still the best score."
  - `return s.speed`: it passes in our model, because a run ends 0.5 s after the tape is lost: "Passed. Speed works here because a run ends soon after the rover leaves the tape. In a world where it didn't, driving fast anywhere would pay."

### Questions

1. (This lesson) "A search maximises `return -abs(s.error)`. What does its best run do?"
   - "Stands still over the middle of the tape" (correct)
   - "Follows the tape very closely" — feedback: "That scores close to 0, but standing still over the middle scores exactly 0, the most this reward can give."
   - "Leaves the tape" — feedback: "Away from the middle the error grows, and the reward falls."
   Explain: "In our model the best speed was 0.00 to 0.02 m/s. A reward for doing something well also has to pay for doing it."
2. (Brings back `errors-that-grow`) "Which change got the copied network round from all 30 starts?"
   - "Examples from where it went wrong, by taking over, and one lap the other way" (correct)
   - "Six laps instead of three" — feedback: "23, 23 and 27 of 30 in our runs: about what three laps gave."
   - "Training for longer" — feedback: "It already fitted its examples well. What it lacked was examples from the places it went."
3. (Brings back `tuning`) "5.7's method reached KP 3 and KD 0.4, lapping in 11.38 s. How many test runs did it take?"
   - "Five" (correct)
   - "Sixty-four" — feedback: "That is every square on the map. The method skipped most of them."
   - "Two" — feedback: "KP 1 and 2 left the tape and 3 held: three runs. Then KD 0.2 and 0.4: five."
   Explain: "A person with a method took five runs. The search took 200 and no judgement: cheap in a simulator, over an hour on a real rover."

### Recap

- Reinforcement learning: try, score, keep what scores well. A reward instead of examples.
- The search finds what the reward pays for. Paid for being on the tape, it stood still; paid only above 0.1 m/s, it crawled at 0.12 to 0.14 m/s. That is reward hacking.
- Pay for the result you want, distance along the tape, and it found laps of 10.3 to 11.2 s.
- 200 tries take seconds in a simulator and over an hour on a real rover.

### Media

- None beyond the interactives.
- Video idea (later): ten rounds of 20 dots climbing, while the best run's rover stands still, then crawls, then races.

---

## 10.5 `beyond-the-demo`: Big models, real floors

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** See what vision-language-action models add, what changes between simulation and reality, and what a demo video does not show.
- **Objective.** The learner can describe a vision-language-action model, a network that takes camera images and an instruction in words and gives the robot's motions, trained on very many demonstrations (OpenVLA: about 7 billion knobs and 970,000 demonstrations, against 113 knobs and about 1,200 examples in 10.2); say why such a model still meets compounding error and how it is met; explain the sim-to-real gap from the corridor network tested in varied worlds; describe domain randomisation; and ask four questions of a robot demo video.
- **Prerequisites.** `rewards`, `same-command`.
- **Python introduced.** None.

### Steps

1. **The same idea, far bigger.** Text: "Research robots that fold clothes or clear tables mostly use 10.2's idea with far more of everything. A <Term>vision-language-action model</Term> takes camera images and an instruction in words, such as 'put the cup in the sink', and gives the arm's motions. One open example, OpenVLA (2024), learned from 970,000 demonstrations recorded on many kinds of robot arm, and has about 7 billion knobs. It starts from a network already trained on pictures and text from the internet, so it begins knowing what a cup looks like and what 'sink' means."
   `Figure`: two columns. "Your network: five readings in, a turn out; 113 knobs; about 1,200 examples from three laps; one corridor." "OpenVLA: camera images and words in, arm motions out; about 7 billion knobs; 970,000 demonstrations; many robots, rooms and tasks."
   Interactive: `Quiz` "About how many times as many knobs as your network does OpenVLA have?" Options: (a) "About 60 million" (correct) (b) "About 60 thousand" — feedback: "7,000,000,000 ÷ 113 is about 62,000,000." (c) "About 60" — feedback: "7 billion is 7,000,000,000: divide by 113." Explain: "About 62 million times as many knobs, learned from about 800 times as many demonstrations, each far longer than one of your examples." (970,000 ÷ 1,200 ≈ 808.)
2. **Bigger doesn't remove the problem.** Text: "A big model's small mistakes still take it to places its demonstrations didn't cover. It is met as you met it in 10.3: with demonstrations from everywhere the robot might end up, from many people in many rooms, mistakes and recoveries included. Teams record tens to hundreds of demonstrations to teach one new task, and collecting them is a large part of the work."
   Interactive: `Quiz` "A model trained on 970,000 demonstrations is put in a kitchen unlike any in them. What should you expect?" Options: (a) "It may cope and it may not: how well it does there is something to measure" (correct) (b) "It works: it learned from so much" — feedback: "Much of a lot of kitchens is not this kitchen. Measure it." (c) "It fails: it has never seen this kitchen" — feedback: "Big models do cope with some new places; that is what the variety buys. Whether they cope with this one is measured, not assumed."
3. **A floor that is a little different.** Text: "Everything so far ran in a simulator that is the same every time. A real corridor isn't: the walls aren't quite where the plan says, readings are noisier and some go missing, wheels slip, motors lag."
   Interactive: `PredictPanel` (`gate="committed"`) wrapping `TeachRecorder` (`from="errors-that-grow"`) in test mode: 20 starts, each in its own varied world (S32), with the network from three laps. "In the clean world, the three-lap network got round from 14 to 17 of these 20 starts in our runs. In 20 varied worlds?" Options: (a) "About the same" — feedback: "Every difference on the list changes what the network sees or what its turns do." (b) "Fewer" (correct) (c) "More" — feedback: "Noise and lag make driving harder, not easier." Run: in our runs, 2 to 10 of 20. Then the same 20 with the network from 10.3 that had takeovers and the other-way lap (the sample driver's, if the learner made none): 18 to 20 of 20, against 20 of 20 clean. Explain: "The differences between a simulator and the world that make working code fail are the <Term>sim-to-real gap</Term>. The network that had seen more situations, recoveries included, coped with more of them."
4. **Training in many worlds.** Text: "One way researchers narrow the gap: train in many slightly different simulated worlds, so that the real one is one more variation. That is <Term>domain randomisation</Term>. OpenAI's robot hand that turned a Rubik's cube (2019) learned in simulation alone, in worlds that kept changing things like the cube's size and the friction, and then worked on the real hand, though not every time."
   `Reveal` "Did it help in the corridor?": "Not on its own. In our model, three laps driven in varied worlds did no better than three in the clean one: the network still had no examples of getting back from a mistake. What helped was examples of recovering."
5. **Watching a robot video.** Text: "A video shows a run that worked. Four questions to ask of it: How many tries is this one of? Were the starts like the training? What was different from training? What happens when it fails?"
   Interactive: `Quiz` "A video shows a robot folding a towel perfectly. Which fact would tell you most about how well it works?" Options: (a) "It folded 41 of 50 towels it had not seen before, in a room it was not trained in" (correct) (b) "The video is one take, with no cuts" — feedback: "One take is one try." (c) "It uses a model with billions of knobs" — feedback: "Size says what it might do, not what it does." Explain: "A count over many tries, on new towels in a new room, answers three of the four questions at once."
6. **Recall question 1** (this lesson).
7. **Recall question 2** (brings back `rewards`).
8. **Recall question 3** (brings back `same-command`).

### Code

None: `TeachRecorder` (W27), recorder id `beyond-the-demo`, `from="errors-that-grow"`, test mode only, with the tests `{ label: "20 starts", starts: 20, seed: 2024 }` and `{ label: "20 starts, varied worlds", starts: 20, seed: 2024, varied: 5000 }` (start i in world 5000 + i), run with any version the learner kept in 10.3.

### Questions

1. (This lesson) "The three-lap network got round from 14 to 17 of 20 starts in the clean world, and from 2 to 10 in varied worlds. What does the difference measure?"
   - "How much the policy relies on the world being exactly as it was taught in" (correct)
   - "How good the driving was" — feedback: "The same driving gave both numbers. Only the worlds changed."
   - "Bad luck in the varied worlds" — feedback: "Twenty worlds and three drivers all went the same way. That is more than luck."
2. (Brings back `rewards`) "Rewarded for being on the tape and steering gently, what did the search find?"
   - "Standing still on the tape" (correct)
   - "Smooth laps" — feedback: "Nothing in that reward paid for moving."
   - "Laps at top speed" — feedback: "That came from rewarding distance along the tape."
3. (Brings back `same-command`) "In 2.1, two seconds at half speed took the empty rover 0.50 m, to the pad. How far did the same command take the loaded rover?"
   - "0.40 m, 10 cm short" (correct)
   - "0.50 m" — feedback: "That was the empty rover. The package made the same command go less far."
   - "0.60 m" — feedback: "A heavier rover goes less far for the same command, not further."
   Explain: "Same command, different world, different result. A learned policy is a command too, from readings to turns, and the same thing happens to it."

### Recap

- A vision-language-action model is 10.2's idea at scale: images and words in, motions out. OpenVLA has about 7 billion knobs and learned from 970,000 demonstrations.
- Big models still meet compounding error, and meet it with demonstrations from everywhere the robot might go.
- A policy that works in a simulator can fail in a world a little different: the three-lap network went from 14 to 17 of 20 to 2 to 10. The one that had seen recoveries: 18 to 20.
- Of any robot video, ask how many tries, which starts, what was different, and what happens when it fails.

### Media

- None beyond the interactives.
- Video idea (later): one network driving the clean corridor and four varied ones side by side, the varied ones touching walls one by one.

---

## 10.6 `teach-test-fix`: Project: teach, test, fix

- **Kind** project. **Minutes** 40. **Hardware** no.
- **Summary** Train a policy, find where it fails, add the data that fixes it, and report the new success rate.
- **Objective.** The learner can teach a network to drive a new corridor; test it from 50 fixed starts, 25 each way round, each in its own varied world; open a failed run and say what went wrong in it; choose what to add (a lap the other way, takeovers from practice starts, or both); train again and test on the same 50; keep the version that tested best; and report before and after, with one failed run explained.
- **Prerequisites.** `beyond-the-demo`, `square`.
- **Python introduced.** None.

### Steps

1. **The brief.** "A new corridor: a loop round an L-shaped block, 0.4 m wide all the way, with one right-hand bend among the left-hand ones. Teach a network to drive it. Test it from 50 starts, 25 each way round, each in a world of its own that varies as in 10.5. Then find out where it fails, teach it there, and test it on the same 50. To pass, your report names one failed run of your first network, says what went wrong in it and what you added, and your new network gets round from at least 45 of the 50 starts, or from at least 8 more than your first did."
   `Figure`: `corridor-l` from above, the route down the middle drawn and the right-hand bend marked.
2. **Teach.** Interactive: `TeachRecorder` (W27) on `corridor-l` (Code, below): drive three laps, or "Use the sample driving" (about 1,500 examples). Then Train.
3. **Test.** "Test: 50 starts." The 50 tiles fill in; pressing one plays its run. In our runs the network from three laps one way got round from 39, 44 and 45 of 50. Text: "That is your 'before'. The recorder keeps it with the version it belongs to."
4. **Read a failure.** "Press a red tile." The run replays with lanes under it: the nearest wall, with the grey band of your own driving; the turn; which way round it was going. Text: "Read it the way 6.4 taught: what went wrong, the last thing that changed before it, every lane at that moment." Interactive: the recorder's "What went wrong in this run?" box (at least 15 words), kept with the report. Example answer: "It was going clockwise, the opposite way to all my laps. In a corner with the block on its right it turned late and touched the outer wall. None of my examples had corners that way round."
5. **Fix.** Text: "Choose what to add: one lap the other way round, takeovers from 20 practice starts, or both. Then Train, and test the same 50." In our runs: three laps plus one lap the other way, 47 to 49 of 50; with takeovers as well (the sample driver took over 43 to 74 times), 50, 42 and 48. In one of our runs the takeovers took the count from 47 down to 42. Text: "Adding examples usually helps and sometimes hurts. Test after every change, and keep the version that tested best: the recorder keeps them all."
   Interactive: `Quiz` "Your network got round from 47 of 50. After adding 60 takeovers it gets 42 of the same 50. What do you do?" Options: (a) "Go back to the 47 version and try a different change" (correct) (b) "Keep the new one: it learned from more examples" — feedback: "More examples isn't the aim; more starts getting round is. The test says the new one is worse." (c) "Test again until it says 47" — feedback: "The same network from the same 50 starts in the same worlds gives the same count every time. Testing again changes nothing."
6. **Report.** Interactive: the recorder's report: the version tested first and its count, the version reported and its count, the failed run (its replay link and the learner's words), and what was added between them. The recorder checks the pass rule and says what is missing, if anything: "Your first network got 33 of 50, so 41 passes. This one got 39."
7. **The failure that leads on.** Text: "'47 of 50' is a measurement, and it says more than any one lap. The hand-written programs of chapters 6 to 9 were judged on a few rooms each: the vacuum on 10 rooms, the errand on one flat, the sorter on three feeds."
   Interactive: `Quiz` "What does one good run of your errand program from 8.5 tell you?" Options: (a) "That it works" — feedback: "It worked once, in that flat, from that start." (b) "That it can work; how often it works needs many flats" (correct) (c) "Nothing at all" — feedback: "It tells you it can work. Not how often." Explain: "Chapter 11 measures: the whole errand, from parts of chapters 5 to 9, in buildings it has never seen."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `beyond-the-demo`).
10. **Recall question 3** (brings back `square`).

### Code

`TeachRecorder` (W27) carries the project; there is no Python. Recorder id `teach-test-fix`, scene `corridor-l`, `sample: true`, and the project test `{ starts: 50, bothWays: true, turn: 45, seeds: [4100, 4200], varied: [5000, 6000] }` (the first value for the 25 anticlockwise starts, the second for the 25 clockwise): starts 1 to 25 anticlockwise from seeds 4100 to 4124 in worlds 5000 to 5024, starts 26 to 50 clockwise from seeds 4200 to 4224 in worlds 6000 to 6024, each up to 6 cm off the middle and turned up to 45° from the corridor's direction. Practice starts for takeovers: 20, from seed 7000, in the clean corridor. Modes: drive (either way round), train, test, takeover, report. Every training is kept as a version, with what it learned from and its last test.

- **Pass criteria.** (1) A report naming one failed run of the first version tested, with at least 15 words on what went wrong, and what was added. (2) The reported version gets round from at least 45 of the 50 starts, or from at least 8 more than the first version tested (15 percentage points of 50, rounded up). Both are tested on the same 50 starts in the same worlds. In our runs: three laps one way, 39, 44 and 45; adding one lap the other way, 47 to 49, which passes in all three; adding takeovers as well, 50, 42 and 48, which passes in two. Counts can come out one or two different in another browser; the rule is judged in the learner's own browser, on the networks it trained, so the engine can't flip a result after the fact.
- **Hints** (staged; each opens after a test that doesn't pass). (1) "Open two or three red tiles. Which way round were they going? Where did they go wrong?" (2) "In our runs most failures went the other way round from the teaching laps. One lap that way gives the network examples of it." (3) "Take over from the practice starts when the network gets into trouble, and let go once it is back in the middle: short takeovers teach recovering, long ones only more of your driving." (4) "If a change made the count fall, go back to the version before (Versions) and try a different change."
- **Likely wrong turns and what the learner sees** (the counts are examples).
  - Testing again without changing anything: the same count, and "Same network, same starts, same worlds: the same 44 of 50. Change what it learns from."
  - Three more laps the same way: little change, "45 of 50, against 44: more of the same."
  - Takeovers that last whole laps: the count may fall, and "This version learned from 1,200 takeover examples, almost as many as your laps. Short takeovers teach recovering; long ones teach your driving over again."

### Questions

1. (This lesson) "Your first network got round from 41 of the 50 starts. After adding data, the new one gets 43 of the same 50, and 46 of 50 different starts. Which number compares fairly with 41?"
   - "43, from the same 50 starts" (correct)
   - "46, the better number" — feedback: "Different starts differ by chance: some sets are easier. Only the same starts compare networks."
   - "Their average, 44.5" — feedback: "An average mixes a fair comparison with an unfair one."
2. (Brings back `beyond-the-demo`) "Why did the network taught with takeovers and a lap the other way cope better in varied worlds?"
   - "It had examples of getting back from more situations" (correct)
   - "It was bigger" — feedback: "Both networks had the same 113 knobs."
   - "It was trained in varied worlds" — feedback: "Both were trained in the clean corridor. What differed was what their examples covered."
3. (Brings back `square`) "In 3.5, twenty slightly different rovers drove the same square. How many stopped on the mark?"
   - "9 of 20" (correct)
   - "All 20" — feedback: "The worst ended 23 cm away, and the average miss was 9 cm."
   - "1 of 20" — feedback: "Nearly half did. That was the trouble: some runs work and some don't."
   Explain: "One rover told you little; twenty told you how it goes. So with a learned policy: one lap says it can, and 50 starts say how often."

### Recap

- Teach; test from many starts; read a failure; add examples where it fails; test again on the same starts.
- Adding examples usually helps and sometimes hurts. Keep versions and test after every change.
- "47 of 50" is what a robot's ability looks like: a count over many tries, not one good run.

### Media

- None beyond the interactives.
- Video idea (later): 50 tiles turning green and red, then one red tile opening into its run.
