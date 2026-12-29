# Writing a lesson

Everything you need to write one lesson of the course. Read this once, then keep two finished lessons open
beside you. `content/what-is-a-robot/sense-think-act/` (live at `/learn/what-is-a-robot/sense-think-act`) is the
course's first lesson and the model for voice, step size and how shared widgets, one lesson-local widget and real
photos fit together. `docs/authoring/example-lesson/` (live at `/learn/driving/arcs`) shows every component in use.

Related documents:

- `docs/curriculum/` holds the plan: what each lesson teaches, in what order, with which interactive.
- `docs/authoring/design-system.md` holds the visual rules. Any widget you build must follow it.
- `docs/authoring/robot-api.md` is the Python API learners write against. Code in lessons uses only that API.
- `docs/authoring/codelab.md` covers the in-lesson code editor, `<CodeLab>`: its props, scenes, checks, and how it holds a step until a run passes.

## 1. What a lesson is

A lesson is one folder:

```
content/<chapter-slug>/<lesson-slug>/
  lesson.mdx        the lesson: prose, questions and interactives, in steps
  <widget>.tsx      interactives that belong to this lesson only (any number, any names)
public/media/<chapter-slug>/<lesson-slug>/
  *.webp *.svg *.mp4   images and clips the lesson shows
```

The outline lives in `content/course.ts` (the Linux course's in `content/linux-course.ts`): chapters, lessons, titles, summaries, minutes. A lesson in the outline is
shown as "Soon" on the course map until its `lesson.mdx` exists; the moment the file exists it is live at
`/learn/<chapter-slug>/<lesson-slug>`. The title, summary and chapter line at the top of the page come from the
outline, so **do not repeat the lesson title as a heading** inside the MDX.

## 2. The shape of a good lesson

The course is learned by doing. A learner should never read more than a short paragraph or two before they
touch something, predict something or answer something.

A lesson is 5 to 8 steps and takes the minutes its outline entry promises. The arc that works:

1. **Open with a problem, not a definition.** Show the robot failing at something, or ask a question the learner
   cannot yet answer. One short paragraph and an interactive.
2. **Predict.** Ask what will happen before showing it (a `<Quiz>`). Being wrong here is the point: the wrong options
   are the common misconceptions, each with feedback that says why it is tempting.
3. **Play.** An interactive where the idea can be found by hand. Tell the learner what to try with `<Try>`.
4. **Name it.** Only now introduce the term (`<Term>`) and, if it earns its place, the formula.
5. **Twist.** Change one thing so the simple version breaks (noise, a limit, a different shape), and let them see it.
6. **Use it.** A task with a goal: reach the pad, hold the line, tune it under a time. Gate the step on the goal.
7. **Recall.** One or two questions that need the idea, not the wording, then a `<Recap>` in the last step.

Rules that keep lessons good:

- **One idea per lesson, one move per step.** If a step needs a second heading, it is two steps.
- **About 120 words of prose per step at most** (180 in the Linux course). Depth that not everyone needs goes in `<Reveal>`.
- **One question per step.** The lesson bar shows one "Check answer" at a time.
- **Every interactive has a job.** Say what to do with it (`<Try>`) and what to notice. A demo nobody is asked
  to use is decoration.
- **Numbers are real.** Use the reference rover's actual dimensions and speeds (section 6), realistic units, and
  results a learner can check against the simulation on the page.
- **Maths arrives late and small.** Show the behaviour first, then the formula that describes it. Define every
  symbol in the sentence that introduces it. Nothing beyond school algebra and trigonometry without a `<Reveal>`.
- **Code is the Python robot API**, never JavaScript, never ROS, never an invented function. If the API lacks
  something a lesson needs, say so in your final report; do not make it up.
- **Every lesson is complete in the simulator.** Real hardware is always an optional extra, clearly marked.

## 3. The file format

`lesson.mdx` is Markdown with components. The skeleton:

```mdx
import { BrakingDistance } from "./braking-distance";

<Lesson>

<Step>

## A heading for this step (optional)

Prose. **Bold** for emphasis, `code` for names from code, $v = r\omega$ for inline maths.

<Try>Drag the slider until the rover stops just short of the wall.</Try>

<BrakingDistance />

</Step>

<Step>

<Quiz>

The rover is going twice as fast. How much further does it take to stop?

<Option feedback="That would be true if stopping took a fixed time, but the time grows too.">Twice as far</Option>
<Option correct>Four times as far</Option>
<Option feedback="Speed does matter: try the slider again.">The same distance</Option>

<Explain>

Stopping distance grows with the square of speed, so doubling the speed makes it four times as long.

</Explain>

</Quiz>

</Step>

<Step>

...

<Recap>

- Stopping distance grows with the square of speed.
- A robot must start braking before it sees the wall up close.

</Recap>

</Step>

</Lesson>
```

MDX is strict. These are the mistakes that break a file:

- **Blank lines around block components.** Put an empty line after an opening tag and before a closing tag whenever
  the content is Markdown (`<Step>`, `<Quiz>`, `<Explain>`, `<Callout>`, `<Recap>`, `<Reveal>`, `<Columns>`).
  Without them the content is treated as plain text and loses its formatting.
- **No indentation** inside components. Keep everything at the left margin.
- **`{` and `<` are code** in MDX. In prose write "less than", or put the expression in maths (`$a < b$`) or
  backticks. Inside maths, braces are fine (`$\frac{a}{b}$`).
- **Maths**: `$...$` inline, `$$` on its own lines for display. A literal dollar sign is `\$`.
- **Imports go at the very top**, before `<Lesson>`. Import lesson widgets with a relative path (`./my-widget`),
  shared code with `@/` (which is `src/`).
- **Attributes that are not strings need braces**: `answer={0.3}`, `width={1200}`, `loop`.
- Do not write `export`, front matter, or anything outside `<Lesson>` other than imports.

## 3b. Articles

An item the outline marks `kind: "article"` is a page to read: no steps, no lesson bar, nothing that blocks. It has the
same folder, the same `lesson.mdx` and the same address as a lesson. `content/unix-history/linux-1991/` is the model.

```mdx
<Article>

Opening text, or the document the article starts from.

## A section

Torvalds was a student in Helsinki. {/* F-L20 */} <See item="filesystem/devices-proc-sys" start /> explains device files.

<Sources ids={["F-L20"]} />

</Article>
```

- **`<Article>`** adds the title, the reading time, the list of contents (from the `##` headings) and the "Done reading"
  button, which marks the item complete. Do not write any of them.
- **Facts.** Every date, number and quotation comes from `docs/curriculum/linux/facts.md`, and an MDX comment after it
  names the fact. **`<Sources ids />`** closes the article with those facts, in order of first use. The check fails when
  the comments and the list differ, or an id does not exist. After changing facts.md run `node scripts/build-facts.mjs`.
- **`<See item="chapter/item" />`** reads "lesson 3.4" or "article 2.5" and becomes a link once that item is published.
  `start` gives it a capital. Never type an item's number by hand.
- **`<CourseTimeline title item? from? to? />`** shows dated events on a line drawn to scale. The events are one list, in
  `src/components/linux/history/events.ts`. `item` keeps those one article tells; `from` and `to` take dates ("1991-07").
  `kind` is one of `release`, `post`, `document`, `company`, `court` and `licence`. `written` replaces the printed date
  when only a season or a year is known. An event names the `##` section that tells it, and the check fails if that
  section is gone. Add an article's events before you write it: they are its outline.
- **Documents** are set from their exact text, imported from `@/components/linux/history`: `<UsenetPost>` (letters and
  posts, with headers), `<DocumentPage>` (memos, licences, rulings) and `<DocumentFile>` (lines of a file, numbered). All
  take `marks`: words to number, and what they mean. `source` must be an address in facts.md. Keep the writer's line
  breaks up to 80 columns; on a phone the paragraphs are wrapped again.
- **Quotations.** `pnpm check:quotes` compares every quotation, in the text and in the documents, with
  `docs/curriculum/linux/excerpts/<item>.txt`: a few words around each one, copied from the document itself, under its
  address. Add the excerpt when you add the quotation. Words left out are marked `[...]`, or `...` in a document.
- **Figures of the history chapter**, one per mechanism: `<SyscallTable>`, `<TickScene>`, `<ReadScene>` (2.4), `<PipeScene>`
  (2.1), `<WhoisScene>`, `<SettledFiles>` (2.2), `<LicenceScene>` (2.3), `<PackageScene>`, `<FamilyTree>` (2.5) and
  `<CodeVersions>` (2.6). They hold their own facts, so reuse one only with the article's story.
- **`console` blocks** show real output only. `lab/session.mjs` types commands on the course machine and prints the
  session, ready to paste.
- **`<Quiz>`** works and is never scored. It is the only question an article may hold. `<Step>`, `<Wide>`, `<Recap>` and
  code labs belong in lessons.

## 4. Built-in components

These need no import inside `lesson.mdx`.

### Structure

| Component | Use |
| --- | --- |
| `<Lesson>` | The root. Its children are `<Step>`s and nothing else. |
| `<Step>` | One screen. Revealed when the learner continues. |
| `<Wide>` | Lets one block run wider than the text column (a big stage, a code lab). |
| `<Columns>` | Two children side by side on wide screens, stacked on phones. |

### Questions

**`<Quiz>`** is multiple choice. The question is the first paragraph, then `<Option>`s, then `<Explain>`.

- `<Option correct>` marks the right answer. `<Option feedback="...">` is shown when that wrong option is picked;
  write it for the misconception behind that choice. Code between backticks in it is set in the code font.
- `multiple` on the quiz allows several right answers (all must be picked).
- `praise="..."` replaces the word "Correct" on the bar.
- A wrong answer is never a dead end: the learner tries again, and after two misses the answer is shown.
- Write three or four options. Every wrong option should be something a thoughtful beginner would actually pick.
  No joke options, no "all of the above".

**`<NumericAnswer answer={0.3} unit="m/s" tolerance={0.005} hint="..." explain="...">question</NumericAnswer>`**
asks for a number. `tolerance` defaults to 1% of the answer. Fractions such as `3/4` and decimal commas are
accepted. After three misses the answer is shown. Always give `explain` with the working.

**`<Order>`** asks the learner to put lines in order, by dragging or with the arrow keys. Give the lines in their
correct order; they are shown shuffled. With `code` the lines are monospaced and keep their leading spaces, which
makes it the quickest way to have a learner assemble a short program before they can write one.

```mdx
<Order
  code
  lines={[
    "while robot.range() > 0.20:",
    "    robot.drive(0.25, 0)",
    "    sleep(0.02)",
    "robot.stop()",
  ]}
  explain="The loop drives while the wall is further than 20 cm. The stop comes after the loop."
>

Put the lines in order so the rover stops 20 cm from the wall.

</Order>
```

Three to six lines. Lines with identical text are interchangeable. There must be one right order: if two lines
could swap and the program would still work, reword the task or merge the lines.

**`<Sort>`** asks the learner to sort things into two to four groups.

```mdx
<Sort
  buckets={["Senses", "Decides", "Acts"]}
  items={[
    { text: "Bump switch", bucket: "Senses" },
    { text: "Wheel motor", bucket: "Acts" },
    { text: "The program", bucket: "Decides" },
  ]}
  explain="Sensors turn the world into numbers, the program decides, and actuators move."
>

Sort each part of the rover by its job.

</Sort>
```

Four to eight items, each a few words. Every item must belong clearly in one group.

**`<PredictPanel>`** is predict, then run. The learner commits to an outcome before anything moves, then watches
what really happens. Use it wherever the plan says "predict": it is the course's signature move.

```mdx
import { CrateAutopilot } from "./crate-autopilot";

<PredictPanel
  question="The rover will drive itself toward the crate. What will it do when it gets close?"
  options={[
    { label: "Drive straight into the crate", feedback: "It would, if it could not measure the gap. It has a distance sensor pointing forward." },
    { label: "Turn away before it touches", correct: true },
    { label: "Stop and wait for you", feedback: "Nothing tells it to wait. It keeps doing what its rule says." },
  ]}
  explain="It measures the distance ahead 20 times a second. Under 0.35 m it turns left; otherwise it drives on."
>
  <CrateAutopilot />
</PredictPanel>
```

- `question`, `options` (plain objects: `label`, exactly one with `correct: true`, `feedback` on tempting wrong
  ones) and `explain` are props. The one child is the stage that shows the outcome: a shared widget or your own.
  Code between backticks in a `label`, a `feedback` or an `explain` written as a string is set in the code font.
- For a rover in one of the course's rooms you need no child and no component file. Give the panel the room and
  what the rover does, and it runs them itself once the learner has committed:

  ```mdx
  <PredictPanel
    question="How far from the start will it stop?"
    guess={{ label: "Distance from the start", unit: "m", min: 0, max: 1, step: 0.05, answer: "measured", tolerance: 0.05 }}
    scene="pad-strip"
    behaviour={{ type: "timed", steps: [[0.5, 0.5, 1]] }}
    explain="Full speed is 0.5 m/s, and the program asks for half of it for one second."
  />
  ```

  `payload` puts the package on the rover. The rooms and behaviours are listed under `<DriveRoom>` below.
- Instead of `options`, `guess={{ label: "Where it stops", unit: "m", min: 0, max: 2, step: 0.05, answer: 0.5,
  tolerance: 0.05 }}` asks for a number on a slider; after the run the guess and the measured value are shown
  side by side. `answer` must be what the simulation on the page really gives; write `answer: "measured"` to
  have the panel use the distance the rover actually covered in that run.
- A stage with no Run button of its own holds still until the learner commits, then runs. Inside it,
  `usePrediction()` from `@/components/robot` gives `{ phase, run, finish }`: `phase` is `"predict"` (hold
  still), `"running"` (show it) or `"done"`; `run` counts runs (reset your simulation when it changes); call
  `finish()` once the outcome has been shown. If the stage never calls `finish()`, the run counts as seen after
  `duration` seconds (30 unless you set it).
- A widget with its own Run button (a code lab, a bench) calls `usePredictionLock()` instead: it gives
  `{ locked, reason, begin, finish }`. Disable Run and show `reason` while `locked`, call `begin()` when the run
  starts and `finish()` when it ends. The panel's button then reads "Lock it in" and the learner presses Run.
- A wrong prediction never blocks. After the run the learner sees what happened, the `feedback` for the option
  they chose, then `explain`. Write `feedback` as "what would have to be true for that to happen".
- `gate="committed"` opens the step as soon as the prediction is locked in (the default waits for the run).
- The step is gated until the run has been seen. Do not add another gate or another question to that step.
- The outcome must be real: run the simulation, never an animation of what should happen.

Choose the question type that fits what is being tested: `<PredictPanel>` when the learner can watch the answer
happen, `<Quiz>` for a judgement, `<NumericAnswer>` for something worked out, `<Order>` for a sequence or a
program, `<Sort>` for telling categories apart. A lesson that uses more than one type is better than five
multiple-choice questions in a row.

### Text

| Component | Use |
| --- | --- |
| `<Term def="...">differential drive</Term>` | Highlights a term where it is defined. `def` is a one-sentence definition in plain words, written as a double-quoted string with no quotes or line breaks inside: tapping the term shows it, and the course glossary (`/glossary`) is built from these automatically. Once per term per lesson; define a term in the lesson that introduces it. |
| `<Try>...</Try>` | The instruction for the interactive below it. One sentence, starts with a verb. |
| `<Callout tone="note" title="...">` | A tinted aside. `note` adds context, `tip` gives practical advice, `warning` flags a common mistake, `math` holds a formula for those who want it, `hardware` says how a real robot differs from the simulator. At most one or two per lesson. |
| `<Reveal label="Show the derivation">` | Optional depth, folded away until asked for. |
| `<Recap>` | The closing list: two to four things to remember. Last step only. |

### Media

**`<Figure src alt caption credit width height ratio plate maxWidth />`**. `alt` is required and must describe what
the image shows. Always give the image's real `width` and `height` in pixels so the page does not jump. `credit` is
the address of the page the image came from; it shows as a short link ("Source: Wikimedia Commons"). `ratio` crops
the picture to a shape (`ratio={4 / 3}`); give two photos in `<Columns>` the same `ratio` so they line up. `plate`
puts a white plate behind diagrams that must stay light in dark mode. `maxWidth` limits the displayed width.

**`<Video src poster caption loop aspect label />`** plays an explainer. The course's videos are silent, with
their captions on screen, so the player has no volume control and its controls sit under the picture where they
cannot cover a caption. `label` describes the video for people who cannot see it. Short clips with `loop` play
muted while they are on screen, like an animated figure (and wait for a tap if the learner asked for less motion).

Explainer videos are produced separately in `video/` and rendered to `public/media/video/<slug>.mp4` with a poster
at `public/media/video/<slug>.jpg`. `docs/curriculum/videos.md` says which lessons get one. If the plan gives your
lesson a video that is not rendered yet, reference the path anyway; it is the one media error you may leave in
place, and say so in your report.

### Code

A fenced code block is highlighted:

````mdx
```python
robot.drive(0.2, 0.0)   # forward at 0.2 m/s
sleep(1.5)
robot.stop()
```
````

Use this for code the learner reads. For code the learner writes and runs, use `<CodeLab>`, a global in lesson
files: see "In a lesson file" in `docs/authoring/codelab.md`.

A terminal session goes in a block with the language `console`, exactly as it was on the screen, prompts included:

````mdx
```console
learner@gull:~$ uname -r
6.1.0-59-686
```
````

Lines that start with a prompt (`learner@gull:~$`, `root@gull:~#`) are set apart from what the machine printed, a
command may go on over lines that start with `> `, and the copy button copies only the commands.

## 5. Building an interactive

Most lessons need one or two interactives of their own. They are React client components in the lesson folder,
built from the stage kit so that every interactive in the course looks and behaves the same.

Before building, look in `src/components/demos/` and at the shared widgets listed in `docs/curriculum/widgets.md`.
If a shared widget does the job, use it.

### The pattern

```tsx
"use client";

import { useEffect, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { useGate } from "@/components/lesson";
import { Readout, Readouts, RoverGlyph, Stage, Trail, World, WorldScene, useConst, useFrame, useRedraw } from "@/components/stage";
import { type Vec2, fmt } from "@/lib/math/vec";
import { Rover, type World as SimWorld, room, wheelsToTwist } from "@/lib/sim";

// The world is plain data, in metres. Obstacle x, y is the centre of the obstacle.
// Keep rooms about 2 m across: the rover is 18 cm wide and gets lost in anything much bigger.
const WORLD: SimWorld = {
  bounds: room(2, 1.25),
  obstacles: [{ kind: "rect", x: 0.05, y: -0.12, w: 0.22, h: 0.55 }],
  goals: [{ id: "pad", x: 0.68, y: 0.3, r: 0.15, label: "Pad" }],
  start: { x: -0.7, y: -0.32, theta: 0 },
};

// What changes from frame to frame lives in a class of its own, with methods that change it.
// The lint rules do not let a component write to a value it got from a hook.
class Drive {
  readonly rover = new Rover(WORLD);
  readonly trail: Vec2[] = [];

  step(dt: number, left: number, right: number) {
    this.rover.setWheels(left, right);
    this.rover.step(dt);
    this.trail.push({ x: this.rover.pose.x, y: this.rover.pose.y });
    if (this.trail.length > 600) this.trail.shift();
  }

  restart() {
    this.rover.pose = { ...WORLD.start };
    this.rover.left = this.rover.right = 0;
    this.rover.reached.clear();
    this.trail.length = 0;
  }
}

export function ReachPad() {
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(0);
  const drive = useConst(() => new Drive());           // lives for the life of the component
  const { rover, trail } = drive;
  const redraw = useRedraw();
  const gate = useGate({ hint: "Drive the rover onto the pad to continue." });
  const reached = rover.reached.has("pad");

  useFrame((dt) => {                                    // once per animation frame, dt in seconds
    drive.step(dt, left, right);
    redraw();                                           // the simulation is mutable, so ask React to draw
  });

  useEffect(() => {
    if (reached) gate.pass();
  }, [reached, gate]);

  const reset = () => {
    drive.restart();
    setLeft(0);
    setRight(0);
  };

  const { v, w } = wheelsToTwist(rover.left, rover.right, rover.params.wheelBase);

  return (
    <Stage
      aspect={16 / 10}
      title="Reach the pad"
      status={reached ? { tone: "green", text: "On the pad" } : null}
      onReset={reset}
      readouts={
        <Readouts>
          <Readout label="Forward speed" value={fmt(v, 2)} unit="m/s" />
          <Readout label="Turn rate" value={fmt(w, 2)} unit="rad/s" />
        </Readouts>
      }
      controls={
        <>
          <Slider label="Left wheel" value={left} onChange={setLeft} min={-1} max={1} step={0.05} origin={0} tone="orange" />
          <Slider label="Right wheel" value={right} onChange={setRight} min={-1} max={1} step={0.05} origin={0} tone="orange" />
        </>
      }
    >
      <World view={{ x: [-1, 1], y: [-0.625, 0.625] }} grid={false} scaleBar={false} label="A rover, a crate in the way, and a round pad to reach.">
        <WorldScene world={WORLD} reached={rover.reached} />   {/* the mat prints its own dot grid */}
        <Trail points={trail} tone="accent" width={3} />
        <RoverGlyph pose={rover.pose} wheelSpeeds={{ left: rover.left, right: rover.right }} />
      </World>
    </Stage>
  );
}
```

The full version is `docs/authoring/example-lesson/reach-pad.tsx`. More worked examples:
`src/components/demos/drive-demo.tsx` (turning circle, readouts), `arm-demo.tsx` (draggable target, inverse
kinematics, ghost solution), `pid-demo.tsx` (live plot, gains, step metrics) and
`src/components/site/hero-rover.tsx` (click-to-set target, sensor rays, a controller written out in full).

### A rover in a room, with no code: `<DriveRoom>` and `<NumbersOnlyDriver>`

Most rover interactives are "a rover, a room, and something driving it". These two are global in lesson files:
you write them in the `.mdx` with plain-data props and no component file. Reach for them first.

```mdx
<DriveRoom
  scene="first-room"
  gate={{ type: "reach", goal: "pad" }}
  badge="On the pad"
/>

<DriveRoom
  scene="first-room"
  control="auto"
  behaviour={{ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }}
  sliders={{ near: [0.1, 0.8], loopRate: [0.5, 20] }}
  show={{ range: true, trail: true }}
  readouts={["range", "rule", "contacts"]}
  gate={{ type: "contact" }}
/>
```

| Prop | Meaning |
| --- | --- |
| `scene` | A room by name, or `{ base: "first-room", world: { goals: [...] } }` to change parts of one. Same format as a code lab. |
| `control` | `"jog"` (default): the learner drives with the stick, arrow keys or W A S D. `"auto"`: `behaviour` drives, with a Run button. `"none"`: nothing does. |
| `jog` | `{ forward, spin }`: the pad's wheel commands (defaults 0.6 and 0.5). `"throttle"`: one vertical slider in place of the pad, see below. |
| `behaviour` | `{ type: "timed", steps: [[left, right, seconds], ...] }` (wheel commands −1..1), `{ type: "wander", speed, near, clear, turn? }` (drive; under `near` m spin until over `clear` m), `{ type: "stop-at", speed, distance }`, `{ type: "follow-line", speed, gain }`, `{ type: "hold-distance", law: "on-off" \| "proportional", target, speed, gain? }` (straight forward and back to keep the reading at `target`). |
| `loopRate` | How many times a second the behaviour looks at its sensors (default 20). It holds its last command in between. |
| `sliders` | `{ near: [min, max], loopRate: [min, max], speed: [min, max] }`: numbers the learner may change while it runs. |
| `duration` | Seconds an `auto` run lasts. The whole room then stops where it is, moving boxes included. |
| `trace` | `{ signal: "range", setpoint?, band?, wheels?, window?, span? }`: a strip chart of the distance reading under the room, see below. |
| `record` | A name to keep the learner's best round under, for a `<TraceCompare>` later in the same lesson. |
| `payload` | Put the package on the rover: slower wheels, slower to respond. |
| `show` | `{ range, line, trail, turningCentre }`: the sensor beam, the floor-sensor dots, the path driven, the centre it is turning about. |
| `readouts` | Live values under the picture, in order: `"range"`, `"bumper"`, `"line"`, `"encoders"`, `"speed"`, `"heading"`, `"contacts"`, `"rule"` (what the behaviour decided on its last look), `"reversals"` (times a second the wheels changed direction, over the last 3 s). |
| `codeNames` | Under each sensor readout, show the call that reads it in a program (`robot.range()`). For the lessons that are about to hand over to code. |
| `gate` | Holds Continue until: `{ type: "reach", goal }`, `{ type: "stopped-in", goal }`, `{ type: "drove", metres }`, `{ type: "contact" }`, `{ type: "no-contact", seconds }`, `{ type: "held", target, within, seconds }` (the reading within `within` of `target` for that many seconds in total, shown as a ring that fills in the strip), `{ type: "moved" }` (every slider on offer has been moved). |
| `badge`, `hint` | The status shown once the gate is met; the lesson bar's hint while it is not (one is written for you). |
| `hideWorld` | Draw the rover alone on the mat. |
| `title`, `caption`, `label`, `aspect` | The strip's name (defaults to the room's), a line under the stage, the description for screen readers, and the picture's shape (defaults to the room's). |

