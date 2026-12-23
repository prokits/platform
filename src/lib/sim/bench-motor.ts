import { clamp } from "@/lib/math/vec";
import { type GearmotorParams, type OperatingPoint, type ServoParams, Servo, operatingPoint, stallTorque } from "./actuators";
import type { MotorParams } from "./control";

/**
 * The bench motor of chapter 2: one of the rover's wheel motors, gearbox included, on a test stand.
 * Everything is quoted at the wheel shaft. Voltage in V, speed in rad/s, angle in rad, torque in N·m, time in s.
 *
 * Three set-ups share it:
 *   speed  a command becomes a speed, late and a little short          BenchMotor
 *   load   a hanging mass on a spool trades speed for torque           liftPoint, stallMass
 *   servo  a loop that pushes the horn back toward a setpoint          BenchServo
 *
 * No React and nothing from the browser in here, so widgets, tests and the code lab can all use it.
 */

/** Supply voltage, V: four AA cells. A command of 100% is this much. */
export const BENCH_SUPPLY = 6;
/** Steady speed per volt of net input, rad/s per V. 6 V gives 15 rad/s. */
export const BENCH_GAIN = 2.5;
/** Radius of the rover wheel on the shaft, m. 15 rad/s is 0.495 m/s at its rim. */
export const BENCH_WHEEL_RADIUS = 0.033;
/** Radius of the spool the string winds onto, m. */
export const BENCH_SPOOL_RADIUS = 0.02;
/** The package, as the volts of input it costs. It takes 1.21 rad/s (0.04 m/s at the rim) off every command. */
export const PACKAGE_LOAD_VOLTS = 0.485;
/** Gravity, m/s². */
export const GRAVITY = 9.81;

export type BenchMotorParams = MotorParams & {
  /** Time constant while slowing toward zero, s. The driver short-brakes, so stopping is quicker than starting. */
  brakeTau: number;
};

/** The motor with only its wheel to turn. `load` is friction-like here: it works against whichever way the input drives. */
export const BENCH_MOTOR: BenchMotorParams = { gain: BENCH_GAIN, tau: 0.03, brakeTau: 0.01, deadband: 0.6, maxInput: BENCH_SUPPLY, load: 0 };

/** The "Package load" switch: a flywheel standing in for the loaded rover's weight, and the package's drag. */
export const BENCH_MOTOR_LOADED: BenchMotorParams = { ...BENCH_MOTOR, tau: 0.1, brakeTau: 0.02, load: PACKAGE_LOAD_VOLTS };

/** Net input, V: what is left of the input once the load has taken its share. Never negative. */
export function netInput(params: BenchMotorParams, input: number): number {
  return Math.max(0, Math.abs(clamp(input, -params.maxInput, params.maxInput)) - params.load);
}

/** Speed the motor settles at from rest, rad/s. Zero when the net input cannot break the static friction. */
export function steadySpeed(params: BenchMotorParams, input: number): number {
  const net = netInput(params, input);
  return net < params.deadband ? 0 : Math.sign(input) * params.gain * net;
}

/** Rim speed of a wheel (m/s) turning at `speed` rad/s. */
export function rimSpeed(speed: number, radius = BENCH_WHEEL_RADIUS): number {
  return speed * radius;
}

/** Below this the shaft counts as stopped, rad/s. */
const AT_REST = 1e-6;

/**
 * A first-order motor with static friction and a faster lag when braking than when speeding up.
 *
 * Between two commands the input is constant, so the speed follows an exponential that has an exact solution.
 * `step` uses it, which means the result does not depend on how the time is cut into steps: one step of 1 s
 * and a hundred of 0.01 s end in the same place, and a program that switches the input every 2.5 ms (software
 * PWM) is integrated correctly by stepping once per interval.
 */
export class BenchMotor {
  params: BenchMotorParams;
  /** Shaft angle, rad. */
  position = 0;
  /** Shaft speed, rad/s. */
  velocity = 0;
  time = 0;
  /** The input applied after limiting, V. */
  input = 0;

  constructor(params: Partial<BenchMotorParams> = {}) {
    this.params = { ...BENCH_MOTOR, ...params };
  }

  reset(position = 0): void {
    this.position = position;
    this.velocity = 0;
    this.time = 0;
    this.input = 0;
  }

