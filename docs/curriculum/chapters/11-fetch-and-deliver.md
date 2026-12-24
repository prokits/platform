# Chapter 11: Fetch and deliver

Chapter slug `fetch-and-deliver`. Three items (two lessons, one project), 88 minutes.

## Arc

- **Opening failure.** A delivery program put together from the toolbox (8.5's `go_to`, 9.5's `pick`, 9.6's `place`) fetches the package from the bookshelf in the practice flat and leaves it on the drop table in about 45 s (target). Run in 20 buildings it has never seen, it delivers in about 12 (target; the first plan said 61 of 100 rooms). It worked once, and it doesn't work. Both are true.
- **Through-line.** One run shows that something can happen, not how often. The honest measure is a success rate over many unseen worlds, and a rate comes with an uncertainty: 12 of 20 is 60%, give or take 11 points. A small test can let a weak program through. Failures sort into causes; fix the commonest first, using 6.4's five steps on one failed run, and measure again on the same worlds. The capstone puts every chapter's part on one rover and judges it on 20 buildings. Then: what makes a robot safe near people, who robots affect, and where to go next.
- **True at the end.** (1) 43 of 55 rooms is 78% ± 6%; 12 of 20 is 60% ± 11%; four times the runs halves the give-or-take. The vacuum with 6.3's reversing escape falls in 10 of the 55 pool rooms, and still passes 6.5's "Run all" about one press in nine (0.109). (2) The learner's delivery program delivers in at least 14 of 20 unseen buildings within 300 s without touching anything, and they explain one failure from its record. (3) An emergency stop has to work when the program is wrong, so it sits outside the program. At 0.5 m/s a person who takes 0.25 s to press it lets the rover travel 13 cm.
- **Misconceptions defused.** "It worked, so it works" (11.1). "A success rate is exact" (12 of 20 could well be 50% or 70%, 11.1). "Passing the test proves it" (a ten-room test passes a vacuum that falls in one room of six about one time in nine, 11.1). "Fix the failure you saw last" (group by cause, fix the commonest, 11.1). "Safety is a feature of the program" (the emergency stop and interlocks are outside it, 11.3).
- **Scope fences.** Simulated buildings only: the arm on the rover is simulator-only (course-plan.md, hardware). The program is given the building's map, where it starts and where the stations' docks are; it does not explore or localise from scratch, so 7.6's filter is not used. Statistics stop at a rate and its rough give-or-take; confidence intervals are named in a `Reveal`. Safety is principles, the emergency stop and interlocks, not standards; ROS is named as a next step, not taught.
- **Failure that leads on.** (End of course.)

## Shared setup

- **The rover with an arm** (S29; `rover="arm"`). Chapter 9's arm on chapter 8's rover: its shoulder over the rover's middle, reaching out to the rover's right in an upright plane across the rover. The links, limits, joint speeds, gripper, effort limits and grasp model are chapter 9's (S27, S28). The rover keeps its scanner, range sensor, encoders and gyro, and the program's pose is 7.2's estimate, drawn as the violet ghost.
- **Stations.** A bookshelf with the package on its bottom shelf, and a drop table. `task.stations` (A8) gives each one's dock pose: `{"shelf": (x, y, theta), "table": (x, y, theta)}`. The rover is docked when its middle is within 5 cm of the dock spot and its heading within 0.1 rad (about 6°) of theta. Docked, the station is on the rover's right: its front edge 0.175 m across from the shoulder, its surface 0.10 m below the shoulder (y = −0.10 in the side view, as chapter 9's table), and at the shelf the package's middle 0.21 m across when the rover is docked exactly. A side-view inset shows the arm and the station whenever the rover is docked.
- **The arm's rules on the rover** (A10). Arm calls work only when the rover is docked, except moving the arm back to straight up, (π/2, 0), which works anywhere; otherwise "The arm can only reach a station when the rover is docked at it." The wheels don't turn while the arm is out (more than 0.05 rad from straight up): `robot.drive` and `robot.wheels` do nothing, and the console says once "The arm is out: move it back to straight up, [1.571, 0], before driving." `arm.look()` (A13) at a docked station reports what is on its surface: `(None, "package", x)` at the shelf, `None` at the empty table.
- **The package.** 9.4's: a 4 cm box weighing 2 N, μ 0.5, named "package", with no colour. Held 0.21 m out it needs 2 × 0.21 = 0.42 N·m of the shoulder's 0.6 N·m; the shoulder gives way beyond 0.30 m (9.4, built: at 1.02 s, 0.30 m out). It is delivered when it rests on the drop table's surface and the fingers have let go: `sim.delivered` (True or False) and `sim.delivered_at` (seconds).
- **Chapter 9's numbers that hold at a station** (BenchSim, built). A pick with 9.5's `pick` takes 3.6 to 3.9 s. An item whose middle is 6 mm from where the fingers come down is centred by them; 2 cm off, a finger lands on it ("The arm touched the box."; here "The arm touched the package."). `place` swings to 9 cm above the surface with a joint move and lets go, 3 cm up.
- **The practice flat** (`delivery-practice`, widgets.md section 6). `plan-flat` (8.1 to 8.5): the map given, the start at (−0.95, 0.85) facing down the page. The shelf station is 8.5's: the package on the bookshelf's bottom shelf at (0.64, −0.30), the dock (0.85, −0.30, −π/2) in the bay, where 8.5's errand parks in 14.9 s, 1.7 to 2.7 cm from the spot (8.5's plan, to be measured). The drop table stands against the right wall, from x = 1.05 to 1.30 and y = 0.45 to 0.85, with its dock at (0.875, 0.65, π/2): up the bay from the shelf, facing up the page with the table on the right.
- **Buildings** (S33; scenes `building-<seed>`). 2.6 to 3.4 m by 2.0 to 2.6 m, two to four rooms joined by doorways 0.40 to 0.50 m wide, furniture of `lost-flat`'s kinds kept 0.30 m apart, the shelf and the table in different rooms, the start in a third room when there is one. In about half of them one 0.20 m box stands on the floor that `task.map` doesn't show. The pool is the buildings in which the reference delivers in five runs of five; "Run all" draws 20 from it each press.
- **Success rate and its give-or-take** (11.1). k successes in n runs: the rate is p = k ÷ n, and it could well be off by about √(p × (1 − p) ÷ n). 12 of 20: 60% ± 11 points. 14 of 20: 70% ± 10. 16 of 20: 80% ± 9. 18 of 20: 90% ± 7. 43 of 55: 78% ± 6. 47 of 50: 94% ± 3. The chance that ten rooms drawn from the 55 all miss the 10 the reversing-escape vacuum falls in: 45/55 × 44/54 × … × 36/46 = 0.109.
- **6.4's five steps** (as written in 6.4). Find the symptom and its time. Step back to the last change of state before it. Read every lane at that moment: what it sensed, what it was told. Find the rule in the program that fired, or should have, and check it against those readings. Change one thing, run again and compare the two records. In short: symptom, state, senses, rule, test.
- **"Target."** Nothing about buildings, docking or the arm on the rover is built yet. Every number about them in this chapter is a target for the built generator and the reference, marked "(target)", to be measured before the lessons are written, and the failure causes named in 11.1 are the ones the built report has to show; if the built runs show other causes, the steps use those. Numbers about chapter 6's rooms come from the built simulator (codelab.md, "Chapter 6's rooms").
- **Colours.** As before: the rover blue, its route a thin blue line, the estimate's ghost violet, stations and docks yellow, the package brown. Tiles green with a tick when delivered, red with a cross when not; in the report each cause has its own colour, the same on its tiles.
- **Widgets.** `CodeLab` (rover, `rover="arm"`), `BatchRunner` (tiles, with `report`: the success rate, its give-or-take and failures by cause), `FlightRecorder`, `ClipQuiz`, `ExplainMoment`, `PredictPanel`, `Quiz`, `NumericAnswer`, `Sort`, `Figure`, `Reveal`, `Callout`. New in this chapter: the arm on the rover and docking (S29), the building generator (S33), `BatchRunner`'s `report` (the "FleetReport" of the earlier plan, W7), project `buildings` (C9), and the lesson-local `StopButton` (11.3).
- **Worlds** (widgets.md section 6): `delivery-practice`, `building-<seed>`, and chapter 6's `vacuum-room-<seed>` for 11.1's numbers.

---

## 11.1 `many-rooms`: One run proves nothing

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Run one program in many buildings at once and read what the success rate tells you.
- **Objective.** The learner can explain why one passing run shows that something can happen and not how often; measure a success rate over many unseen worlds; give its rough give-or-take, √(p(1 − p) ÷ n), and say that four times the runs halves it; see how a small test can let a weak program through; group failures by cause and fix the commonest first; and take one failure through 6.4's five steps, then measure the fix on the same worlds.
- **Prerequisites.** `teach-test-fix`, `reading-the-record`.
- **Python introduced.** None: the delivery program is read, not written. (`task.stations` appears in it.)

### Steps

1. **It delivered.** Interactive: a read-only `CodeLab` (`first-delivery`, Code below) in `delivery-practice`: the course's first delivery program, put together from the toolbox. Run: the rover plans and drives to the shelf and docks; in the inset the arm comes down, picks the package and rises; the rover drives up the bay to the table; the arm swings out and lets go. "Delivered at 45 s" (target). Text: "Every part of this program passed a lab of its own. Put together, they fetch and deliver."
2. **Twenty buildings it has never seen.** Interactive: `PredictPanel` with a guess from 0 to 20 (`gate="committed"`) wrapping `BatchRunner` (`layout="tiles"`, `program={{ lab: "first-delivery" }}`, 20 buildings, `report`). "In how many of 20 new buildings will it deliver?" Run: the tiles fill in; about 12 of 20 (target). Text: "In the practice flat it worked. In twenty others it worked in about twelve. One run shows that the robot can do something. Only many runs say how often it does."
3. **How sure is 60%?** Text: "12 of 20 is a <Term>success rate</Term> of 60%. Another 20 buildings could well give 10 or 14. A rough rule for how far a rate can wander: give or take √(p × (1 − p) ÷ n), where p is the rate and n the number of runs. Here √(0.6 × 0.4 ÷ 20) = 0.11: 60%, give or take 11 points."
   Interactive: `NumericAnswer` "In 6.5, the vacuum with 6.3's reversing escape passed 43 of the 55 pool rooms. Give or take how many percentage points?" answer 6, unit points, tolerance 0.6. Explain: "p = 43 ÷ 55 = 0.78, and √(0.78 × 0.22 ÷ 55) = √0.0031 = 0.056: 78%, give or take about 6 points."
   `Reveal` "More runs, less wobble": "n is under the square root, so four times the runs halves the give-or-take: 60% from 80 runs would be give or take 5.5 points. Statisticians usually double the give-or-take, which covers the true rate about 95 times in 100, and call the range a confidence interval."
4. **A small test can let a weak program through.** Text: "6.5's 'Run all' drew ten rooms, needed eight and allowed no falls. The reversing-escape vacuum falls in 10 of the 55 pool rooms, about one room in six."
   Interactive: `Quiz` "How often does a draw of ten rooms miss all ten of the rooms it falls in?" Options: (a) "About one draw in nine" (correct) (b) "Never" — feedback: "45 of the 55 rooms are safe for it, so a draw of ten can land entirely among them." (c) "About half the time" — feedback: "Each room drawn has to be one of the safe ones, ten times over, and the odds shrink every time." Explain: "45/55 × 44/54 × … × 36/46 = 0.109. About one press in nine, 'Run all' passes a vacuum that falls down the stairs in one room in six. A pass is evidence, and a bigger test is better evidence."
5. **Failures, sorted.** Interactive: the same `BatchRunner`, its report open: the red tiles grouped by cause, each group named with a count (targets): "The arm refused: not docked (4)", "A finger landed on the package (3)", "Touched a door frame (1)". Pressing a group plays its first run. Text: "Fixing one cause wins back every building in its group. Start with the biggest."
6. **One failure, five steps.** Interactive: `FlightRecorder` on the first "not docked" run (lanes `state`, `wheels` and `est`), with the console under it. Text: "6.4's five steps, on the whole robot. The symptom: at 31.4 s the program stops with 'The arm can only reach a station when the rover is docked at it.' The last change of state: 'to shelf' to 'pick', at 31.4 s. Every lane there: the estimate is 2 cm from the dock spot, and the heading is 0.35 rad, 20°, from the dock's. The rule: `go_to` stops within 3 cm of the spot whichever way the rover faces, and this route came into the bay from the side." (Times and angles are targets: the built run's own go here.)
   Interactive: `ClipQuiz` on that run: "Why did the arm refuse?" Options: (a) "The rover stopped on the dock spot facing the wrong way, and nothing turned it to the dock's heading" (correct, lesson `follow-the-plan`) (b) "The package was out of reach" — feedback: "It was 0.21 m across, well inside 0.30 m. The arm never moved." (lesson `awkward-poses`) (c) "The estimate was wrong" — feedback: "The estimate was 2 cm from the truth. Look at the heading." (lesson `drift-and-landmarks`). Cause: the moment the program stops, label "Stopped 20° off the dock's heading".
   Text: "The fifth step: change one thing, run again and compare."
7. **The fix, measured.** "One change: after `go_to`, turn on the spot to the dock's heading." Interactive: the same `BatchRunner` with the changed program (a second read-only lab, `first-delivery-face`), on the same 20 buildings. Run: about 16 of 20 (target). Text: "One cause fixed, measured on the same buildings, so the difference is the change. Four buildings still fail, for other reasons. The next lesson is yours: build the delivery, run it in twenty buildings, and fix what remains."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `teach-test-fix`).
10. **Recall question 3** (brings back `reading-the-record`).

### Code

Two read-only labs (`readOnly`), kind rover, `rover="arm"`, world `delivery-practice`, `toolbox: ["go_to", "pick", "place"]`, `maxTime: 300`, `recorder: ["state", "wheels", "bumper", "est"]`, checks `expr` `sim.delivered` (label "The package is on the table") and `no-collisions`. They are there to be run and lent to `BatchRunner`, so they pass or fail in front of the learner but carry no part of the lesson's completion.

`first-delivery`:

```python
from toolbox import go_to
from toolbox import pick, place

SURFACE = -0.10
REACH = 0.21
UP = [1.571, 0]

pose = task.start
plot("state", "to shelf")
shelf = task.stations["shelf"]
pose = go_to(shelf[:2], pose)
plot("state", "pick")
pick(REACH, SURFACE)
arm.move_joints(UP)
plot("state", "to table")
table = task.stations["table"]
pose = go_to(table[:2], pose)
plot("state", "place")
place(REACH, SURFACE)
arm.move_joints(UP)
plot("state", "done")
t = round(clock(), 1)
print("Done at", t, "s")
```

`first-delivery-face`: the same, with `face(theta)` from 11.2's starter defined above the errand and `face(shelf[2])` and `face(table[2])` after the two `go_to` lines.

What the built report has to show, in about 20 buildings (targets): "not docked" is the commonest cause of failure for `first-delivery` and disappears with `face`; "a finger landed on the package" comes from picking blind at 0.21 m when the rover parks 2 cm or more off across, and stays until the program looks first (11.2); "touched a door frame" comes from the route follower cutting a corner right after a doorway. In the practice flat both programs deliver, because both routes arrive along the docks' headings.

### Questions

1. (This lesson) "A program delivers in 18 of 20 buildings. Roughly how far could its true rate be from 90%?"
   - "About 7 points either way" (correct)
   - "About 1 point" — feedback: "20 runs can't pin a rate that closely: √(0.9 × 0.1 ÷ 20) = 0.067."
   - "About 20 points" — feedback: "That is three times too much. √(0.9 × 0.1 ÷ 20) = 0.067: about 7 points."
2. (Brings back `teach-test-fix`) "In 10.6, why were the old and new networks tested on the same 50 starts?"
   - "So that a difference comes from the change, not from easier or harder starts" (correct)
   - "Because the network remembers the starts" — feedback: "It never sees the tests. It learns only from examples."
   - "To save time" — feedback: "New starts take no longer to run. The same starts make the comparison fair."
3. (Brings back `reading-the-record`) "In 6.4's method, what comes right before 'change one thing, run again and compare'?"
   - "Find the rule that fired, or should have, and check it against the readings" (correct)
   - "Find the symptom and its time" — feedback: "That is the first step. The rule comes fourth, after the state and the senses."
   - "Read the whole program from the top" — feedback: "The method starts from the moment that matters, not from the top of the program."

### Recap

- One run shows that a robot can do something. A success rate over many unseen worlds says how often.
- A rate wobbles by about √(p(1 − p) ÷ n): 12 of 20 is 60% give or take 11 points. Four times the runs halves that.
- A small test can pass a weak program: ten rooms let the falling vacuum through about one time in nine.
- Group failures by cause, fix the commonest, measure again on the same worlds.

### Media

- None beyond the interactives.
- Video idea (later): twenty buildings delivering at once, each tile ending green or red, then the red ones sliding into piles by cause.

---

## 11.2 `deliver`: Project: fetch and deliver

- **Kind** project. **Minutes** 60. **Hardware** no.
- **Summary** Find the package, pick it up and deliver it in buildings the rover has never seen.
- **Objective.** The learner can put the course's parts together into one program: plan and drive to a station with `go_to`, turn to the dock's heading, look before picking, check what the fingers hold, bring the arm up before driving, deliver to the table within reach; test in the practice flat, then in 20 unseen buildings; read the report by cause; take a failed building through 6.4's five steps; change one thing at a time and measure again; and explain one failure from its record.
- **Prerequisites.** `many-rooms`, `follow-the-plan`.
- **Python introduced.** `task.stations[name]` (A8), and taking a tuple apart into three names; `arm.look()` at a station (A13); a program built mostly of calls to functions written earlier.

### Steps

1. **The brief.** "In every building, a package waits on a bookshelf's bottom shelf, and a drop table stands in another room. Fetch the package and leave it on the table, within 300 s, without touching anything. You know the building's map, where you start, and where each station's dock is; you don't know the building in advance. To pass: deliver in at least 14 of 20 buildings you have never seen, and explain one failed run from its record."
   `Figure`: a building from above, the start, the shelf's dock and the table's dock marked, with the side-view inset of the arm at the shelf.
2. **Plan the errand.** Interactive: `Order`: "Drive to the shelf's dock" / "Turn to the dock's heading" / "Ask where the package is" / "Pick it up, and check the fingers hold it" / "Bring the arm up" / "Drive to the table's dock and turn to its heading" / "Let go over the table, within reach" / "Bring the arm up". Explain: "Two of these are there because of 11.1: the turn, and the look."
3. **Build it in the practice flat.** "Fill in the two gaps, and run it here until it delivers." (Code, below.) Run, in our reference (target): docked at the shelf at about 16 s, the package picked by 21 s, docked at the table at about 31 s, delivered at about 36 s.
4. **Run all.** "Press Run all: 20 buildings drawn from the pool." The tiles fill in, building by building, with the report (rate, give-or-take, causes). Text: "Partial results count: each green tile is a building where everything worked."
5. **Read a failure.** "Choose a red tile and take it through 6.4's five steps: the symptom and its time, the last change of state, every lane there, the rule, then one change." Interactive: `ExplainMoment` (W20) on the lab, `minWords: 25`: "Scrub to the moment it went wrong in a failed building, and explain what happened and why." Example answer: "At 52.3 s, in 'to table', the rover clipped the door frame right after the doorway. The route turns right there, and with a lookahead of 0.15 m the rover aims past the corner and cuts it. In the toolbox I set LOOKAHEAD to 0.10 m, and on the same 20 buildings it no longer touches." If every building delivered, the prompt asks for the moment in any run where the rover came nearest to touching something.
6. **Fix one thing, measure again.** Text: "Change one thing, then Run all again. The same 20 buildings come back until you ask for a new draw, so a difference is your change." In our reference runs (targets): the starter with the gaps filled delivers in about 17 of 20; the commonest remaining causes and their fixes are in the hints.
7. **Share it.** A replay link to a delivered run (C11).
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `many-rooms`).
10. **Recall question 3** (brings back `follow-the-plan`).

