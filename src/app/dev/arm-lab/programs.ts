/**
 * Chapter 9's programs, as docs/curriculum/chapters/09-arms.md gives them: each lesson's starter, its reference and
 * the wrong programs the plan names. The development page shows them and scripts/test-arm-lab.mjs runs them, so the
 * numbers in docs/authoring/arm-labs.md are measured on exactly this text.
 *
 * The plan's comments sit on lines of their own here, and long lines are broken, so that a phone shows them whole. Its
 * long blanks are cut into short ones, each with a list to pick from on a phone (`blankChoices` in labs.ts); filled in,
 * the programs do what the plan's do. Where a program differs in more than that, a comment says how and why.
 */

/** One change to a program. Throws when the text to change is not there, so a variant can never silently be its parent. */
export function swap(program: string, from: string, to: string): string {
  if (!program.includes(from)) throw new Error(`The program does not contain:\n${from}`);
  return program.replace(from, () => to);
}

const fill = (program: string, ...answers: string[]) => answers.reduce((text, answer) => swap(text, "___", answer), program);

/* -------------------------------------------------------------------------- */
/*  9.1 Two joints, one hand                                                  */
/* -------------------------------------------------------------------------- */

export const JOINTS_STARTER = `import math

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
`;

/** 9.1's reference. */
export const JOINTS = fill(JOINTS_STARTER, "L2 * math.cos(q1 + q2)", "L2 * math.sin(q1 + q2)");
/** The forearm's direction taken from the room, not from the upper arm. */
export const JOINTS_NOT_ADDED = fill(JOINTS_STARTER, "L2 * math.cos(q2)", "L2 * math.sin(q2)");
export const JOINTS_SWAPPED = fill(JOINTS_STARTER, "L2 * math.sin(q1 + q2)", "L2 * math.cos(q1 + q2)");
export const JOINTS_L1 = fill(JOINTS_STARTER, "L1 * math.cos(q1 + q2)", "L1 * math.sin(q1 + q2)");

/* -------------------------------------------------------------------------- */
/*  9.2 Working backwards                                                     */
/* -------------------------------------------------------------------------- */

export const IK_STARTER = `import math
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
`;

const OPENING = ["L2 * math.sin(q2)", "L1 + L2 * math.cos(q2)"];
/** 9.2's reference. */
export const IK = fill(IK_STARTER, "d2 - L1 * L1 - L2 * L2", "2 * L1 * L2", ...OPENING);
export const IK_NOT_SQUARED = fill(IK_STARTER, "d2 - L1 - L2", "2 * L1 * L2", ...OPENING);
export const IK_ATAN_SWAPPED = swap(IK, "math.atan2(y, x)", "math.atan2(x, y)");
/** The opening's across and up the wrong way round: what a phone's lists can lead to, and the plan does not name. */
export const IK_OPENING_SWAPPED = fill(IK_STARTER, "d2 - L1 * L1 - L2 * L2", "2 * L1 * L2", OPENING[1], OPENING[0]);
export const IK_PLUS = swap(IK, "direction - opening", "direction + opening");
/** The elbow argument ignored. */
export const IK_ONE_ELBOW = swap(IK, "q2 = elbow * math.acos(c)", "q2 = math.acos(c)");

/* -------------------------------------------------------------------------- */
/*  9.3 Two views of one motion                                               */
/* -------------------------------------------------------------------------- */

/** Step 1's read-only program: a joint move down beside the tall box. */
export const JOINT_MOVE = `from toolbox import ik

# The angles that put the hand down
# over the small box
q = ik(0.20, -0.04, -1)
arm.move_joints([q[0], q[1]])
x, y = arm.tip()
print("the hand is at",
      round(x, 3), round(y, 3))
`;

export const STRAIGHT_STARTER = `import math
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
`;

/** 9.3's reference. */
export const STRAIGHT = fill(STRAIGHT_STARTER, "x0 + (x - x0) * t", "y0 + (y - y0) * t");
/** Every step asks for the end point: a joint move after all. */
export const STRAIGHT_TO_THE_END = fill(STRAIGHT_STARTER, "x", "y");
export const STRAIGHT_BACKWARDS = fill(STRAIGHT_STARTER, "x + (x0 - x) * t", "y + (y0 - y) * t");
export const STRAIGHT_NO_SLEEP = swap(STRAIGHT, "        sleep(0.02)\n", "");

