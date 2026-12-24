/**
 * Chapter 8's labs, ready to spread into `<CodeLab>`: each as docs/curriculum/chapters/08-finding-a-way.md asks for it,
 * with the numbers of this simulator. The development page shows them, scripts/test-finding-a-way.mjs runs every one with
 * its solution, and docs/authoring/finding-a-way-labs.md writes them out as MDX (the same test holds the two together).
 * The ids are the ones the lessons should use; the page puts "dev-" in front, so that trying a lab there leaves a
 * learner's own program alone.
 */
import type { ClipQuizProps, LessonLabProps, OrderAndRunProps } from "@/components/codelab";
import { EDGE_STARTER, WANDER_BUMPER } from "../deciding/programs";
import { HOME, PARTICLES, WANDER_PILOT } from "../where-am-i/programs";
import {
  ASTAR,
  ASTAR_STARTER,
  CLIP_LINE,
  CLIP_PARK,
  DRIVE_GROWN,
  DRIVE_PLAIN,
  FOLLOW,
  FOLLOW_STARTER,
  INFLATE,
  INFLATE_STARTER,
  LOOKAHEADS,
  MAPS,
  MAPS_STARTER,
  ORDER_AFTER,
  ORDER_BEFORE,
  ORDER_LINES,
  REPLAN,
  REPLAN_STARTER,
  SEARCH,
  SEARCH_STARTER,
  SHELF,
} from "./programs";

type Variants = NonNullable<LessonLabProps["variants"]>;

/** The three rovers the chapter drives, chapter 7's, each with its own luck. */
export const REAL_ROVERS: Variants = [
  { label: "Realistic 1", noise: "realistic-1", seed: 1 },
  { label: "Realistic 2", noise: "realistic-2", seed: 2 },
  { label: "Realistic 3", noise: "realistic-3", seed: 3 },
];

/** A 20 cm box put down on the route at 3 s, with its middle here. */
const box = (x: number, y: number) => ({ appear: { at: 3, x, y, w: 0.2, h: 0.2 } });

const BOX_1: Variants[number] = { label: "Box 1", noise: "realistic-1", seed: 1, scene: box(-0.25, 0.25) };

/** The labs whose rover stays put (8.1 to 8.4's own programs) have no recorder strip: there is nothing to record. */

/* ---- 8.1 grid-maps --------------------------------------------------------------------------------------------- */

export const gridMaps: LessonLabProps = {
  id: "grid-maps",
  kind: "rover",
  scene: "plan-flat",
  lesson: "8.1",
  maxTime: 5,
  recorder: [],
  consoleLines: 24,
  saves: ["to_cell", "to_xy"],
  checks: [
    { type: "console", contains: "Rover in (3, 2) and dock in (22, 18)", label: "The rover is in cell (3, 2) and the dock in (22, 18)" },
    { type: "console", contains: "...R..#...#...", label: "The rover's row has an R" },
    { type: "console", contains: "###..D...", label: "The dock's row has a D" },
    { type: "expr", python: "to_cell(0.38, -0.47) == (16, 15)", label: "The cup is in cell (16, 15)", fail: "`to_cell(0.38, -0.47)` gave {to_cell(0.38, -0.47)}." },
    { type: "expr", python: "abs(to_xy((3, 2))[0] + 0.95) < 1e-9 and abs(to_xy((3, 2))[1] - 0.85) < 1e-9", label: "Cell (3, 2)'s middle is (−0.95, 0.85)" },
  ],
  notes: [
    { when: "to_cell(0, 0)[1] < 0", on: "fail", text: "Your rover is in row {ROVER[1]}. Rows count down from the top: (TOP − y) ÷ CELL." },
    { when: "to_cell(-1, 0)[0] < 0", on: "fail", text: "Your rover is in column {ROVER[0]}. Columns count from the map's left edge: x − LEFT." },
    { when: "to_cell(0.38, -0.47) == (17, 16)", on: "fail", text: "The cup at (0.38, −0.47) is in column 16: the cell holds everything from its left edge up to its right edge, so drop the fraction instead of rounding." },
  ],
  hints: [
    "How far is x from the left edge, in cells? Then drop the fraction with `int()`.",
    "Rows count down from the top: use TOP − y, not y − TOP.",
    "`col = int((x - LEFT) / CELL)`, `row = int((TOP - y) / CELL)`, `elif (col, row) == DOCK:`",
  ],
  starter: MAPS_STARTER,
  solution: MAPS,
};

