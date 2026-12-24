# Chapter 8: Finding a way

Chapter slug `finding-a-way`. Six items (three lessons, two labs, one checkpoint), 83 minutes.

## Arc

- **Opening failure.** 7.6's last run: the rover knows where it is and where the dock is, faces the dock and drives, and ends pressed against the bookshelf's side, 0.7 m short. From 14 of 20 places in the flat it ends there.
- **Through-line.** A route is searched for, not aimed at. Lay a grid over the map, search outward from the start one ring at a time, let a guess of the distance left pull the search toward the goal, grow the walls so the plan has room for the rover's body, then drive the plan, watching for things the map does not know about.
- **True at the end.** (1) On a 10 cm grid the flat is 26 × 22 cells, 80 of them blocked; 5 cm cells make 2,288, and 20 cm cells make 143. (2) Breadth-first search from the corner to the dock finds a 35-step route (3.5 m) after checking 469 of the 492 free cells. A* finds a route as short after checking 206; across open floor to a spot 30 steps away, it checks 31 cells where breadth-first search checks 437. The guess alone (greedy search) checks 169 cells and takes 61 steps. (3) Planned for a point, the route squeezes between the table's legs and along the bookshelf's top: the rover clips a leg at 1.9 s, wedges on the bookshelf's corner, and its count reports arriving at 14.3 s while it is 1.4 m from the dock. With the walls grown by one cell, the route is 43 steps and the rover never touches anything; grown by two, 47 steps; by three, there is no way into the bay at all. (4) Aiming at the first route cell more than 0.15 m away, the rover docks in 17 s, within 3.1 cm of the dock's middle. When a box lands on its route at 3 s, it sees the box, marks it on the map, plans again and docks at about 18.3 s without a touch; without replanning it pushes into the box, and its count reaches the dock while it is 0.7 to 1.2 m away. (5) Sent to fetch a package from the bookshelf, it parks beside the shelf in 15 s, 12 cm from the package.
- **Misconceptions defused.** "A robot should head for its goal" (7.6's ending, and greedy search's 61 steps). "Search is trial and error" (breadth-first search is orderly: every cell one step away, then two). "A* finds a cleverer route" (a route as short as breadth-first search's, found with less work, and only much less when the guess is good). "A finer map is always better" (5 cm cells: 1,925 cells checked instead of 469 for the same route). "A route through free cells is safe" (for a point, not for a body). "The map is the world" (things move; plan again).
- **Scope fences.** Every program moves in four directions only; diagonal steps appear in `GridSearch` alone, at √2 = 1.41 cells each. Every step costs the same: rough floor that costs more (Dijkstra's search) is a sentence in a `Reveal`. No smoothing of routes beyond the lookahead. Replanning means planning again from scratch. No sampling planners. SLAM is named, not built. Maps are given by the lesson, except the scan demonstration in 8.1. The pose comes from counts and gyro (7.2), not the particle filter: over a 17 s route that is within 2 cm, and it keeps the programs short.
- **Failure that leads on.** The rover parks beside the shelf with the package 12 cm from its side. It has no hand.

## Shared setup

- **The flat.** `plan-flat`: 7.6's `lost-flat`, with its map given to the program and a fixed start in the top-left corner, (−0.95, 0.85), facing down the page (`task.start` = (−0.95, 0.85, −1.571)). The dock (goal "dock", radius 0.08 m) is at (1.00, −0.75), in the bay behind the bookshelf. 8.5's last step adds a package on the bookshelf's bottom shelf and a second goal, "shelf", at (0.85, −0.30).
- **The map.** `task.map` is the flat as a 10 cm grid: 22 strings of 26 characters, one string per row, top row first. "#" is blocked (some part of an obstacle lies in the cell) and "." is free. The walls are the map's edge. `task.cell` is 0.10, `task.top_left` is (−1.30, 1.10), the map's top-left corner in the room, and `task.goal` is the goal's middle (api-requests.md A8).
- **Cells.** A cell is a tuple `(col, row)`. Columns count from the left, rows from the top, both from 0: rows count down the page while y counts up the room. `to_cell(x, y)` is `(int((x - LEFT) / CELL), int((TOP - y) / CELL))`, and `to_xy(cell)` is the cell's middle. The start is in cell (3, 2) and the dock in (22, 18). Questions avoid points on a cell's edge, where Python's division can land on either side.
- **Moves.** Four neighbours, always looked at in the order right, up, left, down: `STEPS = [(1, 0), (0, -1), (-1, 0), (0, 1)]`. A step is 0.10 m, so a route of 35 steps is 3.5 m long.
- **Cells checked.** The number of cells a search takes off its frontier, the goal included. The chapter compares searches by it. `GridSearch` breaks ties exactly as the code does, so its counts match the console's.
- **The small room.** For working by hand, a 10 × 6 grid in the code (`SMALL`), with S at (0, 5) and G at (4, 3) inside a cup open at the bottom.
- **Driving.** 8.4 and 8.5 drive on "Realistic 1" to "Realistic 3" (chapter 7's three rovers, gyro drifting 1° a minute), with the pose from counts and gyro (7.2). Over a 17 s route the estimate stays within 1.6 cm of the truth.
- **Numbers used all chapter.** Grids: 2,288 cells at 5 cm (280 blocked), 572 at 10 cm (80 blocked, 492 free), 143 at 20 cm (28 blocked). Small room: breadth-first search, 6 steps, 20 cells checked; A*, 6 steps, 11 checked. The flat, start to dock, plain map: breadth-first search 35 steps, 469 checked; A* 35 steps, 206 checked; greedy 61 steps, 169 checked; taking the newest cell first instead of the oldest, 209 steps; A* with a straight-line guess, 323 checked; with diagonal steps, 3.21 m. Start to the open spot (0.25, −0.95), cell (15, 20): breadth-first search 30 steps, 437 checked; A* 30 steps, 31 checked; straight-line guess, 256. 5 cm cells: breadth-first search 1,925 checked, A* 752; 20 cm cells: 111 and 61. Walls grown by 1, 2, 3 cells: 310, 151 and 22 free cells; routes of 43 and 47 steps, then none. Driving the plain route: first touch at 1.9 s, the count "arrives" at 14.3 s, 1.4 m away. Driving the grown route: docks at 17.0 s, 2.1 to 3.1 cm from the dock's middle; lookahead 0.05 m: 18.7 s; 0.40 m: touches the table leg at 2.2 s. Box at 3 s: seen at 3.4 s (Box 1) or 4.5 s (Box 2), docks at about 18.3 s after one replan; without replanning, first touch at 4.2 s (Box 1) or 5.2 s (Box 2). To the shelf: 38 steps, 14.9 s.
- **Colours.** As before. On grids: blocked cells dark grey, grown cells light grey, cells checked pale violet with their order shown on request, the frontier ringed in cyan, the route a yellow line (the colour of goals).
- **Widgets.** `CodeLab`, `PredictPanel`, `OrderAndRun`, `ClipQuiz`, `Quiz`, `NumericAnswer`, `Reveal`. New in this chapter: `GridSearch` (W24: a grid you can search by hand); `ScanView`'s grid mode (W14: scans filling in a map); routes and grids drawn on the stage from Python (A12); an obstacle that appears mid-run (S26).
- **Worlds** (widgets.md section 6): `plan-flat`.

---

## 8.1 `grid-maps`: A map the robot can use

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Turn the flat into a grid of free and blocked cells, move between metres and cells, and watch scans fill a grid in.
- **Objective.** The learner can describe an occupancy grid (cells marked free or blocked; blocked if any part of an obstacle lies in the cell), say what finer and coarser cells cost, convert a position to a cell and a cell to its middle using the map's top-left corner and the cell size, read a grid stored as a list of strings, and explain how scans can build a grid (naming SLAM).
- **Prerequisites.** `lost-robot`, `frames`.
- **Python introduced.** A list of strings as a picture: `MAP[row][col]` is one character, `len(MAP)` the number of rows, `len(MAP[0])` the number of columns; `int()` to drop the fraction; a loop inside a loop (every column of every row); building a line with `+=` and printing it; `task.map`, `task.cell`, `task.top_left` and `task.goal` (api-requests.md A8).

### Steps

1. **Pinned.** The last moment of 7.6, replayed: the rover pressed against the bookshelf, the dock 0.7 m away on the other side.
   Interactive: `Quiz` "What does the rover need to get to the dock?" Options: (a) "A map it can search for a way round" (correct) (b) "A harder push toward the dock" — feedback: "It is already pushing, into the shelf." (c) "A better estimate of where it is" — feedback: "Its estimate is within a few centimetres. It knows where it is; it doesn't know a way." Explain: "Steering at the goal works only when nothing is in between. To find a way round, a program tries routes on a map before the rover drives one."
2. **Squares.** Interactive: `GridSearch` (W24) in `map` mode: the flat seen from above with a grid laid over it, blocked cells shaded, a cell-size switch (5, 10, 20 cm) and readouts for cells and blocked cells. Gate: `tried-sizes`.
   Text: "A map that divides the floor into cells and marks each one free or blocked is an <Term>occupancy grid</Term>. A cell is blocked if any part of anything lies in it, so a table leg 5 cm across blocks one or two of these 10 cm cells: the map errs on the side of caution."
3. **Which size?** Interactive: `Quiz` "Which grid would you plan on?" Options: (a) "5 cm: the most detail" — feedback: "2,288 cells. The search in the next lesson would check about four times as many, for detail finer than the rover needs." (b) "10 cm" (correct) (c) "20 cm: the fewest cells" — feedback: "143 cells, each wider than the rover's radius. Anything touching a cell blocks all of it, so narrow gaps can close." Explain: "A cell about the size of the rover's radius is a common choice: fine enough to keep the gaps it fits through, coarse enough to search quickly. This course uses 10 cm."
4. **Metres to cells.** `Figure`: the flat's grid with the top-left corner (−1.30, 1.10) marked, columns numbered along the top, rows down the side. Text: "Columns count from the left edge and rows from the top edge, both from 0. Rows go down the page while y goes up the room, so a row is worked out from the top: (TOP − y) ÷ CELL." Interactive: `NumericAnswer` "A cup is on the floor at (0.38, −0.47). Which column is it in?" answer 16, tolerance 0. Explain: "(0.38 − (−1.30)) ÷ 0.10 = 16.8. The cell runs from 16 to 17, so drop the fraction: column 16. Rounding would give 17, the next cell." Then `NumericAnswer` "Which row?" answer 15, tolerance 0. Explain: "(1.10 − (−0.47)) ÷ 0.10 = 15.7: row 15."
5. **Code it.** "Write `to_cell`, then print the map with the rover and the dock on it." (Code, below.)
6. **Maps from scans.** Interactive: `ScanView` (W14) in `grid` mode: the rover wanders the flat (the lesson drives, C21) over an empty grid; where each scan reading ends, its cell darkens, and a cell hit twice turns grey. Readouts: cells marked; "of the map's blocked cells, found"; "marked where the map says free". Gate: `ran` (30 s). Text: "Every reading ends at something solid. Mark where they end and a map draws itself. Most of the cells marked where the map says free are along the walls: the walls are the map's edge, and readings end a few millimetres inside it."
7. **Name it.** Text: "Marking scans needs the rover's pose: 7.3's dots were only as good as the estimate. A good estimate needs a map (7.5). Doing both at once is <Term>SLAM</Term>, simultaneous localisation and mapping. This course names it and leaves it there; many robot vacuums do it every time they clean."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `lost-robot`).
10. **Recall question 3** (brings back `frames`).

### Code

World `plan-flat`. Lab id `grid-maps`. Clean rover; the program does not drive. `saves: ["to_cell", "to_xy"]`. `maxTime: 5`.

Starter:

```python
MAP = task.map                  # 22 strings of 26 characters: "#" blocked, "." free
CELL = task.cell                # 0.10 m
LEFT, TOP = task.top_left       # (-1.30, 1.10): the map's top-left corner, in the room

def to_cell(x, y):
    # The (col, row) of the cell that holds the point (x, y)
    col = ___
    row = ___
    return (col, row)

def to_xy(cell):
    # The middle of a cell, in the room
    col, row = cell
    return (LEFT + (col + 0.5) * CELL, TOP - (row + 0.5) * CELL)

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
```

Reference solution: `col = int((x - LEFT) / CELL)`, `row = int((TOP - y) / CELL)`, `elif (col, row) == DOCK:`.

- **Pass criteria.** `console` contains "Rover in (3, 2) and dock in (22, 18)"; `console` contains "...R..#...#..." (the rover's row) and "###..D..." (the dock's row); `expr` `to_cell(0.38, -0.47) == (16, 15)` (label "The cup is in cell (16, 15)"); `expr` `abs(to_xy((3, 2))[0] + 0.95) < 1e-9 and abs(to_xy((3, 2))[1] - 0.85) < 1e-9` (label "Cell (3, 2)'s middle is (−0.95, 0.85)").
- **Hints.** (1) "How far is x from the left edge, in cells? Then drop the fraction with `int()`." (2) "Rows count down from the top: use TOP − y, not y − TOP." (3) The three lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - `row = int((y - TOP) / CELL)`: the rover's row comes out as −2, no "R" is printed, and the check names it: "Your rover is in row −2. Rows count down from the top: (TOP − y) ÷ CELL."
  - `col = int(x / CELL)`, without LEFT: "Column −9. Columns count from the map's left edge: x − LEFT."
  - `round(...)` in place of `int(...)`: the first lines pass, but the cup lands in (17, 16): "The cup at (0.38, −0.47) is in column 16: the cell holds everything from its left edge up to its right edge, so drop the fraction instead of rounding."
  - `MAP[col][row]`: "IndexError" rewritten as "`MAP[row][col]`: the row comes first, because MAP is a list of rows."

### Questions

1. (This lesson) "On a 10 cm grid, a table leg 5 cm across stands exactly where four cells meet. How many cells does it block?"
   - "4" (correct)
   - "1" — feedback: "It is smaller than one cell, but a part of it lies in each of the four, and any part blocks a cell."
   - "0" — feedback: "Any part of an obstacle in a cell blocks it. The map errs on the side of caution."
2. (Brings back `lost-robot`) "In 7.6 the rover was picked up and set down elsewhere, and its estimate found it again within 30 s. What made that possible?"
   - "A few fresh guesses at every update, so some landed near the new place" (correct)
   - "The median" — feedback: "The median kept fresh guesses from dragging the estimate. Finding the new place needed guesses near it."
   - "The gyro" — feedback: "The gyro measures turning, not being carried somewhere else."
3. (Brings back `frames`) "The rover is at (0.20, −0.30) facing 0°. A scan reading of 0.40 m comes from 90°, to its left. Where does it end, in the room?"
   - "(0.20, 0.10)" (correct)
   - "(0.60, −0.30)" — feedback: "That is 0.40 m straight ahead. 90° is to the rover's left, which faces up the room here."
   - "(0.20, −0.70)" — feedback: "That is to its right. Positive angles turn left."

### Recap

- An occupancy grid marks each cell free or blocked; any part of an obstacle blocks a cell.
- Finer cells keep more detail and cost more to search.
- `col = int((x − LEFT) ÷ CELL)`, `row = int((TOP − y) ÷ CELL)`: rows count down from the top.
- Scans can draw a map; doing that while also finding yourself on it is SLAM.

### Media

- None beyond the interactives.
- Video idea (later): the flat dissolving into a grid at three cell sizes, the table legs blocking more and more of the floor.

---

## 8.2 `search`: Searching outward

- **Kind** lab. **Minutes** 15. **Hardware** no.
- **Summary** Write breadth-first search and watch it spread across the grid until it finds the goal.
- **Objective.** The learner can describe breadth-first search (take the oldest cell off the frontier, add its free neighbours that have not been seen, remember where each was found from), predict which cells it checks first, put its loop in order, walk the found-from links back to get the route, and explain why the first route it finds has the fewest steps.
- **Prerequisites.** `grid-maps`, `priorities`.
- **Python introduced.** `from collections import deque`; `deque([start])`, `.append(x)` and `.popleft()`; a dictionary: `came_from = {start: None}`, `came_from[n] = cell`, `n in came_from`; a tuple as a dictionary's key; `while frontier:` (a queue with something in it counts as true); a comparison in a chain (`0 <= row < len(grid)`); `None` and `is not None`; `path.reverse()`; a function that returns two values (`return path, checked`).

### Steps

1. **Rings.** Interactive: `GridSearch` in `step` mode on the small room (S at (0, 5), G at (4, 3)), breadth-first search. Each tap of Step checks one cell; found cells show their number of steps from S; the frontier is ringed. Then `NumericAnswer` "How many steps is the shortest route from S to G?" answer 6, tolerance 0. Explain: "Four steps right along the bottom, two up into the cup. Every cell's number is one more than the neighbour it was found from, so the numbers spread out in rings."
2. **Name it.** Text: "The cells found but not yet checked are the <Term>frontier</Term>. Checking them in the order they were found, oldest first, makes the search spread one ring at a time: <Term>breadth-first search</Term>. A queue keeps that order: cells join at the back and leave from the front."
3. **Oldest first, or newest?** Interactive: `PredictPanel` wrapping `GridSearch` on the flat (start to dock) with the switch "Take the newest cell first". Options: (a) "The same route" — feedback: "Watch where the search goes first." (b) "A longer route" (correct) (c) "No route" — feedback: "Every free cell is still found; the order changes." Run: oldest first, 35 steps; newest first, the search dives along one direction until it is stopped, and its route is 209 steps (20.9 m), wandering over most of the flat. Explain: "Oldest first finds every cell one step away before any cell two steps away, so the first time it reaches the goal, no shorter route exists. Newest first follows one trail as far as it goes."
4. **Order the lines.** Interactive: `OrderAndRun` (W6), kind "rover", scene `plan-flat`. `before`: the code down to `while frontier:`; `after`: the way back and a line that draws the route. Tiles (leading spaces shown): `        cell = frontier.popleft()`, `        checked += 1`, `        if cell == goal: break`, `        for n in neighbours(grid, cell):`, `            if n not in came_from:`, `                came_from[n] = cell`, `                frontier.append(n)`. Checks: the route drawn is 35 steps. Wrong orders show what happened, with the code lab's own messages: with the `for` line above `cell = frontier.popleft()`, Python stops because `cell` has no value yet; with `came_from[n] = cell` and `frontier.append(n)` the other way round, it still works, because those two lines may swap.
5. **Code it: the way back.** "`came_from` holds, for every cell found, the cell it was found from. Walk it back from the goal." (Code, below.)
6. **The whole flat.** The run on "The flat" draws the route: 35 steps, after checking 469 of the 492 free cells. Interactive: `GridSearch` replaying the same search on the flat, the checked cells shaded in the order they were checked. Text: "To find a route of 35 steps it checked almost the whole flat, including the corner behind the rover. It had no idea which way the dock was. The next lesson gives it one."
7. **Recall question 1** (this lesson).
8. **Recall question 2** (brings back `grid-maps`).
9. **Recall question 3** (brings back `priorities`).

### Code

World `plan-flat`. Lab id `search`. Clean rover; the program does not drive. Variants: "Small room" (`call: "report(SMALL, (0, 5), (4, 3))"`) and "The flat" (`call: "draw(report(task.map, START, DOCK))"`). The route from `plot("route", points)` is drawn as a yellow line (A12). `toolbox: ["to_cell", "to_xy"]`. `saves: ["bfs", "neighbours", "is_free", "draw"]`. `maxTime: 5`.

Starter:

```python
from collections import deque
from toolbox import to_cell, to_xy

STEPS = [(1, 0), (0, -1), (-1, 0), (0, 1)]     # right, up, left, down

def is_free(grid, cell):
    col, row = cell
    return 0 <= row < len(grid) and 0 <= col < len(grid[0]) and grid[row][col] == "."

def neighbours(grid, cell):
    # The free cells next to this one, in the order right, up, left, down
    found = []
    for dc, dr in STEPS:
        n = (cell[0] + dc, cell[1] + dr)
        if is_free(grid, n):
            found.append(n)
    return found

def bfs(grid, start, goal):
    frontier = deque([start])          # found but not yet checked, oldest first
    came_from = {start: None}          # every cell found, and the cell it was found from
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
        return None, checked           # no route
    # Walk back from the goal, one found-from link at a time
    path = []
    cell = goal
    while ___:
        path.append(cell)
        cell = ___
    path.reverse()                     # it was built goal-first
    return path, checked

def report(grid, start, goal):
    path, checked = bfs(grid, start, goal)
    print("Route of", len(path) - 1, "steps; checked", checked, "cells")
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
```

Reference solution: `while cell is not None:` and `cell = came_from[cell]`.

- **Pass criteria.** "Small room": `console` contains "Route of 6 steps; checked 20 cells"; `expr` `bfs(SMALL, (0, 5), (4, 3))[0] == [(0, 5), (1, 5), (2, 5), (3, 5), (4, 5), (4, 4), (4, 3)]` (label "The route runs from S to G"). "The flat": `console` contains "Route of 35 steps; checked 469 cells".
- **Hints.** (1) "Start at the goal. Each cell's found-from cell is `came_from[cell]`. Keep stepping until there is nothing to step to." (2) "The start was found from nothing: `came_from[start]` is `None`. So keep going while `cell is not None`." (3) The two lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - `while cell != start:`: the start is left out: "Your route has 6 cells; it should have 7, from the start to the goal. Did the loop stop before adding the start?"
  - `path.reverse()` deleted: "Your route runs from the goal back to the start. It was built goal-first: reverse it."
  - `cell = came_from[goal]`: the loop never ends; the run is stopped at `maxTime` with "Your program was still running after 5 s. Does `cell` change each time round the loop?"
  - `cell = came_from[path]`: "TypeError: unhashable type: 'list'" rewritten as "Look up the cell, not the list: `came_from[cell]`."

### Questions

1. (This lesson) "Breadth-first search checks cells oldest first. Why is the first route it finds to the goal the shortest?"
   - "It finds every cell one step away before any cell two steps away, and so on, so nothing shorter was left" (correct)
   - "It tries every route and keeps the shortest" — feedback: "It never compares routes. It reaches each cell first by a shortest route, because of the order."
   - "The goal is always found last" — feedback: "Here it was found after 469 of 492 cells, but in the small room after 20 of 48. The order makes the route short, not the count."
2. (Brings back `grid-maps`) "Which cell holds the point (−0.42, 0.13)?"
   - "(8, 9)" (correct)
   - "(8, 12)" — feedback: "Rows count down from the top: (1.10 − 0.13) ÷ 0.10 = 9.7, row 9."
   - "(9, 10)" — feedback: "(−0.42 + 1.30) ÷ 0.10 = 8.8: drop the fraction, column 8. Rounding gives the next cell."
3. (Brings back `priorities`) "In 6.2 the wall follower checked 'avoid' before 'follow the wall'. What decided which rule won when both were true?"
   - "The order of the `if` and `elif` lines: the first true one runs" (correct)
   - "The rule with the bigger number" — feedback: "There were no numbers. The chain stops at the first true condition."
   - "Both ran, one after the other" — feedback: "In an `if`/`elif` chain only one branch runs."
   Explain: "Order decides here too: breadth-first search's queue decides which cell is checked next, and that order is what makes the route short."

### Recap

- The frontier is what has been found and not yet checked. Breadth-first search checks it oldest first, a ring at a time.
- `came_from` remembers where each cell was found from; walking it back from the goal gives the route.
- The first route breadth-first search finds has the fewest steps. It may check almost every cell to find it.

### Media

- None beyond the interactives.
- Video idea (later): breadth-first search's rings spreading across the flat, slowed down, the route appearing as the walk back from the dock.

---

## 8.3 `a-star`: A hint saves work

- **Kind** lesson. **Minutes** 14. **Hardware** no.
- **Summary** Add a guess of the distance left and check far fewer cells for the same route.
- **Objective.** The learner can state A*'s rule (check next the frontier cell with the smallest steps so far plus a guess of the steps left), work out the guess (steps across plus steps up, as if nothing were in the way), explain why a guess that is never too big still gives a shortest route, predict when the guess saves the most work, and explain why the guess alone (greedy search) is fooled.
- **Prerequisites.** `search`, `belief`.
- **Python introduced.** `import heapq`; `heapq.heappush(frontier, item)` and `heapq.heappop(frontier)`, which always takes the smallest; tuples compared item by item, so `(31, 4, cell)` comes before `(31, 9, cell)`; `abs()`; a second dictionary (`cost`).

### Steps

1. **Searching behind itself.** Interactive: `GridSearch` replaying 8.2's breadth-first search on the flat at speed, a counter climbing to 469. The rings spread up into the corner behind the rover as fast as toward the dock. Text: "It knew where the dock was and searched as if it didn't. Much of its work went in directions that could never lead there."
2. **A guess.** Text: "Give every cell a guess of how far it still is from the goal: the steps it would take if nothing were in the way, across plus up." Interactive: `NumericAnswer` "The rover is in cell (3, 2). An open spot by the bottom wall is cell (15, 20). What is the guess from the rover's cell?" answer 30, tolerance 0. Explain: "12 across and 18 down: 30 steps. Nothing is in the way here, so the guess is the route's true length."
3. **The rule.** Text: "Check next the frontier cell with the smallest steps so far plus guess left. A cell far from the start but close to the goal can beat one near the start that leads away. The guess is a <Term>heuristic</Term>; search with this rule is <Term>A*</Term>, said 'A star'."
   Interactive: `GridSearch` in `step` mode on the small room with A*: each found cell shows steps so far + guess. Stepping through, A* checks 11 cells to breadth-first search's 20, for the same 6-step route.
4. **Never too big.** Interactive: `Quiz` "Why guess with the steps as if nothing were in the way, rather than something bigger to be safe?" Options: (a) "Walls only make routes longer, so this guess is never more than the real distance" (correct) (b) "It is always the exact distance" — feedback: "Only when nothing is in the way. For a cell beside the bookshelf it can be far too small." (c) "Any guess would do" — feedback: "A guess that is sometimes too big can make a good cell look worse than it is, and A* can pass by the best route." Explain: "A guess that is never too big means A*'s first route to the goal is a shortest one, as breadth-first search's was."
5. **Code it.** "The search is written; fill in the guess and the priority." (Code, below.)
6. **When does the guess help?** The two runs, side by side in the console. "Open floor": breadth-first search 437 cells, A* 31, both 30 steps: A* walks straight there. "The dock": 469 against 206, both 35 steps. Text: "The guess to the dock is 35, and the route is 35. But many cells look as if they are on a 35-step route and turn out to be cut off by the bookshelf, and A* has to check each of them. A guess saves the most work when little is in the way."
7. **The guess alone.** Interactive: `PredictPanel` wrapping `GridSearch` (start to dock, "Greedy": check next the cell with the smallest guess, ignoring the steps so far). Options: (a) "The same 35-step route, with fewer cells checked" — feedback: "Fewer cells, yes. Now look at the route." (b) "A longer route" (correct) (c) "No route" — feedback: "It finds one, eventually." Run: greedy checks 169 cells and returns 61 steps: down toward the dock's row, along the bottom into the bookshelf, all the way back up its side, over the top and down again. Explain: "Nothing tells greedy search that the way it came was long. It is 7.6's mistake, aiming at the goal, made by a search. A* adds the steps so far, and that is what keeps its route short."
8. **Diagonal steps.** Interactive: `GridSearch` with the switch "Diagonal steps": the route to the dock shortens to 3.21 m. Text: "A diagonal step crosses a cell corner to corner: √(1² + 1²) = 1.41 cells, by Pythagoras." Then `NumericAnswer` "On 10 cm cells, how long is a route of 6 straight steps and 4 diagonal steps, in metres?" answer 1.17, tolerance 0.01. Explain: "6 × 0.10 + 4 × 0.1414 = 0.60 + 0.566 = 1.166, about 1.17 m. The programs in this course keep to four directions; the lookahead in 8.5 smooths the corners."
9. **Where A* comes from.** `Reveal`: "Peter Hart, Nils Nilsson and Bertram Raphael published A* in 1968 for Shakey, a robot at the Stanford Research Institute that planned its own routes between rooms. Edsger Dijkstra's search of 1959 is A* with no guess. It is what you need when some steps cost more than others, carpet more than tiles: then the priority is the cost so far."
10. **Recall question 1** (this lesson).
11. **Recall question 2** (brings back `search`).
12. **Recall question 3** (brings back `belief`).

### Code

World `plan-flat`. Lab id `a-star`. Clean rover; the program does not drive. Variants: "Open floor" (`call: "compare(SPOT)"`) and "The dock" (`call: "compare(DOCK)"`). `toolbox: ["to_cell", "to_xy", "neighbours", "bfs", "draw"]`. `saves: ["astar"]`. `maxTime: 5`.

Starter:

```python
import heapq
from toolbox import to_cell, to_xy, neighbours, bfs, draw

def guess(cell, goal):
    # Steps left if nothing were in the way: across plus up
    return ___

def astar(grid, start, goal):
    frontier = [(guess(start, goal), guess(start, goal), start)]   # (steps so far + guess, guess, cell)
    came_from = {start: None}
    cost = {start: 0}                    # steps from the start, for every cell found
    checked = 0
    while frontier:
        priority, left, cell = heapq.heappop(frontier)     # the smallest priority; on a tie, the smaller guess
        if priority > cost[cell] + left:
            continue                     # an old entry: this cell has been reached in fewer steps since
        checked += 1
        if cell == goal: break
        for n in neighbours(grid, cell):
            steps = cost[cell] + 1
            if n not in cost or steps < cost[n]:
                cost[n] = steps
                came_from[n] = cell
                heapq.heappush(frontier, (___, guess(n, goal), n))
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
SPOT = to_cell(0.25, -0.95)              # open floor by the bottom wall, left of the bookshelf

def compare(goal):
    path, checked = bfs(task.map, START, goal)
    print("BFS", len(path) - 1, "steps,", checked, "cells checked")
    path, checked = astar(task.map, START, goal)
    print("A*", len(path) - 1, "steps,", checked, "cells checked")
    draw(path)

# Try it
compare(SPOT)
```

Reference solution: `return abs(goal[0] - cell[0]) + abs(goal[1] - cell[1])` and `steps + guess(n, goal)`.

- **Pass criteria.** "Open floor": `console` contains "A* 30 steps, 31 cells checked". "The dock": `console` contains "A* 35 steps, 206 cells checked". `expr` `guess((3, 2), (22, 18)) == 35` (label "The guess from the rover's cell to the dock is 35").
- **Hints.** (1) "How many columns apart are the two cells, and how many rows? Neither can be negative." (2) "The priority is the steps so far plus the guess left: `steps + guess(n, goal)`." (3) The two lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - The straight-line guess, `math.hypot(goal[0] - cell[0], goal[1] - cell[1])`: the routes are as short, but 256 and 323 cells are checked: "Your routes are shortest, but you checked 256 cells. This rover moves only across and up, so across plus up is a closer guess, and it is still never too big."
  - Priority `guess(n, goal)` alone: "A* 57 steps, 297 cells checked" on the dock (this version reopens cells it later reaches in fewer steps, so it is not quite `GridSearch`'s greedy search, which takes 61): "Your route to the dock is 57 steps; breadth-first search found 35. Your priority is only the guess: add the steps so far."
  - Priority `steps` alone: the same routes as breadth-first search with nearly as much work (430 and 466 cells checked): "Your search has no guess in its priority, so it spreads in rings as breadth-first search does."
  - No `abs()`: cells past the goal get guesses that are too small; the routes are right but more cells are checked (44 and 263), and the guess check passes because the rover's cell is not past the dock: "Steps left can't be negative: use `abs()` on each direction."

### Questions

1. (This lesson) "On A*'s frontier: cell P is 10 steps from the start with a guess of 12; cell Q is 4 steps from the start with a guess of 20. Which is checked next?"
   - "P: 10 + 12 = 22 is smaller than 4 + 20 = 24" (correct)
   - "Q: it is nearer the start" — feedback: "That is breadth-first search's rule. A* adds the guess."
   - "P: its guess is smaller" — feedback: "Right cell, wrong reason: that is greedy search's rule. A* compares steps so far plus guess."
2. (Brings back `search`) "In both searches, what does `came_from` hold?"
   - "For every cell found, the cell it was found from" (correct)
   - "The cells already checked" — feedback: "It holds every cell found, checked or not, each with its found-from cell."
   - "The route" — feedback: "The route is walked out of it, backwards from the goal."
3. (Brings back `belief`) "In 7.4, a 'doorway' reading multiplied every bar by 0.9 or 0.1, and the bars then added up to 0.42. What came next?"
   - "Divide every bar by 0.42 so they add up to 1 again" (correct)
   - "Add 0.58 to the tallest bar" — feedback: "Every bar is scaled by the same factor, so their order stays the same."
   - "Nothing: 0.42 is the new belief" — feedback: "Chances for every place must add up to 1: the robot is somewhere."

### Recap

- A* checks next the cell with the smallest steps so far plus guess left.
- Across plus up is never more than the real distance on this grid, so A*'s route is a shortest one.
- The guess saves most when little is in the way: 31 cells instead of 437 in the open, 206 instead of 469 behind the bookshelf.
- The guess alone (greedy search) is fast and can be fooled: 61 steps instead of 35.

### Media

- None beyond the interactives.
- Video idea (later): breadth-first search and A* racing side by side across the flat, their checked cells counting up.

---

## 8.4 `robot-size`: Planning needs a body

- **Kind** lesson. **Minutes** 13. **Hardware** no.
- **Summary** Grow the walls by the rover's radius and see which paths survive.
- **Objective.** The learner can explain why a route planned for a point drives a round robot into things; grow the obstacles by the radius, in whole cells, and plan for the robot's middle (configuration space, inflation); write `inflate`, treating off the map as blocked; predict which routes survive growth by one, two and three cells; and choose a margin from how far the robot may stray from where it believes it is.
- **Prerequisites.** `a-star`, `drift-and-landmarks`.
- **Python introduced.** A loop inside a loop inside a loop: the cells around each cell; `range(row - cells, row + cells + 1)`; `or` joining four tests; building a new grid line by line instead of changing the old one.

### Steps

1. **Drive the route.** Interactive: `PredictPanel` wrapping a read-only `CodeLab` (variant "Realistic 1"): A* on `task.map`, then the course's driver (the one you write in 8.5). Options: (a) "It docks" — feedback: "Look at where the route passes the table's legs." (b) "It touches something on the way" (correct) (c) "It won't start" — feedback: "Every cell on the route is free. It starts happily." Run: at 1.9 s it clips a table leg; later it wedges itself on the bookshelf's corner; at 14.3 s its count says it has arrived, while it is 1.4 m from the dock. Explain: "Every cell on the route is free, but the rover is 18 cm across and a cell is 10 cm. With its middle in a free cell beside a leg, its side is in the leg. And once it is wedged, its wheels keep turning and counting (6.3), so its estimate walks on to the dock without it."
2. **Plan for the middle.** Text: "The rover's middle can never come nearer anything than its radius, 0.09 m. Grow every obstacle by that much and plan for the middle alone, and the rover becomes a point. The places its middle can be are its <Term>configuration space</Term>; growing the obstacles to make it is <Term>inflation</Term>." `Figure`: a table leg grown into a disc of radius 0.115 m (0.025 + 0.09), and the rover's middle as a dot sliding round its edge while the rover's body slides round the real leg, touching it and no more.
3. **How many cells?** Interactive: `NumericAnswer` "The radius is 0.09 m and a cell is 0.10 m. By how many whole cells must the blocked cells grow?" answer 1, tolerance 0. Explain: "0.09 m, rounded up to whole cells, is one cell. After growing by one, there is at least one whole cell between any free cell and anything blocked. With its middle in the middle of a free cell, the rover is at least 0.15 m from anything: 6 cm to spare. Anywhere in a free cell, at least 0.10 m: still clear."
4. **Code it.** "Write the test at the heart of `inflate`." (Code, below.)
5. **Which routes survive?** Interactive: `PredictPanel` wrapping `GridSearch` (`inflate` slider, 0 to 3 cells; start to dock; A*). The question comes before the slider unlocks: "Grown by three cells, what happens?" Options: (a) "A longer route" — feedback: "Look at the bay the dock is in." (b) "No route at all" (correct) (c) "The same route" — feedback: "Growing only ever closes cells." Run: no growth, 35 steps between the legs and along the bookshelf's top; one cell, 43 steps: round the table instead of between its legs, up beside the bookshelf, over its top and down the bay; two cells, 47 steps; three, no route. Explain: "The bay is six cells wide. Three from the bookshelf and three from the wall close it. Margin always costs routes."
6. **How much margin?** Interactive: `Quiz` "Over this route the estimate from counts and gyro strays at most 1.6 cm from the truth, and one cell of growth leaves 6 cm to spare at a cell's middle. Grow by two, to be safe?" Options: (a) "No: one cell already covers that, and two costs 4 extra steps and closes gaps" (correct) (b) "Yes: more margin is always safer" — feedback: "Three cells leave no route at all. Margin costs routes." (c) "No growth needed: the estimate is that good" — feedback: "Growth by the radius isn't margin. Without it the rover's side hits things however good the estimate." Explain: "The margin beyond the radius should cover how far the rover may be from where it thinks it is (7.2). With wheel counts alone, after a few minutes that can be tens of centimetres, and one cell would not be enough."
7. **Drive it again.** Read-only `CodeLab`: the same driver on the route planned on `inflate(task.map, 1)`. Run: 43 steps, docked at 17.0 s, 2.1 to 3.1 cm from the dock's middle on Realistic 1 to 3, no touch. Text: "Same rover, same driver. Only the map it planned on changed."
8. **Recall question 1** (this lesson).
9. **Recall question 2** (brings back `a-star`).
10. **Recall question 3** (brings back `drift-and-landmarks`).

### Code

World `plan-flat`. Lab id `robot-size`. Clean rover; the program does not drive. The grid from `plot("grid", grid)` is shaded over the room (A12). Variants: "Growth 1" (`call: "plan(1)"`), "Growth 2" (`call: "plan(2)"`), "Growth 3" (`call: "plan(3)"`). `toolbox: ["to_cell", "to_xy", "astar", "draw"]`. `saves: ["inflate"]`. `maxTime: 5`.

Starter:

```python
from toolbox import to_cell, to_xy, astar, draw

def near_blocked(grid, col, row, cells):
    # True if a cell within `cells` of (col, row), across or up, is blocked or off the map
    for r in range(row - cells, row + cells + 1):
        for c in range(col - cells, col + cells + 1):
            if r < 0 or r >= len(grid) or c < 0 or c >= len(grid[0]):
                return True              # off the map: a wall
            if ___:
                return True
    return False

def inflate(grid, cells):
    # A new grid with every blocked cell grown by `cells`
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
        print("Growth of", cells, "cell(s):", len(path) - 1, "steps")
        draw(path)

# Try it
plan(1)
```

Reference solution: `if grid[r][c] == "#":` and `line += "."`.

- **Pass criteria.** "Growth 1": `console` contains "Growth of 1 cell(s): 43 steps". "Growth 2": `console` contains "Growth of 2 cell(s): 47 steps". "Growth 3": `console` contains "Growth of 3 cell(s): no route". In every variant, `expr` `sum(line.count(".") for line in inflate(task.map, 1)) == 310` (label "Grown by one cell, the flat has 310 free cells").
- **Hints.** (1) "The cell at row `r`, column `c` is `grid[r][c]`. Blocked cells hold `\"#\"`." (2) "A cell that is not near anything stays free." (3) The two lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - `line += "#"` in the `else`: every cell is blocked and there is never a route: "Every cell came out blocked. Cells that are not near anything stay '.'."
  - `grid[c][r]`: an IndexError, or a map grown in the wrong places: "`grid[r][c]`: the row comes first."
  - `range(row - cells, row + cells)`: the walls grow only to the right and down the page; "Growth 1" finds a 35-step route through 405 free cells, and the free-cell check fails: "Your walls grew on one side only. `range` stops before its second number: add 1."
  - The off-the-map lines deleted: Python stops with an IndexError at the map's right or bottom edge (at the top and left edges a negative index quietly reads the far side of the map): "Off the map counts as blocked: the walls. Keep the test before `grid[r][c]`."

### Questions

1. (This lesson) "A robot vacuum 38 cm across plans on 10 cm cells. By how many cells should the obstacles grow?"
   - "2" (correct)
   - "1" — feedback: "One cell keeps its middle at least 0.15 m from anything blocked, and its radius is 0.19 m."
   - "4" — feedback: "Its radius is 0.19 m, not 0.38 m. Two cells leave 6 cm to spare; four would close most gaps."
2. (Brings back `a-star`) "Greedy search used only the guess and took 61 steps to the dock. A* took 35. What did A* add to the priority?"
   - "The steps so far" (correct)
   - "A bigger guess" — feedback: "A bigger guess could be too big. A* adds what it knows: how far it has come."
   - "Diagonal steps" — feedback: "Both searches moved in four directions."
3. (Brings back `drift-and-landmarks`) "In 7.2, twenty rovers wandered and then counted their way home. With the heading from the wheels they stopped 7 to 91 cm from the dock. What single change brought most of them within a few centimetres, even after 3 minutes?"
   - "Taking the heading from the gyro" (correct)
   - "Driving more slowly" — feedback: "Slower driving barely changes how a tyre difference bends the heading."
   - "Resetting at stripes" — feedback: "Stripes fixed the distance along a taped loop. In the room, the heading was the problem."

### Recap

- A route through free cells is safe for a point, not for a body.
- Grow the obstacles by the radius in whole cells and plan for the middle: configuration space.
- Off the map counts as blocked.
- Growth costs routes: 35, 43, 47 steps, then none. Choose the margin from how far the robot may stray.

### Media

- None beyond the interactives.
- Video idea (later): the flat's obstacles swelling cell by cell while the planned route is pushed outward and finally cut off.

---

## 8.5 `follow-the-plan`: Following the plan

- **Kind** lab. **Minutes** 15. **Hardware** yes.
- **Summary** Drive the planned path with your controller and replan when a box lands on it.
- **Objective.** The learner can drive a planned route by steering at a point a little way along it (a lookahead), with the pose from counts and gyro; say what too short and too long a lookahead do; notice with the range sensor something the map does not have; mark it, grow the map again and plan again from where the rover is (replanning); and say why robots replan instead of trusting one plan.
- **Prerequisites.** `robot-size`, `drive-straight`.
- **Python introduced.** `while not arrived:`; unpacking three returned values (`pose, arrived, seen = follow(...)`); `list(task.map)` for a copy to change; in given code, building a changed string from slices (`line[:col] + "#" + line[col + 1:]`).

### Steps

1. **Cells are not a path for wheels.** Text: "A route is a list of cells. Driving to each cell's middle in turn, stopping and turning at every corner, is slow, and the rover never lands exactly on a middle anyway. Instead, steer at a point a little way along the route, and keep moving that point on as you go. The rover curves along the route like a driver looking down the road. Each cell's middle on the route is a <Term>waypoint</Term>; how far ahead the rover aims is its lookahead." `Figure`: the route's waypoints as yellow dots; the rover with a cyan circle of radius 0.15 m round it; the first waypoint outside the circle ringed as the aim, an orange arrow from the rover to it.
2. **How far ahead?** Interactive: `PredictPanel` wrapping a read-only `CodeLab` (variants "0.05 m", "0.15 m" and "0.40 m", each `call: "go(...)"` with that lookahead, all on "Realistic 1"; the planned route on the grown map). "Which lookahead touches something?" Options: (a) "0.05 m: it aims too close" — feedback: "Aiming close makes it hug the route, corners and all. Slow, not dangerous." (b) "0.40 m: it cuts the corners" (correct) (c) "Neither: the route is clear" — feedback: "Clear for a rover whose middle stays on it." Run: 0.05 m docks in 18.7 s, turning sharply at every corner; 0.15 m in 17.0 s, smoothly; 0.40 m cuts the first corner and clips the table's leg at 2.2 s. Explain: "Too short and the rover turns hard at every corner; too long and it cuts across them, out of the cells the plan made safe. About one and a half cells works here."
3. **Drive the plan.** "Fill in the test that moves the aim along." (Code, task 1.) It docks in about 17 s on all three rovers.
4. **A box on the route.** Interactive: `PredictPanel` wrapping a read-only `CodeLab`: the learner's task 1 program (`program={{ lab: "follow-the-plan" }}`; the reference if there is none) on the variant "Box 1", where a 20 cm box is put down on the route at 3 s (S26). Options: (a) "It drives round the box" — feedback: "What in `follow` would tell it the box is there?" (b) "It stops in front of the box" — feedback: "Nothing in `follow` reads the range sensor." (c) "It pushes into the box" (correct). Run: the box drops at 3 s and the range lane shows it from then on; at 4.2 s the rover touches it and scrapes round it, wheels counting all the while, and its count reaches the dock while it is 0.7 m away. Explain: "The plan was right for the map it was made on. The map is wrong now, and nothing in your program looks."
5. **See it, mark it, plan again.** Text: "When the range sensor sees something close where the grown map says the floor is free, it is something new. Stop, mark it on your copy of the map, grow the map again and plan from where you are. Planning again when the world turns out different from the map is <Term>replanning</Term>." (Code, task 2.) Run: in "Box 1" the rover stops at 3.4 s with the box about 0.2 m ahead, marks one cell and plans a route two rows lower, under the box; it docks at about 18.3 s without a touch. "Box 2" is seen at 4.5 s, with the same result. Text: "Why check against the grown map? A reading that ends in a grown cell is near something the map already has, such as the bookshelf's corner caught by the side of the beam. Only a reading that ends where even the grown map is free is new."
6. **Why not a perfect map?** Interactive: `Quiz` "Why not give the robot a perfect map and skip the watching?" Options: (a) "Rooms change: boxes are put down, chairs move, doors close" (correct) (b) "A perfect map would be too big to search" — feedback: "This map is 572 cells and A* checks a few hundred. The trouble is that a map shows the room as it was." (c) "The sensor is more accurate than the map" — feedback: "Here the map is exact. It is the room that changed." Explain: "A map is out of date the moment something moves. Robots that work among people plan, drive, watch and plan again."
7. **The shelf.** "One more errand. Send the rover to the shelf: change `GOAL` to (0.85, −0.30)." (Code, task 3.) Run: a 38-step route over the bookshelf's top and down the bay; it parks beside the shelf at about 14.9 s, facing down the page. Text: "A package sits on the bookshelf's bottom shelf, 12 cm from the rover's side. The rover found its way across the flat, round a table, past a box nobody told it about, and stopped where it was sent. It has no way to pick the package up. The next chapter gives it an arm."
8. **Where it comes from.** `Reveal`: "Steering at a point a fixed distance along the path is called pure pursuit. Carnegie Mellon's robot vehicles used it in the 1980s, and it is still a common first choice for robots that follow paths."
9. **Recall question 1** (this lesson).
10. **Recall question 2** (brings back `robot-size`).
11. **Recall question 3** (brings back `drive-straight`).

### Code

World `plan-flat`. `recorder: ["range", "wheels", "bumper", "est"]`. `maxTime: 30`. In every task the pose is the 7.2 estimate (counts and gyro), drawn as the violet ghost; the route is drawn with `draw` (8.2).

**Task 1 (step 3): follow the route.** Lab id `follow-the-plan`. Variants "Realistic 1" to "Realistic 3". `toolbox: ["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "inflate", "draw"]`.

Starter:

```python
import math
from toolbox import update_pose, turn_to_face, to_cell, to_xy, astar, inflate, draw

LOOKAHEAD = 0.15                  # aim at the first route cell at least this far away, m
SPEED = 0.25                      # m/s
GOAL = task.goal                  # the dock's middle

def follow(path, pose):
    # Drive along the route from pose; return the pose on arrival
    last_left, last_right = robot.encoders()
    i = 0                                            # the route cell being aimed at
    while True:
        left, right = robot.encoders()
        x, y, theta = update_pose(pose, left - last_left, right - last_right)
        theta = task.start[2] + robot.heading()      # 7.2: heading from the gyro
        pose = (x, y, theta)
        last_left, last_right = left, right
        plot("est_x", x)
        plot("est_y", y)
        plot("est_theta", theta)
        while i < len(path) - 1:                     # move the aim along the route...
            cx, cy = to_xy(path[i])
            if ___ >= LOOKAHEAD:                     # ...until it is far enough ahead
                break
            i = i + 1
        aim_x, aim_y = to_xy(path[i])
        speed = SPEED
        if i == len(path) - 1:                       # the last cell: aim at the goal itself
            aim_x, aim_y = GOAL
            to_go = math.hypot(aim_x - x, aim_y - y)
            if to_go < 0.03:
                robot.stop()
                return pose
            speed = min(SPEED, 2 * to_go)            # slow down over the last 12 cm
        robot.drive(speed, 3 * turn_to_face(pose, aim_x, aim_y))
        sleep(0.05)

grid = inflate(task.map, 1)
path, checked = astar(grid, to_cell(task.start[0], task.start[1]), to_cell(GOAL[0], GOAL[1]))
draw(path)
follow(path, task.start)
```

Reference solution: the blank is `math.hypot(cx - x, cy - y)`.

- **Pass criteria.** In each variant: `stopped-in` goal "dock"; `no-collisions`; `finish-within` 30 s. In our runs the reference docks at 17.0 s on all three rovers, 2.1 to 3.1 cm from the dock's middle, and its estimate is never more than 1.6 cm from the truth.
- **Hints.** (1) "How far is the cell's middle (cx, cy) from the rover's estimate (x, y)?" (2) "Pythagoras, as in 7.3: `math.hypot(cx - x, cy - y)`." (3) The reference line.
- **Likely wrong programs and what the learner sees.**
  - `< LOOKAHEAD`: the aim never leaves the start cell, and the rover turns tight circles there until time runs out. The lab's note: "Your rover circled its start. The aim should move on while cells are too close and stop at the first one far enough away."
  - The turn gain lowered from 3 to 1: the rover swings wide where the route turns up beside the bookshelf, touches its side at about 7.8 s and never docks. `no-collisions` fails.
  - The gyro line deleted (heading from the wheels): Realistic 1 stops 23 cm from the dock's middle, Realistic 3 30 cm, and Realistic 2 touches the bookshelf at 14.8 s. The lab's note: "Your heading comes from the wheels. Over 17 s their small difference adds up; take the heading from the gyro (7.2)."
  - `astar(task.map, ...)`, planning on the plain map: 8.4's run, the leg clipped at 1.9 s. The lab's note: "Plan on the grown map: `inflate(task.map, 1)`."

**Task 2 (step 5): plan again.** Lab id `replan`. Variants "Box 1" ("Realistic 1", `scene: { appear: { at: 3, x: -0.25, y: 0.25, w: 0.20, h: 0.20 } }`), "Box 2" ("Realistic 1", the same box at (0.00, 0.25)) and "No box" ("Realistic 2"). `toolbox: ["update_pose", "turn_to_face", "to_cell", "to_xy", "to_world", "is_free", "astar", "inflate", "draw"]`. `saves: ["go_to"]`, which brings `follow`, `mark`, `LOOKAHEAD`, `SPEED` and the imports with it (codelab.md, toolbox). The goal is a parameter of `follow` and `go_to`, not the global `GOAL`, because 11.2 imports `go_to` and calls it twice, once for each station.

Starter: task 1's reference, with `mark`, the range check, `follow`'s new returns and goal, and the replanning loop wrapped as `go_to`:

```python
import math
from toolbox import update_pose, turn_to_face, to_cell, to_xy, to_world, is_free, astar, inflate, draw

LOOKAHEAD = 0.15
SPEED = 0.25
GOAL = task.goal

def mark(grid, point):
    # A copy of grid with the cell holding point blocked
    col, row = to_cell(point[0], point[1])
    new = list(grid)
    new[row] = grid[row][:col] + "#" + grid[row][col + 1:]
    return new

def follow(path, pose, grid, goal):
    # Drive along the route to goal; return (pose, arrived, seen), where seen is a point the map did not have
    last_left, last_right = robot.encoders()
    i = 0
    while True:
        left, right = robot.encoders()
        x, y, theta = update_pose(pose, left - last_left, right - last_right)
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
        if d < 0.20:                                 # something close ahead
            seen = to_world(pose, d + 0.11, 0)       # 0.09 m to the sensor, then 2 cm into the thing
            if ___:                                  # the grown map says that spot is free: it is new
                robot.stop()
                return pose, False, seen
        robot.drive(speed, 3 * turn_to_face(pose, aim_x, aim_y))
        sleep(0.05)

def go_to(goal, pose):
    # Plan from pose to goal, drive, plan again when something new is in the way; return the pose on arrival
    known = list(task.map)                           # the map, plus anything the rover finds
    grid = inflate(known, 1)
    arrived = False
    while not arrived:
        path, checked = astar(grid, to_cell(pose[0], pose[1]), to_cell(goal[0], goal[1]))
        if path is None:
            print("No route")
            return pose
        draw(path)
        pose, arrived, seen = follow(path, pose, grid, goal)
        if not arrived:
            print("Something new at", round(seen[0], 2), round(seen[1], 2))
            known = ___                              # mark it on the map
            grid = ___                               # and grow the map again
    return pose

go_to(GOAL, task.start)
```

Reference solution: `is_free(grid, to_cell(seen[0], seen[1]))`, `mark(known, seen)` and `inflate(known, 1)`.

- **Pass criteria.** In each variant: `stopped-in` goal "dock"; `no-collisions`; `finish-within` 30 s; `require: 3`. In our runs: "Box 1" sees the box at 3.4 s and "Box 2" at 4.5 s; each plans once more and docks at 18.3 s, 2.2 to 3.0 cm from the dock's middle, without a touch; "No box" docks at 17.0 s without replanning.
- **Hints.** (1) "`to_cell(seen[0], seen[1])` is the cell the reading ended in. Is it free on the grown map?" (2) "`mark(known, seen)` gives a new map with that cell blocked. Then the plan needs the grown version of it." (3) The three lines of the reference.
- **Likely wrong programs and what the learner sees.**
  - `not is_free(...)` in the check: the box stands in a free cell of the grown map, so it is never marked, and the rover pushes into it at 4.2 s, as in step 4. The lab's note: "A reading that ends in a free cell of the grown map is the new one: plan again when `is_free` is true."
  - `is_free(known, ...)`, the plain map in the check: at 6.9 s, going up beside the bookshelf, the side of the beam catches its corner while the point straight ahead lands in a cell the plain map calls free, so the rover stops and plans again for something the map already has. With no box it still docks, at 17.6 s; in "Box 2" it plans four times and touches the box, and `no-collisions` fails. The lab's note: "Check against the grown map, `grid`: a reading near something the map has is that thing."
  - `grid = inflate(task.map, 1)` in place of `inflate(known, 1)`: the mark is thrown away, the same route comes back, and `follow` sees the box again at once; the program goes round and round without time moving until the lab stops it ("time stood still", codelab.md's messages). The lab's note: "Grow the map you marked: `known`."
  - `known = mark(task.map, seen)`: each new mark replaces the last. With one box this passes; the lab's note suggests `known` so that marks add up.

**Task 3 (step 7): to the shelf.** Lab id `to-the-shelf`. Starter: the learner's task 2 program (`program={{ lab: "replan" }}`; the reference if there is none), with the instruction "Change `GOAL` to (0.85, −0.30)." (`go_to(GOAL, task.start)` then plans to the shelf.) Variant "Realistic 1", `scene: { shelf: true }` (the package and the goal "shelf", section 6).

- **Pass criteria.** `stopped-in` goal "shelf" (label "Park beside the shelf"); `no-collisions`. In our runs: a 38-step route (A* checks 181 cells), parked at 14.9 s, 1.7 to 2.7 cm from the spot on Realistic 1 to 3, facing down the page. The package's middle is 12 cm from the rover's side.

### Questions

1. (This lesson) "The lookahead is 0.15 m. The next route cells are 0.06, 0.12, 0.18 and 0.24 m from the rover. Which does it aim at?"
   - "The one 0.18 m away" (correct)
   - "The one 0.12 m away" — feedback: "The aim moves on past cells that are too close. 0.12 m is under 0.15 m."
   - "The one 0.24 m away" — feedback: "It stops at the first cell far enough away."
2. (Brings back `robot-size`) "A reading ends in a cell that is free on the plain map but blocked on the grown map. Why does the program not replan?"
   - "The cell is next to something the map already has, so the reading is most likely that thing" (correct)
   - "Grown cells can never hold anything" — feedback: "They can: they are free floor, blocked only to keep the rover's middle away. But a reading there is explained by the thing beside it."
   - "The rover can't drive there anyway, so it doesn't matter" — feedback: "It might matter, if a new box stood there. The program bets that a reading beside a known thing is that thing."
3. (Brings back `drive-straight`) "In 5.3 the rover held its heading with turn = gain × heading error. What does `3 * turn_to_face(pose, aim_x, aim_y)` do?"
   - "The same: a turn rate of 3 times the heading error, toward the aim" (correct)
   - "Turns 3 radians toward the aim" — feedback: "It is a turn rate, set again every 0.05 s, as in 5.3."
   - "Drives 3 times faster toward the aim" — feedback: "The 3 multiplies the turn, not the speed."

### Recap

- Steer at a waypoint a lookahead along the route: too short turns sharply at every corner, too long cuts the corners.
- A plan is only as good as the map. Watch for what the map does not have.
- Seen something new? Mark it, grow the map again and plan from where you are.
- The rover can now get anywhere in the flat. It still cannot pick anything up.

### Media

- None beyond the interactives.
- Video idea (later): the box dropping onto the route, the rover stopping, one cell turning dark and the yellow route redrawing round it.

### Optional hardware

For robots with encoders and a gyro (tier 2). Tape a grid of 0.3 m squares on the floor, 6 across and 5 down, and stand two boxes on squares. Write the map as five strings of six characters, "#" where a box stands. Mark the start with an L of tape in the middle of a corner square, facing along a row, and measure everything from there: copy `to_cell` and `to_xy` into your program with `CELL = 0.3` and `LEFT, TOP` set to the grid's top-left corner in that frame, start from `pose = (0, 0, 0)` and take the heading from the gyro alone. Squares this big leave room for a robot under about 25 cm across that keeps near their middles, so plan on the map as it is. Plan with your `astar`, drive with your `follow`, and measure where it stops against the middle of the goal square. If your robot has a distance sensor at the front, stand a third box on the route while it drives.

---

## 8.6 `checkpoint`: Checkpoint: what went wrong?

- **Kind** checkpoint. **Minutes** 12. **Hardware** no.
- **Summary** Watch short runs that fail and name the cause: control, decisions, position or planning.
- **Objective.** Given a short replay of a failing run, the learner can say which part of the robot's program failed (its control, its decisions, its idea of where it is, or its plan) and name the specific cause, practising course outcome 1.
- **Prerequisites.** Chapters 5 to 8.
- **No pass mark.** As 4.6: every answer shows its replay again with the cause marked; wrong answers link to the lesson to revisit. Nothing is gated.

### Steps

1. **Intro.** "Eight short runs from chapters 5 to 8. Each one fails. Watch it, then say what went wrong. Scrub back and forth as often as you like. This time there are four categories: control (chapter 5), decisions (chapter 6), position (chapter 7) and planning (chapter 8)."
2. to 9. **One `ClipQuiz` per step**, in this order (no two neighbours from the same chapter). Every clip autoplays once, then scrubs. Options are one per category, worded for the clip; the correct one's feedback confirms the cause, and each wrong one's feedback names the lesson that explains it (`lesson` slug). Authors set `cause.t` from the replay.

   - **Clip 1 (`proportional`).** Scene `dock-wall`, the 5.2 parking program with `KP = 20`. The rover goes about 1.5 cm past 0.30 m, comes back, and its wheels buzz while it is parked. Lanes `["wheels", "range"]`. Question: "This rover parks 0.30 m from the wall. Why do its wheels buzz once it is there?" Options: "The gain is so big that every flicker in the reading becomes a big wheel command" (correct, control, `proportional`); "It keeps switching between two states at a threshold" (decisions, `priorities`); "Its estimate of where it is keeps jumping" (position, `drift-and-landmarks`); "It keeps planning new routes" (planning, `follow-the-plan`). Cause: once parked, label "Gain 20 /s: a centimetre of sensor noise asks for 0.2 m/s, and the wheel speed shakes by about 0.15 m/s. At 4 /s it parks in about 2 s and shakes by 0.03 m/s."
   - **Clip 2 (`dead-reckoning`).** Scene `dock-room`, "Realistic 3", the 7.1 program (heading from the wheels). The violet ghost and the blue rover part; the rover stops 68 cm from the dock with its ghost on it. Lanes `["wheels", "est"]`. Question: "The program counted its way back and stopped. Why is it 68 cm from the dock?" Options: "Its tyres differ slightly, so the heading it counted drifted, and every count after went the wrong way" (correct, position, `dead-reckoning`); "Its steering gain was too small to get there" (control, `proportional`); "It switched to 'home' too early" (decisions, `state-machines`); "It took the long way round" (planning, `search`). Cause: t = 30 s, label "Already 43 cm out at 30 s. With the heading from the gyro (7.2) the same run parks within a few centimetres."
   - **Clip 3 (`robot-size`).** Scene `plan-flat`, "Realistic 1", A* on the plain map and the 8.5 driver: 8.4's first run. Lanes `["bumper", "est"]`. Question: "Every cell on the planned route is free. Why does the rover hit the table's leg?" Options: "The route was planned for a point, and the rover's side is 9 cm from its middle" (correct, planning, `robot-size`); "Its heading drifted into the leg" (position, `drift-and-landmarks`); "Its steering was too weak to make the turn" (control, `follow-the-line`); "It was told to ignore its range sensor" (decisions, `priorities`). Cause: t = 1.9 s, label "Its middle is in a free cell; its side is in the leg. Grow the map by a cell and plan for the middle."
   - **Clip 4 (`priorities`).** Scene `edge-room`, the 6.2 wall follower with "follow" checked before "avoid". It touches the end wall at 5.7 s and pushes into the corner. Lanes `["state", "range", "bumper"]`. Question: "The rover follows the wall well. Why does it push into the corner?" Options: "'Follow' is checked first, so 'avoid' never gets a turn" (correct, decisions, `priorities`); "Its wall-following gain is too high" (control, `proportional`); "It doesn't know where it is" (position, `dead-reckoning`); "It needed a route round the room" (planning, `search`). Cause: t = 5.7 s, label "The wall ahead is in range all the way in, but 'follow' is checked first and keeps winning."
   - **Clip 5 (`follow-the-line`).** Scene `test-loop`, the 5.4 follower at 0.5 m/s with a gain of 1. It runs wide on the first curve and loses the tape at about 2 s. Lanes `["wheels", "line"]`. Question: "At 0.25 m/s this follower laps without trouble. Why does it leave the line at 0.5 m/s?" Options: "With a gain of 1 it can turn at most 1 rad/s, and this curve needs 1.67 rad/s at this speed" (correct, control, `follow-the-line`); "It decided the line had ended" (decisions, `state-machines`); "Its idea of where it is drifted off the line" (position, `drift-and-landmarks`); "It needed a planned route round the curve" (planning, `follow-the-plan`). Cause: t ≈ 2 s, label "The steering signal is at its limit of 1. Speed ÷ radius = 0.5 ÷ 0.3 = 1.67 rad/s is needed."
   - **Clip 6 (`particles`).** Scene `particle-room`, `pickup: { at: 30 }`, the 7.5 filter with no fresh guesses; a seed where the rover is set down more than a metre away. The cloud gathers on the rover; at 30 s the rover is moved; the cloud stays put. Lanes `["est", "wheels"]`. Question: "Until 30 s the cloud sits on the rover. Then the rover is picked up and set down elsewhere. Why does the estimate never follow?" Options: "No guesses are near its new place, and resampling can only copy the guesses it has" (correct, position, `particles`); "It drives too slowly to catch up" (control, `proportional`); "Its wander keeps turning it away" (decisions, `getting-unstuck`); "Its map is out of date" (planning, `follow-the-plan`). Cause: t = 30 s, label "Every guess is where the rover was. A few fresh guesses at each update would find it again."
   - **Clip 7 (`getting-unstuck`).** Scene `pocket-room`, a seed where it is stuck, the 6.3 task 1 program. The same 3.6 s cycle repeats. Lanes `["state", "range", "bumper"]`. Question: "The rover never stops moving. Why is it going nowhere?" Options: "The same situation gets the same response every time, so it repeats one loop" (correct, decisions, `getting-unstuck`); "Its turn is too weak to get it round" (control, `proportional`); "It thinks it is somewhere else" (position, `dead-reckoning`); "It has no route out" (planning, `search`), with the feedback "It has no goal to plan for: it is wandering. Its states repeat; 6.3 explains." Cause: label "The same box corner clipped every 3.6 s. A timeout on progress, with a turn that differs each time, frees it."
   - **Clip 8 (`follow-the-plan`).** Scene `plan-flat` with Box 1 at 3 s, the 8.5 task 1 program (no replanning). It pushes into the box at 4.2 s; its count reaches the dock 0.7 m away. Lanes `["range", "bumper", "est"]`. Question: "A box was put down on the route at 3 s. Why did the rover push into it?" Options: "It drove the old plan and never checked for anything new" (correct, planning, `follow-the-plan`); "Its estimate put it somewhere else" (position, `dead-reckoning`); "It was going too fast to stop" (control, `proportional`); "It was stuck in a loop of states" (decisions, `getting-unstuck`). Cause: t = 4.2 s, label "The range lane shows the box from 3 s on, and nothing in the program reads it. Seeing it, marking it and planning again docks at 18.3 s."

10. **Your answers by part.** A summary card: how many of the eight the learner named, grouped as control (clips 1, 5), position (2, 6), planning (3, 8) and decisions (4, 7), each with a link to its lesson. Text: "Real failures often look like one thing and are another: a planning failure shows up as a collision, a position failure as a missed dock. Asking which part failed first is the habit that finds them."

### Questions

None: the checkpoint is all review.

### Recap

- Control: a gain trades speed against shaking, and too little gain cannot turn as hard as the track.
- Decisions: the order of the checks decides which job is in charge; the same response to the same situation makes a loop.
- Position: counts drift without the gyro or a landmark; a cloud can only copy the guesses it has.
- Planning: plan for the body, not a point; when the world changes, plan again.

### Media

- None beyond the clips.
