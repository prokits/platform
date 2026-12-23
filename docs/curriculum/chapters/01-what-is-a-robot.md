# Chapter 1: What makes it a robot?

Chapter slug `what-is-a-robot`. Five items, 65 minutes. Read with [course-plan.md](../course-plan.md), [widgets.md](../widgets.md) and [robot-api.md](../../authoring/robot-api.md).

## Arc

- **Opening.** There is no earlier rover. The very first step puts a rover on screen and the learner drives it onto a pad within a minute, with no reading first. Then the rover drives itself, and the question of the chapter appears: what changed?
- **Through-line.** A robot is a loop: sense, decide, act, repeat. The rover experiences the world only as a handful of numbers. Plain wiring from those numbers to the motors can look like intention. A program is the "decide" part written down, and a loop is what makes a program react.
- **True in the learner's head at the end.** (1) A robot is defined by its loop, not its shape. (2) The rover knows only its readings, never "a room" or "a crate". (3) A command stays in force until replaced, and time passes only in `sleep()`. (4) A `while` loop that reads a sensor makes the rover react, and how often it looks matters.
- **Misconceptions and how they are defused.** "Robots look like people and understand what they see": a sorting task where the surgical robot turns out to be steered by a person and the thermostat closes its own loop (1.1), and driving blind from five numbers (1.2). "Clever behaviour needs clever code": a vehicle with two wires and no program seems afraid of light (1.3). "A command is a momentary nudge" and "code runs in real time": the first program that forgets `sleep()` does not move at all (1.4).
- **Scope fences.** No motor physics (chapter 2), no arc or turning maths (chapter 3), no noise or filtering (chapter 4; range noise stays at 5 mm or off), no proportional control (chapter 5; the stop rule in 1.5 is a threshold only), no functions (3.2) and no lists (4.2). Turning appears only through the drive pad and sliders, never computed.
- **Failure that leads on.** The last step of 1.5 loads the package onto the rover and re-runs the pad-parking program from 1.4: it stops 10 cm short. Chapter 2 opens there.

## Shared setup for this chapter

