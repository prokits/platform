import type { ReactNode } from "react";

/** Furniture seen from above, for this lesson's two pictures. All sizes in px; a thing's place is its middle. */

export const mixed = (tone: string, share: number) => `color-mix(in oklab, var(--${tone}) ${share}%, var(--mat))`;

export type BlockProps = { x: number; y: number; w: number; h: number; top: string; side: string; round?: number; /** How much of the near side shows. */ rise?: number; children?: ReactNode };

/** Something solid: its shadow, its near side and its top. Children draw on the top, from its upper left corner. */
export function Block({ x, y, w, h, top, side, round = 4, rise = 6, children }: BlockProps) {
  return (
    <g transform={`translate(${x - w / 2} ${y - h / 2})`}>
      <rect y={rise + 1} width={w} height={h} rx={round} fill="var(--scene-shadow)" />
      <rect width={w} height={h} rx={round} fill={side} />
      <rect width={w} height={h - rise} rx={round} fill={top} />
      {children}
    </g>
  );
}

export const WOOD = { top: mixed("crate", 80), side: "var(--crate-edge)" };

/** A cardboard box, `size` px wide. */
export function Parcel({ x, y, size }: { x: number; y: number; size: number }) {
  const rise = size * 0.18;
  return (
    <Block x={x} y={y} w={size} h={size} top="var(--crate)" side="var(--crate-edge)" round={size * 0.06} rise={rise}>
      <rect x={size * 0.4} width={size * 0.2} height={size - rise} fill="var(--crate-tape)" />
    </Block>
  );
}

export function Plant({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cy={r * 0.45} r={r} fill="var(--scene-shadow)" />
      <circle cy={r * 0.2} r={r * 0.72} fill="var(--crate-edge)" />
      {[0, 60, 120, 180, 240, 300].map((turn) => (
        <ellipse key={turn} transform={`rotate(${turn + 12})`} cx={r * 0.55} rx={r * 0.62} ry={r * 0.28} fill={turn % 120 === 0 ? "var(--green)" : mixed("green", 78)} />
      ))}
    </g>
  );
}
