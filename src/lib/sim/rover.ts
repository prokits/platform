import { type Vec2, clamp } from "@/lib/math/vec";
import { type Pose, robotToWorld, stepUnicycle, wheelsToTwist, twistToWheels } from "./diffdrive";
import { type CompiledWorld, type Obstacle, type World, compileWorld, discCollides, hasMotion, insideGoal, isThere, motionOffset, nearestPoint, raycast, reflectanceAt, shiftObstacle, worldAt } from "./world";
import { type Rng, createRng } from "./rng";
import { type UltrasonicReading, insideSolid, lidarWorld, packWorld, softWorld, ultrasonic } from "./sensors";

/** Physical description of the course's reference rover (a small two-wheeled robot). */
export type RoverParams = {
  /** Distance between the two drive wheels, m. */
  wheelBase: number;
  /** Wheel radius, m. */
  wheelRadius: number;
  /** Radius of the round chassis, m. */
  bodyRadius: number;
  /** Rim speed at full command, m/s. */
  maxWheelSpeed: number;
  /** Encoder counts per wheel revolution. */
  ticksPerRev: number;
  /** Maximum reading of the front distance sensor, m. */
  rangeMax: number;
  /**
   * Half-width of the distance sensor's beam, rad. The reading is the nearest thing inside the beam. 0 (the default)
   * is a single ray straight ahead, which looks past the corner of a crate that the body is about to clip.
   */
  rangeBeam?: number;
  /**
   * How the distance sensor works. "ray" (the default) reports the nearest thing straight ahead, whatever it is.
   * "sonar" is a cone of sound 15° to each side (`ultrasonic` in sensors.ts): a flat surface answers only within
   * about 20° of square-on, a soft thing swallows the sound, and nothing closer than 2 cm can be told apart.
   */
  rangeModel?: "ray" | "sonar";
  /** How often the sensor makes a new reading, Hz. The reading holds in between. 0 (the default) is a new one every step. */
  rangeRate?: number;
  /** How old a reading is when the program gets it, s: it describes the world this long ago. Default 0. */
  rangeLatency?: number;
  /**
   * Readings that are wrong. Each new reading has the chance `short` of being falsely short (somewhere between
   * 0.03 and 0.30 m) and the chance `dropout` of being a missed echo, which reads `rangeMax`.
   */
  rangeOutliers?: { short?: number; dropout?: number };
  /** Positions of the downward-facing line sensors in the robot frame (x forward, y left), m. */
  lineSensors: Vec2[];
  /** Motor time constant while speeding up, s. 0 means the wheels reach the commanded speed instantly. */
  motorTau: number;
  /**
   * Motor time constant while a wheel is slowing, stopping, or being told to go the other way, s. Small motor
   * drivers short-brake, so this is shorter than `motorTau`: a wheel told to reverse brakes to a stop with this,
   * then speeds up the other way with `motorTau`. Pass `undefined` for a rover with one lag for everything.
   */
  brakeTau?: number;
  /** Speed each wheel loses to what the rover carries, m/s, in the direction it turns. A wheel commanded slower than this does not turn. */
  load?: number;
  /** Draw what the rover carries: `true` is the package, "crate" the full crate of the cargo rover. */
  payload?: boolean | "crate";
};

/** The package on the rover: slower wheels and a slower response. Spread it into `params`. */
export const PAYLOAD: Partial<RoverParams> = { load: 0.04, motorTau: 0.1, brakeTau: 0.02, payload: true };

export const DEFAULT_ROVER: RoverParams = {
  wheelBase: 0.14,
  wheelRadius: 0.033,
  bodyRadius: 0.09,
  maxWheelSpeed: 0.5,
  ticksPerRev: 360,
  rangeMax: 2,
  lineSensors: [
    { x: 0.075, y: 0.03 },
    { x: 0.08, y: 0.01 },
    { x: 0.08, y: -0.01 },
    { x: 0.075, y: -0.03 },
  ],
  motorTau: 0.03,
  brakeTau: 0.01,
};

