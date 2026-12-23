/**
 * The arithmetic behind GearRace, with no React in it, so scripts/test-gear-race.mjs can pin every number the
 * lesson quotes.
 *
 * A rover carrying its package drives a course at full command: some flat ground, then a ramp. Each of its two
 * driven wheels is turned by the motor from the test stand, through one pair of gears. Nothing here is stepped
 * through time. On each stretch the rover moves at the one steady speed where the motor's line meets the load, so
 * a time is a distance divided by a speed and can be checked by hand.
 */

/** The rover with its package on, kg. */
export const ROVER_MASS = 1.1;
/** Gravity, m/s². */
export const GRAVITY = 9.81;
/** Radius of the driven wheels, m. */
export const WHEEL_RADIUS = 0.033;
/** How many wheels share the work. */
export const DRIVEN_WHEELS = 2;
/** The motor at 6 V: speed = NO_LOAD_SPEED − SPEED_PER_TORQUE × torque, in rad/s and N·m. */
export const NO_LOAD_SPEED = 15;
export const STALL_TORQUE = 0.1;
export const SPEED_PER_TORQUE = NO_LOAD_SPEED / STALL_TORQUE;
/** What it takes to roll each wheel along with the package on board, N·m. The same on the flat and on a ramp. */
export const ROLLING_TORQUE = 0.008;
/** The share of the motor's torque that a pair of gears passes on. The rest is lost to friction between the teeth. */
export const GEAR_EFFICIENCY = 0.9;
/** Teeth on the motor's gear. The wheel's gear has this many times the ratio. */
export const MOTOR_TEETH = 10;
/** The most power the motor can give, W: at half its stall torque, where it turns at half its no-load speed. */
export const PEAK_MOTOR_POWER = (STALL_TORQUE / 2) * (NO_LOAD_SPEED / 2);

export type CourseId = "ramp" | "steep" | "flat";

export type Course = {
  id: CourseId;
  name: string;
  /** Length of the flat ground, m. */
  flat: number;
  /** Length of the ramp, measured along its slope, m. Zero for no ramp. */
  ramp: number;
  /** How steep the ramp is, degrees. */
  angle: number;
};

export const COURSES: Record<CourseId, Course> = {
  ramp: { id: "ramp", name: "Ramp", flat: 2, ramp: 1, angle: 35 },
  steep: { id: "steep", name: "Steeper ramp", flat: 2, ramp: 1, angle: 40 },
  flat: { id: "flat", name: "Flat only", flat: 3, ramp: 0, angle: 0 },
};

const RAD = Math.PI / 180;

/** Gravity's pull back down a slope, as torque at each driven wheel, N·m. 0.178 × sin(angle). */
export function slopeTorque(angle: number): number {
  return (ROVER_MASS * GRAVITY * Math.sin(angle * RAD) * WHEEL_RADIUS) / DRIVEN_WHEELS;
}

/** The torque each wheel needs to keep moving on a slope of `angle` degrees, N·m. */
export function wheelLoad(angle: number): number {
  return ROLLING_TORQUE + slopeTorque(angle);
}

/** A 1:1 pair stands for a wheel fixed straight to the motor's shaft, which loses nothing. */
export function efficiency(ratio: number): number {
  return ratio === 1 ? 1 : GEAR_EFFICIENCY;
}

/** Teeth on the wheel's gear for a ratio. */
export function wheelTeeth(ratio: number): number {
  return Math.round(MOTOR_TEETH * ratio);
}

/** What one motor and its wheel are doing on a stretch of the course, once the speed has settled. */
export type Drive = {
  /** Torque the wheel needs, N·m. */
  wheelTorque: number;
  /** Torque the motor must give to supply it through the gears, N·m. */
  motorTorque: number;
  /** True when that is as much as the motor's stall torque, or more: nothing turns. */
  stalled: boolean;
  /** rad/s. */
  motorSpeed: number;
  wheelSpeed: number;
  /** The rover's speed along the ground, m/s. */
  speed: number;
  /** Torque × speed at the motor's shaft and at the wheel, W. */
  motorPower: number;
  wheelPower: number;
};

/** One motor and wheel, geared `ratio`:1, on a slope of `angle` degrees. */
export function drive(ratio: number, angle: number): Drive {
  const wheelTorque = wheelLoad(angle);
  const motorTorque = wheelTorque / (ratio * efficiency(ratio));
  const stalled = motorTorque >= STALL_TORQUE;
  const motorSpeed = stalled ? 0 : NO_LOAD_SPEED - SPEED_PER_TORQUE * motorTorque;
  const wheelSpeed = motorSpeed / ratio;
  return { wheelTorque, motorTorque, stalled, motorSpeed, wheelSpeed, speed: wheelSpeed * WHEEL_RADIUS, motorPower: motorTorque * motorSpeed, wheelPower: wheelTorque * wheelSpeed };
}

export type Race = {
  ratio: number;
  course: Course;
  flat: Drive;
  /** Null on a course with no ramp. */
  ramp: Drive | null;
  /** Seconds on the flat. */
  flatTime: number;
  /** Seconds on the ramp. Null with no ramp, or when the rover stalls on it. */
  rampTime: number | null;
  /** Seconds from start to finish. Null when the rover never gets there. */
  total: number | null;
  stalled: boolean;
};

/** A whole run of a course at one ratio. */
export function race(ratio: number, course: Course): Race {
  const flat = drive(ratio, 0);
  const flatTime = course.flat / flat.speed;
  if (course.ramp === 0) return { ratio, course, flat, ramp: null, flatTime, rampTime: null, total: flatTime, stalled: false };
  const ramp = drive(ratio, course.angle);
  if (ramp.stalled) return { ratio, course, flat, ramp, flatTime, rampTime: null, total: null, stalled: true };
  const rampTime = course.ramp / ramp.speed;
  return { ratio, course, flat, ramp, flatTime, rampTime, total: flatTime + rampTime, stalled: false };
}

