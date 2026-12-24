/**
 * The course's own version of every toolbox function, one per lesson that writes it.
 *
 * A learner who has not passed the lab that saves a function still gets a working one in later lessons: this one.
 * Each is the reference solution of that lab, written the way the lesson teaches it (docs/curriculum/chapters).
 * Add an entry when a lab gains `saves`. `source` is everything the function needs to stand alone: the helpers
 * it calls and the constants it reads. Line numbers in error messages count from the first line of `source`.
 */
import type { CourseFunction } from "./toolbox";

const TICKS = `TICK = 2 * 3.1416 * robot.WHEEL_RADIUS / robot.TICKS_PER_REV   # metres per tick

def ticks_moved(start):
    left, right = robot.encoders()
    return (abs(left - start[0]) + abs(right - start[1])) / 2   # average of the two wheels
`;

export const COURSE_TOOLBOX: CourseFunction[] = [
  // 3.2: by the clock. Right on an empty rover, short on a loaded one.
  {
    name: "forward",
    lesson: "3.2",
    source: `def forward(metres):
    speed = 0.5 * robot.MAX_SPEED
    robot.wheels(0.5, 0.5)
    sleep(metres / speed + 0.02)
    robot.stop()
`,
  },
  {
    name: "turn",
    lesson: "3.2",
    source: `def turn(degrees):
    radians = abs(degrees) * 3.1416 / 180
    rate = robot.MAX_SPEED / robot.WHEEL_BASE
    if degrees > 0:
        robot.wheels(-0.5, 0.5)
    else:
        robot.wheels(0.5, -0.5)
    sleep(radians / rate + 0.02)
    robot.stop()
`,
  },
  // 3.4: by counting encoder ticks.
  {
    name: "forward",
    lesson: "3.4",
    source: `${TICKS}
def forward(metres):
    start = robot.encoders()
    robot.wheels(0.5, 0.5)
    while ticks_moved(start) < metres / TICK:
        sleep(0.01)
    robot.stop()
    sleep(0.1)
`,
  },
  {
    name: "turn",
    lesson: "3.4",
    source: `${TICKS}
COAST = 4    # ticks the wheels roll on after robot.stop()

def turn(degrees):
    arc = robot.WHEEL_BASE / 2 * abs(degrees) * 3.1416 / 180   # metres each wheel rolls
    start = robot.encoders()
    if degrees > 0:
        robot.wheels(-0.5, 0.5)
    else:
        robot.wheels(0.5, -0.5)
    while ticks_moved(start) < arc / TICK - COAST:
        sleep(0.01)
    robot.stop()
    sleep(0.1)
`,
  },
  // 4.3: the middle of a list once it is sorted, which one wild reading cannot move.
  {
    name: "median_of",
    lesson: "4.3",
    source: `def median_of(values):
    s = sorted(values)       # a new list, smallest first
    return s[len(s) // 2]
`,
  },
  // 4.5: how far the rover travels between the wall crossing the line and the wheels standing still.
  {
    name: "stop_distance",
    lesson: "4.5",
    source: `# measured: seconds from the line
# being crossed to the stop command
REACTION = 0.15
# seconds the wheels take to stop
BRAKING = 0.01

def stop_distance(speed):
    delay = REACTION + BRAKING
    # distance = speed × time
    return speed * delay
`,
  },
  // 5.4: the steering signal for a line follower. Right minus left, so it is positive when the tape is to the left.
  {
    name: "line_error",
    lesson: "5.4",
    source: `def line_error():
    s = robot.line()
    return s[-1] - s[0]
`,
  },
];
