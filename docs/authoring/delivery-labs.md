# Chapter 11's deliveries, written out

Every lab, batch, record and clip of lessons 11.1, "One run proves nothing", and 11.2, "Project: fetch and deliver", as MDX that can be pasted into the lesson, with the prediction that goes round it, what this simulator really does, and what the lesson's text has to say differently from the plan because of it. How each piece works in general is in [codelab.md](./codelab.md#the-rover-with-an-arm-what-chapter-11-adds) (the rover with an arm, `buildings` projects, the report) and [lesson-authoring.md](./lesson-authoring.md#what-the-runs-add-up-to-report) (`BatchRunner`'s `report`).

- **The numbers** are what this simulator gives for the programs written out here. "The plan" is `docs/curriculum/chapters/11-fetch-and-deliver.md`, whose numbers for this chapter were targets nobody had measured. Where the two differ, quote the column "What happens here".
- **Held by a test.** `scripts/test-delivery.mjs` (`pnpm test:delivery`, about 40 s) runs every program on this page through the lab's own Python in all 136 buildings and holds every number below. It also reads the MDX out of this page and compares it with `src/app/dev/delivery/labs.ts`: change one and the test asks for the same change in the other. `pnpm test:lessons` runs this page's labs and clips too. In the browser, `pnpm test:codelab --only=ch11` presses Run all, a cause, New buildings and a reload.
- **`/dev/delivery`** shows the steps in order, with their predictions. `?preview=all` opens every step. Its lab ids have "dev-" in front and leave a learner's own programs alone.
- **After a change** to the building generator, the rover, the arm or a program: `node --import ./scripts/ts-hooks.mjs scripts/study-buildings.mjs --pool` chooses the buildings again, and the same command without `--pool` prints the counts this page quotes.

## The numbers in one table

| | The plan's target | What happens here |
| --- | --- | --- |
| Practice flat, `first-delivery` | delivered at 45 s | delivered at 25.8 s, done at 26.9 s |
| Practice flat, `first-delivery-face` | delivers | the same 25.8 s and 26.9 s: both routes come in along the docks, so there is nothing to turn |
| Practice flat, 11.2's reference | docked 16 s, picked 21 s, at the table 31 s, delivered 36 s | docked 14.4 s, drives on 19.3 s, at the table 26.3 s, delivered 27.1 s, done 28.1 s |
| `first-delivery`, the lesson's twenty | about 12 of 20 | **11 of 20**: 55%, give or take 11 points |
| Its causes | not docked 4, finger 3, door frame 1 | **not docked 5, finger on the package 3, bookshelf 1** |
| `first-delivery-face`, the same twenty | about 16 of 20 | **16 of 20**: 80%, give or take 9 points. The five not docked are won back and none is lost |
| What it still fails of | other reasons | finger on the package 3, bookshelf 1 |
| `first-delivery`, the whole pool | – | 76 of 136 (56%): not docked 35, finger 17, bookshelf 8 |
| `first-delivery-face`, the whole pool | – | 111 of 136 (82%): finger 18, bookshelf 7 |
| 11.2 with the gaps filled | about 17 of 20 | 127 of 136 (93%), 19 of the lesson's twenty: bookshelf 9 |
| 11.2's reference | every building, in 30 to 60 s | 136 of 136, in 20 to 44 s, half of them by 30 s |
| To pass | 14 of 20 | **16 of 20** |

## What the lessons have to say differently from the plan

