"use client";

import { type ReactNode, useId } from "react";
import { type Vec2 } from "@/lib/math/vec";
import { type Pose } from "@/lib/sim/diffdrive";
import { DEFAULT_ROVER, type RoverParams } from "@/lib/sim/rover";
import { type World as SimWorld } from "@/lib/sim/world";
import { type Tone, toneVar } from "./shapes";
import { useWorld } from "./world";

export type RoverGlyphProps = {
  pose: Pose;
  params?: RoverParams;
  /** Body colour. The course's rover is the accent blue; use "violet" for an estimate of where the robot thinks it is. */
  tone?: Tone;
  /** Draw as an outline only: for estimates, predictions and previous positions. */
  ghost?: boolean;
  /** Wheel rim speeds in m/s. When given, an arrow beside each wheel shows how fast it turns. */
  wheelSpeeds?: { left: number; right: number };
  /** How far each wheel has rolled, m. When given, the tyre treads move with it. */
  wheelTravel?: { left: number; right: number };
  /** Show the line-sensor positions under the front of the robot. */
  lineSensors?: boolean;
  /** Light the front bumper red. */
  bumper?: boolean;
  opacity?: number;
  children?: ReactNode;
};

/**
 * The course's reference robot seen from above: a round body on two wheels, with a dark visor across the front
 * that holds the two round faces of its distance sensor. The body is exactly the size the simulator collides with.
 */