/* ---- 8.2 search ------------------------------------------------------------------------------------------------ */

/** Step 4: the loop of the search, in order. */
export const searchOrder: Omit<OrderAndRunProps, "children"> = {
  id: "search-order",
  kind: "rover",
  scene: "plan-flat",
  maxTime: 5,
  recorder: [],
  before: ORDER_BEFORE,
  lines: ORDER_LINES,
  after: ORDER_AFTER,
  checks: [
    { type: "expr", python: "goal in came_from", label: "The search finds the dock" },
    { type: "console", contains: "Checked 469 cells", label: "It checks 469 cells, the dock's included" },
  ],
};

export const search: LessonLabProps = {
  id: "search",
  kind: "rover",
  scene: "plan-flat",
  lesson: "8.2",
  maxTime: 5,
  recorder: [],
  height: 640,
  toolbox: ["to_cell", "to_xy"],
  saves: ["bfs", "neighbours", "is_free", "draw"],
  variants: [
    {
      label: "Small room",
      call: "report(SMALL, (0, 5), (4, 3))",
      checks: [
        { type: "console", contains: "Route of 6 steps; checked 20 cells", label: "6 steps, after checking 20 cells" },
        { type: "expr", python: "bfs(SMALL, (0, 5), (4, 3))[0] == [(0, 5), (1, 5), (2, 5), (3, 5), (4, 5), (4, 4), (4, 3)]", label: "The route runs from S to G", fail: "Yours runs from {bfs(SMALL, (0, 5), (4, 3))[0][0]} to {bfs(SMALL, (0, 5), (4, 3))[0][-1]}. S is (0, 5) and G is (4, 3)." },
      ],
    },
    { label: "The flat", call: "draw(report(task.map, START, DOCK))" },
  ],
  checks: [{ type: "console", contains: "Route of 35 steps; checked 469 cells", label: "35 steps, after checking 469 cells" }],
  notes: [
    { when: "bfs(SMALL, (0, 5), (4, 3))[0][0] == (1, 5)", on: "fail", text: "Your route has 6 cells; it should have 7, from the start to the goal. Did the loop stop before adding the start?" },
    { when: "bfs(SMALL, (0, 5), (4, 3))[0][0] == (4, 3)", on: "fail", text: "Your route runs from the goal back to the start. It was built goal-first: reverse it." },
  ],
  hints: [
    "Start at the goal. Each cell's found-from cell is `came_from[cell]`. Keep stepping until there is nothing to step to.",
    "The start was found from nothing: `came_from[start]` is `None`. So keep going while `cell is not None`.",
    "`while cell is not None:` and `cell = came_from[cell]`",
  ],
  starter: SEARCH_STARTER,
  solution: SEARCH,
};

/* ---- 8.3 a-star ------------------------------------------------------------------------------------------------ */

const GUESS_35 = { type: "expr", python: "guess((3, 2), (22, 18)) == 35", label: "The guess from the rover's cell to the dock is 35", fail: "`guess((3, 2), (22, 18))` gave {guess((3, 2), (22, 18)):.3g}." } as const;

