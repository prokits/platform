import { type Vec2, TAU, angleDiff, clamp } from "@/lib/math/vec";
import { type Pose } from "./diffdrive";
import { type CompiledWorld, type Obstacle, type World, compileWorld, raycast } from "./world";
import { type Rng } from "./rng";

/** Sensor models beyond the ones built into `Rover`. Distances in metres, angles in radians counter-clockwise, y up. */

/** What one ray found: how far it went, where it ended, and the surface it met. */
export type RayHit = {
  /** True if the ray hit something before `maxRange`. */
  hit: boolean;
  /** Distance travelled, m (`maxRange` on a miss). */
  distance: number;
  /** Where the ray ended, world frame. */
  point: Vec2;
  /** Unit vector pointing straight out of the surface, toward the side the ray came from. Zero on a miss. */
  normal: Vec2;
  /** Angle between the ray and square-on to the surface, rad: 0 is a head-on hit, near π/2 is a glancing one. */
  incidence: number;
  /** Direction the ray would leave in if it bounced like a ball off a wall, rad. */
  bounce: number;
};

/** Cast one ray and report the surface it hits. Like `raycast`, with the details needed to draw a reflection. */
export function castRay(cw: CompiledWorld, origin: Vec2, angle: number, maxRange: number): RayHit {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = maxRange;
  let nx = 0;
  let ny = 0;
  let hit = false;
  for (const s of cw.segments) {
    const ex = s.b.x - s.a.x;
    const ey = s.b.y - s.a.y;
    const denom = dx * ey - dy * ex;
    if (Math.abs(denom) < 1e-12) continue;
    const ax = s.a.x - origin.x;
    const ay = s.a.y - origin.y;
    const t = (ax * ey - ay * ex) / denom;
    const u = (ax * dy - ay * dx) / denom;
    if (t < 0 || u < 0 || u > 1 || t >= best) continue;
    const length = Math.hypot(ex, ey);
    // The edge has two sides; pick the normal that faces the ray.
    const side = -ey * dx + ex * dy > 0 ? -1 : 1;
    best = t;
    nx = (side * -ey) / length;
    ny = (side * ex) / length;
    hit = true;
  }
  for (const c of cw.circles) {
    const ox = origin.x - c.x;
    const oy = origin.y - c.y;
    const b = ox * dx + oy * dy;
    const disc = b * b - (ox * ox + oy * oy - c.r * c.r);
    if (disc < 0) continue;
    const sq = Math.sqrt(disc);
    const t = -b - sq >= 0 ? -b - sq : -b + sq;
    if (t < 0 || t >= best) continue;
    const inside = -b - sq < 0;
    best = t;
    nx = ((ox + dx * t) / c.r) * (inside ? -1 : 1);
    ny = ((oy + dy * t) / c.r) * (inside ? -1 : 1);
    hit = true;
  }
  const along = -(dx * nx + dy * ny);
  return {
    hit,
    distance: best,
    point: { x: origin.x + dx * best, y: origin.y + dy * best },
    normal: { x: nx, y: ny },
    incidence: hit ? Math.acos(clamp(along, 0, 1)) : 0,
    bounce: hit ? Math.atan2(dy + 2 * along * ny, dx + 2 * along * nx) : angle,
  };
}

/** A compiled world packed into flat number arrays, so thousands of rays can be cast without allocating anything. */
export type RayWorld = {
  /** Four numbers per solid edge: ax, ay, bx, by. */
  segments: Float64Array;
  /** Three numbers per circle: x, y, r. */
  circles: Float64Array;
  /** Six numbers per rectangle: centre x, centre y, half width, half height, cos and sin of its angle. */
  rects: Float64Array;
  /** minX, maxX, minY, maxY of the room, or an empty array when the room has no walls. */
  bounds: Float64Array;
};

const packed = new WeakMap<CompiledWorld, RayWorld>();

/**
 * Pack a compiled world for `rayRange` and `insideSolid`. The arrays are kept and refilled on each call, so call it once
 * per frame (not once per ray) and it will pick up anything that has moved.
 */
