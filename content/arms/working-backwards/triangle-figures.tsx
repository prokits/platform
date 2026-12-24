"use client";

import type { ReactNode } from "react";
import { BenchArm, BenchScene, PadTarget } from "@/components/robot/arm-explorer/art";
import { AngleArc, Arrow, Label, Line, Path, Stage, World, useWorld } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import { type Joints, bench, elbowOf, handOf } from "@/lib/sim/bench-arm";

const BENCH = bench("arm-bench");
const SHOULDER = { x: 0, y: 0 };
/** Both pictures show the hand on the pad at (0.20, 0.15) with the elbow up: (90°, −90°). */
const ON_PAD: Joints = [Math.PI / 2, -Math.PI / 2];
const ELBOW = elbowOf(ON_PAD);
const HAND = handOf(ON_PAD);
const DIRECTION = Math.atan2(HAND.y, HAND.x);

/** A still picture of the arm on the pad, x across and y up from the shoulder, m. */
function PadStill({ title, label, children }: { title: string; label: string; children: ReactNode }) {
  const view = { x: [-0.1, 0.28] as [number, number], y: [-0.13, 0.19] as [number, number] };
  const aspect = 0.38 / 0.32;
  return (
    <Stage title={title} aspect={aspect} aspectMobile={aspect}>
      <World view={view} padding={0} grid={false} scaleBar={false} label={label}>
        <BenchScene bench={BENCH} />
        <PadTarget at={HAND} done={false} radius={0.017} />
        <BenchArm q={ON_PAD} />
        {children}
      </World>
    </Stage>
  );
}

/** Shoulder, elbow and hand as a triangle: the two links, and the dashed distance d between shoulder and hand. */
export function PadTriangle() {
  const corner = 0.022;
  return (
    <PadStill
      title="The hand on the pad, elbow up"
      label="The arm from the side with its hand on the pad. The upper arm, 0.15 m, points straight up. The forearm, 0.20 m, points straight out to the right, with a right angle between them at the elbow. A dashed line, marked d, joins the shoulder and the hand and closes the triangle."
    >
      <Path
        points={[
          { x: 0, y: ELBOW.y - corner },
          { x: corner, y: ELBOW.y - corner },
          { x: corner, y: ELBOW.y },
        ]}
        tone="ink"
        width={2}
      />
      <Line a={SHOULDER} b={ELBOW} tone="ink" width={2.5} />
      <Line a={ELBOW} b={HAND} tone="ink" width={2.5} />
      <Line a={SHOULDER} b={HAND} tone="ink" width={2.5} dashed />
      <Label at={{ x: -0.016, y: ELBOW.y / 2 }} dx={-6} anchor="end">
        0.15 m
      </Label>
      <Label at={{ x: HAND.x / 2, y: ELBOW.y + 0.014 }} dy={-12}>
        0.20 m
      </Label>
      <Label at={{ x: HAND.x / 2, y: HAND.y / 2 }} dx={9} dy={13} tone="ink">
        d
      </Label>
    </PadStill>
  );
}

/** An angle at the shoulder with an arrowhead at its end, so that the way it turns can be read off. */
function Turn({ from, to, radius }: { from: number; to: number; radius: number }) {
  const w = useWorld();
  const at = (angle: number): Vec2 => ({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) });
  // A chord this short lies along the arc's end, and is no longer than the arrowhead.
  const before = to - (Math.sign(to - from) * 10) / w.s(radius);
  return (
    <>
      <AngleArc at={SHOULDER} from={from} to={before} radius={w.s(radius)} width={2.25} fill={false} />
      <Arrow from={at(before)} to={at(to)} width={2.25} head={16} />
    </>
  );
}

/** The two angles at the shoulder: the direction to the pad, from level, and the opening, from the upper arm to that same line. */
export function DirectionAndOpening() {
  return (
    <PadStill
      title="Two angles at the shoulder"
      label="The arm from the side with its hand on the pad and the elbow up. A dashed line joins the shoulder and the hand. From level, a counter-clockwise turn of 36.9 degrees leads to that line: the direction. From the upper arm, a clockwise turn, minus 53.1 degrees, leads to the same line: the opening."
    >
      <Line a={SHOULDER} b={{ x: 0.2, y: 0 }} tone="ink-3" width={1.5} dashed="3 4" />
      <Line a={SHOULDER} b={HAND} tone="ink" width={2.5} dashed />
      <Turn from={0} to={DIRECTION} radius={0.075} />
      <Turn from={ON_PAD[0]} to={DIRECTION} radius={0.055} />
      <Label at={{ x: 0.082, y: 0.026 }} dy={-7} anchor="start">
        direction
      </Label>
      <Label at={{ x: 0.082, y: 0.026 }} dy={8} anchor="start" tone="ink">
        36.9°
      </Label>
      <Label at={{ x: 0.053, y: 0.1 }} dy={-15}>
        opening
      </Label>
      <Label at={{ x: 0.053, y: 0.1 }} tone="ink">
        −53.1°
      </Label>
    </PadStill>
  );
}
