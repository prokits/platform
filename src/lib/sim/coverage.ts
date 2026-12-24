/**
 * How much of a room's floor a rover has been over, how a rover is judged stuck, and where it could go at all
 * (widgets.md S14). No React and no Python: the code lab's checks, its picture and the room generator all use this.
 */
import type { Vec2 } from "@/lib/math/vec";
import { DEFAULT_ROVER } from "./rover";
import { type World, compileWorld, discCollides, dropAt, standing } from "./world";

/** The side of a coverage cell, m. */
export const COVER_CELL = 0.05;

/**
 * The floor as a grid of cells. `reachable[row * cols + col]` is 1 for a cell whose centre the rover's centre could
 * get to from the start: found by flood fill over the room with everything solid grown by the body's radius.
 * Floor behind a gap the rover does not fit through, floor under furniture and floor that has ended (a drop) are not
 * reachable. Row 0 is the bottom row, column 0 the left one.
 */
export type CoverGrid = {
  cell: number;
  cols: number;
  rows: number;
  minX: number;
  minY: number;
  /** The radius of the rover's body, m: a cell is covered once its centre has been this near the rover's centre. */
  radius: number;
  reachable: Uint8Array;
  /** How many cells are reachable. */
  count: number;
  /** Cells whose centre the rover's centre could stand on, reachable or not: what "97% of the free floor" is a share of. */
  free: number;
  /**
   * 1 for a cell whose centre is plain floor: not inside anything solid and not in a drop. More cells than
   * `reachable`, which stops a body's radius short of every wall. A picture tints these as the rover's body passes
   * over them, so the green reaches the skirting board the way the rover does.
   */
  floor: Uint8Array;
};

export function coverGrid(world: World, radius: number = DEFAULT_ROVER.bodyRadius, cell: number = COVER_CELL): CoverGrid {
  // The floor is the room's own: a box somebody puts down later covers some of it up, and does not take it away.
  world = standing(world);
  const b = world.bounds;
  const cols = Math.max(1, Math.round((b.maxX - b.minX) / cell));
  const rows = Math.max(1, Math.round((b.maxY - b.minY) / cell));
  const cw = compileWorld(world);
  const open = new Uint8Array(cols * rows);
  const floor = new Uint8Array(cols * rows);
  let free = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const p = { x: b.minX + (col + 0.5) * cell, y: b.minY + (row + 0.5) * cell };
      if (dropAt(world, p) || insideSolid(world, p)) continue;
      floor[row * cols + col] = 1;
      if (discCollides(cw, p, radius - 1e-9)) continue;
      open[row * cols + col] = 1;
      free += 1;
    }
  }
  const reachable = new Uint8Array(cols * rows);
  let count = 0;
  const seed = nearestOpen(open, cols, rows, Math.floor((world.start.x - b.minX) / cell), Math.floor((world.start.y - b.minY) / cell));
  if (seed >= 0) {
    const stack = [seed];
    reachable[seed] = 1;
    while (stack.length > 0) {
      const at = stack.pop()!;
      count += 1;
      const col = at % cols;
      const row = (at - col) / cols;
      const visit = (c: number, r: number) => {
        if (c < 0 || r < 0 || c >= cols || r >= rows) return;
        const i = r * cols + c;
        if (open[i] === 0 || reachable[i] === 1) return;
        reachable[i] = 1;
        stack.push(i);
      };
      visit(col + 1, row);
      visit(col - 1, row);
      visit(col, row + 1);
      visit(col, row - 1);
    }
  }
  return { cell, cols, rows, minX: b.minX, minY: b.minY, radius, reachable, count, free, floor };
}

/** True inside a box or a post. `discCollides` only knows edges, so the middle of a big box needs this. */
function insideSolid(world: World, p: Vec2): boolean {
  for (const o of world.obstacles) {
    if (o.kind === "circle") {
      if (Math.hypot(p.x - o.x, p.y - o.y) < o.r) return true;
    } else if (o.kind === "rect") {
      let dx = p.x - o.x;
      let dy = p.y - o.y;
      if (o.angle) {
        const c = Math.cos(-o.angle);
        const s = Math.sin(-o.angle);
        [dx, dy] = [dx * c - dy * s, dx * s + dy * c];
      }
      if (Math.abs(dx) < o.w / 2 && Math.abs(dy) < o.h / 2) return true;
    }
  }
  return false;
}

