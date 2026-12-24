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

const IS_FREE = `def is_free(grid, cell):
    col, row = cell
    return (0 <= row < len(grid)
            and 0 <= col < len(grid[0])
            and grid[row][col] == ".")
`;

const NEIGHBOURS = `# right, up, left, down
STEPS = [(1, 0), (0, -1), (-1, 0), (0, 1)]

${IS_FREE}
def neighbours(grid, cell):
    # The free cells next to this one, in
    # the order right, up, left, down
    found = []
    for dc, dr in STEPS:
        n = (cell[0] + dc, cell[1] + dr)
        if is_free(grid, n):
            found.append(n)
    return found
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
  // 7.1: one step of dead reckoning. The counts are the change since the last call.
  {
    name: "update_pose",
    lesson: "7.1",
    source: `import math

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
`,
  },
  // 7.3: a reading as a point in the room, and the turn that faces a point.
  {
    name: "to_world",
    lesson: "7.3",
    source: `import math

def to_world(pose, distance, angle):
    # A reading distance m away, angle
    # radians to the left of the nose,
    # as a point in the room
    x, y, theta = pose
    return (x + distance * math.cos(theta + angle),
            y + distance * math.sin(theta + angle))
`,
  },
  {
    name: "turn_to_face",
    lesson: "7.3",
    source: `import math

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
`,
  },
  // 7.5: how well a reading fits what a guess expects.
  {
    name: "score",
    lesson: "7.5",
    source: `import math

def score(expected, measured, spread):
    # 1 when the reading is what this guess
    # expects, falling toward 0 as they differ
    return math.exp(-((measured - expected) / spread) ** 2 / 2)
`,
  },
  // 8.1: from metres to cells and back, on the map the lesson gives.
  {
    name: "to_cell",
    lesson: "8.1",
    source: `# the side of a cell: 0.10 m
CELL = task.cell
# the map's top-left corner, in the room:
# (-1.30, 1.10)
LEFT, TOP = task.top_left

def to_cell(x, y):
    # The (col, row) of the cell that
    # holds the point (x, y)
    col = int((x - LEFT) / CELL)
    row = int((TOP - y) / CELL)
    return (col, row)
`,
  },
  {
    name: "to_xy",
    lesson: "8.1",
    source: `# the side of a cell: 0.10 m
CELL = task.cell
# the map's top-left corner, in the room:
# (-1.30, 1.10)
LEFT, TOP = task.top_left

def to_xy(cell):
    # The middle of a cell, in the room
    col, row = cell
    return (LEFT + (col + 0.5) * CELL,
            TOP - (row + 0.5) * CELL)
`,
  },
  // 8.2: breadth-first search, and what it is made of.
  {
    name: "is_free",
    lesson: "8.2",
    source: IS_FREE,
  },
  {
    name: "neighbours",
    lesson: "8.2",
    source: NEIGHBOURS,
  },
  {
    name: "bfs",
    lesson: "8.2",
    source: `from collections import deque

${NEIGHBOURS}
def bfs(grid, start, goal):
    # found but not yet checked, oldest first
    frontier = deque([start])
    # every cell found, and the cell
    # it was found from
    came_from = {start: None}
    checked = 0
    while frontier:
        cell = frontier.popleft()
        checked += 1
        if cell == goal: break
        for n in neighbours(grid, cell):
            if n not in came_from:
                came_from[n] = cell
                frontier.append(n)
    if goal not in came_from:
        # no route
        return None, checked
    # Walk back from the goal, one
    # found-from link at a time
    path = []
    cell = goal
    while cell is not None:
        path.append(cell)
        cell = came_from[cell]
    # it was built goal-first
    path.reverse()
    return path, checked
`,
  },
  {
    name: "draw",
    lesson: "8.2",
    source: `from toolbox import to_xy

def draw(path):
    points = []
    for cell in path:
        points.append(to_xy(cell))
    plot("route", points)
`,
  },
  // 8.3: the same search, led by a guess of the steps left.
  {
    name: "astar",
    lesson: "8.3",
    source: `import heapq
from toolbox import neighbours

def guess(cell, goal):
    # Steps left if nothing were in the way:
    # across plus up
    return abs(goal[0] - cell[0]) + abs(goal[1] - cell[1])

def astar(grid, start, goal):
    # (steps so far + guess, guess, cell)
    first = guess(start, goal)
    frontier = [(first, first, start)]
    came_from = {start: None}
    # steps from the start, for every cell found
    cost = {start: 0}
    checked = 0
    while frontier:
        # the smallest priority; on a tie,
        # the smaller guess
        priority, left, cell = heapq.heappop(frontier)
        if priority > cost[cell] + left:
            # an old entry: this cell has been
            # reached in fewer steps since
            continue
        checked += 1
        if cell == goal: break
        for n in neighbours(grid, cell):
            steps = cost[cell] + 1
            if n not in cost or steps < cost[n]:
                cost[n] = steps
                came_from[n] = cell
                heapq.heappush(frontier,
                    (steps + guess(n, goal), guess(n, goal), n))
    if goal not in came_from:
        return None, checked
    path = []
    cell = goal
    while cell is not None:
        path.append(cell)
        cell = came_from[cell]
    path.reverse()
    return path, checked