/** A wheel turning slower than this, m/s, is at rest. */
const REST = 0.001;

/** How much of its sideways speed a rover keeps while scraping along something it is pressed against. */
const SCRAPE = 0.5;

/** Imperfections. All default to zero: a perfect robot in a perfect world. */
export type RoverNoise = {
  /** Std-dev of distance-sensor noise, m. */
  range?: number;
  /** Each wheel's speed is scaled by (1 + gauss(wheelSlip)) every step. */
  wheelSlip?: number;
  /** Constant mismatch between the wheels: the right wheel runs at (1 + wheelBias) of its command. */
  wheelBias?: number;
  /** Std-dev of gyro heading noise per second, rad. */
  gyro?: number;
  /** Constant gyro drift, rad/s. */
  gyroDrift?: number;
  /** Std-dev of line-sensor noise (0..1 units). */
  line?: number;
};

/**
 * The course's three realistic rovers (lesson 3.5 onward): the right tyre a fraction of a percent larger or smaller
 * than the left, wheels that slip 2%, and a gyro that drifts 1° a minute with a little wobble.
 * "Realistic 1" is `REALISTIC[0]`. Each has its own seed, so its slip is the same on every run.
 */
export const REALISTIC: readonly { name: string; seed: number; noise: RoverNoise }[] = [0.006, -0.003, 0.009].map((wheelBias, i) => ({
  name: `Realistic ${i + 1}`,
  seed: i + 1,
  noise: { wheelBias, wheelSlip: 0.02, gyroDrift: 0.0003, gyro: 0.001 },
}));

export type RoverFrame = {
  t: number;
  pose: Pose;
  /** Actual wheel rim speeds, m/s. */
  left: number;
  right: number;
  range: number;
  line: number[];
  bumper: boolean;
  /** Ids of goals reached so far. */
  goals: string[];
};

export class Rover {
  readonly params: RoverParams;
  readonly world: World;
  readonly noise: RoverNoise;
  private cw: CompiledWorld;
  private rng: Rng;
  /**
   * Where the noise on a sensor reading comes from when it is not the rover's own stream. A rover somebody else
   * drives has one: how often a program looks must not change the slip of the wheels, or the drive would depend on it.
   */
  senses: Rng | null = null;
  private moving: boolean;
  /** True when something moves on a script, so the room is another one at every step. */
  private scripted: boolean;
  /** The scene without its glass, for the scanner, and its soft things alone, for the sonar. Rebuilt when the scene moves. */
  private seen: { of: CompiledWorld; light: CompiledWorld; soft: CompiledWorld | null } | null = null;
  /** True when the distance sensor has a rate, a lateness or outliers of its own, so its readings are made on a clock. */
  private readonly timedRange: boolean;
  /** The reading `range()` returns while the sensor runs on its clock, when the next one is due, and those still on their way. */
  private rangeHeld: number | null = null;
  private rangeDue = 0;
  private rangeLate: { at: number; value: number }[] = [];
  /** The world as it stands now: scripted obstacles are where they have got to. Draw this one. */
  scene: World;

  pose: Pose;
  /** Commanded wheel rim speeds, m/s. */
  cmdLeft = 0;
  cmdRight = 0;
  /** Actual wheel rim speeds, m/s. */
  left = 0;
  right = 0;
  /** Total wheel rotation, rad. */
  private wheelAngleLeft = 0;
  private wheelAngleRight = 0;
  private gyroHeading: number;
  time = 0;
  bumper = false;
  /** Number of steps in which the robot was pressed against something. */
  collisions = 0;
  /** Distance travelled along the path, m. */
  odometer = 0;
  reached = new Set<string>();

