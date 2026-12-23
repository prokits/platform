import { angleDiff, clamp } from "@/lib/math/vec";

/** Signal clean-up for noisy sensors. Every filter works on plain numbers; time is in seconds, angles in radians. */

/** Average of a list (0 for an empty list). */
export function mean(values: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return values.length ? sum / values.length : 0;
}

/** Middle value of a list once sorted, or the average of the two middle values when the count is even (0 for an empty list). */
export function median(values: ArrayLike<number>): number {
  const n = values.length;
  if (n === 0) return 0;
  const sorted = Float64Array.from(values).sort();
  const mid = n >> 1;
  return n % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Standard deviation of a list: the typical distance of a value from the mean (divides by the count; 0 for an empty list). */
export function stdDev(values: ArrayLike<number>): number {
  const n = values.length;
  if (n === 0) return 0;
  const m = mean(values);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += (values[i] - m) * (values[i] - m);
  return Math.sqrt(sum / n);
}

/** Moving average of a whole list: entry i is the mean of the last `window` values up to and including i (fewer at the start). */
export function movingAverage(values: ArrayLike<number>, window: number): number[] {
  const filter = new MovingAverage(window);
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) out.push(filter.push(values[i]));
  return out;
}

/** Moving median of a whole list: entry i is the median of the last `window` values up to and including i (fewer at the start). */
export function movingMedian(values: ArrayLike<number>, window: number): number[] {
  const filter = new MovingMedian(window);
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) out.push(filter.push(values[i]));
  return out;
}

/** The last `size` samples of a stream, in a ring so that adding one never allocates. */
class SampleWindow {
  private ring: Float64Array;
  private head = 0;
  count = 0;

  constructor(size: number) {
    this.ring = new Float64Array(Math.max(1, Math.floor(size) || 1));
  }

  get size(): number {
    return this.ring.length;
  }

  push(x: number): void {
    this.ring[this.head] = x;
    this.head = (this.head + 1) % this.ring.length;
    if (this.count < this.ring.length) this.count += 1;
  }

  /** The i-th newest sample: 0 is the latest. */
  recent(i: number): number {
    return this.ring[(this.head - 1 - i + 2 * this.ring.length) % this.ring.length];
  }

  /** Change the size, keeping the newest samples. */
  resize(size: number): void {
    const next = new SampleWindow(size);
    const keep = Math.min(this.count, next.size);
    for (let i = keep - 1; i >= 0; i--) next.push(this.recent(i));
    this.ring = next.ring;
    this.head = next.head;
    this.count = next.count;
  }

  clear(): void {
    this.head = 0;
    this.count = 0;
  }
}

/** Running average of the last `window` samples. `push(x)` adds a sample and returns the new average; `value` holds it (0 before any sample). */
export class MovingAverage {
  value = 0;
  private samples: SampleWindow;

  constructor(window: number) {
    this.samples = new SampleWindow(window);
  }

  /** Number of samples averaged once the window is full. Assign to it to resize; the newest samples are kept. */
  get window(): number {
    return this.samples.size;
  }

  set window(size: number) {
    if (Math.max(1, Math.floor(size) || 1) === this.samples.size) return;
    this.samples.resize(size);
    this.value = this.compute();
  }

  /** Number of samples currently in the window. */
  get count(): number {
    return this.samples.count;
  }

  push(x: number): number {
    this.samples.push(x);
    this.value = this.compute();
    return this.value;
  }

  reset(): void {
    this.samples.clear();
    this.value = 0;
  }

  // Summed afresh each time: windows are short, and a running sum would slowly collect rounding error.
  private compute(): number {
    const n = this.samples.count;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += this.samples.recent(i);
    return n ? sum / n : 0;
  }
}

/** Running median of the last `window` samples. `push(x)` adds a sample and returns the new median; `value` holds it (0 before any sample). */
export class MovingMedian {
  value = 0;
  private samples: SampleWindow;
  private scratch: Float64Array;

  constructor(window: number) {
    this.samples = new SampleWindow(window);
    this.scratch = new Float64Array(this.samples.size);
  }

  /** Number of samples considered once the window is full. Assign to it to resize; the newest samples are kept. */
  get window(): number {
    return this.samples.size;
  }

