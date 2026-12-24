import { type Vec2, clamp, closestOnSegment, dist } from "@/lib/math/vec";
import { type Pose, worldToRobot } from "./diffdrive";
import { type World, rectCorners } from "./world";
import { DEFAULT_ROVER } from "./rover";

/** Grid maps, path search and path following. Cells are squares; column 0, row 0 is the lower-left cell (y up). */

/** One square of a grid: `col` counts along x, `row` counts up y, both from 0. */
export type Cell = { col: number; row: number };

/** A map made of square cells laid over the world. */
export type Grid = {
  cols: number;
  rows: number;
  /** Side of one cell, m. */
  cell: number;
  /** World position of the lower-left corner of the grid, m. */
  origin: Vec2;
  /** 1 where a cell is blocked, 0 where it is free. Cell (col, row) is entry `row * cols + col`. */
  blocked: Uint8Array;
  /** Optional price of each cell (same layout): moving into a cell costs distance × this. 1 is plain floor; carpet and mud are more. */
  cost?: Float32Array;
};

/** An empty grid of free cells. */
export function createGrid(cols: number, rows: number, cell = 1, origin: Vec2 = { x: 0, y: 0 }): Grid {
  const c = Math.max(1, Math.floor(cols));
  const r = Math.max(1, Math.floor(rows));
  return { cols: c, rows: r, cell, origin: { x: origin.x, y: origin.y }, blocked: new Uint8Array(c * r) };
}

/** Position of a cell in the `blocked` and `cost` arrays. */
export function cellIndex(grid: Grid, col: number, row: number): number {
  return row * grid.cols + col;
}

/** The cell that contains a world point. It may lie outside the grid; check with `inBounds`. */
export function cellOf(grid: Grid, point: Vec2): Cell {
  return { col: Math.floor((point.x - grid.origin.x) / grid.cell), row: Math.floor((point.y - grid.origin.y) / grid.cell) };
}

/**
 * A room as a printed map: one string a row, "#" blocked and "." free, the top row first, so it reads the way the room
 * is drawn (the grid itself counts rows from the bottom). This is the learner's `task.map` (widgets.md S25).
 */
export function mapRows(world: World, cell: number): string[] {
  const grid = gridFromWorld(world, cell);
  const rows: string[] = [];
  for (let r = grid.rows - 1; r >= 0; r--) {
    let line = "";
    for (let c = 0; c < grid.cols; c++) line += grid.blocked[r * grid.cols + c] ? "#" : ".";
    rows.push(line);
  }
  return rows;
}

/** World position of the middle of a cell, m. */
export function centreOf(grid: Grid, col: number, row: number): Vec2 {
  return { x: grid.origin.x + (col + 0.5) * grid.cell, y: grid.origin.y + (row + 0.5) * grid.cell };
}

/** True if the cell is on the grid. */
export function inBounds(grid: Grid, col: number, row: number): boolean {
  return col >= 0 && row >= 0 && col < grid.cols && row < grid.rows;
}

/** True if the cell is blocked. Everything off the grid counts as blocked. */
export function isBlocked(grid: Grid, col: number, row: number): boolean {
  return !inBounds(grid, col, row) || grid.blocked[row * grid.cols + col] !== 0;
}

/** Block or free one cell. Cells off the grid are ignored. */
export function setBlocked(grid: Grid, col: number, row: number, blocked = true): void {
  if (inBounds(grid, col, row)) grid.blocked[row * grid.cols + col] = blocked ? 1 : 0;
}

/** Set the price of one cell (1 is plain floor). Creates the `cost` array on first use. */
export function setCost(grid: Grid, col: number, row: number, cost: number): void {
  if (!inBounds(grid, col, row)) return;
  if (!grid.cost) grid.cost = new Float32Array(grid.cols * grid.rows).fill(1);
  grid.cost[row * grid.cols + col] = Math.max(0, cost);
}

