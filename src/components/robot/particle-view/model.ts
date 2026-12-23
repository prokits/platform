/**
 * The particle filter of lesson 7.5, one press at a time, with no React. A rover the learner cannot see wanders a
 * room it has a map of. A few hundred guesses of its pose are moved as its wheels say, weighed against its scan,
 * and resampled so the heavy ones are copied and the light ones dropped.
 *
 * The arithmetic is the simulator's (`predict`, `weigh`, `resample` in `@/lib/sim`): the same rule as the lesson's
 * Python, a guess's weight being the product of a bell-shaped score for each reading it is checked against.
 */
import {
  type CompiledWorld,
  type Particles,
  type Pose,
  type RoverNoise,
  type RoverParams,
  type World,
  DEFAULT_ROVER,
  Rover,
  compileWorld,
  createParticles,
  createRng,
  estimate,
  predict,
  resample,
  ticksToDistance,
  weigh,
} from "@/lib/sim";

export type ParticleSetup = {
  world: World;
  params?: Partial<RoverParams>;
  noise?: RoverNoise;
  /** Readings in one full scan, evenly spaced, the first straight ahead. */
  scanner: number;
  /** Which of those readings a guess is scored against. */
  beams: number[];
  /** How many guesses. */
  count: number;
  /** How far, m, a reading may be from what a guess expects and still score well. */
  spread: number;
  /** Guesses replaced by fresh random ones at every resample. */
  fresh: number;
  /** Where the hidden rover starts. */
  start: Pose;
  /** Seconds the rover wanders between rounds. */
  step: number;
  seed: number;
  /** The cloud has gathered when nine guesses in ten are within this far, m, of its middle. Defaults to 0.1. */
  gathered?: number;
};

/** Each guess's own wobble at every move: m in x and in y, rad in heading. As the lesson's code. */
export const WOBBLE = { position: 0.01, heading: 0.02 };
/**
 * How the hidden rover wanders. It drives forward at `speed` m/s until its scan shows something within `near` m in
 * the strip of floor it is about to cover (its own width and `margin` m each side), then turns on the spot at `turn`
 * rad/s, toward the more open side, until that strip is clear for `clear` m. It looks every `look` s.
 *
 * It must never touch anything: a rover pushing on a sofa turns its wheels without moving, the guesses drive on
 * through the sofa, and the cloud leaves the rover for good. The simple wander of the first chapters, which looks
 * straight ahead only, clips corners.
 */
export const WANDER = { speed: 0.25, near: 0.35, clear: 0.55, margin: 0.05, turn: 1.6, look: 0.05 };
/** Unless a setup says otherwise, the cloud has gathered when nine guesses in ten are within this far, m, of its middle. */
export const GATHERED = 0.1;
/** A gathered cloud is on the rover when its middle is within this far, m, of it. */
export const ON_ROVER = 0.1;

const DT = 0.01;

export type Cloud = { x: Float32Array; y: Float32Array; theta: Float32Array };

const copyOf = (p: Cloud): Cloud => ({ x: Float32Array.from(p.x), y: Float32Array.from(p.y), theta: Float32Array.from(p.theta) });

/** The next press: move, then weigh, then resample, then move again. */
export type Press = "move" | "weigh" | "resample";

export class ParticleRun {
  readonly setup: ParticleSetup;
  readonly cw: CompiledWorld;
  /** The angle of each scored reading from straight ahead, rad. */
  readonly angles: number[];
  rover: Rover;
  particles: Particles;
  /** Full rounds of move, weigh and resample done. */
  round = 0;
  next: Press = "move";
  /** The latest full scan from the real rover; null before the first weigh. */
  scan: number[] | null = null;
  /** Where every guess was before the last press that moved it, for drawing it on its way. */
  from: Cloud;
  /** After a resample: the guess each one copies, as an index into `from`, or -1 for a fresh guess. */
  parents: Int32Array;
  /** After a resample: which copy of its parent a guess is, counting from 0. */
  copy: Int32Array;
  /** What the wheels reported for the last move: metres forward and radians turned. */
  wheels = { forward: 0, turn: 0 };
  /** The share of all the weight the heaviest guess holds after the last weigh; 1 / count when they are equal. */
  heaviest: number;
  /** The first round at whose end the cloud had gathered, or 0. */
  gatheredAt = 0;
  /** The first round at whose end the cloud had gathered on the rover, or 0. */
  landedAt = 0;
  private readonly rng;
  private ticks: [number, number];
  /** Simulation steps taken, for looking every few of them. */
  private steps = 0;
  /** 1 while the rover is turning left out of something's way, -1 turning right, 0 driving on. */
  private turning = 0;

  constructor(setup: ParticleSetup) {
    this.setup = setup;
    const world = { ...setup.world, start: setup.start };
    this.cw = compileWorld(world);
    this.angles = setup.beams.map((i) => (i / setup.scanner) * Math.PI * 2);
    this.rover = new Rover(world, setup.params, setup.noise, setup.seed);
    this.rng = createRng(setup.seed);
    this.particles = createParticles(setup.count, this.cw, this.rng);
    this.ticks = this.rover.encoders();
    this.from = copyOf(this.particles);
    this.parents = new Int32Array(this.particles.n).map((_, i) => i);
    this.copy = new Int32Array(this.particles.n);
    this.heaviest = 1 / this.particles.n;
  }

  get count(): number {
    return this.particles.n;
  }

