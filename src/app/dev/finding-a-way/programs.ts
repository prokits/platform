/**
 * Chapter 8's programs, as docs/curriculum/chapters/08-finding-a-way.md gives them: each lesson's starter, its reference
 * and the wrong programs the plan names. The development page shows them and scripts/test-finding-a-way.mjs runs them,
 * so the numbers in docs/authoring/finding-a-way-labs.md are measured on exactly this text.
 *
 * The plan's comments sit on lines of their own here, so that a phone shows them whole. Where a program differs from the
 * plan's in more than that, a comment says how and why.
 */

/** One change to a program. Throws when the text to change is not there, so a variant can never silently be its parent. */
export function swap(program: string, from: string, to: string): string {
  if (!program.includes(from)) throw new Error(`The program does not contain:\n${from}`);
  return program.replace(from, () => to);
}

const fill = (program: string, ...answers: string[]) => answers.reduce((text, answer) => swap(text, "___", answer), program);

/* -------------------------------------------------------------------------- */
/*  8.1 A map the robot can use                                               */
/* -------------------------------------------------------------------------- */

export const MAPS_STARTER = `# 22 strings of 26 characters:
# "#" is blocked, "." is free
MAP = task.map
# the side of a cell: 0.10 m
CELL = task.cell
# the map's top-left corner, in the room:
# (-1.30, 1.10)
LEFT, TOP = task.top_left

def to_cell(x, y):
    # The (col, row) of the cell that
    # holds the point (x, y)
    col = ___
    row = ___
    return (col, row)

def to_xy(cell):
    # The middle of a cell, in the room
    col, row = cell
    return (LEFT + (col + 0.5) * CELL,
            TOP - (row + 0.5) * CELL)

ROVER = to_cell(task.start[0], task.start[1])
DOCK = to_cell(task.goal[0], task.goal[1])
print("Rover in", ROVER, "and dock in", DOCK)

for row in range(len(MAP)):
    line = ""
    for col in range(len(MAP[0])):
        if (col, row) == ROVER:
            line += "R"
        elif ___:
            line += "D"
        else:
            line += MAP[row][col]
    print(line)
`;

/** 8.1's reference. */
export const MAPS = fill(MAPS_STARTER, "int((x - LEFT) / CELL)", "int((TOP - y) / CELL)", "(col, row) == DOCK");
/** Rows counted up the room. */
export const MAPS_UPSIDE_DOWN = swap(MAPS, "(TOP - y)", "(y - TOP)");
/** Columns counted from the middle of the room. */
export const MAPS_NO_LEFT = swap(MAPS, "(x - LEFT)", "x");
/** The nearest whole number in place of the fraction dropped. */
export const MAPS_ROUNDED = swap(swap(MAPS, "int((x", "round((x"), "int((TOP", "round((TOP");
/** The column looked up first. */
export const MAPS_SWAPPED = swap(MAPS, "MAP[row][col]", "MAP[col][row]");

/* -------------------------------------------------------------------------- */
/*  8.2 Searching outward                                                     */
/* -------------------------------------------------------------------------- */

const SEARCH_TOP = `from collections import deque
from toolbox import to_cell, to_xy

# right, up, left, down
STEPS = [(1, 0), (0, -1), (-1, 0), (0, 1)]

def is_free(grid, cell):
    col, row = cell
    return (0 <= row < len(grid)
            and 0 <= col < len(grid[0])
            and grid[row][col] == ".")

def neighbours(grid, cell):
    # The free cells next to this one, in
    # the order right, up, left, down
    found = []
    for dc, dr in STEPS:
        n = (cell[0] + dc, cell[1] + dr)
        if is_free(grid, n):
            found.append(n)
    return found

def bfs(grid, start, goal):
    # found but not yet checked, oldest first
    frontier = deque([start])
    # every cell found, and the cell
    # it was found from
    came_from = {start: None}
    checked = 0
    while frontier:
`;

const SEARCH_LOOP = `        cell = frontier.popleft()
        checked += 1
        if cell == goal: break
        for n in neighbours(grid, cell):
            if n not in came_from:
                came_from[n] = cell
                frontier.append(n)
`;

const searchEnd = (whileTest: string, next: string) => `    if goal not in came_from:
        # no route
        return None, checked
    # Walk back from the goal, one
    # found-from link at a time
    path = []
    cell = goal
    while ${whileTest}:
        path.append(cell)
        cell = ${next}
    # it was built goal-first
    path.reverse()
    return path, checked

def report(grid, start, goal):
    path, checked = bfs(grid, start, goal)
    print("Route of", len(path) - 1,
          "steps; checked", checked, "cells")
    return path

def draw(path):
    points = []
    for cell in path:
        points.append(to_xy(cell))
    plot("route", points)

SMALL = [
    "..........",
    "..#####...",
    "..#...#...",
    "..#...#...",
    "..#...#...",
    "......#...",
]
START = to_cell(task.start[0], task.start[1])
DOCK = to_cell(task.goal[0], task.goal[1])

`;

