"use client";

import { useEffect, useRef, useState } from "react";
import { RoverGlyph, World, useFrame, useReducedMotion, useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import type { Vec2 } from "@/lib/math/vec";
import { DEFAULT_ROVER, type Pose } from "@/lib/sim";
import { chapterTone } from "@/lib/course/tones";

/**
 * The whole course as one delivery: the rover's route through a building with a stop for every chapter, and a table
 * at the end for the package. A finished chapter's stop is filled in its own colour, the others are hollow.
 * With `play` the rover drives the route once and lights the stops as it passes them.
 */

type Plan = {
  view: { x: [number, number]; y: [number, number] };
  /** The way, through these points. */
  way: [number, number][];
  /** Which of those points are the chapters' stops, in order. */
  stops: number[];
  table: Vec2;
  /** Coloured floors, as left, bottom, width, height. */
  rooms: { at: [number, number, number, number]; tone: string; share: number }[];
  walls: [number, number, number, number][];
  plants: Vec2[];
};

const WIDE: Plan = {
  view: { x: [0, 6.6], y: [0, 2.4] },
  way: [[0.42, 0.5], [0.45, 1.3], [0.95, 1.9], [1.55, 1.45], [2.1, 0.72], [2.8, 0.5], [3.2, 1.2], [3.65, 1.85], [4.35, 1.68], [4.85, 1.1], [5.2, 0.55], [5.78, 0.55]],
  stops: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  table: { x: 6.24, y: 0.55 },
  rooms: [
    { at: [0, 0, 2.1, 2.4], tone: "cyan", share: 26 },
    { at: [2.1, 0, 2.25, 2.4], tone: "violet", share: 22 },
    { at: [4.35, 0, 2.25, 2.4], tone: "crate", share: 40 },
  ],
  walls: [[2.07, 0, 0.06, 0.36], [2.07, 1.08, 0.06, 1.32], [4.32, 0, 0.06, 1.32], [4.32, 2.04, 0.06, 0.36]],
  plants: [{ x: 1.75, y: 0.3 }, { x: 2.45, y: 2.1 }, { x: 6.25, y: 2.05 }],
};

const TALL: Plan = {
  view: { x: [0, 3.4], y: [0, 3.3] },
  way: [[0.4, 2.85], [1.12, 2.72], [1.84, 2.85], [2.56, 2.75], [3.02, 2.2], [2.56, 1.68], [1.84, 1.55], [1.12, 1.7], [0.48, 1.5], [0.38, 1.05], [0.6, 0.5], [1.2, 0.42], [1.85, 0.5], [2.38, 0.5]],
  stops: [0, 1, 2, 3, 5, 6, 7, 8, 10, 11, 12],
  table: { x: 2.9, y: 0.5 },
  rooms: [
    { at: [0, 2.2, 3.4, 1.1], tone: "cyan", share: 26 },
    { at: [0, 1.05, 3.4, 1.15], tone: "violet", share: 22 },
    { at: [0, 0, 3.4, 1.05], tone: "crate", share: 40 },
  ],
  walls: [[0, 2.17, 2.68, 0.06], [3.34, 2.17, 0.06, 0.06], [0, 1.02, 0.06, 0.06], [0.72, 1.02, 2.68, 0.06]],
  plants: [{ x: 0.3, y: 2.42 }, { x: 3.1, y: 1.28 }, { x: 2.1, y: 0.86 }],
};

const PER_LEG = 14;
/** How long the rover takes for the whole way, s, and when it has put the package down. */
const DRIVE = 4.6;
const SET_DOWN = DRIVE + 0.35;
const ROVER = { ...DEFAULT_ROVER, bodyRadius: 0.2, wheelBase: 0.31, wheelRadius: 0.075 };
const TONE_VAR: Record<string, string> = { blue: "accent" };

type Track = { points: Vec2[]; far: number[]; length: number; stops: number[] };

/** A smooth way through the points (Catmull-Rom), with the distance along it at each step. */
function track(plan: Plan): Track {
  const p = plan.way.map(([x, y]) => ({ x, y }));
  const points: Vec2[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = i === 0 ? 0 : 1; k <= PER_LEG; k++) {
      const t = k / PER_LEG;
      const mix = (q: number, r: number, s: number, u: number) => 0.5 * (2 * r + (s - q) * t + (2 * q - 5 * r + 4 * s - u) * t * t + (3 * r - q - 3 * s + u) * t * t * t);
      points.push({ x: mix(a.x, b.x, c.x, d.x), y: mix(a.y, b.y, c.y, d.y) });
    }
  }
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  return { points, far, length: far[far.length - 1], stops: plan.stops.map((i) => far[i * PER_LEG]) };
}

