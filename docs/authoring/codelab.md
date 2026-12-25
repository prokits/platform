# Code lab

`<CodeLab>` is an editor, a simulated robot and a console in one block. The learner writes Python against the API in [robot-api.md](./robot-api.md), presses Run, and watches the result play back. You say what a passing run looks like with a list of checks.

```tsx
import { CodeLab } from "@/components/codelab";
```

Python runs in the learner's browser (Pyodide, in a worker, served from `/pyodide/`). Nothing is sent to a server.

## In a lesson file

In `lesson.mdx`, `<CodeLab>` is a global: no import. It is the same lab wrapped for a lesson step
(`LessonLab` in `src/components/codelab/lesson-lab.tsx`):

- It runs wider than the text column (up to 1120 px), so the code and the simulation sit side by side on a laptop.
  Do not wrap it in `<Wide>` yourself. Pass `narrow` to keep it in the column, where it stacks.
- With `checks`, of its own or in any of its `variants`, it holds the step's Continue button until a run passes them. `hint="..."` changes the line on the
  lesson bar ("Get every check to pass to continue."). Pass `gate={false}` for a lab that is only there to try
  things in. A lab with no checks does not hold the step.
- A lab that was passed in an earlier visit does not hold the step again: after a reload its Continue button is open,
  and the learner does not have to run the program a second time. The same goes for `gate="ran"` when the earlier run
  passed. A run that finished without passing is not kept, and neither is any run of a `readOnly` lab: there the
  learner runs the program again.