export function RoverGlyph({ pose, params = DEFAULT_ROVER, tone = "accent", ghost, wheelSpeeds, wheelTravel, lineSensors, bumper, opacity }: RoverGlyphProps) {
  const w = useWorld();
  const r = w.s(params.bodyRadius);
  const half = w.s(params.wheelBase / 2);
  const wheelLen = Math.max(8, w.s(params.wheelRadius * 2));
  const wheelThick = Math.max(4, w.s(0.026));
  const cx = w.x(pose.x);
  const cy = w.y(pose.y);
  const turn = `translate(${cx} ${cy}) rotate(${(-pose.theta * 180) / Math.PI})`;
  const colour = toneVar(tone);
  const arrowScale = w.s(0.28); // pixels of arrow per (m/s)

  if (ghost) {
    return (
      <g transform={turn} opacity={opacity} fill="none" stroke={colour} strokeLinejoin="round">
        <circle r={r} fill={colour} fillOpacity={0.08} strokeWidth={1.75} strokeDasharray="4 4" />
        {[-1, 1].map((side) => (
          <rect key={side} x={-wheelLen / 2} y={side * half - wheelThick / 2} width={wheelLen} height={wheelThick} rx={Math.min(2.5, wheelThick / 2)} strokeWidth={1.5} strokeDasharray="3 3" />
        ))}
        <path d={`M${r * 0.78} 0L${r * 0.3} ${-r * 0.3}L${r * 0.3} ${r * 0.3}Z`} strokeWidth={1.5} />
      </g>
    );
  }

  const edge = tone === "accent" ? "var(--accent-edge)" : `color-mix(in oklab, ${colour} 70%, black)`;
  const drop = Math.max(2, Math.min(5, r * 0.16));
  // The visor: the front slice of the body, set in a little from the rim.
  const rv = r * 0.88;
  const chord = r * 0.3;
  const reach = Math.sqrt(rv * rv - chord * chord);
  const eye = Math.max(1.5, r * 0.16);
  const pitch = wheelLen / 3;

  return (
    <g opacity={opacity}>
      <circle cx={cx} cy={cy + drop} r={r} fill="var(--scene-shadow)" />
      <g transform={turn}>
        <circle r={r} fill={colour} />
      </g>
      {/* Light from above: it stays where it is while the robot turns under it. */}
      <circle cx={cx} cy={cy - r * 0.07} r={r * 0.8} fill="#fff" opacity={0.14} />
      <g transform={turn}>
        {/* wheels: left is +y in the robot frame, which is up on screen before rotation */}
        {([
          [-1, wheelTravel?.left],
          [1, wheelTravel?.right],
        ] as const).map(([side, travel]) => {
          const top = side * half - wheelThick / 2;
          const phase = travel === undefined ? 0 : ((w.s(travel) % pitch) + pitch) % pitch;
          return (
            <g key={side}>
              <rect x={-wheelLen / 2} y={top} width={wheelLen} height={wheelThick} rx={Math.min(3, wheelThick / 2)} fill="var(--tyre)" />
              {wheelThick >= 5 &&
                [0, 1, 2].map((k) => {
                  const x = -wheelLen / 2 + k * pitch + phase;
                  if (x < -wheelLen / 2 + 1.5 || x > wheelLen / 2 - 1.5) return null;
                  return <line key={k} x1={x} x2={x} y1={top + 1} y2={top + wheelThick - 1} stroke="#fff" strokeOpacity={0.3} strokeWidth={1.25} />;
                })}
            </g>
          );
        })}
        <path d={`M${chord} ${-reach}A${rv} ${rv} 0 0 1 ${chord} ${reach}Z`} fill="var(--visor)" stroke="var(--visor)" strokeWidth={1.5} strokeLinejoin="round" />
        {[-1, 1].map((side) => (
          <circle key={side} cx={r * 0.6} cy={side * r * 0.3} r={eye} fill="var(--eye)" stroke="var(--cyan)" strokeWidth={Math.max(1, eye * 0.32)} />
        ))}
        {/* the package it carries: a cardboard parcel strapped to the back */}
        {params.payload && (
          <g>
            <rect x={-r * 0.74} y={-r * 0.44} width={r * 0.86} height={r * 0.88} rx={Math.min(3, r * 0.12)} fill="var(--crate)" stroke="var(--crate-edge)" strokeWidth={1.25} />
            <path d={`M${-r * 0.31} ${-r * 0.44}V${r * 0.44}M${-r * 0.74} 0H${r * 0.12}`} fill="none" stroke="var(--crate-tape)" strokeWidth={Math.max(1.5, r * 0.11)} />
          </g>
        )}
        <circle r={r - 0.75} fill="none" stroke={edge} strokeWidth={1.5} />
        {/* the bumper: the front of the rim, red while something is pressing on it */}
        <path
          d={`M${r * Math.cos(1.05)} ${-r * Math.sin(1.05)}A${r} ${r} 0 0 1 ${r * Math.cos(1.05)} ${r * Math.sin(1.05)}`}
          fill="none"
          stroke={bumper ? "var(--red)" : "#fff"}
          strokeOpacity={bumper ? 1 : 0.45}
          strokeWidth={bumper ? 4 : 2}
          strokeLinecap="round"
        />
        {lineSensors &&
          params.lineSensors.map((s, i) => (
            <circle key={i} cx={w.s(s.x)} cy={-w.s(s.y)} r={Math.max(1.75, w.s(0.005))} fill="#fff" stroke="var(--tyre)" strokeWidth={1} />
          ))}
        {wheelSpeeds &&
          ([
            [wheelSpeeds.left, -1],
            [wheelSpeeds.right, 1],
          ] as const).map(([speed, side]) => {
            const len = speed * arrowScale;
            if (Math.abs(len) < 3) return null;
            const yy = side * (r + 8);
            const head = Math.sign(len) * Math.min(8, Math.abs(len) * 0.6);
            const shape = `M0 ${yy}H${len - head}M${len} ${yy}L${len - head} ${yy - 4.5}L${len - head} ${yy + 4.5}Z`;
            return (
              <g key={side} strokeLinecap="round" strokeLinejoin="round">
                <path d={shape} fill="var(--mat)" stroke="var(--mat)" strokeWidth={6} />
                <path d={shape} fill="var(--orange)" stroke="var(--orange)" strokeWidth={3} />
              </g>
            );
          })}
      </g>
    </g>
  );
}

export type ArmGlyphProps = {
  /** Joint positions from base to tip, in world coordinates (from forwardKinematics()). */
  points: Vec2[];
  /** Link thickness in pixels. */
  thickness?: number;
  /** Draw as an outline only: for the "other" IK solution, targets and previous poses. */
  ghost?: boolean;
  tone?: Tone;
  /** Draw a floor mount under the base. */
  mount?: boolean;
  /** Gripper opening 0 (closed) .. 1 (open). Omit for no gripper. */
  gripper?: number;
  /** Colour of one specific joint, by index, to tie it to a slider. */
  jointTones?: (Tone | undefined)[];
  opacity?: number;
};

