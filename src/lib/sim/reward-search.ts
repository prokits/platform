/**
 * The settings search of lesson 10.4, "You get what you reward" (S31 in docs/curriculum/widgets.md), with no React and
 * no Python: which settings a round tries, what each run of the line follower does, and which run is the best so far.
 *
 * The follower is lesson 5.5's, `turn = kp × error + kd × (change of error) ÷ 0.02`, at a constant speed. The rover is
 * the course's `Rover`, the loop is `testLoop`, and the readings are the ones `robot.line()` gives: a run here and the
 * same program in a code lab are the same drive. Only the question "how far is the tape from here?" is answered another
 * way, from an index made once, because a search asks it two million times.
 *
 * The score comes from outside: `SettingsSearch` is told what each run earned, and draws the next round from that. So
 * the same rewards give the same search, whoever works them out.
 */
import { type Vec2, clamp } from "@/lib/math/vec";
import { robotToWorld } from "./diffdrive";
import { type Rng, createRng } from "./rng";
import { Rover } from "./rover";
import { type Track, OFF_TAPE, lineError, sensorBar, testLoop } from "./tracks";
import type { World } from "./world";

/* -------------------------------------------------------------------------- */
/*  The tape, indexed                                                         */
/* -------------------------------------------------------------------------- */

/** The soft edge of a floor sensor's spot, m, as `reflectanceAt` has it. */
const SPOT = 0.006;
/** Side of one square of the index, m. */
const SQUARE = 0.04;

/**
 * Where the tape is, for one closed tape: the same answers as `distanceToTape`, `reflectanceAt` and `trackProgress`,
 * fifty times as fast. The floor is cut into squares, and each square keeps the pieces of tape that can be the nearest
 * one to a point in it.
 */
export class TapeIndex {
  private readonly ax: Float64Array;
  private readonly ay: Float64Array;
  private readonly bx: Float64Array;
  private readonly by: Float64Array;
  private readonly l2: Float64Array;
  private readonly along: number[];
  private readonly half: number;
  private readonly x0: number;
  private readonly y0: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly near: Uint16Array[] = [];
  private readonly every: Uint16Array;
  /** From each piece's nearest point to the point asked about: what one `find` works with. */
  private readonly gapX: Float64Array;
  private readonly gapY: Float64Array;
  /** The length of a lap, m, along the pieces of tape. */
  readonly total: number;
  /** Set by `find`: how far round the lap the nearest point of the tape is, m. */
  at = 0;