export const aStar: LessonLabProps = {
  id: "a-star",
  kind: "rover",
  scene: "plan-flat",
  lesson: "8.3",
  maxTime: 5,
  recorder: [],
  height: 640,
  toolbox: ["to_cell", "to_xy", "neighbours", "bfs", "draw"],
  saves: ["astar"],
  variants: [
    { label: "Open floor", call: "compare(SPOT)", checks: [{ type: "console", contains: "A* 30 steps, 31 cells checked", label: "A*: 30 steps, 31 cells checked" }, GUESS_35] },
    { label: "The dock", call: "compare(DOCK)" },
  ],
  checks: [{ type: "console", contains: "A* 35 steps, 206 cells checked", label: "A*: 35 steps, 206 cells checked" }, GUESS_35],
  notes: [
    { when: "guess((0, 0), (3, 4)) == 5", on: "fail", text: "Your routes are shortest, but on the open floor you checked {astar(task.map, START, SPOT)[1]} cells. This rover moves only across and up, so across plus up is a closer guess, and it is still never too big." },
    { when: "guess((5, 5), (3, 3)) < 0", on: "fail", text: "Steps left can't be negative: use `abs()` on each direction." },
    { when: "guess((3, 2), (22, 18)) == 35 and len(astar(task.map, START, DOCK)[0]) > 36", on: "fail", text: "Your route to the dock is {len(astar(task.map, START, DOCK)[0]) - 1} steps; breadth-first search found 35. Your priority is only the guess: add the steps so far." },
    { when: "guess((3, 2), (22, 18)) == 35 and astar(task.map, START, SPOT)[1] > 400", on: "fail", text: "Your search has no guess in its priority, so it spreads in rings as breadth-first search does." },
    { when: "guess((3, 2), (22, 18)) > 35", on: "fail", text: "From the rover's cell to the dock your guess is {guess((3, 2), (22, 18)):.0f}, and the shortest route is 35. A guess that is too big can make A* pass by the best route." },
  ],
  hints: [
    "How many columns apart are the two cells, and how many rows? Neither can be negative.",
    "The priority is the steps so far plus the guess left: `steps + guess(n, goal)`.",
    "`return abs(goal[0] - cell[0]) + abs(goal[1] - cell[1])` and `steps + guess(n, goal)`",
  ],
  starter: ASTAR_STARTER,
  solution: ASTAR,
};

/* ---- 8.4 robot-size -------------------------------------------------------------------------------------------- */

const FREE_310 = { type: "expr", python: "sum(line.count('.') for line in inflate(task.map, 1)) == 310", label: "Grown by one cell, the flat has 310 free cells", fail: "Yours has {sum(line.count('.') for line in inflate(task.map, 1))}." } as const;

