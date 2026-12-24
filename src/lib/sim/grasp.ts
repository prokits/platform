/**
 * Whether two fingertips hold an item (chapter 9's grasp model, S28). Two point contacts in the plane, with the
 * fingers pushing straight across.
 *
 * Three questions, in the order the gripper meets them. Do the fingers close on the item at all? Does each push lie
 * inside the friction cone where it touches (if not, the squeeze itself pushes the item out)? Can friction at the
 * two contacts carry the weight? No dynamics: once held, an item stays held until it is let go.
 *
 * Heights are in metres above the surface the item stands on, forces in newtons, angles in radians.
 */
import { BENCH_ARM, ITEMS, type ItemKind } from "./bench-arm";

/** "missed": the fingers closed on nothing. "squirted": the squeeze pushed the item out. "slid": friction could not carry it. */
export type GraspOutcome = "held" | "slid" | "squirted" | "missed";

export type GraspInput = {
  kind: ItemKind;
  /** How high above the item's bottom the fingertips meet it, m. 1 cm unless told. */
  height?: number;
  /** The push of each finger, N. The gripper's 5 N unless told. */
  squeeze?: number;
  /** The friction coefficient between fingertip and item. The item's own unless told. */
  mu?: number;
  /** The item's weight, N. Its own unless told. */
  weight?: number;
};

export type Grasp = {
  kind: ItemKind;
  height: number;
  squeeze: number;
  mu: number;
  weight: number;
  /** The fingertips meet the item: the grasp point is above its bottom and at least 5 mm below its top. */
  gripped: boolean;
  /** Half the item's width at the grasp height, m: how far from its middle each fingertip touches. */
  halfWidth: number;
  /** The angle between the line square to the surface under a fingertip and the push, which is level. 0 on an upright side. */
  tilt: number;
  /** The friction cone's half-angle, tan⁻¹ μ. */
  cone: number;
  /** The push lies inside the cone, so the contacts do not slide as the fingers close. */
  inside: boolean;
  /** The most weight friction at the two contacts can carry, 2 × μ × squeeze, N. */
  carry: number;
  /** Which way a squirting item goes: up when gripped below its middle, down when above. */
  squirts: "up" | "down" | null;
  outcome: GraspOutcome;
};

export const GRASP = {
  /** The grasp height used when none is given: 1 cm above the item's bottom. */
  height: 0.01,
  /** The grasp point has to be at least this far below the item's top, m. */
  top: 0.005,
};

/** Half the item's width at a height above its bottom, m: 0 above its top and below its bottom. */
export function halfWidthAt(kind: ItemKind, height: number): number {
  const item = ITEMS[kind];
  if (height < 0 || height > item.height) return 0;
  if (!item.round) return item.width / 2;
  const r = item.width / 2;
  return Math.sqrt(Math.max(0, r * r - (height - r) * (height - r)));
}

/** What happens when the fingers close on an item and lift. */
export function grasp(input: GraspInput): Grasp {
  const item = ITEMS[input.kind];
  if (!item) throw new Error(`There is no item called "${String(input.kind)}". The items are ${Object.keys(ITEMS).join(", ")}.`);
  const height = input.height ?? GRASP.height;
  const squeeze = input.squeeze ?? BENCH_ARM.gripper.squeeze;
  const mu = input.mu ?? item.mu;
  const weight = input.weight ?? item.weight;
  const gripped = height > 0 && height <= item.height - GRASP.top + 1e-12;
  const r = item.width / 2;
  const tilt = item.round ? Math.asin(Math.min(1, Math.abs(height - r) / r)) : 0;
  const cone = Math.atan(mu);
  const inside = tilt <= cone + 1e-12;
  const carry = 2 * mu * squeeze;
  const outcome: GraspOutcome = !gripped ? "missed" : !inside ? "squirted" : carry < weight - 1e-12 ? "slid" : "held";
  return {
    kind: input.kind,
    height,
    squeeze,
    mu,
    weight,
    gripped,
    halfWidth: halfWidthAt(input.kind, height),
    tilt,
    cone,
    inside,
    carry,
    squirts: outcome === "squirted" ? (height < r ? "up" : "down") : null,
    outcome,
  };
}

/** The grasp heights at which the fingers close on the item at all: above its bottom, to 5 mm below its top. */
export function graspHeights(kind: ItemKind): [number, number] {
  return [0, ITEMS[kind].height - GRASP.top];
}

/**
 * The grasp heights at which the push lies inside the friction cone. Any height on an upright side; on a round one,
 * a band round the middle that widens with μ.
 */
export function holdingHeights(kind: ItemKind, mu: number = ITEMS[kind].mu): [number, number] {
  const item = ITEMS[kind];
  const [low, high] = graspHeights(kind);
  if (!item.round) return [low, high];
  const r = item.width / 2;
  const reach = r * Math.sin(Math.atan(mu));
  return [Math.max(low, r - reach), Math.min(high, r + reach)];
}

/** The least squeeze, N per finger, with which friction carries the item: weight ÷ (2 × μ). */
export function squeezeNeeded(kind: ItemKind, mu: number = ITEMS[kind].mu, weight: number = ITEMS[kind].weight): number {
  return weight / (2 * mu);
}
