import type { Vec2 } from "@/lib/math/vec";
import { closestOnSegment } from "@/lib/math/vec";
import { type Rover, type World, worldSegments } from "@/lib/sim";

/** Sensor values are sampled for display this many steps apart (20 times a second), so noisy readings do not flicker. */
const SAMPLE_EVERY = 5;
const CONTACT_LIMIT = 40;
/** A wheel turning slower than this counts as stopped, m/s. */
const STILL_SPEED = 0.01;

/**
 * What a widget notices about one run of a rover, beyond what the rover itself keeps: separate touches and
 * where they were, how long it has been standing still, and sensor readings sampled at a steady rate.
 * Make a new one for every run and call `observe` after every step.
 */
export type DriveWatch = {
  /** Separate touches: pressing against something for a second is one touch, not a hundred. */
  touches: number;
  /** Where each touch was, on the thing it touched. */
  contacts: Vec2[];
  /** Simulated time of the last step spent pressed against something, s. 0 if it never has been. */
  lastContact: number;
  /** How long both wheels have been stopped, s. */
  still: number;
  /** Front distance reading, m, as of the last sample. */
  range: number;
  /** Floor brightness under each line sensor, left to right, as of the last sample. */
  line: number[];
  steps: number;
  pressed: boolean;
};

export function createDriveWatch(rover: Rover): DriveWatch {
  return { touches: 0, contacts: [], lastContact: 0, still: 0, range: rover.range(), line: rover.line(), steps: 0, pressed: false };
}

/** When the last scripted obstacle in the room stops moving, s. 0 if nothing moves, Infinity if something moves in a loop. */
export function motionEnd(world: World): number {
  let end = 0;
  for (const o of world.obstacles) {
    if (!o.motion || o.motion.keys.length === 0) continue;
    if (o.motion.loop) return Infinity;
    end = Math.max(end, o.motion.keys[o.motion.keys.length - 1][0]);
  }
  return end;
}

/** The point on the room's walls and obstacles nearest to `p`. */
export function nearestSurface(world: World, p: Vec2): Vec2 {
  let best: Vec2 = p;
  let bestDistance = Infinity;
  for (const s of worldSegments(world)) {
    const c = closestOnSegment(p, s.a, s.b);
    if (c.distance < bestDistance) {
      bestDistance = c.distance;
      best = c.point;
    }
  }
  for (const o of world.obstacles) {
    if (o.kind !== "circle") continue;
    const d = Math.hypot(p.x - o.x, p.y - o.y);
    if (d - o.r < bestDistance && d > 1e-9) {
      bestDistance = d - o.r;
      best = { x: o.x + ((p.x - o.x) / d) * o.r, y: o.y + ((p.y - o.y) / d) * o.r };
    }
  }
  return best;
}

/** Call after every simulation step of length `dt`. */
export function observe(watch: DriveWatch, rover: Rover, dt: number): void {
  watch.steps += 1;
  if (rover.bumper) {
    if (!watch.pressed) {
      watch.touches += 1;
      watch.contacts.push(nearestSurface(rover.scene, rover.pose));
      if (watch.contacts.length > CONTACT_LIMIT) watch.contacts.shift();
    }
    watch.lastContact = rover.time;
  }
  watch.pressed = rover.bumper;
  watch.still = Math.abs(rover.left) < STILL_SPEED && Math.abs(rover.right) < STILL_SPEED ? watch.still + dt : 0;
  if (watch.steps % SAMPLE_EVERY === 0) {
    watch.range = rover.range();
    watch.line = rover.line();
  }
}
