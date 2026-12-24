# Chapter 7's labs, written out

Every code lab of chapter 7, "Where am I?", as MDX that can be pasted into its lesson, with the batches, the clip and the predictions that go round them, and what this simulator really does. One section for each lesson. How each piece works is in [codelab.md](./codelab.md#where-the-robot-thinks-it-is-what-chapter-7-adds): the ghost, dots and clouds, the `estimate` check, labs with no robot, `autopilot`, random starts and pickups, the chapter's rooms, how fast a filter runs, and [things to know](./codelab.md#chapter-7-things-to-know).

- **The numbers** under each lesson are what this simulator gives for the programs written out here, read by the lab's own checks. "The plan" is `docs/curriculum/chapters/07-where-am-i.md`, whose numbers come from another model: quote the column "What happens here".
- **Held by a test.** `scripts/test-where-am-i.mjs` (`pnpm test:where`) runs every lab with its solution, holds the numbers, and reads the labs out of this page: change one here and the test asks for the same change in `src/app/dev/where-am-i/labs.ts`, which `/dev/where-am-i` shows.
- **The lessons are written, and the lesson file is what the learner gets.** 7.4, 7.5 and 7.6 changed their programs for the phone: 7.4 and 7.5 have more and shorter blanks, 7.5 has one more check, and 7.6 starts with seven one-line blanks and 300 guesses. This page keeps the versions the numbers were first measured with. `pnpm test:lessons` runs the lessons' own.
- **Comments sit on their own lines** in the programs, because a phone's code pane holds about 37 characters. The text of each task (the line inside `<CodeLab>`) and of the predictions is a suggestion; the checks, notes and fail texts have been run.

## Lesson 7.1's labs

**Task 1: one move.** The lab is a clean rover. Four blanks; the rest of the program is lesson 6.3's wander for 30 s, with the counting beside it.

```mdx
<CodeLab
  id="dead-reckoning"
  kind="rover"
  scene="dock-room"
  maxTime={60}
  recorder={["est", "wheels"]}
  saves={["update_pose"]}
  checks={[
    { type: "estimate", within: 0.02 },
  ]}
  notes={[
    { when: "update_pose((0, 0, 0), 0, 100)[2] < 0", on: "fail", text: "When only the right wheel rolls, the rover turns left, and left is positive. Your `turn` comes out negative." },
    { when: "update_pose((0, 0, 0), 100, 100)[0] > 0.08", on: "fail", text: "Both wheels rolled {100 * TICK * 100:.1f} cm, and your `update_pose` moved the rover {update_pose((0, 0, 0), 100, 100)[0] * 100:.1f} cm. The middle moves the average of the two." },
    { when: "'update_pose(pose,left,right)' in ''.join(sim.source.split())", on: "fail", text: "`left` and `right` count from the start of the run. Pass the change since the last pass: `left - last_left`." },
  ]}
  hints={[
    "The middle of the rover moves the average of the two wheels. It turns by their difference divided by the wheel base (3.1): right minus left, so a turn to the left is positive.",
    "A move of d at heading θ goes d·cos θ across and d·sin θ up (3.3). In Python: `math.cos(theta)`, with θ in radians, which is what the pose holds.",
    "`d = (left + right) / 2`, `turn = (right - left) / robot.WHEEL_BASE`, `x = x + d * math.cos(theta)`, `y = y + d * math.sin(theta)`",
  ]}
  starter={`
    import math
    import random

    # metres per count: 0.000576
    TICK = (2 * math.pi * robot.WHEEL_RADIUS
            / robot.TICKS_PER_REV)

    def update_pose(pose, left_ticks, right_ticks):
        x, y, theta = pose
        # how far each wheel rolled, m
        left = left_ticks * TICK
        right = right_ticks * TICK
        # how far the middle of the rover moved
        d = ___
        # how far it turned, in radians (3.1)
        turn = ___
        # across, then up (3.3)
        x = x + ___
        y = y + ___
        return (x, y, theta + turn)

    # seconds of wandering
    WANDER = 30

    # where the rover starts: (x, y, theta)
    pose = task.start
    last_left, last_right = robot.encoders()
    state = "explore"
    started = clock()
    turn_time = 0
    while clock() < WANDER:
        left, right = robot.encoders()
        # the move since the last pass
        pose = update_pose(pose, left - last_left,
                           right - last_right)
        last_left, last_right = left, right
        x, y, theta = pose
        # these three draw the ghost
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)

        # the wander from 6.3
        distance = robot.range()
        if state == "explore":
            robot.drive(0.4, 0)
            if distance < 0.30:
                state = "turn"
                started = clock()
                turn_time = random.uniform(0.8, 2.4)
        elif state == "turn":
            robot.drive(0, 2)
            age = clock() - started
            if age > turn_time and distance > 0.45:
                state = "explore"
                started = clock()
        sleep(0.05)
    robot.stop()
  `}
  solution={`
    import math
    import random

    # metres per count: 0.000576
    TICK = (2 * math.pi * robot.WHEEL_RADIUS
            / robot.TICKS_PER_REV)

    def update_pose(pose, left_ticks, right_ticks):
        x, y, theta = pose
        # how far each wheel rolled, m
        left = left_ticks * TICK
        right = right_ticks * TICK
        # how far the middle of the rover moved
        d = (left + right) / 2
        # how far it turned, in radians (3.1)
        turn = (right - left) / robot.WHEEL_BASE
        # across, then up (3.3)
        x = x + d * math.cos(theta)
        y = y + d * math.sin(theta)
        return (x, y, theta + turn)

    # seconds of wandering
    WANDER = 30

    # where the rover starts: (x, y, theta)
    pose = task.start
    last_left, last_right = robot.encoders()
    state = "explore"
    started = clock()
    turn_time = 0
    while clock() < WANDER:
        left, right = robot.encoders()
        # the move since the last pass
        pose = update_pose(pose, left - last_left,
                           right - last_right)
        last_left, last_right = left, right
        x, y, theta = pose
        # these three draw the ghost
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)

        # the wander from 6.3
        distance = robot.range()
        if state == "explore":
            robot.drive(0.4, 0)
            if distance < 0.30:
                state = "turn"
                started = clock()
                turn_time = random.uniform(0.8, 2.4)
        elif state == "turn":
            robot.drive(0, 2)
            age = clock() - started
            if age > turn_time and distance > 0.45:
                state = "explore"
                started = clock()
        sleep(0.05)
    robot.stop()
  `}
>
  Fill in the four blanks of `update_pose`. The violet ghost is where your program thinks the rover is.
</CodeLab>
```

**Task 2: go home.** A program of its own: Task 1's, finished, with `turn_to_face`, the dock's position and the "home" state added, and one blank. So it has no `storageKey` with Task 1 and no `saves`: its `update_pose` is the lesson's, and the learner's own, from Task 1, is the one the toolbox keeps.

```mdx
<CodeLab
  id="dead-reckoning-home"
  kind="rover"
  scene="dock-room"
  maxTime={60}
  recorder={["est", "wheels"]}
  checks={[
    { type: "stopped-in", goal: "dock" },
  ]}
  hints={[
    "Heading hold in 5.3 turned at gain × (setpoint − heading). Here, setpoint − heading is how far the rover must turn to face home.",
    "`turn_to_face(pose, HOME_X, HOME_Y)` gives that angle. Use the gain from 5.3, 3.",
    "`3 * turn_to_face(pose, HOME_X, HOME_Y)`",
  ]}
  starter={`
    import math
    import random

    # metres per count: 0.000576
    TICK = (2 * math.pi * robot.WHEEL_RADIUS
            / robot.TICKS_PER_REV)

    def update_pose(pose, left_ticks, right_ticks):
        x, y, theta = pose
        # how far each wheel rolled, m
        left = left_ticks * TICK
        right = right_ticks * TICK
        # how far the middle of the rover moved
        d = (left + right) / 2
        # how far it turned, in radians (3.1)
        turn = (right - left) / robot.WHEEL_BASE
        # across, then up (3.3)
        x = x + d * math.cos(theta)
        y = y + d * math.sin(theta)
        return (x, y, theta + turn)

    def turn_to_face(pose, x, y):
        # How far to turn, in radians, to face
        # the point (x, y); left is positive.
        # Lesson 7.3 opens this up.
        px, py, theta = pose
        a = math.atan2(y - py, x - px) - theta
        return math.atan2(math.sin(a), math.cos(a))

    # seconds of wandering
    WANDER = 30
    HOME_X, HOME_Y = task.start[0], task.start[1]

    # where the rover starts: (x, y, theta)
    pose = task.start
    last_left, last_right = robot.encoders()
    state = "explore"
    started = clock()
    turn_time = 0
    while True:
        left, right = robot.encoders()
        # the move since the last pass
        pose = update_pose(pose, left - last_left,
                           right - last_right)
        last_left, last_right = left, right
        x, y, theta = pose
        # these three draw the ghost
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)

        if state != "home" and clock() > WANDER:
            state = "home"

        # the wander from 6.3
        distance = robot.range()
        if state == "explore":
            robot.drive(0.4, 0)
            if distance < 0.30:
                state = "turn"
                started = clock()
                turn_time = random.uniform(0.8, 2.4)
        elif state == "turn":
            robot.drive(0, 2)
            age = clock() - started
            if age > turn_time and distance > 0.45:
                state = "explore"
                started = clock()
        elif state == "home":
            distance_home = math.hypot(HOME_X - x,
                                       HOME_Y - y)
            if distance_home < 0.02:
                robot.stop()
                break
            # turn toward home,
            # as heading hold did in 5.3
            robot.drive(min(0.3, 2 * distance_home),
                        ___)
        sleep(0.05)
  `}
  solution={`
    import math
    import random

    # metres per count: 0.000576
    TICK = (2 * math.pi * robot.WHEEL_RADIUS
            / robot.TICKS_PER_REV)

    def update_pose(pose, left_ticks, right_ticks):
        x, y, theta = pose
        # how far each wheel rolled, m
        left = left_ticks * TICK
        right = right_ticks * TICK
        # how far the middle of the rover moved
        d = (left + right) / 2
        # how far it turned, in radians (3.1)
        turn = (right - left) / robot.WHEEL_BASE
        # across, then up (3.3)
        x = x + d * math.cos(theta)
        y = y + d * math.sin(theta)
        return (x, y, theta + turn)

    def turn_to_face(pose, x, y):
        # How far to turn, in radians, to face
        # the point (x, y); left is positive.
        # Lesson 7.3 opens this up.
        px, py, theta = pose
        a = math.atan2(y - py, x - px) - theta
        return math.atan2(math.sin(a), math.cos(a))

    # seconds of wandering
    WANDER = 30
    HOME_X, HOME_Y = task.start[0], task.start[1]

    # where the rover starts: (x, y, theta)
    pose = task.start
    last_left, last_right = robot.encoders()
    state = "explore"
    started = clock()
    turn_time = 0
    while True:
        left, right = robot.encoders()
        # the move since the last pass
        pose = update_pose(pose, left - last_left,
                           right - last_right)
        last_left, last_right = left, right
        x, y, theta = pose
        # these three draw the ghost
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)

        if state != "home" and clock() > WANDER:
            state = "home"

        # the wander from 6.3
        distance = robot.range()
        if state == "explore":
            robot.drive(0.4, 0)
            if distance < 0.30:
                state = "turn"
                started = clock()
                turn_time = random.uniform(0.8, 2.4)
        elif state == "turn":
            robot.drive(0, 2)
            age = clock() - started
            if age > turn_time and distance > 0.45:
                state = "explore"
                started = clock()
        elif state == "home":
            distance_home = math.hypot(HOME_X - x,
                                       HOME_Y - y)
            if distance_home < 0.02:
                robot.stop()
                break
            # turn toward home,
            # as heading hold did in 5.3
            robot.drive(min(0.3, 2 * distance_home),
                        3 * turn_to_face(pose, HOME_X, HOME_Y))
        sleep(0.05)
  `}
>
  After the wander, the rover drives home by its own estimate. Fill in the turn that points it there.
</CodeLab>
```

