/**
 * Chapter 7's programs, as docs/curriculum/chapters/07-where-am-i.md gives them: each lesson's starter, its reference
 * and the wrong programs the plan names. The development page shows them and scripts/test-where-am-i.mjs runs them,
 * so the numbers in docs/authoring/where-am-i-labs.md are measured on exactly this text.
 *
 * Where a program differs from the plan's, a comment here says how and why.
 */

/** One change to a program. Throws when the text to change is not there, so a variant can never silently be its parent. */
function swap(program: string, from: string, to: string): string {
  if (!program.includes(from)) throw new Error(`The program does not contain:\n${from}`);
  return program.replace(from, to);
}

/* -------------------------------------------------------------------------- */
/*  7.1 Dead reckoning                                                        */
/* -------------------------------------------------------------------------- */

/** 7.1 task 1: one move, with its four blanks. The plan's comments sit on their own lines here, so a phone shows them whole. */
export const RECKONING_STARTER = `import math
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
`;

const fill = (program: string, ...answers: string[]) => answers.reduce((text, answer) => swap(text, "___", answer), program);

/** 7.1 task 1's reference. */
export const RECKONING = fill(RECKONING_STARTER, "(left + right) / 2", "(right - left) / robot.WHEEL_BASE", "d * math.cos(theta)", "d * math.sin(theta)");
/** The counts since the start on every pass, in place of the change since the last one. */
export const RECKONING_ALL_COUNTS = swap(swap(RECKONING, "update_pose(pose, left - last_left,", "update_pose(pose, left,"), "right - last_right)", "right)");
/** The turn the wrong way round. */
export const RECKONING_MIRRORED = swap(RECKONING, "(right - left) / robot.WHEEL_BASE", "(left - right) / robot.WHEEL_BASE");
/** The two wheels added, not averaged. */
export const RECKONING_DOUBLE = swap(RECKONING, "d = (left + right) / 2", "d = left + right");
/** Counts taken for metres. */
export const RECKONING_NO_TICK = swap(swap(RECKONING, "left_ticks * TICK", "left_ticks"), "right_ticks * TICK", "right_ticks");
/** The heading after the turn used for the move: also right, to within a millimetre or two. */
export const RECKONING_NEW_HEADING = swap(swap(RECKONING, "d * math.cos(theta)", "d * math.cos(theta + turn)"), "d * math.sin(theta)", "d * math.sin(theta + turn)");

/** 7.1 task 2: task 1's reference with a "home" state, and its one blank. */
export const HOME_STARTER = swap(
  swap(
    swap(
      swap(
        RECKONING,
        `# seconds of wandering
WANDER = 30
`,
        `def turn_to_face(pose, x, y):
    # How far to turn, in radians, to face
    # the point (x, y); left is positive.
    # Lesson 7.3 opens this up.
    px, py, theta = pose
    a = math.atan2(y - py, x - px) - theta
    return math.atan2(math.sin(a), math.cos(a))

# seconds of wandering
WANDER = 30
HOME_X, HOME_Y = task.start[0], task.start[1]
`,
      ),
      "while clock() < WANDER:",
      "while True:",
    ),
    `    # the wander from 6.3
    distance = robot.range()
    if state == "explore":`,
    `    if state != "home" and clock() > WANDER:
        state = "home"

    # the wander from 6.3
    distance = robot.range()
    if state == "explore":`,
  ),
  `            state = "explore"
            started = clock()
    sleep(0.05)
robot.stop()
`,
  `            state = "explore"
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
`,
);

/** 7.1 task 2's reference: also step 8's program, on the three realistic rovers. */
export const HOME = fill(HOME_STARTER, "3 * turn_to_face(pose, HOME_X, HOME_Y)");
export const HOME_AWAY = fill(HOME_STARTER, "-3 * turn_to_face(pose, HOME_X, HOME_Y)");
export const HOME_ITSELF = fill(HOME_STARTER, "3 * turn_to_face(pose, x, y)");
export const HOME_GENTLE = fill(HOME_STARTER, "1 * turn_to_face(pose, HOME_X, HOME_Y)");

/* -------------------------------------------------------------------------- */
/*  7.2 Drift and landmarks                                                   */
/* -------------------------------------------------------------------------- */

const gyro = (program: string, heading: string) =>
  swap(
    program,
    `    # the move since the last pass
    pose = update_pose(pose, left - last_left,
                       right - last_right)
    last_left, last_right = left, right
    x, y, theta = pose
`,
    `    # the move since the last pass
    x, y, theta = update_pose(
        pose, left - last_left,
        right - last_right)
    # the gyro starts at 0; the rover
    # starts facing task.start[2]
    ${heading}
    pose = (x, y, theta)
    last_left, last_right = left, right
`,
  );