- **Rover.** Default rover from `src/lib/sim/rover.ts`: wheel base 0.14 m, wheel radius 0.033 m, body radius 0.09 m, full speed 0.5 m/s. Motor lag 0.03 s while speeding up and 0.01 s while braking: the motor driver brakes when told to stop (the `brakeTau` sim feature in widgets.md). Noise off unless a step says otherwise. Full speed is 0.5 m/s, so `robot.wheels(0.5, 0.5)` drives at 0.25 m/s.
- **Drive pad.** The stick built into `DriveRoom` and `NumbersOnlyDriver` (the plan's `JogPad`): on a laptop the arrow keys or W A S D, on a phone a round stick to drag. Forward is 0.6 of full speed (0.3 m/s); turning spins at ±0.5 on each wheel.
- **Payload.** "The package" is the payload preset from widgets.md (sim features): wheel speed drops by 0.04 m/s, motor lag rises to 0.10 s while speeding up and 0.02 s while braking.

---

## 1.1 `sense-think-act`: Sense, think, act

- **Kind** lesson. **Minutes** 12. **Hardware** no.
- **Summary** Drive a rover, then watch it drive itself, and find the loop inside every robot.
- **Objective.** The learner can name the sensor, the decision and the actuator in a described machine, sort machines by whether they close their own loop, and predict that a slower loop reacts later.
- **Prerequisites.** None. This is the first lesson of the course.

### Steps

1. **Hook.** No heading, one line: "This is a rover. Drive it onto the yellow pad." The stage is visible without scrolling on a phone.
   Interactive: `<DriveRoom scene="first-room" gate={{ type: "reach", goal: "pad" }} badge="On the pad" />`: a 2 × 1.25 m table-top arena, a crate (0.22 × 0.55 m) at (0.05, −0.12), pad at (0.68, 0.3) radius 0.15 m, start (−0.7, −0.32, 0). The learner drives with the stick, arrows or W A S D. Gate: rover centre inside the pad. Surprise: none needed; the point is a win inside a minute. The stage's status reads "On the pad" when done.
2. **Predict.** "Now the rover will drive itself. It will head toward the crate. What will it do when it gets close?"
   Interactive: `PredictPanel` with the same room, the rover reset to the start, autopilot off until the learner commits. Options: (a) "Drive straight into the crate"; (b) "Turn away before it touches" (correct); (c) "Plan a path around the crate to the pad"; (d) "Stop and wait for you". After commit, "Run" starts the autopilot: forward at 0.4 m/s; when the front distance reading is below 0.35 m it spins left until the reading is above 0.6 m, then drives on. It wanders, never touching anything, and never goes to the pad.
   Feedback on commit (shown after the run): (a) "It would, if it could not measure the gap. It has a distance sensor pointing forward." (c) "It has no map and no idea where the pad is. It turns when one number gets small, and that is all." (d) "Nothing tells it to wait. It keeps doing what its rule says."
3. **Name it.** The rule it ran, in three plain lines on screen: "Measure the distance ahead. If it is under 0.35 m, turn left. Otherwise drive forward. Do this 20 times a second." A <Term>robot</Term> is a machine that does this kind of thing for itself: it senses, decides and acts in a loop, without a person steering each move. The part that measures is a <Term>sensor</Term>, the part that moves is an <Term>actuator</Term>, and the repeat is the <Term>control loop</Term>.
   Interactive: `LoopDiagram` (lesson-local) beside the running autopilot: three boxes, Sense, Think, Act, in a ring. Each pass of the loop lights them in turn; the Sense box shows the live reading ("0.82 m"), Think shows the branch taken ("far: drive"), Act shows the wheel commands ("0.8, 0.8"). The loop is slowed to 2 passes per second for this step only, so the learner can follow it, with a switch "Show at real speed".
4. **Play.** "Which box changes the rover's path the moment it changes?"
   Interactive: same `LoopDiagram`, now editable: a slider for the turn threshold (0.10 to 0.80 m, step 0.05, default 0.35) in the Think box. The learner moves it and watches: at 0.20 m and below the rover clips the crate or a wall within half a minute (the reading is taken from the front of the body, and it is still moving while it starts to turn), from 0.25 to 0.45 m it wanders for as long as you like without touching anything, and at 0.80 m nowhere in this small room looks far enough away, so it spins on the spot and goes nowhere. (Measured in `first-room`: first touch at 9 s with 0.20 m and 10 s with 0.10 m; none in 10 minutes from 0.25 to 0.60 m.) Gate: none (exploration). Surprise: a single number in the "think" box gives the rover a different personality.
5. **Sort.** "This course uses one test: does the machine close its own loop? Sort these."
   Interactive: `Sort` (exists) with buckets "Closes its own loop", "Runs a fixed sequence", "A person closes the loop". Items: Thermostat (own loop), Robot vacuum (own loop), The rover's autopilot (own loop), Dishwasher on its timer (fixed sequence), Music box (fixed sequence), Unimate, the first factory robot arm, 1961, repeating taught moves (fixed sequence), Remote-control toy car (person), da Vinci surgical system (person). Explain on completion: "The da Vinci is called a surgical robot, but a surgeon moves every instrument through it; the loop runs through a person. The thermostat looks nothing like a robot and closes its own loop. In this course the loop decides, not the shape."
6. **Twist: how often it looks.** "The autopilot checks 20 times a second. What if it checked once a second?"
   Interactive: `PredictPanel` with numeric-choice options for "Slowest loop that still never touches the crate at 0.4 m/s": 20 per second, 5 per second, 2 per second, 1 per second, 0.5 per second. Then `LoopRate` (lesson-local): the autopilot in the room with a loop-rate slider (0.5 to 20 passes per second, logarithmic) and a hit counter. Between checks the command stays as it was, so at 1 per second the rover covers 0.4 m blind and drives into walls it "saw". Gate: the learner finds a rate that touches something and one that never does. Insight: the rover is blind between looks; at 0.4 m/s and a 0.35 m threshold it needs roughly 2 looks a second at the very least, and real robots run their loops 20 to 1000 times a second. The <Term>loop rate</Term> is named here.
   Build note (measured in `first-room` with the shipped physics, 2026-12-23): at 0.5 looks a second the first touch comes after 1.4 s; at 1 a second after 14 s; at 2 a second there is none in the first minute (the first comes after about two and a half minutes); at 5 a second and faster there is none in ten minutes. So "2 per second" is the answer a learner will see confirmed, and the explanation should say it is the edge, not a safe margin. The slider and hit counter already exist: `<DriveRoom scene="first-room" control="auto" behaviour={{ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }} sliders={{ loopRate: [0.5, 20] }} readouts={["range", "rule", "contacts"]} />`. A rover that touches something now scrapes along it and frees itself, so a slow loop produces a string of touches, not one rover stuck on a wall.
7. **Name it, briefly.** Two sentences: sensing gives numbers, deciding turns numbers into commands, acting turns commands into motion, and the whole thing repeats. Every chapter of this course adds to one of the three boxes.
   Interactive: none; a small static ring diagram labelled with what the rover has now (Sense: one distance sensor. Think: one rule. Act: two wheels).
8. **Recall question 1** (this lesson). See questions.
9. **Recall question 2** (this lesson). See questions.
10. **Recall question 3** (this lesson). See questions.
11. **The promise.** The capstone replay: the rover leaves its dock, crosses two rooms, stops at a shelf, lifts the package with its arm and delivers it. Text: the promise from course-plan.md section 1, word for word.
    Interactive: `FlightRecorder` in replay-only mode with the recorded capstone run, playing automatically, muted, 20 s, with a scrub bar the learner may use. No gate.

### Questions

1. (This lesson) "A robot vacuum hits a chair leg, backs up and turns. Which part of it is the sensor?"
   - "The wheels" — misconception: confusing actuator and sensor. Feedback: "The wheels move it; they are actuators. Something had to notice the chair first."
   - "The bump switch in its front bumper" (correct)
   - "The program that decides to back up" — misconception: the decision is the sensing. Feedback: "The program decides, but it needs a number from somewhere. The bumper gives it."
   - "The battery" — feedback: "The battery powers everything but measures nothing about the world."
   Explain: "Sense: the bumper closes. Think: the program chooses to back up. Act: the wheels reverse."
2. (This lesson) "An autopilot checks its distance sensor once every 0.5 s while driving at 0.4 m/s. How far can it travel between two checks?" `NumericAnswer` answer 0.2, unit m, tolerance 0.005. Explain: "0.4 m/s × 0.5 s = 0.2 m. For those 20 cm it is driving on its last decision."
3. (This lesson) "Which of these is a robot by this course's test?" (single choice)
   - "A toy car you steer with a remote" — feedback: "You close the loop: you see, you decide, you press. Take your thumb away and it does nothing useful."
   - "A greenhouse vent that opens when its sensor reads above 28 °C" (correct)
   - "A humanoid statue with motors that waves on a timer" — feedback: "It looks the part, but it senses nothing. It runs a fixed sequence."
   Explain: "It senses temperature, decides with a threshold, and acts by moving the vent, by itself, repeatedly. Shape does not matter."

### Recap

- A robot senses, decides and acts in a loop, by itself.
- The rover's rule was one number and one threshold, and it already looked purposeful.
- Between looks, a robot acts on old information; how often it looks matters.

### Media

- Photo: Roomba from below, showing drive wheels, bumper and cliff sensors (Wikimedia, `IRobot-Roomba-Bottom-view-01.jpg`, CC BY-SA 4.0), in step 5's explanation, with labels added: bumper (sensor), drive wheels (actuators).
- Photo: da Vinci surgical system (Wikimedia, `Cmglee_Cambridge_Science_Festival_2015_da_Vinci.jpg`, CC BY-SA 3.0), in step 5's explanation.
- Photo: Unimate pouring coffee, 1967 (Wikimedia, CC BY 4.0), as the Unimate card's image if the `Sort` component allows images; otherwise in the explanation.
- No video. The capstone replay in step 11 is a recorded simulator run, not an explainer.

---

## 1.2 `only-numbers`: Seeing only numbers

- **Kind** lesson. **Minutes** 12. **Hardware** no.
- **Summary** Drive to a goal using nothing but the rover's sensor readings, the way the rover itself must.
- **Objective.** The learner can drive the rover to a goal from a dashboard of readings with the room hidden, say what each reading means, and explain why a robot does not "see a room" even with a camera.
- **Prerequisites.** `sense-think-act`.

### Steps

1. **Hook.** "In the last lesson you could see the room. The rover never can. This is everything it gets." A dashboard of five live readings appears, with the room hidden behind a plain panel.
   Interactive: `NumbersOnlyDriver` (widgets.md), world `dark-room`: 2.4 × 1.6 m arena, an internal wall from (−0.25, −0.8) to (−0.25, 0.25), a dark floor patch about 0.36 × 0.28 m centred at (0.85, 0.45), start (−0.9, −0.5, 0). Dashboard rows: "Distance ahead" (m, 2 decimals), "Bumper" (pressed or not), "Floor brightness" (four small bars, left to right, 0 to 1), "Left wheel ticks", "Right wheel ticks". The learner drives with `JogPad`. No gate yet. Prompt: "Drive a little. Watch which numbers change and when."
2. **Predict.** "You drive forward. The distance reading falls to 0.00 m, the bumper turns on, and the wheel ticks keep climbing. What is happening?"
   Interactive: `Quiz`, then the learner tries it in the dashboard by driving into the internal wall. Options:
   - (a) "The rover is still moving forward." Feedback: "Ticks count wheel turns, not motion. The wheels can turn while the rover stays put."
   - (b) "The rover is pressed against something and its wheels are turning in place." (correct)
   - (c) "The sensor is broken." Feedback: "Three readings agree: nothing between the rover and an obstacle, bumper pressed, wheels turning. That is a rover pushing a wall."
   Explain: "Each reading alone could mislead. Together they tell a story. That is most of what robot sensing is." In the simulator the rover pivots but does not move while blocked, and the encoders count what the wheels do (see `Rover.step`), so the dashboard shows exactly this.
3. **Play: find the goal blind.** "Somewhere in this room is a dark patch on the floor. Stop on it."
   Interactive: `NumbersOnlyDriver` with the room still hidden. The floor brightness bars drop toward 0 when sensors pass over the dark patch. Gate: rover stopped (both wheel speeds near zero for 0.5 s) with at least three of four floor readings below 0.3. A "Give up and show me" button reveals the room after 3 minutes; using it does not block the gate's skip.
4. **Reveal.** "Here is the room you were driving in." The panel lifts and the room appears with the learner's trail drawn on it, and every bump marked with a red dot.
   Interactive: same widget, reveal state. Surprise: most learners' trails are long and wander along walls; the internal wall they felt with the bumper is visible for the first time. Text: "You did what the rover does: built a guess of the room from a few numbers. You were better at it than the rover's one-line rule, because you remembered where you had been. Memory of place arrives in chapter 7."
5. **Name it.** Each number is a <Term>reading</Term>: one value from one sensor at one moment. The front sensor is a <Term>distance sensor</Term>; the switch in the front is a <Term>bumper</Term>. In code these are `robot.range()`, `robot.bumper()`, `robot.line()` and `robot.encoders()`; their names appear under each dashboard row from here on, without explanation yet.
   Interactive: the dashboard rows gain their code names in small grey type.
6. **Twist: what about a camera?** "Surely a camera fixes this." Show one camera frame from the rover's point of view (a rendered first-person image of the room), then the same frame as numbers: a grid of brightness values, zoomed so 48 × 32 of its 640 × 480 pixels are visible as digits.
   Interactive: `PixelZoom` (lesson-local): a slider from "picture" to "numbers" that cross-fades the image into a grid of its pixel values (0 to 255) as the learner zooms. Text: "A camera gives about 300,000 numbers a frame, 30 times a second. Nothing in them says 'chair'. Turning them into 'chair' is a hard problem of its own, and even then the answer is sometimes wrong. This course treats a camera-based detector as one more sensor that is sometimes wrong."
7. **Predict.** "The rover's line sensors read 1.00, 1.00, 0.05, 0.02 (left to right). Where is the dark tape?"
   Interactive: `Quiz` with a small top-down sketch beside each option. Options: (a) "Under the left side of the rover"; (b) "Under the right side of the rover" (correct); (c) "Straight ahead of the rover, not under it yet" — feedback: "Line sensors look straight down. They know only what is directly beneath them." (d) "Nowhere; 0.05 is just noise" — feedback: "Bright floor reads near 1; tape reads near 0. Two sensors near 0 is tape." Then the learner checks it in the dashboard by driving onto the patch's edge.
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `sense-think-act`).
10. **Recall question 3** (brings back `sense-think-act`).