/** True if the wall a-b touches the square [x0, x1] × [y0, y1]. */
function segmentTouchesBox(a: Vec2, b: Vec2, x0: number, x1: number, y0: number, y1: number): boolean {
  let enter = 0;
  let leave = 1;
  const start = [a.x, a.y];
  const delta = [b.x - a.x, b.y - a.y];
  const low = [x0, y0];
  const high = [x1, y1];
  for (let axis = 0; axis < 2; axis++) {
    if (Math.abs(delta[axis]) < 1e-12) {
      if (start[axis] < low[axis] || start[axis] > high[axis]) return false;
      continue;
    }
    const t0 = (low[axis] - start[axis]) / delta[axis];
    const t1 = (high[axis] - start[axis]) / delta[axis];
    enter = Math.max(enter, Math.min(t0, t1));
    leave = Math.min(leave, Math.max(t0, t1));
    if (enter > leave) return false;
  }
  return true;
}

/**
 * Lay a grid of `cell`-metre squares over a simulation world. A cell is blocked if any part of an obstacle lies in it, so
 * the grid errs on the side of caution. The room's walls are the edge of the grid. Something that only turns up later
 * (`appears`) is not on it: a map shows the room as it was drawn up.
 */
export function gridFromWorld(world: World, cell: number): Grid {
  if (!(cell > 0)) throw new Error(`gridFromWorld: the cell size must be a positive number of metres, got ${cell}.`);
  const b = world.bounds;
  const cols = Math.max(1, Math.ceil((b.maxX - b.minX) / cell - 1e-9));
  const rows = Math.max(1, Math.ceil((b.maxY - b.minY) / cell - 1e-9));
  const grid = createGrid(cols, rows, cell, { x: b.minX, y: b.minY });
  const eps = cell * 1e-6;
  const half = cell / 2;
  // When the room is not a whole number of cells across, the last row and column stick out through the wall.
  if (b.minX + cols * cell > b.maxX + eps) for (let r = 0; r < rows; r++) grid.blocked[r * cols + cols - 1] = 1;
  if (b.minY + rows * cell > b.maxY + eps) for (let c = 0; c < cols; c++) grid.blocked[(rows - 1) * cols + c] = 1;

  for (const o of world.obstacles) {
    if (o.appears !== undefined) continue;
    let minX: number;
    let maxX: number;
    let minY: number;
    let maxY: number;
    if (o.kind === "circle") {
      minX = o.x - o.r;
      maxX = o.x + o.r;
      minY = o.y - o.r;
      maxY = o.y + o.r;
    } else {
      const points = o.kind === "rect" ? rectCorners(o) : [o.a, o.b];
      minX = Math.min(...points.map((p) => p.x)) - eps;
      maxX = Math.max(...points.map((p) => p.x)) + eps;
      minY = Math.min(...points.map((p) => p.y)) - eps;
      maxY = Math.max(...points.map((p) => p.y)) + eps;
    }
    const c0 = clamp(Math.floor((minX - b.minX) / cell), 0, cols - 1);
    const c1 = clamp(Math.floor((maxX - b.minX) / cell), 0, cols - 1);
    const r0 = clamp(Math.floor((minY - b.minY) / cell), 0, rows - 1);
    const r1 = clamp(Math.floor((maxY - b.minY) / cell), 0, rows - 1);
    const cos = o.kind === "rect" ? Math.cos(o.angle ?? 0) : 1;
    const sin = o.kind === "rect" ? Math.sin(o.angle ?? 0) : 0;
    const spread = half * (Math.abs(cos) + Math.abs(sin));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const x0 = b.minX + c * cell;
        const y0 = b.minY + r * cell;
        let overlaps: boolean;
        if (o.kind === "circle") {
          const dx = o.x - clamp(o.x, x0, x0 + cell);
          const dy = o.y - clamp(o.y, y0, y0 + cell);
          overlaps = o.r > eps && dx * dx + dy * dy < (o.r - eps) * (o.r - eps);
        } else if (o.kind === "rect") {
          // Two rectangles overlap unless some axis of either one separates them.
          const dx = x0 + half - o.x;
          const dy = y0 + half - o.y;
          const hw = o.w / 2;
          const hh = o.h / 2;
          overlaps =
            Math.abs(dx) < half + hw * Math.abs(cos) + hh * Math.abs(sin) - eps &&
            Math.abs(dy) < half + hw * Math.abs(sin) + hh * Math.abs(cos) - eps &&
            Math.abs(dx * cos + dy * sin) < hw + spread - eps &&
            Math.abs(-dx * sin + dy * cos) < hh + spread - eps;
        } else {
          // A wall has no thickness, so touching counts: a wall along a grid line blocks the cells on both sides of it.
          overlaps = segmentTouchesBox(o.a, o.b, x0 - eps, x0 + cell + eps, y0 - eps, y0 + cell + eps);
        }
        if (overlaps) grid.blocked[r * cols + c] = 1;
      }
    }
  }
  return grid;
}

