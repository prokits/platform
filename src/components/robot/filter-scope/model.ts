/**
 * The filter scope's model: a distance sensor's readings over time, and what a filter makes of them.
 * No React in here, so the numbers can be tested by themselves (scripts/test-filter-scope.mjs).
 */
import { exponentialSmoothing, mean, movingAverage, movingMedian, stdDev } from "@/lib/sim/filters";
import { type Rng, createRng } from "@/lib/sim/rng";

/** "still": parked facing a wall. "step": a box slides in front of the sensor and out again. "approach": driving at a wall. */
export type Signal = "still" | "step" | "approach";
export type FilterName = "none" | "average" | "median" | "exponential";

/** How much time the scope shows, s. */
export const SCOPE_SECONDS = 6;
/** The spread readouts look this far back, s. */
export const STATS_SECONDS = 2;
/** The bar chart counts at most this many readings, the latest ones: a few minutes' worth. */
export const COLLECT_MOST = 3000;
/** The sensor's longest reading, m. */
export const RANGE_MAX = 2;
/** A false short reading lands somewhere in here, m. */
export const GLITCH: [number, number] = [0.03, 0.3];
/** The box: when it first slides in, how long it stays, and how often it comes back, s. Its face is at half the wall's distance. */
export const BOX = { firstIn: 2, stay: 3, period: 6 };
/** The drive at the wall: where it starts and stops, m, and how fast, m/s. */
export const APPROACH = { from: 1.5, stop: 0.3, speed: 0.25, tail: 1.5 };

export type Reading = {
  /** When it was taken, s. */
  t: number;
  /** What the sensor said, m. */
  raw: number;
  /** The real distance at that moment, m. */
  truth: number;
  /** True for a false short reading. */
  glitch: boolean;
};

export type ScopeSettings = {
  signal: Signal;
  /** The wall's distance, m (where "approach" does not set its own). */
  distance: number;
  /** Readings a second. */
  rate: number;
  /** Spread of the wobble, m. */
  noise: number;
  /** Fraction of readings that are false short ones. */
  outliers: number;
  seed: number;
};

/** A change in the true distance: when, and from what to what. */
export type Jump = { at: number; from: number; to: number };

/** The sensor and the thing it looks at. Time only moves in `advance`. */
export class Scope {
  readonly signal: Signal;
  readonly distance: number;
  rate: number;
  noise: number;
  outliers: number;
  time = 0;
  /** The readings still on the scope, oldest first, with a little more before them so a filter has something to start from. */
  readings: Reading[] = [];
  /** The readings since the bar chart was last cleared, m: the latest COLLECT_MOST of them. */
  collected: number[] = [];
  /** Readings taken since the start or the last restart. */
  count = 0;
  private seed: number;
  private rng: Rng;
  private due = 0;

  constructor(settings: ScopeSettings) {
    this.signal = settings.signal;
    this.distance = settings.distance;
    this.rate = settings.rate;
    this.noise = settings.noise;
    this.outliers = settings.outliers;
    this.seed = settings.seed;
    this.rng = createRng(settings.seed);
  }

  /** The real distance at time t, m. */
  truthAt(t: number): number {
    if (this.signal === "still") return this.distance;
    if (this.signal === "approach") return Math.max(APPROACH.stop, APPROACH.from - APPROACH.speed * t);
    return this.boxIn(t) ? this.distance / 2 : this.distance;
  }

  /** Whether the box is in front of the sensor at time t. */
  boxIn(t: number): boolean {
    if (this.signal !== "step" || t < BOX.firstIn - 1e-9) return false;
    return (t - BOX.firstIn + 1e-9) % BOX.period < BOX.stay;
  }

  /** The last time the real distance jumped at or before t, or null when it has not yet. */
  lastJump(t: number): Jump | null {
    if (this.signal !== "step" || t < BOX.firstIn - 1e-9) return null;
    const since = t - BOX.firstIn + 1e-9;
    const cycle = Math.floor(since / BOX.period);
    const near = this.distance / 2;
    const inAt = BOX.firstIn + cycle * BOX.period;
    return since - cycle * BOX.period < BOX.stay ? { at: inAt, from: this.distance, to: near } : { at: inAt + BOX.stay, from: near, to: this.distance };
  }