### Questions

1. (This lesson) "Which reading tells the rover how far its wheels have turned?"
   - "Distance ahead" — feedback: "That is the gap in front, measured by bouncing a pulse off whatever is there."
   - "Wheel ticks" (correct)
   - "Floor brightness" — feedback: "That reads the floor under the front of the rover."
   Explain: "Ticks count wheel rotation. Chapter 3 turns them into metres, and shows when they lie."
2. (Brings back `sense-think-act`) "In the dark room you were the 'think' part of the loop. What were the sensor and the actuator?"
   - "Sensor: the dashboard numbers. Actuator: the wheels you commanded." (correct)
   - "Sensor: your eyes. Actuator: your hands." — feedback: "Your eyes read the dashboard, but the robot's sensors produced those numbers. Your hands pressed keys, but the wheels moved the rover."
   - "There was no loop, because you were driving." — feedback: "There was a loop: read, decide, command, repeat. You were the one closing it, like the da Vinci's surgeon."
3. (Brings back `sense-think-act`) "The autopilot from the last lesson loops 20 times a second. How long is it between two looks?" `NumericAnswer` answer 0.05, unit s, tolerance 0.001. Explain: "1 ÷ 20 = 0.05 s, which is 50 milliseconds."

### Recap

- The rover's whole world is a few readings: distance ahead, bumper, floor brightness, wheel ticks.
- Readings make sense together; one alone can mislead.
- A camera adds many more numbers, not understanding.

