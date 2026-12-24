"use client";

import type { ReactNode } from "react";
import { BenchArm, BenchScene, degrees } from "@/components/robot/arm-explorer/art";
import { AngleArc, Arrow, Dimension, Dot, Label, Line, Stage, World, useWorld } from "@/components/stage";
import { BENCH_ARM, type Joints, bench, elbowOf, handOf } from "@/lib/sim/bench-arm";

const BENCH = bench("arm-bench");
const SHOULDER = { x: 0, y: 0 };
const TABLE = BENCH_ARM.table.y;
const SQUARE = 0.05;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const lines = (from: number, to: number) => Array.from({ length: Math.round((to - from) / SQUARE) + 1 }, (_, i) => from + i * SQUARE);

/** A still picture of the bench, x across and y up from the shoulder, m. */
function BenchStill({ title, label, view, children }: { title: string; label: string; view: { x: [number, number]; y: [number, number] }; children: ReactNode }) {
  const aspect = (view.x[1] - view.x[0]) / (view.y[1] - view.y[0]);
  return (
    <Stage title={title} aspect={aspect} aspectMobile={aspect}>
      <World view={view} padding={0} grid={false} scaleBar={false} label={label}>
        {children}
      </World>
    </Stage>
  );
}

/** The arm at (90°, −90°) over 5 cm squares that start at the shoulder: the hand's place can be counted off. */
export function PoseOnGrid() {
  const q: Joints = [rad(90), rad(-90)];
  return (
    <BenchStill
      title="Shoulder 90°, elbow −90°"
      view={{ x: [-0.12, 0.32], y: [-0.13, 0.22] }}
      label="The arm from the side, over a grid of 5 cm squares. The upper arm points straight up from the shoulder. At the elbow the arm turns a quarter turn clockwise, and the forearm points straight out to the right. The gripper hangs from the hand."
    >
      {lines(-0.15, 0.35).map((x) => (
        <Line key={`x${x}`} a={{ x, y: TABLE }} b={{ x, y: 0.25 }} tone={Math.abs(x) < 1e-6 ? "ink-3" : "ink-4"} width={1} opacity={0.7} />
      ))}
      {lines(-0.05, 0.25).map((y) => (
        <Line key={`y${y}`} a={{ x: -0.15, y }} b={{ x: 0.35, y }} tone={Math.abs(y) < 1e-6 ? "ink-3" : "ink-4"} width={1} opacity={0.7} />
      ))}
      <BenchScene bench={BENCH} />
      <BenchArm q={q} />
      <Dimension a={{ x: -0.1, y: 0.1 }} b={{ x: -0.05, y: 0.1 }} offset={10} label="5 cm" tone="ink-2" />
      <Label at={SHOULDER} dx={-20} dy={-13} anchor="end">
        Shoulder
      </Label>
      <Label at={handOf(q)} dy={-28}>
        Hand
      </Label>
    </BenchStill>
  );
}

/** The two joint angles, on arcs wide enough to stand clear of the links: the shoulder's from level, the elbow's from the upper arm's line. */
function Turns({ q }: { q: Joints }) {
  const w = useWorld();
  const elbow = elbowOf(q);
  const radius = Math.max(26, w.s(0.034));
  const on = { x: elbow.x + 0.055 * Math.cos(q[0]), y: elbow.y + 0.055 * Math.sin(q[0]) };
  return (
    <>
      <Line a={elbow} b={on} tone="ink-3" width={1.5} dashed="3 4" />
      <AngleArc at={SHOULDER} from={0} to={q[0]} radius={radius} label={degrees(q[0])} fill={false} />
      <AngleArc at={elbow} from={q[0]} to={q[0] + q[1]} radius={radius} label={degrees(q[1])} fill={false} />
    </>
  );
}

/** The arm at (60°, −60°) with each link as an arrow, and what it adds across and up in dashes. */
export function LinkPieces() {
  const q: Joints = [rad(60), rad(-60)];
  const elbow = elbowOf(q);
  const hand = handOf(q);
  const foot = { x: elbow.x, y: 0 };
  const under = { x: hand.x, y: 0 };
  return (
    <BenchStill
      title="Shoulder 60°, elbow −60°"
      view={{ x: [-0.07, 0.33], y: [-0.13, 0.19] }}
      label="The arm from the side. The upper arm slopes up to the right, at 60 degrees from level. Dashed lines show how far across and how far up it goes. The forearm points straight out to the right, so it goes across and not up."
    >
      <BenchScene bench={BENCH} />
      <BenchArm q={q} />
      <Line a={SHOULDER} b={foot} tone="ink-2" width={2.5} dashed />
      <Line a={foot} b={elbow} tone="ink-2" width={2.5} dashed />
      <Line a={foot} b={under} tone="ink-2" width={2.5} dashed />
      <Line a={under} b={hand} tone="ink-4" width={1.5} dashed />
      <Dot at={foot} r={3.5} tone="ink-2" />
      <Label at={{ x: 0.054, y: 0 }} dy={14}>
        across
      </Label>
      <Label at={{ x: (foot.x + under.x) / 2, y: 0 }} dy={14}>
        across
      </Label>
      <Label at={{ x: foot.x, y: elbow.y / 2 }} dx={9} anchor="start">
        up
      </Label>
      <Arrow from={SHOULDER} to={elbow} tone="ink" width={2.5} head={11} />
      <Arrow from={elbow} to={hand} tone="ink" width={2.5} head={11} />
      <Turns q={q} />
    </BenchStill>
  );
}
