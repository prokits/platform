"use client";

import { Dimension, Dot, Line, useWorld } from "@/components/stage";
import { type Vec2 } from "@/lib/math/vec";
import { type Pose, robotToWorld, worldToRobot } from "@/lib/sim/diffdrive";
import { PxText, SegmentLabel, num, textWidth } from "../draw-prediction/parts";
import { type RecordedRun } from "../draw-prediction/run";

/** The kinds of path two wheel speeds can give. */
export type MoveKind = "still" | "straight" | "spin" | "arc" | "backwards-arc";

export const kindLabel: Record<MoveKind, string> = {
  still: "Stopped",
  straight: "Straight",
  spin: "Spin on the spot",
  arc: "Arc",
  "backwards-arc": "Backwards arc",
};

/** Speeds closer than this count as equal, m/s. Far finer than a slider step, so a preset 1% apart is still an arc. */
const SAME = 1e-6;

/** Name the path two wheel speeds (m/s) give. Equal speeds are straight; equal and opposite speeds are a spin. */
export function moveKind(left: number, right: number): MoveKind {
  if (Math.abs(left) < SAME && Math.abs(right) < SAME) return "still";
  if (Math.abs(left - right) < SAME) return "straight";
  if (Math.abs(left + right) < SAME) return "spin";
  return left + right > 0 ? "arc" : "backwards-arc";
}

/** A number with two decimals, or as many as it needs (up to five) when a preset sets a finer value such as 0.2525. */
export function tidy(value: number): string {
  let decimals = 2;
  while (decimals < 5 && Math.abs(value - Number(value.toFixed(decimals))) > 1e-9) decimals += 1;
  return num(value, decimals);
}

/** A whole number without decimals, anything else trimmed: for lengths and speeds an author typed. */
export const plain = (value: number): string => String(Number(value.toFixed(3))).replace("-", "−");

export type Drift = {
  /** Where the path is once the rover has driven the ruler's length. */
  point: Vec2;
  /** The point of the straight line level with it. */
  foot: Vec2;
  /** How far the path is from the straight line there, m. Positive is to the rover's left. */
  sideways: number;
};

/** How far a run has strayed from the straight line ahead of `origin` once it has driven `length` metres. */
export function driftAt(run: RecordedRun, origin: Pose, length: number): Drift {
  let step = run.odometer.findIndex((d) => d >= length);
  if (step < 0) step = run.poses.length - 1;
  const point = { x: run.poses[step].x, y: run.poses[step].y };
  const local = worldToRobot(origin, point);
  return { point, foot: robotToWorld(origin, { x: local.x, y: 0 }), sideways: local.y };
}

/** A straight ruler ahead of the start, and the gap between it and the path. Goes inside a <World>, under the rover. */
export function RulerMark({ origin, length, drift }: { origin: Pose; length: number; drift: Drift | null }) {
  const world = useWorld();
  const from = { x: origin.x, y: origin.y };
  const to = robotToWorld(origin, { x: length, y: 0 });
  // The ruler's own label goes on the side away from the drift, so the two never meet.
  const away = drift && drift.sideways < 0 ? -1 : 1;
  const gapPx = drift ? world.s(Math.abs(drift.sideways)) : 0;
  return (
    <g>
      <Line a={from} b={to} tone="ink-3" width={1.5} dashed="2 5" />
      <Dimension a={from} b={to} offset={22 * away} label={`${plain(length)} m straight ahead`} tone="ink-3" />
      {drift && gapPx >= 14 && <SegmentLabel a={drift.foot} b={drift.point} text={`${num(Math.abs(drift.sideways))} m`} side={drift.sideways > 0 ? 1 : -1} tone="ink-2" />}
    </g>
  );
}

/**
 * The turning centre and the radius to the rover. Goes inside a <World>, twice: `under` the rover for the
 * radius line, and above it for the dot, so that a centre inside the rover's body can still be seen.
 */
export function CentreMark({ centre, rover, radius, bodyRadius, symbols, under }: { centre: Vec2; rover: Vec2; radius: number; bodyRadius: number; symbols: boolean; under?: boolean }) {
  const world = useWorld();
  const length = world.s(radius);
  const body = world.s(bodyRadius);
  const c = world.p(centre);
  const r = world.p(rover);
  const onScreen = c.x > 8 && c.x < world.width - 8 && c.y > 8 && c.y < world.height - 8;
  // Unit vector from the rover to the centre, in pixels.
  const away = length > 1 ? { x: (c.x - r.x) / length, y: (c.y - r.y) / length } : { x: 0, y: 1 };
  const radiusText = symbols ? `R = ${num(radius)} m` : `${num(radius)} m`;
  // Room for the radius along the line, between the rover's body and the centre dot.
  const roomy = length - body > textWidth(radiusText) * Math.abs(away.x) + 30;

  if (under) {
    if (length < body + 4) return null;
    return (
      <g>
        <Line a={centre} b={rover} tone="violet" width={1.5} dashed="3 4" opacity={0.85} />
        {roomy && <SegmentLabel a={rover} b={centre} text={radiusText} tone="violet" along={(body + (length - body) / 2) / length} />}
      </g>
    );
  }
  if (!onScreen) return null;
  // What is written beyond the centre, on the side away from the rover: its name, or the radius when that did not fit on the line.
  const beyond = symbols ? "Turning centre" : roomy || length < body + 4 ? null : radiusText;
  const reach = beyond ? Math.abs(away.x) * (textWidth(beyond) / 2) + Math.abs(away.y) * 7 + 11 : 0;
  const inside = length < body + 4;
  return (
    <g>
      <Dot at={centre} r={4.5} tone="violet" ring />
      {beyond && (
        <PxText x={inside ? c.x : c.x + away.x * reach} y={inside ? c.y + body + 16 : c.y + away.y * reach} tone="violet">
          {beyond}
        </PxText>
      )}
    </g>
  );
}
