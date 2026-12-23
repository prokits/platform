/**
 * The careful wander the course's widgets drive a rover with when the lesson, not the learner, is at the wheel
 * (lesson 7.3's rover, the particle filter's, the one that maps the flat in 8.1). No React in here.
 *
 * It looks round with the scanner and sets the wheels: straight on, or turning on the spot away from whatever
 * is in the way. It keeps turning the way it started until the way ahead is clear by the larger distance, so it
 * does not dither at a corner, and it checks a strip as wide as its own body, so it does not scrape furniture.
 */
import type { RoverParams } from "@/lib/sim";

export type Wander = {
  /** Driving speed, m/s. */
  speed: number;
  /** Something this near ahead starts a turn, m from the rover's centre. */
  near: number;
  /** Once turning, it keeps turning until the way ahead is clear this far, m. */
  clear: number;
  /** Room kept either side of the body, m. */
  margin: number;
  /** Turning rate, rad/s. */
  turn: number;
  /** Seconds between looks. */
  look: number;
};

export const WANDER: Wander = { speed: 0.25, near: 0.35, clear: 0.55, margin: 0.05, turn: 1.6, look: 0.05 };

/**
 * One look. `scan` is a ring of readings from the rover's centre, starting straight ahead and going counter-clockwise;
 * `turning` is 1 while it is turning left out of something's way, -1 turning right, 0 driving on.
 * Returns the wheels' orders as a forward speed (m/s) and a turning rate (rad/s), and the new `turning`.
 */
export function wanderTwist(scan: readonly number[], turning: number, params: Pick<RoverParams, "bodyRadius" | "rangeMax">, wander: Wander = WANDER): { v: number; w: number; turning: number } {
  const half = params.bodyRadius + wander.margin;
  const far = turning ? wander.clear : wander.near;
  let blocked = false;
  let left = 0;
  let right = 0;
  for (let i = 0; i < scan.length; i++) {
    const angle = (i / scan.length) * Math.PI * 2;
    const range = Math.min(scan[i], params.rangeMax);
    const ahead = range * Math.cos(angle);
    const side = range * Math.sin(angle);
    if (ahead > 0 && ahead < far && Math.abs(side) < half) blocked = true;
    if (Math.sin(angle) > 0.1) left += range;
    else if (Math.sin(angle) < -0.1) right += range;
  }
  if (!blocked) return { v: wander.speed, w: 0, turning: 0 };
  // Turn towards the side with more room, and stay with that choice until the way is clear.
  const way = turning || (left >= right ? 1 : -1);
  return { v: 0, w: way * wander.turn, turning: way };
}
