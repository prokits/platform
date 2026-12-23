import { clamp } from "@/lib/math/vec";
import { Motor, PAYLOAD, type Pose, Rover, type World, room } from "@/lib/sim";

/**
 * GainSweep's model: three things to control, each run by the same small controller, with no React in it.
 *
 * - "park": the rover drives at a wall and holds 0.30 m from it. Its forward speed is the controller's output.
 * - "heading": the rover drives at a doorway 3 m off with a right wheel that runs 1% fast. Its turn rate is the output.
 * - "lift": a motor winds a platform up to a mark 10 cm above the floor. Its voltage is the output.
 *
 * A run is stepped in fixed steps, so the same gains always give the same trace whatever the frame rate.
 */

export type PlantName = "park" | "heading" | "lift";
export type Law = "on-off" | "pid";
export type Gains = { kp: number; ki: number; kd: number };
export type GainName = keyof Gains;

export type Sample = {
  t: number;
  /** The signal the plot draws: the gap to the wall (m), the heading (degrees), the platform's height (cm). */
  y: number;
  /** A second signal: wheel speed (m/s) when parking, sideways drift (cm) when holding a heading, unused on the lift. */
  aux: number;
  /** Setpoint minus measurement as the controller saw it, in the controller's units. */
  error: number;
  /** The three terms and the command they add up to after its limit, in the command's units. */
  p: number;
  i: number;
  d: number;
  u: number;
  /** The error added up so far (error × seconds). */
  sum: number;
  /** Where the rover is, for the rover plants. */
  pose?: Pose;
};

export type Plant = {
  name: PlantName;
  /** What the plot's signal is called, and its unit. */
  signal: string;
  unit: string;
  setpoint: number;
  start: number;
  /** Seconds a run lasts. */
  duration: number;
  /** Seconds between two passes of the control loop. */
  loop: number;
  /** The command's limit and unit. */
  limit: number;
  commandUnit: string;
  /** The unit of each gain, as the page prints it. */
  gainUnit: Gains extends infer G ? { [K in keyof G]: string } : never;
  /** How close to the setpoint counts as settled, in the signal's unit. */
  band: number;
  /** How many seconds of the run play in one second on the page. */
  rate: number;
};

/** The rover's centre is this far behind its front, m. */
const FRONT = 0.09;
export const PARK = { hold: 0.3, gap: 1.31, wallX: 0.6, startX: -0.8, push: 0.15 };
export const HEADING = { speed: 0.25, doorX: 1.0, doorHalf: 0.25, startX: -2.0, knock: (20 * Math.PI) / 180 };
export const LIFT = { mark: 10, cmPerRad: 2, gain: 2.2, lag: 0.25, supply: 6, packageLoad: 1.5, extraLoad: 0.75 };

export function plantOf(name: PlantName, payload = false): Plant {
  switch (name) {
    case "park":
      return { name, signal: "Gap to the wall", unit: "m", setpoint: PARK.hold, start: PARK.gap, duration: 6, loop: 0.05, limit: payload ? 0.46 : 0.5, commandUnit: "m/s", gainUnit: { kp: "/s", ki: "/s²", kd: "" }, band: 0.02, rate: 1 };
    case "heading":
      return { name, signal: "Heading", unit: "°", setpoint: 0, start: 0, duration: 14, loop: 0.05, limit: 3, commandUnit: "rad/s", gainUnit: { kp: "/s", ki: "/s²", kd: "" }, band: 1, rate: 2 };
    case "lift":
      return { name, signal: "Height", unit: "cm", setpoint: LIFT.mark, start: 0, duration: payload ? 4 : 3, loop: 0.02, limit: LIFT.supply, commandUnit: "V", gainUnit: { kp: "V/cm", ki: "V/cm·s", kd: "V·s/cm" }, band: 0.2, rate: 1 };
  }
}

export function parkWorld(): World {
  return {
    bounds: room(2.4, 1.0),
    obstacles: [{ kind: "rect", x: PARK.wallX + 0.05, y: 0, w: 0.1, h: 1.0, label: "Wall" }],
    goals: [{ id: "dock", x: PARK.wallX - PARK.hold - FRONT, y: 0, r: 0.05 }],
    start: { x: PARK.startX, y: 0, theta: 0 },
  };
}

