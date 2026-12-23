import { type Pose } from "./diffdrive";
import { type CompiledWorld, type World, compileWorld } from "./world";
import { type RoverParams, DEFAULT_ROVER } from "./rover";
import { type Rng } from "./rng";
import { type RayWorld, clearanceAt, insideSolid, packWorld, rayRange } from "./sensors";

/** Working out where the robot is: dead reckoning, belief over a row of cells, a particle filter, and blending two guesses. */

/** Distance a wheel has rolled for a number of encoder counts, m. */
export function ticksToDistance(ticks: number, params: Pick<RoverParams, "wheelRadius" | "ticksPerRev"> = DEFAULT_ROVER): number {
  return (ticks / params.ticksPerRev) * 2 * Math.PI * params.wheelRadius;
}

/**
 * Dead reckoning: the pose the robot believes it has after its encoders moved on by `dTicksLeft` and `dTicksRight` counts.
 * It trusts the wheels completely, so any slip turns into an error that is never taken back.
 */
export function odometryStep(
  pose: Pose,
  dTicksLeft: number,
  dTicksRight: number,
  params: Pick<RoverParams, "wheelBase" | "wheelRadius" | "ticksPerRev"> = DEFAULT_ROVER,
): Pose {
  const left = ticksToDistance(dTicksLeft, params);
  const right = ticksToDistance(dTicksRight, params);
  const forward = (left + right) / 2;
  const turn = (right - left) / params.wheelBase;
  if (Math.abs(turn) < 1e-9) {
    return { x: pose.x + forward * Math.cos(pose.theta), y: pose.y + forward * Math.sin(pose.theta), theta: pose.theta };
  }
  // The same circular arc as `stepUnicycle`, written in distance and angle rather than speed and time.
  const radius = forward / turn;
  const theta = pose.theta + turn;
  return { x: pose.x + radius * (Math.sin(theta) - Math.sin(pose.theta)), y: pose.y - radius * (Math.cos(theta) - Math.cos(pose.theta)), theta };
}

/** A belief with every one of `n` cells equally likely. */
export function uniformBelief(n: number): number[] {
  const count = Math.max(0, Math.floor(n));
  return new Array<number>(count).fill(count ? 1 / count : 0);
}

/** Scale a belief so it adds up to 1. A belief that is all zeros (or broken) becomes uniform. */
export function normalise(belief: ArrayLike<number>): number[] {
  let sum = 0;
  for (let i = 0; i < belief.length; i++) sum += Math.max(0, belief[i]) || 0;
  const out: number[] = [];
  for (let i = 0; i < belief.length; i++) out.push(sum > 0 && Number.isFinite(sum) ? (Math.max(0, belief[i]) || 0) / sum : 1 / belief.length);
  return out;
}

/**
 * Sensing step of the corridor filter. `map[i]` says whether cell i has a door; `sawDoor` is what the sensor reported.
 * Cells that agree with the reading are multiplied by `pHit`, the others by `pMiss`, and the result is scaled back to add up to 1.
 */
export function senseUpdate(belief: ArrayLike<number>, map: ArrayLike<boolean>, sawDoor: boolean, pHit = 0.6, pMiss = 0.2): number[] {
  const out: number[] = [];
  for (let i = 0; i < belief.length; i++) out.push(belief[i] * (Boolean(map[i]) === sawDoor ? pHit : pMiss));
  return normalise(out);
}

/**
 * Moving step of the corridor filter: the robot tries to move `steps` cells (negative is backwards). It lands exactly with
 * probability `pExact`, one cell too far with `pOvershoot` and one cell short with `pUndershoot`. With `cyclic` the corridor
 * wraps round; without it, the robot stops at the end walls.
 */
export function moveUpdate(belief: ArrayLike<number>, steps: number, pExact = 0.8, pOvershoot = 0.1, pUndershoot = 0.1, cyclic = true): number[] {
  const n = belief.length;
  const move = Math.round(steps);
  const out = new Array<number>(n).fill(0);
  const total = pExact + pOvershoot + pUndershoot;
  if (n === 0) return out;
  if (move === 0 || !(total > 0)) return Array.from(belief);
  const direction = Math.sign(move);
  const outcomes = [
    [move, pExact / total],
    [move + direction, pOvershoot / total],
    [move - direction, pUndershoot / total],
  ];
  for (let i = 0; i < n; i++) {
    if (belief[i] === 0) continue;
    for (const [shift, p] of outcomes) {
      const to = cyclic ? (((i + shift) % n) + n) % n : Math.min(n - 1, Math.max(0, i + shift));
      out[to] += belief[i] * p;
    }
  }
  return out;
}