/**
 * A new grid with every obstacle grown by `radius` metres: a cell is blocked if a round robot of that radius, centred on the
 * cell, would overlap a blocked cell. Plan on the result and the robot can be treated as a point. With `walls` (the default)
 * the edge of the grid is a wall too.
 */
export function inflate(grid: Grid, radius: number, walls = true): Grid {
  const { cols, rows, cell } = grid;
  const out: Grid = { cols, rows, cell, origin: { x: grid.origin.x, y: grid.origin.y }, blocked: grid.blocked.slice() };
  if (grid.cost) out.cost = grid.cost.slice();
  if (!(radius > 0)) return out;
  const reach = radius / cell;
  const limit = reach * reach - 1e-9;
  const span = Math.ceil(reach + 0.5);
  // Offsets to every cell whose square comes within `radius` of this cell's centre.
  const offsets: number[] = [];
  for (let dr = -span; dr <= span; dr++) {
    for (let dc = -span; dc <= span; dc++) {
      const gx = Math.max(0, Math.abs(dc) - 0.5);
      const gy = Math.max(0, Math.abs(dr) - 0.5);
      if ((dc !== 0 || dr !== 0) && gx * gx + gy * gy < limit) offsets.push(dc, dr);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!grid.blocked[r * cols + c]) continue;
      for (let k = 0; k < offsets.length; k += 2) {
        const nc = c + offsets[k];
        const nr = r + offsets[k + 1];
        if (nc >= 0 && nr >= 0 && nc < cols && nr < rows) out.blocked[nr * cols + nc] = 1;
      }
    }
  }
  if (walls) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const toEdge = Math.min(c, cols - 1 - c, r, rows - 1 - r) + 0.5;
        if (toEdge < reach - 1e-9) out.blocked[r * cols + c] = 1;
      }
    }
  }
  return out;
}

/** The free cell nearest to `from` (which may itself be blocked or off the grid), or null if every cell is blocked. */
export function nearestFree(grid: Grid, from: Cell): Cell | null {
  let best: Cell | null = null;
  let bestD = Infinity;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (grid.blocked[r * grid.cols + c]) continue;
      const d = (c - from.col) * (c - from.col) + (r - from.row) * (r - from.row);
      if (d < bestD) {
        bestD = d;
        best = { col: c, row: r };
      }
    }
  }
  return best;
}

/** bfs: nearest cells first, ignores cost. dijkstra: cheapest cells first. greedy: whatever looks closest to the goal. astar: cost so far plus a guess of the cost to go. */
export type SearchAlgorithm = "bfs" | "dijkstra" | "greedy" | "astar";

/** The guess of the distance to go, in cells: manhattan (|dx| + |dy|), euclidean (straight line), octile (straight and diagonal steps). */
export type Heuristic = "manhattan" | "euclidean" | "octile";

export type SearchOptions = {
  algorithm: SearchAlgorithm;
  /** Allow diagonal steps (8 neighbours instead of 4). A diagonal step never squeezes past the corner of a blocked cell. Defaults to false. */
  diagonal?: boolean;
  /** Defaults to manhattan, or octile when diagonal steps are allowed. Those two never over-estimate, so A* stays optimal. */
  heuristic?: Heuristic;
};