export function headingWorld(): World {
  return {
    bounds: room(5, 2),
    obstacles: [
      { kind: "wall", a: { x: HEADING.doorX, y: -1.0 }, b: { x: HEADING.doorX, y: -HEADING.doorHalf } },
      { kind: "wall", a: { x: HEADING.doorX, y: HEADING.doorHalf }, b: { x: HEADING.doorX, y: 1.0 } },
    ],
    start: { x: HEADING.startX, y: 0, theta: 0 },
  };
}

const STEP = 0.005;
const DEG = 180 / Math.PI;

export type RunOptions = { law?: Law; payload?: boolean; seed?: number };

/** One run of one plant under one set of gains. Call `advance` with the time that has passed; read `samples`. */
export class Run {
  readonly plant: Plant;
  readonly gains: Gains;
  readonly law: Law;
  readonly payload: boolean;
  readonly samples: Sample[] = [];
  time = 0;
  /** The rover touched something. */
  contact = false;
  /** When the disturbance was applied, s, if it was. */
  pushedAt: number | null = null;
  /** Where the rover crossed the line of the doorway, m to the left of its middle (heading plant). */
  driftAtDoor: number | null = null;
  readonly rover: Rover | null;
  readonly motor: Motor | null;
  private sum = 0;
  private last: number | null = null;
  private due = 0;
  private owed = 0;

  constructor(name: PlantName, gains: Gains, options: RunOptions = {}) {
    this.payload = options.payload ?? false;
    this.plant = plantOf(name, this.payload);
    this.gains = gains;
    this.law = options.law ?? "pid";
    const seed = options.seed ?? 11;
    if (name === "park") {
      this.rover = new Rover(parkWorld(), { rangeRate: 20, ...(this.payload ? PAYLOAD : {}) }, { range: 0.01 }, seed);
      this.motor = null;
    } else if (name === "heading") {
      this.rover = new Rover(headingWorld(), {}, { wheelBias: 0.01 }, seed);
      this.motor = null;
    } else {
      this.rover = null;
      this.motor = new Motor({ gain: LIFT.gain, tau: LIFT.lag, maxInput: LIFT.supply, load: this.payload ? LIFT.packageLoad : 0 });
    }
    this.control();
  }

  get done(): boolean {
    return this.time >= this.plant.duration - 1e-9;
  }

  /** The platform's height, cm (lift plant). */
  get height(): number {
    return this.motor ? this.motor.position * LIFT.cmPerRad : 0;
  }

  /** The disturbance: the rover is shoved toward the wall, knocked 20° round, or more weight lands on the platform. Once a run. */
  push(): void {
    if (this.pushedAt !== null || this.done) return;
    this.pushedAt = this.time;
    if (this.plant.name === "park" && this.rover) this.rover.place({ ...this.rover.pose, x: Math.min(this.rover.pose.x + PARK.push, PARK.wallX - FRONT - 0.02) });
    else if (this.plant.name === "heading" && this.rover) this.rover.place({ ...this.rover.pose, theta: this.rover.pose.theta + HEADING.knock });
    else if (this.motor) this.motor.params = { ...this.motor.params, load: this.motor.params.load + LIFT.extraLoad };
  }

  advance(dt: number): void {
    this.owed += Math.max(0, dt);
    while (this.owed >= STEP - 1e-12 && !this.done) {
      this.owed -= STEP;
      this.physics();
      this.time = Math.round((this.time + STEP) * 1e6) / 1e6;
      if (this.time >= this.due - 1e-9) this.control();
    }
    if (this.done) this.owed = 0;
  }

  /** Run to the end at once. */
  finish(): this {
    while (!this.done) this.advance(1);
    return this;
  }

  private command = 0;

  private physics(): void {
    if (this.rover) {
      const before = this.rover.pose.x;
      if (this.plant.name === "park") this.rover.setTwist(this.command, 0);
      else this.rover.setTwist(HEADING.speed, this.command);
      this.rover.step(STEP);
      if (this.rover.frame().bumper) this.contact = true;
      if (this.plant.name === "heading" && this.driftAtDoor === null && before < HEADING.doorX && this.rover.pose.x >= HEADING.doorX) this.driftAtDoor = this.rover.pose.y;
    } else if (this.motor) {
      this.motor.step(this.command, STEP);
      // The platform rests on the floor: it cannot be wound down through it.
      if (this.motor.position < 0) {
        this.motor.position = 0;
        this.motor.velocity = Math.max(0, this.motor.velocity);
      }
    }
  }