### Code

World: the lab's own Run is `delivery-practice`; the project draws 20 buildings. Lab id `deliver`. Kind rover, `rover="arm"`. `toolbox: ["go_to", "pick", "place"]` (`go_to` from 8.5, which brings `follow`, `mark` and their constants; `pick` from 9.5; `place` from 9.6). `project={{ label: "Run all", noun: "Building", buildings: 20, require: 14 }}`. `maxTime: 300`. `recorder: ["state", "wheels", "bumper", "est"]`; the state lane shows the program's `plot("state", ...)` labels.

Starter:

```python
import math
from toolbox import go_to
from toolbox import pick, place

SURFACE = -0.10
UP = [1.571, 0]

def face(theta):
    # Turn on the spot to face theta
    while True:
        gyro = robot.heading()
        now = task.start[2] + gyro
        d = theta - now
        err = math.atan2(math.sin(d),
                         math.cos(d))
        if abs(err) < 0.03:
            robot.stop()
            return
        robot.drive(0, 3 * err)
        sleep(0.02)

def dock(name, pose):
    # Drive to a station's dock spot,
    # then turn to its heading
    x, y, theta = task.stations[name]
    pose = go_to((x, y), pose)
    face(theta)
    return (pose[0], pose[1], theta)

pose = task.start
plot("state", "to shelf")
pose = dock("shelf", pose)

plot("state", "pick")
# Ask the arm's camera where the
# package is, then pick it there
___
arm.move_joints(UP)

plot("state", "to table")
pose = dock("table", pose)

plot("state", "place")
# Let go far enough in to land on
# the table, and within 0.30 m
place(___, SURFACE)
arm.move_joints(UP)

plot("state", "done")
t = round(clock(), 1)
print("Done at", t, "s")
```