/** A path search that advances one cell at a time, so a demo can animate it. */
export type Search = {
  readonly grid: Grid;
  readonly start: Cell;
  readonly goal: Cell;
  readonly algorithm: SearchAlgorithm;
  /** Expand one cell: take the most promising cell off the frontier and look at its neighbours. Returns false once the search has finished. */
  step(): boolean;
  /** Call `step` until the search finishes or `maxSteps` cells have been expanded. Returns the search itself. */
  run(maxSteps?: number): Search;
  /** True once the goal has been reached. */
  readonly found: boolean;
  /** True once the search has finished, with or without a path. */
  readonly done: boolean;
  /** Number of cells expanded so far: the "cells checked" count. */
  readonly expanded: number;
  /** Cells on the frontier: seen but not yet expanded. Builds a new array on each read. */
  readonly open: Cell[];
  /** Cells already expanded, in the order it happened. Builds a new array on each read. */
  readonly closed: Cell[];
  /** Per cell: 0 not seen, 1 on the frontier, 2 expanded. The quick way to draw the search on a canvas. */
  readonly status: Uint8Array;
  /** Cell indexes in the order they were expanded; the first `expanded` entries are valid. */
  readonly order: Int32Array;
  /** Per cell: the index of the cell it was reached from, or -1. */
  readonly cameFrom: Int32Array;
  /** Per cell: cost of the best route found from the start, in cell widths (Infinity if not reached). */
  readonly gScore: Float64Array;
  /** Cells from start to goal, or null if the goal has not been reached. */
  path(): Cell[] | null;
  /** Cells from the start to any cell the search has reached, or null. */
  pathTo(col: number, row: number): Cell[] | null;
};

// Neighbour offsets: east, north, west, south, then the four diagonals.
const STEP_COL = [1, 0, -1, 0, 1, -1, -1, 1];
const STEP_ROW = [0, 1, 0, -1, 1, 1, -1, -1];

/**
 * Start a search from `start` to `goal`. Nothing is expanded until `step` or `run` is called.
 * If the start or the goal is blocked or off the grid, the search is finished at once with `found` false.
 */