  /** Apply `input` volts and advance by dt seconds. */
  step(input: number, dt: number): void {
    const { gain, tau, brakeTau, deadband, maxInput } = this.params;
    this.input = clamp(input, -maxInput, maxInput);
    if (!(dt > 0)) return;
    const net = netInput(this.params, this.input);
    const target = Math.sign(this.input) * gain * net;
    let v = this.velocity;
    let left = dt;

    // At most three stretches: brake to a stop, wait or stick there, then speed up the other way.
    for (let phase = 0; phase < 3 && left > 0; phase++) {
      if (Math.abs(v) < AT_REST) {
        v = 0;
        // A stopped motor needs enough net input to break away. Less than that and it stays put.
        if (net < deadband) break;
      }
      const speedingUp = target !== 0 && (v === 0 || (Math.sign(v) === Math.sign(target) && Math.abs(target) > Math.abs(v)));
      const lag = Math.max(speedingUp ? tau : brakeTau, 1e-9);
      // Braking toward a target on the other side of zero: stop at zero first, where friction gets a say.
      let span = left;
      let crossing = false;
      if (!speedingUp && v !== 0 && target !== 0 && Math.sign(target) !== Math.sign(v)) {
        const toZero = lag * Math.log(1 - v / target);
        if (toZero < left) {
          span = toZero;
          crossing = true;
        }
      }
      const decay = Math.exp(-span / lag);
      this.position += target * span + (v - target) * lag * (1 - decay);
      v = crossing ? 0 : target + (v - target) * decay;
      left -= span;
      if (!crossing) break;
    }
    this.velocity = Math.abs(v) < AT_REST ? 0 : v;
    this.time += dt;
  }
}

/* ------------------------------------------------ load: torque and speed ------------------------------------------------ */

/**
 * The same motor as a torque and speed line: 0.10 N·m held still, 15 rad/s with nothing attached, at 6 V.
 * In between, speed = 2.5 × volts − 150 × torque. The stall current is the usual figure for this class of
 * gearmotor; nothing in chapter 2 reads it.
 */
export const BENCH_GEARMOTOR: GearmotorParams = {
  ratedVoltage: BENCH_SUPPLY,
  motorStallTorque: 0.1,
  motorNoLoadSpeed: 15,
  stallCurrent: 1.5,
  gearRatio: 1,
  gearEfficiency: 1,
};

/** Torque a hanging mass puts on the shaft through the spool, N·m: mass × gravity × spool radius. */
export function hangingTorque(grams: number, radius = BENCH_SPOOL_RADIUS): number {
  return (grams / 1000) * GRAVITY * radius;
}

/** The mass at which the motor can no longer lift, g: stall torque ÷ (gravity × spool radius). About 510 g at 6 V. */
export function stallMass(voltage = BENCH_SUPPLY, radius = BENCH_SPOOL_RADIUS): number {
  return (stallTorque(BENCH_GEARMOTOR, voltage) / (GRAVITY * radius)) * 1000;
}

/** Where the motor settles against a steady load torque (N·m) at a given voltage. Always a point on the line. */
export function benchOperatingPoint(voltage: number, loadTorque: number): OperatingPoint {
  return operatingPoint(BENCH_GEARMOTOR, voltage, loadTorque);
}

export type LiftPoint = {
  /** Torque the hanging mass asks for, N·m. */
  loadTorque: number;
  /** Shaft speed, rad/s. Zero when stalled. */
  speed: number;
  /** How fast the mass rises, m/s. */
  liftSpeed: number;
  stalled: boolean;
};

/** The spool lifting `grams` at `voltage`: the load torque, the speed the motor settles at, and how fast the mass rises. */
export function liftPoint(voltage: number, grams: number, radius = BENCH_SPOOL_RADIUS): LiftPoint {
  const loadTorque = hangingTorque(grams, radius);
  const point = benchOperatingPoint(voltage, loadTorque);
  return { loadTorque, speed: point.speed, liftSpeed: point.speed * radius, stalled: point.stalled };
}

/* ------------------------------------------------ servo ------------------------------------------------ */

/** How hard the servo pushes per degree of error, V. It reaches the full 6 V at 12° of error. */
export const SERVO_VOLTS_PER_DEGREE = 0.5;

/**
 * Moment of inertia of the horn and what it carries, kg·m². Tuned for the feel lesson 2.4 describes: let go 30°
 * from the setpoint and the horn swings back, passes it by about 3° and is still again well inside half a second.
 * With this inertia the motor inside takes 0.0135 s to get most of the way to a new speed (150 × inertia).
 */
export const SERVO_HORN_INERTIA = 9e-5;

const RAD = Math.PI / 180;