### Media

- None needed beyond the interactives. Optional in step 6: Shakey with labelled parts (Wikimedia, `SRI_Shakey_with_callouts.jpg`, CC BY-SA 3.0), captioned "Shakey (1969) carried a camera and a range finder, and took minutes to decide each move."

---

## 1.3 `two-wires`: Two wires, two personalities

- **Kind** lesson. **Minutes** 12. **Hardware** no.
- **Summary** Connect two light sensors to two motors and watch plain wiring look like fear and curiosity.
- **Objective.** The learner can predict, for straight or crossed wiring, whether a vehicle turns toward or away from a light, and explain how behaviour that looks intentional can come from wiring alone.
- **Prerequisites.** `sense-think-act`, `only-numbers`.

### Steps

1. **Hook.** "This vehicle has no program at all. Its two light sensors are wired straight to its two motors. Watch it." A vehicle beside a lamp bolts away from it in a curve, then slows to a crawl once the lamp is behind it. (As built. The first plan had it drive past the lamp and swerve; in the simulation a 2a vehicle turns its sensors away long before it is near, so it is fastest at the start.)
   Interactive: `WiringBoard` (widgets.md) in watch mode: vehicle 2a (straight wiring, more light means more speed). A 3 × 2 m dark floor, one lamp at (0, 0.15), start (−0.6, 0, 0). Text under it: "It looks afraid of the lamp. It is two wires."
2. **Name it.** This is a <Term>Braitenberg vehicle</Term>, after Valentino Braitenberg, who described a series of them in 1984. Each light sensor's reading sets the speed of one motor: more light, faster motor. The vehicle's two sensors face 30° left and right of straight ahead, so the one nearer the lamp reads more.
   Interactive: the `WiringBoard` diagram view: the vehicle drawn large, two sensor eyes, two wheels, two wires. Each wire glows in proportion to its signal as the vehicle runs. A readout per sensor (0 to 1).
3. **Predict.** "The lamp is ahead and to the left. With straight wiring (left sensor to left motor), which way does the vehicle turn?"
   Interactive: `PredictPanel`: options (a) "Toward the lamp"; (b) "Away from the lamp" (correct); (c) "Straight on, because both sensors see the lamp" — feedback: "They see it, but not equally: the left one is nearer and faces it more." After commit, run from start (−0.9, −0.2, 0) with the lamp at (0.3, 0.4) (as built; the same scene serves steps 4 and 5). The vehicle turns right, away.
   Explain after the run: "The left sensor reads more, so the left wheel runs faster, so the vehicle swings right: away from the light."
4. **Play: cross the wires.** "Swap the wires so the left sensor drives the right motor."
   Interactive: `WiringBoard` with a toggle "Straight / Crossed" (segmented control) and a Run button. Before Run, a one-tap prediction "Toward / Away". Crossed wiring: vehicle 2b turns toward the lamp and speeds up into it. Gate: the learner has run both wirings. Surprise: a one-wire change turns "fear" into "attack".
5. **Twist: slow down in the light.** "Now make each motor slower when its sensor sees more light."
   Interactive: a second toggle "More light makes the motor: faster / slower". Motor speed = 0.6 − 0.5 × reading for "slower" (vehicles 3a and 3b), 0.2 + 0.5 × reading for "faster" (as built: 0.2, so a "faster" vehicle idles in the dark and does not stall). Four combinations are now available; a small table fills in as the learner runs each: 2a "turned away, moved off and slowed to a crawl with the lamp behind it", 2b "turned toward, sped up and rammed it", 3a "turned toward, slowed and stopped facing it", 3b "turned away, picked up speed and wandered off" (the lines are built from what each run measured). Gate: all four run. The learner names each one from a list: Afraid, Aggressive, Loves it, Explorer (`Quiz`-like matching inside the widget; mismatches allowed, then shown).
6. **Name it.** "Nobody wrote 'love' or 'fear'. The behaviour comes from the body, the wiring and the world together. When a robot looks clever, ask first how simple its loop might be." Credit line: Braitenberg, *Vehicles: Experiments in Synthetic Psychology*, 1984.
   Interactive: none.
