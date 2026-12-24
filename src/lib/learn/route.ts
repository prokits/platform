import type { Vec2 } from "@/lib/math/vec";
import { type Pose, type TrackPiece, stepUnicycle } from "@/lib/sim";

/**
 * A route: the middle line of a corridor that leads round a block and back to where it began (widgets.md S30).
 * Straights and bends are kept as they are, not as short chords, so how far round a rover is, how far it is to one
 * side and how sharply the corridor bends are exact. No React here.
 */

/** One straight or bend, laid down. */
type Laid = {
  /** How far round the route it begins, m. */
  s: number;
  length: number;
  /** Where it begins, facing along it. */
  from: Pose;
  /** How sharply it bends, 1/m: 0 for a straight, positive to the left. */
  bend: number;
};

export type Route = {
  start: Pose;
  /** Once round, m. */
  length: number;
  laid: Laid[];
  /** The pieces it was made of, so the same corridor can be driven the other way. */
  pieces: TrackPiece[];
};

/** Lay the pieces end to end from the start. They must come back to it: a route that does not close is a mistake in the numbers, and throws. */
export function makeRoute(start: Pose, pieces: TrackPiece[]): Route {
  const laid: Laid[] = [];
  let at = { ...start };
  let s = 0;
  for (const piece of pieces) {
    let length: number;
    let bend = 0;
    if ("straight" in piece) length = piece.straight;
    else {
      const radius = "left" in piece ? piece.left : piece.right;
      length = (radius * (piece.angle ?? 90) * Math.PI) / 180;
      bend = ("left" in piece ? 1 : -1) / radius;
    }
    laid.push({ s, length, from: at, bend });
    at = stepUnicycle(at, length, bend * length, 1);
    s += length;
  }
  const gap = Math.hypot(at.x - start.x, at.y - start.y);
  if (gap > 1e-6) throw new Error(`The route does not close: it ends ${gap.toFixed(4)} m from its start.`);
  return { start: { ...start }, length: s, laid, pieces };
}

/** The same middle line, driven the other way round from the same place. */
export function reverseRoute(route: Route): Route {
  const back = route.pieces
    .map((piece): TrackPiece => {
      if ("straight" in piece) return piece;
      return "left" in piece ? { right: piece.left, angle: piece.angle } : { left: piece.right, angle: piece.angle };
    })
    .reverse();
  return makeRoute({ ...route.start, theta: route.start.theta + Math.PI }, back);
}

/** A distance along the route brought back into one lap. */
export const lapped = (route: Route, s: number): number => ((s % route.length) + route.length) % route.length;

function pieceAt(route: Route, s: number): Laid {
  const at = lapped(route, s);
  let found = route.laid[0];
  for (const piece of route.laid) if (piece.s <= at) found = piece;
  return found;
}

/** The point `s` metres round the route, facing along it. */
export function routePoint(route: Route, s: number): Pose {
  const piece = pieceAt(route, s);
  const along = lapped(route, s) - piece.s;
  return stepUnicycle(piece.from, along, piece.bend * along, 1);
}

/** How sharply the route bends `s` metres round it, 1/m, positive to the left. */
export const routeBend = (route: Route, s: number): number => pieceAt(route, s).bend;

/** Where a point is on the route: how far round, m, and how far to the left of the middle line, m (negative: to the right). */
export function onRoute(route: Route, p: Vec2): { s: number; off: number } {
  let best = Infinity;
  let s = 0;
  let off = 0;
  for (const piece of route.laid) {
    const { from, length, bend } = piece;
    const cos = Math.cos(from.theta);
    const sin = Math.sin(from.theta);
    // In the piece's own frame: x along its first direction, y to the left.
    const x = (p.x - from.x) * cos + (p.y - from.y) * sin;
    const y = -(p.x - from.x) * sin + (p.y - from.y) * cos;
    let along: number;
    let side: number;
    if (bend === 0) {
      along = x;
      side = y;
    } else {
      const radius = 1 / bend;
      // The angle turned through about the bend's centre, which is `radius` to the left.
      const turned = bend > 0 ? Math.atan2(x, radius - y) : Math.atan2(x, y - radius);
      along = turned * Math.abs(radius);
      side = bend > 0 ? radius - Math.hypot(x, y - radius) : Math.hypot(x, y - radius) + radius;
    }
    const clamped = Math.min(length, Math.max(0, along));
    let distance = Math.abs(side);
    if (clamped !== along) {
      const end = stepUnicycle({ x: 0, y: 0, theta: 0 }, clamped, bend * clamped, 1);
      distance = Math.hypot(x - end.x, y - end.y);
    }
    if (distance < best - 1e-12) {
      best = distance;
      s = piece.s + clamped;
      off = Math.sign(side) * distance;
    }
  }
  return { s: lapped(route, s), off };
}

/** The route as points a few centimetres apart, for drawing. Closed: the last joins the first. */
export function routeLine(route: Route, spacing = 0.03): Vec2[] {
  const n = Math.ceil(route.length / spacing);
  return Array.from({ length: n }, (_, i) => {
    const { x, y } = routePoint(route, (i / n) * route.length);
    return { x, y };
  });
}
