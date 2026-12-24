/** Small 2D vector and angle toolkit used by every simulation and stage widget. */

export type Vec2 = { x: number; y: number };

export const vec = (x: number, y: number): Vec2 => ({ x, y });
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec2, s: number): Vec2 => ({ x: a.x * s, y: a.y * s });
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
/** z-component of the 3D cross product; positive when b is counter-clockwise from a. */
export const cross = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;
export const len = (a: Vec2): number => Math.hypot(a.x, a.y);
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);
export const norm = (a: Vec2): Vec2 => {
  const l = len(a);
  return l < 1e-12 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l };
};
/** Rotate counter-clockwise by `angle` radians. */
export const rot = (a: Vec2, angle: number): Vec2 => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
};
export const perp = (a: Vec2): Vec2 => ({ x: -a.y, y: a.x });
export const fromAngle = (angle: number, length = 1): Vec2 => ({
  x: Math.cos(angle) * length,
  y: Math.sin(angle) * length,
});
export const angleOf = (a: Vec2): number => Math.atan2(a.y, a.x);
export const mix = (a: Vec2, b: Vec2, t: number): Vec2 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const invLerp = (a: number, b: number, value: number): number =>
  a === b ? 0 : (value - a) / (b - a);
export const remap = (value: number, inMin: number, inMax: number, outMin: number, outMax: number): number =>
  lerp(outMin, outMax, invLerp(inMin, inMax, value));

export const TAU = Math.PI * 2;
export const deg = (radians: number): number => (radians * 180) / Math.PI;
export const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/** Wrap an angle to (-π, π]. */
export const wrapAngle = (angle: number): number => {
  let a = (angle + Math.PI) % TAU;
  if (a <= 0) a += TAU;
  return a - Math.PI;
};
/** Shortest signed rotation that takes `from` to `to`, in (-π, π]. */
export const angleDiff = (to: number, from: number): number => wrapAngle(to - from);

export const roundTo = (value: number, decimals = 2): number => {
  const k = 10 ** decimals;
  return Math.round(value * k) / k;
};

/** Format a number for a readout: fixed decimals, a real minus sign as in the lessons' prose, and never "−0.00". For the eye only: `Number()` cannot read it back. */
export const fmt = (value: number, decimals = 2): string => {
  if (!Number.isFinite(value)) return "–";
  const s = value.toFixed(decimals);
  return Number(s) === 0 ? (0).toFixed(decimals) : s.replace("-", "−");
};

/** Distance from point p to the segment a–b, plus the closest point on it. */
export const closestOnSegment = (p: Vec2, a: Vec2, b: Vec2): { point: Vec2; t: number; distance: number } => {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  const t = l2 < 1e-12 ? 0 : clamp(dot(sub(p, a), ab) / l2, 0, 1);
  const point = add(a, scale(ab, t));
  return { point, t, distance: dist(p, point) };
};
