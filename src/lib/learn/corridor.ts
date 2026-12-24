import { type CompiledWorld, type Obstacle, type Pose, type RayWorld, type Rng, type RoverNoise, type RoverParams, type World, Rover, clearanceAt, compileWorld, packWorld, rayRange, streamFor } from "@/lib/sim";
import { INPUTS, MAX_TURN, SIGHT } from "./network";
import { type Route, onRoute, routePoint } from "./route";

/**
 * A rover driven round a corridor at a steady speed, with only the steering to decide (widgets.md S30, S32): the world a
 * run is in, what the network sees of it, and how a run is judged. The course's own rover and scanner do the driving and
 * the seeing. No React here, so a test can hold every number the lessons quote.
 */

/** The steady speed, m/s. */
export const SPEED = 0.25;
/** The simulator's step, s: the course's own (SIM_DT). */
export const DT = 0.01;
/** Simulator steps between two decisions: 20 decisions a second. */
export const HOLD = 5;
/** Seconds between two decisions, and between two examples. */
export const DECISION = DT * HOLD;
/** A run that has not got round by now has failed, s. */
export const TIME_LIMIT = 40;

/** The five scanner beams the network sees, of the scanner's 36: right, 40° right, ahead, 40° left, left. */
export const BEAMS = [27, 32, 0, 4, 9] as const;
export const BEAM_NAMES = ["Right", "40° right", "Ahead", "40° left", "Left"] as const;
/** The beams' directions, from straight ahead to the left, rad. */
export const BEAM_ANGLES = BEAMS.map((beam) => (beam / 36) * Math.PI * 2);

/** A corridor to drive round: the room, and its middle line in driving order. */
export type Corridor = {
  name: string;
  title: string;
  world: World;
  route: Route;
  /** Scanner noise, m. */
  noise: number;
};

/* -------------------------------------------------------------------------- */
/*  Varied worlds                                                             */
/* -------------------------------------------------------------------------- */

/** How a world differs from the one the driving was done in. */
export type Variation = {
  /** Every wall and block edge has moved by up to this much; the world as it stands. */
  world: World;
  /** Scanner noise, m. */
  noise: number;
  /** The share of readings that are lost, and read as nothing in range. */
  lost: number;
  /** Every reading is multiplied by this. */
  scale: number;
  /** Wheel slip, as `RoverNoise.wheelSlip`. */
  slip: number;
  /** Motor lag, s. */
  lag: number;
  /** The network gets the readings of the decision before. */
  late: boolean;
};

/**
 * How different a varied world can be. `shift` is how far a wall moves, m; `lag` is in seconds; `late` is the share of
 * worlds whose readings come one decision late. Now and then, about once in `skidEvery` seconds, a wheel skids and the
 * rover turns by up to `skid` radians within a tenth of a second: what a network that never saw a recovery cannot undo.
 */
export const VARIED = { shift: 0.02, noise: 0.02, lost: 0.03, scale: 0.03, slip: 0.02, lag: [0.03, 0.1] as const, late: 0.5, skid: Math.PI / 6, skidEvery: 4 };
/** Simulator steps a skid lasts. */
const SKID_STEPS = 10;