  /** When the real distance next jumps after t, s. Infinity when it never will. */
  nextJumpAt(t: number): number {
    if (this.signal !== "step") return Infinity;
    if (t < BOX.firstIn - 1e-9) return BOX.firstIn;
    const since = t - BOX.firstIn + 1e-9;
    const inAt = BOX.firstIn + Math.floor(since / BOX.period) * BOX.period;
    return since % BOX.period < BOX.stay ? inAt + BOX.stay : inAt + BOX.period;
  }

  /** True once a drive at the wall has stopped and sat there a moment. The other signals never end. */
  get ended(): boolean {
    return this.signal === "approach" && this.time >= (APPROACH.from - APPROACH.stop) / APPROACH.speed + APPROACH.tail;
  }

  /** Let `dt` seconds pass, taking the readings that fall due. Returns how many were taken. */
  advance(dt: number): number {
    if (this.ended) return 0;
    this.time += dt;
    let taken = 0;
    // A small allowance, so a reading due at exactly this moment is not left for the next frame by rounding.
    while (this.due <= this.time + 1e-9) {
      this.take(this.due);
      // Rounded, so that twenty steps of a twentieth land on the whole second and not a hair before it.
      this.due = Math.round((this.due + 1 / this.rate) * 1e9) / 1e9;
      taken += 1;
    }
    if (taken > 0) {
      const keep = this.time - SCOPE_SECONDS - 3;
      let drop = 0;
      while (drop < this.readings.length && this.readings[drop].t < keep) drop += 1;
      if (drop > 0) this.readings.splice(0, drop);
    }
    return taken;
  }

  private take(t: number): void {
    const truth = this.truthAt(t);
    // The same three draws for every reading, whatever the settings: moving a slider scales the wobble that was
    // coming anyway, and does not deal a new hand.
    const wobble = this.rng.gauss(1);
    const chance = this.rng.next();
    const where = this.rng.range(GLITCH[0], GLITCH[1]);
    const glitch = chance < this.outliers;
    const raw = glitch ? where : Math.min(RANGE_MAX, Math.max(0, truth + wobble * this.noise));
    this.readings.push({ t, raw, truth, glitch });
    this.collected.push(raw);
    if (this.collected.length > COLLECT_MOST) this.collected.splice(0, this.collected.length - COLLECT_MOST);
    this.count += 1;
  }

  /** Change how often the sensor reads. The next reading comes no later than one new period from now. */
  setRate(rate: number): void {
    this.rate = rate;
    this.due = Math.min(this.due, Math.round((this.time + 1 / rate) * 1e9) / 1e9);
  }

  /** Change the wobble and the share of false readings. */
  setNoise(noise: number, outliers = this.outliers): void {
    this.noise = noise;
    this.outliers = outliers;
  }

  /** Empty the bar chart, to start counting again. */
  clearCollected(): void {
    this.collected.length = 0;
  }

  /** Back to time zero with the same run of chance, or with another seed. */
  restart(seed = this.seed): void {
    this.seed = seed;
    this.rng = createRng(seed);
    this.time = 0;
    this.due = 0;
    this.count = 0;
    this.readings.length = 0;
    this.collected.length = 0;
  }
}

/** The smoothing factor that makes exponential smoothing about as slow as an average of `window` readings. */
export const alphaFor = (window: number): number => 2 / (Math.max(1, window) + 1);

/** What a filter makes of a run of readings: one value out for each reading in. */
export function applyFilter(raws: ArrayLike<number>, filter: FilterName, window: number): number[] {
  const n = Math.max(1, Math.round(window));
  if (filter === "average") return movingAverage(raws, n);
  if (filter === "median") return movingMedian(raws, n);
  if (filter === "exponential") return exponentialSmoothing(raws, alphaFor(n));
  return Array.from(raws);
}

