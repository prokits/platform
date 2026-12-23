"use client";

import { type ReactNode, useId } from "react";
import { type Vec2 } from "@/lib/math/vec";
import { type Pose } from "@/lib/sim/diffdrive";
import { DEFAULT_ROVER, type RoverParams } from "@/lib/sim/rover";
import { type World as SimWorld, rectCorners } from "@/lib/sim/world";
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
  /** Show the line-sensor positions under the front of the robot. */
  lineSensors?: boolean;
  /** Tint the front bumper red. */
  bumper?: boolean;
  opacity?: number;
  children?: ReactNode;
};

/** The course's reference robot seen from above: round body, two wheels, sensor facing forward. */
export function RoverGlyph({ pose, params = DEFAULT_ROVER, tone = "accent", ghost, wheelSpeeds, lineSensors, bumper, opacity }: RoverGlyphProps) {
  const w = useWorld();
  const r = w.s(params.bodyRadius);
  const half = w.s(params.wheelBase / 2);
  const wheelLen = Math.max(8, w.s(params.wheelRadius * 2));
  const wheelThick = Math.max(4, w.s(0.024));
  const stroke = ghost ? toneVar(tone) : "var(--ink)";
  const arrowScale = w.s(0.28); // pixels of arrow per (m/s)

  return (
    <g transform={`translate(${w.x(pose.x)} ${w.y(pose.y)}) rotate(${(-pose.theta * 180) / Math.PI})`} opacity={opacity}>
      <circle r={r} fill={ghost ? "none" : toneVar(tone)} stroke={stroke} strokeWidth={ghost ? 1.75 : 1.75} strokeDasharray={ghost ? "4 4" : undefined} />
      {/* wheels: left is +y in the robot frame, which is up on screen before rotation */}
      {[-1, 1].map((side) => (
        <rect
          key={side}
          x={-wheelLen / 2}
          y={side * half - wheelThick / 2}
          width={wheelLen}
          height={wheelThick}
          rx={Math.min(2.5, wheelThick / 2)}
          fill={ghost ? "none" : "var(--ink)"}
          stroke={stroke}
          strokeWidth={ghost ? 1.5 : 0}
          strokeDasharray={ghost ? "3 3" : undefined}
        />
      ))}
      {bumper && !ghost && (
        <path d={`M${r * Math.cos(1)} ${-r * Math.sin(1)}A${r} ${r} 0 0 1 ${r * Math.cos(1)} ${r * Math.sin(1)}`} fill="none" stroke="var(--red)" strokeWidth={4} strokeLinecap="round" />
      )}
      {/* heading: a wedge that points forward */}
      <path
        d={`M${r * 0.78} 0L${r * 0.3} ${-r * 0.3}L${r * 0.3} ${r * 0.3}Z`}
        fill={ghost ? "none" : "var(--ink)"}
        stroke={stroke}
        strokeWidth={ghost ? 1.5 : 0}
        strokeLinejoin="round"
      />
      {/* the package it carries: a box strapped on behind the heading mark */}
      {params.payload && !ghost && (
        <g>
          <rect x={-r * 0.74} y={-r * 0.48} width={r * 0.92} height={r * 0.96} rx={Math.min(3, r * 0.12)} fill="var(--surface)" stroke="var(--ink)" strokeWidth={1.5} />
          <path d={`M${-r * 0.28} ${-r * 0.48}V${r * 0.48}M${-r * 0.74} 0H${r * 0.18}`} fill="none" stroke="var(--ink)" strokeWidth={1.25} />
        </g>
      )}
      {lineSensors &&
        !ghost &&
        params.lineSensors.map((s, i) => (
          <circle key={i} cx={w.s(s.x)} cy={-w.s(s.y)} r={Math.max(1.75, w.s(0.005))} fill="var(--bg)" stroke="var(--ink)" strokeWidth={1} />
        ))}
      {wheelSpeeds &&
        ([
          [wheelSpeeds.left, -1],
          [wheelSpeeds.right, 1],
        ] as const).map(([speed, side]) => {
          const len = speed * arrowScale;
          if (Math.abs(len) < 3) return null;
          const yy = side * (half + wheelThick / 2 + 7);
          const head = Math.sign(len) * Math.min(7, Math.abs(len) * 0.6);
          return (
            <g key={side} stroke="var(--orange)" fill="var(--orange)" strokeLinecap="round" strokeLinejoin="round">
              <line x1={0} y1={yy} x2={len - head} y2={yy} strokeWidth={2.5} />
              <path d={`M${len} ${yy}L${len - head} ${yy - 4}L${len - head} ${yy + 4}Z`} strokeWidth={1} />
            </g>
          );
        })}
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
  /** Ids of goals that have been reached; they are drawn filled. */
  reached?: Iterable<string>;
  /** Hide the outer walls. */
  noBounds?: boolean;
};

/** Draw a simulation world: walls, obstacles (hatched, like solid material in an engineering drawing), tape and goals. */
export function WorldScene({ world, reached, noBounds }: WorldSceneProps) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const done = new Set(reached ?? []);
  const b = world.bounds;

  return (
    <g>
      <defs>
        <pattern id={`hatch-${id}`} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={7} height={7} fill="var(--surface)" />
          <line x1={0} y1={0} x2={0} y2={7} stroke="var(--ink-3)" strokeWidth={1.5} />
        </pattern>
      </defs>

      {(world.tapes ?? []).map((tape, i) => {
        const d = tape.points.map((p, k) => `${k === 0 ? "M" : "L"}${w.x(p.x).toFixed(1)} ${w.y(p.y).toFixed(1)}`).join("") + (tape.closed ? "Z" : "");
        return <path key={`t${i}`} d={d} fill="none" stroke="var(--ink)" strokeWidth={Math.max(2, w.s(tape.width))} strokeLinejoin="round" strokeLinecap="round" />;
      })}

      {(world.goals ?? []).map((g) => {
        const hit = done.has(g.id);
        return (
          <g key={g.id}>
            <circle
              cx={w.x(g.x)}
              cy={w.y(g.y)}
              r={w.s(g.r)}
              fill={hit ? "var(--green-soft)" : "var(--yellow-soft)"}
              stroke={hit ? "var(--green)" : "var(--ink-2)"}
              strokeWidth={hit ? 2 : 1.5}
              strokeDasharray={hit ? undefined : "5 4"}
            />
            {g.label && (
              <text
                x={w.x(g.x)}
                y={w.y(g.y) - w.s(g.r) - 8}
                textAnchor="middle"
                fill={hit ? "var(--green)" : "var(--ink-2)"}
                stroke="var(--sunken)"
                strokeWidth={3.5}
                paintOrder="stroke"
                className="pointer-events-none text-xs font-semibold"
              >
                {g.label}
              </text>
            )}
          </g>
        );
      })}

      {world.obstacles.map((o, i) => {
        if (o.kind === "circle") {
          return <circle key={i} cx={w.x(o.x)} cy={w.y(o.y)} r={w.s(o.r)} fill={`url(#hatch-${id})`} stroke="var(--ink)" strokeWidth={1.75} />;
        }
        if (o.kind === "wall") {
          return <line key={i} x1={w.x(o.a.x)} y1={w.y(o.a.y)} x2={w.x(o.b.x)} y2={w.y(o.b.y)} stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" />;
        }
        const c = rectCorners(o);
        const d = c.map((p, k) => `${k === 0 ? "M" : "L"}${w.x(p.x).toFixed(1)} ${w.y(p.y).toFixed(1)}`).join("") + "Z";
        return <path key={i} d={d} fill={`url(#hatch-${id})`} stroke="var(--ink)" strokeWidth={1.75} strokeLinejoin="round" />;
      })}

      {world.walled !== false && !noBounds && (
        <rect
          x={w.x(b.minX)}
          y={w.y(b.maxY)}
          width={w.s(b.maxX - b.minX)}
          height={w.s(b.maxY - b.minY)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}