  constructor(world: World, params: Partial<RoverParams> = {}, noise: RoverNoise = {}, seed = 7) {
    this.world = world;
    this.params = { ...DEFAULT_ROVER, ...params };
    this.noise = noise;
    this.moving = hasMotion(world);
    this.scripted = world.obstacles.some((o) => o.motion !== undefined);
    this.scene = worldAt(world, 0);
    this.cw = compileWorld(this.scene);
    this.rng = createRng(seed);
    this.pose = { ...world.start };
    this.gyroHeading = world.start.theta;
    const { rangeRate = 0, rangeLatency = 0, rangeOutliers } = this.params;
    this.timedRange = rangeRate > 0 || rangeLatency > 0 || (rangeOutliers?.short ?? 0) > 0 || (rangeOutliers?.dropout ?? 0) > 0;
    // The sensor's clock starts with the program: what it saw when switched on, then a new reading every period.
    this.rangeDue = rangeRate > 0 ? 1 / rangeRate : 0;
  }

  /** Command each wheel as a fraction of full speed, -1..1. */
  setWheels(left: number, right: number): void {
    this.cmdLeft = clamp(left, -1, 1) * this.params.maxWheelSpeed;
    this.cmdRight = clamp(right, -1, 1) * this.params.maxWheelSpeed;
  }

  /** Command forward speed (m/s) and turn rate (rad/s). Wheel speeds are clamped to what the motors can do. */
  setTwist(v: number, w: number): void {
    const { left, right } = twistToWheels(v, w, this.params.wheelBase);
    const max = this.params.maxWheelSpeed;
    const over = Math.max(Math.abs(left), Math.abs(right)) / max;
    const k = over > 1 ? 1 / over : 1;
    this.cmdLeft = left * k;
    this.cmdRight = right * k;
  }

  stop(): void {
    this.cmdLeft = 0;
    this.cmdRight = 0;
  }

  /** Pick the rover up and set it down at a pose (the world's start by default), wheels at rest. The clock and the counters carry on. */
  place(pose: Pose = this.world.start): void {
    this.pose = { ...pose };
    this.left = 0;
    this.right = 0;
    this.gyroHeading = pose.theta;
    this.bumper = false;
  }

  /**
   * Something has just been put down where the rover is: the rover is pushed aside, the shortest way that is free.
   * Returns false when it was not in the way. With no way out it stays, held where it is.
   */
  private pushedOut(o: Obstacle): boolean {
    const r = this.params.bodyRadius;
    const alone = compileWorld({ ...this.scene, walled: false, obstacles: [o] });
    if (!discCollides(alone, this.pose, r) && !insideSolid(packWorld(alone), this.pose.x, this.pose.y)) return false;
    const solid = packWorld(this.cw);
    for (let d = 0.001; d < 1; d += 0.001) {
      for (let k = 0; k < 16; k++) {
        const at = { ...this.pose, x: this.pose.x + d * Math.cos((k * Math.PI) / 8), y: this.pose.y + d * Math.sin((k * Math.PI) / 8) };
        if (discCollides(this.cw, at, r) || insideSolid(solid, at.x, at.y)) continue;
        this.pose = at;
        return true;
      }
    }
    return true;
  }

  /** Move the scripted obstacles on by one step, and put down those whose time has come. One that runs into the rover pushes it along. Returns true if the rover was pushed. */
  private advanceScene(dt: number): boolean {
    const r = this.params.bodyRadius;
    const t0 = this.time;
    const t1 = this.time + dt;
    const landed = this.world.obstacles.filter((o) => isThere(o, t1) && !isThere(o, t0));
    // Between two landings, a room where nothing else moves stands still: keep it, and everything worked out from it.
    if (landed.length === 0 && !this.scripted) return false;
    this.scene = worldAt(this.world, t1);
    this.cw = compileWorld(this.scene);
    if (landed.some((o) => this.pushedOut(o))) return true;
    if (!discCollides(this.cw, this.pose, r)) return false;
    let px = 0;
    let py = 0;
    this.world.obstacles.forEach((o) => {
      if (!o.motion || !isThere(o, t1)) return;
      const a = motionOffset(o.motion, t0);
      const b = motionOffset(o.motion, t1);
      if (a.x === b.x && a.y === b.y) return;
      const alone = compileWorld({ ...this.scene, walled: false, obstacles: [shiftObstacle(o, b)] });
      if (discCollides(alone, this.pose, r)) {
        px += b.x - a.x;
        py += b.y - a.y;
      }
    });
    const length = Math.hypot(px, py);
    if (length === 0) return false;
    // Carried along with the obstacle, then eased clear of it so the rover is touching, not overlapping.
    let pushed = { ...this.pose, x: this.pose.x + px, y: this.pose.y + py };
    for (let k = 0; k < 12 && discCollides(this.cw, pushed, r); k++) {
      pushed = { ...pushed, x: pushed.x + (px / length) * 0.0005, y: pushed.y + (py / length) * 0.0005 };
    }
    // Squeezed between the obstacle and something else: it stays where it is.
    if (!discCollides(this.cw, pushed, r)) this.pose = pushed;
    return true;
  }