/** 7.2's reference: the heading from the gyro, and three minutes of wandering. Its starter is 7.1's program. */
export const DRIFT = swap(gyro(HOME, "theta = task.start[2] + robot.heading()"), "WANDER = 30", "WANDER = 180");
/** The wheels' heading for three minutes. */
export const DRIFT_WHEELS = swap(HOME, "WANDER = 30", "WANDER = 180");
/** The gyro's heading, and the 30 s the starter came with. */
export const DRIFT_SHORT = swap(DRIFT, "WANDER = 180", "WANDER = 30");
/** The gyro's own zero taken for the room's. */
export const DRIFT_NO_START = swap(DRIFT, "theta = task.start[2] + robot.heading()", "theta = robot.heading()");
/** Step 6: ten minutes. */
export const DRIFT_TEN = swap(DRIFT, "WANDER = 180", "WANDER = 600");

/* -------------------------------------------------------------------------- */
/*  7.3 Two points of view                                                    */
/* -------------------------------------------------------------------------- */

/** 7.3, 7.5 and 7.6's rover, driven by the lesson: 6.3's wander with its bumper rule. */
export const WANDER_PILOT = { type: "wander", speed: 0.3, near: 0.3, clear: 0.45, turn: "random", backOff: 0.3 } as const;

/** 7.3 task 1: a reading as a point in the room. */
export const POINTS_STARTER = `import math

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
`;
const points = (heading: string) => swap(POINTS_STARTER, "return (___, ___)", `return (x + distance * math.cos(${heading}),
            y + distance * math.sin(${heading}))`);
export const POINTS = points("theta + angle");
export const POINTS_NO_HEADING = points("angle");
export const POINTS_MIRRORED = points("theta - angle");

/** 7.3 task 2: the same points, from the program's own estimate. */
export const SEEN_STARTER = `import math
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
`;
export const SEEN = fill(SEEN_STARTER, "pose");
export const SEEN_TRUTH = fill(SEEN_STARTER, "robot.pose()");
export const SEEN_START = fill(SEEN_STARTER, "task.start");
/** Step 6's experiment: the wheels' heading again. */
export const SEEN_WHEELS = swap(SEEN, "    # 7.2: heading from the gyro\n    theta = task.start[2] + robot.heading()\n", "");

/** 7.3 task 3: turn on the spot to face the post. */
export const FACE_STARTER = `import math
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
`;
export const FACE = fill(FACE_STARTER, "math.atan2(y - py, x - px)");
export const FACE_ACROSS_FIRST = fill(FACE_STARTER, "math.atan2(x - px, y - py)");
export const FACE_FROM_CENTRE = fill(FACE_STARTER, "math.atan2(y, x)");
export const FACE_LONG_WAY = swap(
  FACE,
  `    return math.atan2(math.sin(turn),
                      math.cos(turn))`,
  "    return turn",
);

/* -------------------------------------------------------------------------- */
/*  7.4 Belief                                                                */
/* -------------------------------------------------------------------------- */

/** 7.4: the sense update with its three blanks. Comments sit on their own lines, so a phone shows them whole. */
export const BELIEF_STARTER = `# the map: doorways at places 1, 4, 5, 8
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
`;

const filled = (fits: string, not: string, rescale: string) => swap(swap(swap(BELIEF_STARTER, "belief[i] * ___", `belief[i] * ${fits}`), "belief[i] * ___", `belief[i] * ${not}`), "new[i] = ___", `new[i] = ${rescale}`);

export const BELIEF = filled("RIGHT", "(1 - RIGHT)", "new[i] / total");
/** The bars are never rescaled. */
export const BELIEF_NO_RESCALE = filled("RIGHT", "(1 - RIGHT)", "new[i]");
/** The sensor trusted completely: a place that does not fit is ruled out for good. */
export const BELIEF_ZERO = filled("RIGHT", "0", "new[i] / total");
/** The reading makes no difference. */
export const BELIEF_BOTH = filled("RIGHT", "RIGHT", "new[i] / total");
/** Rescaled by how many bars there are, not by what they add to. */
export const BELIEF_BY_COUNT = filled("RIGHT", "(1 - RIGHT)", "new[i] / len(new)");

/* -------------------------------------------------------------------------- */
/*  7.5 A cloud of guesses                                                    */
/* -------------------------------------------------------------------------- */

/** 7.5 task 1: the filter, with the score left to write. */
export const PARTICLES_STARTER = `import math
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
`;
/** 7.5 task 1's reference, and task 2's starter. */
export const PARTICLES = fill(PARTICLES_STARTER, "math.exp(-((measured - expected) / spread) ** 2 / 2)");
export const PARTICLES_NO_SQUARE = fill(PARTICLES_STARTER, "math.exp(-(measured - expected) / spread)");
export const PARTICLES_ABS = fill(PARTICLES_STARTER, "abs(measured - expected)");
export const PARTICLES_TIMES = fill(PARTICLES_STARTER, "math.exp(-((measured - expected) * spread) ** 2 / 2)");
export const PARTICLES_NO_HALF = fill(PARTICLES_STARTER, "math.exp(-((measured - expected) / spread) ** 2)");