Inside a `<PredictPanel>` an `auto` room has no Run button: it waits for the prediction, runs, and tells the
panel when the outcome has been seen.

**Holding a distance by hand, and by rule (lesson 5.1).** `jog="throttle"` gives the learner one number to hold:
full forward (0.3 m/s) at the top, full reverse at the bottom, and a notch at zero that it drops into. It stays
where it is left; the up and down arrow keys move it 5% a press, and a held key stops at the notch. The rover
cannot turn. `trace` draws the distance reading as a strip under the room, with `setpoint` as a line, `band` either
side of it in green, and with `wheels: true` a second lane for the wheel command. The strip is one round of the
room's moving box long (14 s in `pushed-box`), or `duration` long when the run has one, and scrolls once full.
With a throttle the strip and the throttle sit side by side, so a thumb can work one while the eye is on the other.

```mdx
<DriveRoom
  scene="pushed-box"
  jog="throttle"
  readouts={["range"]}
  trace={{ signal: "range", setpoint: 0.3, band: 0.05 }}
  gate={{ type: "held", target: 0.3, within: 0.05, seconds: 10 }}
  badge="Held for 10 s"
  record="hand"
/>

<DriveRoom
  scene="pushed-box"
  control="auto"
  behaviour={{ type: "hold-distance", law: "on-off", target: 0.3, speed: 0.5 }}
  trace={{ signal: "range", setpoint: 0.3, band: 0.05, wheels: true }}
  readouts={["range", "reversals"]}
  sliders={{ loopRate: [5, 50], speed: [0.1, 0.5] }}
  gate={{ type: "moved" }}
/>

<TraceCompare
  scene="pushed-box"
  yours="hand"
  behaviour={{ type: "hold-distance", law: "on-off", target: 0.3, speed: 0.5 }}
  setpoint={0.3}
  band={0.05}
/>
```

`<TraceCompare>` lays one round of the learner's kept run (`record="hand"` above) on the same strip as the rule's,
with a wheel lane for each and a small table: seconds in the band, and reversals. The learner's first round
includes the drive up to the box, so it is set against the rule's first round; a later round against the rule's
second. A learner who has not played the earlier step sees the rule alone and a line saying where theirs comes from.

Measured in `pushed-box`, over the box's second round, 14 s to 28 s (`pnpm test:hold` holds the comparisons, not
the centimetres):

| Rule | Reading swings between | Reversals a second | In the band | Notes |
| --- | --- | --- | --- | --- |
| On-off, 0.5 m/s, 20 checks a second | 0.25 and 0.36 m | 8.0 | 99% | Never touches the box |
| 5 checks a second | 0.18 and 0.42 m | 3.4 | 65% | Much wider, fewer reversals |
| 10 checks a second | 0.23 and 0.41 m | 4.8 | 85% | |
| 50 checks a second | 0.24 and 0.38 m | 7.6 | 95% | The sonar gives 20 readings a second, so nothing is gained past 20 |
| 0.2 m/s | 0.26 and 0.37 m | 6.8 | 96% | About the same swing, fewer reversals |
| 0.1 m/s | 0.10 and 0.60 m | 2.6 | 38% | Slower than the box (0.15 and 0.2 m/s): it is left behind, then nearly run into |
| Proportional, gain 6 /s | 0.24 and 0.38 m | 4.9 | 96% | For comparison; `law: "proportional"` |

The two ends of a swing are the single lowest and highest readings of the round, so one noisy reading moves them:
from one round to the next they shift by a centimetre or two (the third round gives 0.24 and 0.38 m for the first
row, 0.17 and 0.42 m at 5 checks a second, 0.21 and 0.38 m at 10). The swing is not perfectly steady from one loop
rate to the next either (15 and 30 checks a second fall out of step with the sonar's 20 readings and do slightly
worse than 10 and 20). So a lesson should say "about", compare 5 checks a second with 20, and lean on the time in
the band and the reversals, which are steadier than the extremes.

**`<NumbersOnlyDriver>`** is the same room with the picture taken away: the learner drives from a dark panel of
sensor readings, and the room is revealed when the gate is met or they give up.

```mdx
<NumbersOnlyDriver
  scene="dark-room"
  rows={["range", "bumper", "line", "encoders"]}
  gate={{ type: "stopped-on-dark", sensors: 2, below: 0.3 }}
  badge="On the dark patch"
/>
```

`rows` are the readings to show (`"range"`, `"bumper"`, `"line"`, `"encoders"`, `"heading"`, `"speed"`).
`gate` is `{ type: "stopped-on-dark", sensors, below }`, `{ type: "reach", goal }` or `{ type: "contact" }`.
`revealAfter` is how many seconds of driving pass before "Give up and show me" is offered (default 180).
`codeNames` shows the call that reads each number in a program (`robot.range()`) beside its name. The room is
revealed in place, with the learner's path on it, when the gate is met or they give up: a "reveal" in the plan is
the end of the same step, not a second widget.

### Two sensors wired to two motors: `<WiringBoard>`

Braitenberg vehicles: the rover with two light sensors, each wired straight to a motor, and no program. A global.

```mdx
<WiringBoard
  vehicle="2a"
  choices={["2a", "2b"]}
  view="both"
  predict
  lamps={[{ x: 0.4, y: 0.5 }]}
  start={{ x: -1, y: -0.2, theta: 0 }}
  gate={{ type: "ran-all", vehicles: ["2a", "2b"] }}
/>
```

| Prop | What it does |
| --- | --- |
| `vehicle` | The one shown first. `2` speeds a motor up in the light, `3` slows it down; `a` is straight wiring, `b` crossed. So `2a` turns away and slows to a crawl once the lamp is behind it, `2b` turns toward and runs into the lamp, `3a` turns toward and stops facing it, `3b` turns away and wanders off. |
| `choices` | The vehicles the learner may switch between. Two that differ only in wiring give a "Straight / Crossed" switch; all four give that and "More light makes the motor: Faster / Slower". |
| `view` | `"watch"` (the floor, the default), `"diagram"` (the vehicle drawn large with its wires) or `"both"`. |
| `lamps` | `{ x, y, intensity?, draggable? }` in metres from the middle of the floor. `intensity` is the reading 1 m away (default 0.2). |
| `start` | `{ x, y, theta }` in metres and radians. |
| `floor` | `{ width, height }` in metres. Default 3 by 2. |
| `predict` | Ask for a one-tap guess, toward or away, before each wiring's first run. |
| `table`, `naming` | `table` lists every choice with what it did, filled in as each is run. `naming` then asks the learner to name each one and shows Braitenberg's names at the end. |
| `gate` | `{ type: "ran-all", vehicles }` or `{ type: "stuck-between", speedBelow, seconds, farFrom }` (vehicle 3a held still between two lamps). |
| `autoRun`, `speed`, `maxTime`, `caption`, `title`, `labels` | Start without a Run button; simulated seconds per second; the longest run (20 s); a line under the stage; the name in the strip ("Lamp room"); names for the choices. |

Each motor's command is 0.2 + 0.5 × its sensor's reading ("faster in light") or 0.6 − 0.5 × the reading ("slower
in light"), and a command of 0.1 or less does not turn a wheel. The rings on the floor mark where a sensor
facing the lamp would read 1, 0.5, 0.25 and 0.12. Try every configuration at `/dev/wiring` before you quote what
a vehicle does: the outcome depends on where the lamp and the start are.

**The rooms.** All are table-top arenas in metres, centred on the origin. Keep new rooms about 2 m across: the
rover is 18 cm wide and in anything much bigger it is a speck on a phone. When a lesson needs a long room, give
the scene a `view` that shows only the part where things happen.

| Name | What is in it |
| --- | --- |
| `first-room` | 2 m by 1.25 m, a crate between the rover and a round pad (goal `pad`). The range sensor hears a 24° cone. |
| `dark-room` | 2.4 m by 1.6 m, a wall to get round and a dark patch of floor about 35 cm across. |
| `pad-strip` | A bare strip with three 5 cm pads ahead of the rover: `A` at 0.5 m, `C` at 0.6 m, `B` at 0.75 m. |
| `wall-corridor`, `-near`, `-far` | A wall across the corridor 1.4 m (1.0, 1.8) ahead of the rover's front. Range readings carry 5 mm of noise. |
| `sliding-box`, `-slow`, `-fast` | A box 1.16 m ahead that slides toward the rover at 0.15 (0.12, 0.18) m/s for 7 s. |
| `doorway` | A 5 m room with a 0.5 m doorway 3 m ahead (goal `through`). The right wheel runs 1% fast. |
| `encoder-corridor` | A corridor 4.4 m long and 0.8 m wide with a pad 4 m ahead (goal `end`). The right wheel runs 1% fast: a straight run touches the left wall after 2.9 m. The view shows all of it, so the rover is small. |
| `wall-1m` | A wall exactly 1.00 m from the rover's front. Sonar, 20 readings a second, each off by about 1 cm. |
| `outlier-corridor` | The wall corridor with the wall 1.5 m ahead and a sonar that glitches: about 1 reading in 30 is a false short one and 1 in 30 hears nothing. |
| `scan-room` | A room cut in two by a wall with a 0.5 m doorway. The rover faces up the screen with the doorway to its right. Sonar, and a scanner of 36 readings: `scan[26]` to `scan[28]` go through the doorway (about 1.5 m), the wall either side reads about 0.9 m. |
| `glass-door` | The scan room with glass in the doorway and the rover facing it. The sonar reads 0.80 m off the glass; `scan[0]` reads 1.50 m through it. |
| `one-box`, `-160`, `-290` | A 2 m room with one 30 cm box 0.6 m from the rover at 40° (160°, 290°) and a spot 0.5 m away on the far side (goal `safe`). Scanner of 36 readings; the box fills three of them. |
| `dock-wall` | A wall 1.31 m ahead and a 5 cm dock to stop in, 0.25 to 0.35 m short of it (goal `dock`). Sonar, 20 readings a second. |
| `moving-box` | A box 1.0 m ahead that waits 4 s, comes 0.6 m toward the rover over 4 s, goes back, and repeats. Sonar. |
| `pushed-box` | The same box on a busier 14 s round: still for 2 s, 0.45 m toward the rover over 3 s, held 2 s, back to 0.15 m past its start over 3 s, held 2 s, home over 2 s. Sonar. For holding a distance (lesson 5.1). |
| `angled-wall` | A wall slanting across the far end, 1.1 m ahead. Sound glances off it, so the sonar reads its 2 m maximum until the rover touches. |
| `facing-down` | A 2 m room where the rover starts facing down the screen, with a pad to the left on the screen (goal `pad`). |
| `test-loop`, `test-loop-clockwise` | Chapter 5's loop of 4 cm tape: a rounded rectangle 1.6 by 1.0 m with 30 cm corners, 4.69 m round, in a 2.0 by 1.4 m room. The rover starts on the bottom straight. No goals. |
| `test-loop-cargo`, `test-loop-cargo-clockwise` | The same with the cargo rover: a full crate, 0.04 m/s lost from each wheel, motor lag 0.3 s speeding up and 0.1 s braking. |
| `race-a`, `race-b` | The line race's practice tracks, cargo rover: 7.08 m (par 17.7 s), and 7.76 m with a bay of 25 cm curves (par 20.4 s). |
| `box-on-line` | The test loop, cargo rover, with a box across the top straight (goals `east` and `west` on its faces). |
| `edge-room` | Lessons 6.2 and 6.4: 2.0 by 1.4 m, empty, the rover 0.20 m from the bottom wall and facing along it. Checkpoints `right`, `top`, `left` and `home`, drawn as thin dashed rings. |
| `stool-room` | Lessons 6.3 and 6.4: 2.0 by 1.6 m with a stool straight ahead of the rover, four thin legs 15 cm apart. The range sensor looks between the legs; the rover does not fit. |
| `pocket-room` | Lessons 6.3 and 6.4: 2.0 by 1.6 m with a box by the left wall and the rover in the gap above it, where a rover that only backs off and turns repeats itself. |
| `open-room` | Lesson 6.4: 2.4 by 2.0 m, empty. `dock-room` (lessons 7.1 and 7.2) is the same room with a 6 cm dock under the rover's start (goal `dock`). |
| `vacuum-practice` | Lesson 6.5: 2.6 by 2.0 m with a box, two stools, and stairs along the left wall where the floor ends (the line sensors read 0 over them; the range sensor does not see them). Goal `dock` under the start. |
| `station-loop` | The test loop with a 2 cm stripe across the tape at the start line and at every quarter of a lap: 0, 1.17, 2.34 and 3.51 m round. All four line sensors read dark over a stripe. Standard rover. No goals. |
| `particle-room` | Lesson 7.5's living room, 2.4 by 2.0 m, with a sofa against the top wall, a cabinet by the left wall and a post, placed so that no two parts of the room look alike to a scanner. The rover starts at (-0.6, -0.6) facing 30° and carries a scanner of 36 readings with 1 cm of noise. No goals. |
| `plan-flat` | Chapter 8's flat, 2.6 by 2.2 m. A bookshelf runs up from the bottom wall to y = 0.50 and walls off a bay on the right, where the dock is (a pad of radius 0.08 m at (1.00, -0.75)). A cabinet stands by the left wall, a table's four thin legs near the top, and a pillar in the middle of the floor. The rover starts in the top-left corner at (-0.95, 0.85) facing down the screen, the middle of cell (3, 2) of a 10 cm grid, with a scanner of 36 readings and 1 cm of noise. Laid at 10 cm the room is 26 × 22 cells with 80 blocked. |
| `delivery-practice` | Chapter 11's practice flat: `plan-flat` with the package on the bookshelf, a drop table in the open floor, a dock at each, and chapter 9's arm on the rover. `building-<number>` (`building-76`) is a building from the generator with the same rover in it. For code labs, batches, recorders and clips; the rover's arm is drawn beside the room. See [codelab.md](./codelab.md#the-rover-with-an-arm-what-chapter-11-adds). |

Chapter 6's rooms, the room generator behind lesson 6.5's project, and what each of the chapter's programs does
in them are in `codelab.md`: "Chapter 6's rooms, and what its programs do in them" and "Coverage, getting stuck,
and floor that ends".

The code lab's scenes (`open-floor`, `corridor`, `wall-stop`, `square-course`, `slalom`, `line-loop`,
`line-s-curve`, `maze-simple`, `parking`, `obstacle-field`) work here too, and these rooms work in a code lab.
The numbers a lesson quotes about them are pinned by `scripts/test-rover.mjs`: if you need a different room, add
it to `src/lib/python/course-scenes.ts` rather than describing one in prose that the page does not run.

The rooms from `wall-1m` down have chapter 4's distance sensor: a sonar (`rangeModel: "sonar"`) that takes 20
readings a second, so `robot.range()` gives the same number for 0.05 s at a time. In a code lab the sonar is drawn
as its cone, and only for a program that reads it (see "The sensor in the picture" in `codelab.md`). To give
another room the sonar, name it as the base of a scene object:
`scene={{ base: "encoder-corridor", rover: { rangeModel: "sonar", rangeRate: 20 } }}`. Their numbers are pinned by
"course scenes" in `scripts/test-codelab.mjs`.

**How the rover behaves**, so your prose matches the page: full speed is 0.5 m/s. Motors take about 30 ms to
speed up and 10 ms to brake, and brake to a stop before reversing. A rover that touches something does not
stick: it scrapes along the surface at about half speed, so a glancing touch on a corner slides off it and a
head-on push goes nowhere. The bumper reads pressed for as long as it is touching.

### One motor on a test stand: `<MotorBench>`

One of the rover's wheel motors bolted to a board, with a chart beside it. Three modes, one for each thing
chapter 2 asks of a motor. A global.

```mdx
<MotorBench mode="speed" payloadSwitch stepButton={0.5} gate={{ type: "stepped-both" }} />

<MotorBench mode="load" massRange={[0, 600]} gate={{ type: "found-stall", within: 10 }} />

<MotorBench mode="servo" gate={{ type: "dragged", degrees: 20 }} />
```

| Prop | Mode | What it does |
| --- | --- | --- |
| `mode` | | `"speed"`, `"load"` or `"servo"`. |
| `payloadSwitch` | speed | Adds the "Package load" switch: a weighted flywheel that clamps onto the wheel. |
| `stepButton` | speed | A command from 0 to 1. Adds a "Step to 50%" button: the stand stops the wheel, waits a quarter of a second, then jumps to that command, so every step starts from rest and two of them can be compared. |
| `lagMarker` | speed | After each button step, marks the moment the wheel reached 63% of the speed it levelled off at ("63% in 0.10 s"). |
| `timeWindow` | speed | Seconds of history on the chart. Default 3. |
| `massRange` | load | `[lightest, heaviest]` in grams for the "Hanging mass" slider, in 10 g steps. Default `[0, 600]`. |
| `voltageSlider` | load | `[lowest, highest]` in volts. Adds a "Voltage" slider; without it the motor is at 6 V. Below 6 V the 6 V line stays on the chart, dashed, to compare with. |
| `lineLabels` | load | Names the two ends of the line on the chart: "No-load speed" and "Stall torque". |
| `gate` | | One of the three below. A gate for another mode is ignored. |
| `title`, `caption` | | The name in the strip ("Test stand", "Servo") and a line under the stage. |

**Speed.** A wheel with a white mark, a "Command" slider from 0 to 100% (it shows the volts too), and a chart
of rim speed against time: the commanded speed as a dashed orange staircase, the actual speed in blue, and the
last button step as a faint ghost lined up under the new one. Readouts: Commanded and Actual in m/s, Shaft speed
in rad/s. A strip under the controls keeps what each button step levelled off at, with the package off and on.
The gate `{ type: "stepped-both" }` opens when the button has been pressed with the package off and with it on
and both steps have levelled off (give it `payloadSwitch` and `stepButton`; with no button it opens when the
learner has held a steady speed both ways). Inside a `<PredictPanel>` the step button stays locked until the
prediction is made.

**Load.** The same motor with a 2 cm spool in place of the wheel, a string and a stack of brass weights, one
disc for each 100 g. "Lift" switches the motor on: it winds the mass up 12 cm at the speed the model gives, the
stand lowers it again and the motor lifts once more, until "Stop". The chart is the motor's line, speed against
load torque, with a dot at where it is running now; the dot is a ring while the motor is off and turns red at
the foot of the line in a stall. Readouts: Load torque, Speed, Lift speed (the last two read 0 while the motor
is off). The gate `{ type: "found-stall", within }` opens when the motor is on, stalled, and the mass has
rested for about a second within `within` grams of the lightest mass that stalls it. With the slider's 10 g
steps, `within: 10` accepts only 510 g at 6 V; a heavier mass stalls too, but it is not the answer.

**Servo.** A servo with a blue horn on a half dial from 0° to 180°, a "Setpoint" slider with its orange pointer
on the dial, and a round handle at the horn's tip. Drag the handle (or focus it and use the arrow keys; Shift
moves 10 times as far) and an orange arrow at the tip shows the motor pushing back, longer the further the horn
is from the setpoint. Let go and the horn springs back, swings a little past and settles; a blue tick stays on
the dial at the furthest point of that swing. Readouts: Setpoint, Angle, Effort in volts. The gate
`{ type: "dragged", degrees }` opens when the horn has been pulled at least that far from the setpoint and let
go.

**Numbers you may quote.** All of them come from `src/lib/sim/bench-motor.ts` and are pinned by
`scripts/test-bench-motor.mjs`; the page shows them as written here.

| What | Value |
| --- | --- |
| The motor | 2.5 rad/s for each volt, a 6 V supply, a wheel of 3.3 cm radius. Full command is 15 rad/s, which the page shows as 0.50 m/s at the rim. |
| Half command | 3.0 V: 7.5 rad/s, 0.25 m/s. With the package 6.3 rad/s, 0.21 m/s. |
| The package | Costs 1.2 rad/s, 0.04 m/s at the rim, at every command. Quote it at half command (0.25 against 0.21): at full command the page rounds 0.495 up to 0.50 and 0.455 down to 0.45, which looks like 0.05. |
| Lag | 0.03 s to reach 63% of the new speed, 0.10 s with the package. Braking is quicker: 0.01 s and 0.02 s. |
| Dead zone | Below 0.6 V (10%) the wheel does not start: 5% is 0.3 V and nothing moves ("Too weak to turn"). With the package the first command that turns it is 19%; quote the percent, because 18% and 19% both read 1.1 V. |
| The line | speed = 2.5 × volts − 150 × torque. At 6 V: 15 rad/s with no load, stalled at 0.10 N·m. At 3 V: 7.5 rad/s and 0.05 N·m. |
| Hanging mass | Each 10 g on the 2 cm spool is 0.002 N·m and costs 0.29 rad/s. 100 g: 0.020 N·m, 12.1 rad/s, 24.1 cm/s. 250 g: 0.049 N·m, 7.6 rad/s, 15.3 cm/s. 500 g: 0.3 rad/s, 0.6 cm/s. |
| Stall | 510 g at 6 V (500 g still creeps up). 390 g at 4.5 V. 260 g at 3 V, where 100 g lifts at 4.6 rad/s, 9.1 cm/s. |
| Servo | 0.5 V for each degree of error, up to 6 V, which it reaches 12° away. Held 10° away it pushes with 5.0 V. |
| Release | Let go 30° away, it passes the setpoint by 3.3° (2.9° from 20°, 1.7° from 10°) and is still within about 0.15 s. Say "about 3°" and "a fraction of a second". |

Try every configuration at `/dev/motor-bench` before you write about it: one step for each mode and option
chapter 2 uses, each with its gate.

### Two wheel speeds and the path they give: `<ArcPad>`

Two sliders, one for each wheel, and the arc those speeds give: drawn as a ghost before the run and as a trail
while the rover drives it. A global.

```mdx
<ArcPad gate={{ type: "tried", kinds: ["straight", "spin", "arc", "backwards-arc"] }} />

<ArcPad
  symbols
  start={{ x: -1, y: -0.5, theta: 0 }}
  initial={[0.3, 0.3]}
  targets={[{ id: "pad", x: 0.6, y: 0.45, r: 0.15, label: "Pad" }]}
  gate={{ type: "reach", goal: "pad" }}
/>
```

| Prop | What it does |
| --- | --- |
| `scene`, `start` | The room, as a code lab takes it (a name or an override object; default the open floor, 3.2 m by 2 m), and where the rover starts, in metres and radians. |
| `initial` | `[left, right]` wheel speeds to begin with, m/s. Default 0.25 on both. |
| `ghost`, `ghostSeconds` | Show the path before running (default yes), and how long a run lasts, in seconds (default 4). |
| `showCentre`, `symbols` | Mark the turning centre and the radius (default yes); name the readouts v, ω and R, for the step that introduces the symbols. |
| `targets` | Pads to reach with one pair of speeds: `{ id, x, y, r, label? }`. |
| `presets` | Buttons that set both speeds at once, for values the sliders cannot land on: `{ label, left, right }`. |
| `runFor` | Adds a "Run for" slider with this range in seconds. |
| `ruler` | Draws a straight ruler this many metres ahead of the start. A run then lasts until the rover has driven that far, and the sideways drift is measured. |
| `predict` | `"draw"`: the learner draws the path they expect first; the speeds stay fixed and the ghost stays hidden until they have run it. Inside `<PredictPanel draw>` the panel does the asking instead. |
| `gate` | `{ type: "reach", goal }`, `{ type: "tried", kinds }` (any of `straight`, `spin`, `arc`, `backwards-arc`) or `{ type: "turned", min, max }` in degrees, left positive. |
| `speed`, `seed` | Simulated seconds per second (default 1); the seed for a scene with noise. |

### Draw the path first: `<DrawPrediction>`

The learner draws the path they expect on the floor, locks it in, and the real path is drawn over it with the gap
between the two measured. Works alone and inside `<PredictPanel draw>`, where the panel does the locking in. A
global.

```mdx
<DrawPrediction scene={{ start: { x: -0.9, y: -0.5, theta: 0 } }} program={{ type: "timed", steps: [[0.8, 0.5, 4]] }} />
```