export function packWorld(cw: CompiledWorld): RayWorld {
  const { obstacles, bounds, walled } = cw.world;
  let rectCount = 0;
  for (const o of obstacles) if (o.kind === "rect") rectCount += 1;
  let rw = packed.get(cw);
  if (!rw || rw.segments.length !== cw.segments.length * 4 || rw.circles.length !== cw.circles.length * 3 || rw.rects.length !== rectCount * 6) {
    rw = {
      segments: new Float64Array(cw.segments.length * 4),
      circles: new Float64Array(cw.circles.length * 3),
      rects: new Float64Array(rectCount * 6),
      bounds: new Float64Array(walled === false ? 0 : 4),
    };
    packed.set(cw, rw);
  }
  for (let i = 0; i < cw.segments.length; i++) {
    const s = cw.segments[i];
    rw.segments[i * 4] = s.a.x;
    rw.segments[i * 4 + 1] = s.a.y;
    rw.segments[i * 4 + 2] = s.b.x;
    rw.segments[i * 4 + 3] = s.b.y;
  }
  for (let i = 0; i < cw.circles.length; i++) {
    const c = cw.circles[i];
    rw.circles[i * 3] = c.x;
    rw.circles[i * 3 + 1] = c.y;
    rw.circles[i * 3 + 2] = c.r;
  }
  let k = 0;
  for (const o of obstacles) {
    if (o.kind !== "rect") continue;
    rw.rects[k] = o.x;
    rw.rects[k + 1] = o.y;
    rw.rects[k + 2] = o.w / 2;
    rw.rects[k + 3] = o.h / 2;
    rw.rects[k + 4] = Math.cos(o.angle ?? 0);
    rw.rects[k + 5] = Math.sin(o.angle ?? 0);
    k += 6;
  }
  if (rw.bounds.length === 4) {
    rw.bounds[0] = bounds.minX;
    rw.bounds[1] = bounds.maxX;
    rw.bounds[2] = bounds.minY;
    rw.bounds[3] = bounds.maxY;
  }
  return rw;
}

/** Distance along a ray from (x, y) to the first thing it hits, capped at maxRange. The same answer as `raycast`, with no allocation. */
export function rayRange(rw: RayWorld, x: number, y: number, angle: number, maxRange: number): number {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const seg = rw.segments;
  let best = maxRange;
  for (let i = 0; i < seg.length; i += 4) {
    const ex = seg[i + 2] - seg[i];
    const ey = seg[i + 3] - seg[i + 1];
    const denom = dx * ey - dy * ex;
    if (Math.abs(denom) < 1e-12) continue;
    const ax = seg[i] - x;
    const ay = seg[i + 1] - y;
    const t = (ax * ey - ay * ex) / denom;
    if (t < 0 || t >= best) continue;
    const u = (ax * dy - ay * dx) / denom;
    if (u >= 0 && u <= 1) best = t;
  }
  const circ = rw.circles;
  for (let i = 0; i < circ.length; i += 3) {
    const ox = x - circ[i];
    const oy = y - circ[i + 1];
    const b = ox * dx + oy * dy;
    const disc = b * b - (ox * ox + oy * oy - circ[i + 2] * circ[i + 2]);
    if (disc < 0) continue;
    const sq = Math.sqrt(disc);
    const t = -b - sq >= 0 ? -b - sq : -b + sq;
    if (t >= 0 && t < best) best = t;
  }
  return best;
}

/** True if the point is inside a rectangle or circle obstacle, or outside the walls of the room. */
export function insideSolid(rw: RayWorld, x: number, y: number): boolean {
  const b = rw.bounds;
  if (b.length === 4 && (x < b[0] || x > b[1] || y < b[2] || y > b[3])) return true;
  const circ = rw.circles;
  for (let i = 0; i < circ.length; i += 3) {
    const ox = x - circ[i];
    const oy = y - circ[i + 1];
    if (ox * ox + oy * oy < circ[i + 2] * circ[i + 2]) return true;
  }
  const rects = rw.rects;
  for (let i = 0; i < rects.length; i += 6) {
    const ox = x - rects[i];
    const oy = y - rects[i + 1];
    const along = ox * rects[i + 4] + oy * rects[i + 5];
    const across = -ox * rects[i + 5] + oy * rects[i + 4];
    if (Math.abs(along) < rects[i + 2] && Math.abs(across) < rects[i + 3]) return true;
  }
  return false;
}

