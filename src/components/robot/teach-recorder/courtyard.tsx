"use client";

import { memo, useId } from "react";
import { WorldScene, useWorld } from "@/components/stage";
import type { World as SimWorld } from "@/lib/sim";

/**
 * A corridor as a place: a white floor between walls, the outer one round the building and the inner ones round
 * courtyards with trees. A courtyard is what the simulator knows as a block: the same rectangles, in the same places.
 */

type Box = { left: number; right: number; top: number; bottom: number };
type Corner = { x: number; y: number; r: number };

/** The trees of a courtyard, along its longer side: how far from the middle of that line, and how big, m. */
const TREES = [
  { off: 0.04, r: 0.085 },
  { off: -0.06, r: 0.065 },
  { off: 0.02, r: 0.095 },
  { off: -0.03, r: 0.07 },
];

export const CorridorFloor = memo(function CorridorFloor({ world }: { world: SimWorld }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const wall = Math.min(9, Math.max(5, w.s(0.04)));
  /** How much of a wall's near side shows, and how far its shadow falls, px. As the arena's own rim and crates. */
  const side = Math.min(8, Math.max(3, w.s(0.035)));
  const drop = Math.min(6, Math.max(3, w.s(0.03)));

  const { bounds } = world;
  const boxes = world.obstacles.flatMap((o): Box[] => {
    if (o.kind !== "rect") return [];
    const box = { left: o.x - o.w / 2, right: o.x + o.w / 2, top: o.y + o.h / 2, bottom: o.y - o.h / 2 };
    return [box];
  });
  const px = (box: Box): Box => ({
    left: w.x(box.left),
    // A courtyard against the outer wall shares it.
    right: w.x(box.right) + (box.right > bounds.maxX - 0.03 ? wall : 0),
    top: w.y(box.top) - (box.top > bounds.maxY - 0.03 ? wall : 0),
    bottom: w.y(box.bottom),
  });

  // Two boxes that meet, the second standing on the first, are one courtyard with a bend in it.
  const yards: { shape: Corner[]; face: Corner[]; boxes: Box[] }[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const next = boxes[i + 1];
    const joined = next !== undefined && Math.abs(next.bottom - boxes[i].top) < 0.06 && next.left < boxes[i].right && next.right > boxes[i].left;
    const mine = joined ? [boxes[i], next] : [boxes[i]];
    if (joined) i++;
    const corners = (lift: number): Corner[] => {
      const a = px(mine[0]);
      const b = mine[1] ? px(mine[1]) : null;
      const bottom = a.bottom - lift;
      const own = 4;
      const points = b
        ? [
            { x: a.left, y: bottom, r: own },
            { x: a.right, y: bottom, r: own },
            { x: a.right, y: a.top, r: own },
            { x: b.right, y: a.top, r: 0 },
            { x: b.right, y: b.top, r: own },
            { x: b.left, y: b.top, r: own },
            { x: b.left, y: a.top, r: 0 },
            { x: a.left, y: a.top, r: 0 },
          ]
        : [
            { x: a.left, y: bottom, r: own },
            { x: a.right, y: bottom, r: own },
            { x: a.right, y: a.top, r: mine[0].right > bounds.maxX - 0.03 && mine[0].top > bounds.maxY - 0.03 ? wall + 3 : own },
            { x: a.left, y: a.top, r: own },
          ];
      return points;
    };
    yards.push({ shape: corners(0), face: corners(side), boxes: mine });
  }

  return (
    <g>
      <WorldScene world={{ ...world, obstacles: [] }} grid={0.1} />
      {yards.map((yard, i) => {
        const face = outline(yard.face);
        const clip = `yard-${id}-${i}`;
        return (
          <g key={i}>
            <clipPath id={clip}>
              <path d={face} />
            </clipPath>
            <path d={outline(yard.shape)} transform={`translate(0 ${drop})`} fill="var(--scene-shadow)" />
            <path d={outline(yard.shape)} fill="var(--wall-edge)" />
            <path d={face} fill="var(--pad-done)" />
            <g clipPath={`url(#${clip})`}>
              {/* the far wall shades a strip of the grass */}
              <path d={face} fill="none" stroke="var(--scene-shadow)" strokeWidth={2 * wall} transform={`translate(0 ${drop})`} />
              {yard.boxes.flatMap((box, k) => trees(box, k + i).map(({ x, y, r }, n) => <Tree key={`${k}-${n}`} x={w.x(x)} y={w.y(y) - side / 2} r={w.s(r)} drop={drop} />))}
              <path d={face} fill="none" stroke="var(--wall)" strokeWidth={2 * wall} strokeLinejoin="round" />
            </g>
          </g>
        );
      })}
    </g>
  );
});

function trees({ left, right, top, bottom }: Box, from: number): { x: number; y: number; r: number }[] {
  const [wide, high] = [right - left, top - bottom];
  const along = Math.max(wide, high);
  const count = Math.max(1, Math.round(along / 0.36));
  return Array.from({ length: count }, (_, i) => {
    const { off, r } = TREES[(i + from) % TREES.length];
    const share = (i + 0.5) / count;
    const slack = Math.max(0, Math.min(wide, high) / 2 - 0.1 - r);
    const aside = Math.max(-slack, Math.min(slack, off * 1.6));
    return wide >= high ? { x: left + share * wide, y: (top + bottom) / 2 + aside, r } : { x: (left + right) / 2 + aside, y: bottom + share * high, r };
  });
}

const LEAF = "color-mix(in oklab, var(--green) 52%, var(--pad-done))";
const LIGHT = "color-mix(in oklab, var(--green) 26%, var(--pad-done))";

function Tree({ x, y, r, drop }: { x: number; y: number; r: number; drop: number }) {
  return (
    <g>
      <circle cx={x} cy={y + drop} r={r} fill="var(--scene-shadow)" />
      <circle cx={x} cy={y} r={r} fill={LEAF} />
      <circle cx={x - r * 0.24} cy={y - r * 0.26} r={r * 0.5} fill={LIGHT} />
    </g>
  );
}

/** A closed path through the corners, each rounded by its own radius. */
function outline(corners: readonly Corner[]): string {
  let d = "";
  corners.forEach((corner, i) => {
    const before = corners[(i + corners.length - 1) % corners.length];
    const after = corners[(i + 1) % corners.length];
    const toward = (other: Corner): string => {
      const length = Math.hypot(other.x - corner.x, other.y - corner.y);
      const share = length < 1e-6 ? 0 : Math.min(corner.r, length / 2) / length;
      return `${(corner.x + (other.x - corner.x) * share).toFixed(1)} ${(corner.y + (other.y - corner.y) * share).toFixed(1)}`;
    };
    d += `${i === 0 ? "M" : "L"}${toward(before)}Q${corner.x.toFixed(1)} ${corner.y.toFixed(1)} ${toward(after)}`;
  });
  return `${d}Z`;
}
