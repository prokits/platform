/**
 * Chapter 6's programs, as docs/curriculum/chapters/06-deciding.md gives them: each lesson's starter, its reference
 * and the wrong programs the plan names. The development page shows them and scripts/test-deciding.mjs runs them,
 * so the numbers in docs/authoring/codelab.md are measured on exactly this text.
 */

/** One change to a program. Throws when the text to change is not there, so a variant can never silently be its parent. */
function swap(program: string, from: string, to: string): string {
  if (!program.includes(from)) throw new Error(`The program does not contain:\n${from}`);
  return program.replace(from, to);
}

/* -------------------------------------------------------------------------- */
/*  6.1 One job at a time                                                     */
/* -------------------------------------------------------------------------- */

/** Lesson 5.8's reference: the PD line follower that wins the race. */
export const RACER = `from toolbox import line_error

KP = 4        # rad/s of turn for a full-strength error of 1
KD = 0.6      # rad/s of turn for each unit per second of change

prev = line_error()
while True:
    error = line_error()
    rate = (error - prev) / 0.02
    robot.drive(0.5, KP * error + KD * rate)
    plot("error", error)
    prev = error
    sleep(0.02)
`;

/** 6.1's reference: follow, back up, turn around. */
export const FOLLOWER = `from toolbox import line_error

state = "follow"
started = clock()

while True:
    if state == "follow":
        robot.led(0, 1, 0)                       # green
        robot.drive(0.3, 3 * line_error())
        if robot.bumper():
            state = "back up"
            started = clock()
    elif state == "back up":
        robot.led(1, 0, 0)                       # red
        robot.drive(-0.2, 0)
        if clock() - started > 0.5:
            state = "turn around"
            started = clock()
    elif state == "turn around":
        robot.led(1, 0.6, 0)                     # amber
        robot.drive(0, 2)
        if clock() - started > 1 and min(robot.line()) < 0.5:
            state = "follow"
            started = clock()
    plot("state", state)
    sleep(0.02)
`;

const TURN_EXIT = `        if clock() - started > 1 and min(robot.line()) < 0.5:
            state = "follow"
            started = clock()
`;

/** 6.1's starter: the last branch has no way out. */
export const FOLLOWER_STARTER = swap(FOLLOWER, TURN_EXIT, "        # How does this state end? Add the transition.\n");
/** "No guard": the turn ends on the tape the rover is still standing on. */
export const FOLLOWER_NO_GUARD = swap(FOLLOWER, "if clock() - started > 1 and min(robot.line()) < 0.5:", "if min(robot.line()) < 0.5:");
/** `or` in place of `and`. */
export const FOLLOWER_OR = swap(FOLLOWER, "clock() - started > 1 and min", "clock() - started > 1 or min");
/** Ending the turn when line_error() is 0. */
export const FOLLOWER_LINE_ERROR = swap(FOLLOWER, "if clock() - started > 1 and min(robot.line()) < 0.5:", "if clock() - started > 1 and line_error() == 0:");

/* -------------------------------------------------------------------------- */
/*  6.2 When behaviours disagree                                              */
/* -------------------------------------------------------------------------- */

/** Step 1: a wall follower with nothing else. */
export const WALL_ONLY = `while True:
    side = robot.scan()[27]                # the reading pointing right (27 x 10 degrees = 270 degrees)
    robot.drive(0.25, 3 * (0.20 - side))   # too close: turn left; too far: turn right
    sleep(0.05)
`;

/** Task 1's starter: both behaviours, the wrong one first. */
export const EDGE_STARTER = `state = "follow"

while True:
    side = robot.scan()[27]      # distance to the wall on the right
    ahead = robot.range()        # distance to anything in front
    # Decide which behaviour is in charge: the first true condition wins.
    if side < 1.0:
        state = "follow"
    elif ahead < 0.30:
        state = "avoid"
    # Act on the decision.
    if state == "follow":
        robot.led(0, 1, 0)
        robot.drive(0.25, 3 * (0.20 - side))
    elif state == "avoid":
        robot.led(1, 0.6, 0)
        robot.drive(0, 2)
    plot("state", state)
    sleep(0.05)
`;

const DECIDE = `    if side < 1.0:
        state = "follow"
    elif ahead < 0.30:
        state = "avoid"
`;