`,
  },
  // 8.4: walls grown by whole cells, so that a route is safe for the rover's body.
  {
    name: "inflate",
    lesson: "8.4",
    source: `def near_blocked(grid, col, row, cells):
    # True if a cell within \`cells\` of
    # (col, row), across or up, is blocked
    # or off the map
    for r in range(row - cells, row + cells + 1):
        for c in range(col - cells, col + cells + 1):
            if (r < 0 or r >= len(grid)
                    or c < 0 or c >= len(grid[0])):
                # off the map: a wall
                return True
            if grid[r][c] == "#":
                return True
    return False

def inflate(grid, cells):
    # A new grid with every blocked cell
    # grown by \`cells\`
    new = []
    for row in range(len(grid)):
        line = ""
        for col in range(len(grid[0])):
            if near_blocked(grid, col, row, cells):
                line += "#"
            else:
                line += "."
        new.append(line)
    return new
`,
  },
  // 8.5: plan, drive the plan, and plan again when something new is in the way.
  {
    name: "go_to",
    lesson: "8.5",
    source: `import math
from toolbox import (update_pose, turn_to_face,
    to_cell, to_xy, to_world, is_free,
    astar, inflate, draw)

LOOKAHEAD = 0.15
SPEED = 0.25

def mark(grid, point):
    # A copy of grid with the cell that
    # holds point blocked
    col, row = to_cell(point[0], point[1])
    new = list(grid)
    line = grid[row]
    new[row] = line[:col] + "#" + line[col + 1:]
    return new

def follow(path, pose, grid, goal):
    # Drive along the route to goal; return
    # (pose, arrived, seen), where seen is
    # a point the map did not have
    last_left, last_right = robot.encoders()
    i = 0
    while True:
        left, right = robot.encoders()
        x, y, theta = update_pose(pose,
            left - last_left, right - last_right)
        theta = task.start[2] + robot.heading()
        pose = (x, y, theta)
        last_left, last_right = left, right
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)
        while i < len(path) - 1:
            cx, cy = to_xy(path[i])
            if math.hypot(cx - x, cy - y) >= LOOKAHEAD:
                break
            i = i + 1
        aim_x, aim_y = to_xy(path[i])
        speed = SPEED
        if i == len(path) - 1:
            aim_x, aim_y = goal
            to_go = math.hypot(aim_x - x, aim_y - y)
            if to_go < 0.03:
                robot.stop()
                return pose, True, None
            speed = min(SPEED, 2 * to_go)
        d = robot.range()
        # something close ahead?
        if d < 0.20:
            # 0.09 m to the sensor, then
            # 2 cm into the thing
            seen = to_world(pose, d + 0.11, 0)
            # is that spot free on the grown
            # map? then it is new
            if is_free(grid, to_cell(seen[0], seen[1])):
                robot.stop()
                return pose, False, seen
        turn = 3 * turn_to_face(pose, aim_x, aim_y)
        robot.drive(speed, turn)
        sleep(0.05)

def go_to(goal, pose):
    # Plan from pose to goal, drive, and plan
    # again when something new is in the way;
    # return the pose on arrival
    # the map, plus anything the rover finds
    known = list(task.map)
    grid = inflate(known, 1)
    arrived = False
    while not arrived:
        path, checked = astar(grid,
            to_cell(pose[0], pose[1]),
            to_cell(goal[0], goal[1]))
        if path is None:
            print("No route")
            return pose
        draw(path)
        pose, arrived, seen = follow(path, pose,
                                     grid, goal)
        if not arrived:
            print("Something new at",
                  round(seen[0], 2),
                  round(seen[1], 2))
            # mark it on the map
            known = mark(known, seen)
            # and grow the map again
            grid = inflate(known, 1)
    return pose
`,
  },
  // Chapter 9: the arm on its bench. Each calls the ones before it.
  {
    name: "hand_at",
    lesson: "9.1",
    source: `import math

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
`,
  },
  {
    name: "ik",
    lesson: "9.2",
    source: `import math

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
`,
  },
  {
    name: "move_straight",
    lesson: "9.3",
    source: `import math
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
`,
  },
  {
    name: "pick",
    lesson: "9.5",
    source: `from toolbox import ik, move_straight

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
`,
  },
  {
    name: "place",
    lesson: "9.6",
    source: `from toolbox import ik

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
`,
  },
];