/** The open cell at (col, row), or the nearest one to it within a few cells: a start beside a wall is still a start. */
function nearestOpen(open: Uint8Array, cols: number, rows: number, col: number, row: number): number {
  for (let reach = 0; reach <= 4; reach++) {
    let best = -1;
    let bestD = Infinity;
    for (let r = row - reach; r <= row + reach; r++) {
      for (let c = col - reach; c <= col + reach; c++) {
        if (c < 0 || r < 0 || c >= cols || r >= rows || open[r * cols + c] === 0) continue;
        const d = (c - col) ** 2 + (r - row) ** 2;
        if (d < bestD) {
          bestD = d;
          best = r * cols + c;
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/** The cells a rover has covered so far. Feed it the rover's centre as it moves. */
export class Coverage {
  readonly grid: CoverGrid;
  /** 1 for a reachable cell the rover's body has been over. */
  readonly covered: Uint8Array;
  /** When each cell was covered, s, as given to `visit`. Only a covered cell's time means anything. */
  readonly when: Float32Array;
  /** How many cells are covered. */
  count = 0;
  private lastX = NaN;
  private lastY = NaN;

  constructor(grid: CoverGrid) {
    this.grid = grid;
    this.covered = new Uint8Array(grid.cols * grid.rows);
    this.when = new Float32Array(grid.cols * grid.rows);
  }

  /** The rover's centre is here, at time `t`. Returns true when that covered a cell that was not covered before. */
  visit(x: number, y: number, t = 0): boolean {
    // Half a centimetre of movement cannot reach a new cell centre that the last look did not already settle.
    if (Math.abs(x - this.lastX) < 0.005 && Math.abs(y - this.lastY) < 0.005) return false;
    this.lastX = x;
    this.lastY = y;
    const { cell, cols, rows, minX, minY, radius, reachable } = this.grid;
    const r2 = radius * radius;
    const c0 = Math.max(0, Math.floor((x - radius - minX) / cell));
    const c1 = Math.min(cols - 1, Math.floor((x + radius - minX) / cell));
    const r0 = Math.max(0, Math.floor((y - radius - minY) / cell));
    const r1 = Math.min(rows - 1, Math.floor((y + radius - minY) / cell));
    let fresh = false;
    for (let row = r0; row <= r1; row++) {
      const dy = minY + (row + 0.5) * cell - y;
      for (let col = c0; col <= c1; col++) {
        const i = row * cols + col;
        if (reachable[i] === 0 || this.covered[i] === 1) continue;
        const dx = minX + (col + 0.5) * cell - x;
        if (dx * dx + dy * dy <= r2) {
          this.covered[i] = 1;
          this.when[i] = t;
          this.count += 1;
          fresh = true;
        }
      }
    }
    return fresh;
  }

  /** Covered cells as a share of the reachable ones, 0 to 1. A room with no reachable floor counts as covered. */
  get fraction(): number {
    return this.grid.count > 0 ? this.count / this.grid.count : 1;
  }
}

/**
 * When a rover was first stuck: the first `window`-second span in which its centre never got `minMove` metres
 * from where it was when the span began. `from` is when that span began (the moment it stopped getting anywhere)
 * and `at` when it ended (the moment it had been stuck for the whole window). Null if there is no such span.
 * `x` and `y` are the centre at each step, `dt` seconds apart.
 *
 * It is the furthest the rover got that counts, not where it stood when the span ended. So a rover that shuffles
 * back and forth over 3 cm for 20 s is stuck although it never stops moving, and one that drives a lap and comes
 * back to the same spot is not.
 */
export function firstStuck(x: ArrayLike<number>, y: ArrayLike<number>, dt: number, window: number, minMove: number): { from: number; at: number } | null {
  const n = Math.min(x.length, y.length);
  const span = Math.round(window / dt);
  if (span <= 0 || n <= span) return null;
  const far2 = minMove * minMove;
  for (let i = 0; i + span < n; i++) {
    let moved = false;
    // A rover that is driving gets `minMove` away within a few steps, so this inner loop is short except where it matters.
    for (let j = i + 1; j <= i + span; j++) {
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      if (dx * dx + dy * dy >= far2) {
        moved = true;
        break;
      }
    }
    if (!moved) return { from: i * dt, at: (i + span) * dt };
  }
  return null;
}