**Step 8: three real rovers, behind a prediction.** The `storageKey` is Task 2's name, so this lab runs the learner's program from Task 2. The checks are there so that each chip says how far off its rover ended. None of the three can pass, so the lab has `gate="ran"`.

```mdx
<PredictPanel
  question="The same program on three real rovers: tyres a fraction of a percent different, wheels that slip a little. Where do they stop?"
  options={[
    { label: "On the dock, as the clean rover did", feedback: "They would, if their counts matched the ground they covered." },
    { label: "A few centimetres off", feedback: "Watch how far apart the ghost and the rover get during the wander." },
    { label: "Tens of centimetres off", correct: true },
  ]}
  explain="Each rover went exactly where its estimate said home was. The estimate was wrong: its error had been growing since the start, and nothing in the program could notice."
>
  <CodeLab
    id="dead-reckoning-real"
    storageKey="dead-reckoning-home"
    kind="rover"
    scene="dock-room"
    maxTime={60}
    recorder={["est", "wheels"]}
    variants={[
      { label: "Realistic 1", noise: "realistic-1", seed: 1 },
      { label: "Realistic 2", noise: "realistic-2", seed: 2 },
      { label: "Realistic 3", noise: "realistic-3", seed: 3 },
    ]}
    gate="ran"
    checks={[
      { type: "stopped-in", goal: "dock" },
      { type: "estimate", within: 0.02 },
    ]}
    starter={`
      import math
      import random

      # metres per count: 0.000576
      TICK = (2 * math.pi * robot.WHEEL_RADIUS
              / robot.TICKS_PER_REV)

      def update_pose(pose, left_ticks, right_ticks):
          x, y, theta = pose
          # how far each wheel rolled, m
          left = left_ticks * TICK
          right = right_ticks * TICK
          # how far the middle of the rover moved
          d = (left + right) / 2
          # how far it turned, in radians (3.1)
          turn = (right - left) / robot.WHEEL_BASE
          # across, then up (3.3)
          x = x + d * math.cos(theta)
          y = y + d * math.sin(theta)
          return (x, y, theta + turn)

      def turn_to_face(pose, x, y):
          # How far to turn, in radians, to face
          # the point (x, y); left is positive.
          # Lesson 7.3 opens this up.
          px, py, theta = pose
          a = math.atan2(y - py, x - px) - theta
          return math.atan2(math.sin(a), math.cos(a))

      # seconds of wandering
      WANDER = 30
      HOME_X, HOME_Y = task.start[0], task.start[1]

      # where the rover starts: (x, y, theta)
      pose = task.start
      last_left, last_right = robot.encoders()
      state = "explore"
      started = clock()
      turn_time = 0
      while True:
          left, right = robot.encoders()
          # the move since the last pass
          pose = update_pose(pose, left - last_left,
                             right - last_right)
          last_left, last_right = left, right
          x, y, theta = pose
          # these three draw the ghost
          plot("est_x", x)
          plot("est_y", y)
          plot("est_theta", theta)

          if state != "home" and clock() > WANDER:
              state = "home"

          # the wander from 6.3
          distance = robot.range()
          if state == "explore":
              robot.drive(0.4, 0)
              if distance < 0.30:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "turn":
              robot.drive(0, 2)
              age = clock() - started
              if age > turn_time and distance > 0.45:
                  state = "explore"
                  started = clock()
          elif state == "home":
              distance_home = math.hypot(HOME_X - x,
                                         HOME_Y - y)
              if distance_home < 0.02:
                  robot.stop()
                  break
              # turn toward home,
              # as heading hold did in 5.3
              robot.drive(min(0.3, 2 * distance_home),
                          3 * turn_to_face(pose, HOME_X, HOME_Y))
          sleep(0.05)
    `}
  >
    Run your program on the three real rovers.
  </CodeLab>
</PredictPanel>
```

| Task 1 | What the learner sees |
| --- | --- |
| The reference | "Your estimate stayed within 0.3 cm of the truth." |
| `turn` with its sign the wrong way round | Fine until the first turn: "Your estimate was 4 cm from the truth at 6.0 s. At worst, at 15.1 s, it was 2.5 m out." Note: "When only the right wheel rolls, the rover turns left, and left is positive. Your `turn` comes out negative." |
| `d = left + right`, not halved | Outside from the first move, and 2.0 m out by 5.2 s. Note: "Both wheels rolled 5.8 cm, and your `update_pose` moved the rover 11.5 cm. The middle moves the average of the two." |
| `update_pose(pose, left, right)`: the counts since the start on every pass | Already 4 cm at 0.1 s, and 138.5 m at worst: the ghost leaves the room. Note: "`left` and `right` count from the start of the run. Pass the change since the last pass: `left - last_left`." |
| The new heading in the across and up lines | Passes, within 0.2 cm. At 20 passes a second it makes no difference: do not call it wrong. |

| Task 2 and step 8 | What happens here | The plan |
| --- | --- | --- |
| The reference, clean rover | Parks 0.5 cm from the dock's centre at 32.6 s. It touches nothing. | 1 to 2 cm |
| `-3 *` in place of `3 *` | Turns away from home and never gets there: 158 cm away when the time is up at 60 s. | circles |
| Its own position as the target | Drives in circles, 203 cm away at 60 s. | the same |
| A gain of 1 | **Does not park in 60 s.** It swings round the dock and is 18 cm away when the time is up. | "it still parks" |
| Realistic 1, 2, 3: estimate off at 30 s | 34, 1 and 57 cm | 37, 9, 43 cm |
| Realistic 1, 2, 3: stop from the dock | 49, 22 and 69 cm | 43, 38, 68 cm |

Realistic 2 is only 1 cm out when it turns for home, by luck: its two errors cancel at that moment and part again on the way back. Quote the three stops ("about 50, 20 and 70 cm"), not the three at 30 s. The answer to step 8's question, "tens of centimetres", holds for all three.

## Lesson 7.2's labs

**Step 4: heading from the gyro.** The lab opens with the learner's program from 7.1's Task 2 (`storageKey="dead-reckoning-home"`; that lab is on another page) and with 7.1's reference when there is none.

```mdx
<CodeLab
  id="drift-and-landmarks"
  storageKey="dead-reckoning-home"
  kind="rover"
  scene="dock-room"
  maxTime={240}
  recorder={["est", "wheels"]}
  variants={[
    { label: "Realistic 1", noise: "realistic-1", seed: 1 },
    { label: "Realistic 2", noise: "realistic-2", seed: 2 },
    { label: "Realistic 3", noise: "realistic-3", seed: 3 },
  ]}
  checks={[
    { type: "expr", python: "WANDER >= 180", label: "Wander for 3 minutes", fail: "Set `WANDER` to 180 first." },
    { type: "estimate", within: 0.15 },
    { type: "expr", python: "math.hypot(sim.x - task.start[0], sim.y - task.start[1]) < 0.15 and sim.stopped", label: "Park within 15 cm of the dock", fail: "The rover ended {math.hypot(sim.x - task.start[0], sim.y - task.start[1]) * 100:.0f} cm from the dock." },
  ]}
  notes={[
    { when: "'robot.heading()' in sim.source and abs(theta - robot.heading()) < 0.05", on: "fail", text: "The gyro starts at 0. The rover starts facing `task.start[2]` in the room. Add the two." },
    { when: "'robot.heading()' in sim.source and abs(theta - pose[2]) > 0.01", on: "fail", text: "`theta` has the gyro's heading, and `pose` still has the wheels'. Put it back: `pose = (x, y, theta)`." },
  ]}
  hints={[
    "`robot.heading()` is the gyro's heading. Where should it go in your pose?",
    "The gyro starts at 0 when the program starts, but the rover starts facing `task.start[2]` in the room. Add them.",
    "After `update_pose`: `theta = task.start[2] + robot.heading()`, then `pose = (x, y, theta)`.",
  ]}
  starter={`
    import math
    import random

    # metres per count: 0.000576
    TICK = (2 * math.pi * robot.WHEEL_RADIUS
            / robot.TICKS_PER_REV)

    def update_pose(pose, left_ticks, right_ticks):
        x, y, theta = pose
        # how far each wheel rolled, m
        left = left_ticks * TICK
        right = right_ticks * TICK
        # how far the middle of the rover moved
        d = (left + right) / 2
        # how far it turned, in radians (3.1)
        turn = (right - left) / robot.WHEEL_BASE
        # across, then up (3.3)
        x = x + d * math.cos(theta)
        y = y + d * math.sin(theta)
        return (x, y, theta + turn)

    def turn_to_face(pose, x, y):
        # How far to turn, in radians, to face
        # the point (x, y); left is positive.
        # Lesson 7.3 opens this up.
        px, py, theta = pose
        a = math.atan2(y - py, x - px) - theta
        return math.atan2(math.sin(a), math.cos(a))

    # seconds of wandering
    WANDER = 30
    HOME_X, HOME_Y = task.start[0], task.start[1]

    # where the rover starts: (x, y, theta)
    pose = task.start
    last_left, last_right = robot.encoders()
    state = "explore"
    started = clock()
    turn_time = 0
    while True:
        left, right = robot.encoders()
        # the move since the last pass
        pose = update_pose(pose, left - last_left,
                           right - last_right)
        last_left, last_right = left, right
        x, y, theta = pose
        # these three draw the ghost
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)

        if state != "home" and clock() > WANDER:
            state = "home"

        # the wander from 6.3
        distance = robot.range()
        if state == "explore":
            robot.drive(0.4, 0)
            if distance < 0.30:
                state = "turn"
                started = clock()
                turn_time = random.uniform(0.8, 2.4)
        elif state == "turn":
            robot.drive(0, 2)
            age = clock() - started
            if age > turn_time and distance > 0.45:
                state = "explore"
                started = clock()
        elif state == "home":
            distance_home = math.hypot(HOME_X - x,
                                       HOME_Y - y)
            if distance_home < 0.02:
                robot.stop()
                break
            # turn toward home,
            # as heading hold did in 5.3
            robot.drive(min(0.3, 2 * distance_home),
                        3 * turn_to_face(pose, HOME_X, HOME_Y))
        sleep(0.05)
  `}
  solution={`
    import math
    import random

    # metres per count: 0.000576
    TICK = (2 * math.pi * robot.WHEEL_RADIUS
            / robot.TICKS_PER_REV)

    def update_pose(pose, left_ticks, right_ticks):
        x, y, theta = pose
        # how far each wheel rolled, m
        left = left_ticks * TICK
        right = right_ticks * TICK
        # how far the middle of the rover moved
        d = (left + right) / 2
        # how far it turned, in radians (3.1)
        turn = (right - left) / robot.WHEEL_BASE
        # across, then up (3.3)
        x = x + d * math.cos(theta)
        y = y + d * math.sin(theta)
        return (x, y, theta + turn)

    def turn_to_face(pose, x, y):
        # How far to turn, in radians, to face
        # the point (x, y); left is positive.
        # Lesson 7.3 opens this up.
        px, py, theta = pose
        a = math.atan2(y - py, x - px) - theta
        return math.atan2(math.sin(a), math.cos(a))

    # seconds of wandering
    WANDER = 180
    HOME_X, HOME_Y = task.start[0], task.start[1]

    # where the rover starts: (x, y, theta)
    pose = task.start
    last_left, last_right = robot.encoders()
    state = "explore"
    started = clock()
    turn_time = 0
    while True:
        left, right = robot.encoders()
        # the move since the last pass
        x, y, theta = update_pose(
            pose, left - last_left,
            right - last_right)
        # the gyro starts at 0; the rover
        # starts facing task.start[2]
        theta = task.start[2] + robot.heading()
        pose = (x, y, theta)
        last_left, last_right = left, right
        # these three draw the ghost
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)

        if state != "home" and clock() > WANDER:
            state = "home"

        # the wander from 6.3
        distance = robot.range()
        if state == "explore":
            robot.drive(0.4, 0)
            if distance < 0.30:
                state = "turn"
                started = clock()
                turn_time = random.uniform(0.8, 2.4)
        elif state == "turn":
            robot.drive(0, 2)
            age = clock() - started
            if age > turn_time and distance > 0.45:
                state = "explore"
                started = clock()
        elif state == "home":
            distance_home = math.hypot(HOME_X - x,
                                       HOME_Y - y)
            if distance_home < 0.02:
                robot.stop()
                break
            # turn toward home,
            # as heading hold did in 5.3
            robot.drive(min(0.3, 2 * distance_home),
                        3 * turn_to_face(pose, HOME_X, HOME_Y))
        sleep(0.05)
  `}
>
  Use the gyro's heading in place of the wheels', then set `WANDER = 180`.
</CodeLab>
```

