/**
 * The programs of chapter 11, as its lessons run them (docs/authoring/delivery-labs.md). The page /dev/delivery shows
 * them and scripts/test-delivery.mjs measures them. No line is over 37 characters: that is what a phone's code pane holds.
 */

/** 11.1's first delivery: chapters 8 and 9 put together, and nothing more. */
export const FIRST_DELIVERY = `from toolbox import go_to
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
`;

/** `face`, which 11.1's second program and 11.2's starter share. */
const FACE = `def face(theta):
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
`;

/** 11.1's one change: after each drive, turn on the spot to the dock's heading. */
export const FIRST_DELIVERY_FACE = `import math
from toolbox import go_to
from toolbox import pick, place

SURFACE = -0.10
REACH = 0.21
UP = [1.571, 0]

${FACE}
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
`;

/** 11.2's program with these two gaps filled: how it picks, and how far across it lets go. `leave` goes in before it drives on from the shelf. */
export const deliver = (pick: string, across: string, leave = ""): string => `import math
from toolbox import go_to
from toolbox import pick, place

SURFACE = -0.10
UP = [1.571, 0]

${FACE}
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
${pick}
arm.move_joints(UP)
${leave}
plot("state", "to table")
pose = dock("table", pose)

plot("state", "place")
# Let go far enough in to land on
# the table, and within 0.30 m
place(${across}, SURFACE)
arm.move_joints(UP)

plot("state", "done")
t = round(clock(), 1)
print("Done at", t, "s")
`;

const LOOK_AND_PICK = `seen = arm.look()
colour, kind, x = seen
held = pick(x, SURFACE)`;

export const DELIVER_STARTER = deliver("___", "___");
export const DELIVER_REFERENCE = deliver(
  `${LOOK_AND_PICK}
if held is None:
    # Missed: look again and retry
    seen = arm.look()
    colour, kind, x = seen
    held = pick(x, SURFACE)`,
  "0.25",
  `# Turn away from the shelf: go_to
# swings wide as it sets off
x, y, theta = task.stations["shelf"]
face(theta + math.pi / 2)
`,
);
/** A plausible first program: the two gaps filled, and nothing more. */
export const DELIVER_FIRST = deliver(LOOK_AND_PICK, "0.25");
