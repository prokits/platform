import type { RoverScene } from "@/lib/python/types";
import { type World, Rover } from "@/lib/sim";
import { type Behaviour, createBehaviour } from "@/lib/sim/behaviours";

/**
 * The record behind a DriveRoom's trace: the distance reading and the wheel command, twenty times a second,
 * with the two numbers lesson 5.1 counts from them (seconds spent inside a band, and how often the wheels reverse).
 * No React in here, so a script can run a rule and read the same numbers the widget shows.
 */

/** A strip of the reading under the room. */
export type TraceSpec = {
  signal: "range";
  /** The value to hold, m: drawn as a line across the strip. */
  setpoint?: number;
  /** How far either side of the setpoint still counts as holding it, m: drawn as a green band. */
  band?: number;
  /** A second lane with the wheel command. */
  wheels?: boolean;
  /** Seconds across the strip. Defaults to the run's `duration`, or one round of whatever moves in the room, or 10. */
  window?: number;
  /** The bottom and top of the strip, m. Defaults to 0.3 m either side of the setpoint. */
  span?: [number, number];
};

export type TraceSample = {
  t: number;
  /** The distance reading, m. */
  value: number;
  /** The forward speed the wheels were asked for, m/s (the mean of the two). */
  command: number;
};

/** Samples a second. The same rate the distance readout is refreshed at, and the sonar's own. */
export const TRACE_RATE = 20;
/** Simulation steps between samples, at 100 steps a second. */
const SAMPLE_EVERY = 5;
const SAMPLE_LIMIT = TRACE_RATE * 180;
/** Reversals are counted over this many seconds. */
export const REVERSAL_WINDOW = 3;
/** A command smaller than this is "stopped": it does not count as a direction, m/s. */
const DIRECTION_FLOOR = 0.005;

export class TraceLog {
  samples: TraceSample[] = [];
  /** Seconds the reading has spent inside the band, in total. */
  held = 0;
  private steps = 0;
  private direction = 0;
  private flips: number[] = [];

  /**
   * Call after every simulation step of length `dt`, with the reading as the learner sees it (`DriveWatch.range`).
   * `band` is the stretch that counts as holding: `target` ± `within`.
   */
  observe(rover: Rover, reading: number, dt: number, band?: { target: number; within: number }): void {
    this.steps += 1;
    const command = (rover.cmdLeft + rover.cmdRight) / 2;
    const direction = command > DIRECTION_FLOOR ? 1 : command < -DIRECTION_FLOOR ? -1 : 0;
    if (direction !== 0) {
      if (this.direction !== 0 && direction !== this.direction) {
        this.flips.push(rover.time);
        if (this.flips.length > 400) this.flips.shift();
      }
      this.direction = direction;
    }
    if (band && Math.abs(reading - band.target) <= band.within + 1e-9) this.held += dt;
    if (this.steps % SAMPLE_EVERY === 0) {
      this.samples.push({ t: rover.time, value: reading, command });
      if (this.samples.length > SAMPLE_LIMIT) this.samples.shift();
    }
  }

  /** Times the wheels changed direction per second, over the last `REVERSAL_WINDOW` seconds before `now`. */
  reversals(now: number): number {
    const span = Math.min(REVERSAL_WINDOW, now);
    if (span < 0.5) return 0;
    let count = 0;
    for (let i = this.flips.length - 1; i >= 0 && this.flips[i] > now - span; i--) count += 1;
    return count / span;
  }

  /** The samples from `from` (inclusive) to `to` (exclusive), with time counted from `from`. */
  slice(from: number, to: number): TraceSample[] {
    return this.samples.filter((s) => s.t >= from - 1e-9 && s.t < to - 1e-9).map((s) => ({ ...s, t: s.t - from }));
  }

  /** Seconds of the stretch from `from` to `to` that the reading spent within `within` of `target`. */
  heldBetween(from: number, to: number, target: number, within: number): number {
    let count = 0;
    for (const s of this.samples) if (s.t >= from - 1e-9 && s.t < to - 1e-9 && Math.abs(s.value - target) <= within + 1e-9) count += 1;
    return count / TRACE_RATE;
  }

  /** The lowest and highest reading from `from` to `to`. */
  swing(from: number, to: number): [number, number] {
    let low = Infinity;
    let high = -Infinity;
    for (const s of this.samples) {
      if (s.t < from || s.t > to) continue;
      low = Math.min(low, s.value);
      high = Math.max(high, s.value);
    }
    return [low, high];
  }
}

