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
  things in. A lab with no checks never holds the step.
- It takes every prop in the table below except `onPass`, `onResult` and `hardware` (a lesson file cannot pass
  functions).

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
- The console, the plot and the checks stay in step with playback. A check's result appears when playback reaches the moment it was decided, and `onResult` fires when playback reaches the end. The learner can press Skip to end.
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
| `height` | `number` | `500` | Height in pixels of the editor and the simulation column when they sit side by side. |
| `readOnly` | `boolean` | `false` | The code can be run but not changed, and nothing is saved. Use it for demonstrations. |
| `autoRun` | `boolean` | `false` | Run once, by itself, the first time the lab scrolls into view. |
| `storageKey` | `string` | `id` | Save the learner's code under this name instead. Two labs with the same `storageKey` share code. |
| `onPass` | `(result: LabResult) => void` | none | Called when a run passes. |
| `onResult` | `(result: LabResult) => void` | none | Called at the end of every run, pass or not. |
| `hardware` | `RobotAdapter \| null` | none | Rover labs only. A real robot to run on. A Simulator / Robot switch appears. See [Running on a robot](#running-on-a-robot). |
| `children` | MDX | none | Instructions, shown above the editor. |
| `className` | `string` | none | Added to the outer element. |

The lab fills the width of its container and lays itself out from that width, not from the window: side by side from 768 px, stacked with a Code / Simulation switch below that. It works from 340 px to 1200 px. Its parent must give it a width (any normal block does; inside a flex row give it `w-full` or `flex-1`).

The learner's code is saved in `localStorage` under `setpoint:codelab:<storageKey or id>`, along with how many runs have failed and whether the lab has been passed. The page first renders the starter and swaps the saved code in after it loads, so there is no hydration mismatch.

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
  usedSolution: boolean; // the code that ran was your solution, not the learner's own
  target: "sim" | "hardware";
};
```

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
- **Motor:** `title`, `mode` (`"position"` or `"speed"`), `params` (`{ gain, tau, maxInput, deadband, load }`), `target`, `tolerance`, `duration` (seconds of plot shown before a run), `visual` (`"dial"` or `"weight"`).

To change one thing about a preset, name it as the base: `scene={{ base: "wall-stop", noise: { range: 0.02 } }}`.

A scene that cannot work (an unknown name, or a scene of another kind) shows a panel headed "This code lab is set up wrong" with the reason, in place of the lab.

## Checks

Each check is an object with a `type`. All of them also take `label` (replaces the wording in the list) and `hint` (replaces the line under it before the run). Labels are written for you from the scene, so `{ type: "reach", goal: "stop" }` in `wall-stop` reads "Reach “Stop here”".

| Type | Lab | Fields | Passes when |
| --- | --- | --- | --- |
| `reach` | rover, arm | `goal` or `goals`, `inOrder?`, `by?` | The rover drives into each goal (the arm's tip touches each target), in order if asked, by time `by` if given. |
| `stopped-in` | rover | `goal` | The program ends with the wheels commanded to zero and the rover inside the goal. |
| `no-collisions` | rover | none | The rover never presses against a wall or an obstacle. |
| `finish-within` | any | `seconds` | The program reaches its last line within this many simulated seconds. |
| `distance` | rover | `min?`, `max?` | The distance driven along the path, in metres, is in range. |
| `final-heading` | rover | `angle`, `tolerance?` (0.15) | The rover ends facing `angle` radians, counter-clockwise from +x. |
| `console` | any | `contains` or `matches` | Some printed line contains the text, or matches the regular expression. |
| `settles` | any | `signal`, `target`, `tolerance`, `by` | The signal is within ±`tolerance` of `target` from time `by` until the program ends. |
| `overshoot` | any | `signal`, `target`, `maxPercent`, `from?` | The signal never goes past `target` by more than `maxPercent` of the step from its starting value (or `from`). |
| `trace` | any | `signal`, `stat`, then `min?` / `max?` or `near` + `tolerance`, `after?`, `before?` | A statistic of the signal (`"final"`, `"max"`, `"min"`, `"mean"`, `"abs-max"`), optionally over a time window, is in range. |
| `tip-at` | arm | `target`, or `x` and `y`; `tolerance?` (0.02 m) | The tip ends on the target or the point. |
| `placed` | arm | `object`, `zone` | The object ends inside the zone and the gripper has let go of it. |
| `expr` | any | `python`, `label` (required), `fail?` | The Python expression is true after the run. See below. |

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
{ type: "tip-at", target: "t3" }
{ type: "tip-at", x: 0.2, y: 0.4, tolerance: 0.01 }
{ type: "placed", object: "block", zone: "tray" }
{ type: "expr", python: "arm.holding() is None", label: "The gripper ends up empty" }
```

