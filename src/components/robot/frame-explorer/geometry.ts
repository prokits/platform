import { type Vec2 } from "@/lib/math/vec";

/**
 * The arithmetic behind FrameExplorer, with no React in it, so a lesson's numbers can be checked in a test.
 * Angles are radians here; the widget works in degrees and converts.
 */

export type RoverPose = { x: number; y: number; theta: number };

/** A point's address from the rover: metres straight ahead of it, and metres to its left. */
export type RoverAddress = { ahead: number; left: number };

/** Where a point in the room is from the rover: the room's (x, y) rewritten in the rover's own frame. */
export function roverAddress(rover: RoverPose, point: Vec2): RoverAddress {
  const dx = point.x - rover.x;
  const dy = point.y - rover.y;
  const c = Math.cos(rover.theta);
  const s = Math.sin(rover.theta);
  return { ahead: dx * c + dy * s, left: -dx * s + dy * c };
}

/** The reverse: the room address of something `ahead` and `left` of the rover. */
export function roomAddress(rover: RoverPose, address: RoverAddress): Vec2 {
  const c = Math.cos(rover.theta);
  const s = Math.sin(rover.theta);
  return { x: rover.x + address.ahead * c - address.left * s, y: rover.y + address.ahead * s + address.left * c };
}

/** Driving `distance` at heading `theta` moves this far across (along the room's x) and up (along its y). */
export function acrossUp(distance: number, theta: number): { across: number; up: number } {
  return { across: distance * Math.cos(theta), up: distance * Math.sin(theta) };
}

/** How far apart two moves of the same length end, when their headings differ by `delta` radians. */
export function missBetween(distance: number, delta: number): number {
  return 2 * distance * Math.abs(Math.sin(delta / 2));
}

/** A number as the page prints it: fixed decimals, a real minus sign, and never "−0.00". */
export function tidy(value: number, decimals = 2): string {
  const rounded = Number(value.toFixed(decimals));
  const text = Math.abs(rounded).toFixed(decimals);
  return rounded < 0 ? `−${text}` : text;
}

/** Round to a step, without the stray digits floating point leaves behind (0.30000000000000004). */
export function snap(value: number, step: number): number {
  if (step <= 0) return value;
  return Number((Math.round(value / step) * step).toFixed(6));
}

/** A heading in degrees brought into −180 (not included) to 180. */
export function wrapDegrees(degrees: number): number {
  const wrapped = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}
