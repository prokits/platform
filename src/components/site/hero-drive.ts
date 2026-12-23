import { type Vec2, angleDiff, angleOf, clamp, sub } from "@/lib/math/vec";
import { type Rover, type World as SimWorld, room } from "@/lib/sim";

/**
 * The landing page's rover: its arena, the tour it takes by itself, and the few lines that drive it.
 * Kept apart from the component so the driving can be run without a browser (scripts/test-hero.mjs).
 */

// A table-top arena, small enough that the rover is a character in it and not a dot.
export const ARENA: SimWorld = {
  bounds: room(2.4, 1.5),
  obstacles: [
    { kind: "circle", x: -0.3, y: 0.22, r: 0.13 },
    { kind: "rect", x: 0.5, y: -0.1, w: 0.32, h: 0.22, angle: 0.35 },
  ],
  start: { x: -0.94, y: -0.45, theta: 0.4 },
};

/** Where the target goes by itself until the visitor takes over. All are in open floor. */
export const TOUR: Vec2[] = [
  { x: 0.86, y: 0.42 },
  { x: 0.1, y: -0.46 },
  { x: -0.84, y: 0.42 },
  { x: 0.88, y: -0.46 },
  { x: -0.7, y: -0.4 },
];

export const CRUISE = 0.36; // m/s
export const GAIN = 2.4; // turn rate per radian of heading error
export const ARRIVE = 0.07; // m
/** Straight ahead, 30° left, 30° right, out of the ring of 36: the three beams the page draws. */
export const RAYS = [0, 3, 33] as const;
export const LOOK = 0.5; // m

const BEAMS = 36;
/** How far ahead a way must be clear before the rover takes it, m. */
const AHEAD = 0.42;
/** Room kept between the body and anything it passes, m. */
const MARGIN = 0.035;
/** Ways it considers, as turns away from the straight line to the target: 0, ±12°, ±24° … */
const FAN = Array.from({ length: 15 }, (_, k) => (k * 12 * Math.PI) / 180);

export type HeroReading = { error: number; v: number; w: number; distance: number; scan: number[] };

/**
 * Steer toward a target with one line of feedback, and go round what the ring of distance beams sees.
 *
 * Every step it looks for the direction nearest the target's that has nothing in it: for each beam that hit
 * something, is that point inside the lane the body would sweep? It then feeds the heading error to that
 * direction through the same proportional rule. It remembers which side it is passing on, so it does not
 * dither in front of an obstacle. Make one per rover.
 */
export function createHeroDriver() {
  let side = 0;

  return {
    /** Decide, command the rover and advance it by `dt` seconds. */
    step(rover: Rover, target: Vec2, dt: number): HeroReading {
      const pose = rover.pose;
      const to = sub(target, pose);
      const distance = Math.hypot(to.x, to.y);
      const bearing = angleOf(to);
      const error = angleDiff(bearing, pose.theta);
      const ring = rover.scan(BEAMS, LOOK);

      let v = 0;
      let w = 0;
      if (distance > ARRIVE) {
        // Where the beams hit, relative to the rover.
        const hits: Vec2[] = [];
        ring.forEach((d, i) => {
          if (d >= LOOK - 1e-3) return;
          const a = pose.theta + (i / BEAMS) * Math.PI * 2;
          hits.push({ x: d * Math.cos(a), y: d * Math.sin(a) });
        });
        const lane = rover.params.bodyRadius + MARGIN;
        const reach = Math.min(distance, AHEAD);
        const clear = (direction: number): boolean => {
          const cx = Math.cos(direction);
          const cy = Math.sin(direction);
          return hits.every((h) => {
            const along = h.x * cx + h.y * cy;
            const across = Math.abs(h.x * cy - h.y * cx);
            return along <= 0 || along >= reach + lane || across >= lane;
          });
        };

        // The nearest clear way to the target's. When both sides are as good, keep to the side already chosen.
        let way: number | null = null;
        for (const turn of FAN) {
          if (turn === 0) {
            if (clear(bearing)) way = bearing;
          } else {
            const first = side < 0 ? -1 : 1;
            if (clear(bearing + first * turn)) way = bearing + first * turn;
            else if (clear(bearing - first * turn)) way = bearing - first * turn;
          }
          if (way !== null) {
            side = turn === 0 ? 0 : Math.sign(angleDiff(way, bearing));
            break;
          }
        }

        // Feedback: turn in proportion to how far off the heading is. Slow down when facing the wrong way.
        const aim = angleDiff(way ?? bearing, pose.theta);
        w = clamp(GAIN * aim, -3.6, 3.6);
        v = way === null ? 0 : Math.min(CRUISE, 1.4 * distance + 0.05) * Math.max(0, Math.cos(aim)) ** 2;
      }
      rover.setTwist(v, w);
      rover.step(dt);
      return { error, v, w, distance, scan: RAYS.map((i) => ring[i]) };
    },
    reset() {
      side = 0;
    },
  };
}