/** Mean and spread of the values whose reading was taken at or after `since`. Null with fewer than two. */
export function statsSince(readings: Reading[], values: ArrayLike<number>, since: number): { mean: number; spread: number; count: number } | null {
  const recent: number[] = [];
  for (let i = 0; i < readings.length; i++) if (readings[i].t >= since) recent.push(values[i]);
  return recent.length < 2 ? null : { mean: mean(recent), spread: stdDev(recent), count: recent.length };
}

export type Lag = {
  jump: Jump;
  /** When the first reading saw the new distance, s. */
  seenAt: number;
  /** When the filtered signal got half way to the new distance, s. Null while it has not. */
  crossedAt: number | null;
  /** crossedAt − seenAt: how far behind the readings the filtered signal runs, s. */
  seconds: number | null;
};

/**
 * How far behind the readings a filtered signal runs after a jump in the real distance: the time from the first
 * reading that saw the jump to the filtered value getting half way. An unfiltered signal lags by nothing;
 * a window of N readings by about (N − 1) ÷ 2 of them.
 */
export function lagAfter(readings: Reading[], filtered: ArrayLike<number>, jump: Jump | null): Lag | null {
  if (!jump) return null;
  const half = (jump.from + jump.to) / 2;
  const down = jump.to < jump.from;
  let seenAt: number | null = null;
  for (let i = 0; i < readings.length; i++) {
    const r = readings[i];
    if (r.t < jump.at - 1e-9) continue;
    if (seenAt === null) seenAt = r.t;
    if (down ? filtered[i] <= half : filtered[i] >= half) return { jump, seenAt, crossedAt: r.t, seconds: r.t - seenAt };
  }
  return seenAt === null ? null : { jump, seenAt, crossedAt: null, seconds: null };
}

/** The lag a window of N readings should give at a rate, s: (N − 1) ÷ 2 readings. */
export const expectedLag = (window: number, rate: number): number => (Math.max(1, window) - 1) / 2 / rate;

/**
 * Which filters the learner has really tried: each needs a few seconds on the scope with a wide enough window,
 * and on a signal that jumps, a jump seen through it.
 */
export class Tried {
  private seconds = new Map<FilterName, number>();
  private jumps = new Map<FilterName, number>();
  private lastJumpAt: number | null = null;

  /** `dt` seconds have passed with this filter on the scope. `jumpAt` is the time of the latest jump, if the signal has them. */
  note(filter: FilterName, window: number, least: number, dt: number, jumpAt: number | null): void {
    if (jumpAt !== this.lastJumpAt) {
      // Count a jump for the filter that was on when it happened, not for one switched on long after.
      if (jumpAt !== null && this.lastJumpAt !== undefined && window >= least) this.jumps.set(filter, (this.jumps.get(filter) ?? 0) + 1);
      this.lastJumpAt = jumpAt;
    }
    if (window >= least) this.seconds.set(filter, (this.seconds.get(filter) ?? 0) + dt);
  }

  has(filter: FilterName, needsJump: boolean): boolean {
    return (this.seconds.get(filter) ?? 0) >= TRY_SECONDS && (!needsJump || (this.jumps.get(filter) ?? 0) >= 1);
  }

  reset(): void {
    this.seconds.clear();
    this.jumps.clear();
    this.lastJumpAt = null;
  }
}

/** A light changing this often or more is given as a rate; less often, as a count over the last minute. */
export const LIGHT_RATE_WINDOW = 3;
export const LIGHT_COUNT_WINDOW = 60;
/** Each way of setting the thresholds has to be watched this long before it counts as tried, s. */
export const THRESHOLD_TRY_SECONDS = 5;

/**
 * A warning light that watches a signal against a threshold: on while the signal is under it. With a gap, there
 * are two thresholds half the gap either side: the light comes on under the lower one and goes off again only
 * over the upper one, and in between it stays as it was.
 */
export class ThresholdLight {
  on = false;
  /** What the light showed at each reading still on the scope, oldest first. */
  marks: { t: number; on: boolean }[] = [];
  /** Seconds watched with one threshold and with two. */
  single = 0;
  double = 0;
  private changes: number[] = [];
  private seen = -Infinity;
  private started = false;
  /** Changes are counted from here on: the start, or the last time the thresholds were moved. */
  private since = 0;

