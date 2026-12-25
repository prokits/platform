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
  // Small on a phone, so the wheels shrink with the body there and leave the face readable.
  const wheelLen = Math.max(r * 0.54, Math.min(r * 0.64, w.s(params.wheelRadius * 2)));
  const wheelThick = Math.max(r < 14 ? 2.5 : 4, w.s(0.026));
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
  // The body is a puck with some height. Seen from a little in front, its top face sits slightly up the screen
  // and a crescent of its side shows below, the same way the buttons in the interface show their edge.
  // The crescent stays at the bottom of the screen while the robot turns.
  const lift = Math.max(1.5, Math.min(4.5, r * 0.15));
  const rt = Math.max(0, r - lift / 2);
  const ty = cy - lift / 2;
  const top = `translate(${cx} ${ty}) rotate(${(-pose.theta * 180) / Math.PI})`;
  // Wheels sit in slots near the rim; keep them inside the top face.
  const axle = Math.min(half, rt - wheelThick / 2 - 1.5);
  // The visor: the front slice of the top face, set in a little from the rim.
  const rv = rt * 0.86;
  const chord = rt * 0.38;
  const reach = Math.sqrt(rv * rv - chord * chord);
  const eye = Math.max(1.75, rt * 0.2);
  const pitch = wheelLen / 3;

  return (
    <g opacity={opacity}>
      <circle cx={cx} cy={cy + drop} r={r} fill="var(--scene-shadow)" />
      <circle cx={cx} cy={cy} r={r} fill={edge} />
      <circle cx={cx} cy={ty} r={rt} fill={colour} />
      {/* Light from above: it stays where it is while the robot turns under it. */}
      <circle cx={cx} cy={ty - rt * 0.1} r={rt * 0.78} fill="#fff" opacity={0.16} />
      <g transform={top}>
        {/* wheels: left is +y in the robot frame, which is up on screen before rotation */}
        {([
          [-1, wheelTravel?.left],
          [1, wheelTravel?.right],
        ] as const).map(([side, travel]) => {
          const y = side * axle - wheelThick / 2;
          const phase = travel === undefined ? 0 : ((w.s(travel) % pitch) + pitch) % pitch;
          return (
            <g key={side}>
              <rect x={-wheelLen / 2} y={y} width={wheelLen} height={wheelThick} rx={Math.min(3, wheelThick / 2)} fill="var(--tyre)" />
              {wheelThick >= 5 &&
                [0, 1, 2].map((k) => {
                  const x = -wheelLen / 2 + k * pitch + phase;
                  if (x < -wheelLen / 2 + 1.5 || x > wheelLen / 2 - 1.5) return null;
                  return <line key={k} x1={x} x2={x} y1={y + 1} y2={y + wheelThick - 1} stroke="#fff" strokeOpacity={0.3} strokeWidth={1.25} />;
                })}
            </g>
          );
        })}
        <path d={`M${chord} ${-reach}A${rv} ${rv} 0 0 1 ${chord} ${reach}Z`} fill="var(--visor)" stroke="var(--visor)" strokeWidth={1.5} strokeLinejoin="round" />
        {[-1, 1].map((side) => (
          <g key={side}>
            <circle cx={rt * 0.62} cy={side * rt * 0.32} r={eye} fill="var(--eye)" stroke="var(--cyan)" strokeWidth={Math.max(1, eye * 0.34)} />
            {eye >= 4 && <circle cx={rt * 0.62 + eye * 0.18} cy={side * rt * 0.32} r={eye * 0.34} fill="var(--visor)" />}
          </g>
        ))}
        {/* the cargo rover's full crate: slatted wood, wider than the parcel and most of the way to the visor */}
        {params.payload === "crate" && (
          <g>
            <rect x={-rt * 0.84} y={-rt * 0.6} width={rt * 1.14} height={rt * 1.2} rx={Math.min(2.5, rt * 0.08)} fill="var(--crate)" stroke="var(--crate-edge)" strokeWidth={1.5} />
            {[-0.2, 0.2].map((k) => (
              <line key={k} x1={-rt * 0.84} x2={rt * 0.3} y1={rt * k} y2={rt * k} stroke="var(--crate-edge)" strokeWidth={Math.max(1, rt * 0.05)} strokeOpacity={0.55} />
            ))}
            {[-0.66, 0.12].map((k) => (
              <line key={k} x1={rt * k} x2={rt * k} y1={-rt * 0.6} y2={rt * 0.6} stroke="var(--crate-edge)" strokeWidth={Math.max(2, rt * 0.12)} strokeLinecap="butt" />
            ))}
          </g>
        )}
        {/* the package it carries: a cardboard parcel strapped to the back */}
        {params.payload === true && (
          <g>
            <rect x={-rt * 0.78} y={-rt * 0.46} width={rt * 0.9} height={rt * 0.92} rx={Math.min(3, rt * 0.12)} fill="var(--crate)" stroke="var(--crate-edge)" strokeWidth={1.25} />
            <path d={`M${-rt * 0.33} ${-rt * 0.46}V${rt * 0.46}M${-rt * 0.78} 0H${rt * 0.12}`} fill="none" stroke="var(--crate-tape)" strokeWidth={Math.max(1.5, rt * 0.11)} />
          </g>
        )}
        {/* the bumper: the front of the rim, red while something is pressing on it */}
        <path
          d={`M${(rt - 1) * Math.cos(0.95)} ${-(rt - 1) * Math.sin(0.95)}A${rt - 1} ${rt - 1} 0 0 1 ${(rt - 1) * Math.cos(0.95)} ${(rt - 1) * Math.sin(0.95)}`}
          fill="none"
          stroke={bumper ? "var(--red)" : "#fff"}
          strokeOpacity={bumper ? 1 : 0.38}
          strokeWidth={bumper ? 4 : 1.75}
          strokeLinecap="round"
        />
      </g>
      {/* things measured from where the robot really is */}
      <g transform={turn}>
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
  /** Cast a short shadow down the screen, for an arm seen from above lying over a floor mat. */
  shadow?: boolean;
  /** Gripper opening 0 (closed) .. 1 (open). Omit for no gripper. */
  gripper?: number;
  /** Colour of one specific joint, by index, to tie it to a slider. */
  jointTones?: (Tone | undefined)[];
  opacity?: number;
};

