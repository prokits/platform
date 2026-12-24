import { type Pose, type Rng, type World, streamFor } from "@/lib/sim";
import { rad } from "@/lib/math/vec";
import { type Corridor, type Outcome, type Variation, CorridorDrive, DECISION, DT, HOLD, startOn, varied } from "./corridor";
import { type Habits, Driver, SAMPLE } from "./driver";
import { type Network, INPUTS, WIDTH, askNetwork } from "./network";
import { onRoute, routePoint } from "./route";

/**
 * What a learner does with a network (widgets.md W27): drive laps for it to learn from, watch it drive and take the
 * wheel, and send it off from many starts. A `<TeachRecorder>` calls `step` for every hundredth of a second it shows,
 * a test calls it as fast as it can, and both get the same runs. No React here.
 */

/* -------------------------------------------------------------------------- */
/*  Examples                                                                  */
/* -------------------------------------------------------------------------- */

/** A touch takes the examples of this long before it away with it, s, and sets the rover back this far, m. */
export const DROP = 1;
export const SET_BACK = 0.3;

/** Examples written while somebody drives: the five readings and the turn, and how near a wall the rover was. */
export class Examples {
  /** Flat: `WIDTH` numbers per example. The readings are kept to 0.1 mm and the turn to 0.001 rad/s. */
  readonly rows: number[] = [];
  /** From the rover's outline to the nearest wall at each example, m. */
  readonly near: number[] = [];

  get count(): number {
    return this.near.length;
  }

  add(seen: ArrayLike<number>, turn: number, near: number): void {
    for (let i = 0; i < INPUTS; i++) this.rows.push(seen[i]);
    this.rows.push(Math.round(turn * 1000) / 1000);
    this.near.push(near);
  }

  /** Forget the last `count` examples. */
  drop(count: number): void {
    const keep = Math.max(0, this.count - count);
    this.rows.length = keep * WIDTH;
    this.near.length = keep;
  }

  append(other: Examples): void {
    for (const value of other.rows) this.rows.push(value);
    for (const value of other.near) this.near.push(value);
  }
}

/** The value that a share `p` of the numbers lie below. */
export function quantile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(p * (sorted.length - 1))];
}

/* -------------------------------------------------------------------------- */
/*  Where the rover has been                                                  */
/* -------------------------------------------------------------------------- */

/** Who is steering. */
export type Hand = "person" | "network";

/** One stretch of driving by one hand, for drawing: x and y in turn, a point every decision. */
export type Stretch = { by: Hand; points: number[] };

class Trail {
  readonly stretches: Stretch[] = [];

  /** Begin a new stretch: another hand, or the rover was set down somewhere else. */
  cut(by: Hand, pose: Pose): void {
    this.stretches.push({ by, points: [pose.x, pose.y] });
  }

  add(by: Hand, pose: Pose): void {
    const last = this.stretches[this.stretches.length - 1];
    if (!last) return this.cut(by, pose);
    if (last.by === by) last.points.push(pose.x, pose.y);
    else this.stretches.push({ by, points: [...last.points.slice(-2), pose.x, pose.y] });
  }
}

/* -------------------------------------------------------------------------- */
/*  Driving laps                                                              */
/* -------------------------------------------------------------------------- */

/**
 * While a person drives, the rover pulls a little to one side and then the other: this strongly, rad/s, and for about
 * this long, s. Without it a very steady hand never has to put anything right, so no example shows how, and the
 * network taught from such laps slips out of them and touches a wall: at worst on its first lap. The sample driver's
 * hand is unsteady by itself. (Laskey and others, 2017, disturb a teacher on purpose for the same reason.)
 */
export const PULL = { size: 0.2, lasts: 0.4 };

/** Laps driven for the network to learn from: by the learner's hand, or by the sample driver. */
export class LapSession {
  readonly corridor: Corridor;
  readonly laps: number;
  readonly drive: CorridorDrive;
  readonly examples = new Examples();
  readonly trail = new Trail();
  /** Where each touch was. */
  readonly touches: { x: number; y: number; at: number }[] = [];
  private readonly driver: Driver | null;
  private readonly pulls: Rng;
  private readonly pull: number;

  constructor(corridor: Corridor, options: { laps: number; seed?: number; sample?: Habits | null; pull?: number }) {
    const { laps, seed = 1, sample = null, pull = sample ? 0 : PULL.size } = options;
    this.pulls = streamFor(seed, "pull");
    this.pull = pull;
    this.corridor = corridor;
    this.laps = laps;
    this.drive = new CorridorDrive(corridor, { seed });
    this.driver = sample ? new Driver(corridor.route, seed, sample) : null;
    this.trail.cut("person", this.drive.rover.pose);
  }

