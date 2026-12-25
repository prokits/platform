import { type Vec2, add, closestOnSegment, cross, dist, rot, sub } from "@/lib/math/vec";
import { type Pose } from "./diffdrive";

/** Everything is in metres, with +x to the right and +y up. */

/**
 * A scripted path for an obstacle: its offset (dx, dy) from where it was defined, at times t in seconds.
 * The offset changes in a straight line between keys and holds after the last one, unless `loop` is set.
 */
export type Motion = { keys: [t: number, dx: number, dy: number][]; loop?: boolean };

/**
 * `glass: true` marks an obstacle that is solid but that light passes through, so a lidar does not see it (see `lidarWorld`).
 * `soft: true` marks one that is solid but swallows sound, so a sonar hears nothing from it (see `softWorld`): a cushion, a curtain.
 * `motion` makes it move on a script (see `worldAt`).
 * `appears` is a time in seconds: it is not in the room before then (see `worldAt`), and no map shows it (see `standing`).
 * 0 is a thing that was there all along and that nobody put on the map.
 */
export type RectObstacle = { kind: "rect"; x: number; y: number; w: number; h: number; angle?: number; label?: string; glass?: boolean; soft?: boolean; motion?: Motion; appears?: number };
export type CircleObstacle = { kind: "circle"; x: number; y: number; r: number; label?: string; glass?: boolean; soft?: boolean; motion?: Motion; appears?: number };
export type WallObstacle = { kind: "wall"; a: Vec2; b: Vec2; label?: string; glass?: boolean; soft?: boolean; motion?: Motion; appears?: number };
export type Obstacle = RectObstacle | CircleObstacle | WallObstacle;

/** A strip of dark tape on the floor, for line-following. `width` in metres. */
export type Tape = { points: Vec2[]; width: number; closed?: boolean };

/**
 * A circular region the robot should reach. `noun` is what the lesson calls it when it is not a pad
 * ("mark", "dock", "bay"): messages then say "on the mark" where they would say "on the pad".
 * A goal the rover starts inside counts once it has left and come back.
 */
export type Goal = {
  id: string;
  x: number;
  y: number;
  r: number;
  label?: string;
  noun?: string;
  /** A checkpoint, not a place to aim for: the code lab draws it as a faint ring with no pad. */
  faint?: boolean;
  /** The goal only counts from this time on, s: "be back at the dock after 300 s". */
  after?: number;
};

export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

/**
 * A rectangle where the floor ends, such as the top of a staircase. `x`,`y` is its centre, as for a box.
 * Nothing stops the rover at its edge and no sensor ray sees it: a range reading passes over it to whatever
 * lies beyond. Only a sensor that looks down knows (see `reflectanceAt`).
 */
export type Drop = { x: number; y: number; w: number; h: number; label?: string };

export type World = {
  bounds: Bounds;
  /** If true, the bounds act as solid walls. Defaults to true. */
  walled?: boolean;
  obstacles: Obstacle[];
  tapes?: Tape[];
  goals?: Goal[];
  /** Floor that ends. A rover whose centre crosses into one has fallen. */
  drops?: Drop[];
  start: Pose;
};

export type Segment = { a: Vec2; b: Vec2 };

/** `x`,`y` is the rectangle's centre. */
export function rectCorners(r: RectObstacle): Vec2[] {
  const hw = r.w / 2;
  const hh = r.h / 2;
  const local = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  const c = { x: r.x, y: r.y };
  return local.map((p) => add(c, r.angle ? rot(p, r.angle) : p));
}

function boundsSegments(b: Bounds): Segment[] {
  const p = [
    { x: b.minX, y: b.minY },
    { x: b.maxX, y: b.minY },
    { x: b.maxX, y: b.maxY },
    { x: b.minX, y: b.maxY },
  ];
  return p.map((a, i) => ({ a, b: p[(i + 1) % 4] }));
}

/** All straight edges in the world that block motion and sensor rays. */
export function worldSegments(world: World): Segment[] {
  const segments: Segment[] = world.walled === false ? [] : boundsSegments(world.bounds);
  for (const o of world.obstacles) {
    if (o.kind === "rect") {
      const c = rectCorners(o);
      for (let i = 0; i < 4; i++) segments.push({ a: c[i], b: c[(i + 1) % 4] });
    } else if (o.kind === "wall") {
      segments.push({ a: o.a, b: o.b });
    }
  }
  return segments;
}