/**
 * A planar arm in the same chunky style as the rover: solid links with a strip of their side showing below,
 * and round joints whose centres take a colour so a joint can be tied to its slider.
 */
export function ArmGlyph({ points, thickness = 14, ghost, tone = "accent", mount = true, shadow, gripper, jointTones, opacity }: ArmGlyphProps) {
  const w = useWorld();
  const px = points.map((p) => w.p(p));
  if (px.length < 2) return null;
  const colour = toneVar(tone);
  const outline = ghost ? toneVar(tone === "accent" ? "ink-3" : tone) : colour;
  const edge = tone === "accent" ? "var(--accent-edge)" : `color-mix(in oklab, ${colour} 70%, black)`;
  const lift = Math.max(2, thickness * 0.2);
  const last = px[px.length - 1];
  const prev = px[px.length - 2];
  const tipAngle = Math.atan2(last.y - prev.y, last.x - prev.x);
  const jaw = thickness * 1.05;
  const open = gripper === undefined ? 0 : 3 + gripper * thickness * 0.5;
  const base = px[0];

  if (ghost) {
    return (
      <g opacity={opacity} strokeLinecap="round" strokeLinejoin="round">
        {px.slice(0, -1).map((a, i) => (
          <line key={i} x1={a.x} y1={a.y} x2={px[i + 1].x} y2={px[i + 1].y} stroke={outline} strokeWidth={2} strokeDasharray="5 5" />
        ))}
        {px.map((p, i) => {
          const isTip = i === px.length - 1;
          if (isTip && gripper !== undefined) return null;
          return <circle key={i} cx={p.x} cy={p.y} r={isTip ? 3 : 4} fill="var(--sunken)" stroke={outline} strokeWidth={1.75} />;
        })}
      </g>
    );
  }

  const gripperShape = (
    <>
      <path d={`M0 ${-open}h${jaw}`} />
      <path d={`M0 ${open}h${jaw}`} />
      <path d={`M0 ${-open}V${open}`} />
    </>
  );

  return (
    <g opacity={opacity} strokeLinecap="round" strokeLinejoin="round">
      {/* one stroke for the whole arm, so the shadow is not darker where two links meet */}
      {shadow && <polyline points={px.map((p) => `${p.x},${p.y + lift + Math.max(3, thickness * 0.3)}`).join(" ")} fill="none" stroke="var(--scene-shadow)" strokeWidth={thickness} />}
      {mount && (
        <g>
          <path
            d={`M${base.x - thickness * 1.05} ${base.y + thickness * 1.15}L${base.x - thickness * 0.6} ${base.y - thickness * 0.1}h${thickness * 1.2}L${base.x + thickness * 1.05} ${base.y + thickness * 1.15}Z`}
            fill="var(--wall)"
            stroke="var(--wall)"
            strokeWidth={3}
          />
          <rect x={base.x - thickness * 1.7} y={base.y + thickness * 1.15 - 1.5} width={thickness * 3.4} height={Math.max(4, thickness * 0.32)} rx={2} fill="var(--wall-edge)" />
        </g>
      )}
      {/* the near side of every link, then the links themselves */}
      {px.slice(0, -1).map((a, i) => (
        <line key={i} x1={a.x} y1={a.y + lift} x2={px[i + 1].x} y2={px[i + 1].y + lift} stroke={edge} strokeWidth={thickness} />
      ))}
      {gripper !== undefined && (
        <g transform={`translate(${last.x} ${last.y + lift}) rotate(${(tipAngle * 180) / Math.PI})`} stroke="var(--wall-edge)" strokeWidth={4} fill="none">
          {gripperShape}
        </g>
      )}
      {px.slice(0, -1).map((a, i) => (
        <line key={i} x1={a.x} y1={a.y} x2={px[i + 1].x} y2={px[i + 1].y} stroke={colour} strokeWidth={thickness} />
      ))}
      {px.slice(0, -1).map((a, i) => {
        const b = px[i + 1];
        const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        // a soft band of light along the upper half of each link
        const ox = ((b.y - a.y) / n) * thickness * 0.2;
        const oy = (-(b.x - a.x) / n) * thickness * 0.2;
        const up = oy <= 0 ? 1 : -1;
        return <line key={i} x1={a.x + ox * up} y1={a.y + oy * up} x2={b.x + ox * up} y2={b.y + oy * up} stroke="#fff" strokeOpacity={0.18} strokeWidth={thickness * 0.3} />;
      })}
      {gripper !== undefined && (
        <g transform={`translate(${last.x} ${last.y}) rotate(${(tipAngle * 180) / Math.PI})`} stroke="var(--wall)" strokeWidth={4} fill="none">
          {gripperShape}
        </g>
      )}
      {px.map((p, i) => {
        const isTip = i === px.length - 1;
        if (isTip && gripper !== undefined) return null;
        const jointTone = jointTones?.[i];
        const r = isTip ? thickness * 0.3 : thickness * 0.46;
        if (isTip) return <circle key={i} cx={p.x} cy={p.y} r={r} fill="#fff" fillOpacity={0.9} />;
        return (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={r} fill="var(--visor)" />
            <circle cx={p.x} cy={p.y} r={r * 0.56} fill={jointTone ? toneVar(jointTone) : "var(--eye)"} />
          </g>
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
  /** Things printed or laid on the floor, drawn over the mat and under its dots, the tape and everything that stands: a room's own colour, a rug, a dock. */
  floor?: ReactNode;
};

const clampPx = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** Something soft (a cushion): a warm fabric colour, and a darker one for its near side and its button. */
const SOFT_FACE = "color-mix(in oklab, var(--orange) 46%, var(--mat))";
const SOFT_SIDE = "color-mix(in oklab, var(--orange) 72%, var(--wall-edge))";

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
export function WorldScene({ world, reached, noBounds, grid = 0.1, floor }: WorldSceneProps) {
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
  /** How much of a solid thing's near side shows below its top, px. */
  const side = clampPx(w.s(0.035), 3, 8);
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
      const cx = w.x(o.x);
      const cy = w.y(o.y);
      if (shadow) return <circle key={i} cx={cx} cy={cy + dy} r={r} fill="var(--scene-shadow)" />;
      if (o.glass) return <circle key={i} cx={cx} cy={cy} r={r - 0.75} fill="var(--cyan-soft)" stroke="var(--cyan)" strokeWidth={1.5} />;
      if (o.soft) {
        // A round cushion: a plump top a little up the screen from its foot, buttoned in the middle.
        const lift = Math.min(side, r * 0.3);
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r={r} fill={SOFT_SIDE} />
            <circle cx={cx} cy={cy - lift / 2} r={r - lift / 2} fill={SOFT_FACE} />
            <circle cx={cx} cy={cy - lift / 2} r={Math.max(1.5, r * 0.14)} fill={SOFT_SIDE} />
          </g>
        );
      }
      // A post: a short cardboard tube, its top a little up the screen from its foot.
      const rise = Math.min(side, r * 0.3);
      return (
        <g key={i}>
          <circle cx={cx} cy={cy} r={r} fill="var(--crate-edge)" />
          <circle cx={cx} cy={cy - rise / 2} r={r - rise / 2} fill="var(--crate)" />
          {r > 6 && <circle cx={cx} cy={cy - rise / 2} r={(r - rise / 2) * 0.5} fill="var(--crate-tape)" />}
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
          stroke={shadow ? "var(--scene-shadow)" : o.glass ? "var(--cyan)" : o.soft ? SOFT_SIDE : "var(--wall)"}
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
    if (shadow) return <rect key={i} transform={place} x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={o.soft ? Math.min(bw, bh) * 0.32 : round} fill="var(--scene-shadow)" />;
    if (o.glass) {
      return <rect key={i} transform={place} x={-bw / 2 + 0.75} y={-bh / 2 + 0.75} width={bw - 1.5} height={bh - 1.5} rx={round} fill="var(--cyan-soft)" stroke="var(--cyan)" strokeWidth={1.5} />;
    }
    // Everything solid shows a strip of its near side along the bottom of its footprint. A box that is turned
    // has no side squarely toward us, so it is drawn flat.
    const rise = o.angle ? 0 : Math.min(side, bh * 0.3);
    if (o.soft) {
      // A cushion: rounder than a crate, with a dimple and a button in the middle.
      const plump = Math.min(bw, bh) * 0.32;
      const least = Math.min(bw, bh - rise);
      return (
        <g key={i} transform={place}>
          <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={plump} fill={SOFT_SIDE} />
          <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh - rise} rx={plump} fill={SOFT_FACE} />
          <circle cx={0} cy={-rise / 2} r={least * 0.2} fill={SOFT_SIDE} fillOpacity={0.22} />
          <circle cx={0} cy={-rise / 2} r={Math.max(1.5, least * 0.07)} fill={SOFT_SIDE} />
        </g>
      );
    }
    if (!isCrate(o.w, o.h)) {
      return (
        <g key={i} transform={place}>
          <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={Math.min(3, round)} fill="var(--wall-edge)" />
          <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh - rise} rx={Math.min(3, round)} fill="var(--wall)" />
        </g>
      );
    }
    // A cardboard box from above: two flaps meeting along the middle, taped shut, with a shipping label.
    const topH = bh - rise;
    const along = bw >= topH;
    const short = Math.min(bw, topH);
    const tape = Math.max(3, short * 0.2);
    const label = short >= 30;
    return (
      <g key={i} transform={place}>
        <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={round} fill="var(--crate-edge)" />
        {/* the tape carries on down the near side */}
        {!along && rise > 0 && <rect x={-tape / 2} y={bh / 2 - rise - round} width={tape} height={rise + round} fill="var(--crate-tape)" opacity={0.55} />}
        <rect x={-bw / 2} y={-bh / 2} width={bw} height={topH} rx={round} fill="var(--crate)" />
        {along ? (
          <>
            <rect x={-bw / 2} y={-bh / 2 + topH / 2 - tape / 2} width={bw} height={tape} fill="var(--crate-tape)" />
            <line x1={-bw / 2 + 2} x2={bw / 2 - 2} y1={-bh / 2 + topH / 2} y2={-bh / 2 + topH / 2} stroke="var(--crate-edge)" strokeOpacity={0.5} strokeWidth={1} />
          </>
        ) : (
          <>
            <rect x={-tape / 2} y={-bh / 2} width={tape} height={topH} fill="var(--crate-tape)" />
            <line x1={0} x2={0} y1={-bh / 2 + 2} y2={-bh / 2 + topH - 2} stroke="var(--crate-edge)" strokeOpacity={0.5} strokeWidth={1} />
          </>
        )}
        {label && (
          <g transform={`translate(${-bw / 2 + short * 0.12} ${-bh / 2 + short * 0.12})`}>
            <rect width={short * 0.3} height={short * 0.22} rx={1.5} fill="#fff" fillOpacity={0.92} />
            <path d={`M${short * 0.05} ${short * 0.08}H${short * 0.25}M${short * 0.05} ${short * 0.14}H${short * 0.18}`} stroke="var(--crate-edge)" strokeWidth={1.25} strokeLinecap="round" />
          </g>
        )}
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
        {floor}
        {step > 0 && <rect x={left} y={top} width={width} height={height} fill={`url(#mat-dot-${id})`} />}
        {step > 0 && every > 1 && <rect x={left} y={top} width={width} height={height} fill={`url(#mat-dot-major-${id})`} />}

        {/* the far rim stands above the mat and shades a strip of it */}
        {rimmed && <rect x={left} y={top} width={width} height={drop + 1} fill="var(--scene-shadow)" />}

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
