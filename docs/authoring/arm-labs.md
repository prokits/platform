# Chapter 9's labs, written out

Every code lab of chapter 9, "Arms and hands", as MDX that can be pasted into its lesson, with the predictions, the ordered program and the clip that go round them, and what this simulator really does. One section for each lesson. How each piece works is in [codelab.md](./codelab.md#the-arm-on-its-bench-what-chapter-9-adds): the bench and what can stand on it, what stands beside the picture, the lanes, the checks, the sorting project and the chapter's toolbox. Every `arm` call is in [robot-api.md](./robot-api.md).

- **The numbers** under each lesson are what this simulator gives for the programs written out here, read by the lab's own checks. "The plan" is `docs/curriculum/chapters/09-arms.md`. Most of its numbers hold to the last digit. Where the two differ, quote the column "What happens here".
- **Held by a test.** `scripts/test-arm-lab.mjs` (`pnpm test:armlab`) runs every lab with its solution and with each mistake in the tables, holds the numbers, and reads the labs out of this page: change one here and the test asks for the same change in `src/app/dev/arm-lab/labs.ts`, which `/dev/arm-lab` shows. `pnpm test:lessons` runs this page's labs as well.
- **The lessons are written, and the lesson file is what the learner gets.** For the phone, 9.1 breaks its two long lines after a bracket, 9.4 has three short blanks where this page has two long ones, and 9.6 breaks its `task.bins` line. 9.2 and 9.4 have more notes, 9.3 and 9.4 crop the bench with a `view`, and 9.6's elbow case has `checks: []`. This page keeps the versions the numbers were first measured with. `pnpm test:lessons` runs the lessons' own.
- **Python and the widgets agree.** The lab steps the same `BenchSim` as the chapter's TypeScript programs (`src/lib/sim/bench-programs.ts`). The test runs 9.3's two moves, both of 9.4's, 9.5's three picks and 9.6's four feeds in both, and compares every step of every joint: they are the same.
- **Comments sit on their own lines** in the programs and long lines are broken, because a phone's code pane holds about 37 characters. The plan's long blanks are cut into short ones, each with a list to pick from on a phone (`blankChoices`). Filled in, the programs do what the plan's do.
- **Times are simulated.** A program that only works something out takes 0 s. A sort of ten items is a minute of simulated time and about a tenth of a second of real time: see [How a sort plays](#how-a-sort-plays).

## Lesson 9.1's labs

**Step 5: where the hand is.** Two blanks. The arm starts straight up, at (90°, 0°).

```mdx
<CodeLab
  id="two-joints"
  kind="arm"
  scene="arm-bench"
  maxTime={5}
  saves={["hand_at"]}
  variants={[
    { label: "60°, −60°", call: "check(60, -60)" },
    { label: "90°, −90°", call: "check(90, -90)" },
  ]}
  checks={[
    { type: "expr", python: "math.dist(hand_at(*arm.joints()), arm.tip()) < 0.001", label: "hand_at agrees with where the arm's hand is", fail: "The hand is at ({arm.tip()[0]:.3f}, {arm.tip()[1]:.3f}). `hand_at` says ({hand_at(*arm.joints())[0]:.3f}, {hand_at(*arm.joints())[1]:.3f})." },
    { type: "expr", python: "math.dist(hand_at(math.radians(30), math.radians(60)), (0.130, 0.275)) < 0.002", label: "hand_at(30°, 60°) is (0.130, 0.275)", fail: "Yours gives ({hand_at(math.radians(30), math.radians(60))[0]:.3f}, {hand_at(math.radians(30), math.radians(60))[1]:.3f})." },
  ]}
  notes={[
    { when: "math.dist(hand_at(math.radians(90), math.radians(-90)), (0, -0.05)) < 0.001", on: "fail", text: "The elbow angle is measured from the upper arm, so in the room the forearm points at `q1 + q2`." },
    { when: "math.dist(hand_at(0, 0), (0.15, 0.20)) < 0.001", on: "fail", text: "Across is cos, up is sin." },
    { when: "math.dist(hand_at(0, 0), (0.30, 0)) < 0.001", on: "fail", text: "The forearm is the second link, `L2`: 0.20 m." },
  ]}
  hints={[
    "The forearm points at the shoulder angle plus the elbow angle: `q1 + q2`.",
    "Across uses cos and up uses sin, as in 3.3.",
    "`x = elbow_x + L2 * math.cos(q1 + q2)` and `y = elbow_y + L2 * math.sin(q1 + q2)`",
  ]}
  blankChoices={[
    ["L2 * math.cos(q2)", "L2 * math.cos(q1 + q2)", "L2 * math.sin(q1 + q2)"],
    ["L2 * math.sin(q1 + q2)", "L2 * math.cos(q1 + q2)", "L2 * math.sin(q2)"],
  ]}
  starter={`
    import math

    def hand_at(q1, q2):
        # Where the wrist is when the
        # shoulder is at q1 and the elbow
        # at q2 (radians)
        # the links: 0.15 and 0.20 m
        L1, L2 = arm.LINKS
        elbow_x = L1 * math.cos(q1)
        elbow_y = L1 * math.sin(q1)
        x = elbow_x + ___
        y = elbow_y + ___
        return (x, y)

    def check(shoulder, elbow):
        # Angles in degrees: work out
        # where the hand is, then move
        # the arm there and ask it
        q1 = math.radians(shoulder)
        q2 = math.radians(elbow)
        x, y = hand_at(q1, q2)
        print("hand_at:  ",
              round(x, 3), round(y, 3))
        arm.move_joints([q1, q2])
        tx, ty = arm.tip()
        print("arm.tip():",
              round(tx, 3), round(ty, 3))

    # Try it
    check(60, -60)
  `}
  solution={`
    import math

    def hand_at(q1, q2):
        # Where the wrist is when the
        # shoulder is at q1 and the elbow
        # at q2 (radians)
        # the links: 0.15 and 0.20 m
        L1, L2 = arm.LINKS
        elbow_x = L1 * math.cos(q1)
        elbow_y = L1 * math.sin(q1)
        x = elbow_x + L2 * math.cos(q1 + q2)
        y = elbow_y + L2 * math.sin(q1 + q2)
        return (x, y)

    def check(shoulder, elbow):
        # Angles in degrees: work out
        # where the hand is, then move
        # the arm there and ask it
        q1 = math.radians(shoulder)
        q2 = math.radians(elbow)
        x, y = hand_at(q1, q2)
        print("hand_at:  ",
              round(x, 3), round(y, 3))
        arm.move_joints([q1, q2])
        tx, ty = arm.tip()
        print("arm.tip():",
              round(tx, 3), round(ty, 3))

    # Try it
    check(60, -60)
  `}
>
  Write `hand_at`, then check it against the arm.
</CodeLab>
```

**Step 7: same hand, other arm.** The learner's own `hand_at` on the plan's third pose, in a lab of its own, because a prediction has to be made before the run: as a third chip of step 5's lab, the pose would have been seen already. `program={{ lab: "two-joints" }}` opens it with the program that passed there. Until that lab has passed, it runs the `starter` below, which is the reference.

```mdx
<PredictPanel
  question="Shoulder −16.3°, elbow 90°. Where will the hand be?"
  options={[
    { label: "At (0.20, 0.15), where (90°, −90°) put it", correct: true },
    { label: "Below the table", feedback: "The upper arm points down a little, 16°, but the forearm points up, at −16.3° + 90° = 73.7°." },
    { label: "Nowhere: the arm can't take that pose", feedback: "Both angles are inside the limits, and every pose puts the hand somewhere." },
  ]}
  explain="One pose gives one hand position. One hand position can come from two poses, elbow up and elbow down, so working backwards from a place to the angles has to choose. That is the next lesson."
>
  <CodeLab
    id="two-joints-other-arm"
    kind="arm"
    program={{ lab: "two-joints" }}
    scene="arm-bench"
    maxTime={5}
    readOnly
    gate="ran"
    variants={[
      { label: "−16.3°, 90°", call: "check(-16.3, 90)" },
    ]}
    starter={`
      import math

      def hand_at(q1, q2):
          # Where the wrist is when the
          # shoulder is at q1 and the elbow
          # at q2 (radians)
          # the links: 0.15 and 0.20 m
          L1, L2 = arm.LINKS
          elbow_x = L1 * math.cos(q1)
          elbow_y = L1 * math.sin(q1)
          x = elbow_x + L2 * math.cos(q1 + q2)
          y = elbow_y + L2 * math.sin(q1 + q2)
          return (x, y)

      def check(shoulder, elbow):
          # Angles in degrees: work out
          # where the hand is, then move
          # the arm there and ask it
          q1 = math.radians(shoulder)
          q2 = math.radians(elbow)
          x, y = hand_at(q1, q2)
          print("hand_at:  ",
                round(x, 3), round(y, 3))
          arm.move_joints([q1, q2])
          tx, ty = arm.tip()
          print("arm.tip():",
                round(tx, 3), round(ty, 3))

      # Try it
      check(60, -60)
    `}
  />
</PredictPanel>
```

| | What happens here | The plan |
| --- | --- | --- |
| (60°, −60°) | Both lines say 0.275 0.13. The move takes 0.53 s. | (0.275, 0.13) |
| (90°, −90°) | 0.2 0.15, in 0.79 s | (0.20, 0.15) |
| (−16.3°, 90°) | 0.2 0.15 again, in 0.93 s, with the elbow at (0.144, −0.042) | the same |
| `q2` alone for the forearm's direction | `hand_at` prints 0.175 -0.043 and the arm 0.275 0.13; for the second pose 0.0 -0.05. Both checks miss. Note: "The elbow angle is measured from the upper arm, so in the room the forearm points at `q1 + q2`." | the same |
| cos and sin the wrong way round | 0.075 0.33. Note: "Across is cos, up is sin." | the same |
| `L1` for the forearm | 0.225 0.13. Note: "The forearm is the second link, `L2`: 0.20 m." | the same |

- **The first check says both numbers** when it misses: "The hand is at (0.275, 0.130). `hand_at` says (0.175, -0.043)."
- **The notes try the learner's function on poses of their own** (`hand_at(0, 0)`), so each fires in every case and on any call the learner writes under "Try it".

## Lesson 9.2's lab

**Step 5: from a place to the angles.** Four blanks: the plan's two, each cut in half. A pad on this bench is a point in the air for the hand, drawn as a yellow mark.

```mdx
<CodeLab
  id="working-backwards"
  kind="arm"
  scene="arm-bench"
  maxTime={5}
  toolbox={["hand_at"]}
  saves={["ik"]}
  variants={[
    {
      label: "Pad 1",
      scene: { pad: [0.2, 0.15] },
      call: "reach(0.20, 0.15, -1)",
      checks: [
        { type: "tip-at", target: "pad", tolerance: 0.002 },
        { type: "no-collisions" },
        { type: "expr", python: "arm.joints()[1] < 0", label: "Elbow up", fail: "The elbow is at {math.degrees(arm.joints()[1]):.0f}°. On the right, elbow up is a negative angle." },
        { type: "expr", python: "[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])] == [36.3, -62.7]", label: "ik(0.30, 0, -1) is (36.3°, −62.7°)", fail: "Yours gives {[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])] or None}." },
      ],
    },
    {
      label: "Pad 2",
      scene: { pad: [0.3, 0] },
      call: "reach(0.30, 0.00, -1)",
      checks: [
        { type: "tip-at", target: "pad", tolerance: 0.002 },
        { type: "no-collisions" },
        { type: "expr", python: "arm.joints()[1] < 0", label: "Elbow up", fail: "The elbow is at {math.degrees(arm.joints()[1]):.0f}°. On the right, elbow up is a negative angle." },
        { type: "expr", python: "[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])] == [36.3, -62.7]", label: "ik(0.30, 0, -1) is (36.3°, −62.7°)", fail: "Yours gives {[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])] or None}." },
      ],
    },
    {
      label: "Pad 3, left",
      scene: { pad: [-0.25, 0] },
      call: "reach(-0.25, 0.00, 1)",
      checks: [
        { type: "tip-at", target: "pad", tolerance: 0.002 },
        { type: "no-collisions" },
        { type: "expr", python: "[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])] == [36.3, -62.7]", label: "ik(0.30, 0, -1) is (36.3°, −62.7°)", fail: "Yours gives {[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])] or None}." },
      ],
    },
    {
      label: "Too far",
      scene: { pad: [0.4, 0] },
      call: "reach(0.40, 0.00, -1)",
      checks: [
        { type: "console", contains: "(0.4, 0.0) is out of reach" },
        { type: "expr", python: "[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])] == [36.3, -62.7]", label: "ik(0.30, 0, -1) is (36.3°, −62.7°)", fail: "Yours gives {[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])] or None}." },
      ],
    },
  ]}
  notes={[
    { when: "ik(0.20, 0.15, -1) is None", on: "fail", text: "Every point came out of reach. The law of cosines uses the squares of the lengths: `L1 * L1`." },
    { when: "'atan2(x, y)' in sim.source", on: "fail", text: "`math.atan2` takes up first, then across: `atan2(y, x)`." },
    { when: "abs(math.degrees(ik(0.20, 0.15, -1)[0]) + 16.3) < 1 and ik(0.20, 0.15, -1)[1] < 0", on: "fail", text: "The arm headed under the table. The shoulder's angle is the direction to the point minus the opening." },
    { when: "ik(0.20, 0.15, -1)[1] > 0", on: "fail", text: "Multiply by `elbow`: the program that calls `ik` chooses which way the elbow turns." },
    { when: "abs(math.degrees(ik(0.20, 0.15, -1)[0]) + 106.3) < 1", on: "fail", text: "The opening's two parts are the wrong way round. Up is the forearm's sine part, across is the upper arm and the forearm's cosine part." },
  ]}
  hints={[
    "`d2` is already d². The law of cosines needs L1² and L2² as well: `L1 * L1`.",
    "The opening between the upper arm and the direction to the point is atan2(L2 × sin q2, L1 + L2 × cos q2).",
    "`c = ((d2 - L1 * L1 - L2 * L2) / (2 * L1 * L2))` and `opening = math.atan2(L2 * math.sin(q2), L1 + L2 * math.cos(q2))`",
  ]}
  blankChoices={[
    ["d2 - L1 - L2", "L1 * L1 + L2 * L2 - d2", "d2 - L1 * L1 - L2 * L2"],
    ["L1 * L2", "2 * L1 * L2", "2 * (L1 + L2)"],
    ["L2 * math.cos(q2)", "L2 * math.sin(q2)", "L1 + L2 * math.cos(q2)"],
    ["L1 + L2 * math.cos(q2)", "L2 * math.cos(q2)", "L2 * math.sin(q2)"],
  ]}
  starter={`
    import math
    from toolbox import hand_at

    def ik(x, y, elbow):
        # The shoulder and elbow angles
        # (radians) that put the hand at
        # (x, y), or None. elbow is the
        # sign of the elbow's angle, -1 or
        # 1: on the right, -1 is elbow up
        L1, L2 = arm.LINKS
        d2 = x * x + y * y
        # cos of the elbow's angle, by
        # the law of cosines
        c = ((___)
             / (___))
        if c < -1 or c > 1:
            # too far, or too near
            return None
        q2 = elbow * math.acos(c)
        # atan2 takes up, then across
        direction = math.atan2(y, x)
        opening = math.atan2(
            ___,
            ___)
        q1 = direction - opening
        return (q1, q2)

    def reach(x, y, elbow):
        q = ik(x, y, elbow)
        if q is None:
            print((x, y),
                  "is out of reach")
            return
        a = round(math.degrees(q[0]), 1)
        b = round(math.degrees(q[1]), 1)
        print("shoulder", a, "elbow", b)
        arm.move_joints([q[0], q[1]])
        hx, hy = hand_at(q[0], q[1])
        print("hand_at says",
              round(hx, 3), round(hy, 3))

    # Try it
    reach(0.20, 0.15, -1)
  `}
  solution={`
    import math
    from toolbox import hand_at

    def ik(x, y, elbow):
        # The shoulder and elbow angles
        # (radians) that put the hand at
        # (x, y), or None. elbow is the
        # sign of the elbow's angle, -1 or
        # 1: on the right, -1 is elbow up
        L1, L2 = arm.LINKS
        d2 = x * x + y * y
        # cos of the elbow's angle, by
        # the law of cosines
        c = ((d2 - L1 * L1 - L2 * L2)
             / (2 * L1 * L2))
        if c < -1 or c > 1:
            # too far, or too near
            return None
        q2 = elbow * math.acos(c)
        # atan2 takes up, then across
        direction = math.atan2(y, x)
        opening = math.atan2(
            L2 * math.sin(q2),
            L1 + L2 * math.cos(q2))
        q1 = direction - opening
        return (q1, q2)

    def reach(x, y, elbow):
        q = ik(x, y, elbow)
        if q is None:
            print((x, y),
                  "is out of reach")
            return
        a = round(math.degrees(q[0]), 1)
        b = round(math.degrees(q[1]), 1)
        print("shoulder", a, "elbow", b)
        arm.move_joints([q[0], q[1]])
        hx, hy = hand_at(q[0], q[1])
        print("hand_at says",
              round(hx, 3), round(hy, 3))

    # Try it
    reach(0.20, 0.15, -1)
  `}
>
  Write `ik`, then send the hand to three pads and one point it can't reach.
</CodeLab>
```

| | What happens here | The plan |
| --- | --- | --- |
| Pad 1 | (90°, −90°), on the pad at 0.79 s | the same angles |
| Pad 2 | (36.3°, −62.7°), 0.55 s | the same |
| Pad 3, left | (126.9°, 90°), 0.79 s | the same |
| Too far | "(0.4, 0.0) is out of reach". The arm stays straight up. | the same |
| Lengths not squared | Every pad prints "is out of reach" and the hand stays at (0, 0.35). Note: "Every point came out of reach. The law of cosines uses the squares of the lengths: `L1 * L1`." | the same |
| `math.atan2(x, y)` | Pad 1: the hand ends at (0.15, 0.20), 7.1 cm off. Pad 2: at (0, 0.30), 42 cm off. **Pad 3** asks for −143°: "The shoulder can turn from −20° to 200°; it stopped at −20°", with the hand on the right at (0.209, 0.136). Note: "`math.atan2` takes up first, then across: `atan2(y, x)`." | the same for Pads 1 and 2; says nothing of Pad 3 |
| `direction + opening` | Pad 1 asks for (−16.3°, −90°): the fingers touch the table at 0.58 s and the hand stops at (0.307, −0.045), 22 cm from the pad. Pads 2 and 3 touch it at 0.64 and 0.58 s. Note: "The arm headed under the table. The shoulder's angle is the direction to the point minus the opening." | the same, without times |
| `q2 = math.acos(c)` | Pad 1 is reached elbow down and only "Elbow up" and the numbers miss. Pad 2's shoulder stops at −20° with the hand at (0.288, 0.084), 8.5 cm off. **Pad 3 is reached too**, because there 1 is right; the check on `ik`'s numbers misses in every case. Note: "Multiply by `elbow`: the program that calls `ik` chooses which way the elbow turns." | the same for Pads 1 and 2 |
| The opening's two parts swapped | Not in the plan, and easy to pick from a phone's lists. The shoulder is asked for −106° and stops at −20°; the fingers touch the table at 0.58, 0.64 and 0.74 s. Note: "The opening's two parts are the wrong way round. Up is the forearm's sine part, across is the upper arm and the forearm's cosine part." | |

- **`hand_at says` prints a minus zero** for Pad 2: "0.3 -0.0". That is Python's rounding of a number a hair under zero.
- **Each pad has its own checks.** A variant's `checks` replace the lab's, so the check on `ik`'s numbers is in all four lists.
- **`reach` tests with `is None`** and the notes do too. `ik(0.30, 0.0, -1) or []` in the check keeps it from stopping when the learner's `ik` answers None.

## Lesson 9.3's labs

**Step 1: straight down?** Read only. `ik` comes from the toolbox.

```mdx
<PredictPanel
  question="What does the hand do on the way down?"
  options={[
    { label: "Goes straight down", feedback: "Each joint turns steadily from where it starts to where it ends. Watch the hand, not the joints." },
    { label: "Bows out to the right", correct: true },
    { label: "Bows out to the left", feedback: "Run it and watch which way the hand bows." },
  ]}
  explain="Both joints turned evenly, and both would have arrived together after 0.3 s. Joints turning evenly don't move the hand evenly along a line: its path is a curve, here bowing up to 2.2 cm to the right."
>
  <CodeLab
    id="two-views-joint-move"
    kind="arm"
    scene={{ base: "arm-bench", items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }], start: [1.571, -1.571] }}
    maxTime={5}
    toolbox={["ik"]}
    readOnly
    gate="ran"
    starter={`
      from toolbox import ik

      # The angles that put the hand down
      # over the small box
      q = ik(0.20, -0.04, -1)
      arm.move_joints([q[0], q[1]])
      x, y = arm.tip()
      print("the hand is at",
            round(x, 3), round(y, 3))
    `}
  />
</PredictPanel>
```

**Step 4: a straight line.** Two blanks. `beside="joint-space"` puts the square of all poses beside the picture, with what the arm would touch shaded grey, and the run drawn in both.

```mdx
<CodeLab
  id="two-views"
  kind="arm"
  scene={{ base: "arm-bench", items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] }}
  maxTime={5}
  beside="joint-space"
  toolbox={["ik"]}
  saves={["move_straight"]}
  variants={[
    { label: "From (0.20, 0.15)", scene: { start: [1.571, -1.571] } },
    { label: "From (0.20, 0.20)", scene: { start: [1.529, -1.274] } },
  ]}
  checks={[
    { type: "tip-at", x: 0.2, y: -0.04, tolerance: 0.003 },
    { type: "no-collisions" },
    { type: "finish-within", seconds: 3 },
  ]}
  notes={[
    { when: "sim.time == 0", on: "fail", text: "The loop ran without `sleep()`, so no time passed and the arm didn't move. Each step needs its 0.02 s." },
    { when: "sim.time > 0 and '(x0-x)*t' in sim.source.replace(' ', '')", on: "fail", text: "Your line runs from the end back to the start. At `t` = 0 you want (x0, y0)." },
    { when: "'ik(x,y,elbow)' in ''.join(sim.source.split())", on: "fail", text: "Every step asked for the end, so the arm took the joint path. Step from (x0, y0) toward (x, y): `x0 + (x - x0) * t`." },
  ]}
  hints={[
    "At step `i` the hand should be a fraction `t` of the way from (x0, y0) to (x, y).",
    "`x0 + (x - x0) * t` is `x0` when `t` is 0 and `x` when `t` is 1.",
    "`q = ik(x0 + (x - x0) * t, y0 + (y - y0) * t, elbow)`",
  ]}
  blankChoices={[
    ["x", "x0 + (x - x0) * t", "x + (x0 - x) * t"],
    ["y + (y0 - y) * t", "y", "y0 + (y - y0) * t"],
  ]}
  starter={`
    import math
    from toolbox import ik

    def move_straight(x, y, elbow, speed):
        # Move the hand along a line from
        # where it is to (x, y), at speed
        # m/s
        x0, y0 = arm.tip()
        distance = math.hypot(x - x0,
                              y - y0)
        # one small step every 0.02 s
        steps = max(1, round(
            distance / (speed * 0.02)))
        for i in range(1, steps + 1):
            t = i / steps
            q = ik(___,
                   ___,
                   elbow)
            arm.set_joints([q[0], q[1]])
            sleep(0.02)

    move_straight(0.20, -0.04, -1, 0.10)
    print("down at",
          round(clock(), 2), "s")
  `}
  solution={`
    import math
    from toolbox import ik

    def move_straight(x, y, elbow, speed):
        # Move the hand along a line from
        # where it is to (x, y), at speed
        # m/s
        x0, y0 = arm.tip()
        distance = math.hypot(x - x0,
                              y - y0)
        # one small step every 0.02 s
        steps = max(1, round(
            distance / (speed * 0.02)))
        for i in range(1, steps + 1):
            t = i / steps
            q = ik(x0 + (x - x0) * t,
                   y0 + (y - y0) * t,
                   elbow)
            arm.set_joints([q[0], q[1]])
            sleep(0.02)

    move_straight(0.20, -0.04, -1, 0.10)
    print("down at",
          round(clock(), 2), "s")
  `}
>
  Write the line inside `move_straight`.
</CodeLab>
```

**Step 5: two views of your line.** The plan's `<ArmExplorer replay={{ lab: "two-views" }}>` is not built. This stands in for it: the lab's last run, with the bench, the square and the joint angles over time on one timeline.

```mdx
<FlightRecorder source={{ lab: "two-views" }} beside="joint-space" lanes={["joints"]} />
```

| | What happens here | The plan |
| --- | --- | --- |
| Step 1's joint move | "The arm touched the tall box." at 0.11 s. The hand stops at (0.221, 0.075), which the program prints: 2.1 cm right of the line, 11.5 cm above where it was going. | 0.11 s, 2.1 cm, "still 12 cm above" |
| The line, from (0.20, 0.15) | At (0.20, −0.04) at 1.90 s, without a touch. Never more than half a millimetre off x = 0.20. | 1.90 s |
| The line, from (0.20, 0.20) | 2.40 s, without a touch | 2.40 s |
| `ik(x, y, elbow)` at every step | Touches the tall box at 0.11 s (0.16 s from the higher start) and stays there, 12 cm short; the program carries on to 1.90 s. Note: "Every step asked for the end, so the arm took the joint path. Step from (x0, y0) toward (x, y): `x0 + (x - x0) * t`." | the same |
| `x + (x0 - x) * t` | Touches the box at 0.11 and 0.17 s, then follows the line back up: **it ends where it started**, 19 and 24 cm from the end. Note: "Your line runs from the end back to the start. At `t` = 0 you want (x0, y0)." | "swings there in one joint move and touches the tall box" |
| `sleep(0.02)` deleted | Ends at 0 s and the arm never moves. The console says "No time passed after `arm.set_joints()`, so the arm never moved. Time only passes inside `sleep()`." and the note "The loop ran without `sleep()`, so no time passed and the arm didn't move. Each step needs its 0.02 s." | the same |

- **A touch does not end the run.** The arm stops at the contact and goes on when it is asked for something it can do.
- **The start is given in radians**, `start: [1.571, -1.571]`: the hand is within 0.2 mm of (0.20, 0.15).
- **The square shades what the arm would touch from where the items stand at the start.** It is worked out once for each case, in about 60 ms (180 ms on the sorting bench, which no lesson asks for).

## Lesson 9.4's labs

**Step 3: almost to full stretch.** Read only. `beside="speed"` puts a bar for each joint's speed beside the picture, with the 2 rad/s limit marked, and `recorder={["speed"]}` the same two numbers over time.

```mdx
<PredictPanel
  question="The elbow can't turn faster than 2 rad/s. What happens near the end?"
  options={[
    { label: "Both joints slow down together; the hand stays on the line and falls a little behind", correct: true },
    { label: "The hand leaves the line", feedback: "The arm slows both joints by the same factor, so the hand keeps to the line." },
    { label: "Nothing", feedback: "Watch the elbow's bar from 0.335 m on." },
  ]}
  explain="Only a small delay, because the line ends 2 mm short of full stretch. Programs keep the hand's work away from the edge of the workspace, where a small error in the target asks for impossible speeds."
>
  <CodeLab
    id="awkward-poses-stretch"
    kind="arm"
    scene={{ base: "arm-bench", start: [1.186, -1.955] }}
    maxTime={5}
    beside="speed"
    recorder={["speed"]}
    toolbox={["move_straight"]}
    readOnly
    gate="ran"
    starter={`
      from toolbox import move_straight

      # Straight out at shoulder height,
      # from 0.20 m to 0.348 m, at 10 cm/s
      move_straight(0.348, 0, -1, 0.10)
      x, y = arm.tip()
      print(round(clock(), 2), "s, hand at",
            round(x, 3), "m")
      # the arm catches up
      sleep(0.1)
      x, y = arm.tip()
      print(round(clock(), 2), "s, hand at",
            round(x, 3), "m")
    `}
  />
</PredictPanel>
```

**Step 5: past the limit.** Read only. `holding: "package"` starts the arm with a 2 N package in its fingers, and `beside="effort"` shows how hard each joint works against what it can give.

```mdx
<PredictPanel
  question="The arm holds a 2 N package and moves it out to 0.34 m. What happens?"
  options={[
    { label: "It holds the package out at 0.34 m", feedback: "2 × 0.34 = 0.68 N·m, and the shoulder gives 0.6." },
    { label: "The arm sinks until the package rests on the table", correct: true },
    { label: "The elbow gives way", feedback: "The package hangs at most 0.20 m across from the elbow: 0.40 N·m, inside the elbow's 0.5." },
  ]}
  explain="Near full stretch an arm is at its weakest for holding as well as its slowest for moving outward. Robots carry heavy things close to their bodies for the same reason people do."
>
  <CodeLab
    id="awkward-poses-carry"
    kind="arm"
    scene={{ base: "arm-bench", start: [1.4, -1.911], holding: "package" }}
    maxTime={5}
    beside="effort"
    recorder={["effort"]}
    toolbox={["move_straight"]}
    readOnly
    gate="ran"
    starter={`
      from toolbox import move_straight

      # The fingers hold a 2 N package
      move_straight(0.34, 0.05, -1, 0.10)
      sleep(1)
      print("holding", arm.holding())
    `}
  />
</PredictPanel>
```

**Step 7: the joint speeds.** Two blanks. The arm stands still: the program only works numbers out.

```mdx
<CodeLab
  id="awkward-poses"
  kind="arm"
  scene="arm-bench"
  maxTime={5}
  consoleLines={8}
  toolbox={["ik"]}
  checks={[
    { type: "console", contains: "x 0.2 shoulder 0.52 elbow 0.72 rad/s", label: "At 0.20 m: shoulder 0.52, elbow 0.72 rad/s" },
    { type: "console", contains: "x 0.3 shoulder 0.67 elbow 1.13 rad/s", label: "At 0.30 m: shoulder 0.67, elbow 1.13 rad/s" },
    { type: "console", contains: "x 0.34 shoulder 1.4 elbow 2.44 rad/s", label: "At 0.34 m: shoulder 1.4, elbow 2.44 rad/s" },
  ]}
  notes={[
    { when: "abs(elbow) < 0.01", on: "fail", text: "Those are the turns in 0.001 s. Divide by `DT` for radians per second." },
    { when: "shoulder == elbow", on: "fail", text: "Both columns are the same. The elbow is `[1]`." },
    { when: "shoulder < 0 and abs(elbow) > 0.01", on: "fail", text: "The shoulder turns clockwise as the hand goes out, so its change is negative. A speed is its size: `abs()`." },
  ]}
  hints={[
    "A speed is how far something turned divided by how long it took: (after − before) ÷ DT.",
    "`before[1]` is the elbow's angle; `abs` keeps the speed positive.",
    "`shoulder = abs(after[0] - before[0]) / DT` and `elbow = abs(after[1] - before[1]) / DT`",
  ]}
  blankChoices={[
    ["abs(after[0] - before[0])", "abs(after[0] - before[0]) / DT", "(after[0] - before[0]) / DT"],
    ["abs(after[1] - before[1]) / DT", "abs(after[0] - before[0]) / DT", "abs(after[1] - before[1])"],
  ]}
  starter={`
    from toolbox import ik

    # m/s: the hand moving straight out
    # at shoulder height
    SPEED = 0.10
    # s: a very short time
    DT = 0.001

    x = 0.20
    while x < 0.349:
        before = ik(x, 0, -1)
        # where the joints must be, DT
        # later
        after = ik(x + SPEED * DT, 0, -1)
        shoulder = ___
        elbow = ___
        print("x", round(x, 3),
              "shoulder",
              round(shoulder, 2),
              "elbow", round(elbow, 2),
              "rad/s")
        x = x + 0.01
  `}
  solution={`
    from toolbox import ik

    # m/s: the hand moving straight out
    # at shoulder height
    SPEED = 0.10
    # s: a very short time
    DT = 0.001

    x = 0.20
    while x < 0.349:
        before = ik(x, 0, -1)
        # where the joints must be, DT
        # later
        after = ik(x + SPEED * DT, 0, -1)
        shoulder = abs(after[0] - before[0]) / DT
        elbow = abs(after[1] - before[1]) / DT
        print("x", round(x, 3),
              "shoulder",
              round(shoulder, 2),
              "elbow", round(elbow, 2),
              "rad/s")
        x = x + 0.01
  `}
>
  Work out the joint speeds yourself.
</CodeLab>
```

| | What happens here | The plan |
| --- | --- | --- |
| Reach out: the elbow's bar is at its limit | With the hand at 0.338 m. The bar shows the speed over the last 0.04 s, so it gets there a little after the elbow does. | 0.335 m |
| Reach out: how far behind | 2.8 mm at 1.48 s, when the program's last step is over: "1.48 s, hand at 0.345 m". "1.58 s, hand at 0.348 m" follows. | "up to 2 mm" |
| Reach out: arrives | 1.54 s, never more than 0.1 mm off the line | 1.53 s |
| Carry: the shoulder gives way | 1.02 s, with the hand 0.30 m out and the bar at 0.60 N·m. The console says "The shoulder gave way: holding 2 N 0.30 m out needs more than its 0.6 N·m." The elbow stays under 0.5 N·m. | "at 1.0 s", 0.30 m |
| Carry: the package rests on the table | 1.67 s, 0.341 m out. The bars fall to nothing: the table carries it. The fingers still hold it, and "holding package" is printed. | "about 1.7 s", 0.34 m |
| Speeds: the reference | 15 lines, from "x 0.2 shoulder 0.52 elbow 0.72 rad/s" past "x 0.3 shoulder 0.67 elbow 1.13 rad/s" to "x 0.34 shoulder 1.4 elbow 2.44 rad/s" | the same |
| No `/ DT` | Every speed prints as 0.0. Note: "Those are the turns in 0.001 s. Divide by `DT` for radians per second." | the same |
| `[0]` in both lines | "x 0.2 shoulder 0.52 elbow 0.52 rad/s". Note: "Both columns are the same. The elbow is `[1]`." | the same |
| No `abs` | "x 0.2 shoulder -0.52 elbow 0.72 rad/s". Note: "The shoulder turns clockwise as the hand goes out, so its change is negative. A speed is its size: `abs()`." | the same |

- **Coming to rest is not a touch.** A package that sinks onto the table is not a collision, so `no-collisions` would pass here.
- **`reachOut`'s program waits 0.1 s and prints again**, which the plan's does not, so that the delay can be read off the console: 0.345 m, then 0.348 m.
- **`consoleLines={8}`** shows about half of the 15 lines at once. The first check's line and the last are a scroll apart.

## Lesson 9.5's labs

**Step 5: the pick, in order.** One red box at 0.23 m. The two checks are what passes it, so an order that works in another way passes too.

```mdx
<OrderAndRun
  id="pick-order"
  kind="arm"
  scene={{ base: "arm-bench", items: [{ kind: "box", colour: "red", x: 0.23 }] }}
  maxTime={10}
  recorder={["grip"]}
  before={`
    from toolbox import ik, move_straight
  `}
  lines={[
    "arm.grip(False)",
    "q = ik(0.23, 0.04, -1)",
    "arm.move_joints([q[0], q[1]])",
    "move_straight(0.23, -0.04, -1, 0.10)",
    "arm.grip(True)",
    "sleep(0.2)",
    "move_straight(0.23, 0.05, -1, 0.10)",
    "print(arm.holding())",
  ]}
  checks={[
    { type: "console", contains: "red box", label: "The fingers hold the red box at the end" },
    { type: "no-collisions" },
  ]}
>
  Seven steps and a check, in an order that matters.
</OrderAndRun>
```

**Step 6: `pick(x, y)`.** Two blanks. Each case has its own item, its own call and its own checks.

```mdx
<CodeLab
  id="holding-on"
  kind="arm"
  scene="arm-bench"
  maxTime={10}
  recorder={["grip"]}
  toolbox={["ik", "move_straight"]}
  saves={["pick"]}
  variants={[
    {
      label: "Box",
      scene: { items: [{ kind: "box", colour: "red", x: 0.23 }] },
      call: "test(0.23)",
      checks: [{ type: "console", contains: "Holding: red box" }, { type: "console", contains: "Still holding: red box" }, { type: "no-collisions" }],
    },
    {
      label: "Can",
      scene: { items: [{ kind: "can", colour: "blue", x: 0.21 }] },
      call: "test(0.21)",
      checks: [{ type: "console", contains: "Holding: blue can" }, { type: "console", contains: "Still holding: blue can" }, { type: "no-collisions" }],
    },
    {
      label: "Box further out",
      scene: { items: [{ kind: "box", colour: "yellow", x: 0.26 }] },
      call: "test(0.26)",
      checks: [{ type: "console", contains: "Holding: yellow box" }, { type: "console", contains: "Still holding: yellow box" }, { type: "no-collisions" }],
    },
  ]}
  notes={[
    { when: "sim.collisions > 0", on: "fail", text: "The fingertips touched the table. They meet 5 cm below the wrist, so for a grip 1 cm up the wrist goes to `y + 0.06`." },
    { when: "'return arm.holding' in sim.source and 'return arm.holding(' not in sim.source", on: "fail", text: "`arm.holding` without brackets is the function itself. Call it: `arm.holding()`." },
    { when: "arm.holding() is None and 'sleep(0.2)' not in sim.source", on: "fail", text: "The fingers take 0.2 s to close. Wait for them before you lift." },
    { when: "arm.holding() is None and 'sleep(0.2)' in sim.source and sim.collisions == 0", on: "fail", text: "The fingers closed above the item. A box is 3 cm tall and a can 4 cm: grip 1 cm above the table." },
  ]}
  hints={[
    "The fingertips meet 5 cm below the wrist. For them to be 1 cm above the surface at height `y`, where must the wrist be?",
    "`pick` should hand back what the fingers hold: `arm.holding()`.",
    "`move_straight(x, y + 0.06, elbow, 0.10)` and `return arm.holding()`",
  ]}
  blankChoices={[
    ["y + 0.05", "y + 0.06", "y + 0.10"],
    ["arm.holding", "True", "arm.holding()"],
  ]}
  starter={`
    from toolbox import ik, move_straight

    # the table top, m
    TABLE = -0.10

    def pick(x, y):
        # Pick up the item standing at x
        # on a surface at height y.
        # Returns the name of what the
        # fingers hold, or None
        if x > 0:
            # elbow up, on the right
            elbow = -1
        else:
            elbow = 1
        arm.grip(False)
        # 8 cm above the grip
        q = ik(x, y + 0.14, elbow)
        arm.move_joints([q[0], q[1]])
        # down: the fingertips meet 1 cm
        # above the surface
        move_straight(x, ___,
                      elbow, 0.10)
        arm.grip(True)
        # the fingers take 0.2 s to close
        sleep(0.2)
        # up: the item's bottom 3 cm
        # above the tops of the bins
        move_straight(x, y + 0.15,
                      elbow, 0.10)
        return ___

    def test(x):
        name = pick(x, TABLE)
        print("Holding:", name)
        sleep(1)
        print("Still holding:",
              arm.holding())

    # Try it
    test(0.23)
  `}
  solution={`
    from toolbox import ik, move_straight

    # the table top, m
    TABLE = -0.10

    def pick(x, y):
        # Pick up the item standing at x
        # on a surface at height y.
        # Returns the name of what the
        # fingers hold, or None
        if x > 0:
            # elbow up, on the right
            elbow = -1
        else:
            elbow = 1
        arm.grip(False)
        # 8 cm above the grip
        q = ik(x, y + 0.14, elbow)
        arm.move_joints([q[0], q[1]])
        # down: the fingertips meet 1 cm
        # above the surface
        move_straight(x, y + 0.06,
                      elbow, 0.10)
        arm.grip(True)
        # the fingers take 0.2 s to close
        sleep(0.2)
        # up: the item's bottom 3 cm
        # above the tops of the bins
        move_straight(x, y + 0.15,
                      elbow, 0.10)
        return arm.holding()

    def test(x):
        name = pick(x, TABLE)
        print("Holding:", name)
        sleep(1)
        print("Still holding:",
              arm.holding())

    # Try it
    test(0.23)
  `}
>
  Turn the sequence into `pick(x, y)`, for any item on any surface.
</CodeLab>
```

| | What happens here | The plan |
| --- | --- | --- |
| The ordered pick | "red box" at 2.76 s | |
| The ordered pick, lifting before the wait | "None": the fingers close 2 cm higher, at the box's top edge | the same |
| Box, Can, Box further out | Held, in 3.76, 3.83 and 3.63 s with the second's wait at the end | "3.6 to 3.8 s" |
| `y + 0.05` | The fingertips touch the table at 1.71, 1.78 and 1.58 s. **The fingers still take the item**, so only "Touch nothing on the way" misses. Note: "The fingertips touched the table. They meet 5 cm below the wrist, so for a grip 1 cm up the wrist goes to `y + 0.06`." | the same note |
| `y + 0.10` | "Holding: None" and "Still holding: None". Note: "The fingers closed above the item. A box is 3 cm tall and a can 4 cm: grip 1 cm above the table." | the same |
| `sleep(0.2)` deleted | Both boxes are missed and the can is held, 1 cm below its top: one case of three passes. Note, in the two that miss: "The fingers take 0.2 s to close. Wait for them before you lift." | the same |
| `return arm.holding` | "Holding: <bound method _Arm.holding of <the arm>>", then "Still holding: red box". Note: "`arm.holding` without brackets is the function itself. Call it: `arm.holding()`." | the same |

- **Pressing down on the table can leave a second touch**: with `y + 0.05` the closing fingers also brush the can ("and there was 1 more touch after that").
- **`return True`**, one of the choices on a phone, prints "Holding: True". No note is about it; the check's own line, "No printed line contains “Holding: red box”", says enough.

## Lesson 9.6's labs

**Step 3 and step 4: the sorting arm.** Five blanks: the plan's three, two of them cut in half. Run practises on Feed 1. "Run all three" is the project: the three feeds one after another, each with the four checks, and all three have to pass.

```mdx
<CodeLab
  id="sorting-arm"
  kind="arm"
  scene="sorting-bench"
  maxTime={180}
  recorder={["state", "grip"]}
  toolbox={["ik", "move_straight", "pick"]}
  saves={["place"]}
  variants={[
    { label: "Feed 1", scene: { feed: { seed: 1 } } },
  ]}
  checks={[
    { type: "expr", python: "sim.sorted == 10", label: "All ten items in the right bins", fail: "{sim.sorted} of 10 went into the right bin." },
    { type: "expr", python: "sim.dropped == 0", label: "Nothing dropped", fail: "{sim.dropped} landed somewhere else than in a bin." },
    { type: "no-collisions" },
    { type: "finish-within", seconds: 180 },
  ]}
  project={{
    label: "Run all three",
    noun: "Feed",
    variants: [
      { label: "Feed 1", scene: { feed: { seed: 1 } } },
      { label: "Feed 2", scene: { feed: { seed: 2 } } },
      { label: "Feed 3", scene: { feed: { seed: 3 } } },
    ],
  }}
  notes={[
    { when: "sim.sorted == 0 and 'arm.set_joints(' in sim.source", on: "fail", text: "Your items fell back onto the pad. `set_joints` starts a move and returns at once; `move_joints` waits until the arm arrives." },
    { when: "sim.collisions > 0 and 'elbow = 1' not in sim.source", on: "fail", text: "On the left, elbow up is 1." },
    { when: "sim.error == 'TypeError' and 'while seen' not in sim.source", on: "error", text: "`arm.look()` returned `None` because the pad was empty. Wait for the next item: keep looking, with `sleep(0.05)` between." },
    { when: "'while seen' in sim.source and sim.source.count('seen = arm.look()') < 2", on: "fail", text: "The loop never gets a new answer. Look again inside it and keep what you get: `seen = arm.look()`." },
    { when: "sim.error == 'KeyError'", on: "error", text: "`task.bins` has one bin per colour. Use `colour`, not the item's full name." },
  ]}
  hints={[
    "Press Run and watch the first item: down on a line, up on a line, a swing, and the fingers open over the bin of its colour?",
    "`arm.look()` returns `None` until an item is on the pad. Keep asking, with `sleep(0.05)` between, until it doesn't.",
    "`task.bins[colour]` is that bin's (x, lip height): pass both to `place`.",
    "`place` must let the swing finish before the fingers open: `arm.move_joints` waits, `arm.set_joints` doesn't.",
  ]}
  blankChoices={[
    ["arm.set_joints([q[0], q[1]])", "arm.move_joints([q[0], q[1]])", "arm.move_joints([x, y])"],
    ["seen is not None", "arm.holding() is None", "seen is None"],
    ["arm.look()", "seen = arm.look()", "seen = None"],
    ["task.bins[name]", "task.bins[kind]", "task.bins[colour]"],
    ["place(x, TABLE)", "place(bin_x, lip_y)", "pick(bin_x, lip_y)"],
  ]}
  starter={`
    from toolbox import (ik, pick,
                         move_straight)

    # the table top, m
    TABLE = -0.10

    def place(x, y):
        # Swing the hand over (x, y) with
        # a joint move and let go, with
        # the bottom of the held item 3 cm
        # above y
        if x > 0:
            elbow = -1
        else:
            elbow = 1
        q = ik(x, y + 0.09, elbow)
        # the joint move
        ___
        arm.grip(False)
        sleep(0.2)

    for k in range(10):
        plot("state", "wait")
        # arm.look() returns None while
        # the pad is empty: keep looking
        # until it sees an item
        seen = arm.look()
        while ___:
            sleep(0.05)
            ___
        colour, kind, x = seen
        plot("state", "pick")
        name = pick(x, TABLE)
        if name is None:
            plot("state", "missed")
            print("Missed the",
                  colour, kind)
        else:
            plot("state", "carry")
            # this colour's bin, then
            # place the item over it
            bin_x, lip_y = ___
            ___
    print("Done at",
          round(clock(), 1), "s")
  `}
  solution={`
    from toolbox import (ik, pick,
                         move_straight)

    # the table top, m
    TABLE = -0.10

    def place(x, y):
        # Swing the hand over (x, y) with
        # a joint move and let go, with
        # the bottom of the held item 3 cm
        # above y
        if x > 0:
            elbow = -1
        else:
            elbow = 1
        q = ik(x, y + 0.09, elbow)
        # the joint move
        arm.move_joints([q[0], q[1]])
        arm.grip(False)
        sleep(0.2)

    for k in range(10):
        plot("state", "wait")
        # arm.look() returns None while
        # the pad is empty: keep looking
        # until it sees an item
        seen = arm.look()
        while seen is None:
            sleep(0.05)
            seen = arm.look()
        colour, kind, x = seen
        plot("state", "pick")
        name = pick(x, TABLE)
        if name is None:
            plot("state", "missed")
            print("Missed the",
                  colour, kind)
        else:
            plot("state", "carry")
            # this colour's bin, then
            # place the item over it
            bin_x, lip_y = task.bins[colour]
            place(bin_x, lip_y)
    print("Done at",
          round(clock(), 1), "s")
  `}
>
  Finish the sort. Press Run to try it on Feed 1, then run all three.
</CodeLab>
```

**Step 5: elbow down over the bins.** Read only, on Feed 1: the reference with −1 on both sides in `place`. The learner's own program is left alone.

```mdx
<PredictPanel
  question="The same sort, with elbow −1 over the bins too. What happens?"
  options={[
    { label: "The same as before", feedback: "On the left, −1 is elbow down." },
    { label: "The shoulder runs out of turn, and some items are let go short of their bins", correct: true },
    { label: "ik returns None", feedback: "The bins are in reach, and `ik` answers for either elbow." },
  ]}
  explain="On each side, use the elbow that is up there: −1 on the right, 1 on the left. The joint move between them flips the elbow, up and over."
>
  <CodeLab
    id="sorting-arm-elbow"
    kind="arm"
    scene="sorting-bench"
    maxTime={180}
    recorder={["state", "grip"]}
    toolbox={["ik", "move_straight", "pick"]}
    variants={[
      { label: "Feed 1", scene: { feed: { seed: 1 } } },
    ]}
    readOnly
    gate="ran"
    starter={`
      from toolbox import (ik, pick,
                           move_straight)

      # the table top, m
      TABLE = -0.10

      def place(x, y):
          # Swing the hand over (x, y) with
          # a joint move and let go, with
          # the bottom of the held item 3 cm
          # above y
          if x > 0:
              elbow = -1
          else:
              elbow = -1
          q = ik(x, y + 0.09, elbow)
          # the joint move
          arm.move_joints([q[0], q[1]])
          arm.grip(False)
          sleep(0.2)

      for k in range(10):
          plot("state", "wait")
          # arm.look() returns None while
          # the pad is empty: keep looking
          # until it sees an item
          seen = arm.look()
          while seen is None:
              sleep(0.05)
              seen = arm.look()
          colour, kind, x = seen
          plot("state", "pick")
          name = pick(x, TABLE)
          if name is None:
              plot("state", "missed")
              print("Missed the",
                    colour, kind)
          else:
              plot("state", "carry")
              # this colour's bin, then
              # place the item over it
              bin_x, lip_y = task.bins[colour]
              place(bin_x, lip_y)
      print("Done at",
            round(clock(), 1), "s")
    `}
  />
</PredictPanel>
```

**Step 6: find a failure.** The clip runs its program when the lesson opens it, so there is no file to record.

```mdx
<ClipQuiz
  id="sorting-arm-drop"
  replay={{
    scene: "sorting-bench",
    duration: 6,
    code: `
      from toolbox import (ik, pick,
                           move_straight)

      # the table top, m
      TABLE = -0.10

      def place(x, y):
          # Swing the hand over (x, y) with
          # a joint move and let go, with
          # the bottom of the held item 3 cm
          # above y
          if x > 0:
              elbow = -1
          else:
              elbow = 1
          q = ik(x, y + 0.09, elbow)
          # the joint move
          arm.set_joints([q[0], q[1]])
          arm.grip(False)
          sleep(0.2)

      for k in range(10):
          plot("state", "wait")
          # arm.look() returns None while
          # the pad is empty: keep looking
          # until it sees an item
          seen = arm.look()
          while seen is None:
              sleep(0.05)
              seen = arm.look()
          colour, kind, x = seen
          plot("state", "pick")
          name = pick(x, TABLE)
          if name is None:
              plot("state", "missed")
              print("Missed the",
                    colour, kind)
          else:
              plot("state", "carry")
              # this colour's bin, then
              # place the item over it
              bin_x, lip_y = task.bins[colour]
              place(bin_x, lip_y)
      print("Done at",
            round(clock(), 1), "s")
    `,
  }}
  lanes={["state", "joints", "grip"]}
  question="Why did the can land back on the pad?"
  options={[
    { label: "The grip was too weak", feedback: "It held the can all the way up. Look at when the fingers opened.", lesson: "holding-on" },
    { label: "`set_joints` starts the swing and returns at once, so the fingers opened before the arm had gone anywhere", correct: true, feedback: "`arm.move_joints` waits until the arm arrives, so the fingers open over the bin.", lesson: "two-views" },
    { label: "The bin was in the wrong place", feedback: "The arm never got there.", lesson: "working-backwards" },
  ]}
  cause={{ t: 2.76, label: "Fingers open: the swing has only begun" }}
/>
```

**Step 7: explain a moment.** On the last run of `sorting-arm`: Feed 1 after Run, and the feed whose chip is chosen after "Run all three".

```mdx
<ExplainMoment
  lab="sorting-arm"
  minWords={15}
  example="Here the arm is nearly straight, pointing up. The swing to the yellow bin turns the elbow from about −90° to +60° in one joint move, so it passes 0°, straight, on the way. A straight line across would pass over the shoulder, where the hand can't go."
/>
```

**Step 8: share it.** The link button is on the lab's own transport. After "Run all three" the link is to the feed in the picture.

**Step 9: a new object.** Feed 1 with a blue bottle on its side as the fourth item. It opens with the learner's own program from `sorting-arm` and can be changed. It has no checks: it is there to be watched, and one run opens the step.

```mdx
<PredictPanel
  question="The fourth item is a bottle lying on its side. What happens to it?"
  options={[
    { label: "It is sorted like the rest", feedback: "Where does your `pick` put the fingertips, and where is the bottle's middle?" },
    { label: "It squirts out of the fingers, and the program carries on with the next item", correct: true },
    { label: "The program stops", feedback: "Your program checks what `pick` returns and looks again after a miss." },
  ]}
  explain="You know the fix from 9.5: grip a lying bottle through its middle, 2 cm up. Add it to your program if you like. Now picture a real sorting line: mugs on their sides, bananas, bags of rice, each needing a rule of its own. The next chapter asks whether a robot can learn what to do from examples instead."
>
  <CodeLab
    id="sorting-arm-bottle"
    kind="arm"
    scene="sorting-bench"
    maxTime={180}
    recorder={["state", "grip"]}
    toolbox={["ik", "move_straight", "pick"]}
    program={{ lab: "sorting-arm" }}
    variants={[
      { label: "Bottle", scene: { feed: { seed: 1, bottle: 4 } }, checks: [] },
    ]}
    gate="ran"
    starter={`
      from toolbox import (ik, pick,
                           move_straight)

      # the table top, m
      TABLE = -0.10

      def place(x, y):
          # Swing the hand over (x, y) with
          # a joint move and let go, with
          # the bottom of the held item 3 cm
          # above y
          if x > 0:
              elbow = -1
          else:
              elbow = 1
          q = ik(x, y + 0.09, elbow)
          # the joint move
          arm.move_joints([q[0], q[1]])
          arm.grip(False)
          sleep(0.2)

      for k in range(10):
          plot("state", "wait")
          # arm.look() returns None while
          # the pad is empty: keep looking
          # until it sees an item
          seen = arm.look()
          while seen is None:
              sleep(0.05)
              seen = arm.look()
          colour, kind, x = seen
          plot("state", "pick")
          name = pick(x, TABLE)
          if name is None:
              plot("state", "missed")
              print("Missed the",
                    colour, kind)
          else:
              plot("state", "carry")
              # this colour's bin, then
              # place the item over it
              bin_x, lip_y = task.bins[colour]
              place(bin_x, lip_y)
      print("Done at",
            round(clock(), 1), "s")
    `}
    solution={`
      from toolbox import (ik, pick,
                           move_straight)

      # the table top, m
      TABLE = -0.10

      def place(x, y):
          # Swing the hand over (x, y) with
          # a joint move and let go, with
          # the bottom of the held item 3 cm
          # above y
          if x > 0:
              elbow = -1
          else:
              elbow = 1
          q = ik(x, y + 0.09, elbow)
          # the joint move
          arm.move_joints([q[0], q[1]])
          arm.grip(False)
          sleep(0.2)

      for k in range(10):
          plot("state", "wait")
          # arm.look() returns None while
          # the pad is empty: keep looking
          # until it sees an item
          seen = arm.look()
          while seen is None:
              sleep(0.05)
              seen = arm.look()
          colour, kind, x = seen
          plot("state", "pick")
          height = TABLE
          if kind == "bottle":
              # through its middle: 2 cm up
              height = TABLE + 0.01
          name = pick(x, height)
          if name is None:
              plot("state", "missed")
              print("Missed the",
                    colour, kind)
          else:
              plot("state", "carry")
              # this colour's bin, then
              # place the item over it
              bin_x, lip_y = task.bins[colour]
              place(bin_x, lip_y)
      print("Done at",
            round(clock(), 1), "s")
    `}
  />
</PredictPanel>
```

| | What happens here | The plan |
| --- | --- | --- |
| The reference | Ten of ten without a touch: Feed 1 in **62.7 s**, Feed 2 in **61.6 s**, Feed 3 in **65.5 s** | 62.4, 61.0 and 61.3 s |
| Straight moves at 0.20 m/s | Ten of ten in about 54, 53 and 57 s | 53.8, 52.4 and 52.7 s |
| A joint move down instead of a line | Ten of ten in about 57, 55 and 59 s, without a touch | 56.3, 54.7 and 55.2 s |
| `arm.set_joints` in `place` | Nothing sorted. The first can falls back onto the pad and is picked up again, ten times, and the program ends at 23.7 s. Note: "Your items fell back onto the pad. `set_joints` starts a move and returns at once; `move_joints` waits until the arm arrives." | the same |
| Elbow −1 on both sides | The shoulder stops at 200° and the arm touches the red bin at 3.8 s, on the way to it, and once for every item after that. As the plan says, only the yellow items reach their bin: the blue ones fall into the red bin and the red ones beside it. So the count is how many yellow items a feed has: 4 on Feed 1, with 4 in a wrong bin and 2 dropped; **6**, 1 and 3 on Feed 2; **2**, 3 and 5 on Feed 3. Note: "On the left, elbow up is 1." | "4 or 5 of ten" in the right bin |
| `arm.look()` once, not in a loop | The first item is sorted; at 5.0 s the pad is empty and Python stops: "TypeError on line 28", "Line 28 uses None as if it held something. …" Note: "`arm.look()` returned `None` because the pad was empty. Wait for the next item: keep looking, with `sleep(0.05)` between." | the same |
| The second look not kept (`arm.look()` alone in the loop) | Not in the plan, and one of the choices on a phone. One item is sorted, then the program waits until 180 s are over. The lab says "Your arm spent the last 175 s in 'wait' and never left it. Every state needs a way out.", and the note "The loop never gets a new answer. Look again inside it and keep what you get: `seen = arm.look()`." | |
| `task.bins[name]` | "KeyError on line 42": "There is no bin called 'red can'. `task.bins` is looked up by colour: 'red', 'blue' or 'yellow'." Note: "`task.bins` has one bin per colour. Use `colour`, not the item's full name." | "a KeyError for 'yellow box'" |
| The clip | The fingers open at 2.76 s and the can is back on the pad at 2.89 s. The cause stands at 2.76 s. | "the box": **Feed 1's first item is a red can**, so the question and the feedback say "can" |
| The bottle | The fourth item. It squirts out as the fingers close, the console says "Missed the blue bottle" at 21.6 s, and the other nine are sorted by 59.3 s | 57.6 s |
| The bottle, with 9.5's fix | `if kind == "bottle":` and a grip through its middle, 2 cm up: ten of ten in 62.6 s, and still ten on the other three feeds. It is the lab's `solution`. | |

- **`sim.dropped` counts items, not falls.** With `set_joints` it is 1, for the one can that lands on the pad ten times.
- **The times are up to 4 s longer than the plan's** on Feed 3, because the plan's numbers came from another model, whose feeds were drawn otherwise: other items, in other places, for other bins. `sim.sorted`, `sim.wrong` and `sim.dropped` add up to ten when every item has landed.
- **A faster arm** is made in lesson 9.5's lab, not here: `move_straight`'s speed is inside `pick`, and the sort imports `pick` from the toolbox. A learner who wants 0.20 m/s changes 0.10 in `holding-on`, passes it again, and comes back.

## How a sort plays

- **It opens at 1×**, a minute long, like every run. The learner has 2×, 4× and 16×, and "Skip to the result". At 4× a feed takes 16 s and each item still can be followed; at 16×, 4 s.
- **"Run all three"** runs the feeds in the background, a tick or a cross on each chip as it finishes, and plays the first one that failed, or Feed 1. The three take under half a second together on a laptop.
- **A replay link to a feed** is about 1,900 characters long, and opens with that feed.

## What is different from the plan, and why

- **9.1's third pose, 9.6's elbow and 9.6's bottle are labs of their own**, inside their `<PredictPanel>`s, so that the prediction comes before the first sight of the run. The elbow step does not ask the learner to change `place`: it shows the change, and leaves their project's program as it was.
- **9.3's step 5 is a `<FlightRecorder>`**, not an `<ArmExplorer replay>`.
- **9.6's `require: 3` is the project's own rule**: every feed has to pass. Run on its own never passes the lab.
- **`BatchRunner` does not drive an arm.** The plan asks for none in this chapter.