/** Distance from the point to the nearest wall, obstacle edge or circle, m. The same answer as `clearance`, with no allocation. */
export function clearanceAt(rw: RayWorld, x: number, y: number): number {
  const seg = rw.segments;
  let best = Infinity;
  for (let i = 0; i < seg.length; i += 4) {
    const ex = seg[i + 2] - seg[i];
    const ey = seg[i + 3] - seg[i + 1];
    const l2 = ex * ex + ey * ey;
    const t = l2 < 1e-12 ? 0 : clamp(((x - seg[i]) * ex + (y - seg[i + 1]) * ey) / l2, 0, 1);
    const d = Math.hypot(x - seg[i] - ex * t, y - seg[i + 1] - ey * t);
    if (d < best) best = d;
  }
  const circ = rw.circles;
  for (let i = 0; i < circ.length; i += 3) {
    const d = Math.hypot(x - circ[i], y - circ[i + 1]) - circ[i + 2];
    if (d < best) best = d;
  }
  return best;
}

/** An ultrasonic distance sensor: it sends a cone of sound and times the first echo. */
export type UltrasonicParams = {
  /** Longest distance it can measure, m. */
  maxRange: number;
  /** Shortest distance it can measure, m. Anything closer reads as this. */
  minRange: number;
  /** Half the width of the sound cone, rad. */
  halfAngle: number;
  /** Sound bounces like a ball off a wall. It only returns to the sensor if it meets the surface within this angle of square-on, rad. */
  maxIncidence: number;
  /** Number of rays used to sample the cone. */
  rays: number;
  /** Std-dev of the noise on the reading, m. Only applied when an `rng` is passed. */
  noise: number;
};

/**
 * Typical of the HC-SR04 module: 2 cm to 4 m, with a cone about 30° wide (15° each side of the axis).
 * With these numbers a flat wall stops returning an echo once it is turned about 20° away from square-on to the sensor.
 */
export const DEFAULT_ULTRASONIC: UltrasonicParams = {
  maxRange: 4,
  minRange: 0.02,
  halfAngle: (15 * Math.PI) / 180,
  maxIncidence: (5 * Math.PI) / 180,
  rays: 31,
  noise: 0,
};

/** One ray of the sound cone, for drawing. */
export type UltrasonicRay = {
  /** Direction in the world frame, rad. */
  angle: number;
  /** True if the ray reached a surface. */
  hit: boolean;
  /** True if its echo made it back to the sensor. */
  returned: boolean;
  /** True if it landed on something soft, which swallowed it. */
  absorbed: boolean;
  /** Where the ray ended, world frame. */
  point: Vec2;
  /** Direction the sound left the surface in, rad (world frame). */
  bounce: number;
  /** Distance travelled, m. */
  distance: number;
};

export type UltrasonicReading = {
  /** True if any sound came back. */
  echo: boolean;
  /** The reading, m: the nearest surface that returned an echo, or `maxRange` when nothing came back. */
  distance: number;
  /** The spot that produced the echo, world frame (null when nothing came back). */
  point: Vec2 | null;
  /** Every ray of the cone, from the right edge to the left edge. */
  rays: UltrasonicRay[];
};

/**
 * Read an ultrasonic sensor at `sensor` (its position and the direction it points). It reports the nearest surface in its
 * cone that faces it squarely enough to send sound back. A wall at a slant sends the sound away, and the sensor sees nothing.
 * A round post always has a spot that faces the sensor, so it answers whenever its centre is inside the cone.
 * Pass `soft` (from `softWorld`) and whatever is in it swallows the sound that lands on it: no echo from there, and
 * nothing behind it is heard through it.
 */