**Step 5: twenty rovers, twice.** The first batch runs 7.1's program. Its lab is on another page, and this lesson's lab holds the learner's version of the same program, so the text is written out in the batch. The code is 7.1 Task 2's solution, word for word. **Both need `maxTime`**: a batch's runs stop at 30 s unless told.

```mdx
<BatchRunner
  layout="overlay"
  scene="dock-room"
  program={{ type: "python", code: `
    ...the solution of 7.1's Task 2...
  ` }}
  count={20}
  vary={{ wheelBias: 0.005, wheelSlip: 0.02, gyroDrift: 0.0003 }}
  maxTime={60}
  show={{ endpoints: true, spread: true }}
  miss="goal"
  unit="cm"
  gate="ran"
/>

<BatchRunner
  layout="overlay"
  scene="dock-room"
  program={{ lab: "drift-and-landmarks" }}
  count={20}
  vary={{ wheelBias: 0.005, wheelSlip: 0.02, gyroDrift: 0.0003 }}
  maxTime={240}
  show={{ endpoints: true, spread: true }}
  miss="goal"
  unit="cm"
  gate="ran"
/>
```

The first plays at twice the speed it was driven and the second at eight times, so they last 20 s and 25 s.

**Step 6: ten minutes, behind a prediction.** Read only.

```mdx
<PredictPanel
  question="Ten minutes of wandering, then home, with the gyro's heading. How far from the dock does it stop?"
  options={[
    { label: "Still within 5 cm", feedback: "That would need a gyro that never drifts." },
    { label: "About 20 cm off", correct: true },
    { label: "More than a metre off", feedback: "That was the wheels' heading after 3 minutes. The gyro is far better, but not perfect." },
  ]}
  explain="This gyro drifts about 1° a minute: 10° after 10 minutes, and a wrong heading spoils every move again. Counting better slows drift down. It cannot stop it."
>
  <CodeLab
    id="drift-ten-minutes"
    kind="rover"
    scene="dock-room"
    maxTime={700}
    recorder={["est"]}
    variants={[
      { label: "Realistic 1", noise: "realistic-1", seed: 1 },
      { label: "Realistic 2", noise: "realistic-2", seed: 2 },
      { label: "Realistic 3", noise: "realistic-3", seed: 3 },
    ]}
    readOnly
    gate="ran"
    checks={[
      { type: "stopped-in", goal: "dock" },
    ]}
    starter={`
      import math
      import random

      # metres per count: 0.000576
      TICK = (2 * math.pi * robot.WHEEL_RADIUS
              / robot.TICKS_PER_REV)

      def update_pose(pose, left_ticks, right_ticks):
          x, y, theta = pose
          # how far each wheel rolled, m
          left = left_ticks * TICK
          right = right_ticks * TICK
          # how far the middle of the rover moved
          d = (left + right) / 2
          # how far it turned, in radians (3.1)
          turn = (right - left) / robot.WHEEL_BASE
          # across, then up (3.3)
          x = x + d * math.cos(theta)
          y = y + d * math.sin(theta)
          return (x, y, theta + turn)

      def turn_to_face(pose, x, y):
          # How far to turn, in radians, to face
          # the point (x, y); left is positive.
          # Lesson 7.3 opens this up.
          px, py, theta = pose
          a = math.atan2(y - py, x - px) - theta
          return math.atan2(math.sin(a), math.cos(a))

      # seconds of wandering
      WANDER = 600
      HOME_X, HOME_Y = task.start[0], task.start[1]

      # where the rover starts: (x, y, theta)
      pose = task.start
      last_left, last_right = robot.encoders()
      state = "explore"
      started = clock()
      turn_time = 0
      while True:
          left, right = robot.encoders()
          # the move since the last pass
          x, y, theta = update_pose(
              pose, left - last_left,
              right - last_right)
          # the gyro starts at 0; the rover
          # starts facing task.start[2]
          theta = task.start[2] + robot.heading()
          pose = (x, y, theta)
          last_left, last_right = left, right
          # these three draw the ghost
          plot("est_x", x)
          plot("est_y", y)
          plot("est_theta", theta)

          if state != "home" and clock() > WANDER:
              state = "home"

          # the wander from 6.3
          distance = robot.range()
          if state == "explore":
              robot.drive(0.4, 0)
              if distance < 0.30:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "turn":
              robot.drive(0, 2)
              age = clock() - started
              if age > turn_time and distance > 0.45:
                  state = "explore"
                  started = clock()
          elif state == "home":
              distance_home = math.hypot(HOME_X - x,
                                         HOME_Y - y)
              if distance_home < 0.02:
                  robot.stop()
                  break
              # turn toward home,
              # as heading hold did in 5.3
              robot.drive(min(0.3, 2 * distance_home),
                          3 * turn_to_face(pose, HOME_X, HOME_Y))
          sleep(0.05)
    `}
  >
    The same program, with ten minutes of wandering.
  </CodeLab>
</PredictPanel>
```

| | What happens here | The plan |
| --- | --- | --- |
| The reference, 180 s: stops from the dock, Realistic 1, 2, 3 | 7.9, 6.2 and 13.2 cm | 3.8, 4.0, 5.4 cm |
| Its estimate at its worst | 6.4, 6.1 and 13.0 cm | |
| The clean rover, 180 s | 1.4 cm | |
| The reference with `WANDER` left at 30 | 1.0, 2.6 and 1.7 cm; "Set `WANDER` to 180 first." | 1 to 3 cm |
| The wheels' heading, 180 s | 1.9, 1.1 and 1.5 m | 1.1 to 2.1 m |
| `theta = robot.heading()`, without `task.start[2]` | **Parks as well as the reference does.** The whole estimate is turned about the dock, and home is the one place that does not move. The ghost shows it, and so does the `estimate` check: up to 1.0 m out. Note: "The gyro starts at 0. The rover starts facing `task.start[2]` in the room. Add the two." | "misses the dock by tens of centimetres" |
| `theta` set, `pose` left as it was | The wheels' misses. Note: "`theta` has the gyro's heading, and `pose` still has the wheels'. Put it back: `pose = (x, y, theta)`." | the same |
| Ten minutes | 18, 20 and 20 cm | 19, 21, 23 cm |
| Twenty rovers, wheels' heading, 30 s | 2.5 to 70 cm, 30 cm in the middle. "Average miss 30 cm", "End points up to 119 cm apart". | 7 to 91 cm |
| Twenty rovers, gyro's heading, 180 s | 1.3 to 17 cm, 5 cm in the middle. "Average miss 6 cm", "End points up to 26 cm apart". | 0.4 to 14 cm, 4 in the middle |

Two things moved from the plan. **The pass mark is 15 cm, not 8**: Realistic 3 scrapes along a wall for two seconds at 64 s, its wheels slip, and it ends 13 cm out. And the lab has an **`estimate` check** the plan does not, because without it a program that never adds `task.start[2]` passes.

## Lesson 7.3's labs

**Task 1: `to_world`.** The lesson drives. The program's own estimate is not asked for yet: the dots are drawn from `robot.pose()`.

```mdx
<CodeLab
  id="frames-to-world"
  kind="rover"
  scene="particle-room"
  autopilot={{ type: "wander", speed: 0.3, near: 0.3, clear: 0.45, turn: "random", backOff: 0.3 }}
  maxTime={40}
  recorder={[]}
  saves={["to_world"]}
  checks={[
    { type: "expr", python: "abs(to_world((0.5, 0.2, math.pi / 6), 0.8, math.pi / 3)[0] - 0.5) < 0.001 and abs(to_world((0.5, 0.2, math.pi / 6), 0.8, math.pi / 3)[1] - 1.0) < 0.001", label: "0.80 m at 60° from (0.50, 0.20), facing 30°, lands at (0.50, 1.00)", fail: "`to_world` gave ({to_world((0.5, 0.2, math.pi / 6), 0.8, math.pi / 3)[0]:.2f}, {to_world((0.5, 0.2, math.pi / 6), 0.8, math.pi / 3)[1]:.2f}), not (0.50, 1.00)." },
    { type: "expr", python: "abs(to_world((-0.3, 0.1, math.pi / 2), 0.5, -math.pi / 2)[0] - 0.2) < 0.001 and abs(to_world((-0.3, 0.1, math.pi / 2), 0.5, -math.pi / 2)[1] - 0.1) < 0.001", label: "0.50 m at −90° from (−0.30, 0.10), facing 90°, lands at (0.20, 0.10)", fail: "`to_world` gave ({to_world((-0.3, 0.1, math.pi / 2), 0.5, -math.pi / 2)[0]:.2f}, {to_world((-0.3, 0.1, math.pi / 2), 0.5, -math.pi / 2)[1]:.2f}), not (0.20, 0.10)." },
  ]}
  hints={[
    "In the room, the reading points along θ + angle.",
    "Then across and up from the rover: across is `distance * math.cos(theta + angle)`, up is `distance * math.sin(theta + angle)`. Add them to `x` and `y`.",
    "`return (x + distance * math.cos(theta + angle), y + distance * math.sin(theta + angle))`",
  ]}
  starter={`
    import math

    def to_world(pose, distance, angle):
        # A reading distance m away, angle
        # radians to the left of the nose,
        # as a point in the room
        x, y, theta = pose
        return (___, ___)

    while True:
        # the simulator's truth, for now
        pose = robot.pose()
        scan = robot.scan()
        # every fourth reading: 40° apart
        for i in range(0, 36, 4):
            # RANGE_MAX means it saw nothing
            if scan[i] < robot.RANGE_MAX:
                # reading i points i × 10° left
                angle = i * math.pi / 18
                plot("seen",
                     to_world(pose, scan[i], angle))
        sleep(1)
  `}
  solution={`
    import math

    def to_world(pose, distance, angle):
        # A reading distance m away, angle
        # radians to the left of the nose,
        # as a point in the room
        x, y, theta = pose
        return (x + distance * math.cos(theta + angle),
                y + distance * math.sin(theta + angle))

    while True:
        # the simulator's truth, for now
        pose = robot.pose()
        scan = robot.scan()
        # every fourth reading: 40° apart
        for i in range(0, 36, 4):
            # RANGE_MAX means it saw nothing
            if scan[i] < robot.RANGE_MAX:
                # reading i points i × 10° left
                angle = i * math.pi / 18
                plot("seen",
                     to_world(pose, scan[i], angle))
        sleep(1)
  `}
>
  Write the last line of `to_world`. The lesson drives; your dots draw the room.
</CodeLab>
```

