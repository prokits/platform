import { clamp } from "@/lib/math/vec";
import {
  BENCH_GAIN,
  BENCH_MOTOR,
  BENCH_MOTOR_LOADED,
  BENCH_SPOOL_RADIUS,
  BENCH_SUPPLY,
  BenchMotor,
  BenchServo,
  type LiftPoint,
  liftPoint,
  rimSpeed,
  stallMass,
  steadySpeed,
} from "@/lib/sim/bench-motor";

/**
 * What happens on the bench in each of MotorBench's three set-ups, with no React in it: the widget steps one of
 * these 100 times a second and draws what it finds. Kept apart from the drawing so the rules a lesson relies on
 * (what counts as a step, when a stall has been found, when the horn has been let go) can be run from a test.
 */

/** One step of bench time, s. The same step the rover and the code lab use. */
export const RIG_DT = 0.01;

/** The share of its final speed a motor reaches after one time constant: 1 − 1/e. */
export const LAG_SHARE = 1 - Math.exp(-1);

/* ------------------------------------------------ speed ------------------------------------------------ */

export type RigSample = { t: number; y: number };

/** One press of the step button: the command jumps from zero and the motor follows. */
export type StepRun = {
  /** Whether the package was on the shaft. */
  loaded: boolean;
  /** The command stepped to, 0 to 1. */
  fraction: number;
  /** When the command jumped, s. */
  t0: number;
  /** The rim speed the motor is heading for, m/s. Zero when the command is too weak to start it. */
  final: number;
  /** Seconds from the jump to 63% of the final speed. Null until it gets there. */
  lag: number | null;
  /** Rim speed once it has levelled off, m/s. Null until the step has run its course undisturbed. */
  settled: number | null;
  /** Actual rim speed from the jump on, one value per step of bench time. */
  trace: number[];
};

/** A stepped wheel has levelled off this long after the jump, s: ten time constants of the loaded motor. */
const SETTLE_TICKS = 100;
/** The wheel stands still this long before a step, s, so the jump starts from a clean zero. */
const REST_TICKS = 25;
/** How much of a step's curve is kept, in steps of bench time. */
const TRACE_TICKS = 400;

/** The wheel motor on its stand: a command goes in, a rim speed comes out, late and a little short. */
export class SpeedRig {
  motor = new BenchMotor(BENCH_MOTOR);
  /** The command, 0 to 1 of the supply. */
  command = 0;
  /** Whether the "Package load" flywheel is on the shaft. */
  loaded = false;
  /** Rim speed the command asks for, m/s, against time. One sample per step, the newest last. */
  commanded: RigSample[] = [{ t: 0, y: 0 }];
  /** Rim speed the wheel really has, m/s, against time. */
  actual: RigSample[] = [{ t: 0, y: 0 }];
  /** The step in progress or just finished. Null once the learner has changed something since. */
  run: StepRun | null = null;
  /** The finished step before that one, to draw faintly behind it. */
  ghost: StepRun | null = null;
  /** The latest finished step with the package off, and with it on. */
  steps: { off: StepRun | null; on: StepRun | null } = { off: null, on: null };
  /** Whether the motor has held a steady speed with the package off, and with it on (a step is not needed for this). */
  seen = { off: false, on: false };
  /** How many finished steps there have been. */
  finished = 0;

  private ticks = 0;
  private pending: number | null = null;
  private restTicks = REST_TICKS;
  private flatTicks = 0;
  private steadyTicks = 0;
  private window: number;

  /** `window` is how many seconds of history the plot shows; samples older than that are dropped. */
  constructor(window = 3) {
    this.window = window;
  }

  get time(): number {
    return this.ticks * RIG_DT;
  }
  /** Rim speed the present command asks for, m/s. */
  get asked(): number {
    return rimSpeed(BENCH_GAIN * BENCH_SUPPLY * this.command);
  }
  /** Rim speed the wheel has now, m/s. */
  get rim(): number {
    return rimSpeed(this.motor.velocity);
  }
  /** Volts on the motor. */
  get volts(): number {
    return this.command * BENCH_SUPPLY;
  }
  /** True while a step is waiting for the wheel to stop. */
  get waiting(): boolean {
    return this.pending !== null;
  }
  /** A command is on but the motor cannot break away from rest. */
  get stuck(): boolean {
    return this.command > 0 && this.motor.velocity === 0 && steadySpeed(this.motor.params, this.volts) === 0;
  }
  /** Nothing is moving and the plot has gone flat: there is nothing new to draw. */
  get idle(): boolean {
    return this.pending === null && this.motor.velocity === 0 && this.flatTicks * RIG_DT >= this.window + 0.1;
  }

