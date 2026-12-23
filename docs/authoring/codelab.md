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
- With `checks`, it holds the step's Continue button until a run passes them. `hint="..."` changes the line on the
  lesson bar ("Get every check to pass to continue."). Pass `gate={false}` for a lab that is only there to try
  things in. A lab with no checks does not hold the step.
- `gate="ran"` holds the step until the program has run once: played to its end, with no error and not stopped
  half way. The checks, if there are any, do not have to pass. Use it for a read-only program the learner is
  meant to watch, and for a first try where a miss is the point. The bar says "Run the program to continue."
  unless you give a `hint`. Do not write a gate of your own on `useLabRun` for this.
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
| `kind` | `"rover" \| "arm" \| "motor"` | required | What the program controls: `robot`, `arm` or `motor`. |
| `scene` | scene name or object | plainest scene of that kind | Where it runs. See [Scenes](#scenes). |
| `starter` | `string` | required | The code the learner starts from. A leading blank line and shared indentation are removed, so it can be indented to match your MDX. |
| `solution` | `string` | none | A working answer. "Show solution" unlocks after three runs that do not pass, or once the lab has been passed. It opens as a read-only `solution.py` tab that can be run. |
| `checks` | `CheckSpec[]` | `[]` | What a passing run looks like. See [Checks](#checks). With no checks, every run that finishes without an error passes. |
| `maxTime` | `number` | `60` | Cap on simulated seconds. |
| `noise` | `RoverNoise` | none | Rover only. `{ range, wheelSlip, wheelBias, gyro, gyroDrift, line }`, all optional. Seeded, so every run is the same. |
| `variants` | `LabVariant[]` | none | Run the program once in each of these cases instead of once in `scene`. See [Variants](#variants-one-program-several-worlds). |
| `require` | `number` | all of them | How many of the `variants` must pass. A case with `checks: []` is not counted. |
| `rover` | `Partial<RoverParams> \| "cargo"` | the scene's | Rover labs: this lab's rover, in every case that names none of its own. `"cargo"` is the rover with the crate on: slower to answer, as lessons 5.7 and 5.8 need. |
| `log` | `string[]` | none | Keep a run log under the code: one row per run with these variables' values and how the run did. See [The run log](#the-run-log). |
| `notes` | `LabNote[]` | none | Things to say about a run beyond its checks. See [Notes](#notes-something-to-say-beyond-the-checks). |
| `project` | `LabProject` | none | A second button that runs the program in many worlds at once, and is what passes the lab. See [Projects](#projects-one-press-many-worlds). |
| `realism` | `{ label, noise }` | none | Rover labs: a switch in the bar that adds this noise to every case while it is on: `{ label: "Real sensors", noise: { line: 0.03 } }`. |
| `consoleLines` | `number` | `5` | How many lines of console show without scrolling, from 3 to 30. The Plot tab is the same height. |
| `hints` | `string[]` | none | Up to three hints, from a nudge to nearly the answer. See [Hints](#hints). |
| `blankChoices` | `string[][]` | none | On a phone, a list to pick from for each `___` in the starter, in order. See [Blanks](#blanks). |
| `recorder` | `Lane[]` | `["wheels"]` for a rover lab | The lanes of the strip under the picture. `[]` hides it. See [Recorder strip](#recorder-strip). |
| `measure` | `string` | none | Inside a `<PredictPanel>` whose answer is `"measured"`: the number of the run to hand back. See [Inside a PredictPanel](#inside-a-predictpanel). |
| `ghosts` | `number` | 0 | Keep this many earlier runs in the picture, faint, to compare with the newest. See [Ghosts of earlier runs](#ghosts-of-earlier-runs). |
| `pen` | `boolean` | the scene's | Rover labs: the rover's pen is down, so its path stays as a solid ink line. A scene can say `pen: true` as well. See [Drawing a shape](#drawing-a-shape-the-pen-and-trail-near). |
| `show` | `{ range?: boolean, heading?: boolean }` | decided by the program | Rover labs: draw the distance sensor and its Range readout, or the Heading readout, whatever the program does (`true`), or never (`false`). See [The sensor in the picture](#the-sensor-in-the-picture). |
| `saves` | `string[]` | none | Functions to keep when the lab passes: `saves={["forward", "turn"]}`. See [The toolbox](#the-toolbox-functions-kept-between-labs). |
| `toolbox` | `string[]` | none | Functions from earlier labs this lab's programs may import: `toolbox={["forward", "turn"]}`. Adds a Toolbox tab beside `main.py`. |
| `lesson` | `string` | the page's lesson | The lesson the lab belongs to, as `"3.4"`. Inside a lesson it is read from the page; give it only where there is none. It decides which version of a toolbox function the lab gets and where a saved one is filed. |
| `height` | `number` | `500`, plus the strips | Height in pixels of the editor and the simulation column when they sit side by side. Left out, it is 500 plus the height of the recorder strip and the row of variant chips, so the picture keeps its size. |
| `readOnly` | `boolean` | `false` | The code can be run but not changed, and nothing is saved. Use it for demonstrations. |
| `autoRun` | `boolean` | `false` | Run once, by itself, the first time the lab scrolls into view. |
| `storageKey` | `string` | `id` | Save the learner's code under this name instead. Two labs with the same `storageKey` share code. |
| `onPass` | `(result: LabResult) => void` | none | Called when a run passes. |
| `onResult` | `(result: LabResult) => void` | none | Called at the end of every run, pass or not. |
| `hardware` | `RobotAdapter \| null` | none | Rover labs only. A real robot to run on. A Simulator / Robot switch appears. See [Running on a robot](#running-on-a-robot). |
| `children` | MDX | none | Instructions, shown above the editor. |
| `className` | `string` | none | Added to the outer element. |

The lab fills the width of its container and lays itself out from that width, not from the window: side by side from 768 px, stacked with a Code / Simulation switch below that. It works from 340 px to 1200 px. Its parent must give it a width (any normal block does; inside a flex row give it `w-full` or `flex-1`). One thing does go by the screen: below 640 px the lab is the [phone view](#on-a-phone).

The learner's code is saved in `localStorage` under `setpoint:codelab:<storageKey or id>`, along with how many runs have failed, how many hints are open and whether the lab has been passed. The page first renders the starter and swaps the saved code in after it loads, so there is no hydration mismatch.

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

The course's own rooms (`pad-strip`, `wall-corridor`, `doorway`, chapter 4's `wall-1m`, `outlier-corridor`, `scan-room`, `dock-wall` and the rest) work here by name too. They are listed, with their goal ids, under "The rooms" in `lesson-authoring.md`.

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

A two-link arm (30 cm and 25 cm) on a table top, seen from above, with its base at the origin.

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

- **Rover:** `title`, `bounds`, `walled` (default `true`), `obstacles` (`{ kind: "rect", x, y, w, h, angle?, label? }`, `{ kind: "circle", x, y, r }`, `{ kind: "wall", a: {x, y}, b: {x, y} }`), `tapes` (`{ points: [{x, y}, ...], width, closed? }`), `goals` (`{ id, x, y, r, label? }`), `start` (`{ x, y, theta }`), `view` (`{ x: [min, max], y: [min, max] }`), `grid`, `rover` (changes to the reference rover), `scanner` (number of rays; 0 means none), `noise`.
- **Arm:** `title`, `links`, `limits` (one `[min, max]` per link), `start` (one angle per link), `jointSpeed` (default 2 rad/s), `gripRange`, `objects` (`{ id, x, y, r, label?, tone? }`), `zones` and `targets` (`{ id, x, y, r, label? }`), `view`.
- **Motor:** `title`, `mode` (`"position"` or `"speed"`), `params` (`{ gain, tau, maxInput, deadband, load }`), `target`, `targetLabel` (what the dashed line is called, "Target" by default; `false` leaves the line out when the lab asks the learner to read the value off the plot), `tolerance`, `duration` (seconds of plot shown before a run), `visual` (`"dial"` or `"weight"`).

To change one thing about a preset, name it as the base: `scene={{ base: "wall-stop", noise: { range: 0.02 } }}`.

A goal is `{ id, x, y, r, label?, noun? }`. `label` is the word drawn on it. `noun` is what the lesson calls the thing when "pad" is the wrong word: with `noun: "mark"`, a missed `stopped-in` check reads "The rover ended 25 cm from the centre of the mark", and a `<BatchRunner>` says "On the mark" and "2 of 3 ended on the mark."

A scene that cannot work (an unknown name, or a scene of another kind) shows a panel headed "This code lab is set up wrong" with the reason, in place of the lab.

## Checks

Each check is an object with a `type`. All of them also take `label` (replaces the wording in the list; code between backticks is set in the code font), `hint` (replaces the line under it before the run) and `fail` (said when the check does not pass, in place of the lab's own sentence; code between backticks is set in the code font). Use `fail` when the lesson has a better word for the thing than the lab does. A check that is set up wrong ("This scene has no goal called ...") keeps its own words, so a typo in the lab is not hidden. Labels are written for you from the scene, so `{ type: "reach", goal: "stop" }` in `wall-stop` reads "Reach “Stop here”".

A `fail` text can quote what the check measured. On the built-in checks, `{value}` is the number ("0.31"; `{value:1}` for one decimal), `{cm}` the same number as centimetres ("3.5"; `{cm:0}` for none after the point) and `{time}` the moment it was decided ("3.2 s"), on the checks that have them (`trace`, `settles`, `overshoot`, `laps`, `stays-on-line`). On an `expr` check, anything in braces is filled in by Python as in an f-string, so it can quote the learner's own values: `fail: "Your average was {round(average, 3)}."`.

| Type | Lab | Fields | Passes when |
| --- | --- | --- | --- |
| `reach` | rover, arm | `goal` or `goals`, `inOrder?`, `by?` | The rover drives into each goal (the arm's tip touches each target), in order if asked, by time `by` if given. |
| `stopped-in` | rover | `goal` | The program ends with the wheels commanded to zero and the rover's centre on the goal's pad. The label reads "Stop on pad A" (a goal with a word on it: "Stop on the “Dock” pad"). A miss is measured centre to centre, the number a learner can check against the picture: "The rover ended 25 cm from the centre of pad A. It has to end within 5 cm." |
| `no-collisions` | rover | none | The rover never presses against a wall or an obstacle. |
| `finish-within` | any | `seconds` | The program reaches its last line within this many simulated seconds. |
| `distance` | rover | `min?`, `max?` | The distance driven along the path, in metres, is in range. |
| `final-heading` | rover | `angle`, `tolerance?` (0.15) | The rover ends facing `angle` radians, counter-clockwise from +x. |
| `console` | any | `contains` or `matches` | Some printed line contains the text, or matches the regular expression. |
| `settles` | any | `signal`, `target`, `tolerance`, `by` | The signal is within ±`tolerance` of `target` from time `by` until the program ends. |
| `overshoot` | any | `signal`, `target`, `maxPercent`, `from?` | The signal never goes past `target` by more than `maxPercent` of the step from its starting value (or `from`). |
| `trace` | any | `signal`, `stat`, then `min?` / `max?` or `near` + `tolerance`, `after?`, `before?` | A statistic of the signal (`"final"`, `"max"`, `"min"`, `"mean"`, `"abs-max"`, `"std"`), optionally over a time window, is in range. `"std"` is the spread: the standard deviation of the samples in the window. A distance held to under 10 cm is said in centimetres: "Largest y position is 3.5 cm. It should be at most 3 cm." |
| `laps` | rover, on a track | `count`, `maxLapTime?` (seconds, or `"par"`) | The rover drives `count` laps, each within the limit. The run ends at the finish line. See [Tracks, laps and par](#tracks-laps-and-par). |
| `stays-on-line` | rover, on tape | `maxOff?` (0.5 s) | The sensor bar is never off the tape for longer than `maxOff` seconds at a stretch. |
| `tip-at` | arm | `target`, or `x` and `y`; `tolerance?` (0.02 m) | The tip ends on the target or the point. |
| `placed` | arm | `object`, `zone` | The object ends inside the zone and the gripper has let go of it. |
| `expr` | any | `python`, `label` (required) | The Python expression is true after the run. See below. |
| `trail-near` | rover | `shape`, `tolerance`, `closed?`, `frame?`, `messages?` | The line the rover draws follows an outline. See [Drawing a shape](#drawing-a-shape-the-pen-and-trail-near). |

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
{ type: "tip-at", target: "t3" }
{ type: "tip-at", x: 0.2, y: 0.4, tolerance: 0.01 }
{ type: "placed", object: "block", zone: "tray" }
{ type: "expr", python: "arm.holding() is None", label: "The gripper ends up empty" }
{ type: "trail-near", shape: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], closed: true, tolerance: 0.05 }
{ type: "trail-near", shape: { variable: "corners" }, closed: true, tolerance: 0.1 }
```

### Signals

`settles`, `overshoot` and `trace` read a recorded signal, sampled 100 times a second over the program's own run.

| Lab | Signals |
| --- | --- |
| rover | `x`, `y`, `heading`, `left`, `right` (wheel speeds, m/s), `left-command`, `right-command` (what the program asked for, -1 to 1), `speed`, `turn-rate`, `range` (what the sensor said, noise and all), `range-true` (the real distance straight ahead of the rover's front, which no noise touches: the one to judge parking by) |
| arm | `q1`, `q2`, ... (joint angles), `tip-x`, `tip-y` |
| motor | `angle`, `speed`, `input` |
| any | `plot:<name>` for whatever the program sent to `plot("<name>", value)` |

### `expr`

The escape hatch. `python` is one expression, evaluated after the run in the learner's own namespace (their variables and functions, plus `robot`, `arm`, `motor` and `math`), with a `sim` object holding the ground truth:

| On `sim` | Lab | Value |
| --- | --- | --- |
| `time`, `output`, `kind` | any | seconds the program ran, the list of printed lines, the lab's kind |
| `x`, `y`, `theta`, `pose` | rover | where the rover ended |
| `distance`, `collisions`, `reached`, `stopped` | rover | metres driven, number of hits, goal ids reached in order, whether the program left the wheels at zero |
| `laps`, `par`, `off_tape` | rover | on a track: the seconds each finished lap took, and the track's par (`None` without one); on tape: the seconds spent off it in all |
| `source` | any | the text of the program that ran, for a note about how it is written |
| `joints`, `tip`, `holding`, `objects`, `reached` | arm | final joint angles, tip `(x, y)`, held object id or `None`, `{id: [x, y]}`, target ids touched |
| `angle`, `speed`, `input` | motor | final values |
| `trace(signal)`, `values(signal)`, `series(name)` | any | a recorded signal as `(time, value)` pairs, just its values, or a `plot()` series |

```tsx
{ type: "expr", python: "sim.collisions == 0 and sim.x > 1.0", label: "Get past the posts without touching them", fail: "The rover did not get past x = 1 m cleanly." }
{ type: "expr", python: "max(sim.values('speed')) <= 0.3", label: "Never go faster than 0.3 m/s" }
{ type: "expr", python: "'KP' in globals() and KP > 0", label: "Define a positive gain called KP" }
```

A true value passes with "Yes.". A false one shows `fail`, or "This was not true when the program ended.". An expression that raises fails with "This could not be checked." and Python's reason.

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
| `noise` | Rover only. Imperfections, on top of the scene's and the lab's. |
| `seed` | Seeds the simulator's noise and Python's `random` for this case. Without it every case uses the same seeds as a lab without variants. |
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
- `text` is filled in by Python as an f-string, so it can quote values. Code between backticks is set in the code font.
- `on: "fail"` says it only when the case did not pass, `on: "pass"` only when it did. Without `on`, whenever `when` is true.
- Every note whose `when` holds is listed under the checks, in the order written, once the run has played to its end. With variants each case has its own. They come back in `result.notes`.
- A `when` that raises says nothing. A note never changes whether the run passed.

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
| `seeds` | The seeds `tracks` draws from. Defaults to the course's race pool, `RACE_SEEDS` in `src/lib/python/scenes.ts`: 30 of the 36 generated tracks. On each of them the reference pairs (kp 3 with kd 0.4, kp 4 with kd 0.6) lap three times inside par with at least 0.6 s to spare, and no follower without D does. The six left out are tracks where a P-only follower can just meet par. |
| `checks`, `maxTime` | What a world of the project has to do, and its cap. Default to the lab's. |
| `require` | How many of the worlds have to pass. Defaults to all of them. |

How it behaves:

- The worlds are worked out one after another in the background while the first plays. The status line counts them: "Running. Track 2 of 3". Stop cancels the whole run and nothing is judged.
- The learner always sees a run played before a verdict: the chips and the checks are decided when playback of the world on screen reaches its end, at whatever speed, or at once with "Skip to the result".
- The verdict is in the project's words: "Passed on all 3 tracks", "2 of 3 tracks passed."
- An ordinary Run in a lab with a project is practice. It is checked and logged as usual, its result has `run: "practice"`, and it does not call `onPass`: the status line says "Passed in both cases. Now press Race." In a lesson, the Continue button asks for the project: "Press Race and pass all 3 tracks to continue."
- A replay link made after a race carries the seeds of all its tracks and the one that was showing. No checks travel in a link, so the replay runs for the lab's `maxTime` where the race stopped at the finish line.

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
| `speed` | How fast each wheel really turned. |
| `range` | The distance sensor's readings, as dots. Faint where nothing is in range. |
| `line` | One row per line sensor, dark while it sees tape. |
| `encoders` | Wheel ticks counted so far. |
| `heading` | The gyro heading. |
| `bumper` | Red while the rover is pressed against something. |
| `plot:<name>` | A series the program sent to `plot("<name>", value)`. Any kind of lab. |

A rover lab shows `["wheels"]` unless you say otherwise. `recorder={["wheels", "range"]}` asks for more, top to bottom; `recorder={[]}` hides the strip. Arm and motor labs have no strip unless they ask for `plot:` lanes. `state` is reserved for a later round and is not drawn yet.

The same lanes, with a replay of the world above them, are a widget of their own: `<FlightRecorder source={{ lab: "that-id" }}>` shows the lab's last run further down the page, with your notes on it or a moment for the learner to find. `<ExplainMoment lab="that-id">` asks the learner to pick a moment on the lab's recorder and write about it. Both are in lesson-authoring.md.

## Replay links

Once a run in the simulator has played, the transport has a link button, "Copy a link to this run". The link is an address on this site, `/replay#run=…`, and everything after `#run=` is the run itself, packed: the program, the scene as the lab was given it, the case that was showing, its noise and seed, the pen, the time limit, and the text of any toolbox functions the program imported. Nothing is stored on a server and no recording travels with the link: whoever opens it gets the program run again in their own browser, which gives the same run because the simulator is deterministic for a seed.

- `/replay` shows the program, read-only, over a `<FlightRecorder>` of the run. A link made by `<ExplainMoment>` also carries a time, and the page opens on that moment.
- `<FlightRecorder source={{ replay: "…" }}>` and `<ClipQuiz>` use the same thing inside a lesson. Paste the whole address or only what follows `#run=`.
- A link holds the simulator's version (`SIM_VERSION` in `src/lib/python/replay.ts`, now 1). Raise it whenever a change to the simulation would make an old program drive differently. `/replay` then says the link was made with an older version, shows the program, and runs it only when asked ("Run it on this version"). A link that cannot be read gets a plain message in place of the run.
- A program too long to fit (about 8,000 characters of link) gets no link, and the status line says so: "This program is too long for a link (a link holds about 8,000 characters once packed). Shorten it, or share the code itself."
- The button is left out on a lab narrower than 448 px, and for a run on a real robot.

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

**Saving.** When a run of the learner's own code passes, each function named in `saves` is stored in the browser, and the status line says "Passed. `forward()` is in your toolbox now." What is stored is the function's text with everything it needs to stand alone, in the order the program has it: the top-level functions it calls, the module-level values it reads (`TICK = ...`), the imports it uses, and the comment lines directly above any of those. The test call at the bottom of the program is left behind. Running the `solution` saves nothing, and neither does a `readOnly` lab. Only a run of the `solution.py` tab counts as running the solution: a learner who types the same program into their own file has written it, and it is saved. If the program passes without a function of that name, the lab says "Passed, but your program has no function called `forward` to save to your toolbox.", so give the lab a check that fails unless the function exists (a variant with a `call` does it). The text comes back in `result.saved`.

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

**Importing.** With `toolbox`, each run starts by building a Python module called `toolbox` from those functions, so `from toolbox import forward` and `import toolbox` both work, in the simulator and on a robot alike. Each function runs in a namespace of its own, with `robot`, `arm`, `motor`, `sleep`, `clock` and `plot` in it, so two functions that each bring a `TICK` do not collide. A function that itself imports from the toolbox brings those along; the lab does not have to list them.

**Which version.** The same name is written more than once: `forward()` goes by the clock in 3.2 and counts encoder ticks in 3.4. Versions are kept per lesson, and a lab gets the newest one written in a lesson *before* its own. So every lab in 3.3 and 3.4 gets 3.2's `forward()`, which is what lets 3.4 open by watching it fail, and 3.5 gets 3.4's. If no version is that old, the lab gets the one from its own lesson, then the oldest later one. To ask for one lesson's version, write `toolbox={["forward@3.2"]}`. The lab's lesson is read from the page. Outside a lesson (the playground, a dev page) a lab gets the learner's newest version, or the course's newest; give `lesson="3.4"` to choose.

**The course's version.** For the lesson chosen, the learner's own function is used if they have saved one. If they never passed that lab, the course's version stands in, the console says so once per run ("Using the course's `forward()`. Yours from 3.4 isn't finished yet."), and so does the drawer. The course's versions live in `src/lib/python/course-toolbox.ts`, one entry per name and lesson. **When you give a lab `saves`, add its reference solution there**, or later labs have nothing to fall back on.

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
- For a slider guess with `answer: "measured"`, give the lab `measure` and it hands that number to the panel when the run ends: `"time"` (the program's seconds), `"plot:<name>"` (the last value sent to that plot), and for a rover `"distance"` (metres driven), `"x"`, `"y"`, `"heading"` or `"range"`; for a motor `"angle"` or `"speed"`. With variants it is measured in the case on screen.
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
| `before`, `after` | Code that always runs first or last. Shown above and below the tiles, numbered with them, but not movable. Use them for a function call that tries the lines out: `after="turn(90)"`. |
| `kind`, `scene`, `noise`, `maxTime` | As a code lab takes them. `maxTime` defaults to 20 s. |
| `checks` | What a working program does, in the code lab's own [checks](#checks). |
| `recorder` | The lanes of the [recorder strip](#recorder-strip) under the picture. A rover puzzle shows `["wheels"]`. |
| `explain` | Shown once the puzzle is solved. |
| `hint` | The sentence on the lesson bar while the step is held. |
| `id` | A name for the puzzle. Needed only when another widget uses its program (see below). |
| `narrow` | Keep it inside the text column, lines above picture. Without it the puzzle runs wide, lines beside picture. |

**The gate.** Inside a `<Step>` the puzzle holds Continue until one of two things happens: a run passes every check, or the lines are in exactly the order you wrote them and that program has run. So with `checks`, two lines that may swap can swap ("That order works too"), and with no `checks` only your order counts. Give checks whenever the program does something you can measure. A run that fails or ends in an error counts as a miss; after three, a "Show the order" button appears, and the learner still has to run the program it gives.

**What the learner sees.** A line too long for its tile wraps inside it, with the later rows set in, so nothing is cut off; a tile on a phone holds about 24 characters in a row, so short lines read best. A Python error marks the tile it happened on in red and says what is wrong in the same plain words as a code lab. The console only appears when the lines contain `print(` or `plot(`. On a phone each tile has a handle to drag and Move up and Move down buttons, as `<Order>` has.

## One program, used by other widgets

A code lab or an `<OrderAndRun>` with an `id` can lend its program to other widgets on the same page. They read the code as it stands at that moment, edits included:

- `<BatchRunner program={{ lab: "that-id" }}>` runs it once in each of its lanes, or twenty times with small differences. See lesson-authoring.md.
- `<DrawPrediction program={{ lab: "that-id" }}>` asks the learner to draw the path first, then shows the path the program really takes.

The two must be on the same page and the lab must be a rover lab. If the id is wrong the widget says "There is no code lab called …" in place of a picture, so a typo cannot go unnoticed. Runs made this way happen out of sight in the same Python, with the same 100 Hz clock, and never change what the lab itself shows.

In a component, the same thing is three hooks from `@/components/codelab`: `useLabCode(id)` (the current program, or null while the lab is not on the page), `useLabRun(id)` (the last run that played to its end: `{ code, worlds, takes, shown, result, replays }`, or null; `replays[i]` is what a replay link of case `i` holds) and `useSharedLab(id)` for both, plus `player`: the lab's own playback (`t`, `recording`, `seek()`, `subscribe()`), which is how `<ExplainMoment>` reads the moment the learner has scrubbed to.

## On a phone

On a screen narrower than 640 px a lab is something to read and run, not to write in:

- The program is shown read-only, coloured like the editor, with Run. The picture takes the code's place while a run plays, as it does in any narrow lab.
- Each blank is a field (or a list, with `blankChoices`). What the learner fills in becomes part of their saved code.
- A strip at the bottom says "Continue this lab on a laptop". "Send me a link" opens the phone's share sheet (or copies the link where there is none). The link is the lesson's address with `#lab=<id>&code=<the code>` after it. Nothing is uploaded and there is no account: the code travels in the link. Opened on a laptop, the lab puts the code in its editor, says "This is the code from your link." and takes the code out of the address bar. Code that arrives this way is never run by itself, even with `autoRun`.
- "Edit here" swaps the editor in, for a learner who wants to type on the phone.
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

### Arm: pick and place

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
| Passed | Passed in 5.62 s |
| Passed, a lab with `saves` | Passed. `forward()` and `turn()` are in your toolbox now. |
| Passed, but a function in `saves` is not in the program | Passed, but your program has no function called `spin` to save to your toolbox. |
| Passed, with variants | Passed in all 3 cases (two cases: "Passed in both cases"; with `require`: "Passed in 2 of 3 cases") |
| Not passed, with variants | 1 of 3 cases passed. |
| A project being worked out | Running. Track 2 of 3 |
| A project passed | Passed on all 3 tracks (with `require`: "Passed on 10 of 12 rovers") |
| A project not passed | 2 of 3 tracks passed. |
| Practice that went well, in a lab with a project | Passed in both cases. Now press Race. |
| A link that could not be made | This program is too long for a link (a link holds about 8,000 characters once packed). Shorten it, or share the code itself. |
| Run pressed with a blank left | Fill in the blank on line 2 first. |
| Opened from a "Send me a link" link | This is the code from your link. |
| Inside a PredictPanel, before the prediction | The code runs once you have made your prediction. (The Run button reads "Make your prediction first".) |
| Finished, some checks failed | Finished in 3.00 s. 1 of 2 checks passed. |
| Finished, a lab with no checks | Finished in 3.00 s |
| Cut off at the cap | Stopped at the 60 s time limit |
| Stop pressed | Stopped at 1.24 s |
| An error | the error's title, in red |

The checks list is headed "Checks". Next to the heading it says:

| When | Text |
| --- | --- |
| Before a run | Run your code to see how it does. |
| During a run | Checking as it runs. |
| Every check passed | All checks passed (or "Passed" when there is only one) |
| Some did not | 1 of 2 passed. Change the code and run it again. (A `readOnly` lab says only "1 of 2 passed.": there is no code to change.) |
| With variants, enough cases passed | Passed in all 3 cases |
| With variants, not enough | 1 of 3 cases passed. Change the code and run it again. |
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
| `import numpy` | ModuleNotFoundError on line 1 | There is no module called 'numpy' here. Python's standard library and setpoint are available. |
| `robot.wheels(speed, speed)` inside a function, a line above the function's own `speed = 0.5` | UnboundLocalError on line 2 | Line 2 reads 'speed' before the function it is in has given it a value. Move the line that sets 'speed' above line 2. |
| `count = count + 1` inside a function, with `count` set outside it | UnboundLocalError on line 4 | Line 4 reads 'count' before the function it is in has given it a value. A function that sets 'count' anywhere inside it does not look at the 'count' outside. To use that one, make 'global count' the first line of the function. |
| A function that calls itself for ever | RecursionError on line 2 | A function keeps calling itself and never stops (line 2). Give it a condition that ends the chain of calls. |
| `sleep(-1)` | ValueError on line 1 | sleep(seconds): seconds cannot be negative. |
| `motor.set(3)` in a rover lab | RobotError on line 1 | This lab has no motor. It has a rover: use robot here. |
| `robot.scan()` in a scene without a scanner | RobotError on line 1 | This robot has no 360° scanner. |
| `input("?")` | RobotError on line 1 | input() does not work here. A robot program runs by itself and cannot wait for typing. |
| `arm.move_joints(0.5)` | TypeError on line 1 | arm.move_joints(q) needs a list of joint angles, such as [0.5, -1.0], not a value of type float. |
| `arm.move_joints([0.5])` | ValueError on line 1 | arm.move_joints(q) needs 2 joint angles, one per joint, but got 1. |
| `robot.pose()` on a real robot | RobotError on line 1 | A real robot does not know where it is. robot.pose() only works in the simulator. |

Programs that do not let time pass:

| What happened | Title | Message |
| --- | --- | --- |
| A loop that reads sensors or sends commands but never sleeps | Stopped on line 2 | Your program made 300,000 robot calls in a row without calling sleep(), so time stood still. Time only moves forward inside sleep(). Add sleep(0.02) inside the loop around line 2. |
| A loop that does nothing with the robot and never sleeps (`while True: pass`) | Stopped: the program stopped calling sleep() | Python was busy for 4 seconds without calling sleep(), so the run was stopped. Time only moves forward inside sleep(). If your program has a loop, put sleep(0.02) inside it. |

When the `sleep()` that should be in the loop sits straight after it, one level too far out, the first message goes on: "Your sleep() on line 3 comes after the loop. Line 3 should be indented under the `while` on line 1, so it repeats." The words before that are unchanged, so lessons can keep quoting them.

Not errors, but lines the lab writes into the console itself:

- `The run reached its 60 s time limit and was stopped.`
- `Stopped at 1.24 s.`
- `Joint 1 cannot reach 5.00 rad. Its limits are -0.35 to 3.49, so it stops at 3.49.`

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
- `/dev/codelab` shows one lab of each kind, then one for each of variants, hints, blanks, the prediction lock, the console's notes, the recorder's lanes and function calls. Narrow the window below 640 px for the phone view. `/dev/codelab/fixtures?lab=<name>` shows a single lab in a known state (`&w=600` sets its width; `&spec=<JSON of props>` describes a lab on the spot).
- `node --import ./scripts/ts-hooks.mjs scripts/test-codelab.mjs` drives the labs in a real browser against the running dev server. `--only=text` runs the tests whose name contains the text, and `--shots` saves a screenshot of each into `.shots/codelab-test/`. Every `<CodeLab>` example in this file is run by it.
- After installing dependencies, `node scripts/copy-pyodide.mjs` copies the Python runtime into `public/pyodide/`.
