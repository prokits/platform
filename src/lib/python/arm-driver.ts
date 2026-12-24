/**
 * What a program's `arm` talks to, whatever the arm stands on. The session hands every `arm.` call to one of these
 * and knows nothing else about the arm, so each kind of scene brings its own: the bench seen from the side
 * (`BenchModel`), the older arm seen from above (`ArmModel` in session.ts), and, in chapter 11, the bench's arm on
 * a rover.
 */
import type { Vec2 } from "@/lib/math/vec";

/** What the camera sees: colour, kind, and where the thing's middle is, m. The colour is null for a thing that has none. */
export type Seen = { colour: string | null; kind: string; x: number };

export interface ArmDriver {
  /** Link lengths, m, from the base outward: `arm.LINKS`. */
  readonly links: readonly number[];
  /** How far each joint turns, rad: `arm.LIMITS`. */
  readonly limits: readonly (readonly [number, number])[];
  joints(): number[];
  /** Start a move to these angles and come back at once. */
  setJoints(q: number[]): void;
  /** True once the arm is where it was sent, or has stopped short of it for good. */
  arrived(): boolean;
  /** The hand, m. */
  tip(): Vec2;
  /** Close the gripper (true) or open it. Does not wait. */
  grip(closed: boolean): void;
  /** What the gripper holds, by name. Null for nothing. */
  holding(): string | null;
  /** What the camera sees, or null for an empty pad. Throws a HostError where there is no camera. */
  look(): Seen | null;
}

/** What `arm.look()` says in a scene with no camera. */
export const NO_CAMERA = "There is no camera over a pad in this scene.";