/** Step 1: the route planned for a point, driven. Goes inside a `<PredictPanel>`. */
export const planForAPoint: LessonLabProps = {
  id: "robot-size-point",
  kind: "rover",
  scene: "plan-flat",
  lesson: "8.4",
  maxTime: 30,
  recorder: ["bumper", "est"],
  toolbox: ["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "draw"],
  variants: [REAL_ROVERS[0]],
  readOnly: true,
  gate: "ran",
  checks: [{ type: "stopped-in", goal: "dock" }, { type: "no-collisions" }],
  starter: DRIVE_PLAIN,
};

export const robotSize: LessonLabProps = {
  id: "robot-size",
  kind: "rover",
  scene: "plan-flat",
  lesson: "8.4",
  maxTime: 5,
  recorder: [],
  height: 640,
  toolbox: ["to_cell", "to_xy", "astar", "draw"],
  saves: ["inflate"],
  variants: [
    { label: "Growth 1", call: "plan(1)" },
    { label: "Growth 2", call: "plan(2)" },
    { label: "Growth 3", call: "plan(3)" },
  ].map(({ label, call }, i) => ({
    label,
    call,
    checks: [
      { type: "console", contains: ["Growth of 1 cell(s): 43 steps", "Growth of 2 cell(s): 47 steps", "Growth of 3 cell(s): no route"][i], label: ["Grown by one cell: a route of 43 steps", "Grown by two: 47 steps", "Grown by three: no route"][i] },
      FREE_310,
    ],
  })),
  checks: [FREE_310],
  notes: [
    { when: "not any('.' in line for line in inflate(task.map, 1))", on: "fail", text: "Every cell came out blocked. Cells that are not near anything stay `\".\"`." },
    { when: "sum(line.count('.') for line in inflate(task.map, 1)) == 405", on: "fail", text: "Your walls grew on one side only. `range` stops before its second number: add 1." },
    { when: "sim.error == 'IndexError' and '>= len(grid' not in sim.source", on: "error", text: "Off the map counts as blocked: the walls. Keep the test before `grid[r][c]`." },
  ],
  hints: [
    "The cell at row `r`, column `c` is `grid[r][c]`. Blocked cells hold `\"#\"`.",
    "A cell that is not near anything stays free.",
    "`if grid[r][c] == \"#\":` and `line += \".\"`",
  ],
  starter: INFLATE_STARTER,
  solution: INFLATE,
};

/** Step 7: the same driver on the grown map. */
export const planForABody: LessonLabProps = {
  id: "robot-size-body",
  kind: "rover",
  scene: "plan-flat",
  lesson: "8.4",
  maxTime: 30,
  recorder: ["bumper", "est"],
  toolbox: ["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "inflate", "draw"],
  variants: REAL_ROVERS,
  readOnly: true,
  gate: "ran",
  checks: [{ type: "stopped-in", goal: "dock" }, { type: "no-collisions" }],
  starter: DRIVE_GROWN,
};

/* ---- 8.5 follow-the-plan --------------------------------------------------------------------------------------- */

const DRIVING = {
  kind: "rover",
  scene: "plan-flat",
  lesson: "8.5",
  maxTime: 30,
  recorder: ["range", "wheels", "bumper", "est"],
} as const satisfies Partial<LessonLabProps>;

const FOLLOW_TOOLS = ["update_pose", "turn_to_face", "to_cell", "to_xy", "astar", "inflate", "draw"];
const REPLAN_TOOLS = ["update_pose", "turn_to_face", "to_cell", "to_xy", "to_world", "is_free", "astar", "inflate", "draw"];

const DOCKS: NonNullable<LessonLabProps["checks"]> = [{ type: "stopped-in", goal: "dock" }, { type: "no-collisions" }, { type: "finish-within", seconds: 30 }];

/** Step 2: three lookaheads on one rover. Goes inside a `<PredictPanel>`. */
export const howFarAhead: LessonLabProps = {
  ...DRIVING,
  id: "follow-lookahead",
  recorder: ["wheels", "bumper"],
  toolbox: FOLLOW_TOOLS,
  variants: ["0.05", "0.15", "0.40"].map((ahead) => ({ label: `${ahead} m`, noise: "realistic-1", seed: 1, call: `go(${ahead})` })),
  readOnly: true,
  gate: "ran",
  checks: [{ type: "stopped-in", goal: "dock" }, { type: "no-collisions" }],
  starter: LOOKAHEADS,
};

/** Step 3, task 1. */
export const followThePlan: LessonLabProps = {
  ...DRIVING,
  id: "follow-the-plan",
  toolbox: FOLLOW_TOOLS,
  variants: REAL_ROVERS,
  checks: DOCKS,
  notes: [
    { when: "'< LOOKAHEAD' in sim.source and math.hypot(sim.x - task.start[0], sim.y - task.start[1]) < 0.4", on: "fail", text: "Your rover circled its start. The aim should move on while cells are too close and stop at the first one far enough away." },
    { when: "'robot.heading()' not in sim.source", on: "fail", text: "Your heading comes from the wheels. Over 17 s their small difference adds up; take the heading from the gyro (7.2)." },
    { when: "list(grid) == list(task.map)", on: "fail", text: "Plan on the grown map: `inflate(task.map, 1)`." },
  ],
  hints: [
    "How far is the cell's middle (cx, cy) from the rover's estimate (x, y)?",
    "Pythagoras, as in 7.3: `math.hypot(cx - x, cy - y)`.",
    "`if math.hypot(cx - x, cy - y) >= LOOKAHEAD:`",
  ],
  starter: FOLLOW_STARTER,
  solution: FOLLOW,
};

/** Step 4: the learner's own program from task 1, and a box on its route. Goes inside a `<PredictPanel>`. */
export const boxOnTheRoute: LessonLabProps = {
  ...DRIVING,
  id: "follow-the-plan-box",
  program: { lab: "follow-the-plan" },
  recorder: ["range", "bumper", "est"],
  toolbox: FOLLOW_TOOLS,
  variants: [BOX_1],
  readOnly: true,
  gate: "ran",
  checks: [{ type: "stopped-in", goal: "dock" }, { type: "no-collisions" }],
  starter: FOLLOW,
};

/** Step 5, task 2. */
export const replan: LessonLabProps = {
  ...DRIVING,
  id: "replan",
  toolbox: REPLAN_TOOLS,
  saves: ["go_to"],
  variants: [BOX_1, { label: "Box 2", noise: "realistic-1", seed: 1, scene: box(0, 0.25) }, { label: "No box", noise: "realistic-2", seed: 2 }],
  checks: DOCKS,
  notes: [
    { when: "'not is_free(' in sim.source", on: "fail", text: "A reading that ends in a free cell of the grown map is the new one: plan again when `is_free` is true." },
    { when: "'not is_free(' in sim.source", on: "error", text: "A reading that ends in a free cell of the grown map is the new one: plan again when `is_free` is true." },
    { when: "'is_free(known' in sim.source", on: "error", text: "`follow` is handed the grown map as `grid`: check against that." },
    { when: "'is_free(task.map' in sim.source", text: "Check against the grown map, `grid`: a reading near something the map has is that thing." },
    { when: "'inflate(task.map' in sim.source and sim.error == 'Stuck'", on: "error", text: "Grow the map you marked: `known`." },
    { when: "'mark(task.map' in sim.source", text: "Each new mark replaces the last one. Mark `known`, so that marks add up." },
  ],
  hints: [
    "`to_cell(seen[0], seen[1])` is the cell the reading ended in. Is it free on the grown map?",
    "`mark(known, seen)` gives a new map with that cell blocked. Then the plan needs the grown version of it.",
    "`if is_free(grid, to_cell(seen[0], seen[1])):`, `known = mark(known, seen)` and `grid = inflate(known, 1)`",
  ],
  starter: REPLAN_STARTER,
  solution: REPLAN,
};

/** Step 7, task 3: one more errand for the program of task 2. */
export const toTheShelf: LessonLabProps = {
  ...DRIVING,
  id: "to-the-shelf",
  program: { lab: "replan" },
  scene: { base: "plan-flat", shelf: true },
  toolbox: REPLAN_TOOLS,
  variants: [REAL_ROVERS[0]],
  checks: [{ type: "stopped-in", goal: "shelf", label: "Park beside the shelf" }, { type: "no-collisions" }],
  notes: [{ when: "tuple(GOAL) == tuple(task.goal)", on: "fail", text: "`GOAL` is still the dock. The shelf is at (0.85, −0.30)." }],
  starter: REPLAN,
  solution: SHELF,
};

/** Every lab, in the chapter's order. */
export const LABS: LessonLabProps[] = [gridMaps, search, aStar, planForAPoint, robotSize, planForABody, howFarAhead, followThePlan, boxOnTheRoute, replan, toTheShelf];

/* ---- 8.6 checkpoint -------------------------------------------------------------------------------------------- */

/** Clip 1, control (5.2). */
export const clipProportional: ClipQuizProps = {
  id: "checkpoint8-proportional",
  replay: { scene: "dock-wall", duration: 6, code: CLIP_PARK },
  lanes: ["wheels", "range"],
  question: "This rover parks 0.30 m from the wall. Why do its wheels buzz once it is there?",
  options: [
    { label: "It keeps switching between two states at a threshold", feedback: "This program has no states. One line works out the command from the error, on every pass.", lesson: "priorities" },
    { label: "The gain is so big that every flicker in the reading becomes a big wheel command", correct: true, feedback: "The gain is 20. The rover hardly moves, but its reading flickers by a centimetre, and each flicker is multiplied by 20.", lesson: "proportional" },
    { label: "Its estimate of where it is keeps jumping", feedback: "This program keeps no estimate. It only reads the distance to the wall.", lesson: "drift-and-landmarks" },
    { label: "It keeps planning new routes", feedback: "There is no route here, only a distance to hold.", lesson: "follow-the-plan" },
  ],
  cause: { t: 3, label: "Gain 20 /s: a centimetre of sensor noise asks for 0.2 m/s, and the wheel speed shakes by about 0.15 m/s. At 4 /s it parks as soon and shakes by 0.03 m/s." },
};

/** Clip 2, position (7.1). */
export const clipDeadReckoning: ClipQuizProps = {
  id: "checkpoint8-dead-reckoning",
  replay: { scene: "dock-room", noise: "realistic-3", seed: 3, duration: 37, code: HOME },
  lanes: ["wheels", "est"],
  speed: 4,
  question: "The program counted its way back and stopped. Why is it 69 cm from the dock?",
  options: [
    { label: "Its steering gain was too small to get there", feedback: "Look at the violet ghost: it steered straight to the dock. The steering did what the estimate asked.", lesson: "proportional" },
    { label: "It switched to “home” too early", feedback: "It turned for home at 30 s, as it was told to. Going home later would only add to the error.", lesson: "state-machines" },
    { label: "Its tyres differ slightly, so the heading it counted drifted, and every count after went the wrong way", correct: true, feedback: "The violet ghost is on the dock: by its own count the rover is home. The count's heading is 41° out by then.", lesson: "dead-reckoning" },
    { label: "It took the long way round", feedback: "It drove straight to where it thought the dock was. The length of the way is not the trouble.", lesson: "search" },
  ],
  cause: { t: 30, label: "Already 57 cm out at 30 s, when it turns for home. With the heading from the gyro (7.2) the same program parks within 2 cm." },
};

/** Clip 3, planning (8.4). */
export const clipRobotSize: ClipQuizProps = {
  id: "checkpoint8-robot-size",
  replay: { scene: "plan-flat", noise: "realistic-1", seed: 1, duration: 8, code: DRIVE_PLAIN },
  lanes: ["bumper", "est"],
  question: "Every cell on the planned route is free. Why does the rover hit the table's leg?",
  options: [
    { label: "The route was planned for a point, and the rover's side is 9 cm from its middle", correct: true, feedback: "The route passes through the cell beside the leg. The middle of the rover fits there, and its side does not.", lesson: "robot-size" },
    { label: "Its heading drifted into the leg", feedback: "The violet ghost sits on the rover until the touch: the estimate is right to within a centimetre or two.", lesson: "drift-and-landmarks" },
    { label: "Its steering was too weak to make the turn", feedback: "The rover follows the yellow route closely. The route itself goes past the leg.", lesson: "follow-the-line" },
    { label: "It was told to ignore its range sensor", feedback: "It never reads it, true. But the leg is on the map, so a good plan needs no sensor to miss it.", lesson: "priorities" },
  ],
  cause: { t: 1.9, label: "Its middle is in a free cell; its side is in the leg. Grow the map by a cell and plan for the middle." },
};

/** Clip 4, decisions (6.2). */
export const clipPriorities: ClipQuizProps = {
  id: "checkpoint8-priorities",
  replay: { scene: "edge-room", duration: 9, code: EDGE_STARTER },
  lanes: ["state", "range", "bumper"],
  states: ["follow", "avoid"],
  colours: { avoid: "orange" },
  question: "The rover follows the wall well. Why does it push into the corner?",
  options: [
    { label: "Its wall-following gain is too high", feedback: "It keeps 0.20 m from the wall without a wobble. The gain is fine.", lesson: "proportional" },
    { label: "It doesn't know where it is", feedback: "It doesn't, and it has no need to: a reading of the wall ahead is enough to turn in time.", lesson: "dead-reckoning" },
    { label: "It needed a route round the room", feedback: "Following the wall is the route. It only has to turn when there is a wall ahead.", lesson: "search" },
    { label: "“Follow” is checked first, so “avoid” never gets a turn", correct: true, feedback: "The wall on the right is always near, so the first test is always true. The state lane never changes.", lesson: "priorities" },
  ],
  cause: { t: 5.7, label: "The wall ahead is in range all the way in, but “follow” is checked first and keeps winning." },
};

/** Clip 5, control (5.4). */
export const clipFollowTheLine: ClipQuizProps = {
  id: "checkpoint8-follow-the-line",
  replay: { scene: "test-loop", duration: 4, code: CLIP_LINE },
  lanes: ["wheels", "line"],
  question: "At 0.25 m/s this follower laps without trouble. Why does it leave the line at 0.5 m/s?",
  options: [
    { label: "It decided the line had ended", feedback: "This program has no such rule. When the sensors lose the tape it drives straight on.", lesson: "state-machines" },
    { label: "With a gain of 1 it can turn at most 1 rad/s, and this curve needs 1.67 rad/s at this speed", correct: true, feedback: "The steering signal is never more than 1, so a gain of 1 asks for 1 rad/s at most. At 0.25 m/s the curve needs 0.83 rad/s.", lesson: "follow-the-line" },
    { label: "Its idea of where it is drifted off the line", feedback: "It keeps no idea of where it is. It steers by the tape under it.", lesson: "drift-and-landmarks" },
    { label: "It needed a planned route round the curve", feedback: "The tape is its route. It saw the curve and could not turn hard enough.", lesson: "follow-the-plan" },
  ],
  cause: { t: 1.2, label: "The steering signal is at its limit of 1. Speed ÷ radius = 0.5 ÷ 0.3 = 1.67 rad/s is needed." },
};

/** Clip 6, position (7.5). Seed 10: found within 2 s, and set down 1.4 m away. */
export const clipParticles: ClipQuizProps = {
  id: "checkpoint8-particles",
  replay: { scene: { base: "particle-room", start: "random", pickup: { at: 30 } }, noise: "realistic-1", seed: 10, autopilot: WANDER_PILOT, duration: 45, code: PARTICLES },
  lanes: ["est", "wheels"],
  speed: 4,
  question: "Until 30 s the cloud sits on the rover. Then the rover is picked up and set down elsewhere. Why does the estimate never follow?",
  options: [
    { label: "No guesses are near its new place, and resampling can only copy the guesses it has", correct: true, feedback: "By 30 s every guess is within a few centimetres of the old place. Copies of those are all there can be.", lesson: "particles" },
    { label: "It drives too slowly to catch up", feedback: "The cloud moves with the rover's wheels, at the rover's own speed. It is in the wrong place, not behind.", lesson: "proportional" },
    { label: "Its wander keeps turning it away", feedback: "The wander does not know about the cloud. Wherever the rover goes, the cloud makes the same moves from the wrong place.", lesson: "getting-unstuck" },
    { label: "Its map is out of date", feedback: "Nothing in the room has changed. The rover has.", lesson: "follow-the-plan" },
  ],
  cause: { t: 30.5, label: "Every guess is where the rover was. A few fresh guesses at each update would find it again." },
};

/** Clip 7, decisions (6.3). Seed 7: the same corner six times in 20 s. */
export const clipGettingUnstuck: ClipQuizProps = {
  id: "checkpoint8-getting-unstuck",
  replay: { scene: "pocket-room", seed: 7, duration: 22, code: WANDER_BUMPER },
  lanes: ["state", "range", "bumper"],
  states: ["explore", "back up", "turn"],
  speed: 2,
  question: "The rover never stops moving. Why is it going nowhere?",
  options: [
    { label: "Its turn is too weak to get it round", feedback: "It turns nearly a full circle each time. It comes out of every turn facing the same corner.", lesson: "proportional" },
    { label: "It thinks it is somewhere else", feedback: "This program has no idea of place at all, right or wrong.", lesson: "dead-reckoning" },
    { label: "The same situation gets the same response every time, so it repeats one loop", correct: true, feedback: "Back up, turn, drive, touch: the state lane shows the same pattern again and again.", lesson: "getting-unstuck" },
    { label: "It has no route out", feedback: "It has no goal to plan for: it is wandering. Its states repeat; 6.3 explains.", lesson: "search" },
  ],
  cause: { t: 9.3, label: "The same box corner, clipped about every 3.6 s. A timeout on progress, with a turn that differs each time, frees it." },
};

/** Clip 8, planning (8.5). */
export const clipFollowThePlan: ClipQuizProps = {
  id: "checkpoint8-follow-the-plan",
  replay: { scene: { base: "plan-flat", ...box(-0.25, 0.25) }, noise: "realistic-1", seed: 1, duration: 17, code: FOLLOW },
  lanes: ["range", "bumper", "est"],
  question: "A box was put down on the route at 3 s. Why did the rover push into it?",
  options: [
    { label: "Its estimate put it somewhere else", feedback: "The violet ghost is on the rover until the touch. It parts from it afterwards, because the wheels slip against the box.", lesson: "dead-reckoning" },
    { label: "It was going too fast to stop", feedback: "It never tried to stop: the wheels keep their speed right up to the box.", lesson: "proportional" },
    { label: "It was stuck in a loop of states", feedback: "It has one job, following the route, and it kept doing it.", lesson: "getting-unstuck" },
    { label: "It drove the old plan and never checked for anything new", correct: true, feedback: "The route was planned once, before the box was there. Nothing in this program looks up from it.", lesson: "follow-the-plan" },
  ],
  cause: { t: 4.3, label: "The range lane shows the box from 3 s on, and nothing in the program reads it. Seeing it, marking it and planning again docks at 17.8 s." },
};

/** The eight clips, in the checkpoint's order. */
export const CLIPS: ClipQuizProps[] = [clipProportional, clipDeadReckoning, clipRobotSize, clipPriorities, clipFollowTheLine, clipParticles, clipGettingUnstuck, clipFollowThePlan];