  set window(size: number) {
    if (Math.max(1, Math.floor(size) || 1) === this.samples.size) return;
    this.samples.resize(size);
    this.scratch = new Float64Array(this.samples.size);
    this.value = this.compute();
  }

  /** Number of samples currently in the window. */
  get count(): number {
    return this.samples.count;
  }

  push(x: number): number {
    this.samples.push(x);
    this.value = this.compute();
    return this.value;
  }

  reset(): void {
    this.samples.clear();
    this.value = 0;
  }

  private compute(): number {
    const n = this.samples.count;
    if (n === 0) return 0;
    const sorted = this.scratch.subarray(0, n);
    for (let i = 0; i < n; i++) sorted[i] = this.samples.recent(i);
    sorted.sort();
    const mid = n >> 1;
    return n % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }
}

/** One step of exponential smoothing: move `previous` a fraction `alpha` (0..1) of the way toward `sample`. */
export function expSmooth(previous: number, sample: number, alpha: number): number {
  return previous + clamp(alpha, 0, 1) * (sample - previous);
}

/** The `alpha` that gives exponential smoothing a time constant of `tau` seconds when samples arrive every `dt` seconds. */
export function smoothingAlpha(tau: number, dt: number): number {
  return tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
}

/** Exponential smoothing of a whole list. The output starts at the first value. */
export function exponentialSmoothing(values: ArrayLike<number>, alpha: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) out.push(i === 0 ? values[0] : expSmooth(out[i - 1], values[i], alpha));
  return out;
}

/** Running exponential smoother. `alpha` near 0 is smooth and slow, near 1 is quick and noisy. The first sample sets `value` outright. */
export class ExpSmoother {
  alpha: number;
  value = 0;
  private primed = false;

  constructor(alpha: number) {
    this.alpha = alpha;
  }

  push(x: number): number {
    this.value = this.primed ? expSmooth(this.value, x, this.alpha) : x;
    this.primed = true;
    return this.value;
  }

  reset(): void {
    this.value = 0;
    this.primed = false;
  }
}

/** A switch with two thresholds: on at or above `high`, off at or below `low`, and in between it keeps its last state. */
export class Hysteresis {
  low: number;
  high: number;
  state: boolean;
  /** Number of times the state has changed. */
  flips = 0;

  constructor(low: number, high: number, initial = false) {
    this.low = low;
    this.high = high;
    this.state = initial;
  }

  update(x: number): boolean {
    const low = Math.min(this.low, this.high);
    const high = Math.max(this.low, this.high);
    const next = x >= high ? true : x <= low ? false : this.state;
    if (next !== this.state) this.flips += 1;
    this.state = next;
    return next;
  }

  reset(state = false): void {
    this.state = state;
    this.flips = 0;
  }
}

/** Move from `previous` toward `target` without changing faster than `maxRate` units per second. */
export function rateLimit(previous: number, target: number, maxRate: number, dt: number): number {
  const most = Math.abs(maxRate) * Math.max(0, dt);
  return previous + clamp(target - previous, -most, most);
}

/** Running rate limiter: `step(target, dt)` follows the target but never changes faster than `maxRate` units per second. */
export class RateLimiter {
  maxRate: number;
  value: number;

  constructor(maxRate: number, initial = 0) {
    this.maxRate = maxRate;
    this.value = initial;
  }

  step(target: number, dt: number): number {
    this.value = rateLimit(this.value, target, this.maxRate, dt);
    return this.value;
  }

  reset(value = 0): void {
    this.value = value;
  }
}

/**
 * One complementary-filter step: add up the gyro rate (rad/s) for dt seconds, then pull the result a fraction (1 - alpha)
 * of the way to the absolute angle (rad). `alpha` near 1 trusts the gyro, near 0 trusts the absolute sensor.
 */
export function complementary(angle: number, gyroRate: number, absoluteAngle: number, alpha: number, dt: number): number {
  const predicted = angle + gyroRate * dt;
  return predicted + (1 - clamp(alpha, 0, 1)) * angleDiff(absoluteAngle, predicted);
}

/**
 * Blends a smooth but drifting gyro rate with a jittery but honest absolute angle (an accelerometer tilt or a compass heading).
 * `tau` is the crossover time in seconds: changes quicker than tau come from the gyro, slower ones from the absolute sensor.
 */