| Prop | What it does |
| --- | --- |
| `scene` | The room, as a code lab takes it. |
| `program` | What the rover does: a behaviour (`timed`, `wander`, `stop-at`, `follow-line`). A `timed` behaviour is a list of `[left, right, seconds]`, where the first two are wheel commands from −1 to 1 (1 is 0.5 m/s). `{ lab: "id" }` takes the program of a code lab or an `<OrderAndRun>` on the same page, as it stands, and `{ type: "python", code }` a program of your own; both run out of sight and the real path is ready a moment later. |
| `closeWithin` | The drawing counts as close when it is, on average, nearer than this to the real path. Default 0.1 m. |
| `gate` | `"ran"` (default): the step opens once the real path has been shown. `"drawn"`: as soon as the drawing is locked in. |
| `seconds`, `seed` | The longest the run lasts (a timed behaviour runs to its end; the others run 10 s); the seed for a scene with noise. |

Try both at `/dev/widgets-b`.

### One program, many runs: `<BatchRunner>`

The course's answer to "it worked once". One program runs on several rovers or in several rooms at the same time:
side by side to compare a few (`lanes`), laid over each other to see how far they spread (`overlay`), or as a grid
of small squares that say which of them passed (`tiles`). A global.

```mdx
<BatchRunner
  scene="pad-strip"
  program={{ type: "timed", steps: [[0.5, 0.5, 2]] }}
  variants={[{ label: "Empty" }, { label: "Loaded", payload: true }]}
  show={{ ruler: true, distances: true }}
  gate="ran"
/>
```

That is lesson 2.1's opening: the same two seconds at half speed, once on an empty rover and once with the
package on board. Each lane is a small stage named by its `label`, and once the run in it has ended its strip
carries the result: "On the pad", "0.10 m short", "0.30 m past", "Contact", or "0.12 m off" when the miss is
sideways.

Twenty rovers from the same box, each a little different, drawn in one picture:

```mdx
<BatchRunner
  layout="overlay"
  scene="square-course"
  program={{ lab: "square-with-functions" }}
  count={20}
  vary={{ wheelBias: 0.005, wheelSlip: 0.02 }}
  show={{ spread: true }}
  unit="cm"
  miss="start"
/>
```