**Task 2: draw from the estimate.** Realistic 1. `update_pose` and `to_world` come from the learner's toolbox, or the course's when a lab was skipped.

```mdx
<CodeLab
  id="frames-from-the-estimate"
  kind="rover"
  scene="particle-room"
  autopilot={{ type: "wander", speed: 0.3, near: 0.3, clear: 0.45, turn: "random", backOff: 0.3 }}
  maxTime={40}
  recorder={["est"]}
  toolbox={["update_pose", "to_world"]}
  variants={[
    { label: "Realistic 1", noise: "realistic-1", seed: 1 },
  ]}
  checks={[
    { type: "estimate", within: 0.05 },
  ]}
  notes={[
    { when: "'to_world(robot.pose()' in ''.join(sim.source.split())", text: "Those dots were drawn from the simulator's truth. Draw them from `pose`, the robot's own estimate." },
    { when: "'to_world(task.start' in ''.join(sim.source.split())", text: "Every reading was drawn as if the rover had never left its start. Which pose does your program think it is at now?" },
  ]}
  hints={[
    "Which pose should the dots be drawn from now?",
    "The one your program keeps up to date: `pose`.",
    "`to_world(pose, scan[i], angle)`",
  ]}
  starter={`
    import math
    from toolbox import update_pose, to_world

    pose = task.start
    last_left, last_right = robot.encoders()
    passes = 0
    while True:
        left, right = robot.encoders()
        x, y, theta = update_pose(
            pose, left - last_left,
            right - last_right)
        # 7.2: heading from the gyro
        theta = task.start[2] + robot.heading()
        pose = (x, y, theta)
        last_left, last_right = left, right
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)
        passes = passes + 1
        # once a second
        if passes % 20 == 0:
            scan = robot.scan()
            for i in range(0, 36, 4):
                if scan[i] < robot.RANGE_MAX:
                    angle = i * math.pi / 18
                    plot("seen",
                         to_world(___, scan[i],
                                  angle))
        sleep(0.05)
  `}
  solution={`
    import math
    from toolbox import update_pose, to_world

    pose = task.start
    last_left, last_right = robot.encoders()
    passes = 0
    while True:
        left, right = robot.encoders()
        x, y, theta = update_pose(
            pose, left - last_left,
            right - last_right)
        # 7.2: heading from the gyro
        theta = task.start[2] + robot.heading()
        pose = (x, y, theta)
        last_left, last_right = left, right
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)
        passes = passes + 1
        # once a second
        if passes % 20 == 0:
            scan = robot.scan()
            for i in range(0, 36, 4):
                if scan[i] < robot.RANGE_MAX:
                    angle = i * math.pi / 18
                    plot("seen",
                         to_world(pose, scan[i],
                                  angle))
        sleep(0.05)
  `}
>
  The dots need a pose, and this time there is no true one to call. Fill in the one your program has.
</CodeLab>
```

After it passes, ask for the gyro line to be deleted and the lab to be run again: the dots smear and the check fails at 5.2 s.

**Task 3: face the post.** No driver: the program turns the rover itself. It has a toolbox, so the starter's `update_pose` is the learner's.

```mdx
<CodeLab
  id="frames-turn-to-face"
  kind="rover"
  scene="particle-room"
  maxTime={10}
  toolbox={["update_pose"]}
  saves={["turn_to_face"]}
  checks={[
    { type: "final-heading", angle: 0.142, tolerance: 0.05, label: "Face the post" },
    { type: "expr", python: "abs(math.degrees(turn_to_face((0, 0, math.radians(170)), -0.985, -0.174)) - 20) < 0.6", label: "From 170°, a point in the direction −170° is 20° to the left", fail: "From 170°, a point in the direction −170° came out as {abs(math.degrees(turn_to_face((0, 0, math.radians(170)), -0.985, -0.174))):.0f}° to the {'left' if math.degrees(turn_to_face((0, 0, math.radians(170)), -0.985, -0.174)) > 0 else 'right'}." },
  ]}
  hints={[
    "From the rover to the post is a move of `x - px` across and `y - py` up.",
    "`math.atan2(up, across)`: up first.",
    "`math.atan2(y - py, x - px)`",
  ]}
  starter={`
    import math
    from toolbox import update_pose

    def turn_to_face(pose, x, y):
        # How far to turn, in radians, to face
        # the point (x, y); left is positive
        px, py, theta = pose
        # which way the point lies from the
        # rover, in the room
        direction = ___
        turn = direction - theta
        # the same turn, between -180° and 180°
        return math.atan2(math.sin(turn),
                          math.cos(turn))

    POST_X, POST_Y = 0.45, -0.45

    pose = task.start
    last_left, last_right = robot.encoders()
    while True:
        left, right = robot.encoders()
        x, y, theta = update_pose(
            pose, left - last_left,
            right - last_right)
        theta = task.start[2] + robot.heading()
        pose = (x, y, theta)
        last_left, last_right = left, right
        turn = turn_to_face(pose, POST_X, POST_Y)
        if abs(turn) < 0.02:
            break
        robot.drive(0, 3 * turn)
        sleep(0.05)
    robot.stop()
  `}
  solution={`
    import math
    from toolbox import update_pose

    def turn_to_face(pose, x, y):
        # How far to turn, in radians, to face
        # the point (x, y); left is positive
        px, py, theta = pose
        # which way the point lies from the
        # rover, in the room
        direction = math.atan2(y - py, x - px)
        turn = direction - theta
        # the same turn, between -180° and 180°
        return math.atan2(math.sin(turn),
                          math.cos(turn))

    POST_X, POST_Y = 0.45, -0.45

    pose = task.start
    last_left, last_right = robot.encoders()
    while True:
        left, right = robot.encoders()
        x, y, theta = update_pose(
            pose, left - last_left,
            right - last_right)
        theta = task.start[2] + robot.heading()
        pose = (x, y, theta)
        last_left, last_right = left, right
        turn = turn_to_face(pose, POST_X, POST_Y)
        if abs(turn) < 0.02:
            break
        robot.drive(0, 3 * turn)
        sleep(0.05)
    robot.stop()
  `}
>
  Write the direction from the rover to the post. The program turns the rover until it faces that way.
</CodeLab>
```

| | What happens here | The plan |
| --- | --- | --- |
| Task 1's reference, 40 s | 361 dots, half of them within 6 mm of a surface | about 350, within 5 mm |
| `angle` alone, without θ | half of them more than 15 cm from any surface | |
| `theta - angle` | half of them more than 12 cm away | |
| Task 2's reference, 40 s | the estimate within 0.7 cm; 349 dots, half within 6 mm | within 2 cm |
| Without the gyro line | "Your estimate was more than 5 cm from the truth at 5.2 s. At worst, at 35.1 s, it was 23 cm out." Half the dots are more than 5 cm from a surface, a tenth more than 16 cm. | 37 cm; 8 cm; 23 cm |
| `task.start` in the blank, or `robot.pose()` | Passes the check, which reads the estimate and not the dots. The lab's note says it: "Every reading was drawn as if the rover had never left its start. …", "Those dots were drawn from the simulator's truth. …" | |
| Task 3's reference | Turns 21° to the right and stops at 9° after 0.95 s ("Facing 9°.") | 22°, 8° |
| `math.atan2(x - px, y - py)` | Ends facing 81° | 82° |
| `math.atan2(y, x)` | Ends facing −44° | −45° |
| `return turn`, the last line left out | Faces the post; the second check fails: "From 170°, a point in the direction −170° came out as 340° to the right." | the same |

## Lesson 7.4's lab

No robot, no picture: `kind="python"`.

```mdx
<CodeLab
  id="belief"
  kind="python"
  checks={[
    { type: "expr", python: "abs(sense([0.1] * 10, True)[1] - 0.214) < 0.001", label: "One doorway reading: each doorway place goes from 0.10 to 0.21", fail: "`sense` gave {sense([0.1] * 10, True)[1]:.2f}, not 0.21." },
    { type: "expr", python: "abs(sum(sense([0.1] * 10, False)) - 1) < 0.000001", label: "The bars still add to 1", fail: "After a wall reading the bars add to {sum(sense([0.1] * 10, False)):.2f}. Divide each by the total." },
    { type: "console", contains: "at place 8", label: "Five readings find the robot at place 8" },
  ]}
  notes={[
    { when: "min(sense([0.1] * 10, True)) == 0", text: "A place that does not fit the reading went to 0, and it can never come back. The sensor is wrong 1 time in 10: keep a little chance." },
  ]}
  hints={[
    "Where the reading fits, multiply by how often the sensor is right. Where it does not, by how often it is wrong.",
    "`RIGHT` and `1 - RIGHT`. Then divide each by the total.",
    "`belief[i] * RIGHT`, `belief[i] * (1 - RIGHT)`, `new[i] / total`",
  ]}
  starter={`
    # the map: doorways at places 1, 4, 5, 8
    DOORS = [False, True, False, False, True,
             True, False, False, True, False]
    # how often the doorway sensor is right
    RIGHT = 0.9

    def sense(belief, saw_door):
        new = []
        for i in range(len(belief)):
            if DOORS[i] == saw_door:
                # the reading fits this place
                new.append(belief[i] * ___)
            else:
                # it does not
                new.append(belief[i] * ___)
        total = sum(new)
        for i in range(len(new)):
            # rescale, so the bars add to 1
            new[i] = ___
        return new

    def move(belief):
        # On one place 8 times in 10,
        # two places 1 in 10, no move 1 in 10.
        # The corridor is a loop.
        n = len(belief)
        new = [0] * n
        for i in range(n):
            new[(i + 1) % n] += belief[i] * 0.8
            new[(i + 2) % n] += belief[i] * 0.1
            new[i] += belief[i] * 0.1
        return new

    def show(belief):
        # The bars as a row of blocks,
        # then the highest
        blocks = "▁▂▃▄▅▆▇█"
        top = max(belief)
        row = ""
        for b in belief:
            row += blocks[int(b / top * 7)]
        print(row, "  highest", round(top, 2),
              "at place", belief.index(top))

    # Try it: the robot starts at place 4 and
    # reads doorway, doorway, wall, wall,
    # doorway as it moves.
    belief = [0.1] * 10
    readings = [True, True, False, False, True]
    for k in range(len(readings)):
        if k > 0:
            belief = move(belief)
        belief = sense(belief, readings[k])
        show(belief)
  `}
  solution={`
    # the map: doorways at places 1, 4, 5, 8
    DOORS = [False, True, False, False, True,
             True, False, False, True, False]
    # how often the doorway sensor is right
    RIGHT = 0.9

    def sense(belief, saw_door):
        new = []
        for i in range(len(belief)):
            if DOORS[i] == saw_door:
                # the reading fits this place
                new.append(belief[i] * RIGHT)
            else:
                # it does not
                new.append(belief[i] * (1 - RIGHT))
        total = sum(new)
        for i in range(len(new)):
            # rescale, so the bars add to 1
            new[i] = new[i] / total
        return new

    def move(belief):
        # On one place 8 times in 10,
        # two places 1 in 10, no move 1 in 10.
        # The corridor is a loop.
        n = len(belief)
        new = [0] * n
        for i in range(n):
            new[(i + 1) % n] += belief[i] * 0.8
            new[(i + 2) % n] += belief[i] * 0.1
            new[i] += belief[i] * 0.1
        return new

    def show(belief):
        # The bars as a row of blocks,
        # then the highest
        blocks = "▁▂▃▄▅▆▇█"
        top = max(belief)
        row = ""
        for b in belief:
            row += blocks[int(b / top * 7)]
        print(row, "  highest", round(top, 2),
              "at place", belief.index(top))

    # Try it: the robot starts at place 4 and
    # reads doorway, doorway, wall, wall,
    # doorway as it moves.
    belief = [0.1] * 10
    readings = [True, True, False, False, True]
    for k in range(len(readings)):
        if k > 0:
            belief = move(belief)
        belief = sense(belief, readings[k])
        show(belief)
  `}
>
  Fill in the three blanks of the sense update. The move is written for you.
</CodeLab>
```