export function createSearch(grid: Grid, start: Cell, goal: Cell, options: SearchOptions = { algorithm: "astar" }): Search {
  const { cols, rows, blocked, cost } = grid;
  const size = cols * rows;
  const { algorithm } = options;
  const neighbours = options.diagonal ? 8 : 4;
  const heuristic = options.heuristic ?? (options.diagonal ? "octile" : "manhattan");
  const goalIndex = goal.row * cols + goal.col;
  const startIndex = start.row * cols + start.col;

  // The guess must never exceed the true cost, so it is scaled by the cheapest cell on the grid.
  let cheapest = 1;
  if (cost) {
    cheapest = Infinity;
    for (let i = 0; i < size; i++) if (!blocked[i] && cost[i] < cheapest) cheapest = Math.max(0, cost[i]);
    if (!Number.isFinite(cheapest)) cheapest = 1;
  }
  const guess = (index: number): number => {
    const dc = Math.abs((index % cols) - goal.col);
    const dr = Math.abs(Math.floor(index / cols) - goal.row);
    if (heuristic === "manhattan") return cheapest * (dc + dr);
    if (heuristic === "euclidean") return cheapest * Math.hypot(dc, dr);
    return cheapest * (Math.max(dc, dr) + (Math.SQRT2 - 1) * Math.min(dc, dr));
  };

  const gScore = new Float64Array(size).fill(Infinity);
  const cameFrom = new Int32Array(size).fill(-1);
  const status = new Uint8Array(size);
  const order = new Int32Array(size);
  // The frontier is a binary heap of cell indexes. Each cell is in it at most once; `slot` says where.
  const heap = new Int32Array(size);
  const slot = new Int32Array(size).fill(-1);
  const priority = new Float64Array(size);
  const tieBreak = new Float64Array(size);
  const arrival = new Int32Array(size);
  let heapSize = 0;
  let arrivals = 0;
  let expanded = 0;
  let found = false;
  let done = false;

  // Lowest priority first. On a tie, the cell that looks nearer the goal, then the one that has waited longest.
  const before = (a: number, b: number): boolean => {
    const d = priority[a] - priority[b];
    if (d < -1e-9) return true;
    if (d > 1e-9) return false;
    if (tieBreak[a] !== tieBreak[b]) return tieBreak[a] < tieBreak[b];
    return arrival[a] < arrival[b];
  };
  const siftUp = (from: number): void => {
    let i = from;
    const item = heap[i];
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!before(item, heap[parent])) break;
      heap[i] = heap[parent];
      slot[heap[i]] = i;
      i = parent;
    }
    heap[i] = item;
    slot[item] = i;
  };
  const siftDown = (from: number): void => {
    let i = from;
    const item = heap[i];
    for (;;) {
      let child = 2 * i + 1;
      if (child >= heapSize) break;
      if (child + 1 < heapSize && before(heap[child + 1], heap[child])) child += 1;
      if (!before(heap[child], item)) break;
      heap[i] = heap[child];
      slot[heap[i]] = i;
      i = child;
    }
    heap[i] = item;
    slot[item] = i;
  };
  const offer = (index: number, g: number, parent: number): void => {
    const h = algorithm === "astar" || algorithm === "greedy" ? guess(index) : 0;
    gScore[index] = g;
    cameFrom[index] = parent;
    tieBreak[index] = h;
    if (status[index] === 0) {
      arrival[index] = arrivals++;
      priority[index] = algorithm === "bfs" ? arrival[index] : algorithm === "greedy" ? h : g + h;
      status[index] = 1;
      heap[heapSize] = index;
      slot[index] = heapSize;
      heapSize += 1;
      siftUp(heapSize - 1);
    } else if (algorithm !== "greedy") {
      // Already on the frontier and now cheaper to reach: move it forward.
      priority[index] = g + h;
      siftUp(slot[index]);
    }
  };

  const valid = inBounds(grid, start.col, start.row) && inBounds(grid, goal.col, goal.row) && !blocked[startIndex] && !blocked[goalIndex];
  if (valid) offer(startIndex, 0, -1);
  else done = true;

  const step = (): boolean => {
    if (done) return false;
    if (heapSize === 0) {
      done = true;
      return false;
    }
    const current = heap[0];
    heapSize -= 1;
    slot[current] = -1;
    if (heapSize > 0) {
      heap[0] = heap[heapSize];
      siftDown(0);
    }
    status[current] = 2;
    order[expanded++] = current;
    if (current === goalIndex) {
      found = true;
      done = true;
      return false;
    }
    const col = current % cols;
    const row = (current - col) / cols;
    for (let k = 0; k < neighbours; k++) {
      const nc = col + STEP_COL[k];
      const nr = row + STEP_ROW[k];
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const next = nr * cols + nc;
      if (blocked[next] || status[next] === 2) continue;
      // A diagonal step needs both cells beside it free, or the robot would clip a corner.
      if (k >= 4 && (blocked[row * cols + nc] || blocked[nr * cols + col])) continue;
      if (algorithm === "bfs" && status[next] !== 0) continue;
      const price = cost ? cost[next] : 1;
      const g = gScore[current] + (k >= 4 ? Math.SQRT2 : 1) * (price > 0 ? price : 0);
      if (g >= gScore[next] - 1e-12) continue;
      offer(next, g, current);
    }
    if (heapSize === 0) done = true;
    return !done;
  };

  const toCell = (index: number): Cell => ({ col: index % cols, row: Math.floor(index / cols) });
  const trace = (index: number): Cell[] | null => {
    if (index < 0 || index >= size || status[index] === 0) return null;
    const cells: Cell[] = [];
    for (let i = index; i !== -1; i = cameFrom[i]) cells.push(toCell(i));
    return cells.reverse();
  };

  const search: Search = {
    grid,
    start: { col: start.col, row: start.row },
    goal: { col: goal.col, row: goal.row },
    algorithm,
    step,
    run(maxSteps = Infinity) {
      for (let i = 0; i < maxSteps; i++) if (!step()) break;
      return search;
    },
    get found() {
      return found;
    },
    get done() {
      return done;
    },
    get expanded() {
      return expanded;
    },
    get open() {
      const cells: Cell[] = [];
      for (let i = 0; i < heapSize; i++) cells.push(toCell(heap[i]));
      return cells;
    },
    get closed() {
      const cells: Cell[] = [];
      for (let i = 0; i < expanded; i++) cells.push(toCell(order[i]));
      return cells;
    },
    status,
    order,
    cameFrom,
    gScore,
    path: () => (found ? trace(goalIndex) : null),
    pathTo: (col, row) => (inBounds(grid, col, row) ? trace(row * cols + col) : null),
  };
  return search;
}

/** Run a search to the end and return the path (cells from start to goal), or null if there is none. Defaults to A*. */
export function findPath(grid: Grid, start: Cell, goal: Cell, options: Partial<SearchOptions> = {}): Cell[] | null {
  return createSearch(grid, start, goal, { algorithm: "astar", ...options }).run().path();
}