  /** One pass of the loop: read, decide, command, and note it all down. */
  private control(): void {
    const { plant, gains } = this;
    const dt = plant.loop;
    this.due = Math.round((this.time + dt) * 1e6) / 1e6;
    let error: number;
    let y: number;
    let aux = 0;
    if (plant.name === "park" && this.rover) {
      error = this.rover.range() - PARK.hold;
      y = PARK.wallX - FRONT - this.rover.pose.x;
      aux = (this.rover.left + this.rover.right) / 2;
    } else if (plant.name === "heading" && this.rover) {
      error = -this.rover.heading();
      y = this.rover.heading() * DEG;
      aux = this.rover.pose.y * 100;
    } else {
      error = LIFT.mark - this.height;
      y = this.height;
    }
    const rate = this.last === null ? 0 : (error - this.last) / dt;
    this.last = error;
    let p: number;
    let i = 0;
    let d = 0;
    let u: number;
    if (this.law === "on-off") {
      p = error > 0 ? plant.limit : error < 0 ? -plant.limit : 0;
      u = p;
    } else {
      p = gains.kp * error;
      d = gains.kd * rate;
      const raw = p + gains.ki * this.sum + d;
      // The sum only grows while the command has room to act on it.
      if (Math.abs(raw) < plant.limit) this.sum += error * dt;
      i = gains.ki * this.sum;
      u = clamp(p + i + d, -plant.limit, plant.limit);
    }
    this.command = u;
    this.samples.push({ t: this.time, y, aux, error, p, i, d, u, sum: this.sum, pose: this.rover ? { ...this.rover.pose } : undefined });
  }
}