const TRY_SMALL = `# Try it
report(SMALL, (0, 5), (4, 3))
`;

export const SEARCH_STARTER = SEARCH_TOP + SEARCH_LOOP + searchEnd("___", "___") + TRY_SMALL;
/** 8.2's reference. */
export const SEARCH = fill(SEARCH_STARTER, "cell is not None", "came_from[cell]");
/** The walk back stops at the start without keeping it. */
export const SEARCH_NO_START = swap(SEARCH, "while cell is not None:", "while cell != start:");
/** The route left as it was built, goal first. */
export const SEARCH_BACKWARDS = swap(SEARCH, "    # it was built goal-first\n    path.reverse()\n", "");
/** The same link followed for ever. */
export const SEARCH_STANDS_STILL = swap(SEARCH, "cell = came_from[cell]", "cell = came_from[goal]");
/** The list looked up in place of the cell. */
export const SEARCH_LIST_KEY = swap(SEARCH, "cell = came_from[cell]", "cell = came_from[path]");
/** The oldest cell read and never taken off: a frontier that is never emptied. */
export const SEARCH_NEVER_EMPTY = swap(SEARCH, "cell = frontier.popleft()", "cell = frontier[0]");
/** Cells found again and again: the frontier grows without end. */
export const SEARCH_NO_MEMORY = swap(SEARCH, "            if n not in came_from:\n", "            if n != start:\n");
/** The newest cell first. */
export const SEARCH_NEWEST = swap(SEARCH, "frontier.popleft()", "frontier.pop()");

/**
 * 8.2's step 4, for `<OrderAndRun>`: what stands above the tiles, the tiles in order, and what stands below. Shorter
 * than the plan's, which has the whole of `bfs` round the tiles: the way back is what step 5 asks for, so it is not
 * printed here, and `neighbours` comes from the toolbox. The loop stands by itself, not in a function, so that the
 * tiles are four spaces less deep and fit a phone. A dot on every cell found shows how far the search went.
 */
export const ORDER_BEFORE = `from collections import deque
from toolbox import to_cell, to_xy
from toolbox import neighbours

grid = task.map
start = to_cell(*task.start[:2])
goal = to_cell(*task.goal)

# found but not yet checked
frontier = deque([start])
# each cell, and where it was found from
came_from = {start: None}
checked = 0
while frontier:`;
export const ORDER_LINES = SEARCH_LOOP.trimEnd()
  .split("\n")
  .map((line) => line.slice(4));
export const ORDER_AFTER = `
print("Checked", checked, "cells")
for cell in came_from:
    plot("found", to_xy(cell))`;

/* -------------------------------------------------------------------------- */
/*  8.3 A hint saves work                                                     */
/* -------------------------------------------------------------------------- */

const ASTAR_DEF = `def astar(grid, start, goal):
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
                    (___, guess(n, goal), n))
    if goal not in came_from:
        return None, checked
    path = []
    cell = goal
    while cell is not None:
        path.append(cell)
        cell = came_from[cell]
    path.reverse()
    return path, checked
`;

export const ASTAR_STARTER = `import heapq
from toolbox import to_cell, to_xy, neighbours, bfs, draw

def guess(cell, goal):
    # Steps left if nothing were in the way:
    # across plus up
    return ___

${ASTAR_DEF}
START = to_cell(task.start[0], task.start[1])
DOCK = to_cell(task.goal[0], task.goal[1])
# open floor by the bottom wall,
# left of the bookshelf
SPOT = to_cell(0.25, -0.95)

def compare(goal):
    path, checked = bfs(task.map, START, goal)
    print("BFS", len(path) - 1, "steps,",
          checked, "cells checked")
    path, checked = astar(task.map, START, goal)
    print("A*", len(path) - 1, "steps,",
          checked, "cells checked")
    draw(path)

# Try it
compare(SPOT)
`;

