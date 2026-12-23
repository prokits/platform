import { clamp } from "@/lib/math/vec";

export type PidGains = { kp: number; ki: number; kd: number };

export type PidOptions = {
  /** Clamp the output to [min, max]. */
  outputMin?: number;
  outputMax?: number;
  /** Stop integrating while the output is saturated (anti-windup). Defaults to true. */
  antiWindup?: boolean;
  /** Differentiate the measurement instead of the error, which avoids a kick when the setpoint jumps. Defaults to true. */
  derivativeOnMeasurement?: boolean;
};

export type PidTerms = { p: number; i: number; d: number; output: number; error: number };

/** A textbook PID controller, with the three terms exposed so they can be plotted. */
export class Pid {
  gains: PidGains;
  options: Required<PidOptions>;
  private integral = 0;
  private lastError: number | null = null;
  private lastMeasurement: number | null = null;
  last: PidTerms = { p: 0, i: 0, d: 0, output: 0, error: 0 };

  constructor(gains: PidGains, options: PidOptions = {}) {
    this.gains = gains;
    this.options = {
      outputMin: options.outputMin ?? -Infinity,
      outputMax: options.outputMax ?? Infinity,
      antiWindup: options.antiWindup ?? true,
      derivativeOnMeasurement: options.derivativeOnMeasurement ?? true,
    };
  }

  /** Change the gains while it runs. What it has added up so far is kept. */
  tune(gains: PidGains): void {
    this.gains = gains;
  }

  reset(): void {
    this.integral = 0;
    this.lastError = null;
    this.lastMeasurement = null;
    this.last = { p: 0, i: 0, d: 0, output: 0, error: 0 };
  }

  update(setpoint: number, measurement: number, dt: number): number {
    const { kp, ki, kd } = this.gains;
    const { outputMin, outputMax, antiWindup, derivativeOnMeasurement } = this.options;
    const error = setpoint - measurement;

    let derivative = 0;
    if (dt > 0) {
      if (derivativeOnMeasurement) {
        derivative = this.lastMeasurement === null ? 0 : -(measurement - this.lastMeasurement) / dt;
      } else {
        derivative = this.lastError === null ? 0 : (error - this.lastError) / dt;
      }
    }

    const p = kp * error;
    const d = kd * derivative;
    const candidate = this.integral + error * dt;
    const unclamped = p + ki * candidate + d;
    const output = clamp(unclamped, outputMin, outputMax);
    const saturated = output !== unclamped;
    // Only keep integrating if that would not push further into saturation.
    if (!antiWindup || !saturated || Math.sign(error) !== Math.sign(unclamped)) {
      this.integral = candidate;
    }
    const i = ki * this.integral;

    this.lastError = error;
    this.lastMeasurement = measurement;
    this.last = { p, i, d, output: clamp(p + i + d, outputMin, outputMax), error };
    return this.last.output;
  }
}

export type MotorParams = {
  /** Steady-state speed per unit of input (rad/s per volt). */
  gain: number;
  /** Time constant, s: how long the motor takes to get most of the way to a new speed. */
  tau: number;
  /** Input magnitude below which the motor does not move at all (static friction). */
  deadband: number;
  /** Largest input the driver can deliver. */
  maxInput: number;
  /** A constant load, expressed in input units (for example gravity on an arm). */
  load: number;
};

export const DEFAULT_MOTOR: MotorParams = { gain: 2.2, tau: 0.25, deadband: 0, maxInput: 12, load: 0 };

/** A DC motor turning a shaft: a first-order speed response, integrated to position. */
export class Motor {
  params: MotorParams;
  position = 0;
  velocity = 0;
  time = 0;
  /** The input actually applied after clamping. */
  input = 0;

  constructor(params: Partial<MotorParams> = {}) {
    this.params = { ...DEFAULT_MOTOR, ...params };
  }

  reset(position = 0): void {
    this.position = position;
    this.velocity = 0;
    this.time = 0;
    this.input = 0;
  }

  step(input: number, dt: number): void {
    const { gain, tau, deadband, maxInput, load } = this.params;
    const u = clamp(input, -maxInput, maxInput);
    this.input = u;
    let effective = u - load;
    if (Math.abs(effective) < deadband && Math.abs(this.velocity) < 1e-3) effective = 0;
    const target = gain * effective;
    const alpha = 1 - Math.exp(-dt / Math.max(tau, 1e-6));
    const previous = this.velocity;
    this.velocity += (target - this.velocity) * alpha;
    this.position += ((previous + this.velocity) / 2) * dt;
    this.time += dt;
  }
}

export type MassSpringParams = { mass: number; damping: number; stiffness: number };

/** Mass on a spring with a damper: the classic second-order system. */
export class MassSpring {
  params: MassSpringParams;
  position = 0;
  velocity = 0;
  time = 0;

  constructor(params: MassSpringParams) {
    this.params = params;
  }

  step(force: number, dt: number): void {
    const { mass, damping, stiffness } = this.params;
    // Semi-implicit Euler, sub-stepped for stability.
    const n = Math.max(1, Math.ceil(dt / 0.002));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const acceleration = (force - damping * this.velocity - stiffness * this.position) / mass;
      this.velocity += acceleration * h;
      this.position += this.velocity * h;
    }
    this.time += dt;
  }
}

export type StepMetrics = {
  /** Time to first get within 10% → 90% of the setpoint, s (null if it never gets there). */
  riseTime: number | null;
  /** Peak overshoot as a fraction of the step size. */
  overshoot: number;
  /** Time after which the response stays within ±band of the setpoint, s (null if it never settles). */
  settlingTime: number | null;
  /** Remaining error at the end of the record. */
  steadyStateError: number;
};

/** Measure a step response sampled as (time, value) pairs, starting from `start` and aiming at `setpoint`. */
export function stepMetrics(samples: { t: number; y: number }[], setpoint: number, start = 0, band = 0.02): StepMetrics {
  const size = setpoint - start;
  if (samples.length === 0 || size === 0) {
    return { riseTime: null, overshoot: 0, settlingTime: null, steadyStateError: 0 };
  }
  const frac = (y: number) => (y - start) / size;
  let t10: number | null = null;
  let t90: number | null = null;
  let peak = -Infinity;
  let lastOutside = -1;
  samples.forEach((s, i) => {
    const f = frac(s.y);
    if (t10 === null && f >= 0.1) t10 = s.t;
    if (t90 === null && f >= 0.9) t90 = s.t;
    if (f > peak) peak = f;
    if (Math.abs(f - 1) > band) lastOutside = i;
  });
  const settled = lastOutside < samples.length - 1;
  return {
    riseTime: t10 !== null && t90 !== null ? t90 - t10 : null,
    overshoot: Math.max(0, peak - 1),
    settlingTime: settled ? (lastOutside < 0 ? samples[0].t : samples[lastOutside + 1].t) : null,
    steadyStateError: setpoint - samples[samples.length - 1].y,
  };
}