/**
 * Walk the straight line between two cell centres. Returns -1 if it touches a blocked cell (or squeezes between two that
 * meet at a corner), otherwise the highest cost among the cells it enters.
 */
function walkLine(grid: Grid, a: Cell, b: Cell): number {
  const { cols, cost } = grid;
  const dc = Math.abs(b.col - a.col);
  const dr = Math.abs(b.row - a.row);
  const sc = b.col > a.col ? 1 : -1;
  const sr = b.row > a.row ? 1 : -1;
  let col = a.col;
  let row = a.row;
  let error = dc - dr;
  let steps = dc + dr;
  let worst = 0;
  if (isBlocked(grid, col, row)) return -1;
  while (steps > 0) {
    if (error > 0) {
      col += sc;
      error -= 2 * dr;
      steps -= 1;
    } else if (error < 0) {
      row += sr;
      error += 2 * dc;
      steps -= 1;
    } else {
      // The line passes exactly through the point where four cells meet. Both cells beside it must be free.
      if (isBlocked(grid, col + sc, row) || isBlocked(grid, col, row + sr)) return -1;
      if (cost) worst = Math.max(worst, cost[row * cols + col + sc], cost[(row + sr) * cols + col]);
      col += sc;
      row += sr;
      error += 2 * (dc - dr);
      steps -= 2;
    }
    if (isBlocked(grid, col, row)) return -1;
    worst = Math.max(worst, cost ? cost[row * cols + col] : 1);
  }
  return worst;
}

/** True if the straight line between the centres of two cells crosses only free cells. */
export function lineOfSight(grid: Grid, a: Cell, b: Cell): boolean {
  return walkLine(grid, a, b) >= 0;
}

/**
 * Visit every cell that the straight line between two world points passes through, in order. Cells off the grid are skipped.
 * Return false from `visit` to stop early. Use it to mark the cells a lidar beam has seen through.
 */
export function traceLine(grid: Grid, from: Vec2, to: Vec2, visit: (col: number, row: number) => boolean | void): void {
  const x0 = (from.x - grid.origin.x) / grid.cell;
  const y0 = (from.y - grid.origin.y) / grid.cell;
  const x1 = (to.x - grid.origin.x) / grid.cell;
  const y1 = (to.y - grid.origin.y) / grid.cell;
  let col = Math.floor(x0);
  let row = Math.floor(y0);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const sc = dx > 0 ? 1 : -1;
  const sr = dy > 0 ? 1 : -1;
  const perCol = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const perRow = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  let nextCol = dx !== 0 ? (dx > 0 ? col + 1 - x0 : x0 - col) * perCol : Infinity;
  let nextRow = dy !== 0 ? (dy > 0 ? row + 1 - y0 : y0 - row) * perRow : Infinity;
  for (let n = 1 + Math.abs(Math.floor(x1) - col) + Math.abs(Math.floor(y1) - row); n > 0; n--) {
    if (inBounds(grid, col, row) && visit(col, row) === false) return;
    if (nextCol < nextRow) {
      col += sc;
      nextCol += perCol;
    } else {
      row += sr;
      nextRow += perRow;
    }
  }
}

/** Cost of a cell-by-cell path as the search counts it: each step's length in cells times the price of the cell entered. */
export function pathCost(grid: Grid, cells: Cell[]): number {
  let total = 0;
  for (let i = 1; i < cells.length; i++) {
    const price = grid.cost && inBounds(grid, cells[i].col, cells[i].row) ? grid.cost[cells[i].row * grid.cols + cells[i].col] : 1;
    total += Math.hypot(cells[i].col - cells[i - 1].col, cells[i].row - cells[i - 1].row) * price;
  }
  return total;
}

/**
 * Remove the staircase from a path: keep only the cells where it must turn, wherever a straight line between two cells of the
 * path is clear. On a grid with costs, a shortcut is only taken when it cannot cost more than the stretch it replaces.
 */