### Signals

`settles`, `overshoot` and `trace` read a recorded signal, sampled 100 times a second over the program's own run.

| Lab | Signals |
| --- | --- |
| rover | `x`, `y`, `heading`, `left`, `right` (wheel speeds, m/s), `speed`, `turn-rate`, `range` |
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
| `joints`, `tip`, `holding`, `objects`, `reached` | arm | final joint angles, tip `(x, y)`, held object id or `None`, `{id: [x, y]}`, target ids touched |
| `angle`, `speed`, `input` | motor | final values |
| `trace(signal)`, `values(signal)`, `series(name)` | any | a recorded signal as `(time, value)` pairs, just its values, or a `plot()` series |

```tsx
{ type: "expr", python: "sim.collisions == 0 and sim.x > 1.0", label: "Get past the posts without touching them", fail: "The rover did not get past x = 1 m cleanly." }
{ type: "expr", python: "max(sim.values('speed')) <= 0.3", label: "Never go faster than 0.3 m/s" }
{ type: "expr", python: "'KP' in globals() and KP > 0", label: "Define a positive gain called KP" }
```

A true value passes with "Yes.". A false one shows `fail`, or "This was not true when the program ended.". An expression that raises fails with "This could not be checked." and Python's reason.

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
| Some did not | 1 of 2 passed. Change the code and run it again. |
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
| `robot.wheels(0.5)` | TypeError on line 1 | robot.wheels() missing 1 required positional argument: 'right'. |
| `robot.stop(1)` | TypeError on line 1 | robot.stop() takes no arguments, but 1 was given. |
| `1 / x` with `x = 0` | ZeroDivisionError on line 2 | Line 2 divides by zero. Check the value you divide by before dividing. |
| `robot.line()[4]` | IndexError on line 2 | List index out of range. The position you asked for is past the end. A list of 4 items has positions 0 to 3. |
| `import numpy` | ModuleNotFoundError on line 1 | There is no module called 'numpy' here. Python's standard library and setpoint are available. |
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

Not errors, but lines the lab writes into the console itself:

- `The run reached its 60 s time limit and was stopped.`
- `Stopped at 1.24 s.`
- `Joint 1 cannot reach 5.00 rad. Its limits are -0.35 to 3.49, so it stops at 3.49.`

When Python itself cannot start: "Python could not start", with "Python did not load. Check your connection, then reload the page and run again."

## Running on a robot

Pass `hardware` an object with the `RobotAdapter` methods (`begin`, `end`, `wheels`, `stop`, `led`, `beep`, `telemetry`, and optionally `onAbort`; see `src/lib/python/hardware.ts`). The lab knows nothing about how the robot is reached. `createMockRobot()` from `@/components/codelab` is a pretend robot for demos and tests.

On a robot the same program runs in real time: `sleep(1)` waits one second, sensor calls return the robot's latest readings, and `robot.pose()` raises the error in the table above. There is no recording to replay, the viewport shows the wheel commands and readings live, checks are not run, and a robot run never counts as a pass. It needs a browser with JSPI (current Chrome and Edge); elsewhere the learner sees "This browser cannot run code on a robot" and the simulator keeps working.

## Trying things out

- `/playground` is the lab with a scene picker and five working examples. `/playground?example=follow-line` and `/playground?scene=maze-simple` link straight to one.
- `/dev/codelab` shows one lab of each kind. `/dev/codelab/fixtures?lab=<name>` shows a single lab in a known state (`&w=600` sets its width).
- `node scripts/test-codelab.mjs` drives the labs in a real browser against the running dev server. `--only=text` runs the tests whose name contains the text, and `--shots` saves a screenshot of each into `.shots/codelab-test/`.
- After installing dependencies, `node scripts/copy-pyodide.mjs` copies the Python runtime into `public/pyodide/`.