function poseAt({ points, far }: Track, at: number): Pose {
  let i = far.findIndex((d) => d >= at);
  if (i < 1) i = i === 0 ? 1 : far.length - 1;
  const [a, b] = [points[i - 1], points[i]];
  const share = Math.min(1, Math.max(0, (at - far[i - 1]) / (far[i] - far[i - 1] || 1)));
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, theta: Math.atan2(b.y - a.y, b.x - a.x) };
}

const TRACKS = { wide: track(WIDE), tall: track(TALL) };
const smooth = (t: number) => t * t * (3 - 2 * t);
const mixed = (tone: string, share: number) => `color-mix(in oklab, var(--${tone}) ${share}%, var(--mat))`;

export function CourseRoute({ done, play = false, className }: { /** For every chapter, whether it is finished. */ done: boolean[]; play?: boolean; className?: string }) {
  const still = useReducedMotion();
  const [time, setTime] = useState(play ? 0 : SET_DOWN);
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!box.current) return;
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.6 });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const t = still ? SET_DOWN : time;
  useFrame((dt) => setTime((was) => Math.min(SET_DOWN, was + dt)), play && seen && !still && time < SET_DOWN);

  const all = done.every(Boolean);
  const finished = done.filter(Boolean).length;
  const label = all
    ? "A building from above. The rover has driven a route past all eleven chapters and set its package down on the table at the end."
    : `A building from above, with a route past eleven numbered stops, one for each chapter. ${finished} of them ${finished === 1 ? "is" : "are"} filled in. The rover waits at the first that isn't, with the package on its back.`;

  return (
    <div ref={box} className={cn("relative overflow-hidden rounded-xl", className)}>
      <div className="relative aspect-[34/33] sm:hidden">
        <World view={TALL.view} padding={0} grid={false} scaleBar={false} label={label}>
          <Scene plan={TALL} way={TRACKS.tall} done={done} time={t} />
        </World>
      </div>
      <div className="relative hidden aspect-[66/24] sm:block">
        <World view={WIDE.view} padding={0} grid={false} scaleBar={false} label={label}>
          <Scene plan={WIDE} way={TRACKS.wide} done={done} time={t} />
        </World>
      </div>
    </div>
  );
}