  /** Whole laps finished. */
  get lapsDone(): number {
    return Math.min(this.laps, Math.max(0, Math.floor(this.drive.progress / this.corridor.route.length + 1e-9)));
  }

  /** How far through the laps, 0 to 1. */
  get share(): number {
    return Math.min(1, Math.max(0, this.drive.progress / (this.laps * this.corridor.route.length)));
  }

  get done(): boolean {
    return this.lapsDone >= this.laps;
  }

  /** A hundredth of a second. `turn` is what the learner asks for right now, rad/s; the sample driver asks for its own. */
  step(turn = 0): void {
    if (this.done) return;
    const { drive, examples, driver } = this;
    if (drive.due && this.pull > 0) {
      const lasts = Math.exp(-DECISION / PULL.lasts);
      drive.pull = drive.pull * lasts + this.pulls.gauss(this.pull * Math.sqrt(1 - lasts * lasts));
    }
    if (!driver) drive.steer(turn);
    if (drive.due) {
      const seen = drive.look();
      if (driver) drive.steer(driver.decide(drive.rover.pose));
      examples.add(seen, drive.turn, drive.nearest);
    }
    drive.step();
    if (drive.touched) {
      const { x, y } = drive.rover.pose;
      this.touches.push({ x, y, at: drive.time });
      examples.drop(Math.round(DROP / DECISION));
      const back = routePoint(this.corridor.route, onRoute(this.corridor.route, drive.rover.pose).s - SET_BACK);
      drive.setDown(back);
      driver?.forget();
      this.trail.cut("person", back);
    } else if (drive.due) this.trail.add("person", drive.rover.pose);
  }

  /** The rest of the laps at once: "Skip to the end". Only for the sample driver. */
  finish(): void {
    // Ten minutes is more than any driver who gets round at all needs.
    for (let k = 0; k < 600 / DT && !this.done; k++) this.step();
  }
}

/* -------------------------------------------------------------------------- */
/*  Taking the wheel                                                          */
/* -------------------------------------------------------------------------- */

/**
 * When the sample driver takes the wheel, and when it lets go: early, while there is still room to get back, and until
 * the rover is back in the middle. Taking over late (5 cm, 35°, always for 1.5 s) taught a good deal less in our runs.
 */
export const TAKE = { near: 0.06, turned: rad(25), least: 0.5, most: 1.5, middle: 0.02, straight: rad(10) };
/** The network has the wheel again this long after the learner lets go, s. */
export const LET_GO = 0.3;
/** A practice start is over once the network has driven well by itself for this long, s: there is nothing left to teach from it. */
export const CALM = 5;

/** The network drives from a practice start, and somebody takes the wheel when it gets into trouble. */
export class TakeoverSession {
  readonly corridor: Corridor;
  readonly drive: CorridorDrive;
  readonly examples = new Examples();
  readonly trail = new Trail();
  takeovers = 0;
  /** Who has the wheel. */
  hand: Hand = "network";
  /** "calm": the network drove well by itself for `CALM` seconds, and the start is over. */
  outcome: Outcome | "calm" | null = null;
  private readonly knobs: Network;
  private readonly driver: Driver | null;
  /** Decisions since the wheel was taken. */
  private held = 0;
  /** Seconds since the learner let go, and the examples written since: kept if they steer again in time, forgotten if the network takes over. */
  private loose = 0;
  private pending = 0;
  /** Seconds the network has driven without getting near a wall or turning far. */
  private calm = 0;
  private readonly enough: number;

  constructor(corridor: Corridor, knobs: Network, options: { start: Pose; seed: number; sample?: Habits | null; calm?: number }) {
    const { start, seed, sample = null, calm = CALM } = options;
    this.enough = calm;
    this.corridor = corridor;
    this.knobs = knobs;
    this.drive = new CorridorDrive(corridor, { start, seed });
    this.driver = sample ? new Driver(corridor.route, seed, sample) : null;
    this.trail.cut("network", start);
  }

  /** A hundredth of a second. `turn` is what the learner asks for, rad/s, or null while they leave the wheel alone. */
  step(turn: number | null = null): void {
    if (this.outcome) return;
    const { drive, driver, examples } = this;
    if (!driver) this.byHand(turn);
    if (drive.due) {
      const seen = drive.look();
      if (driver) this.bySample(driver.decide(drive.rover.pose));
      if (this.hand === "network") drive.steer(askNetwork(this.knobs, seen));
      else {
        examples.add(seen, drive.turn, drive.nearest);
        if (this.loose > 0) this.pending += 1;
      }
    }
    drive.step();
    if (drive.due) this.trail.add(this.hand, drive.rover.pose);
    this.calm = this.hand === "network" && !this.trouble ? this.calm + DT : 0;
    this.outcome = drive.outcome() ?? (this.calm >= this.enough - 1e-9 ? "calm" : null);
    // Somebody who drives into the wall taught nothing worth keeping in that last second.
    if (this.outcome === "touched" && this.hand === "person") examples.drop(Math.round(DROP / DECISION));
  }