const decide = (lines: string): string => swap(EDGE_STARTER, DECIDE, lines);

/** Task 1's reference: avoid is checked first. */
export const EDGE_PRIORITY = decide(`    if ahead < 0.30:
        state = "avoid"
    elif side < 1.0:
        state = "follow"
`);
/** Two separate ifs: the last one wins. */
export const EDGE_TWO_IFS = decide(`    if side < 1.0:
        state = "follow"
    if ahead < 0.30:
        state = "avoid"
`);
/** Avoid that turns right, toward the wall. */
export const EDGE_TURNS_RIGHT = swap(EDGE_PRIORITY, "robot.drive(0, 2)", "robot.drive(0, -2)");

/** Task 2's reference: switch to avoid under 0.30 m and back only over `back` m. */
export const edgeHysteresis = (back = 0.45): string =>
  decide(`    if state == "follow" and ahead < 0.30:
        state = "avoid"
    elif state == "avoid" and ahead > ${back.toFixed(2)}:
        state = "follow"
`);
export const EDGE_HYSTERESIS = edgeHysteresis();
/** The two thresholds without the state test: hysteresis all the same. */
export const EDGE_NO_STATE_TEST = decide(`    if ahead < 0.30:
        state = "avoid"
    elif ahead > 0.45:
        state = "follow"
`);
/** Thresholds the wrong way round. */
export const EDGE_WRONG_WAY = decide(`    if state == "follow" and ahead < 0.45:
        state = "avoid"
    elif state == "avoid" and ahead > 0.30:
        state = "follow"
`);

/* -------------------------------------------------------------------------- */
/*  6.3 Getting unstuck                                                       */
/* -------------------------------------------------------------------------- */

/** Task 1's starter: a wander that reads only its range sensor. */
export const WANDER_STARTER = `import random

state = "explore"
started = clock()
turn_time = 0

while True:
    distance = robot.range()
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.4, 0)
        if distance < 0.30:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)   # a quarter to three quarters of a turn
    elif state == "turn":
        robot.led(1, 0.6, 0)
        robot.drive(0, 2)
        if clock() - started > turn_time and distance > 0.45:
            state = "explore"
            started = clock()
    plot("state", state)
    sleep(0.05)
`;

/** Task 1's reference: back off when the bumper is pressed. */
export const WANDER_BUMPER = `import random

state = "explore"
started = clock()
turn_time = 0

while True:
    distance = robot.range()
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.4, 0)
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
        if clock() - started > turn_time and distance > 0.45:
            state = "explore"
            started = clock()
    plot("state", state)
    sleep(0.05)
`;

/** The bumper checked after the range. */
export const WANDER_BUMPER_SECOND = swap(
  WANDER_BUMPER,
  `        if robot.bumper():
            state = "back up"
            started = clock()
        elif distance < 0.30:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
`,
  `        if distance < 0.30:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
        elif robot.bumper():
            state = "back up"
            started = clock()
`,
);
/** A "back up" with no timer. */
export const WANDER_BACK_FOREVER = swap(
  WANDER_BUMPER,
  `        robot.drive(-0.2, 0)
        if clock() - started > 0.3:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
`,
  `        robot.drive(-0.2, 0)
`,
);

/** Task 2's reference: a timeout on progress, and an escape. */
export const WANDER_TIMEOUT = `import random

state = "explore"
started = clock()
turn_time = 0
direction = 1          # 1 turns left, -1 turns right
last_good = clock()    # the last time the rover had a full second of free driving

while True:
    distance = robot.range()
    if clock() - last_good > 10:                 # timeout: 10 s with no progress
        robot.beep(440, 0.2)
        state = "escape"
        started = clock()
        last_good = clock()
    if state == "explore":
        robot.led(0, 1, 0)
        robot.drive(0.4, 0)
        if clock() - started > 1:
            last_good = clock()                  # a full second of driving: progress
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
    elif state == "escape":
        robot.led(0.6, 0, 1)
        robot.drive(-0.2, 0)                     # back off further than usual
        if clock() - started > 0.6:
            state = "turn"
            started = clock()
            turn_time = random.uniform(0.8, 2.4)
            direction = random.choice([-1, 1])   # either way
    elif state == "turn":
        robot.led(1, 0.6, 0)
        robot.drive(0, 2 * direction)
        if clock() - started > turn_time and distance > 0.45:
            state = "explore"
            started = clock()
            direction = 1
    plot("state", state)
    sleep(0.05)
`;

