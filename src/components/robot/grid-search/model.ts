import type { Vec2 } from "@/lib/math/vec";
import { gridFromWorld } from "@/lib/sim/grid";
import type { World } from "@/lib/sim/world";

/**
 * The arithmetic behind GridSearch: a room as a grid of cells, and three searches over it that can be advanced one
 * cell at a time.
 *
 * Everything here is written the way chapter 8's Python is (docs/curriculum/chapters/08-finding-a-way.md), so the
 * widget's counts are the ones a learner's own program prints: the same neighbour order, the same queue and heap
 * entries, the same tie-breaks. scripts/test-grid-search.mjs pins every number the lessons quote.
 */

/** A cell as the course writes it: (col, row). Columns count from the left edge and rows from the top, both from 0. */
export type Cell = readonly [col: number, row: number];

/** A map of a room: one string per row, the top row first. "#" is blocked, "+" was blocked by growing, "." is free. */
export type GridMap = {
  rows: string[];
  cols: number;
  /** How many rows. */
  count: number;
  /** The side of a cell, m. */
  cell: number;
  /** The room position of the map's top-left corner, m. */
  left: number;
  top: number;
};

export type Algorithm = "bfs" | "astar" | "greedy";

export type SearchOptions = {
  algorithm: Algorithm;
  /** Breadth-first only: take the newest cell off the frontier instead of the oldest. */
  newestFirst?: boolean;
  /** Eight neighbours instead of four. A diagonal step costs √2 and never cuts a corner. */
  diagonal?: boolean;
};

const ROOT2 = Math.sqrt(2);

/** The four straight steps in the course's order (right, up, left, down), then the four diagonal ones. Rows count down the page. */
const STRAIGHT: Cell[] = [
  [1, 0],
  [0, -1],
  [-1, 0],
  [0, 1],
];
const DIAGONAL: Cell[] = [
  [1, -1],
  [-1, -1],
  [-1, 1],
  [1, 1],
];