  step(dt: number): void {
    const { motorTau, wheelBase, wheelRadius, bodyRadius } = this.params;
    const brakeTau = this.params.brakeTau ?? motorTau;
    const load = this.params.load ?? 0;
    const legacy = this.params.brakeTau === undefined;
    const ease = (from: number, to: number, tau: number): number => from + (to - from) * (tau > 0 ? 1 - Math.exp(-dt / tau) : 1);
    const follow = (command: number, speed: number): number => {
      const target = load > 0 ? Math.sign(command) * Math.max(0, Math.abs(command) - load) : command;
      // One time constant for everything: how the rover behaved before motors could brake.
      if (legacy) return ease(speed, target, motorTau);
      if (Math.abs(speed) >= REST && target !== 0 && Math.sign(target) !== Math.sign(speed)) {
        // Told to go the other way: the driver brakes the wheel to a stop first, and only then speeds it up again.
        const slowed = ease(speed, 0, brakeTau);
        return Math.abs(slowed) < REST ? 0 : slowed;
      }
      // Slowing toward a smaller command of the same sign brakes; anything else (speeding up, starting from rest) is the motor's own lag.
      const next = ease(speed, target, Math.abs(target) < Math.abs(speed) ? brakeTau : motorTau);
      // A braked wheel stops: without this its speed only ever halves, and the leftover made a wheel told to
      // reverse spend one step "braking" from nothing while the other wheel was already away.
      return target === 0 && Math.abs(next) < REST ? 0 : next;
    };
    this.left = follow(this.cmdLeft, this.left);
    this.right = follow(this.cmdRight, this.right);
    const pushed = this.moving ? this.advanceScene(dt) : false;

    const slip = this.noise.wheelSlip ?? 0;
    const bias = this.noise.wheelBias ?? 0;
    const groundLeft = this.left * (1 + (slip ? this.rng.gauss(slip) : 0));
    const groundRight = this.right * (1 + bias) * (1 + (slip ? this.rng.gauss(slip) : 0));

    // Encoders count what the wheels did, whether or not the robot actually moved.
    this.wheelAngleLeft += (this.left * dt) / wheelRadius;
    this.wheelAngleRight += (this.right * dt) / wheelRadius;

    const { v, w } = wheelsToTwist(groundLeft, groundRight, wheelBase);
    const next = stepUnicycle(this.pose, v, w, dt);
    if (discCollides(this.cw, next, bodyRadius)) {
      // Blocked: the robot cannot push through, but it can still pivot, and it scrapes along whatever it is
      // touching. The part of its motion that runs along the surface survives, slowed by the rubbing, so a
      // glancing touch on a corner slides off it and a head-on push goes nowhere.
      let { x, y } = this.pose;
      // What it would have run into, and which way that surface faces from where the robot is now. Measuring
      // from the present position (not the blocked one) keeps the slide exactly along the surface, so it can
      // round a corner instead of wedging on it.
      const hit = nearestPoint(this.cw, next).point;
      const gap = Math.hypot(x - hit.x, y - hit.y);
      if (gap > 1e-9 && Number.isFinite(gap)) {
        const nx = (x - hit.x) / gap;
        const ny = (y - hit.y) / gap;
        const dx = next.x - x;
        const dy = next.y - y;
        const into = Math.min(0, dx * nx + dy * ny);
        const slid = { x: x + (dx - into * nx) * SCRAPE, y: y + (dy - into * ny) * SCRAPE };
        if (!discCollides(this.cw, slid, bodyRadius)) {
          this.odometer += Math.hypot(slid.x - x, slid.y - y);
          x = slid.x;
          y = slid.y;
        }
      }
      this.pose = { x, y, theta: next.theta };
      this.bumper = true;
      this.collisions += 1;
    } else {
      this.odometer += Math.hypot(next.x - this.pose.x, next.y - this.pose.y);
      this.pose = next;
      this.bumper = false;
    }
    if (pushed) {
      if (!this.bumper) this.collisions += 1;
      this.bumper = true;
    }

    const gyroRate = w + (this.noise.gyroDrift ?? 0);
    this.gyroHeading += gyroRate * dt + (this.noise.gyro ? this.rng.gauss(this.noise.gyro * Math.sqrt(dt)) : 0);

    this.time += dt;
    for (const goal of this.world.goals ?? []) {
      if (!this.reached.has(goal.id) && insideGoal(goal, this.pose)) this.reached.add(goal.id);
    }
    if (this.timedRange) this.tickRange();
  }