The reference prints, bar for bar as the plan has it and as `<BeliefBars robot={{ start: 4 }}>` counts:

```text
▁█▁▁██▁▁█▁   highest 0.21 at place 1
▁▂▁▁▂█▁▁▂▁   highest 0.49 at place 5
▁▁▂▁▁▁█▂▁▂   highest 0.5 at place 6
▂▁▁▂▁▁▂█▁▁   highest 0.55 at place 7
▁▂▁▁▂▁▁▁█▁   highest 0.63 at place 8
```

| The learner wrote | What the learner sees |
| --- | --- |
| `new[i]` in the last blank: no rescale | "`sense` gave 0.09, not 0.21." and "After a wall reading the bars add to 0.58. Divide each by the total." (The plan says 0.42: that is the sum after a doorway reading, and the check uses a wall.) |
| `belief[i] * 0` where the reading does not fit | "`sense` gave 0.25, not 0.21." Note: "A place that does not fit the reading went to 0, and it can never come back. The sensor is wrong 1 time in 10: keep a little chance." |
| `RIGHT` in both blanks | "`sense` gave 0.10, not 0.21.": the reading made no difference |
| `new[i] / len(new)` | "`sense` gave 0.01, not 0.21." and the bars add to 0.06 |

## Lesson 7.5's labs

**Task 1: the score.** The lesson drives, and the rover is set down at random. `update_pose` comes from the toolbox.

```mdx
<CodeLab
  id="particles"
  kind="rover"
  scene={{ base: "particle-room", start: "random" }}
  noise="realistic-1"
  autopilot={{ type: "wander", speed: 0.3, near: 0.3, clear: 0.45, turn: "random", backOff: 0.3 }}
  maxTime={60}
  recorder={["est"]}
  toolbox={["update_pose"]}
  saves={["score"]}
  variants={[
    { label: "Seed 2", seed: 2 },
    { label: "Seed 3", seed: 3 },
    { label: "Seed 4", seed: 4 },
  ]}
  checks={[
    { type: "estimate", at: 60, within: 0.15, heading: 0.26, label: "Found by 60 s, within 15 cm and 15°" },
  ]}
  notes={[
    { when: "score(1.2, 1.0, 0.1) > 1", on: "fail", text: "A guess that expects 1.20 m scores {score(1.2, 1.0, 0.1):.1f} when the scanner reads 1.00 m, more than a guess that is right. Square the difference, so that too far and too near count the same." },
    { when: "score(1.0, 1.0, 0.1) < 0.99", on: "fail", text: "A guess that expects exactly what the scanner reads scores {score(1.0, 1.0, 0.1):.2f}. It should score 1." },
    { when: "score(1.0, 1.3, 0.1) > 0.9 and score(1.0, 1.0, 0.1) > 0.99", on: "fail", text: "A reading that is off by three spreads still scores {score(1.0, 1.3, 0.1):.2f}. Divide the difference by the spread." },
  ]}
  hints={[
    "How many spreads apart are the two readings? `(measured - expected) / spread`",
    "The score is `math.exp` of minus half that number squared.",
    "`return math.exp(-((measured - expected) / spread) ** 2 / 2)`",
  ]}
  starter={`
    import math
    import random
    from toolbox import update_pose

    # how many guesses
    N = 300
    # score 9 of the 36 readings, 40° apart
    BEAMS = range(0, 36, 4)

    def score(expected, measured, spread):
        # 1 when the reading is what this guess
        # expects, falling toward 0 as they differ
        return ___

    def weight(guess, scan, spread):
        # what a perfect scanner would read from
        # this guess, on the known map
        expected = task.scan_at(guess)
        w = 1
        for i in BEAMS:
            w = w * score(expected[i], scan[i], spread)
        return w

    def show(guesses):
        # Draw the cloud, and plot the estimate:
        # the average position and heading
        plot("particles", guesses)
        sx = 0
        sy = 0
        s = 0
        c = 0
        for x, y, theta in guesses:
            sx += x
            sy += y
            s += math.sin(theta)
            c += math.cos(theta)
        plot("est_x", sx / N)
        plot("est_y", sy / N)
        # add up every guess's arrow: the total
        # points the average way
        plot("est_theta", math.atan2(s, c))

    def localise(spread, fresh):
        guesses = []
        for k in range(N):
            # anywhere on open floor, facing anywhere
            guesses.append(task.random_pose())
        last_left, last_right = robot.encoders()
        while True:
            # 1. Move every guess as the wheels say,
            # each with its own small wobble
            left, right = robot.encoders()
            moved = []
            for g in guesses:
                x, y, theta = update_pose(
                    g, left - last_left,
                    right - last_right)
                moved.append((
                    x + random.gauss(0, 0.01),
                    y + random.gauss(0, 0.01),
                    theta + random.gauss(0, 0.02)))
            last_left, last_right = left, right
            # 2. Weigh every guess by how well it
            # explains the scan
            scan = robot.scan()
            weights = []
            for g in moved:
                weights.append(weight(g, scan, spread))
            if sum(weights) == 0:
                # no guess explains the scan at all:
                # keep them all
                weights = [1] * N
            # 3. Resample: N picks, the heavy guesses
            # more often
            guesses = random.choices(moved, weights, k=N)
            # Fresh guesses go here (Task 2)
            show(guesses)
            sleep(0.25)

    # Try it
    localise(0.10, 0)
  `}
  solution={`
    import math
    import random
    from toolbox import update_pose

    # how many guesses
    N = 300
    # score 9 of the 36 readings, 40° apart
    BEAMS = range(0, 36, 4)

    def score(expected, measured, spread):
        # 1 when the reading is what this guess
        # expects, falling toward 0 as they differ
        return math.exp(-((measured - expected) / spread) ** 2 / 2)

    def weight(guess, scan, spread):
        # what a perfect scanner would read from
        # this guess, on the known map
        expected = task.scan_at(guess)
        w = 1
        for i in BEAMS:
            w = w * score(expected[i], scan[i], spread)
        return w

    def show(guesses):
        # Draw the cloud, and plot the estimate:
        # the average position and heading
        plot("particles", guesses)
        sx = 0
        sy = 0
        s = 0
        c = 0
        for x, y, theta in guesses:
            sx += x
            sy += y
            s += math.sin(theta)
            c += math.cos(theta)
        plot("est_x", sx / N)
        plot("est_y", sy / N)
        # add up every guess's arrow: the total
        # points the average way
        plot("est_theta", math.atan2(s, c))

    def localise(spread, fresh):
        guesses = []
        for k in range(N):
            # anywhere on open floor, facing anywhere
            guesses.append(task.random_pose())
        last_left, last_right = robot.encoders()
        while True:
            # 1. Move every guess as the wheels say,
            # each with its own small wobble
            left, right = robot.encoders()
            moved = []
            for g in guesses:
                x, y, theta = update_pose(
                    g, left - last_left,
                    right - last_right)
                moved.append((
                    x + random.gauss(0, 0.01),
                    y + random.gauss(0, 0.01),
                    theta + random.gauss(0, 0.02)))
            last_left, last_right = left, right
            # 2. Weigh every guess by how well it
            # explains the scan
            scan = robot.scan()
            weights = []
            for g in moved:
                weights.append(weight(g, scan, spread))
            if sum(weights) == 0:
                # no guess explains the scan at all:
                # keep them all
                weights = [1] * N
            # 3. Resample: N picks, the heavy guesses
            # more often
            guesses = random.choices(moved, weights, k=N)
            # Fresh guesses go here (Task 2)
            show(guesses)
            sleep(0.25)

    # Try it
    localise(0.10, 0)
  `}
>
  Write the score: 1 when the two readings agree, falling toward 0 as they differ.
</CodeLab>
```

**Step 7: how strict a score?** The tiles run the lab above, so they need no scene, no checks and no `maxTime`.

```mdx
<PredictPanel
  question="Which spread finds the rover most often?"
  options={[
    { label: "0.01 m, the scanner's own noise", feedback: "Strict sounds careful. Look at what happens in the first second." },
    { label: "0.10 m", correct: true },
    { label: "4 m", feedback: "Then a guess on the wrong side of the room scores nearly as well as the right one." },
  ]}
  explain="Too strict, and the first guess that happens to be near a likely place takes over before better ones can show. Too loose, and every guess scores about the same."
>
  <BatchRunner
    layout="tiles"
    program={{ lab: "particles" }}
    variants={["localise(0.01, 0)", "localise(0.10, 0)", "localise(4.0, 0)"].flatMap((call) =>
      Array.from({ length: 10 }, (_, k) => ({ call, seed: k + 1 })),
    )}
  />
</PredictPanel>
```

**Steps 8 and 9, Task 2: fresh guesses.** One lab for both steps' work: it opens with Task 1's program, "Seed 1" settles on the wrong spot, and the learner repairs it. A step before it can ask for a run as it stands and a press on the "Seed 1" chip.