/** How spread out a belief is, in bits: 0 when one cell is certain, log2(n) when all n cells are equally likely. */
export function entropy(belief: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < belief.length; i++) sum += Math.max(0, belief[i]) || 0;
  if (!(sum > 0)) return 0;
  let h = 0;
  for (let i = 0; i < belief.length; i++) {
    const p = (Math.max(0, belief[i]) || 0) / sum;
    if (p > 0) h -= p * Math.log2(p);
  }
  return h;
}

/** A cloud of guesses at the robot's pose. Particle i is (`x[i]`, `y[i]`, `theta[i]`) with importance `weight[i]`; the weights add up to 1. */
export type Particles = {
  /** Number of particles. */
  n: number;
  /** Positions, m. */
  x: Float32Array;
  y: Float32Array;
  /** Headings, rad, kept in (-π, π]. */
  theta: Float32Array;
  weight: Float32Array;
};

export type ParticleOptions = {
  /** Start the cloud around this pose rather than over the whole room. */
  around?: Pose;
  /** Std-dev of the starting positions around `around`, m. Defaults to 0.1. */
  spread?: number;
  /** Std-dev of the starting headings around `around`, rad. Defaults to 0.2. */
  headingSpread?: number;
  /** Keep particles at least this far from walls and obstacles, m. Defaults to the reference rover's body radius. */
  clearance?: number;
};

const asCompiled = (world: World | CompiledWorld): CompiledWorld => ("segments" in world ? world : compileWorld(world));

const wrap = (angle: number): number => {
  let a = angle;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
};

/** Put one particle at a random pose on the free floor. Stops being picky after a few tries, for a room that is nearly all obstacle. */
function scatter(p: Particles, i: number, cw: CompiledWorld, rw: RayWorld, clearance: number, rng: Rng): void {
  const b = cw.world.bounds;
  let px = 0;
  let py = 0;
  for (let attempt = 0; attempt < 40; attempt++) {
    px = rng.range(b.minX, b.maxX);
    py = rng.range(b.minY, b.maxY);
    if (!insideSolid(rw, px, py) && clearanceAt(rw, px, py) >= clearance) break;
  }
  p.x[i] = px;
  p.y[i] = py;
  p.theta[i] = rng.range(-Math.PI, Math.PI);
}

/**
 * Make `n` particles with equal weights. By default they are spread evenly over the free floor of the world, facing every way:
 * the robot could be anywhere. Pass `around` to start from a rough idea of the pose instead.
 */
export function createParticles(n: number, world: World | CompiledWorld, rng: Rng, options: ParticleOptions = {}): Particles {
  const count = Math.max(1, Math.floor(n));
  const p: Particles = { n: count, x: new Float32Array(count), y: new Float32Array(count), theta: new Float32Array(count), weight: new Float32Array(count) };
  const { around, spread = 0.1, headingSpread = 0.2, clearance = DEFAULT_ROVER.bodyRadius } = options;
  const cw = asCompiled(world);
  const rw = packWorld(cw);
  for (let i = 0; i < count; i++) {
    if (around) {
      p.x[i] = around.x + rng.gauss(spread);
      p.y[i] = around.y + rng.gauss(spread);
      p.theta[i] = wrap(around.theta + rng.gauss(headingSpread));
    } else {
      scatter(p, i, cw, rw, clearance, rng);
    }
    p.weight[i] = 1 / count;
  }
  return p;
}

/** How unsure the motion model is. Errors build up like a random walk: each figure is the std-dev reached after one second. All default to 0. */
export type MotionNoise = {
  /** Forward error after one second of driving, as a fraction of the distance driven in that second (0.1 = 10%). */
  drive?: number;
  /** Turning error after one second of turning, as a fraction of the angle turned in that second. */
  turn?: number;
  /** Position jitter that is always present, m after one second. A little keeps the cloud from collapsing onto one point. */
  position?: number;
  /** Heading jitter that is always present, rad after one second. */
  heading?: number;
};

/**
 * Motion step of the particle filter: move every particle the way the robot was told to move (forward speed v in m/s, turn
 * rate w in rad/s, for dt seconds), each with its own random error. The cloud spreads out. Nothing is allocated.
 */