/** A planar arm: outlined links with coloured joints. */
export function ArmGlyph({ points, thickness = 14, ghost, tone = "accent", mount = true, gripper, jointTones, opacity }: ArmGlyphProps) {
  const w = useWorld();
  const px = points.map((p) => w.p(p));
  if (px.length < 2) return null;
  const outline = ghost ? toneVar(tone === "accent" ? "ink-3" : tone) : "var(--ink)";
  const last = px[px.length - 1];
  const prev = px[px.length - 2];
  const tipAngle = Math.atan2(last.y - prev.y, last.x - prev.x);
  const jaw = thickness * 1.05;
  const open = gripper === undefined ? 0 : 3 + gripper * thickness * 0.5;

  return (
    <g opacity={opacity} strokeLinecap="round" strokeLinejoin="round">
      {mount && !ghost && (
        <g>
          <path d={`M${px[0].x - thickness * 1.5} ${px[0].y + thickness * 1.15}h${thickness * 3}`} stroke="var(--ink)" strokeWidth={2} />
          <path
            d={`M${px[0].x - thickness * 0.9} ${px[0].y + thickness * 1.15}L${px[0].x - thickness * 0.55} ${px[0].y}h${thickness * 1.1}L${px[0].x + thickness * 0.9} ${px[0].y + thickness * 1.15}Z`}
            fill="var(--ink-3)"
            stroke="var(--ink)"
            strokeWidth={1.5}
          />
        </g>
      )}
      {px.slice(0, -1).map((a, i) => {
        const b = px[i + 1];
        return ghost ? (
          <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={outline} strokeWidth={2} strokeDasharray="5 5" />
        ) : (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--ink)" strokeWidth={thickness} />
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--raised)" strokeWidth={thickness - 3.5} />
          </g>
        );
      })}
      {gripper !== undefined && !ghost && (
        <g transform={`translate(${last.x} ${last.y}) rotate(${(tipAngle * 180) / Math.PI})`} stroke="var(--ink)" strokeWidth={3} fill="none">
          <path d={`M0 ${-open}h${jaw}`} />
          <path d={`M0 ${open}h${jaw}`} />
          <path d={`M0 ${-open}V${open}`} />
        </g>
      )}
      {px.map((p, i) => {
        const isTip = i === px.length - 1;
        if (isTip && gripper !== undefined) return null;
        const jointTone = jointTones?.[i] ?? tone;
        return ghost ? (
          <circle key={i} cx={p.x} cy={p.y} r={isTip ? 3 : 4} fill="var(--sunken)" stroke={outline} strokeWidth={1.75} />
        ) : (
          <circle key={i} cx={p.x} cy={p.y} r={isTip ? thickness * 0.3 : thickness * 0.42} fill={isTip ? "var(--ink)" : toneVar(jointTone)} stroke="var(--ink)" strokeWidth={1.75} />
        );
      })}
    </g>
  );
}

export type WorldSceneProps = {
  world: SimWorld;
  /** Ids of goals that have been reached; they turn green. */
  reached?: Iterable<string>;
  /** Hide the rim round the floor. */
  noBounds?: boolean;
  /** Spacing of the dots printed on the floor, m, or false for a plain floor. Defaults to 0.1. */
  grid?: number | false;
};

const clampPx = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** A rectangle that is roughly box-shaped is a cardboard crate; a long thin one is a piece of wall. */
function isCrate(w: number, h: number): boolean {
  const short = Math.min(w, h);
  return short >= 0.15 && Math.max(w, h) / short <= 4;
}

/**
 * Draw a simulation world as a practice arena seen from above: a white floor mat inside a dark rim, cardboard
 * crates and posts for things in the way, wall panels, dark tape, and target pads printed on the floor.
 * Light comes from above, so everything that stands on the floor casts a short hard shadow down the screen.
 */