7. **Break it.** "Add a second lamp."
   Interactive: `WiringBoard` with two draggable lamps. The learner drags them. Vehicle 3a, "loves it", now hesitates between two lamps and sometimes stops halfway, facing the gap; 2b swings between them. Prompt: "Find a lamp layout where 'loves it' gets stuck between the two." Gate: vehicle 3a's speed stays below 0.05 for 2 s while it is more than 0.3 m from both lamps. Insight: simple wiring has no way to choose; choosing needs memory or a decision, which is what programs add (next lesson).
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `only-numbers`).
10. **Recall question 3** (brings back `sense-think-act`).

### Questions

1. (This lesson) "A vehicle has crossed wires, and more light makes its motors faster. A lamp is to its right. What does it do?"
   - "Turns right, toward the lamp, and speeds up" (correct)
   - "Turns left, away from the lamp" — misconception: crossed wiring treated as straight. Feedback: "The right sensor reads more and, crossed, drives the left motor faster. A faster left wheel turns the vehicle right."
   - "Slows down and stops facing the lamp" — feedback: "That is what 'more light makes it slower' does, with straight wiring."
2. (Brings back `only-numbers`) "What does the Braitenberg vehicle actually know about the lamp?"
   - "Where the lamp is" — feedback: "It has no positions at all, only two brightness numbers."
   - "Two brightness numbers, one per sensor" (correct)
   - "That it is a lamp" — feedback: "Like the rover, it has numbers, not names."
3. (Brings back `sense-think-act`) "Where is the 'think' part of a Braitenberg vehicle's loop?"
   - "There is none; it has no loop" — feedback: "It still senses and acts, again and again. The loop is there."
   - "In the wiring: which sensor feeds which motor, and whether more light means faster or slower" (correct)
   - "In the lamp" — feedback: "The lamp is part of the world, not the vehicle."
   Explain: "The decision is fixed in the wiring. A program makes the decision something you can change and extend."

### Recap

- Straight wiring turns away from the light; crossed wiring turns toward it.
- Clever-looking behaviour can come from a very simple loop.
- Simple wiring cannot choose between options; programs and memory can.

### Media

- Diagrams: Braitenberg vehicles 2a, 2b, 3a, 3b (Wikimedia, CC0), in step 6 as a row of four, captioned with the learner's names for them.
- Photo: a real Braitenberg-style robot in a maze at EPFL (Wikimedia, `Cyclope_robot.jpg`, CC BY-SA 3.0), optional in step 6.
- Optional link in a `Reveal`: Brian Douglas, "The Braitenberg Vehicles" (YouTube, 15 min).

---

## 1.4 `first-program`: Your first program

- **Kind** lab. **Minutes** 14. **Hardware** yes.
- **Summary** Write Python that drives the rover with commands, waiting and variables.
- **Objective.** The learner can write a three-to-five-line program that drives the rover a chosen distance in a straight line, using `robot.wheels`, `sleep`, `robot.stop` and a variable, and can predict how far a given program drives.
- **Prerequisites.** `sense-think-act`, `only-numbers`.
- **Python introduced.** Calling a function with numbers, comments, `sleep`, variables. Nothing else.
- **On a phone.** Steps 1 to 6 work (the code lab shows the program and runs it; edits are single-number fields on narrow screens). Step 7 asks for a laptop and can be skipped.

### Steps

1. **Hook.** "So far your hands or two wires made the decisions. Now you write them down." The code lab appears with three lines already in it. "Press Run code."
   Interactive: `CodeLab`, world `pad-strip` (see Code). Starter program A (below). The rover drives 0.25 m and stops a quarter metre short of the pad. The flight recorder strip under the stage shows the wheel command as an orange step.
2. **Predict.** "Which changes would put the rover on the pad? Pick every one that works."
   Interactive: `Quiz` (multiple). Options:
   - "Change `sleep(1)` to `sleep(2)`" (correct)
   - "Change both `0.5`s to `1.0`" (correct)
   - "Write `robot.wheels(0.5, 0.5)` twice in a row" — misconception: commands add up. Feedback: "A command replaces the one before. Two identical commands are one command."
   - "Delete `robot.stop()`" — feedback: "The rover stops when the program ends anyway, and it still drove for only one second."
   Explain: "Half speed for 2 s and full speed for 1 s both cover 0.5 m. Two different programs, the same behaviour. The lab checks behaviour, so either passes." Then the learner makes one of the changes and runs. Gate: on the pad.
3. **Name it.** A <Term>program</Term> is a list of instructions run in order. `robot.wheels(left, right)` is a <Term>command</Term>: each number is a fraction of full speed, from −1 to 1, and full speed is 0.5 m/s. A command stays in force until another replaces it. Time passes only inside `sleep(seconds)`. Everything here runs in a <Term>simulator</Term>; the same code runs on a real rover.
   Interactive: none. A small table: `robot.wheels(1, 1)` → 0.5 m/s; `robot.wheels(0.5, 0.5)` → 0.25 m/s; `robot.wheels(-0.5, -0.5)` → 0.25 m/s backwards.
4. **Break it.** "What happens if you delete the `sleep(1)` line?"
   Interactive: `PredictPanel` attached to the code lab with the line removed. Options: (a) "It drives forever"; (b) "It does not move at all" (correct); (c) "It drives for one second anyway"; (d) "Python shows an error". Run. The rover does not move. Explain: "The wheels were told to go, then immediately told to stop, with no time in between. Commands take effect over time, and time only passes in `sleep()`."