```mdx
<CodeLab
  id="particles-fresh"
  storageKey="particles"
  kind="rover"
  scene={{ base: "particle-room", start: "random" }}
  noise="realistic-1"
  autopilot={{ type: "wander", speed: 0.3, near: 0.3, clear: 0.45, turn: "random", backOff: 0.3 }}
  maxTime={60}
  recorder={["est"]}
  toolbox={["update_pose"]}
  variants={[
    { label: "Seed 2", seed: 2 },
    { label: "Seed 3", seed: 3 },
    { label: "Seed 4", seed: 4 },
    { label: "Seed 1", seed: 1 },
  ]}
  checks={[
    { type: "estimate", at: 60, within: 0.15, heading: 0.26, label: "Found by 60 s, within 15 cm and 15°" },
  ]}
  notes={[
    { when: "''.join(sim.source.split()).endswith(',0)')", on: "fail", text: "How many fresh guesses does your last line ask for?" },
  ]}
  hints={[
    "Resampling can only copy guesses that are there. Put a few new ones in after it.",
    "`random.randrange(N)` picks which guess to replace. `task.random_pose()` makes the new one.",
    "`for k in range(fresh):` and, under it, `guesses[random.randrange(N)] = task.random_pose()`. Then `localise(0.10, 15)`.",
  ]}
  starter={`
    import math
    import random
    from toolbox import update_pose

    # how many guesses
    N = 300
    # score 9 of the 36 readings, 40° apart
    BEAMS = range(0, 36, 4)

    def score(expected, measured, spread):
        # 1 when the reading is what this guess
        # expects, falling toward 0 as they differ
        return math.exp(-((measured - expected) / spread) ** 2 / 2)

    def weight(guess, scan, spread):
        # what a perfect scanner would read from
        # this guess, on the known map
        expected = task.scan_at(guess)
        w = 1
        for i in BEAMS:
            w = w * score(expected[i], scan[i], spread)
        return w

    def show(guesses):
        # Draw the cloud, and plot the estimate:
        # the average position and heading
        plot("particles", guesses)
        sx = 0
        sy = 0
        s = 0
        c = 0
        for x, y, theta in guesses:
            sx += x
            sy += y
            s += math.sin(theta)
            c += math.cos(theta)
        plot("est_x", sx / N)
        plot("est_y", sy / N)
        # add up every guess's arrow: the total
        # points the average way
        plot("est_theta", math.atan2(s, c))

    def localise(spread, fresh):
        guesses = []
        for k in range(N):
            # anywhere on open floor, facing anywhere
            guesses.append(task.random_pose())
        last_left, last_right = robot.encoders()
        while True:
            # 1. Move every guess as the wheels say,
            # each with its own small wobble
            left, right = robot.encoders()
            moved = []
            for g in guesses:
                x, y, theta = update_pose(
                    g, left - last_left,
                    right - last_right)
                moved.append((
                    x + random.gauss(0, 0.01),
                    y + random.gauss(0, 0.01),
                    theta + random.gauss(0, 0.02)))
            last_left, last_right = left, right
            # 2. Weigh every guess by how well it
            # explains the scan
            scan = robot.scan()
            weights = []
            for g in moved:
                weights.append(weight(g, scan, spread))
            if sum(weights) == 0:
                # no guess explains the scan at all:
                # keep them all
                weights = [1] * N
            # 3. Resample: N picks, the heavy guesses
            # more often
            guesses = random.choices(moved, weights, k=N)
            # Fresh guesses go here (Task 2)
            show(guesses)
            sleep(0.25)

    # Try it
    localise(0.10, 0)
  `}
  solution={`
    import math
    import random
    from toolbox import update_pose

    # how many guesses
    N = 300
    # score 9 of the 36 readings, 40° apart
    BEAMS = range(0, 36, 4)

    def score(expected, measured, spread):
        # 1 when the reading is what this guess
        # expects, falling toward 0 as they differ
        return math.exp(-((measured - expected) / spread) ** 2 / 2)

    def weight(guess, scan, spread):
        # what a perfect scanner would read from
        # this guess, on the known map
        expected = task.scan_at(guess)
        w = 1
        for i in BEAMS:
            w = w * score(expected[i], scan[i], spread)
        return w

    def show(guesses):
        # Draw the cloud, and plot the estimate:
        # the average position and heading
        plot("particles", guesses)
        sx = 0
        sy = 0
        s = 0
        c = 0
        for x, y, theta in guesses:
            sx += x
            sy += y
            s += math.sin(theta)
            c += math.cos(theta)
        plot("est_x", sx / N)
        plot("est_y", sy / N)
        # add up every guess's arrow: the total
        # points the average way
        plot("est_theta", math.atan2(s, c))

    def localise(spread, fresh):
        guesses = []
        for k in range(N):
            # anywhere on open floor, facing anywhere
            guesses.append(task.random_pose())
        last_left, last_right = robot.encoders()
        while True:
            # 1. Move every guess as the wheels say,
            # each with its own small wobble
            left, right = robot.encoders()
            moved = []
            for g in guesses:
                x, y, theta = update_pose(
                    g, left - last_left,
                    right - last_right)
                moved.append((
                    x + random.gauss(0, 0.01),
                    y + random.gauss(0, 0.01),
                    theta + random.gauss(0, 0.02)))
            last_left, last_right = left, right
            # 2. Weigh every guess by how well it
            # explains the scan
            scan = robot.scan()
            weights = []
            for g in moved:
                weights.append(weight(g, scan, spread))
            if sum(weights) == 0:
                # no guess explains the scan at all:
                # keep them all
                weights = [1] * N
            # 3. Resample: N picks, the heavy guesses
            # more often
            guesses = random.choices(moved, weights, k=N)
            # Fresh guesses go here (Task 2)
            for k in range(fresh):
                one = random.randrange(N)
                guesses[one] = task.random_pose()
            show(guesses)
            sleep(0.25)

    # Try it
    localise(0.10, 15)
  `}
>
  After resampling, replace `fresh` of the guesses with new random ones. Then change the last line to `localise(0.10, 15)`.
</CodeLab>
```

**Step 10: picked up.**

```mdx
<BatchRunner
  layout="tiles"
  program={{ lab: "particles-fresh" }}
  variants={["localise(0.10, 0)", "localise(0.10, 15)"].flatMap((call) =>
    Array.from({ length: 10 }, (_, k) => ({ call, seed: k + 1, scene: { pickup: { at: 30 } } })),
  )}
/>
```

| | What happens here | The plan |
| --- | --- | --- |
| Task 1's reference, seeds 1 to 20 | found in 15 of 20 by 30 s and by 60 s; lost: 1, 8, 15, 17, 20 | 13 and 14 of 20 |
| Seeds 2, 3 and 4, the lab's cases | within 0.5 cm at 60 s ("Found at 60 s: 0.5 cm and 0° from the truth.") | seeds 1 to 3 |
| Seed 1, Task 2's lost case | 1.24 m out at 30 s, 1.17 m at 60 s | seed 12: 1.3 and 1.2 m |
| 15 fresh guesses, seeds 1 to 20 | 20 of 20 at 30 s and at 60 s, 1 to 7 cm out | 19 and 20 of 20 |
| 50 guesses, none fresh / 15 fresh | 10 / 5 of 20 | 5 of 20 |
| Step 7: spread 0.02, 0.10, 0.50 m, seeds 1 to 10 | **8, 8 and 8 of 10** | 7, 10, 8 |
| Step 7 as written above: 0.01, 0.10, 4.0 m | 4, 8 and 2 of 10 | |
| Step 10: picked up, none fresh / 15 fresh | 2 / 10 of 10 | 4 / 10 |
| No square in the score | fails all three, 0.5 to 1.3 m out. Note: "A guess that expects 1.20 m scores 7.4 when the scanner reads 1.00 m, more than a guess that is right. Square the difference, so that too far and too near count the same." | fails |
| `abs(measured - expected)` | fails, 1.7 to 3.6 m out. Note: "A guess that expects exactly what the scanner reads scores 0.00. It should score 1." | fails |
| `* spread` in place of `/ spread` | fails, 0.4 to 1.3 m out. Note: "A reading that is off by three spreads still scores 1.00. Divide the difference by the spread." | fails |
| Without the `/ 2` | passes | passes |
| Task 2 with the call left at `localise(0.10, 0)` | Seed 1 fails. Note: "How many fresh guesses does your last line ask for?" | |
| Every guess fresh | all fail | |

**The spread matters less here than in the plan.** Over 60 to 100 seeds with no fresh guesses, the share found is 15% at 0.005 m, 50% at 0.01, 67% at 0.02, 65% at 0.05, 65% at 0.10, 73% at 0.20, 75% at 0.50, 85% at 1.0, 70% at 2.0 and 23% at 4.0. So the lesson's three values are the scanner's own noise, 0.10 m, and something plainly too loose. Do not write that 0.10 is the best: it is in the middle of a wide range that works. The reason to give for not using 0.01 m is the plan's: a guess a few centimetres or a degree out disagrees with the scan by several centimetres.

**The first picture is already a few clumps.** `show(guesses)` comes after the first resample, and by then the cloud is 300 copies of two or three guesses, so the learner sees two or three violet arrows at 0 s and never 300 spread over the floor. `<ParticleView>` shows the scatter; in the lab, say what the first picture is.

## Lesson 7.6's labs

**Steps 3 and 4: the project.** Run code practises on three starts; Run all twenty is the project, and passing it is what opens the step. The second check is not the plan's: see the table.