export function predict(particles: Particles, v: number, w: number, dt: number, noise: MotionNoise, rng: Rng): void {
  const { n, x, y, theta } = particles;
  if (!(dt > 0)) return;
  const root = Math.sqrt(dt);
  const distance = v * dt;
  const angle = w * dt;
  const sigmaDistance = (noise.drive ?? 0) * Math.abs(v) * root;
  const sigmaAngle = Math.hypot((noise.turn ?? 0) * Math.abs(w), noise.heading ?? 0) * root;
  const sigmaPosition = (noise.position ?? 0) * root;
  for (let i = 0; i < n; i++) {
    const d = distance + rng.gauss(sigmaDistance);
    const a = angle + rng.gauss(sigmaAngle);
    const t0 = theta[i];
    const t1 = t0 + a;
    if (Math.abs(a) < 1e-9) {
      x[i] += d * Math.cos(t0);
      y[i] += d * Math.sin(t0);
    } else {
      const radius = d / a;
      x[i] += radius * (Math.sin(t1) - Math.sin(t0));
      y[i] -= radius * (Math.cos(t1) - Math.cos(t0));
    }
    if (sigmaPosition > 0) {
      x[i] += rng.gauss(sigmaPosition);
      y[i] += rng.gauss(sigmaPosition);
    }
    theta[i] = wrap(t1);
  }
}

type Scratch = { x: Float32Array; y: Float32Array; theta: Float32Array; log: Float64Array };
const scratchFor = new WeakMap<Particles, Scratch>();

function scratchOf(p: Particles): Scratch {
  let s = scratchFor.get(p);
  if (!s || s.x.length !== p.n) {
    s = { x: new Float32Array(p.n), y: new Float32Array(p.n), theta: new Float32Array(p.n), log: new Float64Array(p.n) };
    scratchFor.set(p, s);
  }
  return s;
}

/**
 * Sensing step of the particle filter: score every particle by how well the distances it would measure match what the robot
 * did measure. `beamAngles` are relative to the heading (rad); `sigma` (m) is how far off a beam may be and still count as a
 * match. Particles inside an obstacle or outside the walls score zero. If every particle scores zero, the weights become equal.
 * Returns the fit of the cloud to this reading, 0..1: near 1 when it explains the reading well, near 0 when the robot is lost.
 */
export function weigh(particles: Particles, cw: CompiledWorld, measuredRanges: ArrayLike<number>, beamAngles: ArrayLike<number>, maxRange: number, sigma: number): number {
  const { n, x, y, theta, weight } = particles;
  const beams = Math.min(measuredRanges.length, beamAngles.length);
  const rw = packWorld(cw);
  const log = scratchOf(particles).log;
  const scale = 1 / (2 * Math.max(sigma, 1e-6) ** 2);
  let best = -Infinity;
  for (let i = 0; i < n; i++) {
    if (insideSolid(rw, x[i], y[i])) {
      log[i] = -Infinity;
      continue;
    }
    let sum = 0;
    for (let k = 0; k < beams; k++) {
      const error = Math.min(measuredRanges[k], maxRange) - rayRange(rw, x[i], y[i], theta[i] + beamAngles[k], maxRange);
      sum += error * error;
    }
    log[i] = -sum * scale;
    if (log[i] > best) best = log[i];
  }
  // Work relative to the best particle so that many beams cannot shrink every weight to zero.
  let before = 0;
  let after = 0;
  for (let i = 0; i < n; i++) {
    before += weight[i];
    log[i] = best === -Infinity ? 0 : weight[i] * Math.exp(log[i] - best);
    after += log[i];
  }
  if (!(after > 0) || !Number.isFinite(after)) {
    weight.fill(1 / n);
    return 0;
  }
  for (let i = 0; i < n; i++) weight[i] = log[i] / after;
  return beams === 0 || !(before > 0) ? 1 : Math.exp((best + Math.log(after / before)) / beams);
}

/** Number of particles that still carry real weight: n when the weights are equal, near 1 when one particle has it all. Resample when it drops below about n / 2. */
export function effectiveSampleSize(particles: Particles): number {
  const { n, weight } = particles;
  let sum = 0;
  let squares = 0;
  for (let i = 0; i < n; i++) {
    sum += weight[i];
    squares += weight[i] * weight[i];
  }
  return squares > 0 ? (sum * sum) / squares : n;
}

/**
 * Resampling step of the particle filter: draw a new cloud from the old one, picking each particle in proportion to its
 * weight (low-variance resampling), then make the weights equal again. With `inject`, a `fraction` (0..1) of the new cloud
 * is thrown down at random over the free floor instead. Those few strays are what lets the filter find the robot again
 * after it has been picked up and put down somewhere else.
 *
 * Give `picked` (one slot per particle) to learn where the new cloud came from: slot m gets the index of the old
 * particle that new particle m copies, or -1 for a stray.
 */