  /** The scene as light and as sound meet it, compiled once for each position of the scene. */
  private views(): { light: CompiledWorld; soft: CompiledWorld | null } {
    if (this.seen === null || this.seen.of !== this.cw) {
      const glass = this.scene.obstacles.some((o) => o.glass === true);
      this.seen = { of: this.cw, light: glass ? lidarWorld(this.scene) : this.cw, soft: softWorld(this.scene) };
    }
    return this.seen;
  }

  /**
   * The sound cone of a sonar-model sensor as it is this instant, ray by ray: where each ray landed and whether it
   * came back. For drawing, and for the reading. It adds no noise and uses no random numbers.
   */
  soundCone(): UltrasonicReading {
    const origin = robotToWorld(this.pose, { x: this.params.bodyRadius, y: 0 });
    return ultrasonic(this.cw, { ...origin, theta: this.pose.theta }, { maxRange: this.params.rangeMax }, undefined, this.views().soft);
  }

  /** What the distance sensor makes of the world as it is this instant. */
  private measureRange(): number {
    const { rangeMax, bodyRadius } = this.params;
    const origin = robotToWorld(this.pose, { x: bodyRadius, y: 0 });
    const noise = this.noise.range ? (this.senses ?? this.rng).gauss(this.noise.range) : 0;
    if (this.params.rangeModel === "sonar") {
      const heard = this.soundCone();
      // Nothing came back: the sensor reports its maximum, and there is nothing for noise to act on.
      return heard.echo ? clamp(heard.distance + noise, 0.02, rangeMax) : rangeMax;
    }
    const beam = this.params.rangeBeam ?? 0;
    let d = raycast(this.cw, origin, this.pose.theta, rangeMax);
    if (beam > 0) {
      for (const k of [-1, -0.5, 0.5, 1]) d = Math.min(d, raycast(this.cw, origin, this.pose.theta + k * beam, rangeMax));
    }
    return clamp(d + noise, 0, rangeMax);
  }

  /** The sensor's own clock: make a reading when one is due, and hand over those that have had time to arrive. */
  private tickRange(): void {
    const { rangeRate = 0, rangeLatency = 0, rangeOutliers, rangeMax } = this.params;
    if (this.time + 1e-9 >= this.rangeDue) {
      let value = this.measureRange();
      const short = rangeOutliers?.short ?? 0;
      const dropout = rangeOutliers?.dropout ?? 0;
      if (short > 0 || dropout > 0) {
        const u = this.rng.next();
        if (u < short) value = this.rng.range(0.03, 0.3);
        else if (u < short + dropout) value = rangeMax;
      }
      this.rangeLate.push({ at: this.time + rangeLatency, value });
      if (rangeRate > 0) {
        const period = 1 / rangeRate;
        while (this.time + 1e-9 >= this.rangeDue) this.rangeDue += period;
      }
    }
    while (this.rangeLate.length > 0 && this.rangeLate[0].at <= this.time + 1e-9) this.rangeHeld = this.rangeLate.shift()!.value;
  }

