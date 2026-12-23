/**
 * The scan view's model: what a rover's ring of distance readings is, from a given spot in a room, and which
 * reading points where. No React in here, so it can be tested by itself (scripts/test-scan-view.mjs).
 */
import type { RoverScene } from "@/lib/python/types";
import { type Pose, Rover, type World, compileWorld, discCollides } from "@/lib/sim";
import { createRng } from "@/lib/sim/rng";
import type { Vec2 } from "@/lib/math/vec";

export type Beam = {
  /** Its place in the list: scan[index]. */
  index: number;
  /** Which way it points, degrees round from straight ahead, counter-clockwise: 90 is to the rover's left. */
  angle: number;
  /** The reading, m. */
  distance: number;
  /** False when nothing was in reach: the reading is the scanner's longest. */
  hit: boolean;
  /** Where the reading puts the thing it saw (or the end of its reach), in the room. */
  end: Vec2;
};

export type Scan = {
  beams: Beam[];
  /** What the front distance sensor says, m: robot.range(). It starts at the front of the body, not the centre. */
  front: number;
  /** The scanner's longest reading, m. */
  reach: number;
};

/** The rover's scanner and front sensor, to be asked what they read from any spot. */
export class Scanner {
  readonly count: number;
  readonly reach: number;
  readonly world: World;
  private rover: Rover;
  /** One fixed wobble for each beam, m, so that a rover standing still reads the same numbers twice. */
  private wobble: number[];
  private solid;

  constructor(scene: RoverScene, params: Rover["params"], count = 36, noise = 0.01, seed = 4) {
    this.count = count;
    this.world = scene.world;
    // The sensors are asked for what they read this instant: no clock of their own, no glitches.
    this.rover = new Rover(scene.world, { ...params, rangeRate: 0, rangeLatency: 0, rangeOutliers: undefined }, {}, seed);
    this.reach = this.rover.params.rangeMax;
    const rng = createRng(seed);
    this.wobble = Array.from({ length: count }, () => rng.gauss(noise));
    this.solid = compileWorld(scene.world);
  }

  /** What the scanner and the front sensor read with the rover at `pose`. */
  at(pose: Pose): Scan {
    this.rover.place(pose);
    const exact = this.rover.scan(this.count, this.reach);
    const beams = exact.map((d, index): Beam => {
      const hit = d < this.reach - 1e-6;
      const distance = hit ? Math.min(this.reach, Math.max(0, d + this.wobble[index])) : this.reach;
      const angle = (index * 360) / this.count;
      const a = pose.theta + (angle * Math.PI) / 180;
      return { index, angle, distance, hit, end: { x: pose.x + Math.cos(a) * distance, y: pose.y + Math.sin(a) * distance } };
    });
    return { beams, front: this.rover.range(), reach: this.reach };
  }

  /** Whether the rover's body fits at a spot: inside the room and clear of everything in it. */
  fits(p: Vec2): boolean {
    const r = this.rover.params.bodyRadius;
    const b = this.world.bounds;
    if (p.x < b.minX + r || p.x > b.maxX - r || p.y < b.minY + r || p.y > b.maxY - r) return false;
    return !discCollides(this.solid, p, r);
  }
}

/** The smallest turn between two directions, degrees: 350 and 10 are 20 apart. */
export function apart(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}

/** The beam that points nearest to an angle, degrees round from straight ahead. */
export function beamAt(angle: number, count: number): number {
  const step = 360 / count;
  return ((Math.round(angle / step) % count) + count) % count;
}

/** Which way an angle points, in the rover's own words. */
export function direction(angle: number): string {
  const a = ((angle % 360) + 360) % 360;
  if (a < 1 || a > 359) return "straight ahead";
  if (Math.abs(a - 90) < 1) return "to the left";
  if (Math.abs(a - 180) < 1) return "straight behind";
  if (Math.abs(a - 270) < 1) return "to the right";
  if (a < 90) return "ahead and to the left";
  if (a < 180) return "behind and to the left";
  if (a < 270) return "behind and to the right";
  return "ahead and to the right";
}

/** The angle of a point in the room as the rover sees it, degrees round from straight ahead, 0 to 360. */
export function bearing(pose: Pose, point: Vec2): number {
  const a = ((Math.atan2(point.y - pose.y, point.x - pose.x) - pose.theta) * 180) / Math.PI;
  return ((a % 360) + 360) % 360;
}

/** The nearest reading that hit something, or null when every beam ran out. */
export function nearest(beams: Beam[]): Beam | null {
  let best: Beam | null = null;
  for (const b of beams) if (b.hit && (best === null || b.distance < best.distance)) best = b;
  return best;
}

/** A reading as a program would print it. */
export const shown = (distance: number): string => distance.toFixed(2);