  constructor(track: Track) {
    const n = track.centre.length;
    this.ax = new Float64Array(n);
    this.ay = new Float64Array(n);
    this.bx = new Float64Array(n);
    this.by = new Float64Array(n);
    this.l2 = new Float64Array(n);
    this.along = track.along;
    this.total = track.along[n];
    this.half = (track.world.tapes?.[0]?.width ?? 0.04) / 2;
    for (let i = 0; i < n; i++) {
      const a = track.centre[i];
      const b = track.centre[(i + 1) % n];
      this.ax[i] = a.x;
      this.ay[i] = a.y;
      this.bx[i] = b.x - a.x;
      this.by[i] = b.y - a.y;
      this.l2[i] = this.bx[i] * this.bx[i] + this.by[i] * this.by[i];
    }
    this.every = Uint16Array.from({ length: n }, (_, i) => i);
    this.gapX = new Float64Array(n);
    this.gapY = new Float64Array(n);
    const { minX, maxX, minY, maxY } = track.world.bounds;
    this.x0 = minX;
    this.y0 = minY;
    this.cols = Math.ceil((maxX - minX) / SQUARE);
    this.rows = Math.ceil((maxY - minY) / SQUARE);
    // From the middle of a square no point of it is further than half a diagonal, so a piece of tape further than the
    // nearest one by more than a whole diagonal is never the nearest to any point of the square.
    const reach = SQUARE * Math.SQRT2 + 1e-9;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = this.x0 + (c + 0.5) * SQUARE;
        const y = this.y0 + (r + 0.5) * SQUARE;
        const away = Array.from(this.every, (i) => this.distanceTo(i, x, y));
        const least = Math.min(...away);
        this.near.push(this.every.filter((i) => away[i] <= least + reach));
      }
    }
  }

  private distanceTo(i: number, x: number, y: number): number {
    const t = clamp(((x - this.ax[i]) * this.bx[i] + (y - this.ay[i]) * this.by[i]) / this.l2[i], 0, 1);
    return Math.hypot(x - (this.ax[i] + this.bx[i] * t), y - (this.ay[i] + this.by[i] * t));
  }

  /**
   * How far (x, y) is from the middle of the tape, m. Leaves how far round the lap that is in `at`.
   *
   * The sums are done in the order `closestOnSegment` does them, to the last bit. With a big kd a difference in the
   * sixteenth figure of one reading is a different drive ten seconds later, and a run here has to be the run the
   * learner then watches.
   */
  find(x: number, y: number): number {
    const c = Math.floor((x - this.x0) / SQUARE);
    const r = Math.floor((y - this.y0) / SQUARE);
    const list = c >= 0 && c < this.cols && r >= 0 && r < this.rows ? this.near[r * this.cols + c] : this.every;
    const { gapX, gapY } = this;
    let least = Infinity;
    let which = 0;
    let share = 0;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      const ax = this.ax[i];
      const ay = this.ay[i];
      const bx = this.bx[i];
      const by = this.by[i];
      const t = clamp(((x - ax) * bx + (y - ay) * by) / this.l2[i], 0, 1);
      const dx = x - (ax + bx * t);
      const dy = y - (ay + by * t);
      gapX[k] = dx;
      gapY[k] = dy;
      const d = dx * dx + dy * dy;
      if (d < least) {
        least = d;
        which = i;
        share = t;
      }
    }
    this.at = this.along[which] + share * (this.along[which + 1] - this.along[which]);
    // Two pieces that share a corner can both be the nearest: the smaller of the two distances, as they are written out.
    const room = least * (1 + 1e-9);
    let best = Infinity;
    for (let k = 0; k < list.length; k++) {
      if (gapX[k] * gapX[k] + gapY[k] * gapY[k] <= room) best = Math.min(best, Math.hypot(gapX[k], gapY[k]));
    }
    return best;
  }

  /** What a floor sensor reads over (x, y): 1 over bare floor, 0 over the tape, with the sensor's soft edge between. */
  reading(x: number, y: number): number {
    return clamp((this.find(x, y) - (this.half - SPOT)) / (2 * SPOT), 0, 1);
  }
}

/* -------------------------------------------------------------------------- */
/*  One run                                                                   */
/* -------------------------------------------------------------------------- */

/** The follower's three settings: kp in rad/s, kd in rad, speed in m/s. */
export type Settings = { kp: number; kd: number; speed: number };

/** Seconds between two scores, which is also how often the follower looks at the tape. */
export const TICK = 0.02;
/** The simulator's step, s: the code lab's. */
const DT = 0.01;
/** A run ends when the bar has been off the tape for longer than this, s. */
export const MAX_OFF = 0.5;
/** The bar's middle counts as on the line up to this far from the middle of the tape, m: over the tape itself. */
export const ON_LINE = 0.02;
/** One point of a run's way is kept every this many ticks: 0.2 s. */
const WAY_EVERY = 10;

/** What a run looked like every 0.02 s: the fields of `s`, a column each. */
export type States = {
  count: number;
  /** All five columns back to back, each `room` long, in the order below: what is handed to Python in one go. */
  block: Float64Array;
  room: number;
  /** 1 while the bar's middle is within 2 cm of the middle of the tape, else 0. */
  onLine: Float64Array;
  /** Metres per second over the last 0.02 s. */
  speed: Float64Array;
  /** The follower's command, rad/s. */
  turn: Float64Array;
  /** Metres along the tape since the last state, negative backwards. */
  progress: Float64Array;
  /** `line_error()` as it reads now. */
  error: Float64Array;
};

/** What a run did, apart from what it was worth. */
export type RunFacts = {
  /** How long it lasted, s: the whole time, or less when the tape was lost. */
  time: number;
  /** When the bar left the tape for good, s. Null when it did not. */
  left: number | null;
  /** Metres along the tape from start to end. */
  distance: number;
  /** Metres driven, whichever way. */
  moved: number;
  /** Radians turned, left and right added up. */
  turned: number;
};

