/**
 * The odometry view's model: one move worked out by the lesson's own rule, a straight drive on tyres that do not
 * match with the two halves of the error pulled apart, and a distance count round a taped loop that stripes can
 * set right. No React in here, so it can be tested by itself (scripts/test-odometry.mjs).
 */
import {
  DEFAULT_ROVER,
  type Pose,
  type RoverNoise,
  type RoverParams,
  type Track,
  type World,
  Rover,
  STRIPE,
  lineError,
  ticksToDistance,
  trackPoint,
  trackProgress,
} from "@/lib/sim";

/* -------------------------------------------------------------------------- */
/*  One move                                                                  */
/* -------------------------------------------------------------------------- */

export type Move = {
  /** How far each wheel rolled, m. */
  left: number;
  right: number;
  /** How far the middle of the rover moved, m: the average of the two wheels. */
  d: number;
  /** How far it turned, rad: the wheels' difference over the wheel base. Positive is to the left. */
  turn: number;
  /** The move's share along the room's x and along its y, m, taken at the heading the move began with. */
  across: number;
  up: number;
  from: Pose;
  to: Pose;
};

/**
 * One move by the rule lesson 7.1 writes as `update_pose()`: the middle goes the average of the two wheels along
 * the old heading, then the rover turns by their difference over the wheel base. For the short moves of one pass
 * of a loop this is as good as the true arc, and it is the sum the learner does by hand.
 */
export function moveBy(from: Pose, left: number, right: number, wheelBase = DEFAULT_ROVER.wheelBase): Move {
  const d = (left + right) / 2;
  const turn = (right - left) / wheelBase;
  const across = d * Math.cos(from.theta);
  const up = d * Math.sin(from.theta);
  return { left, right, d, turn, across, up, from, to: { x: from.x + across, y: from.y + up, theta: from.theta + turn } };
}

/** The share of a move's playing time taken by the slide; the turn has the rest. */
export const SLIDE_SHARE = 0.6;

const unit = (x: number): number => Math.min(1, Math.max(0, x));
/** Ease in and out, so each part of the move starts and stops gently. */
const smooth = (x: number): number => x * x * (3 - 2 * x);

/**
 * Where the rover is part of the way through a move (`k` from 0 to 1), as the picture plays it: the slide along
 * the old heading first, then the turn. A move with no turn in it is all slide, and one that only turns is all turn.
 */
export function moveAt(move: Move, k: number): Pose {
  const sliding = move.d !== 0;
  const turning = move.turn !== 0;
  const slide = !sliding ? 1 : smooth(unit(turning ? k / SLIDE_SHARE : k));
  const spin = !turning ? 1 : smooth(unit(sliding ? (k - SLIDE_SHARE) / (1 - SLIDE_SHARE) : k));
  return { x: move.from.x + move.across * slide, y: move.from.y + move.up * slide, theta: move.from.theta + move.turn * spin };
}

/** How far through its slide (0 to 1) a move is at `k`, for rolling the wheels in step with it. */
export function slideAt(move: Move, k: number): number {
  if (move.d === 0) return 1;
  return smooth(unit(move.turn !== 0 ? k / SLIDE_SHARE : k));
}

/* -------------------------------------------------------------------------- */
/*  A straight drive on tyres that do not match                               */
/* -------------------------------------------------------------------------- */

export type StraightSample = {
  t: number;
  /** How far the counts say the rover has driven, m. */
  counted: number;
  /** Where the rover truly is. */
  rover: Pose;
  /** Dead reckoning with the true heading and the counted distance: only the distance is wrong. */
  distanceGhost: Pose;
  /** Dead reckoning with the counted heading and the true distance: only the heading is wrong. */
  headingGhost: Pose;
};

export type StraightRun = {
  samples: StraightSample[];
  /** How long the drive takes, s. */
  duration: number;
  /** How far each ghost ends from the rover, m. */
  distanceGap: number;
  headingGap: number;
  /** How far the rover truly turned, rad, while its counts said it had not. */
  turned: number;
};

export type StraightOptions = {
  /** Speed both wheels are told to turn at, m/s. Defaults to 0.4. */
  speed?: number;
  /** Simulation step, s. Defaults to 0.01. */
  dt?: number;
  /** Keep a sample every this many steps. Defaults to 5 (20 a second). */
  every?: number;
};

/** A floor with nothing on it and no walls, for a drive that only has to go straight. */
const OPEN_FLOOR: World = { bounds: { minX: -1, maxX: 100, minY: -50, maxY: 50 }, walled: false, obstacles: [], goals: [], start: { x: 0, y: 0, theta: 0 } };

const gap = (a: Pose, b: Pose): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Drive until the counts say `distance` metres (the step that gets there is finished, so up to 4 mm over), both
 * wheels told the same speed, with the right tyre larger by the fraction `wheelBias`. The rover curves gently to the left while its counts say it went straight.
 * The same numbers always give the same run.
 */
