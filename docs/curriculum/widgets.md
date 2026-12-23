# Shared widgets and simulator features

This file is for two groups: the people building the platform (`src/`), and lesson authors deciding what to use. Chapter files name widgets in backticks, such as `PredictPanel`; every shared name used in a chapter file is specified here. Lesson-local widgets (built inside one lesson's folder) are listed in section 7 so nobody builds them twice.

Status words used below:

- **Exists**: in the repo now; use as is.
- **Must-have (R1)**: needed by release 1 (chapters 1 to 3). A lesson's core step depends on it.
- **Must-have (R2)**: needed by release 2 (chapters 4 to 6), which completes the launch slice.
- **Needed later (R3, R4)**: chapters 7 to 11. Specs for these are **provisional** until their chapter files are written; this file will be extended then.
- **Nice to have**: a lesson works without it, a little less well.

## 0. What already exists and is relied on

- Lesson components: `Lesson`, `Step`, `Quiz`/`Option`/`Explain`, `NumericAnswer`, `Order` (put lines in order; does not run code), `Sort` (buckets), `Term` with `def` (builds `/glossary`), `Callout`, `Try`, `Reveal`, `Recap`, `Wide`, `Columns`, `Figure`, `Video`, fenced code. `?preview=all` on any lesson URL opens every step.
- Stage kit (`src/components/stage`): `Stage`, `World`, shapes, `RoverGlyph`, `ArmGlyph`, `WorldScene`, `Plot` with `SeriesBuffer`, `Handle`, `StageBadge`, `Readouts`; UI `Slider`, `Segmented`, `Switch`, `Button`.
- Code lab (`src/components/codelab`): `CodeLab` with `id`, `kind` (rover, arm, motor), `scene` (a preset name or an override object), `starter`, `solution` (unlocks after three failed runs), `checks`, `maxTime`, `noise`, `readOnly`, `autoRun`, `hardware`; playback at 1×, 2×, 4×; the no-`sleep()` detector; check types `reach`, `stopped-in`, `no-collisions`, `finish-within`, `distance`, `final-heading`, `console`, `settles`, `overshoot`, `trace`, `tip-at`, `placed`, `expr`. Section 2 lists what the curriculum adds.
- Hardware (no import needed in MDX): `ConnectButton`, `DevicePanel`, `LiveRange`, `LiveLine`, `LiveEncoders`, `UnsupportedNotice`, and the hardware `JogPad` (`src/components/hardware/jog-pad.tsx`, tied to a `DeviceLink`, with `mixStick`).
- Simulation (`src/lib/sim`): rover, world, diffdrive, arm, control (`Pid`, `Motor`, `stepMetrics`), filters (moving average and median, exponential, hysteresis, histogram, delay), actuators (PWM ripple, gearmotor torque and speed line, `operatingPoint`, `Servo`), sensors (`castRay`, `ultrasonic` cone model, lidar with glass, light field and light sensors), grid (maps, inflation, step-by-step search, pure pursuit), and, being written, localization (odometry, belief bars, particles), fsm and runner (`simulate`, `fleet`, `randomRoom`).
- Videos rendered: `/media/video/sense-think-act.mp4`, `/media/video/course-trailer.mp4`.

## 1. The must-have list, in build order

| # | Item | Kind | First needed | Why it blocks |
|---|---|---|---|---|
| 1 | Code lab additions C1 to C6 (hints, blanks, variants, toolbox, recorder strip, plain-English lint) | code lab | 1.4 | The first program, and every lab after it, depends on hints, the three-pad variants and the beginner error messages. |
| 2 | `PredictPanel` | widget | 1.1 step 2 | Every lesson has a prediction moment. Without the lock, learners run first and guess after. |
| 3 | `DriveRoom` with the simulated `JogPad` | widget | 1.1 step 1 | The robot must move within the first minute, on a phone too. |
| 4 | Motor braking and the new default lag (S1), payload preset (S2), moving obstacles (S3) | sim | 1.1, 1.5 | The chapter 1 ending and the chapter 2 opening rest on 0.50 m against 0.40 m; 1.5's second task needs the sliding box. |
| 5 | `FlightRecorder` (strip and replay modes) | widget | 1.1 step 11, 1.4 | Debugging by reading the record is a course-long habit; projects ask for "the moment". |
| 6 | `OrderAndRun` | widget | 1.4 | The step between reading code and typing it. |
| 7 | `BatchRunner` (lanes and overlay) | widget | 1.4 step 9 | "One run proves nothing" starts in 1.4 and returns in 2.1, 3.5, 4.2 and 11.1. |
| 8 | `NumbersOnlyDriver`, `WiringBoard` | widget | 1.2, 1.3 | Core interactives of their lessons. |
| 9 | `MotorBench` and bench-motor fidelity (S4 to S6) | widget, sim | 2.1 | Three of the four chapter 2 lessons. |
| 10 | `ArcPad`, `DrawPrediction`, `FrameExplorer` | widget | 3.1, 3.3 | Chapter 3's predictions and the first trigonometry (a riskiest lesson). |
| 11 | Shape checks and the pen trail (C7, S9), replay links (C11), `ExplainMoment` | code lab, sim, widget | 3.6 | Release 1 ends with this project, and every project ends by explaining a moment. |
| 12 | Range sensor timing and imperfections (S10), scanner (S12) | sim | 4.1 | Chapter 4 is about what sensors get wrong. |
| 13 | `RangeProbe`, `FilterScope`, `ScanView`, `ClipQuiz` | widget | 4.1 to 4.6 | Core interactives of chapter 4. |
| 14 | `LineSensorZoom`, `GainSweep`, `GainMap` | widget | 5.2 to 5.7 | Core interactives of chapter 5. |
| 15 | Line-race checks, track generator, project runner (C8, C9, S15, S16) | code lab, sim | 5.8 | The chapter 5 project. |
| 16 | `StateMachineView`, string values in `plot` (C10) | widget, API | 6.1 | Chapter 6 is about states. |
| 17 | Coverage, stuck check, room generator (S14, S16) | sim, code lab | 6.5 | The launch slice ends with this project. |

Everything else in this file is needed later or nice to have.

## 2. Conventions every shared widget follows

- **Plain-data props.** Everything an author passes must be writable in MDX: numbers, strings, arrays, objects. No functions in props, except the optional `onReport` callback for lesson-local wrappers.
- **One scene format.** Every rover widget takes `scene` in exactly the form `CodeLab` takes it: a name from the scene registry or an override object (`base`, `bounds`, `obstacles`, `tapes`, `goals`, `start`, `rover`, `noise`, `scanner`). A world defined once works in a demo, a prediction and a lab. The named worlds the chapters use are in section 6; add them to the code lab's `SCENES` registry under those names.
- **Behaviours without Python.** Widgets that show the robot acting on its own before the learner has written code take a `behaviour`, so lesson 1.1 never waits for Python to load:

  ```ts
  type Behaviour =
    | { type: "timed"; steps: [left: number, right: number, seconds: number][] } // wheel commands -1..1
    | { type: "wander"; speed: number; near: number; clear: number; turn?: "left" | "right" } // 1.1's autopilot
    | { type: "stop-at"; speed: number; distance: number }                     // drive until range < distance
    | { type: "follow-line"; speed: number; gain: number }                     // turn toward the darker outer sensor
    | { type: "python"; code: string };                                        // run in the code lab worker
  ```

  Every behaviour reads its sensors at `loopRate` passes per second (default 20) and holds its last command in between, exactly as a learner's loop with `sleep(1 / loopRate)` would. Python behaviours are used wherever the program is shown on screen, so what the learner reads is what runs. They run in the code lab worker and can `from toolbox import ...` the learner's saved functions (C4).
- **Gating.** Widgets call the lesson's `useGate`. Each spec below lists its gate options as a `gate` prop. A widget never gates on being right: predictions gate on committing and running, never on the answer. Skip stays available on every gated step.
- **Determinism.** Every random draw comes from a seed (`seed` prop, default 1), so a run can be replayed and an author can promise what the learner will see.
- **Phones.** Every shared widget except code editing works at 360 px wide with touch: no hover-only controls, hit targets at least 44 px, sliders full width, a stage above its controls.
- **Colour.** As the design system: yellow for the thing being controlled (rover, arm, motor shaft), cyan for sensing (rays, readings), orange for commands (wheel commands, motor effort), violet for beliefs and estimates (filtered values, believed poses, particles, predictions), red, green and blue for x, y and z axes, green and red for right and wrong. Ghosts of earlier runs are the same colour at low opacity.
- **Reduced motion.** With reduced motion on, animations jump to their end state and runs show the final frame with a scrub bar.
- **Wording.** Sentence case, no all-caps, no middle dots, units on every number (`0.25 m/s`, not `0.25`).

## 3. Code lab additions

`CodeLab` exists. These additions are what the chapters assume. Prop names follow the existing style; change names if needed, but keep the behaviour.

### C1. Hints. Must-have (R1)

`hints?: string[]` (three, rising from a nudge to nearly the answer). A "Hint" button shows the next one; it is always available and never costs anything. Hints stay visible once opened. The existing rule stays: "Show solution" unlocks after three failed runs.

### C2. Blanks for "fill the gap" tasks. Must-have (R1)

A starter may contain `___` (three underscores) where the learner must write something. Blanks are highlighted. Pressing Run with a blank left shows "Fill in the blank on line 4 first." and does not run. This is rung three of the Python ladder; first used in 2.4.

### C3. Variants: one program, several worlds. Must-have (R1)

```ts
variants?: { label: string; scene?: SceneInput; rover?: Partial<RoverParams>; noise?: RoverNoise; payload?: boolean; seed?: number }[];
require?: number;   // how many variants must pass; default all
```

Run executes every variant. The viewport plays the first (or the one the learner picks); the rest run without drawing. A row of chips under the viewport shows each result ("Wall at 1.0 m: passed", "Wall at 1.8 m: stopped 0.52 m short"); tapping one plays its replay. Checks apply to each variant. The whole set should finish within about 10 seconds on a mid-range laptop; labs use 3 to 5 variants. `seed` also seeds Python's `random` module for that variant (`random.seed(seed)` before the program runs), so programs that use randomness are checked fairly.

### C4. Toolbox: functions that travel. Must-have (R1, first used 3.4)

```ts
saves?: string[];    // function names saved to the toolbox when this lab passes
toolbox?: string[];  // names this lab lets the learner import: from toolbox import forward, turn
```

When a lab with `saves` passes, each named function's source (with any helper it calls and any module-level constants it uses) is stored in the browser under that name, with the lesson it came from. Later labs list it in a "Toolbox" drawer: the source, "written in 3.4", and an Edit button that opens it in the editor (saving updates the toolbox). `from toolbox import forward` works in any lab whose `toolbox` lists the name. If the learner never passed the lab that saves a function, the course's reference version is used and the drawer says so: "Using the course's `forward()`. Yours from 3.4 isn't finished yet." An error inside a toolbox function names it: "In `forward()` from your toolbox (written in 3.4), line 6: ...". The toolbox table in course-plan.md section 6.2 lists every function, where it is written and where it is reused.

### C5. Recorder strip. Must-have (R1)

`recorder?: Lane[]` adds a `FlightRecorder` strip under the viewport, in step with playback (see the `FlightRecorder` spec for lanes). Default for rover labs: `["wheels"]`. 1.4 relies on it to show a wheel command as an orange step.

### C6. Plain-English messages for beginner mistakes. Must-have (R1)

The no-`sleep()` detector exists; lessons quote its message as it is. Add these, each shown in the console as a "system" line, with the line number:

| Mistake | What the lab does | Message |
|---|---|---|
| `robot.stop` without `()` | Runs; nothing stops | "Line 3 names `robot.stop` but does not run it. Add brackets to run it: `robot.stop()`." |
| `robot.wheels(50, 50)` | Clamps to 1, runs at full speed | "Wheel commands go from -1 to 1, so 50 was treated as 1 (full speed)." Shown once per run. |
| `sleep(2400)` or any `sleep` longer than the lab's time limit | Runs until the limit | "`sleep(2400)` waits 2,400 seconds, which is 40 minutes. `sleep()` takes seconds: did you mean `sleep(2.4)`?" |
| Indentation that leaves a loop body empty or puts `sleep` outside the loop | Python error or no-sleep stop | Python's own error, rewritten: "Line 3 should be indented under the `while` on line 2, so it repeats." |
| `input()` | Error (exists) | Keep the existing message. |

### C7. Shape checks and the pen. Must-have (R1, first used 3.6)

`pen?: boolean` draws the rover centre's path as a solid ink line, the "drawing", on top of the faint trail. New check:

```ts
{ type: "trail-near"; shape: [number, number][] | { variable: string }; closed?: boolean; tolerance: number }
```

Passes when (a) every point of the path after the rover first moves lies within `tolerance` of the outline, (b) every point of the outline lies within `tolerance` of the path, so sitting still or drawing half the shape fails, and (c) when `closed`, the run ends within `tolerance` of where it started. `{ variable: "corners" }` reads the outline from a list of `(x, y)` tuples the learner defines in their program, so 3.6 learners declare their own shape. The outline is drawn as a dashed violet line (the learner's intention) once the program has run.

### C8. Line-race checks. Must-have (R2, 5.8)

```ts
{ type: "laps"; count: number; maxLapTime?: number }       // forward crossings of the world's start line
{ type: "stays-on-line"; maxOff: number }                   // both outer line sensors brighter than 0.5 for longer than maxOff s fails
```

A lap timer in the viewport shows each lap's time against par ("Lap 2: 14.1 s, par 15.3 s").

### C9. Long runs and project runs. Must-have (R2)

Add 16× playback and "Skip to the result" (draws the last frame, the full trail and the checks). Projects run 10 to 20 variants in the background with a progress line ("Room 3 of 10") and can be cancelled. The learner always sees at least one run played before a check result is shown.

### C10. Text values in `plot` and the state lane. Must-have (R2, 6.1)

`plot(name, text)` with a string draws a lane of coloured bands, one colour per distinct value, labelled. The series called `"state"` also drives a `StateMachineView` beside the viewport when the lab has a `machine` prop:

```ts
machine?: { states: string[]; arrows: { from: string; to: string; label: string }[] };
```

The API change is in [api-requests.md](api-requests.md).

### C11. Replay links. Must-have (R1, projects)

"Copy replay link" encodes the code, the scene (name plus overrides), the variant, the seed and the simulator version, compressed, in the URL fragment. Opening it shows a read-only lab that re-simulates the run. A link from an older simulator version says so and offers to run it on the current one. Projects ask for this link.

### C12. Prediction lock. Must-have (R1)

Inside a `PredictPanel`, the lab's Run button is disabled with the label "Make your prediction first" until the learner commits. The run's result is passed back so the panel can show its feedback.

### C13. Ghosts of earlier runs. Must-have (R1, 2.4)

`ghosts?: number` keeps faint copies of the last N runs' trails and plot lines, each labelled with what changed if the learner changed one number ("gain 3", "gain 30"). Used in 2.4, 5.2 and 5.5.

### C14. Phone fallback. Must-have (R1)

On screens narrower than 640 px a lab shows the task, the starter in read-only form with "Run" so the learner can watch it, any blanks as tap-to-fill choices, and "Continue this lab on a laptop" with a "Send me a link" share sheet (the link carries the lesson and the learner's code; no account). Gates on a lab step stay skippable, so a phone learner can carry on reading.

### C15. Scene options the chapters use

These extend `RoverScene` and `MotorScene`; the simulator side is in section 5.

- Rover: `payload?: boolean` (S2), moving obstacles (S3), `rover.brakeTau` (S1), `rover.rangeRate`, `rover.rangeLatency`, `rover.rangeOutliers`, `rover.rangeModel` (S10). `scanner: 36` on every chapter 4 to 11 rover that uses `robot.scan()`.
- Motor: `params.brakeTau`; `params.loadVolts` (a constant load expressed as the volts it costs, 0.485 for the package); `visual: "wheel" | "dial" | "weight" | "spool"` ("wheel" draws the rover wheel turning, with rim speed in m/s; "spool" draws a 2 cm spool and a hanging mass); `commanded?: boolean` (plots the commanded speed as a dashed stepped line next to the actual speed).

## 4. Shared widgets

Each entry: purpose, where it is used, props, what the learner does, what it reports and can gate on, and notes for the builder.

### W1. `PredictPanel`. Must-have (R1)

**Purpose.** The learner commits to a prediction before seeing a run, then sees which choice was right and why. Every lesson uses it at least once.

**Used in.** 1.1, 1.3, 1.4, 1.5, 2.1, 2.4, and every later chapter (the chapter files name it at each prediction step).

```ts
type PredictPanelProps = {
  question: string;
  options?: { label: string; correct?: boolean; feedback: string }[];        // a single choice
  guess?: { label: string; unit: string; min: number; max: number; step: number; answer: number | "measured"; tolerance: number }; // a slider guess
  draw?: boolean;            // the learner draws a path on the wrapped stage first (see DrawPrediction)
  explain?: string;          // shown after the run, whatever was chosen
  scene?: SceneInput;        // when the panel has its own stage instead of wrapping a widget
  behaviour?: Behaviour;
  payload?: boolean;
  children?: ReactNode;      // the widget whose Run button is locked: CodeLab, DriveRoom, BatchRunner, MotorBench, GainSweep, ...
  gate?: "ran" | "committed"; // default "ran"
};
```

**Learner does.** Picks an option (or sets the slider, or draws), taps "Lock it in", then runs the wrapped widget. Choices cannot change after locking.

**After the run.** The chosen option turns green or red, its feedback sentence appears under it, the correct option is marked, and `explain` appears. A slider guess shows a marker at the measured value beside the guess, green when within `tolerance`. With `answer: "measured"` the guess is compared with the value the wrapped widget reports (for example `BatchRunner`'s worst miss), so a seeded run and the feedback always agree. "Run again" stays available.

**Reports and gates.** `committed`, `ran`, `choice`, `correct`. The gate passes on a finished run after committing (or on committing, with `gate="committed"`). It never depends on being right.

**Notes.** Provide a `PredictContext` with `{ locked, commit(), reportOutcome(outcome) }`; every widget with a Run button reads it through a `usePredictionLock()` hook, and shows "Make your prediction first" on its Run button while locked. Store each prediction in the browser with the lesson and step, so the review page can say "You predicted the rover would turn toward the lamp."

### W2. `DriveRoom`, and `JogPad` for a simulated rover. Must-have (R1)

**Purpose.** A top-down room with the rover in it, driven by hand or by a built-in behaviour. The first thing a learner touches (1.1 step 1), and the base of `NumbersOnlyDriver`. When a chapter file says "`JogPad` + world `first-room`", build it as a `DriveRoom` with `control="jog"`.

**Used in.** 1.1 (steps 1 to 4), 1.2, 3.1 (opener replay), 4.1, 5.1, and wherever a chapter file says a learner drives by hand.

```ts
type DriveRoomProps = {
  scene: SceneInput;
  control?: "jog" | "auto" | "none";            // default "jog"
  jog?: { forward?: number; spin?: number };      // wheel commands; defaults 0.6 forward, 0.5 each way when spinning
  behaviour?: Behaviour;                          // for "auto"
  loopRate?: number;                              // passes per second for the behaviour; default 20
  sliders?: { loopRate?: [number, number]; near?: [number, number] }; // live-tunable autopilot numbers (1.1)
  payload?: boolean;
  show?: { range?: boolean; line?: boolean; trail?: boolean; turningCentre?: boolean };
  readouts?: ("range" | "bumper" | "line" | "encoders" | "speed" | "heading" | "contacts")[];
  hideWorld?: boolean;                            // used by NumbersOnlyDriver
  gate?: { type: "reach"; goal: string } | { type: "stopped-in"; goal: string } | { type: "drove"; metres: number }
       | { type: "contact" } | { type: "no-contact"; seconds: number };
  badge?: string;                                 // StageBadge text when the gate passes, such as "On the pad"
};
```

**Learner does.** Drives with the arrow keys or WASD on a laptop, or a touch pad on a phone. Releasing the keys or the pad stops the rover. In `auto` mode: Run, Pause, Reset, and any sliders offered.

**Shows.** The rover (yellow), the range ray (cyan) when `show.range`, line sensor dots, an optional trail, a red contact badge and a small cross where it touched anything, readouts as listed.

**Reports and gates.** Goals reached, contact count, time, pose. Gates as listed.

**Notes on `JogPad`.** The hardware `JogPad` exists. Give it a target that is either a `DeviceLink` or a simulated rover (`{ setWheels(left, right) }`), keeping `mixStick` and the look identical, so a learner who later connects a robot meets the same control. `limit` caps the stick (0.6 in the course). The pad's knob springs back to centre, which stops the rover.

### W3. `NumbersOnlyDriver`. Must-have (R1)

**Purpose.** Drive the rover with the room hidden, seeing only what its sensors report. The learner discovers that a robot knows its world only as numbers.

**Used in.** 1.2.

```ts
type NumbersOnlyDriverProps = {
  scene: SceneInput;
  rows: ("range" | "bumper" | "line" | "encoders" | "heading" | "speed")[];
  revealAfter?: number;     // seconds before "Give up and show me" appears; default 180
  gate?: { type: "stopped-on-dark"; sensors: number; below: number } | { type: "reach"; goal: string } | { type: "contact" };
};
```

**Learner does.** Drives with the `JogPad` while the stage shows a plain panel: "You can't see the room. Neither can the rover." The dashboard shows "Distance ahead" (m, 2 decimals), "Bumper" (pressed or not), "Floor brightness" (four bars, left to right, 0 to 1), "Left wheel ticks", "Right wheel ticks".

**Reveal.** When the gate passes, or the learner taps "Give up and show me", the room fades in with the rover's trail so far drawn on it.

**Reports and gates.** `stopped-on-dark`: the rover is stopped (both wheel speeds below 0.01 m/s for 0.5 s) with at least `sensors` floor readings below `below` (1.2 uses 3 and 0.3). The reveal button never blocks the step's Skip.

### W4. `WiringBoard`. Must-have (R1)

**Purpose.** Braitenberg vehicles: two light sensors wired straight to two motors, no program. Watching wiring alone produce "fear", "aggression", "love" and "exploring".

**Used in.** 1.3.

```ts
type WiringBoardProps = {
  vehicle: "2a" | "2b" | "3a" | "3b";
  choices?: ("2a" | "2b" | "3a" | "3b")[];      // offered in a Segmented control ("Straight / Crossed" when the pair is 2a, 2b)
  view?: "watch" | "diagram" | "both";
  lamps: { x: number; y: number; intensity?: number; draggable?: boolean }[]; // intensity = reading 1 m away, default 0.2
  start: { x: number; y: number; theta: number };
  floor?: { width: number; height: number };     // dark floor, walled; default 3 x 2 m
  gate?: { type: "ran-all"; vehicles: string[] } | { type: "stuck-between"; speedBelow: number; seconds: number; farFrom: number };
};
```

**Model.** Sensors and light from `sensors.ts` (`lightSensors` with `DEFAULT_LIGHT_SENSORS`: two eyes at the front turned 30° outward; `lightAt` adds intensity ÷ distance² and saturates at 1). Vehicle 2 is excitatory: each motor's command = 0.1 + 0.5 × its sensor reading. Vehicle 3 is inhibitory: command = 0.6 − 0.5 × reading. "a" wires each sensor to the wheel on its own side; "b" crosses them. Result: 2a turns away and speeds off, 2b turns toward and rams the lamp, 3a turns toward and slows to a stop facing it, 3b turns away and wanders.

**Learner does.** Watches; switches wiring; runs; drags lamps when `draggable`.

**Diagram view.** The vehicle drawn large with two eyes, two wheels, two wires. Each wire glows in proportion to its signal, cyan at the sensor end shading to orange at the motor end. A readout per sensor (0 to 1).

**Reports and gates.** `ran-all`: each listed vehicle has run for at least 3 s. `stuck-between`: vehicle 3a's commands stay below `speedBelow` (fraction of full speed) for `seconds` while it is more than `farFrom` metres from every lamp (1.3 uses 0.05, 2 s, 0.3 m).

### W5. `FlightRecorder`. Must-have (R1)

**Purpose.** A timeline of everything the robot sensed, decided and commanded, in step with a replay of the world. Reading the record is how the course teaches debugging, and how projects ask learners to explain a moment.

**Used in.** 1.1 (replay only), 1.4 and every rover lab (as the code lab's recorder strip, C5), 4.6 and 8.6 (inside `ClipQuiz`), 6.4 (full mode), every project's written explanation.

```ts
type Lane = "wheels" | "speed" | "range" | "line" | "encoders" | "heading" | "bumper" | "state" | `plot:${string}`;
type FlightRecorderProps = {
  source: { lab: string } | { replay: string } | { video: string };   // a CodeLab on the page, a replay link or recording, or a video stand-in
  mode?: "strip" | "full" | "replay";
  lanes?: Lane[];
  marks?: { t: number; label: string; x?: number; y?: number }[];       // author notes on the timeline and in the world
  pickMoment?: { prompt: string; window: [number, number]; feedback: { inside: string; outside: string } };
};
```

**Lanes.** `wheels`: left and right commands as orange stepped lines. `speed`: actual wheel speeds as yellow lines. `range`: readings as cyan dots, with the true distance as a faint line when the source is the simulator. `line`: one row per sensor, dark where it sees tape. `encoders`: tick counts. `heading`: gyro heading. `bumper`: red bands while pressed. `state`: coloured bands per state name (C10). `plot:<name>`: any series the program plotted.

**Modes.** `strip`: lanes only, thin, under a code lab's viewport. `full`: the world replay above, lanes below, one shared scrub bar and a time readout, play and step buttons (one step = 0.05 s). `replay`: world only with a scrub bar, autoplay, muted.

**Learner does.** Scrubs, steps, taps a lane to see the exact value at that time. With `pickMoment`, scrubs to a moment and taps "This is the moment".

**Reports and gates.** Scrub position; with `pickMoment`, the chosen time, and the gate passes when it falls inside `window` (feedback either way; after two misses the window is shown).

**Notes.** Until the chapter 11 simulator features exist, 1.1 step 11 uses `{ video: "/media/video/course-trailer.mp4" }` (or a dedicated capstone clip if one is rendered); switch to a live replay later.

### W6. `OrderAndRun`. Must-have (R1)

**Purpose.** The `Order` puzzle, but the learner's order really runs on the robot, so a wrong order has a visible consequence. The rung between reading code and typing it.

**Used in.** 1.4, 1.5, 2.2, 3.2, 4.3, 5.2, 6.1 (any chapter file step that says `OrderAndRun`).

```ts
type OrderAndRunProps = {
  lines: string[];           // the correct order; leading spaces are part of a line and are shown
  distractors?: string[];    // lines that do not belong (nice to have)
  before?: string;           // fixed code above the puzzle (not shown as tiles)
  after?: string;            // fixed code below
  kind: LabKind;
  scene?: SceneInput;
  checks?: CheckSpec[];
  maxTime?: number;
};
```

**Learner does.** Drags tiles (or taps a tile then a slot, on a phone) and taps "Run". The arranged program runs in a small viewport with the recorder strip.

**Reports and gates.** Gate passes on a run whose checks pass, or whose order equals `lines` (any order that passes the checks counts: two independent lines may swap). The initial shuffle is seeded and never already correct. Wrong orders show what happened plus the code lab's own messages (for example the no-`sleep()` message).

**Notes.** Reuse `Order`'s UI and the code lab's runner. No editor.

### W7. `BatchRunner`. Must-have (R1)

**Purpose.** Run the same program on several rovers or worlds at once: side by side to compare a few, or overlaid to see a spread. The course's answer to "it worked once".

**Used in.** 1.4 (three pads), 1.5 (three walls), 2.1 (empty and loaded), 3.5 (twenty squares), 4.2 (noise), 11.1 (one hundred rooms, provisional).

```ts
type BatchRunnerProps = {
  scene: SceneInput;
  program: Behaviour | { lab: string };     // a behaviour, or the current code of a CodeLab on the page
  layout?: "lanes" | "overlay";            // default "lanes"
  variants?: { label: string; scene?: SceneInput; payload?: boolean; rover?: Partial<RoverParams>; noise?: RoverNoise; seed?: number }[];
  count?: number;                           // overlay: number of rovers, when variants are not listed
  vary?: { wheelBias?: number; wheelSlip?: number; maxWheelSpeed?: number; start?: [metres: number, radians: number] }; // standard deviations per copy
  show?: { ruler?: boolean; endpoints?: boolean; spread?: boolean; distances?: boolean };
  maxTime?: number;
  gate?: "ran";
};
```

**Layouts.** `lanes`: up to 4 small stages side by side (stacked on a phone), each with its label and result badge ("On the pad", "0.20 m short", red contact). `overlay`: one stage, every rover's trail in thin yellow at low opacity, end points as dots; `spread` draws the smallest circle containing all end points and a readout "End points up to 0.19 m apart".

**Learner does.** Taps Run; may scrub all lanes together.

**Reports.** Each run's outcome (goal reached, contact, final pose, distance driven) and the spread.

**Notes.** For behaviours, `runner.ts` `fleet()` with `jitter` and `vary` fits. For `{ lab }`, run the learner's Python once per variant in the code lab worker (as C3).

### W8. `MotorBench`. Must-have (R1)

**Purpose.** One motor on a bench, in three set-ups: speed (what a command really does over time), load (the torque and speed trade), servo (a motor that holds a position).

**Used in.** 2.1 (speed), 2.3 (load), 2.4 (servo). The same drawings appear in the motor code labs (C15) and in `GainSweep`'s lift.

```ts
type MotorBenchProps = {
  mode: "speed" | "load" | "servo";
  payloadSwitch?: boolean;         // speed mode: the "Package load" switch
  stepButton?: number;             // speed mode: a "Step to 50%" button for that fraction
  voltageSlider?: [number, number]; // load mode: e.g. [3, 6]; absent means fixed at 6 V
  massRange?: [number, number];    // load mode, grams; default [0, 600], step 10
  gate?: { type: "stepped-both" } | { type: "found-stall"; within: number } | { type: "dragged"; degrees: number };
};
```

**The bench motor** (the rover's wheel motor with its gearbox, as seen at the wheel). Inputs 0 to 6 V. Steady speed = 2.5 rad/s per volt of net input, so 6 V gives 15 rad/s, which is 0.495 m/s at the rover's 0.033 m wheel rim. Below 0.6 V of net input a stopped motor does not start (stiction). Lag: 0.03 s speeding up, 0.01 s braking; with the "Package load" flywheel on, 0.10 s and 0.02 s, and a constant load equal to 0.485 V of input, so 3 V gives 6.3 rad/s (0.21 m/s at the rim) instead of 7.5 rad/s (0.25 m/s). Torque and speed: a straight line from 0.10 N·m at stall to 15 rad/s with no load, at 6 V (ω = 15 − 150 τ); lower voltage moves the line down in parallel (ω = 2.5 V − 150 τ). Use `actuators.ts` with `{ ratedVoltage: 6, motorStallTorque: 0.10, motorNoLoadSpeed: 15, gearRatio: 1, gearEfficiency: 1 }`.

**Speed mode.** Controls: command slider 0 to 100%, shown with volts (0 to 6 V); "Package load" switch; step button. Plot: commanded rim speed (orange, dashed, stepped) and actual rim speed (yellow, solid) against time, 3 s window. Readouts "Commanded" and "Actual" in m/s. Gate `stepped-both`: one step with the load off and one with it on.

**Load mode.** A 2 cm spool on the shaft and a hanging mass (slider, grams). Right panel: the torque and speed line (x: torque 0 to 0.12 N·m; y: speed 0 to 16 rad/s) with a dot at the operating point (`operatingPoint`). Readouts: load torque (N·m), speed (rad/s), lifting speed (cm/s). The motor stalls at about 510 g (0.10 N·m ÷ (9.81 × 0.02 m)). Gate `found-stall`: mass within `within` grams of the stall mass while stalled.

**Servo mode.** A horn drawn on a dial with a draggable tip handle; a setpoint slider 0 to 180° (default 90°). The servo pushes with 0.5 V per degree of error, up to ±6 V, through the bench motor. While the learner drags, an orange arrow at the tip grows with the push. On release the horn swings back; tune the horn's inertia so a release from 30° away overshoots by 2° to 5° and settles within 0.5 s. Readouts: setpoint, angle, effort (V). Gate `dragged`: dragged at least `degrees` from the setpoint and released.

### W9. `ArcPad`. Must-have (R1)

**Purpose.** Set two wheel speeds and see the arc they produce before and while the rover drives it: straight when equal, on the spot when opposite, a circle around a turning centre otherwise.

**Used in.** 3.1, 3.2, 7.1 (provisional).

```ts
type ArcPadProps = {
  scene?: SceneInput;                // default: open floor 3.2 x 2 m
  start?: { x: number; y: number; theta: number };
  initial?: [left: number, right: number];   // m/s
  ghost?: boolean;                   // show the predicted path before running; default true
  ghostSeconds?: number;             // length of the ghost, s; default 4
  showCentre?: boolean;              // turning centre and radius; default true
  targets?: { id: string; x: number; y: number; r: number }[];  // pads to reach with one pair of speeds
  predict?: "draw";                  // hide the ghost until the learner has drawn a prediction
  presets?: { label: string; left: number; right: number }[];   // buttons that set exact speeds (m/s), e.g. a 1% difference
  runFor?: [number, number];         // a "Run for" slider in seconds instead of ghostSeconds, e.g. [0.1, 2.0] (3.2)
  view?: { x: [number, number]; y: [number, number] };          // zoom out for long arcs, with a ruler
  ruler?: number;                    // length of a ruler drawn from the start along the first heading, m
  gate?: { type: "reach"; goal: string } | { type: "tried"; kinds: ("straight" | "spin" | "arc" | "backwards-arc")[] } | { type: "heading"; degrees: number; within: number };
};
```

**Learner does.** Sets the left and right wheel speeds with two sliders (−0.5 to 0.5 m/s, step 0.01, also shown as wheel commands −1 to 1); the ghost arc updates live; taps Run to drive it for `ghostSeconds`, Reset to return.

**Shows.** The ghost (violet, dashed), the turning centre (a dot) with a radius dimension, the rover's trail (yellow). Readouts: forward speed v (m/s), turn rate ω (rad/s and °/s), radius R (m, "straight" when equal, "on the spot" when opposite).

**Reports and gates.** `tried`: the learner has run each listed kind. `reach`: rover centre inside the target after one run. `heading`: a run ended within `within` degrees of `degrees` (3.2 uses 90 and 5). A heading readout in degrees is shown whenever `runFor` is set.

**Notes.** `diffdrive.ts` has `wheelsToTwist`, `turningCentre` and `stepUnicycle`.

### W10. `DrawPrediction`. Must-have (R1)

**Purpose.** The learner draws the path they expect, then the real path is drawn over it. Used inside `PredictPanel` with `draw`, or alone.

**Used in.** 3.1, 3.5, 7.2 (provisional).

```ts
type DrawPredictionProps = {
  scene: SceneInput;
  program: Behaviour | { lab: string };
  closeWithin?: number;       // metres; "close" message below this average distance; default 0.1
  gate?: "drawn" | "ran";     // default "ran"
};
```

**Learner does.** Draws one stroke with finger or mouse (at least 0.2 m long in world units), taps "Lock it in", taps Run.

**Shows.** The drawing in violet, the real path in yellow, and readouts "On average your path was 0.14 m from the real one; at most 0.31 m."

### W11. `FrameExplorer`. Must-have (R1)

**Purpose.** One point, two addresses: where it is in the room (x, y) and where it is from the rover (ahead, left). And the across-and-up rule: driving d metres at heading θ moves d·cos θ across and d·sin θ up.

**Used in.** 3.3 (a riskiest lesson), 7.3 (provisional).

```ts
type FrameExplorerProps = {
  mode: "across-and-up" | "two-addresses";
  rover?: { x: number; y: number; theta: number; draggable?: boolean; rotatable?: boolean };
  point?: { x: number; y: number; draggable?: boolean };
  distance?: [number, number];        // across-and-up: slider range for d, m; default [0, 1.5]
  angleStep?: number;                 // degrees; default 5
  hide?: ("across" | "up" | "ahead" | "left" | "x" | "y")[];  // readouts hidden until a question is answered
  gate?: { type: "match"; ahead?: number; left?: number; x?: number; y?: number; tolerance: number } | { type: "moved" };
};
```

**Across-and-up mode.** The world axes (red x, green y) at the origin, the rover (yellow) at a pose, and a right triangle from the rover: the hypotenuse is the move (d along the heading), the legs are "across" (parallel to x) and "up" (parallel to y), labelled with their lengths. Controls: heading (drag the rover's nose or a slider, −180° to 180°), distance slider. Readouts: θ, d, across = d·cos θ, up = d·sin θ (each to 2 decimals), signs shown in words too ("0.50 m to the left": negative across).

**Two-addresses mode.** The rover with its own small axes (ahead, left) and a draggable point. Readouts: "In the room: x, y" and "From the rover: ahead, left". Dragging or turning the rover changes the second address only.

**Learner does.** Drags and turns. Questions in the lesson hide readouts (`hide`) until answered.

**Reports and gates.** `match`: the point's chosen address is within `tolerance`. `moved`: any change.

### W12. `RangeProbe`. Must-have (R2)

**Purpose.** See how a distance sensor gets its number, and where it gets it wrong: sound that bounces away from an angled wall, glass a laser passes through, a cushion that swallows sound, a target closer than the sensor can measure.

**Used in.** 4.1.

```ts
type RangeProbeProps = {
  sensor: "sonar" | "lidar" | "both";
  objects?: ("wall" | "post" | "glass" | "cushion" | "corner")[];   // which objects are on the table
  wallAngle?: [number, number];   // degrees from square-on; slider range; default [-80, 80]
  draggable?: boolean;            // drag objects and the sensor; default true
  showRays?: boolean;             // draw each sampled sound ray and its bounce; default true for sonar
  timeOfFlight?: boolean;         // show the echo timeline: ping out, echo back, microseconds
  gate?: { type: "found"; spots: ("angled-wall" | "glass" | "cushion" | "thin-post" | "too-close")[] } | { type: "moved" };
};
```

**Shows.** Top-down, a sensor (cyan) on a small rover or alone, with its cone (sonar, 15° each side) or single ray (lidar). Sampled rays bounce off surfaces like a ball (`castRay` reflection); rays that come back are drawn solid, rays that leave are faded. Readouts: "Reading" and "Truth" in metres, side by side; a miss reads `2.00 m (no echo)` because the rover's sensor maximum is 2 m. With `timeOfFlight`, a strip shows the ping and the echo: 1 m away means 5.83 ms there and back at 343 m/s.

**Learner does.** Rotates the wall (slider or drag a handle), drags objects into the beam, switches sonar and lidar.

**Reports and gates.** `found`: each listed blind spot has been produced at least once (for example "angled-wall": the sonar reads no echo while the wall is within 2 m). The sonar stops hearing a flat wall once it is turned about 20° from square-on (`DEFAULT_ULTRASONIC`); the lesson's numbers use that.

**Notes.** `sensors.ts` `ultrasonic()` with `maxRange: 2`, `lidarWorld` for glass. Cushions need the "soft" material (S11).

### W13. `FilterScope`. Must-have (R2)

**Purpose.** A noisy reading over time, and what averaging and medians do to it: less wobble, more delay.

**Used in.** 4.2, 4.3, 4.5; 5.5 (noise on the D term).

```ts
type FilterScopeProps = {
  signal: "still" | "step" | "approach";  // parked 1 m from a wall; a box slides in at t = 2 s; driving toward a wall at 0.25 m/s
  filters?: ("none" | "average" | "median" | "exponential")[];  // offered in a Segmented control
  window?: [number, number];     // samples; default [1, 15]
  rate?: number;                 // samples per second; default 20
  noise?: number;                // std, m; default 0.01
  outliers?: number;             // fraction of readings that are spurious short readings; default 0
  sliders?: ("window" | "noise" | "outliers" | "rate")[];
  histogram?: boolean;           // show a histogram of raw readings with mean and spread marked
  truth?: boolean;               // show the true distance; default true
  gate?: { type: "std-below"; value: number } | { type: "delay-above"; seconds: number } | { type: "tried"; filters: string[] };
};
```

**Shows.** Raw readings as cyan dots, the true distance as a thin ink line, the filtered signal as a violet line, scrolling (6 s window). With `histogram`, a histogram beside it with the mean and one standard deviation marked. Readouts: spread (std) of raw and filtered readings over the last 2 s of a still signal; delay: time from the true step to the filtered signal crossing half the step.

**Learner does.** Switches filters, moves the window and other sliders, taps "Restart".

**Notes.** `filters.ts` has `MovingAverage`, `MovingMedian`, `ExpSmoother`, `histogram`, `stdDev`. A window of N samples delays a step by about (N − 1) ÷ 2 samples: 5 samples at 20 Hz is 0.1 s.

### W14. `ScanView`. Must-have (R2)

**Purpose.** A 360° scanner as both a picture and a list: which reading points where.

**Used in.** 4.4, 6.5, 7.5, 8.5 (provisional beyond chapter 6).

```ts
type ScanViewProps = {
  scene: SceneInput;
  beams?: number;                 // default 36 (10° apart), matching the code lab's scanner
  draggableRover?: boolean;       // default true
  views?: ("rays" | "ring" | "list")[];   // default all three
  noise?: number;                 // std, m; default 0.01
  ask?: { prompt: string; angle: number; within: number };  // "Tap the reading that points at the doorway"
  gate?: { type: "tapped"; angle: number; within: number } | { type: "moved" };
};
```

**Views.** `rays`: rays from the rover's centre (faint cyan) to hit points (cyan dots); misses drawn to 2 m and marked. `ring`: distance against angle, 0° to 350°, as a bar per beam. `list`: the Python list as it would print, with each index labelled by its angle ("scan[9] is 90°, to the left").

**Learner does.** Drags and turns the rover; taps a dot, bar or list entry to highlight the same reading in all three views.

**Reports and gates.** `tapped`: the learner tapped a reading within `within` degrees of `angle` in the rover's frame.

**Notes.** Scan rays start at the robot's centre while `robot.range()` starts at the front of the body (see api-requests.md); the list view says so in one line.

### W15. `LineSensorZoom`. Must-have (R2)

**Purpose.** A close-up of the rover's nose over tape: what each line sensor reads as the rover drifts sideways, and why the steering signal has a dead zone, a useful slope, a flat top and a cliff.

**Used in.** 5.4, 5.8; 7.2 (floor stripes as landmarks, provisional).

```ts
type LineSensorZoomProps = {
  tapeWidth?: number;         // m; default 0.04
  offset?: [number, number];  // lateral offset slider range, m; default [-0.06, 0.06]
  angle?: [number, number];   // heading slider range, degrees; default [-30, 30]
  sensors?: "all" | "outer";  // which sensors feed the error; default "outer"
  showCurve?: boolean;        // the error-versus-offset curve with the current offset marked; default true
  gate?: { type: "visited"; regions: ("dead" | "slope" | "flat" | "lost")[] } | { type: "moved" };
};
```

**Shows.** From above, at about 10× scale: the tape, the four sensor spots (cyan circles, 6 mm soft edge), bars for each reading (0 dark to 1 bright), and the steering signal `right - left` from the outer pair. With the outer sensors 3 cm either side and 4 cm tape: no change within ±4 mm of centre (both outer sensors see floor), a slope out to about 16 mm, flat beyond that while one sensor is fully on the tape, and a cliff past about 5 cm where both see floor again and the line is lost.

**Learner does.** Drags the rover sideways and turns it.

**Reports and gates.** `visited`: the offset has been in each listed region.

### W16. `GainSweep`. Must-have (R2)

**Purpose.** A controller you can tune by hand, with every run kept as a ghost so you can compare. The workhorse of chapter 5.

**Used in.** 5.1 (on-off), 5.2, 5.3, 5.5, 5.6, 5.7.

```ts
type GainSweepProps = {
  plant: "park" | "heading" | "line" | "lift";
  law?: "on-off" | "pid";                 // default "pid"
  gains?: { kp?: [number, number]; ki?: [number, number]; kd?: [number, number] };  // which sliders appear, with ranges
  initial?: { kp?: number; ki?: number; kd?: number };
  log?: boolean;                          // logarithmic sliders; default false
  payload?: boolean;                      // park and line plants: the loaded rover
  disturbance?: string;                   // label of a "Push" button, e.g. "Add 100 g", "Knock it 20°"
  spec?: { overshoot?: number; settle?: number; band?: number; error?: number };  // drawn as a target box on the plot
  ghosts?: number;                        // default 5
  view?: "plot" | "stage" | "both";       // default "both"
  gate?: { type: "tried"; count: number } | { type: "met-spec" } | { type: "saw"; behaviours: ("overshoot" | "oscillation" | "sag" | "contact")[] };
};
```

**Plants.**

- `park`: the rover starts 1.5 m from a wall and must hold 0.30 m. Error = range − 0.30. Command: forward speed = controller output, limited to ±0.5 m/s (±0.46 with the payload). Range sampled at 20 Hz, loop at 20 Hz. Plot: range against time, setpoint line at 0.30 m, a red band at 0 (contact).
- `heading`: drive at 0.25 m/s holding heading 0 with a 1% motor mismatch; turn rate = controller output on the gyro heading. Plot: heading (degrees) and sideways drift (cm).
- `line`: follow a test loop of 4 cm tape at a speed slider (0.1 to 0.5 m/s); turn rate = controller output on `right - left` of the outer sensors. Plot: distance of the rover's centre from the tape (from the simulator's truth, labelled as such) and a lap time.
- `lift`: the package lift: a motor and a 2 cm spool raising the package 0.10 m (5 rad of spool turn). The package's weight is a constant load worth 1.5 V of input. Effort = controller output in volts, limited to ±6 V. Plot: height (cm) against time with the 10 cm setpoint.

**Shows.** The plot (signal yellow, setpoint ink, ghosts faded and labelled with their gains), the stage when `view` includes it, and metrics: overshoot (%), settling time (s, to within `band`), steady-state error, and badges for contact and "still oscillating at the end".

**Learner does.** Moves sliders, taps Run (each run is 6 s unless the plant says otherwise), taps the disturbance button during a run.

**Reports and gates.** As listed. `saw` passes when each behaviour has happened in some run.

**Notes.** `control.ts` `Pid` (anti-windup, derivative on measurement) and `stepMetrics`. "On-off" law: full forward above the setpoint, full reverse below.

### W17. `GainMap`. Must-have (R2)

**Purpose.** Tuning as a search: a grid of gain pairs, each scored by real runs, uncovered one test at a time with a limited budget.

**Used in.** 5.7; 10.4 (provisional).

```ts
type GainMapProps = {
  plant: "line" | "park";
  axes: { x: { gain: "kp" | "kd" | "ki"; range: [number, number]; steps: number }; y: { gain: "kp" | "kd" | "ki"; range: [number, number]; steps: number } };
  score: "lap-time" | "settle-time" | "overshoot";
  budget?: number;            // tests allowed before the whole map is revealed; default 12
  reveal?: "after-budget" | "on-request";
  seed?: number;
  gate?: { type: "within"; percent: number } | { type: "used-budget" };
};
```

**Shows.** A grid (8 × 8 by default) of hidden cells. Tapping a cell runs that gain pair (a 6 s run plays in a small stage) and colours the cell by score; failed runs (left the line, hit the wall) are hatched. After the budget, the whole map is revealed with the best cell outlined and the learner's path through it drawn in order.

**Reports and gates.** `within`: the learner found a cell scoring within `percent` of the best. Every cell is scored headless in advance with `runner.ts` so the reveal is instant.

### W18. `StateMachineView`. Must-have (R2)

**Purpose.** A robot's states as bubbles and its rules as arrows, lit up live as the robot runs.

**Used in.** 6.1 to 6.5; 11.2 (provisional).

```ts
type StateMachineViewProps = {
  states: string[];
  arrows: { from: string; to: string; label: string }[];
  source?: { lab: string } | { behaviour: "box-on-line" | "vacuum" };  // a code lab's "state" series, or a built-in demo machine
  edit?: boolean;             // nice to have: the learner drags arrows between states and picks labels from a list
  gate?: { type: "visited"; states: string[] } | { type: "took"; from: string; to: string };
};
```

**Shows.** Rounded boxes for states; the current one filled yellow; the arrow most recently taken flashes for 0.5 s; a lane of coloured bands underneath shows the history (the same colours as the recorder's `state` lane).

**Reports and gates.** States visited and arrows taken.

**Notes.** `fsm.ts` exists for built-in machines. In code labs it is fed by `plot("state", name)` (C10).

### W19. `ClipQuiz`. Must-have (R2)

**Purpose.** "What went wrong?" A short replay of a failing run, a question, and then the same replay with the cause marked.

**Used in.** 4.6, 8.6; 6.4; 10.3 and 11.1 (provisional).

```ts
type ClipQuizProps = {
  replay: { scene: SceneInput; code: string; seed?: number; duration: number; payload?: boolean; rover?: Partial<RoverParams>; noise?: RoverNoise } | { recording: string };
  lanes?: Lane[];             // recorder lanes under the clip; default ["wheels", "range"]
  question: string;
  options: { label: string; correct?: boolean; feedback: string; lesson?: string }[];  // lesson: slug to revisit
  cause: { t: number; label: string; x?: number; y?: number; r?: number };
};
```

**Learner does.** Watches (autoplay once, then scrub), answers.

**After answering.** The clip replays from 1 s before `cause.t`, pauses at it, rings the place in the world and the moment on the timeline, and shows `label`. Each option's feedback names the lesson to revisit with a link.

**Reports.** Answered and correct. Never gates (checkpoints do not gate progress).

### W20. `ExplainMoment`. Must-have (R1)

**Purpose.** Every project ends with the same written prompt: "Pick one moment in one run, give its time, and explain why your robot did what it did." This widget ties the answer to a real moment in a real run.

**Used in.** 3.6, 5.8, 6.5, 7.6, 9.6, 10.6, 11.2; 6.4 uses it without a project.

```ts
type ExplainMomentProps = {
  lab: string;                 // id of the CodeLab whose runs and recorder it reads
  prompt?: string;             // default: the sentence above
  minWords?: number;           // default 15
  example?: string;            // shown after saving, as one good answer
  gate?: "written";
};
```

**Learner does.** Scrubs the lab's recorder to a moment and taps "Use this moment" (fills in the time and the run's seed), then writes two or three sentences and taps Save.

**After saving.** The answer is stored in the browser with the replay link for that run (C11), so "Copy" puts both on the clipboard. The `example` appears under it.

**Reports and gates.** `written`: at least `minWords` words and a chosen moment. No marking: the course does not grade writing.

## 4b. Shared widgets for chapters 7 to 11 (provisional)

These are sketched so the platform can plan. Full specs arrive with their chapter files.

| Widget | Purpose | Lessons | Built on | Priority |
|---|---|---|---|---|
| `OdometryView` | The true rover (yellow) and where its wheel counts say it is (violet ghost), drifting apart; floor stripes that snap the ghost back when crossed. | 7.1, 7.2 | `localization.ts` `odometryStep` | Needed later (R3) |
| `BeliefBars` | A corridor of cells with doors and a bar chart of belief; "Sense" and "Move" buttons; a slider for how often the door sensor is right. | 7.4 | `uniformBelief`, `senseUpdate`, `moveUpdate`, `entropy` | Needed later (R3); prototype early |
| `ParticleView` | Particles as violet arrows; step through predict, weigh (dot size), resample; a count slider; spread readout. | 7.5, 7.6 | `createParticles`, `predict`, `weigh`, `resample`, `estimate` | Needed later (R3) |
| `GridSearch` | Tap to draw walls, drag start and goal; breadth-first, greedy or A*; step or play; visited and frontier cells shaded; an inflation slider. | 8.1 to 8.4 | `grid.ts` `createSearch`, `inflate` | Needed later (R3) |
| `ArmExplorer` | The two-joint arm with joint sliders or a draggable tip (elbow up or down); reachable area shaded; a linked joint-space square; awkward poses flagged. | 9.1 to 9.4 | `arm.ts` | Needed later (R4) |
| `GripLab` | Side view of the gripper and an object (box, standing cylinder, lying cylinder); grip width and squeeze; a shake test; the friction cone drawn at each contact. | 9.5 | new grasp model (S28) | Needed later (R4) |
| `TeachRecorder` | Drive with the `JogPad` to record examples, train a small network in the page, test it, take over when it drifts to add recovery examples. | 10.2, 10.3, 10.6 | new trainer (S30) | Needed later (R4); prototype early |
| `RewardLab` | The learner writes `reward(s)` in Python; a search improves a line follower's settings over generations; the best behaviour plays. | 10.4 | new optimiser (S31) | Needed later (R4) |
| `FleetReport` | Success rate over many seeds: a grid of thumbnails, failures grouped by cause, each opening its replay. | 11.1, 11.2 | `runner.ts` `fleet` | Needed later (R4) |

## 5. Simulator features

One paragraph each: what to add or confirm, the numbers, and who depends on it.

### S1. Motor braking and the new default lag. Must-have (R1)

Give `RoverParams` a second time constant, `brakeTau`. Rules per wheel, each step: if the command has the opposite sign to the wheel's speed, brake toward zero with `brakeTau` (not toward the command), and once the speed is below 1 mm/s treat the wheel as at rest; if the command has the same sign and a smaller size, slow toward it with `brakeTau`; otherwise (speeding up, including from rest) move toward the command with `motorTau`. Braking toward the new command instead of toward zero makes a wheel that was creeping backwards leap forward, and a spin followed by a straight drive then veers. Change the defaults to `motorTau: 0.03` and `brakeTau: 0.01` (from a single 0.08). Why: hobby motor drivers (TB6612FNG, DRV8833) short-brake when told to stop, so real small rovers stop within a centimetre; and with a single 0.08 s lag, turns stopped by encoder counts overshoot by 8° to 17°, which breaks 3.4 and 3.5. Numbers that depend on this: 1.4's program A (`robot.wheels(0.5, 0.5)`, `sleep(2)`) stops at 0.495 m empty; 1.5's loop stops at about 0.29 m; a timed spin at `robot.wheels(-0.5, 0.5)` for 0.44 s turns about 86° rather than 90° (3.2 uses this). The hardware has no setting for this; it is how the simulated motors behave.

### S2. Payload preset. Must-have (R1)

`payload: true` on a scene or widget puts the package on the rover: each wheel loses 0.04 m/s in the direction it is turning (the bench motor's 0.485 V load), `motorTau` becomes 0.10 s and `brakeTau` 0.02 s, and the rover glyph shows a box. A wheel commanded slower than 0.04 m/s does not turn. Results the chapters quote: program A stops at 0.40 m loaded against 0.50 m empty (10 cm short); half-speed cruise is 0.21 m/s instead of 0.25 m/s; full speed is 0.46 m/s. Used in 1.5, 2.1, and the loaded-rover steps of chapters 4 and 5.

### S3. Scripted moving obstacles. Must-have (R1)

An obstacle may carry `motion: { keys: [t: number, dx: number, dy: number][]; loop?: boolean }`: its offset from its defined position, linear between keys, held after the last key unless `loop`. Range, scan and line sensors see it where it is. If it moves into the rover, the contact is recorded and the rover is pushed along with it (bumper pressed); the rover never passes through. 1.5's sliding box is `keys: [[0, 0, 0], [7, -v * 7, 0]]` with v of 0.12, 0.15 or 0.18 m/s by variant. Chapter 5 opens with a box pushed toward the rover and pulled away (keys given in that chapter).

### S4. Bench motor fidelity. Must-have (R1)

The motor scene's `params` (control.ts `Motor`) take the chapter 2 values: `gain: 2.5`, `maxInput: 6`, `deadband: 0.6` (a stopped motor does not start below 0.6 V of net input; once turning it follows 2.5 rad/s per volt), `tau: 0.03` (`0.10` with the flywheel), new `brakeTau: 0.01` (`0.02`), `load: 0.485` volts when the package is on. Software PWM in 2.2 switches every 2.5 to 7.5 ms while `SIM_DT` is 10 ms, so the motor must be integrated exactly over each interval between commands (input is constant in between, so the first-order response has a closed form), and recorded at 1 ms resolution whenever commands change faster than `SIM_DT`. Without this the 2.2 quarter-speed task cannot pass. Visuals: "wheel" (a rover wheel turning, rim speed in m/s), "dial" (a horn on a dial), "spool" (a 2 cm spool and a hanging mass).

### S5. Torque, speed and gears. Exists, configure only (R1)

`actuators.ts` (`operatingPoint`, `motorTorque`, `stallTorque`) covers `MotorBench`'s load mode and the 2.3 gear race with the bench motor as `{ ratedVoltage: 6, motorStallTorque: 0.10, motorNoLoadSpeed: 15, gearRatio: 1, gearEfficiency: 1 }`. The gear race adds an extra reduction N with efficiency 0.9 for N > 1 and a 1.1 kg rover: per-wheel load torque 0.178 × sin(ramp angle) + 0.008 N·m. Chapter 2 quotes the resulting times.

### S6. Servo. Exists, configure only (R1)

`MotorBench`'s servo mode is a P loop over the bench motor: effort = 0.5 V per degree of error, limited to ±6 V, the bench motor's torque and speed line, and a horn inertia tuned so a release from 30° overshoots by 2° to 5° and settles within 0.5 s. `actuators.ts` `Servo` may be used with matching parameters.

### S7. Light field. Exists (R1)

`sensors.ts` `lightAt` and `lightSensors` (two eyes 30° outward). `WiringBoard` uses lamps of intensity 0.2 (a reading of 0.2 at 1 m, 0.8 at 0.5 m, saturating at 1 within about 0.45 m). There is no light sensor in the robot API (see api-requests.md).

### S8. Build differences between copies. Exists, extend (R1)

`runner.ts` `fleet()` has `jitter` for `wheelBias` and `maxWheelSpeed`. `BatchRunner`'s `vary` also needs `wheelSlip` and a start-pose jitter. 3.5's twenty rovers use a wheel bias with a standard deviation of 0.5% (so nearly all are within ±1%) and 2% slip.

### S9. Pen trail and shape comparison. Must-have (R1)

The code lab already records x and y. Add the `pen` drawing and the `trail-near` check (C7). Polyline distance: the minimum distance from each sampled path point (every 1 cm of travel) to the outline, and from each outline point (every 1 cm) to the path.

### S10. Range sensor timing and imperfections. Must-have (R2)

New `RoverParams`: `rangeRate` (Hz; the reading updates at this rate and holds in between; 0 means every simulation step; chapters 1 to 3 use 0, chapter 4 on uses 20 unless a lesson says otherwise), `rangeLatency` (s; each reading describes the world this long ago; default 0), `rangeOutliers: { short?: number; dropout?: number }` (probability per new reading of a false short reading, uniform between 0.03 and 0.30 m, or of a missed echo that reads `RANGE_MAX`), and `rangeModel: "ray" | "sonar"` (sonar: the `sensors.ts` cone model with its maximum set to `RANGE_MAX`, so angled walls and soft objects can be missed). Noise (`noise.range`) exists. On hardware the same calls return whatever the sensor gives; the lessons say so.

### S11. Materials. Partly exists (R2)

`glass: true` on an obstacle makes it invisible to the scanner and to a lidar `RangeProbe`, but not to sonar (exists for lidar in `sensors.ts`). Add `soft: true`: sound-absorbing, so sonar hears no echo from it, while lidar and the bumper see it. Used in 4.1; labs may use glass in chapters 4 and 8.

### S12. Scanner. Exists (R2)

Scenes set `scanner: 36` (10° apart) wherever `robot.scan()` is used, from 4.4 on. Rays start at the robot's centre (`robot.range()` starts at the body's front), so `scan[0]` is about `robot.range() + 0.09` against a square-on wall. Glass is invisible to it (S11).

### S13. Gyro. Exists (R2)

`noise.gyro` and `noise.gyroDrift`. Chapter 5 uses a small drift to show that a gyro also needs checking against something else (numbers in chapter 5).

### S14. Coverage. Must-have (R2)

A 5 cm grid over the floor. Reachable cells: those whose centre the rover's centre could reach, found by flood fill from the start over the obstacles grown by the body radius (0.09 m). A reachable cell is covered once its centre has been inside the rover's body disc. Coverage = covered ÷ reachable. The viewport tints covered cells pale yellow and shows "Covered: 63%". Check: `{ type: "coverage"; min: number; by?: number }` (fraction, seconds), and `{ type: "never-stuck"; window: number; minMove: number }` (the rover's centre moves at least `minMove` metres in every `window`-second span; 6.5 uses 20 s and 0.05 m).

### S15. Laps and leaving the line. Must-have (R2)

A track world has a `startLine` (two points). A lap counts when the rover's centre crosses it in the track's direction after passing the far half of the track. Leaving the line: both outer line sensors read brighter than 0.5 for longer than the check's `maxOff`. Feeds C8.

### S16. World generators. Must-have (R2)

`trackWorld(seed, { length: [5, 8], minRadius: 0.25, tape: 0.04 })`: a closed, smooth, non-crossing tape loop inside a room with 0.3 m clear around it, a start pose on the tape and a start line (5.8). `vacuumRoom(seed)`: 3 × 3 m to 4 × 5 m, 2 to 5 rectangular furniture pieces (0.3 to 1.2 m sides), at least one 0.3 m gap the rover fits through, and one corner trap (a nook 0.25 m wide and 0.35 m deep that the rover can enter nose first but must reverse out of) (6.5). Both seeded and checked solvable, as `randomRoom` already is.

### S17. Wheels that spin against a wall. Exists (R2)

Encoders keep counting while the rover is pressed against something. 6.3 depends on this: the wheels turn, the rover does not, and a stuck detector must use the distance reading or the gyro instead. Keep it.

### S18. Running Python many times. Must-have (R1 labs, R2 projects)

The code lab worker runs a program once per variant without drawing (C3, C9). Budget: a lab's variants within about 10 s; projects with a progress line. Each variant gets its own seed for noise and for Python's `random`.

### S19. Determinism and versioning. Must-have (R1)

The same code, scene, variant and seed give the same run on every machine. A simulator version string goes into every replay link (C11) and every recording.

### S20. Command delay. Nice to have

`commandDelay` (s): wheel commands take effect after this delay. Useful to show why high gains oscillate on slow hardware. No lesson depends on it.

### S21 to S33. Chapters 7 to 11 (provisional)

- **S21 Odometry reference** (7.1): `localization.ts` `odometryStep` exists; used to check `update_pose()`.
- **S22 Floor stripes** (7.2): tapes across the floor at known positions, listed in `task.marks`; the line sensors see them.
- **S23 Corridor with doors** (7.4): a corridor of 0.5 m cells with door openings on one side, read through `robot.scan()` to the side.
- **S24 Map raycasting from Python** (7.5): `task.ray(x, y, angle)` backed by `sensors.ts` `rayRange` on the known map, fast enough for 200 particles × 6 beams per step.
- **S25 Grid maps from worlds** (8.1): `grid.ts` `gridFromWorld` exists; `task.map` exposes it.
- **S26 Search, inflation, pure pursuit** (8.2 to 8.5): exist in `grid.ts`; used as references for checks.
- **S27 Arm extras** (9.x): joint speed exists (`jointSpeed`); add a self-levelling gripper, gravity load on the joints for 9.4, link collisions with bin walls, boxes and cylinders as objects.
- **S28 Grasp model** (9.5, 9.6): friction at two contacts; a lying cylinder rolls out of a grasp that is not centred.
- **S29 Dock and pick** (8.5, 11.2): the arm can act when the rover is within 0.15 m and 0.2 rad of a station's dock pose; a side-view inset shows the arm.
- **S30 Behaviour cloning trainer** (10.2): a 5-16-1 network trained in the page in under 3 s from recorded examples.
- **S31 Settings search** (10.4): cross-entropy search over a line follower's settings, scored by the learner's reward function.
- **S32 Randomised worlds for sim-to-real** (10.5): friction, mass, sensor noise and delay drawn per run.
- **S33 Building generator** (11.2): 2 to 4 rooms up to 8 × 6 m, doors 0.6 to 0.9 m wide, a pickup shelf and a drop table.

## 6. World registry

Add these to the code lab's `SCENES` under these names so every widget and lab can use them. Coordinates in metres, room centred on the origin, angles in radians. Worlds for chapters 3 to 6 are added here as those chapter files are written.

**Built so far** (in `src/lib/python/course-scenes.ts`, pinned by `scripts/test-rover.mjs`): `first-room`, `dark-room`, `pad-strip`, `wall-corridor` (+ `-near`, `-far`), `sliding-box` (+ `-slow`, `-fast`), `doorway`. Where the table below differs from that file, the file wins.

**Widgets built so far (2026-12-23).** `DriveRoom` (W2), `NumbersOnlyDriver` (W3), `PredictPanel` and `WiringBoard` (the Braitenberg board for 1.3) are globals in lesson files, documented in `docs/authoring/lesson-authoring.md`. `<CodeLab>` is a global too: it runs wide and holds a step until its checks pass (`docs/authoring/codelab.md`, "In a lesson file"); requests C1 to C15 above are not built yet. `ArcPad` and `DrawPrediction` exist but are not reviewed. Lesson 1.1 is written (`content/what-is-a-robot/sense-think-act/`) and is the model for the rest. Explainer videos are on hold: plan lessons so that none depends on one.

**Room size (decided after the first builds, 2026-12-23).** Rooms are table-top arenas about 2 m across. The rover is 18 cm wide, and in a 3 m room it is a speck on a phone: the first two rooms were shrunk for that reason, and their rows below carry the new numbers. Rooms not yet built (`circle-post` onward) should be sized the same way when they are: as small as the exercise allows, and where the exercise needs length (a corridor, a 4 m run) keep the room but give the scene a `view` that shows only the part where things happen.

| Name | Used in | Definition |
|---|---|---|
| `first-room` | 1.1 | 2 × 1.25 m, walled. Crate (rect) 0.22 × 0.55 m centred at (0.05, −0.12). Pad (goal "pad") at (0.68, 0.3), radius 0.15. Start (−0.7, −0.32, 0). The range sensor hears a cone 12° either side (`rangeBeam: 0.21`), so the autopilot sees the crate's corner. |
| `dark-room` | 1.2 | 2.4 × 1.6 m, walled. Internal wall from (−0.25, −0.8) to (−0.25, 0.25). A dark floor patch about 0.36 × 0.28 m centred at (0.85, 0.45) (one short, fat stroke of tape). Start (−0.9, −0.5, 0). Same range cone. |
| `pad-strip` | 1.4, 2.1 | 3.0 × 1.2 m, walled, no obstacles. Start (−1.0, 0, 0). Goals A (−0.5, 0), B (−0.25, 0), C (−0.4, 0), radius 0.05 each. Noise off. The picture is a close-up: view x −1.3 to 0.1, y ±0.32. |
| `wall-corridor` | 1.5 | 4.0 × 1.0 m, walled. Start (−1.6, 0, 0). A wall across the corridor (rect, 0.1 m thick, 1.0 m long) whose near face is 1.0, 1.4 or 1.8 m from the rover's front (three variants). Range noise 0.005 m. |
| `sliding-box` | 1.5 | 3 × 1.2 m, walled. Start (−0.8, 0, 0). A box 0.3 × 0.6 m with its near face 1.16 m from the rover's front, sliding toward the rover at 0.12, 0.15 or 0.18 m/s (three variants) for 7 s, then stopping (S3). |
| `doorway` | 2.4, 3.1 | 5 × 2 m, walled. Start (−2.0, 0, 0). A wall across the room at x = 1.0 with a 0.5 m gap centred on y = 0. Wheel bias 0.01 (right wheel 1% fast). |
| `bench-wheel` | 2.1 | Motor scene, speed mode, visual "wheel". Gain 2.5, max input 6 V, deadband 0.6 V, lag 0.03 s, braking 0.01 s. |
| `bench-wheel-loaded` | 2.1, 2.2 | As `bench-wheel` with the flywheel and package: lag 0.10 s, braking 0.02 s, load 0.485 V. |
| `bench-dial` | 2.4 | Motor scene, position mode, visual "dial". As `bench-wheel` but deadband 0.3 V. Target 1.0 rad, tolerance 0.15 rad, duration 3 s. |
| `circle-post` | 3.1 | 2.4 × 2.4 m, walled. A post (circle, radius 0.05) at (0, 0). Start (0, −0.5, 0). Pen on. |
| `l-route` | 3.2 | 2.0 × 1.6 m, walled. Start (−0.6, −0.4, 0). Goal "pad" at (0, 0), radius 0.06. |
| `angle-pad` | 3.3 | 3 × 2 m, walled. Start (−1.0, −0.6, 0). Goal "pad" at (−0.4, 0.2), radius 0.10 (0.6 m across and 0.8 m up from the start). |
| `square-floor` | 3.5 | 3 × 3 m, walled. Start (−0.5, −0.5, 0). Goal "start" (a start mark) at (−0.5, −0.5), radius 0.05. Pen on. |
| `encoder-corridor` | 3.5, 4.1 | 4.4 × 0.8 m, walled. Start (−2.0, 0, 0). Goal "end" at (2.0, 0), radius 0.1. Wheel bias 0.01. `forward(4)` touches the left wall after 2.9 m. |
| `drawing-floor` | 3.6 | 3 × 3 m, walled, empty. Start (−1.2, −1.2, 0). Pen on. Learner corners are given relative to the start, within a 2.4 × 2.4 m square. |

## 7. Lesson-local widgets

Built inside one lesson's folder by that lesson's author. Listed so nobody builds a shared version, and so a later lesson can borrow the idea.

| Widget | Lesson | What it is |
|---|---|---|
| `LoopDiagram` | 1.1 | The sense, think, act loop drawn as three boxes in a ring, lit in turn as the autopilot runs; a threshold slider (0.10 to 0.80 m) changes the "think" rule live. |
| `LoopRate` | 1.1 | The autopilot with a loop-rate slider (0.5 to 20 passes per second) and a hit counter. Can be built on `DriveRoom` with `sliders.loopRate`. |
| `PixelZoom` | 1.2 | A slider from "picture" to "numbers" that cross-fades a camera image into its pixel values (0 to 255). |
| `PwmScope` | 2.2 | A PWM signal and the motor's speed under it, with duty and frequency sliders; uses `actuators.ts` `pwmRipple`. |
| `HBridge` | 2.2 | Four switches around a motor drawn as a letter H; close pairs to drive it forwards or backwards, or brake it; closing both switches on one side shows a red short-circuit warning. |
| `GearRace` | 2.3 | Two rovers with chosen gear ratios race over a ramp course; times from the S5 model. |
| `EncoderWheel` | 3.4 | A wheel of radius 0.033 m on a ruler, with a 360-slot disc, a light gate and a tick counter; drag to roll it; an "Ice" switch makes it spin in place so the ticks climb while the distance does not. |
| `ShapePlanner` | 3.6 | A 2.4 × 2.4 m grid with 0.1 m snapping; tap corners (the first fixed at (0, 0), the second on the x axis); lists side lengths and inside angles, warns about short sides and corner counts, and copies the `corners` list as Python. It does not show turn angles. |

Chapters 3 to 11 add their own rows here as they are written.
