import { type Vec2, clamp, wrapAngle } from "@/lib/math/vec";

/**
 * Planar serial arm. Joint angles are relative: q[0] is measured from the +x axis,
 * and each later joint is measured from the previous link.
 */

/** Positions of every joint, from the base to the tip. Length is q.length + 1. */
export function forwardKinematics(q: number[], lengths: number[], base: Vec2 = { x: 0, y: 0 }): Vec2[] {
  const points: Vec2[] = [base];
  let angle = 0;
  let x = base.x;
  let y = base.y;
  for (let i = 0; i < q.length; i++) {
    angle += q[i];
    x += lengths[i] * Math.cos(angle);
    y += lengths[i] * Math.sin(angle);
    points.push({ x, y });
  }
  return points;
}

export function tipOf(q: number[], lengths: number[], base: Vec2 = { x: 0, y: 0 }): Vec2 {
  const points = forwardKinematics(q, lengths, base);
  return points[points.length - 1];
}

/** Absolute angle of the last link (the tool's orientation). */
export function toolAngle(q: number[]): number {
  return wrapAngle(q.reduce((sum, a) => sum + a, 0));
}

export type IkSolution = {
  q: [number, number];
  /** False when the target was out of reach and the arm is pointing at the closest reachable point. */
  reachable: boolean;
};

/**
 * Closed-form inverse kinematics for a two-link arm.
 * `elbow` picks between the two mirror-image solutions: +1 bends counter-clockwise, -1 clockwise.
 */
export function inverseKinematics2(
  target: Vec2,
  l1: number,
  l2: number,
  elbow: 1 | -1 = 1,
  base: Vec2 = { x: 0, y: 0 },
): IkSolution {
  const x = target.x - base.x;
  const y = target.y - base.y;
  const d = Math.hypot(x, y);
  const reachable = d <= l1 + l2 + 1e-9 && d >= Math.abs(l1 - l2) - 1e-9;
  const cos2 = clamp((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1);
  const q2 = elbow * Math.acos(cos2);
  const q1 = Math.atan2(y, x) - Math.atan2(l2 * Math.sin(q2), l1 + l2 * Math.cos(q2));
  return { q: [wrapAngle(q1), q2], reachable };
}

/** 2×n Jacobian: how the tip position changes with each joint angle. Returned as [row x, row y]. */
export function jacobian(q: number[], lengths: number[]): [number[], number[]] {
  const n = q.length;
  const abs: number[] = [];
  let a = 0;
  for (let i = 0; i < n; i++) {
    a += q[i];
    abs.push(a);
  }
  const jx = new Array<number>(n).fill(0);
  const jy = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let k = i; k < n; k++) {
      jx[i] -= lengths[k] * Math.sin(abs[k]);
      jy[i] += lengths[k] * Math.cos(abs[k]);
    }
  }
  return [jx, jy];
}

/**
 * One damped-least-squares IK step for an arm with any number of joints.
 * Returns the new joint angles, nudged so the tip moves toward the target.
 */
export function ikStep(q: number[], lengths: number[], target: Vec2, damping = 0.05, gain = 1, base: Vec2 = { x: 0, y: 0 }): number[] {
  const tip = tipOf(q, lengths, base);
  const ex = target.x - tip.x;
  const ey = target.y - tip.y;
  const [jx, jy] = jacobian(q, lengths);
  // dq = Jᵀ (J Jᵀ + λ² I)⁻¹ e, with a 2×2 inverse.
  const a = jx.reduce((s, v) => s + v * v, 0) + damping * damping;
  const b = jx.reduce((s, v, i) => s + v * jy[i], 0);
  const d = jy.reduce((s, v) => s + v * v, 0) + damping * damping;
  const det = a * d - b * b;
  if (Math.abs(det) < 1e-12) return q;
  const ux = (d * ex - b * ey) / det;
  const uy = (-b * ex + a * ey) / det;
  return q.map((qi, i) => qi + gain * (jx[i] * ux + jy[i] * uy));
}

/** Iterate `ikStep` until the tip is within `tolerance` of the target or the step budget runs out. */
export function solveIk(q0: number[], lengths: number[], target: Vec2, options: { iterations?: number; tolerance?: number; damping?: number; base?: Vec2 } = {}): { q: number[]; error: number } {
  const { iterations = 60, tolerance = 1e-4, damping = 0.05, base = { x: 0, y: 0 } } = options;
  let q = q0;
  let error = Infinity;
  for (let i = 0; i < iterations; i++) {
    const tip = tipOf(q, lengths, base);
    error = Math.hypot(target.x - tip.x, target.y - tip.y);
    if (error < tolerance) break;
    q = ikStep(q, lengths, target, damping, 1, base);
  }
  return { q, error };
}

/**
 * Yoshikawa manipulability for a planar arm: sqrt(det(J Jᵀ)).
 * It drops to zero at a singularity, where the tip loses a direction it can move in.
 */
export function manipulability(q: number[], lengths: number[]): number {
  const [jx, jy] = jacobian(q, lengths);
  const a = jx.reduce((s, v) => s + v * v, 0);
  const b = jx.reduce((s, v, i) => s + v * jy[i], 0);
  const d = jy.reduce((s, v) => s + v * v, 0);
  return Math.sqrt(Math.max(0, a * d - b * b));
}

/** Clamp each joint to its limits. `limits[i]` is [min, max] in radians. */
export function clampJoints(q: number[], limits: [number, number][]): number[] {
  return q.map((qi, i) => (limits[i] ? clamp(qi, limits[i][0], limits[i][1]) : qi));
}