function Scene({ plan, way, done, time }: { plan: Plan; way: Track; done: boolean[]; time: number }) {
  const { x, y, s } = useWorld();
  const all = done.every(Boolean);
  // With chapters still open, the rover drives as far as the first of them and waits there.
  const open = done.indexOf(false);
  const goal = all ? way.length : way.stops[open];
  const at = goal * smooth(Math.min(1, time / DRIVE));
  const pose = poseAt(way, at);
  const landed = all && time >= SET_DOWN;
  const path = (from: number, to: number) =>
    way.points
      .filter((_, i) => way.far[i] >= from && way.far[i] <= to)
      .map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(1)} ${y(p.y).toFixed(1)}`)
      .join("");
  const r = Math.max(11, Math.min(17, s(0.15)));
  const block = (cx: number, cy: number, w: number, h: number, top: string, side: string, rise: number) => (
    <g>
      <rect x={x(cx - w / 2)} y={y(cy + h / 2) + rise * 1.4} width={s(w)} height={s(h)} rx={s(0.03)} fill="var(--scene-shadow)" />
      <rect x={x(cx - w / 2)} y={y(cy + h / 2)} width={s(w)} height={s(h) + rise} rx={s(0.03)} fill={side} />
      <rect x={x(cx - w / 2)} y={y(cy + h / 2)} width={s(w)} height={s(h)} rx={s(0.03)} fill={top} />
    </g>
  );
  const parcel = 0.19;

  return (
    <g>
      {plan.rooms.map(({ at: [left, bottom, w, h], tone, share }) => (
        <rect key={tone} x={x(left)} y={y(bottom + h)} width={s(w) + 0.5} height={s(h) + 0.5} fill={mixed(tone, share)} />
      ))}
      {plan.plants.map((plant) => (
        <g key={`${plant.x} ${plant.y}`} transform={`translate(${x(plant.x)} ${y(plant.y)})`}>
          <circle cy={s(0.05)} r={s(0.13)} fill="var(--scene-shadow)" />
          <circle cy={s(0.02)} r={s(0.09)} fill="var(--crate-edge)" />
          {[12, 72, 132, 192, 252, 312].map((turn, i) => (
            <ellipse key={turn} transform={`rotate(${turn})`} cx={s(0.07)} rx={s(0.08)} ry={s(0.036)} fill={i % 2 ? mixed("green", 78) : "var(--green)"} />
          ))}
        </g>
      ))}
      {plan.walls.map(([left, bottom, w, h]) => (
        <g key={`${left} ${bottom}`}>
          <rect x={x(left)} y={y(bottom + h) + s(0.05)} width={s(w)} height={s(h)} fill="var(--scene-shadow)" />
          <rect x={x(left)} y={y(bottom + h)} width={s(w)} height={s(h)} rx={s(0.015)} fill="var(--wall)" />
        </g>
      ))}

      {/* the way: planned as dots, driven as a line */}
      <path d={path(0, way.length)} fill="none" stroke="var(--wall)" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" strokeDasharray="0.1 8" />
      <path d={path(0, at)} fill="none" stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />

      {way.stops.map((stop, i) => {
        const tone = chapterTone(i).name;
        const colour = `var(--${TONE_VAR[tone] ?? tone})`;
        const p = plan.way[plan.stops[i]];
        const lit = done[i] && (at >= stop - 0.02 || stop > goal);
        return (
          <g key={i} transform={`translate(${x(p[0])} ${y(p[1])})`}>
            <circle r={r + 3} fill="var(--mat)" />
            <circle r={r} fill={lit ? colour : "var(--mat)"} stroke={lit ? "none" : "var(--line-strong)"} strokeWidth={2.5} style={{ transition: "fill 180ms var(--ease-out)" }} />
            <text textAnchor="middle" dominantBaseline="central" fontSize={r * 1.02} className={cn("tabular font-extrabold", !lit ? "fill-ink-2" : tone === "blue" ? "fill-on-accent" : "fill-bg")}>
              {i + 1}
            </text>
          </g>
        );
      })}

      {/* the drop table, with a yellow dock in front of it */}
      <rect x={x(plan.table.x - 0.29)} y={y(plan.table.y + 0.24)} width={s(0.09)} height={s(0.48)} rx={s(0.02)} fill="var(--yellow)" opacity={0.75} />
      {block(plan.table.x + 0.06, plan.table.y, 0.42, 0.56, mixed("crate", 80), "var(--crate-edge)", s(0.045))}
      {landed && (
        <g className="settle-dot" style={{ animationDelay: "0ms" }}>
          {block(plan.table.x + 0.04, plan.table.y + 0.02, parcel, parcel, "var(--crate)", "var(--crate-edge)", s(0.03))}
          <rect x={x(plan.table.x + 0.04 - parcel * 0.1)} y={y(plan.table.y + 0.02 + parcel / 2)} width={s(parcel * 0.2)} height={s(parcel)} fill="var(--crate-tape)" />
        </g>
      )}
      <RoverGlyph pose={pose} params={{ ...ROVER, payload: !landed }} />
    </g>
  );
}