  /** The learner moves the slider. */
  setCommand(fraction: number): void {
    this.command = clamp(fraction, 0, 1);
    this.pending = null;
    this.disturb();
  }

  /** The learner flips the "Package load" switch. */
  setLoaded(loaded: boolean): void {
    if (loaded === this.loaded) return;
    this.loaded = loaded;
    this.motor.params = loaded ? BENCH_MOTOR_LOADED : BENCH_MOTOR;
    this.disturb();
  }

  /** The step button: stop the wheel, wait for it to be still, then jump the command to `fraction`. */
  stepTo(fraction: number): void {
    this.command = 0;
    this.pending = clamp(fraction, 0, 1);
    this.disturb();
  }

  /** A step that has not finished does not count once something else has changed. */
  private disturb(): void {
    if (this.run && this.run.settled === null) this.run = null;
    this.flatTicks = 0;
  }

  private fire(fraction: number): void {
    const done = this.run && this.run.settled !== null ? this.run : null;
    if (done) this.ghost = done;
    this.pending = null;
    this.command = fraction;
    const final = rimSpeed(steadySpeed(this.motor.params, fraction * BENCH_SUPPLY));
    this.run = { loaded: this.loaded, fraction, t0: this.time, final, lag: null, settled: null, trace: [0] };
  }

  step(): void {
    if (this.pending !== null && this.restTicks >= REST_TICKS) this.fire(this.pending);
    const before = this.motor.velocity;
    this.motor.step(this.volts, RIG_DT);
    this.ticks += 1;
    const t = this.time;
    const asked = this.asked;
    const rim = this.rim;
    const lastAsked = this.commanded[this.commanded.length - 1].y;
    this.commanded.push({ t, y: asked });
    this.actual.push({ t, y: rim });
    const oldest = t - this.window - 0.3;
    while (this.commanded.length > 2 && this.commanded[0].t < oldest) {
      this.commanded.shift();
      this.actual.shift();
    }

    this.restTicks = this.command === 0 && this.motor.velocity === 0 ? this.restTicks + 1 : 0;
    this.flatTicks = asked === lastAsked && Math.abs(this.motor.velocity - before) < 1e-4 ? this.flatTicks + 1 : 0;

    // Holding a steady speed, whichever way it got there.
    const steady = steadySpeed(this.motor.params, this.volts);
    this.steadyTicks = steady > 0 && Math.abs(this.motor.velocity - steady) <= 0.02 * steady ? this.steadyTicks + 1 : 0;
    if (this.steadyTicks >= 50) this.seen[this.loaded ? "on" : "off"] = true;

    const run = this.run;
    if (!run) return;
    const since = Math.round((t - run.t0) / RIG_DT);
    if (run.trace.length < TRACE_TICKS) run.trace.push(rim);
    if (run.lag === null && run.final > 0 && rim >= LAG_SHARE * run.final - 1e-9) run.lag = since * RIG_DT;
    if (run.settled === null && since >= SETTLE_TICKS) {
      run.settled = rim;
      this.steps[run.loaded ? "on" : "off"] = run;
      this.finished += 1;
    }
  }

  reset(): void {
    this.motor.params = BENCH_MOTOR;
    this.motor.reset();
    this.command = 0;
    this.loaded = false;
    this.commanded = [{ t: 0, y: 0 }];
    this.actual = [{ t: 0, y: 0 }];
    this.run = null;
    this.ghost = null;
    this.steps = { off: null, on: null };
    this.seen = { off: false, on: false };
    this.finished = 0;
    this.ticks = 0;
    this.pending = null;
    this.restTicks = REST_TICKS;
    this.flatTicks = 0;
    this.steadyTicks = 0;
  }
}