- **The rover is refused at the table, not at the shelf.** In every one of the 35 buildings lost to "not docked" the rover reached the shelf along its front, facing the right way, picked the package up and carried it to the table, where the route came in from the side. So the last change of state is `to table` to `place`, and the package is in the fingers when the program stops.
- **It is a quarter turn off, not 20°.** 88° in the building the lesson records. That is easier to see from above, and it makes "facing the wrong way" the plain name for it.
- **The third cause is the bookshelf, not a door frame.** `go_to` drives while it turns. When the way on from the shelf is behind the rover it swings wide as it sets off, and its side brushes the shelf it has just picked from. No door frame is touched in any building of the pool: the planner's 10 cm of margin keeps the follower clear.
- **55%, not 60%,** in 11.1's text: "11 of 20 is a success rate of 55%. Another 20 buildings could well give 9 or 13." The rule: √(0.55 × 0.45 ÷ 20) = 0.11. The recap's "12 of 20 is 60% give or take 11 points" is still true as arithmetic; "11 of 20 is 55%" is what the learner saw.
- **16 of 20 to pass,** wherever the plan has 14. At 14 a program that never turns to the dock would pass 13 draws in 100; at 16, 1.5 in 100. The program with the gaps filled passes at 16 in 99.6 draws of 100.
- **11.2's first question** has a delivery that "passes 15 of 20". With 16 to pass it does not. Use 17 and 18: "Your delivery passes 17 of 20 buildings. A friend's passes 18 of 20 on a different draw." The wobble is then √(0.85 × 0.15 ÷ 20) = 0.08, 8 points, and the third answer's feedback is "Both passing says both reached 16."
- **120 s, not 300 s,** for a delivery. The slowest building takes the reference 44 s, and a run that is stuck then costs the learner two minutes of simulated time instead of five.
- **The rest of the plan's text holds**: chapter 9's numbers at a station (a pick of 3.7 s, 0.42 N·m, the shoulder giving way at 0.30 m), 6.4's five steps, the wheels locked while the arm is out.

## Lesson 11.1's labs

**Step 1: it delivered.** Read, not written, and lent to the batches below. `courseToolbox` runs it with the course's own `go_to`, `pick` and `place` for everybody, so that the counts the lesson quotes are the ones on the learner's screen, whatever is in their toolbox.

```mdx
<CodeLab
  id="first-delivery"
  kind="rover"
  rover="arm"
  scene="delivery-practice"
  toolbox={["go_to", "pick", "place"]}
  courseToolbox
  readOnly
  gate={false}
  maxTime={120}
  recorder={["state", "wheels", "bumper", "est"]}
  checks={[
    { type: "expr", python: "sim.delivered", label: "The package is on the table", pass: "Delivered at {sim.delivered_at:.1f} s.", fail: "The package isn't on the table." },
    { type: "no-collisions" },
  ]}
  starter={`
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
  `}
/>
```

It plans, drives to the shelf and docks at 14.4 s; the arm comes down, picks the package and rises; at 18.1 s it drives on, reaches the table at 24.8 s, swings out and lets go. The check says "Delivered at 25.8 s." and the program prints "Done at 26.9 s". Above, the rover is in the room with its route; beside it, or under it on a phone, the same moment from the side: the arm, and the station when the rover is at one.

**Step 2: twenty buildings it has never seen.** The rate and the tiles, without the causes, which are step 5's (`report="rate"`).

```mdx
<PredictPanel
  gate="committed"
  question="In how many of 20 new buildings will it deliver?"
  guess={{ label: "Buildings", min: 0, max: 20, step: 1, unit: "of 20", answer: "measured", tolerance: 2 }}
  explain="It delivered in the practice flat, and in 11 of twenty others. One run shows that the robot can do something. Only many runs say how often it does."
>
  <BatchRunner
    layout="tiles"
    program={{ lab: "first-delivery" }}
    variants={[76, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96].map((seed) => ({ label: `Building ${seed}`, scene: `building-${seed}`, seed }))}
    report="rate"
    gate="ran"
  />
</PredictPanel>
```

11 of 20 delivered: 55%, give or take 11 points. The twenty are the same for every learner. Each tile carries its building's number, and pressing one plays its run in the picture above.

**Step 5: failures, sorted.** The same twenty, now with the causes. The batch runs again when pressed (it takes a second) and gives the same result.

```mdx
<BatchRunner
  layout="tiles"
  program={{ lab: "first-delivery" }}
  variants={[76, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96].map((seed) => ({ label: `Building ${seed}`, scene: `building-${seed}`, seed }))}
  report
  gate="ran"
/>
```

| Cause, as the report names it | Runs | Buildings | What happens |
| --- | --- | --- | --- |
| Not docked: facing the wrong way | 5 | 76, 84, 88, 89, 90 | It stops on the table's dock spot, 88° to 175° from the dock's heading, with the package in its fingers. The arm refuses and the program stops. |
| A finger landed on the package | 3 | 80, 82, 95 | It parked 1 to 2 cm nearer the shelf than the dock spot. The package was 0.193 to 0.201 m across, not 0.21, and the finger came down on it. |
| The rover touched the bookshelf | 1 | 93 | It set off from the shelf with the way on behind it, and swung into the shelf. |

