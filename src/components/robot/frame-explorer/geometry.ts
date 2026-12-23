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

/** One scanner reading: how far, m, and at what angle from the rover's heading, rad, left positive. */
export type Reading = { distance: number; angle: number };

/** Where a scanner reading ends, in the room: `distance` from the rover at `angle` round from its heading. */
export function readingPoint(rover: RoverPose, reading: Reading): Vec2 {
  const a = rover.theta + reading.angle;
  return { x: rover.x + reading.distance * Math.cos(a), y: rover.y + reading.distance * Math.sin(a) };
}

/** The reverse: the reading a scanner on the rover would give for a point in the room. The angle is in (−π, π]. */
export function readingOf(rover: RoverPose, point: Vec2): Reading {
  const dx = point.x - rover.x;
  const dy = point.y - rover.y;
  const turned = Math.atan2(dy, dx) - rover.theta;
  const angle = Math.atan2(Math.sin(turned), Math.cos(turned));
  return { distance: Math.hypot(dx, dy), angle: angle === -Math.PI ? Math.PI : angle };
}

/** Which quarter of the floor a direction points into, named as a learner would. A point on an axis has none. */
export type Quarter = "up and to the right" | "up and to the left" | "down and to the left" | "down and to the right";

/**
 * The direction of a point from the origin, two ways. `ratio` is up ÷ across, which opposite directions share and
 * which has no value straight up or down; `angle` is atan2(up, across), rad, which tells every direction apart.
 */
export function directionOf(point: Vec2): { across: number; up: number; ratio: number | null; angle: number; quarter: Quarter | null } {
  const across = point.x;
  const up = point.y;
  const quarter: Quarter | null =
    across === 0 || up === 0 ? null : up > 0 ? (across > 0 ? "up and to the right" : "up and to the left") : across > 0 ? "down and to the right" : "down and to the left";
  return { across, up, ratio: across === 0 ? null : up / across, angle: Math.atan2(up, across), quarter };
}

/**
 * A mat that holds every point given with `margin` m to spare, at least `min` in size, its edges on whole tenths of
 * a metre. Returned as a size and a middle, the way FrameExplorer's `floor` is written.
 */
export function fitFloor(points: Vec2[], margin: number, min: { width: number; height: number }): { width: number; height: number; x: number; y: number } {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const span = (values: number[], least: number): { size: number; middle: number } => {
    const lo = Math.min(...values) - margin;
    const hi = Math.max(...values) + margin;
    const size = Math.max(least, Math.ceil((hi - lo) * 10 - 1e-9) / 10);
    return { size, middle: Number((Math.round(((lo + hi) / 2) * 10) / 10).toFixed(1)) };
  };
  const x = span(xs, min.width);
  const y = span(ys, min.height);
  return { width: x.size, height: y.size, x: x.middle, y: y.middle };
}
