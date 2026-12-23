import { type Vec2, closestOnSegment, dist } from "@/lib/math/vec";
import { type Pose } from "@/lib/sim/diffdrive";
import { type RoverNoise, type RoverParams, Rover } from "@/lib/sim/rover";
import { type World } from "@/lib/sim/world";

/**
 * A whole run of the rover, worked out ahead of time so it can be drawn as a ghost, played back, scrubbed
 * and compared with a drawing. No React in here.
 */

/** The simulator's time step, s. The same fixed step as the live rover and the code lab. */
export const RUN_DT = 0.01;

/** Called before every step, exactly as a live controller is. */
export type RunController = (rover: Rover, t: number) => void;

export type RunOptions = {
  /** Longest the run may last, s. */
  duration: number;
  params?: Partial<RoverParams>;
  noise?: RoverNoise;
  seed?: number;
  /** Checked after every step; the run ends when it returns true. */
  until?: (rover: Rover, t: number) => boolean;
};

export type RecordedRun = {
  /** Seconds between entries. */
  dt: number;
  /** poses[i] is where the rover is after i steps. poses[0] is the start. */
  poses: Pose[];
  /** Actual wheel rim speeds after i steps, m/s. */
  left: number[];
  right: number[];
  /** Distance driven after i steps, m. */
  odometer: number[];
  /** True at steps in which the rover was pressed against something. */
  bumper: boolean[];
  /** The step at which each goal was first touched. */
  reachedAt: Record<string, number>;
  /** How long the run lasted, s. */
  duration: number;
  /** The path as a thinned line for drawing: a point about every centimetre. */
  trace: Vec2[];
  /** The step each trace point was taken at, so a part-played run can be drawn. */
  traceStep: number[];
};

/** Trace points are this far apart, m. */
const TRACE_SPACING = 0.01;

/** Run a rover from the world's start to the end and keep every step. The same inputs always give the same run. */
export function recordRun(world: World, controller: RunController, options: RunOptions): RecordedRun {
  const { duration, params, noise, seed = 1, until } = options;
  const rover = new Rover(world, params, noise, seed);
  const steps = Math.max(0, Math.ceil(duration / RUN_DT - 1e-9));
  const run: RecordedRun = {
    dt: RUN_DT,
    poses: [{ ...rover.pose }],
    left: [0],
    right: [0],
    odometer: [0],
    bumper: [false],
    reachedAt: {},
    duration: 0,
    trace: [{ x: rover.pose.x, y: rover.pose.y }],
    traceStep: [0],
  };
  for (let i = 1; i <= steps; i++) {
    controller(rover, rover.time);
    rover.step(RUN_DT);
    run.poses.push({ ...rover.pose });
    run.left.push(rover.left);
    run.right.push(rover.right);
    run.odometer.push(rover.odometer);
    run.bumper.push(rover.bumper);
    for (const id of rover.reached) if (run.reachedAt[id] === undefined) run.reachedAt[id] = i;
    const last = run.trace[run.trace.length - 1];
    if (dist(last, rover.pose) >= TRACE_SPACING) {
      run.trace.push({ x: rover.pose.x, y: rover.pose.y });
      run.traceStep.push(i);
    }
    if (until?.(rover, rover.time)) break;
  }
  const end = run.poses[run.poses.length - 1];
  const tail = run.trace[run.trace.length - 1];
  if (tail.x !== end.x || tail.y !== end.y) {
    run.trace.push({ x: end.x, y: end.y });
    run.traceStep.push(run.poses.length - 1);
  }
  run.duration = (run.poses.length - 1) * RUN_DT;
  return run;
}

/** True once both wheels have all but stopped. */
export const atRest = (rover: Rover): boolean => Math.abs(rover.left) < 1e-4 && Math.abs(rover.right) < 1e-4;

/** The step a run is at after `time` seconds. */
export function stepAt(run: RecordedRun, time: number): number {
  return Math.max(0, Math.min(run.poses.length - 1, Math.round(time / run.dt)));
}

/** The part of the path driven by step `step`, ending exactly where the rover is. */
export function traceUpTo(run: RecordedRun, step: number): Vec2[] {
  if (step >= run.poses.length - 1) return run.trace;
  let lo = 0;
  let hi = run.traceStep.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (run.traceStep[mid] <= step) lo = mid + 1;
    else hi = mid;
  }
  const points = run.trace.slice(0, lo);
  const at = run.poses[step];
  points.push({ x: at.x, y: at.y });
  return points;
}

/** Ids of the goals touched by step `step`. */
export function reachedBy(run: RecordedRun, step: number): Set<string> {
  const out = new Set<string>();
  for (const [id, at] of Object.entries(run.reachedAt)) if (at <= step) out.add(id);
  return out;
}

/** Length of a line through points, m. */
export function pathLength(points: Vec2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return total;
}

/** Points spaced evenly along a line, `spacing` metres apart, always including both ends. */
export function resample(points: Vec2[], spacing: number): Vec2[] {
  if (points.length === 0) return [];
  const out: Vec2[] = [points[0]];
  let need = spacing;
  for (let i = 1; i < points.length; i++) {
    let a = points[i - 1];
    const b = points[i];
    let left = dist(a, b);
    while (left >= need && left > 1e-9) {
      const t = need / left;
      a = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      out.push(a);
      left -= need;
      need = spacing;
    }
    need -= left;
  }
  const end = points[points.length - 1];
  if (dist(out[out.length - 1], end) > 1e-6) out.push(end);
  return out;
}

function nearestOn(line: Vec2[], p: Vec2): { point: Vec2; distance: number } {
  if (line.length === 1) return { point: line[0], distance: dist(p, line[0]) };
  let best = { point: line[0], distance: Infinity };
  for (let i = 1; i < line.length; i++) {
    const hit = closestOnSegment(p, line[i - 1], line[i]);
    if (hit.distance < best.distance) best = { point: hit.point, distance: hit.distance };
  }
  return best;
}

export type PathGap = {
  /** Average distance between the two paths, m. */
  mean: number;
  /** Largest distance between them, m, and the two points it is measured between. */
  max: number;
  from: Vec2;
  to: Vec2;
};

/**
 * How far apart two paths are. Every 2 cm along each path, measure the distance to the nearest point of the other.
 * Measuring both ways means a drawing that covers only half of the real path is not called close.
 */
export function comparePaths(drawn: Vec2[], real: Vec2[]): PathGap | null {
  if (drawn.length === 0 || real.length === 0) return null;
  const a = resample(drawn, 0.02);
  const b = resample(real, 0.02);
  let sum = 0;
  let count = 0;
  const gap: PathGap = { mean: 0, max: -1, from: a[0], to: b[0] };
  const measure = (points: Vec2[], line: Vec2[]) => {
    for (const p of points) {
      const hit = nearestOn(line, p);
      sum += hit.distance;
      count += 1;
      if (hit.distance > gap.max) {
        gap.max = hit.distance;
        gap.from = p;
        gap.to = hit.point;
      }
    }
  };
  measure(a, real);
  measure(b, drawn);
  gap.mean = sum / count;
  return gap;
}