/** A map from rows written out by hand, laid with its middle on the room's origin. */
export function mapFromRows(rows: string[], cell = 0.1): GridMap {
  const cols = rows[0]?.length ?? 0;
  if (rows.length === 0 || cols === 0 || rows.some((row) => row.length !== cols)) throw new Error("GridSearch: every row of a grid must be the same length, and there must be at least one.");
  return { rows: rows.map((row) => row.replace(/[^.#]/g, ".")), cols, count: rows.length, cell, left: -(cols * cell) / 2, top: (rows.length * cell) / 2 };
}

/**
 * A room as a map with cells of `cell` metres. A cell is blocked when anything overlaps it by more than a touch; the
 * walls are the map's edge, not cells (widgets.md S25).
 */
export function mapFromWorld(world: World, cell: number): GridMap {
  const grid = gridFromWorld(world, cell);
  const rows: string[] = [];
  // The simulator counts rows up from the floor's bottom edge; a printed map starts at the top.
  for (let r = grid.rows - 1; r >= 0; r--) {
    let line = "";
    for (let c = 0; c < grid.cols; c++) line += grid.blocked[r * grid.cols + c] ? "#" : ".";
    rows.push(line);
  }
  return { rows, cols: grid.cols, count: grid.rows, cell, left: world.bounds.minX, top: world.bounds.maxY };
}

/** The cell a room position falls in, as the course's `to_cell` works it out: divide, then drop the fraction. */
export function toCell(map: GridMap, x: number, y: number): Cell {
  return [Math.trunc((x - map.left) / map.cell), Math.trunc((map.top - y) / map.cell)];
}

/** The room position of a cell's middle, m: the course's `to_xy`. */
export function toXY(map: GridMap, cell: Cell): Vec2 {
  return { x: map.left + (cell[0] + 0.5) * map.cell, y: map.top - (cell[1] + 0.5) * map.cell };
}

export function onMap(map: GridMap, col: number, row: number): boolean {
  return row >= 0 && row < map.count && col >= 0 && col < map.cols;
}

export function isFree(map: GridMap, col: number, row: number): boolean {
  return onMap(map, col, row) && map.rows[row][col] === ".";
}

/** How many cells of each kind a map has. `grown` cells are blocked ones that growing added. */
export function tally(map: GridMap): { cells: number; blocked: number; grown: number; free: number } {
  let blocked = 0;
  let grown = 0;
  for (const row of map.rows) {
    for (const mark of row) {
      if (mark === "#") blocked++;
      else if (mark === "+") grown++;
    }
  }
  const cells = map.cols * map.count;
  return { cells, blocked, grown, free: cells - blocked - grown };
}

/**
 * Grow every blocked cell by `cells`: a free cell becomes blocked ("+") if any cell within that many across and that
 * many up, a square, is blocked or off the map. Lesson 8.4's `inflate`, which marks them "#"; the mark differs here
 * only so the picture can shade them lighter.
 */
export function grow(map: GridMap, cells: number): GridMap {
  const n = Math.max(0, Math.floor(cells));
  if (n === 0) return map;
  const near = (col: number, row: number): boolean => {
    for (let r = row - n; r <= row + n; r++) {
      for (let c = col - n; c <= col + n; c++) {
        if (!onMap(map, c, r) || map.rows[r][c] === "#") return true;
      }
    }
    return false;
  };
  const rows = map.rows.map((line, row) => {
    let out = "";
    for (let col = 0; col < map.cols; col++) out += line[col] === "#" ? "#" : near(col, row) ? "+" : ".";
    return out;
  });
  return { ...map, rows };
}

/**
 * How far a cell still is from the goal if nothing were in the way. With four directions: across plus up. With
 * eight: the diagonal steps first, then the straight ones.
 */
export function guessBetween(cell: Cell, goal: Cell, diagonal = false): number {
  const dx = Math.abs(goal[0] - cell[0]);
  const dy = Math.abs(goal[1] - cell[1]);
  return diagonal ? Math.max(dx, dy) + (ROOT2 - 1) * Math.min(dx, dy) : dx + dy;
}

type Entry = { priority: number; guess: number; col: number; row: number };

/** Python compares tuples left to right, and so does this: (priority, guess, col, row). */
function before(a: Entry, b: Entry): boolean {
  if (a.priority !== b.priority) return a.priority < b.priority;
  if (a.guess !== b.guess) return a.guess < b.guess;
  if (a.col !== b.col) return a.col < b.col;
  return a.row < b.row;
}

/** A binary heap of entries, smallest first: `heapq`. */
class Heap {
  private items: Entry[] = [];

  get size(): number {
    return this.items.length;
  }

  push(entry: Entry): void {
    const items = this.items;
    items.push(entry);
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!before(items[i], items[parent])) break;
      [items[i], items[parent]] = [items[parent], items[i]];
      i = parent;
    }
  }

  pop(): Entry | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0 && last) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let least = i;
        if (l < items.length && before(items[l], items[least])) least = l;
        if (r < items.length && before(items[r], items[least])) least = r;
        if (least === i) break;
        [items[i], items[least]] = [items[least], items[i]];
        i = least;
      }
    }
    return top;
  }
}

/**
 * One search, advanced a cell at a time. `step()` takes one cell off the frontier and checks it, exactly as one
 * turn of the course's `while frontier:` loop does.
 */
export class GridSearcher {
  readonly map: GridMap;
  readonly start: Cell;
  readonly goal: Cell;
  readonly options: SearchOptions;

  /** Cells taken off the frontier and checked, the goal included. Entries A* skips are not counted. */
  checked = 0;
  /** The cells checked, in the order they were checked, as keys (see `key`). */
  readonly order: number[] = [];
  /** True once the frontier is empty or the goal has been checked. */
  done = false;
  /** True once the goal itself has been checked: there is a route. */
  reached = false;
  /** How many cells the last check found (or, for A*, reached in fewer steps than before). */
  lastFound = 0;