  /** Do the next step, whichever it is. */
  press(): Press {
    const did = this.next;
    if (did === "move") this.move();
    else if (did === "weigh") this.weigh();
    else this.resample();
    return did;
  }

  /** The rover looks round and sets its wheels: straight on, or turning away from whatever is in its way. */
  private steer(): void {
    const { scanner, params } = this.setup;
    const all = { ...DEFAULT_ROVER, ...params };
    const scan = this.rover.scan(scanner);
    const half = all.bodyRadius + WANDER.margin;
    const far = this.turning ? WANDER.clear : WANDER.near;
    let blocked = false;
    let left = 0;
    let right = 0;
    for (let i = 0; i < scanner; i++) {
      const angle = (i / scanner) * Math.PI * 2;
      const range = Math.min(scan[i], all.rangeMax);
      const ahead = range * Math.cos(angle);
      const side = range * Math.sin(angle);
      if (ahead > 0 && ahead < far && Math.abs(side) < half) blocked = true;
      if (Math.sin(angle) > 0.1) left += range;
      else if (Math.sin(angle) < -0.1) right += range;
    }
    if (!blocked) {
      this.turning = 0;
      this.rover.setTwist(WANDER.speed, 0);
      return;
    }
    if (!this.turning) this.turning = left >= right ? 1 : -1;
    this.rover.setTwist(0, this.turning * WANDER.turn);
  }

  /** The rover wanders on unseen, and every guess moves as its wheel counts say, each with its own wobble. */
  move(): void {
    const { step } = this.setup;
    const every = Math.max(1, Math.round(WANDER.look / DT));
    for (let t = 0; t < step - 1e-9; t += DT) {
      if (this.steps++ % every === 0) this.steer();
      this.rover.step(DT);
    }
    const now = this.rover.encoders();
    const params = { ...DEFAULT_ROVER, ...this.setup.params };
    const left = ticksToDistance(now[0] - this.ticks[0], params);
    const right = ticksToDistance(now[1] - this.ticks[1], params);
    this.ticks = now;
    this.wheels = { forward: (left + right) / 2, turn: (right - left) / params.wheelBase };
    this.from = copyOf(this.particles);
    const root = Math.sqrt(step);
    predict(this.particles, this.wheels.forward / step, this.wheels.turn / step, step, { position: WOBBLE.position / root, heading: WOBBLE.heading / root }, this.rng);
    this.next = "weigh";
  }

  /** The rover scans, and every guess is weighed by how well it explains the readings it is scored against. */
  weigh(): void {
    this.scan = this.rover.scan(this.setup.scanner);
    const scored = this.setup.beams.map((i) => this.scan![i]);
    const maxRange = this.setup.params?.rangeMax ?? DEFAULT_ROVER.rangeMax;
    weigh(this.particles, this.cw, scored, this.angles, maxRange, this.setup.spread);
    let top = 0;
    for (let i = 0; i < this.particles.n; i++) top = Math.max(top, this.particles.weight[i]);
    this.heaviest = top;
    this.next = "resample";
  }

  /** A new set the same size: each pick falls on a guess in proportion to its weight. */
  resample(): void {
    const n = this.particles.n;
    this.from = copyOf(this.particles);
    const fraction = Math.min(1, Math.max(0, this.setup.fresh / n));
    resample(this.particles, this.rng, fraction > 0 ? { fraction, world: this.cw } : undefined, this.parents);
    const seen = new Map<number, number>();
    for (let m = 0; m < n; m++) {
      const parent = this.parents[m];
      const rank = parent < 0 ? 0 : (seen.get(parent) ?? 0);
      this.copy[m] = rank;
      if (parent >= 0) seen.set(parent, rank + 1);
    }
    this.heaviest = 1 / n;
    this.round += 1;
    if (this.reach() < (this.setup.gathered ?? GATHERED)) {
      if (!this.gatheredAt) this.gatheredAt = this.round;
      if (!this.landedAt && this.miss() < ON_ROVER) this.landedAt = this.round;
    }
    this.next = "move";
  }

  /** How many different guesses the last resample kept. */
  kept(): number {
    return new Set(Array.from(this.parents).filter((i) => i >= 0)).size;
  }

  /** The radius, m, round the middle of the cloud that holds nine guesses in ten. */
  reach(): number {
    const { n, x, y } = this.particles;
    let mx = 0;
    let my = 0;
    for (let i = 0; i < n; i++) {
      mx += x[i];
      my += y[i];
    }
    mx /= n;
    my /= n;
    const far = Array.from({ length: n }, (_, i) => Math.hypot(x[i] - mx, y[i] - my)).sort((a, b) => a - b);
    return far[Math.floor(0.9 * (n - 1))];
  }

  /** The cloud's average pose. */
  estimate(): Pose {
    const e = estimate(this.particles);
    return { x: e.x, y: e.y, theta: e.theta };
  }

  /** How far the cloud's average is from the real rover, m. */
  miss(): number {
    const e = this.estimate();
    return Math.hypot(e.x - this.rover.pose.x, e.y - this.rover.pose.y);
  }
}

/** Where copy number `rank` of a guess is drawn, as an offset in metres: a sunflower head, so copies fan out evenly. */
export function fan(rank: number, spacing = 0.004): { x: number; y: number } {
  if (rank <= 0) return { x: 0, y: 0 };
  const r = spacing * Math.sqrt(rank);
  const a = rank * 2.399963;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}