export function simplifyPath(grid: Grid, cells: Cell[]): Cell[] {
  const n = cells.length;
  if (n <= 2) return cells.map((c) => ({ col: c.col, row: c.row }));
  const soFar: number[] = [0];
  for (let i = 1; i < n; i++) soFar.push(soFar[i - 1] + pathCost(grid, [cells[i - 1], cells[i]]));
  const out: Cell[] = [{ col: cells[0].col, row: cells[0].row }];
  let i = 0;
  while (i < n - 1) {
    let j = n - 1;
    for (; j > i + 1; j--) {
      const worst = walkLine(grid, cells[i], cells[j]);
      if (worst < 0) continue;
      const straight = Math.hypot(cells[j].col - cells[i].col, cells[j].row - cells[i].row);
      if (straight * worst <= soFar[j] - soFar[i] + 1e-9) break;
    }
    out.push({ col: cells[j].col, row: cells[j].row });
    i = j;
  }
  return out;
}

/** True if every stretch of a path is still clear. Call it after the map changes to see whether the plan has expired. */
export function pathIsClear(grid: Grid, cells: Cell[]): boolean {
  if (cells.length === 1) return !isBlocked(grid, cells[0].col, cells[0].row);
  for (let i = 1; i < cells.length; i++) if (!lineOfSight(grid, cells[i - 1], cells[i])) return false;
  return true;
}

/** Cell centres of a path as world points, m. */
export function pathToWorld(grid: Grid, cells: Cell[]): Vec2[] {
  return cells.map((c) => centreOf(grid, c.col, c.row));
}

/** Length of a path of world points, m. */
export function pathLength(points: Vec2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return total;
}

export type PlanOptions = {
  /** Side of the planning cells, m. Defaults to 0.05. */
  cell?: number;
  /** How far the robot's centre must stay from anything solid, m. Defaults to the reference rover's body radius plus 4 cm. */
  radius?: number;
  /** Allow diagonal steps. Defaults to true. */
  diagonal?: boolean;
  /** Straighten the staircase with `simplifyPath`. Defaults to true. */
  simplify?: boolean;
};

/**
 * Plan a route through a simulation world in one call: lay a grid, grow the obstacles by `radius`, run A* and return the
 * way-points in metres (or null if there is no way through). If the robot or the goal sits closer to a wall than `radius`,
 * the route starts or ends at the nearest cell that is far enough away.
 */
export function planPath(world: World, from: Vec2, to: Vec2, options: PlanOptions = {}): Vec2[] | null {
  const { cell = 0.05, radius = DEFAULT_ROVER.bodyRadius + 0.04, diagonal = true, simplify = true } = options;
  const grid = inflate(gridFromWorld(world, cell), radius, world.walled !== false);
  const start = nearestFree(grid, cellOf(grid, from));
  const goal = nearestFree(grid, cellOf(grid, to));
  if (!start || !goal) return null;
  const cells = findPath(grid, start, goal, { diagonal });
  if (!cells) return null;
  return pathToWorld(grid, simplify ? simplifyPath(grid, cells) : cells);
}

/** Where pure pursuit wants the robot to go next. */
export type Pursuit = {
  /** The point on the path to steer at, world frame: where the path ahead is `lookahead` metres from the robot. */
  target: Vec2;
  /** Curvature of the arc that carries the robot through the target, 1/m (positive turns left). Turn rate = speed × curvature. */
  curvature: number;
  /** Direction of the target from the robot's nose, rad (positive is to the left). */
  bearing: number;
  /** Suggested speed as a fraction 0..1: slower when the target is off to the side and near the end of the path. */
  speed: number;
  /** Path length left from the robot's nearest point to the end, m. */
  remaining: number;
  /** How far along the path the robot is, m from the first point. Pass it back as `from` on the next call. */
  progress: number;
  /** True once the robot is within `tolerance` of the last point. */
  done: boolean;
};

/**
 * Pure pursuit: find the point on the path ahead that is `lookahead` metres from the robot, and the arc that reaches it.
 * `tolerance` (m) is how close to the end counts as arrived. `from` is the `progress` returned last time; with it the robot
 * never looks behind where it was, nor far ahead, so a path that crosses or doubles back on itself is followed in order.
 */