5. **Change a number, with a name.** "Pad B is 0.75 m from the start. How long must the rover drive at half speed?"
   Interactive: `NumericAnswer` (answer 3, unit s, tolerance 0.05; hint "Half speed is 0.25 m/s. Time = distance ÷ speed."). Then the code lab loads program B with a blank: `seconds = ___`. The learner fills it and runs. Gate: on pad B. A <Term>variable</Term> is named: a name that stands for a value, so the value is set once and used wherever the name appears.
6. **Order the lines.** "Drive to pad B, pause one second, then drive back to the start."
   Interactive: `OrderAndRun` (widgets.md) with lines (correct order): `robot.wheels(0.5, 0.5)`, `sleep(3)`, `robot.stop()`, `sleep(1)`, `robot.wheels(-0.5, -0.5)`, `sleep(3)`, `robot.stop()`. Each "Check" runs the learner's order in the stage. Common wrong orders and what the learner sees: reversing first sends the rover backwards into the rear wall (start is 0.41 m from it at the body's edge; 3 s backwards is 0.75 m), with a red contact badge; putting `robot.stop()` before the first `sleep(3)` means it never moves. Gate: correct order.
7. **Write it.** "Pad C is 0.6 m from the start. Write the whole program." (Code task C below.) Laptop recommended.
8. **Break it again.** "The pad moves." The lab re-runs the learner's program three times with pad C placed 0.45 m, 0.6 m and 1.1 m from the start.
   Interactive: `BatchRunner` (three lanes, side by side), learner's code unchanged. One passes, two miss. Text: "Your program cannot tell where the pad is. It drives for a time and hopes. The next lesson gives it eyes."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `two-wires`).
11. **Recall question 3** (brings back `sense-think-act`).

### Code

**Programs A and B (steps 1 and 5).** World `pad-strip`: a 3.0 × 1.2 m room centred on the origin, walls on all sides, no obstacles; start (−1.0, 0, 0); pad A at (−0.5, 0), pad B at (−0.25, 0), pad C at (−0.4, 0), each radius 0.05 m (the rover's centre must be within 5 cm of the pad's centre mark). Noise off. One seed.

```python
# Program A
robot.wheels(0.5, 0.5)   # both wheels at half speed
sleep(1)                 # let one second pass
robot.stop()             # stop both wheels
```

```python
# Program B
speed = 0.5        # fraction of full speed
seconds = ___      # how long to drive
robot.wheels(speed, speed)
sleep(seconds)
robot.stop()
```

**Task C (step 7).** "Park the rover's centre on pad C, 0.6 m straight ahead. Use any speed you like."

Starter:

```python
# Pad C is 0.6 m straight ahead. Full speed is 0.5 m/s.
```

Reference solution:

```python
speed = 0.5               # 0.25 m/s
seconds = 0.6 / 0.25      # 2.4 s
robot.wheels(speed, speed)
sleep(seconds)
robot.stop()
```

- **Pass criteria.** When the program ends, the rover's centre is within 0.05 m of pad C's centre; no contact at any time; the program ends within 10 simulated seconds. Noise off, so one seed. Any speed and time whose product is 0.6 m passes (for example `robot.wheels(0.6, 0.6)` and `sleep(2)`).
- **Hints.** (1) "How fast does the rover go at the speed you chose, in metres per second? How long does it take to cover 0.6 m at that speed?" (2) "Look at `sleep()`. Its number is the time in seconds. Distance = speed × time, so time = distance ÷ speed." (3) Worked example of a similar problem: "To drive 0.9 m at three quarters of full speed: 0.75 × 0.5 = 0.375 m/s, and 0.9 ÷ 0.375 = 2.4 s, so `robot.wheels(0.75, 0.75)`, `sleep(2.4)`, `robot.stop()`."
- **Likely wrong programs and what the learner sees.**
  - `sleep(2400)` (thinking in milliseconds): the rover drives into the far wall. Console note from the lab: "`sleep()` takes seconds. 2400 seconds is 40 minutes."
  - `robot.wheels(50, 50)` (thinking in percent): the rover runs at full speed and overshoots. Console note: "`robot.wheels()` takes −1 to 1. 50 was treated as 1, full speed."
  - No `sleep()`: the rover does not move. Console note: "No time passed while the wheels were on. Time only passes inside `sleep()`."
  - `robot.stop` without brackets: the program ends and the rover stops anyway; no harm, but the lab's linter says "`robot.stop` without `()` does nothing; write `robot.stop()`."

### Questions

1. (This lesson) "`robot.wheels(0.8, 0.8)`, then `sleep(2.5)`. How far does the rover travel?" `NumericAnswer` answer 1.0, unit m, tolerance 0.01. Explain: "0.8 of full speed is 0.8 × 0.5 = 0.4 m/s. For 2.5 s that is 1.0 m."
2. (Brings back `two-wires`) "To change a Braitenberg vehicle from 'afraid' to 'aggressive' you cross two wires. What is the equivalent for a program?"
   - "Edit a line of code" (correct)
   - "Buy a new robot" — feedback: "The hardware can stay the same. The decision lives in the code."
   - "There is no equivalent; programs cannot change behaviour" — feedback: "Changing behaviour without touching the hardware is the main reason robots run programs."
3. (Brings back `sense-think-act`) "Your pad-parking program drives, waits and stops. Which part of the sense, think, act loop does it never do?"
   - "Sense" (correct)
   - "Think" — feedback: "Someone thought: you, when you chose the numbers. The program just never checks anything."
   - "Act" — feedback: "Driving the wheels is acting."
   Explain: "It never reads a sensor, so it cannot notice a moved pad. It is not a loop yet."

