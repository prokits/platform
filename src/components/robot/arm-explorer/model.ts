/**
 * What the arm explorer works out, with no React: the rows of a workspace sweep, a move sampled in time and cut
 * short where the arm would touch something, which poses of the joint-space square touch, and what reaching
 * straight out asks of the joints. Tested in scripts/test-bench-arm.mjs.
 */
import type { Vec2 } from "@/lib/math/vec";
import { BENCH_ARM, type Bench, type Contact, type Elbow, type Grip, type Joints, type Sample, type Solid, clear, contacts, handOf, jointMove, jointSpeedsFor, solveHand, straightMove } from "@/lib/sim/bench-arm";

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const [L1, L2] = BENCH_ARM.links;
const [SHOULDER, ELBOW] = BENCH_ARM.limits;

// The workspace sweep: the elbow steps through its range, and at each step the shoulder goes right round.

/** Part of a circle round the shoulder that the hand can be on: its radius, m, and the directions it runs between, rad. */
export type Arc = { radius: number; from: number; to: number };

export type SweepRow = {
  /** The elbow's angle for this row, rad. */
  elbow: number;
  arcs: Arc[];
  /** The shoulder angles of the longest clear stretch, for showing the arm somewhere it touches nothing; null when there is none. */
  widest: [number, number] | null;
};

/** How many rows a sweep has: one for each degree of the elbow's range. */
export const SWEEP_ROWS = 299;

/** The elbow's angle on a row: -149° on the first, 149° on the last, kept inside its limits. */
export function rowElbow(row: number): number {
  return Math.min(ELBOW[1], Math.max(ELBOW[0], rad(row - (SWEEP_ROWS - 1) / 2)));
}

/** One row: with the elbow held, turn the shoulder through its range a degree at a time and keep the stretches where nothing touches. */
export function sweepRow(bench: Bench, around: Solid[], grip: Grip, row: number): SweepRow {
  const elbow = rowElbow(row);
  const radius = Math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(elbow));
  // The hand's direction from the shoulder is the shoulder's angle plus this much.
  const lead = Math.atan2(L2 * Math.sin(elbow), L1 + L2 * Math.cos(elbow));
  const steps = Math.round((SHOULDER[1] - SHOULDER[0]) / rad(1));
  const arcs: Arc[] = [];
  let widest: [number, number] | null = null;
  let open: number | null = null;
  const close = (from: number, to: number) => {
    arcs.push({ radius, from: from + lead, to: to + lead });
    if (!widest || to - from > widest[1] - widest[0]) widest = [from, to];
  };
  const edge = (touching: number, free: number) => {
    for (let k = 0; k < 6; k++) {
      const middle = (touching + free) / 2;
      if (clear(bench, [middle, elbow], grip, around)) free = middle;
      else touching = middle;
    }
    return free;
  };
  let last = SHOULDER[0];
  for (let i = 0; i <= steps; i++) {
    const shoulder = SHOULDER[0] + ((SHOULDER[1] - SHOULDER[0]) * i) / steps;
    const free = clear(bench, [shoulder, elbow], grip, around);
    // A stretch starts and ends between two steps: close in on where, so the paint has a clean edge.
    if (free && open === null) open = i > 0 ? edge(last, shoulder) : shoulder;
    if (!free && open !== null) {
      close(open, edge(shoulder, last));
      open = null;
    }
    last = shoulder;
  }
  if (open !== null) close(open, last);
  return { elbow, arcs, widest };
}

// A move, sampled in time.

export type PlaySpec = {
  from: [number, number];
  to: [number, number];
  elbowFrom?: Elbow;
  elbowTo?: Elbow;
  /** "joint": both joints turn together, straight across joint space. "straight": the hand keeps to a straight line in the room. */
  how: "joint" | "straight";
  /** A straight move's speed, m/s. Defaults to 0.1. */
  speed?: number;
};

export type Played = {
  /** The move as the arm makes it: every pose up to its end, or up to where it stops. */
  samples: Sample[];
  /** The move as it was asked for, all the way, whether or not something is in the way. */
  route: Sample[];
  /** How long the move runs, s: to its end, or to where it stops. */
  duration: number;
  /** Set when the arm would touch something on the way: it stops at the last pose that touched nothing. */
  stopped: { t: number; contact: Contact } | null;
  /** The joint angles the move was heading for. */
  goal: Joints;
};