function raySegment(origin: Vec2, dir: Vec2, s: Segment): number | null {
  const e = sub(s.b, s.a);
  const denom = cross(dir, e);
  if (Math.abs(denom) < 1e-12) return null;
  const ao = sub(s.a, origin);
  const t = cross(ao, e) / denom;
  const u = cross(ao, dir) / denom;
  if (t >= 0 && u >= 0 && u <= 1) return t;
  return null;
}

function rayCircle(origin: Vec2, dir: Vec2, c: Vec2, r: number): number | null {
  const oc = sub(origin, c);
  const b = oc.x * dir.x + oc.y * dir.y;
  const k = oc.x * oc.x + oc.y * oc.y - r * r;
  const disc = b * b - k;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t0 = -b - sq;
  if (t0 >= 0) return t0;
  const t1 = -b + sq;
  return t1 >= 0 ? t1 : null;
}

/** A world with its solid edges pre-computed, for fast repeated queries. */
export type CompiledWorld = { world: World; segments: Segment[]; circles: CircleObstacle[] };

export function compileWorld(world: World): CompiledWorld {
  return {
    world,
    segments: worldSegments(world),
    circles: world.obstacles.filter((o): o is CircleObstacle => o.kind === "circle"),
  };
}

/** Distance along a ray to the first thing it hits, capped at maxRange. */
export function raycast(cw: CompiledWorld, origin: Vec2, angle: number, maxRange: number): number {
  const dir = { x: Math.cos(angle), y: Math.sin(angle) };
  let best = maxRange;
  for (const s of cw.segments) {
    const t = raySegment(origin, dir, s);
    if (t !== null && t < best) best = t;
  }
  for (const c of cw.circles) {
    const t = rayCircle(origin, dir, c, c.r);
    if (t !== null && t < best) best = t;
  }
  return best;
}

/** True if a disc of the given radius at `p` overlaps anything solid. */
export function discCollides(cw: CompiledWorld, p: Vec2, radius: number): boolean {
  for (const s of cw.segments) {
    if (closestOnSegment(p, s.a, s.b).distance < radius) return true;
  }
  for (const c of cw.circles) {
    if (dist(p, c) < radius + c.r) return true;
  }
  return false;
}

/** The point on the nearest solid thing to `p`, and how far away it is (Infinity in an empty, unwalled world). */
export function nearestPoint(cw: CompiledWorld, p: Vec2): { point: Vec2; distance: number } {
  let best = { point: p, distance: Infinity };
  for (const s of cw.segments) {
    const c = closestOnSegment(p, s.a, s.b);
    if (c.distance < best.distance) best = { point: c.point, distance: c.distance };
  }
  for (const c of cw.circles) {
    const d = dist(p, c);
    if (d - c.r < best.distance && d > 1e-12) best = { point: { x: c.x + ((p.x - c.x) / d) * c.r, y: c.y + ((p.y - c.y) / d) * c.r }, distance: d - c.r };
  }
  return best;
}

/** Distance from a point to the nearest solid thing. */
export function clearance(cw: CompiledWorld, p: Vec2): number {
  let best = Infinity;
  for (const s of cw.segments) best = Math.min(best, closestOnSegment(p, s.a, s.b).distance);
  for (const c of cw.circles) best = Math.min(best, dist(p, c) - c.r);
  return best;
}

/** Distance from a point to the centre line of the nearest tape (Infinity if there is no tape). */
export function distanceToTape(world: World, p: Vec2): { distance: number; width: number } {
  let best = Infinity;
  let width = 0;
  for (const tape of world.tapes ?? []) {
    const n = tape.points.length;
    const count = tape.closed ? n : n - 1;
    for (let i = 0; i < count; i++) {
      const d = closestOnSegment(p, tape.points[i], tape.points[(i + 1) % n]).distance;
      if (d < best) {
        best = d;
        width = tape.width;
      }
    }
  }
  return { distance: best, width };
}

/**
 * What a downward-facing reflectance sensor sees at `p`:
 * 1 over bare floor, 0 over the middle of dark tape, with a soft edge the size of the sensor spot.
 * Where tapes of different widths meet (a stripe across a track), the reading is the darkest any one of them gives.
 * Over a drop it is 0 as well: a sensor that looks down gets no reflection where there is no floor.
 */