export type Metrics = {
  /** How far past the setpoint the signal went, in its own unit, and as a share of the step. */
  overshoot: number;
  overshootPercent: number;
  /** The highest (lift) or lowest (park) value reached. */
  peak: number;
  /** After this the signal stays within the band, s. Null when it never settles. */
  settle: number | null;
  /** Setpoint minus where it ended, averaged over the last 0.3 s. */
  error: number;
  /** Spread of the wheel speed over the last 2 s, m/s (park). */
  shake: number;
  /** Largest sideways drift, cm, and the drift at the doorway, cm (heading). */
  drift: number;
  driftAtDoor: number | null;
  contact: boolean;
  /** Still swinging through the setpoint in the last third of the run. */
  oscillating: boolean;
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const spread = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

export function measure(run: Run, band = run.plant.band): Metrics {
  const { plant, samples } = run;
  const end = samples.length ? samples[samples.length - 1].t : 0;
  const step = plant.setpoint - plant.start;
  const ys = samples.map((s) => s.y);
  // "Past the setpoint" is above it when the signal climbs to it and below it when the signal comes down to it.
  const past = step >= 0 ? Math.max(...ys, plant.setpoint) - plant.setpoint : plant.setpoint - Math.min(...ys, plant.setpoint);
  const peak = step >= 0 ? Math.max(...ys) : Math.min(...ys);
  let lastOutside = -1;
  samples.forEach((s, k) => {
    if (Math.abs(s.y - plant.setpoint) > band) lastOutside = k;
  });
  const settle = lastOutside === samples.length - 1 ? null : lastOutside < 0 ? 0 : samples[lastOutside + 1].t;
  const tail = samples.filter((s) => s.t >= end - 0.3);
  const lastThird = samples.filter((s) => s.t >= (end * 2) / 3);
  let crossings = 0;
  for (let k = 1; k < lastThird.length; k++) {
    const a = lastThird[k - 1].y - plant.setpoint;
    const b = lastThird[k].y - plant.setpoint;
    if (a * b < 0 && Math.max(Math.abs(a), Math.abs(b)) > band / 4) crossings++;
  }
  const swing = lastThird.length ? Math.max(...lastThird.map((s) => s.y)) - Math.min(...lastThird.map((s) => s.y)) : 0;
  return {
    overshoot: past,
    overshootPercent: step === 0 ? 0 : (past / Math.abs(step)) * 100,
    peak,
    settle,
    error: plant.setpoint - mean(tail.map((s) => s.y)),
    shake: plant.name === "park" ? spread(samples.filter((s) => s.t >= end - 2).map((s) => s.aux)) : 0,
    drift: plant.name === "heading" ? Math.max(0, ...samples.map((s) => Math.abs(s.aux))) : 0,
    driftAtDoor: run.driftAtDoor === null ? null : run.driftAtDoor * 100,
    contact: run.contact,
    oscillating: crossings >= 3 && swing > band,
  };
}

export type Spec = { overshoot?: number; settle?: number; band?: number; error?: number };

/** Does a finished run meet the target? `overshoot` is a percentage of the step; `error` is in the signal's unit. */
export function meets(m: Metrics, spec: Spec): boolean {
  if (m.contact) return false;
  if (spec.overshoot !== undefined && m.overshootPercent > spec.overshoot + 1e-9) return false;
  if (spec.settle !== undefined && (m.settle === null || m.settle > spec.settle + 1e-9)) return false;
  if (spec.error !== undefined && Math.abs(m.error) > spec.error + 1e-9) return false;
  return true;
}

export type Behaviour = "overshoot" | "oscillation" | "sag" | "contact";

/** What a finished run showed, for the "saw" gate. */
export function behaviours(run: Run, m: Metrics, band = run.plant.band): Behaviour[] {
  const seen: Behaviour[] = [];
  if (m.overshoot > band) seen.push("overshoot");
  if (m.oscillating) seen.push("oscillation");
  if (!m.oscillating && Math.abs(m.error) > band && m.overshoot <= band) seen.push("sag");
  if (m.contact) seen.push("contact");
  return seen;
}

/** The slope of the signal at a sample, per second, from its neighbours. */
export function slopeAt(samples: Sample[], index: number): number {
  const a = samples[Math.max(0, index - 1)];
  const b = samples[Math.min(samples.length - 1, index + 1)];
  return b.t === a.t ? 0 : (b.y - a.y) / (b.t - a.t);
}

const SERIES = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8];
const STEPS = [1, 0.5, 0.25, 0.1, 0.05, 0.025, 0.01];
const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

/**
 * The values a gain slider stops at. On a straight scale they are evenly spaced on a round step; on a
 * logarithmic one they are the round numbers 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8 in every decade, so the gains a
 * lesson quotes can be reached exactly. Both ends of the range are always among them.
 */
export function gainStops([lo, hi]: [number, number], log = false): number[] {
  const stops: number[] = [];
  if (hi <= lo) return [lo];
  if (log && lo > 0) {
    for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const m of SERIES) stops.push(round6(m * 10 ** e));
  } else {
    const step = STEPS.find((x) => (hi - lo) / x >= 16 - 1e-9) ?? (hi - lo) / 20;
    for (let k = 0; lo + k * step <= hi + 1e-9; k++) stops.push(round6(lo + k * step));
  }
  const inside = stops.filter((x) => x > lo + 1e-9 && x < hi - 1e-9);
  return [lo, ...inside, hi];
}

/** The index of the stop nearest a gain: nearest by ratio on a logarithmic scale. */
export function nearestStop(stops: number[], gain: number, log = false): number {
  let best = 0;
  let least = Infinity;
  stops.forEach((x, k) => {
    const far = log && x > 0 && gain > 0 ? Math.abs(Math.log(x / gain)) : Math.abs(x - gain);
    if (far < least) {
      least = far;
      best = k;
    }
  });
  return best;
}

/** A gain rounded to what a slider can show: two significant figures, so 0.5, 1.2, 12, 30. */
export function tidy(gain: number): number {
  if (gain === 0) return 0;
  const digits = Math.max(0, 1 - Math.floor(Math.log10(Math.abs(gain))));
  return Number(gain.toFixed(Math.min(3, digits)));
}

export function gainLabel(gains: Gains, shown: GainName[]): string {
  const names: Record<GainName, string> = { kp: "P", ki: "I", kd: "D" };
  return shown.map((g) => `${names[g]} ${tidy(gains[g])}`).join(", ");
}