A run counts under the first thing that went wrong in it. In Buildings 82 and 95 the rover is refused at the table as well. `face` mends that, and the finger remains.

**Step 6: one failure, five steps.** Building 76, the first of the commonest cause: the recorder, then the clip.

```mdx
<FlightRecorder
  source={{
    clip: {
      scene: "building-76",
      code: `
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
      `,
      seed: 76,
      duration: 120,
    },
  }}
  lanes={["state", "wheels", "est"]}
  marks={[
    { t: 14.4, label: "It leaves the shelf with the package: `to table`." },
    { t: 20.65, label: "The last change of state, to `place`. The arm refuses, and the program stops." },
  ]}
/>
```

```mdx
<ClipQuiz
  id="many-rooms-refused"
  replay={{
    scene: "building-76",
    code: `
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
    `,
    seed: 76,
    duration: 120,
  }}
  lanes={["state", "wheels", "est"]}
  speed={4}
  question="Why did the arm refuse?"
  options={[
    { label: "The rover stopped on the dock spot facing the wrong way, and nothing turned it to the dock's heading", correct: true, feedback: "`go_to` stops as soon as the spot is near enough, whichever way it came in. The dock asks for a heading too, and no line of the program does.", lesson: "follow-the-plan" },
    { label: "The table was out of reach", feedback: "The rover stood 3 cm from the dock spot, and the arm needs 5 cm or less. It never got as far as trying.", lesson: "awkward-poses" },
    { label: "The estimate was wrong", feedback: "The estimate was never more than about 1 cm from the truth. Look at which way the rover points.", lesson: "drift-and-landmarks" },
  ]}
  cause={{ t: 20.65, label: "Stopped on the dock spot, 88° from the dock's heading." }}
/>
```

For the text of the five steps, as this run has them: the symptom is at 20.7 s, where the program stops with "The arm can only reach a station when the rover is docked at it. The rover is on the table's dock, but turned 88° from the dock's heading." The last change of state is `to table` to `place`, at that same moment. Every lane there: the wheels have stopped, the estimate is 3 cm from the dock spot and within 1 cm of the truth; in the picture the rover points 88° away from the dock's arrow. The rule: `go_to` stops within 3 cm of the spot whichever way the rover faces, and this route came to the table from the side. The fifth step is the next step of the lesson.

**Step 7: the fix, measured.** One change: `face`, after each `go_to`. The batch sets its rate beside the last one's (`before`).

```mdx
<CodeLab
  id="first-delivery-face"
  kind="rover"
  rover="arm"
  scene="delivery-practice"
  toolbox={["go_to", "pick", "place"]}
  courseToolbox
  readOnly
  gate={false}
  maxTime={120}
  recorder={["state", "wheels", "bumper", "est"]}
  checks={[
    { type: "expr", python: "sim.delivered", label: "The package is on the table", pass: "Delivered at {sim.delivered_at:.1f} s.", fail: "The package isn't on the table." },
    { type: "no-collisions" },
  ]}
  starter={`
    import math
    from toolbox import go_to
    from toolbox import pick, place

    SURFACE = -0.10
    REACH = 0.21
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

    pose = task.start
    plot("state", "to shelf")
    shelf = task.stations["shelf"]
    pose = go_to(shelf[:2], pose)
    face(shelf[2])

    plot("state", "pick")
    pick(REACH, SURFACE)
    arm.move_joints(UP)

    plot("state", "to table")
    table = task.stations["table"]
    pose = go_to(table[:2], pose)
    face(table[2])

    plot("state", "place")
    place(REACH, SURFACE)
    arm.move_joints(UP)

    plot("state", "done")
    t = round(clock(), 1)
    print("Done at", t, "s")
  `}
/>
```

```mdx
<BatchRunner
  layout="tiles"
  program={{ lab: "first-delivery-face" }}
  variants={[76, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96].map((seed) => ({ label: `Building ${seed}`, scene: `building-${seed}`, seed }))}
  report={{ before: "first-delivery" }}
  gate="ran"
/>
```

16 of 20 delivered: 80%, give or take 9 points, with the earlier rate on the line under it and "Before the change: 11 of 20, 55%. 5 won back, none lost." The other two causes keep their letters and colours from step 5, and "Not docked" is still listed, at 0, with "was 5". `before` needs step 5 or step 2 to have been run in this browser; without it the report stands alone.