export function reflectanceAt(world: World, p: Vec2, spot = 0.006): number {
  let darkest = 1;
  for (const drop of world.drops ?? []) {
    // Over a drop nothing comes back, as over the middle of tape. The edge is as soft as the sensor's spot is wide.
    const t = (dropDistance(drop, p) + spot) / (2 * spot);
    darkest = Math.min(darkest, Math.max(0, t));
  }
  for (const tape of world.tapes ?? []) {
    const n = tape.points.length;
    const count = tape.closed ? n : n - 1;
    let best = Infinity;
    for (let i = 0; i < count; i++) best = Math.min(best, closestOnSegment(p, tape.points[i], tape.points[(i + 1) % n]).distance);
    if (!Number.isFinite(best)) continue;
    const t = (best - (tape.width / 2 - spot)) / (2 * spot);
    darkest = Math.min(darkest, Math.max(0, t));
  }
  return darkest;
}

/** How far a point is from a drop: 0 on its edge, negative inside it. */
export function dropDistance(drop: Drop, p: Vec2): number {
  const dx = Math.abs(p.x - drop.x) - drop.w / 2;
  const dy = Math.abs(p.y - drop.y) - drop.h / 2;
  if (dx <= 0 && dy <= 0) return Math.max(dx, dy);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
}

/** The drop a point is over, if any. */
export function dropAt(world: World, p: Vec2): Drop | null {
  for (const drop of world.drops ?? []) if (dropDistance(drop, p) < 0) return drop;
  return null;
}

export function insideGoal(goal: Goal, p: Vec2): boolean {
  return dist(p, goal) <= goal.r;
}

/** Helper for building worlds: a rectangular room centred on the origin. */
export function room(width: number, height: number): Bounds {
  return { minX: -width / 2, maxX: width / 2, minY: -height / 2, maxY: height / 2 };
}

/** Where a scripted obstacle is at time t, as an offset from its defined position. */
export function motionOffset(motion: Motion, t: number): Vec2 {
  const keys = motion.keys;
  if (keys.length === 0) return { x: 0, y: 0 };
  const first = keys[0];
  const last = keys[keys.length - 1];
  let at = t;
  if (motion.loop && last[0] > first[0]) {
    const span = last[0] - first[0];
    at = first[0] + ((((t - first[0]) % span) + span) % span);
  }
  if (at <= first[0]) return { x: first[1], y: first[2] };
  if (at >= last[0]) return { x: last[1], y: last[2] };
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1] = keys[i];
    if (at > t1) continue;
    const [t0, x0, y0] = keys[i - 1];
    const k = t1 > t0 ? (at - t0) / (t1 - t0) : 1;
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k };
  }
  return { x: last[1], y: last[2] };
}

/** True if anything in the world moves on a script, or is not there from the start. */
export function hasMotion(world: World): boolean {
  return world.obstacles.some((o) => (o.appears !== undefined && o.appears > 0) || (o.motion !== undefined && o.motion.keys.length > 0));
}

/** True once an obstacle is in the room. The hair's breadth is for a clock that adds up hundredths and lands just short. */
export function isThere(o: Obstacle, t: number): boolean {
  return o.appears === undefined || t >= o.appears - 1e-6;
}

/** An obstacle shifted by (dx, dy), with its script removed. */
export function shiftObstacle(o: Obstacle, d: Vec2): Obstacle {
  if (o.kind === "wall") return { ...o, a: add(o.a, d), b: add(o.b, d), motion: undefined };
  return { ...o, x: o.x + d.x, y: o.y + d.y, motion: undefined };
}

/**
 * The world as it stands at time t: every scripted obstacle moved to where it is then, and those that have not
 * appeared yet left out. A world in which nothing changes is returned as it is.
 */
export function worldAt(world: World, t: number): World {
  if (!hasMotion(world)) return world;
  return { ...world, obstacles: world.obstacles.filter((o) => isThere(o, t)).map((o) => (o.motion ? shiftObstacle(o, motionOffset(o.motion, t)) : o)) };
}

/** The room as it was drawn up, without what turns up later (`appears`): what a map of it shows. */
export function standing(world: World): World {
  return world.obstacles.some((o) => o.appears !== undefined) ? { ...world, obstacles: world.obstacles.filter((o) => o.appears === undefined) } : world;
}
