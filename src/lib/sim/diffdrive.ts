import { type Vec2 } from "@/lib/math/vec";

/** Planar pose: position in metres, heading in radians (counter-clockwise from +x). */
export type Pose = { x: number; y: number; theta: number };

export const pose = (x = 0, y = 0, theta = 0): Pose => ({ x, y, theta });

/**
 * Move a unicycle-model robot with forward speed v (m/s) and turn rate w (rad/s) for dt seconds.
 * Uses the exact circular-arc solution, so it stays accurate at any time step.
 */
export function stepUnicycle(p: Pose, v: number, w: number, dt: number): Pose {
  if (Math.abs(w) < 1e-9) {
    return {
      x: p.x + v * Math.cos(p.theta) * dt,
      y: p.y + v * Math.sin(p.theta) * dt,
      theta: p.theta,
    };
  }
  const radius = v / w;
  const theta = p.theta + w * dt;
  return {
    x: p.x + radius * (Math.sin(theta) - Math.sin(p.theta)),
    y: p.y - radius * (Math.cos(theta) - Math.cos(p.theta)),
    theta,
  };
}

/** Wheel rim speeds (m/s) to body twist. `wheelBase` is the distance between the wheels. */
export function wheelsToTwist(left: number, right: number, wheelBase: number): { v: number; w: number } {
  return { v: (right + left) / 2, w: (right - left) / wheelBase };
}

/** Body twist to wheel rim speeds (m/s). */
export function twistToWheels(v: number, w: number, wheelBase: number): { left: number; right: number } {
  return { left: v - (w * wheelBase) / 2, right: v + (w * wheelBase) / 2 };
}

/** Step a differential-drive robot given wheel rim speeds (m/s). */
export function stepDiffDrive(p: Pose, left: number, right: number, wheelBase: number, dt: number): Pose {
  const { v, w } = wheelsToTwist(left, right, wheelBase);
  return stepUnicycle(p, v, w, dt);
}

/**
 * Instantaneous centre of curvature: the point the robot is circling right now.
 * Returns null when the robot drives straight (the centre is infinitely far away).
 */
export function turningCentre(p: Pose, left: number, right: number, wheelBase: number): Vec2 | null {
  const { v, w } = wheelsToTwist(left, right, wheelBase);
  if (Math.abs(w) < 1e-6) return null;
  const radius = v / w;
  return { x: p.x - radius * Math.sin(p.theta), y: p.y + radius * Math.cos(p.theta) };
}

/** Transform a point from the robot's frame (x forward, y left) into the world frame. */
export function robotToWorld(p: Pose, local: Vec2): Vec2 {
  const c = Math.cos(p.theta);
  const s = Math.sin(p.theta);
  return { x: p.x + local.x * c - local.y * s, y: p.y + local.x * s + local.y * c };
}

/** Transform a world point into the robot's frame (x forward, y left). */
export function worldToRobot(p: Pose, world: Vec2): Vec2 {
  const dx = world.x - p.x;
  const dy = world.y - p.y;
  const c = Math.cos(p.theta);
  const s = Math.sin(p.theta);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}