| Prop | What it does |
| --- | --- |
| `scene` | The room, as a code lab takes it: a name or an override object. Rover scenes only. With `program={{ lab }}` it can be left out: the runs are then in that lab's own room, with its rover, its `noise`, its `autopilot` and its random start. |
| `program` | What every rover runs. A behaviour (`timed`, `wander`, `stop-at`, `follow-line`; a `timed` behaviour is a list of `[left, right, seconds]`), Python the lesson wrote (`{ type: "python", code: "…" }`), or `{ lab: "id" }` for the program of a code lab or an `<OrderAndRun>` on the same page, as it stands when Run is pressed. Add `fallback: "…"` (Python, lines joined with `\n`) when the learner may have skipped that lab: while the lab holds only comments, the rovers run the fallback and the line under the button says so. |
| `layout` | `"lanes"` (default): up to four small stages, side by side where there is room and stacked on a phone. `"overlay"`: one stage with a thin trail and an end point for every run. `"tiles"`: a small square for every run, and one stage for the run that is pressed ([below](#a-square-for-every-run-layouttiles)). Python programs only. |
| `checks` | Tiles only. What each run has to do, written as a code lab's [checks](./codelab.md#checks). The checks of the lab in `program` unless given. |
| `report` | Tiles only. The rate, how far it can wander, and the failures by cause ([below](#what-the-runs-add-up-to-report)). |
| `variants` | The runs, when they differ by more than chance. Each has a `label` and any of: `scene` (a name, or an override object on top of the batch's scene), `payload: true` (the package on board), `rover`, `noise`, `seed`, `call`. |
| `count`, `vary` | Instead of `variants`: this many copies (20 in an overlay; 100 at most), each built a little differently. `vary` takes standard deviations: `wheelBias` (a constant mismatch between the wheels; 0.005 is half a percent), `wheelSlip`, `maxWheelSpeed`, `gyroDrift` (each copy's gyro drifts steadily one way or the other; 0.0003 rad/s is about 1° a minute), and `start: [metres, radians]`. No copy is ever more than two of them from the middle, and the same `seed` always gives the same copies. |
| `show` | `ruler`: a tape printed on the floor along the rover's heading, a tick every 10 cm. `distances`: under each lane, how far its rover has driven. `endpoints` (overlay, on by default): a dot where each run ended, red if it touched something. `spread` (overlay): the smallest circle round every end point, with "End points up to … apart". |
| `miss` | What a miss is measured from: `"goal"`, the pad nearest the end points (the default when the room has a pad), or `"start"`, where the rover began. Use `"start"` for a lap that should come home. |
| `unit` | `"m"` (default) or `"cm"` for the lengths in badges and readouts. |
| `gate` | `"ran"`: hold Continue until the runs have been watched to the end. Without it the widget does not hold the step. |
| `measure` | Inside a `<PredictPanel>` whose guess is `answer: "measured"`: the number handed back to it, in `unit`. `"worst-miss"`, `"average-miss"` or `"spread"`. |
| `maxTime`, `seed` | The cap on each run in simulated seconds (a timed behaviour runs to its end; other behaviours 10 s; Python 30 s; tiles take the lab's own). Runs longer than 30 s are played 2, 4, 8 or more times faster than they were driven, so that nobody watches for much over 25 s; the rate stands beside the clock (`8×`). Copy i runs with `seed + i`; the default is 1. |
| `seeds` | The seeds by name, one per run, in place of `seed + i`: `seeds={[4, 9, 15]}`. Without `variants` or `count` there is one run per seed. A variant's own `seed` still wins. |
| `notes` | Python programs only. A line under each lane about that run, with a value from it, written as a code lab's [notes](./codelab.md#notes-something-to-say-beyond-the-checks): `notes={[{ when: "reading < 0.25", text: "Stopped on a reading of {reading:.2f} m." }]}`. Each lane shows the first note that holds for its run, once the run has played out. |
| `title`, `caption` | The name in the strip above an overlay (the scene's own by default), and one line under the widget. |
| `narrow` | Three or four lanes run wider than the text column. This keeps them inside it, stacked. |

Three things to know when you write a step with it:

- **A different room in each lane** is a `scene` on each variant. To give each lane its own pad, override `goals`
  there: `{ label: "Wall at 1.0 m", scene: { base: "wall-corridor-near", goals: [{ id: "stop", x: -0.9, y: 0, r: 0.05 }] } }`.
  A lane's badge is measured against the pad in that lane.
- **`{ lab }` runs Python**, once for each copy, out of sight. Python starts loading when the widget comes near
  the screen, so the first press of Run on a page may wait a second or two; after that, twenty runs of an 18 s
  program are ready in about a tenth of a second. A Python error is shown under the Run button in the code lab's
  own words. Inside a `<PredictPanel>`, Run waits for the prediction as a code lab's does.
- **Playback is one clock.** Every lane plays from the same moment, the slider scrubs all of them, and a badge
  appears when the run in its lane ends. With reduced motion the runs are shown finished.

Try it at `/dev/batch`.

#### A square for every run: `layout="tiles"`

For a program that works some of the time: how often, and with which settings. Each run is one small square with a
tick or a cross, and under it the number its check measured. This is lesson 7.5's step 7, the filter of the lab
above it from ten starts with each of three spreads:

```mdx
<BatchRunner
  layout="tiles"
  program={{ lab: "particles" }}
  variants={["localise(0.01, 0)", "localise(0.10, 0)", "localise(4.0, 0)"].flatMap((call) =>
    Array.from({ length: 10 }, (_, k) => ({ call, seed: k + 1 })),
  )}
  gate="ran"
/>
```

There is no `scene`, so the runs are in the lab's room, on its rover, with its driver and its random start, and they
have to pass its checks. What each variant adds goes on top, and `seed`, `call` and `scene` work together. Step 10
picks the rover up half way:

```mdx
<BatchRunner
  layout="tiles"
  program={{ lab: "particles-fresh" }}
  variants={["localise(0.10, 0)", "localise(0.10, 15)"].flatMap((call) =>
    Array.from({ length: 10 }, (_, k) => ({ call, seed: k + 1, scene: { pickup: { at: 30 } } })),
  )}
  gate="ran"
/>
```

What the learner sees and does:

- **Run all 30** (the button counts them). The squares fill in one by one, in order, under a line that says "Run 12 of
  30" and a bar; the button is Stop meanwhile, and what has finished stays. At the end the line says "14 of 30 passed."
- **A row for each `call`**, named by it, with its own count at the end of the row: "8 of 10". Runs with no `call` go
  ten to a row, "Runs 1 to 10".
- **Pressing a square** plays that run in the picture above the grid, from its start, at four times life (1× and 16×
  are beside it), and the line under the picture says what its check found, in the check's own words. The picture is
  the code lab's: the violet ghost, the cloud, the pickup, the trail.

| Lesson 7.5's tiles, on this simulator | Found at 60 s |
| --- | --- |
| Step 7, `localise(0.01, 0)`, seeds 1 to 10 | 4 of 10 |
| Step 7, `localise(0.10, 0)` | 8 of 10 |
| Step 7, `localise(4.0, 0)` | 2 of 10 |
| Step 10, picked up at 30 s, `localise(0.10, 0)` | 2 of 10 |
| Step 10, picked up at 30 s, `localise(0.10, 15)` | 10 of 10 |

A count can come out one different in a browser: some of these runs are close, and browsers round in their own ways.
Say "about eight in ten" in the prose, or let the tiles say it.

- **A square has a number only from an `estimate` check**: its gap, "3 cm" or "1.2 m". Other checks give a tick or a
  cross. A run whose program stopped with an error says "Error", and the error is under the button.
- **Its name is its `label`, else its seed**: "Seed 3", with the call in front in a grid that has calls. A screen
  reader says the name, then "passed, 3 cm".
- **Thirty runs at most where phones matter**, a hundred at most anywhere. Five squares fit across a phone and ten
  across a laptop, so ten seeds to a call makes the neatest rows.
- **It takes as long as it takes.** Each run is worked out in full before its square fills in: a filter of 300 guesses
  needs a little under half a second a run, so thirty need about twelve seconds ([How fast a filter runs](./codelab.md#how-fast-a-filter-runs)).
- **`program={{ lab }}` runs the code as it stands when Run is pressed**, and the lab has to be on the same page. The
  lab's own `call` lines are not used: each variant brings its own `call`, as a lab's variants do. While the lab still
  has a blank in it, Run says so: "The program still has a blank in it. Fill it in, then run again." A `fallback` steps
  in only for a lab that holds nothing but comments.
- `show`, `miss`, `measure`, `unit`, `notes`, `title` and `narrow` do nothing in tiles.

#### What the runs add up to: `report`

A count says how many runs passed. A report says what that is worth and what to mend. It goes on tiles, and a code lab's `buildings` [project](./codelab.md#buildings-for-a-project-buildings) has the same one.

```mdx
<BatchRunner
  layout="tiles"
  program={{ lab: "first-delivery" }}
  variants={[76, 78, 79, 80].map((seed) => ({ label: `Building ${seed}`, scene: `building-${seed}`, seed }))}
  report
  gate="ran"
/>
```

| `report` | What stands over and under the tiles |
| --- | --- |
| `true` | "11 of 20 delivered" and "55%, give or take 11 points", a line from 0 to 100% with the rate and that range on it, and under the tiles the failures by cause. |
| `"rate"` | The same without the causes, for a step that comes before the one about them. |
| `{ before: "lab-id" }` | All of it, and the rate of that lab's program on the same runs under the new one: "Before the change: 11 of 20, 55%. 5 won back, none lost." |
| `{ causes: [{ when, text }] }` | All of it, with causes of the lesson's own tried before the lab's, written as a code lab's `causes`. `before` can stand beside it. |

- **Give or take** is √(p(1 − p) ÷ n), in whole points. When every run passed, or none did, that rule says nothing, and the line reads "no failures in 20 runs".
- **A cause** is the first thing that went wrong in a failed run, in words other runs share: "A finger landed on the package". For a delivery the lab knows what was touched, what fell, when the arm refused and whether the wheels were locked; for any other lab the cause is the error, or the first check that was missed. Each has a letter and a colour, which its tiles carry beside their cross.
- **Pressing a cause** plays its first run, with a red mark on the timeline where it went wrong and what happened in a sentence under the picture.
- **The names and colours last.** With `before`, a cause keeps the letter it had, and one that is gone stays in the list at 0.
- **Kept in the browser** under `setpoint:report:<lab id>`, by the lab whose program it is: the report is there after a reload and a gate of `"ran"` stays open. A run that is pressed then is worked out again. Inside a `<PredictPanel>` the kept result stays hidden until the learner has predicted and pressed Run.
- **`answer: "measured"`** in a `<PredictPanel>` round it is the number of runs that passed.
- In a rover-with-an-arm batch the words are "building" and "delivered", elsewhere "run" and "passed".

[delivery-labs.md](./delivery-labs.md) has all four kinds in use.

A `wander` behaviour in lanes or an overlay can drive as lesson 6.3's program does: `{ type: "wander", speed: 0.3, near: 0.3,
clear: 0.45, turn: "random", backOff: 0.3 }` turns a random way for a random time and backs up for 0.3 s after a bump. The rover of a lab the
lesson drives (`autopilot`) is the same driver: [codelab.md](./codelab.md#a-rover-the-lesson-drives-autopilot).

Try both sets of tiles at `/dev/where-am-i`.

### A run to look back over: `<FlightRecorder>`

The strip under a code lab's picture, as a widget of its own: a replay of the world, the lanes of what the robot
was told and what it sensed, and one timeline for both. Use it to go back over a run the learner has just made,
or one you made yourself and kept as a replay link. A global.

```mdx
<FlightRecorder
  source={{ lab: "stop-before-wall" }}
  lanes={["wheels", "range"]}
  marks={[{ t: 2, label: "The reading drops under 0.3 m here" }]}
  pickMoment={{
    prompt: "Find the moment `robot.stop()` runs.",
    window: [4.3, 4.55],
    feedback: { inside: "That is it: the command drops to zero.", outside: "The wheels are still being driven here." },
  }}
/>
```

| Prop | What it does |
| --- | --- |
| `source` | The run to show. `{ lab: "id" }`: the last run that played to its end in a code lab or an `<OrderAndRun>` on the same page; until there is one the widget says "Run the program in the code lab first. Its run shows up here." `{ replay: "…" }`: a replay link (the whole address or only what follows `#run=`; copy one with the link button in a code lab's transport, see codelab.md), which is simulated again out of sight when the widget comes near the screen. `{ clip: { scene, code, duration, seed? } }`: a run the lesson writes out, as a `<ClipQuiz>` takes it, with the course's own toolbox functions: 11.1 looks back over a failed building this way, and asks about the same run in a clip. |
| `mode` | `"full"` (default): the world, the lanes, a timeline, play, and two buttons that step 0.05 s back and forward. It waits at the start of the run for the learner. `"replay"`: the world and a timeline only, no lanes. It plays once by itself the first time it comes on screen (with reduced motion it shows the end of the run instead). |
| `lanes` | The lanes under the picture, top to bottom, as a code lab's `recorder` takes them: `state`, `wheels`, `speed`, `range`, `line`, `encoders`, `heading`, `bumper`, `plot:<name>`. `["wheels"]` unless told otherwise, with the state lane above it when the program plotted its state (`plot("state", state)`). A run of chapter 9's arm has `joints`, `speed`, `effort` and `grip`, and shows `["joints", "grip"]`. A press or a drag on a lane goes to that moment. |
| `beside` | For a run of chapter 9's arm: `"joint-space"`, `"speed"` or `"effort"`, as a code lab takes it ([codelab.md](codelab.md#beside-the-picture-beside)). |
| `states` | The states in the order of the lab's `machine`, so that each has the colour it has in the lab's diagram. A recorder of a lab on the page (`source: { lab }`) takes them from that lab, and a replay link carries its lab's. Without them, states are coloured in the order they first appear. |
| `colours` | With `states`: a colour of its own for a state, as in the lab's `machine`: `{ avoid: "orange" }`. It wins over the lab's or the link's. |
| `marks` | Your notes on the run: `{ t, label }`, with `x` and `y` in metres when there is a place to point at. Each is a numbered tick on the timeline, a line in a list under the lanes that goes to its moment when pressed, and, with a place, a numbered pin in the world. They are numbered in time order. Code between backticks in a label is set as code. |
| `pickMoment` | `{ prompt, window: [from, to], feedback: { inside, outside } }`. The learner scrubs to a moment and presses "This is the moment". Inside the window (seconds) the step opens and `inside` is shown; outside, `outside` is shown with the time they picked, and after two misses the window is marked in green on the timeline. Holds the step until found. |
| `hint` | With `pickMoment`: the line on the lesson bar while the step is held. "Find the moment in the recording to continue." by default. |
| `title`, `caption` | The name in the strip above the picture (the scene's own by default), and one line under the widget. |

Things to know:

- **A `pickMoment` window is in seconds of the run**, so it only makes sense for a run you can predict: a replay
  link, or a read-only lab whose program never changes. For a lab the learner edits, use marks and prose instead.
- **`{ lab }` follows the lab.** A new run replaces what the recorder shows and puts it back at the start. If the
  id is wrong the widget says "There is no code lab called …".
- **A replay link is run again, not played back.** It carries the program, the scene and the seed. If the
  simulator has changed since the link was made, `/replay` says so before running it; inside a lesson the widget
  runs it on the current version. Regenerate links after a change to the simulator.
- Not built: `source={{ room }}` and `{ video }`, the `overlay` prop, and `mode="strip"` (a code lab's own strip
  is that already).

### What went wrong: `<ClipQuiz>`

A short replay of a run that fails, a question about it, and then the same replay again with the cause ringed.
For recap and "what would you check first" steps. The clip's program runs in the page, out of sight; there is no
editor. A global. It never holds the step, and it counts as a question for the checker.

```mdx
<ClipQuiz
  id="clip-same-command"
  replay={{ scene: "pad-strip", payload: true, duration: 3, code: "robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()\nsleep(1)" }}
  lanes={["wheels", "speed"]}
  question="The program parks on pad A when the rover is empty. Today it stops short. Why?"
  options={[
    { label: "The package slows the wheels, and the program only counts seconds", correct: true, feedback: "The program asked for two seconds, not for a distance.", lesson: "same-command" },
    { label: "The rover drives at an angle", feedback: "The trail is straight: both wheels turned at the same speed.", lesson: "whose-left" },
    { label: "The distance sensor misjudged the pad", feedback: "This program never calls `robot.range()`.", lesson: "blind-spots" },
  ]}
  cause={{ t: 2, label: "0.40 m, not 0.50 m: the package slowed the wheels, and a timed program cannot notice." }}
/>
```

| Prop | What it does |
| --- | --- |
| `replay` | The failing run: `{ scene, code, duration, seed?, payload?, rover?, noise?, autopilot? }`. `scene` is a rover scene, or one of the arm's (`"sorting-bench"`), by name or as an override object, with everything a code lab's scene can have: `start: "random"`, `pickup: { at: 30 }`, a box that lands (`appear: { at: 3, x, y, w, h }`), `shelf`; `code` is the Python (lines joined with `\n`); `duration` is how long the clip lasts in seconds, and the program is stopped there if it has not ended. `payload: true` puts the package on board, `rover` and `noise` change the rover and its sensors as a code lab's variant does (`noise: "realistic-1"` too), and `seed` fixes the noise and the random places. `autopilot` is a driver of the lesson's, as a code lab takes it: a filter that only watches needs one, or the clip stands still. |
| `question`, `options` | The question, and its answers: `{ label, correct?, feedback, lesson? }`. Exactly one is `correct`. `feedback` is shown when that option is picked, right or wrong; code between backticks is set as code. `lesson` is the slug of the lesson to go back to ("same-command"); it becomes a button, "Revisit 2.1, …", under the feedback. A slug the outline does not have is an error in the checker. |
| `cause` | `{ t, label }`: when it went wrong, and one sentence about it. After the answer the replay starts again one second before `t` and pauses on it, with a red ring round the rover and on the timeline, and the label under the picture. Give `x`, `y` (metres) to ring somewhere other than the rover, and `r` for the ring's size. |
| `lanes` | Recorder lanes under the clip. `["wheels", "range"]` by default, `["joints", "grip"]` for the arm. Add `"state"` for a program that plots its state. |
| `states` | With a `"state"` lane: the states in the order of the lesson's `machine`, so that each has the colour it has in the lab (`states={["explore", "back up", "turn", "escape"]}`). Without them, states are coloured in the order they first appear in the clip. |
| `colours` | With `states`: a colour of its own for a state, as in the lab's `machine`: `colours={{ avoid: "orange" }}`. Green, red, orange, violet, cyan, accent (blue) or yellow. |
| `speed` | How fast the clip plays to begin with: 1, 2, 4 or 16. With it, or when the clip is longer than 20 s, the speeds stand under the clip and the learner can choose. The second showing, of the cause, is always at 1. |
| `id` | A name for the clip, unique in the whole course (start it with the lesson's name: `checkpoint4-pad`), because the browser keeps answers by this name alone. With one, the answer is kept in the browser (`setpoint:clip:<id>`), so the clip is still answered on a return visit. |
| `title` | The name in the strip above the picture. The scene's own by default. |

Things to know:

- **One try.** The first answer is the answer: the cause is shown either way, and "Show it again" replays it. The
  clip has its own "Check answer" button so that the lesson bar keeps Continue.
- **Find `cause.t` by running the clip.** Put the clip on a dev page, scrub to the moment, and read the clock.
  A time past the end of the run is pulled back to the end.
- **A program may import from the toolbox** (`from toolbox import astar, inflate`), and gets the course's versions, the newest, whatever the learner has saved: everyone sees the run the question is about. So a clip of a chapter 8 program is as short as the lab's.
- **Make the failure visible in the lanes you choose.** A clip about a stale reading wants `range`; one about
  unequal wheels wants `speed`.
- The clip plays once by itself when it comes on screen, then waits. With reduced motion it shows the end of the
  run, and after the answer goes straight to the cause.
- Not built: `replay={{ recording }}` (a stored recording in place of a program).

### One moment, in the learner's words: `<ExplainMoment>`

The written question a project ends with, tied to a real moment of a real run. The learner scrubs the named
lab's recorder to a moment, presses "Use this moment", writes a few sentences and saves. The course does not
mark the writing. A global.

```mdx
<ExplainMoment
  lab="park-on-pad"
  example="At 2.0 s the wheels were switched off 10 cm short of the pad. The program counts two seconds, and with the package on board two seconds is less ground."
  gate="written"
/>
```

| Prop | What it does |
| --- | --- |
| `lab` | The id of a code lab (or an `<OrderAndRun>`) in the same lesson. Its last finished run is the one a moment is taken from. |
| `prompt` | The question. "Pick one moment in one run, give its time, and explain why your robot did what it did." by default. |
| `minWords` | The fewest words that can be saved. 15 by default. The count is shown under the box. |
| `example` | One good answer, shown only once the learner has saved their own. |
| `gate` | `"written"`: hold the step until an answer with a moment and enough words has been saved. Without it the widget does not hold the step. |
| `hint` | The line on the lesson bar while the step is held. "Pick a moment and save your explanation to continue." by default. |

Things to know:

- **Saved in the browser**, under `setpoint:explain:<lab id>`, so one lab has one explanation. It is there on a
  return visit, the step is open, and it can be edited and saved again.
- **Copy** puts the moment, the answer and a replay link on the clipboard, for a teacher or a notebook. The link
  opens `/replay` on that run at that moment. A program too long for a link is copied without one.
- The moment is taken from the lab's own recorder, so put the widget straight under the lab and give the lab the
  lanes worth looking at.

Try all three at `/dev/recorder`.

### Frames, the first time: `<FrameExplorer>`

Nothing runs here: the learner moves things and reads numbers. It has four modes: two for lesson 3.3, where frames
first appear, and two for lesson 7.3, where a scanner reading is put on the map. A global.

```mdx
<FrameExplorer
  mode="two-addresses"
  rover={{ x: -0.9, y: -0.5, heading: 20, draggable: true, rotatable: true }}
  point={{ x: 0.6, y: 0.55, draggable: true }}
  gate={{ type: "match", ahead: 0.5, left: 0, tolerance: 0.05 }}
/>

<PredictPanel
  question="The rover faces 30° and drives 1 m. How far across does it end up?"
  guess={{ label: "Across", unit: "m", min: 0, max: 1, step: 0.01, answer: 0.87, tolerance: 0.05 }}
>
  <FrameExplorer mode="across-and-up" rover={{ heading: 30 }} hide={["across", "up"]} />
</PredictPanel>

<FrameExplorer
  mode="reading"
  rover={{ x: 0.5, y: 0.2, heading: 30, draggable: true, rotatable: true }}
  beam={{ distance: 0.8, angle: 60 }}
  gate={{ type: "moved" }}
/>

<FrameExplorer mode="direction" point={{ x: -0.5, y: 0.5 }} />
```

`two-addresses` draws one pad and addresses it twice: along the room's x and y from the middle of the mat (ink,
dotted), and ahead and left from the rover (blue). Turning the rover changes the second pair and not the first,
which is the point. `across-and-up` draws one drive and the right triangle that splits it into its share across
the room and its share up.

`reading` draws one scanner reading as a cyan beam and addresses the place it ends three ways, in three groups
under the picture: "From the scanner" (0.80 m at 60°), "From the rover" (ahead 0.40 m, left 0.69 m) and "In the
room" (x 0.50 m, y 1.00 m). The end of the beam is worked out once, from where the rover starts, and then stays
put in the room: drag or turn the rover and the first two groups change while the third never does. Inside a
`<PredictPanel>` with `hide={["x", "y"]}` the room's group shows question marks and its dotted lines are left
out until the guess is locked in.

`direction` is the other way round: the rover sits at the middle of the mat facing along x, and the learner drags
a point. It reads across, up, up ÷ across and `atan2(up, across)`, tints the quarter of the mat the point is in,
and draws a dotted line through the rover to a hollow dot at the opposite point. A line under the readouts says
what the picture shows: "Up ÷ across is −1.00 here, and the same at the hollow dot on the other side of the rover.
atan2 gives 135° here and −45° there." Straight up or down, up ÷ across reads "no answer" and `atan2` still gives
±90°.

| Prop | What it does |
| --- | --- |
| `mode` | `"two-addresses"`, `"across-and-up"`, `"reading"` or `"direction"`. |
| `rover` | `{ x, y, heading }` in metres and degrees (`theta` in radians also works). In `two-addresses` and `reading`, add `draggable` and `rotatable` for what the learner may change. Keep it at least 0.4 m from the middle of the mat, where the room's axes are drawn. `direction` ignores it: the rover is the origin there. |
| `point` | `two-addresses`: the pad, `{ x, y, draggable? }`. `direction`: where the point starts (default (0.6, 0.4)); it can always be dragged, unless `draggable: false`. |
| `beam` | `reading`: `{ distance, angle }`, metres and degrees round from the rover's heading, left positive (default 0.8 m at 60°). |
| `distance`, `initialDistance` | `across-and-up`: the distance slider's range (default 0 to 1 m) and where it starts. The mat grows to fit the range, so a long range makes a small rover. |
| `angleStep` | Headings snap to this many degrees (default 5). Use 1 when the learner has to aim. |
| `hide` | Readouts held back, with the lines that go with them: any of `across`, `up`, `ahead`, `left`, `x`, `y`. Inside a `<PredictPanel>` the picture also holds still, and both come back when the guess is locked in. |
| `compare` | `across-and-up`: a heading in degrees. The same drive at that heading is drawn dotted, and the gap between the two ends is drawn and measured in red. The triangle steps aside. |
| `floor` | `{ width, height, x?, y? }` in metres, when the default mat does not suit (a long thin one for `compare`). A `reading`'s default mat is fitted round the room's origin, the rover and the end of the beam, at least 2.4 × 1.8 m; a `direction`'s is 2.4 × 1.8 m round the rover. |
| `gate` | `{ type: "match", ahead?, left?, x?, y?, tolerance }` or `{ type: "moved" }`. In `direction`, `x` and `y` are across and up. |
| `badge`, `title`, `caption` | What the strip says when a `match` gate is met (default "That is it"; two or three words, the strip is narrow on a phone); the name in the strip; a line under the stage. |

A `match` gate reads the numbers as the learner does, rounded to two decimals, and it wants every address it
names at the same moment. So `tolerance: 0` means "the readout shows exactly this", and reaching it once is
enough. Check the tolerance against the step: with the rover at (−1, −0.6) and the pad at (−0.4, 0.2), `left`
reads 0.00 at 53° and ±0.02 a degree either side, so a tolerance of 0.01 opens at 53° only and 0.02 opens three
degrees wide.

In `direction` the point snaps to 0.05 m, so its numbers are round ones, and it cannot come nearer the rover than
0.15 m, where a direction means little. In `reading` the room's dotted legs run up the y axis first and then
across when the beam starts out nearer upright than level (as 0.80 m at 60° from a rover facing 30° does: it
points straight up the screen), so the last leg never lies under the beam; which way they run is settled from
the starting pose and does not change as the rover is dragged. On a phone the beam is too short to carry its
own words, so there the picture leaves "0.80 m at 60°" to the group under it.

The numbers a lesson quotes (0.87 across and 0.50 up for 1 m at 30°; 0.10 m apart for 3 m at 2° against 0°;
0.80 m at 60° from (0.50, 0.20) facing 30° landing at (0.50, 1.00), 0.40 m ahead and 0.69 m left; 135° and −45°
for the two points whose up ÷ across is −1) are pinned by `scripts/test-frames.mjs`. On a phone a 4 m mat is about 270 px wide, so a 0.10 m gap is 7 px: the
number carries it there, and a second example with a wider angle shows it. The colours are the course's usual
ones, not red x and green y: the room's frame is ink, the rover's is blue. Try it at `/dev/frames`.

### A distance sensor and things to point it at: `<RangeProbe>`

How a distance sensor gets its number, and where the number is wrong. The rover sits at the left of a table and
looks along it; the learner turns a wall, drags things into the beam and reads what each sensor says against what
is really there. A global.

```mdx
<PredictPanel question="The wall is 1 m away. How long until the echo comes back?" options={[...]}>
  <RangeProbe timeOfFlight />
</PredictPanel>

<PredictPanel
  question="Turn the wall away from square-on. At what angle does the sensor stop hearing it?"
  guess={{ label: "Angle when the echo is lost", unit: "°", min: 0, max: 90, step: 1, answer: "measured", tolerance: 5 }}
>
  <RangeProbe objects={["wall"]} gate={{ type: "found", spots: ["angled-wall"] }} />
</PredictPanel>

<RangeProbe sensor="both" objects={["wall", "glass", "cushion", "post"]}
  gate={{ type: "found", spots: ["glass", "cushion", "too-close"] }} />

<RangeProbe sensor="both" objects={["doorway"]} />
```

The sonar is cyan: a cone of sound 15° to each side, drawn as a lit wedge and a fan of rays. A ray that comes
back is solid, and the one the sensor hears is thick with a dot where it landed. A ray that bounces away is
faint, with an arrow leaving the surface. The laser is violet: one thin beam. Both read at most 2 m and at least
0.02 m, and a miss reads "2.00 m (no echo)".

| Prop | What it does |
| --- | --- |
| `sensor` | `"sonar"` (default), `"lidar"` or `"both"`. |
| `objects` | What is on the table: any of `"wall"`, `"glass"`, `"cushion"`, `"post"` (a chair leg), or `"doorway"` alone. One thing sits straight ahead. Several start with the wall at the back and the rest to the sides, out of the beam. Defaults to a wall. |
| `distance`, `initialDistance` | A distance slider's range in metres, and where it starts (default 1 m). Without `distance` there is no slider and the learner drags. With a doorway the slider is always there (default 0.3 to 2 m, starting at 1.5) and it is the rover that moves. |
| `wallAngle`, `initialWallAngle` | The range of the slider that turns the wall, in degrees from square-on (default −80 to 80), or `false` for no slider; and the angle to start at. With `timeOfFlight` the default is no slider. |
| `draggable` | Let the learner drag the things (default true). The wall slides toward and away from the sensor; the rest go anywhere on the table. |
| `showRays` | Draw the rays as well as the lit wedge (default true). |
| `timeOfFlight` | Add the stopwatch: a click travels out and back as wavefronts, a strip times it in milliseconds, and an "Echo time" readout joins the others. |
| `gate` | `{ type: "found", spots: [...] }` or `{ type: "moved" }`. Spots: `"angled-wall"` (the wall is in range and the sonar hears nothing), `"glass"` (glass straight ahead: the laser passes through), `"cushion"` (a cushion straight ahead: the sound is swallowed), `"thin-post"` (the sonar hears a chair leg the laser beam passes), `"too-close"` (something nearer than 2 cm). |
| `badge`, `title`, `caption` | What the strip says once a `found` gate is met (default "All found"); the name in the strip; a line under the stage. |

Inside a `<PredictPanel>` the readings and the rays are held back until the guess is locked in: only the shape
of the cone shows, lying under the things, so it says nothing about what stops it.

- With `timeOfFlight` the panel sends the click ("Lock in and run") and the run ends when the echo is back, or
  after 11.66 ms when nothing comes back.
- Without it the picture is the answer, so the panel only locks the guess in. With a `found` gate the outcome
  counts as seen when the spots are found; with none, at once. A slider guess whose `answer` is `"measured"` is
  told the angle at which the echo of a lone wall is lost: 21°.

Numbers a lesson can quote, pinned by `scripts/test-range-probe.mjs`: a wall square-on at 1 m reads 1.00 m and
its echo takes 5.83 ms; the echo of a flat wall is kept to 20° and lost at 21°, either way, at any distance;
from 1.5 m a 0.5 m doorway reads about 1.5 m (the door posts answer) and inside 0.93 m the sonar hears the back
wall of the room, 0.45 m beyond the doorway; the laser sees through the doorway from anywhere. A cushion
straight ahead swallows the sound that lands on it, and it also shades the part of a wall behind it that would
have answered, so with the cushion on the beam's centre line and within about 1.5 m the sonar reads "no echo". The strip's messages
are a word or two ("No echo", "Laser misses", "Too close"), because the strip is one short line on a phone.
Try it at `/dev/range-probe`.

### Noisy readings and what a filter does to them: `<FilterScope>`

A distance sensor's readings over time. The rover sits on a table facing a wall, with a tape printed on the table
so the real distance can be read off; under it a scope scrolls, six seconds wide. Each reading is a cyan dot, the
real distance a thin dark line, the filtered signal a violet line. The same colours mark the latest reading and the
filtered value in the picture, so the learner sees the dot dance about the wall's face. A global.

```mdx
<FilterScope signal="still" histogram sliders={["noise", "rate"]} gate={{ type: "moved", slider: "noise" }} />

<FilterScope
  signal="step"
  filters={["none", "average", "median"]}
  outliers={0.05}
  sliders={["window"]}
  gate={{ type: "tried", filters: ["average", "median"], window: 5 }}
/>
```

| Prop | What it does |
| --- | --- |
| `signal` | `"still"`: parked facing the wall. `"step"`: a box slides in front of the sensor at 2 s, half way to the wall, leaves at 5 s and comes back every 6 s. `"approach"`: the rover drives at the wall at 0.25 m/s from 1.5 m, stops at 0.30 m, and the run ends ("Stopped"; the strip's reset plays it again). |
| `filters` | The filters on offer: `"none"`, `"average"`, `"median"`, `"exponential"`. With more than one, a row of buttons appears and the violet line is drawn. Defaults to `["none"]`: readings alone. |
| `window`, `initialWindow` | The ends of the window slider, in readings (default `[1, 15]`; with odd ends only odd sizes are offered, so a median always has a middle), and where it starts (5). Exponential smoothing uses the factor 2 ÷ (window + 1), which makes it about as slow as an average of that window. |
| `rate`, `noise`, `outliers` | Readings a second (20), spread of the wobble in metres (0.01), and the share of readings that are false short ones between 0.03 and 0.30 m (0). |
| `sliders` | Which of `"window"`, `"noise"`, `"outliers"`, `"rate"` the learner can move. Noise goes from 0 to 0.02 m, glitches from 0 to 20 in 100, the rate from 5 to 50 a second. |
| `histogram` | A bar chart beside the scope that shares its distance axis, so each dot lands in the bar level with it, with the mean and one spread marked. Moving the noise or glitch slider empties it. |
| `truth` | `false` leaves the real distance off the scope. |
| `distance` | How far away the wall is, m. Defaults to 1. |
| `gain`, `initialGain` | `gain={[1, 30]}` adds a second trace under the scope: the speed a proportional controller would ask for from each reading, gain × (reading − real distance), in orange, with the rover's ±0.5 m/s shaded. The two numbers are the ends of a gain slider (it starts at 4), and a "Speed wobble" readout gives the trace's spread over the last 2 s. For lesson 5.2. |
| `threshold` | `threshold={{ on: 0.3 }}` adds a warning light that is on while the signal is under `on` metres: a line across the scope, a red and green strip of the light's history under it, and readouts "Light" and "Light changes". With `gap: [min, max]` there is a "Two thresholds" switch and a slider for the gap between them, which starts at 1 cm. For lesson 6.2. |
| `gate` | `{ type: "moved", slider }`: that slider has been moved (`"gain"` and `"gap"` are sliders too). `{ type: "tried-thresholds" }`: the light has been watched for 5 s with one threshold and 5 s with two. `{ type: "tried", filters, window? }`: each filter has been on the scope for 2 s with a window of at least `window`, and on the "step" signal through one jump. `{ type: "std-below", value }`: the filtered spread over the last 2 s is under `value` metres. `{ type: "delay-above", seconds }`: the filtered signal lags a jump by at least that long. |
| `seed`, `title`, `caption` | Another seed deals other readings. The title defaults to "Readings". |

What the learner reads off it:

- **Still.** Without the bar chart: "Reading spread" and, with a filter choice, "Filtered spread", both over the last
  2 s. With it: how many readings are in the chart, their mean and their spread. At the default noise the spread
  reads about 0.010 m and an average of 9 brings it to about 0.003 m.
- **Step.** The latest reading, the filtered value, and "Lag": the time from the first reading that saw the jump to
  the filtered signal getting half way. A window of N lags by (N − 1) ÷ 2 readings, so an average or median of 5 at
  20 a second reads 0.10 s and 15 reads 0.35 s. With glitches on it can read one reading more. The lag is also drawn
  on the scope, as a bar with "0.10 s behind" beside it.
- **Approach.** The real distance, the filtered value and "Behind by": at 0.25 m/s an average of 9 runs about 0.05 m
  behind.

Three things to know when writing around it:

- The distance axis changes with the job. A still signal with no glitches is shown from 6 cm under the wall's
  distance to 6 cm over, so 1 cm of noise is easy to see. With glitches, or on the "step" signal, the axis runs from
  0, and the wobble becomes a thin band: the story there is the spikes and the lag. Do not ask a learner to read the
  spread off a chart that has glitches on it.
- Inside a `<PredictPanel>` with `histogram`, the bar chart shows a question mark until the learner commits. Then it
  fills with 200 readings at three times life speed and the panel reveals. The dots keep coming while the learner
  thinks, which is what they should be reasoning from. Without `histogram` the panel reveals after 6 s of watching.
- The bar chart lies on its side: distance runs up, as on the scope, and "how often" runs to the right. Say "one hump
  around 1.00 m", not "a hump in the middle of the chart".

- **Gain** (lesson 5.2). At the default noise the speed wobble reads about 0.04 m/s at a gain of 4 and about
  0.3 m/s at 30 (it is the gain times the reading spread, so it moves with the 2 s the spread is measured over).
  Past a gain of about 17 single readings ask for more than the rover's 0.5 m/s.
- **Threshold** (lesson 6.2). Parked at the threshold itself (`distance={0.3}` with `threshold={{ on: 0.3 }}`) the
  light changes about 10 times a second: each reading lands either side with an even chance. With two thresholds
  the light comes on under `on` − gap ÷ 2 and goes off only over `on` + gap ÷ 2. A 1 cm gap still changes 5 or 6
  times a second; 6 cm (three spreads either side) changes about once every 37 s on average. "Light changes" is a
  rate while it flickers and a count ("0 in the last 20 s") once it is calm, and starts counting again whenever the
  thresholds are moved. Give the gap slider room for 6 cm (`gap: [0, 0.08]`). Use `truth={false}`: the real
  distance would lie under the threshold line. The light watches the filtered signal when a filter is switched on.

### A ring of readings, three ways: `<ScanView>`

The 360° scanner as a picture, a row of bars and a list. The rover stands in a room with a ray for each reading;
tap a ray, a bar or a number and the same reading lights up in all three, with a sentence that says where it points
("`scan[9]` is 0.37 m. It points 90° round from straight ahead: to the left."). The learner can drag the rover and
turn it by the diamond at its nose. A global.

```mdx
<ScanView
  scene="scan-room"
  ask={{ prompt: "Tap the reading that points at the doorway", angle: 270, within: 15, at: { x: 0.55, y: 0 } }}
  gate={{ type: "tapped", angle: 270, within: 15, at: { x: 0.55, y: 0 } }}
/>
```

| Prop | What it does |
| --- | --- |
| `scene` | The room, as a code lab takes it: a scene name or an object. The rover starts at the scene's start pose. |
| `beams` | Readings in the ring. Defaults to the scene's `scanner`, or 36: `scan[0]` points straight ahead and the list goes round to the left, 10° a step, as `robot.scan()` does. |
| `views` | Which of `"rays"`, `"ring"` (the bars) and `"list"` to show. Defaults to all three. |
| `draggableRover` | `false` fixes the rover where the scene starts it. |
| `poses` | Fixed moments to step through with buttons in place of dragging: `[{ label: "1.0 m along", x, y, theta }]`. Keep labels short, three or four of them. |
| `view` | The part of a long room to show. |
| `readouts` | Numbers under the picture: `"front"` (the front distance sensor, `robot.range()`), `"left"`, `"right"`, `"behind"` (the readings at 90°, 270° and 180°, each with its `scan[i]`), `"nearest"`. |
| `noise` | Spread of the wobble on each reading, m. Defaults to 0.01. A rover standing still reads the same numbers twice. |
| `ask` | A question answered by tapping: `prompt`, the `angle` it is at in the rover's frame at the start, and how many degrees `within` counts. Give `at`, the spot in the room, whenever the rover can be moved: the right answer then moves with the rover. The strip says "Found it" or "Not that one". |
| `gate` | `{ type: "tapped", angle, within, at? }`: such a reading has been tapped. `{ type: "moved" }`: the rover has been moved or turned, or with `poses`, every moment has been looked at. |

Things to know when writing around it:

- A beam with nothing within 2 m reads 2.00, as it does in a program. It is drawn fainter with an open ring at its
  end, its bar is an empty outline and its number is grey, so a miss does not pass for a far wall.
- The scanner looks straight through glass and the front sensor (with `rover: { rangeModel: "sonar" }`) hears it,
  as in the code lab. Glass is drawn cyan. Inside a `<PredictPanel>` the glass is left out of the picture until the
  learner commits: until then they see what the scanner sees.
- Scan readings start at the rover's centre and `robot.range()` at the front of its body, 9 cm further on. With the
  list and the `"front"` readout both on show, the line under the list says so.
- The rover cannot be dragged into a wall or a box.

**Grid mode: scans filling in a map (lesson 8.1).** With `mode="grid"` the learner does not move the rover. It
wanders the room by itself over an empty grid of 10 cm cells, takes a scan once a second from where it truly is,
and the cell each reading ends in gets a mark: light after one reading, dark after two or more, so one stray
reading does not mark a cell. Each scan flashes its rays for a moment, and a faint line shows where the rover has
been.

```mdx
<ScanView mode="grid" scene="plan-flat" gate={{ type: "ran" }} />
```

| Prop | What it does |
| --- | --- |
| `mode` | `"grid"`. Left out, the widget is the ring of readings described above. |
| `scene` | The room. Its own map (the cells chapter 8 plans on, as `<GridSearch>` draws them) is what the marks are compared with. |
| `duration` | How long the rover wanders, s. Defaults to 30: 30 scans, the first as it sets off. |
| `autopilot` | `{ type: "wander", speed?, near?, clear?, turn? }` changes the wander's numbers. Left out, it is lesson 7.3's careful wander: 0.25 m/s, turning on the spot from anything within 0.35 m of the strip ahead until that strip is clear for 0.55 m. |
| `beams`, `noise`, `view`, `title`, `caption` | As above. `noise` defaults to the scene's own (1 cm on the flat). |
| `gate` | `{ type: "ran" }`: the wander has run to its end. |

Under the picture are Run (then Pause, Carry on, Run again), a speed of 1× or 4×, and a choice of what the marks
sit on: "Room" (the furniture), "Marks" (nothing but the grid, so the marks are all there is) and "Against the
map", which outlines the map's blocked cells and colours each marked cell green where the map agrees and red where
the map says free. Tapping a cell says how many readings ended in it and what the map says; with the keyboard, the
arrow keys move from cell to cell once the picture has the focus, and Escape lets go. The readouts are
"Scans taken", "Cells marked" (two readings or more), "Of the map's 80 blocked cells, found" and "Marked where the
map says free". Inside a `<PredictPanel>` Run waits for the prediction, and the outcome shows when the wander ends.

On the flat, after the 30 seconds, the numbers are always the same: **93 cells marked, 37 of the map's 80 blocked
cells found, 56 marked where the map says free**. Things to know when writing around it:

- A reading ends at the first solid thing it meets, so only faces are found. The 43 blocked cells never found are
  the insides of the bookshelf and the cabinet, the bookshelf's far side and the sides of the cabinet that face
  the walls.
  All four table legs and the pillar are found.
- Of the 56 marked where the map says free, 52 run along the walls. The walls are the map's edge, not cells, and
  with 1 cm of wobble about half the readings at a wall end a few millimetres inside the room. The other half end
  just beyond the wall, off the map, and are not drawn: the line under the picture counts them for every scan
  ("19 of its 36 readings ended in a cell. 16 ended just beyond a wall, off the map").
- The other 4 are beside a face that lies exactly on a line between cells: the top of the bookshelf and the top
  of the cabinet. The wobble puts half the readings in the free cell next door.
- In 30 seconds the rover covers 6.2 m and stays in the main room. It never goes round the bookshelf into the bay,
  so the bay's far wall and the dock's corner stay blank; it sees a little of the right-hand wall over the top of
  the bookshelf.
- A reading that met nothing (2.00 m, the scanner's reach) ends at nothing and marks no cell. In a program,
  `robot.scan()` wobbles those readings too, so about half of them come back a little under 2.00: code that marks
  cells from scans has to skip anything within a few centimetres of the reach, not only readings equal to it.
- The wander never touches anything, and the run is the same every time and at either speed.

### The floor sensors up close: `<LineSensorZoom>`

A close-up of the rover's nose over a strip of tape, about ten times life size. The rover is drawn as if it were
glass, so the tape shows through; each of the four floor sensors has a gauge above it with its reading (1 on bright
floor, 0 on tape), in the order `robot.line()` gives them. Under the picture, on the same sideways scale, is the
steering signal `line[-1] - line[0]` against how far the rover sits from the middle of the tape, with a dot where
the rover is now. The learner drags the rover across the tape and turns it. A global.

```mdx
<LineSensorZoom gate={{ type: "visited", regions: ["dead", "slope", "flat", "lost"] }} />
```

| Prop | What it does |
| --- | --- |
| `tapeWidth` | Width of the tape, m. Defaults to 0.04, the course's tape. |
| `offset` | The ends of the "Sideways" slider, m. Defaults to `[-0.08, 0.08]`; negative is left of the tape. Keep it past 0.056 if the learner has to lose the line. |
| `angle` | The ends of the "Turned" slider, degrees. Defaults to `[-30, 30]`; positive is turned to the left. |
| `initialOffset`, `initialAngle` | Where the rover starts. Defaults to 0.03 m to the right, pointing straight up the tape. |
| `showCurve` | `false` leaves out the chart under the picture. |
| `gate` | `{ type: "visited", regions }`: the rover has been in each of those parts of the curve; a chip for each turns green as it is reached. `{ type: "moved" }`: the rover has been moved or turned. |

The strip always names the part of the curve the rover is in. With the default tape and the rover pointing
straight along it, the parts are:

| Region | Name on the page | Where | Signal |
| --- | --- | --- | --- |
| `dead` | Dead zone | Within 4 mm of the middle | 0: both outer sensors are on bright floor, 3 cm either side of the tape's middle |
| `slope` | Slope | 4 to 16 mm | Rises from 0 to 1 (0.5 at 10 mm) as one outer sensor slides onto the tape |
| `flat` | Flat stretch | 16 to 44 mm | Stays at 1: that sensor is wholly over the tape |
| `cliff` | Cliff | 44 to 56 mm | Falls back from 1 to 0 as the sensor leaves the tape on the far side |
| `lost` | Line lost | Past 56 mm | 0 again, the same number as dead centre |

Things to know when writing around it:

- The signal is positive when the rover is to the right of the tape, and a positive signal means "turn left". To
  the left of the tape everything is mirrored and the flat stretch sits at -1.
- Only the outer pair of sensors makes the signal, as in the labs. The inner pair is drawn and read, and both are
  over the tape while the rover is in the dead zone: a lesson can point at them as the cure.
- Turning the rover swings its nose sideways (7.5 cm × the sine of the angle), so the whole curve slides along
  the axis: turned 25° to the left, the signal crosses zero with the rover about 32 mm to the right of the tape.
  The regions are decided from what the sensors see, so they stay right when the rover is turned.
- The numbers above are pinned by `scripts/test-line-zoom.mjs`.

### A controller to tune by hand: `<GainSweep>`

One thing to control, one small controller, and sliders for its gains. The learner sets a gain, presses Run and
watches the signal head for its setpoint on a plot; every finished run stays on the plot in grey and in a table
under it, so one setting can be compared with the last. A global.

```mdx
<GainSweep plant="park" gains={{ kp: [0.5, 30] }} log initial={{ kp: 1 }}
  spec={{ settle: 3, band: 0.02 }} gate={{ type: "tried", count: 4 }} />

<GainSweep plant="lift" gains={{ kd: [0, 1] }} initial={{ kp: 1.5 }} show={["slope", "terms"]}
  spec={{ overshoot: 3, settle: 1.3, band: 0.2 }} gate={{ type: "met-spec" }} />
```

**What can be controlled** (`plant`):

| `plant` | The job | The controller's output | A run |
| --- | --- | --- | --- |
| `"park"` | The rover starts with its front 1.31 m from a wall and holds 0.30 m. Its distance sensor gives 20 readings a second, each off by about 1 cm. | Forward speed, limited to ±0.5 m/s (±0.46 with the package). Gain in /s. | 6 s. The plot is the real gap, m, from 0.2 to 0.8. |
| `"heading"` | The rover drives at 0.25 m/s toward a 0.5 m doorway 3 m ahead, with a right wheel that runs 1% fast, and holds heading 0. | Turn rate. Gain in /s. | 14 s, played at double speed. The plot is the heading, °. |
| `"lift"` | A motor winds a platform up to a mark 10 cm above the floor (2.2 rad/s per volt, a lag of 0.25 s, 2 cm of lift for each radian). | Motor voltage, limited to ±6 V. Gains in V/cm, V/cm·s and V·s/cm. | 3 s (4 s with the package). The plot is the height, cm, with the lift drawn on its left edge at the same scale. |

| Prop | What it does |
| --- | --- |
| `gains` | Which gains get a slider, with the ends of each: `{ kp: [0.25, 5] }`, `{ kd: [0, 1] }`. A gain with no slider keeps its `initial` value. No sliders at all shows one finished run to look at and scrub. |
| `initial` | Where the gains start: `{ kp: 1.5, kd: 0.25 }`. Gains not named start at 0. |
| `log` | Sliders on a logarithmic scale that stops at round numbers (1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8 in every decade). Use it for a range like 0.5 to 30. A straight slider stops on a round step with about twenty stops, so `[0, 1]` moves in 0.05 and `[0.25, 5]` in 0.25: quote gains that are stops. |
| `law` | `"on-off"` replaces the controller with full ahead above the setpoint and full astern below it. No sliders are needed. |
| `payload` | The rover carries its package (slower, and slower to respond), or the lift carries one: a steady load worth 1.5 V. |
| `show` | `"slope"`: once a run is over the learner scrubs the plot, and a short violet line touches the curve at that moment with its slope printed. `"area"`: the error between the curve and the setpoint is shaded, with a readout "Error added up". `"terms"`: a bar each for P, I and D and one for the command, in the command's unit, live during a run and at the scrubbed moment afterwards. |
| `disturbance` | The label of a second button that disturbs a run while it plays, once: the rover is shoved 15 cm toward the wall (`park`), knocked 20° round (`heading`), or half a package more lands on the platform (`lift`, 0.75 V). Name it for what it does: "Shove it", "Knock it 20°", "Add a weight". |
| `spec` | A target, drawn green on the plot: `settle` (seconds by which it must be inside the band and stay there), `band` (how close counts, in the signal's unit; defaults to 0.02 m, 1° and 0.2 cm), `overshoot` (most it may go past the setpoint, in percent of the step) and `error` (most it may be off at the end). The strip then says "On target" or "Off target", and a run that touches the wall is never on target. |
| `ghosts` | How many earlier runs stay on the plot. Defaults to 5. |
| `view` | `"plot"` leaves out the picture of the rover, `"stage"` the plot. Defaults to `"both"`. The lift's picture is part of its plot. |
| `prerun` | `true` shows a finished run with the starting gains before the learner has pressed anything, marked "(start)" in the table. That is already what happens with no sliders and inside a `<PredictPanel>`. |
| `gate` | `{ type: "tried", count }`: that many different settings have been run to the end; add `disturbed: true` to ask as well that the `disturbance` button was pressed during one of them (not asked for with reduced motion, where a run is not played). `{ type: "met-spec" }`: a run has met `spec`. `{ type: "saw", behaviours }`: each of `"overshoot"`, `"oscillation"`, `"sag"`, `"contact"` listed has happened in some run. `{ type: "tried-above", gain: "kd", value: 0.5 }`: a run has finished with that gain at or above the value. Only runs the learner started count. |

The table under the plot has a row for each run: when it settled, and for parking the closest it came to the wall
and the wheel shake (the spread of the wheel speed over the last two seconds); for the heading, how far off the
line it went through the doorway and its heading at the end; for the lift, the highest point and where it ended.
Pressing an earlier row brings its line forward on the plot.

Inside a `<PredictPanel>` the sliders and Run stay locked until the learner has committed, with the starting
gains' run already on the plot. The first run they make afterwards shows the outcome.

Numbers to quote, all pinned by `scripts/test-gain-sweep.mjs`:

- **Lift, P only.** 1.5 V/cm peaks at 12.0 cm and settles (within 2 mm) at 1.8 s. 0.5 V/cm still peaks at 10.6 cm
  and takes 2.0 s. 0.25 V/cm does not go past, and takes 2.5 s. Under 1.5 V/cm the curve climbs at 22 cm/s when it
  is 3 cm short of the mark and still at 17 cm/s as it reaches it.
- **Lift, P 1.5 with D.** 0.25 peaks at 10.1 cm and settles at 0.9 s. 0.5 never goes past and takes 1.7 s. 1.0 has
  not settled when the run ends at 3 s.
- **Lift with the package.** P 1.5, D 0.25 stops at 9.0 cm: short by load ÷ gain, 1.5 V ÷ 1.5 V/cm. P 5 stops at
  9.7 cm after peaking at 10.4 cm. Adding I 1 to P 1.5, D 0.25 peaks at 10.1 cm, settles at 1.0 s, and ends with
  the I bar at 1.5 V and the P bar at nothing. I 2 goes 0.9 cm past; I 0.5 is still 2 mm short after 4 s.
- **Parking.** A gain of 0.5 /s is still 5 cm out after 6 s. 2 to 8 /s park in 2.0 to 2.8 s. 20 /s goes 1.5 cm
  past and its wheels shake at 0.15 m/s (0.03 at a gain of 4, 0.07 at 10). With P 4, a D of 0.3 shakes at 0.07
  m/s, 0.5 at 0.10 and 1.0 at 0.16. On-off control shakes at 0.29 m/s. The loaded rover at P 4 takes 2.8 s where
  the empty one takes 2.2 s.
- **Heading.** Drift at the doorway: 8.9 cm at a gain of 0.5 /s, 2.6 cm at 2, 1.1 cm at 5, 0.5 cm at 10. At 0.2
  and below the rover touches the door frame (it clears the frame only up to 16 cm off the line). After a 20°
  knock at a gain of 5 the heading comes back within about a second, and the rover carries on beside its old
  line: it goes through the doorway 2.4 to 2.6 cm off the centre line (the table's figure moves a little with
  when the button is pressed), against 1.1 cm with no knock.

Things to know when writing around it:

- The plot draws the real gap, heading or height, not the noisy readings the controller acts on. On the parking
  plot the noise shows up as the wobble of the line and in the wheel shake.
- The D term works on the raw readings, two passes of the loop apart, so it multiplies their noise. The I term
  stops adding up while the command is at its limit, so a sweep never shows windup.
- The plot draws height, so a slope is positive on the way up. The error's slope is the same number with the
  other sign.
- Not built: a line-following plant and the choice of rover that goes with it.

### Tuning as a search: `<GainMap>`

A grid of gain pairs, all hidden. Pressing a cell drives chapter 5's test loop with that pair of gains, plays the
lap beside the map, and colours the cell by its lap time. Each test costs one from a budget. When the budget is
spent the whole map is shown: every pair's lap, the best one ringed, a green outline round every pair within the
target, and the order the learner went in. After that any cell can be pressed to watch its lap.

```mdx
<GainMap
  rover="cargo"
  axes={{ x: { gain: "kp", values: [1, 2, 3, 4, 6, 8, 12, 16] }, y: { gain: "kd", values: [0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1.2] } }}
  budget={12}
  gate={{ type: "within", percent: 2 }}
/>
```

| Prop | Default | |
| --- | --- | --- |
| `axes` | | `x` runs across, `y` up. Each is `{ gain: "kp" \| "kd", values: number[] }`, or `{ gain, range: [lo, hi], steps }` for even steps. List the values where you can: the interesting gains are not evenly spaced. |
| `rover` | `"standard"` | `"cargo"` is the rover with the full crate: motors ten times slower to respond (`CARGO` in `src/lib/sim/tracks.ts`). |
| `speed` | `0.5` | Forward speed, m/s. |
| `budget` | `12` | Tests before the map is shown. |
| `reveal` | `"after-budget"` | `"on-request"` adds a "Show the whole map" button instead, live after the first test. |
| `gate` | | `{ type: "within", percent }`: a tested pair lapped within that many percent of the best on the map. `{ type: "used-budget" }`: every test has been spent. |
| `seed` | `1` | |
| `title`, `caption` | `"Gain map"` | |

**What a test is.** The lab program of 5.4 and 5.7: every 0.02 s the turn rate is `kp × error + kd × rate` at the
forward speed, with `error = line[-1] - line[0]`. The score is the second lap's time (the first starts from rest).
A pair fails, hatched red and marked "off", when the sensor bar is off the tape for more than 0.5 s or two laps
are not finished in 40 s. The lap is played back in about three seconds, with the steering error drawn under the
loop: a zigzag when the rover weaves.

**The map of 5.7, as built** (cargo rover, 0.5 m/s; `pnpm test:map` holds these). Best lap 11.26 s, at kp 6 and
kd 0.8. 34 of the 64 pairs are within 2% (11.49 s or less), and every one of them has a kd of 0.3 or more. Six
pairs leave the tape: kd 0 with kp 1 or 2, and kp 1 with kd 0.1 to 0.4. The kd 0 row's best is 12.59 s at kp 4;
kp 3 with no D laps in 14.28 s. The lesson's method reaches the valley in five tests: kp 1 and 2 leave the tape,
kp 3 holds it, kd 0.2 laps in 11.52 s, kd 0.4 in 11.38 s. On the empty rover kp 6 with kd 0.8 laps in 16.3 s and
kp 8 with kd 1.2 in 30.0 s, against 10.3 s for kp 3 with kd 0.4.

Inside a `<PredictPanel>` the map stays locked until the learner has committed. With reduced motion a lap is not
played: its whole path appears at once. `plant="park"` and the scores `settle-time` and `overshoot` from the
plan are not built.

### Where the counts say it is: `<OdometryView>`

Chapter 7's widget for dead reckoning: working out where the rover is from its wheel counts alone. Three modes,
one per idea. Violet is always what the counts say; blue is where the rover really is.

```mdx
<OdometryView mode="step" pose={[1, 0.5, 30]} wheels={[0.1, 0.1]} hide={["x"]} />

<OdometryView mode="straight" distance={2} wheelBias={0.006} />

<OdometryView mode="track" rover="realistic-1" laps={20} gate={{ type: "tried-both" }} />
```

| Prop | Default | |
| --- | --- | --- |
| `mode` | | `"step"`: one move at a time, with the sums. `"straight"`: a straight drive with a mismatched wheel, and the two errors it makes. `"track"`: laps of the station loop, with and without resets at the stripes. |
| `pose` | `[1, 0.5, 30]` | Step mode. Where the rover starts: x and y in metres, heading in degrees. |
| `wheels` | `[0.1, 0.1]` | Step mode. How far the left and right wheels roll in the first move, metres. The sliders go from −0.10 to 0.10. |
| `hide` | `[]` | Step mode. Any of `"x"`, `"y"`, `"theta"`. The working keeps those answers back for the first move, and the sliders are fixed until it has been made. |
| `distance` | `2` | Straight mode. How far the counts are driven to, metres. |
| `wheelBias` | `0.006` | Straight mode. How much farther the right wheel rolls per turn than the count allows for: 0.006 is 0.6%. |
| `rover` | `"realistic-1"` | Track mode. `"realistic-1"`, `"realistic-2"`, `"realistic-3"` (the presets in `REALISTIC`), `"clean"` (no noise at all), or `{ seed, noise }` for your own. |
| `laps` | `20` | Track mode. Laps in a run. |
| `resets` | `false` | Track mode. Whether "Reset at the stripes" starts switched on. |
| `gate` | | `{ type: "moved", count }` (step: that many moves made; 1 if `count` is left out), `{ type: "ran" }` (straight: one drive finished; track: every lap done), `{ type: "tried-both" }` (track: a whole lap driven with resets off and a whole lap with them on). |
| `title`, `caption` | `"One move"`, `"Two errors"`, `"Station loop"` | |

**Step mode.** The learner sets how far each wheel rolls and presses Move. The rover slides, then turns, and the
working beside it shows the four sums of `update_pose()` with this move's numbers: forward is the average of the
two wheels, the turn is their difference divided by the wheel base (0.14 m), and across and up are the forward
distance split along the heading the rover had *before* the move. A violet ghost shows where the next move will
end. The last four moves are listed under the working. From the default pose, 0.10 and 0.10 end at (1.087, 0.550);
0.03 and 0.05 go 0.040 m forward and turn 0.143 rad, which is 8.2°.

To ask for a number, hide it and put the question beside the widget. Either a `<NumericAnswer>` under it:

```mdx
<OdometryView mode="step" hide={["x"]} />

<NumericAnswer answer={1.087} tolerance={0.002} unit="m" hint="Across is the forward distance times cos(30°).">
  What is the rover's x after this move?
</NumericAnswer>
```

or a `<PredictPanel>` round it, which locks Move until the learner has committed and then marks the guess against
what the move did. The widget reports the first hidden quantity: the new x, the new y, or the turn in degrees.

```mdx
<PredictPanel
  prompt="How far does the rover turn?"
  guess={{ label: "Turn", unit: "°", min: 0, max: 20, step: 0.1, answer: "measured", tolerance: 0.5 }}
>
  <OdometryView mode="step" wheels={[0.03, 0.05]} hide={["theta"]} gate={{ type: "moved", count: 3 }} />
</PredictPanel>
```

**Straight mode.** The program drives until the counts say `distance`, with a right wheel that is slightly
larger than the count allows for. The picture follows the rover: its true path in blue, the line the counts
believe in violet, and two violet ghosts. One sits on the true path at the counted distance: the *distance error
only*. The other sits on the counted line at the true distance: the *heading error only*. A strip under the
picture shows the whole drive to scale. Inside a `<PredictPanel>` the drive waits for the commit; on its own it
has a "Drive 2 m" button.

| Drive, `wheelBias` 0.006 | Time | Distance error only | Heading error only | Rover has turned |
| --- | --- | --- | --- | --- |
| 2 m | 5.0 s | 0.6 cm | 8.6 cm | 4.9° |
| 4 m | 10.0 s | 1.2 cm | 34.4 cm | 9.8° |

Twice the distance doubles the distance error and quadruples the heading error. That is the point of 7.2.

**Track mode.** The rover follows the station loop (`stationLoop()`: chapter 5's test loop, 4.685 m round, with a
2 cm stripe across the tape at 0, 1.171, 2.342 and 3.513 m) at 0.25 m/s and counts how far round it has gone. A
violet ghost is drawn where the count puts it; a chart shows how far the count is behind the truth, lap by lap.
With "Reset at the stripes" on, each stripe the sensor bar crosses sets the count to that stripe's known
distance, and a green ring marks it. Playback runs at 1×, 10× or 50×.

| After 20 laps, no resets | Count behind the truth |
| --- | --- |
| `"clean"` | 25.6 cm |
| `"realistic-1"` | 63.7 cm |
| `"realistic-2"` | 10.5 cm |
| `"realistic-3"` | 78.2 cm |

Even the clean rover drifts: it cuts the corners, so its wheels roll less than the loop is long. With
resets the count is never more than 1.5 cm out on any of the four. `pnpm test:odometry` holds these numbers.

Track mode always uses the station loop; the plan's `scene` prop is not built. With reduced motion the step
mode's slide and turn are skipped and its camera jumps instead of gliding; the straight drive and the laps
still play, because they are the simulation. The model, with no React, is
`src/components/robot/odometry-view/model.ts`: `moveBy()` for one move, `straightRun()` for the drive,
`LoopCount` for the loop.

### A chance for every place: `<BeliefBars>`

Lesson 7.4's widget: a corridor of ten places seen from above, four of them with a doorway, and over each place a
tube filled as far as the chance that the robot is there. The learner updates the chances by hand. **Sense**
multiplies every bar by how well the reading fits its place, then rescales them to add to 1. **Move** carries
every bar one place on and spreads a little to the places either side.

```mdx
<BeliefBars steps={[]} />

<BeliefBars steps={["doorway"]} byHand />

<BeliefBars after={["doorway"]} steps={["move"]} />

<BeliefBars robot={{ start: 4 }} gate={{ type: "one-above", value: 0.6 }} />

<BeliefBars robot={{ start: 4, wrongAt: [6] }} trustSwitch />
```

There are three ways to use it, chosen by which props are given:

- **A script** (`steps`): the learner makes those updates in that order, with one button showing at a time.
  `"doorway"` and `"wall"` are a Sense with that reading; `"move"` is a Move. `steps={[]}` is a still picture with
  no buttons. `after` lists updates already made when the widget appears, so each step of a lesson can pick up
  where the last one stopped.
- **A hidden robot** (`robot`): its sensor supplies the readings, and Sense and Move light in turn. The robot
  moves exactly one place a time. It appears in the corridor, in blue, once some bar has reached `reveal`
  (the gate's value for a `one-above` gate, otherwise 0.5), and from then on it is seen moving and sensing.
- **A free corridor** (neither): the learner picks the reading and presses Sense and Move in any order.

| Prop | Default | |
| --- | --- | --- |
| `places` | `10` | Numbered from 0. |
| `doorways` | `[1, 4, 5, 8]` | The places with a doorway. |
| `loop` | `true` | The corridor joins up: moving on from the last place lands on place 0, and each end shows its neighbour's number faintly. With `false` the corridor has end walls and chances pile up against the far one. |
| `sensorRight` | `0.9` | How often the doorway sensor is right. A bar is multiplied by this where the reading fits and by 1 minus this where it does not. |
| `moveNoise` | `{ exact: 0.8, short: 0.1, long: 0.1 }` | The chances that a move goes one place, none, or two. |
| `steps`, `after` | | Lists of `"doorway"`, `"wall"` and `"move"`, as above. |
| `robot` | | `{ start, wrongAt?, reveal? }`. The sensor is wrong the first time the robot stands at a place in `wrongAt`. |
| `byHand` | `false` | Sense takes two presses, **Multiply** and then **Rescale**, and the bars wait in between, adding to less than 1. Without it one press plays both parts with a short pause between. |
| `sensorSlider` | `false` | A slider for how often the sensor is right, 50 to 100 times in 100. |
| `trustSwitch` | `false` | The switch "Trust the sensor completely": bars are multiplied by 1 and 0. Turning it on or off starts the run again, so the same readings can be replayed. |
| `reading` | `"doorway"` | The reading a free corridor starts on. |
| `gate` | | `{ type: "sensed" }`: one Sense made. `{ type: "one-above", value }`: some bar has reached `value`. `{ type: "done" }`: every step of the script made. |
| `title`, `caption` | `"Corridor"` | |

**What is drawn.** The number over each tube is its chance to two decimals. During a Sense, each bar shows its
factor (×0.9 or ×0.1) and the tubes and floor of the places the reading fits are tinted cyan. Under the corridor,
"Bars end to end" lays every bar along a track one unit long: after a doorway reading from even bars it is 0.42
full, and rescaling stretches it back to the end. That is the picture of "rescale so they add to 1". During a
Move each bar splits into its three shares, which slide to where they land; a share going round the join leaves
at one side and arrives at the other. A line under the buttons says what the last press did, with its numbers.

**Inside a `<PredictPanel>`** the buttons are locked until the learner commits. The panel's outcome shows when the
script is finished (or, with no script, after the first update), and a `guess` with `answer: "measured"` is
marked against the highest bar.

**Numbers the lesson can quote** (`pnpm test:belief` holds them).

| | |
| --- | --- |
| Even bars, one "doorway" reading | Multiplied: 0.09 at each doorway, 0.01 at each wall, 0.42 together. Rescaled: 0.21 and 0.02. |
| Then a move | 0.20 at places 5 and 6, 0.18 at places 2 and 9, 0.04 elsewhere. |
| Then "doorway" again | 0.49 at place 5. |
| Hidden robot from place 4, five readings (doorway, doorway, wall, wall, doorway) | The highest bar is 0.21 at place 1, 0.49 at 5, 0.50 at 6, 0.55 at 7, 0.63 at 8. |
| The same with `wrongAt: [6]` | The third reading says "doorway": the highest bar sags to 0.45 (still at place 5), then 0.48 at 6, then 0.55 at 8. |
| Trusting the sensor, `wrongAt: [6]` | After the wrong reading the true place holds 0.00 and place 5 holds 0.85. Two readings later the highest is 0.89 at place 8. |
| Trusting the sensor, perfect wheels (`moveNoise={{ exact: 1, short: 0, long: 0 }}`), `wrongAt: [6]` | 0.25 at each doorway, then 1.00 at place 5, then every bar 0: "Every place is now impossible", and the buttons stop. |

Two things here differ from the plan for 7.4. First, the highest bar passes 0.5 on the *third* reading (0.502 at
place 6), so a gate of `one-above` 0.5 opens two readings early; use 0.6 to ask for all five. Second, trusting the
sensor does not make every bar 0 with the lesson's wheels: a move spreads chance into the places next door, so
the true place gets some back and the bars recover. What the learner sees there is a robot sure of the wrong
place, with 0.00 over the place it is really at. Every bar reaches 0 only when the wheels are perfect too.

With reduced motion the bars jump from one state to the next; a Sense still pauses on the multiplied bars. The
model, with no React, is `src/components/robot/belief-bars/model.ts`: `sense()` and `move()` return a step with its
parts (factors, the total before rescaling, where each share went).

### A cloud of guesses: `<ParticleView>`

Lesson 7.5's widget: a particle filter worked by hand. A room seen from above holds a few hundred violet arrows,
each a guess of where the rover is and which way it faces. The rover itself is hidden. Three buttons light in
turn. **Move**: the rover drives on a little, and every guess moves as the wheels say, each with its own small
wobble. **Weigh**: the rover scans, and each guess gets a disc as big as its share of the weight, which is how
well the scan fits what that guess would see. **Resample**: 300 new guesses are picked by weight, so heavy
guesses are copied many times and light ones are dropped. When the guesses have gathered in one place, the rover
is shown, under them or somewhere else.

```mdx
<ParticleView gate={{ type: "rounds", count: 3 }} />

<ParticleView spread={0.1} seed={2} />

<ParticleView spread={0.1} seed={2} fresh={15} />
```

| Prop | Default | |
| --- | --- | --- |
| `scene` | `"particle-room"` | A room by name, or a scene object. It needs a `scanner`. |
| `count` | `300` | How many guesses, 10 to 1000. |
| `spread` | `0.2` | The width, m, of the bell-shaped score: how far a reading may be from what a guess expects and still score well. The lesson's code calls it `SPREAD`. |
| `beams` | every fourth | Which of the scanner's readings a guess is scored against, as indexes. With 36 readings the default is 0, 4, 8 … 32: nine readings, 40° apart. |
| `fresh` | `0` | Guesses replaced by fresh random ones at every resample. |
| `rover` | the scene's start | `{ x, y, theta }` for the hidden rover, metres and radians. |
| `step` | `0.25` | Seconds the rover drives between rounds, at 0.25 m/s: about 6 cm. |
| `reveal` | `0.1` | The cloud has gathered, and the rover is shown, when nine guesses in ten are within this far, m, of the cloud's middle. |
| `seed` | `102` | Which scatter of guesses the run starts from. Reset replays the same one. |
| `gate` | | `{ type: "rounds", count }`: that many full rounds done. `{ type: "ran" }`: the cloud has gathered. |
| `title`, `caption` | the scene's title | |

**What is drawn.** Guesses are small violet arrows on the floor. After Weigh, a guess that holds more than a
sliver of the weight sits in a pale disc whose area grows with its weight; the heaviest guess always has the
largest. During Resample the guesses that were not picked
fade, and the copies of each picked guess fan out round it, so a clump's size is the number of copies. Beside the
room (under it on a phone), "What the scanner sees" draws the rover's latest scan round a rover that faces up the
page, with the readings used for scoring in bold; it shows what the rover knows without giving away where it is.
The readouts are the rounds done, the spread of the guesses (the distance from their middle that holds nine in
ten), the share of the weight on the heaviest guess (0.3% when 300 are equal), and, once the rover is shown, how
far the cloud's middle is from it. A line under the buttons says what the last press did, with its numbers. The
status reads "Gathered on the rover" when the middle is within 10 cm of it and "Gathered in the wrong place"
otherwise.

**Auto** presses the three buttons in turn, twice as fast as by hand. It switches itself off the first time the
cloud gathers and the first time it is on the rover, so neither moment is missed; switch it on again to carry on.

**Inside a `<PredictPanel>`** the buttons are locked until the learner commits, the outcome shows after the first
full round, and a `guess` with `answer: "measured"` is marked against the spread of the guesses, in metres.

**The hidden rover** drives straight at 0.25 m/s and turns on the spot, toward the more open side, when its scan
shows something within 35 cm in the strip of floor ahead of it. It never touches anything (`pnpm test:particles`
drives it 2,400 moves to check). That matters: a rover pushing on the sofa turns its wheels without moving, every
guess drives on through the sofa, and the cloud leaves the rover for good.

**Numbers the lesson can quote** (`pnpm test:particles` holds the first, fourth and fifth rows).

| | |
| --- | --- |
| The default run, rounds 1 to 5 | Spread of the guesses 75, 76, 93, 12, 4 cm. At the first Weigh the heaviest guess holds 43% of the weight, and the first Resample keeps 6 of the 300. The cloud gathers at round 5 with its middle 2 cm from the rover, and stays within 3 cm of it as it drives on. |
| 300 guesses, `spread` 0.2, 200 other scatters | On the rover after 5 rounds in 40, after 10 rounds in 84. |
| 1000 guesses, `spread` 0.3, 120 scatters | On the rover after 5 rounds in 49, after 10 rounds in 92. |
| 300 guesses, `spread` 0.1 (the lesson's code), 120 scatters | Gathered after one round in 101. On the rover after 5 rounds in 25, after 10 rounds in 57. |
| `spread={0.1} seed={2}` | Gathered after one round, 1.26 m from the rover, and never closer than 38 cm in 40 rounds. With `fresh={15}` it is on the rover at round 22. |
| 300 guesses, `spread` 0.1, 60 scatters, 60 rounds | On the rover at the end in 39 with no fresh guesses and in 57 with 15. |

This differs from the plan for 7.5, which asks for 300 guesses and a spread of 0.10 m and says the scene is set so
that the cloud gathers on the rover within about five rounds. With those numbers the first Weigh puts nearly all
the weight on one or two guesses, the first Resample copies only those, and the cloud is sure after one round, at
the wrong place four times in five. A wider score keeps several clumps alive for a few rounds, which is the
picture the step needs, but most scatters still end at the wrong place: 300 guesses is few for a room this size
and three unknowns. So the default `seed` is a picked one, and the lesson should not say or imply that any
scatter would have worked. `spread={0.1} seed={2}` is the honest failure to show next to it, and `fresh` is the
repair.

With reduced motion each press jumps to its result. The model, with no React, is
`src/components/robot/particle-view/model.ts`: `ParticleRun` has `move()`, `weigh()`, `resample()`, `reach()`,
`miss()` and, after a resample, `parents` (which old guess each new one copies, -1 for a fresh one). The arithmetic
is `predict`, `weigh` and `resample` from `@/lib/sim`; `resample` takes an optional `picked` array to report where
each new particle came from.

### States and rules: `<StateMachineView>`

Chapter 6's widget: a robot's states as boxes and its rules as arrows. With `source`, a built-in machine runs on
its track beside the diagram. The box of the state in charge is filled with that state's colour, the rover wears
a ring of the same colour, each arrow flashes as it is taken, and a lane under both shows which state was in
charge when. Without `source` it is a still picture of any machine.

```mdx
<StateMachineView source={{ behaviour: "box-on-line" }} gate={{ type: "took", from: "turn around", to: "follow" }} />

<StateMachineView
  title="Wall follower"
  states={["follow", "avoid"]}
  arrows={[
    { from: "follow", to: "avoid", label: "range < 0.30 m" },
    { from: "avoid", to: "follow", label: "range > 0.45 m" },
  ]}
  current="follow"
/>
```

| Prop | Default | |
| --- | --- | --- |
| `states` | the built-in machine's | The states, in the order the diagram stacks them, top to bottom. |
| `arrows` | the built-in machine's | `{ from, to, label }` for each rule. Keep a label to four or five words. |
| `colours` | | A colour for a state: `green`, `red`, `orange`, `violet`, `cyan`, `accent` or `yellow`. A state with none takes the next unused one in that order. The chapter's status-light colours are green for driving freely, orange for turning, red for backing off and violet for the escape. |
| `source` | | `{ behaviour: "box-on-line" }` or `{ behaviour: "box-on-line-no-guard" }`: a built-in machine, run on its track beside the diagram. `{ lab: "id" }`: a code lab on the same page. The diagram and a full-width lane then show that lab's last run, from what its program sent to `plot("state", ...)`, at the moment the lab's own playback stands at, with readouts for the state in charge, how long it has been, the changes of state and the time. Give `states` and `arrows` as the lab's `machine` has them. Until the lab has run, the diagram is unlit. |
| `current` | | A still picture: the state to fill. |
| `maxTime` | `40` | Seconds a run lasts. The lane's full width is this long. |
| `gate` | | `{ type: "took", from, to }`: that arrow has been taken. `{ type: "visited", states }`: each of those states has been in charge. |
| `title`, `caption` | the scene's title | |

**The diagram** is a ladder, 292 px wide whatever it sits in, so its words stay readable on a phone. An arrow to
the next state down is a straight one with its rule beside it. Any other arrow leaves the right of its box, with
its rule written on it, and goes round to the box it leads to; short ones take the inner lanes. So order `states`
along the machine's usual path and most arrows are straight. A box's dot is hollow until that state has had a
turn. Arrows and their labels are grey until taken. Five states and six arrows fit (see `/dev/machine`); an arrow
from a state to itself is not drawn.

**A run** starts on **Run** and can be paused; the speed is 1×, 2× or 4×. The readouts are the state in charge, how
long it has been in charge, the changes of state so far, and the time. A line under the buttons says what the
last change was and which rule caused it.

**Inside a `<PredictPanel>`** Run is locked until the learner commits. The outcome shows when the gate is met (with
no gate, when every arrow has been taken once) or the run ends, and a `guess` with `answer: "measured"` is marked
against the number of changes of state.

**The built-in machines** (`pnpm test:machine` holds these numbers).

| | |
| --- | --- |
| `box-on-line` | Lesson 6.1's reference program on the `box-on-line` track with the cargo rover, 50 looks a second. Follow: 0.3 m/s, turning 3 rad/s per unit of difference between the outer line sensors. Back up: 0.5 s at 0.2 m/s. Turn around: 2 rad/s until a line sensor reads under 0.5, and for at least 1 s. It meets the box's east face at 8.8 s, is following again at 11.4 s, meets the west face at 29.0 s, is following again at 31.6 s, and meets the east face again at 49.3 s. |
| `box-on-line-no-guard` | The same with no minimum on the turn: the turn ends on the tape the rover is still standing on, so it drives straight back into the box. 36 changes of state in 20 s, against 3 with the guard. |

Two things differ from the plan (widgets.md W18). There is no built-in `vacuum` behaviour: the vacuum's rooms
exist now (`vacuum-practice` and the generated rooms; see "Chapter 6's rooms, and what its programs do in them" in
`codelab.md`), and a lesson shows the vacuum's machine with a code lab's `machine` prop or with
`source={{ lab }}`, where the learner's own program lights it. And one measurement: with the cargo rover, "back up
for 0.5 s" moves nothing. Its wheels brake with a time constant of 0.1 s and count as stopped below 1 mm/s, which
from 0.26 m/s takes 0.56 s, so the whole state is spent braking. The rover stops pushing on the box and then turns
on the spot against it. Lesson 6.1 should not say the rover "backs off"; if it must be seen to, back up for 1 s
(about 3 cm) or use the standard rover (about 9 cm in 0.5 s).

A code lab draws the same diagram beside its own picture when it is given a `machine` (`codelab.md`, "States: text
in `plot`, the state lane and the diagram"), which is what most of chapter 6's labs want. Use
`<StateMachineView source={{ lab }}>` when the diagram should stand in a later step, away from the lab.

The model, with no React, is `src/components/robot/state-machine/model.ts`: `StateLog` turns "the state at time t"
into bands, changes and a count for each arrow; `boxFollower(guard)` is the program.

### A grid you can search by hand: `<GridSearch>`

Chapter 8's widget: a room becomes cells, the learner checks one cell at a time, and searches are compared by how
many cells they check. Nothing drives; the picture is the map and the search. A global.

```mdx
<GridSearch mode="map" gate={{ type: "tried-sizes" }} />

<GridSearch
  mode="step"
  grid={["..........", "..#####...", "..#...#...", "..#...#...", "..#...#...", "......#..."]}
  start={[0, 5]}
  goal={[4, 3]}
  gate={{ type: "steps", count: 5 }}
/>

<PredictPanel question="The search takes the newest cell first. What route does it find?" options={[...]}>
  <GridSearch mode="run" switches={["newest-first"]} />
</PredictPanel>

<GridSearch mode="run" algorithm="astar" inflate={{ max: 3 }} gate={{ type: "tried", values: [0, 1, 2, 3] }} />
```

| Mode | What the learner does | Reads |
| --- | --- | --- |
| `map` | Switches the cell size and taps cells. The room is drawn with the grid over it, blocked cells shaded. | Cells ("26 × 22 = 572"), Blocked, Free; and for a tapped cell its column, its row and where its middle is in the room. |
| `step` | Taps **Step** to take one cell off the frontier and check it, or **Play** to let it go on at 5 cells a second. Found cells show their steps from the start, the frontier is ringed in cyan, checked cells turn pale violet, and the cell just checked is the dark one. A line says what the step did. | Cells checked (of the free ones), On the frontier, Route. |
| `run` | Presses **Run** and watches the search play at 60 cells a second, the counter climbing; the route is drawn in yellow at the end. | The same, and the route's length in metres. |

| Prop | Default | What it does |
| --- | --- | --- |
| `mode` | (required) | `"map"`, `"step"` or `"run"`. |
| `scene` | `"plan-flat"` | The room, by name or as an object. Its map is laid at 10 cm (S25's rule: a cell is blocked when anything overlaps it by more than a touch). |
| `grid` | `"scene"` | Or rows written out, top row first, `"#"` blocked and `"."` free: then there is no scene, the rows are drawn as a small walled room of 10 cm cells, and the start and goal are lettered tiles, S and G. |
| `cellSizes` | `[0.05, 0.1, 0.2]` | `map` mode: the sizes on the switch, m. It opens at 10 cm. |
| `start`, `goal` | the scene's start and first goal | Cells as `[col, row]`, columns from the left and rows from the top, both from 0. With rows, give both. |
| `algorithm` | `"bfs"` | `"bfs"`, `"astar"` or `"greedy"`. |
| `switches` | none | Controls under the picture: `"newest-first"` ("Take the newest cell first", breadth-first only), `"algorithm"` (Breadth-first, A*, Greedy), `"diagonal"` ("Diagonal steps"). |
| `inflate` | 0 | Grow the blocked cells by this many cells before searching; `{ max: 3 }` gives the learner a slider from 0. Grown cells are shaded lighter than blocked ones. |
| `numbers` | `"steps"` in `step`, else `"none"` | What a found cell shows: `"steps"`, `"steps+guess"` ("3+3", for A*), or `"none"`. Numbers are left out when a cell is under 19 px across, which is every cell of the flat on a phone. |
| `speed` | 60 in `run`, 5 in `step` | Cells checked per second while playing. |
| `gate` | none | `{ type: "tried-sizes" }`, `{ type: "steps", count }` (cells checked in `step` mode, by Step or Play), `{ type: "ran" }` (a search reached its end) or `{ type: "tried", values: [0, 1, 2, 3] }` (a search reached its end at each of those growths). |
| `title`, `caption` | the scene's title, or "A small room" | The name in the strip; a line under the stage. |

**The searches are the course's own.** `grid-search/model.ts` is written line for line as chapter 8's Python: the
neighbours in the order right, up, left, down; a queue for breadth-first search; a heap of (steps + guess, guess,
cell) for A*, with old entries skipped; a heap of (guess, cell) for greedy. So the counts on the stage are the
ones a learner's program prints, and `scripts/test-grid-search.mjs` pins them:

| Search, on `plan-flat` from the rover (3, 2) | Route | Cells checked |
| --- | --- | --- |
| Breadth-first, to the dock (22, 18) | 35 steps | 469 of 492 free |
| Breadth-first, newest cell first | 209 steps (20.90 m) | 298 |
| A*, to the dock | 35 steps | 206 |
| Greedy, to the dock | 61 steps | 169 |
| A* with diagonal steps | 30 steps, 3.21 m | 286 |
| Breadth-first and A*, to the open spot (15, 20) | 30 steps | 437 and 31 |
| A*, blocked cells grown by 1, 2, 3 | 43 steps, 47 steps, no route | 212, 121, 1 |
| The small room, (0, 5) to (4, 3): breadth-first, A* | 6 steps | 20, 11 |

The flat is 26 × 22 = 572 cells at 10 cm with 80 blocked; 52 × 44 = 2,288 with 280 at 5 cm; 13 × 11 = 143 with 28
at 20 cm. Grown by 1, 2 and 3 cells it has 310, 151 and 22 free cells.

**Things to know before writing around it.**

- **Grown by three cells the rover's own cell is blocked** (it starts 0.25 m from the top wall), so the search ends
  after one cell; the dock's cell is blocked too. The stage says so. A lesson that explains "no route" by the bay
  closing is right about the bay and should mention the rover's cell as well.
- **A run answers a prediction only once the learner has moved what the question is about.** Inside a
  `<PredictPanel>` every control is held until the guess is locked in. With no switch and no slider, the first
  search to reach its end finishes the prediction. With a switch, it is the first search to end with a switch
  changed; with a slider, the first to end with the slider at its far end. So ask about the changed setting ("newest
  first", "grown by three"), not about the plain run.
- **After the first run, changing a switch or the slider runs the search again by itself** (`run` mode), and the
  route from the run before stays as a faint dotted line to compare against.
- **Tapping a cell** in `step` and `run` modes shows how many steps it is from the start and which cell it was
  found from, with the way back dotted in violet: lesson 8.2's `came_from`, to look at. With the keyboard, the
  arrow keys move from cell to cell once the picture has the focus (the first press picks the start's cell, Home
  goes back to it, Escape lets go). Nothing a gate asks for depends on it.
- **"Show the order checked"** (`step` mode) swaps the numbers for 1, 2, 3 in the order the cells were checked.
- Diagonal steps cost √2 and never cut a corner: both cells beside the step must be free. Lengths are in metres.

Try it at `/dev/grid`.

### An arm to pose by hand: `<ArmExplorer>`

Chapter 9's widget: the two-joint bench arm seen from the side. The learner sets the two angles and sees where
the hand goes, drags the hand and sees the angles, paints every place it can reach, sees a pose as one point in
joint space, and reads the joint speeds and efforts a motion asks for. No code runs. A global.

```mdx
<ArmExplorer mode="sliders" readouts={["angles", "hand"]} gate={{ type: "moved" }} />

<ArmExplorer mode="sliders" workspace readouts={["distance"]} gate={{ type: "swept" }} />

<ArmExplorer mode="drag" showOther pad={[0.2, 0.15]} gate={{ type: "dragged", bothElbows: true }} />

<ArmExplorer
  mode="sliders"
  scene={{ start: [1.571, -1.571], items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] }}
  view={{ x: [-0.12, 0.4], y: [-0.14, 0.34] }}
  jointSpace
  obstacles
  play={{ from: [0.2, 0.15], to: [0.2, -0.04], how: "joint" }}
  gate={{ type: "moved" }}
/>

<ArmExplorer mode="stretch" gate={{ type: "ran" }} />
```

The arm: an upper arm of 0.15 m and a forearm of 0.20 m. The shoulder is the origin, 0.10 m above the table, and
turns from −20° to 200° measured from level; the elbow turns from −149° to 149° measured from the line of the
upper arm. Anticlockwise is positive. The gripper hangs straight down from the hand whatever the pose, with its
fingertips 5.5 cm below it. Distances are in metres, x across and y up from the shoulder.

| Prop | What it does |
| --- | --- |
| `mode` | `"sliders"`: a Shoulder and an Elbow slider, in steps of 1°. `"drag"`: a handle on the hand; the widget solves the angles (lesson 9.2's formulas) and the arm follows. `"stretch"`: the hand moves straight out along one line at a steady speed, with play, pause, a slider to scrub, and two bars for the joint speeds that asks for. |
| `scene` | The bench: `"arm-bench"` (default: a bare table), `"sorting-bench"` (three bins on the left, a yellow tray on the right), or an object `{ base?, title?, start?, pad?, items?, holding? }`. `start` is the pose the arm begins in, **in radians**; `items` are `{ kind, x, colour? }` standing on the table (`box`, `can`, `bottle`, `package`, `tall box`); `holding` puts one in the fingers. |
| `elbow` | Drag mode: which of the two answers the arm takes, `-1` (default) or `1`: the sign of the elbow's angle. |
| `showOther` | Drag mode: the other answer as a pale blue ghost, and a switch (−1, 1) to change to it. Under the switch a line says which of the two is elbow up on the side the hand is on. |
| `hand` | Drag mode: where the hand starts, `[x, y]`. |
| `workspace` | A "Sweep" button. The elbow steps through its range and, at each step, the widget paints every direction the shoulder can take with nothing touching. It takes about 3 s (all at once with reduced motion). |
| `jointSpace` | The joint-space square beside the picture (under it on a phone): the shoulder's angle across, the elbow's up, and a dot for the pose. Dragging the dot poses the arm. |
| `obstacles` | With `jointSpace`: shade every pose in which the arm, the fingers or a held item would touch something. A line under the controls says what the shading means. |
| `play` | A move to play in both views: `{ from, to, elbowFrom?, elbowTo?, how, speed? }`. `from` and `to` are hand positions; `how: "joint"` turns both joints together (a straight line in the square, a curve in the room), `how: "straight"` keeps the hand on a line in the room at `speed` m/s (0.1 by default; a curve in the square, with the joint move's line dotted for comparison). The asked-for route is dotted in both views before the learner presses Play. |
| `stretch` | Stretch mode's line: `{ y, from, to, speed }`, any of them. `{ y: 0, from: 0.20, to: 0.349, speed: 0.10 }` by default. |
| `load` | A weight in the fingers, newtons: two bars for the effort each joint needs to hold it, against the 0.6 N·m (shoulder) and 0.5 N·m (elbow) they have. The arm in the picture does not sink; the code lab's does. |
| `pad` | A yellow target for the hand, `[x, y]`. It turns green with the hand within 1 cm, and the hand snaps onto it from 2 cm. |
| `readouts` | Any of `"angles"` (also draws each angle at its joint), `"hand"`, `"distance"` (hand to shoulder), `"speeds"` (stretch mode), `"efforts"` (with `load`). Sliders show angles and hand, drag shows angles, and stretch shows none (its bars carry the numbers) unless you say otherwise. |
| `view` | The part of the bench in the picture, `{ x: [from, to], y: [from, to] }`. All the arm can reach by default (0.8 m across); a stretch shows the right-hand side only. Crop it when the action is in one place, as the tall-box example does: the arm is drawn half as big again. |
| `gate` | `{ type: "moved" }`: both sliders moved, or the dot in the square. `{ type: "swept" }`: a sweep finished. `{ type: "dragged", to?, bothElbows? }`: the hand within 1 cm of `to` (the pad when left out), with each of the two answers when `bothElbows`. `{ type: "ran" }`: a play or a stretch reached its end. |
| `title`, `caption` | The name in the strip above the picture (the bench's own by default), and one line under the widget. |

Measured, and pinned by `scripts/test-bench-arm.mjs`:

- **Hand positions.** (90°, −90°) puts the hand at (0.20, 0.15); (60°, −60°) at (0.275, 0.130); (−16.3°, 90°) at
  (0.20, 0.15) again. (0.30, 0) solves to (36.3°, −62.7°). At (0.25, −0.04) the arm is at (43.1°, −88.5°); the
  other answer needs the shoulder at −61.2°, past its limit, and the widget says so.
- **The sweep** paints a ring from 0.105 m to 0.35 m round the shoulder, cut off where the hand would be lower than
  4.5 cm below the shoulder (the fingertips would be in the table).
- **The tall-box bench** (the example above). The joint move from (0.20, 0.15) to (0.20, −0.04) would take 0.30 s;
  the fingers reach the tall box after 0.12 s with the hand at (0.22, 0.08), and the arm stops there. The same trip
  with `how: "straight"` takes 1.9 s and touches nothing. Of the square's 16,650 poses (a 2° grid), 4,979 are
  shaded.
- **The swing** on the sorting bench, `play={{ from: [0.23, 0.05], to: [-0.12, 0.05], elbowFrom: -1, elbowTo: 1, how: "joint" }}`:
  (69.8°, −96.8°) to (66.5°, 139.5°) in 2.06 s, the hand 0.339 m up at the top, nothing touched.
- **The default stretch** plays for 1.49 s. Joint speeds at 0.20 m out: shoulder 0.52, elbow 0.72 rad/s; at
  0.30 m, 0.67 and 1.13; at 0.34 m, 1.40 and 2.43; at 0.349 m, 4.37 and 7.64. The elbow needs more than its 2 rad/s
  from 0.335 m, the shoulder from 0.345 m.
- **Efforts** for a 2 N load (the bottle, the package): hand 0.20 m across, shoulder 0.40 N·m; 0.30 m, 0.60 N·m,
  exactly its limit; 0.33 m, 0.66 N·m. The elbow's share is the weight times how far across the hand is from the
  elbow, so it depends on the pose: 0.36 N·m at (0.30, 0).

Things to know:

- **The widget allows poses the real arm could not take.** With the sliders or the dot, the arm can be put through
  the table or a box: the part that touches turns red and the strip above says which ("Forearm in the table").
  Dragging the hand is stricter: the arm stays at its last usable pose, and the answer it could not take is drawn
  as a red ghost with the reason ("the shoulder would be past its limit").
- **Outside the ring** the dragged hand stops at the nearest point it can reach and the strip says "Out of reach".
- **A play stops at the first touch**, with the strip in red ("Touched the tall box") and the time and place in
  the line under the controls. The dotted route still shows where it was going. After a play the learner can drag
  the dot (with `jointSpace`); Play then starts the move again from its beginning. A play has no sliders.
- **A stretch shows what the motion asks of the joints, not what the arm does.** Past 2 rad/s the hand in the
  widget keeps up anyway and the bars turn red. The code lab's arm falls behind instead.
- **Inside a `<PredictPanel>`.** With `play`, or in stretch mode, the panel only locks the guess in and the learner
  presses the widget's Play. Otherwise the widget holds still while the learner predicts, hides the other answer,
  and shows it (with the reason it fails, if it does) the moment they commit. So "would the other answer work
  here?" is a question to ask with `mode="drag" showOther hand={[x, y]}`.
- **`start` is in radians, positions are in metres, and the page shows degrees.** `[1.571, -1.571]` is (90°, −90°).
- A bench, a `play` or a `hand` the arm cannot do shows a notice in place of the widget that says what is wrong.
- Not built: `replay={{ lab }}`. The last run of an arm code lab in both views is
  `<FlightRecorder source={{ lab: "two-views" }} beside="joint-space" lanes={["joints"]} />`: see
  [arm-labs.md](arm-labs.md#lesson-93s-labs).

Try it at `/dev/arm`.

### Two fingertips and what they can hold: `<GripLab>`

Lesson 9.5's widget: a close-up, from the side, of one item on the table between the gripper's two fingers. Each
fingertip pushes straight across. The picture draws the friction cone at each contact and the push as an orange
arrow, so the learner can see whether the push lies inside the cone, and "Lift" plays what happens. No code runs.
A global.

```mdx
<GripLab item="box" squeeze={{ min: 0, max: 8 }} mu={{ min: 0.1, max: 1 }}
  gate={{ type: "lifted", outcomes: ["held", "slid"] }} />

<GripLab item="bottle" height={{ min: 0, max: 0.04 }} gate={{ type: "lifted", heights: 3 }} />

<PredictPanel question="Gripped 1 cm above the table, 1 cm below the bottle's middle. Will it hold?" options={[...]}>
  <GripLab item="bottle" height={0.01} />
</PredictPanel>

<GripLab item="bottle" height={0.01} mu={1} />
```

| Prop | What it does |
| --- | --- |
| `item` | `"box"` (3 cm square, 0.5 N, μ 0.5), `"can"` (standing, 3 cm wide and 4 cm tall, 1 N, μ 0.4) or `"bottle"` (lying on its side and seen end on: a circle 4 cm across, 2 N, μ 0.3). |
| `squeeze` | The push of each finger, N. 5 unless told. `{ min, max }` gives the learner a slider (steps of 0.1 N). |
| `mu` | The friction coefficient. The item's own unless told. `{ min, max }` gives a slider (steps of 0.05). |
| `height` | How high above the table the fingertips meet the item, in metres. 0.01 unless told. `{ min, max }` gives a slider in millimetre steps, cut to the heights the fingers can grip at. |
| `weight` | The item's weight, N, when it should differ from the item's own. |
| `colour` | The item's colour, from the bench's set. A box is red and the others blue unless told. |
| `readouts` | Any of `"weight"`, `"carry"` (the most friction can carry, 2 × μ × squeeze), `"tilt"` (how far the surface under each fingertip leans from upright) and `"cone"` (the cone's half-angle, tan⁻¹ μ). A round item shows tilt and cone unless told, a flat-sided one weight and carry. |
| `gate` | `{ type: "lifted" }` holds Continue until a lift has played. `outcomes: ["held", "slid", "squirted"]` asks for a lift that ended each way listed; `heights: 3` asks for lifts at that many different heights. |
| `title`, `caption` | The stage's title ("A box", "A can", "A bottle on its side" unless told) and a caption. |

**What Lift decides**, in this order (the model is `src/lib/sim/grasp.ts`, shared with the arm lab to come):

1. **Squirted out.** On a round side the surface under a fingertip leans from upright by the angle whose sine is
   (distance from the middle height) ÷ (radius). If that tilt is more than the cone's half-angle, the contacts
   slide as the fingers close and the squeeze pushes the item out: up when gripped below its middle, down when
   above. A harder squeeze does not help. The bottle then rolls off the end of the table.
2. **Slid out.** Otherwise, if 2 × μ × squeeze is less than the weight, the fingers rise and the item stays.
3. **Held.** Otherwise it rises 2 cm with the fingers.

The line under the controls shows the working for the setting on screen, and after a lift says which of the three
happened and why, with the numbers.

Numbers to quote, pinned by `scripts/test-bench-arm.mjs`:

- **The box**, μ 0.5: friction carries 2 × 0.5 × squeeze, so it holds from a squeeze of 0.5 N and slides below it.
  At the gripper's 5 N it could carry 5 N, ten times the box.
- **The can**, μ 0.4: holds from 1.25 N (the slider stops at 1.2 and 1.3).
- **The bottle**, μ 0.3: the cone is 16.7° either side. At 1 cm the tilt is 30°, so it squirts up. It holds from
  1.43 cm to 2.57 cm (on the slider, 1.5 to 2.5 cm; at 1.4 and 2.6 cm the tilt is 17.5°). At 3 cm the tilt is 30°
  again and it squirts down. Through its middle, at 2 cm, it needs a squeeze of 3.33 N: 3.4 holds, 3.3 slides.
- **Rubber fingertips on the bottle at 1 cm:** it holds once μ is 0.6 (cone 31.0°) and not at 0.55 (28.8°). At μ 1
  the cone is 45° and friction could carry 10 N.

Things to know:

- **The height slider stops short of the plan's 0 to 4 cm.** The fingertips reach 5 mm below the point where they
  meet, so the lowest grasp is 0.5 cm, and the grasp point has to be 5 mm under the item's top: 0.5 to 3.5 cm on
  the bottle and the can, 0.5 to 2.5 cm on the box. At the ends of the bottle's slider the tilt is 48.6°.
- **Flat sides have no tilt.** On the box and the can the dotted line is level, the push runs along it, and only
  the weight question is left. Their height slider changes nothing but the picture.
- **The picture is a drawing of the model, not of a real gripper.** The item is drawn in front of the fingers,
  as if they held it further along its length, and a squirting bottle rolls away in front of them. Real fingers
  with straight sides would meet the bottle at its widest point whatever the height; the model has two point
  contacts at the fingertips. If a lesson talks about that, say the fingertips are small pads.
- **Inside a `<PredictPanel>`** the cones are grey, the line under the controls says only where the fingertips
  are, the sliders are locked and Lift waits for the guess. The readouts still show the tilt and the cone, so do
  not ask for either number as the prediction.
- **Lift can be pressed again** after any ending, and moving a slider puts the item back.
- With reduced motion a lift shows its ending at once. After a squirt that is an empty table with closed fingers,
  and the status and the line under the controls say what happened.
- A height the fingers cannot grip at (a fixed `height` above the item, say) shows a notice in place of the widget.
- Not built: a grasp that is not level (the fingers always push straight across), and a second item.

Try it at `/dev/grip`.

### Teach by driving: `<TeachRecorder>`

Chapter 10's widget. The learner steers a rover round a corridor, the page writes down five scanner readings and the
turn 20 times a second, and a small network (113 knobs) learns to steer from that. Then the network drives, from one
start or from many; the learner takes over where it gets into trouble, looks into a failed run, and teaches it again.
A global. The steps of 10.2, 10.3, 10.5 and 10.6, ready to paste, with every number they give, are in
[learning-labs.md](./learning-labs.md).

```mdx
<TeachRecorder id="teach-by-driving" modes={["drive"]} gate="recorded" />

<PredictPanel question="Now start it the other way round, clockwise. What happens?" options={[...]}>
  <TeachRecorder id="teach-by-driving" modes={["test"]} tests={[{ label: "Clockwise", way: "clockwise" }]} />
</PredictPanel>

<TeachRecorder
  id="errors-that-grow"
  from="teach-by-driving"
  network="takeovers"
  modes={["takeover", "train", "test"]}
  tests={[{ label: "30 starts", starts: 30 }]}
  gate="tested"
/>
```

**One recorder for each step.** A step names what it needs with `modes`, and the learner sees that and one next
button. With more than one mode, small numbered labels above the picture say where the learner is ("Drive, Train,
Test"), and "Next: train it" leads on; a part that is done has a tick and can be gone back to. The recorders of a
lesson share one notebook, so the laps driven in step 2 are what step 3 trains on.

| Mode | What the learner does | Reads |
| --- | --- | --- |
| `drive` | Steers with the arrow keys or A and D, or with the slider under the picture. The speed is always 0.25 m/s. The trail is green. A touch sets the rover back 30 cm and takes the second before it out of the examples. **Pause**, **Half speed**, **Drive again**, and **Use the sample driving**, which plays 8 times as fast and can be skipped to its end. It is offered before the first lap, while a drive by hand is paused, and after laps driven by hand. | Laps, Examples, Nearest wall |
| `takeover` | **Let it drive**: the network drives from one practice start after another. Steering takes the wheel from it, and letting go gives it back; what the learner drove is orange, and only that is kept. **Next start** moves on. A start ends by itself after a lap, a touch, or 5 seconds in which the network drove well alone. **Use the sample driver** does it for them, 6 times as fast. | Start, Takeovers, Examples |
| `train` | **Train the network**, and watches the miss fall over 300 passes, in 1.3 s. | Examples, Passes, Miss |
| `test` | Sends the network off. A single run is watched, over the faint green laps it learned from, and its result is told when it ends. Many starts fill in as tiles, a tick or a cross with the seconds in each, and any tile can be pressed to watch its run. A list underneath compares the networks taught so far on the same test. | "25 of 30 got round." |
| `replay` | Plays one failed run of the first network, with the nearest wall drawn as a line against time and a grey band for where the driving was, 19 times in 20. The line can be dragged through. | "From 1.5 s on it was nearer a wall than your driving almost ever was. It touched at 1.8 s." |
| `improve` | The project's workshop: tests a network, chooses what to add (a lap clockwise, takeovers, or three more laps), trains, tests on the same starts, and goes back to an earlier network when a change made it worse. Hints open one by one as networks fail to pass. | The count against the one before, and what passes |
| `report` | Hands in the before and the after, what was added, and the failed run with the learner's words. | What is still missing, in one sentence |

| Prop | Default | What it does |
| --- | --- | --- |
| `id` | (required) | This recorder's name, and the notebook its work is kept in, unless `from` names another. Recorders with the same `id` share their work, on one page and in two tabs. |
| `from` | none | Works in the notebook of the recorder with this `id`. It names the notebook itself, not a chain: a lesson that follows two others names the first. |
| `scene` | `"corridor-loop"` | Or `"corridor-l"`, the project's. Both in [sim-reference.md](./sim-reference.md#11-srcliblearn-a-corridor-a-driver-and-a-small-network). Every step of one notebook uses the same one. |
| `modes` | `["drive", "train", "test"]` | What the step does, in order. |
| `network` | `"laps"` | The network the step is about, named after what it learns from. `"laps"`: three laps anticlockwise. `"more-laps"`: those and three more. `"takeovers"`: the three laps and the takeovers. `"other-way"`: the three laps and one clockwise. `"everything"`: the three laps, the takeovers and the clockwise lap. In `drive` mode the learner drives the part that is new. |
| `networks` | none | `test` mode: several of those names, tested one after the other. |
| `tests` | one run from the start; on `corridor-l` the project's | `test` mode: a list of tests, run in order, each a set of starts (below). |
| `practice` | 10 starts, seed 7000 | `takeover` mode: the starts the network drives from. The same in every step that has anything to do with takeovers, or the sample driver's network will differ between steps. |
| `replay` | `{ run: "failure", speed: 0.5 }` | `replay` mode. `run`: `"failure"` finds a run that shows how a small mistake grows; `"choose"` lets the learner pick among the failed ones; a number is that start, counted from 1. `test`: which test to look in (100 starts that are in no other test; on `corridor-l` the project's). `speed`: 0.5 or 1 (1 with `"choose"`). `write: true` adds the box "What went wrong in this run?", at least 15 words, and a button that copies a link to the run. `prompt` words the question. |
| `project` | chapter 10's | `improve` and `report` modes, and the tests of `corridor-l`. Name only what differs from `src/lib/learn/project.ts`: `test`, `practice`, `atLeast` (45), `orMore` (8), `hints`. |
| `sample` | `true` | Offer the sample driver. |
| `gate` | none | See below. |
| `title`, `caption` | the corridor's name, or the test's | The name in the strip; a line under the stage. |

**A test** is `{ label, starts, way, seed, off, turn, varied }`, and only `label` is needed. Without `starts` it is one
run from the corridor's own start. `way` is `"anticlockwise"` (the default), `"clockwise"` or `"both"`, half each.
Start *i* is drawn from `seed + i` (2024 by default): a place along the corridor, up to `off` metres to either side of
the middle (0.06) and turned up to `turn` degrees (45). `varied: 5000` puts start *i* in the varied world 5000 + *i*;
with `way: "both"` give `seed` and `varied` a pair, one for each half. A run gets round when the rover goes once round
and back past its start, without a touch, within 40 s. Two tests with the same starts are the same test, whatever they
are called: a result from one step shows in the next.

| Gate | Passes when |
| --- | --- |
| `recorded` | The step's laps (or takeovers) are recorded, by hand or by the sample driver. |
| `trained` | The step's network has been trained, by pressing the button. |
| `tested` | Every test of the step has been run with every network of the step. |
| `watched` | The replayed run has played to its end. |
| `explained` | What went wrong in a failed run is saved. Passes by itself for a network that failed nowhere. |
| `reported` | A report that passes is handed in. |

**What it says.** The widget words its own results; the lesson does not have to.

- Under a drive: "1,157 examples from the sample driver's 3 laps." With a few touches: "2 touches: the second before
  each was left out." With more touches than laps, a warning: "You touched a wall 5 times. A network copies what it is
  shown, so this one may touch walls too. Drive again at half speed, or use the sample driving." From the third touch
  on it offers half speed while driving.
- Under takeovers: "7 takeovers by you, 120 examples of getting back to the middle." After long ones: "Some of them
  were long. Short ones teach recovering; long ones teach your driving over again." After none: "You never took the
  wheel, so there is nothing new to learn from."
- When a part is missing (a learner who skipped a step): "Nothing of yours is recorded here, so this is the sample
  driver's network", or "You have not recorded the takeovers, so those are the sample driver's."
- Under a test, for a network taught by the learner: "The sample driver's network gets round from 25.", where that
  differs. After three more laps: "With three laps it was 25.", and why, when it moved by more than four. After a
  single run that ended differently from the sample driver's, a sentence on why it may have.
- Under a test in varied worlds: "In the clean corridor the same network gets round from 16 of these 20."

**Things to know before writing around it.**

- **Quote the sample driver, not the learner.** Its numbers are the same for everyone and in every browser. A learner's
  own come out otherwise, and for some of them a prediction's answer does too. Which ones, and what the widget says
  then, is in [learning-labs.md](./learning-labs.md#other-drivers).
- **Inside a `<PredictPanel>` the next test waits for the guess**; driving and training do not. The first test to end
  answers the prediction, and `answer: "measured"` gets its count of starts got round (1 or 0 for a single run). Put no
  `gate` on the recorder there: the panel has its own. The exception is a recorder with two tests or two networks,
  where `gate="tested"` keeps the step closed until both have run.
- **A result that is already there does not answer a prediction.** If the same test was run before (the learner came
  back, or an earlier step ran it), a recorder inside a panel hides the old result until the guess is in and the test
  has run again. So do not run the same test in a step before its panel.
- **Everything is kept in this browser** and survives a reload: the examples, every network, every result, the words.
  Laps finished before a reload are kept too: "Carry on with lap 2". A network whose laps have been driven again since
  is out of date, and has to be trained again; the widget asks for that by itself. New first laps under a project that
  has been built on start the project again, and it asks first.
- **While a person drives laps the rover pulls a little**, now to one side and now to the other, and the learner corrects
  it without thinking. Those corrections are what makes the laps of a steady driver worth learning from. Nothing on the
  screen says so.
- **The arrow keys steer while the picture has the focus**, which a blue frame shows; it gets the focus when driving
  starts. When it loses it, the rover pauses, and the keys scroll the page again.
- **A report that passes is stored as a passed lab** under the recorder's `id`, like a code lab's. The course map
  counts finished lessons, so the project counts once its lesson is finished; put `gate="reported"` on the report.
- **The link to a run** opens at `/replay#drive=…` and carries the network, the start and the world, about 1,300 characters
  and nothing else. The run is driven again there, so nothing is uploaded.
- Laps are three, three and one, and cannot be set. Laps cannot be driven in varied worlds.

Try it at `/dev/teach`; `?preview=all` opens every step.

### Write a reward and search with it: `<RewardLab>`

Lesson 10.4's lab. The learner writes `reward(s)` in Python, a search tries 200 settings of a line follower on the test
loop and keeps the ones that score best, and the best of all drives the loop. The rounds are the show: twenty rovers at
once, the best five of each round standing out, and a chart that climbs. A global. The steps of 10.4, ready to paste,
with every number they give, are in [reward-lab.md](./reward-lab.md).

```mdx
<RewardLab
  id="rewards"
  starter={`
    def reward(s):
        return ___
  `}
  solution={`
    def reward(s):
        return s.progress
  `}
  hints={["What do you want the rover to do? Say it as a number that grows while it does it."]}
  blankChoices={[["s.on_line", "s.speed", "s.progress"]]}
  pass={{ laps: 2, maxLapTime: 13 }}
>
  Find a reward whose best run drives two laps, each under 13 s, without losing the tape.
</RewardLab>
```

**What `reward(s)` gets.** The search calls it for every 0.02 s of every run, and adds up what it returns. `s` has five
fields and nothing else; the editor offers them after `s.` and explains each one on hover.

| Field | What it is |
| --- | --- |
| `s.on_line` | True while the middle of the sensor bar is within 2 cm of the middle of the tape. Counts as 1 in a sum. |
| `s.speed` | How fast the rover goes, m/s, as measured. |
| `s.turn` | The turn rate the follower asks for, rad/s. Positive is left. |
| `s.progress` | Metres along the tape since the last call. Negative when the rover goes back. |
| `s.error` | What `line_error()` gives. |

| Prop | Default | What it does |
| --- | --- | --- |
| `id` | (required) | The lab's name. The program and the last search are kept in the browser under it, so give every lab its own. |
| `starter` | (required) | The program: `reward(s)` and nothing else. `___` is a blank. Indent it to match the MDX around it, as for a [code lab](./codelab.md#props). |
| `solution` | none | A program that passes. "Show solution" unlocks after three searches that do not pass. |
| `hints` | none | Up to three, from a nudge to nearly the answer. |
| `blankChoices` | none | On a phone, the choices for each blank, in order. Without them a blank is a field to type in. |
| `pass` | none | `{ laps, maxLapTime }`: what the best run has to do, without losing the tape for more than 0.5 s. Without it no search passes or fails. |
| `gate` | `true` with `pass`, otherwise `"ran"` | See below. |
| `hint` | see below | The line on the lesson bar while the gate is closed. |
| `prediction` | none | `{ about, otherwise }`, inside a `<PredictPanel>`. `about` lists the outcomes the panel's explanation is true for: `"stood"`, `"crawled"` (under 0.2 m/s, no whole lap), `"drove"`, `"lapped"`, `"wriggled"`, `"left"`. When a search ends another way the explanation stays hidden, the prediction stays open, and the lab says `otherwise` under its result. |
| `readOnly` | `false` | The program can be searched with, not changed. Nothing is saved but the search. |
| `searches` | the lesson | Labs with the same name share one list of searches. |
| `runTime` | 30 | Seconds of a run. |
| `search` | see [reward-lab.md](./reward-lab.md) | `{ seed, pop, keep, rounds, … }`. Leave it out: every number in the documents is for the usual search. |
| `scene` | `"test-loop"` | The only one there is. |
| `height`, `narrow`, `className` | 592 px, `false`, none | As for a code lab. |

| Gate | Passes when |
| --- | --- |
| `"ran"` | A search has been shown to its end, whatever it found. "Run the search to continue." |
| `true` | The best run of a search passes. "Find a reward that passes to continue." |
| `false` | Nothing is held. |

Both stay open after a reload. A search stopped half way opens neither. In a `<PredictPanel>` the panel's own gate counts
too: give it `gate="committed"`, so that the step needs a prediction and a search.

**What it says.** One sentence for what the best run did, true of any reward, and at most two remarks where the way the
reward is written explains the result.

| The best run | The sentence |
| --- | --- |
| passed | Passed: two laps, 10.2 s and 10.2 s. |
| went round | Drove two laps, 14.3 s and 14.3 s: score 1,435. |
| was slow | Crawled along the tape at 0.10 m/s: 3.1 m in 30 s, score 1,475. |
| stood | Stood still on the tape: speed 0.00 m/s, score 1,500. (moved a little: "Hardly moved: 0.46 m in 30 s, score 1,500.") |
| swung left and right | Wriggled along the tape at 0.17 m/s: 5.0 m in 30 s, score 10,269. (or "Wriggled on the spot, left and right: …") |
| lost the tape | Left the tape after 1.3 s: score −0.12. |

| When | The remark |
| --- | --- |
| A `return` stands below one that always runs | Line 5 never runs: the `return` on line 4 ends the function before it. |
| The reward has `s.progress` in it and an older `return` above | Your search stood still. The first `return` that runs ends the function: is the old one still above the new one? (a second time: "Your search stood still again.") |
| Every run scored the same | Every run scored the same, so the search had nothing to choose by. It kept the run that drove least. |
| The score falls as the rover gets along | A reward that falls as the rover goes along the tape makes standing still the best score. |
| It stood, with a score of 0 | No run scored more than 0, and standing still scores 0. Nothing in this reward pays for getting anywhere. |
| It left the tape and lost points | This reward takes points away for as long as a run goes on. A run is over soon after the rover leaves the tape, so leaving early lost the least. |
| It passed on speed alone | Speed works here because a run ends soon after the rover leaves the tape. In a world where it didn't, driving fast anywhere would pay. |

A program that cannot be searched with stops at the first call, with the line marked and the message in the Console tab.
These are the lab's own; the rest are the [code lab's](./codelab.md).

| Program | Message |
| --- | --- |
| no `return`, or none on one path | `reward(s)` returned None. It has to return a number every time: is a `return` missing on one path? It gave None whenever `s.on_line` was False. |
| `return 0,5` | `reward(s)` returned two values, because of the comma. It has to return a number every time: write its decimals after a point, and add two rewards with `+`. |
| `s.sped` | `s` has no field "sped". Its fields are on_line, speed, turn, progress and error. Did you mean 'speed'? |
| `return progress` | Python does not know the name 'progress'. It is one of the fields of `s`: write `s.progress`. |
| `line_error()` | Python does not know the name 'line_error'. In this lab it is already worked out: write `s.error`. |
| `s.speed()` | `s.speed` is a number, not a function: write it without the brackets. |
| `s.speed = 1` | `s.speed` cannot be changed: `s` is what happened in a run that is over. Read it, and return a number. |
| the function has another name | The search looks for a function called `reward`, and your program has none. Is it `rewards`? The name has to match. |
| `robot.drive(...)` | The search drives the rover in this lab. Your program only says what a moment of a run is worth, with `reward(s)`. |
| `while s.on_line:` | Your program was still running after 4 s, going round the loop on line 2. It repeats while `s.on_line`. `s` is one moment of a run that is over, so it never changes. To look at it once, write `if` in place of `while`. |
| a blank left empty | Fill in the blank on line 3 first. (in the status line) |

**Things to know before writing around it.**

- **The same program finds the same thing every time**, for every learner and in Chrome, Firefox and Safari. Quote the
  numbers as the lab shows them. How far that goes is in [reward-lab.md](./reward-lab.md#how-to-word-the-numbers).
- **One lab for one prediction.** A prediction is about one program. Give each step a lab of its own, with its own `id`,
  rather than one lab the learner edits from step to step; the list "Your searches" carries what they have in common.
- **A result that is already there does not answer a prediction.** After a reload the last search comes back with its
  chart and its sentence. In a `<PredictPanel>` it waits until the learner has predicted again, and then shows at once;
  its row in the list is hidden until then.
- **The list has six rows**, newest first: what the best run did, its score and the first line of the reward. Searching
  with the same program again replaces its row. A program cannot be brought back from a row.
- **A search takes about 15 s to watch.** The first round is on screen for 3 s, the others for half a second each, then
  the best run drives at 4 times the speed. The skip button goes on to the best run, and then to its result. **Stop** in
  the rounds ends the search with no result; during the best run's drive it goes to the result, because the search is
  over by then. With reduced motion the ten rounds are filled in at once, and the best run drives.
- **A round can be looked at again** by pressing its column in the chart, once the search is over. "Best run" goes back.
  On a phone that brings the picture to the front, and a program that cannot be searched with brings the code.
- **`print()` works**, but only the first ten lines are shown: a search calls `reward()` about 300,000 times.
- **On a phone the program is filled in or chosen, not typed**, as in a code lab, with "Edit here" and "Send me a link".
- **`pnpm test:lessons` searches with the solution** of every reward lab in a lesson, and it has to pass. A lab with no
  solution is searched with as it stands.
- Not built: another track, other settings than kp, kd and the speed, and a search on a real rover.

Try it at `/dev/reward-lab`; `?preview=all` opens every step.

### Tape tracks: `src/lib/sim/tracks.ts`

The loops of tape for the line-following lessons, with no React. A widget or a scene takes its world from here.

| | |
| --- | --- |
| `testLoop(direction?)` | Chapter 5's loop: a rounded rectangle 1.6 × 1.0 m with 0.3 m corners in a 2.0 × 1.4 m room, 4.69 m round, 4 cm tape. `"anticlockwise"` (the default) or `"clockwise"`. |
| `raceA()`, `raceB()` | The practice tracks of 5.8: 7.08 m, par 17.7 s; and 7.76 m with a bay of 25 cm curves, par 20.4 s. |
| `stationLoop()`, `STRIPE` | The test loop with four stripes across the tape, at the start line and every quarter of a lap after it (`track.stripes` holds their distances). A stripe is 2 cm wide and 12 cm long, so all four line sensors go dark over one. |
| `boxOnLine()` | The test loop with a box across the top straight, and goals `east` and `west` on its faces. A line follower drives into it at about 5.5 s and stays pressed there. |
| `trackWorld(seed)` | A new closed track from a seed: 5 to 8 m, curves no tighter than 25 cm, turns both ways, in a room of at most 2.8 × 2.2 m, starting on its longest straight in a direction the seed picks, with its par. `TRACK_SEEDS` lists seeds that are checked. |
| `makeTrack({ name, start, pieces, room })` | Your own track from pieces: `{ straight: 0.8 }`, `{ left: 0.3 }`, `{ right: 0.25, angle: 60 }`. It throws if the pieces do not come back to the start. |
| `LapTimer` | Counts laps: a lap counts on crossing the start line forwards after going round the far half. `update(t, pose)` every step; `laps` holds each lap's time. |
| `barOffset(world, pose)`, `OFF_TAPE` | How far the middle of the sensor bar is from the tape's centre line, and the 6 cm beyond which it has left the tape. |
| `followTrack(track, { kp, kd, speed }, options)` | Drives a track with the course's line follower and returns the lap times, whether it left the tape, and a path to replay. |
| `CARGO` | The cargo rover's parameters. Spread into a rover's `params`; the glyph then draws the crate. |
| `parOf(track)` | The reference follower's (kp 3, kd 0.4, cargo rover) first lap plus 5%. |

Lap times these give, which chapter 5 quotes (`pnpm test:tracks`): on the test loop the empty rover laps in
18.7 to 18.9 s at 0.25 m/s with any P gain from 1 to 12; at 0.5 m/s a gain of 1 leaves the tape on the first
curve and 3 laps in 10.3 s. The cargo rover at 0.5 m/s: P 3 laps in 13.5 then 14.3 s, P 2 leaves on the third
curve, and kp 3 with kd 0.4 laps in 11.7 then 11.4 s, either way round.


### Your own rover widget: `useRoverSim`, `RoverRoom`, `DrivePad`

When the lesson needs a rule or a gate the shared widgets do not have, write a small client component.
`@/components/robot` does the plumbing, so the widget is only the rule and what counts as done.

```tsx
"use client";

import { useEffect } from "react";
import { useGate } from "@/components/lesson";
import { DrivePad, RoverRoom, roverScene, useDriveInput, useOnScreen, useRoverSim } from "@/components/robot";
import { Stage } from "@/components/stage";

const SCENE = roverScene("first-room");     // a module constant: a new object would restart the run

export function FirstRoom() {
  const drive = useDriveInput();            // what the learner's hands are asking for
  const gate = useGate({ hint: "Drive the rover onto the pad." });
  const [frame, onScreen] = useOnScreen();  // stop time while the stage is scrolled away
  const sim = useRoverSim({
    world: SCENE.world,
    params: SCENE.rover,
    running: onScreen,
    controller: (robot) => {                // the rover's program: runs before every step
      const c = drive.wheels();
      robot.setWheels(c.left, c.right);
    },
  });
  const reached = sim.rover.reached.has("pad");
  useEffect(() => { if (reached) gate.pass(); }, [reached, gate]);

  return (
    <div ref={frame}>
      <Stage
        title={SCENE.title}
        status={reached ? { tone: "green", text: "On the pad" } : null}
        onReset={sim.reset}
        controls={<DrivePad input={drive} />}
        controlColumns={1}
      >
        <RoverRoom sim={sim} label="A rover in a room with a crate in the way and a round pad to reach." />
      </Stage>
    </div>
  );
}
```

- **`useRoverSim({ world, controller, params, noise, seed, running, speed, onStep, record })`** returns
  `{ rover, world, trail, frames, reset, epoch }`. Time advances in fixed steps of 0.01 s (`SIM_DT`), the same
  step the code lab uses, so a rule here and the same rule in Python give the same numbers on every device.
  `controller(robot, t, dt)` runs before each step; `onStep(robot)` after it (count hits, end a run). `running:
  false` freezes time. `record` keeps 20 frames a second in `frames` for plots and replays. `reset()` puts a fresh
  rover at the start; `epoch` counts resets so you can clear your own state with it.
- A component that calls `useRoverSim` and renders its own `<Stage>` must pause itself off screen with
  `useOnScreen()` as above: the stage's own pause only reaches hooks called by components *inside* it.
- A rule that runs at its own rate (the autopilot "checks 20 times a second") is a `createBehaviour(behaviour,
  loopRate)` from `@/lib/sim`: call its `step(robot, t)` from `controller`. Write your own the same way: keep the
  time of the next check and return early until then, so the last command stays in force between checks.
- **`<RoverRoom sim label>`** draws the room, the trail and the rover in the course's illustration style. `beam`
  draws the distance sensor's cone, `lineSensors` the sensor dots, `blind` hides everything but the rover, `view`
  zooms, `children` draw under the rover and `overlay` above it (both in metres, with the shape primitives below).
  A pad turns green with a tick once the rover has been on it; pass `markReached={false}` when getting to the pad
  is not the task (a rover wandering by itself), so crossing one does not look like a result. `<DriveRoom>` does
  this for you: a rover that drives itself only ticks a pad when the gate names that pad.
- **`useDriveInput({ forward, spin })`** and **`<DrivePad input>`**: a round stick the learner drags on a phone,
  with the arrow keys or W A S D doing the same on a laptop. Forward is 0.6 of full speed and a turn on the spot
  is 0.5 on each wheel unless you say otherwise; forward and a turn together make an arc. The keys are live only
  while the pad is on screen and its step is the one the learner is on.
- For a predict-then-run stage, pass `running: prediction.phase !== "predict"` and reset on `prediction.run`
  (see `<PredictPanel>` above). `src/components/robot/drive-room.tsx` is the worked example, live at `/dev/robot`.

### `Stage`: the frame

`<Stage>` is the card every interactive sits in: a viewport, then readouts, then controls.

| Prop | Meaning |
| --- | --- |
| `children` | The viewport: a `<World>` or a `<Plot>`. |
| `aspect`, `aspectMobile` | Width / height of the viewport. Default 16 / 10. |
| `controls` | Sliders, switches, buttons under the viewport. `controlColumns` (1, 2, 3) sets the grid. |
| `readouts` | A `<Readouts>` strip of `<Readout label value unit tone code />`. `tone` puts a dot of that colour beside the label, to tie the number to something in the picture: `accent`, `cyan`, `orange`, `violet`, `green`, `red`, `yellow`, `blue`, `ink`. `code` prints the call that reads the value in a program (`"robot.range()"`) under the label. |
| `title` | A short name in the strip above the viewport. Give every stage one. |
| `status` | What has just happened, as a pill in the strip: `{ tone: "green", text: "On the pad" }`, `{ tone: "red", text: "Contact" }`, or `null`. Tones: `green`, `red`, `accent`, `ink`. |
| `onReset` | Adds the "Start again" button to the strip. Give every simulation one. |
| `toolbar` | Extra buttons in the strip, left of reset. |
| `caption` | One line under the stage. |
| `backdrop` | `"panel"` makes the viewport a dark instrument panel (with `aspect="auto"` for a grid of readings). `"plain"` leaves it the colour of the card, for a chart that is not a picture of a place. |

Nothing sits on top of the picture: state goes in `status`, not in a badge over the scene. The look of the scenes
themselves (mat, rim, boxes, the rover) is described in `design-system.md` under "Illustration: the practice arena".

Controls from `@/components/ui`: `Slider` (`label`, `value`, `onChange`, `min`, `max`, `step`, `unit`, `decimals`,
`format`, `tone`, `origin`), `Segmented` (`value`, `onChange`, `options: {value, label}[]`, `aria-label`) for modes,
`Switch` (`checked`, `onChange`, `label`), `Button` (`variant`: primary, secondary, ghost, ink, danger; `size`: sm,
md, lg). Sliders that drive something coloured on the stage take the same `tone`.

### `World`: a drawing in metres

`<World view={{ x: [-1.6, 1.6], y: [-1, 1] }}>` is an SVG whose coordinates are metres, with **y pointing up** and
angles in **radians, counter-clockwise from the x axis**. It fits the view to the viewport and keeps the aspect
ratio, so a circle stays a circle.

Props: `view`, `grid` (spacing in metres, or `false`), `axes`, `scaleBar`, `padding` (pixels kept clear round the
view: one number, or `{ top, right, bottom, left }` to leave room for labels along one edge), `cursor`, `label`
(describe the picture for screen readers; always set it), and `onPointer(point, phase)` for clicks and drags on
the background (`phase` is `"down" | "move" | "up" | "hover" | "leave"`, `point` is in metres).

Children are shapes, all positioned in metres with sizes of strokes and text in pixels:

| Shape | Props |
| --- | --- |
| `Line` | `a`, `b`, `tone`, `width`, `dashed` |
| `Path` | `points`, `closed`, `fill`, `tone`, `width`, `dashed` |
| `Trail` | `points`: a fading path behind a moving thing |
| `Dot` | `at`, `r` (px), `tone`, `ring` |
| `Disc` | `at`, `radius` (m), `fill` (`"soft"` or a tone), `dashed` |
| `Box` | `center`, `w`, `h`, `angle`, `fill`, `radius` |
| `Arrow` | `from`, `to`, `tone`, `label` |
| `Label` | `at`, `dx`, `dy` (px), children |
| `AngleArc` | `at`, `from`, `to` (rad), `radius` (px), `label` |
| `Dimension` | `a`, `b`, `label`, `offset`: an engineering dimension line |
| `Frame` | `pose`, `size`, `label`: a red x / green y coordinate frame |
| `Ray` | `from`, `angle`, `length`, `hit`: a sensor beam |
| `Handle` | `at`, `onDrag(point)`, `label` (required), `tone`, `shape`, `hint`: a draggable point. You own its position: clamp or snap inside `onDrag`. Works with touch and arrow keys. |

Glyphs: `RoverGlyph` (`pose`, `wheelSpeeds`, `ghost`, `tone`, `lineSensors`, `bumper`), `ArmGlyph` (`points` from
`forwardKinematics()`, `ghost`, `gripper`, `jointTones`, `mount={false}` and `shadow` for an arm seen from above on a mat), and `WorldScene` (`world`, `reached`, `noBounds`), which
draws a simulation world's walls, obstacles, tape and goals.

For thousands of points (particles, occupancy grids, point clouds) put a
`<CanvasLayer draw={(ctx, world, tokens) => ...} />` inside the `World` instead of SVG shapes. Draw in CSS pixels,
convert with `world.x()`, `world.y()`, `world.s()`, and take colours from `tokens` (for example `tokens.cyan`).
Inside a custom SVG shape, `useWorld()` gives the same `x()`, `y()`, `s()` and `p()`.

Tones are the colour names every shape, slider and readout accepts: `ink`, `ink-2`, `ink-3`, `ink-4`, `accent`,
`red`, `green`, `blue`, `violet`, `cyan`, `orange`, `yellow`, `pink`. They carry meaning across the whole course
(see "Colour" in the design system): **accent blue is the robot and whatever the learner controls, ink is ground
truth and the world, violet is the robot's estimate or prediction, cyan is a sensor reading, orange is a command or
control effort, green is a goal or success, red is an error or collision.** Red and green also mark the x and y
axes of a coordinate frame. Keep to that so colours mean the same thing in every lesson.

### `Plot`: a live chart

```tsx
const buffer = useConst(() => new SeriesBuffer(900));
// in useFrame:  buffer.push(t, value)
<Plot
  series={[{ id: "speed", label: "Speed", tone: "blue", points: buffer.points }]}
  x={{ window: 8 }}            // scroll, showing the last 8 seconds
  y={[0, 1.2]}                 // or "auto"
  lines={[{ y: 1, label: "Setpoint", dashed: true }]}
  yLabel="m/s"
  label="Wheel speed over time, rising to the setpoint."
/>
```

`series[].stepped` draws a staircase (right for commands). `bands` shade a tolerance. `cursor` marks a time.
A `Plot` can be the child of a `Stage`, or sit beside a `World` in one.

### Animation loop

- `useFrame((dt, t) => { ... }, active)` runs once per frame with `dt` in seconds (capped at 50 ms). It pauses when
  the stage is off screen or the tab is hidden, so never use `setInterval` or your own `requestAnimationFrame`.
- `useConst(() => new Thing())` creates the simulation object once.
- `useRedraw()` returns a function that re-renders; call it at the end of each frame.
- `useReducedMotion()` is true when the learner asked for less motion. Physics still runs (it is content);
  drop decorative movement, auto-play and camera moves.

### Gating a step

```tsx
const gate = useGate({ hint: "Get the error under 2 cm to continue." });
useEffect(() => { if (done) gate.pass(); }, [done, gate]);
```

While a gate is closed the lesson bar shows the hint and "Continue" is disabled (a "Skip" link is always there, so
nobody is ever stuck). Gate on evidence of understanding, such as reaching a goal or finding a setting, not on
"moved the slider". A step with a question (`<Quiz>`, `<NumericAnswer>`, `<Order>`, `<Sort>`, `<PredictPanel>`) is already gated; do not add a second gate to it.
Outside a lesson `useGate` is harmless, so widgets also work on other pages.

### Widget rules

- Start the file with `"use client"`. Export a named component. No default exports.
- **Colour only through tokens**: tone props, `var(--accent)`, classes such as `text-ink-2`, `bg-sunken`,
  `border-line`. Never a hex value, never `rgb()`, never stock Tailwind palette classes (they do not exist here).
- Works at 390 px wide and with touch. Drag targets are `Handle`s; nothing depends on hover.
- Works in light and dark. If you only use tokens and the stage kit, it will.
- Deterministic: use `createRng(seed)` from `@/lib/sim` for noise, never `Math.random()`, so a reset replays the same.
- Readout values go through `fmt(value, decimals)` so their width stays steady.
- Keep per-frame work light: mutate simulation objects, then `redraw()`. Do not put per-frame values in `useState`.
- Keep a widget under about 250 lines. If it is growing past that, the step is trying to teach too much.
- A `Stage` is a `not-prose` subtree: the lesson's text styles (paragraph spacing, list bullets, table rules, the
  grey chip behind `code`) stop at its edge. Style any `p`, `ul`, `table` or `code` inside your widget yourself.
  A widget that is not a `Stage` gets the same by putting `not-prose` on its outer element.

## 6. The simulation core (`@/lib/sim`, `@/lib/math/vec`)

Pure TypeScript with no React. Read the source for details; every export has a comment.
`docs/authoring/sim-reference.md` (when present) documents the larger pieces with examples: signal filters,
motor and servo models, ultrasonic, lidar and light sensors, grid maps and path search, odometry and
particle filters, state machines, and headless runs of many robots at once. Check it before writing an
algorithm yourself.

**The reference rover** (`DEFAULT_ROVER`): wheel spacing 0.14 m, wheel radius 0.033 m, body radius 0.09 m, top wheel
speed 0.5 m/s, 360 encoder counts per revolution, front distance sensor reaching 2 m, four line sensors. Use these
numbers in questions.

| Thing | What it gives you |
| --- | --- |
| `Rover(world, params?, noise?, seed?)` | The robot in a world. Command with `setWheels(l, r)` (fractions −1..1) or `setTwist(v, w)` (m/s, rad/s); advance with `step(dt)`. Sense with `range()`, `scan(count, maxRange)`, `line()`, `encoders()`, `heading()`. State: `pose`, `left`, `right`, `bumper`, `collisions`, `odometer`, `time`, `reached` (ids of goals touched). |
| `RoverNoise` | `{ range, wheelSlip, wheelBias, gyro, gyroDrift, line }`: all zero by default. Turn them up to show why the simple version fails. |
| `REALISTIC` | Three ready-made rovers with the faults of a real one, each `{ name, seed, noise }`: a wheel mismatch of 0.6%, −0.3% and 0.9%, with 2% wheel slip, a gyro that drifts 0.0003 rad/s and gyro noise of 0.001 rad/s. Chapter 7 uses them wherever it says "a realistic rover". |
| `World` data | `{ bounds: room(w, h), obstacles, tapes?, goals?, start }`. Obstacles: `{kind: "rect", x, y, w, h, angle?}` (x, y is the centre), `{kind: "circle", x, y, r}`, `{kind: "wall", a, b}`. Tape: `{points, width, closed?}`. Goal: `{id, x, y, r, label?}`. |
| World queries | `compileWorld(world)`, then `raycast(cw, origin, angle, maxRange)`, `discCollides(cw, p, radius)`, `clearance(cw, p)`; `reflectanceAt(world, p)`, `distanceToTape(world, p)`, `insideGoal(goal, p)`. |
| Differential drive | `wheelsToTwist`, `twistToWheels`, `stepDiffDrive`, `stepUnicycle`, `turningCentre`, `robotToWorld`, `worldToRobot`, `pose()`. |
| Planar arm | `forwardKinematics(q, lengths, base)`, `tipOf`, `inverseKinematics2(target, l1, l2, elbow)`, `jacobian`, `ikStep`, `solveIk`, `manipulability`, `clampJoints`. |
| Control | `Pid(gains, options)` with `update(setpoint, measurement, dt)` and `last` (the P, I and D terms); `Motor(params)` with `step(input, dt)`; `MassSpring(params)`; `stepMetrics(samples, setpoint)` for rise time, overshoot and settling time. |
| Random | `createRng(seed)` gives `next()`, `range(min, max)`, `gauss(sigma)`. |
| Vectors | `vec`, `add`, `sub`, `scale`, `len`, `dist`, `norm`, `rot`, `fromAngle`, `angleOf`, `mix`, `clamp`, `lerp`, `remap`, `wrapAngle`, `angleDiff`, `deg`, `rad`, `fmt`, `TAU`. |

If a lesson needs simulation behaviour that is missing (a new sensor, a grid planner, a particle filter), write it
as a plain TypeScript file in your lesson folder, with no React in it, and name it in your report so it can be
moved into the shared core if other lessons need it.

## 6b. The optional real-robot part

Lessons marked "hardware" in the outline end with something to try on a real robot. It is always an extra: the
lesson must be complete, and its last step finishable, without one. Most learners have no robot.

Put the hardware part in its own `<Callout tone="hardware">` or its own step near the end, after the simulator
work, and use these built-in components (no import needed). They all read one shared connection, so any number can
be on a page, and they stay quiet (one line and a small connect button) while nothing is connected:

| Component | What it shows |
| --- | --- |
| `<ConnectButton />` | Connect, see what is connected, disconnect. Offers a virtual rover for people with no robot. |
| `<LiveRange seconds={8} title="Distance ahead" />` | The real distance sensor as a live trace. |
| `<LiveLine />` | The real line sensors as bars. |
| `<LiveEncoders />` | Encoder counts and the distance each wheel has rolled. |
| `<DevicePanel />` | Drive by hand with a jog pad, live sensors, and Stop. Use it when the learner must move the real robot. |
| `<UnsupportedNotice />` | Says what to use instead in browsers that cannot reach a USB robot (Safari, Firefox, phones). |

Rules for hardware parts:

- Never gate a step on something only a real robot can do.
- Say what to put on the floor, how much room it needs, and what the learner should see, with real numbers
  ("it should stop between 15 and 25 cm from the wall").
- Say what will differ from the simulator and why. That difference is the point of having the robot.
- Wheels off the ground for the first run of any new program. Say so.
- Setup, wiring, flashing and troubleshooting live on `/hardware`. Link to it; do not repeat it.

## 7. Images and other media

Good pictures make the course feel real: a photograph of the actual mechanism, a cutaway, a diagram that shows
what words cannot. Use them where they teach, not as decoration. A lesson usually wants one to three.

- **Finding them.** `docs/research/image-and-media-leads.md` lists good sources by topic. Wikimedia Commons, NASA
  and JPL, manufacturer press kits, university course pages and open-access papers are all fine. Prefer real
  photographs of real robots and parts, and clear technical diagrams. Licence and credit are not a concern for now,
  but record the source URL in `credit` so it can be sorted out later.
- **Saving them.** Download into `public/media/<chapter>/<lesson>/` with a descriptive file name
  (`encoder-disc-closeup.webp`, not `image1.jpg`). Never hot-link: a lesson must not depend on someone else's server.
- **Checking them.** Open every downloaded image (the Read tool shows images) and confirm it is what you think it
  is, is sharp, and has no watermark. A wrong or blurry image is worse than none.
- **Size.** Resize to at most 1600 px on the long side and convert photographs to WebP:
  `sips -Z 1600 in.jpg --out tmp.jpg && cwebp -q 82 tmp.jpg -o out.webp`. Aim for under about 250 KB. Keep line
  art as SVG or PNG. Get the pixel size for `width`/`height` with `sips -g pixelWidth -g pixelHeight out.webp`.
  `ffmpeg` is available for trimming a clip (`-an` to drop audio, H.264 MP4, under about 3 MB for a loop).
- **Diagrams you draw yourself** are often better than a found image, and match the course. Build them as a small
  static `World` with shapes and labels (it then follows the theme and stays sharp), or as an SVG that uses
  `currentColor` and the CSS variables.
- **Dark mode.** A diagram with a white or transparent background needs `plate` on its `<Figure>`.

## 8. Voice

Write the way a good lab instructor talks to one student. The Linux course has a page of its own about this,
[linux-language.md](linux-language.md), and its rules about clear, complete sentences hold everywhere.

- Second person, present tense, short sentences. "Drag the target. The arm follows."
- Plain words first; the technical term arrives after the learner has seen the thing it names.
- Concrete before abstract: a specific robot and a specific number before the general rule.
- No hype, no exclamation marks, no "simply", "just", "obviously" or "as we all know".
- No em dashes. Use a comma, a colon, or two sentences.
- Headings are sentence case and say what the step is about ("Why the estimate drifts"), not "Introduction".
- Units always, with a space: 0.3 m/s, 90°, 12 V.
- Feedback on wrong answers explains the misconception. It never says only "Incorrect".
- British or American spelling is fine, but stay consistent within a lesson.

## 9. Checking your work

Do all of these before you report a lesson as done.

1. **Content check.** `node scripts/check-content.mjs <chapter>/<lesson>` must show no errors, and you should have
   a reason for any warning you leave.
   A lesson with code labs also has `pnpm test:lessons <chapter>/<lesson>`: it runs every lab's solution, the
   ordering puzzles and the clips as the lesson file has them, in a few seconds, and must pass.
2. **Types and lint.** `pnpm exec tsc --noEmit --incremental false 2>&1 | grep "content/<chapter>/"` must print
   nothing, and `pnpm exec eslint content/<chapter>/<lesson>` must be clean. The lint rules include React's
   compiler rules: do not read a ref while rendering, and do not assign to something a hook returned (give the
   object a method that does the change, as `loop-room.tsx` in lesson 1.1 does).
3. **Look at it.** A dev server is already running on port 3210. Do not start another, and do not run
   `next build`. First take the four standard looks (laptop and phone, light and dark, every step visible):

   ```sh
   node scripts/lesson-shots.mjs /learn/<chapter>/<lesson> /path/to/folder
   ```

   It reports page errors, pictures that did not load and sideways overflow, and saves the page in readable
   pieces plus each stage by itself. Open the pictures: all four looks, not only the laptop one. For a single
   shot or a click-through, use `shot.mjs`:

   ```sh
   # the whole lesson on one page, every step visible, no gating
   node scripts/shot.mjs "/learn/<chapter>/<lesson>?preview=all" /path/to/out.png --full
   node scripts/shot.mjs "/learn/<chapter>/<lesson>?preview=all" /path/to/out-dark.png --full --dark
   node scripts/shot.mjs "/learn/<chapter>/<lesson>?preview=all" /path/to/out-mobile.png --full --mobile
   ```

   The script prints any page errors and exits non-zero if there are some. Fix every one. Then read the
   screenshots as a learner would: is anything cramped, clipped, overlapping, off the edge on the phone shot,
   unreadable in dark? Are labels on top of each other in a stage? Does each interactive start in a state that
   invites the first move?
4. **Play it through.** Step through as a learner to prove gates and answers work:

   ```sh
   node scripts/shot.mjs /learn/<chapter>/<lesson> /path/to/flow.png \
     --click="button:Continue" --click="option:Four times" --click="button:Check answer" \
     --click="button:Continue" --click="fill:0.3" --click="button:Check answer"
   ```

   Click targets: `button:<exact name>`, `option:<text in a quiz option>`, `fill:<text>` (types into the last empty
   text field), `key:<Key>`, plain text, or a CSS selector. `--eval="js"` runs a snippet in the page, `--wait=ms`
   waits before the capture, and `--motion` lets animation run (for anything that moves on its own). For a goal you
   cannot reach by clicking, check the gate logic by reading it, and use "Skip" to get past the step.
5. **Check the numbers.** Every answer, every value in the prose and every formula must agree with the simulation
   on the page. Work each numeric answer out twice.

Save screenshots outside the project (a temp folder), not in the repository.

## 10. What you may and may not touch

You own your chapter's folders: `content/<chapter>/**` and `public/media/<chapter>/**`. Several people write
lessons at the same time, so everything else is shared and read-only for you:

- Do not edit `content/course.ts`, `content/linux-course.ts`, `src/**`, `docs/**`, `scripts/**`, `package.json` or another chapter's folders.
- Do not add dependencies. Everything listed in `package.json` is available (`motion`, `lucide-react` icons,
  `radix-ui`, `three` with `@react-three/fiber` and `@react-three/drei`).
- If the shared kit has a bug or is missing something you need, work around it inside your lesson folder if you
  can, and describe it in your final report either way. If a title, summary or minutes value in the outline is
  wrong for the lesson you wrote, say so in the report.

Your final report should list: the lessons written, anything from the plan you changed and why, media you added
with sources, anything missing (a video not yet rendered, an API gap), and any warning from the content check you
chose to leave.