  /** The thresholds have just been moved: what the light did before says nothing about how it does now. */
  settle(now: number): void {
    this.changes.length = 0;
    this.since = now;
  }

  /** Show the light the readings it has not seen yet. `values` are what it watches: one for each reading. */
  feed(readings: Reading[], values: ArrayLike<number>, threshold: number, gap: number): void {
    const low = threshold - gap / 2;
    const high = threshold + gap / 2;
    for (let i = 0; i < readings.length; i++) {
      const t = readings[i].t;
      if (t <= this.seen) continue;
      const value = values[i];
      let next = this.on;
      if (!this.started) next = value < threshold;
      else if (value < low) next = true;
      else if (value > high) next = false;
      if (this.started && next !== this.on) this.changes.push(t);
      this.started = true;
      this.on = next;
      this.seen = t;
      this.marks.push({ t, on: next });
    }
    const keep = this.seen - SCOPE_SECONDS - 3;
    let drop = 0;
    while (drop < this.marks.length && this.marks[drop].t < keep) drop += 1;
    if (drop > 0) this.marks.splice(0, drop);
    let old = 0;
    while (old < this.changes.length && this.changes[old] < this.seen - LIGHT_COUNT_WINDOW) old += 1;
    if (old > 0) this.changes.splice(0, old);
  }

  /** `dt` seconds have passed with one threshold, or with two. */
  note(dt: number, two: boolean): void {
    if (two) this.double += dt;
    else this.single += dt;
  }

  /** How many times the light has changed since `since`. */
  changesSince(since: number): number {
    let count = 0;
    for (let i = this.changes.length - 1; i >= 0 && this.changes[i] > since; i--) count += 1;
    return count;
  }

  /** How often the light changes, in words: a rate while it flickers, a count over the last minute once it is calm. */
  describe(now: number): { value: string; unit: string } {
    const watched = now - this.since;
    const recent = this.changesSince(now - LIGHT_RATE_WINDOW);
    const span = Math.min(LIGHT_RATE_WINDOW, watched);
    if (span >= 1 && recent / span >= 1) return { value: (recent / span).toFixed(1), unit: "a second" };
    const long = Math.min(LIGHT_COUNT_WINDOW, Math.max(1, Math.floor(watched)));
    return { value: String(this.changesSince(now - long)), unit: `in the last ${long} s` };
  }

  get tried(): boolean {
    return this.single >= THRESHOLD_TRY_SECONDS && this.double >= THRESHOLD_TRY_SECONDS;
  }

  reset(): void {
    this.on = false;
    this.marks.length = 0;
    this.changes.length = 0;
    this.seen = -Infinity;
    this.started = false;
    this.since = 0;
    this.single = 0;
    this.double = 0;
  }
}

/** The speed a proportional controller would ask for from each reading, m/s: the gain times how far the reading is from the truth. */
export function commandFrom(readings: Reading[], gain: number): number[] {
  return readings.map((r) => gain * (r.raw - r.truth));
}

/** How long a filter has to be on the scope before it counts as tried, s. */
export const TRY_SECONDS = 2;

/** The window sizes a slider offers between two ends: odd ones only when both ends are odd, so a median always has a middle. */
export function windowStep(range: [number, number]): number {
  return range[0] % 2 === 1 && range[1] % 2 === 1 ? 2 : 1;
}

/** What the scope's distance axis covers for a signal, m, and the gap between its gridlines. */
export function axisFor(signal: Signal, distance: number, wide: boolean): { y: [number, number]; step: number; decimals: number } {
  const tidy = (value: number) => Math.round(value * 1e6) / 1e6;
  if (signal === "approach") return { y: [0, 1.6], step: 0.4, decimals: 1 };
  if (signal === "step" || wide) return { y: [0, tidy(Math.ceil((distance * 1.2) / 0.2 - 1e-9) * 0.2)], step: 0.2, decimals: 1 };
  return { y: [tidy(distance - 0.06), tidy(distance + 0.06)], step: 0.02, decimals: 2 };
}