  /** For every cell found: the cell it was found from (−1 for the start). */
  private readonly from = new Map<number, number>();
  /** For every cell found: the length of the way to it, in cells (a diagonal step is √2). */
  private readonly cost = new Map<number, number>();
  /** Which cells have been checked. */
  private readonly seen = new Set<number>();
  private readonly queue: number[] = [];
  private readonly heap = new Heap();

  constructor(map: GridMap, start: Cell, goal: Cell, options: SearchOptions) {
    this.map = map;
    this.start = start;
    this.goal = goal;
    this.options = options;
    const first = this.key(start);
    this.from.set(first, -1);
    this.cost.set(first, 0);
    if (options.algorithm === "bfs") this.queue.push(first);
    else {
      const guess = this.guess(start);
      this.heap.push({ priority: guess, guess, col: start[0], row: start[1] });
    }
  }

  /** One number for a cell, to use as a key. */
  key(cell: Cell): number {
    return cell[1] * this.map.cols + cell[0];
  }

  cellOf(key: number): Cell {
    return [key % this.map.cols, Math.floor(key / this.map.cols)];
  }

  guess(cell: Cell): number {
    return guessBetween(cell, this.goal, this.options.diagonal);
  }

  /** The free cells next to this one, with what each step costs, in the course's order. */
  private neighbours(cell: Cell): { cell: Cell; step: number }[] {
    const found: { cell: Cell; step: number }[] = [];
    for (const [dc, dr] of STRAIGHT) {
      if (isFree(this.map, cell[0] + dc, cell[1] + dr)) found.push({ cell: [cell[0] + dc, cell[1] + dr], step: 1 });
    }
    if (this.options.diagonal) {
      for (const [dc, dr] of DIAGONAL) {
        // A diagonal step is allowed only when both cells beside it are free, so it never cuts a corner.
        if (isFree(this.map, cell[0] + dc, cell[1] + dr) && isFree(this.map, cell[0] + dc, cell[1]) && isFree(this.map, cell[0], cell[1] + dr)) {
          found.push({ cell: [cell[0] + dc, cell[1] + dr], step: ROOT2 });
        }
      }
    }
    return found;
  }

  /** Check one cell. Returns false when there was nothing left to check. */
  step(): boolean {
    if (this.done) return false;
    const { algorithm, newestFirst } = this.options;
    let current: number | undefined;
    if (algorithm === "bfs") {
      current = newestFirst ? this.queue.pop() : this.queue.shift();
    } else {
      for (;;) {
        const entry = this.heap.pop();
        if (!entry) break;
        const key = entry.row * this.map.cols + entry.col;
        // An old entry: this cell has been reached in fewer steps since it was put on the heap.
        if (algorithm === "astar" && entry.priority > (this.cost.get(key) ?? 0) + entry.guess) continue;
        current = key;
        break;
      }
    }
    if (current === undefined) {
      this.done = true;
      return false;
    }
    this.checked++;
    this.lastFound = 0;
    this.order.push(current);
    this.seen.add(current);
    const cell = this.cellOf(current);
    if (cell[0] === this.goal[0] && cell[1] === this.goal[1]) {
      this.done = true;
      this.reached = true;
      return true;
    }
    const soFar = this.cost.get(current) ?? 0;
    for (const { cell: next, step } of this.neighbours(cell)) {
      const key = this.key(next);
      const steps = soFar + step;
      if (algorithm === "astar") {
        const known = this.cost.get(key);
        if (known === undefined || steps < known) {
          this.cost.set(key, steps);
          this.from.set(key, current);
          this.lastFound++;
          const guess = this.guess(next);
          this.heap.push({ priority: steps + guess, guess, col: next[0], row: next[1] });
        }
      } else if (!this.from.has(key)) {
        this.from.set(key, current);
        this.cost.set(key, steps);
        this.lastFound++;
        if (algorithm === "bfs") this.queue.push(key);
        else {
          const guess = this.guess(next);
          this.heap.push({ priority: guess, guess, col: next[0], row: next[1] });
        }
      }
    }
    if (algorithm === "bfs" ? this.queue.length === 0 : this.heap.size === 0) this.done = true;
    return true;
  }