## Lesson 11.2's labs

**Steps 3 to 6: the delivery.** Two gaps. Run is practice in the practice flat; "Run all" draws twenty of the pool's buildings and keeps them until the learner presses "New buildings", so that a difference is their change.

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
  notes={[
    { when: "'the package' in sim.arm_touched", on: "fail", text: "The rover never parks exactly on its dock, so the package was {sim.parked['shelf']['x']:.3f} m across this time. `arm.look()` says where it is: pick at that x." },
    { when: "sim.package == 'shelf' and not sim.arm_touched and 'table' in sim.parked", on: "fail", text: "The rover left without the package. `arm.look()` says how far across it is: pick at that x." },
    { when: "sim.package == 'floor' and 'table' in sim.parked", on: "fail", text: "The package fell beside the table. The table began {sim.parked['table']['edge']:.3f} m across this time: let go further in, and no further than 0.30 m." },
    { when: "sim.error == 'TypeError' and sim.package == 'shelf'", on: "error", text: "If it was `pick` that stopped: it was sent somewhere the arm cannot reach. `arm.look()` says where the package is." },
    { when: "sim.error == 'TypeError' and sim.holding", on: "error", text: "`place` was sent further than the arm can reach. Let go within 0.30 m." },
    { when: "sim.wheels_locked", on: "fail", text: "The wheels stay locked while the arm is out. Bring it up before you drive: `arm.move_joints(UP)`." },
    { when: "sim.error == 'NotDocked' and any(p['off'] > 0.3 for p in sim.parked.values())", on: "error", text: "Drive first: `dock(\"shelf\", pose)` comes before anything the arm does there." },
    { when: "sim.error == 'NotDocked' and any(0.05 < p['off'] <= 0.3 for p in sim.parked.values())", on: "error", text: "Your `go_to` stopped {max(p['off'] for p in sim.parked.values()) * 100:.0f} cm from the dock spot, and the arm needs 5 cm or less. Open the Toolbox tab and make it stop later: `to_go < 0.03`." },
  ]}
  hints={[
    "The first gap: `arm.look()` hands back a colour, a kind and an x. Pick at that x, as in the sorting arm.",
    "The second gap: the table begins 0.175 m across when the rover is docked exactly, and up to 5 cm further when it isn't. Past 0.30 m the shoulder gives way.",
    "After Run all, start with the cause that has the most tiles. Press it and watch the last few seconds: what was the program doing, and what did the rover do?",
    "Touching the bookshelf on the way out: `go_to` drives while it turns, so it swings wide as it leaves. Turn away from the shelf with `face` first, or lower `SPEED` in the Toolbox tab.",
  ]}
  blankChoices={[["pick(0.21, SURFACE)", "pick(arm.look()[2], SURFACE)", "pick(arm.tip()[0], SURFACE)"], ["0.15", "0.25", "0.35"]]}
  starter={`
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
  `}
  solution={`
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
    seen = arm.look()
    colour, kind, x = seen
    held = pick(x, SURFACE)
    if held is None:
        # Missed: look again and retry
        seen = arm.look()
        colour, kind, x = seen
        held = pick(x, SURFACE)
    arm.move_joints(UP)
    # Turn away from the shelf: go_to
    # swings wide as it sets off
    x, y, theta = task.stations["shelf"]
    face(theta + math.pi / 2)

    plot("state", "to table")
    pose = dock("table", pose)

    plot("state", "place")
    # Let go far enough in to land on
    # the table, and within 0.30 m
    place(0.25, SURFACE)
    arm.move_joints(UP)

    plot("state", "done")
    t = round(clock(), 1)
    print("Done at", t, "s")
  `}