export function WorldScene({ world, reached, noBounds, grid = 0.1 }: WorldSceneProps) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const done = new Set(reached ?? []);
  const b = world.bounds;
  const left = w.x(b.minX);
  const top = w.y(b.maxY);
  const width = w.s(b.maxX - b.minX);
  const height = w.s(b.maxY - b.minY);
  const rimmed = world.walled !== false && !noBounds;
  const rim = clampPx(w.s(0.04), 5, 9);
  const drop = clampPx(w.s(0.03), 3, 6);
  const corner = rimmed ? 3 : 12;

  let step = grid === false ? 0 : w.s(grid);
  let every = 5;
  if (step > 0 && step < 9) {
    step *= 5;
    every = 1;
  }
  const dots = (size: number, r: number, name: string) => (
    <pattern id={`${name}-${id}`} width={size} height={size} patternUnits="userSpaceOnUse" x={w.x(0) - size / 2} y={w.y(0) - size / 2}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="var(--mat-dot)" />
    </pattern>
  );

  /** One obstacle, drawn either as itself or as the shadow it casts. */
  const solid = (o: SimWorld["obstacles"][number], i: number, shadow: boolean): ReactNode => {
    const dy = shadow ? drop : 0;
    if (o.kind === "circle") {
      const r = w.s(o.r);
      if (shadow) return <circle key={i} cx={w.x(o.x)} cy={w.y(o.y) + dy} r={r} fill="var(--scene-shadow)" />;
      return (
        <g key={i}>
          <circle cx={w.x(o.x)} cy={w.y(o.y)} r={r - 0.75} fill={o.glass ? "var(--cyan-soft)" : "var(--crate)"} stroke={o.glass ? "var(--cyan)" : "var(--crate-edge)"} strokeWidth={1.5} />
          {!o.glass && r > 6 && <circle cx={w.x(o.x)} cy={w.y(o.y)} r={r * 0.52} fill="var(--crate-tape)" />}
        </g>
      );
    }
    if (o.kind === "wall") {
      const thick = clampPx(w.s(0.03), 4, 7);
      return (
        <line
          key={i}
          x1={w.x(o.a.x)}
          y1={w.y(o.a.y) + dy}
          x2={w.x(o.b.x)}
          y2={w.y(o.b.y) + dy}
          stroke={shadow ? "var(--scene-shadow)" : o.glass ? "var(--cyan)" : "var(--wall)"}
          strokeOpacity={!shadow && o.glass ? 0.55 : undefined}
          strokeWidth={thick}
          strokeLinecap="round"
        />
      );
    }
    const bw = w.s(o.w);
    const bh = w.s(o.h);
    const place = `translate(${w.x(o.x)} ${w.y(o.y) + dy})${o.angle ? ` rotate(${(-o.angle * 180) / Math.PI})` : ""}`;
    const round = Math.min(4, Math.min(bw, bh) * 0.12);
    if (shadow) return <rect key={i} transform={place} x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={round} fill="var(--scene-shadow)" />;
    if (o.glass) {
      return <rect key={i} transform={place} x={-bw / 2 + 0.75} y={-bh / 2 + 0.75} width={bw - 1.5} height={bh - 1.5} rx={round} fill="var(--cyan-soft)" stroke="var(--cyan)" strokeWidth={1.5} />;
    }
    if (!isCrate(o.w, o.h)) return <rect key={i} transform={place} x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={Math.min(3, round)} fill="var(--wall)" />;
    // A cardboard box from above: two flaps meeting along the middle, taped shut.
    const along = bw >= bh;
    const tape = Math.max(3, Math.min(bw, bh) * 0.2);
    const lid = Math.max(2, Math.min(bw, bh) * 0.1);
    return (
      <g key={i} transform={place}>
        <rect x={-bw / 2 + 0.75} y={-bh / 2 + 0.75} width={bw - 1.5} height={bh - 1.5} rx={round} fill="var(--crate)" stroke="var(--crate-edge)" strokeWidth={1.5} />
        {along ? (
          <rect x={-bw / 2 + 1.5} y={-tape / 2} width={bw - 3} height={tape} fill="var(--crate-tape)" />
        ) : (
          <rect x={-tape / 2} y={-bh / 2 + 1.5} width={tape} height={bh - 3} fill="var(--crate-tape)" />
        )}
        {/* the lid's folded edge, just inside the rim */}
        <rect x={-bw / 2 + lid} y={-bh / 2 + lid} width={bw - 2 * lid} height={bh - 2 * lid} rx={Math.max(1, round - 1)} fill="none" stroke="var(--crate-edge)" strokeWidth={1} strokeOpacity={0.45} />
      </g>
    );
  };

  return (
    <g>
      <defs>
        {step > 0 && dots(step, 1.1, "mat-dot")}
        {step > 0 && every > 1 && dots(step * every, 1.9, "mat-dot-major")}
        <clipPath id={`mat-${id}`}>
          <rect x={left} y={top} width={width} height={height} rx={corner} />
        </clipPath>
      </defs>

      {/* the board: its shadow, its rim, and the mat inside */}
      {rimmed ? (
        <>
          <rect x={left - rim} y={top - rim + drop + 1} width={width + 2 * rim} height={height + 2 * rim} rx={rim + corner} fill="var(--wall-edge)" />
          <rect x={left - rim} y={top - rim} width={width + 2 * rim} height={height + 2 * rim} rx={rim + corner} fill="var(--wall)" />
        </>
      ) : (
        <rect x={left} y={top + drop} width={width} height={height} rx={corner} fill="var(--mat-edge)" />
      )}
      <rect x={left} y={top} width={width} height={height} rx={corner} fill="var(--mat)" />

      <g clipPath={`url(#mat-${id})`}>
        {step > 0 && <rect x={left} y={top} width={width} height={height} fill={`url(#mat-dot-${id})`} />}
        {step > 0 && every > 1 && <rect x={left} y={top} width={width} height={height} fill={`url(#mat-dot-major-${id})`} />}

        {(world.tapes ?? []).map((tape, i) => {
          const d = tape.points.map((p, k) => `${k === 0 ? "M" : "L"}${w.x(p.x).toFixed(1)} ${w.y(p.y).toFixed(1)}`).join("") + (tape.closed ? "Z" : "");
          return <path key={`t${i}`} d={d} fill="none" stroke="var(--tape)" strokeWidth={Math.max(2, w.s(tape.width))} strokeLinejoin="round" strokeLinecap="round" />;
        })}

        {/* target pads are printed on the floor: flat, no shadow */}
        {(world.goals ?? []).map((g) => {
          const hit = done.has(g.id);
          const r = w.s(g.r);
          const x = w.x(g.x);
          const y = w.y(g.y);
          const ring = hit ? "var(--green)" : "var(--yellow)";
          return (
            <g key={g.id}>
              <circle cx={x} cy={y} r={r - 1.25} fill={hit ? "var(--pad-done)" : "var(--pad)"} stroke={ring} strokeWidth={2.5} />
              {r >= 14 && !hit && <circle cx={x} cy={y} r={r * 0.5} fill="none" stroke={ring} strokeWidth={2} strokeOpacity={0.7} />}
              {r >= 14 && hit && (
                <path d={`M${x - r * 0.3} ${y + r * 0.02}l${r * 0.2} ${r * 0.2}l${r * 0.38} ${-r * 0.42}`} fill="none" stroke="var(--green)" strokeWidth={Math.max(2.5, r * 0.13)} strokeLinecap="round" strokeLinejoin="round" />
              )}
            </g>
          );
        })}

        {world.obstacles.map((o, i) => solid(o, i, true))}
        {world.obstacles.map((o, i) => solid(o, i, false))}

        {(world.goals ?? []).map((g) => {
          if (!g.label) return null;
          const hit = done.has(g.id);
          return (
            <text
              key={g.id}
              x={w.x(g.x)}
              y={w.y(g.y) - w.s(g.r) - 7}
              textAnchor="middle"
              fill={hit ? "var(--green)" : "var(--ink-2)"}
              stroke="var(--mat)"
              strokeWidth={4}
              paintOrder="stroke"
              className="pointer-events-none text-xs font-bold"
            >
              {g.label}
            </text>
          );
        })}
      </g>
    </g>
  );
}