### Recap

- `robot.wheels(left, right)` sets wheel speeds as fractions of full speed (0.5 m/s); commands stay in force until replaced.
- Time passes only in `sleep()`; distance = speed × time.
- A program that never senses cannot notice when the world changes.

### Media

- None.

### Optional hardware

Connect a rover (tier 1 or 2) and run program A with `sleep(2)`. Put a strip of tape at the start and measure where the rover's centre stops. The simulator says 0.50 m. Learners usually see 0.45 to 0.52 m on a hard floor. Text after: "Close, not equal. Chapter 2 is about the difference."

---

## 1.5 `first-loop`: A loop that looks

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Write a loop that reads the distance sensor and stops the rover before the wall.
- **Objective.** The learner can write a `while` loop that drives until a sensor reading crosses a threshold, use `if`/`else` inside a loop, and explain why a loop that sleeps too long reacts too late.
- **Prerequisites.** `first-program`, `only-numbers`, `sense-think-act`.
- **Python introduced.** `while` with a condition, `while True`, indentation, `if`/`else`, comparisons, `print`.

### Steps

1. **Watch it fail.** "Stop 0.30 m from the wall. The wall is somewhere between 1 and 2 m away." Three lanes run the timed program `robot.wheels(0.5, 0.5)`, `sleep(4)`, `robot.stop()`.
   Interactive: `BatchRunner`, three lanes, walls at 1.0, 1.4 and 1.8 m from the rover's front. Lane 1 hits the wall, lane 2 stops 0.2 m short of the target, lane 3 stops 0.5 m short. Red and orange badges.
2. **Predict.** "Which line could tell the program how far the wall is?"
   Interactive: `Quiz`. Options: `robot.wheels(0.5, 0.5)` (feedback: "That commands the wheels; it reads nothing."), `sleep(0.05)` (feedback: "That lets time pass."), `robot.range()` (correct), `print("wall")` (feedback: "That writes text to the console; it measures nothing."). Explain: "`robot.range()` returns the distance from the front of the rover to whatever is ahead, in metres, up to 2 m. You saw its number on the dashboard in lesson 1.2."
3. **Play: read in a loop.** "Run this. Watch the console."

   ```python
   robot.wheels(0.3, 0.3)
   while True:
       print(robot.range())
       sleep(0.5)
   ```

   Interactive: `CodeLab` (world `wall-corridor`, wall 1.4 m ahead). The console prints falling numbers: 1.40, 1.33, 1.25 … until 0.00, while the rover pushes against the wall with a red contact badge. Text: "It read the distance and ignored it. Reading is not deciding."
4. **Name it.** `while True:` repeats the indented lines below it forever (the lab stops the program at its time limit). `while condition:` repeats them only as long as the condition is true. Indented lines belong to the loop. The number the decision turns on is a <Term>threshold</Term>.
   Interactive: none. A two-line diagram: "check condition → if true, run the indented lines, then check again; if false, go on to the next unindented line."
5. **Order the lines.** "Put these in order so the rover stops 0.30 m from the wall."
   Interactive: `OrderAndRun`. Lines: `while robot.range() > 0.3:`, `    robot.wheels(0.5, 0.5)`, `    sleep(0.05)`, `robot.stop()`. Indentation is part of each line. Wrong orders and what runs: `robot.stop()` first does nothing visible, then the loop drives and the rover stops only when the program ends at the wall; `sleep` outside the loop makes a loop with no time passing, which the lab stops with its no-`sleep()` message ("...time stood still. Time only moves forward inside sleep(). Add sleep(0.02) inside the loop...") Gate: correct order.
6. **Write it.** "Now with the wall anywhere from 1 to 2 m away." Code task 1 below: the learner writes the loop from a one-line comment. Laptop recommended.
7. **Twist: back away.** "A box slides toward the rover. Back away when it is closer than 0.30 m; otherwise stay still." Code task 2: fill the `if`/`else` gaps.
8. **Break it.** "Change `sleep(0.05)` to `sleep(1)` and run at full speed. Predict first."
   Interactive: `PredictPanel` attached to the lab. Options: "Stops at 0.30 m as before"; "Stops a little closer"; "Hits the wall" (correct). The lesson's start pose is chosen so the reading just above 0.30 m is the last one taken before the rover covers 0.5 m blind. Explain: "Checked once a second at 0.5 m/s, the rover drives half a metre between looks. You saw this in lesson 1.1 with the autopilot."
9. **The job that fails next.** "One more delivery: the pad 0.5 m away, with the package on board. Here is your program from lesson 1.4."
   Interactive: `PredictPanel` with the loaded rover (payload preset) running program A with `sleep(2)`. Options: "On the pad, as before"; "Short of the pad" (correct); "Past the pad". The rover stops 10 cm short. Text: "Same program, same commands, different result. Something between the command and the wheels changed. That is chapter 2."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `first-program`).
12. **Recall question 3** (brings back `only-numbers`).

### Code

**Task 1 (step 6): stop before the wall.**
"Drive toward the wall and stop with the front of the rover 0.25 to 0.35 m from it. The wall can be anywhere from 1 to 2 m ahead."

World `wall-corridor`: a corridor 4.0 m long and 1.0 m wide (room(4, 1)), start (−1.6, 0, 0), plus a wall across the corridor (a `rect` obstacle 0.1 m thick, 1.0 m tall) whose near face is 1.0, 1.4 or 1.8 m from the rover's front, by seed. Range noise 0.005 m.

Starter:

```python
# Stop 0.30 m from the wall, wherever it is.
```

