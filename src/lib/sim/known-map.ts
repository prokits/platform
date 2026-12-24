/**
 * What a robot can be told about a room before it looks round it: a pose on open floor, drawn at random, and the
 * scan a perfect scanner would give from any pose on the map (widgets.md S24, api-requests.md A8).
 * The learner's `task.random_pose()` and `task.scan_at(pose)` are these. No React and no Python.
 */
import type { Pose } from "./diffdrive";
import { type Rng, createRng } from "./rng";
import { type RayWorld, clearanceAt, insideSolid, packWorld } from "./sensors";
import { type World, compileWorld, dropDistance } from "./world";

/** How far a pose drawn at random keeps its centre from walls, objects and floor that ends, m. */
export const OPEN_CLEARANCE = 0.15;

/** Draws of a pose before giving up on a room: enough for one with a hundredth of its floor open. */
const TRIES = 4000;

/**
 * One random stream of a run, apart from the simulator's own noise and from Python's `random`: naming a `purpose`
 * gives each use a stream of its own, so drawing a start does not change what the sensors read.
 */
export function streamFor(seed: number, purpose: string): Rng {
  let salt = 2166136261;
  for (let i = 0; i < purpose.length; i++) salt = Math.imul(salt ^ purpose.charCodeAt(i), 16777619);
  return createRng((Math.imul(seed, 0x9e3779b1) ^ salt) >>> 0);
}

/** Open floor to draw poses from. Pack a room once and draw as often as needed. */
export class OpenFloor {
  private readonly world: World;
  private readonly rays: RayWorld;
  private readonly clearance: number;

  constructor(world: World, clearance = OPEN_CLEARANCE) {
    this.world = world;
    this.rays = packWorld(compileWorld(world));
    this.clearance = clearance;
  }

  /** True when a rover's centre at (x, y) is at least the clearance from everything. */
  isOpen(x: number, y: number): boolean {
    return !insideSolid(this.rays, x, y) && clearanceAt(this.rays, x, y) >= this.clearance && (this.world.drops ?? []).every((drop) => dropDistance(drop, { x, y }) >= this.clearance);
  }

  /** A pose drawn evenly over the open floor, facing anywhere from -π to π. Null when the room has no floor that open. */
  pose(rng: Rng): Pose | null {
    const b = this.world.bounds;
    for (let i = 0; i < TRIES; i++) {
      const x = rng.range(b.minX, b.maxX);
      const y = rng.range(b.minY, b.maxY);
      if (this.isOpen(x, y)) return { x, y, theta: rng.range(-Math.PI, Math.PI) };
    }
    return null;
  }
}

/**
 * The scan a perfect scanner would give from any pose in a room: the beams of `Rover.scan` (evenly spaced,
 * counter-clockwise from straight ahead, from the centre of the body), with no noise. It knows the walls and the
 * things that stand still. Glass is not there for it, as it is not for the scanner, and neither is anything that moves
 * or that only turns up later.
 *
 * Exact, and quick enough to be called half a million times a run: everything that is the same for every beam from
 * one pose is worked out once.
 */
export class MapScanner {
  readonly beams: number;
  readonly maxRange: number;
  private readonly rays: RayWorld;
  /** The direction of each beam relative to the heading. */
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  /** Per edge, from the pose in hand: the vector to its first end, its own vector, and their cross product. */
  private readonly edges: Float64Array;
  /** Per circle: the vector from its centre to the pose, and how far outside it the pose is, squared. */
  private readonly rounds: Float64Array;

  constructor(world: World, beams: number, maxRange: number) {
    this.beams = beams;
    this.maxRange = maxRange;
    this.rays = packWorld(compileWorld({ ...world, obstacles: world.obstacles.filter((o) => o.glass !== true && o.motion === undefined && o.appears === undefined) }));
    this.cos = Float64Array.from({ length: beams }, (_, i) => Math.cos((i / beams) * Math.PI * 2));
    this.sin = Float64Array.from({ length: beams }, (_, i) => Math.sin((i / beams) * Math.PI * 2));
    this.edges = new Float64Array((this.rays.segments.length / 4) * 5);
    this.rounds = new Float64Array(this.rays.circles.length);
  }

  /** Fill `out` with the distances from a pose. Inside something solid, or outside the walls, every one is 0. */
  scanAt(x: number, y: number, theta: number, out: Float64Array | number[]): void {
    const { beams, maxRange, rays, cos, sin, edges, rounds } = this;
    if (insideSolid(rays, x, y)) {
      for (let k = 0; k < beams; k++) out[k] = 0;
      return;
    }
    const seg = rays.segments;
    let ne = 0;
    for (let i = 0; i < seg.length; i += 4) {
      const ax = seg[i] - x;
      const ay = seg[i + 1] - y;
      const ex = seg[i + 2] - seg[i];
      const ey = seg[i + 3] - seg[i + 1];
      edges[ne] = ax;
      edges[ne + 1] = ay;
      edges[ne + 2] = ex;
      edges[ne + 3] = ey;
      edges[ne + 4] = ax * ey - ay * ex;
      ne += 5;
    }
    const circ = rays.circles;
    for (let i = 0; i < circ.length; i += 3) {
      const ox = x - circ[i];
      const oy = y - circ[i + 1];
      rounds[i] = ox;
      rounds[i + 1] = oy;
      rounds[i + 2] = ox * ox + oy * oy - circ[i + 2] * circ[i + 2];
    }
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    for (let k = 0; k < beams; k++) {
      const dx = c * cos[k] - s * sin[k];
      const dy = s * cos[k] + c * sin[k];
      let best = maxRange;
      for (let i = 0; i < ne; i += 5) {
        const denom = dx * edges[i + 3] - dy * edges[i + 2];
        if (denom < 1e-12 && denom > -1e-12) continue;
        const t = edges[i + 4] / denom;
        if (t < 0 || t >= best) continue;
        const u = (edges[i] * dy - edges[i + 1] * dx) / denom;
        if (u >= 0 && u <= 1) best = t;
      }
      for (let i = 0; i < circ.length; i += 3) {
        const b = rounds[i] * dx + rounds[i + 1] * dy;
        const disc = b * b - rounds[i + 2];
        if (disc < 0) continue;
        const root = Math.sqrt(disc);
        const t = -b - root >= 0 ? -b - root : -b + root;
        if (t >= 0 && t < best) best = t;
      }
      out[k] = best;
    }
  }
}