- `gate="ran"` holds the step until the program has run once: played to its end, with no error and not stopped
  half way. The checks, if there are any, do not have to pass. Use it for a read-only program the learner is
  meant to watch, and for a first try where a miss is the point. The bar says "Run the program to continue."
  unless you give a `hint`. Do not write a gate of your own on `useLabRun` for this. Checks that do not hold are
  listed as they are, with no advice to change the code. In a lab with a [project](#projects-one-press-many-worlds) it
  is the project's button that counts, and the bar says so ("Press Run all to continue."): practice does not.
- It takes every prop in the table below except `onPass`, `onResult` and `hardware` (a lesson file cannot pass
  functions). Everything else is plain data. Mind the two names: `hint` (one string) is the line on the lesson bar;
  `hints` (a list) are the lab's own [hints](#hints).
- Inside a `<PredictPanel>` its Run button waits for the prediction. See [Inside a PredictPanel](#inside-a-predictpanel).

```mdx
<Step>

Park the rover's centre on pad C, 0.6 m straight ahead.

<CodeLab
  id="first-program-park"
  kind="rover"
  scene="pad-strip"
  starter={`
    # Pad C is 0.6 m straight ahead. Full speed is 0.5 m/s.
    robot.wheels(0.5, 0.5)
    sleep(1)
    robot.stop()
  `}
  solution={`
    robot.wheels(0.5, 0.5)
    sleep(2.4)
    robot.stop()
  `}
  checks={[{ type: "stopped-in", goal: "C" }, { type: "no-collisions" }]}
  maxTime={10}
/>

</Step>
```

Give every lab an `id` that starts with the lesson's slug, so saved code never collides between lessons. One
code lab per step. `/dev/lesson-lab` shows one inside a lesson.

## How a run works

- The simulation is not real time. Python computes the whole run in a few milliseconds, at a fixed 100 steps per simulated second, and the lab then plays the recording back. The same code always gives the same run, noise included.
- Time only passes inside `sleep()`. A loop that never sleeps is stopped with a message that says so (see [Messages](#messages-the-learner-sees)).
- A run is capped at `maxTime` simulated seconds (60 unless you say otherwise). Reaching the cap is not an error: the program is cut off there and the checks still run.
- The console, the plot and the checks stay in step with playback. A check's result appears when playback reaches the moment it was decided, and `onResult` fires when playback reaches the end. Playback runs at 1×, 2×, 4× or 16×, and the learner can press "Skip to the result", which goes straight to the last frame, the whole trail and the checks.
- Stop always works, even on a program that is stuck. A stopped run reports no checks and does not count as a failed run.

## Props

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `id` | `string` | required | A unique name for this lab. It comes back in results and names the learner's saved code. |
| `kind` | `"rover" \| "arm" \| "motor" \| "python"` | required | What the program controls: `robot`, `arm` or `motor`. `"python"` is a program about numbers, with no robot. See [Labs with no robot](#labs-with-no-robot-kindpython). |
| `scene` | scene name or object | plainest scene of that kind | Where it runs. See [Scenes](#scenes). |
| `starter` | `string` | required | The code the learner starts from. A leading blank line and shared indentation are removed, so it can be indented to match your MDX. |
| `solution` | `string` | none | A working answer. "Show solution" unlocks after three runs that do not pass, or once the lab has been passed. It opens as a read-only `solution.py` tab that can be run. |
| `program` | `{ lab: string }` | none | Open with the learner's own program from another lab, the last that passed it, in place of `starter`. See [A lab that opens with an earlier lab's program](#a-lab-that-opens-with-an-earlier-labs-program-program). |
| `checks` | `CheckSpec[]` | `[]` | What a passing run looks like. See [Checks](#checks). With no checks, every run that finishes without an error passes. |
| `maxTime` | `number` | `60` | Cap on simulated seconds. With `kind="python"`: real seconds, `5`. |
| `noise` | `RoverNoise` | none | Rover only. `{ range, wheelSlip, wheelBias, gyro, gyroDrift, line }`, all optional, or one of the course's realistic rovers by name: `"realistic-1"`, `"realistic-2"`, `"realistic-3"` (see [Realistic rovers](#realistic-rovers-a-gyro-that-drifts)). Seeded, so every run is the same. |
| `variants` | `LabVariant[]` | none | Run the program once in each of these cases instead of once in `scene`. See [Variants](#variants-one-program-several-worlds). |
| `require` | `number` | all of them | How many of the `variants` must pass. A case with `checks: []` is not counted. |
| `rover` | `Partial<RoverParams> \| "cargo" \| "arm"` | the scene's | Rover labs: this lab's rover, in every case that names none of its own. `"cargo"` is the rover with the crate on: slower to answer, as lessons 5.7 and 5.8 need. `"arm"` carries chapter 9's arm, in a scene with stations. See [The rover with an arm](#the-rover-with-an-arm-what-chapter-11-adds). |
| `autopilot` | a built-in behaviour | none | Rover labs: the lesson drives, and the program senses and plots. See [A rover the lesson drives](#a-rover-the-lesson-drives-autopilot). |
| `log` | `string[]` | none | Keep a run log under the code: one row per run with these variables' values and how the run did. See [The run log](#the-run-log). |
| `notes` | `LabNote[]` | none | Things to say about a run beyond its checks. See [Notes](#notes-something-to-say-beyond-the-checks). |
| `project` | `LabProject` | none | A second button that runs the program in many worlds at once, and is what passes the lab. See [Projects](#projects-one-press-many-worlds). |
| `realism` | `{ label, noise }` | none | Rover labs: a switch in the bar that adds this noise to every case while it is on: `{ label: "Real sensors", noise: { line: 0.03 } }`. |
| `consoleLines` | `number` | `5` | How many lines of console show without scrolling, from 3 to 30. The Plot tab is the same height. |
| `hints` | `string[]` | none | Up to four hints, from a nudge to nearly the answer. See [Hints](#hints). |
| `blankChoices` | `string[][]` | none | On a phone, a list to pick from for each `___` in the starter, in order. See [Blanks](#blanks). |
| `beside` | `"joint-space" \| "speed" \| "effort"` | none | Arm labs on the bench: the square of all poses, or a bar for each joint, in step with the picture. See [Beside the picture](#beside-the-picture-beside). |
| `recorder` | `Lane[]` | `["wheels"]` for a rover lab | The lanes of the strip under the picture. `[]` hides it. See [Recorder strip](#recorder-strip). |
| `machine` | `{ states, arrows, colours? }` | none | Rover labs: the program's state diagram, drawn beside the picture and lit from `plot("state", state)` as the run plays. See [States](#states-text-in-plot-the-state-lane-and-the-diagram). |
| `measure` | `string` | none | Inside a `<PredictPanel>` whose answer is `"measured"`: the number of the run to hand back. See [Inside a PredictPanel](#inside-a-predictpanel). |
| `ghosts` | `number` | 0 | Keep this many earlier runs in the picture, faint, to compare with the newest. See [Ghosts of earlier runs](#ghosts-of-earlier-runs). |
| `pen` | `boolean` | the scene's | Rover labs: the rover's pen is down, so its path stays as a solid ink line. A scene can say `pen: true` as well. See [Drawing a shape](#drawing-a-shape-the-pen-and-trail-near). |
| `show` | `{ range?: boolean, heading?: boolean, coverage?: boolean }` | decided by the program and the checks | Rover labs: draw the distance sensor and its Range readout, or the Heading readout, whatever the program does (`true`), or never (`false`). See [The sensor in the picture](#the-sensor-in-the-picture). `coverage` tints the floor the rover has been over and shows the Covered readout; a lab with a `coverage` check has both without asking. See [Coverage](#coverage-getting-stuck-and-floor-that-ends). |
| `saves` | `string[]` | none | Functions to keep when the lab passes: `saves={["forward", "turn"]}`. See [The toolbox](#the-toolbox-functions-kept-between-labs). |
| `toolbox` | `string[]` | none | Functions from earlier labs this lab's programs may import: `toolbox={["forward", "turn"]}`. Adds a Toolbox tab beside `main.py`. |
| `courseToolbox` | `boolean` | `false` | With `toolbox`: the course's own functions for everybody, not the learner's. See [One set of functions for everybody](#one-set-of-functions-for-everybody-coursetoolbox). |
| `lesson` | `string` | the page's lesson | The lesson the lab belongs to, as `"3.4"`. Inside a lesson it is read from the page; give it only where there is none. It decides which version of a toolbox function the lab gets and where a saved one is filed. |
| `height` | `number` | `500`, plus the strips | Height in pixels of the editor and the simulation column when they sit side by side. Left out, it is 500 plus the height of the recorder strip and the row of variant chips, so the picture keeps its size. |
| `readOnly` | `boolean` | `false` | The code can be run but not changed, and nothing is saved. Use it for demonstrations. |
| `autoRun` | `boolean` | `false` | Run once, by itself, the first time the lab scrolls into view. |
| `storageKey` | `string` | `id` | Save the learner's code under this name instead. Two labs with the same `storageKey` share code: see [Two labs, one program](#two-labs-one-program-storagekey). |
| `onPass` | `(result: LabResult) => void` | none | Called when a run passes. |
| `onResult` | `(result: LabResult) => void` | none | Called at the end of every run, pass or not. |
| `hardware` | `RobotAdapter \| null` | none | Rover labs only. A real robot to run on. A Simulator / Robot switch appears. See [Running on a robot](#running-on-a-robot). |
| `children` | MDX | none | Instructions, shown above the editor. |
| `className` | `string` | none | Added to the outer element. |

The lab fills the width of its container and lays itself out from that width, not from the window: side by side from 768 px, stacked with a Code / Simulation switch below that. It works from 340 px to 1200 px. Its parent must give it a width (any normal block does; inside a flex row give it `w-full` or `flex-1`). One thing does go by the screen: below 640 px the lab is the [phone view](#on-a-phone).

The learner's code is saved in `localStorage` under `setpoint:codelab:<storageKey or id>`, along with how many runs have failed, how many hints are open and whether the lab has been passed. The last program of the learner's own that passed is kept beside it, under `setpoint:passed:<id>`, for a lab that [opens with it](#a-lab-that-opens-with-an-earlier-labs-program-program). Labs that share a `storageKey` share the code and the run log, and each keeps its own failed runs, hints and pass. The page first renders the starter and swaps the saved code in after it loads, so there is no hydration mismatch.

### The result

```ts
type LabResult = {
  id: string;            // the lab's id
  passed: boolean;       // no error, and every check passed
  status: "ok" | "time-limit" | "error" | "killed" | "stopped" | "unavailable";
  checks: { index: number; label: string; pass: boolean; message: string; at: number }[];
  error?: { type: string; title: string; message: string; detail?: string; line?: number };
  time: number;          // simulated seconds the program ran for
  code: string;          // the code that ran
  failedRuns: number;    // runs of this lab that did not pass, this one included
  usedSolution: boolean; // the run was of the solution.py tab, not of the learner's own file
  target: "sim" | "hardware";
  hints: number;         // how many hints were open when the run ended
  variants?: {           // only with `variants`: one entry per case, in order
    label: string; passed: boolean; status: string; checks: ...; error?: ...; time: number;
  }[];
  saved?: Record<string, string>; // only with `saves`: the text of each of those functions, as this program has them
  logged?: Record<string, number | boolean | string>; // only with `log`: those variables as the program left them
  notes?: string[];      // what the lab's `notes` said about the case `checks` describes
  world?: string;        // with variants: the label of the case `checks` describes
  run?: "project" | "practice"; // a lab with a `project`: which button this run came from
  broken?: { world: string; type: string; check: ... }[]; // the run did not pass, and these are the checks marked `always` that did not hold
  enough?: boolean;      // with `broken`: as many cases passed as the lab asks for, so those checks are all that failed it
};
```

A case in `variants` that was played and not judged has `unjudged: true` and no checks.

With `variants`, `passed` is true when at least `require` cases passed, and `status`, `checks`, `error` and `time` are those of one case: the first that passed when the run passed, otherwise the first that did not.

`status` is `ok` when the program reached its last line, `time-limit` when it was cut off at `maxTime` (checks still run), `error` when Python raised, `killed` when it stopped calling `sleep()`, `stopped` when the learner pressed Stop, and `unavailable` when Python could not start. `checks` is empty for `error`, `killed`, `stopped` and `unavailable`, and for every run on a real robot.

`onPass` fires after `onResult`, for the same run. If you only want to credit the learner's own work, check `result.usedSolution`.

## Scenes

Units are metres and radians, +x to the right, +y up. The ids are what you name in checks.

### Rover

The reference rover has a 9 cm body radius, a 14 cm wheel base, 0.5 m/s at full command and a distance sensor that reads up to 2 m.

| Scene | What is in it | Goal ids |
| --- | --- | --- |
| `open-floor` | An empty room, 3.2 m by 2 m. Nothing to hit but the walls. | none |
| `corridor` | A straight passage 60 cm wide, with a goal at the far end. | `end` |
| `wall-stop` | A wall straight ahead, and a small circle to stop in, 30 cm short of it. | `stop` |
| `square-course` | Four corners, 1.2 m apart, round a pillar. The rover starts on corner A. | `a`, `b`, `c`, `d` |
| `slalom` | Three posts in a row. Weave through the gates on alternate sides. | `gate-1`, `gate-2`, `gate-3`, `finish` |
| `line-loop` | A loop of dark tape. The finish is just behind the start, so the way in is all the way round. | `halfway`, `finish` |
| `line-s-curve` | Dark tape that swings through an S-bend to a finish circle. | `finish` |
| `maze-simple` | A small maze of 50 cm cells with three dead ends. This rover has a 360° scanner (`robot.scan()`, 36 rays). | `exit` |
| `parking` | A row of parked vehicles along the far wall, with one free bay 42 cm wide. | `bay` |
| `obstacle-field` | Scattered boxes and posts between the rover and a goal. This rover has a 360° scanner. | `goal` |

The course's own rooms (`pad-strip`, `wall-corridor`, `doorway`, chapter 4's `wall-1m`, `outlier-corridor`, `scan-room`, `dock-wall` and the rest) work here by name too. They are listed, with their goal ids, under "The rooms" in `lesson-authoring.md`. Chapter 6's rooms (`edge-room`, `stool-room`, `pocket-room`, `open-room`, `vacuum-practice`, `dock-room` and the generated `vacuum-room-<seed>`) are listed in this file, under [Chapter 6's rooms](#chapter-6s-rooms-and-what-its-programs-do-in-them).

#### The sensor in the picture

The picture shows a sensor only when the program uses it. A lab whose program never calls `robot.range()` has no beam in front of the rover and no Range readout above the picture; one that never calls `robot.heading()` has no Heading readout. This follows the code as the learner types: the beam appears when the text gains a call to `robot.range()` (comments do not count, and neither does the Toolbox tab unless the program imports from it), and after a run it also shows if the program read the sensor in some way the text does not show, such as through another name.

- The beam is a solid cyan line from the rover's front to what it hits, with a dot there. With nothing in range it is a faint line the length of the sensor's reach, and the readout says "max".
- A rover whose scene sets `rover: { rangeModel: "sonar" }` (all of chapter 4's rooms) is drawn with its cone of sound in place of the single line: a soft wedge as wide as the sonar hears, and a line along the path of the echo that came back first. When no echo comes back (a wall met at a slant, a soft thing) the wedge is there with no line in it.
- Heading is the turn since the program started, in radians, the number `robot.heading()` returns.

To settle it yourself, give the lab `show`. `show={{ range: true }}` draws the sensor from the start, for a step whose prose talks about the beam before the learner has typed the call. `show={{ range: false }}` keeps it out of a picture that is about something else. A scene object can carry the same field (`scene={{ base: "wall-stop", show: { range: true } }}`), and the prop wins over the scene.

```mdx
<CodeLab
  id="see-the-cone"
  kind="rover"
  scene="wall-1m"
  show={{ range: true }}
  maxTime={5}
  starter={`
    for i in range(5):
        print(round(robot.range(), 2))
        sleep(0.05)
  `}
/>
```

### Arm

Chapter 9's arm, seen from the side: two joints beside a table, with a gripper that hangs straight down. Its items, feeds and starts, its checks and its lanes are under [The arm on its bench](#the-arm-on-its-bench-what-chapter-9-adds).

| Scene | What is in it | Ids |
| --- | --- | --- |
| `arm-bench` | The arm beside a bare table. The plainest arm scene. | `pad`, when the scene has one |
| `sorting-bench` | A feeder that brings boxes and cans to a pad on the right, and a red, a blue and a yellow bin on the left. | `pad`, when the scene has one |

An older arm (30 cm and 25 cm), lying on a table top and seen from above. [No lesson uses it.](#the-arm-seen-from-above)

| Scene | What is in it | Ids |
| --- | --- | --- |
| `reach-targets` | Three points to touch with the tip. | targets `t1`, `t2`, `t3` |
| `pick-and-place` | A block to pick up and a tray to put it in. | object `block`, zone `tray` |

### Motor

One DC motor: the shaft speed settles at 2.2 rad/s per volt with a time constant of 0.25 s, and the input is limited to ±12 V.

| Scene | What is in it | Target |
| --- | --- | --- |
| `position-step` | Nothing on the shaft. Turn it to 2 rad and hold it there. | angle 2 rad, band ±0.05 |
| `speed-step` | The same motor. Bring it to 12 rad/s and hold that speed. | speed 12 rad/s, band ±0.5 |
| `arm-with-gravity` | The motor lifts a weight that pulls back with 2 V worth of torque all the time. P control alone stops short. | angle 1.5 rad, band ±0.03 |
| `lift-empty` | The package lift of chapter 2: the motor winds a cord onto a 2 cm spool and raises an empty platform beside a ruler. The input is limited to ±6 V, and the lab reads in centimetres. | height 10 cm (angle 5 rad), band ±2 mm |
| `lift-package` | The same lift with the package on: a load worth 1.5 V all the time. P and D alone stop 1 cm short. | the same |

The two lift scenes, their picture and their units are under [The lift](#the-lift-a-motor-lab-that-reads-in-centimetres).

### Your own scene

Pass an object instead of a name. It starts from `base` (a scene name; the plainest scene of that kind when left out) and replaces the parts you give.

```mdx
<CodeLab
  id="two-posts"
  kind="rover"
  scene={{
    title: "Two posts",
    bounds: { minX: -1, maxX: 1, minY: -0.6, maxY: 0.6 },
    obstacles: [
      { kind: "circle", x: 0, y: 0.25, r: 0.08 },
      { kind: "circle", x: 0, y: -0.25, r: 0.08 },
    ],
    goals: [{ id: "gap", x: 0.6, y: 0, r: 0.15, label: "Through" }],
    start: { x: -0.7, y: 0, theta: 0 },
  }}
  checks={[{ type: "reach", goal: "gap" }, { type: "no-collisions" }]}
  starter={`
    robot.wheels(1, 1)
    sleep(2.6)
    robot.stop()
  `}
/>
```

- **Rover:** `title`, `bounds`, `walled` (default `true`), `obstacles` (`{ kind: "rect", x, y, w, h, angle?, label? }`, `{ kind: "circle", x, y, r }`, `{ kind: "wall", a: {x, y}, b: {x, y} }`), `tapes` (`{ points: [{x, y}, ...], width, closed? }`), `goals` (`{ id, x, y, r, label? }`), `drops` (`{ x, y, w, h, label? }`: floor that ends, with `x` and `y` the centre; see [Floor that ends](#floor-that-ends-drops)), `start` (`{ x, y, theta }`, or `"random"`), `pickup` (`{ at, to? }`: see [Random starts and pickups](#random-starts-and-pickups-start-random-pickup)), `appear` (`{ at, x, y, w, h }`, or a list: see [A box that turns up](#a-box-that-turns-up-appear)), `map` (`true`, or `{ cell }`: see [The map a lesson gives](#the-map-a-lesson-gives-taskmap)), `shelf` (`plan-flat` only), `view` (`{ x: [min, max], y: [min, max] }`), `grid`, `rover` (changes to the reference rover), `scanner` (number of rays; 0 means none), `noise`.
- **Arm on its bench:** `title`, `start`, `pad`, `items`, `holding`, `feed`, `view`: see [the two benches](#the-two-benches-and-what-a-lesson-can-put-on-them).
- **Arm seen from above** (`base: "reach-targets"` or `"pick-and-place"`): `title`, `links`, `limits` (one `[min, max]` per link), `start` (one angle per link), `jointSpeed` (default 2 rad/s), `gripRange`, `objects` (`{ id, x, y, r, label?, tone? }`), `zones` and `targets` (`{ id, x, y, r, label? }`), `view`.
- **Motor:** `title`, `mode` (`"position"` or `"speed"`), `params` (`{ gain, tau, maxInput, deadband, load }`), `target`, `targetLabel` (what the dashed line is called, "Target" by default; `false` leaves the line out when the lab asks the learner to read the value off the plot), `tolerance`, `duration` (seconds of plot shown before a run), `visual` (`"dial"`, `"weight"` or `"spool"`, the lift's picture), `shown` (`{ name, unit, scale }`: say the angle another way, as the lift says a height in cm; see [A height, not an angle](#a-height-not-an-angle-shown)), `shade` (`true` fills the gap between the curve and the target line). `params` is taken whole: give all five or none, because a field left out goes back to the plain motor's, not the base scene's.

To change one thing about a preset, name it as the base: `scene={{ base: "wall-stop", noise: { range: 0.02 } }}`.

A goal is `{ id, x, y, r, label?, noun? }`. `label` is the word drawn on it. `noun` is what the lesson calls the thing when "pad" is the wrong word: with `noun: "mark"`, a missed `stopped-in` check reads "The rover ended 25 cm from the centre of the mark", and a `<BatchRunner>` says "On the mark" and "2 of 3 ended on the mark."

A goal can also have `faint: true` (a checkpoint: a thin ring and no pad) and `after: 300` (it counts only from that time on). Both are shown under [Chapter 6's rooms](#chapter-6s-rooms-and-what-its-programs-do-in-them).

A scene that cannot work (an unknown name, a scene of another kind, a rover scene written as an object whose rover starts over a drop, outside the room or inside something solid, or a bench whose arm or items cannot be where the scene puts them) shows a panel headed "This code lab is set up wrong" with the reason, in place of the lab.

## Checks

Each check is an object with a `type`. All of them also take `label` (replaces the wording in the list; code between backticks is set in the code font), `hint` (replaces the line under it before the run) and `fail` (said when the check does not pass, in place of the lab's own sentence; code between backticks is set in the code font). Use `fail` when the lesson has a better word for the thing than the lab does. A check that is set up wrong ("This scene has no goal called ...") keeps its own words, so a typo in the lab is not hidden. Labels are written for you from the scene, so `{ type: "reach", goal: "stop" }` in `wall-stop` reads "Reach “Stop here”". `always: true` marks a check that no case may fail, whatever `require` says: see [`always`](#always-a-check-no-case-may-fail).

A `fail` text can quote what the check measured. On the built-in checks, `{value}` is the number ("0.31"; `{value:1}` for one decimal), `{cm}` the same number as centimetres ("3.5"; `{cm:0}` for none after the point) and `{time}` the moment it was decided ("3.2 s"), on the checks that have them (`trace`, `settles`, `overshoot`, `laps`, `stays-on-line`). On `settles`, `{value}` is always the signal and never a time: the closest it came when it was never inside the band, where it ended when it ended outside, and where it was at `by` when it settled late, with `{time}` the moment it did settle. On `overshoot`, `{value}` is the furthest the signal went and `{time}` when. In a motor scene with a unit of its own (the lift), `{value}` is in that unit. On an `expr` check, anything in braces is filled in by Python as in an f-string, so it can quote the learner's own values: `fail: "Your average was {round(average, 3)}."`.

| Type | Lab | Fields | Passes when |
| --- | --- | --- | --- |
| `reach` | rover, arm | `goal` or `goals`, `inOrder?`, `by?` | The rover drives into each goal (the arm's hand reaches the `pad`, or the tip of the arm seen from above each target), in order if asked, by time `by` if given. |
| `stopped-in` | rover | `goal` | The program ends with the wheels commanded to zero and the rover's centre on the goal's pad. The label reads "Stop on pad A" (a goal with a word on it: "Stop on the “Dock” pad"). A miss is measured centre to centre, the number a learner can check against the picture: "The rover ended 25 cm from the centre of pad A. It has to end within 5 cm." |
| `no-collisions` | rover, arm on its bench | none | The rover never presses against a wall or an obstacle. The arm, its fingers and what it holds never touch the table, a bin or an item it is not gripping. |
| `finish-within` | any | `seconds` | The program reaches its last line within this many simulated seconds. |
| `distance` | rover | `min?`, `max?` | The distance driven along the path, in metres, is in range. |
| `final-heading` | rover | `angle`, `tolerance?` (0.15) | The rover ends facing `angle` radians, counter-clockwise from +x. |
| `console` | any | `contains` or `matches` | Some printed line contains the text, or matches the regular expression. |
| `settles` | any | `signal`, `target`, `tolerance`, `by` | The signal is within ±`tolerance` of `target` from time `by` until the program ends. |
| `overshoot` | any | `signal`, `target`, `maxPercent`, `from?` | The signal never goes past `target` by more than `maxPercent` of the step from its starting value (or `from`). |
| `trace` | any | `signal`, `stat`, then `min?` / `max?` or `near` + `tolerance`, `after?`, `before?` | A statistic of the signal (`"final"`, `"max"`, `"min"`, `"mean"`, `"abs-max"`, `"std"`), optionally over a time window, is in range. `"std"` is the spread: the standard deviation of the samples in the window. A distance held to under 10 cm is said in centimetres: "Largest y position is 3.5 cm. It should be at most 3 cm." |
| `laps` | rover, on a track | `count`, `maxLapTime?` (seconds, or `"par"`) | The rover drives `count` laps, each within the limit. The run ends at the finish line. See [Tracks, laps and par](#tracks-laps-and-par). |
| `stays-on-line` | rover, on tape | `maxOff?` (0.5 s) | The sensor bar is never off the tape for longer than `maxOff` seconds at a stretch. |
| `tip-at` | arm | `target`, or `x` and `y`; `tolerance?` (0.02 m; 0.002 m for the bench's `pad`) | The hand (the tip, for the arm seen from above) ends on the target or the point. |
| `placed` | arm seen from above | `object`, `zone` | The object ends inside the zone and the gripper has let go of it. |
| `expr` | any | `python`, `label` (required) | The Python expression is true after the run. See below. |
| `trail-near` | rover | `shape`, `tolerance`, `closed?`, `frame?`, `messages?` | The line the rover draws follows an outline. See [Drawing a shape](#drawing-a-shape-the-pen-and-trail-near). |
| `visited` | any | `states` | Every state listed was in charge at least once, by `plot("state", state)`. See [State checks](#state-checks). |
| `state-changes` | any | `max`, `until?` (a goal id, rover) | The state changed no more than `max` times, counted until the goal is reached or to the end of the run. |
| `state-count` | any | `state`, `max` | The program changed into `state` no more than `max` times. |
| `coverage` | rover | `min` (0 to 1), `by?` | The rover's body has been over that share of the floor it can reach. See [The three checks](#the-three-checks). |
| `never-stuck` | rover | `window`, `minMove` | The rover's centre never stays within `minMove` metres of one spot for `window` seconds. |
| `no-falls` | rover, with `drops` | none | The rover's centre never crosses onto a drop. |
| `estimate` | rover | `within`, `heading?`, `at?` | The pose the program plots as `est_x`, `est_y` and `est_theta` stays within `within` metres (and `heading` radians) of the true one; with `at`, only the last estimate by that second is judged. See [The estimate check](#the-estimate-check). |

One example of each:

```tsx
{ type: "reach", goal: "end" }
{ type: "reach", goals: ["b", "c", "d", "a"], inOrder: true, by: 30 }
{ type: "stopped-in", goal: "stop" }
{ type: "no-collisions" }
{ type: "finish-within", seconds: 10 }
{ type: "distance", min: 4.5, max: 5.2 }
{ type: "final-heading", angle: Math.PI / 2, tolerance: 0.1 }
{ type: "console", contains: "done" }
{ type: "console", matches: "^range: \\d+\\.\\d+$" }
{ type: "settles", signal: "angle", target: 1.5, tolerance: 0.03, by: 2 }
{ type: "overshoot", signal: "angle", target: 1.5, maxPercent: 20 }
{ type: "trace", signal: "input", stat: "abs-max", max: 12 }
{ type: "trace", signal: "plot:error", stat: "final", near: 0, tolerance: 0.01, after: 3 }
{ type: "trace", signal: "speed", stat: "std", after: 3, max: 0.05, label: "Wheels calm once parked", fail: "The wheel speed wobbled by about {value:1} m/s after parking." }
{ type: "laps", count: 2, maxLapTime: 11.9 }
{ type: "laps", count: 3, maxLapTime: "par" }
{ type: "stays-on-line", maxOff: 0.5 }
{ type: "tip-at", target: "pad" }
{ type: "tip-at", x: 0.2, y: 0.4, tolerance: 0.01 }
{ type: "placed", object: "block", zone: "tray" }
{ type: "expr", python: "arm.holding() is None", label: "The gripper ends up empty" }
{ type: "trail-near", shape: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], closed: true, tolerance: 0.05 }
{ type: "trail-near", shape: { variable: "corners" }, closed: true, tolerance: 0.1 }
{ type: "visited", states: ["follow", "back up", "turn around"] }
{ type: "state-changes", max: 30, until: "home" }
{ type: "state-count", state: "escape", max: 1 }
{ type: "coverage", min: 0.8, by: 600 }
{ type: "never-stuck", window: 20, minMove: 0.05 }
{ type: "no-falls", always: true }
{ type: "estimate", within: 0.02 }
{ type: "estimate", at: 60, within: 0.15, heading: 0.26 }
```

### Signals

`settles`, `overshoot` and `trace` read a recorded signal, sampled 100 times a second over the program's own run.

| Lab | Signals |
| --- | --- |
| rover | `x`, `y`, `heading`, `left`, `right` (wheel speeds, m/s), `left-command`, `right-command` (what the program asked for, -1 to 1), `speed`, `turn-rate`, `range` (what the sensor said, noise and all), `range-true` (the real distance straight ahead of the rover's front, which no noise touches: the one to judge parking by) |
| arm | `q1`, `q2`, ... (joint angles), `tip-x`, `tip-y`; on the bench also `speed-1`, `speed-2` (the shoulder's and the elbow's, rad/s) and `effort-1`, `effort-2` (what each gives to hold the load, N·m) |
| motor | `angle`, `speed`, `input`; in a scene with [`shown`](#a-height-not-an-angle-shown), also the scene's own name for the angle, in its unit (`height`, in cm, on the lift) |
| any | `plot:<name>` for whatever the program sent to `plot("<name>", value)` |

### `expr`

The escape hatch. `python` is one expression, evaluated after the run in the learner's own namespace (their variables and functions, plus `robot`, `arm`, `motor` and `math`), with a `sim` object holding the ground truth:

| On `sim` | Lab | Value |
| --- | --- | --- |
| `time`, `output`, `kind` | any | seconds the program ran, the list of printed lines, the lab's kind |
| `x`, `y`, `theta`, `pose` | rover | where the rover ended |
| `distance`, `collisions`, `reached`, `stopped` | rover | metres driven, number of hits, goal ids reached in order, whether the program left the wheels at zero |
| `laps`, `par`, `off_tape` | rover | on a track: the seconds each finished lap took, and the track's par (`None` without one); on tape: the seconds spent off it in all |
| `fell` | rover | the time the rover went over a drop, or `None` |
| `states`, `state_changes`, `state_times` | any | only when the program plotted text as `"state"`: the name of each stretch it spent in a state, in order; how many times the state changed; when each stretch began, s |
| `source` | any | the text of the program that ran, for a note about how it is written |
| `joints`, `tip`, `holding`, `objects`, `reached` | arm | final joint angles, tip `(x, y)`, what is held (`"red box"`) or `None`, `{id: [x, y]}` (the arm seen from above only), target ids touched |
| `collisions`, `sorted`, `wrong`, `dropped` | arm on its bench | how many times something was touched; how many fed items ended in the bin of their colour, in another bin, and anywhere else |
| `delivered`, `parked`, `package` and others | rover with an arm | how the delivery went: [the table in chapter 11's section](#docked-and-the-arms-rules) |
| `angle`, `speed`, `input` | motor | final values |
| `height` (the name the scene gives) | motor, in a scene with [`shown`](#a-height-not-an-angle-shown) | the final angle in the scene's unit: `sim.height` is centimetres on the lift. `values("height")` and `trace("height")` are the run in that unit |
| `checks` | any, in a note only | whether each of the lab's checks passed, `True` or `False`, in the order of `checks` |
| `trace(signal)`, `values(signal)`, `series(name)` | any | a recorded signal as `(time, value)` pairs, just its values, or a `plot()` series |

```tsx
{ type: "expr", python: "sim.collisions == 0 and sim.x > 1.0", label: "Get past the posts without touching them", fail: "The rover did not get past x = 1 m cleanly." }
{ type: "expr", python: "max(sim.values('speed')) <= 0.3", label: "Never go faster than 0.3 m/s" }
{ type: "expr", python: "'KP' in globals() and KP > 0", label: "Define a positive gain called KP" }
```

A true value passes with "Yes.", or with `pass`, a sentence of your own that is filled in like a note: `pass: "Delivered at {sim.delivered_at:.1f} s."`. A false one shows `fail`, or "This was not true when the program ended.". An expression that raises fails with "This could not be checked." and Python's reason.

## Variants: one program, several worlds

A program that only works in the room it was written in has learned nothing. `variants` runs the same program in several cases and asks it to pass in each.

```mdx
<CodeLab
  id="stop-before-wall"
  kind="rover"
  scene="wall-corridor"
  variants={[
    { label: "Wall at 1.0 m", scene: "wall-corridor-near" },
    { label: "Wall at 1.4 m", scene: "wall-corridor" },
    { label: "Wall at 1.8 m", scene: "wall-corridor-far" },
  ]}
  checks={[
    { type: "trace", signal: "range", stat: "final", min: 0.25, max: 0.35, label: "Stop 25 to 35 cm from the wall" },
    { type: "no-collisions" },
    { type: "finish-within", seconds: 15 },
  ]}
  maxTime={20}
  starter={`
    # Stop 0.30 m from the wall, wherever it is.
    robot.wheels(0.5, 0.5)
    sleep(4.4)
    robot.stop()
  `}
  solution={`
    while robot.range() > 0.3:
        robot.wheels(0.5, 0.5)
        sleep(0.05)
    robot.stop()
  `}
>
  Drive toward the wall and stop with the front of the rover 0.25 to 0.35 m from it.
  The wall can be anywhere from 1 to 2 m ahead.
</CodeLab>
```

What a variant can set, all optional except that each needs a name:

| Field | What it does |
| --- | --- |
| `label` | The name on the chip: "Wall at 1.0 m". Required, unless the variant has a `call`, which then names it. |
| `scene` | A scene name, or an object. An object without `base` changes the lab's own `scene` (not the plainest preset), so `{ start: { x: -1, y: 0, theta: 0 } }` is the lab's room with another start. |
| `rover` | Rover only. Changes to the rover itself, on top of the scene's: `{ motorTau: 0.1 }`. |
| `payload` | Rover only. `true` puts the package on the rover (heavier, slower to start and stop). |
| `noise` | Rover only. Imperfections, on top of the scene's and the lab's: `{ wheelBias: 0.006 }`, or `"realistic-1"`. |
| `seed` | Seeds the simulator's noise and Python's `random` for this case, and where the rover is put when the scene leaves that to chance (`start: "random"`, `pickup`). Without it every case uses the same seeds as a lab without variants. |
| `call` | One line of Python the case ends the program with. See below. |
| `rover: "cargo"` | Rover only. The rover with the crate on, in this case alone. |
| `knock` | Rover only. Something bumps the rover: at `t` seconds its heading jumps by `angle` radians, and the gyro feels it. `{ t: 4, angle: 0.35 }`. |
| `checks` | This case's own checks, in place of the lab's. `[]` plays the case without judging it: its chip stays undecided, the checks list says it is there to watch, and it is no part of passing the lab. |
| `maxTime` | This case's own cap on simulated seconds. |

How it behaves:

- Run works every case out, one after another, in a few milliseconds each. The picture plays the first case, or the one whose chip the learner chose before pressing Run.
- A row of chips under the picture has one chip per case. They stay undecided until the run on screen has played to its end (or the learner skips to the end); then each shows a tick or a cross. Hovering a cross gives the reason.
- Choosing a chip shows that case: its room before a run, its replay afterwards. The console, the plot, the recorder strip and the checks list follow the chosen case, and the checks list names it.
- The checks apply to every case that has none of its own. The lab passes when every judged case passes, or `require` of them. `onResult` fires once per run, with one entry per case in `result.variants`.
- A syntax error, or anything else that stops the program, counts in the case it happened in. Stop ends the whole run and nothing is judged.
- Three to five cases is the intended size. Three 4.4 s cases compute in well under a tenth of a second.
- On a real robot there is one world: the variants are ignored.

### The same function, different arguments

A chip shows its `call` beside the label when it is 22 characters or shorter. A longer one, such as `report(SMALL, (0, 5), (4, 3))`, is left off so that the chips stay in one row: give those variants a `label`, and the call is in the chip's tooltip.

A lab where the learner writes a function ends its starter with a marked block, and each variant's `call` takes that block's place:

```mdx
<CodeLab
  id="forward-function"
  kind="rover"
  scene="open-floor"
  variants={[
    { label: "Half a metre", call: "forward(0.5)" },
    { call: "forward(1)" },
  ]}
  checks={[{ type: "expr", python: "sim.stopped and sim.collisions == 0", label: "Ends stopped, without touching anything" }]}
  starter={`
    def forward(metres):
        robot.wheels(0.5, 0.5)
        sleep(metres / 0.25)
        robot.stop()

    # Try it (each check run replaces the lines below with its own test):
    forward(0.3)
  `}
/>
```

A case with a `call` runs the program up to the comment line that starts `# Try it`, then the call. If the learner has deleted the comment, the whole program runs and then the call. A case without a `call` runs the program as written. The chip shows the call next to its label.

## Notes: something to say beyond the checks

A check says whether the run did the job. A note says something the lesson noticed about how: a sign the wrong way round, a rate that was always zero, a function that works and is written in a way that will not last. Notes are for the lab, not for one check, and a run that passes can get one.

```tsx
notes={[
  { when: "sim.off_tape > 0.5 and 's[0]-s[-1]' in sim.source.replace(' ', '')", on: "fail", text: "Your rover turned away from the darker side. Check the sign." },
  { when: "'s[2]' in sim.source or 's[1]' in sim.source", text: "Use the outer pair, `s[0]` and `s[-1]`, so it works on any number of sensors." },
  { when: "KP >= 10", on: "fail", text: "At `KP = {KP}`, a reading that is 1 cm out moves the speed command by {KP * 0.01:.2f} m/s." },
]}
```

- `when` is a Python expression, evaluated after the run exactly as an [`expr`](#expr) check is: the learner's own variables and functions, `math`, and `sim`. `sim.source` is the program's text.
- A note is worked out after the checks, so it can ask how they went: `sim.checks` is a list with `True` or `False` for each of the lab's checks, in order. `when: "sim.checks[0] and not sim.checks[1] and abs(sim.height - 10) <= 0.2"` is a lift that never went over and settled, but late; with `> 0.2` it never settled. An `expr` check has no `sim.checks`.
- Three ways a note can know something, each used in [lesson 5.5's and 5.6's labs](#lesson-55s-lab): a variable as the program left it (`rate == 0`, `abs(total) < 0.1`), the program's text (`sim.source`), and a recorded series (`max(sim.values('height'))`).
- `text` is filled in by Python as an f-string, so it can quote values. Code between backticks is set in the code font.
- `on: "fail"` says it only when the case did not pass, `on: "pass"` only when it did. Without `on`, whenever `when` is true and the program ended without an error.
- `on: "error"` is for a program that stopped with an error, where no check is judged: the note stands under the error. `sim.error` is the kind of error, as text: `"IndexError"`, `"NameError"`, `"TypeError"`, or `"Stuck"` for a loop that never ended. `when: "sim.error == 'IndexError' and '>= len(grid' not in sim.source"` is a learner who deleted the test for the map's edge. The names the program made before it stopped can be read as ever.
- Every note whose `when` holds is listed under the checks, in the order written, once the run has played to its end. With variants each case has its own. They come back in `result.notes`.
- A `when` that raises says nothing. A note never changes whether the run passed.
- A program that plots its state gets up to two notes from the lab itself under a failed run, ahead of yours: a state it never left, and states that change many times a second. See [What the lab says about the states by itself](#what-the-lab-says-about-the-states-by-itself).

## The run log

For a lab where the learner tunes numbers. `log={["KP", "KD"]}` puts a table under the code. Every run adds a row on top: the value each of those variables had when the program ended, each check in a few words with a tick or a cross ("laps 11.7 s and 11.4 s", "spread 0.02", "settled by 2.3 s"), and the case the row describes.

```mdx
<CodeLab
  id="park-with-a-gain"
  kind="rover"
  scene="dock-wall"
  log={["KP"]}
  maxTime={6}
  checks={[
    { type: "settles", signal: "range-true", target: 0.3, tolerance: 0.02, by: 3 },
    { type: "trace", signal: "speed", stat: "std", after: 3, max: 0.05, label: "Wheels calm once parked", fail: "The wheel speed wobbled by about {value:1} m/s after parking. Your gain multiplies the sensor's noise." },
    { type: "no-collisions" },
  ]}
  variants={[
    { label: "Empty" },
    { label: "Package on", payload: true },
    { label: "Box that moves", scene: "moving-box", maxTime: 12, checks: [{ type: "no-collisions" }, { type: "trace", signal: "range-true", stat: "final", near: 0.3, tolerance: 0.05, label: "Back at 0.30 m when the box stops" }] },
  ]}
  starter={`
    KP = 4        # m/s of speed for each metre of error

    while True:
        error = robot.range() - 0.30
        robot.drive(KP * error, 0)
        plot("error", error)
        sleep(0.05)
  `}
>
  Park 0.30 m from the wall. Try a gain of 1, then 10, then 50.
</CodeLab>
```

- A logged name is a variable the program sets at its top level to a number, `True`, `False` or a word. A name the program never sets has no column in that row, and a run that sets none of them adds no row.
- Tapping a row puts its values back into the code: each name's top-level line gets the row's value, and a comment on the line stays. The row that matches the code on screen is marked.
- Running the same program twice adds one row. The newest 20 rows are kept, in the browser, with the code: two labs that share a `storageKey` share a log.
- A run stopped by hand adds nothing. A run that ended in an error adds a row with its values and no results.
- With two or more names, three runs in a row that each changed more than one of them get a line above the table: "Your last 3 runs each changed more than one number." It goes when the next run changes one.
- With variants, a row describes one case: the first that passed when the run passed, otherwise the first that did not. With a [project](#projects-one-press-many-worlds), a race's row carries a flag.
- The log takes 156 px under the editor, out of the lab's height.

## Tracks, laps and par

A track is a closed loop of tape with a start line. The scenes `test-loop` (and `test-loop-clockwise`), `race-a` and `race-b` are tracks, and so is `track-<seed>` for any seed in the course's pool: `track-12` is the track the generator makes from seed 12, with the cargo rover on it. On a track:

- The picture has a start line, and the strip above it is a stopwatch: the lap being driven ("Lap 2 7.1 s"), the lap before it, and the track's par where it has one. Every lap counts from the line, the first from a standing start.
- `{ type: "laps", count: 2, maxLapTime: 11.9 }` asks for two laps, each of 11.9 s or less. `maxLapTime: "par"` uses the track's own par. The run ends when the last lap asked for crosses the line, so a program that loops for ever still finishes: the status is `ok` and the console says "All 2 laps are done, so the run ends here." Give `maxTime` room for a slow rover: a lap that is too slow should fail on its time, not on the cap.
- `{ type: "stays-on-line", maxOff: 0.5 }` fails a run whose sensor bar is off the tape (its middle more than 6 cm from the tape's) for longer than half a second at a stretch.
- Par is the first lap of the course's reference follower (`kp 3`, `kd 0.4`, 0.5 m/s, cargo rover, no noise) plus 5%, rounded to a tenth: 17.7 s on `race-a`, 20.4 s on `race-b`. A generated track's par is worked out the same way the first time the track is used, in about 15 ms.
- The cargo rover is `rover="cargo"` on the lab, or `rover: "cargo"` on one case.

```mdx
<CodeLab
  id="tune-the-cargo-rover"
  kind="rover"
  scene="test-loop"
  lesson="5.7"
  toolbox={["line_error"]}
  log={["KP", "KD"]}
  maxTime={26}
  checks={[
    { type: "laps", count: 2, maxLapTime: 11.9, label: "Two laps, each under 11.9 s" },
    { type: "stays-on-line", maxOff: 0.5 },
  ]}
  variants={[
    { label: "Anticlockwise", rover: "cargo" },
    { label: "Clockwise", scene: "test-loop-clockwise", rover: "cargo" },
    { label: "Crate off", checks: [] },
  ]}
  notes={[{ when: "max(sim.values('speed')) < 0.45", on: "fail", text: "Keep 0.5 m/s and calm the weave with `KD`." }]}
  starter={`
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
  `}
  solution={`
    from toolbox import line_error

    KP = 3
    KD = 0.4

    prev = line_error()
    while True:
        error = line_error()
        rate = (error - prev) / 0.02
        robot.drive(0.5, KP * error + KD * rate)
        plot("error", error)
        prev = error
        sleep(0.02)
  `}
>
  Two laps each way, each under 11.9 s.
</CodeLab>
```

What the lap checks say:

| When | Text |
| --- | --- |
| Passed | Laps of 11.7 s and 11.4 s. (one lap: "A lap of 24.5 s."; three: "Laps of 16.8, 16.6 and 16.6 s.") |
| A lap over the limit | Lap 1 took 13.5 s; the limit is 11.9 s. (against par: "Lap 2 took 21.1 s; par is 17.7 s.") |
| A lap over by hundredths | Lap 1 took 11.94 s; the limit is 11.9 s. |
| Too few laps by the cap | Finished 1 of 2 laps before the 26 s time limit. (none: "No lap was finished before the 26 s time limit.") |
| On the tape | On the tape all the way. |
| Off it for too long | Left the tape at 3.1 s, on a left-hand curve. ("on a right-hand curve", "on a straight") The time is when the bar left the tape, not when the half second ran out. |

## Projects: one press, many worlds

A project is a second button beside Run. Run practises in the lab's own cases. The project's button runs the program in the project's worlds, all of them, and only that passes the lab.

```mdx
<CodeLab
  id="the-race"
  kind="rover"
  scene="race-a"
  rover="cargo"
  lesson="5.8"
  toolbox={["line_error"]}
  log={["KP", "KD"]}
  maxTime={75}
  checks={[
    { type: "laps", count: 3, maxLapTime: "par" },
    { type: "stays-on-line", maxOff: 0.5 },
  ]}
  variants={[{ label: "Race A" }, { label: "Race B", scene: "race-b" }]}
  project={{ label: "Race", noun: "Track", tracks: 3 }}
  realism={{ label: "Real sensors", noise: { line: 0.03 } }}
  starter={`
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
  `}
>
  Practise on the two tracks, then press Race.
</CodeLab>
```

| Field | What it does |
| --- | --- |
| `label` | What the button says: "Race". |
| `noun` | What one world is called. "Track" names the chips "Track 1", "Track 2" and words the progress line and the verdict. Defaults to "Case". |
| `variants` | The worlds, written out as a lab's `variants` are: ten rooms, twenty seeds. Ten to twenty is the intended size. |
| `tracks` | Instead of `variants`: this many generated tracks, drawn afresh from the pool each time the button is pressed, each with the cargo rover and its own par. |
| `rooms` | Instead of `variants` or `tracks`: this many generated rooms for the robot vacuum, drawn afresh from the pool each time. See [Rooms for a project](#rooms-for-a-project-rooms). |
| `buildings` | Instead of `variants`, `tracks` or `rooms`: this many generated buildings for the rover with an arm. The same ones come back until the learner asks for new ones, and a report takes the place of the chips. See [Buildings for a project](#buildings-for-a-project-buildings). |
| `seeds` | The seeds `tracks` (or `rooms`, or `buildings`) draws from. For tracks it defaults to the course's race pool, `RACE_SEEDS` in `src/lib/python/scenes.ts`: 30 of the 36 generated tracks. On each of them the reference pairs (kp 3 with kd 0.4, kp 4 with kd 0.6) lap three times inside par with at least 0.6 s to spare, and no follower without D does. The six left out are tracks where a P-only follower can just meet par. |
| `checks`, `maxTime` | What a world of the project has to do, and its cap. Default to the lab's. |
| `require` | How many of the worlds have to pass. Defaults to all of them. A check with `always: true` has to hold in every world all the same. |

How it behaves:

- The worlds are worked out one after another in the background while the first plays. The status line counts them: "Running. Track 2 of 3". Stop cancels the whole run and nothing is judged.
- The learner always sees a run played before a verdict: the chips and the checks are decided when playback of the world on screen reaches its end, at whatever speed, or at once with "Skip to the result".
- The verdict is in the project's words: "Passed on all 3 tracks", "2 of 3 tracks passed." When enough worlds passed and one broke a check marked `always`: "8 of 10 rooms passed. Room 4: fell at 47.0 s." When fewer passed than it takes, or several broke one: "5 of 10 rooms passed. 1 room ended in a fall. 2 rooms got stuck."
- An ordinary Run in a lab with a project is practice. It is checked and logged as usual, its result has `run: "practice"`, and it does not call `onPass`: the status line says "Passed in both cases. Now press Race." In a lesson, the Continue button asks for the project: "Press Race and pass all 3 tracks to continue."
- A replay link made after a race carries the seeds of all its tracks and the one that was showing. No checks travel in a link, so the replay runs for the lab's `maxTime` where the race stopped at the finish line.

## The lift: a motor lab that reads in centimetres

Lessons 5.5 and 5.6 use the package lift of chapter 2 as a motor lab: the gearmotor on its test board winds a cord onto a spool, and the cord raises a platform beside a ruler. The motor is the lab's usual motor. What the lift adds is a picture, a scene that says its angle as a height, a lane for what the motor was given, and a shaded gap on the chart.

| Scene | What is in it | Target |
| --- | --- | --- |
| `lift-empty` | The empty platform. The shaft speed settles at 2.2 rad/s per volt with a time constant of 0.25 s, the input is limited to ±6 V, and nothing pulls back. The spool's radius is 2 cm, so the platform is 2 cm up for each radian. | 10 cm (angle 5 rad), band ±2 mm (0.1 rad) |
| `lift-package` | The same lift with the package on the platform: a load that pulls back as much as 1.5 V does, all the time. | the same |

Both scenes have `visual: "spool"` and `shown: { name: "height", unit: "cm", scale: 2 }`, call the line on the chart "10 cm shelf", and show 3 s (`lift-empty`) or 4 s (`lift-package`) of chart before a run. `motor.MAX_INPUT` is 6 in both, and a command beyond ±6 V is cut to it.

The program is the same Python as in any motor lab: `motor.angle()` is in radians and `motor.set()` in volts. The lessons' programs turn the angle into centimetres themselves (`error = 10 - motor.angle() * 2`). The scene changes how the lab shows the angle, not what the program reads.

To change one thing, name the scene as the base: `scene={{ base: "lift-package", duration: 5 }}`. Do not give `params` this way unless you give all five (`gain`, `tau`, `maxInput`, `deadband`, `load`): an object scene's `params` replaces the whole set, and a field left out goes back to the plain motor's (12 V, no load), not the lift's.

### The picture: `visual: "spool"`

The picture is built from chapter 2's parts (the board, the gearmotor, the spool and the shelves of `src/components/robot/motor-bench/art.tsx`) in `src/components/codelab/lift.tsx`, at true size:

- A ruler is printed on the board to the right of the platform: a mark for each centimetre and the numbers 0, 5, 10 and 15. The platform is a blue tray with a pointer at the ruler, level with its upper face, so the height can be read off.
- A dashed yellow line with an arrow marks the height to reach, from the shelf at that height across to the ruler. It turns green while the platform is within the scene's `tolerance` of it.
- There are three shelves: the floor the platform starts on, the shelf to reach, and one above it. The package's top meets the upper shelf when the platform is 12 cm up, which is what lesson 5.5's first step means by "the package would have hit the shelf above".
- A scene whose `params.load` is above zero has the package on the tray.
- The simulation has no shelf and no floor in it: the angle goes where the program drives it, and the chart, the header and the checks say that number. The picture stops the platform where the real thing would stop (the package under the upper shelf at 12 cm, the empty platform's hook under the spool at 15 cm, the tray on the floor at 0) and marks the contact with a short red bar. Task 1 of lesson 5.6 with `total = total + error` reads 23.7 cm on the chart, and in the picture the package is pressed against the upper shelf.
- The picture takes 40% of the stage's width, between 148 and 224 px. On a 390 px screen it is 148 by 231 px and the ruler's numbers keep their size. It has no animation of its own: it shows the moment playback is at, as the dial does.
- The picture is always the 2 cm spool and the 15 cm ruler, with the marked shelf drawn at `target` × 2 cm. It has only been looked at with the mark at 10 cm.

### A height, not an angle: `shown`

`shown: { name, unit, scale }` on a motor scene in `mode: "position"` says how the lab shows the angle: `scale` of the unit for each radian, under that name. The two lift scenes have `{ name: "height", unit: "cm", scale: 2 }`. With it:

- The chart's axis reads "Height (cm)", and the line, the band, the curve and the [ghosts](#ghosts-of-earlier-runs) are drawn in centimetres.
- The header reads "Height 9.96 cm" where a bench motor reads "Angle 4.98 rad". "Input" stays in volts.
- `settles`, `overshoot` and `trace` on the angle say centimetres in their label, their hint and their message.
- In a `fail` text, `{value}` is in centimetres.
- In an `expr` check or a note, `sim.height` is the final height in centimetres, and `sim.values("height")` and `sim.trace("height")` are the whole run in centimetres. `sim.angle` and `sim.values("angle")` are still radians.
- `measure="height"` (or `"angle"`) hands a `<PredictPanel>` the final height in centimetres.

A check can be written either way. These two pairs decide the same and say the same, to the letter:

```tsx
// On the angle, in radians, as the chapter plan writes them:
{ type: "overshoot", signal: "angle", target: 5, maxPercent: 3, label: "Never above 10.3 cm" }
{ type: "settles", signal: "angle", target: 5, tolerance: 0.1, by: 1.3, label: "Within 2 mm of 10 cm from 1.3 s on" }

// On the scene's own signal, in centimetres:
{ type: "overshoot", signal: "height", target: 10, maxPercent: 3, label: "Never above 10.3 cm" }
{ type: "settles", signal: "height", target: 10, tolerance: 0.2, by: 1.3, label: "Within 2 mm of 10 cm from 1.3 s on" }
```

Write them in centimetres when the lesson talks in centimetres: the numbers in the check are then the numbers on the ruler. What the learner reads:

| Check | Outcome | Message |
| --- | --- | --- |
| `overshoot` | passes | "Peak overshoot 0.8%." |
| `overshoot` | too far | "Reached 12.02 cm, which is 2.02 cm past 10 cm. The limit is 0.3 cm past (3% of the step)." |
| `settles` | passes | "Within ±0.2 cm from 0.88 s on." |
| `settles` | settled late | "The height only stayed within ±0.2 cm of 10 cm from 1.71 s on. It has to get there by 1.3 s." |
| `settles` | ended outside the band | "The height ended at 5.86 cm, which is 4.14 cm away from 10 cm." |
| `settles` | never inside the band | "Never got within 0.2 cm of 10 cm. The closest was 8.68 cm." |
| `trace`, `stat: "final"` | passes | "Final height is 10.08 cm." |
| `trace`, `stat: "final"` | misses | "Final height is 9.01 cm, which is 0.99 cm away from 10 cm." |

Without a `label` the lab writes "Overshoot under 3%", "Height settles at 10 cm by 1.3 s" and "Final height within ±0.2 cm of 10 cm", with hints in centimetres too.

- `speed` and `input` are not the angle and keep their own numbers: rad/s and volts.
- The name is one word and cannot be `angle`, `speed` or `input`; `scale` is above zero; the scene is in `mode: "position"`. Anything else shows the "This code lab is set up wrong" panel with the reason.
- A motor scene without `shown` reads exactly as it did before: the dial or the weight, radians, the same sentences.

### What the motor was given: the `command` lane

`recorder={["command"]}` gives a motor lab a strip under the picture with one lane: the input the motor got, step by step, as orange steps about a zero line. The two dashed lines are the scene's limit, labelled "6 V" and "−6 V" on the lift. Where the input is at the limit, a dark cap runs along the line, so a command pinned at 6 V for half a second is plain to see. The number beside the lane is the input at the moment playback is at ("6.0 V"), and a press or a drag on the lane goes to that moment, as on any lane.

- The lane shows what reached the motor: the program's command after it was cut to the limit. It needs nothing from the program.
- To show what the program asked for before the cut, plot it and ask for that lane as well: `plot("command", command)` and `recorder={["command", "plot:command"]}`.
- A motor lab has no strip unless it asks for one. The lane is 42 px tall, and the lab grows by the strip's height, as with any recorder.
- Lesson 5.6's first hint for task 2 names the lane ("Look at the command lane: it sits at 6 V for the first half second"), so both of its task labs ask for it.

### The gap to the line, shaded: `shade`

`scene={{ base: "lift-package", shade: true }}` fills the space between the curve and the target line, in violet, the colour `<GainSweep>` uses for `show: ["area"]`. It follows playback, so the area grows as the run plays. It works on any motor scene in `mode: "position"`, with or without `shown`, and the chart's description for screen readers says the gap is shaded.

### Lesson 5.5's lab

The plan's starter has its comments at the ends of the lines, up to 76 characters wide. A phone's code pane holds about 37, so here each comment is on a line of its own, above the line it explains.

```mdx
<CodeLab
  id="the-d-term-lift"
  kind="motor"
  scene="lift-empty"
  maxTime={3}
  ghosts={3}
  recorder={["command"]}
  checks={[
    { type: "overshoot", signal: "angle", target: 5, maxPercent: 3, label: "Never above 10.3 cm" },
    { type: "settles", signal: "angle", target: 5, tolerance: 0.1, by: 1.3, label: "Within 2 mm of 10 cm from 1.3 s on" },
  ]}
  notes={[
    { when: "KD != 0 and rate == 0", on: "fail", text: "Peaked at {max(sim.values('height')):.1f} cm: your rate was 0 on every pass. Use `prev` before you update it." },
    {
      when: "max(sim.values('height')) > 12.3 and ('prev-error' in sim.source.replace(' ', '') or KD < 0)",
      on: "fail",
      text: "Peaked at {max(sim.values('height')):.1f} cm. While the error shrinks, the D term should pull back, not push.",
    },
    {
      when: "KD > 0.5 and max(sim.values('height')) < 9.8 and sim.speed > 0",
      on: "fail",
      text: "Too much braking: it was {10 - sim.height:.1f} cm short at {sim.time:.0f} s and still creeping up.",
    },
  ]}
  hints={[
    "Without D it peaks at 12 cm. Add a little braking and run; add more if it still goes over.",
    "Try 0.1, 0.25 and 0.5 and compare the ghosts: one goes over, one crawls in.",
    "`KD = 0.25`",
  ]}
  starter={`
    # volts for each cm below the mark
    KP = 1.5
    # volts for each cm/s of change
    KD = ___

    prev = 10 - motor.angle() * 2
    while clock() < 3:
        # cm below the 10 cm mark
        error = 10 - motor.angle() * 2
        # cm/s: negative while closing in
        rate = (error - prev) / 0.02
        motor.set(KP * error + KD * rate)
        plot("height", motor.angle() * 2)
        prev = error
        sleep(0.02)
  `}
  solution={`
    # volts for each cm below the mark
    KP = 1.5
    # volts for each cm/s of change
    KD = 0.25

    prev = 10 - motor.angle() * 2
    while clock() < 3:
        # cm below the 10 cm mark
        error = 10 - motor.angle() * 2
        # cm/s: negative while closing in
        rate = (error - prev) / 0.02
        motor.set(KP * error + KD * rate)
        plot("height", motor.angle() * 2)
        prev = error
        sleep(0.02)
  `}
>
  Fill in the gain of the D term.
</CodeLab>
```

The three notes, and how each knows:

| The learner wrote | The note | How it is done |
| --- | --- | --- |
| `prev = error` above the `rate` line | "Peaked at 12.0 cm: your rate was 0 on every pass. Use \`prev\` before you update it." | Variables after the run. With `prev` updated first, `rate` is exactly 0 on every pass, the last one too, so `rate == 0` when the program ends. `KD != 0` keeps the note away from a run with no D term at all. |
| `rate = (prev - error) / 0.02`, or a negative `KD` | "Peaked at 15.4 cm. While the error shrinks, the D term should pull back, not push." | The program's text or a variable, and the series. `sim.source` with its spaces taken out holds `prev-error`, or `KD` is below zero; and the highest point of `sim.values('height')` is above 12.3 cm, higher than no D term at all would go. |
| `KD = 2` | "Too much braking: it was 1.3 cm short at 3 s and still creeping up." | The series and the final values. The height never reached 9.8 cm, and `sim.speed` is still above zero at the end. `KD = 1` gets it too: "0.2 cm short". |

All three have `on: "fail"`, and each quotes the run's own number, so the note names what the learner has just watched. The step's first lab (P alone, read-only, running by itself) is the same lab without checks:

```mdx
<CodeLab
  id="the-d-term-p-only"
  kind="motor"
  scene="lift-empty"
  readOnly
  autoRun
  maxTime={3}
  recorder={["command"]}
  starter={`
    # volts for each cm below the mark
    KP = 1.5

    while clock() < 3:
        # cm below the 10 cm mark
        error = 10 - motor.angle() * 2
        motor.set(KP * error)
        plot("height", motor.angle() * 2)
        sleep(0.02)
  `}
/>
```

### Lesson 5.6's labs

**Step 1, the run that fails.** Read-only, running by itself, with the gap shaded. It rises to 9.07 cm and rests at 9.00 cm.

```mdx
<CodeLab
  id="the-i-term-sag"
  kind="motor"
  scene={{ base: "lift-package", shade: true }}
  readOnly
  autoRun
  maxTime={4}
  recorder={["command"]}
  starter={`
    KP = 1.5
    KD = 0.25

    prev = 10 - motor.angle() * 2
    while clock() < 4:
        error = 10 - motor.angle() * 2
        rate = (error - prev) / 0.02
        motor.set(KP * error + KD * rate)
        plot("height", motor.angle() * 2)
        prev = error
        sleep(0.02)
  `}
/>
```

**Step 8, task 1: the running total.** `storageKey` is what task 2 shares. The scene's `duration: 5` makes the chart 5 s wide before the first run, since the program runs for 5 s.

```mdx
<CodeLab
  id="the-i-term-total"
  storageKey="the-i-term-lift"
  kind="motor"
  scene={{ base: "lift-package", duration: 5 }}
  maxTime={5}
  ghosts={3}
  recorder={["command"]}
  checks={[{ type: "trace", signal: "angle", stat: "final", near: 5, tolerance: 0.1, label: "Ends within 2 mm of 10 cm" }]}
  notes={[
    { when: "sim.height < 9.8 and abs(total) < 0.1", on: "fail", text: "Ended at {sim.height:.1f} cm: is the total adding up? It was only {total:.2f} when the run ended." },
    { when: "max(sim.values('height')) > 15", on: "fail", text: "Peaked at {max(sim.values('height')):.1f} cm. Each pass should add the error times the 0.02 s the pass lasts." },
  ]}
  hints={[
    "Each pass, the total should grow by this pass's error times the time between passes.",
    "The loop runs every 0.02 s. So add `error * 0.02` to what the total already was.",
    "`total = total + error * 0.02`",
  ]}
  starter={`
    # volts for each cm below the mark
    KP = 1.5
    # volts for each cm/s of change
    KD = 0.25
    # volts for each cm x s added up
    KI = 1.0

    prev = 10 - motor.angle() * 2
    # error added up over time, cm x s
    total = 0
    while clock() < 5:
        error = 10 - motor.angle() * 2
        rate = (error - prev) / 0.02
        # add this pass's error x time
        total = ___
        command = KP * error + KD * rate + KI * total
        motor.set(command)
        plot("height", motor.angle() * 2)
        prev = error
        sleep(0.02)
  `}
  solution={`
    # volts for each cm below the mark
    KP = 1.5
    # volts for each cm/s of change
    KD = 0.25
    # volts for each cm x s added up
    KI = 1.0

    prev = 10 - motor.angle() * 2
    # error added up over time, cm x s
    total = 0
    while clock() < 5:
        error = 10 - motor.angle() * 2
        rate = (error - prev) / 0.02
        # add this pass's error x time
        total = total + error * 0.02
        command = KP * error + KD * rate + KI * total
        motor.set(command)
        plot("height", motor.angle() * 2)
        prev = error
        sleep(0.02)
  `}
>
  Fill in the running total.
</CodeLab>
```

| The learner wrote | The note | How it is done |
| --- | --- | --- |
| `total = error * 0.02`, or `total = 0` left inside the loop | "Ended at 9.0 cm: is the total adding up? It was only 0.02 when the run ended." | A variable after the run. The package needs a total of 1.5 (1.5 V at `KI = 1`); a `total` under 0.1 with the height still short never added up. |
| `total = total + error` | "Peaked at 23.7 cm. Each pass should add the error times the 0.02 s the pass lasts." | The series: no right total sends the package above 15 cm. |

**Step 9: the prediction on task 1's run, then task 2.** One lab does both. It has task 1's `storageKey` and an `id` of its own, and it sits inside the `<PredictPanel>`:

```mdx
<PredictPanel
  question="Why did the package fly to 12 cm before settling?"
  options={[
    { label: "The I term piled up while the motor was already at full power on the way up", correct: true },
    { label: "The D term is too big", feedback: "D was the same in 5.5 and did not overshoot. Something new is pushing." },
    { label: "The package is too heavy", feedback: "Heavier would sag more, not shoot higher." },
  ]}
  explain="For the first half second the motor is at its 6 V limit, and the error is large the whole time, so the total piles up. When the package reaches 10 cm, the total is worth 4.6 V, three times what the package needs, and it takes a second or more to drain."
>
  <CodeLab
    id="the-i-term-windup"
    storageKey="the-i-term-lift"
    kind="motor"
    scene={{ base: "lift-package", duration: 5 }}
    maxTime={5}
    ghosts={3}
    recorder={["command"]}
    checks={[
      { type: "overshoot", signal: "angle", target: 5, maxPercent: 5, label: "Never above 10.5 cm" },
      { type: "settles", signal: "angle", target: 5, tolerance: 0.1, by: 2, label: "Within 2 mm of 10 cm from 2 s on" },
    ]}
    notes={[
      {
        when: "sum(1 for line in sim.source.split('\\n') if line[:1] in (' ', '\\t') and line.replace(' ', '').startswith(('total=', 'total+='))) >= 2",
        text: "Your total is updated on two lines. Keep only the one under the `if`.",
      },
      {
        when: "any(line.strip().startswith('if') and line.count('MAX_INPUT') == 1 and 'abs' not in line for line in sim.source.split('\\n'))",
        text: "This works here because the command is never at −6 V. Write `abs(command)`, so the total also stops adding up when the motor is flat out the other way.",
      },
    ]}
    hints={[
      "Where does the total pile up? Look at the command lane: it sits at 6 V for the first half second.",
      "Work out the command first. Then add to the total only if the command is inside the motor's limit.",
      "`if abs(command) < motor.MAX_INPUT:` and, under it, `total = total + error * 0.02`",
    ]}
    starter={`
      # volts for each cm below the mark
      KP = 1.5
      # volts for each cm/s of change
      KD = 0.25
      # volts for each cm x s added up
      KI = 1.0

      prev = 10 - motor.angle() * 2
      # error added up over time, cm x s
      total = 0
      while clock() < 5:
          error = 10 - motor.angle() * 2
          rate = (error - prev) / 0.02
          # add this pass's error x time
          total = total + error * 0.02
          command = KP * error + KD * rate + KI * total
          motor.set(command)
          plot("height", motor.angle() * 2)
          prev = error
          sleep(0.02)
    `}
    solution={`
      # volts for each cm below the mark
      KP = 1.5
      # volts for each cm/s of change
      KD = 0.25
      # volts for each cm x s added up
      KI = 1.0

      prev = 10 - motor.angle() * 2
      # error added up over time, cm x s
      total = 0
      while clock() < 5:
          error = 10 - motor.angle() * 2
          rate = (error - prev) / 0.02
          command = KP * error + KD * rate + KI * total
          # only while the motor has room
          if abs(command) < motor.MAX_INPUT:
              total = total + error * 0.02
          motor.set(command)
          plot("height", motor.angle() * 2)
          prev = error
          sleep(0.02)
    `}
  >
    Run your program once more as it is. Then work out the command first, and add to the total only while the command is inside the motor's limit.
  </CodeLab>
</PredictPanel>
```

What the learner meets, in order:

1. The lab opens with the program they wrote in task 1, because of the `storageKey`. Its Run button reads "Make your prediction first".
2. They pick an answer and press "Lock it in" on the lesson bar. The panel says "Locked in. Now run it and watch."
3. They press Run. Task 1's program runs again, here: the package goes to 11.97 cm, the command lane shows the motor at 6 V until 0.52 s, and both of task 2's checks fail ("Reached 11.97 cm, which is 1.97 cm past 10 cm. The limit is 0.5 cm past (5% of the step)."). When playback ends the panel shows which answer was right and the explanation.
4. They change the program. The step opens when both checks pass: the panel's gate was met by the first run, and the lab's own gate needs the pass.

The lab's `starter` is task 1 solved. It is what a learner sees who arrives with nothing stored (another browser, or task 1 skipped), and what "Restore starter code" in this lab goes back to. Task 2's two notes have no `on`, so the `abs` one is said on a run that passes:

| The learner wrote | The note | How it is done |
| --- | --- | --- |
| `if command < motor.MAX_INPUT:` | "This works here because the command is never at −6 V. Write \`abs(command)\`, so the total also stops adding up when the motor is flat out the other way." | The program's text: a line that starts with `if`, names `MAX_INPUT` once and has no `abs`. A limit tested from both sides (`if -motor.MAX_INPUT < command < motor.MAX_INPUT:`) names it twice and gets no note. The run passes both checks; the note is under them. |
| the old `total = ...` line left in above the new ones | "Your total is updated on two lines. Keep only the one under the \`if\`." | The program's text: two or more indented lines begin `total =` or `total +=`. The first `total = 0`, above the loop, is not indented and is not counted. The run peaks at 12.17 cm and fails both checks. |

A note that needs to know which checks passed can ask: `sim.checks` is a list of true and false in the order of the lab's `checks` (see [Notes](#notes-something-to-say-beyond-the-checks)).

### The lift, as built

Every number here is what the lab's own simulator gives, read off the recording 100 times a second as the checks read it. `scripts/test-lift.mjs` (`pnpm test:lift`) holds each of them. "Settles" is the moment from which the height stays within 2 mm of 10 cm.

Lesson 5.5, `lift-empty`, 3 s, KP 1.5 unless said:

| Program | Highest point | Settles | The two checks |
| --- | --- | --- | --- |
| P alone (step 1), or `KD = 0` | 12.02 cm at 0.88 s | 1.83 s | over, late |
| P alone, `KP = 0.5` | 10.64 cm | 2.03 s | |
| P alone, `KP = 0.25` | 9.95 cm, never past the mark | 2.47 s | |
| `KD = 0.19` | 10.34 cm | in time | over |
| `KD = 0.20` to `0.37` | under 10.3 cm | by 1.3 s | pass |
| `KD = 0.25`, the reference | 10.08 cm | 0.88 s | pass |
| `KD = 0.38` | never past the mark | 1.33 s | late |
| `KD = 0.5` | never past the mark | 1.71 s | late |
| `KD = 1` | 9.77 cm at 3 s, still rising | never | late |
| `KD = 2` | 8.68 cm at 3 s, 1.32 cm short | never | late |
| `rate = (prev - error) / 0.02` | 15.39 cm | never; ends at 5.86 cm | over, late |
| `prev = error` above the `rate` line | 12.02 cm | 1.83 s | over, late |

Lesson 5.6, `lift-package`, KP 1.5, KD 0.25, KI 1 unless said:

| Program | Highest point | Where it ends | Checks |
| --- | --- | --- | --- |
| 5.5's reference, 4 s (step 1) | 9.07 cm at 1.26 s | rests at 9.00 cm | none |
| The same with `KP = 5` | 10.44 cm | rests at 9.70 cm | none |
| Task 1's reference, `total = total + error * 0.02`, 5 s | 11.97 cm at 1.25 s | 10.08 cm at 5 s; within 2 mm from 3.95 s | passes task 1; fails both of task 2's |
| `total = error * 0.02` | 9.09 cm | 9.01 cm, with `total` at 0.02 | fails |
| `total = 0` inside the loop | 9.09 cm | 9.01 cm | fails |
| `total = total + error` | 23.73 cm | 21.94 cm at 5 s | fails |
| Task 2's reference, with the condition | 10.14 cm | settles at 1.05 s | passes both, and task 1's |
| The condition without `abs` | 10.14 cm | settles at 1.05 s | passes both, with the note |
| The old line left in as well | 12.17 cm | | fails both, with the note |
| With the condition, `KI = 0.65` to `1.25` | under 10.5 cm | settles by 2 s | pass |
| With the condition, `KI = 0.5` | | within 2 mm only from 3.34 s | late |
| With the condition, `KI = 0.6` / `1.3` | | settles at 2.31 s / 2.06 s | late |
| With the condition, `KI = 1.5` | 10.56 cm | | over, late |

In task 1's reference run the motor is at 6 V until 0.52 s, and when the platform first reaches 10 cm, at 0.79 s, the total stands at 4.61 cm × s, which is 4.6 V at `KI = 1`: three times the 1.5 V the package needs.

Where this differs from the chapter plan (`docs/curriculum/chapters/05-feedback.md`), the plan's number is a rounding or a little off:

- Task 1's reference "ends at 10.0 cm": at 5 s it is at 10.08 cm, still coming down. It passes the check (within 2 mm) and has been inside the band since 3.95 s.
- The D gains that pass are 0.20 to 0.37 (the plan says about 0.2 to 0.35), and the I gains 0.65 to 1.25 (the plan says about 0.75 to 1.2).
- The reference settles at 0.88 s in 5.5 and 1.05 s in 5.6 (the plan says 0.87 s and 1.04 s). `KP = 5` peaks at 10.44 cm (the plan says about 10.5).

### The lift: things to know

- **The lab and `<GainSweep plant="lift">` are one motor.** Both use `Motor` from `src/lib/sim/control.ts` with the same numbers, and the same gains give the same run: 12.024 cm for P alone, 10.080 cm at `KD = 0.25`, 9.000 cm with the package. Two small things differ in how they are read. The lab's checks sample 100 times a second and GainSweep once per pass of its loop (0.02 s), so a settling time can read 0.01 s apart (1.83 s here, 1.84 s there). And with an I term, GainSweep uses the total in the same pass that adds to it, while the lessons' task 2 program works out the command first and so uses last pass's total: 10.138 cm and 1.05 s here against 10.130 cm and 1.04 s there. A lesson can quote either widget's number to one decimal without the other contradicting it.
- **`maxTime` is the program's own length.** The programs loop `while clock() < 3:` (or 4, or 5) under a `maxTime` of the same number. They end by themselves on the last pass, so the status line says "Finished in 3.00 s" and not that the time ran out.
- **One line is too wide for a phone.** `command = KP * error + KD * rate + KI * total` is 49 characters inside the loop, and a phone's code pane holds about 37, so it scrolls sideways there. It is kept on one line because the plan's hints and the step's text name it as one line.
- **`{value}` in a `fail` text is a height.** On `settles` it is where the platform was: the closest it came (never inside the band), where it ended (ended outside), or where it was at `by` (settled late, with `{time}` the moment it did settle). On `overshoot` it is the highest point, with `{time}` when. See [Checks](#checks).
- **The picture has limits and the numbers do not.** See [The picture](#the-picture-visual-spool).
- **Try it** on `/dev/tuning` (add `?preview=all` to see every step at once): its last five steps are these labs.

## Two labs, one program: `storageKey`

Give two labs the same `storageKey` and they are two views of one program: lesson 5.3's hold and knock labs, lesson 5.6's two tasks, lesson 6.2's and 6.3's two tasks. The rules:

- **The program and the [run log](#the-run-log) belong to the key.** Whatever the learner writes in one lab is in the other. On the same page that happens within half a second of the last keystroke, with no reload: the second lab's editor follows the first, and the first follows the second. A lab that mounts later (a later step) opens with the program as it stands. A lab with no `log` of its own leaves the key's log as it is.
- **Runs that failed, hints opened and the pass belong to each lab.** Passing task 1 does not pass task 2, does not open task 2's "Show solution", and does not count against task 2's hints. Each lab's gate on the lesson bar is its own, as it always was.
- **Each lab has its own `id`, `checks`, `notes`, `hints`, `starter` and `solution`.** Only what the learner wrote is shared.
- **Write the second lab's `starter` as the first lab solved.** With nothing stored, each lab shows its own starter: a learner who skipped task 1, or opens the lesson in another browser, starts task 2 from a program that works. The two starters may differ (5.6, 6.2) or be the same (5.3).
- **"Restore starter code" puts back the starter of the lab it is pressed in**, and the other lab follows: once the stored program is one lab's starter again, the record holds no program and each lab shows its own.
- **A `readOnly` lab takes no part.** It saves nothing and reads nothing, whatever its `storageKey`.
- **The two labs can be on different pages** (5.7 and 5.8 share `pd-line-follower`). There the second opens with what the first saved; nothing follows live, because only one is on the page.
- **Inside a `<PredictPanel>`** the second lab is locked until the prediction, then runs the shared program: that is how a lesson shows task 1's run again before asking for task 2. See [Lesson 5.6's labs](#lesson-56s-labs).
- **Say it in the lesson.** "This lab opens with your program from the first lab" spares the learner from wondering why their code is already there.

What is stored, under `setpoint:codelab:<storageKey>`: `code` and `log` for the key, and each lab's `failed`, `hints` and `passed`. The lab whose `id` is the key (5.3's first lab has no `storageKey`, and the second names the first's `id`) keeps its three at the top of the record, where a lab alone keeps them; any other lab keeps its own under `others[<id>]`.

### A lab that opens with an earlier lab's program: `program`

`program={{ lab: "follow-the-plan" }}` opens the lab with the last program of the learner's own that passed the lab called `follow-the-plan`, on this page or an earlier one. It is for a step that takes a finished program somewhere new: 8.5 puts a box on the route of the program the learner has just got to dock, and sends the program that goes round boxes to another place.

```tsx
<CodeLab id="follow-the-plan-box" program={{ lab: "follow-the-plan" }} readOnly gate="ran" starter={`...the reference...`} ... />
<CodeLab id="to-the-shelf" program={{ lab: "replan" }} starter={`...the reference...`} solution={`...`} ... />
```

- **`starter` is the course's version**: what the lab opens with for a learner who has not passed the other lab, or opens the lesson in another browser. Write it as that lab solved.
- **A `readOnly` lab follows.** Pass the other lab again with a changed program and this one has the new one, with no reload.
- **A lab that can be edited starts from a copy.** What the learner writes here is kept under this lab's own `id` and never touches the other lab's program. "Restore starter code" goes back to the program the lab opened with.
- **A tag beside `main.py`** says whose program it is: "Your program" or "The course's program", with ", read only" where it cannot be changed. It goes once the learner has edited the copy.
- Only a pass counts: a run of the learner's own file, not of `solution.py`, not practice in a lab with a project, and not in a `readOnly` lab. What they try after it passed does not change what is carried.
- **Or `storageKey`?** With `storageKey` two labs are one program, and a change in either is a change in both. Use it for tasks that grow one program. Use `program` when the first lab's program should stay as it was.

## States: text in `plot`, the state lane and the diagram

Chapter 6's programs keep the behaviour in charge in a variable and say so on every pass: `plot("state", state)`. The lab reads that one series for three things: a lane of coloured bands in the recorder strip, a diagram that lights up beside the picture, and the state checks.

```mdx
<CodeLab
  id="edge-cleaner"
  kind="rover"
  scene="edge-room"
  maxTime={30}
  recorder={["state", "range", "bumper"]}
  machine={{
    states: ["follow", "avoid"],
    arrows: [
      { from: "follow", to: "avoid", label: "range < 0.30 m" },
      { from: "avoid", to: "follow", label: "range > 0.45 m" },
    ],
    colours: { avoid: "orange" },
  }}
  checks={[
    { type: "no-collisions" },
    { type: "reach", goals: ["right", "top", "left", "home"], inOrder: true, label: "Once round the room" },
    { type: "visited", states: ["follow", "avoid"] },
    { type: "state-changes", max: 30, until: "home" },
  ]}
  starter={`
    state = "follow"

    while True:
        side = robot.scan()[27]      # distance to the wall on the right
        ahead = robot.range()        # distance to anything in front
        # Decide which behaviour is in charge: the first true condition wins.
        if ahead < 0.30:
            state = "avoid"
        elif side < 1.0:
            state = "follow"
        # Act on the decision.
        if state == "follow":
            robot.led(0, 1, 0)
            robot.drive(0.25, 3 * (0.20 - side))
        elif state == "avoid":
            robot.led(1, 0.6, 0)
            robot.drive(0, 2)
        plot("state", state)
        sleep(0.05)
  `}
  solution={`
    state = "follow"

    while True:
        side = robot.scan()[27]      # distance to the wall on the right
        ahead = robot.range()        # distance to anything in front
        # Switch to avoid under 0.30 m, and back only above 0.45 m.
        if state == "follow" and ahead < 0.30:
            state = "avoid"
        elif state == "avoid" and ahead > 0.45:
            state = "follow"
        # Act on the decision.
        if state == "follow":
            robot.led(0, 1, 0)
            robot.drive(0.25, 3 * (0.20 - side))
        elif state == "avoid":
            robot.led(1, 0.6, 0)
            robot.drive(0, 2)
        plot("state", state)
        sleep(0.05)
  `}
>
  One threshold flickers. Give "avoid" its own way back.
</CodeLab>
```

The starter goes round the room in 22.1 s and fails the last check: "80 changes of state, about 4 a second. The limit is 30." The solution is home at 22.3 s with "22 changes of state."

### Text in `plot`

`plot(name, value)` takes a number or a piece of text. A series is one kind or the other for the whole run:

| The program | What the learner gets |
| --- | --- |
| `plot("state", 1)` and later `plot("state", "follow")` | PlotKinds: `plot("state", ...) was given a number earlier and text now. Use one kind per series.` The line is marked. |
| `plot("gap", "wide")` and later `plot("gap", 0.3)` | PlotKinds: `plot("gap", ...) was given text earlier and a number now. Use one kind per series.` |
| A 25th different piece of text in one series | TooManyValues: `plot("state", ...) has been given 24 different pieces of text, and "s24" would be one more. A lane of bands is for a few names, such as the states of a state machine.` |

- A piece of text longer than 40 characters is cut to 40 and an ellipsis. `True` and `False` are still numbers (1 and 0), as before.
- Text is never charted. The Plot tab draws the series of numbers and counts only those in its badge. After a run that plotted only text it says: "`plot("state", ...)` was given text, which is drawn as bands of colour under the picture. A number you plot is charted here."
- The lab keeps a text series as the moments it changed, so plotting the state on every pass of a 600 s run costs nothing.
- `trace`, `settles` and `overshoot` are for numbers. Pointed at a text series (`signal: "plot:state"`) they read each value's place in the order the values first came (0, 1, 2), which is never what a lesson means. Use the state checks below, or an `expr` check: `sim.states`, or `sim.series("state")`, which gives `(time, text)` pairs.

### The state lane

`recorder={["state", ...]}` adds a lane named State: one band of colour for each stretch the program spent in a state, with the state's name inside the band where it fits. Under the lane is a legend: a coloured square and the name of every state the run has been in, the one in charge at the playback time in darker ink. A press or a drag on the lane goes to that moment, like any lane.

- The lane is drawn from the series called `"state"`. It is in the strip from the start, empty until the program plots a state, so the lab does not change height when it does.
- Any other text series can have a lane too: `"plot:mood"` draws `plot("mood", ...)` as bands, with the value at the playback time in the lane's value column (cut short when long, whole in its tooltip). Only the `"state"` lane has a legend.
- Colours are given in the order the states first appear: green, red, orange, violet, cyan, blue, yellow, then round again. On the arm's bench, where red, yellow and blue are items, the order is green, violet, orange, cyan, blue, red, yellow. With a `machine`, they follow the order of its `states` instead, and `colours` overrides any of them. These are the lane's colours and the diagram's. They are not read from `robot.led()`: if the lesson wants the band to match the status light, order the states or set `colours` to match.
- A very long run with many changes (the vacuum's 600 s) is a lane of thin stripes. It is still exact when scrubbed; the name inside a band is left out when the band is narrower than the name.
- `<FlightRecorder>` and `<ClipQuiz>` draw the same lane when their `lanes` include `"state"`. A `<FlightRecorder>` given no `lanes` shows `["state", "wheels"]` when the run plotted its state, and so does `/replay`. In a lesson, say the `lanes`: a recorder of a lab on the page is one lane taller after the first run with states than before it.
- One state should be one colour everywhere in a lesson. `<FlightRecorder source={{ lab: "that-id" }}>` takes the order and colours from that lab's `machine`. A replay link carries its lab's `states` and `colours` too, so `/replay` and a `<FlightRecorder>` of a link draw the lane as the lab did (a link made before links carried them goes by first appearance). A `<ClipQuiz>` does not know the lab: give it `states`, the same list as the lab's `machine.states`, and `colours` where the lab has them, or its colours go by order of first appearance and "turn" can be red in the clip and orange in the lab above it. A `<FlightRecorder>` takes both as well, and they win over the lab's or the link's.

```mdx
<ClipQuiz
  id="fell-in-escape"
  replay={{ scene: { base: "vacuum-practice", show: { coverage: true } }, seed: 27, duration: 58, code: `...` }}
  lanes={["state", "line", "wheels"]}
  states={["explore", "back up", "turn", "escape", "dash"]}
  question="Which state was the rover in when it went over the edge?"
  options={[
    { label: "escape: it was reversing, and its floor sensors only look ahead", correct: true },
    { label: "explore: the floor check was too slow", feedback: "Explore saw the edge earlier and backed off. Read the state lane in the last second." },
  ]}
  cause={{ t: 55.6, label: "Escape reverses onto floor no sensor has looked at." }}
/>
```

- In a clip or a recorder the floor is tinted when the scene says `show: { coverage: true }`, but there is no "Covered" number above the picture: that readout is the lab's.

### `machine`: the diagram beside the picture

```tsx
machine={{
  states: ["explore", "back up", "turn", "escape"],
  arrows: [
    { from: "explore", to: "back up", label: "bumper pressed" },
    { from: "explore", to: "turn", label: "range < 0.30 m" },
    { from: "back up", to: "turn", label: "0.3 s passed" },
    { from: "turn", to: "explore", label: "turned, and clear" },
    { from: "explore", to: "escape", label: "10 s, no progress" },
    { from: "escape", to: "turn", label: "0.6 s passed" },
  ],
  colours: { escape: "violet" },
}}
```

| Field | What it is |
| --- | --- |
| `states` | The names, top to bottom, exactly as the program writes them in `plot("state", ...)`. |
| `arrows` | `{ from, to, label }` for each rule that changes the state. `label` is the rule in a few words. |
| `colours` | Optional. A colour for a state by name: `"green"`, `"red"`, `"orange"`, `"violet"`, `"cyan"`, `"accent"` (blue) or `"yellow"`. States not named take the next colour in that order. |

What the learner sees:

- The diagram is the one `<StateMachineView>` draws (`StateDiagram` in `src/components/robot/state-machine/`), in the lane's colours. Before a run every box is outlined. As the run plays, the box of the state in charge is filled, each arrow flashes as it is taken and stays dark once it has been, and a box's dot fills once that state has had a turn. Scrubbing the run moves the diagram with it, backwards too.
- The lit box is the state named by `plot("state", state)` at the playback time. Nothing reads the program's text, so the diagram is only as true as the strings: a program in a state the diagram does not have gets a line under it, "The program is in 'lost', which the diagram does not have.", and a finished run that plotted no state gets "The diagram follows `plot("state", state)`."
- A change of state that matches no arrow lights the new box and flashes nothing. That is how to leave a rule off a crowded diagram.
- Where the lab is 1024 px wide or more (a lab in a lesson is 1120 px), the diagram stands beside the picture and the code column narrows from 5/11 to 2/5 of the lab. In a lesson that is 446 px of code, 46 characters to a line before the learner has to scroll sideways, against 54 without a diagram, and a picture 353 px wide against 609. Keep lines and trailing comments short in these labs. Below 1024 px the diagram goes under the picture and the lab grows by its height.
- The diagram is 292 px wide and 44 px for each box and each gap. Three states are 264 px with the panel's margins, four 352 px, five 440 px. Beside the picture, a lab grows only by what the diagram is taller than the picture's own 259 px: 5 px for three states, 93 px for four, 181 px for five. With three lanes in its strip, a lab in a lesson is 665 px tall without a diagram and 670, 758 and 846 px with one of three, four and five states. Under the picture (a lab 1000 px wide) the same labs are 929 px and 1,105 px for three and five states.
- An arrow to the next state down is straight, with its label beside it. Every other arrow leaves the right of its box and takes a lane 12 px wide at the diagram's right, which leaves less room for labels with each one. Four such arrows with labels of about 16 characters fit; two arrows leaving the same box have their labels 13 px apart, so keep those two short ("wall near", "10 s stuck"). Order `states` along the usual path so that most arrows go straight down.
- `/dev/deciding` shows diagrams of two, three, four and five states. The five-state vacuum has eight rules; the page draws seven and leaves "dash to back up" off, and the diagram is still readable. Eight is too many.

`<StateMachineView source={{ lab: "edge-cleaner" }} states={[...]} arrows={[...]} />` further down the page shows the same lab's last run as a diagram and a full-width lane with readouts (state in charge, for how long, changes of state, time). It follows the lab's playback and scrubbing. Before the lab has run it shows the diagram unlit.

### State checks

All three read the `"state"` series. A program that never plots it fails each of them with "The lab reads your states from `plot("state", state)`, and your program never gave it text."

| Type | Fields | Passes when | What it says |
| --- | --- | --- | --- |
| `visited` | `states` | Every state listed was in charge at least once. | "Each had a turn, the last from 9.3 s." / "'turn around' never had a turn." |
| `state-changes` | `max`, `until?` | The state changed no more than `max` times: counted to the moment the goal `until` is reached, or to the end of the run without it (or when the goal is never reached). | "22 changes of state." / "80 changes of state, about 4 a second. The limit is 30." (the rate is said when it is above 2 a second) |
| `state-count` | `state`, `max` | The program changed into `state` no more than `max` times. Starting in a state is not a change into it. | "Never changed into 'escape'." / "Changed into 'escape' once, at 43.1 s." / "Changed into 'escape' 5 times: at 10.1, 20.1, 30.2, 40.2 and 50.3 s. The limit is once." |

```tsx
{ type: "visited", states: ["follow", "back up", "turn around"] }
{ type: "state-changes", max: 30, until: "home" }
{ type: "state-count", state: "escape", max: 1 }
```

Their labels are written for you: "Be in every state: 'follow', 'back up' and 'turn around'", "No more than 30 changes of state before reaching “Home”", "Change into 'escape' no more than once". A failed `state-changes` is decided at the change that broke the limit and a failed `state-count` at the entry that did, so the check turns red at that moment of the playback.

An `expr` check or a note can read the same facts: `sim.states` (the name of each stretch, in order, so `sim.states[0]` is the state the program started in), `sim.state_changes` (how many changes) and `sim.state_times` (when each stretch began, s). They are only there when the program plotted text as `"state"`, so guard with `hasattr(sim, "states")` in a lab where it might not.

### What the lab says about the states by itself

Under a run that failed at least one check, the lab adds up to two notes from the same series, in the learner's own names. Nothing has to be asked for; they come back in `result.notes` ahead of the lesson's own notes. A run that passes gets none.

| When | The note |
| --- | --- |
| The run ended in a state it changed into at least 20 s before | Your rover spent the last 31 s in 'turn around' and never left it. Every state needs a way out. |
| The program was in one state from start to end, for at least 20 s | Your rover never left 'explore': it was in that state from start to end. |
| Ten changes or more, at more than 2 a second counted from the first change | Your rover changed state 3 times a second. |

In an arm lab the notes say "Your arm".

The rate is counted from the first change, not from the start of the run: a rover that follows a line for 9 s and then rattles against a box for 31 s is told about the rattle (94 changes in 31 s is "3 times a second"), while the `state-changes` check, which counts over the whole run, says "about 2 a second" of the same run.

## Coverage, getting stuck, and floor that ends

For the robot vacuum of lesson 6.5 and the rooms that lead up to it.

```mdx
<CodeLab
  id="robot-vacuum"
  kind="rover"
  scene="vacuum-practice"
  maxTime={600}
  recorder={["state", "line", "bumper"]}
  checks={[
    { type: "coverage", min: 0.8, by: 600 },
    { type: "never-stuck", window: 20, minMove: 0.05 },
    { type: "no-falls", always: true },
  ]}
  project={{ label: "Run all", noun: "Room", rooms: 10, require: 8 }}
  starter={`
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
  `}
>
  Clean the practice room, then press Run all.
</CodeLab>
```

This is lesson 6.5's reference. In the practice room it says "Covered 80% by 291 s, and 92% by the end.", "Never stuck." and "Stayed on the floor."

### The three checks

| Type | Fields | Passes when | What it says |
| --- | --- | --- | --- |
| `coverage` | `min` (a share, 0 to 1), `by?` (s) | The rover's body has been over at least `min` of the floor it can reach, by time `by` if given. | "Covered 80% by 291 s, and 92% by the end." / "Covered 34% of the floor. It needs 80%. The run ended when the rover fell." / with `by: 240`: "Covered 74% of the floor by 240 s. It needs 80%. It reached 80% at 291 s." |
| `never-stuck` | `window` (s), `minMove` (m) | There is no `window`-second stretch in which the rover's centre stays within `minMove` of where it was when the stretch began. | "Never stuck." / "Stuck at 21.5 s: the rover's centre had not moved 5 cm since 1.5 s, when it was in 'explore'." |
| `no-falls` | none | The rover's centre never crosses onto a drop. | "Stayed on the floor." / "Fell down the stairs at 78.5 s, in 'explore'." |

```tsx
{ type: "coverage", min: 0.8, by: 600 }
{ type: "never-stuck", window: 20, minMove: 0.05 }
{ type: "no-falls" }
{ type: "no-falls", always: true }
```

**Coverage.** The floor is cut into cells 5 cm on a side. A cell counts as floor to cover when the rover's centre could get to the cell's centre from the start: found by flood fill, with every wall and obstacle grown by the body's radius (9 cm). So the 9 cm strip along each wall, the floor under a stool and behind a gap too narrow for the rover, and a drop are all left out of the count, and 100% can be reached. A cell is covered once its centre has been within 9 cm of the rover's centre. The percentage is cut down to a whole number, never rounded up: 79.6% reads 79% and does not pass `min: 0.8`.

- A lab with a `coverage` check tints the floor pale green where the rover's body has passed and shows a "Covered" readout by the picture, in step with playback. `show={{ coverage: true }}` does the same in a lab with no such check, and `show={{ coverage: false }}` hides both.
- The tint is the whole swept floor, right up to the walls, because that is what a vacuum cleans. The number counts the reachable cells only. So a rover that has hugged every wall can show a room that looks all green at 97%: the last few cells are somewhere in the middle.
- Where the floor is tinted, the trail is cut to its latest 500 points (about 5 m) and the hit marks to the latest 12, so a ten-minute run is not a scribble. A lab with no tint keeps 6,000 points, and a `pen` line is never cut.

**Stuck.** It is the furthest the rover got during the window that counts, not where it stood at the end of it. A rover that shuffles back and forth over 3 cm for 20 s is stuck although its wheels never stop, and one that drives a lap and comes back to the same spot is not. The check is decided at the end of the first such window ("Stuck at 21.5 s") and names the moment the window began ("since 1.5 s") and the state the program was in then. A run shorter than `window` cannot fail it. When playback of a failed run reaches that moment, the picture carries a red "Stuck" badge.

**Wheels against a wall.** The encoders keep counting while the rover is pressed against something and its wheels turn: wedged in the stool for 30 s at 0.4 m/s, each wheel counts 12 m of travel (11.95 m measured) while the rover goes 65 cm. A program that judges progress by its encoders is fooled by a wall. That is why 6.3's timeout is a clock, not a distance.

### Floor that ends: `drops`

A rover scene can have `drops`: rectangles where the floor ends. `{ x, y, w, h, label? }`, with `x` and `y` the centre and the sides along the axes.

```tsx
scene={{ base: "open-room", drops: [{ x: 0.9, y: 0.6, w: 0.6, h: 0.6, label: "Stairs" }] }}
```

- A drop is drawn dark and hatched, with a pale lip and a hard edge on each side that meets floor, and its `label` across it when there is room ("Stairs" fits a drop 30 cm deep and 60 cm long).
- Over a drop every line sensor reads 0, as over the middle of dark tape, with the same soft edge. The sensors are 7.5 to 8 cm ahead of the rover's centre, so a rover driving at the edge at 0.4 m/s has them over it 0.19 s before its centre is. A loop that looks 20 times a second and backs up on `min(robot.line()) < 0.5` stops in time. Reversing is blind: nothing looks down behind the rover.
- The range sensor and the scanner do not see a drop: they read the wall beyond it. The bumper does not feel it either.
- When the rover's centre crosses the edge, the run ends there. The console says "The rover fell down the stairs at 78.5 s, so the run ends here.", the status line "Fell down the stairs at 78.5 s. 1 of 3 checks passed.", the picture gets a red mark where it went over and a "Fell down the stairs at 78.5 s" badge, and the recording stops at that frame, so the learner can scrub back and watch the fall again. The run's `status` is `"ok"`, not `"time-limit"`, and its checks are judged on the part that happened. `sim.fell` is the time, or `None`.
- `no-falls` names the state that gave the last wheel command before the edge. A program that changes state, plots it and sleeps is still moving on the old state's command, and the check blames that one.
- The wording says "stairs" whatever the drop's `label` is.
- `no-falls` in a scene with no drops is a mistake in the lab and says so: "This scene has no drops, so there is nowhere to fall. Give the scene `drops`."
- A drop is not reachable floor, so it is no part of a `coverage` count.

### `always`: a check no case may fail

`require` lets a lab or a project pass with some of its cases failed. A check with `always: true` is outside that bargain: it has to hold in every case that is judged. The vacuum may miss 80% in two rooms of ten, and may not fall down the stairs in any.

- In the checks list such a check carries a small "in every room" (or "in every case") mark once there are cases.
- When too few cases passed, or several broke such a check, the line counts them by what happened: "5 of 10 rooms passed. 1 room ended in a fall. 2 rooms got stuck." The checks it has words for are `no-falls`, `never-stuck`, `no-collisions` ("hit something") and `stays-on-line` ("left the tape"); any other is named by its label ("1 room did not pass “…”").
- When enough cases passed and one broke an `always` check, the verdict says so: "8 of 10 rooms passed, which would be enough, but Room 4 failed a check that no room may fail." and the status line names it: "8 of 10 rooms passed. Room 4: fell at 47.0 s." The result has `passed: false`, `enough: true` and `broken: [{ world: "Room 4", type: "no-falls", check }]`.
- Without `require` (every case has to pass anyway) and in a lab with no cases, `always` changes nothing.

### Rooms for a project: `rooms`

`project={{ label: "Run all", noun: "Room", rooms: 10, require: 8 }}` draws ten rooms afresh from the pool each time the button is pressed, the way `tracks` draws tracks, and names the chips "Room 1" to "Room 10". Each is a scene by the name `vacuum-room-<seed>`, which works anywhere a scene name does: `scene="vacuum-room-12"` is always the same room.

| Field | What it does |
| --- | --- |
| `rooms` | Instead of `variants` or `tracks`: this many generated rooms. |
| `seeds` | The seeds `rooms` draws from. Defaults to `ROOM_SEEDS` in `src/lib/python/scenes.ts`. |
| `require` | How many rooms have to pass. A check with `always: true` has to hold in all of them. |

A generated room (`vacuumRoom(seed)` in `src/lib/sim/rooms.ts`) is 2.4 to 3.0 m by 2.0 to 2.4 m, walled, with a box standing 30 cm off one wall, in about half the rooms a second box out on the floor, one or two stools, and one staircase 30 cm deep and 60 to 90 cm long against a wall. Furniture keeps 30 cm apart, so the rover fits between any two pieces, and 97% or more of the floor the rover could stand on is floor it can reach. The rover starts on its dock (goal `dock`, radius 6 cm) 35 cm from the left and bottom walls, facing 0.5 rad, and the stairs are at least 60 cm from it. It has chapter 6's rover (see the rooms below).

The pool is 55 of the rooms from seeds 1 to 80: those on which the reference above covers 80% within 600 s, is never stuck for 20 s and never falls, five times out of five (with the lab's own random numbers and with seeds 1 to 4). `scripts/test-deciding.mjs --pool` runs all 275. A room the reference passes only some of the time is one a good program can lose by luck, so it is left out. On the pool, with the lab's own random numbers:

| Program | Rooms passed, of 55 | What goes wrong |
| --- | --- | --- |
| The reference | 55 | 80% covered at 198 to 594 s, half of them by 342 s; 83% to 94% at the end. |
| No floor check (6.3's wander) | 0 | Falls in all 55, at 8 to 386 s, half by 65 s. |
| Floor check, with 6.3's reversing escape | 43 | Backs over the edge in 10. |
| Stops and waits at the edge | 0 | Stuck in all 55. |
| Always turns the same amount | 5 | Under 80% in 50. |
| A dash that does not look down | 25 | Falls in 28. |

So with `require: 8` of 10 and `always` on the fall, the reference passes "Run all" on any draw, and of the planned wrong programs only the reversing escape can pass by luck: about one draw of ten rooms in ten has none of the ten rooms it falls in.

A 600 s run is worked out in about a quarter of a second, and ten rooms in about two seconds; the status line counts them ("Running. Room 3 of 10"). Played at 16× a 600 s run takes 37.5 s, at a steady 60 frames a second on a laptop (measured in Chrome; 30 frames a second or better with the processor slowed four times). "Skip to the result" is immediate, and so is a press anywhere on a lane.

## Chapter 6's rooms, and what its programs do in them

Every room has chapter 6's rover: the standard rover with the range sensor of chapter 5 (a cone 12° either side of straight ahead, 20 readings a second, each off by about 1 cm) and a scanner of 36 readings with the same noise, so `robot.scan()[27]` points right. `robot.bumper()`, `robot.led(r, g, b)` and `robot.beep(hz, seconds)` work as in `robot-api.md`: the light is drawn on the rover in the colour last set, a `bumper` lane is red while the rover is pressed against something, and a beep is drawn as three arcs by the rover for as long as it sounds (at least 0.35 s). A beep makes no sound.

| Scene | Lesson | What is in it | Goal ids |
| --- | --- | --- | --- |
| `box-on-line` | 6.1 | The 4.69 m test loop with a box across the tape. Use `rover="cargo"` and `toolbox={["line_error"]}`. | `east`, `west`: marks just short of each face of the box |
| `edge-room` | 6.2, 6.4 | 2.0 × 1.4 m, empty. Start (−0.5, −0.5) facing along the bottom wall, 0.20 m from it. | `right`, `top`, `left`, `home`: checkpoints of radius 0.15 m, drawn as thin dashed rings that turn green when reached |
| `stool-room` | 6.3, 6.4 | 2.0 × 1.6 m. A stool straight ahead: four legs of radius 2 cm at the corners of a 19 cm square centred on (0.3, 0), 15 cm between legs. Start (−0.5, 0) facing it. | none |
| `pocket-room` | 6.3, 6.4 | 2.0 × 1.6 m. A box 0.26 × 0.66 m centred at (−0.57, 0.14). Start (−0.58, 0.58) facing 2.5 rad: in the gap above the box. | none |
| `open-room` | 6.4 | 2.4 × 2.0 m, empty. Start (−0.85, −0.65) facing 0.5 rad. | none |
| `vacuum-practice` | 6.5 | 2.6 × 2.0 m. A box 0.32 × 0.70 m at (0.84, 0), stools at (−0.27, 0.58) and (0.18, 0.26), and stairs along the left wall: x −1.3 to −1.0, y 0.18 to 0.78. Start (−0.95, −0.65) facing 0.5 rad. 1,391 cells of reachable floor. | `dock`: a pad of radius 6 cm under the start |
| `dock-room` | 7.1, 7.2 | `open-room` with a dock under the start. | `dock` |
| `vacuum-room-<seed>` | 6.5 | A generated room (above). | `dock` |

A stool is four posts labelled "Stool". The picture draws a see-through seat over each set of four, so it reads as a stool, and the rover can be seen under it.

A goal has two fields these rooms use. `faint: true` draws a checkpoint as a thin ring with no pad, for a goal that is a place to pass and not a place to aim for. `after: 300` makes a goal count only from that time on: the rover can stand on it before then and nothing is reached. 6.5's "go home" uses it on the dock the rover starts on:

```tsx
scene={{ base: "vacuum-practice", goals: [{ id: "dock", x: -0.95, y: -0.65, r: 0.06, label: "Dock", noun: "dock", after: 300 }] }}
checks={[{ type: "reach", goal: "dock" }, { type: "no-falls" }]}
```

The numbers below are what this simulator gives for the programs in `src/app/dev/deciding/programs.ts`, which are the programs of `docs/curriculum/chapters/06-deciding.md` as written there. `scripts/test-deciding.mjs` holds every one of them, and `/dev/deciding` shows the labs. "The lab's own" means a run with no `seed`; a case with a `seed` seeds both the noise and Python's `random`, and gives the same run every time.

**6.1, `box-on-line` with the cargo rover.**

| Program | What happens |
| --- | --- |
| Lesson 5.8's racer (KP 4, KD 0.6, 0.5 m/s) | Passes the east mark at 5.43 s, is against the box from 5.51 s, and pushes for the rest of the run without moving a millimetre. The bumper lane is red from there on. |
| Three states: follow, back up 0.5 s, turn around until tape and at least 1 s | East mark at 8.62 s; back up at 8.78 s; turn around at 9.30 s; following again at 11.40 s; west mark at 28.91 s ("All reached, the last at 28.9 s."); back at the east face at 49.36 s. A trip between the two faces takes about 20 s. |
| The starter, with no way out of "turn around" | Spins beside the box to the end of a 40 s run. Note: "Your rover spent the last 31 s in 'turn around' and never left it. Every state needs a way out." |
| No guard: `if min(robot.line()) < 0.5:` (or `or` in place of `and`) | Rattles against the box: 94 changes of state in 40 s, never reaches the west mark. Note: "Your rover changed state 3 times a second." |
| A turn that ends on `line_error() == 0` | Rattles more slowly: 32 changes and 29 touches in 40 s, never gets round. |

Two things to know. With the cargo rover, "back up for 0.5 s" moves the rover one millimetre: its wheels take that long to stop and reverse. The rover stops pushing and turns on the spot beside the box, which is enough. Do not write that it "backs away". And `box-on-line` is a track, so the lab's header shows a lap stopwatch for it ("Lap 1 40.4 s"); no check reads it.

**6.2, `edge-room`, 30 s.** The checks are `no-collisions`, the four checkpoints in order, and `state-changes` with `max: 30, until: "home"`.

| Program | What happens |
| --- | --- |
| Follow the right wall only (hold `scan[27]` at 0.20 m, gain 3, 0.25 m/s) | Touches the end wall at 5.68 s and stays pressed against it. |
| The starter, "follow" tested first | The same: "avoid" never has a turn. Note: "Your rover never left 'follow': it was in that state from start to end." |
| "avoid" tested first, one threshold at 0.30 m | Home at 22.1 to 22.3 s without a touch, with 62 to 80 changes of state before home (eleven runs: the lab's own, which gives 80, "about 4 a second", and seeds 1 to 10). Left to run for 40 s: 122 to 136 changes. With the range noise off (`scene={{ base: "edge-room", noise: { range: 0 } }}`) every run is the same: 148 changes in 40 s, 90 of them before home. |
| Two thresholds, 0.30 and 0.45 m | Home at 22.2 to 22.5 s with 22 changes, in every seed. |
| The two thresholds without `state ==` in the tests | 22 changes as well: the gap does the work. |
| Thresholds the wrong way round (0.45 then 0.30) | 228 changes. |
| Two `if`s in place of `if` and `elif` | Still goes round, with 80 changes. |
| "avoid" turns right | Reaches `right` at 9.3 s and never `top`. |
| Switch-back at 0.35, 0.4, 0.5, 0.6, 0.7, 0.8 m | Goes round, with 30, 24, 22, 18, 17 and 14 changes. |
| Switch-back at 0.9 m or more | Loses the wall: at 0.9 m it misses the first checkpoint by a centimetre, at 1.0 and 1.2 m it never gets round. |

**6.3, `stool-room` and `pocket-room`, 90 s.** The check is `never-stuck` with `window: 20, minMove: 0.05`.

| Program | What happens |
| --- | --- |
| The starter (range only), stool room | Wedges between the two near legs at 1.65 s, at (0.15, 0), with the range reading 0.72 to 0.79 m: the cone looks between the legs at the far wall. "Stuck at 21.5 s: the rover's centre had not moved 5 cm since 1.5 s, when it was in 'explore'." Note: "Your rover never left 'explore': it was in that state from start to end." |
| The starter, pocket room | Not stuck: with no bumper rule it scrapes past the box's corner. The pocket catches the next program, not this one. |
| Task 1's reference (bumper, back up 0.3 s, turn), stool room | Never stuck, in eleven seeds. Covers 52% to 74% of the floor in 90 s. |
| Task 1's reference, pocket room | Repeats itself at the box's top-right corner and is stuck in 17 seeds of 20, at 22.2 to 56.4 s (most at 22.2 s). Seeds 1, 2 and 3: stuck at 22.2, 40.0 and 39.5 s. The lab's own: "Stuck at 22.2 s: the rover's centre had not moved 5 cm since 2.1 s, when it was in 'explore'." |
| Task 2's reference (escape after 10 s with no progress), both rooms | Never stuck: 20 seeds of 20 in the pocket, eleven of eleven by the stool. Covers 42% to 71% of the pocket room in 90 s. |
| "back up" with no timer, pocket room | Reverses into a wall and stays: stuck in 18 seeds of 20. Note: "Your rover spent the last 88 s in 'back up' and never left it. Every state needs a way out." (85 to 88 s by seed) |
| The timer never reset after an escape, pocket room | Escapes once and is caught again: stuck in 17 of 20, at 32.0 to 56.5 s. |
| An escape that always turns left, pocket room | Stuck in 2 of 20. |

The pocket room's start is 4 cm right of and 5 cm below the plan's (−0.62, 0.63). From the plan's start this simulator's rover clears the corner and is stuck in only 2 seeds of 20, so the trap did not hold; from (−0.58, 0.58) it holds in 17.

**6.4, `open-room`, 60 s.** The check is `state-count` with `state: "escape", max: 1`.

| Program | What happens |
| --- | --- |
| 6.3's reference with its progress line removed | Escapes on open floor every 10 s, with a beep each time: "Changed into 'escape' 5 times: at 10.1, 20.1, 30.2, 40.2 and 50.3 s. The limit is once." The same in nine seeds of nine. |
| 6.3's reference | "Never changed into 'escape'." with the lab's own random numbers and in seven seeds of eight. Seed 5 escapes once, at 43.1 s, and passes. That is why the limit is once and not never. |

**6.5, `vacuum-practice`, 600 s.** The checks are those of the example above.

| Program | What happens |
| --- | --- |
| The reference | "Covered 80% by 291 s, and 92% by the end." with the lab's own random numbers. Never falls, in that run or in seeds 1 to 10. Of those ten seeds it passes six (80% covered at 237 to 375 s): seeds 2, 4 and 7 end at 77%, 69% and 79%, and seed 10 is stuck once, at 360.4 s. So do not make seeds of the practice room the lab's cases: use the lab's own run for practice and let the generated rooms judge. |
| No floor check (6.3's reference) | "Fell down the stairs at 78.5 s, in 'explore'." with 34% covered. Falls in 10 seeds of 10, at 11.5 to 209.8 s. |
| Floor check, with 6.3's reversing escape | Backs over the edge: falls in 29 of 41 runs (the lab's own and seeds 1 to 40), 27 of them in 'escape'. The earliest are seed 12 at 50.5 s and seed 27 at 55.6 s, both "in 'escape'". Seed 4, the plan's clip, falls at 570.4 s here. For a `<ClipQuiz>`, use `seed: 27`. |
| Stops and waits where the floor ends | Stuck at 97.9 s with 33% covered. |
| A dash that does not look down | "Fell down the stairs at 146.8 s, in 'dash'." |
| Always turns the same amount | 48% covered. |
| "Go home" after 300 s, by wandering until it finds the dock (radius 6 cm) | Reaches the dock in 19 seeds of 20, from at once to 281 s after it starts looking, about 52 s in the middle; seed 1 at 464.0 s. With a pad of radius 15 cm: 20 of 20, about 28 s in the middle. |

### Things to know

- **One pass late.** These programs decide, act and plot in one pass, then sleep. A transition taken on this pass shows in the lane from this pass, but the wheels keep the old state's command until the next one. At `sleep(0.05)` that is 50 ms, which is why the fall is blamed on the state that gave the last command and why a turn runs one pass longer than its timer.
- **Random numbers.** `random` is seeded: by the case's `seed` when it has one, otherwise the same way on every run. A learner who presses Run twice sees the same wander twice. Changing a line that calls `random` changes everything after it. To show that luck matters, give the lab cases with different seeds.
- **The same in every case.** A case's `seed` also seeds the sensor noise, so "Seed 3" is one exact run of one program. A different program draws a different number of random values and takes a different path from the first turn on.
- **Checks that need something the scene lacks say so**, in place of passing or failing quietly: `state-changes` with an `until` that is no goal ("This scene has no goal called “kitchen”."), `no-falls` with no drops, `coverage` with `min` outside 0 to 1, `never-stuck` without both numbers.
- **A scene the rover cannot start in is refused** with the panel "This code lab is set up wrong": "The rover starts at (-1.15, 0.48), which is over the drop "Stairs": it would fall before the program ran. Move the start or the drop.", "The rover starts at (2, 0), which is outside the room (x from -1.2 to 1.2, y from -1 to 1).", "The rover starts at (-0.57, 0.5), where its body (radius 0.09 m) overlaps a wall or an obstacle. Move the start, or what is in its way." Half a centimetre of overlap is allowed, so a rover can start parked against a wall. Named scenes are not checked.
- **A note adds a line.** The lab keeps its height through a run, but a note under the checks is one more line (44 px) below everything else. The state notes appear by themselves on failed runs, so expect it.
- **`storageKey` across tasks.** 6.2's two tasks and 6.3's two tasks continue one program: give both labs the same `storageKey` and the second opens with what the learner wrote in the first. Give each lab its own `id`, checks, hints and solution, and write the second lab's `starter` as the first task solved, for a learner who arrives with nothing stored. Passing the first task does not pass the second or open its solution. The rules are under [Two labs, one program](#two-labs-one-program-storagekey).
- **The six rooms are in `src/lib/python/course-scenes.ts`**, the generator in `src/lib/sim/rooms.ts`, and coverage in `src/lib/sim/coverage.ts` (see `sim-reference.md`).

## Where the robot thinks it is: what chapter 7 adds

Chapter 7's programs work out where the rover is. The lab shows what they believe beside what is true, and judges the difference. Everything here works in any rover lab. `/dev/where-am-i` has each of the chapter's labs on one page, [where-am-i-labs.md](./where-am-i-labs.md) has them written out as MDX with their numbers, and [`task`](robot-api.md#task-what-the-lesson-tells-the-robot-simulator-only-in-v1), what the lesson tells the robot, is in robot-api.md.

### The ghost: `est_x`, `est_y`, `est_theta`

A program that plots where it believes it is gets a violet ghost rover on the stage, beside the blue one:

```python
plot("est_x", x)
plot("est_y", y)
plot("est_theta", theta)
```

- The ghost needs no prop. Metres and radians, in the room's frame. A heading that has gone past a full turn is fine.
- The three are not drawn on the Plot tab, where a heading that never wraps would flatten everything beside it. A program that plots only them is told so there: "`est_x`, `est_y` and `est_theta` say where your program believes the rover is. That is the violet ghost in the picture. …" A lane `plot:est_x` still draws one, and `sim.values("est_x")` still reads it.
- Without `est_theta` the ghost is a violet dot. Without both `est_x` and `est_y` there is none.
- It is the ghost of `<OdometryView>`, drawn over the blue rover, and it is there during the run, in the replay and while the learner scrubs, wherever a run of the lab is shown (a `<FlightRecorder>`, a replay link).
- A program says where it is a few times a second, and the rover moves in between. The ghost is exactly on each estimate at the moment it was plotted and glides from one to the next. When the next one is somewhere a rover could not have driven to in the time (a particle filter that changes its mind), it jumps.

### Dots and clouds on the stage: `plot(name, places)`

```python
plot("seen", (0.50, 1.00))      # a cyan dot at (0.50, 1.00) in the room
plot("particles", guesses)      # guesses: a list of (x, y, theta), drawn as small violet arrows
```

[Lines and grids](#lines-and-grids-on-the-stage-plotname-path) are drawn the same way.

- **Dots** of one name build up; the picture shows the last 2,000 up to the moment on screen. A pair is a tuple or a list of two numbers.
- **A cloud** replaces the last one of its name. An empty list clears it. Up to 1,000 arrows are drawn; a bigger cloud is thinned evenly, in the picture only.
- The replay shows both as they were at each moment. Neither has a lane or a line on the Plot tab, which says where to look when a program plots nothing else. A program can use up to 12 names on the stage.
- A name keeps the kind of thing it was first given: "`plot("seen", ...)` was given a dot earlier and a cloud now. Use one kind per series."
- Any list, tuple, dict, set or generator that is none of the four kinds gets "plot draws a dot from (x, y), a cloud from a list of (x, y, theta), a line from a list of (x, y) and a grid from a list of strings."
- They are for rover labs: in an arm or motor lab the error says there is no room to draw on.

### The estimate check

```tsx
checks={[{ type: "estimate", within: 0.02 }]}                              // every moment (7.1, 7.3)
checks={[{ type: "estimate", at: 60, within: 0.15, heading: 0.26 }]}       // found by then (7.5, 7.6)
```

| Field | What it does |
| --- | --- |
| `within` | How far the estimate may be from the rover's true place, m. Required. |
| `heading` | How far it may face from the way the rover faces, rad, the shorter way round. Left out, the heading is not judged. |
| `at` | Judge once: the last estimate plotted at or before this second. Left out, every estimate the program plotted is judged at the moment it was plotted. |

What it says:

| Run | Message |
| --- | --- |
| Always close enough | "Your estimate stayed within 0.3 cm of the truth." |
| Outside at some moment | "Your estimate was more than 2 cm from the truth at 4.2 s. At worst, at 30.0 s, it was 37 cm out." The first moment outside is where to look for the mistake, and the result appears then. |
| Heading outside | "Your estimate faced 21° away from the truth at 3.1 s. The limit is 15°." |
| `at`, close enough | "Found at 60 s: 3 cm and 1° from the truth." |
| `at`, too far | "At 60 s your estimate was 1.2 m from the rover." |
| `at`, right place, wrong way | "At 60 s your estimate was in the right place, 3 cm from the rover, but facing 170° the wrong way." |
| Nothing plotted | "No estimate was plotted. Plot est_x and est_y in the loop." |
| `heading` asked, none plotted | "Your estimate has no heading. Plot est_theta in the loop too." |

- **On the chips.** In a lab with cases, the gap is on each case's chip once it is judged: "Realistic 1 37 cm". It is the largest gap of the run, or with `at` the gap at that moment. Under 1 cm it has one decimal, from 1 m up it is in metres.
- **In a `fail` text**, `{cm:0}` is that gap in centimetres and `{time}` the moment it was decided.
- **With `at`**, a run that ended earlier is judged at its end. A program that stopped plotting more than a second before is judged against where the rover is by then, so an old good guess does not pass.
- Only a rover lab can have it, and it needs the simulator: a real robot does not know the truth either.

### The `est` lane

`recorder={["est", "wheels"]}` adds a lane named "Off by": the gap between the ghost and the rover over the run, in cm, with a dashed line at what the lab's `estimate` check allows. The number at the right is the gap at the playback time. The scale fits the worst gap and the line, so a good estimate runs along the foot of the lane and a lost one climbs past the line. It is empty for a program that plots no estimate. A `<FlightRecorder>` of the lab and a replay link of its run have the same dashed line.

### Labs with no robot: `kind="python"`

A program about numbers: an editor, Run, the console and the checks. There is no picture, no playback and no recorder; the console stands where the picture would be, with the chips under it when the lab has variants.

```mdx
<CodeLab
  id="double-it"
  kind="python"
  starter={`
    def double(n):
        return ___
  `}
  solution={`
    def double(n):
        return 2 * n
  `}
  checks={[{ type: "expr", python: "double(5) == 10", label: "`double(5)` gives 10", fail: "`double(5)` gave {double(5)}." }]}
  variants={[{ call: "print(double(3))" }, { call: "print(double(20))" }]}
>
  Write `double(n)`.
</CodeLab>
```

- **Checks** are `console` and `expr`. Any other kind is a mistake in the lab, and the lab says so in its place: "This lab has a check of type "reach", and a lab with kind="python" has no robot to judge." `sim` has `output` (the printed lines) and `time` (how long Python took, s: do not judge it, it is a fact about the learner's machine).
- **`maxTime`** is real seconds, 5 unless you say otherwise. A program still going then is stopped: "Your program ran for 5 s without finishing. Is a loop missing its way out?" What it had printed stays on the console. A loop with no `sleep()` is ordinary here, and nothing asks for one.
- **No robot.** `robot`, `arm`, `motor` and `task` say "This lab has no robot: it is about the numbers." `plot()` says to use `print()`. `sleep()` does nothing and the console says so once. The editor completes Python's own names and the program's.
- **What works as in any lab:** blanks, hints, `solution`, `variants` (with `call`, `seed`, `checks` and `maxTime`; not `scene` or anything about a rover), `require`, `project` with `variants`, `notes`, `log`, `saves`, `toolbox`, `consoleLines`, `readOnly`, `autoRun`, `storageKey`.
- **What has no meaning and is left out:** `scene` (an error), `recorder`, `machine`, `ghosts`, `show`, `pen`, `measure`.
- **Size.** Side by side, the lab is as tall as its starter, from 320 to 500 px; `height` sets it. On a phone the code comes first and the console under it, both on screen: `consoleLines` (8 here) is its height there.
- Results come at once, so the status line gives no time: "Passed", "Finished. 1 of 3 checks passed.", "Stopped".

### A rover the lesson drives: `autopilot`

```tsx
autopilot={{ type: "wander", speed: 0.3, near: 0.3, clear: 0.45, turn: "random", backOff: 0.3 }}
```

A built-in behaviour has the wheels in every case of the lab, and the program runs beside it: it senses, sleeps and plots. For a lab about what the robot believes rather than how it drives (7.3, 7.5).

- **Which.** The ready-made behaviours of `<DriveRoom>` and `<BatchRunner>`: `wander`, `follow-line`, `timed`, `stop-at`, `hold-distance`. Not `python`. It looks at the sensors 20 times a second.
- **The one above is lesson 6.3's wander.** `turn: "random"` turns left or right at random at 2 rad/s, for a random 0.8 to 2.4 s and then on until the way ahead is clear past `clear`. `backOff` is how long it reverses at 0.2 m/s after a bump, before it turns. Its luck comes from the case's `seed`, so another seed is another drive. Both work wherever a `wander` does.
- **The program's own `robot.drive`, `robot.wheels` and `robot.stop` do nothing**, and the console says once: "The lesson is driving in this lab. Your drive commands are ignored."
- **The drive does not depend on the program.** How often a program reads the scanner changes neither the path nor the wheels' slip, so a step can compare two programs on one drive, and the numbers you quote hold for the learner's program too. (In a lab without `autopilot` the readings and the slip share one stream of random numbers, and a program that looks more often drives a slightly different path.)
- The run ends at `maxTime`, or when the program ends. A program with no loop ends at once: the starter needs its `while True:`.
- The Simulator / Robot switch is not offered: a real rover has only the program to drive it.
- `<BatchRunner program={{ lab }}>`, a `<FlightRecorder>` and a replay link of such a lab have the same driver.

### Random starts and pickups: `start: "random"`, `pickup`

```tsx
scene={{ base: "particle-room", start: "random" }}                         // another place for each seed
scene={{ base: "particle-room", start: "random", pickup: { at: 30 } }}     // lifted at 30 s, set down somewhere else
```

- **`start: "random"`** sets the rover down on open floor, its centre at least 0.15 m from walls, objects and drops, facing anywhere. The place comes from the run's `seed` (7 when the lab names none), so a case with `seed: 3` starts in the same place every time, on the page before the run, in the run, in a `<BatchRunner>` and in a replay link. It does not change what the sensors read or what Python's `random` draws.
- The lesson does not know the place either: `task.start` raises "This rover is set down at random, so the lesson cannot say where it starts. Working that out is the program's job." A scene that names a pose again (`{ base: "lost-flat", start: { x: -0.95, y: 0.2, theta: 0 } }`) is an ordinary lab.
- **`pickup: { at }`** lifts the rover at that second and sets it down at another such place, also from the seed. `pickup: { at: 30, to: { x: 0, y: 0, theta: 1 } }` says where. It needs no random start: a lab can pick up a rover that began on its dock.
- The wheels hang still in the air: the encoders do not count the move. The gyro feels the turn: `robot.heading()` jumps by the change of heading, the shorter way round. The trail stops and begins again, and the move is not distance driven.
- **What the learner sees.** The rover fades out and in over 0.3 s, a badge on the picture reads "Picked up and set down" for 2.5 s, the recorder strip has a dashed line through every lane at that moment, named "Picked up" at the top, and the timeline has a dark mark. Until the pickup the run is the run it would have been without it.
- **One per run.** A `variants` entry can have a scene of its own with `pickup` in it, on top of the lab's: `{ label: "Picked up 1", seed: 11, scene: { pickup: { at: 30 } } }`.
- **Mistakes in a scene** are said in place of the lab: a room with no floor 0.15 m clear ("start: "random" sets the rover down on open floor, 0.15 m from anything, and this room has none."), a pickup with no time, one that sets the rover down in a wall, either in an arm or motor lab.

### Realistic rovers: a gyro that drifts

The course's three realistic rovers have names, and `noise` takes them wherever it takes numbers: on the lab, on a variant, in a scene, in a `<BatchRunner>` variant, in `realism`. A name is the rover's build alone. Its slip also comes from the run's `seed`, so give each of the three its own:

```tsx
variants={[
  { label: "Realistic 1", noise: "realistic-1", seed: 1 },
  { label: "Realistic 2", noise: "realistic-2", seed: 2 },
  { label: "Realistic 3", noise: "realistic-3", seed: 3 },
]}
```

| Name | Right tyre | Slip | Gyro |
| --- | --- | --- | --- |
| `realistic-1` | 0.6% larger than the left | 2% | drifts +0.0003 rad/s (1.03° a minute), with a little wobble |
| `realistic-2` | 0.3% smaller | 2% | the same |
| `realistic-3` | 0.9% larger | 2% | the same |

- They are lesson 3.5's rovers, and 3.5's and 3.6's lessons spell the same numbers out. Labs of 7.5 and 7.6 put `noise="realistic-1"` on the lab and give each case a seed: one rover, many starts.
- **The three drift by the same amount and the same way.** Only their tyres and their slip differ. Twenty rovers that each drift their own way are a `<BatchRunner>` with `vary={{ wheelBias: 0.005, wheelSlip: 0.02, gyroDrift: 0.0003 }}`: each copy's drift is drawn either way and never past 0.0006 rad/s. Adding `gyroDrift` to a batch changes nothing else about its copies.
- The drift is in `robot.heading()` alone. A program that takes its heading from the wheels does not feel it, and the recorder's `heading` lane shows the true heading.

### Chapter 7's rooms

| Scene | Lesson | What is in it | Goal ids |
| --- | --- | --- | --- |
| `dock-room` | 7.1, 7.2 | 2.4 × 2.0 m, empty. A pad of radius 6 cm under the start, (−0.85, −0.65), facing 0.5 rad. | `dock` |
| `station-loop` | 7.2 | Chapter 5's 4.69 m test loop with four stripes across the tape, 2 cm wide, 1.17 m apart, the first at the start. `<OdometryView mode="track">` uses it; no code lab of the chapter does. | none |
| `particle-room` | 7.3, 7.5 | 2.4 × 2.0 m. A sofa 0.80 × 0.30 m centred at (0.50, 0.70), a cabinet 0.30 × 0.50 m at (−0.95, −0.30), a post of radius 6 cm at (0.45, −0.45). Start (−0.60, −0.60) facing 0.524 rad (30°); 7.5 sets it down at random. | none |
| `lost-flat` | 7.6 | 2.6 × 2.2 m. A bookshelf 0.25 × 1.60 m centred at (0.55, −0.30), from the bottom wall up to y = 0.50; a cabinet 0.30 × 0.50 m at (−1.10, −0.65); a table, four legs of radius 2.5 cm at x −0.65 and −0.25, y 0.45 and 0.80; a pillar of radius 7 cm at (−0.20, −0.55). The rover is set down at random: another place for each seed. | `dock`: radius 8 cm at (1.00, −0.75), in the bay right of the bookshelf |

All four are the plan's rooms to the centimetre (`scripts/test-where-am-i.mjs` and `scripts/test-odometry.mjs` hold them), and none had to move. The rover is chapter 6's: the range sensor's 12° cone, 20 readings a second, a scanner of 36 readings, about 1 cm of noise on both. In `lost-flat` the headers of the labs read "The flat", in `particle-room` "Living room".

### How fast a filter runs

`task.scan_at(pose)` is worked out in JavaScript: 120,000 calls of 36 readings take about 0.2 s. What is left is the learner's Python. Times for one 60 s run, four updates a second:

| Program | Guesses × readings | In Node | In Chromium |
| --- | --- | --- | --- |
| 7.5's reference | 300 × 9 | 0.42 s | 0.45 s |
| 7.6's reference | 500 × 12 | 0.80 s | 0.82 s; the project's twenty in 16.5 s |
| 7.5's, all the readings | 300 × 36 | 0.75 s | |
| 7.5's, more guesses | 1000 × 9 | 1.35 s | |
| 7.5's, both | 1000 × 36 | 2.5 s | |
| 7.5's, ten updates a second | 300 × 9 | 1.0 s | |
| A ray cast of the learner's own in place of `task.scan_at`, against the four walls only | 300 × 9 | 1.2 s | |

- **What a lesson has to do about it: use `task.scan_at`, and stay under about 1000 guesses.** Plain Python loops over a few hundred guesses are fine; nothing in 7.5 or 7.6 needs numpy, a smaller room or a shorter run.
- **The limit is 4 s without a `sleep()`.** A `while` loop that has gone round for 4 s of real time with no time passing in the room is stopped, and the lab names the loop: see [Loops that never end](#loops-that-never-end). (Anything else that keeps Python busy, such as a `for` loop over a huge range, is ended after 6 s: "Stopped: the program stopped calling sleep()".) One update of 300 guesses takes about 2 ms, so a learner meets this only with a loop that never ends. A run as a whole has no limit: 1000 guesses with every reading just takes 2.5 s to start playing.
- **Thirty tiles** of 7.5's program take about 12 s, twenty about 8 s, and the squares fill in as they are ready. The times are from a laptop; a phone is slower, by how much has not been measured.

### Chapter 7's labs

Each lab as MDX, its measured numbers and what each likely mistake looks like: [Chapter 7's labs, written out](./where-am-i-labs.md).

| Lesson | Labs, by `id` | Batches and clips |
| --- | --- | --- |
| [7.1](./where-am-i-labs.md#lesson-71s-labs) | `dead-reckoning`, `dead-reckoning-home`, `dead-reckoning-real` | |
| [7.2](./where-am-i-labs.md#lesson-72s-labs) | `drift-and-landmarks` (continues `dead-reckoning-home`), `drift-ten-minutes` | two overlays of twenty rovers |
| [7.3](./where-am-i-labs.md#lesson-73s-labs) | `frames-to-world`, `frames-from-the-estimate`, `frames-turn-to-face` | |
| [7.4](./where-am-i-labs.md#lesson-74s-lab) | `belief` | |
| [7.5](./where-am-i-labs.md#lesson-75s-labs) | `particles`, `particles-fresh` (one program) | thirty tiles, twenty tiles |
| [7.6](./where-am-i-labs.md#lesson-76s-labs) | `lost-robot` (the project), `lost-robot-middle` (one program), `lost-robot-dock` | a clip |

### Chapter 7: things to know

- **The labs and the three widgets tell one story.** Driven 2 m with the right tyre 0.6% larger, a lab's estimate is 8.6 cm out, and `<OdometryView mode="straight">` says 8.6 cm; 34.3 and 34.4 cm after 4 m. A lab program that follows `station-loop` for twenty laps counts 25.8, 64.1, 10.3 and 78.5 cm short (clean, Realistic 1, 2, 3), the widget 25.6, 63.7, 10.5 and 78.2. `<BeliefBars>` and 7.4's program agree to the last printed digit. Of 100 starts, 7.5's lab with a spread of 0.10 m has found the rover after 5 updates in 29, after 10 in 43 and after 60 in 64, and `<ParticleView spread={0.1}>` in 21%, 48% and 65%; with 15 fresh guesses, 91 after 60 updates and 95%. One difference to mind: `<ParticleView>`'s own default is a spread of 0.2 m and a picked scatter that gathers in five rounds. Set `spread={0.1}` when a step compares it with the lab.
- **The three realistic rovers drift by the same amount the same way**, 1° a minute anticlockwise. In the twenty of a `<BatchRunner>` each has its own.
- **`est_theta` runs past a full turn.** 7.1's and 7.2's headings add up and never wrap, and this wander always turns left, so `est_theta` climbs to 25 rad in 30 s and 136 rad in three minutes. The ghost and the checks do not mind. That is why the three are left off the Plot tab: the "Off by" lane is the picture to look at.
- **`WANDER = 180` stays.** 7.1's Task 2, its step 8 and 7.2's lab share one program. A learner who goes back to 7.1 after 7.2 finds their 7.2 program there, and three minutes of wandering do not fit 7.1's 60 s: the run is stopped at 60 s, still wandering. "Restore starter code" brings 7.1's back. The step they passed stays passed.
- **A program's saved functions bring only what they read.** Saving `update_pose` takes `import math` and `TICK` with it and leaves the program's own `pose = task.start` behind, although the function has a parameter of the same name.
- **A lab for watching needs a check.** A lab with cases and no checks only says that it finished ("Finished in 3.00 s"), whatever happened in the cases. 7.1's step 8, 7.2's step 6 and 7.6's step 9 have checks that say what happened, and `gate="ran"`.
- **Notes need checks too.** A lab with no `checks` shows no notes.
- **Counts can differ by one between browsers.** Whether a filter finds the rover is a close thing in some runs, and JavaScript engines round `Math.cos` in their own ways. Node and Chromium gave the same counts here. Write "about", and leave room in `require`.
- **Try it** on `/dev/where-am-i` (add `?preview=all` to see every step at once). Its labs have "dev-" in front of their names and leave a learner's programs alone, but they do save functions to the toolbox.

## Finding a route: what chapter 8 adds

Chapter 8's programs plan on a map of the room and drive what they planned. The lab gives them the map, draws their routes and their grids over the room, and can put a box in the way half-way through. Everything here works in any rover lab. `/dev/finding-a-way` has each of the chapter's labs on one page, [finding-a-way-labs.md](./finding-a-way-labs.md) has them written out as MDX with their numbers, and [`task`](robot-api.md#task-what-the-lesson-tells-the-robot-simulator-only-in-v1) is in robot-api.md.

```mdx
<CodeLab
  id="down-the-column"
  kind="rover"
  scene={{ base: "plan-flat", appear: { at: 2, x: -0.95, y: 0.1, w: 0.2, h: 0.2 } }}
  maxTime={10}
  recorder={["range", "bumper"]}
  checks={[{ type: "no-collisions" }, { type: "finish-within", seconds: 6 }]}
  starter={`
    left, top = task.top_left
    route = []
    for row in range(2, 15):
        x = left + 3.5 * task.cell
        y = top - (row + 0.5) * task.cell
        route.append((x, y))

    # the map, shaded over the room
    plot("map", task.map)
    # a yellow line through the cells
    plot("route", route)

    while robot.range() > ___:
        robot.drive(0.2, 0)
        sleep(0.02)
    robot.stop()
  `}
  solution={`
    left, top = task.top_left
    route = []
    for row in range(2, 15):
        x = left + 3.5 * task.cell
        y = top - (row + 0.5) * task.cell
        route.append((x, y))

    # the map, shaded over the room
    plot("map", task.map)
    # a yellow line through the cells
    plot("route", route)

    while robot.range() > 0.15:
        robot.drive(0.2, 0)
        sleep(0.02)
    robot.stop()
  `}
>
  The way down is free on the map. At 2 s it is not free in the room. Stop in time.
</CodeLab>
```

### The map a lesson gives: `task.map`

`plan-flat` and `lost-flat` give their program a map. Any other rover scene does when the scene says so:

```tsx
scene={{ base: "dock-room", map: true }}               // cells of 0.10 m
scene={{ base: "plan-flat", map: { cell: 0.05 } }}     // cells of another size, 0.02 to 1 m
scene={{ base: "plan-flat", map: false }}              // none
```

- `task.map` is a tuple of strings, one for each row, the top row first: `"#"` is a cell with some part of an obstacle in it, `"."` a free one. `task.cell` is the side of a cell and `task.top_left` the map's top-left corner in the room.
- **The cells are `<GridSearch>`'s**, from the same code: the flat is 26 × 22 with 80 blocked. `scripts/test-finding-a-way.mjs` compares the two row by row.
- The map is the room as the lesson drew it up. The walls are its edge. It shows furniture, glass and things that move (where they start), and not a box that [turns up later](#a-box-that-turns-up-appear).
- `task.goal` is the middle of the scene's first goal, map or no map.
- Reading what a scene does not have says so: "This lesson gives no map of its room, so there is no task.map." and "There is no goal in this lesson's room, so there is no task.goal."

### Lines and grids on the stage: `plot(name, path)`

```python
plot("route", [(-0.95, 0.85), (-0.95, 0.75), (-0.85, 0.75)])   # a yellow line through these places
plot("grown", inflate(task.map, 1))                             # a grid over the room: a list of strings, as task.map is
plot("route", [])                                               # takes the line away
```

`plot` tells its four drawings apart by their shape: a pair of numbers is a dot, a list of triples a cloud, a list of pairs a line, and a list of strings a grid.

- **A line** goes through its points in order and is yellow, the colour of goals and plans. It has a thin dark edge, so it reads over furniture and over a grid. The names of the room's goals are written over it. One point alone is a yellow dot.
- **A grid** is shaded over the floor, under the rover and the route, a square for each blocked cell. Dark grey is blocked on the lesson's map too. **Light grey is blocked on the program's grid alone**: what growing the walls added, or a box the rover marked. It has to be the size of the map: "This grid is not the size of the map: 22 rows of 26. Yours has 21 rows." Only a scene with a map can show one: "plot lays a grid over the lesson's map, and this lesson gives no map."
- **Each replaces the last one of its name**, so a second plan takes the first one's place. The replay, the clips and a replay link show each as it stood at the moment on screen. Drawing the same one again, as a loop may on every pass, costs nothing.
- **A program that takes no time** still draws. It is over at 0.00 s and its picture stays. On a phone the lab turns to the picture for it.
- Every other shape gets the sentence with all four: "plot draws a dot from (x, y), a cloud from a list of (x, y, theta), a line from a list of (x, y) and a grid from a list of strings." That is what a list with a cell of the wrong length in it, a set or a generator says. An empty tuple does too; an empty list clears.
- **Drawing cells as places.** A route is a list of cells `(col, row)`, and to `plot` that is a line through (3, 2), 3 m to the right of the room: nothing shows. Turn cells into places first, as the chapter's `draw(path)` does with `to_xy`.
- A name keeps its kind, twelve names go on the stage at most, and nothing is drawn on a real robot, as for dots and clouds.

### A box that turns up: `appear`

```tsx
scene={{ base: "plan-flat", appear: { at: 3, x: -0.25, y: 0.25, w: 0.2, h: 0.2 } }}       // put down at 3 s, its middle here
variants={[
  { label: "Box 1", scene: { appear: { at: 3, x: -0.25, y: 0.25, w: 0.2, h: 0.2 } } },
  { label: "Two boxes", scene: { appear: [{ at: 3, ... }, { at: 6, ... }] } },
  { label: "No box", scene: { appear: [] } },
]}
```

- It drops in over the last 0.3 s before `at`, seen from above with its shadow closing in, and is solid from `at` on: the range sensor, the scanner and the bumper meet it like any other box. Before `at` nothing senses it.
- `task.map` and `task.scan_at` do not have it, whatever its time: it is what the map does not know.
- The recorder strip has a dashed line through every lane at that moment, named "Box lands" at the top, and the timeline has a mark.
- A variant's `appear` replaces the scene's boxes; `[]` takes them away.
- A box that comes down on the rover pushes it out sideways and does not trap it. Keep it off the rover's place all the same: it looks like a mistake.
- A box with no time, or one that does not fit in the room, is said in place of the lab.

### Chapter 8's rooms

| Scene | Lesson | What is in it | Goal ids |
| --- | --- | --- | --- |
| `plan-flat` | 8.1 to 8.6 | `lost-flat`'s room (above), with its map. The rover starts at (−0.95, 0.85) facing down the screen, in the middle of cell (3, 2). | `dock`, in cell (22, 18) |
| `plan-flat` with `shelf: true` | 8.5's last task, chapter 11 | The same, with a package 4 cm across on the bookshelf's bottom shelf, at (0.64, −0.30), and a second goal beside it. The package is drawn; the rover can neither touch nor sense it. | `dock`, and `shelf`: radius 8 cm at (0.85, −0.30) |
| `lost-flat` | 7.6 | Has the map as well since chapter 8. The start is still random, so `task.start` still says that the lesson does not know it. | `dock` |

`shelf` is a switch: `scene={{ base: "plan-flat", shelf: true }}`, and a variant can turn it on or off. `task.goal` stays the dock. A rover parked on `shelf` facing down the screen has the package's middle 12 cm from its side. `scripts/test-finding-a-way.mjs` holds the numbers.

### Labs whose program does not drive

8.1 to 8.4 are about maps and searches. Their program prints, draws and ends without a `sleep()`. That needs no prop, and three of these help:

- `recorder={[]}` hides a strip with nothing on it. The picture takes the room.
- `maxTime={5}` is comfortable and never reached: no simulated time passes. A loop that never ends is stopped by the clock on the wall instead ([below](#loops-that-never-end)).
- `consoleLines={24}` shows a printed map whole.
- `height={640}` gives a long program more lines and the picture its full size.

The status line says "Passed" or "Finished. 1 of 2 checks passed.", with no "in 0.00 s". A tap on Run gives the answer within a tenth of a second or so.

### Loops that never end

A `while` loop that has gone round for 4 s of real time without time passing in the room is stopped from inside, and the lab says which loop, what it waits for and how that stands. The title is "Stopped on line 45" and the line is marked. Every message begins "Your program was still running after 4 s, going round the loop on line 45." What follows depends on the loop:

| The loop | What the message goes on to say |
| --- | --- |
| `while cell is not None:` | It repeats while `cell is not None`. Does `cell` change each time round the loop? |
| `while frontier:`, nothing taken out | It repeats while there is something in `frontier`, which holds 3 things by now. Does the loop take something out of it each time round? |
| `while frontier:`, more and more put in | It repeats while there is something in `frontier`, which holds 1,414,978 things by now. Does the loop put the same things in again and again? |
| `while True:` with no `sleep()` | `while True` never ends by itself. Put `sleep(0.02)` inside it if the robot should go on, because time only moves there, or a `break` to leave it. |
| `while True:` with a `sleep()` it never gets to | The `sleep()` inside it was never reached, and time only moves inside `sleep()`. |
| `while clock() < 2:` | It repeats while `clock() < 2`, and the clock only moves inside `sleep()`. Put `sleep(0.02)` inside the loop. |
| Any other, in a program that drives | It repeats while `not arrived`. Does `arrived` change each time round the loop? Time only moves inside `sleep()`. |

- The loop named is the outermost one that keeps going round. A loop inside it that ends each time is not blamed.
- In a function from the toolbox the title is "Stopped in bfs()" and the message begins with where the function came from.
- **With several cases, the first one stuck gets 4 s and the ones after it 1 s**: they are the same program, and nobody should wait it out three times. So their message says "after 1 s".
- A loop that reads sensors or drives gets the older message much sooner, after 300,000 calls: "… so time stood still."
- A lab's [notes](#notes-something-to-say-beyond-the-checks) can add a sentence: `on: "error"`, `when: "sim.error == 'Stuck'"`.
- A search that takes long and does end is left alone up to 4 s between two sleeps. The chapter's take a thousandth of that.

### The toolbox, when functions stand on functions

By 8.5 a learner's `go_to` imports nine of their functions, some of which import others. The rules, all of which hold for any chapter:

1. **What is saved with a function**: the functions of the same program it calls, the values it reads (`CELL = task.cell`, `LOOKAHEAD = 0.15`), and its imports, those from the toolbox included. So `bfs` is saved with `neighbours`, `is_free` and `STEPS` inside it, and `go_to` with `follow` and `mark`.
2. **What an import inside a saved function means**: `from toolbox import to_xy` inside `draw` is looked up when `draw` is loaded, in the lab that uses it, by the same rule as the lab's own imports: the newest version from a lesson before the lab's.
3. **Which version**, again: learner's own before the course's, for the lesson chosen. A learner's own `astar` can stand on the course's `neighbours`, and the other way round.
4. **What a program has to list**: only the names it writes. `toolbox={["go_to"]}` is enough for a program that calls `go_to`. The Toolbox tab lists what the lab names.
5. **What the console says**: one line for the course's versions the program itself imports, and none for those underneath.
6. **A function that reads the map** (`to_cell`, `to_xy` and all that stand on them) reads `task` when it is loaded. In a lab whose room has no map, importing it stops the program and says why.
7. **An error in a function** is explained with where it is: "In `bfs()` from your toolbox (written in 8.2), line 12: …".
8. **A clip** always gets the course's versions, so that everyone sees the run its question is about.

What chapter 8 saves, and what the course has a version of:

| Function | Saved in | What it does | Stands on |
| --- | --- | --- | --- |
| `to_cell(x, y)`, `to_xy(cell)` | 8.1 | The cell that holds a place; the middle of a cell | `task.cell`, `task.top_left` |
| `is_free(grid, cell)`, `neighbours(grid, cell)` | 8.2 | On the grid and not blocked; the free cells right, up, left and down, in that order | |
| `bfs(grid, start, goal)` | 8.2 | `(path, checked)`, or `(None, checked)` | |
| `draw(path)` | 8.2 | Plots the route | `to_xy` |
| `astar(grid, start, goal)` | 8.3 | As `bfs` | `neighbours` |
| `inflate(grid, cells)` | 8.4 | A new grid, a list of strings | |
| `go_to(goal, pose)` | 8.5 | Plans, drives, plans again; returns the pose on arrival | all of the above but `bfs`, and `update_pose` (7.1), `turn_to_face`, `to_world` (7.3) |

`go_to(goal, pose)` takes the pose the rover believes in and gives back the one it ends with, so a program can call it again from there: `pose = go_to(SHELF, task.start)`, then `pose = go_to(task.goal, pose)`. Shelf, dock and back to the start in one program: 14.3, 16.9 and 33.5 s, no touch, and the rover ends within 3 cm of where it began, on all three realistic rovers. It is not chapter 3's `go_to`, if a learner wrote one of that name: versions are kept by lesson, and chapter 11 gets 8.5's.

### How long a search takes

| In the learner's Python | In Node, one search of the flat |
| --- | --- |
| `bfs`, start to dock, 469 cells | 0.8 ms |
| `astar`, start to dock, 206 cells | 0.7 ms |
| `inflate(task.map, 1)` | 0.6 ms |
| `bfs` on cells of 5 cm, 1,925 cells | 3.4 ms |

A whole lab of 8.1 to 8.4, all its cases and checks, takes 25 to 150 ms in Chrome on a laptop, and the driving labs of 8.5 up to 100 ms. Nothing in the chapter needs a smaller room or a spinner. A phone has not been measured.

### Chapter 8's labs

| Lesson | Labs, by `id` | Others |
| --- | --- | --- |
| [8.1](./finding-a-way-labs.md#lesson-81s-lab) | `grid-maps` | |
| [8.2](./finding-a-way-labs.md#lesson-82s-labs) | `search` | the puzzle `search-order` |
| [8.3](./finding-a-way-labs.md#lesson-83s-lab) | `a-star` | |
| [8.4](./finding-a-way-labs.md#lesson-84s-labs) | `robot-size-point`, `robot-size`, `robot-size-body` | |
| [8.5](./finding-a-way-labs.md#lesson-85s-labs) | `follow-lookahead`, `follow-the-plan`, `follow-the-plan-box` (opens with `follow-the-plan`'s program), `replan`, `to-the-shelf` (opens with `replan`'s) | |
| [8.6](./finding-a-way-labs.md#lesson-86s-clips) | | eight clips |

### Chapter 8: things to know

- **Cells are tuples and grids are strings.** `came_from[cell]` needs `cell` to be `(col, row)` and not `[col, row]`, and `grid[row][col]` has the row first. The two mix-ups are the chapter's commonest, and each has a message of its own: see [Errors](#errors).
- **Pin a map's numbers in a check with `expr`**, on the learner's own functions: `sum(line.count('.') for line in inflate(task.map, 1)) == 310`. Checks and notes can read `task` and call functions that take a millisecond, but not ones that sleep.
- **`plot("route", …)` with the learner's cells** shows nothing and is no error (above). A check on what the console says will still pass.
- **A start in a grown cell is no trouble, a goal in one is.** The searches never look at the start's own cell, so a rover beside a wall gets out (3 of 60 random starts in `lost-flat` are such places, and each has a route). A goal whose cell was grown over is never found, and `astar` gives `None`: keep a goal two cells from anything.
- **Times differ a little from the plan's**, up to a second, and by a hundredth or so from one browser to another. Quote one decimal.

## The arm on its bench: what chapter 9 adds

Chapter 9's arm in Python: two joints in an upright plane beside a table, seen from the side, with a gripper that hangs straight down. It is the machine `<ArmExplorer>` and `<GripLab>` show, with its limits, contacts, efforts and grasps. `/dev/arm-lab` has each of the chapter's labs on one page, [arm-labs.md](./arm-labs.md) has them written out as MDX with their numbers, and every `arm` call is in [robot-api.md](./robot-api.md#arm-the-bench-arm-of-chapter-9-simulator-only-in-v1).

```mdx
<CodeLab
  id="lift-the-can"
  kind="arm"
  scene={{ base: "arm-bench", items: [{ kind: "can", colour: "blue", x: 0.24 }] }}
  lesson="9.5"
  maxTime={5}
  beside="joint-space"
  recorder={["joints", "grip"]}
  toolbox={["ik"]}
  checks={[
    { type: "expr", python: "arm.holding() == 'blue can'", label: "The fingers hold the can" },
    { type: "tip-at", x: 0.24, y: 0.05, tolerance: 0.005 },
    { type: "no-collisions" },
  ]}
  starter={`
    from toolbox import ik

    over = ik(0.24, 0.05, -1)
    down = ik(0.24, -0.04, -1)
    arm.move_joints(over)
    arm.move_joints(down)
    arm.grip(True)
    # the fingers take 0.2 s to close
    sleep(___)
    arm.move_joints(over)
    print(arm.holding())
  `}
  solution={`
    from toolbox import ik

    over = ik(0.24, 0.05, -1)
    down = ik(0.24, -0.04, -1)
    arm.move_joints(over)
    arm.move_joints(down)
    arm.grip(True)
    # the fingers take 0.2 s to close
    sleep(0.2)
    arm.move_joints(over)
    print(arm.holding())
  `}
>
  Pick the can up. How long do the fingers need?
</CodeLab>
```

Places are in metres from the shoulder, x to the right and y up. The table top is at y = −0.10. "The hand" is the wrist, which is what `arm.tip()` gives; the fingertips meet 5 cm below it. The arm starts straight up unless the scene says otherwise.

### The two benches, and what a lesson can put on them

| Scene | Lessons | What is in it |
| --- | --- | --- |
| `arm-bench` | 9.1 to 9.5 | The arm beside a bare table. What `kind="arm"` runs on when it names no scene. |
| `sorting-bench` | 9.6 | The same, with a pad on the table from 0.18 to 0.28 m where a feeder puts one item at a time, a camera over it, and a red, a blue and a yellow bin on the left at −0.12, −0.21 and −0.30 m. |

`scene={{ base: "arm-bench", … }}` changes a bench, and a variant's `scene` changes the lab's:

| Field | What it does | Example |
| --- | --- | --- |
| `start` | The two joint angles the arm starts at, in radians: the shoulder's from level, the elbow's from the line of the upper arm. | `start: [1.571, -1.571]` |
| `pad` | A yellow mark in the air for the hand. Checks call it `"pad"`. It may be out of reach. | `pad: [0.2, 0.15]` |
| `items` | What stands on the table: a `kind`, where its middle is, and a `colour` (`"red"` unless you say `"blue"` or `"yellow"`). | `items: [{ kind: "box", colour: "red", x: 0.23 }]` |
| `holding` | A kind of item in the fingers from the start, gripped 1 cm above its bottom. | `holding: "package"` |
| `feed` | `sorting-bench` only. `count` items (10 unless you say) drawn from `seed`; `bottle: 4` makes the fourth a bottle lying on its side. | `feed: { seed: 1, bottle: 4 }` |
| `view` | The part of the bench in the picture, m. | `view: { x: [-0.1, 0.45], y: [-0.17, 0.37] }` |
| `title` | The scene's name above the picture. | `title: "The tall box"` |

| Kind | Size | Weight | Friction | |
| --- | --- | --- | --- | --- |
| `box` | 3 × 3 cm | 0.5 N | 0.5 | |
| `can` | 3 cm wide, 4 cm tall | 1 N | 0.4 | |
| `bottle` | 4 cm across, on its side | 2 N | 0.3 | Squirts out unless it is gripped 1.4 to 2.6 cm above the table |
| `package` | 4 × 4 cm | 2 N | 0.5 | Cardboard: named "package", with no colour |
| `tall box` | 4 cm wide, 12 cm tall | | | Fixed to the table: something to keep clear of |

The first three feeds, in the order the items come:

| Feed | Items |
| --- | --- |
| 1 | red can, yellow can, yellow can, blue can, blue box, blue box, yellow box, red box, yellow can, blue box |
| 2 | red can, yellow can, blue box, yellow box, yellow box, yellow box, red can, red box, yellow box, yellow can |
| 3 | red can, yellow box, red box, red can, blue can, red can, yellow box, blue can, red can, blue can |

The feeder puts an item's middle from 0.20 to 0.26 m out, and brings the next one 1 s after the last has landed somewhere.

A bench that cannot be set up is said in place of the lab: an item off the table's end, a start past a joint's limit or with the arm in something ("The arm starts with its fingers touching the box. Move its start, or what is in its way."), a feed on `arm-bench`, a field the bench does not have.

### What the picture and the console say

The picture draws the bench as `<ArmExplorer>` does, with a thin blue line behind the hand for the last few seconds. Above it stands "Hand 0.20, 0.15 m"; on the sorting bench "Sorted 4 of 10", and "Wrong bin" and "Dropped" once there is one. When something is touched the part turns red and a badge names it ("Touched the tall box"); when a joint gives way the badge says which. The timeline has a red mark for a touch, a joint that gives way and an item that lands anywhere but in its bin, and a green one for an item in the right bin.

| What happened | The line in the console |
| --- | --- |
| A move past a joint's limit | The shoulder can turn from −20° to 200°; it stopped at −20°. (or "The elbow can turn from −149° to 149°; it stopped at 149°.") Once a run for each joint. |
| A touch | The arm touched the tall box. / The red can touched the red bin. |
| More than a joint can hold | The shoulder gave way: holding 2 N 0.30 m out needs more than its 0.6 N·m. |
| `arm.set_joints()` and no time after it | No time passed after `arm.set_joints()`, so the arm never moved. Time only passes inside `sleep()`. |

A touch does not end the program. The arm stops where it is, a `move_joints` that is going on returns, and the next move starts from there. A held item that comes to rest on the table is not a touch.

### Beside the picture: `beside`

| `beside` | What stands there | Lesson |
| --- | --- | --- |
| `"joint-space"` | The square of all poses: the shoulder's angle across, the elbow's up, a dot for the pose. Poses in which the arm would touch something are grey. The run is drawn in it as it plays, and once it is over a dashed line shows the joint move between the run's two ends. | 9.3 |
| `"speed"` | A bar for each joint: how fast it turns, with a mark at the 2 rad/s it cannot pass. | 9.4 |
| `"effort"` | A bar for each joint: how hard it works to hold what the fingers hold, with a mark at the most it can give (0.6 N·m for the shoulder, 0.5 for the elbow). Red past it, when the joint gives way. | 9.4 |

- The square stands at the side of the picture where the lab is wide, and under it where it is not. The bars are a row under the picture. The lab grows to make room.
- One of the three at a time. On a scene that is not the bench the lab says so in its place.
- `<FlightRecorder>` takes `beside` as well: `<FlightRecorder source={{ lab: "two-views" }} beside="joint-space" lanes={["joints"]} />`.
- The grey is worked out from the bench as it stands before the run, with what the arm starts out holding. It takes about 60 ms for each case.
- A joint's speed is its average over the last 0.04 s, in the bars and in the lane, because a program that asks for a new pose every 0.02 s turns the joint in steps.

### The arm's lanes

An arm lab has no [recorder strip](#recorder-strip) unless it asks for one.

| Lane | Shows |
| --- | --- |
| `joints` | The two angles over time, shoulder above and elbow below, each row as tall as that joint's range, with a line at 0°. |
| `speed` | How fast each joint turns, in orange, a full row being 2 rad/s. |
| `effort` | What each joint gives to hold the load, with a dashed line at its limit. |
| `grip` | A band while the fingers are shut: grey on nothing, in the item's colour with its name while they hold one. |
| `state`, `plot:<name>` | As in any lab. On the bench states are coloured green, violet, orange, cyan, blue, red, yellow, so that the first ones are not mistaken for the items. |

### Checks on the bench

| Check | On the bench |
| --- | --- |
| `tip-at` | `{ type: "tip-at", target: "pad" }` (within 2 mm unless you say) or `{ type: "tip-at", x: 0.2, y: -0.04, tolerance: 0.003 }` (2 cm unless you say). It is judged when the program ends. "The hand is on the pad." / "The hand ended at (0.221, 0.075), 12 cm from (0.20, −0.04). It has to be within 3 mm." |
| `reach` | `{ type: "reach", goal: "pad" }`, "Reach the pad": the hand was on it at any time. "The hand never reached the pad. It came within 8.5 cm of it." |
| `no-collisions` | Reads "Touch nothing on the way". "The arm touched the red bin at 3.82 s, and there were 9 more touches after that." The item being gripped does not count. |
| `console`, `finish-within`, `expr`, `visited`, `state-changes`, `state-count` | As in any lab. |
| `trace`, `settles`, `overshoot` | The signals are `q1`, `q2` (the shoulder's and the elbow's angle, rad), `tip-x`, `tip-y` (m), `speed-1`, `speed-2` (rad/s) and `effort-1`, `effort-2` (N·m). `{ type: "trace", signal: "effort-1", stat: "max", max: 0.6 }` reads "Max shoulder effort at most 0.6": give it a `label`. |

In an `expr` check or a note, `sim` has `joints`, `tip`, `holding`, `collisions` (how many touches), `reached`, and for a feed `sorted`, `wrong` and `dropped`: how many items ended in the bin of their colour, in another bin, and anywhere else. Items are counted, not falls: a can that drops back onto the pad ten times is one.

`measure` hands `"tip-x"`, `"tip-y"`, `"q1"`, `"q2"`, `"sorted"`, `"contact"` (when something was first touched, s) or `"gave-way"` (when a joint first gave way, s) to a `<PredictPanel>` with `answer: "measured"`. The two moments have no number when it never happened, so ask for them only where it does.

### Sorting, and its project

9.6's lab is an ordinary [project](#projects-one-press-many-worlds): `variants` for practice, and `project` with the three feeds. "Run all three" runs them one after another and needs each to pass the lab's checks. `sorting-bench` plays Feed 1 when a lab names no feed.

```tsx
variants={[{ label: "Feed 1", scene: { feed: { seed: 1 } } }]}
project={{ label: "Run all three", noun: "Feed", variants: [
  { label: "Feed 1", scene: { feed: { seed: 1 } } },
  { label: "Feed 2", scene: { feed: { seed: 2 } } },
  { label: "Feed 3", scene: { feed: { seed: 3 } } },
] }}
```

A feed takes about a minute of simulated time and a tenth of a second to work out. It plays at 1× until the learner asks for more. What an arm lets go of with its last line is given time to land before the checks are made. A replay link carries the feed on screen.

### The arm in other widgets

| Widget | On the bench |
| --- | --- |
| `<OrderAndRun kind="arm">` | Works: scene, checks, `recorder` and the badge on the picture. It has no `beside`. 9.5's is in [arm-labs.md](./arm-labs.md#lesson-95s-labs). |
| A `readOnly` lab in a `<PredictPanel>` | Works, with `gate="ran"`. Give the lab an `id` of its own. |
| `<ClipQuiz replay={{ scene: "sorting-bench", … }}>` | Works. The scene's name says that it is the arm's. Lanes are `["joints", "grip"]` unless you name others, and the ring of `cause` goes round the hand. `rover`, `payload`, `noise` and `autopilot` mean nothing there. |
| `<FlightRecorder>` | Works for `source={{ lab }}` and a replay link, with `beside`. Lanes are `["joints", "grip"]`, with the states above them when the program plotted any. |
| `<ExplainMoment lab>` | Works. |
| Replay links and `/replay` | Work. The page shows the scene's name, "Sorting bench", not the feed's. It plays at 1× to 16×, as the lab does. |
| `ghosts` | Work: the hand's path in earlier runs, in grey. |
| `machine`, `noise`, `rover`, `realism`, `autopilot`, `pen`, `show`, `hardware` | Rover labs only. |
| `<BatchRunner>` | Rover only. To run one program on many benches, give the lab `variants` or a `project`. The rover with an arm has a section of its own: [chapter 11](#the-rover-with-an-arm-what-chapter-11-adds). |
| `<ArmExplorer replay={{ lab }}>` | Not built. Use `<FlightRecorder source={{ lab }} beside="joint-space">`. |

### The toolbox in chapter 9

| Function | Saved in | What it does | Stands on |
| --- | --- | --- | --- |
| `hand_at(q1, q2)` | 9.1 | Where the hand is, `(x, y)` | `arm.LINKS` |
| `ik(x, y, elbow)` | 9.2 | `(q1, q2)`, or `None` out of reach. `elbow` is −1 or 1, the sign of the elbow's angle: on the right −1 is elbow up, on the left 1 is. | `arm.LINKS` |
| `move_straight(x, y, elbow, speed)` | 9.3 | Moves the hand along a line, a step every 0.02 s | `ik` |
| `pick(x, y)` | 9.5 | Picks up what stands at x on a surface at height y, and returns `arm.holding()` | `ik`, `move_straight` |
| `place(x, y)` | 9.6 | Swings the hand over (x, y) and lets go, the item's bottom 3 cm above y | `ik` |

`ik` does not know the joints' limits: a point 5 to 10.5 cm from the shoulder gets an answer the elbow cannot reach, and the arm stops at its limit and says so.

### Chapter 9's labs

| Lesson | Labs, by `id` | Others |
| --- | --- | --- |
| [9.1](./arm-labs.md#lesson-91s-labs) | `two-joints`, `two-joints-other-arm` (opens with `two-joints`' program) | |
| [9.2](./arm-labs.md#lesson-92s-lab) | `working-backwards` | |
| [9.3](./arm-labs.md#lesson-93s-labs) | `two-views-joint-move`, `two-views` | a `<FlightRecorder>` of `two-views` |
| [9.4](./arm-labs.md#lesson-94s-labs) | `awkward-poses-stretch`, `awkward-poses-carry`, `awkward-poses` | |
| [9.5](./arm-labs.md#lesson-95s-labs) | `holding-on` | the puzzle `pick-order` |
| [9.6](./arm-labs.md#lesson-96s-labs) | `sorting-arm` (the project), `sorting-arm-elbow`, `sorting-arm-bottle` (opens with `sorting-arm`'s program) | the clip `sorting-arm-drop`, an `<ExplainMoment>` |

### The arm seen from above

`reach-targets` and `pick-and-place` are an older arm: 30 and 25 cm long, lying flat on a table top and seen from above. No lesson uses them. They still work, with their own checks (`placed`, `reach` and `tip-at` with their targets) and scene fields ([Your own scene](#your-own-scene)), and have none of what this section describes: no table to touch, no efforts, no lanes, no `beside`, no camera and no bins. Use the bench for anything new.

### Chapter 9: things to know

- **`arm.move_joints` waits and `arm.set_joints` does not.** After `set_joints` the program goes straight on, and time only passes in `sleep()`. Both joints arrive together, the one with further to go at 2 rad/s.
- **`arm.grip()` does not wait either.** The fingers take 0.2 s. `arm.holding()` says `None` until they have closed.
- **A lifted item needs the wait before the lift**, or the fingers close higher up: a 3 cm box is missed, a 4 cm can is still caught.
- **Angles are radians in programs**, degrees in the console's lines, the square and the lane.
- **Quote the numbers of [arm-labs.md](./arm-labs.md)**, not the plan's. Moves agree to a hundredth of a second. The sorts differ by up to 4 s.
- **In code, the lab's `arm` is an interface.** `ArmDriver` in `src/lib/python/arm-driver.ts` is what the `arm` calls go to, and the bench (`BenchModel` in `arm-bench.ts`) is one that implements it. Chapter 11's arm on a rover can be another, without a change to the calls: a program may use `robot` and `arm` together as soon as a run has both.
- **`node --import ./scripts/ts-hooks.mjs scripts/test-arm-lab.mjs`** (`pnpm test:armlab`) holds what this section says.

## The rover with an arm: what chapter 11 adds

Chapter 9's arm stands on chapter 8's rover, and one program uses both: `robot` drives, `arm` picks up and lets go, `task.map` and `task.stations` say where things are. [delivery-labs.md](./delivery-labs.md) has the chapter's labs as MDX with their numbers, and `/dev/delivery` has them on one page.

```mdx
<CodeLab
  id="deliver"
  kind="rover"
  rover="arm"
  scene="delivery-practice"
  toolbox={["go_to", "pick", "place"]}
  maxTime={120}
  recorder={["state", "wheels", "bumper", "est"]}
  project={{ label: "Run all", noun: "Building", buildings: 20, require: 16 }}
  checks={[
    { type: "expr", python: "sim.delivered", label: "The package is on the table", pass: "Delivered at {sim.delivered_at:.1f} s.", fail: "The package isn't on the table." },
    { type: "no-collisions" },
  ]}
  starter={`from toolbox import go_to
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
print("Done at", t, "s")`}
/>
```

| Scene | What is in it |
| --- | --- |
| `delivery-practice` | The practice flat: `plan-flat` with the package on its bookshelf and a drop table. The start is `plan-flat`'s, (−0.95, 0.85) facing down the screen. The shelf's dock is (0.85, −0.30, −π/2), the table's (−0.25, −0.85, π). |
| `building-<number>` | A building from the generator, such as `building-76`: 2.6 to 3.4 m by 2.0 to 2.6 m, two to four rooms. The same number is always the same building. |

Both have the map (`task.map`), the scanner, the realistic rover's noise and the arm already on the rover, so `rover="arm"` is only needed where a lesson wants to say so. `rover="arm"` in a scene with no stations is an error that names these two.

### Docked, and the arm's rules

`task.stations` is `{"shelf": (x, y, theta), "table": (x, y, theta)}`: where to park, and which way to face. The rover is **docked** when its middle is within 5 cm of the spot and its heading within 0.2 rad (11°). The station is then on its right, as the table is on the right of the arm on its bench: its edge 0.175 m across from the shoulder, its surface at y = −0.10, and at the shelf the package's middle 0.21 m across, each a little nearer or further when the rover is not quite on the spot.

- **Away from a dock** every `arm` call that would move or look raises `NotDocked`, except bringing the arm straight up: "The arm can only reach a station when the rover is docked at it. The rover is on the table's dock, but turned 88° from the dock's heading." The second sentence has the run's own numbers.
- **The wheels are locked while the arm is out**, more than 0.05 rad from straight up. `robot.drive` and `robot.wheels` do nothing, and the console says once "The arm is out: move it back to straight up, [1.571, 0], before driving."
- **`arm.look()`** at a dock is what stands on the station: `(None, "package", 0.219)`, or `None` when nothing does. The number is the package's real place across, to the millimetre.
- **The package** is 3 cm wide and weighs 2 N. Held 0.30 m out or further it is more than the shoulder holds. Let go of over the table's edge it falls, and the console says so.
- Touching anything counts against `no-collisions`, whether the rover's body or the arm did it: "The rover touched the bookshelf." "The arm touched the package."

| On `sim`, in an `expr` check or a note | Value |
| --- | --- |
| `delivered`, `delivered_at` | whether the package lies on the drop table with the fingers off it, and since when, s |
| `package` | where it is: `"shelf"`, `"held"`, `"table"`, `"floor"`, `"rover"`, or `"falling"` |
| `docked`, `holding`, `joints`, `tip` | how the run ended |
| `parked` | how the rover stood when the program first used the arm at each station: `sim.parked["shelf"]` has `x` (the package's place across, m), `edge` (the station's), `off` (from the dock spot, m), `turn` (from the dock's heading, rad), `docked` and `t`. A station the arm was never used at is not in it. |
| `arm_touched`, `rover_touched` | what each touched, in order: `"the package"`, `"the bookshelf"`, `"a wall"` |
| `wheels_locked` | whether the program tried to drive with the arm out |

In a note with `on: "error"`, `sim.error` is `"NotDocked"` for an arm that refused.

### What the learner sees

The room from above, with floors, rugs and furniture, the route, the violet ghost and the two docks (yellow, green once done with), and beside it the arm from the side: straight up while it drives, with the package in its fingers or not, and the station in front of it when the rover is at one. A line over the side view says which: "Arm up for driving", "Docked at the shelf", "Driving with the package", "At the table, facing 88° off", "Delivered". On a phone it is under the room. The same two pictures are in `<BatchRunner layout="tiles">`, `<FlightRecorder>`, `<ClipQuiz>`, `<ExplainMoment>` and on `/replay`.

### Buildings for a project: `buildings`

`project={{ label: "Run all", noun: "Building", buildings: 20, require: 16 }}` draws twenty buildings from the pool. It differs from `rooms` and `tracks` in three ways:

- **The draw stays.** Run all comes back to the same twenty, so that a difference is the learner's change. "New buildings" under the tiles draws others, none of them from the last draw, and runs at once. The draw is kept in the browser.
- **The result is there as soon as it is worked out**, not after a playback: twenty deliveries take under a second. The picture shows one of the buildings as it ended. A tile or a cause that is pressed plays from the start at 4×.
- **A report** stands under the lab in place of the row of cases: how many delivered, the rate and how far it can wander, the pass mark, a tile for each building, the failures sorted by cause, and the rate before the last change to the program. Pressing a tile or a cause plays that building. See [the report](./lesson-authoring.md#what-the-runs-add-up-to-report), which `<BatchRunner>` shares.

| Field | What it does |
| --- | --- |
| `buildings` | Instead of `variants`, `tracks` or `rooms`: this many generated buildings. |
| `seeds` | The numbers to draw from. Defaults to `BUILDING_SEEDS` in `src/lib/python/building-pool.ts`: the 136 of the first 150 in which 11.2's reference delivers five times out of five. |
| `causes` | Causes of failure to tell apart before the lab's own, tried in order: `[{ when: "sim.parked['shelf']['off'] > 0.04", text: "Parked too far off" }]`, on `sim` as in a note. No numbers in `text`: runs are grouped by it. |
| `require`, `checks`, `maxTime` | As for any project. A run passes when all its checks do, and the lab when `require` runs have. |

- The report, the draw, the program it was made with and the result before the last change are kept under `setpoint:report:<lab id>`, and are there after a reload. A tile pressed then is worked out again with the program and the toolbox functions as they were.
- A lab passed this way stays passed when a later draw does worse.
- `pnpm test:lessons` runs a `buildings` project's solution in the first buildings of the pool, as it does for rooms.

### One set of functions for everybody: `courseToolbox`

A lab whose numbers the lesson quotes cannot run with whatever is in a learner's toolbox. With `courseToolbox` the functions in `toolbox` are the course's own for everyone, and the Toolbox tab says so. A batch or a recorder that borrows the lab's program (`program={{ lab }}`) follows it. Use it for read-only labs; a lab the learner works in should use their functions.

## Hints

```mdx
<CodeLab
  id="stop-before-wall-hints"
  kind="rover"
  scene="wall-corridor"
  checks={[{ type: "trace", signal: "range", stat: "final", min: 0.25, max: 0.35, label: "Stop 25 to 35 cm from the wall" }]}
  hints={[
    "Which reading tells you how far the wall is? Should the rover keep driving while that number is big, or while it is small?",
    "A `while` line repeats its indented lines as long as its condition is true. Compare `robot.range()` with a number.",
    "To stop 0.5 m from a wall at quarter speed: `while robot.range() > 0.5:` then, indented, `robot.wheels(0.25, 0.25)` and `sleep(0.05)`; then, not indented, `robot.stop()`.",
  ]}
  starter={`
    # Stop 0.30 m from the wall.
  `}
  solution={`
    while robot.range() > 0.3:
        robot.wheels(0.5, 0.5)
        sleep(0.05)
    robot.stop()
  `}
/>
```

- Write three, rising from a nudge to nearly the answer. The last is a worked example of a similar problem, not this one's solution.
- A "Hint" button under the instructions opens the next one. Open hints stay open, and are still open after a reload.
- A hint costs nothing: it is not a failed run and does not touch the solution, which still unlocks after three runs that do not pass. `result.hints` says how many were open, if you want to know.
- Code goes between backticks and is set in the code font. Write each hint as an ordinary quoted string, as above, where a backtick needs no escape.

## Blanks

Three underscores in a starter mark a gap the learner fills.

```mdx
<CodeLab
  id="first-program-b"
  kind="rover"
  scene="pad-strip"
  checks={[{ type: "stopped-in", goal: "B" }]}
  maxTime={10}
  starter={`
    speed = 0.5        # fraction of full speed
    seconds = ___      # how long to drive
    robot.wheels(speed, speed)
    sleep(seconds)
    robot.stop()
  `}
  solution={`
    speed = 0.5
    seconds = 3
    robot.wheels(speed, speed)
    sleep(seconds)
    robot.stop()
  `}
>
  Pad B is 0.75 m from the start. How long must the rover drive at half speed?
</CodeLab>
```

- A blank is three or more underscores standing by themselves. Underscores inside a comment, a string or a longer name (`__init__`) are just text.
- Blanks are highlighted in the editor, and a click on one selects it, so typing replaces it.
- Run with a blank left does not run. The status line says "Fill in the blank on line 2 first." and the cursor goes to the blank. It is not a failed run.
- On a phone each blank is a field. For a blank with a small set of sensible answers, give `blankChoices` and it becomes a list to pick from: `blankChoices={[["0.1", "0.3", "1.0"], ["-0.5", "0", "0.5"]]}`, one list per blank in the order they appear.

## Recorder strip

Under the picture, a strip of thin lanes shows what happened over the time of the run, in step with playback. A press or a drag on a lane goes to that moment. Past is drawn boldly; once the run is over, what comes after the playback position is drawn faintly.

| Lane | Shows |
| --- | --- |
| `wheels` | What the program told each wheel, as solid orange steps about a zero line. Left wheel above, right below. |
| `speed` | How fast each wheel really turned. In an arm lab, each joint. |
| `range` | The distance sensor's readings, as dots. Faint where nothing is in range. |
| `line` | One row per line sensor, dark while it sees tape. |
| `encoders` | Wheel ticks counted so far. |
| `heading` | The way the rover truly faces. A gyro that drifts reads something else. |
| `bumper` | Red while the rover is pressed against something. |
| `est` | Rover labs only. How far the program's estimate (`est_x`, `est_y`) was from the truth, cm, with a dashed line at what the lab's `estimate` check allows. See [The `est` lane](#the-est-lane). |
| `joints`, `effort`, `grip` | The arm on its bench: its two angles, how hard each joint works, and what the fingers hold. See [The arm's lanes](#the-arms-lanes). |
| `plot:<name>` | A series the program sent to `plot("<name>", value)`. Any kind of lab. A series of text is drawn as bands of colour, with its value at the playback time beside the lane. |
| `state` | The series `plot("state", state)`: a band of colour for each stretch in a state, named, with a legend under the lane. Any kind of lab. See [The state lane](#the-state-lane). |
| `command` | Motor labs only. The input the motor was given, as orange steps about a zero line, with the scene's limit as two dashed lines and a dark cap where the input is at the limit. See [What the motor was given](#what-the-motor-was-given-the-command-lane). |

A rover lab shows `["wheels"]` unless you say otherwise. `recorder={["wheels", "range"]}` asks for more, top to bottom; `recorder={[]}` hides the strip. Arm and motor labs have no strip unless they ask for one: `plot:` lanes and `state` in either, `joints`, `speed`, `effort` and `grip` for the arm on its bench, `command` for a motor. A name that is no lane is left out.

The same lanes, with a replay of the world above them, are a widget of their own: `<FlightRecorder source={{ lab: "that-id" }}>` shows the lab's last run further down the page, with your notes on it or a moment for the learner to find. `<ExplainMoment lab="that-id">` asks the learner to pick a moment on the lab's recorder and write about it. Both are in lesson-authoring.md.

## Replay links

Once a run in the simulator has played, the transport has a link button, "Copy a link to this run". The link is an address on this site, `/replay#run=…`, and everything after `#run=` is the run itself, packed: the program, the scene as the lab was given it, the case that was showing, its noise and seed, the pen, the time limit, the text of any toolbox functions the program imported, and how the lab's recorder looked: the states and colours of its `machine` and the limit of its `estimate` check. Nothing is stored on a server and no recording travels with the link: whoever opens it gets the program run again in their own browser, which gives the same run because the simulator is deterministic for a seed.

- `/replay` shows the program, read-only, over a `<FlightRecorder>` of the run: the wheels lane, with the state lane above it when the program plotted its state. It has the buttons 1×, 2×, 4× and 16×. A link made by `<ExplainMoment>` also carries a time, and the page opens on that moment.
- A link from a project's Run all is to the room in the picture and carries the seeds of all its rooms, so `/replay` makes that room again, with its tint when the lab showed coverage and under the name the lab gave it ("Room 3"). Each press of Run all draws its rooms afresh, so the third room of one press is not the third room of the next. A building goes by its number, which is the same everywhere.
- `<FlightRecorder source={{ replay: "…" }}>` and `<ClipQuiz>` use the same thing inside a lesson. Paste the whole address or only what follows `#run=`.
- A link holds the simulator's version (`SIM_VERSION` in `src/lib/python/replay.ts`, now 1). Raise it whenever a change to the simulation would make an old program drive differently. `/replay` then says the link was made with an older version, shows the program, and runs it only when asked ("Run it on this version"). A link that cannot be read gets a plain message in place of the run.
- A program too long to fit (about 8,000 characters of link) gets no link, and the status line says so: "This program is too long for a link (a link holds about 8,000 characters once packed). Shorten it, or share the code itself."
- On a lab narrower than 448 px the button is at the end of the timeline. It is left out for a run on a real robot.

## Ghosts of earlier runs

For a lab where the learner tries values: a gain, a time, a speed. With `ghosts={3}` the last three runs that finished stay in the picture behind the newest one, as thin grey lines: a rover's trail with a dot where it ended, a motor's angle or speed on its chart, and everything the program sent to `plot()` in the Plot tab. The axes are fitted to all of them, so nothing jumps when a run is added.

```mdx
<CodeLab
  id="position-gain-compare"
  kind="motor"
  scene="position-step"
  ghosts={3}
  maxTime={4}
  starter={`
    TARGET = 2.0
    KP = 2
    KD = 0.2

    while clock() < 3:
        error = TARGET - motor.angle()
        motor.set(KP * error - KD * motor.speed())
        sleep(0.01)
  `}
>
  Run it, then try `KP = 6` and `KP = 20`. Which one gets there first, and which one goes past?
</CodeLab>
```

- A row under the picture names each run. When an earlier program differs from the current one by a single number, the run is called by that number as it was then: `KP 2`, `KP 6`, and the current run `KP 20`. A number passed alone to a call reads `sleep(2)`; a number with no name of its own is called by its line when that is short. A run that differs in any other way is "Run 1", "Run 2".
- Pressing a name draws that run boldly, so it can be told from the others. The cross at the end of the row clears them all.
- Only runs whose program ran to its end are kept. A run that was stopped by hand or ended in an error is not, and the same program is never kept twice.
- Switching between the simulator and a real robot clears them, and so does a change of scene. They are not saved: a reload starts clean.
- The row is there from the start (it says what will happen), so the lab keeps its height. Up to 8 runs are kept, whatever the number; more than five grey lines are hard to tell apart.

## Drawing a shape: the pen and `trail-near`

For labs where the path is the answer: a circle round a post, a square, a shape of the learner's own. `pen` (on the lab, or `pen: true` in the scene) leaves the path of the rover's centre on the floor as a solid ink line, in place of the fading blue trail. The `trail-near` check compares that line with an outline.

```mdx
<CodeLab
  id="circle-the-post"
  kind="rover"
  scene={{
    title: "Circle the post",
    bounds: { minX: -1.2, maxX: 1.2, minY: -1.2, maxY: 1.2 },
    walled: true,
    obstacles: [{ kind: "circle", x: 0, y: 0, r: 0.05 }],
    start: { x: 0, y: -0.5, theta: 0 },
    pen: true,
  }}
  checks={[
    {
      type: "trail-near",
      shape: Array.from({ length: 36 }, (_, k) => [0.5 * Math.cos((k * Math.PI) / 18), 0.5 * Math.sin((k * Math.PI) / 18)]),
      closed: true,
      tolerance: 0.08,
      messages: { missed: "Your line never went round the post: the far side of the circle was {distance} from it." },
    },
    { type: "no-collisions" },
  ]}
  maxTime={15}
  starter={`
    # Once round the post, 0.5 m from its centre, at 0.25 m/s.
    robot.drive(0.25, 0.5)   # turn rate = speed / radius
    sleep(12.6)              # one lap
    robot.stop()
  `}
>
  Drive once round the post.
</CodeLab>
```

The check passes when all of these hold:

1. Every point of the rover's path is within `tolerance` metres of the outline.
2. Every point of the outline is within `tolerance` of the path. So sitting still fails, and so does drawing half the shape.
3. With `closed: true`, the outline's last corner joins its first and the run ends within `tolerance` of where it started.

`shape` is the outline's corners, in metres. A curve is a list of short sides: the circle above has a corner every 10°. Or it is `{ variable: "corners" }`, and the outline is read from the learner's own program after it has run: a list of `(x, y)` pairs under that name, which is how lesson 3.6 lets the learner declare a shape and then has to drive it.

`frame` says where the numbers are measured from. `"world"` is the room. `"start"` is the rover's starting position, with x along the way it first faces and y to its left, so `(0, 0)` is where the rover begins. Left out, corners written in the lesson are in the world and the learner's own list is measured from the start.

Once the program has run the outline is drawn on the floor as a wide, soft violet line (violet is the colour of plans), with the ink line over it. It is not drawn before the first run. (The curriculum's sketch asked for a dashed line. The lab draws it solid, because new art in this product has no dashed lines.)

What the learner reads when it does not pass ("your outline" when the corners are their own, "the outline" otherwise):

| What went wrong | Message | Replace it with |
| --- | --- | --- |
| The line strays | Your line is 0.62 m from your outline at 6.1 s. | `messages.off` |
| Part of the outline has no line near it | Part of the outline was never drawn. Your line stayed 0.75 m away from it. | `messages.missed` |
| A closed shape does not close | It ended 0.14 m from where it started. | `messages.open` |
| The learner's list is not there | Your program has no list called `corners`. Write your corners as `corners = [(0, 0), (1, 0), (1, 1)]`. | |
| The list is not pairs of numbers | `corners` should be a list of (x, y) pairs, like `[(0, 0), (1, 0), (1, 1)]`. | |

When the line both strays and misses, the bigger of the two distances is the one reported. In your own sentences `{distance}` becomes "0.75 m" and `{time}` "6.1 s"; `fail` replaces all three at once. A pass reads "Within 1 cm of the outline all the way, and it ended 1 cm from where it started." Under half a centimetre it is said in millimetres ("Within 2 mm of the outline"), and under half a millimetre without a number ("On the outline all the way, and it ended where it started."), so it never says "0 cm". The check is decided at the moment the line first leaves the outline, so its row turns red in step with the playback. `result.checks[i].outline` holds the outline in world coordinates.

Rules about the learner's shape itself (how many corners, how long the sides) are `expr` checks: the list is an ordinary variable there, `len(corners) <= 8`.

## The toolbox: functions kept between labs

From chapter 3 on, a learner writes a function in one lab and uses it in the next: `forward()` and `turn()` in 3.2, `median_of()` in 4.3, `go_to()` in 8.5. A lab that writes one lists it in `saves`. A lab that uses one lists it in `toolbox`.

```mdx
<CodeLab
  id="forward-by-the-clock"
  kind="rover"
  scene="pad-strip"
  saves={["forward"]}
  checks={[{ type: "stopped-in", goal: "A" }]}
  maxTime={10}
  starter={`
    def forward(metres):
        robot.wheels(0.5, 0.5)
        sleep(metres)          # not right yet: this waits for seconds, not metres
        robot.stop()

    forward(0.5)
  `}
  solution={`
    def forward(metres):
        speed = 0.5 * robot.MAX_SPEED
        robot.wheels(0.5, 0.5)
        sleep(metres / speed + 0.02)
        robot.stop()

    forward(0.5)
  `}
>
  Write `forward(metres)` so the rover stops on pad A, 0.5 m ahead.
</CodeLab>
```

**Saving.** When a run of the learner's own code passes, each function named in `saves` is stored in the browser, and the status line says "Passed. `forward()` is in your toolbox now." What is stored is the function's text with everything it needs to stand alone, in the order the program has it: the top-level functions it calls, the module-level values it reads (`TICK = ...`; not one that only shares its name with a parameter or a variable of the function's own), the imports it uses (of a `from toolbox import a, b, c`, only the names this function uses), and the comment lines directly above any of those. The test call at the bottom of the program is left behind. Running the `solution` saves nothing, and neither does a `readOnly` lab. Only a run of the `solution.py` tab counts as running the solution: a learner who types the same program into their own file has written it, and it is saved. If the program passes without a function of that name, the lab says "Passed, but your program has no function called `forward` to save to your toolbox.", so give the lab a check that fails unless the function exists (a variant with a `call` does it). The text comes back in `result.saved`.

Saved functions are filed by name and by the lesson they were written in, under `setpoint:toolbox` in `localStorage`.

```mdx
<CodeLab
  id="drive-with-the-toolbox"
  kind="rover"
  scene="pad-strip"
  toolbox={["forward"]}
  checks={[{ type: "stopped-in", goal: "A" }]}
  maxTime={10}
  starter={`
    from toolbox import forward

    forward(0.5)
  `}
>
  Your `forward()` from the last lesson is in the toolbox. Use it.
</CodeLab>
```

**Importing.** With `toolbox`, each run starts by building a Python module called `toolbox` from those functions, so `from toolbox import forward` and `import toolbox` both work, in the simulator and on a robot alike. Each function runs in a namespace of its own, with `robot`, `arm`, `motor`, `sleep`, `clock` and `plot` in it, so two functions that each bring a `TICK` do not collide. A function that itself imports from the toolbox brings those along; the lab does not have to list them. [The rules for a long chain of functions](#the-toolbox-when-functions-stand-on-functions) are with chapter 8, which has the longest.

**Which version.** The same name is written more than once: `forward()` goes by the clock in 3.2 and counts encoder ticks in 3.4. Versions are kept per lesson, and a lab gets the newest one written in a lesson *before* its own. So every lab in 3.3 and 3.4 gets 3.2's `forward()`, which is what lets 3.4 open by watching it fail, and 3.5 gets 3.4's. If no version is that old, the lab gets the one from its own lesson, then the oldest later one. To ask for one lesson's version, write `toolbox={["forward@3.2"]}`. The lab's lesson is read from the page. Outside a lesson (the playground, a dev page) a lab gets the learner's newest version, or the course's newest; give `lesson="3.4"` to choose.

**The course's version.** For the lesson chosen, the learner's own function is used if they have saved one. If they never passed that lab, the course's version stands in, the console says so once per run ("Using the course's `forward()`. Yours from 3.4 isn't finished yet.", or one line for all of them: "Using the course's `update_pose()` and `turn_to_face()`. Yours from 7.1 and 7.3 aren't finished yet."), and so does the drawer. Only the functions the program itself imports are named, not the ones those stand on. The course's versions live in `src/lib/python/course-toolbox.ts`, one entry per name and lesson. **When you give a lab `saves`, add its reference solution there**, or later labs have nothing to fall back on.

**The drawer.** A lab with `toolbox` has a Toolbox tab next to `main.py`. It lists each function with its text, line numbers and one sentence on where it came from: "Written in 3.4.", "Written in 3.4, changed here since.", the course's line above, or "The course's version from 3.2, with your changes." Edit opens the function in an editor of its own. Save changes the toolbox for every lab that uses that version, and is refused unless the text still has a `def` with the function's name ("Keep a function called `forward` in here. Labs import it by that name."). "Undo my changes" puts back what the lab saved, or the course's version if the learner started from that. On a phone and in a `readOnly` lab the functions can be read but not changed. A name in `toolbox` that nobody has written is listed as "`bfs()` has not been written yet, so this lab cannot import it."

**Errors.** An error inside a toolbox function is explained like any other, with where it is in front: "In `forward()` from your toolbox (written in 3.4), line 6: ..." (or "In the course's `forward()` (from lesson 3.4), line 6: ..."). The title is "NameError in forward()". Line 6 is counted in the function's own text, and the drawer marks it. The editor marks the line of `main.py` that made the call. The other messages:

| The mistake | Message |
| --- | --- |
| `from toolbox import forward` in a lab without `toolbox` | This lab has no toolbox, so there is nothing to import from it. Write the function in this program. |
| `from toolbox import tern` | Your toolbox in this lab holds `forward()` and `turn()`. There is no `tern` in it. Did you mean `turn`? |
| The learner's edit left a syntax error in `turn()` | `turn()` from your toolbox (written in 3.2) could not be loaded. Line 1 needs a colon at the end. ... Open the toolbox to fix it. |

**Other widgets.** `<BatchRunner>` and anything else built on `computeRuns()` work out the toolbox from the program's own `from toolbox import ...` lines, with the same version rule: a `BatchRunner` reads its lesson from the page, and `computeRuns({ lesson })` takes it as an option. So `program={{ type: "python", code: "from toolbox import forward\nforward(0.5)" }}` in lesson 3.4 runs the learner's timed `forward()` from 3.2, or the course's.

## Inside a PredictPanel

Wrap a lab in `<PredictPanel>` and the lab's Run button reads "Make your prediction first" and is disabled until the learner locks a prediction in. The keyboard shortcut waits too. After that, running the code is what reveals the answer.

```mdx
<PredictPanel
  question="What happens with the sleep(1) line deleted?"
  options={[
    { label: "It drives forever" },
    { label: "It does not move at all", correct: true },
    { label: "Python shows an error" },
  ]}
  explain="The wheels were told to go, then at once told to stop, with no time in between."
>
  <CodeLab
    id="first-program-no-sleep"
    kind="rover"
    scene="pad-strip"
    readOnly
    starter={`
      robot.wheels(0.5, 0.5)
      robot.stop()
    `}
  />
</PredictPanel>
```

- The panel shows its feedback when a run has shown its outcome: it finished, or hit the time limit. A run stopped by hand does not count. Nor does a run of the learner's own edits that ends in an error (a typo should not give the answer away); they fix it and run again. When the program that ran is the one the lesson gave (a `readOnly` lab, or an untouched starter), an error is an outcome like any other and does count.
- For a slider guess with `answer: "measured"`, give the lab `measure` and it hands that number to the panel when the run ends: `"time"` (the program's seconds), `"plot:<name>"` (the last value sent to that plot), and for a rover `"distance"` (metres driven), `"x"`, `"y"`, `"heading"` or `"range"`; for a motor `"angle"` or `"speed"`; for the arm on its bench `"tip-x"`, `"tip-y"`, `"q1"`, `"q2"`, `"sorted"`, `"contact"` or `"gave-way"` ([Checks on the bench](#checks-on-the-bench)). In a motor scene with a unit of its own (the lift), `"angle"` and the scene's name (`"height"`) both hand over that unit: centimetres. With variants it is measured in the case on screen.
- A lab with checks inside a panel holds the step twice: the panel's gate is met by the first run, and the lab's own by a run that passes. That is how lesson 5.6 shows task 1's run again and then asks for task 2, in one lab: see [Lesson 5.6's labs](#lesson-56s-labs). Give the lab `gate={false}` when only the prediction should hold the step, as lesson 5.3's second lab does.
- On a narrow lab the button reads "Predict first"; the status line gives the sentence in full.

## Put the lines in order: `<OrderAndRun>`

The step between reading code and writing it. The learner drags the lines of a short program into order and runs it on the robot, so a wrong order has something to show for itself: the rover stops early, or Python names the line it could not read. There is no editor. A global in lesson files.

```mdx
<OrderAndRun
  id="first-program-order"
  kind="rover"
  scene="pad-strip"
  lines={[
    "speed = 0.5",
    "seconds = 3",
    "robot.wheels(speed, speed)",
    "sleep(seconds)",
    "robot.stop()",
  ]}
  checks={[{ type: "stopped-in", goal: "B" }]}
  explain="The two numbers have to exist before the wheels line reads them, and stop() only means something after the wait."
>
  Put these in order so the rover stops on pad B.
</OrderAndRun>
```

| Prop | What it does |
| --- | --- |
| children | The question, above the lines. |
| `lines` | The program, in the right order, one string per line. Keep each line's own indentation: `"    sleep(0.05)"`. The learner sees them shuffled, the same way every visit, and never already in order. |
| `distractors` | Lines that do not belong. With any, a row "Lines below here are left out" joins the list and every tile starts above it: the learner drags the extras under the row. |
| `before`, `after` | Code that always runs first or last. Shown above and below the tiles, numbered with them, but not movable. Use them for a function call that tries the lines out: `after="turn(90)"`. `before` may import from the toolbox (`from toolbox import neighbours`): no prop is needed, and the course's version stands in as in a code lab. |
| `kind`, `scene`, `noise`, `maxTime` | As a code lab takes them. `maxTime` defaults to 20 s. |
| `checks` | What a working program does, in the code lab's own [checks](#checks). |
| `recorder` | The lanes of the [recorder strip](#recorder-strip) under the picture. A rover puzzle shows `["wheels"]`; `[]` hides the strip, for a program that does not drive. |
| `explain` | Shown once the puzzle is solved. |
| `hint` | The sentence on the lesson bar while the step is held. |
| `id` | A name for the puzzle. Needed only when another widget uses its program (see below). |
| `narrow` | Keep it inside the text column, lines above picture. Without it the puzzle runs wide, lines beside picture. |

**The gate.** Inside a `<Step>` the puzzle holds Continue until one of two things happens: a run passes every check, or the lines are in exactly the order you wrote them and that program has run. So with `checks`, two lines that may swap can swap ("That order works too"), and with no `checks` only your order counts. Give checks whenever the program does something you can measure. A run that fails or ends in an error counts as a miss; after three, a "Show the order" button appears, and the learner still has to run the program it gives.

**What the learner sees.** A line too long for its tile wraps inside it, so nothing is cut off, and its later rows start two characters in from where the line itself starts, however deep that is; a tile on a phone holds about 24 characters in a row, so short lines read best. When some line is eight or more spaces deep, a phone shows every level two spaces deep instead of four, in slightly smaller type (the program that runs keeps its own). Put a loop at the top level rather than in a function where you can. A Python error marks the tile it happened on in red and says what is wrong in the same plain words as a code lab. The console only appears when the lines contain `print(` or `plot(`. On a phone each tile has a handle to drag and Move up and Move down buttons, as `<Order>` has.

## One program, used by other widgets

A code lab or an `<OrderAndRun>` with an `id` can lend its program to other widgets on the same page. They read the code as it stands at that moment, edits included:

- `<BatchRunner program={{ lab: "that-id" }}>` runs it once in each of its lanes, or twenty times with small differences, or as a grid of [tiles](./lesson-authoring.md#a-square-for-every-run-layouttiles) that each say whether the lab's checks passed. Without a `scene` the runs are in the lab's own room, with its rover, its `noise`, its `autopilot` and its random start. See lesson-authoring.md.
- `<DrawPrediction program={{ lab: "that-id" }}>` asks the learner to draw the path first, then shows the path the program really takes.

Two code labs that carry one program on from task to task are another thing: they share a `storageKey`, or the second [opens with the first one's program](#a-lab-that-opens-with-an-earlier-labs-program-program). See [Two labs, one program](#two-labs-one-program-storagekey).

The two must be on the same page and the lab must be a rover lab. If the id is wrong the widget says "There is no code lab called …" in place of a picture, so a typo cannot go unnoticed. Runs made this way happen out of sight in the same Python, with the same 100 Hz clock, and never change what the lab itself shows.

In a component, the same thing is three hooks from `@/components/codelab`: `useLabCode(id)` (the current program, or null while the lab is not on the page), `useLabRun(id)` (the last run that played to its end: `{ code, worlds, takes, shown, result, replays }`, or null; `replays[i]` is what a replay link of case `i` holds) and `useSharedLab(id)` for both, plus `player`: the lab's own playback (`t`, `recording`, `seek()`, `subscribe()`), which is how `<ExplainMoment>` reads the moment the learner has scrubbed to.

## On a phone

On a screen narrower than 640 px a lab is something to read and run, not to write in:

- The program is shown read-only, coloured like the editor, with Run. The picture takes the code's place while a run plays, as it does in any narrow lab.
- Each blank is a field (or a list, with `blankChoices`). What the learner fills in becomes part of their saved code.
- A strip at the bottom says "Continue this lab on a laptop". "Send me a link" opens the phone's share sheet (or copies the link where there is none). The link is the lesson's address with `#lab=<id>&code=<the code>` after it. Nothing is uploaded and there is no account: the code travels in the link. Opened on a laptop, the lab puts the code in its editor, says "This is the code from your link." and takes the code out of the address bar. Code that arrives this way is never run by itself, even with `autoRun`.
- "Edit here" swaps the editor in, for a learner who wants to type on the phone.
- A run that takes no simulated time stays on the code, unless the program has drawn something in the room (a route, a grid, dots): then the lab switches to the picture, as it does for a run that plays.
- With more than one function saved, the status line is one line: "Passed. 4 functions are in your toolbox now."
- A `readOnly` lab has nothing to carry over, so it keeps its ordinary look and has no strip. Its code pane is as tall as its program (never less than three lines, never more than the usual pane, where a long program scrolls), so a three-line program to watch does not sit in a tall empty box. The picture keeps its full height, so the lab grows when Run swaps it in.
- After a run that does not pass, the lab stays on the picture so the miss can be seen and the check's message read. The Checks panel then has a button in place of the words "Change the code and run it again.": "Edit the code" where there is an editor (a narrow lab on a wide screen, or after "Edit here"), "See the code" on a phone, where the code is to read. It shows the code and scrolls it into sight. This is true of any lab too narrow to put its code beside the picture, not only on a phone. The panel's top row is as tall as the button from the start, so nothing moves when it comes.
- Programs longer than 6,000 characters do not fit in a link; the strip says so.

A lab step's gate can always be skipped in the lesson shell, so a phone learner can carry on reading.

## Three complete examples

Each of these passes with its `solution`. The test script reads the examples out of this file and runs them, so they stay true.

### Rover: stop before the wall

```mdx
<CodeLab
  id="wall-stop-p"
  kind="rover"
  scene="wall-stop"
  checks={[{ type: "stopped-in", goal: "stop" }, { type: "no-collisions" }]}
  starter={`
    # Drive up to the wall and stop 30 cm short of it.
    robot.wheels(0.5, 0.5)
    sleep(3)
    robot.stop()
    print("range:", round(robot.range(), 2))
  `}
  solution={`
    TARGET = 0.30    # metres
    KP = 1.5         # metres per second, per metre of error

    while True:
        error = robot.range() - TARGET
        plot("error", error)
        if abs(error) < 0.005:
            break
        robot.drive(KP * error, 0)
        sleep(0.02)

    robot.stop()
    print("Stopped", round(robot.range(), 3), "m from the wall")
  `}
>
  The rover has a distance sensor facing forward. Drive up to the wall and stop inside the circle,
  30 cm short of it. Read the sensor with `robot.range()` rather than guessing a time.
</CodeLab>
```

### Motor: hold an angle against a load

```mdx
<CodeLab
  id="lift-pid"
  kind="motor"
  scene="arm-with-gravity"
  maxTime={10}
  checks={[
    { type: "settles", signal: "angle", target: 1.5, tolerance: 0.03, by: 2 },
    { type: "overshoot", signal: "angle", target: 1.5, maxPercent: 20 },
  ]}
  starter={`
    # P alone: watch where the weight ends up.
    TARGET = 1.5
    KP = 8.0

    while clock() < 4:
        error = TARGET - motor.angle()
        motor.set(KP * error)
        plot("error", error)
        sleep(0.01)
  `}
  solution={`
    TARGET = 1.5
    KP, KI, KD = 8.0, 10.0, 0.8
    DT = 0.01

    integral = 0.0
    while clock() < 4:
        error = TARGET - motor.angle()
        integral += error * DT
        u = KP * error + KI * integral - KD * motor.speed()
        motor.set(u)
        plot("error", error)
        sleep(DT)
  `}
>
  The motor is lifting a weight. Hold the shaft at 1.5 rad, to within 0.03 rad.
</CodeLab>
```

### Arm seen from above: pick and place

The older arm. An example on chapter 9's bench is under [The arm on its bench](#the-arm-on-its-bench-what-chapter-9-adds).

```mdx
<CodeLab
  id="pick-and-place"
  kind="arm"
  scene="pick-and-place"
  checks={[
    { type: "placed", object: "block", zone: "tray" },
    { type: "expr", python: "arm.holding() is None", label: "The gripper ends up empty" },
  ]}
  starter={`
    import math

    L1, L2 = arm.LINKS

    def joints_for(x, y):
        c2 = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2)
        q2 = math.acos(max(-1.0, min(1.0, c2)))
        if x >= 0:
            q2 = -q2
        q1 = math.atan2(y, x) - math.atan2(L2 * math.sin(q2), L1 + L2 * math.cos(q2))
        return [q1, q2]

    # The block is at (0.30, 0.30). The tray is at (-0.32, 0.28).
    arm.move_joints(joints_for(0.30, 0.30))
  `}
  solution={`
    import math

    L1, L2 = arm.LINKS

    def joints_for(x, y):
        c2 = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2)
        q2 = math.acos(max(-1.0, min(1.0, c2)))
        if x >= 0:
            q2 = -q2
        q1 = math.atan2(y, x) - math.atan2(L2 * math.sin(q2), L1 + L2 * math.cos(q2))
        return [q1, q2]

    arm.move_joints(joints_for(0.30, 0.30))
    arm.grip(True)
    arm.move_joints(joints_for(-0.32, 0.28))
    arm.grip(False)
    print("holding:", arm.holding())
  `}
>
  Pick the block up and put it down in the tray.
</CodeLab>
```

### Writing code inside MDX

- Pass code as a template literal: ``starter={`...`}``. Indent it to match the MDX around it; the shared indentation and the first blank line are removed.
- Inside a template literal a backslash is an escape. Write `\\n` to get `\n` into the Python source, and `\\d` in a regular expression.
- A backtick or `${` cannot appear in the code unescaped. Python rarely needs either.
- `checks` is a JavaScript array, so `Math.PI / 2` works there.

## Messages the learner sees

These are the exact strings, so that lesson text can refer to them.

### Status line, next to Run

| When | Text |
| --- | --- |
| Before a run (wide) | `⌘ Enter runs the code` (`Ctrl Enter` off Apple keyboards) |
| Before a run (narrow) | Ready to run |
| Python loading in the background | Getting Python ready |
| Run pressed before Python has loaded | Starting Python. The first run takes a few seconds. |
| Running | Running / Running solution.py / Running on the robot |
| Passed | Passed in 5.62 s ("Passed", when the program never slept and took no time) |
| Passed, a lab with `saves` | Passed. `forward()` and `turn()` are in your toolbox now. (narrow: "Passed. 2 functions are in your toolbox now.") |
| Passed, but a function in `saves` is not in the program | Passed, but your program has no function called `spin` to save to your toolbox. |
| Passed, with variants | Passed in all 3 cases (two cases: "Passed in both cases"; with `require`: "Passed in 2 of 3 cases") |
| Not passed, with variants | 1 of 3 cases passed. |
| A project being worked out | Running. Track 2 of 3 |
| A project passed | Passed on all 3 tracks (with `require`: "Passed on 10 of 12 rovers") |
| A project not passed | 2 of 3 tracks passed. |
| Enough cases passed, and one broke a check marked `always` | 8 of 10 rooms passed. Room 4: fell at 47.0 s. (in a lab's own cases: "2 of 3 cases passed. Top: fell at 4.0 s.") |
| Too few passed, or several broke such a check | 5 of 10 rooms passed. 1 room ended in a fall. 2 rooms got stuck. |
| The rover went over a drop | Fell down the stairs at 78.5 s. 1 of 3 checks passed. |
| Practice that went well, in a lab with a project | Passed in both cases. Now press Race. |
| A link that could not be made | This program is too long for a link (a link holds about 8,000 characters once packed). Shorten it, or share the code itself. |
| Run pressed with a blank left | Fill in the blank on line 2 first. |
| Opened from a "Send me a link" link | This is the code from your link. |
| Inside a PredictPanel, before the prediction | The code runs once you have made your prediction. (The Run button reads "Make your prediction first".) |
| Finished, some checks failed | Finished in 3.00 s. 1 of 2 checks passed. |
| A lab with `kind="python"` | Passed / Finished. 1 of 3 checks passed. / Stopped |
| Finished, a lab with no checks, with cases or without | Finished in 3.00 s ("Finished", when the program took no time) |
| Cut off at the cap | Stopped at the 60 s time limit |
| Stop pressed | Stopped at 1.24 s |
| An error | the error's title, in red |

The checks list is headed "Checks". Next to the heading it says:

| When | Text |
| --- | --- |
| Before a run | Run your code to see how it does. |
| During a run | Checking as it runs. |
| Every check passed | All checks passed (or "Passed" when there is only one) |
| Some did not | 1 of 2 passed. Change the code and run it again. (A `readOnly` lab, and one with `gate="ran"`, says only "1 of 2 passed.") |
| With variants, enough cases passed | Passed in all 3 cases |
| With variants, not enough | 1 of 3 cases passed. Change the code and run it again. |
| Enough cases passed, and one broke a check marked `always` | 8 of 10 rooms passed, which would be enough, but Room 4 failed a check that no room may fail. |
| Too few passed, and some broke such a check | 5 of 10 rooms passed. 1 room ended in a fall. 2 rooms got stuck. Change the code and run it again. |
| Practice that went well, in a lab with a project | Both cases passed. This was practice: press Race to pass the lab. |
| A case with `checks: []` | This case is here to watch. It is not checked, and it is no part of passing the lab. |
| The run ended in an error | Not checked, because the program did not finish. |
| Stop was pressed | Not checked, because the run was stopped. |
| Running on a robot | Checks run in the simulator only. |

### Errors

Every error has a title, a plain explanation, and (when it adds something) Python's own wording underneath. The line is marked in the editor, and the lines of the learner's program that led there are listed and can be clicked.

| The mistake | Title | Message |
| --- | --- | --- |
| `while robot.range() > 0.3` with no colon | SyntaxError on line 1 | Line 1 needs a colon at the end. Lines that open a block (if, else, while, for, def) end with a colon. |
| `print("range:", robot.range()` | SyntaxError on line 1 | The ( on line 1 is never closed. Add the matching ). |
| `print("hello)` | SyntaxError on line 1 | The text on line 1 is missing its closing quote. |
| `if robot.range() = 2:` | SyntaxError on line 1 | Line 1 uses = where Python expects ==. One = stores a value; two compare values. |
| The line after `while ...:` is not indented | IndentationError on line 2 | Line 2 should be indented. The lines inside an if, while, for or def start four spaces further in than the line that opens the block. |
| `robot.wheels(sped, sped)` where `speed` exists | NameError on line 2 | Python does not know the name 'sped'. Did you mean 'speed'? |
| `math.pi` without `import math` | NameError on line 1 | Python does not know the name 'math'. Add 'import math' at the top of your program. |
| `robot.wheel(0.5, 0.5)` | AttributeError on line 1 | robot has nothing called 'wheel'. Did you mean robot.wheels? |
| `robot.wheels("fast", 1)` | TypeError on line 1 | robot.wheels(left, right): left must be a number, not the text 'fast'. |
| `robot.wheels(0.5)` | TypeError on line 1 | robot.wheels(left, right): missing 1 required positional argument: 'right'. |
| `robot.stop(1)` | TypeError on line 1 | robot.stop() takes no arguments, but 1 was given. |
| `readings / 50` with `readings` a list | TypeError on line 2 | Line 2 divides a list by a number. Python cannot do that. A list holds many values, and arithmetic works on one number at a time. Make one number from it first, for example `sum(readings) / len(readings)` for an average, or go through it with a `for` loop. |
| `value * 2` where `value` is `None` | TypeError on line 3 | Line 3 multiplies None by a number. Python cannot do that. None is what a function gives back when it has no `return` line, and what a name holds before it is given a value. |
| `"0.5" / 2` | TypeError on line 1 | Line 1 divides text by a number. Python cannot do that. Turn text into a number first with `float()` or `int()`. |
| `round(total ** 0.5, 2)` with `total` negative | TypeError on line 2 | Line 2 has a complex number where an ordinary number is needed. Python makes one when it takes the square root of a negative number with `** 0.5`. Print the number under the root: it should not be negative. |
| `1 / x` with `x = 0` | ZeroDivisionError on line 2 | Line 2 divides by zero. Check the value you divide by before dividing. |
| `robot.line()[4]` | IndexError on line 2 | List index out of range. The position you asked for is past the end. A list of 4 items has positions 0 to 3. |
| `grid[col][row]` | IndexError on line 5 | `grid[row][col]`: the row comes first, because `grid` is a list of rows. There is no row 25 in `grid`: its rows run from 0 to 21. |
| `grid[row][col]` past the edge | IndexError on line 5 | There is no column 26 in `grid`: its columns run from 0 to 25. Check that a cell is on the grid before you look it up. |
| `grid[cell]` with `cell` a tuple | TypeError on line 5 | A list is looked up with one number at a time. For a cell `(col, row)` of a grid that is `grid[row][col]`: the row first. |
| `came_from[path]`, or `path in came_from`, with `path` a list | TypeError on line 5 | `path` is a list, and a dictionary cannot be asked for a list. Look up one thing from it, such as a cell `(col, row)`. |
| `row[3] = "#"` with `row` a string | TypeError on line 5 | Line 5 changes one letter of a piece of text, and Python does not allow that. Build a new one: `line[:col] + "#" + line[col + 1:]`. |
| `task.map[3] = ...` | TypeError on line 5 | Line 5 changes something that cannot be changed. If it is `task.map`, make a copy first with `list(task.map)`. |
| `len(path)` or `for cell in path` with `path` None | TypeError on line 5 | Line 5 uses None as if it held something. None is what a function gives back when it found nothing, or when it ends without a `return`. |
| `random.choices(guesses, weights=scores)` with every score 0 | ValueError on line 5 | Every weight is 0, so there is nothing to choose from: every guess scored 0. Make the score less strict, or give every weight a very small number to start from. |
| `import numpy` | ModuleNotFoundError on line 1 | There is no module called 'numpy' here. Python's standard library and setpoint are available. |
| `robot.wheels(speed, speed)` inside a function, a line above the function's own `speed = 0.5` | UnboundLocalError on line 2 | Line 2 reads 'speed' before the function it is in has given it a value. Move the line that sets 'speed' above line 2. |
| `count = count + 1` inside a function, with `count` set outside it | UnboundLocalError on line 4 | Line 4 reads 'count' before the function it is in has given it a value. A function that sets 'count' anywhere inside it does not look at the 'count' outside. To use that one, make 'global count' the first line of the function. |
| A function that calls itself for ever | RecursionError on line 2 | A function keeps calling itself and never stops (line 2). Give it a condition that ends the chain of calls. |
| `sleep(-1)` | ValueError on line 1 | sleep(seconds): seconds cannot be negative. |
| `motor.set(3)` in a rover lab | RobotError on line 1 | This lab has no motor. It has a rover: use robot here. |
| `robot.scan()` in a scene without a scanner | RobotError on line 1 | This robot has no 360° scanner. |
| `input("?")` | RobotError on line 1 | input() does not work here. A robot program runs by itself and cannot wait for typing. |
| `arm.move_joints(0.5)` | TypeError on line 1 | arm.move_joints(q) needs a list of joint angles, such as [0.5, -1.0], not a value of type float. |
| `arm.move_joints([0.5])` | ValueError on line 1 | This arm has 2 joints: give 2 angles, in radians. arm.move_joints(q) got 1. |
| `arm.move_joints(ik(0.4, 0, -1))` with `ik` answering None | TypeError on line 3 | arm.move_joints(q) needs a list of joint angles, such as [0.5, -1.0], and got None. None is what a function gives back when it found nothing, or when it ends without a `return`. |
| `arm.look()` on a bench with no pad for items | RobotError on line 1 | There is no camera over a pad in this scene. |
| `task.bins` on a bench with no bins | RobotError on line 1 | There are no bins in this scene. |
| `task.bins["red can"]` | KeyError on line 2 | There is no bin called 'red can'. `task.bins` is looked up by colour: 'red', 'blue' or 'yellow'. |
| `colour, kind, x = arm.look()` with the pad empty | TypeError on line 2 | Line 2 uses None as if it held something. None is what a function gives back when it found nothing, or when it ends without a `return`. |
| `robot.pose()` on a real robot | RobotError on line 1 | A real robot does not know where it is. robot.pose() only works in the simulator. |

Programs that do not let time pass:

| What happened | Title | Message |
| --- | --- | --- |
| A loop that reads sensors or sends commands but never sleeps | Stopped on line 2 | Your program made 300,000 robot calls in a row without calling sleep(), so time stood still. Time only moves forward inside sleep(). Add sleep(0.02) inside the loop around line 2. |
| A `while` loop that goes round for 4 s without a sleep() | Stopped on line 2 | Your program was still running after 4 s, going round the loop on line 2. And then what to look at: [Loops that never end](#loops-that-never-end). |
| Anything else that keeps Python busy (a `for` loop over a huge range) | Stopped: the program stopped calling sleep() | Python was busy for 6 seconds without calling sleep(), so the run was stopped. Time only moves forward inside sleep(). If your program has a loop, put sleep(0.02) inside it. |

When the `sleep()` that should be in the loop sits straight after it, one level too far out, the first message goes on: "Your sleep() on line 3 comes after the loop. Line 3 should be indented under the `while` on line 1, so it repeats." The words before that are unchanged, so lessons can keep quoting them.

Not errors, but lines the lab writes into the console itself:

- `The run reached its 60 s time limit and was stopped.`
- `Stopped at 1.24 s.`
- `The shoulder can turn from −20° to 200°; it stopped at 200°.` and the bench's other lines, under [What the picture and the console say](#what-the-picture-and-the-console-say). The arm seen from above says `Joint 1 cannot reach 5.00 rad. Its limits are -0.35 to 3.49, so it stops at 3.49.`

### Beginner slips

The program runs, and the lab adds a line to the console saying what the slip did. Each is said once per run. Code between backticks is shown in the code font, without the backticks.

| The slip | What happens | The line in the console |
| --- | --- | --- |
| `robot.stop` without brackets (any function named but not called, on a line by itself) | Runs; nothing stops | Line 3 names \`robot.stop\` but does not run it. Add brackets to run it: \`robot.stop()\`. |
| `robot.wheels(50, 50)` | Clamped to 1, runs at full speed | Line 1: Wheel commands go from -1 to 1, so 50 was treated as 1 (full speed). |
| `robot.wheels(-50, 0)` | Clamped to -1 | Line 1: Wheel commands go from -1 to 1, so -50 was treated as -1 (full speed backwards). |
| `sleep(2400)`, a number that looks like milliseconds | Runs until the time limit | Line 2: \`sleep(2400)\` waits 2,400 seconds, which is 40 minutes. \`sleep()\` takes seconds: did you mean \`sleep(2.4)\`? |
| `sleep(90)` in a lab capped at 60 s | Runs until the time limit | Line 2: \`sleep(90)\` waits 90 seconds, but this lab stops after 60. \`sleep()\` takes seconds. |
| Wheels on and off with no `sleep()` between | Ends at once; the rover has not moved | No time passed while the wheels were on. Time only passes inside \`sleep()\`. |
| `while robot.range() < 0.3:` (the comparison is backwards) | The loop never runs | Line 1: Your loop's condition was false the first time it was checked, so its body never ran. |
| `while robot.range() > 30:` (centimetres) | The loop never runs | The same line, then: \`robot.range()\` is in metres. |

The last three are only said when the program ended without any time passing, which is when the learner is looking at a rover that did nothing.

Indentation that leaves a block empty is Python's own error, rewritten to say which line belongs under which:

| The slip | Title | Message |
| --- | --- | --- |
| The line after `while True:` is not indented | IndentationError on line 2 | Line 2 should be indented under the \`while\` on line 1, so it repeats. |
| The same after `if ...:` | IndentationError on line 2 | Line 2 should be indented under the \`if\` on line 1, so it only runs when the condition is true. |
| The same after `else:` | IndentationError on line 4 | Line 4 should be indented under the \`else\` on line 3, so it runs in that case. |
| The same after `def ...:` | IndentationError on line 2 | Line 2 should be indented under the \`def\` on line 1, so it is part of the function. |

### Hints, the phone strip

- Hints: the button reads "Hint", then "Another hint". Beside it: "There are 3 hints if you get stuck. They start small.", "1 of 3 showing", "That is the last hint.".
- Phone strip: "Continue this lab on a laptop", "Code is easier to write with a keyboard. Send yourself a link: it opens this lesson with your code in it.", buttons "Send me a link" and "Edit here", then "Sent. Open it on your laptop." or "Link copied. Paste it into a message to yourself." or "This program is too long to fit in a link. Copy the code across instead."

When Python itself cannot start: "Python could not start", with "Python did not load. Check your connection, then reload the page and run again."

## Running on a robot

Pass `hardware` an object with the `RobotAdapter` methods (`begin`, `end`, `wheels`, `stop`, `led`, `beep`, `telemetry`, and optionally `onAbort`; see `src/lib/python/hardware.ts`). The lab knows nothing about how the robot is reached. `createMockRobot()` from `@/components/codelab` is a pretend robot for demos and tests.

On a robot the same program runs in real time: `sleep(1)` waits one second, sensor calls return the robot's latest readings, and `robot.pose()` raises the error in the table above. There is no recording to replay, the viewport shows the wheel commands and readings live, checks are not run, and a robot run never counts as a pass. It needs a browser with JSPI (current Chrome and Edge); elsewhere the learner sees "This browser cannot run code on a robot" and the simulator keeps working.

## Trying things out

- `/playground` is the lab with a scene picker and five working examples. `/playground?example=follow-line` and `/playground?scene=maze-simple` link straight to one.
- `/dev/codelab` shows one lab of each kind, then one for each of variants, hints, blanks, the prediction lock, the console's notes, the recorder's lanes and function calls. Narrow the window below 640 px for the phone view. `/dev/codelab/fixtures?lab=<name>` shows a single lab in a known state (`&w=600` sets its width; `&spec=<JSON of props>` describes a lab on the spot, and `&spec=stored` reads the JSON from `sessionStorage` under `setpoint:dev-spec`, for one too long for an address).
- `node --import ./scripts/ts-hooks.mjs scripts/test-codelab.mjs` drives the labs in a real browser against the running dev server. `--only=text` runs the tests whose name contains the text, and `--shots` saves a screenshot of each into `.shots/codelab-test/`. Every `<CodeLab>` example in this file is run by it.
- `/dev/deciding` shows chapter 6's labs: the state lane and the diagram, the rooms with stools and stairs, coverage, and a project of ten generated rooms. Its programs are in `src/app/dev/deciding/programs.ts`.
- `node --import ./scripts/ts-hooks.mjs scripts/test-deciding.mjs` (`pnpm test:deciding`) runs those programs with no browser, in the lab's real worker, and holds every number this file quotes for chapter 6. It takes about 20 s. `--pool` adds the reference vacuum in every room of the pool, with five seeds each (about a minute more).
- `/dev/where-am-i` shows chapter 7's labs: the ghost, dots and clouds, a lab with no robot, tiles, and a project of twenty lost rovers.
- `node --import ./scripts/ts-hooks.mjs scripts/test-lessons.mjs` (`pnpm test:lessons`) reads every `<CodeLab>`, `<OrderAndRun>` and `<ClipQuiz>` out of the lesson files and runs it with no browser: each solution has to pass all its cases and its project. It runs the labs that [arm-labs.md](./arm-labs.md) writes out as well. Give it part of a route, such as `feedback/tuning`, for one lesson. All of them take about half a minute. Run it after any change to the lab or the simulator.
- `/dev/finding-a-way` shows chapter 8's labs: the printed map, routes and grids over the room, a box that drops onto the route, the shelf, and the checkpoint's eight clips. `node --import ./scripts/ts-hooks.mjs scripts/test-finding-a-way.mjs` (`pnpm test:finding`) runs its programs with no browser and holds every number quoted for chapter 8. It takes about half a minute, most of it waiting for loops that never end.
- `/dev/arm-lab` shows chapter 9's labs: the arm on its bench, the square of its poses, the bars, a pick to put in order and the sorting project (`/dev/arm-lab?preview=all` shows every step at once). Its labs are in `src/app/dev/arm-lab/labs.ts`. `node --import ./scripts/ts-hooks.mjs scripts/test-arm-lab.mjs` (`pnpm test:armlab`) runs them with no browser, each mistake the plan names included, compares Python with the chapter's TypeScript step for step, and holds every number quoted for chapter 9. It takes about ten seconds.
- `/dev/tuning` shows chapter 5's labs. Its last five steps are the lift's labs for lessons 5.5 and 5.6 (`/dev/tuning?preview=all` shows every step at once); their programs, checks and notes are in `src/app/dev/tuning/lift.ts`.
- `node --import ./scripts/ts-hooks.mjs scripts/test-lift.mjs` (`pnpm test:lift`) runs those programs with no browser, in the lab's real worker, and holds every number this file quotes for the lift, and what two labs under one `storageKey` keep. It takes a few seconds.
- After installing dependencies, `node scripts/copy-pyodide.mjs` copies the Python runtime into `public/pyodide/`.
