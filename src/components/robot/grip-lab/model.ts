/**
 * What the grip lab plays when the learner presses Lift, with no React: where the fingers and the item are at each
 * moment of a lift, for each way a grasp can end. Tested in scripts/test-bench-arm.mjs.
 *
 * Heights are in metres above the table, x is across from the item's middle, and time runs from 0 to 1.
 */
import { ITEMS } from "@/lib/sim/bench-arm";
import { type Grasp, halfWidthAt } from "@/lib/sim/grasp";

export const LIFT = {
  /** How far the fingers rise, m. */
  rise: 0.02,
  /** Half the gap between fingers that have closed on nothing, m. */
  shut: 0.002,
  /** Where the table ends, m to the side of the item's middle. A round item that squirts out rolls off it. */
  edge: 0.058,
  /** How far across a round item has rolled when a squirt has played out, m. */
  roll: 0.12,
  /** How far under the table top it has fallen by then, m: out of the picture. */
  drop: 0.09,
  /** How long each ending plays, s. */
  seconds: { held: 0.9, slid: 0.9, squirted: 1.7, missed: 0.5 },
  /** The share of a squirt spent closing the fingers; the rest is the item rolling away. */
  closing: 0.36,
};

export type LiftPose = {
  /** The height of the grasp point: where the fingertips meet. */
  fingerY: number;
  /** Half the gap between the fingers' inner faces. */
  half: number;
  item: {
    /** How far the item's middle has moved across, m. */
    x: number;
    /** The height of the item's bottom: under 0 once it has rolled off the end of the table. */
    bottom: number;
    /** How far a round item has turned, rad, clockwise. */
    spin: number;
  };
};

const easeOut = (u: number) => 1 - (1 - u) * (1 - u) * (1 - u);
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

/** The fingers resting on the item at the grasp height, before anything is lifted. */
export function restPose(grasp: Grasp): LiftPose {
  return { fingerY: grasp.height, half: Math.max(LIFT.shut, grasp.halfWidth), item: { x: 0, bottom: 0, spin: 0 } };
}

/** The picture at a moment of the lift: `u` runs from 0 (the fingers at rest on the item) to 1 (the ending). */
export function liftPose(grasp: Grasp, u: number): LiftPose {
  const t = clamp01(u);
  const rest = restPose(grasp);
  const item = ITEMS[grasp.kind];
  if (grasp.outcome === "held") {
    const up = LIFT.rise * easeOut(t);
    return { fingerY: grasp.height + up, half: rest.half, item: { x: 0, bottom: up, spin: 0 } };
  }
  if (grasp.outcome === "slid") {
    // The fingers rise and the item stays: they slide up its sides and close once they are clear of its top.
    const fingerY = grasp.height + LIFT.rise * easeOut(t);
    const touching = halfWidthAt(grasp.kind, fingerY);
    const past = clamp01((fingerY - item.height) / 0.004);
    const half = item.round ? Math.max(LIFT.shut, touching) : rest.half + (LIFT.shut - rest.half) * past;
    return { fingerY, half, item: { x: 0, bottom: 0, spin: 0 } };
  }
  if (grasp.outcome === "squirted") {
    const r = item.width / 2;
    const closing = clamp01(t / LIFT.closing);
    const half = rest.half + (LIFT.shut - rest.half) * easeInOut(closing);
    // While the fingertips are on the round side, the item's middle and the fingertips stay one radius apart.
    const apart = Math.sqrt(Math.max(0, r * r - half * half));
    const away = clamp01((t - LIFT.closing) / (1 - LIFT.closing));
    const x = LIFT.roll * away * away;
    // Once its middle is past the table's end, it falls.
    const past = clamp01((x - LIFT.edge) / (LIFT.roll - LIFT.edge));
    const fallen = past > 0 ? -LIFT.drop * past * past : 0;
    if (grasp.squirts === "up") {
      // Squeezed from below its middle, the item rides up onto the closing fingertips, then tips off them and rolls away.
      const perched = grasp.height + apart - r;
      const settle = clamp01(away / 0.4);
      return { fingerY: grasp.height, half, item: { x, bottom: perched * (1 - settle * settle) + fallen, spin: x / r } };
    }
    // Squeezed from above its middle, the item is pressed onto the table and the fingertips ride up over it.
    return { fingerY: r + apart, half, item: { x, bottom: fallen, spin: x / r } };
  }
  // The fingers close on nothing.
  return { fingerY: grasp.height, half: rest.half + (LIFT.shut - rest.half) * easeOut(t), item: { x: 0, bottom: 0, spin: 0 } };
}