/>
```

What the learner sees and does:

- **Run all** takes under a second. The tiles fill in as the buildings are worked out, then the report stands under the lab: how many delivered, the rate and its give-or-take, the pass mark, and the causes with their counts.
- **Pressing a tile, or a cause,** plays that building in the lab's own picture at 4×, with the recorder's lanes under it and a mark on the timeline where it went wrong.
- **Changing the program** puts "Your program has changed since. Press Run all to try it in the same buildings." under the tiles. The next Run all shows the new rate over the old one: "Before the change: 13 of 20, 65%. 4 won back, none lost."
- **New buildings** draws twenty others, none of them from the last draw, and runs at once.
- **A reload** brings back the program, the draw, the report and the comparison. Pressing a tile then works that building out again.

**Step 5: read a failure.**

```mdx
<ExplainMoment
  lab="deliver"
  minWords={25}
  gate="written"
  prompt="Press a cause in the report, scrub to the moment it went wrong, and explain what happened and why. If every building delivered, choose the moment a rover came nearest to touching something."
  example="At 11.8 s in Building 93, in 'to table', the rover touched the bookshelf. It had just picked up the package and was setting off. `go_to` drives while it turns, and its first waypoint was behind it, so it swung wide and its side brushed the shelf. I made it turn away from the shelf with `face` before it drives, and in the same 20 buildings it no longer touches."