/* ------------------------------------------------ load ------------------------------------------------ */

/** How far the stand lifts the mass before letting it down again, m. */
export const LIFT_TRAVEL = 0.12;
/** The mass hangs at the top this long, s, and rests on the bench this long before the next lift. */
const TOP_HOLD = 0.5;
const FLOOR_HOLD = 0.35;
/** Letting the mass back down takes this long, s. It is the stand resetting itself, not part of the model. */
const LOWER_TIME = 0.55;
/** A stall counts as found once the mass has sat at it this long, s, so sweeping the slider past it is not enough. */
const FOUND_AFTER = 0.8;

export type LiftPhase = "floor" | "lifting" | "top" | "lowering";

/** A spool on the shaft and a mass on a string: the motor lifts it, lets it down and lifts it again. */
export class LiftRig {
  voltage = BENCH_SUPPLY;
  grams: number;
  /** The motor is switched on. */
  on = false;
  phase: LiftPhase = "floor";
  /** How far the mass is above the bench, m. The spool has turned height ÷ its radius. */
  height = 0;
  /** Set once the learner has left the mass at the stall mass with the motor trying to lift it. */
  found = false;
  /** Let the mass down in one go. */
  jump = false;

  private phaseTime = 0;
  private lowerFrom = 0;
  private stallTime = 0;
  private within: number | null;
  private startGrams: number;

  /** `within`: how close to the stall mass counts as finding it, g. Null when nothing is looking for it. */
  constructor(grams = 100, within: number | null = null) {
    this.grams = grams;
    this.startGrams = grams;
    this.within = within;
  }

  /** The load torque, the speed the motor settles at against it, and how fast the mass rises. */
  get point(): LiftPoint {
    return liftPoint(this.voltage, this.grams);
  }
  /** The motor is pulling and the mass is not moving. */
  get stalled(): boolean {
    return this.on && this.phase === "lifting" && this.point.stalled;
  }
  /** The mass at which the motor can no longer lift at the present voltage, g. */
  get stallMass(): number {
    return stallMass(this.voltage);
  }
  /** Within reach of the stall mass, by the gate's measure. */
  get nearStall(): boolean {
    return this.within !== null && Math.abs(this.grams - this.stallMass) <= this.within;
  }
  /** How far the spool has turned, rad. */
  get angle(): number {
    return this.height / BENCH_SPOOL_RADIUS;
  }
  /** Nothing is moving and nothing will: there is nothing new to draw. */
  get idle(): boolean {
    if (!this.on) return this.phase === "floor";
    return this.stalled && (this.found || !this.nearStall);
  }

  setMass(grams: number): void {
    this.grams = Math.max(0, grams);
  }
  /** Skip the easing when the mass is let down, for people who asked for less motion. */
  setJump(jump: boolean): void {
    this.jump = jump;
  }
  setVoltage(volts: number): void {
    this.voltage = clamp(volts, 0, BENCH_SUPPLY);
  }

  /** Switch the motor on: it lifts from wherever the mass is. */
  start(): void {
    this.on = true;
    this.phase = "lifting";
    this.phaseTime = 0;
  }
  /** Switch the motor off: the mass goes back to the bench. */
  stop(): void {
    this.on = false;
    this.stallTime = 0;
    if (this.height > 0) this.lower();
    else this.phase = "floor";
  }

  private lower(): void {
    this.phase = "lowering";
    this.phaseTime = 0;
    this.lowerFrom = this.height;
  }

  step(dt = RIG_DT): void {
    this.phaseTime += dt;
    if (this.phase === "lowering") {
      const k = this.jump ? 1 : clamp(this.phaseTime / LOWER_TIME, 0, 1);
      // Ease in and out, so the mass neither drops nor lands with a bang.
      this.height = this.lowerFrom * (1 - k * k * (3 - 2 * k));
      if (k >= 1) {
        this.height = 0;
        this.phase = "floor";
        this.phaseTime = 0;
      }
      return;
    }
    if (!this.on) return;
    if (this.phase === "lifting") {
      const point = this.point;
      this.height = Math.min(LIFT_TRAVEL, this.height + point.liftSpeed * dt);
      this.stallTime = point.stalled && this.nearStall ? this.stallTime + dt : 0;
      if (this.stallTime >= FOUND_AFTER) this.found = true;
      if (this.height >= LIFT_TRAVEL) {
        this.phase = "top";
        this.phaseTime = 0;
      }
    } else if (this.phase === "top") {
      if (this.phaseTime >= TOP_HOLD) this.lower();
    } else if (this.phaseTime >= FLOOR_HOLD) {
      this.phase = "lifting";
      this.phaseTime = 0;
    }
  }