export function straightRun(distance: number, wheelBias: number, options: StraightOptions = {}): StraightRun {
  const { speed = 0.4, dt = 0.01, every = 5 } = options;
  const rover = new Rover(OPEN_FLOOR, {}, { wheelBias }, 1);
  const samples: StraightSample[] = [];
  let counted = 0;
  let distanceGhost: Pose = { ...rover.pose };
  let headingGhost: Pose = { ...rover.pose };
  const sample = (): StraightSample => ({ t: rover.time, counted, rover: { ...rover.pose }, distanceGhost, headingGhost });
  samples.push(sample());
  rover.setWheels(speed / rover.params.maxWheelSpeed, speed / rover.params.maxWheelSpeed);
  const limit = Math.ceil(((distance / speed) * 2 + 2) / dt);
  for (let k = 1; k <= limit && counted < distance; k++) {
    const before = rover.pose;
    rover.step(dt);
    const [left, right] = rover.encoders();
    const now = ticksToDistance((left + right) / 2, rover.params);
    const stepCount = now - counted;
    counted = now;
    const stepTrue = Math.hypot(rover.pose.x - before.x, rover.pose.y - before.y);
    const mid = (before.theta + rover.pose.theta) / 2;
    distanceGhost = { x: distanceGhost.x + stepCount * Math.cos(mid), y: distanceGhost.y + stepCount * Math.sin(mid), theta: rover.pose.theta };
    // Equal counts on both wheels: the counted heading never leaves 0.
    headingGhost = { x: headingGhost.x + stepTrue, y: headingGhost.y, theta: 0 };
    if (k % every === 0 || counted >= distance) samples.push(sample());
  }
  const last = samples[samples.length - 1];
  return { samples, duration: last.t, distanceGap: gap(last.rover, last.distanceGhost), headingGap: gap(last.rover, last.headingGhost), turned: last.rover.theta };
}

/** The run at time `t`, s, eased between the samples either side. */
export function straightAt(run: StraightRun, t: number): StraightSample {
  const { samples } = run;
  if (t <= 0) return samples[0];
  if (t >= run.duration) return samples[samples.length - 1];
  let hi = 1;
  while (hi < samples.length - 1 && samples[hi].t < t) hi++;
  const a = samples[hi - 1];
  const b = samples[hi];
  const k = (t - a.t) / (b.t - a.t || 1);
  const mix = (p: Pose, q: Pose): Pose => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, theta: p.theta + (q.theta - p.theta) * k });
  return { t, counted: a.counted + (b.counted - a.counted) * k, rover: mix(a.rover, b.rover), distanceGhost: mix(a.distanceGhost, b.distanceGhost), headingGhost: mix(a.headingGhost, b.headingGhost) };
}

/* -------------------------------------------------------------------------- */
/*  Counting distance round a taped loop                                      */
/* -------------------------------------------------------------------------- */

/** The built-in line follower lesson 7.2 runs on the loop: the outer pair of sensors, a gain of 3 rad/s, 0.25 m/s. */
export const LOOP_FOLLOWER = { speed: 0.25, gain: 3, period: 0.02 };

/** A line sensor under this is over tape. All four at once is a stripe. */
const DARK = 0.5;

export type LoopReset = { t: number; stripe: number; from: number; to: number };

/**
 * A rover following a taped loop while it counts how far it has gone. The count is the average of its two wheels'
 * encoders. With `resets` on, each stripe it crosses sets the count to that stripe's known distance from the start.
 * Stripes are told apart by counting them: the rover sees every one, whether it uses them or not.
 */
export class LoopCount {
  readonly track: Track;
  readonly rover: Rover;
  /** Use the stripes. Change it at any time. */
  resets: boolean;
  /** The last stripe that set the count right, if any. */
  lastReset: LoopReset | null = null;
  /** The furthest the rover has driven in one unbroken spell with each setting of `resets`, m along the tape: [off, on]. */
  readonly longest: [number, number] = [0, 0];
  /**
   * The largest the error has been under the present setting, m. With resets on it is measured from the first
   * stripe after the switch, so the error the count had built up before does not count against the stripes.
   */
  worst = 0;
  private readonly total: number;
  private readonly lead: number;
  private readonly every: number;
  private readonly dt: number;
  private steps = 0;
  private offset = 0;
  private stripesSeen = 0;
  private onStripe = false;
  private laps = 0;
  private lastS = 0;
  private spellFrom = 0;
  private settled: boolean;

  constructor(track: Track, options: { rover?: Partial<RoverParams>; noise?: RoverNoise; seed?: number; resets?: boolean; dt?: number } = {}) {
    this.track = track;
    this.dt = options.dt ?? 0.01;
    this.rover = new Rover(track.world, options.rover, options.noise, options.seed ?? 1);
    this.resets = options.resets ?? false;
    this.settled = !this.resets;
    this.total = track.along[track.along.length - 1];
    // All four sensors are over a stripe once the rearmost of them reaches its near edge: the rover's middle is this far short of the stripe's.
    this.lead = Math.min(...this.rover.params.lineSensors.map((p) => p.x)) + STRIPE.width / 2;
    this.every = Math.max(1, Math.round(LOOP_FOLLOWER.period / this.dt));
  }

