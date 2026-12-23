import { CARGO, type FollowRun, type Track, followTrack, testLoop } from "@/lib/sim";

/**
 * The gain map's numbers, with no React: which gains each cell stands for, the lap a pair of gains drives,
 * and what counts as the best. A lap takes a few milliseconds to work out, so cells are scored once and kept.
 */

export type MapGain = "kp" | "kd";

/** One side of the map: the values to try, listed, or spread evenly over a range. */
export type MapAxis = { gain: MapGain; values: number[] } | { gain: MapGain; range: [number, number]; steps: number };

export type MapRover = "standard" | "cargo";

export type MapSetup = {
  rover: MapRover;
  /** Forward speed, m/s. */
  speed: number;
  seed: number;
};

/** What one pair of gains does on the test loop. */
export type Cell = {
  kp: number;
  kd: number;
  /** The second lap's time, s: the first starts from rest. Null when the rover left the tape or never finished two laps. */
  score: number | null;
  laps: number[];
  /** When it left the tape for good, s. */
  left: number | null;
};

/** A stretch of a run to play back: poses 0.02 s apart, with the steering error at each. */
export type Replay = { samples: FollowRun["path"]; from: number; to: number; lost: boolean };

export function axisValues(axis: MapAxis): number[] {
  if ("values" in axis) return axis.values;
  const [lo, hi] = axis.range;
  const n = Math.max(2, Math.round(axis.steps));
  return Array.from({ length: n }, (_, i) => Math.round((lo + ((hi - lo) * i) / (n - 1)) * 1000) / 1000);
}

/** The gains of the cell in column `i` (counted from the left) and row `j` (counted from the bottom). */
export function gainsAt(x: MapAxis, y: MapAxis, i: number, j: number): { kp: number; kd: number } {
  const gains = { kp: 0, kd: 0 };
  gains[x.gain] = axisValues(x)[i];
  gains[y.gain] = axisValues(y)[j];
  return gains;
}

let loop: Track | null = null;
/** The track every cell is scored on: chapter 5's test loop, anticlockwise. */
export function mapTrack(): Track {
  loop ??= testLoop();
  return loop;
}

/** Long enough for two laps at the slowest pace a pair of gains still laps at. */
const MAX_TIME = 40;

const cache = new Map<string, Cell>();
const keyOf = (setup: MapSetup, kp: number, kd: number): string => `${setup.rover}|${setup.speed}|${setup.seed}|${kp}|${kd}`;

function run(setup: MapSetup, kp: number, kd: number, record: number): FollowRun {
  return followTrack(mapTrack(), { kp, kd, speed: setup.speed }, { rover: setup.rover === "cargo" ? CARGO : undefined, seed: setup.seed, laps: 2, maxTime: MAX_TIME, record });
}

/** Score a pair of gains. The same pair always scores the same, and is only worked out once. */
export function scoreCell(setup: MapSetup, kp: number, kd: number): Cell {
  const key = keyOf(setup, kp, kd);
  const kept = cache.get(key);
  if (kept) return kept;
  const result = run(setup, kp, kd, 0);
  const lapped = !result.left && result.laps.length >= 2;
  const cell: Cell = { kp, kd, score: lapped ? result.laps[1] : null, laps: result.laps, left: result.left ? result.left.t : null };
  cache.set(key, cell);
  return cell;
}

/** Whether a pair has been scored already (so asking for it costs nothing). */
export function isScored(setup: MapSetup, kp: number, kd: number): boolean {
  return cache.has(keyOf(setup, kp, kd));
}

/**
 * The part of a pair's run worth watching: its second lap, or, when it never got that far, the whole run up to
 * where it left the tape.
 */
export function replayOf(setup: MapSetup, kp: number, kd: number): Replay {
  const result = run(setup, kp, kd, 2);
  const lapped = !result.left && result.laps.length >= 2;
  if (lapped) {
    const from = result.laps[0];
    const to = result.laps[0] + result.laps[1];
    return { samples: result.path.filter((p) => p.t >= from - 1e-9 && p.t <= to + 1e-9), from, to, lost: false };
  }
  return { samples: result.path, from: 0, to: result.time, lost: true };
}

/** The fastest second lap among cells, or null if none lapped. */
export function bestOf(cells: Cell[]): Cell | null {
  let best: Cell | null = null;
  for (const cell of cells) if (cell.score !== null && (best === null || best.score === null || cell.score < best.score)) best = cell;
  return best;
}

/** The slowest second lap among cells that lapped. */
export function slowestOf(cells: Cell[]): number | null {
  let slowest: number | null = null;
  for (const cell of cells) if (cell.score !== null && (slowest === null || cell.score > slowest)) slowest = cell.score;
  return slowest;
}

/** A lap within `percent` of the best one. */
export function within(cell: Cell, best: Cell | null, percent: number): boolean {
  return cell.score !== null && best !== null && best.score !== null && cell.score <= best.score * (1 + percent / 100) + 1e-9;
}

/**
 * How strongly to colour a lap, 0 (the slowest that still lapped) to 1 (the best). The square root spreads out
 * the fast end, where most of the map sits: a lap 2% off the best is still told apart from the best.
 */
export function strength(score: number, best: number, slowest: number): number {
  if (slowest <= best) return 1;
  const t = Math.min(1, Math.max(0, (score - best) / (slowest - best)));
  return 1 - Math.sqrt(t);
}

/** A gain as it is written on the map: 0.4, 12, 1.2. */
export function tidy(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

export const GAIN_NAME: Record<MapGain, string> = { kp: "P gain", kd: "D gain" };