const PROGRESS = `        if clock() - started > 1:
            last_good = clock()                  # a full second of driving: progress
`;

/** `last_good` never updated in explore. This is 6.4's starter. */
export const WANDER_NO_PROGRESS = swap(WANDER_TIMEOUT, PROGRESS, "");
/** `last_good` not reset when the timeout fires. */
export const WANDER_NO_RESET = swap(WANDER_TIMEOUT, "        started = clock()\n        last_good = clock()\n    if state", "        started = clock()\n    if state");
/** The escape always turns left. */
export const WANDER_ESCAPE_LEFT = swap(WANDER_TIMEOUT, "            direction = random.choice([-1, 1])   # either way\n", "");

/* -------------------------------------------------------------------------- */
/*  6.4 Reading the flight record                                             */
/* -------------------------------------------------------------------------- */

export const BUG_STARTER = WANDER_NO_PROGRESS;
export const BUG_FIXED = WANDER_TIMEOUT;
/** The limit raised until the bug stops showing. */
export const BUG_HIDDEN = swap(WANDER_NO_PROGRESS, "clock() - last_good > 10:", "clock() - last_good > 100:");
/** Every pass of explore counts as progress. */
export const BUG_EVERY_PASS = swap(WANDER_TIMEOUT, PROGRESS, "        last_good = clock()\n");

/* -------------------------------------------------------------------------- */
/*  6.5 Project: robot vacuum                                                 */
/* -------------------------------------------------------------------------- */

/** The reference vacuum: the floor first, then contact, then what is ahead; an escape that never reverses. */
export const VACUUM = `import random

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
`;

/** The project's starter when nothing is saved, and "no floor check": 6.3 task 2's reference. */
export const VACUUM_NO_FLOOR = WANDER_TIMEOUT;
/** A floor check in explore, with 6.3's reversing escape. */
export const VACUUM_OLD_ESCAPE = swap(WANDER_TIMEOUT, "        if robot.bumper():\n            state = \"back up\"\n            started = clock()\n        elif distance < 0.30:\n            state = \"turn\"\n            started = clock()\n            turn_time = random.uniform(0.8, 2.4)\n    elif state == \"back up\":", "        if robot.bumper() or min(robot.line()) < 0.5:\n            state = \"back up\"\n            started = clock()\n        elif distance < 0.30:\n            state = \"turn\"\n            started = clock()\n            turn_time = random.uniform(0.8, 2.4)\n    elif state == \"back up\":");
/** A floor check that stops and waits for the floor to come back. */
export const VACUUM_WAITS = swap(
  WANDER_TIMEOUT,
  `        robot.drive(0.4, 0)
        if clock() - started > 1:`,
  `        robot.drive(0.4, 0)
        while min(robot.line()) < 0.5:
            robot.stop()
            plot("state", state)
            sleep(0.05)
        if clock() - started > 1:`,
);
/** A dash that does not watch the floor. */
export const VACUUM_BLIND_DASH = swap(
  VACUUM,
  `        robot.drive(0.4, 0)                      # forward, whatever the range says
        if robot.bumper() or floor_ends:`,
  `        robot.drive(0.4, 0)                      # forward, whatever the range says
        if robot.bumper():`,
);
/** Turning only until the way is clear, with no random amount. */
export const VACUUM_NO_RANDOM_TURN = swap(VACUUM, "if clock() - started > turn_time and distance > 0.45:", "if distance > 0.45:");

/**
 * The last step: from 300 s the battery is low and the vacuum is in "go home", which wanders exactly as "explore"
 * does because it has nothing else to go by. The dock is the pad it started on.
 */
export const VACUUM_GO_HOME = swap(
  swap(
    VACUUM,
    `    if state == "explore":
        robot.led(0, 1, 0)`,
    `    if state == "explore" or state == "go home":   # going home, it wanders as before
        if state == "go home":
            robot.led(1, 1, 1)
        else:
            robot.led(0, 1, 0)`,
  ),
  `    plot("state", state)`,
  `    if state == "explore" and clock() > 300:     # battery low: time to go home
        state = "go home"
    plot("state", state)`,
);