  reset(): void {
    this.voltage = BENCH_SUPPLY;
    this.grams = this.startGrams;
    this.on = false;
    this.phase = "floor";
    this.height = 0;
    this.found = false;
    this.phaseTime = 0;
    this.stallTime = 0;
  }
}

/* ------------------------------------------------ servo ------------------------------------------------ */

/** A nudge from the keyboard holds the horn this long before letting go, s. */
const NUDGE_HOLD = 0.6;

/** The servo with a hand on its horn: hold it away from the setpoint, feel the push, let go and watch it return. */
export class ServoRig {
  servo: BenchServo;
  /** The furthest the horn has been held from the setpoint and then let go, degrees. */
  released = 0;
  /** After a release: how far past the setpoint the horn has swung, degrees, and the angle it reached. */
  overshoot = 0;
  peakAngle: number | null = null;

  private start: number;
  private hand = false;
  private pulled = 0;
  private swingSide = 0;
  private nudge = 0;
  private stillTime = 0;

  constructor(setpoint = 90) {
    this.start = setpoint;
    this.servo = new BenchServo(setpoint);
  }

  get angle(): number {
    return this.servo.angle;
  }
  get setpoint(): number {
    return this.servo.setpoint;
  }
  get effort(): number {
    return this.servo.effort;
  }
  get held(): boolean {
    return this.servo.isHeld;
  }
  /** The horn is back at the setpoint, still, with no hand on it: there is nothing new to draw. */
  get idle(): boolean {
    return !this.held && this.stillTime >= 0.3;
  }

  setSetpoint(degrees: number): void {
    this.servo.setpoint = degrees;
    this.stillTime = 0;
    this.peakAngle = null;
    this.swingSide = 0;
  }

  /** A hand takes the horn where it is, and keeps it until letGo(). */
  grab(): void {
    this.hand = true;
    this.hold();
  }

  /**
   * Move the horn to `degrees`. With a hand on it (a drag) it stays there. Without one (an arrow key) it is held
   * for a moment and then let go, so a push from the keyboard springs back the same way.
   */
  moveTo(degrees: number): void {
    if (!this.held) this.hold();
    this.servo.hold(degrees);
    this.pulled = Math.max(this.pulled, Math.abs(this.servo.error));
    this.stillTime = 0;
    this.nudge = this.hand ? 0 : NUDGE_HOLD;
  }

  /** The hand lets go. */
  letGo(): void {
    this.hand = false;
    this.nudge = 0;
    if (!this.held) return;
    this.released = Math.max(this.released, this.pulled);
    this.swingSide = Math.sign(this.servo.error);
    this.overshoot = 0;
    this.peakAngle = null;
    this.servo.release();
  }

  private hold(): void {
    this.pulled = 0;
    this.peakAngle = null;
    this.servo.hold(this.servo.angle);
    this.stillTime = 0;
  }

  step(dt = RIG_DT): void {
    if (this.nudge > 0) {
      this.nudge -= dt;
      if (this.nudge <= 0) this.letGo();
    }
    this.servo.step(dt);
    if (this.held) return;
    const past = this.swingSide * (this.servo.angle - this.servo.setpoint);
    if (this.swingSide !== 0 && past > this.overshoot) {
      this.overshoot = past;
      this.peakAngle = this.servo.angle;
    }
    this.stillTime = this.servo.settled ? this.stillTime + dt : 0;
  }

  reset(): void {
    this.servo = new BenchServo(this.start);
    this.hand = false;
    this.released = 0;
    this.overshoot = 0;
    this.peakAngle = null;
    this.pulled = 0;
    this.swingSide = 0;
    this.nudge = 0;
    this.stillTime = 0;
  }
}
