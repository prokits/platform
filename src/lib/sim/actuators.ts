import { clamp } from "@/lib/math/vec";

/** Pulses, motors, gears and servos. Torque in N·m, speed in rad/s, angle in rad, voltage in V, current in A, time in s. */

/** Level of a PWM signal at time `t` (s): 1 during the on-part of each period, 0 for the rest. `duty` is 0..1, `frequency` in Hz. */
export function pwmSample(duty: number, frequency: number, t: number): 0 | 1 {
  const d = clamp(duty, 0, 1);
  if (d >= 1) return 1;
  if (d <= 0) return 0;
  const cycles = t * frequency;
  return cycles - Math.floor(cycles) < d ? 1 : 0;
}

/** Time the signal has spent switched on between time 0 and t, in periods. */
function pwmOnCycles(d: number, cycles: number): number {
  const whole = Math.floor(cycles);
  return whole * d + Math.min(cycles - whole, d);
}

/** Exact average level (0..1) of a PWM signal between times `t0` and `t1` (s). Over whole periods it equals the duty. */
export function pwmAverage(duty: number, frequency: number, t0: number, t1: number): number {
  const d = clamp(duty, 0, 1);
  if (t0 === t1 || !(frequency > 0)) return t0 === t1 ? pwmSample(d, frequency, t0) : d;
  const from = Math.min(t0, t1) * frequency;
  const to = Math.max(t0, t1) * frequency;
  return (pwmOnCycles(d, to) - pwmOnCycles(d, from)) / (to - from);
}

/**
 * What a slow device makes of a PWM signal once it has settled. A motor or a lamp cannot follow each pulse: it responds with
 * a time constant `tau` (s) and ends up swinging between `min` and `max` around `mean`, which is the duty. Faster pulses or a slower device shrink the swing.
 */
export function pwmRipple(duty: number, frequency: number, tau: number): { min: number; max: number; mean: number } {
  const d = clamp(duty, 0, 1);
  if (d <= 0 || d >= 1) return { min: d, max: d, mean: d };
  if (!(tau > 0) || !(frequency > 0)) return { min: 0, max: 1, mean: d };
  const period = 1 / (frequency * tau);
  // Steady state of a first-order lag driven by the square wave: it rises toward 1 for d of a period, then decays toward 0.
  const max = Math.expm1(-d * period) / Math.expm1(-period);
  return { min: max * Math.exp(-(1 - d) * period), max, mean: d };
}

/** A brushed DC motor with a gearbox on it. The motor figures describe the bare motor; every function below answers for the output shaft. */
export type GearmotorParams = {
  /** Voltage the figures below are quoted at, V. */
  ratedVoltage: number;
  /** Torque of the bare motor when held still at the rated voltage, N·m. */
  motorStallTorque: number;
  /** Speed of the bare motor with nothing attached at the rated voltage, rad/s. */
  motorNoLoadSpeed: number;
  /** Current drawn when held still at the rated voltage, A. */
  stallCurrent: number;
  /** Gear reduction: turns of the motor for one turn of the output shaft (1 means no gearbox). */
  gearRatio: number;
  /** Share of the torque that survives the gearbox, 0..1. The rest is lost to friction between the teeth. */
  gearEfficiency: number;
};

/**
 * The yellow 1:48 "TT" gearmotor sold in most hobby robot kits, run at 6 V. Sellers quote about 200 rpm with nothing attached,
 * about 0.8 kg·cm of stall torque at the output shaft (0.078 N·m) and about 1.5 A when stalled.
 * The bare-motor figures are those worked back through the gearbox: 200 rpm × 48 = 9,600 rpm (1,005 rad/s), and
 * 0.078 N·m ÷ (48 × 0.7) = 0.0023 N·m. The 70% efficiency is typical of a small plastic gear train: three or four stages at about 90% each.
 */
export const DEFAULT_GEARMOTOR: GearmotorParams = {
  ratedVoltage: 6,
  motorStallTorque: 0.00233,
  motorNoLoadSpeed: 1005,
  stallCurrent: 1.5,
  gearRatio: 48,
  gearEfficiency: 0.7,
};

/**
 * Torque at the output shaft (N·m) for a given voltage (V) and output speed (rad/s). It is a straight line: the stall torque at
 * zero speed, falling to zero at the no-load speed. Past the no-load speed it turns negative, which is the motor braking.
 */
export function motorTorque(params: GearmotorParams, voltage: number, speed: number): number {
  const drive = voltage / params.ratedVoltage - (speed * params.gearRatio) / params.motorNoLoadSpeed;
  return params.motorStallTorque * drive * params.gearRatio * params.gearEfficiency;
}

/** Torque at the output shaft when it is held still (N·m). Grows with the voltage and with the gear ratio. */
export function stallTorque(params: GearmotorParams, voltage = params.ratedVoltage): number {
  return motorTorque(params, voltage, 0);
}

/** Speed of the output shaft with nothing attached (rad/s). Grows with the voltage and shrinks with the gear ratio. */
export function noLoadSpeed(params: GearmotorParams, voltage = params.ratedVoltage): number {
  return ((voltage / params.ratedVoltage) * params.motorNoLoadSpeed) / params.gearRatio;
}

/** Current drawn (A) at a given voltage and output speed: highest at stall, falling to about zero at the no-load speed. Ignores the small current needed to turn the motor itself. */
export function motorCurrent(params: GearmotorParams, voltage: number, speed: number): number {
  return params.stallCurrent * (voltage / params.ratedVoltage - (speed * params.gearRatio) / params.motorNoLoadSpeed);
}