```mdx
<CodeLab
  id="lost-robot"
  kind="rover"
  scene="lost-flat"
  noise="realistic-1"
  maxTime={60}
  recorder={["est"]}
  toolbox={["update_pose", "score"]}
  variants={[
    { label: "Lost 1", seed: 1 },
    { label: "Lost 2", seed: 2 },
    { label: "Picked up 1", seed: 11, scene: { pickup: { at: 30 } } },
  ]}
  project={{
    label: "Run all twenty",
    noun: "Start",
    variants: [
      ...Array.from({ length: 10 }, (_, k) => ({ label: `Lost ${k + 1}`, seed: k + 1 })),
      ...Array.from({ length: 10 }, (_, k) => ({ label: `Picked up ${k + 1}`, seed: k + 11, scene: { pickup: { at: 30 } } })),
    ],
    require: 16,
  }}
  checks={[
    { type: "estimate", at: 60, within: 0.2, heading: 0.35, label: "Found at 60 s, within 20 cm and 20°" },
    { type: "distance", min: 4, label: "Explores: drives at least 4 m" },
  ]}
  notes={[
    { when: "passes > 5 and last_left == 0 and last_right == 0", on: "fail", text: "`last_left` and `last_right` never changed, so every update moved the guesses by all the counts since the start. Keep the new counts after each update." },
    { when: "FRESH == 0", on: "fail", text: "`FRESH` is 0. Resampling can only copy guesses that are there: a rover set down somewhere else needs a few new ones." },
  ]}
  hints={[
    "Start with the filter alone: fill the first block and put `pass` in the second. The rover stands still, and the cloud should narrow to the few places in the flat that look like where it stands.",
    "In the first block: read the encoders, call `update_filter` with the counts since the last update, keep the new counts, then plot `guesses` and the three `est_` values from `estimate(guesses)`.",
    "Now the wander: 6.3's explore, back up and turn, at the loop's level, so it runs every pass.",
    "Picked-up runs failing? Check `FRESH`. Still short of 20? Try 12 readings (`range(0, 36, 3)`), 500 guesses and the median.",
  ]}
  starter={`
    import math
    import random
    from toolbox import update_pose, score

    # how many guesses
    N = 300
    # which readings to score
    BEAMS = range(0, 36, 4)
    SPREAD = 0.10
    # fresh guesses at each update
    FRESH = 15

    def weight(guess, scan):
        expected = task.scan_at(guess)
        w = 1
        for i in BEAMS:
            w = w * score(expected[i], scan[i], SPREAD)
        return w

    def update_filter(guesses, left_ticks, right_ticks):
        # 7.5's filter as one function: move, weigh,
        # resample, fresh guesses. Returns the new
        # guesses.
        moved = []
        for g in guesses:
            x, y, theta = update_pose(
                g, left_ticks, right_ticks)
            moved.append((
                x + random.gauss(0, 0.01),
                y + random.gauss(0, 0.01),
                theta + random.gauss(0, 0.02)))
        scan = robot.scan()
        weights = []
        for g in moved:
            weights.append(weight(g, scan))
        if sum(weights) == 0:
            weights = [1] * N
        guesses = random.choices(moved, weights, k=N)
        for k in range(FRESH):
            one = random.randrange(N)
            guesses[one] = task.random_pose()
        return guesses

    def estimate(guesses):
        # The average position and heading
        sx = 0
        sy = 0
        s = 0
        c = 0
        for x, y, theta in guesses:
            sx += x
            sy += y
            s += math.sin(theta)
            c += math.cos(theta)
        return (sx / N, sy / N, math.atan2(s, c))

    guesses = []
    for k in range(N):
        guesses.append(task.random_pose())
    last_left, last_right = robot.encoders()
    passes = 0
    state = "explore"
    started = clock()
    turn_time = 0
    while True:
        passes = passes + 1
        if passes % 5 == 0:
            # Four times a second: update the filter,
            # then plot the cloud and the estimate
            ___
        # Twenty times a second: the wander from 6.3
        # (explore, back up, turn)
        ___
        sleep(0.05)
  `}
  solution={`
    import math
    import random
    from toolbox import update_pose, score

    # how many guesses
    N = 500
    # which readings to score
    BEAMS = range(0, 36, 3)
    SPREAD = 0.10
    # fresh guesses at each update
    FRESH = 15

    def weight(guess, scan):
        expected = task.scan_at(guess)
        w = 1
        for i in BEAMS:
            w = w * score(expected[i], scan[i], SPREAD)
        return w

    def update_filter(guesses, left_ticks, right_ticks):
        # 7.5's filter as one function: move, weigh,
        # resample, fresh guesses. Returns the new
        # guesses.
        moved = []
        for g in guesses:
            x, y, theta = update_pose(
                g, left_ticks, right_ticks)
            moved.append((
                x + random.gauss(0, 0.01),
                y + random.gauss(0, 0.01),
                theta + random.gauss(0, 0.02)))
        scan = robot.scan()
        weights = []
        for g in moved:
            weights.append(weight(g, scan))
        if sum(weights) == 0:
            weights = [1] * N
        guesses = random.choices(moved, weights, k=N)
        for k in range(FRESH):
            one = random.randrange(N)
            guesses[one] = task.random_pose()
        return guesses

    def estimate(guesses):
        # The middle x, the middle y (4.3)
        # and the average heading
        xs = []
        ys = []
        s = 0
        c = 0
        for x, y, theta in guesses:
            xs.append(x)
            ys.append(y)
            s += math.sin(theta)
            c += math.cos(theta)
        xs = sorted(xs)
        ys = sorted(ys)
        return (xs[N // 2], ys[N // 2],
                math.atan2(s, c))

    guesses = []
    for k in range(N):
        guesses.append(task.random_pose())
    last_left, last_right = robot.encoders()
    passes = 0
    state = "explore"
    started = clock()
    turn_time = 0
    while True:
        passes = passes + 1
        if passes % 5 == 0:
            # Four times a second: update the filter,
            # then plot the cloud and the estimate
            left, right = robot.encoders()
            guesses = update_filter(
                guesses, left - last_left,
                right - last_right)
            last_left, last_right = left, right
            x, y, theta = estimate(guesses)
            plot("particles", guesses)
            plot("est_x", x)
            plot("est_y", y)
            plot("est_theta", theta)
        # Twenty times a second: the wander from 6.3
        # (explore, back up, turn)
        distance = robot.range()
        if state == "explore":
            robot.led(0, 1, 0)
            robot.drive(0.3, 0)
            if robot.bumper():
                state = "back up"
                started = clock()
            elif distance < 0.30:
                state = "turn"
                started = clock()
                turn_time = random.uniform(0.8, 2.4)
        elif state == "back up":
            robot.led(1, 0, 0)
            robot.drive(-0.2, 0)
            if clock() - started > 0.3:
                state = "turn"
                started = clock()
                turn_time = random.uniform(0.8, 2.4)
        elif state == "turn":
            robot.led(1, 0.6, 0)
            robot.drive(0, 2)
            age = clock() - started
            if age > turn_time and distance > 0.45:
                state = "explore"
                started = clock()
        sleep(0.05)
  `}
>
  Fill in the two gaps and get the three practice starts to pass. Then press Run all twenty.
</CodeLab>
```

**Step 5: average or middle?** The same program (`storageKey`), behind a prediction. The third check asks `estimate` for the pose of a cloud with 15 far guesses, which an average moves and a middle does not. In this lab a learner whose reference already takes the median passes at once.

```mdx
<PredictPanel
  question="15 fresh guesses are scattered over the flat at every update. Which comes closer to the rover: the cloud's average, or its middle x and middle y?"
  options={[
    { label: "The average", feedback: "Where are the fresh guesses? All over the flat." },
    { label: "The middle", correct: true },
    { label: "No difference", feedback: "15 guesses in 300 is 5%. Far from the rover, they pull the average a long way." },
  ]}
  explain="Fresh guesses are like 4.3's wild readings: few, but far off, and they drag the average toward the middle of the flat. The median ignores how far off they are."
>
  <CodeLab
    id="lost-robot-middle"
    storageKey="lost-robot"
    kind="rover"
    scene="lost-flat"
    noise="realistic-1"
    maxTime={60}
    recorder={["est"]}
    toolbox={["update_pose", "score"]}
    variants={[
      { label: "Lost 1", seed: 1 },
      { label: "Lost 2", seed: 2 },
      { label: "Picked up 1", seed: 11, scene: { pickup: { at: 30 } } },
    ]}
    project={{
      label: "Run all twenty",
      noun: "Start",
      variants: [
        ...Array.from({ length: 10 }, (_, k) => ({ label: `Lost ${k + 1}`, seed: k + 1 })),
        ...Array.from({ length: 10 }, (_, k) => ({ label: `Picked up ${k + 1}`, seed: k + 11, scene: { pickup: { at: 30 } } })),
      ],
      require: 16,
    }}
    checks={[
      { type: "estimate", at: 60, within: 0.2, heading: 0.35, label: "Found at 60 s, within 20 cm and 20°" },
      { type: "distance", min: 4, label: "Explores: drives at least 4 m" },
      { type: "expr", python: "abs(estimate([(0, 0, 0)] * (N - 15) + [(1, 1, 0)] * 15)[0]) < 0.001 and abs(estimate([(0, 0, 0)] * (N - 15) + [(1, 1, 0)] * 15)[1]) < 0.001", label: "`estimate` gives the middle x and the middle y", fail: "With 15 of the guesses a metre away, `estimate` moved {estimate([(0, 0, 0)] * (N - 15) + [(1, 1, 0)] * 15)[0] * 100:.0f} cm. The middle one would not move." },
    ]}
    notes={[
      { when: "passes > 5 and last_left == 0 and last_right == 0", on: "fail", text: "`last_left` and `last_right` never changed, so every update moved the guesses by all the counts since the start. Keep the new counts after each update." },
      { when: "FRESH == 0", on: "fail", text: "`FRESH` is 0. Resampling can only copy guesses that are there: a rover set down somewhere else needs a few new ones." },
    ]}
    hints={[
      "4.3 took the middle of five readings: sort them, then pick the one half way along. Here, sort the x of every guess.",
      "Two lists, `xs` and `ys`: append each guess's x and y in the loop. After the loop, `xs = sorted(xs)`, and the middle one is `xs[N // 2]`.",
      "`return (xs[N // 2], ys[N // 2], math.atan2(s, c))`",
    ]}
    starter={`
      import math
      import random
      from toolbox import update_pose, score

      # how many guesses
      N = 300
      # which readings to score
      BEAMS = range(0, 36, 4)
      SPREAD = 0.10
      # fresh guesses at each update
      FRESH = 15

      def weight(guess, scan):
          expected = task.scan_at(guess)
          w = 1
          for i in BEAMS:
              w = w * score(expected[i], scan[i], SPREAD)
          return w

      def update_filter(guesses, left_ticks, right_ticks):
          # 7.5's filter as one function: move, weigh,
          # resample, fresh guesses. Returns the new
          # guesses.
          moved = []
          for g in guesses:
              x, y, theta = update_pose(
                  g, left_ticks, right_ticks)
              moved.append((
                  x + random.gauss(0, 0.01),
                  y + random.gauss(0, 0.01),
                  theta + random.gauss(0, 0.02)))
          scan = robot.scan()
          weights = []
          for g in moved:
              weights.append(weight(g, scan))
          if sum(weights) == 0:
              weights = [1] * N
          guesses = random.choices(moved, weights, k=N)
          for k in range(FRESH):
              one = random.randrange(N)
              guesses[one] = task.random_pose()
          return guesses

      def estimate(guesses):
          # The average position and heading
          sx = 0
          sy = 0
          s = 0
          c = 0
          for x, y, theta in guesses:
              sx += x
              sy += y
              s += math.sin(theta)
              c += math.cos(theta)
          return (sx / N, sy / N, math.atan2(s, c))

      guesses = []
      for k in range(N):
          guesses.append(task.random_pose())
      last_left, last_right = robot.encoders()
      passes = 0
      state = "explore"
      started = clock()
      turn_time = 0
      while True:
          passes = passes + 1
          if passes % 5 == 0:
              # Four times a second: update the filter,
              # then plot the cloud and the estimate
              left, right = robot.encoders()
              guesses = update_filter(
                  guesses, left - last_left,
                  right - last_right)
              last_left, last_right = left, right
              x, y, theta = estimate(guesses)
              plot("particles", guesses)
              plot("est_x", x)
              plot("est_y", y)
              plot("est_theta", theta)
          # Twenty times a second: the wander from 6.3
          # (explore, back up, turn)
          distance = robot.range()
          if state == "explore":
              robot.led(0, 1, 0)
              robot.drive(0.3, 0)
              if robot.bumper():
                  state = "back up"
                  started = clock()
              elif distance < 0.30:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "back up":
              robot.led(1, 0, 0)
              robot.drive(-0.2, 0)
              if clock() - started > 0.3:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "turn":
              robot.led(1, 0.6, 0)
              robot.drive(0, 2)
              age = clock() - started
              if age > turn_time and distance > 0.45:
                  state = "explore"
                  started = clock()
          sleep(0.05)
    `}
    solution={`
      import math
      import random
      from toolbox import update_pose, score

      # how many guesses
      N = 300
      # which readings to score
      BEAMS = range(0, 36, 4)
      SPREAD = 0.10
      # fresh guesses at each update
      FRESH = 15

      def weight(guess, scan):
          expected = task.scan_at(guess)
          w = 1
          for i in BEAMS:
              w = w * score(expected[i], scan[i], SPREAD)
          return w

      def update_filter(guesses, left_ticks, right_ticks):
          # 7.5's filter as one function: move, weigh,
          # resample, fresh guesses. Returns the new
          # guesses.
          moved = []
          for g in guesses:
              x, y, theta = update_pose(
                  g, left_ticks, right_ticks)
              moved.append((
                  x + random.gauss(0, 0.01),
                  y + random.gauss(0, 0.01),
                  theta + random.gauss(0, 0.02)))
          scan = robot.scan()
          weights = []
          for g in moved:
              weights.append(weight(g, scan))
          if sum(weights) == 0:
              weights = [1] * N
          guesses = random.choices(moved, weights, k=N)
          for k in range(FRESH):
              one = random.randrange(N)
              guesses[one] = task.random_pose()
          return guesses

      def estimate(guesses):
          # The middle x, the middle y (4.3)
          # and the average heading
          xs = []
          ys = []
          s = 0
          c = 0
          for x, y, theta in guesses:
              xs.append(x)
              ys.append(y)
              s += math.sin(theta)
              c += math.cos(theta)
          xs = sorted(xs)
          ys = sorted(ys)
          return (xs[N // 2], ys[N // 2],
                  math.atan2(s, c))

      guesses = []
      for k in range(N):
          guesses.append(task.random_pose())
      last_left, last_right = robot.encoders()
      passes = 0
      state = "explore"
      started = clock()
      turn_time = 0
      while True:
          passes = passes + 1
          if passes % 5 == 0:
              # Four times a second: update the filter,
              # then plot the cloud and the estimate
              left, right = robot.encoders()
              guesses = update_filter(
                  guesses, left - last_left,
                  right - last_right)
              last_left, last_right = left, right
              x, y, theta = estimate(guesses)
              plot("particles", guesses)
              plot("est_x", x)
              plot("est_y", y)
              plot("est_theta", theta)
          # Twenty times a second: the wander from 6.3
          # (explore, back up, turn)
          distance = robot.range()
          if state == "explore":
              robot.led(0, 1, 0)
              robot.drive(0.3, 0)
              if robot.bumper():
                  state = "back up"
                  started = clock()
              elif distance < 0.30:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "back up":
              robot.led(1, 0, 0)
              robot.drive(-0.2, 0)
              if clock() - started > 0.3:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "turn":
              robot.led(1, 0.6, 0)
              robot.drive(0, 2)
              age = clock() - started
              if age > turn_time and distance > 0.45:
                  state = "explore"
                  started = clock()
          sleep(0.05)
    `}
  >
    Change `estimate` to return the middle x and the middle y, and run all twenty again.
  </CodeLab>
