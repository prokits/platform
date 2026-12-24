"use client";

import { BenchArm, BenchScene } from "@/components/robot/arm-explorer/art";
import { Arrow, Dimension, Label, Line, Path, Stage, World } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import { BENCH_ARM, bench, elbowOf, handOf, solveHand } from "@/lib/sim/bench-arm";

const BENCH = bench("arm-bench");
const SHOULDER = { x: 0, y: 0 };

/** The circle the hand moves on when one joint turns alone, from the hand on, as an arrow: `turn` radians counter-clockwise. */
function Swing({ about, hand, turn, name, anchor, dx, dy }: { about: Vec2; hand: Vec2; turn: number; name: string; anchor: "start" | "middle" | "end"; dx: number; dy: number }) {
  const radius = Math.hypot(hand.x - about.x, hand.y - about.y);
  const from = Math.atan2(hand.y - about.y, hand.x - about.x);
  const points = Array.from({ length: 41 }, (_, i) => ({ x: about.x + radius * Math.cos(from + (turn * i) / 40), y: about.y + radius * Math.sin(from + (turn * i) / 40) }));
  return (
    <>
      <Path points={points.slice(0, 39)} tone="orange" width={2.5} />
      <Arrow from={points[37]} to={points[40]} tone="orange" width={2.5} head={11} />
      <Label at={points[40]} dx={dx} dy={dy} anchor={anchor}>
        {name}
      </Label>
    </>
  );
}

/** The hand at shoulder height, `out` m from the shoulder, and where each joint alone would take it. */
function OneJointAtATime({ out, title, label }: { out: number; title: string; label: string }) {
  const { q } = solveHand({ x: out, y: 0 }, -1);
  const hand = handOf(q);
  const straight = out >= 0.35;
  return (
    <Stage title={title} aspect={0.55 / 0.38} aspectMobile={0.55 / 0.38}>
      <World view={{ x: [-0.07, 0.48], y: [-0.14, 0.24] }} padding={0} grid={false} scaleBar={false} label={label}>
        <BenchScene bench={BENCH} />
        <Swing about={SHOULDER} hand={hand} turn={straight ? 0.52 : 0.95} name="Shoulder" anchor={straight ? "start" : "end"} dx={straight ? 6 : -6} dy={-10} />
        <Swing about={elbowOf(q)} hand={hand} turn={straight ? 1 : 0.85} name="Elbow" anchor={straight ? "end" : "start"} dx={straight ? -2 : 8} dy={straight ? -10 : -4} />
        <BenchArm q={q} grip="closed" />
        <Arrow from={{ x: hand.x + 0.018, y: 0 }} to={{ x: hand.x + 0.075, y: 0 }} tone="ink-3" width={2} head={9} dashed="4 4" />
        <Label at={{ x: hand.x + 0.018, y: 0 }} dy={15} anchor="start">
          Outward
        </Label>
      </World>
    </Stage>
  );
}

/** With the elbow bent, turning it takes the hand partly outward. */
export function BentArm() {
  return (
    <OneJointAtATime
      out={0.2}
      title="Elbow bent"
      label="The arm from the side with its elbow bent and its hand at shoulder height, 0.20 m out. An arrow shows where the hand goes when only the shoulder turns: straight up, then back over the shoulder. A second arrow shows where it goes when only the elbow turns: up and outward."
    />
  );
}

/** At full stretch, both joints take the hand square to the arm. */
export function StraightArm() {
  return (
    <OneJointAtATime
      out={0.35}
      title="Elbow straight"
      label="The arm from the side, straight and level. Turning only the shoulder and turning only the elbow both start the hand moving straight up, at right angles to the arm. Neither arrow goes outward."
    />
  );
}

const CARRY = { x: 0.25, y: 0.08 };

/** The package in the air, its weight straight down, and the distance across from the shoulder. */
export function WeightAcross() {
  const top = 0.205;
  const middle = { x: CARRY.x, y: CARRY.y - BENCH_ARM.gripper.reach + 0.015 };
  return (
    <Stage title="Holding a package" aspect={0.46 / 0.38} aspectMobile={0.46 / 0.38}>
      <World
        view={{ x: [-0.1, 0.36], y: [-0.14, 0.24] }}
        padding={0}
        grid={false}
        scaleBar={false}
        label="The arm from the side, holding a package a little above shoulder height. An arrow points straight down from the package: its weight, 2 newtons. A line across the top marks the distance from the shoulder to the hand, measured level: 0.25 m."
      >
        <BenchScene bench={BENCH} />
        <Line a={SHOULDER} b={{ x: 0, y: top }} tone="ink-3" width={1.5} dashed="3 4" />
        <Line a={CARRY} b={{ x: CARRY.x, y: top }} tone="ink-3" width={1.5} dashed="3 4" />
        <BenchArm q={solveHand(CARRY, -1).q} grip="package" />
        <Dimension a={{ x: 0, y: top }} b={{ x: CARRY.x, y: top }} offset={-1} label="0.25 m across" tone="ink" />
        <Arrow from={middle} to={{ x: middle.x, y: -0.07 }} tone="ink" width={3} head={12} />
        <Label at={{ x: middle.x, y: -0.045 }} dx={13} anchor="start" tone="ink">
          2 N
        </Label>
        <Label at={SHOULDER} dx={-20} dy={-14} anchor="end">
          Shoulder
        </Label>
      </World>
    </Stage>
  );
}