export function ultrasonic(cw: CompiledWorld, sensor: Pose, params: Partial<UltrasonicParams> = {}, rng?: Rng, soft?: CompiledWorld | null): UltrasonicReading {
  const { maxRange, minRange, halfAngle, maxIncidence, rays: count, noise } = { ...DEFAULT_ULTRASONIC, ...params };
  const n = Math.max(1, Math.floor(count));
  const step = n > 1 ? (2 * halfAngle) / (n - 1) : 0;
  // A round post always has one spot that faces the sensor: the one on the line to its centre. Aim the nearest ray of the fan
  // exactly there, so that a thin post far away is not lost between two rays. No ray moves by more than half a step.
  let aimed: Float64Array | null = null;
  if (n > 1 && cw.circles.length > 0) {
    const reach = new Float64Array(n).fill(Infinity);
    aimed = new Float64Array(n).fill(NaN);
    for (const c of cw.circles) {
      if (c.soft) continue;
      const d = Math.hypot(c.x - sensor.x, c.y - sensor.y);
      if (d <= c.r || d - c.r >= maxRange) continue;
      const bearing = angleDiff(Math.atan2(c.y - sensor.y, c.x - sensor.x), sensor.theta);
      if (Math.abs(bearing) > halfAngle) continue;
      const i = Math.round((bearing + halfAngle) / step);
      // Two posts behind the same ray: the nearer one keeps it.
      if (d < reach[i]) {
        reach[i] = d;
        aimed[i] = bearing;
      }
    }
  }
  const rays: UltrasonicRay[] = [];
  let nearest: UltrasonicRay | null = null;
  for (let i = 0; i < n; i++) {
    const fan = n === 1 ? 0 : -halfAngle + (2 * halfAngle * i) / (n - 1);
    const angle = sensor.theta + (aimed !== null && !Number.isNaN(aimed[i]) ? aimed[i] : fan);
    const h = castRay(cw, sensor, angle, maxRange);
    // The first thing the ray met is soft when a ray through the soft things alone stops just as soon.
    const absorbed = h.hit && soft != null && raycast(soft, sensor, angle, maxRange) <= h.distance + 1e-9;
    // The half-step allowance stops an echo slipping between two neighbouring rays.
    const returned = h.hit && !absorbed && h.incidence <= maxIncidence + (n > 1 ? halfAngle / (n - 1) : 0);
    const ray: UltrasonicRay = { angle, hit: h.hit, returned, absorbed, point: h.point, bounce: h.bounce, distance: h.distance };
    rays.push(ray);
    if (returned && (nearest === null || ray.distance < nearest.distance)) nearest = ray;
  }
  if (nearest === null) return { echo: false, distance: maxRange, point: null, rays };
  const noisy = nearest.distance + (rng && noise ? rng.gauss(noise) : 0);
  return { echo: true, distance: clamp(noisy, minRange, maxRange), point: nearest.point, rays };
}

/**
 * The sound-absorbing things in a world (`soft: true`), compiled alone and without the room's walls, for `ultrasonic`.
 * Null when there are none, so the common case costs nothing.
 */
export function softWorld(world: World): CompiledWorld | null {
  const soft = world.obstacles.filter((o) => o.soft === true);
  return soft.length > 0 ? compileWorld({ ...world, walled: false, obstacles: soft }) : null;
}

/**
 * The world as a lidar sees it: a compiled copy without the obstacles that light passes through. By default those are the
 * obstacles marked `glass: true`; pass a test function or a list of obstacle indexes to choose others. Compile once and reuse.
 */
export function lidarWorld(world: World, ignore: ((obstacle: Obstacle, index: number) => boolean) | Iterable<number> = (o) => o.glass === true): CompiledWorld {
  if (typeof ignore === "function") return compileWorld({ ...world, obstacles: world.obstacles.filter((o, i) => !ignore(o, i)) });
  const indexes = new Set(ignore);
  return compileWorld({ ...world, obstacles: world.obstacles.filter((_, i) => !indexes.has(i)) });
}

/** Beam directions for a scan of `count` beams, relative to the robot's heading, rad. A full circle starts straight ahead and goes counter-clockwise, as `Rover.scan` does. */
export function beamAngles(count: number, fov = TAU): number[] {
  const n = Math.max(1, Math.floor(count));
  const out: number[] = [];
  const full = fov >= TAU - 1e-9;
  for (let i = 0; i < n; i++) out.push(full ? (i / n) * TAU : n === 1 ? 0 : -fov / 2 + (fov * i) / (n - 1));
  return out;
}

export type LidarOptions = {
  /** Number of beams. Defaults to 90. */
  count?: number;
  /** Angle covered, rad, centred on straight ahead. Defaults to the full circle. */
  fov?: number;
  /** Longest distance a beam can measure, m. Defaults to 4. */
  maxRange?: number;
  /** Std-dev of the noise on each range, m. Only applied when `rng` is also given. */
  noise?: number;
  rng?: Rng;
};

