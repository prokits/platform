/**
 * Where a program believes its rover is: the series it plots as `est_x`, `est_y` and `est_theta` (api-requests.md
 * A9), read as one estimate at a time, and set beside the truth. The stage's violet ghost, the `estimate` check and
 * the recorder's `est` lane all read it here, so they cannot disagree. No React.
 */
import type { Pose } from "@/lib/sim";
import type { Recording } from "./recording";

/** The names a program plots its estimate under. */
export const EST_X = "est_x";
export const EST_Y = "est_y";
export const EST_THETA = "est_theta";

/** One of the three series that say where a program believes its rover is. */
export const isEstimate = (name: string): boolean => name === EST_X || name === EST_Y || name === EST_THETA;

type Samples = { t: ArrayLike<number>; v: ArrayLike<number> };

/** One estimate: where the program believed it was, and when it said so. `theta` is null if it gave no heading. */
export type Estimate = { t: number; x: number; y: number; theta: number | null };

/** How far one estimate was from the truth: metres, and radians either way round (null without a heading). */
export type EstimateGap = { t: number; gap: number; heading: number | null };

const EPS = 1e-6;

/** The angle from one heading to another the shorter way round, -π to π. */
export const turnBetween = (from: number, to: number): number => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

/**
 * Every estimate a program plotted, in time order: one for each moment it gave `est_x`, with the `est_y` and
 * `est_theta` in force then (a value plotted later in the same pass belongs to that pass). Empty without both.
 */
export function estimatesOf(x: Samples | null, y: Samples | null, theta: Samples | null): Estimate[] {
  if (!x || !y) return [];
  const out: Estimate[] = [];
  let j = -1;
  let k = -1;
  for (let i = 0; i < x.t.length; i++) {
    const t = x.t[i];
    // Plotted twice at one moment: the later one is what it believed.
    if (i + 1 < x.t.length && x.t[i + 1] <= t + EPS) continue;
    while (j + 1 < y.t.length && y.t[j + 1] <= t + EPS) j += 1;
    while (theta && k + 1 < theta.t.length && theta.t[k + 1] <= t + EPS) k += 1;
    if (j < 0) continue;
    out.push({ t, x: x.v[i], y: y.v[j], theta: theta && k >= 0 ? theta.v[k] : null });
  }
  return out;
}

/** Each estimate against where the rover truly was when the program plotted it. */
export function gapsOf(estimates: readonly Estimate[], truth: (t: number) => Pose | null): EstimateGap[] {
  const out: EstimateGap[] = [];
  for (const e of estimates) {
    const pose = truth(e.t);
    if (!pose) continue;
    out.push({ t: e.t, gap: Math.hypot(e.x - pose.x, e.y - pose.y), heading: e.theta === null ? null : Math.abs(turnBetween(pose.theta, e.theta)) });
  }
  return out;
}

type Belief = { version: number; estimates: Estimate[]; gaps: EstimateGap[] };
const beliefs = new WeakMap<Recording, Belief>();

/** What a recording holds of its program's belief. Worked out again only when the recording has grown. */
export function beliefOf(recording: Recording): Belief {
  const known = beliefs.get(recording);
  if (known && known.version === recording.version) return known;
  const series = (name: string): Samples | null => {
    const points = recording.texts.has(name) ? undefined : recording.plots.get(name);
    return points ? { t: points.map((p) => p.t), v: points.map((p) => p.y) } : null;
  };
  const rover = recording.layout?.kind === "rover";
  const estimates = rover ? estimatesOf(series(EST_X), series(EST_Y), series(EST_THETA)) : [];
  const belief = { version: recording.version, estimates, gaps: gapsOf(estimates, (t) => recording.rover(t)?.pose ?? null) };
  beliefs.set(recording, belief);
  return belief;
}

/** Between two estimates further apart in time than this, s, the ghost waits for the second instead of gliding to it. */
const GLIDE = 0.5;

/**
 * Where to draw the ghost at time `t`: null before the first estimate. A program says where it is a few times a
 * second and the rover moves in between, so the ghost glides from each estimate to the next as the rover does, and
 * is exactly on each at the moment it was made. When a filter changes its mind, the new place is not somewhere a
 * rover could have driven to in the time, and the ghost jumps.
 */
export function ghostAt(estimates: readonly Estimate[], t: number): { x: number; y: number; theta: number | null } | null {
  let lo = 0;
  let hi = estimates.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (estimates[mid].t <= t + EPS) lo = mid + 1;
    else hi = mid;
  }
  if (lo === 0) return null;
  const a = estimates[lo - 1];
  const b = estimates[lo];
  const span = b ? b.t - a.t : 0;
  if (!b || span <= 0 || span > GLIDE) return a;
  const turn = a.theta === null || b.theta === null ? 0 : turnBetween(a.theta, b.theta);
  if (Math.hypot(b.x - a.x, b.y - a.y) > 0.03 + 0.7 * span || Math.abs(turn) > 0.2 + 7 * span) return a;
  const k = Math.min(1, Math.max(0, (t - a.t) / span));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, theta: a.theta === null ? null : a.theta + turn * k };
}
