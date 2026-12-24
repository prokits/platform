# Shared widgets and simulator features

This file is for two groups: the people building the platform (`src/`), and lesson authors deciding what to use. Chapter files name widgets in backticks, such as `PredictPanel`; every shared name used in a chapter file is specified here. Lesson-local widgets (built inside one lesson's folder) are listed in section 7 so nobody builds them twice.

Status words used below:

- **Exists**: in the repo now; use as is.
- **Must-have (R1)**: needed by release 1 (chapters 1 to 3). A lesson's core step depends on it.
- **Must-have (R2)**: needed by release 2 (chapters 4 to 6), which completes the launch slice.
- **Needed later (R3, R4)**: chapters 7 to 11. Their chapter files are all written now (chapters 10 and 11 on 2026-12-24), so these specs are firm; numbers marked as coming from a model or as targets are to be measured on the built widgets.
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
| 16 | `StateMachineView`, string values in `plot`, state checks (C10, C18) | widget, API, code lab | 6.1 | Chapter 6 is about states. |
| 17 | Coverage, the stuck and fall checks, drops, room generator (S14, S16) | sim, code lab | 6.5 | The launch slice ends with this project. |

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
    | { type: "hold-distance"; law: "on-off" | "proportional"; target: number; speed: number; gain?: number } // 5.1: forward or back only, to hold a gap
    | { type: "python"; code: string };                                        // run in the code lab worker
  ```

  Every behaviour reads its sensors at `loopRate` passes per second (default 20) and holds its last command in between, exactly as a learner's loop with `sleep(1 / loopRate)` would. Python behaviours are used wherever the program is shown on screen, so what the learner reads is what runs. They run in the code lab worker and can `from toolbox import ...` the learner's saved functions (C4).
- **Gating.** Widgets call the lesson's `useGate`. Each spec below lists its gate options as a `gate` prop. A widget never gates on being right: predictions gate on committing and running, never on the answer. Skip stays available on every gated step.
- **Determinism.** Every random draw comes from a seed (`seed` prop, default 1), so a run can be replayed and an author can promise what the learner will see.
- **Phones.** Every shared widget except code editing works at 360 px wide with touch: no hover-only controls, hit targets at least 44 px, sliders full width, a stage above its controls.
- **Colour.** As the design system: blue for the thing being controlled (rover, arm, motor shaft), yellow for goals (pads), cyan for sensing (rays, readings), orange for commands (wheel commands, motor effort), violet for beliefs and estimates (filtered values, believed poses, particles, predictions), red, green and blue for x, y and z axes, green and red for right and wrong. Ghosts of earlier runs are the same colour at low opacity.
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
variants?: { label: string; scene?: SceneInput; rover?: Partial<RoverParams> | "cargo"; noise?: RoverNoise; payload?: boolean; seed?: number; call?: string; checks?: Check[]; knock?: { t: number; angle: number } }[];
require?: number;   // how many variants must pass; default all
```

**`call`: the same function, tested with different arguments.** Labs where the learner writes a function (`turn(degrees)` in 3.4, `approach(speed)` in 4.5) end their starter with a marked block:

```python
# Try it (each check run replaces the lines below with its own test):
approach(0.5)
```

A variant with `call` runs the learner's program up to that comment line and then runs `call` instead of the lines below it, so the chip "0.25 m/s" really runs `approach(0.25)`. The chip shows the call. If the learner deletes the comment, the whole program runs and then `call`. A variant without `call` runs the program as written. 3.4 ("One left turn": `turn(90)`, "One right turn": `turn(-90)`), 4.5 and later function labs use this.

**`checks` on a variant (chapter 5).** A variant with its own `checks` is judged by those instead of the lab's. `checks: []` plays the variant and shows its chip but does not judge it, and it does not count toward `require`. 5.2 needs this: its "Box that moves" variant cannot settle within 2 cm by a fixed time, so it asks only for no contact and the right gap at the end. 5.7's "Crate off" variant is there to be watched in step 7, not passed. `rover: "cargo"` names the S2 preset; `knock` is S13's.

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
{ type: "laps"; count: number; maxLapTime?: number | "par" }  // forward crossings of the world's start line; "par" reads the track world's par
{ type: "stays-on-line"; maxOff: number }                      // off the tape (S15) for longer than maxOff s fails
```

A lap timer in the viewport shows each lap's time against par ("Lap 2: 16.6 s, par 17.7 s"). Every lap counts, including the first from a standing start, so par is based on the reference's first lap. A track world carries `par` in seconds: section 6 gives it for the named practice tracks, and the generator (S16) works it out for each generated track by running the reference solution headless (S18), line noise off, and multiplying its first lap by 1.05. Why 1.05: on the practice tracks and eight generated test tracks, every PD pair tried from 5.7's valley lapped within 3.1% of the reference, while no P-only follower came within 6%.

Messages: "Left the tape at 3.2 s" (the moment the run went off, for an excursion that lasted past `maxOff`), "Lap 1 took 13.5 s; the limit is 11.9 s", "Lap 2 took 21.1 s; par is 17.7 s".

### C9. Long runs and project runs. Must-have (R2)

Add 16× playback and "Skip to the result" (draws the last frame, the full trail and the checks). Projects run 10 to 20 variants in the background with a progress line ("Room 3 of 10") and can be cancelled. The learner always sees at least one run played before a check result is shown.

**Buildings (11.2).** `project={{ label: "Run all", noun: "Building", buildings: 20, require: 14 }}` draws 20 buildings from S33's pool, as `rooms` draws rooms, but keeps the same draw from press to press until the learner presses "New buildings", so that a change to the program is compared on the same 20. Under the chips, W7's report: the rate, its give-or-take and the failures by cause.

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

- Rover: `payload?: boolean` (S2), `rover: "cargo"` (S2), moving obstacles (S3), `knock` (S13), `rover.brakeTau` (S1), `rover.rangeRate`, `rover.rangeLatency`, `rover.rangeOutliers`, `rover.rangeModel` (S10). `scanner: 36` on every chapter 4 to 11 rover that uses `robot.scan()`. `drops` (S14, 6.5). `start: "random"` and `pickup: { at }` (S24, 7.5, 7.6). `appear` (S26, 8.5) and `plan-flat`'s `shelf` (section 6, 8.5). `rover: "arm"` and `stations` (S29, 11.1, 11.2).
- Arm (S27): `start`, `pad`, `items` and `holding` on `arm-bench`; `feed` on `sorting-bench`.
- Motor: `params.brakeTau`; `params.load` (built: a constant load expressed as the volts it costs; 0.485 for the package on the bench motor, 1.5 for 5.6's lift package); `params.maxInput` at 6 for the course's motors (the built default is 12); `visual: "wheel" | "dial" | "weight" | "spool"` (built: "dial" and "weight"; "wheel" draws the rover wheel turning, with rim speed in m/s; "spool" draws a 2 cm spool lifting a platform on a cord past a 10 cm shelf mark, with the plot labelled in centimetres, height = angle × 2); `commanded?: boolean` (plots the commanded speed as a dashed stepped line next to the actual speed).

### C16. A spread statistic and the true range. Must-have (R2, 5.2)

- `trace` gains `stat: "std"`: the standard deviation of the signal over the check's window (`after` and `before`). 5.2's "Wheels calm once parked" is `{ type: "trace", signal: "speed", stat: "std", after: 3, max: 0.05 }`; a gain of 4 gives about 0.02 to 0.03 m/s, a gain of 50 about 0.3.
- Signal `range-true`: what the front sensor would read with no noise, glitches or delay (the simulator's truth along its centre line). Checks that must not pass or fail on one noisy reading use it: 5.2 judges where the rover really parked, not what its sensor said.

### C17. A run log. Must-have (R2, 5.2)

`log?: string[]` names top-level variables of the learner's program (`["KP", "KD"]`). After each run a row is added under the code: those variables' values and the run's headline results, one per check, each a tick or cross with its number ("settled by 2.0 s", "laps 11.7 s and 11.4 s"). Rows are kept with the code in the browser, newest first, the last 20. Tapping a row puts its values back into the code. When three runs in a row have each changed more than one logged value, a note under the log says "Your last 3 runs each changed more than one number." (5.7 teaches changing one number per run). Used in 5.2, 5.3, 5.7 and 5.8, and in later tuning steps.

### C18. State checks. Must-have (R2, 6.1)

Checks that read the `"state"` series (C10):

- `{ type: "visited"; states: string[] }`: every listed state appeared at least once (6.1).
- `{ type: "state-changes"; max: number; until?: string }`: changes of state, counted from the start until the goal named in `until` is reached, or to the end of the run (6.2: at most 30 in one lap of `edge-room`; a single threshold gives 61 to 83, two thresholds 22).
- `{ type: "state-count"; state: string; max: number }`: how many times the program changed into `state` from another state (6.4: "escape" at most once in a minute of open floor).

Notes under a failed run, worked out from the same series: "Your rover spent 31 s in 'turn around' and never left it. Every state needs a way out." (one state held for the last 20 s of a run that failed another check); "Your rover changed state 3 times a second." (more than 2 changes a second, averaged over the run); "Your rover never left 'back up'." The notes name the states in the learner's own words, because they are the learner's strings.

### C19. The estimate check. Needed later (R3, 7.1)

Compares the pose a program believes (its `est_x`, `est_y` and `est_theta` series, api-requests.md A9) with the true pose.

```ts
{ type: "estimate"; within: number; heading?: number; at?: number; label?: string }
```

- Without `at`, it is judged at every moment the program plotted an estimate: the largest gap between ghost and rover must stay within `within` metres, and the largest heading gap within `heading` radians when given. 7.1 uses `within: 0.02`; 7.3 `within: 0.05`.
- With `at`, it is judged once, on the last estimate plotted at or before `at` seconds: "found by then". 7.5 uses `at: 60, within: 0.15, heading: 0.26`; 7.6 `at: 60, within: 0.20, heading: 0.35`.
- Heading gaps are wrapped to ±180° before they are compared.
- Messages. Passed: "Your estimate stayed within 0.3 cm of the truth." or "Found at 60 s: 3 cm and 1° from the truth." Failed: "Your estimate was 37 cm from the truth at 30 s." (the first moment it went outside), "At 60 s your estimate was 1.2 m from the rover.", or, with no series, "No estimate was plotted. Plot est_x and est_y in the loop." Lessons list further messages for their own likely mistakes.
- The gap is the number shown on the variant's chip ("3 cm") and on `BatchRunner` tiles (W7).
- Recorder lane `est` (7.1 on): the gap between ghost and rover over time, in cm, with the `within` line drawn across it.

### C20. Labs with no robot: `kind="python"`. Needed later (R3, 7.4)

A code lab for a program that works with numbers rather than driving: the editor, Run, the console and the checks list, with no stage and no recorder. Hints, blanks, variants with `call` and `seed`, `saves` and the toolbox work as in any lab. Checks are `console` and `expr`; in `expr`, `sim` has only `output` and `time`. `maxTime` is a wall-clock limit (default 5 s): "Your program ran for 5 s without finishing. Is a loop missing its way out?" The name `robot` is absent; using it raises "This lab has no robot: it is about the numbers." First used in 7.4 (a belief over ten places).

### C21. A rover the lesson drives: `autopilot`. Needed later (R3, 7.3)

```ts
autopilot?: Behaviour;   // a built-in behaviour (section 0): "wander", "follow-line", "timed", "stop-at"
```

The behaviour drives the rover while the learner's program runs beside it, reading the sensors and plotting, so a lab can be about what the robot believes without being about how it drives. The program's own `robot.drive` and `robot.wheels` calls are ignored, with one line in the console: "The lesson is driving in this lab. Your drive commands are ignored." Everything else works as usual (sensors, `sleep`, `clock`, `plot`); the run ends at `maxTime` or when the program ends.

Two additions to the built-in `wander` (`src/lib/sim/behaviours.ts`), so that it matches 6.3's program:

- `turn: "random"`: each turn goes left or right at random, for a random 0.8 to 2.4 s at 2 rad/s, drawn from the run's seed (api-requests.md A2), and ends only when the range reads more than `clear`.
- `backOff: number`: after a bump, reverse at 0.2 m/s for this many seconds, then turn.

7.3, 7.5 and `ScanView`'s grid mode in 8.1 use `{ type: "wander", speed: 0.3, near: 0.30, clear: 0.45, turn: "random", backOff: 0.3 }`.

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

**Used in.** 1.1 (steps 1 to 4), 1.2, 3.1 (opener replay), 4.1, 5.1 (throttle, gap trace, `held` gate, `hold-distance` behaviour), and wherever a chapter file says a learner drives by hand.

```ts
type DriveRoomProps = {
  scene: SceneInput;
  control?: "jog" | "auto" | "none";            // default "jog"
  jog?: { forward?: number; spin?: number } | "throttle"; // wheel commands; defaults 0.6 forward, 0.5 each way when spinning. "throttle": see below
  behaviour?: Behaviour;                          // for "auto"
  loopRate?: number;                              // passes per second for the behaviour; default 20
  sliders?: { loopRate?: [number, number]; near?: [number, number]; speed?: [number, number] }; // live-tunable autopilot numbers (1.1, 5.1)
  duration?: number;                              // seconds an "auto" run lasts before it stops itself
  payload?: boolean;
  show?: { range?: boolean; line?: boolean; trail?: boolean; turningCentre?: boolean };
  readouts?: ("range" | "bumper" | "line" | "encoders" | "speed" | "heading" | "contacts" | "rule" | "reversals")[];
  trace?: { signal: "range"; setpoint?: number; band?: number };  // a live strip of the reading under the stage (5.1)
  hideWorld?: boolean;                            // used by NumbersOnlyDriver
  gate?: { type: "reach"; goal: string } | { type: "stopped-in"; goal: string } | { type: "drove"; metres: number }
       | { type: "contact" } | { type: "no-contact"; seconds: number }
       | { type: "held"; target: number; within: number; seconds: number };  // range inside target ± within for this many seconds in total
  badge?: string;                                 // StageBadge text when the gate passes, such as "On the pad"
};
```

**Learner does.** Drives with the arrow keys or WASD on a laptop, or a touch pad on a phone. Releasing the keys or the pad stops the rover. In `auto` mode: Run, Pause, Reset, and any sliders offered.

**Chapter 5 additions.** `jog: "throttle"` replaces the pad with one vertical slider: full forward at the top, full reverse at the bottom, a detent at zero; the up and down arrow keys move it on a laptop. The rover cannot turn, and the slider does not spring back. `trace` draws a 10 s strip of the range under the stage, with the setpoint as an ink line and the band in pale green. `held` counts the seconds the range has spent inside the band, in total, shown as a ring that fills in the strip. The `hold-distance` behaviour drives forward and back only: `on-off` sends ±`speed` by the sign of (range − target); `proportional` sends `gain` × (range − target), limited to ±`speed`. The "reversals" readout counts changes of wheel direction per second over the last 3 s (on-off at full speed: 7 to 9).

**Shows.** The rover (blue), the range ray (cyan) when `show.range`, line sensor dots, an optional trail, a red contact badge and a small cross where it touched anything, readouts as listed.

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

**Model.** Sensors and light from `sensors.ts` (`lightSensors` with `DEFAULT_LIGHT_SENSORS`: two eyes at the front turned 30° outward; `lightAt` adds intensity ÷ distance² and saturates at 1). Vehicle 2 is excitatory: each motor's command = 0.2 + 0.5 × its sensor reading, so it idles at 0.1 m/s in the dark (as built; at 0.1 + 0.5 × reading the dark command sat in the motor's dead zone and vehicle 2a stopped a third of a metre into its escape). Vehicle 3 is inhibitory: command = 0.6 − 0.5 × reading. "a" wires each sensor to the wheel on its own side; "b" crosses them. Result: 2a turns away and slows to a crawl once the lamp is behind it (it is fastest at the start, so start it near the lamp), 2b turns toward and rams the lamp, 3a turns toward and slows to a stop facing it, 3b turns away and wanders.

**Learner does.** Watches; switches wiring; runs; drags lamps when `draggable`.

**Diagram view.** The vehicle drawn large with two eyes, two wheels, two wires. Each wire glows in proportion to its signal, cyan at the sensor end shading to orange at the motor end. A readout per sensor (0 to 1).

**Reports and gates.** `ran-all`: each listed vehicle has run for at least 3 s. `stuck-between`: vehicle 3a's commands stay below `speedBelow` (fraction of full speed) for `seconds` while it is more than `farFrom` metres from every lamp (1.3 uses 0.05, 2 s, 0.3 m).

### W5. `FlightRecorder`. Must-have (R1)

**Purpose.** A timeline of everything the robot sensed, decided and commanded, in step with a replay of the world. Reading the record is how the course teaches debugging, and how projects ask learners to explain a moment.

**Used in.** 1.1 (replay only), 1.4 and every rover lab (as the code lab's recorder strip, C5), 4.6 and 8.6 (inside `ClipQuiz`), 6.4 (full mode), every project's written explanation.

```ts
type Lane = "wheels" | "speed" | "range" | "line" | "encoders" | "heading" | "bumper" | "state" | `plot:${string}`;
type FlightRecorderProps = {
  source: { lab: string } | { room: string } | { replay: string } | { video: string };   // a CodeLab or DriveRoom on the page, a replay link or recording, or a video stand-in
  overlay?: { label: string; source: { lab: string } | { room: string } | { replay: string } }[];  // more recordings drawn over the first, faded, with a legend
  mode?: "strip" | "full" | "replay";
  lanes?: Lane[];
  marks?: { t: number; label: string; x?: number; y?: number }[];       // author notes on the timeline and in the world
  pickMoment?: { prompt: string; window: [number, number]; feedback: { inside: string; outside: string } };
};
```

**Lanes.** `wheels`: left and right commands as orange stepped lines. `speed`: actual wheel speeds as blue lines. `range`: readings as cyan dots, with the true distance as a faint line when the source is the simulator. `line`: one row per sensor, dark where it sees tape. `encoders`: tick counts. `heading`: gyro heading. `bumper`: red bands while pressed. `state`: coloured bands per state name (C10). `plot:<name>`: any series the program plotted.

**Overlay.** 5.1 compares the learner's hand driving (a `DriveRoom`) with the on-off rule's run on the same box; on a real robot, 5.7 overlays the real error trace on the simulated one. Overlaid recordings share the time axis; the world replay shows the first.

**Modes.** `strip`: lanes only, thin, under a code lab's viewport. `full`: the world replay above, lanes below, one shared scrub bar and a time readout, play and step buttons (one step = 0.05 s). `replay`: world only with a scrub bar, autoplay, muted.

**Learner does.** Scrubs, steps, taps a lane to see the exact value at that time. With `pickMoment`, scrubs to a moment and taps "This is the moment".

**Reports and gates.** Scrub position; with `pickMoment`, the chosen time, and the gate passes when it falls inside `window` (feedback either way; after two misses the window is shown).

**Notes.** Until the chapter 11 simulator features exist, 1.1 step 11 uses `{ video: "/media/video/course-trailer.mp4" }` (or a dedicated capstone clip if one is rendered); switch to a live replay later.

### W6. `OrderAndRun`. Must-have (R1)

**Purpose.** The `Order` puzzle, but the learner's order really runs on the robot, so a wrong order has a visible consequence. The rung between reading code and typing it.

**Used in.** 1.4, 1.5, 2.2, 3.2, 4.3, 5.2, 6.1, 8.2, 9.5 (any chapter file step that says `OrderAndRun`).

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

**Used in.** 1.4 (three pads), 1.5 (three walls), 2.1 (empty and loaded), 3.5 (twenty squares), 4.2 (noise), 7.2 (twenty rovers with drifting gyros), 7.5 (tiles: three spreads; rovers picked up), 10.2 to 10.6 (tiles inside `TeachRecorder`, W27), 11.1 (tiles of 20 buildings, with `report`), 11.2 (the project's report, through C9).

```ts
type BatchRunnerProps = {
  scene: SceneInput;
  program: Behaviour | { lab: string };     // a behaviour, or the current code of a CodeLab on the page
  layout?: "lanes" | "overlay" | "tiles";  // default "lanes"; "tiles" from 7.5
  variants?: { label: string; scene?: SceneInput; payload?: boolean; rover?: Partial<RoverParams>; noise?: RoverNoise; seed?: number; call?: string }[];
  count?: number;                           // overlay: number of rovers, when variants are not listed
  vary?: { wheelBias?: number; wheelSlip?: number; maxWheelSpeed?: number; gyroDrift?: number; start?: [metres: number, radians: number] }; // standard deviations per copy
  show?: { ruler?: boolean; endpoints?: boolean; spread?: boolean; distances?: boolean };
  maxTime?: number;
  report?: boolean | { causes?: { when: string; text: string }[] }; // tiles: rate, give-or-take, failures by cause (11.1)
  gate?: "ran";
};
```

**Layouts.** `lanes`: up to 4 small stages side by side (stacked on a phone), each with its label and result badge ("On the pad", "0.20 m short", red contact). `overlay`: one stage, every rover's trail in thin blue at low opacity, end points as dots; `spread` draws the smallest circle containing all end points and a readout "End points up to 0.19 m apart".

**Tiles (7.5).** One small square per run, in a grid. Variants that share a `call` share a row, labelled with the call (`localise(0.02, 0)`); otherwise rows of ten. With `program={{ lab }}` each tile shows the lab's checks for its run: a tick or a cross, and under it the number the first check measured ("3 cm", "1.2 m"). Tiles fill in as runs finish, under a progress line ("Run 12 of 30"); each row ends with its count ("7 of 10"). Tapping a tile plays that run in a stage above the grid. Up to 30 tiles on a phone, 100 (the batch limit) on a laptop.

**Report (11.1, 11.2).** With `report`, tiles carry a summary above the grid: "12 of 20 delivered: 60%, give or take 11 points" (k of n; p = k ÷ n; give or take √(p(1 − p) ÷ n) in whole percentage points; when every run passed, or none did, the give-or-take is left out: "20 of 20 delivered: no failures in 20 runs"). Under it, the failed runs grouped by cause, biggest group first, each with its count and a colour that its tiles share; pressing a group plays its first run. A run's cause is the first of `report.causes` whose `when` holds (Python on `sim`, as a code lab's notes), else the `fail` text of its first failed check with the run's own numbers taken out, else the last error the program stopped on ("The arm can only reach a station when the rover is docked at it."). 11.1 lists its 20 buildings as `variants` (`scene: "building-<seed>"`, seeds chosen once from the pool by the author), so its two runs use the same buildings. A project's "Run all" (C9) shows the same report under its chips. This is the `FleetReport` of the earlier plan: not a widget of its own.

**Learner does.** Taps Run; may scrub all lanes together.

**Reports.** Each run's outcome (goal reached, contact, final pose, distance driven) and the spread.

**Notes.** For behaviours, `runner.ts` `fleet()` with `jitter` and `vary` fits. `vary.gyroDrift` (7.2) gives each copy's gyro its own steady drift, drawn with this standard deviation in rad/s (0.0003 is about 1° a minute). For `{ lab }`, run the learner's Python once per variant in the code lab worker (as C3).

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

**Speed mode.** Controls: command slider 0 to 100%, shown with volts (0 to 6 V); "Package load" switch; step button. Plot: commanded rim speed (orange, dashed, stepped) and actual rim speed (blue, solid) against time, 3 s window. Readouts "Commanded" and "Actual" in m/s. Gate `stepped-both`: one step with the load off and one with it on.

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

**Shows.** The ghost (violet, dashed), the turning centre (a dot) with a radius dimension, the rover's trail (blue). Readouts: forward speed v (m/s), turn rate ω (rad/s and °/s), radius R (m, "straight" when equal, "on the spot" when opposite).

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

**Shows.** The drawing in violet, the real path in blue, and readouts "On average your path was 0.14 m from the real one; at most 0.31 m."

### W11. `FrameExplorer`. Must-have (R1)

**Purpose.** One point, two addresses: where it is in the room (x, y) and where it is from the rover (ahead, left). And the across-and-up rule: driving d metres at heading θ moves d·cos θ across and d·sin θ up.

**Used in.** 3.3 (a riskiest lesson), 7.3 (`reading` and `direction` modes).

```ts
type FrameExplorerProps = {
  mode: "across-and-up" | "two-addresses" | "reading" | "direction";
  rover?: { x: number; y: number; theta: number; draggable?: boolean; rotatable?: boolean };
  point?: { x: number; y: number; draggable?: boolean };
  beam?: { distance: number; angle: number };  // reading: one scanner reading, m, and degrees from the heading (left positive)
  distance?: [number, number];        // across-and-up: slider range for d, m; default [0, 1.5]
  angleStep?: number;                 // degrees; default 5
  hide?: ("across" | "up" | "ahead" | "left" | "x" | "y")[];  // readouts hidden until a question is answered
  gate?: { type: "match"; ahead?: number; left?: number; x?: number; y?: number; tolerance: number } | { type: "moved" };
};
```

**Across-and-up mode.** The world axes (red x, green y) at the origin, the rover (blue) at a pose, and a right triangle from the rover: the hypotenuse is the move (d along the heading), the legs are "across" (parallel to x) and "up" (parallel to y), labelled with their lengths. Controls: heading (drag the rover's nose or a slider, −180° to 180°), distance slider. Readouts: θ, d, across = d·cos θ, up = d·sin θ (each to 2 decimals), signs shown in words too ("0.50 m to the left": negative across).

**Two-addresses mode.** The rover with its own small axes (ahead, left) and a draggable point. Readouts: "In the room: x, y" and "From the rover: ahead, left". Dragging or turning the rover changes the second address only.

**Reading mode (7.3).** The rover at a pose and one scanner reading drawn as a cyan beam to a point. Readouts: "From the scanner: 0.80 m at 60°", "From the rover: 0.40 m ahead, 0.69 m left", "In the room: (0.50, 1.00)". With the rover draggable and rotatable, the point stays fixed in the room and the beam follows it, so the first two readouts change and the third never does. `hide: ["x", "y"]` keeps the room address back for a `PredictPanel` guess.

**Direction mode (7.3).** The rover fixed at the origin facing 0°, and a draggable point. Readouts: across, up, up ÷ across, and `atan2(up, across)` in degrees, with the quarter of the plane the point is in shaded. Dragging the point between up-left and down-right shows up ÷ across giving the same number for opposite directions while `atan2` tells them apart.

**Learner does.** Drags and turns. Questions in the lesson hide readouts (`hide`) until answered.

**Reports and gates.** `match`: the point's chosen address is within `tolerance`. `moved`: any change.

### W12. `RangeProbe`. Must-have (R2)

**Purpose.** See how a distance sensor gets its number, and where it gets it wrong: sound that bounces away from an angled wall, glass a laser passes through, a cushion that swallows sound, a target closer than the sensor can measure.

**Used in.** 4.1.

```ts
type RangeProbeProps = {
  sensor: "sonar" | "lidar" | "both";
  objects?: ("wall" | "post" | "glass" | "cushion" | "corner" | "doorway")[];   // which objects are on the table
  distance?: [number, number];    // a slider for how far the sensor is from the objects, m; default none (drag instead)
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

`doorway` is a wall with a 0.5 m gap, the sensor aimed at the middle of the gap (4.1's twist): from 1.5 m the 30° cone is 0.8 m across and the frame answers; closer than about 0.93 m the cone fits through and the sonar reads the room beyond; the lidar's beam passes the gap from any distance.

**Notes.** `sensors.ts` `ultrasonic()` with `maxRange: 2`, `lidarWorld` for glass. Cushions need the "soft" material (S11).

### W13. `FilterScope`. Must-have (R2)

**Purpose.** A noisy reading over time, and what averaging and medians do to it: less wobble, more delay.

**Used in.** 4.2, 4.3, 4.5; 5.2 (what a gain does to noise); 6.2 (a threshold light).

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
  gain?: [number, number];       // 5.2: a second trace, gain × (reading − true distance) as a speed in m/s (orange), with a gain slider over this range and its spread as a readout
  distance?: number;             // "still": the parked distance in m; default 1 (6.2 parks at 0.30)
  threshold?: { on: number; gap?: [number, number] };  // 6.2: a status light, red below `on`; with `gap`, a "Two thresholds" switch and a gap slider over this range
  gate?: { type: "std-below"; value: number } | { type: "delay-above"; seconds: number } | { type: "tried"; filters: string[] }
       | { type: "tried-thresholds" };  // at least 5 s with one threshold and 5 s with two
};
```

**Shows.** Raw readings as cyan dots, the true distance as a thin ink line, the filtered signal as a violet line, scrolling (6 s window). With `histogram`, a histogram beside it with the mean and one standard deviation marked. Readouts: spread (std) of raw and filtered readings over the last 2 s of a still signal; delay: time from the true step to the filtered signal crossing half the step.

**Learner does.** Switches filters, moves the window and other sliders, taps "Restart".

**Notes.** `filters.ts` has `MovingAverage`, `MovingMedian`, `ExpSmoother`, `histogram`, `stdDev`, and a hysteresis switch. A window of N samples delays a step by about (N − 1) ÷ 2 samples: 5 samples at 20 Hz is 0.1 s.

**Threshold light (6.2).** With `threshold`, the threshold is drawn as a dashed ink line across the trace and a light lane runs under it, red while the light is on and green while it is off, with a readout of changes ("Light changes: 9.8 a second" over the last 3 s, or "1 change in the last 60 s" when they are rare). With two thresholds on, the light turns red below `on` − gap ÷ 2 and green again only above `on` + gap ÷ 2, and both lines are drawn. Parked at 0.30 m with noise 0.01 m and 20 readings a second, one threshold at 0.30 m changes about 10 times a second (each reading has an even chance of landing either side); a gap of 6 cm (0.27 and 0.33 m) changes about once every 37 s on average (a reading 3 spreads out, 0.13% of readings).

### W14. `ScanView`. Must-have (R2)

**Purpose.** A 360° scanner as both a picture and a list: which reading points where.

**Used in.** 4.4 (corridor moments, the doorway, the glass door), 7.3, 7.5, 8.1.

```ts
type ScanViewProps = {
  scene: SceneInput;
  beams?: number;                 // default 36 (10° apart), matching the code lab's scanner
  draggableRover?: boolean;       // default true
  views?: ("rays" | "ring" | "list")[];   // default all three
  noise?: number;                 // std, m; default 0.01
  poses?: { label: string; x: number; y: number; theta: number }[];  // fixed moments to step through instead of dragging
  view?: { x: [number, number]; y: [number, number] };            // the part of a long room to show
  readouts?: ("front" | "left" | "right" | "behind" | "nearest")[];  // values in the stage's strip; "front" is robot.range()
  ask?: { prompt: string; angle: number; within: number };  // "Tap the reading that points at the doorway"
  mode?: "readings" | "grid";    // default "readings"; "grid": scans fill in a map (8.1)
  autopilot?: Behaviour;          // grid mode: the rover wanders by itself (C21)
  duration?: number;              // grid mode: seconds of wandering; default 30
  gate?: { type: "tapped"; angle: number; within: number } | { type: "moved" } | { type: "ran" };  // with poses, "moved" means every pose seen
};
```

**Views.** `rays`: rays from the rover's centre (faint cyan) to hit points (cyan dots); misses drawn to 2 m and marked. `ring`: distance against angle, 0° to 350°, as a bar per beam. `list`: the Python list as it would print, with each index labelled by its angle ("scan[9] is 90°, to the left").

**Learner does.** Drags and turns the rover; taps a dot, bar or list entry to highlight the same reading in all three views.

**Reports and gates.** `tapped`: the learner tapped a reading within `within` degrees of `angle` in the rover's frame.

**With `poses`.** The rover cannot be dragged; chips under the stage ("1.0 m along", "2.0 m along", ...) jump between the moments, and the readouts update. 4.4 opens with three moments of the 3.5 corridor run: the front reading stays at 2.00 m while the reading to the left shrinks from 0.37 to 0.18 m.

**Glass.** The scanner uses `lidarWorld`, so glass is invisible to it; glass panels are drawn cyan. With `readouts: ["front"]` the strip also shows the front sensor, which hears glass (4.4's twist: "Front sensor: 0.80 m" against "`scan[0]`: 1.50 m").

**Grid mode (8.1).** The rover wanders the scene by itself (`autopilot`, C21: 7.3's wander) over an empty 10 cm grid, scanning once a second from its true pose. The cell where each reading ends is shaded: light grey after one hit, dark grey after two or more, so one stray reading does not block a cell. Readings that end outside the map are not drawn. Readouts: "Cells marked" (two hits or more), "Of the map's 80 blocked cells, found" and "Marked where the map says free". Most of the last are along the walls: the walls are the map's edge, and with 1 cm of noise about half the readings at a wall end a few millimetres inside it. `ran`: the wander finished.

**Notes.** Scan rays start at the robot's centre while `robot.range()` starts at the front of the body (see api-requests.md); the list view says so in one line.

### W15. `LineSensorZoom`. Must-have (R2)

**Purpose.** A close-up of the rover's nose over tape: what each line sensor reads as the rover drifts sideways, and why the steering signal has a dead zone, a useful slope, a flat top and a cliff.

**Used in.** 5.4; 7.2 (floor stripes as landmarks, provisional).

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

**Used in.** 5.2 (park), 5.3 (heading), 5.5 (lift; park with a D slider), 5.6 (lift with the package).

```ts
type GainSweepProps = {
  plant: "park" | "heading" | "line" | "lift";
  law?: "on-off" | "pid";                 // default "pid"
  gains?: { kp?: [number, number]; ki?: [number, number]; kd?: [number, number] };  // which sliders appear, with ranges
  initial?: { kp?: number; ki?: number; kd?: number };
  log?: boolean;                          // logarithmic sliders; default false
  payload?: boolean;                      // park and line plants: the loaded rover; lift plant: the package (1.5 V of load)
  rover?: "standard" | "cargo";           // line plant: which rover (S2)
  show?: ("slope" | "area" | "terms")[];  // extra drawing on the plot, see below
  disturbance?: string;                   // label of a "Push" button, e.g. "Add 100 g", "Knock it 20°"
  spec?: { overshoot?: number; settle?: number; band?: number; error?: number };  // drawn as a target box on the plot
  ghosts?: number;                        // default 5
  view?: "plot" | "stage" | "both";       // default "both"
  gate?: { type: "tried"; count: number } | { type: "met-spec" } | { type: "saw"; behaviours: ("overshoot" | "oscillation" | "sag" | "contact")[] };
};
```

**Plants.**

- `park`: `dock-wall`, the wall's face 1.31 m from the rover's front; hold 0.30 m. Error = range − 0.30. Command: forward speed = controller output, limited to ±0.5 m/s (±0.46 with the payload). Range noise 0.01 m, sampled at 20 Hz, loop at 20 Hz. The D term is kd × (this error − the last) ÷ 0.05 s on the raw readings, unsmoothed, so 5.5 can show it shaking: with kp 4 the wheel speed's spread after parking is about 0.02 m/s at kd 0, 0.05 at kd 0.3, 0.07 at 0.5 and 0.11 at 1.0 (kp 10 alone: 0.06; kp 20: 0.13). Plot: range against time, setpoint line at 0.30 m, a red band at 0 (contact).
- `heading`: drive at 0.25 m/s holding heading 0 with a 1% motor mismatch; turn rate = controller output on the gyro heading. Plot: heading (degrees) and sideways drift (cm).
- `line`: follow a test loop of 4 cm tape at a speed slider (0.1 to 0.5 m/s); turn rate = controller output on `right - left` of the outer sensors. Plot: distance of the rover's centre from the tape (from the simulator's truth, labelled as such) and a lap time.
- `lift`: the package lift, as the motor scenes `lift-empty` and `lift-package` (section 6): a 2 cm spool raising a platform to 10 cm (5 rad of spool turn), gain 2.2 rad/s per volt, lag 0.25 s. With `payload`, the package's weight is a constant load worth 1.5 V. Error in cm; gains in V/cm, V per cm/s and V per cm·s. Loop at 50 Hz: rate = (error − last error) ÷ 0.02 s; the I term adds error × 0.02 only while the command is inside ±6 V (as 5.6 task 2), so the sweep never shows windup and 5.6's own code can. Effort = controller output in volts, limited to ±6 V. Each run is 3 s (4 s with the package). Plot: height (cm) against time with the 10 cm setpoint. Reference points: P 1.5 peaks at 12.0 cm and settles (±2 mm) by 1.8 s; P 0.5 peaks at 10.6 cm, 2.0 s; PD 1.5 and 0.25 peaks at 10.1 cm, 0.9 s; kd 0.5 takes 1.7 s, kd 1.0 3.0 s. With the package: PD 1.5 and 0.25 sits at 9.0 cm; kp 5 with kd 0.25 sits at 9.7 cm after a 10.5 cm peak; adding ki 1 gives a 10.1 cm peak and settles by 1.0 s.

**Shows.** The plot (signal blue, setpoint ink, ghosts faded and labelled with their gains), the stage when `view` includes it, and metrics: overshoot (%), settling time (s, to within `band`), steady-state error, and badges for contact and "still oscillating at the end".

**`show`.** `slope`: the learner scrubs the plot; a short violet line touches the error curve at that moment, labelled with its slope (cm/s on the lift: about −22 cm/s at 3 cm short under P 1.5). `area`: the error between the curve and the setpoint is shaded as it builds up, with the running total as a readout. `terms`: one bar each for P, I and D in the command's units (V on the lift), live during a run and at the scrubbed moment afterwards; 5.6 relies on the I bar standing at 1.5 V while the P bar shrinks to nothing.

**Learner does.** Moves sliders, taps Run (each run is 6 s unless the plant says otherwise), taps the disturbance button during a run.

**Reports and gates.** As listed. `saw` passes when each behaviour has happened in some run.

**Notes.** `control.ts` `Pid` (anti-windup, derivative on measurement) and `stepMetrics`. "On-off" law: full forward above the setpoint, full reverse below.

### W17. `GainMap`. Must-have (R2)

**Purpose.** Tuning as a search: a grid of gain pairs, each scored by real runs, uncovered one test at a time with a limited budget.

**Used in.** 5.7; 10.4 (provisional).

```ts
type Axis = { gain: "kp" | "kd" | "ki"; values: number[] } | { gain: "kp" | "kd" | "ki"; range: [number, number]; steps: number };
type GainMapProps = {
  plant: "line" | "park";
  rover?: "standard" | "cargo";   // line plant; 5.7 uses "cargo"
  speed?: number;                 // line plant: forward speed, m/s; default 0.5
  axes: { x: Axis; y: Axis };     // explicit values are preferred: the interesting gains are not evenly spaced
  score: "lap-time" | "settle-time" | "overshoot";   // lap-time: the second lap on the test loop (the first starts from rest)
  budget?: number;            // tests allowed before the whole map is revealed; default 12
  reveal?: "after-budget" | "on-request";
  seed?: number;
  gate?: { type: "within"; percent: number } | { type: "used-budget" };
};
```

**Shows.** A grid (8 × 8 by default) of hidden cells. Tapping a cell runs that gain pair (for the line plant its second lap plays at 4× in a small stage, about 3 s; for park a 6 s run) and colours the cell by score; failed runs (left the line, hit the wall) are hatched red. After the budget, the whole map is revealed with the best cell outlined and the learner's path through it drawn in order.

**Reports and gates.** `within`: the learner found a cell scoring within `percent` of the best. Every cell is scored headless in advance with `runner.ts` so the reveal is instant.

**5.7's map, as modelled.** Cargo rover, `test-loop`, 0.5 m/s, kp values 1, 2, 3, 4, 6, 8, 12, 16 and kd values 0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1.2. Best: 11.26 s at kp 8, kd 1.2. Within 2% (11.49 s or less): 34 of 64 cells, every one with kd 0.3 or more. Every failure sits in the kd 0 row (kp 1 and 2) or the kp 1 column (kd 0.6 or less). The kd 0 row's best is 12.64 s at kp 4. Re-measure with the built simulator and adjust the chapter's numbers if they move.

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

**Shows.** Rounded boxes for states; the current one filled blue; the arrow most recently taken flashes for 0.5 s; a lane of coloured bands underneath shows the history (the same colours as the recorder's `state` lane).

**Reports and gates.** States visited and arrows taken.

**Notes.** `fsm.ts` exists for built-in machines. In code labs it is fed by `plot("state", name)` (C10). The built-in `box-on-line` machine (6.1) is the lesson's reference program: states follow, back up and turn around; follow is P on the outer pair of line sensors at 0.3 m/s with a gain of 3 rad/s; back up runs 0.5 s at −0.2 m/s; turn around spins at 2 rad/s and ends when a line sensor reads under 0.5, after at least 1 s; cargo rover on `box-on-line`. It meets the box's east face at 8.8 s and its west face at 29 s.

### W19. `ClipQuiz`. Must-have (R2)

**Purpose.** "What went wrong?" A short replay of a failing run, a question, and then the same replay with the cause marked.

**Used in.** 4.6, 8.6, 9.6; 6.4 (two clips), 6.5 (a fall); 10.3 and 11.1 (provisional).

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

### W21. `OdometryView`. Needed later (R3, 7.1)

**Purpose.** Dead reckoning made visible: the true rover (blue) and where its wheel counts say it is (violet ghost), one move at a time, then over a long drive.

**Used in.** 7.1 (`step`), 7.2 (`straight`, `track`).

```ts
type OdometryViewProps = {
  mode: "step" | "straight" | "track";
  pose?: [x: number, y: number, theta: number];   // step: the start, default (1.00, 0.50, 30°)
  wheels?: [left: number, right: number];          // step: each wheel's roll for the next move, m; sliders −0.10 to 0.10
  hide?: ("x" | "y" | "theta")[];                  // step: new-pose readouts held back until a question is answered
  distance?: number;                               // straight: metres driven, default 2
  wheelBias?: number;                              // straight: the right tyre larger by this fraction, default 0.006
  scene?: SceneInput;                              // track: default "station-loop"
  rover?: { seed?: number; noise?: RoverNoise };   // track: "Realistic 1" by default
  laps?: number;                                   // track: default 20, played at up to 50×
  resets?: boolean;                                // track: the "Reset at the stripes" switch's starting position
  gate?: { type: "moved" } | { type: "tried-both" } | { type: "ran" };
};
```

**Step mode.** The rover at `pose` with a short trail, two wheel sliders and a Move button. A move uses the lesson's own formula, so its numbers match `update_pose()`: the middle moves the average of the two wheels along the old heading (across d·cos θ, up d·sin θ), then the rover turns by their difference over the wheel base (0.14 m). Readouts: d, the turn in radians and degrees, across, up, and the new x, y and θ. Each move is listed ("Move 3: 0.04 m, turned 8.2°"), so the learner sees moves add up.

**Straight mode.** The rover drives `distance` metres on equal wheel commands with its right tyre larger by `wheelBias`, so it curves gently left while its counts say straight. Two violet ghosts: "distance error only" (the true heading, the counted distance: 0.6 cm behind after 2 m) and "heading error only" (the counted heading, the true distance: 8.6 cm to the side). Readouts give each ghost's gap. A second run of twice the distance shows the heading ghost's gap growing four times (34 cm at 4 m).

**Track mode.** `station-loop` with the built-in `follow-line` at 0.25 m/s. A violet tick on the tape marks where the count says the rover is (the counted distance, round the lap). Readouts: lap, "Count says … m", "Truly … m" (the distance along the tape to the point nearest the rover), "Off by … cm". The switch "Reset at the stripes" sets the count to a stripe's known distance whenever the middle line sensors cross it (S22). Without resets, Realistic 1 ends 62 cm behind after 20 laps; even the clean rover ends 25 cm behind, because it cuts the corners. With resets it stays within 2.5 cm.

**Reports and gates.** `moved`: any move in step mode. `tried-both`: a full lap with each setting of the switch. `ran`: one full run.

**Built on.** `localization.ts` `odometryStep` (straight and track), `ticksToDistance`; the step formula as above.

### W22. `BeliefBars`. Needed later (R3, 7.4)

**Purpose.** A belief over places that the learner updates by hand: sense, multiply, rescale, move, blur.

**Used in.** 7.4.

```ts
type BeliefBarsProps = {
  places?: number;                         // default 10, numbered from 0
  doorways?: number[];                     // default [1, 4, 5, 8]
  loop?: boolean;                          // the corridor joins up, so moving off place 9 lands on 0; default true
  sensorRight?: number;                    // how often the doorway sensor is right; default 0.9
  sensorSlider?: boolean;                  // a slider for sensorRight, 0.5 to 1
  trustSwitch?: boolean;                   // the switch "Trust the sensor completely" (sensorRight = 1)
  moveNoise?: { exact: number; short: number; long: number };  // default 0.8, 0.1, 0.1
  reading?: "doorway" | "wall";            // what Sense reads when there is no hidden robot
  robot?: { start: number; wrongAt?: number[] };  // play mode: a hidden robot whose readings feed Sense
  mode?: "manual" | "play";
  gate?: { type: "sensed" } | { type: "one-above"; value: number };
};
```

**Shows.** The corridor as a strip of places with the doorways drawn as gaps, and a violet bar above each place, its value to two decimals. Sense plays in two parts: Multiply (each bar times how likely the reading is there, with the total shown: 0.42 after one "doorway" from even bars) and Rescale (every bar divided by that total). Move shifts every bar one place along, with the spill to the places either side drawn as it happens. In play mode the readings come from the hidden robot, which is revealed (blue) when a bar passes the gate's value; `wrongAt` makes the sensor lie at those places. With the trust switch on, one wrong reading makes every bar 0, and the widget says "Every place is now impossible."

**Reports and gates.** `sensed`: one Sense. `one-above`: some bar above `value` (7.4: 0.5).

**Built on.** `localization.ts` `uniformBelief`, `senseUpdate` (given hit and miss chances of 0.9 and 0.1, not its defaults), `moveUpdate` (0.8, 0.1, 0.1, joined up), `normalise`.

### W23. `ParticleView`. Needed later (R3, 7.5)

**Purpose.** A particle filter that the learner steps through: move every guess, weigh each against the scan, resample.

**Used in.** 7.5 (step mode). The code labs of 7.5 and 7.6 draw their clouds the same way (api-requests.md A12).

```ts
type ParticleViewProps = {
  scene: SceneInput;                       // "particle-room"
  count?: number;                          // guesses, default 300
  spread?: number;                         // the score's spread, m; default 0.10
  beams?: number[];                        // scan readings scored; default every fourth of 36
  fresh?: number;                          // fresh guesses per round; default 0
  rover?: { x: number; y: number; theta: number };  // the hidden rover's start
  step?: number;                           // seconds the hidden rover wanders between rounds; default 0.25
  reveal?: number;                         // show the true rover once the cloud is this tight, m; default 0.10
  gate?: { type: "rounds"; count: number } | { type: "ran" };
};
```

**Shows.** The room, the guesses as small violet arrows spread over the open floor, and the buttons Move, Weigh and Resample, lit in turn, with Auto to repeat the three. Move: the hidden rover wanders for `step` seconds; every arrow moves by the same counts, each with its own wobble (0.01 m, 0.01 m and 0.02 rad, as 7.5's code), so the cloud fans out a little. Weigh: each arrow gets a dot whose area follows its weight; an inset, "What the scanner sees", draws the real scan as cyan rays. Resample: small dots fade out and big ones split into copies. Readouts: round, "Guesses spread over … m" (the radius round the cloud's middle that holds 90% of them), the best weight. When the spread falls below `reveal`, the true rover fades in under the cloud. The author picks `rover` so the cloud gathers within about five rounds (check when built).

**Reports and gates.** `rounds`: that many full rounds of move, weigh and resample.

**Built on.** `localization.ts` `createParticles`, `predict`, `weigh` (with 7.5's bell-shaped score), `resample` (its `inject` option for `fresh`), `estimate`.

### W24. `GridSearch`. Needed later (R3, 8.1)

**Purpose.** A grid you can search by hand: see a room become cells, check one cell at a time, and compare searches by how many cells they check.

**Used in.** 8.1 (map mode), 8.2 (step mode on the small room; the flat with "Take the newest cell first"; a replay), 8.3 (a replay; A* in step mode; greedy; diagonal steps), 8.4 (the inflate slider).

```ts
type GridSearchProps = {
  mode: "map" | "step" | "run";
  grid?: "scene" | string[];          // "scene": the scene's map (S25); or rows as strings, top row first, "#" blocked
  scene?: SceneInput;                 // "plan-flat"; drawn under the grid in map mode
  cellSizes?: number[];               // map mode: the switch; default [0.05, 0.10, 0.20]; other modes use 0.10
  start?: [number, number];           // (col, row); default the cell holding the scene's start
  goal?: [number, number];            // (col, row); default the cell holding the scene's first goal
  algorithm?: "bfs" | "astar" | "greedy";                     // default "bfs"
  switches?: ("newest-first" | "algorithm" | "diagonal")[];  // controls shown under the grid
  inflate?: number | { max: number }; // grow blocked cells by this many cells; { max } shows a slider from 0
  numbers?: "none" | "steps" | "steps+guess";  // what found cells show; default "steps" in step mode
  speed?: number;                     // cells checked per second in run mode; default 60
  gate?: { type: "tried-sizes" } | { type: "steps"; count: number } | { type: "ran" } | { type: "tried"; values: number[] };
};
```

**Modes.**

- `map`: the scene from above with the grid laid over it at the chosen size, blocked cells dark grey (S25's rule). Readouts: "26 × 22 = 572 cells, 80 blocked". For `plan-flat`: 5 cm, 52 × 44 = 2,288 cells, 280 blocked; 10 cm, 572 and 80; 20 cm, 13 × 11 = 143 and 28. Tapping a cell shows its (col, row) and the room position of its middle.
- `step`: Step checks one cell (takes one off the frontier); Play repeats. Found cells show `numbers`; the frontier is ringed in cyan; checked cells are pale violet, their order shown on request; when the goal is checked the route is drawn as a yellow line. Readouts: cells checked, cells on the frontier, route length.
- `run`: the search plays at `speed` with a counter climbing; at the end the route is drawn and the readouts give its length in steps and metres and the cells checked. Running again with a switch changed keeps the last route as a faint ghost.

**The rules, exactly as the course's code**, so its counts match the console's:

- Neighbours in the order right, up, left, down (`STEPS`). A cell is free if it is on the map and ".".
- Breadth-first: a queue; a cell is recorded (`came_from`) when first found. "Take the newest cell first" pops from the back instead, cells still recorded when first found. Flat, start (3, 2) to dock (22, 18): 35 steps, 469 checked; newest first, 209 steps, 298 checked. Small room, (0, 5) to (4, 3): 6 steps, 20 checked.
- A*: a heap of (steps + guess, guess, cell), compared in that order, so ties go to the smaller guess and then to the smaller (col, row). An entry is skipped when its cell has since been reached in fewer steps, and a neighbour is entered again only when reached in strictly fewer. The guess is across plus up. Flat to the dock: 35 steps, 206 checked; to (15, 20): 30 steps, 31 checked; small room: 6 and 11.
- Greedy: a heap of (guess, cell); a cell is recorded when first found and never entered again. Flat to the dock: 61 steps, 169 checked; to (15, 20): 30 and 31. Ties decide this: breaking them first come, first served gives 35 steps after 36 checks, so the heap must compare (guess, col, row).
- Diagonal steps (switch): eight neighbours, the four straight ones first, then right-up, left-up, left-down, right-down, each costing √2; a diagonal step is allowed only if both cells beside it are free, so it never cuts a corner. The guess becomes max(dx, dy) + (√2 − 1) × min(dx, dy). The flat's route to the dock: 3.21 m. Lengths are shown in metres.
- Inflate: a cell becomes blocked if any cell within `n` across and `n` up (a square) is blocked or off the map, as 8.4's code. `plan-flat`: 310, 151 and 22 free cells at 1, 2 and 3; A* routes of 43 and 47 steps, then "No route" (the bay is closed). Grown cells are light grey.
- Cells checked: the number taken off the frontier, the goal included. Entries A* skips are not counted.

**Learner does.** Switches the cell size, taps Step or Play, flips switches, drags the inflate slider.

**Reports and gates.** `tried-sizes`: every cell size shown at least once. `steps`: at least `count` Steps. `ran`: a run finished. `tried`: each listed inflate value tried.

**Built on.** `grid.ts`: `gridFromWorld` (rows flipped to top first, S25), `inflate` (it grows round; add a square option, or use 8.4's few lines), `createSearch` (add newest-first and the tie rules above, or write the searches here: each is about 20 lines). Tests pin every number above.

### W25. `ArmExplorer`. Needed later (R4, 9.1)

**Purpose.** The two-joint arm seen from the side, to pose by hand: set the angles and see where the hand goes, drag the hand and see the angles, paint every place it can reach, see a pose as a point in joint space, and read the joint speeds and efforts a motion asks for.

**Used in.** 9.1 (sliders; the workspace sweep), 9.2 (drag, with both answers; elbow down at table height), 9.3 (joint space with obstacles; a joint move, the lab's straight line, the swing over the top), 9.4 (stretch: joint speeds).

```ts
type ArmExplorerProps = {
  mode: "sliders" | "drag" | "stretch";
  scene?: SceneInput;                  // "arm-bench" (default) or "sorting-bench", with S27's options (start, pad, items, holding)
  elbow?: -1 | 1;                      // drag mode: which answer the arm takes; default -1 (elbow up on the right)
  showOther?: boolean;                 // drag mode: the other answer as a pale blue ghost, with a switch to flip
  workspace?: boolean;                 // a "Sweep" button that paints every wrist position the arm can reach
  jointSpace?: boolean;                // the joint-space square beside the side view
  obstacles?: boolean;                 // shade poses in the square where the arm, fingers or a held item would touch something
  play?: { from: [number, number]; to: [number, number]; elbowFrom?: -1 | 1; elbowTo?: -1 | 1; how: "joint" | "straight"; speed?: number };
  replay?: { lab: string };            // the last run of a CodeLab on the page, in both views
  stretch?: { y: number; from: number; to: number; speed: number };  // default { y: 0, from: 0.20, to: 0.349, speed: 0.10 }
  load?: number;                       // newtons in the fingers: effort bars for both joints against their limits
  pad?: [number, number];              // a yellow target
  readouts?: ("angles" | "hand" | "distance" | "speeds" | "efforts")[];
  gate?: { type: "moved" } | { type: "swept" } | { type: "dragged"; to: [number, number]; bothElbows?: boolean } | { type: "ran" };
};
```

**Views.**

- Side view: the bench (pedestal, table, items, bins), the arm blue, the gripper hanging level, the hand's path a thin blue line during a move. With "angles", each joint's angle is drawn at the joint in degrees.
- `sliders`: shoulder −20° to 200°, elbow −149° to 149°, in steps of 1°.
- `drag`: the hand follows the pointer, solved with the chapter's formulas (9.2) for `elbow`. Outside the workspace it stops at the reachable point nearest the pointer, and a readout says "Out of reach". A target the chosen answer can't use (past a limit, or the elbow under the table) shows that answer's ghost through the table and the readout "Shoulder past its limit".
- `workspace`: "Sweep" runs both joints through their ranges in about 3 s and paints the wrist positions where nothing touches the table: a ring from 0.105 m to 0.35 m round the shoulder, cut off above the table.
- `jointSpace`: a square with the shoulder angle across and the elbow angle up and a dot for the pose; dragging the dot poses the arm. With `obstacles`, poses that touch something are shaded grey, computed on a 2° grid when the widget loads (about 16,500 poses). A joint move draws a straight line in the square; a straight move, a curve.
- `stretch`: the hand moves straight out at height `y` at `speed`, exactly, with orange bars for the joint speeds the motion asks for and the 2 rad/s limit marked. Here the hand keeps up even past the limit: the widget shows what the motion asks of the joints; the code lab shows what the arm does (S27).
- `load`: two effort bars, the shoulder's W × x against 0.6 N·m and the elbow's against 0.5 N·m, red past a limit. Readouts only: the widget's arm does not sink.

**Numbers to test.** Hand at (90°, −90°): (0.20, 0.15); (60°, −60°): (0.275, 0.130); (−16.3°, 90°): (0.20, 0.15). (0.30, 0) solves to (36.3°, −62.7°); (0.25, −0.04) elbow down needs the shoulder at −61.2°. Inside of the ring 0.105 m. The tall-box joint move, (0.20, 0.15) to (0.20, −0.04): (90°, −90°) to (55.5°, −110.4°), bowing 2.2 cm right, touching the tall box at 0.11 s; the straight line's curve in the square bows up to 12° from the joint move's line. The swing from (0.23, 0.05) elbow −1 to (−0.12, 0.05) elbow 1: 2.06 s, the arm straight at 68° at 0.84 s, the hand up to 0.339 m. Stretch at 0.10 m/s: 0.20 m, shoulder 0.52 and elbow 0.72 rad/s; 0.30 m, 0.67 and 1.13; 0.34 m, 1.40 and 2.43; 0.349 m, 4.37 and 7.64; the elbow passes 2 rad/s at 0.335 m.

**Learner does.** Moves sliders, the hand or the dot; taps Sweep, Play and the elbow switch.

**Reports and gates.** `moved`: both sliders, or the dot, moved. `swept`. `dragged`: the hand within 1 cm of `to`, with both elbows if `bothElbows`. `ran`: a play, replay or stretch finished.

**Built on.** `arm.ts` (forward kinematics, limits, joint speed) and S27's side view and contact rules.

### W26. `GripLab`. Needed later (R4, 9.5)

**Purpose.** Two fingertips on an item, seen from the side, to find out what holds: whether friction can carry the weight, and whether each finger's push lies inside the friction cone where it touches.

**Used in.** 9.5 (a box with squeeze and μ; the lying bottle at several heights; μ raised to 1.0).

```ts
type GripLabProps = {
  item: "box" | "can" | "bottle";                     // S27's items: box 3 cm square, can standing 3 × 4 cm, bottle lying, 4 cm across
  squeeze?: number | { min: number; max: number };    // N per finger; default 5; a range shows a slider
  mu?: number | { min: number; max: number };         // default the item's own (box 0.5, can 0.4, bottle 0.3)
  weight?: number;                                    // N; default the item's own (0.5, 1, 2)
  height?: number | { min: number; max: number };     // grasp height above the table, m; default 0.01
  readouts?: ("weight" | "carry" | "tilt" | "cone")[];
  gate?: { type: "lifted"; outcomes?: ("held" | "slid" | "squirted")[]; heights?: number };
};
```

**Shows.** The item on the table and the two fingers closing on it at the grasp height. Each finger's push is an orange arrow, straight across; at each contact a grey friction cone, half-angle tan⁻¹ μ, sits on the line square to the surface there, turning green when the push lies inside it and red when it does not. Readouts: the weight; "friction can carry" 2 × μ × squeeze; the tilt of the surface under each fingertip; the cone's half-angle.

**Lift.** "Lift" runs S28 and plays the result: "Held" (the item rises with the fingers), "Slid out" (friction can't carry the weight; the item stays on the table) or "Squirted out" (the push is outside the cone; the item pops out of the fingers and, if round, rolls off the table). Numbers to test: the bottle at 1 cm with μ = 0.3: tilt 30°, cone 16.7°, squirted; held from 1.43 cm to 2.57 cm; at 2 cm with a squeeze under 3.33 N, slid out; μ = 1.0 at 1 cm: held. The box slides out below a squeeze of 0.5 N.

**Learner does.** Moves the sliders and taps Lift.

**Reports and gates.** `lifted`: at least one lift with each listed outcome, and at `heights` different grasp heights if given.

**Built on.** S28.

### W27. `TeachRecorder`. Needed later (R4, 10.2); prototype early

**Purpose.** Teach a small network to steer by driving: record examples, train it in the page, test it from many starts, take over when it gets into trouble, keep versions, report. The centre of chapter 10's imitation lessons.

**Used in.** 10.2 (drive, train, test), 10.3 (a failed run replayed against the learner's own driving, more laps, takeovers, a lap the other way, versions), 10.5 (tests in varied worlds), 10.6 (the project: `corridor-l`, 50 starts in 50 varied worlds, the report).

```ts
type TeachTest = {
  label: string;
  scene?: string;                 // e.g. "corridor-loop-clockwise"; default the recorder's scene
  starts?: number;                // absent: one run from the scene's start; otherwise a set of starts shown as tiles
  seed?: number;                  // the starts' seed (S30)
  seeds?: [number, number];       // with bothWays: seeds for the anticlockwise and clockwise halves
  bothWays?: boolean;             // half the starts on the "-clockwise" world
  off?: number;                   // metres to either side of the route's middle (0.06)
  turn?: number;                  // degrees off the route's direction (30)
  varied?: number | [number, number]; // start i runs in varied world varied + i (S32); a pair for the two halves
};
type TeachRecorderProps = {
  id: string;                     // storage: setpoint:teach:<id>
  scene: "corridor-loop" | "corridor-l" | SceneInput;
  from?: string;                  // open with another recorder's examples, network and versions (10.3 from 10.2)
  modes?: ("drive" | "train" | "test" | "takeover" | "report")[]; // default all but "report"
  laps?: number;                  // laps asked for in drive mode (3)
  sample?: boolean;               // offer "Use the sample driving" (default true)
  tests?: TeachTest[];
  practice?: { starts: number; seed: number };            // takeover mode's starts, clean world
  project?: { test: TeachTest; atLeast: number; orMore: number }; // 10.6: { atLeast: 45, orMore: 8 }
  replay?: { test: string; run: "first-failure" | number; speed?: number }; // 10.3 step 1
  gate?: "recorded" | "trained" | "tested" | "watched" | "reported";
};
```

**Drive mode.** The world from above, the rover at a fixed 0.25 m/s, steering only, at up to 3 rad/s: arrow keys or A and D on a keyboard; on a phone, a slider under the stage that springs back to straight when let go. While the learner steers, an example is written every 0.05 s: the five readings the network sees (S30) and the turn being commanded. Readouts: laps, examples, nearest wall so far (cm). A touch sets the rover back 0.3 m along the route, in the middle and facing along it, drops the examples from the second before, and says "Touched: set back, and the second before it left out." "Use the sample driving" hands the wheel to the sample driver (S30) for the same laps, recorded the same way. The learner's trail is green. A drive on the `-clockwise` world adds laps the other way round.

**Train mode.** A Train button; a plot of the average squared miss, in (rad/s)², falling over the 300 passes as it trains; then "Trained on 1,166 examples in 0.6 s", with the time this machine took. Training is S30. Each training makes a version.

**Test mode.** Each test button runs the current version. Without `starts`: one run from the scene's start, drawn in blue, with a lap time or "Touched a wall at 3.8 s". With `starts`: tiles in W7's look, a tick or a cross on each and "21 of 30 got round" above; pressing a tile plays its run. A run gets round if the rover goes once round the loop, back past where it started, without touching a wall, within 40 s. Starts are S30's.

**Takeover mode.** The practice starts, one after another: the network drives; the moment the learner steers, the wheel is theirs, the trail turns orange and examples are recorded; 0.3 s after they let go the network takes over again. "Use the sample driver" takes over by itself whenever the rover is nearer a wall than 5 cm or turned more than 35° from the route's direction, for 1.5 s each time. Readouts: takeovers, examples added.

**Replay against your driving (10.3).** One run of a test, played at `speed` (0.5), with a lane under it: the nearest wall against time, and a grey band from the learner's own 5th percentile of nearest-wall distances upward (6.3 cm for the sample driver), labelled "Where your driving was, 19 times in 20". Gate `watched` once it has played to the end.

**Versions.** Every training is kept with what it learned from ("3 laps", "3 laps + 6 takeovers", "3 laps + 1 lap clockwise") and its latest result on each test; the Versions list makes any one current again. Stored under `setpoint:teach:<id>` with the examples (at most about 5,000 examples of six numbers, well under 200 kB).

**Report mode (10.6).** The first version tested on the project test and its count; the version chosen for the report and its count; one failed run of the first version (a replay link, C11) with the learner's words on it (at least 15 words, in the same text box as `ExplainMoment`, W20); what was added between the two. It checks `atLeast` or `orMore` (the first count plus `orMore`, if that is less than `atLeast`) and says what is missing: "Your first network got 33 of 50, so 41 passes. This one got 39." A passing report is stored as a passed lab, so the project counts on the course map.

**Phone.** The slider steers on a phone; the sample driver is offered everywhere and is the easier way on a small screen. Up to 30 tiles fit a screen, so 50 scroll.

**Reports and gates.** `recorded` (the asked laps, by either route), `trained`, `tested` (every test button pressed at least once), `watched`, `reported` (a report that passes).

**Built on.** S30 (trainer, sample driver, starts), S32 (varied worlds), W7's tiles, the recorder strip (C5), `ExplainMoment`'s text box (W20), replay links (C11).

**Numbers to test** (the plan's model, sample driver at three seeds). Three laps: 1,166 or 1,167 examples, nearest wall 4.4 to 4.9 cm, 5th percentile 6.3 to 6.4 cm, median 9.6 to 9.7 cm. The network laps from the start in 19.1 to 19.6 s; clockwise it touches in the first corner at 3.75 to 3.9 s; 30 starts (seed 2024): 21, 24, 25. Six laps: 23, 23, 27. Three laps and takeovers from 10 practice starts (4 to 8 takeovers, 120 to 240 examples): 29, 27, 30. Three laps and one clockwise lap (389 to 391 examples): 28, 29, 30, and clockwise laps of 18.4 to 19.4 s. All of it: 30, 30, 30. The first 20 starts, clean against varied worlds 5000 to 5019: three-lap network 14 to 17 against 2 to 10; all of it, 20 against 18 to 20. `corridor-l`, 50 starts in varied worlds (seeds 4100 and 4200, worlds 5000 and 6000): three laps one way, 39, 44, 45; with a lap the other way, 47 to 49; with takeovers from 20 practice starts as well (43 to 74 takeovers), 50, 42, 48. If the built numbers differ, the lessons quote the built ones. What must hold for the lessons to work: the three-lap network fails the clockwise test; six laps change the 30-start count by a few at most; recovery data brings it to 28 or more of 30; varied worlds cost the three-lap network at least a third of its clean count and the recovered one at most two starts; on `corridor-l` the three-lap network fails at least 4 of the 50.

### W28. `RewardLab`. Needed later (R4, 10.4)

**Purpose.** Write a reward in Python and watch a search use it: the course's reinforcement learning lab, and lesson 10.4's lab.

**Used in.** 10.4.

```ts
type RewardLabProps = {
  id: string;                     // stored as a code lab's result is, so the lab counts as passed
  scene?: "test-loop";            // the plain rover on 5.4's loop
  starter: string;                // the editor holds only reward(s)
  solution: string;               // opens after three failed searches, as a code lab's does
  hints?: string[];               // staged, as C1
  search?: {                      // S31's defaults
    pop?: number; keep?: number; rounds?: number; seed?: number;
    ranges?: { kp: [number, number]; kd: [number, number]; speed: [number, number] };
    start?: { kp: number; kd: number; speed: number };
  };
  runTime?: number;               // seconds per run (20)
  pass?: { laps: number; maxLapTime: number; drive: number }; // { laps: 2, maxLapTime: 13, drive: 30 }
};
```

**What the learner sees.** The code lab's editor holding `reward(s)` (with C6's messages), a Search button, a plot of each round's scores (20 dots a round, the best so far as a line), then the best settings driving the test loop for `pass.drive` seconds with readouts kp, kd, speed, score, distance along the tape and laps, and the verdict: "Stood still on the tape: speed 0.01 m/s, score 1,000." or "Passed: two laps, 10.3 s and 10.2 s." Every search is listed under the lab with the first line of its reward's body and what its best run did ("stood still", "crawled at 0.13 m/s", "laps of 10.3 s").

**Fields of `s`.** `s.on_line` (the bar's middle within 2 cm of the tape's middle), `s.speed` (m/s, measured over the last 0.02 s), `s.turn` (rad/s, the follower's command), `s.progress` (metres along the tape since the last call, negative if backwards), `s.error` (`line_error()`). Read-only. A misspelt field: "s has no field "sped". Its fields are on_line, speed, turn, progress and error." A reward that doesn't return a number: "reward(s) returned None. It has to return a number every time: is a `return` missing on one path?" An error inside `reward` stops the search at the first call, with the line marked.

**Pass.** The best settings of the last search, driven again for `pass.drive` seconds, judged by C8's `laps` (`count`, `maxLapTime`) and `stays-on-line`.

**Phone.** The editor is read-only with the blank offered as choices (C14), `return s.progress` among them; the search and its plot run as on a laptop.

**Built on.** S31, the code lab's editor and worker, C8's lap checks, `tracks.ts`.

**Numbers to test** (the plan's model, search seeds 1 and 2). Starter reward: best speed 0.00 to 0.02 m/s, score 1,000. With the 0.1 m/s floor: 0.12 to 0.14 m/s, 2.45 to 2.75 m in 20 s. `return s.progress`: 0.42 to 0.50 m/s, laps of 10.3 to 11.2 s. `return -abs(s.error)`: stands still. `return s.speed`: laps, like progress, because a run ends 0.5 s after the tape is lost. A search should take under 5 s on a phone: hand each run's 1,000 states to Python as one list and add up the rewards there, instead of calling Python from JavaScript 1,000 times a run.

## 4b. Shared widgets for chapters 7 to 11

All of chapters 7 to 11's shared widgets are now specified in section 4: `OdometryView`, `BeliefBars`, `ParticleView`, `GridSearch`, `ArmExplorer` and `GripLab` are W21 to W26, `TeachRecorder` is W27 and `RewardLab` is W28. The `FleetReport` of the earlier sketch is `BatchRunner`'s `report` (W7) with project `buildings` (C9), not a widget of its own. Chapter 10's `SteerAtSpots` and chapter 11's `StopButton` are lesson-local (section 7).

## 5. Simulator features

One paragraph each: what to add or confirm, the numbers, and who depends on it.

### S1. Motor braking and the new default lag. Must-have (R1)

Give `RoverParams` a second time constant, `brakeTau`. Rules per wheel, each step: if the command has the opposite sign to the wheel's speed, brake toward zero with `brakeTau` (not toward the command), and once the speed is below 1 mm/s treat the wheel as at rest; if the command has the same sign and a smaller size, slow toward it with `brakeTau`; otherwise (speeding up, including from rest) move toward the command with `motorTau`. Braking toward the new command instead of toward zero makes a wheel that was creeping backwards leap forward, and a spin followed by a straight drive then veers. Change the defaults to `motorTau: 0.03` and `brakeTau: 0.01` (from a single 0.08). Why: hobby motor drivers (TB6612FNG, DRV8833) short-brake when told to stop, so real small rovers stop within a centimetre; and with a single 0.08 s lag, turns stopped by encoder counts overshoot by 8° to 17°, which breaks 3.4 and 3.5. Numbers that depend on this: 1.4's program A (`robot.wheels(0.5, 0.5)`, `sleep(2)`) stops at 0.495 m empty; 1.5's loop stops at about 0.29 m; a timed spin at `robot.wheels(-0.5, 0.5)` for 0.44 s turns about 86° rather than 90° (3.2 uses this). The hardware has no setting for this; it is how the simulated motors behave.

### S2. Payload preset. Must-have (R1)

`payload: true` on a scene or widget puts the package on the rover: each wheel loses 0.04 m/s in the direction it is turning (the bench motor's 0.485 V load), `motorTau` becomes 0.10 s and `brakeTau` 0.02 s, and the rover glyph shows a box. A wheel commanded slower than 0.04 m/s does not turn. Results the chapters quote: program A stops at 0.40 m loaded against 0.50 m empty (10 cm short); half-speed cruise is 0.21 m/s instead of 0.25 m/s; full speed is 0.46 m/s. Used in 1.5, 2.1, and the loaded-rover steps of chapters 4 and 5.

**`cargo` (5.7, 5.8).** The rover carrying a full crate: the same 0.04 m/s loss per wheel, `motorTau` 0.30 s and `brakeTau` 0.10 s, and the glyph shows a crate. It can be written today as `rover: { load: 0.04, motorTau: 0.3, brakeTau: 0.1, payload: true }`; the request is the name `rover: "cargo"` and the crate glyph. Results the chapter quotes (test loop, 0.5 m/s): the 5.4 P follower with gain 3 weaves through about 20° on the straights and laps in 13.5 and 14.3 s (10.3 s empty); gain 2 leaves the line on the third curve; PD with kp 3 and kd 0.4 laps in 11.7 and 11.4 s.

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

`noise.gyro` and `noise.gyroDrift`. Chapter 5 uses the gyro without drift; drift is 7.2's subject.

**Knock (5.3).** A scene or variant may carry `knock: { t: number; angle: number }`: at time `t` the rover's heading jumps by `angle` (radians, positive to the left), as if shoved, without moving its centre, and the gyro reads the change. 5.3's twist uses `{ t: 4, angle: 0.35 }`: with heading hold at a gain of 5 the rover turns back to its old heading and ends about 2.5 cm to the side of its old path.

### S14. Coverage, stuck, and floor that ends. Must-have (R2)

A 5 cm grid over the floor. Reachable cells: those whose centre the rover's centre could reach, found by flood fill from the start over the obstacles grown by the body radius (0.09 m). A reachable cell is covered once its centre has been inside the rover's body disc. Coverage = covered ÷ reachable. The viewport tints covered cells pale green and shows "Covered: 63%". Check: `{ type: "coverage"; min: number; by?: number }` (fraction, seconds), and `{ type: "never-stuck"; window: number; minMove: number }` (the rover's centre moves at least `minMove` metres in every `window`-second span; 6.3 and 6.5 use 20 s and 0.05 m).

**Drops (6.5).** A rover scene may list `drops: { x: number; y: number; w: number; h: number }[]`: rectangles of floor that end, such as the top of a staircase. Drawn as a dark hatched area with a step edge on the floor side, labelled "Stairs". Line sensors over a drop read 0, as a real downward-facing sensor reads no reflection; the range sensor and the scanner do not see a drop and read past it to whatever lies beyond. When the rover's centre crosses into a drop the run ends, the stage's strip shows "Fell down the stairs at 30.6 s", and the check `{ type: "no-falls" }` fails. Drops are not reachable floor. The flight recorder keeps the last frames, so the fall can be replayed (6.5's `ClipQuiz`).

### S15. Laps and leaving the line. Must-have (R2)

A track world has a `startLine` (two points) and, for the race, a `par` (C8). A lap counts when the rover's centre crosses the start line in the track's direction after passing the far half of the track. Leaving the line is judged from the simulator's truth: the midpoint of the line-sensor bar (7.75 cm ahead of the wheel axle) is more than 6 cm from the tape's centre line. An earlier draft used "both outer sensors brighter than 0.5", but with 4 cm tape and the outer sensors 3 cm either side, both read bright when the rover is perfectly centred, so that rule would fail a perfect run. Feeds C8.

### S16. World generators. Must-have (R2)

`trackWorld(seed, { length: [5, 8], minRadius: 0.25, tape: 0.04 })`: a closed, smooth, non-crossing tape loop with both left and right turns, in a room up to 2.8 × 2.2 m with 0.3 m clear around the tape. Any two parts of the tape more than 0.8 m apart along it are at least 0.25 m apart on the floor, so the sensors never see two tapes at once. A plain oval that fits is only about 6.7 m long, so longer tracks need bays and bends (`race-b` is an example). Each track has a start pose on its straightest part, a start line, a random direction, and its `par` (C8), computed when the track is generated. 5.8 draws three seeds each time the learner presses Race (from a pool of checked seeds, so no track is unlapable); the replay link records them (5.8). `vacuumRoom(seed)` (6.5), remade small after the room-size decision: a walled room W × H, W from 2.4 to 3.0 m and H from 2.0 to 2.4 m in 0.2 m steps. One box 0.6 to 1.0 m long and 0.25 to 0.4 m deep, parallel to a wall and 0.3 m from it, so the gap behind it is floor the rover fits into; 0 or 1 more box (sides 0.3 to 0.6 m) at least 0.5 m from the walls; 1 or 2 stools (four legs of radius 0.02 m at the corners of a 0.19 m square, so the 0.15 m gaps between legs are narrower than the 0.18 m rover, and the range cone can pass between them); furniture at least 0.3 m apart. One drop (S14), the top of the stairs, along a wall: 0.6 to 0.9 m long and 0.3 m deep, at least 0.35 m from any furniture and 0.6 m from the start. The start is also the dock: (−W/2 + 0.35, −H/2 + 0.35), heading 0.5 rad. A room is kept only if at least 97% of its free floor can be reached from the start. The earlier "corner trap" (a nook 0.25 m wide) was dropped: a round rover can turn on the spot anywhere it fits, so in our model no nook trapped it; the stools and the gap behind the box make the traps instead. The pool holds seeds on which the reference solution passes (run headless, S18). In our model of 60 such rooms the reference passed 59, never fell, and covered 80% at a median of 327 s (slowest 527 s). Both generators are seeded and checked solvable, as `randomRoom` already is.

### S17. Wheels that spin against a wall. Exists (R2)

Encoders keep counting while the rover is pressed against something. 6.3 depends on this: wedged between stool legs, the wheels turn at 0.4 m/s and the rover does not move, so the encoders cannot tell it that it is stuck; its detectors are the bumper and a timeout on progress, and a recall question asks why the encoders report 12 m in 30 s. Keep it.

### S18. Running Python many times. Must-have (R1 labs, R2 projects)

The code lab worker runs a program once per variant without drawing (C3, C9). Budget: a lab's variants within about 10 s; projects with a progress line. Each variant gets its own seed for noise and for Python's `random`.

### S19. Determinism and versioning. Must-have (R1)

The same code, scene, variant and seed give the same run on every machine. A simulator version string goes into every replay link (C11) and every recording.

### S20. Command delay. Nice to have

`commandDelay` (s): wheel commands take effect after this delay. Useful to show why high gains oscillate on slow hardware. No lesson depends on it.

### S21 to S33. Chapters 7 to 11

S21 to S33 are firm now that chapters 7 to 11 are written. S29 to S33's numbers come from the plan's models or are targets, to be measured on the built features.

- **S21 Odometry reference** (7.1): `localization.ts` `odometryStep` exists; `OdometryView` (W21) and the tests for the estimate check (C19) use it.
- **S22 Stripes on a taped loop** (7.2): `station-loop`'s four cross stripes (section 6). The line sensors see a stripe as all four dark at once; `OdometryView`'s track mode resets its count there. No Python reads them, so `task.marks` is dropped.
- **S23** (dropped): 7.4's corridor is drawn by `BeliefBars` (W22), so no world is needed, and `task.doors` is dropped.
- **S24 Random starts, picking the rover up, and scans from any pose** (7.5, 7.6):
  - `start: "random"`: the rover starts at a pose drawn from the run's seed, anywhere on open floor with its centre at least 0.15 m from walls and objects, facing anywhere. The same seed gives the same start.
  - `pickup: { at: number }`: at that time the rover is lifted and set down at another such pose. The encoders do not count the move; `robot.heading()` jumps by the change of heading, as a real gyro would feel the turn. A "Picked up" mark on the recorder strip and a short fade on the stage show when.
  - `task.scan_at(pose)` and `task.random_pose()` (api-requests.md A8): a noise-free scan from any pose on the known map, and a free pose drawn as `start: "random"` draws one, from a generator seeded per run.
  - Speed: 7.6's reference calls `task.scan_at` 500 times per filter update, 4 updates a second: 120,000 calls in a 60 s run. 7.5's tiles run 30 programs of 300 guesses. Compute it in JavaScript; a table of ranges per room at 1 cm and 1° is accurate enough for a 0.10 m spread. Aim for a 60 s run of 7.6's reference in under 5 s.
- **S25 Grid maps from worlds** (8.1 to 8.5): `task.map` is `grid.ts` `gridFromWorld` at 0.10 m, as a list of strings with the top row first (grid.ts counts rows from the bottom), "#" blocked and "." free, with `task.cell` and `task.top_left` (api-requests.md A8). A cell is blocked when an obstacle overlaps it by more than a touch: `plan-flat`'s bookshelf ends at y = 0.50, on a cell edge, and the row above it stays free. Walls are the map's edge, not cells. `plan-flat` at 0.10 m: 26 × 22 cells, 80 blocked; `GridSearch`'s other sizes are in W24.
- **S26 An obstacle that appears** (8.5): `appear: { at: number; x: number; y: number; w: number; h: number }` (or a list of them) puts a box of that size, centred at (x, y), on the floor at time `at`: it drops in over 0.3 s, is solid from `at`, and the range sensor, scanner and bumper all meet it. It is not in `task.map`. 8.5's boxes are 0.20 × 0.20 m at 3 s. The searches and the square inflate the chapter's numbers rely on are in W24; `grid.ts`'s `purePursuit` is not used (8.5's follower is the learner's).
- **S27 The side-view arm** (9.1 to 9.6; 11.2 reuses it). The arm in an upright plane, seen from the side. The built top-down scenes (`reach-targets`, `pick-and-place`, links [0.3, 0.25]) stay as they are; chapter 9 uses only these.
  - Geometry: links [0.15, 0.20]; the shoulder at (0, 0) on a pedestal 0.06 m wide and 0.10 m tall; the table top at y = −0.10, from x = −0.45 to 0.45. Limits as built: shoulder −0.35 to π + 0.35 rad, elbow ±2.6 rad. Start (π/2, 0), straight up, unless the scene's `start` says otherwise.
  - Motion: each joint turns at up to 2 rad/s. When a commanded move needs one joint to turn further than the other, both are scaled to arrive together, so a joint move is a straight line in joint space, and a stream of small `set_joints` steps (9.3's `move_straight`) keeps the hand on its line when a joint reaches its speed limit, falling behind instead of off it. A target past a limit stops that joint at the limit, and the console says so once per run: "The shoulder can turn from −20° to 200°; it stopped at 200°."
  - The gripper hangs straight down from the wrist (self-levelling; no joint of its own). Two fingers 8 mm thick reach from 1 cm to 5.5 cm below the wrist, with rounded tips that meet at the grasp point, 5 cm below the wrist; open, 5 cm between them; the palm is 1 cm below the wrist. `arm.grip(True)` closes them over 0.2 s, squeezing 5 N each; `arm.grip(False)` opens them over 0.2 s. `arm.tip()` stays the wrist.
  - Items, standing on the table: `box` (3 × 3 cm, 0.5 N, μ 0.5), `can` (standing, 3 cm wide and 4 cm tall, 1 N, μ 0.4), `bottle` (lying, a circle 4 cm across, 2 N, μ 0.3), `package` (a 4 cm box, 2 N, μ 0.5) and `tall box` (4 cm wide, 12 cm tall, fixed: an obstacle, never picked up); colours red, blue and yellow. A held item hangs from the grasp point at the height it was gripped. Let go, an item falls straight down: over a bin's opening it drops through and counts for that bin; onto the table or the pad it lands and stays, and counts as dropped; onto a lip or another item, it lands on the table beside it.
  - Contacts: the links (capsules 2.4 cm and 2 cm thick), the fingers and a held item, against the table, the lips, fixed items and items not held. A move that would make them overlap stops where they touch, as the rover stops at a wall, and moves away are allowed. Each new contact counts against `no-collisions`, and the console names it: "The arm touched the tall box." The pedestal is part of the arm and never counts; nor does an item resting on the table while it is gripped or let go.
  - Effort: the links weigh nothing. A held weight W hanging x across from the shoulder needs W × x at the shoulder, and W × its distance across from the elbow at the elbow. Limits: shoulder 0.6 N·m, elbow 0.5 N·m. A joint asked for more gives way: it turns the way the load pulls at 1 rad/s, ignoring its command, until the load is within its limit again or the item rests on something, and the console says once: "The shoulder gave way: holding 2 N 0.30 m out needs more than its 0.6 N·m." 9.4's run (2 N, the hand from (0.20, 0.05) to (0.34, 0.05) at 0.10 m/s): the limit at 1.0 s, 0.30 m out; the package on the table at about 1.7 s, 0.34 m out.
  - Scene options on `arm-bench`: `start: [q1, q2]`; `pad: [x, y]`, a yellow target that `tip-at` can name as "pad"; `items: { kind, colour?, x }[]`; `holding: kind`, which starts the scene with that item in the fingers, gripped 1 cm above its bottom (9.4's package).
  - `sorting-bench`: the three bins (section 6) and `feed: { seed: number; count?: number; bottle?: number }`. `count` items (default 10), each a box or a can of a random colour, its middle at a random x from 0.20 m to 0.26 m, all drawn from the seed; with `bottle: n`, the n-th item (counting from 1) is a blue bottle lying on its side at x = 0.24 m instead. The first item is on the pad at the start; each next one appears 1 s after the last has landed somewhere and the pad is clear. Results for checks: `sim.sorted` (items in the bin of their colour), `sim.wrong` (in another bin) and `sim.dropped` (anywhere else, off the table included).
  - Numbers to test: the chapter's shared setup; the tall-box joint move first touches at 0.11 s with the wrist at (0.221, 0.078); 9.5's picks take 3.6 to 3.8 s with the fingertips 5 mm above the table; 9.6's reference sorts ten of ten in 62.4 s, 61.0 s and 61.3 s for feeds 1 to 3, and nine of ten with the bottle, in 57.6 s.
- **S28 Grasp model** (9.5, 9.6). Two point contacts at the fingertips, in the plane.
  - When the fingers finish closing, the item between them is gripped if the grasp point is inside its outline, above its bottom and at least 5 mm below its top; otherwise they close on nothing, and `arm.holding()` is `None`.
  - The tilt at each contact is the angle between the line square to the surface there and the horizontal: 0 for boxes, standing cans and the tall box (upright sides); for the lying bottle, asin(|h − r| ÷ r), where h is the grasp height above the table and r = 0.02 m.
  - Squirt: if the tilt is more than tan⁻¹ μ, the item squirts out as the fingers close, upward if gripped below its middle and downward if above; a round item then rolls away from the arm and off the end of the table (dropped, S27). The bottle at 1 cm: 30° against 16.7°.
  - Slide: if 2 × μ × squeeze is less than the weight, the item stays on the table as the fingers rise, or slides out of them if already lifted.
  - Otherwise held: it moves with the gripper until `arm.grip(False)`. No dynamics: lifting, swinging and stopping never shake an item loose.
  - `arm.holding()` names the item, colour then kind ("red box"), from the moment it is gripped until it is let go, squirts or slides out.
- **S29 The arm on the rover, and docking** (11.1, 11.2). `rover: "arm"`: chapter 8's rover (scanner, range sensor, encoders, gyro) with S27's arm on it, the shoulder over the rover's middle, the arm's plane across the rover: x outward to the rover's right, y up. Everything in S27 and S28 holds: links, limits, joint speeds, gripper, grasp, contacts and effort.
  - Stations: a scene lists `stations: { shelf: { dock: [x, y, theta], ... }, table: { dock: [x, y, theta], ... } }`, and `task.stations` (api-requests.md A8) gives the dock poses. Seen from the arm, a station is a surface on the rover's right when it is docked: its front edge 0.175 m across from the shoulder, the surface 0.10 m below the shoulder (y = −0.10, chapter 9's table height), 0.25 m deep. The shelf holds the package (S27's `package`: a 4 cm box, 2 N, μ 0.5, named "package", no colour) with its middle 0.21 m across when the rover is docked exactly. From above, the dock spot is 0.21 m from the package's middle.
  - Docked: the rover's middle within 0.05 m of the dock spot and its heading within 0.1 rad of theta. While docked, the side view puts the station where it really is across the rover, measured out from the shoulder; how far along the rover the package sits (up to about 7 cm either side of the arm's plane when docked: 5 cm of position, and 2 cm from 0.1 rad of heading at 0.21 m) is ignored (the side view is a slice, and the gripper's pads are drawn long enough to cover it).
  - Arm calls when not docked raise "The arm can only reach a station when the rover is docked at it." Moving the arm to straight up, (π/2, 0) within 0.05 rad, is allowed anywhere.
  - The interlock: while the arm is more than 0.05 rad from straight up, `robot.drive` and `robot.wheels` do nothing, and the console says once "The arm is out: move it back to straight up, [1.571, 0], before driving." Driving, the arm is straight up over the rover, so collisions are the body's alone.
  - `arm.look()` at a docked station (A13): what stands on its surface within reach, `(None, "package", x)` with x the package's middle across from the shoulder, or `None`.
  - Delivery: an item let go over the table's surface lands on it, its middle deciding as in S27; over the gap between rover and station it falls to the floor and counts as dropped. Results: `sim.delivered` (the package resting on the drop table, the fingers open) and `sim.delivered_at` (s); the check is `expr` `sim.delivered`.
  - The inset: a side-view panel, about a third of the stage's width (under the stage on a phone), with the arm, and when docked the station's edge, surface and what stands on it; when not docked, the arm alone and "Not docked: 0.42 m to the shelf's dock".
  - Numbers to test (targets): docked at the practice flat's shelf, 9.5's `pick(0.21, -0.10)` holds the package in about 3.7 s; `place(0.25, -0.10)` at the table lets go 3 cm up and the package lands on it; the joint move from the pick's end to straight up takes about 1 s; 11.2's reference delivers in about 36 s; 11.1's `first-delivery` delivers in the practice flat in about 45 s.
- **S30 The imitation trainer, the sample driver and starts along a route** (10.2, 10.3, 10.5, 10.6; W27).
  - Network: 5 inputs, 16 hidden units (tanh), 1 output (linear): 113 knobs. Inputs: `scan[27]`, `scan[32]`, `scan[0]`, `scan[4]` and `scan[9]` (right, 40° right, ahead, 40° left, left), each capped at 1.0 m and scaled to (r − 0.6) ÷ 0.4. Output: the turn rate in rad/s, clipped to ±3. The speed is fixed at 0.25 m/s, and the network decides 20 times a second.
  - Training: squared error against the recorded turns; Adam, learning rate 0.005, batches of 32, 300 passes, the examples shuffled each pass by a seeded generator, the starting knobs from a fixed seed, so the same examples give the same network in one browser. JavaScript with typed arrays: under 3 s on a phone for 5,000 examples (450,000 example-updates for 1,500).
  - The sample driver: a modelled person who sees where the rover was 0.25 s ago and steers by it. Its turn is the route's bend taken 0.08 m further on (plus the distance it covers while reacting), times the speed, plus 10 rad/s per metre the rover is off the route's middle line and 2.5 rad/s per radian its heading is off the route's, both steering back, plus a slow random wobble (standard deviation 0.15 rad/s, changing over about 0.4 s), clipped to ±3 rad/s, from a fixed seed per lesson. 10.6's corridor takes it as near as 2.3 to 2.8 cm from a wall.
  - Starts along a route: from a seed, a place drawn evenly along the route's middle line, then moved up to `off` to either side and turned up to `turn` from the route's direction (both drawn evenly). `corridor-loop` and `corridor-l` carry their route (section 6).
  - Nearest wall: the distance from the rover's outline (radius 0.09 m) to the nearest wall or block, for W27's readouts, band and takeover rule.
- **S31 The settings search** (10.4; W28). The cross-entropy method over three settings of the PD follower `turn = kp × error + kd × (error − last error) ÷ 0.02` at a constant speed, the plain rover on `test-loop`. Each round draws 20 settings from a normal distribution around the current guess (first guess kp 5, kd 0.5, speed 0.25; spreads 3, 0.3 and 0.15), clipped to kp 0 to 10, kd 0 to 1, speed 0 to 0.5 m/s; runs each for 20 s, ending early once the bar has been more than 6 cm from the tape for 0.5 s; scores it as the sum of `reward(s)` every 0.02 s; keeps the best 5; moves the guess to their average and each spread to theirs, never below 2% of its range. 10 rounds, 200 runs, from a fixed seed: the same reward gives the same search in one browser. The best run of all rounds is the result.
- **S32 Varied worlds** (10.5, 10.6). From a world's seed: every wall and block edge moved by up to ±2 cm; scanner noise 0.02 m instead of 0.01; 3 readings in 100 lost (read as the 2 m maximum, so 1 m to the network); every reading scaled by one factor from 0.97 to 1.03; wheel slip 0.02 (S8's `wheelSlip`); a motor lag from 0.03 to 0.10 s; and in half the worlds the readings reach the network one decision (0.05 s) late. Friction and mass, in the earlier sketch, are left out: at a fixed speed on a level floor they change little.
- **S33 The building generator** (11.1, 11.2). `building(seed)`, scenes `building-<seed>`, at table-top scale (section 6's room-size decision):
  - Outer walls 2.6 to 3.4 m by 2.0 to 2.6 m, in steps of 0.10 m so the map's cells line up. Two to four rooms, divided by internal walls 0.06 m thick on cell edges, each wall with one doorway 0.40 to 0.50 m wide; every room reachable.
  - Furniture of `lost-flat`'s kinds (a cabinet, a table on four legs, a pillar, a box), none to two pieces a room, kept 0.30 m from each other, from the stations and from doorways, so the rover fits between any two pieces.
  - The shelf station: a bookshelf 0.25 m deep and 0.6 to 1.0 m long against a wall, the package on its bottom shelf, its dock 0.21 m from the package's middle with the shelf on the rover's right. The drop table: 0.25 m deep and 0.40 m long against a wall in another room, its dock 0.21 m from its middle, the table on the rover's right. Both dock spots at least 0.15 m from anything but their own station.
  - The start, `task.start`: on open floor at least 0.15 m from anything, in a room with neither station when there are three or more rooms, facing a random way.
  - In about half the buildings, one 0.20 × 0.20 m box that `task.map` doesn't show, on open floor at least 0.30 m from the start, the docks and the doorways.
  - The map: `task.map`, `task.cell` and `task.top_left` as S25, from the walls, furniture and stations (not the unmapped box). Scanner 36, noise 0.01 m.
  - The pool: the seeds whose building the reference delivers in, within 300 s and without a touch, five runs of five (different noise seeds), the way the vacuum's pool is chosen. Project `buildings` (C9) draws from it.
  - Numbers to test (targets): the reference delivers in every pool building in 30 to 60 s; 11.1's `first-delivery` in about 12 of 20, and with `face` about 16; 11.2's starter with its two gaps filled about 17 of 20. What must hold: the commonest failure of `first-delivery` is a refusal at a dock (not docked) that `face` removes, and blind picks at 0.21 m fail in some buildings that a look fixes. If the built generator gives other causes, 11.1 uses those.

## 6. World registry

Add these to the code lab's `SCENES` under these names so every widget and lab can use them. Coordinates in metres, room centred on the origin, angles in radians. Worlds are added here as each chapter file is written (chapters 3 to 11).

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
| `doorway` | 2.4, 3.1, 5.3 | 5 × 2 m, walled. Start (−2.0, 0, 0). A wall across the room at x = 1.0 with a 0.5 m gap centred on y = 0. Wheel bias 0.01 (right wheel 1% fast). |
| `bench-wheel` | 2.1 | Motor scene, speed mode, visual "wheel". Gain 2.5, max input 6 V, deadband 0.6 V, lag 0.03 s, braking 0.01 s. |
| `bench-wheel-loaded` | 2.1, 2.2 | As `bench-wheel` with the flywheel and package: lag 0.10 s, braking 0.02 s, load 0.485 V. |
| `bench-dial` | 2.4 | Motor scene, position mode, visual "dial". As `bench-wheel` but deadband 0.3 V. Target 1.0 rad, tolerance 0.15 rad, duration 3 s. |
| `circle-post` | 3.1 | 2.4 × 2.4 m, walled. A post (circle, radius 0.05) at (0, 0). Start (0, −0.5, 0). Pen on. |
| `l-route` | 3.2 | 2.0 × 1.6 m, walled. Start (−0.6, −0.4, 0). Goal "pad" at (0, 0), radius 0.06. |
| `angle-pad` | 3.3 | 3 × 2 m, walled. Start (−1.0, −0.6, 0). Goal "pad" at (−0.4, 0.2), radius 0.10 (0.6 m across and 0.8 m up from the start). |
| `square-floor` | 3.5 | 3 × 3 m, walled. Start (−0.5, −0.5, 0). Goal "start" (a start mark) at (−0.5, −0.5), radius 0.05. Pen on. |
| `encoder-corridor` | 3.5, 4.1 | 4.4 × 0.8 m, walled. Start (−2.0, 0, 0). Goal "end" at (2.0, 0), radius 0.1. Wheel bias 0.01. `forward(4)` touches the left wall after 2.9 m. |
| `drawing-floor` | 3.6 | 3 × 3 m, walled, empty. Start (−1.2, −1.2, 0). Pen on. Learner corners are given relative to the start, within a 2.4 × 2.4 m square. |
| `wall-1m` | 4.2 | 2.0 × 1.0 m, walled. Start (−0.6, 0, 0). A wall across the room (rect 0.1 × 1.0 m centred at (0.54, 0)), so its near face is 1.00 m from the rover's front. Range noise 0.01 m, 20 readings a second. Variants are seeds 1 to 3. |
| `outlier-corridor` | 4.2, 4.3, 4.6 | As `wall-corridor`, with the wall's near face 1.5 m from the rover's front (face at x = −0.01). Range noise 0.01 m, 20 readings a second, glitches on (`rangeOutliers: { short: 0.03, dropout: 0.03 }`). View x −1.75 to 0.15, y ±0.5. With glitches on, the 1.5 stop loop stops early (1.2 to 1.5 m from the wall) in 9 seeds of 10; a median of 5 stops at 0.25 to 0.28 m in all. 4.2's twist and 4.6's clip use the seed that stops 1.34 m from the wall after a 0.12 m glitch (author: find it once the generator is built). |
| `encoder-corridor` + sonar | 4.1 | 4.1's opener runs `encoder-corridor` with `rangeModel: "sonar"`: the front reading stays at 2.00 m the whole way while the rover scrapes the left wall. View x −2.2 to 1.0. |
| `scan-room` | 4.4 | 2.2 × 1.6 m, walled. An internal wall (0.06 m thick) at x = 0.5 from wall to wall, with a doorway open from y = −0.05 to 0.45 (0.5 m, centred on y = 0.2). Start (−0.4, 0.2, π/2): facing up the screen, the doorway to its right. Scanner 36, noise 0.01. `scan[26]` to `scan[28]` pass through the doorway and read about 1.5 m; the wall either side reads about 0.9 m. |
| `one-box` | 4.4 | 2.0 × 2.0 m, walled. Start (0, 0, 0). A box 0.3 × 0.3 m with its centre 0.6 m from the rover's centre, turned so one face is square to the rover (near face 0.45 m from the centre). Goal "safe" (radius 0.15) 0.5 m from the start on the far side from the box. Variants: box at 40° (box centre (0.46, 0.39), safe (−0.38, −0.32)), 160° (box (−0.56, 0.21), safe (0.47, −0.17)), 290° (box (0.21, −0.56), safe (−0.17, 0.47)), and 290° with `scanner: 72`. Scanner 36, noise 0.01. The box fills three readings (its bearing and 10° either side). |
| `glass-door` | 4.4 | As `scan-room` with a glass panel (`glass: true`, 0.02 m thick) filling the doorway at x = 0.5, and the start at (−0.4, 0.2, 0), facing the door. The front sensor reads 0.80 m (sound bounces off glass); `scan[0]` reads 1.50 m (the scanner's light passes through to the far wall). |
| `dock-wall` | 4.5, 5.2, 5.5 | 2.4 × 1.0 m, walled. Start (−0.8, 0, 0). A wall across the room (rect 0.1 × 1.0 m centred at (0.65, 0)): near face 1.31 m from the rover's front. Goal "dock" at (0.21, 0), radius 0.05 (the rover's front 0.25 to 0.35 m from the wall). Range noise 0.01 m, 20 readings a second. The 4.3 median loop stops 0.28 to 0.30 m from the wall at 0.1 m/s, 0.25 to 0.29 m at 0.25 m/s and 0.22 to 0.255 m at 0.5 m/s; with `stop_distance()` it stops 0.30 to 0.34 m at every speed, loaded or not. |
| `moving-box` | 4.5, 5.1, 5.2 | 2.4 × 1.0 m, walled. Start (−0.8, 0, 0). A box 0.3 × 0.5 m centred at (0.44, 0) (near face 1.0 m from the rover's front) that moves on a loop (S3): keys `[[0, 0, 0], [4, 0, 0], [8, -0.6, 0], [12, 0, 0]]`, `loop: true` (still for 4 s, then 0.6 m toward the rover over 4 s at 0.15 m/s, then back over 4 s). Range noise 0.01 m, 20 readings a second. The 4.5 program at 0.25 m/s stops 0.31 m from the box at about 3 s and is touched at about 6 s. |
| `angled-wall` | 4.6 | 2.0 × 1.2 m, walled. Start (−0.7, 0, 0). A wall slanting across the room's right end from (0.0, −0.6) to (1.0, 0.6), about 50° to the rover's path, 1.1 m ahead along it. `rangeModel: "sonar"`. The 1.5 stop loop at half speed reads 2.00 m until contact (author: confirm at `/dev` that no echo comes back off the side walls). |
| `facing-down` | 4.6 | 2.0 × 2.0 m, walled. Start (0, 0.5, −π/2): facing down the screen. Goal "pad" at (−0.6, 0.5), radius 0.1, to the left on the screen. A left turn and 0.6 m forward ends at (0.6, 0.5), on the wrong side. |
| `pushed-box` | 5.1 | 2.4 × 1.0 m, walled. Start (−0.8, 0, 0). A box 0.3 × 0.5 m centred at (0.44, 0) (near face 1.0 m from the rover's front) on a loop (S3): keys `[[0, 0, 0], [2, 0, 0], [5, -0.45, 0], [7, -0.45, 0], [10, 0.15, 0], [12, 0.15, 0], [14, 0, 0]]`, `loop: true`: still, then 0.45 m toward the rover, held, then back past its start, held, and home, every 14 s. Range noise 0.01 m, 20 readings a second. The on-off rule holds 0.27 to 0.34 m, reversing 7 to 9 times a second. |
| `test-loop` | 5.4, 5.7, 10.1, 10.4 | 2.0 × 1.4 m, walled. A closed loop of 4 cm tape: a rounded rectangle 1.6 × 1.0 m centred on the origin, corners of radius 0.3 m (lap 4.69 m: straights of 1.0 and 0.4 m). Start (0, −0.5), on the middle of the bottom straight; start line there. Line noise off. Variants "Anticlockwise" (start heading 0) and "Clockwise" (start heading π). P at 0.25 m/s laps in 18.7 s with any gain from 1 to 12; at 0.5 m/s gain 1 leaves the line at about 2 s and gain 3 laps in 10.3 s. 5.7 runs it with the cargo rover. |
| `race-a` | 5.8 | 2.8 × 2.2 m, walled. 4 cm tape: a rounded rectangle 2.2 × 1.6 m centred on the origin, corners of radius 0.3 m (7.08 m). Start (0, −0.8, 0), anticlockwise; start line there. Cargo rover. Par 17.7 s (the reference's first lap, 16.87 s, × 1.05). P-only followers lap in 18.3 to 21.6 s. |
| `race-b` | 5.8 | 2.8 × 2.0 m, walled. 4 cm tape, 2.2 × 1.4 m overall, with a bay pushed into the top side. From the start (0, −0.7, 0), heading along +x, the tape runs: straight 0.8, left arc of radius 0.3 through 90°, straight 0.8, left arc 0.3, straight 0.3, left arc of radius 0.25, straight 0.25, right arc 0.25, right arc 0.25, straight 0.25, left arc 0.25, straight 0.3, left arc 0.3, straight 0.8, left arc 0.3, straight 0.8 (7.76 m, closing on the start). The bay reaches down to y = −0.05 and holds the only right turns and the tightest curves. Cargo rover. Par 20.3 s (19.37 s × 1.05). With kd 0.4, kp 1.5 leaves the tape in the bay; kp 2 laps. |
| `box-on-line` | 5.8, 6.1, 6.4 | `test-loop`, anticlockwise, cargo rover, with a fixed box 0.2 × 0.3 m (0.3 m across the tape) centred on the top straight at (0, 0.5). A tuned race program reaches it at about 5 s and stays pressed against it, wheels turning, bumper pressed. For 6.1, goals "east" (0.19, 0.5) and "west" (−0.19, 0.5), radius 0.04 m, drawn as small marks on the box's faces: where the rover's centre sits when its bumper meets each face. 6.1's three-state follower meets the east face at 8.8 s and the west face at 29 s; without its one-second guard it rattles against the east face, three changes of state a second. In our model of the simulator's scraping, the race program stayed pressed (it slid less than 1 cm in 20 s), so the bay below should not be needed. Check when built: the follower should hold itself there, because sliding along the box's face moves the tape off-centre under its sensors and it steers back. If the simulator's scraping lets it slide clear and pick up the line beyond, set the box in a shallow bay of three walls (0.3 m wide inside) so it is a dead end. |
| `lift-empty` | 5.5 | Motor scene, position mode, `visual: "spool"`. `params: { gain: 2.2, tau: 0.25, maxInput: 6, deadband: 0, load: 0 }`. Target 5 rad (10 cm), tolerance 0.1 rad (2 mm), duration 3 s. Plot labelled in cm (height = angle × 2). P at 1.5 V/cm peaks at 12.0 cm and settles by 1.8 s. |
| `lift-package` | 5.6 | As `lift-empty` with `load: 1.5` and the package drawn on the platform. PD (1.5, 0.25) sits at 9.0 cm. |
| `edge-room` | 6.2, 6.4 | 2.0 × 1.4 m, walled, empty. Start (−0.5, −0.5, 0): 0.20 m from the bottom wall, facing along it. Scanner 36 (noise 0.01 m); range noise 0.01 m, 20 readings a second, the `first-room` cone (`rangeBeam: 0.21`). Checkpoints (goals, radius 0.15 m, faint ticks): `right` (0.8, 0), `top` (0, 0.5), `left` (−0.8, 0), `home` (−0.5, −0.5). The wall follower alone (side `scan[27]` held at 0.20 m, gain 3, 0.25 m/s) touches the end wall at 5.7 s and stays pressed; with avoid checked first it is home at about 22 s with 61 to 83 changes of state; with hysteresis at 0.30 and 0.45 m, about 22 s and 22 changes; switch-backs up to 0.8 m still go round, 1.0 m and over lose the wall. |
| `stool-room` | 6.3, 6.4 | 2.0 × 1.6 m, walled. A stool: four legs (circles, radius 0.02 m) at (0.205, ±0.095) and (0.395, ±0.095), a 0.19 m square centred on (0.3, 0), 0.15 m between legs. Start (−0.5, 0, 0), facing the stool. Range as `edge-room`. 6.3's starter wedges between the two near legs at 1.65 s (centre at (0.15, 0), range reading 0.76 m) and is stuck from then on; with the bumper rule it backs off and wanders on. |
| `pocket-room` | 6.3, 6.4 | 2.0 × 1.6 m, walled. A box 0.26 × 0.66 m centred at (−0.57, 0.14) (x −0.70 to −0.44, y −0.19 to 0.47), leaving 0.30 m to the left wall and 0.33 m to the top wall. Start (−0.62, 0.63, 2.5): in the gap above the box, facing up and to the left. Range as `edge-room`. Variants are seeds 1 to 3. 6.3's task 1 program repeats a 3.6 s cycle by the box's top-right corner (explore for 0.2 s, clip the corner, back up, turn back to the same heading, where the range reads about 1.4 m) and is stuck by 22 to 36 s in 19 of 20 seeds; with the 10 s timeout it is never stuck (20 of 20). Check when built: the trap needs the turn to end at the first clear heading, where the cone slips past the corner and the body does not. Confirm at `/dev` that task 1's reference is stuck in at least 2 of the 3 variant seeds and task 2's in none; if not, move the box a centimetre or two. |
| `open-room` | 6.4 | 2.4 × 2.0 m, walled, empty. Start (−0.85, −0.65, 0.5). Range as `edge-room`. 6.3's task 2 reference never enters "escape" here in 60 s (8 seeds of 8); with its progress line removed it escapes at 10, 20, 30, 40 and 50 s. |
| `vacuum-practice` | 6.5 | 2.6 × 2.0 m, walled. A box 0.32 × 0.70 m centred at (0.84, 0), 0.30 m from the right wall. Stools as in `stool-room`, centred at (−0.27, 0.58) and (0.18, 0.26). A drop (S14), the top of the stairs, along the left wall: x −1.3 to −1.0, y 0.18 to 0.78. Start and dock (−0.95, −0.65, 0.5). Range as `edge-room`; line sensors as chapter 5. In our model: 6.3's program falls in 10 of 10 seeds (14 to 229 s, half by 48 s); with a floor check added it falls in 4 of 10, each time in "escape"; the reference never falls, passes 9 of 10 seeds (80% covered by 245 to 530 s, about 300 s in the middle) and is stuck once, beside the stairs, where its range sensor sees open floor past the edge. |
| `dock-room` | 7.1, 7.2 | 2.4 × 2.0 m, walled, empty (`open-room`). The dock: goal "dock", a yellow pad of radius 0.06 m at (−0.85, −0.65); the rover starts on it facing 0.5 rad. |
| `station-loop` | 7.2 | `test-loop` (the 4.69 m taped loop) with four stripes across the tape, 2 cm wide and 0.12 m long, so all four line sensors cross one even when the rover is a little off the line; a quarter of a lap apart (1.17 m), the first at the start. Used by `OdometryView`'s track mode (S22). |
| `particle-room` | 7.3, 7.5 | 2.4 × 2.0 m, walled. A sofa (rectangle 0.80 × 0.30 m centred at (0.50, 0.70)), a cabinet (0.30 × 0.50 m centred at (−0.95, −0.30)) and a post (radius 0.06 m at (0.45, −0.45)). Start (−0.60, −0.60), facing 0.524 rad; 7.5 uses `start: "random"` (S24). Scanner 36, noise 0.01 m. Laid out so no two places look alike: an earlier, nearly symmetric room let the filter settle on the mirror-image pose. |
| `lost-flat` | 7.6 | 2.6 × 2.2 m, walled. A bookshelf (rectangle 0.25 × 1.60 m centred at (0.55, −0.30), from the bottom wall to y = 0.50); a cabinet (0.30 × 0.50 m centred at (−1.10, −0.65)); a table, as four legs of radius 0.025 m at (−0.65, 0.45), (−0.25, 0.45), (−0.65, 0.80) and (−0.25, 0.80); a pillar (radius 0.07 m at (−0.20, −0.55)); the dock (goal "dock", radius 0.08 m, at (1.00, −0.75), in the bay right of the bookshelf). `start: "random"`. Scanner 36, noise 0.01 m. Sent straight at the dock from most places left of the bookshelf, the rover ends pinned against the bookshelf's side (14 of 20 places in our runs): the chapter's closing failure. |
| `plan-flat` | 8.1 to 8.6 | `lost-flat` with its map given and a fixed start in the top-left corner, (−0.95, 0.85), facing −1.571 rad (down the page): the middle of cell (3, 2). `task.map` is the flat at 0.10 m (S25): 26 × 22 cells, 80 blocked, the dock in cell (22, 18). Scanner 36, noise 0.01 m. Option `shelf: true` (8.5): a package, a 5 cm box on the bookshelf's bottom shelf with its middle at (0.64, −0.30), drawn as seen from above through the shelf, and a second goal, "shelf" (radius 0.08 m, at (0.85, −0.30), in the bay). Option `appear` (S26) for 8.5's boxes. |
| `arm-bench` | 9.1 to 9.5 | The side-view arm on its bench (S27): the shoulder at (0, 0) on a pedestal 0.10 m tall, the table top at y = −0.10 from x = −0.45 to 0.45, links 0.15 m and 0.20 m, the arm straight up at the start. Options `start`, `pad`, `items` and `holding` (S27). 9.3's tall-box items: a box at x = 0.20 and a tall box (4 × 12 cm) at x = 0.265, with `start` (1.571, −1.571), the hand at (0.20, 0.15). |
| `sorting-bench` | 9.6 | `arm-bench` with a pad on the table from x = 0.18 to 0.28 m, drawn yellow, and three bins on the left: red, blue and yellow, centred at x = −0.12, −0.21 and −0.30, each a 7 cm opening in the table between two lips 1 cm thick and 6 cm tall (tops at y = −0.04). `task.bins` is {"red": (−0.12, −0.04), "blue": (−0.21, −0.04), "yellow": (−0.30, −0.04)}. `feed` (S27): seeds 1 to 3 for the project, `bottle: 4` for its last step. |
| `corridor-loop` | 10.2, 10.3, 10.5 | 2.0 × 1.4 m, walled. A block 1.2 × 0.6 m centred on the origin, leaving a corridor 0.4 m wide all round. Route (S30): the corridor's middle line, a rounded rectangle 1.6 × 1.0 m with corners of radius 0.2 m (4.86 m: straights of 1.2 and 0.6 m), anticlockwise. Start (0, −0.5, 0). Scanner 36, noise 0.01 m. Centred, the rover has 11 cm each side. The plain rover at a fixed 0.25 m/s laps in about 19.4 s. |
| `corridor-loop-clockwise` | 10.2, 10.3 | `corridor-loop` with the start facing π and the route clockwise. |
| `corridor-l` | 10.6 | 2.4 × 1.8 m, walled. An L-shaped block (x −0.8 to 0.8, y −0.5 to 0.0, and x −0.8 to 0.0, y 0.0 to 0.5) and a filler block in the top-right corner (x 0.4 to 1.2, y 0.4 to 0.9), so the corridor is 0.4 m wide everywhere. Route, anticlockwise from the start (0, −0.7, 0): straight 0.8, left arc of radius 0.2, straight 0.5, left 0.2, straight 0.4, right 0.2, straight 0.1, left 0.2, straight 0.8, left 0.2, straight 1.0, left 0.2, straight 0.8 (6.29 m, about 25.1 s at 0.25 m/s), with one right-hand bend. Scanner 36, noise 0.01 m. |
| `corridor-l-clockwise` | 10.6 | `corridor-l` with the start facing π and the route clockwise. |
| `delivery-practice` | 11.1, 11.2 | `plan-flat` with `shelf: true`, the package being S27's (a 4 cm box, 2 N) at (0.64, −0.30), and a drop table against the right wall (x 1.05 to 1.30, y 0.45 to 0.85). `rover: "arm"`. Start (−0.95, 0.85, −π/2). Stations (S29): shelf dock (0.85, −0.30, −π/2), table dock (0.875, 0.65, π/2); both routes arrive along their docks' headings, so 11.1's first program delivers here (target: about 45 s). On the grown map the dock spots lie in free cells of column 21, between the bookshelf and the table. |
| `building-<seed>` | 11.1, 11.2 | S33's generator. `rover: "arm"`. The map, start and stations from the seed. 11.1 uses 20 pool seeds chosen by the author; 11.2's project draws 20 from the pool. |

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
| `StopTimeline` | 4.5 | A strip of floor from above: the rover glides toward a line 0.30 m from a wall and stops. Under it, a timeline from "the wall crosses 0.30 m" to "standing still" in four coloured segments: waiting for the next reading (half a reading period on average), the median catching up ((N − 1) ÷ 2 readings), waiting for the loop's next check (half a loop period on average), braking (0.01 s, 0.02 s loaded). Sliders: speed 0.1 to 0.5 m/s, readings per second 5 to 50, median window 1 to 15; a "Package on" switch. Readout: distance travelled after the line (speed × total). Defaults give 0.16 s and 8 cm at 0.5 m/s. |
| `BlendLine` | 7.2 | A number line with two measurements of one position, each a dot with a bar for its wobble: the count (violet, 1.10 m, wobble 0.06 m) and the stripe (cyan, 1.00 m, wobble 0.02 m). Sliders for each value and wobble. The blend, weighted by 1 ÷ wobble², is a violet ring with its own, narrower bar; readouts give both weights and the blend's wobble (278, 2,500 and 0.019 m at the start). `localization.ts` `fuseGaussians` does the sum. |

| `SteerAtSpots` | 10.1 | The rover set down beside the tape at nine places in turn (bar −40, −25, −12, −6, 0, 6, 12, 25, 40 mm from the tape's middle, shuffled), with the bar's reading, a steering slider (−3 to 3 rad/s in steps of 0.1) and the arc the next 0.5 s at 0.25 m/s would drive; "Use the sample answers" (∓2.5, ∓2.0, ∓1.2, ∓0.3, 0). Then the nine answers as dots (error across, turn up) and a line through the origin to drag, each miss a thin stick, the total squared miss a readout (0.41 at the best k for the sample answers, 2.16). "Copy as Python" copies `MINE = [...]`. Gates: nine answers; the line within 0.1 rad/s of the best k. |
| `StopButton` | 11.3 | A corridor 3 m long from above; 4.5's rover at 0.25 m/s, then 0.5 m/s; a person steps out ahead at a random time between 2 and 6 s; a Stop button (the space bar, or a large red button on a phone) cuts the motors, which stop in 0.01 s. Each try: reaction time, distance after the person appeared, distance after Stop; the stopping points marked on the floor. Gate: six tries. |

Chapters 3 to 11 add their own rows here as they are written.
