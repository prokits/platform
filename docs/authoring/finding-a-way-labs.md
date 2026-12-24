# Chapter 8's labs, written out

Every code lab of chapter 8, "Finding a way", as MDX that can be pasted into its lesson, with the puzzle, the clips and the predictions that go round them, and what this simulator really does. One section for each lesson. How each piece works is in [codelab.md](./codelab.md#finding-a-route-what-chapter-8-adds): the map a lesson gives, lines and grids on the stage, boxes that appear, the shelf, a lab that opens with an earlier lab's program, loops that never end, and the chapter's toolbox.

- **The numbers** under each lesson are what this simulator gives for the programs written out here, read by the lab's own checks. "The plan" is `docs/curriculum/chapters/08-finding-a-way.md`. Its search counts hold to the cell. Its driving times come from another model and are up to a second out: quote the column "What happens here".
- **Held by a test.** `scripts/test-finding-a-way.mjs` (`pnpm test:finding`) runs every lab with its solution, holds the numbers, and reads the labs out of this page: change one here and the test asks for the same change in `src/app/dev/finding-a-way/labs.ts`, which `/dev/finding-a-way` shows.
- **The lessons are written, and the lesson file is what the learner gets.** Every lab of 8.1 to 8.5 was rewrapped for a phone, and some have other notes and fail texts, shorter blanks or other names inside a function. The checks measure the same things. This page keeps the versions the numbers were first measured with. `pnpm test:lessons` runs the lessons' own.
- **Comments sit on their own lines** in the programs, because a phone's code pane holds about 37 characters. The text of each task (the line inside `<CodeLab>`) and of the predictions is a suggestion; the checks, notes and fail texts have been run.
- **The labs of 8.1 to 8.4 do not drive.** Their rover stands where it starts, no simulated time passes, and the run is over as soon as Python is: the lab says "Finished" or "Passed" with no time. They have `recorder={[]}`, because there is nothing to record, and `maxTime={5}`, which nothing comes near. The three that draw a route have `height={640}`, which gives the picture and the code more room than a lab with a recorder has.
- **`<GridSearch>` and these labs agree.** `task.map` is the widget's grid, row for row (26 × 22 cells, 80 blocked, 492 free), and the searches check the same number of cells, on every route the chapter quotes. One count differs and should: the guess alone gives 61 steps and 169 cells in the widget, 57 and 297 in the lab (see 8.3).

## Lesson 8.1's lab

**Step 5: print the map.** Three blanks. `consoleLines={24}` makes the console tall enough for the line above the map and its 22 rows, so the whole map is seen at once.

```mdx
<CodeLab
  id="grid-maps"
  kind="rover"
  scene="plan-flat"
  maxTime={5}
  recorder={[]}
  consoleLines={24}
  saves={["to_cell", "to_xy"]}
  checks={[
    { type: "console", contains: "Rover in (3, 2) and dock in (22, 18)", label: "The rover is in cell (3, 2) and the dock in (22, 18)" },
    { type: "console", contains: "...R..#...#...", label: "The rover's row has an R" },
    { type: "console", contains: "###..D...", label: "The dock's row has a D" },
    { type: "expr", python: "to_cell(0.38, -0.47) == (16, 15)", label: "The cup is in cell (16, 15)", fail: "`to_cell(0.38, -0.47)` gave {to_cell(0.38, -0.47)}." },
    { type: "expr", python: "abs(to_xy((3, 2))[0] + 0.95) < 1e-9 and abs(to_xy((3, 2))[1] - 0.85) < 1e-9", label: "Cell (3, 2)'s middle is (−0.95, 0.85)" },
  ]}
  notes={[
    { when: "to_cell(0, 0)[1] < 0", on: "fail", text: "Your rover is in row {ROVER[1]}. Rows count down from the top: (TOP − y) ÷ CELL." },
    { when: "to_cell(-1, 0)[0] < 0", on: "fail", text: "Your rover is in column {ROVER[0]}. Columns count from the map's left edge: x − LEFT." },
    { when: "to_cell(0.38, -0.47) == (17, 16)", on: "fail", text: "The cup at (0.38, −0.47) is in column 16: the cell holds everything from its left edge up to its right edge, so drop the fraction instead of rounding." },
  ]}
  hints={[
    "How far is x from the left edge, in cells? Then drop the fraction with `int()`.",
    "Rows count down from the top: use TOP − y, not y − TOP.",
    "`col = int((x - LEFT) / CELL)`, `row = int((TOP - y) / CELL)`, `elif (col, row) == DOCK:`",
  ]}
  starter={`
    # 22 strings of 26 characters:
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
  `}
  solution={`
    # 22 strings of 26 characters:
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
        col = int((x - LEFT) / CELL)
        row = int((TOP - y) / CELL)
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
            elif (col, row) == DOCK:
                line += "D"
            else:
                line += MAP[row][col]
        print(line)
  `}
>
  Write `to_cell`, then print the map with the rover and the dock on it.
</CodeLab>
```

| | What happens here | The plan |
| --- | --- | --- |
| The reference | "Rover in (3, 2) and dock in (22, 18)", then the map with R and D | the same |
| `(y - TOP)` | "Rover in (3, -2) and dock in (22, -18)", no R and no D. Note: "Your rover is in row -2. Rows count down from the top: (TOP − y) ÷ CELL." | the same |
| `x / CELL`, without `LEFT` | "Rover in (-9, 2) and dock in (10, 18)", no R. Note: "Your rover is in column -9. Columns count from the map's left edge: x − LEFT." | the same |
| `round(...)` for `int(...)` | **The first line is wrong too**: "Rover in (4, 3) and dock in (23, 18)". The start is 3.5 and 2.5 cells from the corner, so rounding moves it. The cup lands in (17, 16), and the note is about the cup, as planned. | "the first lines pass" |
| `MAP[col][row]` | Stops on the line that reads the map: "`MAP[row][col]`: the row comes first, because `MAP` is a list of rows. There is no row 22 in `MAP`: its rows run from 0 to 21." | the same |

## Lesson 8.2's labs

**Step 4: put the loop in order.** Not the plan's puzzle in one way. The plan has the whole of `bfs` round the tiles, way back included. The way back is what step 5 asks for, so the puzzle would print its answer; and inside a function the last tile starts 16 spaces in, which leaves a phone 6 characters of it. Here the loop stands by itself, `neighbours` comes from the toolbox, and the program draws a cyan dot on every cell it found.

```mdx
<OrderAndRun
  id="search-order"
  kind="rover"
  scene="plan-flat"
  maxTime={5}
  recorder={[]}
  before={`
    from collections import deque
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
    while frontier:
  `}
  lines={[
    "    cell = frontier.popleft()",
    "    checked += 1",
    "    if cell == goal: break",
    "    for n in neighbours(grid, cell):",
    "        if n not in came_from:",
    "            came_from[n] = cell",
    "            frontier.append(n)",
  ]}
  after={`

    print("Checked", checked, "cells")
    for cell in came_from:
        plot("found", to_xy(cell))
  `}
  checks={[
    { type: "expr", python: "goal in came_from", label: "The search finds the dock" },
    { type: "console", contains: "Checked 469 cells", label: "It checks 469 cells, the dock's included" },
  ]}
>
  Put the loop of the search in order.
</OrderAndRun>
```

A working order passes whatever it is: `came_from[n] = cell` and `frontier.append(n)` may swap, and so may `checked += 1` and the line above it. With the `for` line above `cell = frontier.popleft()` Python stops, because `cell` has no value yet. Before a learner reaches 8.2's lab, `neighbours` is the course's version, and the console says so.

**Step 5: the way back.** Two blanks in one loop. The two variants run the same program with a different last line: `call`.

```mdx
<CodeLab
  id="search"
  kind="rover"
  scene="plan-flat"
  maxTime={5}
  recorder={[]}
  height={640}
  toolbox={["to_cell", "to_xy"]}
  saves={["bfs", "neighbours", "is_free", "draw"]}
  variants={[
    {
      label: "Small room",
      call: "report(SMALL, (0, 5), (4, 3))",
      checks: [
        { type: "console", contains: "Route of 6 steps; checked 20 cells", label: "6 steps, after checking 20 cells" },
        { type: "expr", python: "bfs(SMALL, (0, 5), (4, 3))[0] == [(0, 5), (1, 5), (2, 5), (3, 5), (4, 5), (4, 4), (4, 3)]", label: "The route runs from S to G", fail: "Yours runs from {bfs(SMALL, (0, 5), (4, 3))[0][0]} to {bfs(SMALL, (0, 5), (4, 3))[0][-1]}. S is (0, 5) and G is (4, 3)." },
      ],
    },
    { label: "The flat", call: "draw(report(task.map, START, DOCK))" },
  ]}
  checks={[
    { type: "console", contains: "Route of 35 steps; checked 469 cells", label: "35 steps, after checking 469 cells" },
  ]}
  notes={[
    { when: "bfs(SMALL, (0, 5), (4, 3))[0][0] == (1, 5)", on: "fail", text: "Your route has 6 cells; it should have 7, from the start to the goal. Did the loop stop before adding the start?" },
    { when: "bfs(SMALL, (0, 5), (4, 3))[0][0] == (4, 3)", on: "fail", text: "Your route runs from the goal back to the start. It was built goal-first: reverse it." },
  ]}
  hints={[
    "Start at the goal. Each cell's found-from cell is `came_from[cell]`. Keep stepping until there is nothing to step to.",
    "The start was found from nothing: `came_from[start]` is `None`. So keep going while `cell is not None`.",
    "`while cell is not None:` and `cell = came_from[cell]`",
  ]}
  starter={`
    from collections import deque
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
        while ___:
            path.append(cell)
            cell = ___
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

    # Try it
    report(SMALL, (0, 5), (4, 3))
  `}
  solution={`
    from collections import deque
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

    # Try it
    report(SMALL, (0, 5), (4, 3))
  `}
>
  `came_from` holds, for every cell found, the cell it was found from. Walk it back from the goal.
</CodeLab>
```

| | What happens here | The plan |
| --- | --- | --- |
| The reference, small room | "Route of 6 steps; checked 20 cells" | the same |
| The reference, the flat | "Route of 35 steps; checked 469 cells", and the route drawn in yellow | the same |
| `while cell != start:` | 5 and 34 steps. Note: "Your route has 6 cells; it should have 7, from the start to the goal. Did the loop stop before adding the start?" | the same |
| `path.reverse()` deleted | "Yours runs from (4, 3) to (0, 5). S is (0, 5) and G is (4, 3)." and the note "Your route runs from the goal back to the start. It was built goal-first: reverse it." The flat passes: its check reads only the printed line. | the same |
| `cell = came_from[goal]` | Stopped **after 4 s of real time**, not at `maxTime`: "Your program was still running after 4 s, going round the loop on line 45. It repeats while `cell is not None`. Does `cell` change each time round the loop?" The second variant is given 1 s. | "after 5 s" |
| `cell = came_from[path]` | "`path` is a list, and a dictionary cannot be asked for a list. Look up one thing from it, such as a cell `(col, row)`." | "Look up the cell, not the list" |
| `frontier.pop()`, the newest first | 6 steps after 46 cells; 209 steps after 298 | the same |
| `frontier[0]`, nothing taken out | "It repeats while there is something in `frontier`, which holds 3 things by now. Does the loop take something out of it each time round?" | |
| No `if n not in came_from` | "… which holds 1,414,978 things by now. Does the loop put the same things in again and again?" The number is however far it got. | |

Step 6's `<GridSearch>` gives the same 35 and 469.

## Lesson 8.3's lab

**Step 5: the guess and the priority.** Two blanks. `compare` runs the learner's own `bfs` from 8.2 beside their `astar`.

```mdx
<CodeLab
  id="a-star"
  kind="rover"
  scene="plan-flat"
  maxTime={5}
  recorder={[]}
  height={640}
  toolbox={["to_cell", "to_xy", "neighbours", "bfs", "draw"]}
  saves={["astar"]}
  variants={[
    {
      label: "Open floor",
      call: "compare(SPOT)",
      checks: [
        { type: "console", contains: "A* 30 steps, 31 cells checked", label: "A*: 30 steps, 31 cells checked" },
        { type: "expr", python: "guess((3, 2), (22, 18)) == 35", label: "The guess from the rover's cell to the dock is 35", fail: "`guess((3, 2), (22, 18))` gave {guess((3, 2), (22, 18)):.3g}." },
      ],
    },
    { label: "The dock", call: "compare(DOCK)" },
  ]}
  checks={[
    { type: "console", contains: "A* 35 steps, 206 cells checked", label: "A*: 35 steps, 206 cells checked" },
    { type: "expr", python: "guess((3, 2), (22, 18)) == 35", label: "The guess from the rover's cell to the dock is 35", fail: "`guess((3, 2), (22, 18))` gave {guess((3, 2), (22, 18)):.3g}." },
  ]}
  notes={[
    { when: "guess((0, 0), (3, 4)) == 5", on: "fail", text: "Your routes are shortest, but on the open floor you checked {astar(task.map, START, SPOT)[1]} cells. This rover moves only across and up, so across plus up is a closer guess, and it is still never too big." },
    { when: "guess((5, 5), (3, 3)) < 0", on: "fail", text: "Steps left can't be negative: use `abs()` on each direction." },
    { when: "guess((3, 2), (22, 18)) == 35 and len(astar(task.map, START, DOCK)[0]) > 36", on: "fail", text: "Your route to the dock is {len(astar(task.map, START, DOCK)[0]) - 1} steps; breadth-first search found 35. Your priority is only the guess: add the steps so far." },
    { when: "guess((3, 2), (22, 18)) == 35 and astar(task.map, START, SPOT)[1] > 400", on: "fail", text: "Your search has no guess in its priority, so it spreads in rings as breadth-first search does." },
    { when: "guess((3, 2), (22, 18)) > 35", on: "fail", text: "From the rover's cell to the dock your guess is {guess((3, 2), (22, 18)):.0f}, and the shortest route is 35. A guess that is too big can make A* pass by the best route." },
  ]}
  hints={[
    "How many columns apart are the two cells, and how many rows? Neither can be negative.",
    "The priority is the steps so far plus the guess left: `steps + guess(n, goal)`.",
    "`return abs(goal[0] - cell[0]) + abs(goal[1] - cell[1])` and `steps + guess(n, goal)`",
  ]}
  starter={`
    import heapq
    from toolbox import to_cell, to_xy, neighbours, bfs, draw

    def guess(cell, goal):
        # Steps left if nothing were in the way:
        # across plus up
        return ___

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
  `}
  solution={`
    import heapq
    from toolbox import to_cell, to_xy, neighbours, bfs, draw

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
  `}
>
  The search is written. Fill in the guess and the priority.
</CodeLab>
```

| Cells checked (steps) | Open floor | The dock | The note |
| --- | --- | --- | --- |
| Breadth-first search | 437 (30) | 469 (35) | |
| The reference | 31 (30) | 206 (35) | none |
| The straight-line guess | 256 (30) | 323 (35) | "Your routes are shortest, but on the open floor you checked 256 cells. This rover moves only across and up, so across plus up is a closer guess, and it is still never too big." |
| The guess alone | 31 (30) | 297 (**57**) | "Your route to the dock is 57 steps; breadth-first search found 35. Your priority is only the guess: add the steps so far." |
| The steps alone | 430 (30) | 466 (35) | "Your search has no guess in its priority, so it spreads in rings as breadth-first search does." |
| No `abs()` | 44 (30) | 263 (35) | "Steps left can't be negative: use `abs()` on each direction." |
| Twice the guess | 31 (30) | 410 (**43**) | "From the rover's cell to the dock your guess is 70, and the shortest route is 35. A guess that is too big can make A* pass by the best route." |

Every count is the plan's (it does not list the last row). `<GridSearch>` gives the same for breadth-first search and A*. For the guess alone it gives 61 steps after 169 cells, because it never looks again at a cell it has found; the program here takes a cell back when it reaches it in fewer steps. Step 7 is about the widget, so 61 and 169 are the numbers to quote there.

## Lesson 8.4's labs

**Step 1: the route planned for a point, behind a prediction.** Read only. The driver is 8.5's.

```mdx
<PredictPanel
  question="Every cell on this route is free. Will the rover reach the dock?"
  options={[
    { label: "It docks", feedback: "Look at where the route passes the table's legs." },
    { label: "It touches something on the way", correct: true },
    { label: "It won't start", feedback: "Every cell on the route is free. It starts happily." },
  ]}
  explain="Every cell on the route is free, but the rover is 18 cm across and a cell is 10 cm. With its middle in a free cell beside a leg, its side is in the leg. And once it is wedged, its wheels keep turning and counting (6.3), so its estimate walks on to the dock without it."
>
  <CodeLab
    id="robot-size-point"
    kind="rover"
    scene="plan-flat"
    maxTime={30}
    recorder={["bumper", "est"]}
    toolbox={["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "draw"]}
    variants={[{ label: "Realistic 1", noise: "realistic-1", seed: 1 }]}
    readOnly
    gate="ran"
    checks={[
      { type: "stopped-in", goal: "dock" },
      { type: "no-collisions" },
    ]}
    starter={`
      import math
      from toolbox import (update_pose, turn_to_face,
          to_cell, to_xy, astar, draw)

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
                  if math.hypot(cx - x, cy - y) >= LOOKAHEAD:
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

      grid = task.map
      path, checked = astar(grid,
          to_cell(task.start[0], task.start[1]),
          to_cell(GOAL[0], GOAL[1]))
      draw(path)
      follow(path, task.start)
    `}
  >
    A route planned on `task.map`, and the driver you will write in the next lesson.
  </CodeLab>
</PredictPanel>
```

**Step 4: grow the map.** Two blanks. The grid the program draws is shaded: the map's own blocked cells dark grey, the ones it added light grey.

```mdx
<CodeLab
  id="robot-size"
  kind="rover"
  scene="plan-flat"
  maxTime={5}
  recorder={[]}
  height={640}
  toolbox={["to_cell", "to_xy", "astar", "draw"]}
  saves={["inflate"]}
  variants={[
    {
      label: "Growth 1",
      call: "plan(1)",
      checks: [
        { type: "console", contains: "Growth of 1 cell(s): 43 steps", label: "Grown by one cell: a route of 43 steps" },
        { type: "expr", python: "sum(line.count('.') for line in inflate(task.map, 1)) == 310", label: "Grown by one cell, the flat has 310 free cells", fail: "Yours has {sum(line.count('.') for line in inflate(task.map, 1))}." },
      ],
    },
    {
      label: "Growth 2",
      call: "plan(2)",
      checks: [
        { type: "console", contains: "Growth of 2 cell(s): 47 steps", label: "Grown by two: 47 steps" },
        { type: "expr", python: "sum(line.count('.') for line in inflate(task.map, 1)) == 310", label: "Grown by one cell, the flat has 310 free cells", fail: "Yours has {sum(line.count('.') for line in inflate(task.map, 1))}." },
      ],
    },
    {
      label: "Growth 3",
      call: "plan(3)",
      checks: [
        { type: "console", contains: "Growth of 3 cell(s): no route", label: "Grown by three: no route" },
        { type: "expr", python: "sum(line.count('.') for line in inflate(task.map, 1)) == 310", label: "Grown by one cell, the flat has 310 free cells", fail: "Yours has {sum(line.count('.') for line in inflate(task.map, 1))}." },
      ],
    },
  ]}
  checks={[
    { type: "expr", python: "sum(line.count('.') for line in inflate(task.map, 1)) == 310", label: "Grown by one cell, the flat has 310 free cells", fail: "Yours has {sum(line.count('.') for line in inflate(task.map, 1))}." },
  ]}
  notes={[
    { when: "not any('.' in line for line in inflate(task.map, 1))", on: "fail", text: "Every cell came out blocked. Cells that are not near anything stay `\".\"`." },
    { when: "sum(line.count('.') for line in inflate(task.map, 1)) == 405", on: "fail", text: "Your walls grew on one side only. `range` stops before its second number: add 1." },
    { when: "sim.error == 'IndexError' and '>= len(grid' not in sim.source", on: "error", text: "Off the map counts as blocked: the walls. Keep the test before `grid[r][c]`." },
  ]}
  hints={[
    "The cell at row `r`, column `c` is `grid[r][c]`. Blocked cells hold `\"#\"`.",
    "A cell that is not near anything stays free.",
    "`if grid[r][c] == \"#\":` and `line += \".\"`",
  ]}
  starter={`
    from toolbox import to_cell, to_xy, astar, draw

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
  `}
  solution={`
    from toolbox import to_cell, to_xy, astar, draw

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
  `}