/* -------------------------------------------------------------------------- */
/*  9.4 Where arms struggle                                                   */
/* -------------------------------------------------------------------------- */

/** Step 3's read-only program: out along shoulder height, almost to full stretch. */
export const REACH_OUT = `from toolbox import move_straight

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
`;

/** Step 5's read-only program: the 2 N package carried out past what the shoulder can hold. */
export const CARRY_OUT = `from toolbox import move_straight

# The fingers hold a 2 N package
move_straight(0.34, 0.05, -1, 0.10)
sleep(1)
print("holding", arm.holding())
`;

export const SPEEDS_STARTER = `from toolbox import ik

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
`;

/** 9.4's reference. */
export const SPEEDS = fill(SPEEDS_STARTER, "abs(after[0] - before[0]) / DT", "abs(after[1] - before[1]) / DT");
export const SPEEDS_NO_DT = fill(SPEEDS_STARTER, "abs(after[0] - before[0])", "abs(after[1] - before[1])");
export const SPEEDS_SAME_JOINT = fill(SPEEDS_STARTER, "abs(after[0] - before[0]) / DT", "abs(after[0] - before[0]) / DT");
export const SPEEDS_NO_ABS = fill(SPEEDS_STARTER, "(after[0] - before[0]) / DT", "(after[1] - before[1]) / DT");

/* -------------------------------------------------------------------------- */
/*  9.5 Holding on                                                            */
/* -------------------------------------------------------------------------- */

/** Step 5's pick, to be put in order: what runs before the lines, and the lines. */
export const PICK_BEFORE = "from toolbox import ik, move_straight\n";
export const PICK_LINES = [
  "arm.grip(False)",
  "q = ik(0.23, 0.04, -1)",
  "arm.move_joints([q[0], q[1]])",
  "move_straight(0.23, -0.04, -1, 0.10)",
  "arm.grip(True)",
  "sleep(0.2)",
  "move_straight(0.23, 0.05, -1, 0.10)",
  "print(arm.holding())",
];

export const PICK_STARTER = `from toolbox import ik, move_straight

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
`;

/** 9.5's reference. */
export const PICK = fill(PICK_STARTER, "y + 0.06", "arm.holding()");
export const PICK_LOW = fill(PICK_STARTER, "y + 0.05", "arm.holding()");
export const PICK_HIGH = fill(PICK_STARTER, "y + 0.10", "arm.holding()");
export const PICK_NO_WAIT = swap(PICK, "    sleep(0.2)\n", "");
export const PICK_NO_BRACKETS = fill(PICK_STARTER, "y + 0.06", "arm.holding");

/* -------------------------------------------------------------------------- */
/*  9.6 Project: the sorting arm                                              */
/* -------------------------------------------------------------------------- */

export const SORT_STARTER = `from toolbox import (ik, pick,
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
`;

const WAIT = ["seen is None", "seen = arm.look()"];
const CARRY = ["task.bins[colour]", "place(bin_x, lip_y)"];
/** 9.6's reference. */
export const SORT = fill(SORT_STARTER, "arm.move_joints([q[0], q[1]])", ...WAIT, ...CARRY);
/** Step 6's clip: the swing started and not waited for. */
export const SORT_SET_JOINTS = fill(SORT_STARTER, "arm.set_joints([q[0], q[1]])", ...WAIT, ...CARRY);
/** Step 5: the same elbow over the bins as over the pad. */
export const SORT_ELBOW_DOWN = swap(SORT, "        elbow = 1\n    q = ik(x, y + 0.09", "        elbow = -1\n    q = ik(x, y + 0.09");
export const SORT_LOOK_ONCE = swap(SORT, "    while seen is None:\n        sleep(0.05)\n        seen = arm.look()\n", "");
/** The answer to the second look thrown away: the loop never ends once the pad was empty. */
export const SORT_NOT_KEPT = fill(SORT_STARTER, "arm.move_joints([q[0], q[1]])", "seen is None", "arm.look()", ...CARRY);
export const SORT_BY_NAME = swap(SORT, "task.bins[colour]", "task.bins[name]");
/** Step 9's fix for the bottle, for a learner who wants one: a grip through its middle, 2 cm up. */
export const SORT_WITH_BOTTLES = swap(
  SORT,
  "    name = pick(x, TABLE)\n",
  `    height = TABLE
    if kind == "bottle":
        # through its middle: 2 cm up
        height = TABLE + 0.01
    name = pick(x, height)
`,
);