  /**
   * Front distance sensor, m, measured from the front of the body. With `rangeRate`, `rangeLatency` or `rangeOutliers`
   * set it is the most recent reading the sensor has delivered, so two calls between readings give the same number.
   */
  range(): number {
    if (!this.timedRange) return this.measureRange();
    // Before the first reading has arrived, the sensor reports what it saw when it was switched on.
    if (this.rangeHeld === null) this.rangeHeld = this.measureRange();
    return this.rangeHeld;
  }

  /**
   * What the front sensor would read with nothing wrong with it: the distance straight ahead from the front of the
   * body to the nearest thing, this instant, with no noise, no wrong readings, no lateness and no cone. The
   * simulator's truth, for checks. It uses no random numbers, so reading it changes nothing about the run.
   */
  trueRange(): number {
    const { rangeMax, bodyRadius } = this.params;
    return raycast(this.cw, robotToWorld(this.pose, { x: bodyRadius, y: 0 }), this.pose.theta, rangeMax);
  }

  /**
   * A shove: the rover's heading jumps by `angle` (rad, positive to the left) without its centre moving.
   * The gyro feels the turn, so `heading()` reads the change.
   */
  knock(angle: number): void {
    this.pose = { ...this.pose, theta: this.pose.theta + angle };
    this.gyroHeading += angle;
  }

  /**
   * Lifted and set down somewhere else. Its wheels hang still while it is in the air, so the encoders do not count
   * the move, and its gyro feels the turn: `heading()` jumps by the change of heading, the shorter way round. The
   * time and everything else carry on.
   */
  carry(to: Pose): void {
    const turn = Math.atan2(Math.sin(to.theta - this.pose.theta), Math.cos(to.theta - this.pose.theta));
    this.pose = { x: to.x, y: to.y, theta: this.pose.theta + turn };
    this.gyroHeading += turn;
    this.left = 0;
    this.right = 0;
    this.bumper = false;
  }

  /** A ring of `count` distance readings from the centre of the body, starting straight ahead and going counter-clockwise. Glass is invisible to it. */
  scan(count = 36, maxRange = this.params.rangeMax): number[] {
    const { light } = this.views();
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      const a = this.pose.theta + (i / count) * Math.PI * 2;
      const d = raycast(light, this.pose, a, maxRange);
      out.push(clamp(d + (this.noise.range ? (this.senses ?? this.rng).gauss(this.noise.range) : 0), 0, maxRange));
    }
    return out;
  }

  /** Line sensor readings, left to right: 1 = bright floor, 0 = dark tape. */
  line(): number[] {
    return this.params.lineSensors.map((s) => {
      const value = reflectanceAt(this.world, robotToWorld(this.pose, s));
      return clamp(value + (this.noise.line ? (this.senses ?? this.rng).gauss(this.noise.line) : 0), 0, 1);
    });
  }

  /** Encoder counts (left, right). */
  encoders(): [number, number] {
    const k = this.params.ticksPerRev / (Math.PI * 2);
    return [Math.trunc(this.wheelAngleLeft * k), Math.trunc(this.wheelAngleRight * k)];
  }

  /** Heading from the gyro, rad. Drifts if gyro noise is configured. */
  heading(): number {
    return this.gyroHeading;
  }

  frame(): RoverFrame {
    return {
      t: this.time,
      pose: { ...this.pose },
      left: this.left,
      right: this.right,
      range: this.range(),
      line: this.line(),
      bumper: this.bumper,
      goals: [...this.reached],
    };
  }
}