export type LoopRun = RunFacts & {
  states: States;
  /** Where the rover was: x, y every 0.2 s, and where it ended. */
  way: Float32Array;
};

/** The columns of `seconds` worth of states, to be filled again and again. */
export function emptyStates(seconds: number): States {
  const n = Math.round(seconds / TICK);
  const block = new Float64Array(5 * n);
  const column = (i: number) => block.subarray(i * n, (i + 1) * n);
  return { count: 0, block, room: n, onLine: column(0), speed: column(1), turn: column(2), progress: column(3), error: column(4) };
}

/** Drives the plain rover round the test loop with one set of settings after another. */
export class LoopDriver {
  readonly track: Track;
  readonly tape: TapeIndex;
  /** The room without its tape: the rover's body only needs to know where the walls are. */
  private readonly walls: World;

  constructor(track: Track = testLoop()) {
    this.track = track;
    this.tape = new TapeIndex(track);
    this.walls = { ...track.world, tapes: [], goals: [] };
  }

  /** `line_error()` where the rover stands. */
  private errorOf(rover: Rover): number {
    return lineError(rover.params.lineSensors.map((sensor) => this.readingAt(rover, sensor)));
  }

  private readingAt(rover: Rover, sensor: Vec2): number {
    const at = robotToWorld(rover.pose, sensor);
    return this.tape.reading(at.x, at.y);
  }

  /**
   * One run from the start line. It ends after `seconds`, or once the bar has been more than 6 cm from the tape for
   * 0.5 s. The same settings always give the same run.
   */
  run(settings: Settings, seconds: number, into: States = emptyStates(seconds)): LoopRun {
    const { kp, kd, speed } = settings;
    const { tape } = this;
    const rover = new Rover(this.walls);
    const bar = sensorBar(rover.params);
    const ticks = Math.min(Math.round(seconds / TICK), into.speed.length);
    const each = Math.round(TICK / DT);
    const way: number[] = [rover.pose.x, rover.pose.y];
    let error = this.errorOf(rover);
    let before = error;
    tape.find(rover.pose.x, rover.pose.y);
    let place = tape.at;
    let offSince: number | null = null;
    let left: number | null = null;
    let distance = 0;
    let turned = 0;
    let count = 0;
    let steps = 0;
    while (count < ticks && left === null) {
      const turn = kp * error + kd * ((error - before) / TICK);
      before = error;
      rover.setTwist(speed, turn);
      const from = rover.odometer;
      const facing = rover.pose.theta;
      let off = 0;
      for (let k = 0; k < each; k++) {
        rover.step(DT);
        steps += 1;
        const t = steps * DT;
        const at = robotToWorld(rover.pose, bar);
        off = tape.find(at.x, at.y);
        if (off > OFF_TAPE) {
          offSince ??= t;
          if (t - offSince > MAX_OFF) {
            left = offSince;
            break;
          }
        } else offSince = null;
      }
      turned += Math.abs(rover.pose.theta - facing);
      tape.find(rover.pose.x, rover.pose.y);
      let along = tape.at - place;
      if (along > tape.total / 2) along -= tape.total;
      else if (along < -tape.total / 2) along += tape.total;
      place = tape.at;
      distance += along;
      error = this.errorOf(rover);
      into.onLine[count] = off <= ON_LINE ? 1 : 0;
      into.speed[count] = (rover.odometer - from) / TICK;
      into.turn[count] = turn;
      into.progress[count] = along;
      into.error[count] = error;
      count += 1;
      if (count % WAY_EVERY === 0) way.push(rover.pose.x, rover.pose.y);
    }
    if (count % WAY_EVERY !== 0) way.push(rover.pose.x, rover.pose.y);
    into.count = count;
    return { states: into, time: steps * DT, left, distance, moved: rover.odometer, turned, way: Float32Array.from(way) };
  }
}

/* -------------------------------------------------------------------------- */
/*  The search                                                                */
/* -------------------------------------------------------------------------- */