/** A move worked out ahead of playing it: a pose every hundredth of a second, cut short at the first touch. */
export function playMove(bench: Bench, around: Solid[], grip: Grip, spec: PlaySpec): Played {
  const from: Vec2 = { x: spec.from[0], y: spec.from[1] };
  const to: Vec2 = { x: spec.to[0], y: spec.to[1] };
  const start = solveHand(from, spec.elbowFrom ?? -1).q;
  const goal = solveHand(to, spec.elbowTo ?? spec.elbowFrom ?? -1).q;
  let samples: Sample[];
  if (spec.how === "straight") {
    samples = straightMove(from, to, spec.elbowFrom ?? -1, spec.speed ?? 0.1, { start });
  } else {
    const move = jointMove(start, goal);
    const steps = Math.max(1, Math.ceil(move.duration / 0.01 - 1e-9));
    samples = [];
    for (let i = 0; i <= steps; i++) {
      const t = Math.min(move.duration, i * 0.01);
      const q = move.at(t);
      samples.push({ t, q, hand: handOf(q) });
    }
  }
  for (let i = 1; i < samples.length; i++) {
    const touching = contacts(bench, samples[i].q, grip, around);
    if (touching.length > 0) return { samples: samples.slice(0, i), route: samples, duration: samples[i - 1].t, stopped: { t: samples[i].t, contact: touching[0] }, goal };
  }
  return { samples, route: samples, duration: samples[samples.length - 1].t, stopped: null, goal };
}

/** The pose a played move is in at a time: the sample at or just before it, eased to the next. */
export function poseAt(played: Played, t: number): Sample {
  const { samples } = played;
  if (t <= 0) return samples[0];
  if (t >= played.duration) return samples[samples.length - 1];
  let i = Math.min(samples.length - 2, Math.floor(t / 0.01));
  while (i > 0 && samples[i].t > t) i--;
  while (i < samples.length - 2 && samples[i + 1].t < t) i++;
  const a = samples[i];
  const b = samples[i + 1];
  const u = b.t - a.t < 1e-12 ? 0 : (t - a.t) / (b.t - a.t);
  const q: Joints = [a.q[0] + (b.q[0] - a.q[0]) * u, a.q[1] + (b.q[1] - a.q[1]) * u];
  return { t, q, hand: handOf(q) };
}

// The joint-space square.

/** The square's grid: a cell every `step` degrees, shoulder across and elbow up. */
export type PoseGrid = { step: number; shoulders: number[]; elbows: number[]; /** 1 where the arm would touch something, row by row from the lowest elbow angle. */ touching: Uint8Array };

/** Every pose on a grid of `step` degrees, marked where the arm, its fingers or what it holds would touch something. */
export function poseGrid(bench: Bench, around: Solid[], grip: Grip, step = 2): PoseGrid {
  const shoulders: number[] = [];
  const elbows: number[] = [];
  for (let s = -20; s <= 200; s += step) shoulders.push(s);
  for (let e = -149; e <= 149; e += step) elbows.push(e);
  const touching = new Uint8Array(shoulders.length * elbows.length);
  for (let j = 0; j < elbows.length; j++) {
    for (let i = 0; i < shoulders.length; i++) {
      if (!clear(bench, [rad(shoulders[i]), rad(elbows[j])], grip, around)) touching[j * shoulders.length + i] = 1;
    }
  }
  return { step, shoulders, elbows, touching };
}

// Reaching straight out.

export type StretchSpec = { y: number; from: number; to: number; speed: number };
export const STRETCH: StretchSpec = { y: 0, from: 0.2, to: 0.349, speed: 0.1 };

/** With the hand `x` m out on the stretch line: the pose, and the joint speeds, rad/s, that keep the hand moving out at the stretch's speed. */
export function stretchAt(spec: StretchSpec, x: number): { q: Joints; speeds: Joints } {
  const q = solveHand({ x, y: spec.y }, -1).q;
  const speeds = jointSpeedsFor(q, { x: spec.speed, y: 0 }) ?? [Infinity, Infinity];
  return { q, speeds: [Math.abs(speeds[0]), Math.abs(speeds[1])] };
}

/** How far out the hand is when a joint first needs more than its top speed, m; null when neither does. */
export function stretchLimit(spec: StretchSpec, joint: 0 | 1): number | null {
  const over = (x: number) => stretchAt(spec, x).speeds[joint] > BENCH_ARM.jointSpeed;
  if (!over(spec.to)) return null;
  if (over(spec.from)) return spec.from;
  let low = spec.from;
  let high = spec.to;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (over(mid)) high = mid;
    else low = mid;
  }
  return high;
}
