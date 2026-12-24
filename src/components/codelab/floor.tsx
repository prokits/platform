"use client";

import { useId } from "react";
import { useWorld } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import type { SceneItem } from "@/lib/python";
import type { Goal, World as SimWorld } from "@/lib/sim";
import type { FloorCover } from "./cover";

/**
 * What a rover room's floor can have on it beyond walls, boxes and tape, drawn by the lab's own picture on top of
 * the shared room: floor that ends (the top of the stairs), the tint of the floor the rover has been over,
 * checkpoints that are only there to be passed, the seats of stools, a box being put down, and things on the furniture.
 */

/**
 * Floor that ends: a dark hatched area with the lip of the first step along every side that meets floor, and its
 * name on it. The colours are the instrument panel's, which stay dark in both themes, because a hole is dark.
 */
export function Drops({ world }: { world: SimWorld }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const drops = world.drops ?? [];
  if (drops.length === 0) return null;
  const b = world.bounds;
  const lip = Math.max(3, Math.min(6, w.s(0.03)));
  return (
    <g data-lab-drops={drops.length}>
      <defs>
        <pattern id={`hatch-${id}`} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={3} height={8} fill="var(--panel-line)" />
        </pattern>
      </defs>
      {drops.map((drop, i) => {
        const x = w.x(drop.x - drop.w / 2);
        const y = w.y(drop.y + drop.h / 2);
        const width = w.s(drop.w);
        const height = w.s(drop.h);
        // A side against the room's wall is a wall. Every other side is where the floor stops.
        const open = {
          left: drop.x - drop.w / 2 > b.minX + 0.01,
          right: drop.x + drop.w / 2 < b.maxX - 0.01,
          top: drop.y + drop.h / 2 < b.maxY - 0.01,
          bottom: drop.y - drop.h / 2 > b.minY + 0.01,
        };
        const upright = height > width * 1.25;
        const cx = x + width / 2;
        const cy = y + height / 2;
        const name = drop.label ?? "Stairs";
        // The name fits along the longer side, or it is left out: a word that pokes out of the hole reads as a mistake.
        const fits = Math.max(width, height) >= name.length * 7.2 + 8 && Math.min(width, height) >= 16;
        return (
          <g key={i}>
            <rect x={x} y={y} width={width} height={height} fill="var(--panel)" />
            <rect x={x} y={y} width={width} height={height} fill={`url(#hatch-${id})`} opacity={0.9} />
            {/* The lip of the first step: a pale strip just inside the edge, and the edge itself drawn hard. */}
            <g fill="var(--panel-ink-2)" opacity={0.85}>
              {open.left && <rect x={x} y={y} width={lip} height={height} />}
              {open.right && <rect x={x + width - lip} y={y} width={lip} height={height} />}
              {open.top && <rect x={x} y={y} width={width} height={lip} />}
              {open.bottom && <rect x={x} y={y + height - lip} width={width} height={lip} />}
            </g>
            <g stroke="var(--ink)" strokeWidth={2} strokeLinecap="square">
              {open.left && <line x1={x} y1={y} x2={x} y2={y + height} />}
              {open.right && <line x1={x + width} y1={y} x2={x + width} y2={y + height} />}
              {open.top && <line x1={x} y1={y} x2={x + width} y2={y} />}
              {open.bottom && <line x1={x} y1={y + height} x2={x + width} y2={y + height} />}
            </g>
            {fits && (
              <text
                x={cx}
                y={cy}
                transform={upright ? `rotate(-90 ${cx} ${cy})` : undefined}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--panel-ink)"
                stroke="var(--panel)"
                strokeWidth={4}
                paintOrder="stroke"
                className="pointer-events-none text-xs font-bold"
              >
                {name}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/**
 * The floor the rover's body has been over by time `t`, tinted pale green. One path for the whole floor, a
 * rectangle for each run of covered cells along a row, so a room of three thousand cells is one element to draw.
 */
export function CoverTint({ cover, t }: { cover: FloorCover; t: number }) {
  const w = useWorld();
  const { grid, swept } = cover;
  const { cols, rows, cell, minX, minY } = grid;
  const size = w.s(cell);
  let d = "";
  for (let row = 0; row < rows; row++) {
    const top = w.y(minY + (row + 1) * cell);
    let from = -1;
    for (let col = 0; col <= cols; col++) {
      const i = row * cols + col;
      const on = col < cols && swept.covered[i] === 1 && swept.when[i] <= t + 1e-6;
      if (on && from < 0) from = col;
      if (!on && from >= 0) {
        d += `M${w.x(minX + from * cell).toFixed(1)} ${top.toFixed(1)}h${((col - from) * size).toFixed(1)}v${size.toFixed(1)}h${(-(col - from) * size).toFixed(1)}z`;
        from = -1;
      }
    }
  }
  if (d === "") return null;
  return <path d={d} fill="var(--green)" fillOpacity={0.24} shapeRendering="crispEdges" data-lab-cover />;
}

/**
 * Checkpoints: goals a run is judged by that are not places to stop at. A thin dashed ring, green once the rover
 * has been through it, so the floor does not fill up with targets.
 */
export function Checkpoints({ goals, reached }: { goals: readonly Goal[]; reached: readonly string[] }) {
  const w = useWorld();
  if (goals.length === 0) return null;
  return (
    <g data-lab-checkpoints={goals.length}>
      {goals.map((goal) => {
        const hit = reached.includes(goal.id);
        return <circle key={goal.id} cx={w.x(goal.x)} cy={w.y(goal.y)} r={Math.max(4, w.s(goal.r))} fill="none" stroke={hit ? "var(--green)" : "var(--ink-4)"} strokeOpacity={hit ? 0.8 : 1} strokeWidth={1.5} strokeDasharray={hit ? undefined : "3 5"} strokeLinecap="round" data-reached={hit ? "" : undefined} />;
      })}
    </g>
  );
}

/** The four legs of each stool, as its centre and the distance between two legs. Legs are posts labelled "Stool", four to a stool. */
export function stoolsOf(world: SimWorld): { at: Vec2; side: number; leg: number }[] {
  const legs = world.obstacles.flatMap((o) => (o.kind === "circle" && o.label === "Stool" ? [o] : []));
  const out: { at: Vec2; side: number; leg: number }[] = [];
  for (let i = 0; i + 3 < legs.length; i += 4) {
    const four = legs.slice(i, i + 4);
    const xs = four.map((leg) => leg.x);
    const ys = four.map((leg) => leg.y);
    out.push({ at: { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }, side: Math.max(...xs) - Math.min(...xs), leg: four[0].r });
  }
  return out;
}

/**
 * A stool's seat over its four legs: see-through, because from above a seat would hide the very gaps between the
 * legs that the lesson is about. The legs themselves are the room's posts and are already drawn.
 */
export function StoolSeats({ world }: { world: SimWorld }) {
  const w = useWorld();
  const stools = stoolsOf(world);
  if (stools.length === 0) return null;
  return (
    <g data-lab-stools={stools.length}>
      {stools.map((stool, i) => {
        const side = w.s(stool.side + 2 * stool.leg) + 3;
        return (
          <rect key={i} x={w.x(stool.at.x) - side / 2} y={w.y(stool.at.y) - side / 2} width={side} height={side} rx={Math.min(7, side * 0.22)} fill="var(--crate)" fillOpacity={0.3} stroke="var(--crate-edge)" strokeOpacity={0.75} strokeWidth={1.5} />
        );
      })}
    </g>
  );
}

/** A beep, shown: three arcs of sound off the rover while it lasts. */
export function BeepMark({ at, radius }: { at: Vec2; radius: number }) {
  const w = useWorld();
  const x = w.x(at.x);
  const y = w.y(at.y);
  const r = w.s(radius);
  const arc = (reach: number): string => {
    const a = r + reach;
    // A quarter of a ring, up and to the right of the rover.
    return `M${(x + a * Math.cos(-Math.PI / 12)).toFixed(1)} ${(y + a * Math.sin(-Math.PI / 12)).toFixed(1)}A${a} ${a} 0 0 0 ${(x + a * Math.cos((-5 * Math.PI) / 12)).toFixed(1)} ${(y + a * Math.sin((-5 * Math.PI) / 12)).toFixed(1)}`;
  };
  return (
    <g fill="none" stroke="var(--ink)" strokeLinecap="round" data-lab-beep>
      <path d={arc(5)} strokeWidth={2.25} />
      <path d={arc(10)} strokeWidth={2} opacity={0.65} />
      <path d={arc(15)} strokeWidth={1.75} opacity={0.35} />
    </g>
  );
}

/** How long a box takes to come down, s. It stands on the floor from the moment it lands. */
const DROP_SECONDS = 0.3;

/**
 * Boxes on their way down: in the last moments before one lands it is drawn over the room, larger the higher it still
 * is, with its shadow closing in under it. Once it stands on the floor the shared room draws it, as any other box.
 */
export function FallingBoxes({ world, t }: { world: SimWorld; t: number }) {
  const w = useWorld();
  const falling = world.obstacles.flatMap((o) => (o.kind === "rect" && o.appears !== undefined && t < o.appears - 1e-6 && t > o.appears - DROP_SECONDS ? [o] : []));
  if (falling.length === 0) return null;
  return (
    <g data-lab-falling={falling.length} aria-hidden>
      {falling.map((o, i) => {
        // Height left to fall, 1 to 0, as something dropped covers it: slowly at first.
        const done = 1 - ((o.appears ?? 0) - t) / DROP_SECONDS;
        const height = 1 - done * done;
        const width = w.s(o.w);
        const depth = w.s(o.h);
        const scale = 1 + 0.45 * height;
        const lift = 0.35 * depth * height;
        return (
          <g key={i} transform={`translate(${w.x(o.x)} ${w.y(o.y)})`}>
            <rect x={-width / 2} y={-depth / 2 + 3} width={width} height={depth} rx={3} fill="var(--scene-shadow)" opacity={1 - 0.6 * height} />
            <g transform={`translate(0 ${-lift}) scale(${scale})`}>
              <rect x={-width / 2} y={-depth / 2} width={width} height={depth} rx={3} fill="var(--crate)" stroke="var(--crate-edge)" strokeWidth={1.5} />
              <rect x={-width / 2} y={-depth * 0.09} width={width} height={depth * 0.18} fill="var(--crate-tape)" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** Things standing on the furniture, such as the package on the flat's shelf: small boxes at their true size, and never too small to see. */
export function Items({ items }: { items?: readonly SceneItem[] }) {
  const w = useWorld();
  if (!items || items.length === 0) return null;
  return (
    <g data-lab-items={items.length}>
      {items.map((item) => {
        const side = Math.max(7, w.s(item.size));
        const x = w.x(item.x) - side / 2;
        const y = w.y(item.y) - side / 2;
        return (
          <g key={item.id}>
            <title>{item.label ?? item.id}</title>
            <rect x={x} y={y} width={side} height={side} rx={1.5} fill="var(--orange)" stroke="var(--ink)" strokeWidth={1.25} />
          </g>
        );
      })}
    </g>
  );
}

/**
 * The names of the pads again, where the shared room wrote them (see `WorldScene`): a planned route ends at a pad and
 * runs across its name, so with a route on the floor the names go on top of it.
 */
export function GoalNames({ goals, reached }: { goals: readonly Goal[]; reached: readonly string[] }) {
  const w = useWorld();
  return (
    <g aria-hidden data-lab-goal-names>
      {goals.map((goal) =>
        goal.label ? (
          <text key={goal.id} x={w.x(goal.x)} y={w.y(goal.y) - w.s(goal.r) - 7} textAnchor="middle" fill={reached.includes(goal.id) ? "var(--green)" : "var(--ink-2)"} stroke="var(--mat)" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke" className="pointer-events-none text-xs font-bold">
            {goal.label}
          </text>
        ) : null,
      )}
    </g>
  );
}