const ACROSS_PLUS_UP = "abs(goal[0] - cell[0]) + abs(goal[1] - cell[1])";
/** 8.3's reference. */
export const ASTAR = fill(ASTAR_STARTER, ACROSS_PLUS_UP, "steps + guess(n, goal)");
/** The straight line to the goal as the guess. */
export const ASTAR_STRAIGHT = swap(swap(ASTAR, "import heapq\n", "import heapq\nimport math\n"), ACROSS_PLUS_UP, "math.hypot(goal[0] - cell[0], goal[1] - cell[1])");
/** The guess alone as the priority. */
export const ASTAR_GREEDY = swap(ASTAR, "(steps + guess(n, goal), guess(n, goal), n)", "(guess(n, goal), guess(n, goal), n)");
/** The steps alone as the priority. */
export const ASTAR_STEPS = swap(ASTAR, "(steps + guess(n, goal), guess(n, goal), n)", "(steps, guess(n, goal), n)");
/** A guess that can be negative. */
export const ASTAR_NO_ABS = swap(ASTAR, ACROSS_PLUS_UP, "goal[0] - cell[0] + goal[1] - cell[1]");
/** A guess that can be too big. */
export const ASTAR_DOUBLE = swap(ASTAR, `return ${ACROSS_PLUS_UP}`, `return 2 * (${ACROSS_PLUS_UP})`);

/* -------------------------------------------------------------------------- */
/*  8.4 Planning needs a body                                                 */
/* -------------------------------------------------------------------------- */

export const INFLATE_STARTER = `from toolbox import to_cell, to_xy, astar, draw

def near_blocked(grid, col, row, cells):
    # True if a cell within \`cells\` of
    # (col, row), across or up, is blocked
    # or off the map
    for r in range(row - cells, row + cells + 1):
        for c in range(col - cells, col + cells + 1):
            if (r < 0 or r >= len(grid)
                    or c < 0 or c >= len(grid[0])):
                # off the map: a wall
                return True
            if ___:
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
                line += ___
        new.append(line)
    return new

START = to_cell(task.start[0], task.start[1])
DOCK = to_cell(task.goal[0], task.goal[1])

def plan(cells):
    grid = inflate(task.map, cells)
    plot("grid", grid)
    path, checked = astar(grid, START, DOCK)
    if path is None:
        print("Growth of", cells, "cell(s): no route")
    else:
        print("Growth of", cells, "cell(s):",
              len(path) - 1, "steps")
        draw(path)

# Try it
plan(1)
`;

/** 8.4's reference. */
export const INFLATE = fill(INFLATE_STARTER, 'grid[r][c] == "#"', '"."');
/** Every cell written as blocked. */
export const INFLATE_ALL_BLOCKED = fill(INFLATE_STARTER, 'grid[r][c] == "#"', '"#"');
/** The column looked up first. */
export const INFLATE_SWAPPED = swap(INFLATE, "grid[r][c]", "grid[c][r]");
/** Loops that stop one short: the walls grow one way only. */
export const INFLATE_ONE_SIDED = swap(swap(INFLATE, "range(row - cells, row + cells + 1)", "range(row - cells, row + cells)"), "range(col - cells, col + cells + 1)", "range(col - cells, col + cells)");
/** The test for the edge of the map taken out. */
export const INFLATE_NO_EDGE = swap(
  INFLATE,
  `            if (r < 0 or r >= len(grid)
                    or c < 0 or c >= len(grid[0])):
                # off the map: a wall
                return True
`,
  "",
);

/* -------------------------------------------------------------------------- */
/*  8.5 Following the plan                                                    */
/* -------------------------------------------------------------------------- */

export const FOLLOW_STARTER = `import math
from toolbox import (update_pose, turn_to_face,
    to_cell, to_xy, astar, inflate, draw)

# aim at the first route cell at least
# this far away, m
LOOKAHEAD = 0.15
# m/s
SPEED = 0.25
# the dock's middle
GOAL = task.goal

def follow(path, pose):
    # Drive along the route from pose;
    # return the pose on arrival
    last_left, last_right = robot.encoders()
    # the route cell being aimed at
    i = 0
    while True:
        left, right = robot.encoders()
        x, y, theta = update_pose(pose,
            left - last_left, right - last_right)
        # 7.2: heading from the gyro
        theta = task.start[2] + robot.heading()
        pose = (x, y, theta)
        last_left, last_right = left, right
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)
        # move the aim along the route
        # until it is far enough ahead
        while i < len(path) - 1:
            cx, cy = to_xy(path[i])
            if ___ >= LOOKAHEAD:
                break
            i = i + 1
        aim_x, aim_y = to_xy(path[i])
        speed = SPEED
        if i == len(path) - 1:
            # the last cell: aim at the goal
            aim_x, aim_y = GOAL
            to_go = math.hypot(aim_x - x, aim_y - y)
            if to_go < 0.03:
                robot.stop()
                return pose
            # slow down over the last 12 cm
            speed = min(SPEED, 2 * to_go)
        turn = 3 * turn_to_face(pose, aim_x, aim_y)
        robot.drive(speed, turn)
        sleep(0.05)

grid = inflate(task.map, 1)
path, checked = astar(grid,
    to_cell(task.start[0], task.start[1]),
    to_cell(GOAL[0], GOAL[1]))
draw(path)
follow(path, task.start)
`;