/** One sweep of a lidar. The arrays line up: beam i has `angles[i]`, `ranges[i]`, `points[i]` and `hits[i]`. */
export type LidarScan = {
  /** Beam directions relative to the robot's heading, rad. */
  angles: number[];
  /** Measured distances, m (`maxRange` where the beam hit nothing). */
  ranges: number[];
  /** Where each beam ended, world frame. */
  points: Vec2[];
  /** Whether each beam hit something. */
  hits: boolean[];
};

/** Sweep a lidar from `pose`. To make glass invisible, pass the world from `lidarWorld` rather than the one the robot collides with. */
export function lidarScan(cw: CompiledWorld, pose: Pose, options: LidarOptions = {}): LidarScan {
  const { count = 90, fov = TAU, maxRange = 4, noise = 0, rng } = options;
  const rw = packWorld(cw);
  const angles = beamAngles(count, fov);
  const ranges: number[] = [];
  const points: Vec2[] = [];
  const hits: boolean[] = [];
  for (const a of angles) {
    const angle = pose.theta + a;
    const truth = rayRange(rw, pose.x, pose.y, angle, maxRange);
    const hit = truth < maxRange;
    const range = hit && rng && noise ? clamp(truth + rng.gauss(noise), 0, maxRange) : truth;
    ranges.push(range);
    hits.push(hit);
    points.push({ x: pose.x + range * Math.cos(angle), y: pose.y + range * Math.sin(angle) });
  }
  return { angles, ranges, points, hits };
}

/**
 * Turn ranges back into world points as seen from `pose`. Use the robot's believed pose to see where it thinks the walls are.
 * With `maxRange` given, beams that reached it (and so hit nothing) are left out.
 */
export function scanPoints(pose: Pose, angles: ArrayLike<number>, ranges: ArrayLike<number>, maxRange = Infinity): Vec2[] {
  const out: Vec2[] = [];
  const n = Math.min(angles.length, ranges.length);
  for (let i = 0; i < n; i++) {
    if (ranges[i] >= maxRange) continue;
    const angle = pose.theta + angles[i];
    out.push({ x: pose.x + ranges[i] * Math.cos(angle), y: pose.y + ranges[i] * Math.sin(angle) });
  }
  return out;
}

/** A lamp on the floor plan. `intensity` is the brightness a sensor reads 1 m away. */
export type Light = { x: number; y: number; intensity: number };

/** Brightness at a point: each light adds intensity ÷ distance², and the total stops at `cap` (a real sensor saturates). Nothing casts a shadow. */
export function lightAt(lights: Light[], point: Vec2, cap = 1): number {
  let total = 0;
  for (const light of lights) {
    const d2 = (point.x - light.x) ** 2 + (point.y - light.y) ** 2;
    if (d2 < 1e-12) return cap;
    total += light.intensity / d2;
  }
  return Math.min(cap, total);
}

/** Where a light sensor sits on the robot (x forward, y left, m). With `facing` (rad, robot frame) it is brightest for light from that direction and blind to light from behind it. */
export type LightSensor = { x: number; y: number; facing?: number };

/** Two eyes at the front of the reference rover, left then right, each turned 30° outward. */
export const DEFAULT_LIGHT_SENSORS: LightSensor[] = [
  { x: 0.07, y: 0.05, facing: Math.PI / 6 },
  { x: 0.07, y: -0.05, facing: -Math.PI / 6 },
];

/** Readings (0..cap) of light sensors mounted on a robot at `pose`, in the order given: by default left, then right. */
export function lightSensors(pose: Pose, lights: Light[], offsets: LightSensor[] = DEFAULT_LIGHT_SENSORS, cap = 1): number[] {
  const c = Math.cos(pose.theta);
  const s = Math.sin(pose.theta);
  return offsets.map((sensor) => {
    const x = pose.x + sensor.x * c - sensor.y * s;
    const y = pose.y + sensor.x * s + sensor.y * c;
    if (sensor.facing === undefined) return lightAt(lights, { x, y }, cap);
    const fx = Math.cos(pose.theta + sensor.facing);
    const fy = Math.sin(pose.theta + sensor.facing);
    let total = 0;
    for (const light of lights) {
      const dx = light.x - x;
      const dy = light.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 1e-12) return cap;
      // A flat sensor catches less light the more it arrives from the side.
      total += (light.intensity / d2) * Math.max(0, (dx * fx + dy * fy) / Math.sqrt(d2));
    }
    return Math.min(cap, total);
  });
}