/** How long one round of the room's looping obstacles takes, s. 0 if nothing in the room moves in a loop. */
export function loopSpan(world: World): number {
  let span = 0;
  for (const o of world.obstacles) {
    const keys = o.motion?.keys;
    if (!o.motion?.loop || !keys || keys.length < 2) continue;
    span = Math.max(span, keys[keys.length - 1][0] - keys[0][0]);
  }
  return span;
}

/** Seconds across a trace strip. */
export function traceWindow(spec: TraceSpec, world: World, duration?: number): number {
  return spec.window ?? duration ?? (loopSpan(world) || 10);
}

/** The bottom and top of a trace strip, m. */
export function traceSpan(spec: TraceSpec, rangeMax: number): [number, number] {
  if (spec.span) return spec.span;
  if (spec.setpoint === undefined) return [0, rangeMax];
  return [Math.max(0, spec.setpoint - 0.3), spec.setpoint + 0.3];
}

export type RuleRun = { log: TraceLog; rover: Rover; touches: number };

/**
 * Run a built-in behaviour in a scene with no screen, and keep its trace: what `<DriveRoom control="auto">`
 * would show after `duration` seconds. The same seed and step as the widget, so the numbers agree.
 */
export function runRule(scene: RoverScene, behaviour: Behaviour, options: { duration: number; loopRate?: number; band?: { target: number; within: number }; dt?: number }): RuleRun {
  const { duration, loopRate = 20, band, dt = 0.01 } = options;
  const rover = new Rover(scene.world, scene.rover, scene.noise);
  const brain = createBehaviour(behaviour, loopRate);
  const log = new TraceLog();
  let reading = rover.range();
  let touches = 0;
  let pressed = false;
  const steps = Math.round(duration / dt);
  for (let i = 1; i <= steps; i++) {
    brain.step(rover, rover.time);
    rover.step(dt);
    if (rover.bumper && !pressed) touches += 1;
    pressed = rover.bumper;
    // The readout's reading is refreshed on the same steps the trace is sampled on.
    if (i % SAMPLE_EVERY === 0) reading = rover.range();
    log.observe(rover, reading, dt, band);
  }
  return { log, rover, touches };
}

/* -------------------------------------------------------------------------- */
/*  A run kept for a later step                                               */
/* -------------------------------------------------------------------------- */

/** One round of the room, kept so a later step can lay it beside another: the learner's hand against a rule. */
export type KeptRun = {
  /** Which round of the room's loop this was, from 0. Round 0 includes the drive up from the start. */
  round: number;
  /** Seconds of the round the reading spent inside the band. */
  held: number;
  /** Time counted from the start of the round. */
  samples: TraceSample[];
};

const kept = new Map<string, KeptRun>();
const STORE = "setpoint:run:";

function storeKey(lesson: string | null, name: string): string {
  return `${lesson ?? "page"}:${name}`;
}

/** Keep a run under a name. It lasts as long as the browser tab, so a reload in the middle of a lesson does not lose it. */
export function keepRun(lesson: string | null, name: string, run: KeptRun): void {
  const key = storeKey(lesson, name);
  kept.set(key, run);
  try {
    // The reading keeps a hundredth of a millimetre: rounded to the millimetre, a sample on the band's edge could
    // fall the other side of it after a reload, and "In the band" would read a tenth of a second differently.
    window.sessionStorage.setItem(STORE + key, JSON.stringify({ ...run, samples: run.samples.map((s) => [Math.round(s.t * 100) / 100, Math.round(s.value * 1e5) / 1e5, Math.round(s.command * 1000) / 1000]) }));
  } catch {
    // Private windows and full stores: the run is still kept for this page.
  }
  for (const listener of listeners) listener();
}

export function keptRun(lesson: string | null, name: string): KeptRun | null {
  const key = storeKey(lesson, name);
  const have = kept.get(key);
  if (have) return have;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORE + key);
    if (!raw) return null;
    const data = JSON.parse(raw) as { round: number; held: number; samples: [number, number, number][] };
    const run: KeptRun = { round: data.round, held: data.held, samples: data.samples.map(([t, value, command]) => ({ t, value, command })) };
    kept.set(key, run);
    return run;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
/** For `useSyncExternalStore`: told whenever a run is kept. */
export function subscribeKeptRuns(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