</PredictPanel>
```

**Step 6: the clip.** Seed 25 is the start where the pickup is easiest to see: set down 1.6 m away, the ghost left by the table. The clip's program has its own `update_pose` and `score`, so that a learner's toolbox cannot change the run.

```mdx
<ClipQuiz
  id="lost-robot-pickup"
  replay={{
    scene: { base: "lost-flat", pickup: { at: 30 } },
    noise: "realistic-1",
    seed: 25,
    duration: 60,
    code: `
      import math
      import random

      TICK = (2 * math.pi * robot.WHEEL_RADIUS
              / robot.TICKS_PER_REV)

      def update_pose(pose, left_ticks, right_ticks):
          x, y, theta = pose
          left = left_ticks * TICK
          right = right_ticks * TICK
          d = (left + right) / 2
          turn = (right - left) / robot.WHEEL_BASE
          x = x + d * math.cos(theta)
          y = y + d * math.sin(theta)
          return (x, y, theta + turn)

      def score(expected, measured, spread):
          return math.exp(-((measured - expected) / spread) ** 2 / 2)

      # how many guesses
      N = 300
      # which readings to score
      BEAMS = range(0, 36, 4)
      SPREAD = 0.10
      # fresh guesses at each update
      FRESH = 0

      def weight(guess, scan):
          expected = task.scan_at(guess)
          w = 1
          for i in BEAMS:
              w = w * score(expected[i], scan[i], SPREAD)
          return w

      def update_filter(guesses, left_ticks, right_ticks):
          # 7.5's filter as one function: move, weigh,
          # resample, fresh guesses. Returns the new
          # guesses.
          moved = []
          for g in guesses:
              x, y, theta = update_pose(
                  g, left_ticks, right_ticks)
              moved.append((
                  x + random.gauss(0, 0.01),
                  y + random.gauss(0, 0.01),
                  theta + random.gauss(0, 0.02)))
          scan = robot.scan()
          weights = []
          for g in moved:
              weights.append(weight(g, scan))
          if sum(weights) == 0:
              weights = [1] * N
          guesses = random.choices(moved, weights, k=N)
          for k in range(FRESH):
              one = random.randrange(N)
              guesses[one] = task.random_pose()
          return guesses

      def estimate(guesses):
          # The average position and heading
          sx = 0
          sy = 0
          s = 0
          c = 0
          for x, y, theta in guesses:
              sx += x
              sy += y
              s += math.sin(theta)
              c += math.cos(theta)
          return (sx / N, sy / N, math.atan2(s, c))

      guesses = []
      for k in range(N):
          guesses.append(task.random_pose())
      last_left, last_right = robot.encoders()
      passes = 0
      state = "explore"
      started = clock()
      turn_time = 0
      while True:
          passes = passes + 1
          if passes % 5 == 0:
              # Four times a second: update the filter,
              # then plot the cloud and the estimate
              left, right = robot.encoders()
              guesses = update_filter(
                  guesses, left - last_left,
                  right - last_right)
              last_left, last_right = left, right
              x, y, theta = estimate(guesses)
              plot("particles", guesses)
              plot("est_x", x)
              plot("est_y", y)
              plot("est_theta", theta)
          # Twenty times a second: the wander from 6.3
          # (explore, back up, turn)
          distance = robot.range()
          if state == "explore":
              robot.led(0, 1, 0)
              robot.drive(0.3, 0)
              if robot.bumper():
                  state = "back up"
                  started = clock()
              elif distance < 0.30:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "back up":
              robot.led(1, 0, 0)
              robot.drive(-0.2, 0)
              if clock() - started > 0.3:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "turn":
              robot.led(1, 0.6, 0)
              robot.drive(0, 2)
              age = clock() - started
              if age > turn_time and distance > 0.45:
                  state = "explore"
                  started = clock()
          sleep(0.05)
    `,
  }}
  lanes={["est", "range"]}
  question="The rover is picked up at 30 s and set down somewhere else. Why did the estimate stay where it was?"
  options={[
    { label: "There were no guesses near the new place, and resampling can only copy what is there", correct: true, feedback: "`FRESH` is 0 in this program. Every guess was a copy of one near the old place.", lesson: "particles" },
    { label: "The scanner stopped working", feedback: "Its readings changed at once. Look at the scan as the rover is set down.", lesson: "scans" },
    { label: "The rover was not moved far enough", feedback: "It was set down 1.6 m away, far from every guess." },
  ]}
  cause={{ t: 30.5, label: "Set down 1.6 m away. Every guess is still by the table, and only copies of those can come next." }}
/>
```

**Step 9: go to the dock, behind a prediction.** Read only.

```mdx
<PredictPanel
  question="From 60 s on, the rover faces the dock and drives. What happens?"
  options={[
    { label: "It drives to the dock", feedback: "Draw the straight line from the rover to the dock." },
    { label: "It meets the bookshelf and stays there", correct: true },
    { label: "It gets lost again", feedback: "Its estimate stays good. Something else goes wrong." },
  ]}
  explain="It knows exactly where it is and exactly where the dock is. Facing the goal and driving is not a plan. To get round the bookshelf it needs a route, worked out from the map before it moves."
>
  <CodeLab
    id="lost-robot-dock"
    kind="rover"
    scene="lost-flat"
    noise="realistic-1"
    maxTime={120}
    recorder={["est", "bumper"]}
    toolbox={["update_pose", "score"]}
    variants={[
      { label: "Lost 3", seed: 3 },
    ]}
    readOnly
    gate="ran"
    checks={[
      { type: "estimate", at: 120, within: 0.2, heading: 0.35, label: "Knows where it is at 120 s" },
      { type: "reach", goal: "dock" },
    ]}
    starter={`
      import math
      import random
      from toolbox import update_pose, score

      # how many guesses
      N = 500
      # which readings to score
      BEAMS = range(0, 36, 3)
      SPREAD = 0.10
      # fresh guesses at each update
      FRESH = 15

      def weight(guess, scan):
          expected = task.scan_at(guess)
          w = 1
          for i in BEAMS:
              w = w * score(expected[i], scan[i], SPREAD)
          return w

      def update_filter(guesses, left_ticks, right_ticks):
          # 7.5's filter as one function: move, weigh,
          # resample, fresh guesses. Returns the new
          # guesses.
          moved = []
          for g in guesses:
              x, y, theta = update_pose(
                  g, left_ticks, right_ticks)
              moved.append((
                  x + random.gauss(0, 0.01),
                  y + random.gauss(0, 0.01),
                  theta + random.gauss(0, 0.02)))
          scan = robot.scan()
          weights = []
          for g in moved:
              weights.append(weight(g, scan))
          if sum(weights) == 0:
              weights = [1] * N
          guesses = random.choices(moved, weights, k=N)
          for k in range(FRESH):
              one = random.randrange(N)
              guesses[one] = task.random_pose()
          return guesses

      def estimate(guesses):
          # The middle x, the middle y (4.3)
          # and the average heading
          xs = []
          ys = []
          s = 0
          c = 0
          for x, y, theta in guesses:
              xs.append(x)
              ys.append(y)
              s += math.sin(theta)
              c += math.cos(theta)
          xs = sorted(xs)
          ys = sorted(ys)
          return (xs[N // 2], ys[N // 2],
                  math.atan2(s, c))

      def turn_to_face(pose, x, y):
          px, py, theta = pose
          a = math.atan2(y - py, x - px) - theta
          return math.atan2(math.sin(a), math.cos(a))

      DOCK_X, DOCK_Y = 1.00, -0.75

      guesses = []
      for k in range(N):
          guesses.append(task.random_pose())
      last_left, last_right = robot.encoders()
      passes = 0
      state = "explore"
      started = clock()
      turn_time = 0
      while True:
          passes = passes + 1
          if passes % 5 == 0:
              # Four times a second: update the filter,
              # then plot the cloud and the estimate
              left, right = robot.encoders()
              if state == "dock" and robot.bumper():
                  # pressed against something: the
                  # wheels turn, the rover does not
                  last_left, last_right = left, right
              guesses = update_filter(
                  guesses, left - last_left,
                  right - last_right)
              last_left, last_right = left, right
              x, y, theta = estimate(guesses)
              plot("particles", guesses)
              plot("est_x", x)
              plot("est_y", y)
              plot("est_theta", theta)
          # Twenty times a second: the wander from 6.3
          # (explore, back up, turn)
          if state != "dock" and clock() > 60:
              state = "dock"
          distance = robot.range()
          if state == "explore":
              robot.led(0, 1, 0)
              robot.drive(0.3, 0)
              if robot.bumper():
                  state = "back up"
                  started = clock()
              elif distance < 0.30:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "back up":
              robot.led(1, 0, 0)
              robot.drive(-0.2, 0)
              if clock() - started > 0.3:
                  state = "turn"
                  started = clock()
                  turn_time = random.uniform(0.8, 2.4)
          elif state == "turn":
              robot.led(1, 0.6, 0)
              robot.drive(0, 2)
              age = clock() - started
              if age > turn_time and distance > 0.45:
                  state = "explore"
                  started = clock()
          elif state == "dock":
              # face the dock and drive
              pose = (x, y, theta)
              robot.drive(0.3, 3 * turn_to_face(
                  pose, DOCK_X, DOCK_Y))
          sleep(0.05)
    `}
  >
    The reference, with a “dock” state from 60 s on. Run it and watch what happens then.
  </CodeLab>
</PredictPanel>
```

| | What happens here | The plan |
| --- | --- | --- |
| The reference: 500 guesses, 12 readings, the median | 19 of 20: all ten "Lost", nine of the "Picked up". Every one of the 19 within 1.3 cm and 1°. The one that fails is "Picked up 2", 89 cm out. | 20 of 20 within 2 cm |
| 7.5's settings, the average | 19 of 20, 1.4 to 6.4 cm out | 20 of 20, the worst 19 cm |
| 7.5's settings, the median | 19 of 20, 0.2 to 1.4 cm out | 20 of 20, the worst 16 cm |
| Step 5, the ten "Lost" starts | average 1.7 to 6.4 cm, median 0.2 to 1.4 cm | 1 to 7 cm, within 1 cm |
| `FRESH = 0` | 7 of 20: four "Lost", three "Picked up" | 5 of 20 |
| `last_left`, `last_right` never kept | 0 of 20. Note: "`last_left` and `last_right` never changed, so every update moved the guesses by all the counts since the start. Keep the new counts after each update." | fails |
| The counts of one pass, not of five | 2 of 20 | most fail |
| The wander inside the `if` block | 17 of 20 | "usually still passes" |
| The filter alone, the wander left as `pass` | **15 of 20 would pass on the estimate alone**, because a rover that stands still or is only spun on the spot can often work out where it is. That is why the lab also asks for 4 m of driving. The reference drives 8 to 11 m. | |
| Step 9, seed 3 | Drives at the dock from 60 s, meets the bookshelf and slides along it to (0.33, −0.75), 67 cm from the dock: "Found at 120 s: 2 cm and 1° from the truth." and "The rover never reached “Dock”. It came within 59 cm of it." | (0.33, −0.73), 0.7 m short |
| Step 9, seeds 1 to 20 | 13 end there, one is stuck lower on the same side, six dock (1, 5, 8, 9, 13, 19) | 14 and 6 |

- **Step 9's program is not quite the plan's.** Pressed against the bookshelf the wheels keep turning, and a filter that believes them drives its guesses on through the wall and loses its place. The program above leaves the counts out while the bumper is pressed in the "dock" state, which is what keeps "it knows exactly where it is" true. Seeds 2, 4, 11, 15 and 18 end the way seed 3 does.
- **Pickup distances.** "Picked up 1" to "Picked up 10" are set down 15 to 188 cm from where they were lifted: the new place is drawn from the whole floor, not from far away. Other clips for step 6, with `FRESH = 0` and a pickup of more than a metre: seeds 10, 21, 24, 30, 31, 38, 50, 55 and 59.
- **On a phone** the two gaps of the starter are whole blocks, and a phone's blank field takes one line. A learner on a phone needs "Edit here" to type them; the lab says so under the code.