export function purePursuit(pose: Pose, path: Vec2[], lookahead: number, options: { tolerance?: number; from?: number } = {}): Pursuit {
  const n = path.length;
  const tolerance = options.tolerance ?? Math.max(0.02, lookahead / 4);
  if (n === 0) return { target: { x: pose.x, y: pose.y }, curvature: 0, bearing: 0, speed: 0, remaining: 0, progress: 0, done: true };
  const last = path[n - 1];
  // Nearest point of the path, searched only on the stretch from `from` to a few lookaheads beyond it.
  const low = Math.max(0, options.from ?? 0);
  const high = options.from === undefined ? Infinity : low + 4 * lookahead;
  let segment = 0;
  let nearest: Vec2 = path[0];
  let progress = 0;
  let best = Infinity;
  let travelled = 0;
  for (let i = 0; i < n - 1 && travelled <= high; i++) {
    const length = dist(path[i], path[i + 1]);
    if (travelled + length >= low) {
      const t0 = length > 0 ? clamp((low - travelled) / length, 0, 1) : 0;
      const t1 = length > 0 ? clamp((high - travelled) / length, 0, 1) : 1;
      const t = clamp(closestOnSegment(pose, path[i], path[i + 1]).t, t0, t1);
      const point = { x: path[i].x + (path[i + 1].x - path[i].x) * t, y: path[i].y + (path[i + 1].y - path[i].y) * t };
      const d = dist(pose, point);
      if (d < best - 1e-12) {
        best = d;
        segment = i;
        nearest = point;
        progress = travelled + t * length;
      }
    }
    travelled += length;
  }
  // Walk forward from the nearest point to where the path leaves a circle of radius `lookahead` around the robot.
  // If the robot is further than that from the path, the nearest point itself is the target.
  let target = nearest;
  let placed = dist(pose, nearest) >= lookahead;
  let remaining = 0;
  let cursor = nearest;
  for (let i = segment; i < n - 1; i++) {
    const end = path[i + 1];
    const d = dist(cursor, end);
    if (!placed) {
      if (dist(pose, end) >= lookahead) {
        // `cursor` is inside the circle and `end` is outside: solve for the crossing between them.
        const b = (cursor.x - pose.x) * (end.x - cursor.x) + (cursor.y - pose.y) * (end.y - cursor.y);
        const c = (cursor.x - pose.x) ** 2 + (cursor.y - pose.y) ** 2 - lookahead * lookahead;
        const t = clamp((-b + Math.sqrt(Math.max(0, b * b - d * d * c))) / (d * d), 0, 1);
        target = { x: cursor.x + (end.x - cursor.x) * t, y: cursor.y + (end.y - cursor.y) * t };
        placed = true;
      } else {
        target = end;
      }
    }
    remaining += d;
    cursor = end;
  }
  const local = worldToRobot(pose, target);
  const d2 = local.x * local.x + local.y * local.y;
  const bearing = d2 < 1e-12 ? 0 : Math.atan2(local.y, local.x);
  const toEnd = dist(pose, last);
  // Not placed means the whole rest of the path is inside the circle: the target is the last point, so ease off.
  const nearEnd = placed ? 1 : clamp(toEnd / Math.max(lookahead, 1e-9), 0.2, 1);
  return {
    target,
    curvature: d2 < 1e-12 ? 0 : (2 * local.y) / d2,
    bearing,
    speed: nearEnd * clamp(Math.cos(bearing), 0, 1),
    remaining,
    progress,
    done: remaining <= tolerance && toEnd <= tolerance,
  };
}

/**
 * Turn a pure-pursuit result into a command for `rover.setTwist(v, w)`: forward speed in m/s, turn rate in rad/s.
 * When the target is more than 60° off the nose the robot turns on the spot first. `maxTurn` caps the turn rate, rad/s.
 */
export function pursuitTwist(pursuit: Pursuit, maxSpeed: number, maxTurn = 3): { v: number; w: number } {
  if (pursuit.done) return { v: 0, w: 0 };
  if (Math.abs(pursuit.bearing) > Math.PI / 3) return { v: 0, w: Math.sign(pursuit.bearing) * maxTurn };
  let v = maxSpeed * pursuit.speed;
  let w = v * pursuit.curvature;
  if (Math.abs(w) > maxTurn) {
    // Slow down rather than cut the corner: scaling both keeps the robot on the same arc.
    v *= maxTurn / Math.abs(w);
    w = Math.sign(w) * maxTurn;
  }
  return { v, w };
}