/** Moves every wall by up to `by`. Edges in one line are one wall, so an L made of two blocks stays an L. */
function shifted(world: World, rng: Rng, by: number): World {
  const moves = new Map<string, number>();
  const move = (axis: "x" | "y", at: number): number => {
    const key = `${axis}${at.toFixed(3)}`;
    if (!moves.has(key)) moves.set(key, rng.range(-by, by));
    return at + moves.get(key)!;
  };
  const b = world.bounds;
  const bounds = { minX: move("x", b.minX), maxX: move("x", b.maxX), minY: move("y", b.minY), maxY: move("y", b.maxY) };
  const obstacles = world.obstacles.map((o): Obstacle => {
    if (o.kind !== "rect" || o.angle) return o;
    const x0 = move("x", o.x - o.w / 2);
    const x1 = move("x", o.x + o.w / 2);
    const y0 = move("y", o.y - o.h / 2);
    const y1 = move("y", o.y + o.h / 2);
    return { ...o, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  });
  return { ...world, bounds, obstacles };
}

/** The world number `seed`: a little different from the clean one in everything a real floor differs in. */
export function varied(corridor: Corridor, seed: number): Variation {
  const rng = streamFor(seed, "varied-world");
  const world = shifted(corridor.world, rng, VARIED.shift);
  const scale = rng.range(1 - VARIED.scale, 1 + VARIED.scale);
  const lag = rng.range(VARIED.lag[0], VARIED.lag[1]);
  const late = rng.next() < VARIED.late;
  return { world, noise: VARIED.noise, lost: VARIED.lost, scale, slip: VARIED.slip, lag, late };
}

/* -------------------------------------------------------------------------- */
/*  Starts                                                                    */
/* -------------------------------------------------------------------------- */

/** A start: a place along the route, moved up to `off` m to either side and turned up to `turn` radians from the route's direction, all drawn from the seed. */
export function startOn(route: Route, seed: number, off: number, turn: number): Pose {
  const rng = streamFor(seed, "start-on-route");
  const at = routePoint(route, rng.next() * route.length);
  const aside = rng.range(-off, off);
  const theta = at.theta + rng.range(-turn, turn);
  return { x: at.x - Math.sin(at.theta) * aside, y: at.y + Math.cos(at.theta) * aside, theta };
}

/* -------------------------------------------------------------------------- */
/*  A drive                                                                   */
/* -------------------------------------------------------------------------- */

const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

export type Outcome = "round" | "touched" | "late";

/** The rover in its corridor. Whoever steers calls `steer` as often as they like and `step` for every hundredth of a second. */
export class CorridorDrive {
  readonly corridor: Corridor;
  readonly rover: Rover;
  readonly variation: Variation | null;
  /** The room as it stands: the varied one, in a varied world. */
  readonly world: World;
  private readonly compiled: CompiledWorld;
  private readonly rays: RayWorld;
  private readonly senses: Rng;
  private before: Float64Array | null = null;
  /** A skid under way: the turn it adds in each step, rad, and the steps it still lasts. */
  private skid = 0;
  private skidding = 0;
  /** Along the route since the drive began, m: 0 at the start, negative behind it. */
  progress = 0;
  private lastS: number;
  /** How far to the left of the middle line, m, and how far turned to the left of its direction, rad. */
  off = 0;
  heading = 0;
  /** From the rover's outline to the nearest wall, m. */
  nearest = 0;
  steps = 0;
  /** The turn being asked for, rad/s. */
  turn = 0;
  /** What the wheels add to it by themselves, rad/s: they are never quite equal. Nobody asked for it, so no example says so. */
  pull = 0;
  /** The five readings of the last look, m, for drawing. */
  seen: Float64Array | null = null;

  constructor(corridor: Corridor, options: { start?: Pose; seed?: number; variation?: Variation | null } = {}) {
    const { start = corridor.route.start, seed = 1, variation = null } = options;
    this.corridor = corridor;
    this.variation = variation;
    this.world = { ...(variation?.world ?? corridor.world), start };
    const params: Partial<RoverParams> = variation ? { motorTau: variation.lag, brakeTau: variation.lag / 3 } : {};
    const noise: RoverNoise = variation ? { wheelSlip: variation.slip } : {};
    this.rover = new Rover(this.world, params, noise, (Math.imul(seed, 0x9e3779b1) ^ 0x51ed) >>> 0);
    this.compiled = compileWorld(this.world);
    this.rays = packWorld(this.compiled);
    this.senses = streamFor(seed, "scanner");
    this.lastS = onRoute(corridor.route, start).s;
    this.place();
  }

  /** Seconds since the drive began. */
  get time(): number {
    return this.steps * DT;
  }

  get touched(): boolean {
    return this.rover.bumper;
  }

  /** True when a decision is due: every fifth step, 20 times a second. */
  get due(): boolean {
    return this.steps % HOLD === 0;
  }

  /** What the network sees now: the five readings, m, each at most 1. In a varied world, noisier, scaled, some lost and perhaps one decision old. Call it once per decision, no more and no less: it draws the run's random numbers. */
  look(): Float64Array {
    const { pose } = this.rover;
    const { variation, senses } = this;
    if (variation && senses.next() < DECISION / VARIED.skidEvery) {
      this.skid = senses.range(-VARIED.skid, VARIED.skid) / SKID_STEPS;
      this.skidding = SKID_STEPS;
    }
    const seen = new Float64Array(INPUTS);
    const noise = variation?.noise ?? this.corridor.noise;
    for (let i = 0; i < INPUTS; i++) {
      const max = this.rover.params.rangeMax;
      const far = rayRange(this.rays, pose.x, pose.y, pose.theta + BEAM_ANGLES[i], max);
      let reading = Math.min(max, Math.max(0, far * (variation?.scale ?? 1) + senses.gauss(noise)));
      if (variation && senses.next() < variation.lost) reading = max;
      // To a tenth of a millimetre: the last digits of a sine differ from browser to browser, and are cut off here.
      seen[i] = Math.round(Math.min(SIGHT, reading) * 1e4) / 1e4;
    }
    this.seen = seen;
    if (!variation?.late) return seen;
    const old = this.before ?? seen;
    this.before = seen;
    return old;
  }

  /** Ask for a turn, rad/s. The speed is always the same. */
  steer(turn: number): void {
    this.turn = Math.max(-MAX_TURN, Math.min(MAX_TURN, turn));
    this.rover.setTwist(SPEED, this.turn + this.pull);
  }

  step(): void {
    if (this.skidding > 0) {
      this.skidding -= 1;
      this.rover.knock(this.skid);
    }
    this.rover.step(DT);
    this.steps += 1;
    this.place();
  }

  /** Set the rover down somewhere else on the route, at rest. How far it has come is taken back with it. */
  setDown(pose: Pose): void {
    this.rover.place(pose);
    this.place();
  }

  private place(): void {
    const { route } = this.corridor;
    const { pose } = this.rover;
    const at = onRoute(route, pose);
    let moved = at.s - this.lastS;
    if (moved > route.length / 2) moved -= route.length;
    if (moved < -route.length / 2) moved += route.length;
    this.progress += moved;
    this.lastS = at.s;
    this.off = at.off;
    this.heading = wrap(pose.theta - routePoint(route, at.s).theta);
    this.nearest = clearanceAt(this.rays, pose.x, pose.y) - this.rover.params.bodyRadius;
  }

  /** How the run came out, or null while it is still going: once round and back past the start without a touch, within 40 s. */
  outcome(): Outcome | null {
    if (this.touched) return "touched";
    if (this.progress >= this.corridor.route.length) return "round";
    return this.steps * DT >= TIME_LIMIT - 1e-9 ? "late" : null;
  }
}

/** The point of the nearest wall or block to a place in a room: where a rover standing there touches. */
export function nearestSpot(world: World, at: { x: number; y: number }): { x: number; y: number } {
  const { minX, maxX, minY, maxY } = world.bounds;
  const spots = [
    { x: minX, y: at.y },
    { x: maxX, y: at.y },
    { x: at.x, y: minY },
    { x: at.x, y: maxY },
  ];
  for (const o of world.obstacles) {
    if (o.kind !== "rect") continue;
    spots.push({ x: Math.min(o.x + o.w / 2, Math.max(o.x - o.w / 2, at.x)), y: Math.min(o.y + o.h / 2, Math.max(o.y - o.h / 2, at.y)) });
  }
  let best = spots[0];
  for (const spot of spots) if (Math.hypot(spot.x - at.x, spot.y - at.y) < Math.hypot(best.x - at.x, best.y - at.y)) best = spot;
  return best;
}