Reference solution:

```python
while robot.range() > 0.3:
    robot.wheels(0.5, 0.5)
    sleep(0.05)
robot.stop()
```

- **Pass criteria.** For each of 3 seeds (walls at 1.0, 1.4, 1.8 m): when the program ends, `robot.range()` is between 0.25 and 0.35 m; no contact; the program ends within 15 simulated seconds. The reference stops at about 0.29 m (0.25 m/s, a 0.05 s loop, and under 1 cm to brake).
- **Hints.** (1) "Which reading tells you how far the wall is? Should the rover keep driving while that number is big, or while it is small?" (2) "A `while` line repeats its indented lines as long as its condition is true. Your condition can compare `robot.range()` with a number, and the line after the loop runs once the condition is false." (3) Worked example of a similar problem: "To stop 0.5 m from a wall at quarter speed: `while robot.range() > 0.5:` then, indented, `robot.wheels(0.25, 0.25)` and `sleep(0.05)`; then, not indented, `robot.stop()`."
- **Likely wrong programs and what the learner sees.**
  - `while robot.range() < 0.3:` (comparison backwards): the condition is false from the start, the loop never runs, the rover never moves. Console note: "Your loop's condition was false the first time it was checked, so its body never ran."
  - `while robot.range() > 30:` (centimetres): same as above, and the note adds "`robot.range()` is in metres."
  - No `sleep` inside the loop: the lab stops the program with its no-`sleep()` message, which says time stood still and suggests adding `sleep(0.02)` inside the loop (the exact wording is the code lab's; quote it as it is)
  - Full speed and `sleep(0.5)`: passes on some seeds and hits on others; the three lanes show it.

**Task 2 (step 7): the shy rover.**
"A box slides toward the rover. Back away whenever it is closer than 0.30 m, and stay still otherwise. Do not let it touch you."

World `sliding-box`: room(3, 1.2), start (−0.8, 0, 0). A box (0.3 × 0.6 m) starts with its near face 1.16 m from the rover's front and slides toward the rover at a speed set by seed (0.12, 0.15, 0.18 m/s) for 7 s, then stops (scripted moving obstacle; see widgets.md, sim features). The rover has 0.61 m of room behind it.

Starter:

```python
while True:
    if robot.range() < ___:
        robot.wheels(___, ___)
    else:
        robot.stop()
    sleep(0.05)
```

Reference solution:

```python
while True:
    if robot.range() < 0.3:
        robot.wheels(-0.5, -0.5)
    else:
        robot.stop()
    sleep(0.05)
```

- **Pass criteria.** Program runs for 10 simulated seconds (the lab ends it); no contact with the box or the rear wall; at 10 s the range is between 0.25 and 0.45 m. 3 seeds (the three box speeds).
- **Hints.** (1) "When the box is close, which way should the wheels turn?" (2) "Negative wheel commands drive backwards. The `if` line decides when; the indented line under it decides what." (3) Worked example: "To back away from anything closer than 0.5 m at a quarter of full speed: `if robot.range() < 0.5:` then `robot.wheels(-0.25, -0.25)`."
- **Likely wrong programs.** Positive wheel values drive into the box (red contact badge, note: "Positive commands drive forward, toward the box."). `robot.wheels(-0.1, -0.1)` is too slow (0.05 m/s) against a box at 0.15 m/s: contact, with the readout showing both speeds.

### Questions

1. (This lesson) "This loop runs with the wall 1.0 m ahead. What happens?

   ```python
   while robot.range() < 0.3:
       robot.wheels(0.5, 0.5)
       sleep(0.05)
   robot.stop()
   ```
   "
   - "The rover stops 0.30 m from the wall" — misconception: reading the condition as "until". Feedback: "`while` means 'as long as'. Is 1.0 less than 0.3?"
   - "The rover does not move" (correct)
   - "The rover hits the wall" — feedback: "The loop body never runs, so the wheels are never turned on."
   Explain: "At the first check the range is 1.0, and 1.0 < 0.3 is false, so the loop is skipped and `robot.stop()` runs at once."
2. (Brings back `first-program`) "Inside a loop you write `robot.wheels(0.5, 0.5)` but no `sleep()`. Why does the rover not move?"
   - "Because time only passes inside `sleep()`, and the loop never lets any pass" (correct)
   - "Because 0.5 is too slow to overcome friction" — feedback: "0.5 is half speed, plenty in the simulator. The problem is time."
   - "Because the command is cancelled at the end of each pass" — feedback: "Commands stay in force until replaced. Nothing replaces it, but no time passes for it to act."
3. (Brings back `only-numbers`) "`robot.range()` returns 2.0. What do you know?"
   - "There is nothing within 2 m in front of the rover, or nothing the sensor can detect" (correct)
   - "There is a wall exactly 2 m away" — feedback: "2.0 is the most the sensor reports. It means 'nothing in range', which could be a wall at 2.0 m or at 10 m."
   - "The sensor is broken" — feedback: "2.0 is normal for an open space. Chapter 4 shows when the sensor really does miss things."

### Recap

- `while condition:` repeats its indented lines as long as the condition is true; `while True:` repeats forever.
- Reading a sensor inside a loop, and deciding from it, makes the rover react to where the wall really is.
- A loop that sleeps too long acts on old readings.

### Media

- None.

### Optional hardware

Connect a rover and run task 1 against a real wall or a box. Measure the final gap with a ruler and compare with the simulator's 0.29 m. Then run task 2 with your hand as the box: the rover backs away as your hand approaches. Real ultrasonic sensors sometimes return a wild reading; if the rover twitches, that is chapter 4's subject.