export function resample(particles: Particles, rng: Rng, inject?: { fraction: number; world: CompiledWorld; clearance?: number }, picked?: Int32Array): void {
  const { n, x, y, theta, weight } = particles;
  const s = scratchOf(particles);
  let total = 0;
  for (let i = 0; i < n; i++) total += weight[i];
  const uniform = !(total > 0) || !Number.isFinite(total);
  const strays = inject ? Math.min(n, Math.max(0, Math.round(inject.fraction * n))) : 0;
  const keep = n - strays;
  if (keep > 0) {
    // One random offset, then evenly spaced picks along the stacked weights.
    const stride = (uniform ? n : total) / keep;
    let pick = rng.next() * stride;
    let i = 0;
    let stacked = uniform ? 1 : weight[0];
    for (let m = 0; m < keep; m++) {
      while (pick > stacked && i < n - 1) {
        i += 1;
        stacked += uniform ? 1 : weight[i];
      }
      s.x[m] = x[i];
      s.y[m] = y[i];
      s.theta[m] = theta[i];
      if (picked) picked[m] = i;
      pick += stride;
    }
  }
  x.set(s.x);
  y.set(s.y);
  theta.set(s.theta);
  if (inject && strays > 0) {
    const rw = packWorld(inject.world);
    for (let m = keep; m < n; m++) {
      scatter(particles, m, inject.world, rw, inject.clearance ?? DEFAULT_ROVER.bodyRadius, rng);
      if (picked) picked[m] = -1;
    }
  }
  weight.fill(1 / n);
}

/**
 * The filter's single best guess: the weighted average pose. Headings are averaged as directions, so 179° and -179° average
 * to 180°, not 0°. `spread` (m) is the typical distance of a particle from that average: small means the filter is confident.
 */
export function estimate(particles: Particles): Pose & { spread: number } {
  const { n, x, y, theta, weight } = particles;
  let total = 0;
  for (let i = 0; i < n; i++) total += weight[i];
  const uniform = !(total > 0) || !Number.isFinite(total);
  const sum = uniform ? n : total;
  let mx = 0;
  let my = 0;
  let c = 0;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const w = uniform ? 1 : weight[i];
    mx += w * x[i];
    my += w * y[i];
    c += w * Math.cos(theta[i]);
    s += w * Math.sin(theta[i]);
  }
  mx /= sum;
  my /= sum;
  let variance = 0;
  for (let i = 0; i < n; i++) variance += (uniform ? 1 : weight[i]) * ((x[i] - mx) * (x[i] - mx) + (y[i] - my) * (y[i] - my));
  return { x: mx, y: my, theta: Math.atan2(s, c), spread: Math.sqrt(variance / sum) };
}

/** A guess with its uncertainty: a bell curve centred on `mean`. `variance` is the std-dev squared; 0 means certain. */
export type Gaussian = { mean: number; variance: number };

/** Height of a bell curve at `x`, for drawing it. */
export function gaussianPdf(x: number, mean: number, variance: number): number {
  if (!(variance > 0)) return x === mean ? Infinity : 0;
  return Math.exp(-((x - mean) * (x - mean)) / (2 * variance)) / Math.sqrt(2 * Math.PI * variance);
}

/**
 * Combine two independent guesses about the same number. The result sits between them, closer to the sharper one, and is
 * sharper than either. A guess with zero variance is taken as certain; if both are, the result is their midpoint.
 */
export function fuseGaussians(a: Gaussian, b: Gaussian): Gaussian {
  const va = Math.max(0, a.variance);
  const vb = Math.max(0, b.variance);
  if (va === 0 && vb === 0) return { mean: (a.mean + b.mean) / 2, variance: 0 };
  if (va === Infinity && vb === Infinity) return { mean: (a.mean + b.mean) / 2, variance: Infinity };
  if (va === Infinity) return { mean: b.mean, variance: vb };
  if (vb === Infinity) return { mean: a.mean, variance: va };
  const gain = va / (va + vb);
  return { mean: a.mean + gain * (b.mean - a.mean), variance: (1 - gain) * va };
}

/** Kalman filter, moving step: shift the estimate by `motion` and add the motion's variance. Moving always makes the estimate less sure. */
export function kalmanPredict(state: Gaussian, motion: number, motionVariance: number): Gaussian {
  return { mean: state.mean + motion, variance: Math.max(0, state.variance) + Math.max(0, motionVariance) };
}

/**
 * Kalman filter, measuring step: blend the estimate with a measurement of the same quantity. `gain` (0..1) is how far the
 * estimate moved toward the measurement: near 1 when the sensor is trusted more than the estimate.
 */
export function kalmanUpdate(state: Gaussian, measurement: number, measurementVariance: number): Gaussian & { gain: number } {
  const p = Math.max(0, state.variance);
  const r = Math.max(0, measurementVariance);
  const fused = fuseGaussians(state, { mean: measurement, variance: r });
  const gain = p === r ? 0.5 : p === Infinity ? 1 : r === Infinity ? 0 : p / (p + r);
  return { mean: fused.mean, variance: fused.variance, gain };
}