  /** How far the wheels' counts say the rover has rolled, m. */
  private rolled(): number {
    const [left, right] = this.rover.encoders();
    return ticksToDistance((left + right) / 2, this.rover.params);
  }

  /** Where the count says the rover is: metres along the tape from the start, laps and all. */
  get count(): number {
    return this.rolled() + this.offset;
  }

  /** Where the rover truly is: metres along the tape to the point nearest its middle, laps and all. */
  get truth(): number {
    return this.laps * this.total + this.lastS;
  }

  /** The count minus the truth, m. Negative: the count is behind. */
  get error(): number {
    return this.count - this.truth;
  }

  /** Whole laps finished. */
  get lap(): number {
    return this.laps;
  }

  /** Length of a lap, m. */
  get lapLength(): number {
    return this.total;
  }

  get time(): number {
    return this.rover.time;
  }

  /** Where on the tape the count puts the rover. */
  countedPose(): Pose {
    return trackPoint(this.track, this.count);
  }

  /** Flip the switch. A new setting starts a new spell, and the worst error is measured afresh. */
  setResets(on: boolean): void {
    if (on === this.resets) return;
    this.resets = on;
    this.spellFrom = this.truth;
    this.worst = 0;
    this.settled = !on;
  }

  step(): void {
    const { rover, dt } = this;
    const line = rover.line();
    if (this.steps % this.every === 0) rover.setTwist(LOOP_FOLLOWER.speed, LOOP_FOLLOWER.gain * lineError(line));
    this.steps += 1;
    rover.step(dt);

    // The truth: the nearest point of the tape, which only ever moves on by a little, so a jump back is a new lap.
    const s = trackProgress(this.track, rover.pose).s;
    if (s < this.lastS - this.total / 2) this.laps += 1;
    else if (s > this.lastS + this.total / 2) this.laps -= 1;
    this.lastS = s;

    // A stripe: all four sensors dark at once. Counted on the way in, once.
    const dark = rover.line().every((v) => v < DARK);
    if (dark && !this.onStripe) {
      this.stripesSeen += 1;
      if (this.resets && this.track.stripes && this.track.stripes.length > 0) {
        const n = this.track.stripes.length;
        // The start's own stripe is behind the sensors when the run begins, so the first one met is stripe 1.
        const known = Math.floor(this.stripesSeen / n) * this.total + this.track.stripes[this.stripesSeen % n] - this.lead;
        const from = this.count;
        this.offset = known - this.rolled();
        this.lastReset = { t: rover.time, stripe: this.stripesSeen, from, to: known };
        this.settled = true;
      }
    }
    this.onStripe = dark;

    const setting = this.resets ? 1 : 0;
    this.longest[setting] = Math.max(this.longest[setting], this.truth - this.spellFrom);
    if (this.settled) this.worst = Math.max(this.worst, Math.abs(this.error));
  }
}

export type DriftSample = {
  /** How far round the rover truly is, in laps. */
  laps: number;
  /** How far the count is behind the truth, m. Negative: ahead. */
  behind: number;
};

/** A point of the drift chart is kept every this many steps (twice a simulated second at the usual step). */
const SAMPLE_EVERY = 50;

/**
 * A loop count being played on screen: it takes whatever simulated time a frame hands it, in the loop's fixed
 * steps, and keeps the points of the drift chart as it goes.
 */
export class LoopPlayback {
  readonly loop: LoopCount;
  readonly samples: DriftSample[] = [{ laps: 0, behind: 0 }];
  private readonly dt: number;
  private carry = 0;
  private steps = 0;

  constructor(loop: LoopCount, dt = 0.01) {
    this.loop = loop;
    this.dt = dt;
  }

  private sample(): DriftSample {
    return { laps: this.loop.truth / this.loop.lapLength, behind: -this.loop.error };
  }

  /** Where the chart's line ends just now. */
  get now(): DriftSample {
    return this.sample();
  }

  /**
   * Play `seconds` of simulated time, stopping once `laps` are done. `budget` is the most steps one call may
   * take, so a slow phone plays slower instead of freezing. Returns true when the laps are done.
   */
  advance(seconds: number, laps: number, budget = 1500): boolean {
    if (this.loop.lap >= laps) return true;
    this.carry += seconds;
    let left = budget;
    while (this.carry >= this.dt && left > 0 && this.loop.lap < laps) {
      this.carry -= this.dt;
      left -= 1;
      this.loop.step();
      this.steps += 1;
      if (this.steps % SAMPLE_EVERY === 0) this.samples.push(this.sample());
    }
    if (left === 0) this.carry = 0;
    if (this.loop.lap < laps) return false;
    this.samples.push(this.sample());
    return true;
  }
}