export class ComplementaryFilter {
  tau: number;
  /** Current estimate, rad. It is not wrapped: it keeps counting past ±π, so a plot of it has no jumps. Use `wrapAngle` for a heading. */
  angle: number;
  private primed: boolean;

  constructor(tau = 0.5, initial?: number) {
    this.tau = tau;
    this.angle = initial ?? 0;
    this.primed = initial !== undefined;
  }

  /** Feed one gyro rate (rad/s) and one absolute angle (rad). The first call starts from the absolute angle. */
  update(gyroRate: number, absoluteAngle: number, dt: number): number {
    if (!this.primed) {
      this.angle = absoluteAngle;
      this.primed = true;
      return this.angle;
    }
    const alpha = !Number.isFinite(this.tau) ? 1 : this.tau <= 0 ? 0 : this.tau / (this.tau + dt);
    this.angle = complementary(this.angle, gyroRate, absoluteAngle, alpha, dt);
    return this.angle;
  }

  reset(angle?: number): void {
    this.angle = angle ?? 0;
    this.primed = angle !== undefined;
  }
}

/**
 * A fixed time delay: `step(value, dt)` returns what the input was `seconds` ago, interpolated between samples.
 * Until that much time has passed it returns `initial`, or the first value it was given.
 */
export class Delay {
  /** Length of the delay, s. May be changed while running. */
  seconds: number;
  private initial: number | undefined;
  private times: number[] = [];
  private values: number[] = [];
  private time = 0;

  constructor(seconds: number, initial?: number) {
    this.seconds = seconds;
    this.initial = initial;
    this.reset();
  }

  /** Feed the current input and the time since the last call (s); get the delayed output. */
  step(value: number, dt: number): number {
    this.time += Math.max(0, dt);
    this.times.push(this.time);
    this.values.push(value);
    if (!(this.seconds > 0)) {
      this.times.splice(0, this.times.length - 1);
      this.values.splice(0, this.values.length - 1);
      return value;
    }
    const target = this.time - this.seconds;
    // Keep exactly one sample at or before the target time; everything older is no longer needed.
    while (this.times.length > 1 && this.times[1] <= target) {
      this.times.shift();
      this.values.shift();
    }
    if (this.times[0] >= target || this.times.length < 2) return this.values[0];
    const span = this.times[1] - this.times[0];
    if (span < 1e-12) return this.values[1];
    return this.values[0] + ((target - this.times[0]) / span) * (this.values[1] - this.values[0]);
  }

  reset(): void {
    this.time = 0;
    this.times = this.initial === undefined ? [] : [0];
    this.values = this.initial === undefined ? [] : [this.initial];
  }
}

/** Counts of values sorted into equal-width bins, ready to draw as bars. */
export type Histogram = {
  /** Number of values in each bin. */
  counts: number[];
  /** Bin boundaries, from `min` to `max`: one more entry than `counts`. */
  edges: number[];
  /** Width of one bin, in the units of the values. */
  binWidth: number;
  /** Number of values counted, including those outside the range. */
  total: number;
  /** Number of values below `min` and above `max`. */
  below: number;
  above: number;
  /** Largest single count, for scaling the bars. */
  peak: number;
};

/** Sort values into `bins` equal slices of [min, max]. A value equal to `max` lands in the last bin; NaN is skipped. */
export function histogram(values: ArrayLike<number>, min: number, max: number, bins: number): Histogram {
  const n = Math.max(1, Math.floor(bins) || 1);
  const width = max > min ? (max - min) / n : 0;
  const counts = new Array<number>(n).fill(0);
  const edges: number[] = [];
  for (let i = 0; i <= n; i++) edges.push(min + i * width);
  let total = 0;
  let below = 0;
  let above = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (Number.isNaN(v)) continue;
    total += 1;
    if (v < min) below += 1;
    else if (v > max) above += 1;
    else counts[width > 0 ? Math.min(n - 1, Math.floor((v - min) / width)) : 0] += 1;
  }
  let peak = 0;
  for (const c of counts) if (c > peak) peak = c;
  return { counts, edges, binWidth: width, total, below, above, peak };
}