Reference solution: the pick,

```python
seen = arm.look()
colour, kind, x = seen
held = pick(x, SURFACE)
if held is None:
    # Missed: look again and retry
    seen = arm.look()
    colour, kind, x = seen
    held = pick(x, SURFACE)
```

and `place(0.25, SURFACE)`: the table's front edge is 0.175 m across when the rover is docked exactly and at most 0.225 m when it is docked 5 cm out, so 0.25 m puts the package's middle at least 2.5 cm onto the table, and holding it there needs 2 × 0.25 = 0.5 N·m of the shoulder's 0.6.

- **Pass criteria.** In each building: `expr` `sim.delivered` (label "The package is on the table", `fail`: "The package isn't on the table."); `no-collisions`. Project: 14 of 20 (`require: 14`), the lab's own Run being practice. The course plan's "no contact faster than 0.1 m/s" becomes plain `no-collisions`: the check exists, the planner keeps 0.10 m of margin, and a touch is a failure the learner can read. Then the `ExplainMoment` of step 5 is written. Targets for the built reference: it delivers in every pool building by construction, in 30 to 60 s; the starter with the reference's two gaps delivers in about 17 of 20; with step 5's lookahead change as well, about 19.
- **Hints** (staged; each opens after a run of "Run all" that doesn't pass). (1) "Open the report. Which cause has the most tiles? Start there." (2) "A finger on the package: the rover parked a little off. `arm.look()` says where the package really is; pick at that x." (3) "Touching a door frame right after a doorway: the follower aims 0.15 m ahead and cuts the corner. Lower `LOOKAHEAD` in the toolbox's `go_to` (Toolbox tab, Edit), or slow down." (4) "Missed picks: `pick` returns None when the fingers hold nothing. Look again and try once more before driving off empty-handed." (5) "The package lands on the floor at the table: let go further in. Keep within 0.30 m: beyond it the shoulder gives way under 2 N (9.4)."
- **Likely wrong programs and what the learner sees.**
  - `pick(0.21, SURFACE)` without looking: delivers in the practice flat, and in some buildings a finger lands on the package: "The arm touched the package. The rover parked 2.4 cm further from the shelf than its dock spot, so the package was at 0.234 m, not 0.21. `arm.look()` says where it is." (Numbers in the message are the run's own.)
  - `place(0.21, SURFACE)` or less: when the rover parks a little far from the table, the package lands over the edge and falls: "The package fell to the floor beside the table. Let go further onto it."
  - `robot.drive` with the arm out (an `arm.move_joints(UP)` deleted): the rover sits at the shelf until time runs out, and the console says "The arm is out: move it back to straight up, [1.571, 0], before driving."
  - `colour, kind, x = arm.look()` before docking (the `dock` line moved below it): "The arm can only reach a station when the rover is docked at it."

### Questions

1. (This lesson) "Your delivery passes 15 of 20 buildings. A friend's passes 16 of 20 on a different draw. Is your friend's program better?"
   - "Can't tell: each rate wobbles by about 10 points, and the buildings differ" (correct)
   - "Yes: 16 is more than 15" — feedback: "One building in twenty is well inside the wobble, √(0.75 × 0.25 ÷ 20) = 0.10, and the draws are different."
   - "No: you passed and so did they" — feedback: "Both passing says both reached 14. It doesn't rank them."
   Explain: "Run both on the same draw of 20, or better, on many more buildings."
2. (Brings back `many-rooms`) "In 11.1, why did the arm refuse in the commonest failure?"
   - "The rover stopped on the dock spot facing the wrong way" (correct)
   - "The package was too heavy" — feedback: "At 0.21 m it needs 0.42 N·m of the shoulder's 0.6. The arm never moved."
   - "The program never called `pick`" — feedback: "It called `pick`, and the arm refused because the rover wasn't docked."
3. (Brings back `follow-the-plan`) "In 8.5, what did the rover do when a box nobody had mapped landed on its route?"
   - "Saw it with the range sensor, marked it, grew the map again and planned a new route" (correct)
   - "Pushed into it" — feedback: "That was before replanning: following the route alone never reads the range sensor."
   - "Stopped and waited for it to move" — feedback: "Nothing in the program waits. It plans round."
   Explain: "Your `go_to` still does that, in every building with a box the map doesn't show."

### Recap

- A robot program is parts, each tested, put together: plan, drive, dock, look, pick, check, carry, place.
- Test in one place, then measure in many. Read the failures by cause and fix the commonest.
- Change one thing at a time and measure again on the same worlds.

### Media

- None beyond the interactives.
- Video idea (later): one delivery from above with the arm's inset beside it, the route redrawn when a box the map didn't have comes into view.

---

## 11.3 `what-next`: Safety, people, and what comes next

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Make a robot safe around people, think about who robots affect, and choose your next step.
- **Objective.** The learner can say what an emergency stop is and why it sits outside the program; measure their own reaction time and work out the distance a rover covers before it stops, speed × (reaction time + braking time); name interlocks, speed limits and sensing as protections built into a robot, with the arm's interlock from 11.2 as one; say who is affected when robots arrive (people working beside them, people whose jobs change, people nearby, people whose homes a robot's sensors record) and a question to ask for each; and name next steps: a real robot, ROS, and the five subjects this course opened (control, estimation, planning, manipulation, learning).
- **Prerequisites.** `deliver`, `sense-think-act`.
- **Python introduced.** None.

### Steps

1. **Someone steps out.** Interactive: lesson-local `StopButton` (in the lesson folder): the delivery rover drives down a corridor at 0.25 m/s; at a random moment between 2 and 6 s a person, seen from above, steps into the corridor ahead; the learner presses Stop (the space bar, or a large red button on a phone). Readouts: reaction time, the distance the rover went after the person appeared, and after Stop was pressed (braking, 0.01 s). Three tries, then three at 0.5 m/s. Gate: six tries. Text: "Most people take 0.2 to 0.4 s, and longer when they aren't expecting it."
   Interactive: `NumericAnswer` "You take 0.25 s to press Stop, and the rover brakes in 0.01 s. At 0.5 m/s, how far does it go after the person appears?" answer 0.13, unit m, tolerance 0.005. Explain: "0.5 × (0.25 + 0.01) = 0.13 m: 4.5's stopping distance, with you as the reaction time. The rover's own rule from 4.5 stops it in 8 cm at that speed, if the rule is running."
2. **Why the stop is outside the program.** Text: "An <Term>emergency stop</Term> cuts the robot's motion at once, whatever the program is doing. On a real robot it is a switch that cuts power to the motors, not a line of code, because the moment you need it is the moment the program is wrong: stuck in a loop, misreading a sensor, or crashed."
   Interactive: `Quiz` "A program is stuck in a `while True:` loop that drives forward. Which stop still works?" Options: (a) "A switch that cuts the motors' power" (correct) (b) "An `if` in the program that checks a stop button" — feedback: "The loop never reaches that `if`, so it never checks." (c) "A message sent to the program asking it to stop" — feedback: "The program is busy in its loop and never reads the message."
3. **Protections built in.** Text: "Robots that work near people carry more than an emergency stop. Interlocks: in 11.2 the wheels would not turn while the arm was out, whatever your program asked. Limits on speed and force near people. Sensors that slow the robot when someone is close, like 4.5's stopping rule pointed at people."
   Interactive: `Sort` into "Works even if the program is wrong" and "Works only if the program is right": "An emergency stop that cuts the motors' power" (works), "The rover's interlock: no driving while the arm is out" (works), "A top speed set in the motor driver" (works), "Your range-sensor stop rule from 4.5" (only if right), "A state that slows down near people" (only if right). Explain: "Good designs use both: the program tries to be careful, and protections outside it catch the times it isn't."
4. **Who robots affect.** Text: "A robot changes things for more people than the one who programs it. People who work beside it: is it safe, and does it set their pace? People whose jobs change: in many warehouses robots now carry the shelves and people pick from them. People nearby: who answers for a delivery robot that knocks someone over on a pavement? People at home: a robot vacuum with a camera maps the house, and in 2022 pictures taken inside testers' homes by development robot vacuums, sent away to label for training, were shared online by some of the people labelling them."
   Interactive: `Quiz` "A hospital plans robots that carry medicines down corridors. Which question matters before anything else?" Options: (a) "What happens when one fails, and who near it could be hurt?" (correct) (b) "How fast can it go?" — feedback: "Speed matters, but only once you know what a failure costs and who is near." (c) "Which network does it use?" — feedback: "The method matters less than what it does when it goes wrong, as 10.5 asked of demo videos." Explain: "Four questions for any robot: Who is near it? What happens when it fails? Who sees what its sensors record? Who decided it should be there, and who can say no?"
5. **What comes next.** Text: "This course opened five of robotics' big subjects: control (chapter 5), estimation (7), planning (8), manipulation (9) and learning (10). Each goes much deeper." Three next steps, each a short paragraph: (1) **A real robot.** The optional real-robot parts of chapters 1 to 8 run your programs on a supported kit, and a robot on a real floor teaches what no simulator does. (2) **ROS.** <Term>ROS</Term>, the Robot Operating System: the tools most research labs and many companies use to join sensors, planners and motors as programs that pass messages. ROS 2 is the current version, and its tutorials start with a simulated robot. (3) **The subject you liked most.** Control: *Feedback Systems* by Åström and Murray (free online). Estimation: *Probabilistic Robotics* by Thrun, Burgard and Fox. Planning: *Planning Algorithms* by LaValle (free online). Arms: *Modern Robotics* by Lynch and Park (free online, with video lectures). Learning: Berkeley's deep reinforcement learning course, CS 285 (lectures online).
   `Figure`: the course map's rover with every part it gained: distance sensor, package lift, encoders, scanner, gyro and line sensors, bumper and status light, position estimate, map and planner, arm, learned skill.
6. **Recall question 1** (this lesson).
7. **Recall question 2** (brings back `deliver`).
8. **Recall question 3** (brings back `sense-think-act`).

### Code

None. `StopButton` is lesson-local (widgets.md section 7): a corridor 3 m long seen from above, the rover from 4.5 (braking 0.01 s), a person who steps out at a random time from the page's own random numbers, and a Stop button; it keeps each try's reaction time and stopping distance in a small table and draws the stopping points on the floor.

### Questions

1. (This lesson) "Why is an emergency stop a switch that cuts the motors' power, and not a line in the program?"
   - "It has to work when the program is wrong or stuck" (correct)
   - "Switches are faster than Python" — feedback: "Python is fast enough. A program stuck in a loop never gets to the line, however fast it runs."
   - "Programs can't stop motors" — feedback: "They do it all the time: `robot.stop()`. The stop has to work when the program can't."
2. (Brings back `deliver`) "In 11.2 the wheels wouldn't turn while the arm was out. What kind of protection is that?"
   - "An interlock" (correct)
   - "An emergency stop" — feedback: "A person presses an emergency stop. An interlock acts by itself whenever a condition is unsafe."
   - "A reward" — feedback: "A reward scores behaviour for a search (10.4). An interlock forbids it outright."
3. (Brings back `sense-think-act`) "In 1.1 the rover checked its distance sensor 20 times a second. Where is that loop in your delivery program?"
   - "Inside the route follower: read the counts and the gyro, choose a turn toward the aim, drive, sleep 0.05 s, again" (correct)
   - "There is none: the program runs once from top to bottom" — feedback: "The top level runs once. Inside `go_to`, `follow`'s `while` loop goes round 20 times a second until the rover arrives."
   - "Only in `pick`" — feedback: "`pick` moves the arm in steps too, but the driving loop is in `follow`."
   Explain: "Sense, think, act, again: the loop from the first lesson is still the heart of the last."

### Recap

- An emergency stop works when the program is wrong, so it sits outside it. Your reaction time is part of the stopping distance: 0.5 m/s × 0.26 s = 13 cm.
- Interlocks, limits and sensing are protections built in; good designs use them as well as careful programs.
- Robots affect people who work beside them, people whose jobs change, people nearby and people whose homes they record. Ask who is near, what happens when it fails, who sees the data, and who decided.
- Next: a real robot, ROS, and a deeper course in the subject you liked most.

### Media

- None beyond the interactives.
- Video idea (later): the rover's parts added one by one, chapter by chapter, ending with the delivery.