/** 8.5 task 1's reference. */
export const FOLLOW = fill(FOLLOW_STARTER, "math.hypot(cx - x, cy - y)");
/** The aim moves on when it is far enough, and stays when it is too close. */
export const FOLLOW_BACKWARDS = swap(FOLLOW, ">= LOOKAHEAD", "< LOOKAHEAD");
/** A turn too weak for the corners. */
export const FOLLOW_GENTLE = swap(FOLLOW, "turn = 3 * turn_to_face", "turn = 1 * turn_to_face");
/** The heading left to the wheels. */
export const FOLLOW_WHEELS = swap(FOLLOW, "        # 7.2: heading from the gyro\n        theta = task.start[2] + robot.heading()\n", "");
/** The route planned for a point: 8.4's step 1, and the checkpoint's clip 3. */
export const FOLLOW_PLAIN = swap(FOLLOW, "grid = inflate(task.map, 1)", "grid = task.map");

/** 8.5 step 2: task 1's program with the lookahead handed to it, so that a case can call \`go(0.40)\`. */
export const LOOKAHEADS = swap(
  swap(FOLLOW, "# aim at the first route cell at least\n# this far away, m\nLOOKAHEAD = 0.15\n", ""),
  `grid = inflate(task.map, 1)
path, checked = astar(grid,
    to_cell(task.start[0], task.start[1]),
    to_cell(GOAL[0], GOAL[1]))
draw(path)
follow(path, task.start)
`,
  `def go(lookahead):
    global LOOKAHEAD
    LOOKAHEAD = lookahead
    grid = inflate(task.map, 1)
    path, checked = astar(grid,
        to_cell(task.start[0], task.start[1]),
        to_cell(GOAL[0], GOAL[1]))
    draw(path)
    follow(path, task.start)

# Try it
go(0.15)
`,
);

export const REPLAN_STARTER = `import math
from toolbox import (update_pose, turn_to_face,
    to_cell, to_xy, to_world, is_free,
    astar, inflate, draw)

LOOKAHEAD = 0.15
SPEED = 0.25
GOAL = task.goal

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
            if ___:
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
            known = ___
            # and grow the map again
            grid = ___
    return pose

go_to(GOAL, task.start)
`;

/** 8.5 task 2's reference. */
export const REPLAN = fill(REPLAN_STARTER, "is_free(grid, to_cell(seen[0], seen[1]))", "mark(known, seen)", "inflate(known, 1)");
/** The test the wrong way round: the box is never new. */
export const REPLAN_NOT = swap(REPLAN, "if is_free(grid,", "if not is_free(grid,");
/** Checked against the lesson's own map, before it was grown. */
export const REPLAN_PLAIN = swap(REPLAN, "is_free(grid, to_cell(seen[0]", "is_free(task.map, to_cell(seen[0]");
/** `known` in the check, which `follow` does not have. */
export const REPLAN_KNOWN = swap(REPLAN, "is_free(grid, to_cell(seen[0]", "is_free(known, to_cell(seen[0]");
/** The mark thrown away: the lesson's own map grown again. */
export const REPLAN_FORGETS = swap(REPLAN, "grid = inflate(known, 1)\n    return pose", "grid = inflate(task.map, 1)\n    return pose");
/** Each mark in place of the last one. */
export const REPLAN_ONE_MARK = swap(REPLAN, "mark(known, seen)", "mark(task.map, seen)");

/** 8.5 task 3's change. */
export const SHELF = swap(REPLAN, "GOAL = task.goal", "GOAL = (0.85, -0.30)");

/** 8.4's first and last step: the course's driver, one lesson early, on the plain map and on the grown one. */
export const DRIVE_PLAIN = swap(FOLLOW_PLAIN, "to_cell, to_xy, astar, inflate, draw)", "to_cell, to_xy, astar, draw)");
export const DRIVE_GROWN = FOLLOW;

/* -------------------------------------------------------------------------- */
/*  8.6 The checkpoint's clips                                                */
/* -------------------------------------------------------------------------- */

/** Clip 1: 5.2's parking program with a gain that turns every flicker of the sensor into a wheel command. */
export const CLIP_PARK = `KP = 20

while True:
    error = robot.range() - 0.30
    robot.drive(KP * error, 0)
    sleep(0.05)
`;

/** Clip 5: 5.4's follower at full speed, with a gain that can ask for 1 rad/s at most. */
export const CLIP_LINE = `KP = 1

while True:
    s = robot.line()
    robot.drive(0.5, KP * (s[-1] - s[0]))
    sleep(0.02)
`;