const FRESH_LINES = `        # Fresh guesses go here (Task 2)
        for k in range(fresh):
            one = random.randrange(N)
            guesses[one] = task.random_pose()
`;
/** 7.5 task 2's reference. */
export const PARTICLES_FRESH = swap(swap(PARTICLES, "        # Fresh guesses go here (Task 2)\n", FRESH_LINES), "localise(0.10, 0)", "localise(0.10, 15)");
/** The new lines are in, and the call still asks for none. */
export const PARTICLES_FRESH_UNASKED = swap(PARTICLES_FRESH, "localise(0.10, 15)", "localise(0.10, 0)");
/** Every guess replaced on every update. */
export const PARTICLES_ALL_FRESH = swap(PARTICLES_FRESH, "for k in range(fresh):", "for k in range(N):");
/** 50 guesses in place of 300. */
export const PARTICLES_FEW = swap(PARTICLES_FRESH, "N = 300", "N = 50");

/* -------------------------------------------------------------------------- */
/*  7.6 The lost robot                                                        */
/* -------------------------------------------------------------------------- */

/** 7.6's starter: the filter as functions, and a loop with two gaps. */
export const LOST_STARTER = `import math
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
`;

const LOST_FILTER = `left, right = robot.encoders()
        guesses = update_filter(
            guesses, left - last_left,
            right - last_right)
        last_left, last_right = left, right
        x, y, theta = estimate(guesses)
        plot("particles", guesses)
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)`;

const LOST_WANDER = `distance = robot.range()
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
            started = clock()`;

/** The starter with its two gaps filled: 7.5's settings (300 guesses, 9 readings, the average). */
export const LOST_PLAIN = fill(LOST_STARTER, LOST_FILTER, LOST_WANDER);

const middle = (program: string) =>
  swap(
    program,
    `    # The average position and heading
    sx = 0
    sy = 0
    s = 0
    c = 0
    for x, y, theta in guesses:
        sx += x
        sy += y
        s += math.sin(theta)
        c += math.cos(theta)
    return (sx / N, sy / N, math.atan2(s, c))`,
    `    # The middle x, the middle y (4.3)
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
            math.atan2(s, c))`,
  );
/** 7.5's settings, and the median. */
export const LOST_MEDIAN = middle(LOST_PLAIN);
/** 7.6's reference: 500 guesses, 12 readings, the median. */
export const LOST = swap(swap(LOST_MEDIAN, "N = 300", "N = 500"), "BEAMS = range(0, 36, 4)", "BEAMS = range(0, 36, 3)");
/** 7.5's settings with no fresh guesses. */
export const LOST_NO_FRESH = swap(LOST_PLAIN, "FRESH = 15", "FRESH = 0");
/** Step 6's clip: the same, with `update_pose` and `score` in the program itself, so that no learner's own version can change the run. */
export const LOST_CLIP = swap(
  LOST_NO_FRESH,
  "from toolbox import update_pose, score\n",
  `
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
`,
);
/** The counts since the start on every update. */
export const LOST_ALL_COUNTS = swap(LOST_PLAIN, "        last_left, last_right = left, right\n        x, y, theta = estimate(guesses)", "        x, y, theta = estimate(guesses)");
/** The counts since the last pass, where the filter needs those since its last update. */
export const LOST_ONE_PASS = swap(
  swap(LOST_PLAIN, "        left, right = robot.encoders()\n        guesses = update_filter(", "        guesses = update_filter("),
  "        last_left, last_right = left, right\n        x, y, theta = estimate(guesses)",
  "        x, y, theta = estimate(guesses)",
)
  .replace("    passes = passes + 1\n", "    passes = passes + 1\n    left, right = robot.encoders()\n")
  .replace("    # Twenty times a second: the wander", "    last_left, last_right = left, right\n    # Twenty times a second: the wander");

/**
 * Step 9: the reference, sent to the dock at 60 s along the straight line. While it is pressed against something its
 * wheels turn and it goes nowhere, so the guesses are left where they are: without that rule the bookshelf that stops
 * the rover also makes it lose its place.
 */
export const LOST_DOCK = swap(
  swap(
    swap(
      swap(
        LOST,
        `        guesses = update_filter(
            guesses, left - last_left,`,
        `        if state == "dock" and robot.bumper():
            # pressed against something: the
            # wheels turn, the rover does not
            last_left, last_right = left, right
        guesses = update_filter(
            guesses, left - last_left,`,
      ),
      `guesses = []
for k in range(N):`,
      `def turn_to_face(pose, x, y):
    px, py, theta = pose
    a = math.atan2(y - py, x - px) - theta
    return math.atan2(math.sin(a), math.cos(a))

DOCK_X, DOCK_Y = 1.00, -0.75

guesses = []
for k in range(N):`,
    ),
    `    distance = robot.range()
    if state == "explore":`,
    `    if state != "dock" and clock() > 60:
        state = "dock"
    distance = robot.range()
    if state == "explore":`,
  ),
  `            state = "explore"
            started = clock()
    sleep(0.05)`,
  `            state = "explore"
            started = clock()
    elif state == "dock":
        # face the dock and drive
        pose = (x, y, theta)
        robot.drive(0.3, 3 * turn_to_face(
            pose, DOCK_X, DOCK_Y))
    sleep(0.05)`,
);
