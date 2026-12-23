/**
 * The arithmetic of lesson 2.2: a 6 V supply switched fully on and off, and a motor that follows with a lag.
 *
 * The motor is the chapter's bench motor with its flywheel on: 2.5 rad/s for each volt, and 0.10 s to cover 63%
 * of any change in speed, up or down. With the same lag both ways the average speed is exactly the duty cycle
 * times full speed, which is the lesson's point. No React in here.
 */

/** Supply voltage, V. */
export const SUPPLY = 6;
/** Shaft speed for each volt, rad/s. */
export const GAIN = 2.5;
/** Shaft speed at the full supply, rad/s. */
export const FULL_SPEED = SUPPLY * GAIN;
/** Time to cover 63% of a change in speed, s. */
export const LAG = 0.1;
/** Wheel radius, m: shaft speed times this is the speed at the rim. */
export const WHEEL_RADIUS = 0.033;

/** Switching rates on offer, Hz: 1 Hz to 20 kHz in even steps on a logarithmic scale. */
export const RATES = [1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100, 150, 200, 250, 300, 350, 400, 500, 700, 1000, 1500, 2000, 3000, 5000, 7000, 10000, 15000, 20000];
/** Widths of the time axis on offer, s: from one second down to one millisecond. */
export const WINDOWS = [1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];

export type Pulses = {
  /** Fraction of each cycle the power is on, 0 to 1. */
  duty: number;
  /** Cycles a second, Hz. */
  rate: number;
};

/** The motor's speed once the pulses have been running for a while. Speeds are fractions of full speed. */
export type Steady = {
  /** Highest speed in a cycle, reached as the power switches off. */
  high: number;
  /** Lowest speed in a cycle, reached as the power switches on. */
  low: number;
  /** Average over a cycle. Equal to the duty. */
  mean: number;
};

/** The repeating swing the motor's speed settles into, as fractions of full speed. */
export function steady({ duty, rate }: Pulses, lag = LAG): Steady {
  if (duty <= 0) return { high: 0, low: 0, mean: 0 };
  if (duty >= 1) return { high: 1, low: 1, mean: 1 };
  const period = 1 / rate;
  const on = Math.exp((-duty * period) / lag);
  const off = Math.exp((-(1 - duty) * period) / lag);
  const high = (1 - on) / (1 - on * off);
  return { high, low: high * off, mean: duty };
}

/** Peak-to-peak swing of the speed as a percentage of its average. Zero when the motor is off or fully on. */
export function ripple(pulses: Pulses, lag = LAG): number {
  const s = steady(pulses, lag);
  return s.mean > 0 ? ((s.high - s.low) / s.mean) * 100 : 0;
}

/** Average voltage at the motor, V. */
export function averageVoltage(duty: number, supply = SUPPLY): number {
  return duty * supply;
}

/** Whether the power is on at time `t` seconds. Every cycle starts with its on part. */
export function powered({ duty, rate }: Pulses, t: number): boolean {
  const phase = t * rate - Math.floor(t * rate);
  return phase < duty;
}

/** Settled speed at time `t` seconds, as a fraction of full speed. */
export function speedAt(pulses: Pulses, t: number, lag = LAG): number {
  const { duty, rate } = pulses;
  const s = steady(pulses, lag);
  if (duty <= 0 || duty >= 1) return s.mean;
  const into = (t * rate - Math.floor(t * rate)) / rate;
  const onFor = duty / rate;
  return into < onFor ? 1 + (s.low - 1) * Math.exp(-into / lag) : s.high * Math.exp(-(into - onFor) / lag);
}

/** What the scope reads, rounded the way it is shown. */
export function reading(pulses: Pulses) {
  const mean = pulses.duty * FULL_SPEED;
  return { volts: averageVoltage(pulses.duty), speed: mean, rim: mean * WHEEL_RADIUS, ripple: ripple(pulses) };
}

/** The gate of the play step: the ripple reads 2.0% or less while the duty is between 30% and 70%. */
export function smooth(pulses: Pulses): boolean {
  return pulses.duty >= 0.3 && pulses.duty <= 0.7 && Number(ripple(pulses).toFixed(1)) <= 2;
}

/** Above this many cycles across the picture the pulses are too close to tell apart and are drawn as a band. */
export const BAND_ABOVE = 90;

/** Corners of the voltage trace over the `span` seconds before `end`, as [seconds from the left, 0 or 1]. */
export function voltageCorners(pulses: Pulses, end: number, span: number): [number, number][] {
  const { duty, rate } = pulses;
  const start = end - span;
  if (duty <= 0 || duty >= 1) {
    const level = duty >= 1 ? 1 : 0;
    return [
      [0, level],
      [span, level],
    ];
  }
  const points: [number, number][] = [[0, powered(pulses, start) ? 1 : 0]];
  const first = Math.floor(start * rate);
  for (let cycle = first; cycle / rate < end; cycle++) {
    for (const [at, level] of [
      [cycle / rate, 1],
      [(cycle + duty) / rate, 0],
    ]) {
      if (at <= start || at >= end) continue;
      points.push([at - start, 1 - level], [at - start, level]);
    }
  }
  const last = points[points.length - 1][1];
  points.push([span, last]);
  return points;
}

/** The speed trace over the same stretch, as [seconds from the left, fraction of full speed], `samples` points wide. */
export function speedSamples(pulses: Pulses, end: number, span: number, samples = 240): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * span;
    points.push([x, speedAt(pulses, end - span + x)]);
  }
  return points;
}

/** "250 Hz", "2 kHz". */
export function rateLabel(rate: number): string {
  return rate >= 1000 ? `${rate / 1000} kHz` : `${rate} Hz`;
}

/** "1 s", "20 ms". */
export function spanLabel(span: number): string {
  return span >= 1 ? `${span} s` : `${Math.round(span * 1000)} ms`;
}

/** How many times slower than life the scope plays when it shows `span` seconds: a short stretch is slowed to be seen. */
export function slowdown(span: number): number {
  return Math.max(1, Math.round(1 / span));
}

/**
 * A rover driven in a straight line by pulses: its speed follows the power with the same lag as the bench motor.
 * Stepped in slices short enough for the fastest switching rate on offer.
 */
export class PulsedRover {
  /** Seconds since the run began. */
  time = 0;
  /** Distance driven, m. */
  distance = 0;
  /** Speed now, m/s. */
  speed = 0;

  /** Speed with the power on all the time, m/s. */
  topSpeed = 0.5;
  lag = LAG;

  restart(): void {
    this.time = 0;
    this.distance = 0;
    this.speed = 0;
  }

  /** Advance by `dt` seconds with the power switched by `pulses`. */
  advance(pulses: Pulses, dt: number): void {
    const slice = Math.min(0.001, 0.1 / pulses.rate);
    for (let left = dt; left > 1e-9; left -= slice) {
      const h = Math.min(slice, left);
      const target = powered(pulses, this.time) ? this.topSpeed : 0;
      const decay = Math.exp(-h / this.lag);
      this.distance += target * h + (this.speed - target) * this.lag * (1 - decay);
      this.speed = target + (this.speed - target) * decay;
      this.time += h;
    }
  }
}

/** How far the fastest and slowest moments of a cycle are apart, as speeds in m/s, once the rover has settled. */
export function surge(pulses: Pulses, topSpeed = 0.5): { fastest: number; slowest: number } {
  const s = steady(pulses);
  return { fastest: s.high * topSpeed, slowest: s.low * topSpeed };
}