export type SearchPlan = {
  /** Settings tried in a round. */
  pop: number;
  /** How many of them the next round is drawn from. */
  keep: number;
  rounds: number;
  /** Which draws: the same seed draws the same first round every time. */
  seed: number;
  ranges: { kp: [number, number]; kd: [number, number]; speed: [number, number] };
  /** The first guess, and how widely the first round is spread round it. */
  start: Settings;
  spread: Settings;
  /** Seconds a run lasts. */
  runTime: number;
};

/**
 * Lesson 10.4's search. The first round is spread widely enough over the speeds (0.2 m/s round 0.25) that some of its
 * twenty rovers stand still, whatever the seed: with 0.15 a reward for standing still was found out by some seeds only.
 * A run lasts as long as the drive the learner then watches, so the best run is that drive.
 */
export const SEARCH: SearchPlan = {
  pop: 20,
  keep: 5,
  rounds: 10,
  seed: 3,
  ranges: { kp: [0, 10], kd: [0, 1], speed: [0, 0.5] },
  start: { kp: 5, kd: 0.5, speed: 0.25 },
  spread: { kp: 3, kd: 0.3, speed: 0.2 },
  runTime: 30,
};

/** A spread is never less than this share of its range, so a search never stops trying things out. */
const LEAST_SPREAD = 0.02;

const NAMES = ["kp", "kd", "speed"] as const;

export type Tried = { settings: Settings; score: number; moved: number };

/**
 * Which of two runs is the better one: the higher score, and of two that score the same, the one that drove less. A
 * reward that cannot tell standing from driving then says so by standing still, whatever order the runs came in.
 */
export function better(a: Pick<Tried, "score" | "moved">, b: Pick<Tried, "score" | "moved">): boolean {
  return a.score > b.score || (a.score === b.score && a.moved < b.moved);
}

/** Ten rounds of twenty: draw settings round a guess, keep the best, move the guess to them and narrow it. */
export class SettingsSearch {
  readonly plan: SearchPlan;
  /** Every round so far, in the order its runs were made. */
  readonly rounds: Tried[][] = [];
  best: (Tried & { round: number; index: number }) | null = null;
  private readonly rng: Rng;
  private guess: Settings;
  private spread: Settings;
  private drawn: Settings[] | null = null;

  constructor(plan: SearchPlan = SEARCH) {
    this.plan = plan;
    this.rng = createRng(plan.seed);
    this.guess = { ...plan.start };
    this.spread = { ...plan.spread };
  }

  get done(): boolean {
    return this.rounds.length >= this.plan.rounds;
  }

  /** The settings of the round to run now. Asking again gives the same ones, until `tell`. */
  ask(): Settings[] {
    this.drawn ??= Array.from({ length: this.plan.pop }, () => {
      const one = { kp: 0, kd: 0, speed: 0 };
      for (const name of NAMES) {
        const [lo, hi] = this.plan.ranges[name];
        one[name] = Math.min(hi, Math.max(lo, this.guess[name] + this.rng.gauss(this.spread[name])));
      }
      return one;
    });
    return this.drawn;
  }

  /** What the round's runs were worth, and how far each drove, in the order `ask` gave them. */
  tell(scores: ArrayLike<number>, moved: ArrayLike<number>): void {
    const round = this.ask().map((settings, i) => ({ settings, score: scores[i], moved: moved[i] }));
    this.rounds.push(round);
    this.drawn = null;
    round.forEach((run, index) => {
      if (this.best === null || better(run, this.best)) this.best = { ...run, round: this.rounds.length - 1, index };
    });
    const kept = [...round].sort((a, b) => b.score - a.score || a.moved - b.moved).slice(0, this.plan.keep);
    for (const name of NAMES) {
      const [lo, hi] = this.plan.ranges[name];
      const mean = kept.reduce((sum, run) => sum + run.settings[name], 0) / kept.length;
      const spread = Math.sqrt(kept.reduce((sum, run) => sum + (run.settings[name] - mean) ** 2, 0) / kept.length);
      this.guess = { ...this.guess, [name]: mean };
      this.spread = { ...this.spread, [name]: Math.max(LEAST_SPREAD * (hi - lo), spread) };
    }
  }
}