  /** Near a wall, or turned well away from the corridor's direction: when the sample driver reaches for the wheel. */
  get trouble(): boolean {
    return this.drive.nearest < TAKE.near || Math.abs(this.drive.heading) > TAKE.turned;
  }

  private byHand(turn: number | null): void {
    if (turn !== null) {
      if (this.hand === "network") {
        this.hand = "person";
        this.takeovers += 1;
      }
      this.loose = 0;
      this.pending = 0;
      this.drive.steer(turn);
      return;
    }
    if (this.hand === "network") return;
    this.loose += DT;
    this.drive.steer(0);
    if (this.loose >= LET_GO - 1e-9) {
      this.examples.drop(this.pending);
      this.pending = 0;
      this.loose = 0;
      this.hand = "network";
    }
  }

  private bySample(turn: number): void {
    const { drive } = this;
    if (this.hand === "network") {
      if (!this.trouble) return;
      this.hand = "person";
      this.takeovers += 1;
      this.held = 0;
    }
    const back = Math.abs(drive.off) < TAKE.middle && Math.abs(drive.heading) < TAKE.straight;
    if (this.held >= TAKE.most / DECISION || (back && this.held >= TAKE.least / DECISION)) {
      this.hand = "network";
      return;
    }
    this.held += 1;
    drive.steer(turn);
  }

  finish(): void {
    while (!this.outcome) this.step();
  }
}

/* -------------------------------------------------------------------------- */
/*  Testing                                                                   */
/* -------------------------------------------------------------------------- */

/** One start of a test: which corridor, where, and in which world. */
export type TestStart = {
  corridor: Corridor;
  start: Pose;
  /** The scanner's noise, and the place, come from this. */
  seed: number;
  /** The varied world's number, or null for the clean one. */
  world: number | null;
};

/** How far to either side of the middle a start is, m, and how far turned, degrees, unless a test says otherwise. */
export const START_OFF = 0.06;
export const START_TURN = 45;

/** `count` starts on a corridor, from the seeds `seed`, `seed + 1` and so on. */
export function testStarts(corridor: Corridor, count: number, seed: number, options: { off?: number; turn?: number; world?: number | null } = {}): TestStart[] {
  const { off = START_OFF, turn = START_TURN, world = null } = options;
  return Array.from({ length: count }, (_, i) => ({ corridor, start: startOn(corridor.route, seed + i, off, rad(turn)), seed: seed + i, world: world === null ? null : world + i }));
}

export type Result = { outcome: Outcome; time: number };

/** What a run looked like, a frame for every decision and one for its last moment. */
export type Frames = {
  t: number[];
  x: number[];
  y: number[];
  theta: number[];
  /** To the nearest wall, m. */
  near: number[];
  /** The turn being asked for, rad/s. */
  turn: number[];
};

export type Run = Result & { frames: Frames; world: World; variation: Variation | null; progress: number };

/** One run of a network from a start, to its end. With `frames`, everything needed to play it. */
export function runNetwork(knobs: Network, from: TestStart, frames: true): Run;
export function runNetwork(knobs: Network, from: TestStart, frames?: false): Result;
export function runNetwork(knobs: Network, from: TestStart, frames = false): Result | Run {
  const { corridor, start, seed, world } = from;
  const variation = world === null ? null : varied(corridor, world);
  const drive = new CorridorDrive(corridor, { start, seed, variation });
  const kept: Frames = { t: [], x: [], y: [], theta: [], near: [], turn: [] };
  const keep = (): void => {
    const { x, y, theta } = drive.rover.pose;
    kept.t.push(drive.time);
    kept.x.push(x);
    kept.y.push(y);
    kept.theta.push(theta);
    kept.near.push(drive.nearest);
    kept.turn.push(drive.turn);
  };
  for (;;) {
    drive.steer(askNetwork(knobs, drive.look()));
    if (frames) keep();
    for (let k = 0; k < HOLD; k++) {
      drive.step();
      const outcome = drive.outcome();
      if (!outcome) continue;
      if (!frames) return { outcome, time: drive.time };
      keep();
      return { outcome, time: drive.time, frames: kept, world: drive.world, variation, progress: drive.progress };
    }
  }
}

/** The sample driver's laps, all at once. Or another driver's: theirs are a person's, so the rover pulls. */
export function sampleLaps(corridor: Corridor, laps: number, seed: number, habits: Habits = SAMPLE): LapSession {
  const session = new LapSession(corridor, { laps, seed, sample: habits, pull: habits === SAMPLE ? 0 : PULL.size });
  session.finish();
  return session;
}