export type Moment = {
  /** How far along the course the driven wheels are, m. */
  distance: number;
  /** "flat" and "ramp" while moving, "stalled" at the foot of a ramp it cannot climb, "done" at the finish. */
  where: "flat" | "ramp" | "stalled" | "done";
  /** What the motor is doing now. Null once the run is over and the motor is off. */
  drive: Drive | null;
  /** The race clock, s: it stops at the finish, and keeps running for a rover that is stalled. */
  clock: number;
};

/** Where a run has got to `seconds` after the start. */
export function momentAt(run: Race, seconds: number): Moment {
  const t = Math.max(0, seconds);
  if (t < run.flatTime) return { distance: run.flat.speed * t, where: "flat", drive: run.flat, clock: t };
  if (run.ramp === null || run.total === null) {
    return run.stalled ? { distance: run.course.flat, where: "stalled", drive: run.ramp, clock: t } : { distance: run.course.flat, where: "done", drive: null, clock: run.flatTime };
  }
  if (t < run.total) return { distance: run.course.flat + run.ramp.speed * (t - run.flatTime), where: "ramp", drive: run.ramp, clock: t };
  return { distance: run.course.flat + run.course.ramp, where: "done", drive: null, clock: run.total };
}

/** The gears are drawn turning at this share of their true speed, whatever the race is played at, so the teeth can be followed. */
export const GEAR_SLOWDOWN = 0.25;
/** Seconds the rover takes to roll onto the pad once the clock has stopped. */
export const SETTLE = 0.45;

/** Where a race on screen has got to. The widget holds one outside React state and steps it once a frame. */
export class RaceClock {
  /** Real seconds since the start of the run. */
  seconds = 0;
  /** How far the wheel in the close-up has turned, rad. */
  turn = 0;
  /** 0 to 1: how far the rover has rolled onto the pad after finishing. */
  settle = 0;

  restart(): void {
    this.seconds = 0;
    this.settle = 0;
  }

  /** Move on by `dt` seconds of screen time. True once there is nothing left to show. */
  advance(dt: number, run: Race, speedup: number): boolean {
    const now = momentAt(run, this.seconds);
    if (now.where === "done") {
      this.settle = Math.min(1, this.settle + dt / SETTLE);
      return this.settle >= 1;
    }
    this.seconds += dt * speedup;
    this.turn += (now.drive?.wheelSpeed ?? 0) * GEAR_SLOWDOWN * dt;
    return momentAt(run, this.seconds).where === "stalled";
  }

  /** Go straight to the end, for people who asked for less motion. */
  finish(run: Race): void {
    this.seconds = run.total ?? run.flatTime;
    this.settle = 1;
  }
}

/** The ratio with the shortest total among `ratios`, or null if none of them finishes. */
export function fastest(ratios: number[], course: Course): number | null {
  let best: number | null = null;
  let bestTime = Infinity;
  for (const ratio of ratios) {
    const total = race(ratio, course).total;
    if (total !== null && total < bestTime) {
      best = ratio;
      bestTime = total;
    }
  }
  return best;
}

export type TrackPoint = { x: number; y: number; angle: number };

/** A point on the course's surface `distance` metres from the start, m, and the slope there, degrees. Past the ramp the ground is level again. */
export function trackPoint(course: Course, distance: number): TrackPoint {
  if (distance <= course.flat || course.ramp === 0) return { x: distance, y: 0, angle: 0 };
  const up = Math.min(distance - course.flat, course.ramp);
  const over = distance - course.flat - up;
  const x = course.flat + up * Math.cos(course.angle * RAD) + over;
  return { x, y: up * Math.sin(course.angle * RAD), angle: over > 0 ? 0 : course.angle };
}

/** One decimal place, as every time on the page is shown. */
const tenths = (value: number): string => value.toFixed(1);

/** What the learner said a race would do, before it ran. */
export type Call = "top" | "beats" | "slower" | "stalls";

export type CallOption = { call: Call | null; label: string };

/** What the learner can say before the next race. With nothing to compare against yet, there may be nothing to call. */
export function callOptions(course: Course, rival: number | null, ask: boolean): CallOption[] {
  if (!ask) return [{ call: null, label: "Race" }];
  const hill = course.ramp > 0;
  if (rival === null) return hill ? [{ call: "top", label: "Reaches the top" }, { call: "stalls", label: "Stalls" }] : [{ call: null, label: "Race" }];
  const options: CallOption[] = [{ call: "beats", label: `Beats ${tenths(rival)} s` }, { call: "slower", label: "Slower" }];
  return hill ? [...options, { call: "stalls", label: "Stalls" }] : options;
}

/** Whether a call came true. `rival` is the best time of the other ratios raced so far. */
export function judge(call: Call, run: Race, rival: number | null): boolean {
  if (call === "stalls") return run.stalled;
  if (run.total === null) return false;
  if (call === "top") return true;
  return call === "beats" ? rival === null || run.total < rival : rival !== null && run.total >= rival;
}

/** One sentence on how a race ended. */
export function verdict(run: Race, rival: number | null, named: boolean): string {
  const who = named ? ratioName(run.ratio) : "It";
  if (run.total === null) return `${who} stalled at the foot of the ramp.`;
  const took = `${who} took ${tenths(run.total)} s`;
  if (rival === null) return `${took}.`;
  return run.total < rival ? `${took}, the best so far.` : `${took}. The best is still ${tenths(rival)} s.`;
}

/** "2:1", "1.5:1". */
export function ratioName(ratio: number): string {
  return `${Number(ratio.toFixed(2))}:1`;
}