/** The bench motor as a hobby servo, for `Servo` in actuators.ts: same torque and speed line, travel 0° to 180°. */
export const BENCH_SERVO: ServoParams = {
  stallTorque: BENCH_GEARMOTOR.motorStallTorque,
  maxSpeed: BENCH_GEARMOTOR.motorNoLoadSpeed,
  // Full drive at 6 V ÷ 0.5 V per degree = 12° of error.
  gain: SERVO_VOLTS_PER_DEGREE / RAD / BENCH_SUPPLY,
  inertia: SERVO_HORN_INERTIA,
  minAngle: 0,
  maxAngle: Math.PI,
};

/** The voltage the servo's controller applies for a setpoint and a measured angle, both in degrees: 0.5 V per degree, at most ±6 V. */
export function servoEffort(setpointDegrees: number, angleDegrees: number): number {
  return clamp(SERVO_VOLTS_PER_DEGREE * (setpointDegrees - angleDegrees), -BENCH_SUPPLY, BENCH_SUPPLY);
}

/**
 * The servo on the bench: a horn, a setpoint, and a loop that pushes in proportion to the error.
 * A hand can hold the horn (`hold`) and let go (`release`); while held the motor still pushes, and `effort` says how hard.
 * Angles in degrees, counter-clockwise from the right, because that is what the dial shows.
 */
export class BenchServo {
  private servo: Servo;
  private held = false;

  constructor(setpoint = 90, params: Partial<ServoParams> = {}) {
    this.servo = new Servo({ ...BENCH_SERVO, ...params }, setpoint * RAD);
  }

  /** Horn angle, degrees. */
  get angle(): number {
    return this.servo.angle / RAD;
  }
  /** Horn speed, degrees per second. */
  get velocity(): number {
    return this.servo.velocity / RAD;
  }
  get setpoint(): number {
    return this.servo.target / RAD;
  }
  set setpoint(degrees: number) {
    this.servo.setTarget(degrees * RAD);
  }
  /** Setpoint minus angle, degrees. */
  get error(): number {
    return this.setpoint - this.angle;
  }
  /** Voltage the controller is applying, V. */
  get effort(): number {
    return servoEffort(this.setpoint, this.angle);
  }
  /** Torque the motor puts on the horn, N·m. While the horn is held still this is the push the hand feels. */
  get torque(): number {
    const { stallTorque: stall, maxSpeed } = this.servo.params;
    return stall * (this.effort / BENCH_SUPPLY - this.servo.velocity / maxSpeed);
  }
  get time(): number {
    return this.servo.time;
  }
  get isHeld(): boolean {
    return this.held;
  }
  /** True once the horn is back at the setpoint and still. */
  get settled(): boolean {
    return !this.held && Math.abs(this.error) < 0.05 && Math.abs(this.velocity) < 0.5;
  }

  /** A hand takes the horn and keeps it at `degrees` (inside the end stops). */
  hold(degrees: number): void {
    this.held = true;
    this.servo.angle = clamp(degrees * RAD, this.servo.params.minAngle, this.servo.params.maxAngle);
    this.servo.velocity = 0;
  }

  /** The hand lets go. The horn starts from rest wherever it was held. */
  release(): void {
    this.held = false;
    this.servo.velocity = 0;
  }

  step(dt: number): void {
    if (this.held) {
      this.servo.time += dt;
      return;
    }
    this.servo.step(dt);
  }
}

export type ReleaseResponse = {
  /** How far past the setpoint the horn swings, degrees. */
  overshoot: number;
  /** Time after which it stays within `band` degrees of the setpoint, s. Null if it never does. */
  settleTime: number | null;
  /** The swing itself, sampled every `dt`. */
  samples: { t: number; angle: number }[];
};

/** Hold the horn `away` degrees below the setpoint, let go, and measure the swing back. */
export function servoRelease(away: number, setpoint = 90, options: { dt?: number; duration?: number; band?: number; inertia?: number } = {}): ReleaseResponse {
  const { dt = 0.01, duration = 1.5, band = 0.5, inertia = SERVO_HORN_INERTIA } = options;
  const servo = new BenchServo(setpoint, { inertia });
  servo.hold(setpoint - away);
  servo.release();
  const direction = Math.sign(away) || 1;
  const samples: { t: number; angle: number }[] = [{ t: 0, angle: servo.angle }];
  let overshoot = 0;
  let lastOutside = 0;
  const steps = Math.round(duration / dt);
  for (let i = 1; i <= steps; i++) {
    servo.step(dt);
    const t = i * dt;
    samples.push({ t, angle: servo.angle });
    overshoot = Math.max(overshoot, direction * (servo.angle - setpoint));
    if (Math.abs(servo.angle - setpoint) > band) lastOutside = i;
  }
  return { overshoot, settleTime: lastOutside < steps ? (lastOutside + 1) * dt : null, samples };
}