/** Mechanical power at the output shaft (W): torque × speed. It is zero at stall and at no load, and peaks halfway between. */
export function motorPower(params: GearmotorParams, voltage: number, speed: number): number {
  return motorTorque(params, voltage, speed) * speed;
}

/** Where a motor settles against a steady load. */
export type OperatingPoint = {
  /** Output speed, rad/s. Zero when stalled. */
  speed: number;
  /** Torque the motor is producing at the output shaft, N·m. */
  torque: number;
  /** True when the load is more than the motor can turn. */
  stalled: boolean;
  /** Current drawn, A. */
  current: number;
  /** Mechanical power delivered, W. */
  power: number;
};

/**
 * The steady speed at which the motor's torque equals a load torque (N·m at the output shaft, resisting the motion).
 * The point always sits on the torque-speed line. A load above the stall torque stalls the motor.
 */
export function operatingPoint(params: GearmotorParams, voltage: number, loadTorque: number): OperatingPoint {
  const direction = voltage < 0 ? -1 : 1;
  const volts = Math.abs(voltage);
  const stall = stallTorque(params, volts);
  const stalled = !(loadTorque < stall);
  const speed = stalled ? 0 : direction * noLoadSpeed(params, volts) * (1 - loadTorque / stall);
  const torque = motorTorque(params, voltage, speed);
  return { speed, torque, stalled, current: motorCurrent(params, voltage, speed), power: torque * speed };
}

/** A hobby servo: a small gearmotor, an angle sensor and a controller in one case. */
export type ServoParams = {
  /** Torque it can hold with at a standstill, N·m. */
  stallTorque: number;
  /** Speed of the horn with nothing attached, rad/s. */
  maxSpeed: number;
  /** How hard the built-in controller drives per radian of error, 1/rad. It reaches full drive at an error of 1/gain rad. */
  gain: number;
  /** Moment of inertia of the horn and whatever is fixed to it, kg·m². */
  inertia: number;
  /** End stops of the travel, rad. */
  minAngle: number;
  maxAngle: number;
};

/**
 * A 9 g micro servo (the SG90 class) on about 5 V. Sellers quote 1.8 kg·cm of stall torque (0.18 N·m) and 0.1 s to turn 60°
 * with nothing attached (10.5 rad/s). Travel is 90° each way. A gain of 12 means full drive from about 5° of error.
 * The inertia is a 20 g load 3 cm out on the horn (0.02 kg × 0.03 m × 0.03 m).
 */
export const DEFAULT_SERVO: ServoParams = {
  stallTorque: 0.18,
  maxSpeed: 10.5,
  gain: 12,
  inertia: 1.8e-5,
  minAngle: -Math.PI / 2,
  maxAngle: Math.PI / 2,
};

/**
 * A hobby servo as a position loop around a motor. The controller drives in proportion to the angle error; the motor inside
 * follows a torque-speed line, which is where both limits come from: no more than `maxSpeed` when free, no more than
 * `stallTorque` when held. Push on the horn with `step(dt, externalTorque)` and `torque` shows it pushing back.
 */
export class Servo {
  params: ServoParams;
  /** Horn angle, rad. */
  angle: number;
  /** Horn speed, rad/s. */
  velocity = 0;
  /** Commanded angle, rad (kept inside the end stops). */
  target: number;
  /** Drive level chosen by the controller, -1..1. */
  drive = 0;
  /** Torque the motor is applying to the horn, N·m. */
  torque = 0;
  time = 0;

  constructor(params: Partial<ServoParams> = {}, angle = 0) {
    this.params = { ...DEFAULT_SERVO, ...params };
    this.angle = clamp(angle, this.params.minAngle, this.params.maxAngle);
    this.target = this.angle;
  }

  setTarget(angle: number): void {
    this.target = clamp(angle, this.params.minAngle, this.params.maxAngle);
  }

  reset(angle = 0): void {
    this.angle = clamp(angle, this.params.minAngle, this.params.maxAngle);
    this.target = this.angle;
    this.velocity = 0;
    this.drive = 0;
    this.torque = 0;
    this.time = 0;
  }

  /** Advance by dt seconds. `externalTorque` (N·m, counter-clockwise positive) is whatever else is turning the horn: a hand, a weight. */
  step(dt: number, externalTorque = 0): void {
    const { stallTorque: stall, maxSpeed, gain, inertia, minAngle, maxAngle } = this.params;
    if (!(dt > 0) || !(stall > 0) || !(maxSpeed > 0)) return;
    // Time the motor takes to reach a new speed, and the pace of the position loop. Sub-steps stay well inside both.
    const spinUp = (Math.max(0, inertia) * maxSpeed) / stall;
    const h = Math.min(0.001, 0.2 / Math.max(1e-9, Math.abs(gain) * maxSpeed));
    const n = Math.min(400, Math.max(1, Math.ceil(dt / h)));
    const step = dt / n;
    const decay = spinUp > 0 ? Math.exp(-step / spinUp) : 0;
    for (let i = 0; i < n; i++) {
      this.drive = clamp(gain * (this.target - this.angle), -1, 1);
      // With the drive held for one sub-step, the speed relaxes toward a steady value. That has an exact solution, used here.
      const steady = maxSpeed * (this.drive + externalTorque / stall);
      const excess = this.velocity - steady;
      this.angle += steady * step + excess * spinUp * (1 - decay);
      this.velocity = steady + excess * decay;
      if (this.angle >= maxAngle) {
        this.angle = maxAngle;
        this.velocity = Math.min(0, this.velocity);
      } else if (this.angle <= minAngle) {
        this.angle = minAngle;
        this.velocity = Math.max(0, this.velocity);
      }
    }
    this.torque = stall * (this.drive - this.velocity / maxSpeed);
    this.time += dt;
  }
}