  /** Check cells until the search is over. Returns how many it checked. */
  run(): number {
    while (this.step()) {
      /* each turn checks one cell */
    }
    return this.checked;
  }

  /** The cells found but not yet checked, as keys. */
  frontier(): number[] {
    const out: number[] = [];
    for (const key of this.from.keys()) if (!this.seen.has(key)) out.push(key);
    return out;
  }

  get frontierSize(): number {
    return this.from.size - this.seen.size;
  }

  /** How many cells have been found, checked or not. */
  get foundCount(): number {
    return this.from.size;
  }

  isChecked(key: number): boolean {
    return this.seen.has(key);
  }

  /** The length of the way found to a cell so far, in cells, or undefined if it has not been found. */
  stepsTo(key: number): number | undefined {
    return this.cost.get(key);
  }

  /** Every cell found so far, with the length of the way to it. */
  found(): { key: number; steps: number; checked: boolean }[] {
    const out: { key: number; steps: number; checked: boolean }[] = [];
    for (const [key, steps] of this.cost) out.push({ key, steps, checked: this.seen.has(key) });
    return out;
  }

  /** The cell a found cell was found from, or null for the start and for cells not found yet. */
  foundFrom(key: number): Cell | null {
    const from = this.from.get(key);
    return from === undefined || from === -1 ? null : this.cellOf(from);
  }

  /** The way back from a cell to the start, one found-from link at a time, start first. */
  wayTo(key: number): Cell[] {
    const path: Cell[] = [];
    let at = key;
    while (at !== -1 && path.length <= this.map.cols * this.map.count) {
      path.push(this.cellOf(at));
      at = this.from.get(at) ?? -1;
    }
    return path.reverse();
  }

  /** The route from the start to the goal, or null while there is none. */
  route(): Cell[] | null {
    return this.reached ? this.wayTo(this.key(this.goal)) : null;
  }
}

/** How many steps a route takes. */
export function routeSteps(route: Cell[]): number {
  return Math.max(0, route.length - 1);
}

/** How long a route is, in cells: a straight step is 1 and a diagonal one √2. Multiply by the cell size for metres. */
export function routeCells(route: Cell[]): number {
  let total = 0;
  for (let i = 1; i < route.length; i++) total += route[i][0] !== route[i - 1][0] && route[i][1] !== route[i - 1][1] ? ROOT2 : 1;
  return total;
}

/** A search run to its end in one call: what the course's `bfs` and `astar` return, and the route's length. */
export function search(map: GridMap, start: Cell, goal: Cell, options: SearchOptions): { route: Cell[] | null; steps: number | null; cells: number | null; checked: number } {
  const searcher = new GridSearcher(map, start, goal, options);
  searcher.run();
  const route = searcher.route();
  return { route, steps: route ? routeSteps(route) : null, cells: route ? routeCells(route) : null, checked: searcher.checked };
}

/** The small room of lessons 8.2 and 8.3: a cup open at the bottom, with S at (0, 5) and G at (4, 3) inside it. */
export const SMALL_ROOM = ["..........", "..#####...", "..#...#...", "..#...#...", "..#...#...", "......#..."];

/** Turns frames into whole cells: `take` says how many are due after `dt` seconds at `rate` cells a second. */
export class Pace {
  private owed = 0;

  take(dt: number, rate: number): number {
    this.owed += dt * rate;
    const whole = Math.floor(this.owed);
    this.owed -= whole;
    return whole;
  }

  clear(): void {
    this.owed = 0;
  }
}
