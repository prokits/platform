import { ramp } from "./theme";
export type Point = { x: number; y: number };
export type Pose = Point & { theta: number; left: number; right: number };
export type Box = [number, number, number, number];
export const radius = 0.09,
  base = 0.14;
export const pose = (x: number, y: number, theta = 0): Pose => ({
  x,
  y,
  theta,
  left: 0,
  right: 0,
});
export const along = (p: Point, a: number, d: number) => ({
  x: p.x + d * Math.cos(a),
  y: p.y + d * Math.sin(a),
});
// Integrate constant rim velocities exactly over a frame, including signed tread travel.
export function step(p: Pose, l: number, r: number, dt = 1 / 30): Pose {
  const v = (l + r) / 2,
    w = (r - l) / base,
    t = p.theta + w * dt;
  const q =
    Math.abs(w) < 1e-9
      ? along(p, p.theta, v * dt)
      : {
          x: p.x + (v / w) * (Math.sin(t) - Math.sin(p.theta)),
          y: p.y + (v / w) * (Math.cos(p.theta) - Math.cos(t)),
        };
  return { ...q, theta: t, left: p.left + l * dt, right: p.right + r * dt };
}
// Each command specifies integrated centre travel and heading change over its interval.
export type Command = [
  start: number,
  end: number,
  metres: number,
  radians?: number,
];
export function simulate(start: Pose, commands: Command[], frames: number) {
  const poses = [start];
  for (let f = 1; f <= frames; f++) {
    let l = 0,
      r = 0;
    for (const [a, b, d, turn = 0] of commands) {
      if (f <= a || f > b) continue;
      const k = 30 * (ramp(f, a, b) - ramp(f - 1, a, b));
      l += k * (d - (turn * base) / 2);
      r += k * (d + (turn * base) / 2);
    }
    poses.push(step(poses[f - 1], l, r));
  }
  return poses;
}
// Slab intersection against axis-aligned walls and obstacles.
export function range(p: Point, a: number, boxes: Box[], max = 10) {
  let best = max;
  for (const [x, y, w, h] of boxes) {
    let near = 0,
      far = best;
    for (const [lo, hi, v] of [
      [x - p.x, x + w - p.x, Math.cos(a)],
      [y - p.y, y + h - p.y, Math.sin(a)],
    ]) {
      if (Math.abs(v) < 1e-9) {
        if (lo > 0 || hi < 0) far = -1;
        continue;
      }
      near = Math.max(near, Math.min(lo / v, hi / v));
      far = Math.min(far, Math.max(lo / v, hi / v));
    }
    if (near <= far) best = near;
  }
  return best;
}