>
  Write the test at the heart of `inflate`.
</CodeLab>
```

**Step 7: drive it again.** Read only.

```mdx
<CodeLab
  id="robot-size-body"
  kind="rover"
  scene="plan-flat"
  maxTime={30}
  recorder={["bumper", "est"]}
  toolbox={["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "inflate", "draw"]}
  variants={[
    { label: "Realistic 1", noise: "realistic-1", seed: 1 },
    { label: "Realistic 2", noise: "realistic-2", seed: 2 },
    { label: "Realistic 3", noise: "realistic-3", seed: 3 },
  ]}
  readOnly
  gate="ran"
  checks={[
    { type: "stopped-in", goal: "dock" },
    { type: "no-collisions" },
  ]}
  starter={`
    import math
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
                if math.hypot(cx - x, cy - y) >= LOOKAHEAD:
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
  `}
>
  The same rover and the same driver. Only the map it plans on has changed.
</CodeLab>
```

| | What happens here | The plan |
| --- | --- | --- |
| Step 1, Realistic 1 | Clips the table's leg at **1.9 s**, wedges on the bookshelf's corner, and its count arrives at **13.8 s**, 138 cm from the dock | 1.9 s, 14.3 s, 1.4 m |
| The reference | Growth of 1: 43 steps. Of 2: 47 steps. Of 3: no route. 310 free cells after a growth of 1 (151 and 22 after 2 and 3). | the same |
| `line += "#"` in the `else` | "no route" three times. Note: "Every cell came out blocked. Cells that are not near anything stay `".".`" | the same |
| `grid[c][r]` | Stops: "`grid[r][c]`: the row comes first, because `grid` is a list of rows. There is no row 22 in `grid`: its rows run from 0 to 21." | the same |
| `range(row - cells, row + cells)`, both | 35 and 45 steps, then none, and 405 free cells. Note: "Your walls grew on one side only. `range` stops before its second number: add 1." | 35 steps, 405 |
| The off-the-map lines deleted | Stops: "There is no column 26 in `grid`: its columns run from 0 to 25. Check that a cell is on the grid before you look it up." Note: "Off the map counts as blocked: the walls. Keep the test before `grid[r][c]`." | the same |
| Step 7, Realistic 1, 2, 3 | Docks at **16.5, 16.5 and 16.6 s**, 1.6, 3.7 and 2.1 cm from the dock's middle, no touch. The estimate is never more than 1.7 cm out. | 17.0 s, 2.1 to 3.1 cm, 1.6 cm |

The three variants of `robotSize` each check their own line and all check the 310 cells, so a growth that is wrong in a way "Growth 3" cannot see still fails there.

## Lesson 8.5's labs

**Step 2: how far ahead, behind a prediction.** Read only: one program with a last line for each variant.

```mdx
<PredictPanel
  question="Which lookahead touches something?"
  options={[
    { label: "0.05 m: it aims too close", feedback: "Aiming close makes it hug the route, corners and all. Slow, not dangerous." },
    { label: "0.40 m: it cuts the corners", correct: true },
    { label: "Neither: the route is clear", feedback: "Clear for a rover whose middle stays on it." },
  ]}
  explain="Too short and the rover turns hard at every corner; too long and it cuts across them, out of the cells the plan made safe. About one and a half cells works here."
>
  <CodeLab
    kind="rover"
    scene="plan-flat"
    maxTime={30}
    recorder={["wheels", "bumper"]}
    id="follow-lookahead"
    toolbox={["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "inflate", "draw"]}
    variants={[
      { label: "0.05 m", noise: "realistic-1", seed: 1, call: "go(0.05)" },
      { label: "0.15 m", noise: "realistic-1", seed: 1, call: "go(0.15)" },
      { label: "0.40 m", noise: "realistic-1", seed: 1, call: "go(0.40)" },
    ]}
    readOnly
    gate="ran"
    checks={[
      { type: "stopped-in", goal: "dock" },
      { type: "no-collisions" },
    ]}
    starter={`
      import math
      from toolbox import (update_pose, turn_to_face,
          to_cell, to_xy, astar, inflate, draw)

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
                  if math.hypot(cx - x, cy - y) >= LOOKAHEAD:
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

      def go(lookahead):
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
    `}
  >
    The same route, driven three times. Only the lookahead changes.
  </CodeLab>
</PredictPanel>
```

**Step 3: task 1, drive the plan.** One blank.

```mdx
<CodeLab
  kind="rover"
  scene="plan-flat"
  maxTime={30}
  recorder={["range", "wheels", "bumper", "est"]}
  id="follow-the-plan"
  toolbox={["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "inflate", "draw"]}
  variants={[
    { label: "Realistic 1", noise: "realistic-1", seed: 1 },
    { label: "Realistic 2", noise: "realistic-2", seed: 2 },
    { label: "Realistic 3", noise: "realistic-3", seed: 3 },
  ]}
  checks={[
    { type: "stopped-in", goal: "dock" },
    { type: "no-collisions" },
    { type: "finish-within", seconds: 30 },
  ]}
  notes={[
    { when: "'< LOOKAHEAD' in sim.source and math.hypot(sim.x - task.start[0], sim.y - task.start[1]) < 0.4", on: "fail", text: "Your rover circled its start. The aim should move on while cells are too close and stop at the first one far enough away." },
    { when: "'robot.heading()' not in sim.source", on: "fail", text: "Your heading comes from the wheels. Over 17 s their small difference adds up; take the heading from the gyro (7.2)." },
    { when: "list(grid) == list(task.map)", on: "fail", text: "Plan on the grown map: `inflate(task.map, 1)`." },
  ]}
  hints={[
    "How far is the cell's middle (cx, cy) from the rover's estimate (x, y)?",
    "Pythagoras, as in 7.3: `math.hypot(cx - x, cy - y)`.",
    "`if math.hypot(cx - x, cy - y) >= LOOKAHEAD:`",
  ]}
  starter={`
    import math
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
  `}
  solution={`
    import math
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
                if math.hypot(cx - x, cy - y) >= LOOKAHEAD:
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
  `}
>
  Fill in the test that moves the aim along the route.
</CodeLab>
```

**Step 4: a box on the route, behind a prediction.** Read only. It opens with **the learner's own program from task 1** once that has passed (`program={{ lab: "follow-the-plan" }}`), and with the `starter` until then. The tag beside `main.py` says which: "Your program, read only" or "The course's program, read only".

```mdx
<PredictPanel
  question="At 3 s a box is put down on the route. What does the rover do?"
  options={[
    { label: "It drives round the box", feedback: "What in `follow` would tell it the box is there?" },
    { label: "It stops in front of the box", feedback: "Nothing in `follow` reads the range sensor." },
    { label: "It pushes into the box", correct: true },
  ]}
  explain="The plan was right for the map it was made on. The map is wrong now, and nothing in your program looks."
>
  <CodeLab
    kind="rover"
    scene="plan-flat"
    maxTime={30}
    recorder={["range", "bumper", "est"]}
    id="follow-the-plan-box"
    program={{ lab: "follow-the-plan" }}
    toolbox={["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "inflate", "draw"]}
    variants={[
      { label: "Box 1", noise: "realistic-1", seed: 1, scene: { appear: { at: 3, x: -0.25, y: 0.25, w: 0.2, h: 0.2 } } },
    ]}
    readOnly
    gate="ran"
    checks={[
      { type: "stopped-in", goal: "dock" },
      { type: "no-collisions" },
    ]}
    starter={`
      import math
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
                  if math.hypot(cx - x, cy - y) >= LOOKAHEAD:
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
    `}
  >
    Your program from the last step. At 3 s a box is put down on its route.
  </CodeLab>
</PredictPanel>
```

**Step 5: task 2, plan again.** Three blanks. It saves `go_to`, with `follow` and `mark` inside it.

```mdx
<CodeLab
  kind="rover"
  scene="plan-flat"
  maxTime={30}
  recorder={["range", "wheels", "bumper", "est"]}
  id="replan"
  toolbox={["update_pose", "turn_to_face", "to_cell", "to_xy", "to_world", "is_free", "astar", "inflate", "draw"]}
  saves={["go_to"]}
  variants={[
    { label: "Box 1", noise: "realistic-1", seed: 1, scene: { appear: { at: 3, x: -0.25, y: 0.25, w: 0.2, h: 0.2 } } },
    { label: "Box 2", noise: "realistic-1", seed: 1, scene: { appear: { at: 3, x: 0, y: 0.25, w: 0.2, h: 0.2 } } },
    { label: "No box", noise: "realistic-2", seed: 2 },
  ]}
  checks={[
    { type: "stopped-in", goal: "dock" },
    { type: "no-collisions" },
    { type: "finish-within", seconds: 30 },
  ]}
  notes={[
    { when: "'not is_free(' in sim.source", on: "fail", text: "A reading that ends in a free cell of the grown map is the new one: plan again when `is_free` is true." },
    { when: "'not is_free(' in sim.source", on: "error", text: "A reading that ends in a free cell of the grown map is the new one: plan again when `is_free` is true." },
    { when: "'is_free(known' in sim.source", on: "error", text: "`follow` is handed the grown map as `grid`: check against that." },
    { when: "'is_free(task.map' in sim.source", text: "Check against the grown map, `grid`: a reading near something the map has is that thing." },
    { when: "'inflate(task.map' in sim.source and sim.error == 'Stuck'", on: "error", text: "Grow the map you marked: `known`." },
    { when: "'mark(task.map' in sim.source", text: "Each new mark replaces the last one. Mark `known`, so that marks add up." },
  ]}
  hints={[
    "`to_cell(seen[0], seen[1])` is the cell the reading ended in. Is it free on the grown map?",
    "`mark(known, seen)` gives a new map with that cell blocked. Then the plan needs the grown version of it.",
    "`if is_free(grid, to_cell(seen[0], seen[1])):`, `known = mark(known, seen)` and `grid = inflate(known, 1)`",
  ]}
  starter={`
    import math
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
  `}
  solution={`
    import math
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

    go_to(GOAL, task.start)
  `}
>
  See the box, mark it on `known`, grow the map again, and plan from where you are.
</CodeLab>
```

**Step 7: task 3, the shelf.** It opens with the learner's own program from task 2 once that has passed, and the learner edits a copy: "Restore starter" goes back to the program it opened with.

```mdx
<CodeLab
  kind="rover"
  scene={{ base: "plan-flat", shelf: true }}
  maxTime={30}
  recorder={["range", "wheels", "bumper", "est"]}
  id="to-the-shelf"
  program={{ lab: "replan" }}
  toolbox={["update_pose", "turn_to_face", "to_cell", "to_xy", "to_world", "is_free", "astar", "inflate", "draw"]}
  variants={[{ label: "Realistic 1", noise: "realistic-1", seed: 1 }]}
  checks={[
    { type: "stopped-in", goal: "shelf", label: "Park beside the shelf" },
    { type: "no-collisions" },
  ]}
  notes={[
    { when: "tuple(GOAL) == tuple(task.goal)", on: "fail", text: "`GOAL` is still the dock. The shelf is at (0.85, −0.30)." },
  ]}
  starter={`
    import math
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

    go_to(GOAL, task.start)
  `}
  solution={`
    import math
    from toolbox import (update_pose, turn_to_face,
        to_cell, to_xy, to_world, is_free,
        astar, inflate, draw)

    LOOKAHEAD = 0.15
    SPEED = 0.25
    GOAL = (0.85, -0.30)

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

    go_to(GOAL, task.start)
  `}
>
  One more errand. Send the rover to the shelf: change `GOAL` to (0.85, −0.30).
</CodeLab>
```

| Steps 2 to 4 | What happens here | The plan |
| --- | --- | --- |
| Lookahead 0.05 m | Docks at 18.2 s, turning hard at every corner | 18.7 s |
| 0.15 m | Docks at 16.5 s | 17.0 s |
| 0.40 m | Cuts the first corner and clips the table's leg at 2.2 s; ends 138 cm from the dock | 2.2 s |
| Task 1's reference, Realistic 1, 2, 3 | 16.5, 16.5 and 16.6 s; 1.6, 3.7 and 2.1 cm from the middle; the estimate at most 1.7 cm out | 17.0 s, 2.1 to 3.1 cm, 1.6 cm |
| `< LOOKAHEAD` | Circles its start until 30 s, 2.5 m from the dock. Note: "Your rover circled its start. The aim should move on while cells are too close and stop at the first one far enough away." | the same |
| `turn = 1 * ...` | Swings wide beside the bookshelf, touches it at 7.8 s and never docks | 7.8 s |
| The gyro line deleted | Stops 20, 9 and 30 cm from the middle. **It is Realistic 3 that touches the bookshelf, at 16.4 s**, and Realistic 2 only just fails (the limit is 8 cm). Note: "Your heading comes from the wheels. Over 17 s their small difference adds up; take the heading from the gyro (7.2)." | 23 cm, touches at 14.8 s, 30 cm |
| `astar(task.map, ...)` | 8.4's step 1: the leg at 1.9 s on all three. Note: "Plan on the grown map: `inflate(task.map, 1)`." | the same |
| Box 1 on task 1's program | The box lands at 3 s, 0.3 m ahead. Touched at 4.2 s; the count reaches the dock at 16.5 s, 73 cm away. (Box 2: 5.2 s, 1.2 m away.) | 4.2 s, 0.7 m |

| Steps 5 and 7 | What happens here | The plan |
| --- | --- | --- |
| Task 2's reference, Box 1 | Stops at 3.4 s with the box 0.20 m ahead ("Something new at -0.34 0.25"), plans a 38-step route two rows lower, docks at **17.8 s**, 3.3 cm from the middle, no touch | 3.4 s, 18.3 s |
| Box 2 | Seen at 4.4 s ("-0.1 0.26"), docks at **18.2 s**, 3.1 cm | 4.5 s, 18.3 s |
| No box | 16.5 s, one plan | 17.0 s |
| `not is_free(...)` | Pushes into the box at 4.2 and 5.2 s, then at 6.8 s sees the bookshelf, which is on the map, and plans round it for ever: stopped after 4 s. "No box" docks. Note: "A reading that ends in a free cell of the grown map is the new one: plan again when `is_free` is true." | pushes into the box |
| `is_free(task.map, ...)` | **All three still dock**, at 18.8, 17.8 and 16.5 s: Box 1 plans again five times for the same box, and Box 2 twice. The plan's trouble at the bookshelf's corner does not come here, because the beam's side does not catch it on this route. The lab passes, and a note says what the choice risks: "Check against the grown map, `grid`: a reading near something the map has is that thing." | docks at 17.6 s with no box; touches the box in Box 2 |
| `is_free(known, ...)` | Stops: `follow` does not know the name `known`, which belongs to `go_to`. Note: "`follow` is handed the grown map as `grid`: check against that." | as the line above |
| `inflate(task.map, 1)` after the mark | Plans the same route again without a sleep, for ever: "Your program was still running after 4 s, going round the loop on line 72. It repeats while `not arrived`. … Time only moves inside `sleep()`." Note: "Grow the map you marked: `known`." | the same |
| `known = mark(task.map, seen)` | Passes. Note: "Each new mark replaces the last one. Mark `known`, so that marks add up." | the same |
| Task 3's reference | A 38-step route, parked at **14.4 s**, 1.7 to 2.7 cm from the spot on the three rovers, facing down the page. The package's middle is 12 cm from the rover's side. | 14.9 s, 1.7 to 2.7 cm, 12 cm |
| Task 2's program unchanged | Docks at the dock, 47 cm from the shelf's spot. Note: "`GOAL` is still the dock. The shelf is at (0.85, −0.30)." | |

- **A learner may finish task 1 in more ways than one**, and step 4 runs whatever passed. A program that docks and reads its range sensor could stop at the box; the prediction's `explain` says "nothing in your program looks", which would then be wrong. It has not come up with the blanks as they are.
- **Quote 17.8 s for "Box 1"** in steps 5 and 8.6's clip 8, and "about 18 s" for both boxes.

## Lesson 8.6's clips

Eight steps, one `<ClipQuiz>` each. Their questions, options and feedback are the plan's, with the simulator's numbers. A clip's `replay` carries everything its run depends on: the scene with its boxes and pickups, the rover (`noise`), its luck (`seed`), a driver of the lesson's (`autopilot`), how long to keep, and the program. A program that imports from the toolbox gets **the course's functions, always**: everyone sees the same run, whatever they saved.

**Clip 1, control.**

```mdx
<ClipQuiz
  id="checkpoint8-proportional"
  replay={{
    scene: "dock-wall",
    duration: 6,
    code: `
      KP = 20

      while True:
          error = robot.range() - 0.30
          robot.drive(KP * error, 0)
          sleep(0.05)
    `,
  }}
  lanes={["wheels", "range"]}
  question="This rover parks 0.30 m from the wall. Why do its wheels buzz once it is there?"
  options={[
    { label: "It keeps switching between two states at a threshold", feedback: "This program has no states. One line works out the command from the error, on every pass.", lesson: "priorities" },
    { label: "The gain is so big that every flicker in the reading becomes a big wheel command", correct: true, feedback: "The gain is 20. The rover hardly moves, but its reading flickers by a centimetre, and each flicker is multiplied by 20.", lesson: "proportional" },
    { label: "Its estimate of where it is keeps jumping", feedback: "This program keeps no estimate. It only reads the distance to the wall.", lesson: "drift-and-landmarks" },
    { label: "It keeps planning new routes", feedback: "There is no route here, only a distance to hold.", lesson: "follow-the-plan" },
  ]}
  cause={{
    t: 3,
    label: "Gain 20 /s: a centimetre of sensor noise asks for 0.2 m/s, and the wheel speed shakes by about 0.15 m/s. At 4 /s it parks as soon and shakes by 0.03 m/s.",
  }}
/>
```

**Clip 2, position.** 37 s long, so it plays at four times the speed first and at once the speed after.

```mdx
<ClipQuiz
  id="checkpoint8-dead-reckoning"
  replay={{
    scene: "dock-room",
    noise: "realistic-3",
    seed: 3,
    duration: 37,
    code: `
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
    `,
  }}
  lanes={["wheels", "est"]}
  speed={4}
  question="The program counted its way back and stopped. Why is it 69 cm from the dock?"
  options={[
    { label: "Its steering gain was too small to get there", feedback: "Look at the violet ghost: it steered straight to the dock. The steering did what the estimate asked.", lesson: "proportional" },
    { label: "It switched to “home” too early", feedback: "It turned for home at 30 s, as it was told to. Going home later would only add to the error.", lesson: "state-machines" },
    { label: "Its tyres differ slightly, so the heading it counted drifted, and every count after went the wrong way", correct: true, feedback: "The violet ghost is on the dock: by its own count the rover is home. The count's heading is 41° out by then.", lesson: "dead-reckoning" },
    { label: "It took the long way round", feedback: "It drove straight to where it thought the dock was. The length of the way is not the trouble.", lesson: "search" },
  ]}
  cause={{
    t: 30,
    label: "Already 57 cm out at 30 s, when it turns for home. With the heading from the gyro (7.2) the same program parks within 2 cm.",
  }}
/>
```

**Clip 3, planning.**

```mdx
<ClipQuiz
  id="checkpoint8-robot-size"
  replay={{
    scene: "plan-flat",
    noise: "realistic-1",
    seed: 1,
    duration: 8,
    code: `
      import math
      from toolbox import (update_pose, turn_to_face,
          to_cell, to_xy, astar, draw)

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
                  if math.hypot(cx - x, cy - y) >= LOOKAHEAD:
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

      grid = task.map
      path, checked = astar(grid,
          to_cell(task.start[0], task.start[1]),
          to_cell(GOAL[0], GOAL[1]))
      draw(path)
      follow(path, task.start)
    `,
  }}
  lanes={["bumper", "est"]}
  question="Every cell on the planned route is free. Why does the rover hit the table's leg?"
  options={[
    { label: "The route was planned for a point, and the rover's side is 9 cm from its middle", correct: true, feedback: "The route passes through the cell beside the leg. The middle of the rover fits there, and its side does not.", lesson: "robot-size" },
    { label: "Its heading drifted into the leg", feedback: "The violet ghost sits on the rover until the touch: the estimate is right to within a centimetre or two.", lesson: "drift-and-landmarks" },
    { label: "Its steering was too weak to make the turn", feedback: "The rover follows the yellow route closely. The route itself goes past the leg.", lesson: "follow-the-line" },
    { label: "It was told to ignore its range sensor", feedback: "It never reads it, true. But the leg is on the map, so a good plan needs no sensor to miss it.", lesson: "priorities" },
  ]}
  cause={{
    t: 1.9,
    label: "Its middle is in a free cell; its side is in the leg. Grow the map by a cell and plan for the middle.",
  }}
/>
```

**Clip 4, decisions.** `states` lists both states, so that the lane shows the one that never comes; `colours` gives it lesson 6.2's orange.

```mdx
<ClipQuiz
  id="checkpoint8-priorities"
  replay={{
    scene: "edge-room",
    duration: 9,
    code: `
      state = "follow"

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
    `,
  }}
  lanes={["state", "range", "bumper"]}
  states={["follow", "avoid"]}
  colours={{ avoid: "orange" }}
  question="The rover follows the wall well. Why does it push into the corner?"
  options={[
    { label: "Its wall-following gain is too high", feedback: "It keeps 0.20 m from the wall without a wobble. The gain is fine.", lesson: "proportional" },
    { label: "It doesn't know where it is", feedback: "It doesn't, and it has no need to: a reading of the wall ahead is enough to turn in time.", lesson: "dead-reckoning" },
    { label: "It needed a route round the room", feedback: "Following the wall is the route. It only has to turn when there is a wall ahead.", lesson: "search" },
    { label: "“Follow” is checked first, so “avoid” never gets a turn", correct: true, feedback: "The wall on the right is always near, so the first test is always true. The state lane never changes.", lesson: "priorities" },
  ]}
  cause={{
    t: 5.7,
    label: "The wall ahead is in range all the way in, but “follow” is checked first and keeps winning.",
  }}
/>
```

**Clip 5, control.**

```mdx
<ClipQuiz
  id="checkpoint8-follow-the-line"
  replay={{
    scene: "test-loop",
    duration: 4,
    code: `
      KP = 1

      while True:
          s = robot.line()
          robot.drive(0.5, KP * (s[-1] - s[0]))
          sleep(0.02)
    `,
  }}
  lanes={["wheels", "line"]}
  question="At 0.25 m/s this follower laps without trouble. Why does it leave the line at 0.5 m/s?"
  options={[
    { label: "It decided the line had ended", feedback: "This program has no such rule. When the sensors lose the tape it drives straight on.", lesson: "state-machines" },
    { label: "With a gain of 1 it can turn at most 1 rad/s, and this curve needs 1.67 rad/s at this speed", correct: true, feedback: "The steering signal is never more than 1, so a gain of 1 asks for 1 rad/s at most. At 0.25 m/s the curve needs 0.83 rad/s.", lesson: "follow-the-line" },
    { label: "Its idea of where it is drifted off the line", feedback: "It keeps no idea of where it is. It steers by the tape under it.", lesson: "drift-and-landmarks" },
    { label: "It needed a planned route round the curve", feedback: "The tape is its route. It saw the curve and could not turn hard enough.", lesson: "follow-the-plan" },
  ]}
  cause={{
    t: 1.2,
    label: "The steering signal is at its limit of 1. Speed ÷ radius = 0.5 ÷ 0.3 = 1.67 rad/s is needed.",
  }}
/>
```

**Clip 6, position.** The lesson drives (`autopilot`), as in 7.5. `start: "random"` is 7.5's too: without it the first guesses would have to be about the start, which is not what the program does.

```mdx
<ClipQuiz
  id="checkpoint8-particles"
  replay={{
    scene: { base: "particle-room", start: "random", pickup: { at: 30 } },
    noise: "realistic-1",
    seed: 10,
    autopilot: { type: "wander", speed: 0.3, near: 0.3, clear: 0.45, turn: "random", backOff: 0.3 },
    duration: 45,
    code: `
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
    `,
  }}
  lanes={["est", "wheels"]}
  speed={4}
  question="Until 30 s the cloud sits on the rover. Then the rover is picked up and set down elsewhere. Why does the estimate never follow?"
  options={[
    { label: "No guesses are near its new place, and resampling can only copy the guesses it has", correct: true, feedback: "By 30 s every guess is within a few centimetres of the old place. Copies of those are all there can be.", lesson: "particles" },
    { label: "It drives too slowly to catch up", feedback: "The cloud moves with the rover's wheels, at the rover's own speed. It is in the wrong place, not behind.", lesson: "proportional" },
    { label: "Its wander keeps turning it away", feedback: "The wander does not know about the cloud. Wherever the rover goes, the cloud makes the same moves from the wrong place.", lesson: "getting-unstuck" },
    { label: "Its map is out of date", feedback: "Nothing in the room has changed. The rover has.", lesson: "follow-the-plan" },
  ]}
  cause={{
    t: 30.5,
    label: "Every guess is where the rover was. A few fresh guesses at each update would find it again.",
  }}
/>
```

**Clip 7, decisions.**

```mdx
<ClipQuiz
  id="checkpoint8-getting-unstuck"
  replay={{
    scene: "pocket-room",
    seed: 7,
    duration: 22,
    code: `
      import random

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
    `,
  }}
  lanes={["state", "range", "bumper"]}
  states={["explore", "back up", "turn"]}
  speed={2}
  question="The rover never stops moving. Why is it going nowhere?"
  options={[
    { label: "Its turn is too weak to get it round", feedback: "It turns nearly a full circle each time. It comes out of every turn facing the same corner.", lesson: "proportional" },
    { label: "It thinks it is somewhere else", feedback: "This program has no idea of place at all, right or wrong.", lesson: "dead-reckoning" },
    { label: "The same situation gets the same response every time, so it repeats one loop", correct: true, feedback: "Back up, turn, drive, touch: the state lane shows the same pattern again and again.", lesson: "getting-unstuck" },
    { label: "It has no route out", feedback: "It has no goal to plan for: it is wandering. Its states repeat; 6.3 explains.", lesson: "search" },
  ]}
  cause={{
    t: 9.3,
    label: "The same box corner, clipped about every 3.6 s. A timeout on progress, with a turn that differs each time, frees it.",
  }}
/>
```

**Clip 8, planning.**

```mdx
<ClipQuiz
  id="checkpoint8-follow-the-plan"
  replay={{
    scene: { base: "plan-flat", appear: { at: 3, x: -0.25, y: 0.25, w: 0.2, h: 0.2 } },
    noise: "realistic-1",
    seed: 1,
    duration: 17,
    code: `
      import math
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
                  if math.hypot(cx - x, cy - y) >= LOOKAHEAD:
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
    `,
  }}
  lanes={["range", "bumper", "est"]}
  question="A box was put down on the route at 3 s. Why did the rover push into it?"
  options={[
    { label: "Its estimate put it somewhere else", feedback: "The violet ghost is on the rover until the touch. It parts from it afterwards, because the wheels slip against the box.", lesson: "dead-reckoning" },
    { label: "It was going too fast to stop", feedback: "It never tried to stop: the wheels keep their speed right up to the box.", lesson: "proportional" },
    { label: "It was stuck in a loop of states", feedback: "It has one job, following the route, and it kept doing it.", lesson: "getting-unstuck" },
    { label: "It drove the old plan and never checked for anything new", correct: true, feedback: "The route was planned once, before the box was there. Nothing in this program looks up from it.", lesson: "follow-the-plan" },
  ]}
  cause={{
    t: 4.3,
    label: "The range lane shows the box from 3 s on, and nothing in the program reads it. Seeing it, marking it and planning again docks at 17.8 s.",
  }}
/>
```

| Clip | What happens here | The plan |
| --- | --- | --- |
| 1 | At 0.30 m by 2.1 s, then back and forth within 3 cm, its wheel speeds shaking by 0.13 to 0.17 m/s. At 4 /s it is there by 2.4 s and they shake by 0.03. | 1.5 cm past |
| 2 | **57 cm out at 30 s**; stops at 35.6 s, **69 cm** from the dock, the ghost on it. With the gyro the same program parks within 2 cm. | 43 cm, 68 cm |
| 3 | Touches the leg at 1.9 s | the same |
| 4 | Touches the end wall at 5.7 s | the same |
| 5 | The steering signal is at 1 from 1.1 to 1.3 s, the tape is lost at 1.5 s, the wall comes at 1.9 s. **The marker is at 1.2 s**, where the signal is at its limit. | "about 2 s" |
| 6 | Seed 10: found within 2 s, 2 cm out until 30 s, set down 1.4 m away, and never nearer than 68 cm after. **The marker is at 30.5 s**, when the rover is on the floor again. | 30 s |
| 7 | Seed 7: the same box corner at 2.2, 5.5, 9.3, 12.9, 16.6 and 20.3 s. It turns nearly a full circle each time. | every 3.6 s |
| 8 | Touches the box at 4.2 s. With 8.5's task 2 it docks at **17.8 s**. | 18.3 s |

- **Another seed for clip 6** has to set the rover down more than a metre away and never find it again; the test checks both. For clip 7 it has to be stuck by 6 s.
- **The four categories** are named by the options' lessons. Step 10's summary card, which counts them, is not built. A clip with an `id` keeps its answer in the browser under `setpoint:clip:<id>` as `{ picked, correct }`, which is what a card has to read.

## How long the programs take

No learner waits for a search. In Python in the browser's worker a search of the flat takes about a thousandth of a second.

| | On the flat (10 cm) | With 5 cm cells |
| --- | --- | --- |
| `bfs`, start to dock | 0.8 ms | 3.4 ms |
| `astar`, start to dock | 0.7 ms | 3.0 ms |
| `astar`, open floor | 0.1 ms | 0.5 ms |
| `inflate` by one cell | 0.6 ms | 2.8 ms |

Those are Node's times on a laptop. A whole lab, from Run to the last check with all its variants, takes 25 to 150 ms in Chrome on the same machine: 50 ms for `grid-maps`, 30 to 145 ms for `a-star`, up to 100 ms for the driving labs of 8.5.

5 cm cells for a lab are `scene={{ base: "plan-flat", map: { cell: 0.05 } }}`. Breadth-first search then checks 1,925 cells for a 70-step route, the plan's number, and A* 752.