/>
```

### What the likely programs do

In the practice flat, and in the lesson's twenty buildings:

| The program | Practice | Of 20 | The cause, and what the lab says about it |
| --- | --- | --- | --- |
| Both gaps filled: looks, picks at `x`, lets go at 0.25 | 26.5 s | 19 | Bookshelf 1. |
| The reference: looks again after a miss, turns away from the shelf first | 28.1 s | 20 | |
| `pick(0.21, SURFACE)` without looking | delivers | 16 | A finger landed on the package 3, bookshelf 1. "The rover never parks exactly on its dock, so the package was 0.199 m across this time. `arm.look()` says where it is: pick at that x." |
| `pick(arm.tip()[0], SURFACE)` | stops | 0 | TypeError in `pick`. "If it was `pick` that stopped: it was sent somewhere the arm cannot reach. `arm.look()` says where the package is." |
| Forgets to pick, or picks at 0.15 | no package | 0 | The package stayed on the shelf. "The rover left without the package. `arm.look()` says how far across it is: pick at that x." |
| Lets go at 0.15 | falls | 0 | The package fell to the floor. "The package fell beside the table. The table began 0.194 m across this time: let go further in, and no further than 0.30 m." |
| Lets go at 0.18 | delivers | 12 | The package fell 7, bookshelf 1. The same note. |
| Lets go at 0.21 to 0.27 | delivers | 19 | Bookshelf 1. |
| Lets go at 0.30 | delivers | 19 | Bookshelf 1. The console says "The shoulder gave way: holding 2 N 0.30 m out needs more than its 0.6 N·m." |
| Lets go at 0.35 | stops | 0 | TypeError in `place`. "`place` was sent further than the arm can reach. Let go within 0.30 m." |
| Leaves the arm out (no `arm.move_joints(UP)` after the pick) | stuck | 0 | The wheels were locked: the arm was out. The console has "The arm is out: move it back to straight up, [1.571, 0], before driving." once, and the run lasts its 120 s. |
| `arm.look()` before `dock` | stops | 0 | Not docked: too far from the dock. "Drive first: `dock("shelf", pose)` comes before anything the arm does there." |
| No `face` in `dock` | delivers | 12 | Not docked 7, bookshelf 1. |

So the plan's "`place(0.21)` or less falls" is true only from about 0.18 down: the rover parks within 4 cm of the dock spot, and the table's edge is never past 0.21 m across.

**A blind pick can still pass.** `pick(0.21, SURFACE)` delivers in 82 buildings of 100 and passes at 16 in about 7 draws of 10. That is a fair result for a program that is right four times in five, and its report says what to mend. If the lesson wants everyone to look first, ask for it in the text of step 5; no check forces it.

### How often a draw passes

| Program | In the pool | A draw passes at 14 | at 15 | at 16 |
| --- | --- | --- | --- | --- |
| `first-delivery` | 76 of 136 | 13% | 5.0% | **1.5%** |
| Picks blind, or `first-delivery-face` | 111 | 95.5% | 87% | 71% |
| Gaps filled | 127 | 100% | 100% | **99.6%** |
| Reference | 136 | 100% | 100% | 100% |

### The learner's own functions

11.2 takes `go_to`, `pick` and `place` from the learner's toolbox. This is the program with the gaps filled, with one thing changed in what 8.5, 9.5 or 9.6 saved:

| In the learner's toolbox | Passes its own lesson | In the pool | A draw passes at 16 |
| --- | --- | --- | --- |
| The lessons' solutions | yes | 127 of 136 | 99.6% |
| `LOOKAHEAD` 0.10 m | yes | 124 | 98.3% |
| `LOOKAHEAD` 0.20 m | no | 128 | 99.8% |
| `LOOKAHEAD` 0.25 m | no | 123 | 97.5% |
| `LOOKAHEAD` 0.30 m | no | 52 | 0% |
| `SPEED` 0.15 m/s | no | 136 | 100% |
| `SPEED` 0.20 m/s | yes | 135 | 100% |
| `SPEED` 0.35 m/s | no | 124 | 98.3% |
| Turns harder, `5 * err` | no | 136 | 100% |
| A `replan` with `plot("grid", grid)` in it | yes | 127 | 99.6% |
| Stops within 2 cm instead of 3 | yes | 127 | 99.6% |
| **Stops within 5 cm** | yes | 106 | 54% |
| `pick` waits 1.0 s for the fingers, goes down at 0.20 or 1.0 m/s, grips 2 cm up | yes | 127 | 99.6% |

One function that passed its lesson falls short here: a `go_to` that stops within 5 cm, which is as near as the arm allows. It fails in the practice flat already, and the lab says what to do: "Your `go_to` stopped 5 cm from the dock spot, and the arm needs 5 cm or less. Open the Toolbox tab and make it stop later: `to_go < 0.03`."

### How long it takes

| | Twenty buildings |
| --- | --- |
| In Node, no browser | 0.7 s: 36 ms a building, planning and arm included |
| In a browser, first press, Python starting included | 0.9 s |
| After that, or "New buildings" | 0.75 to 0.8 s |
| The page's thread slowed 4 times | 0.8 to 1.2 s; the page draws at its usual rate but for a pause of 0.35 to 0.45 s when Python starts or the picture is rebuilt |
| The whole browser about 4.5 times slower (the laptop's efficiency cores) | 6.4 s the first time, about 4 s after that |

Measured in headless Chrome on a laptop. Nothing had to be cut to get there.

## The world, and what changed from the plan's rules

**The practice flat** (`delivery-practice`) is chapter 8's `plan-flat` with the drop table elsewhere. The shelf's dock is where the plan has it, (0.85, −0.30) facing down the page. The table stands at (−0.25, −0.55) with its dock below it at (−0.25, −0.85), facing left, not up the bay against the right wall: the plan's place is straight behind the shelf's dock, and every program but the reference swings into the bookshelf on its way there.

**A building** (`building-<number>`) is 2.6 to 3.4 m by 2.0 to 2.6 m, with two to four rooms, doorways of 0.40 or 0.50 m, the shelf and the table in different rooms, and in about half of them a box that `task.map` does not show. The number is the building's name everywhere: on its tile, over the picture, in a replay link. The generator lays everything out on the map's own 10 cm squares, and chooses:

- the route to the shelf always comes in along its front, so that the first dock is never the problem;
- at the table it comes from the side in 32 buildings of 100, which is where "facing the wrong way" comes from;
- in 12 of 100 the way on from the shelf is back the way the rover came, which is where the bookshelf comes from.

**The pool** is the 136 of the first 150 buildings in which 11.2's reference delivers in five runs of five, each with other sensor noise. The lesson's twenty are 76 and 78 to 96: of all runs of twenty in the pool, the one whose counts are nearest to the pool's own.

**Changed from the plan's rules**

| The plan | Here | Why |
| --- | --- | --- |
| Docked within 0.1 rad of the heading | within 0.2 rad (11°) | `go_to` makes its last corrections close to the spot. At 0.1, `first-delivery` would be refused at the shelf in 27 of the 136 buildings over a few degrees nobody can see from above. At 0.2 it is refused only where the route came in from the side, 82° off or more. |
| The package is 4 cm wide | 3 cm wide, still 2 N | The fingers open to 5 cm. Round 4 cm that leaves half a centimetre on either side, and a blind pick fails in 64 of the 136 buildings, more often than anything else. At 3 cm it fails in 18, and "not docked" is the commonest cause, as the lesson needs. Looking first works with both. |
| The arm's inset appears while the rover is docked | The arm is always beside the picture (under it on a phone) | A picture that comes and goes moves everything round it. While driving it shows the arm up, with the package in it or not. |
| 300 s for a delivery | 120 s | See above. |
| 14 of 20 | 16 of 20 | See above. |
| The report's causes in step 2 | in step 5 | The learner first meets the rate, then asks why. |
