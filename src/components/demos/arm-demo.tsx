"use client";

import { useId, useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { AngleArc, ArmGlyph, Dot, Handle, Readout, Readouts, Stage, World, WorldScene, useWorld } from "@/components/stage";
import { tidy } from "@/components/robot/frame-explorer/geometry";
import { type Vec2, clamp, deg, len } from "@/lib/math/vec";
import { type World as SimWorld, forwardKinematics, inverseKinematics2 } from "@/lib/sim";

const L1 = 0.42;
const L2 = 0.34;
const REACH = L1 + L2;
const START: Vec2 = { x: 0.3, y: 0.5 };

// A table seen from above, with the arm's shoulder bolted near its front edge.
const TABLE: SimWorld = {
  bounds: { minX: -0.95, maxX: 0.95, minY: -0.25, maxY: 0.9 },
  obstacles: [],
  start: { x: 0, y: 0, theta: 0 },
};
const SHAPE = (TABLE.bounds.maxX - TABLE.bounds.minX) / (TABLE.bounds.maxY - TABLE.bounds.minY);

type Bend = "left" | "right";

/** The arm for a spot on the table, with its elbow on the chosen side of the line from shoulder to hand. */
function solve(target: Vec2, bend: Bend) {
  const a = inverseKinematics2(target, L1, L2, 1);
  const b = inverseKinematics2(target, L1, L2, -1);
  const elbowOf = (q: [number, number]) => forwardKinematics(q, [L1, L2])[1];
  const ea = elbowOf(a.q);
  // Positive when the elbow lies to the left of the line, as seen from the shoulder.
  const aIsLeft = target.x * ea.y - target.y * ea.x > 0;
  const [chosen, other] = aIsLeft === (bend === "left") ? [a, b] : [b, a];
  return { chosen, other };
}

/**
 * A two-joint arm on a table, seen from above: drag the spot and the two joint angles are solved to put the hand
 * on it. The pattern for direct manipulation: the state is the thing being dragged, and the rest follows from it.
 */
export function ArmDemo({ caption }: { caption?: string }) {
  const [target, setTarget] = useState<Vec2>(START);
  const [bend, setBend] = useState<Bend>("left");

  const { chosen, other } = solve(target, bend);
  const points = forwardKinematics(chosen.q, [L1, L2]);
  const twin = forwardKinematics(other.q, [L1, L2]);
  const [q1, q2] = chosen.q;
  const reachable = chosen.reachable;
  // Stretched out straight, the two answers are the same pose.
  const two = reachable && len(target) < REACH - 0.01;

  const drag = (p: Vec2) => {
    // Anywhere on the table, which is a little bigger than the arm's reach, so "too far" can be found.
    const b = TABLE.bounds;
    setTarget({ x: clamp(p.x, b.minX + 0.08, b.maxX - 0.08), y: clamp(p.y, b.minY + 0.08, b.maxY - 0.08) });
  };

  return (
    <Stage
      aspect={SHAPE}
      aspectMobile={SHAPE}
      title="Two-joint arm"
      status={reachable ? null : { tone: "red", text: "Too far" }}
      caption={caption}
      onReset={() => {
        setTarget(START);
        setBend("left");
      }}
      readouts={
        <Readouts>
          <Readout label="Shoulder" value={tidy(deg(q1), 0)} unit="°" tone="orange" />
          <Readout label="Elbow" value={tidy(deg(q2), 0)} unit="°" tone="violet" />
        </Readouts>
      }
      controls={
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          <p className="text-sm font-medium text-ink-2">
            {!reachable ? "The arm stretches toward the spot and stops short." : two ? "Two poses put the hand on the same spot." : "At full stretch there is only one pose."}
          </p>
          <Segmented
            aria-label="Which way the elbow bends"
            value={bend}
            onChange={setBend}
            options={[
              { value: "left", label: "Bend left" },
              { value: "right", label: "Bend right" },
            ]}
          />
        </div>
      }
    >
      <World
        view={{ x: [TABLE.bounds.minX, TABLE.bounds.maxX], y: [TABLE.bounds.minY, TABLE.bounds.maxY] }}
        grid={false}
        scaleBar={false}
        padding={14}
        label="A two-joint robot arm on a table, seen from above, reaching for a spot you can drag."
      >
        <WorldScene world={TABLE} grid={0.1} />
        <Reach />
        <Arm points={points} twin={two ? twin : null} q1={q1} q2={q2} />
        <Dot at={target} r={15} tone={reachable ? "accent" : "red"} opacity={0.16} />
        <Handle at={target} onDrag={drag} label="The spot the hand goes to" tone={reachable ? "accent" : "red"} r={8} hint step={0.05} />
      </World>
    </Stage>
  );
}

/** Everywhere the hand can get to, printed on the mat as a soft patch. */
function Reach() {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const b = TABLE.bounds;
  return (
    <g>
      <defs>
        <clipPath id={`reach-${id}`}>
          <rect x={w.x(b.minX)} y={w.y(b.maxY)} width={w.s(b.maxX - b.minX)} height={w.s(b.maxY - b.minY)} rx={3} />
        </clipPath>
      </defs>
      <circle cx={w.x(0)} cy={w.y(0)} r={w.s(REACH)} fill="var(--accent)" fillOpacity={0.07} clipPath={`url(#reach-${id})`} />
    </g>
  );
}

/** The arm on its turntable, its two angles marked, and the other pose that reaches the same spot shown faintly. */
function Arm({ points, twin, q1, q2 }: { points: Vec2[]; twin: Vec2[] | null; q1: number; q2: number }) {
  const w = useWorld();
  // Links as thick as a real arm of this size would be, within what reads on a phone and a laptop.
  const thickness = clamp(w.s(0.052), 11, 18);
  const c = w.p(points[0]);
  const r = thickness * 1.25;
  const rise = Math.min(5, r * 0.25);
  return (
    <g>
      {/* the turntable the shoulder sits on: its shadow, its near side, its top */}
      <circle cx={c.x} cy={c.y + rise + 3} r={r} fill="var(--scene-shadow)" />
      <circle cx={c.x} cy={c.y + rise / 2} r={r} fill="var(--wall-edge)" />
      <circle cx={c.x} cy={c.y - rise / 2} r={r} fill="var(--wall)" />
      {twin && <ArmGlyph points={twin} thickness={thickness} mount={false} opacity={0.16} />}
      <AngleArc at={points[0]} from={0} to={q1} radius={thickness * 2.5} tone="orange" width={2.5} />
      <AngleArc at={points[1]} from={q1} to={q1 + q2} radius={thickness * 1.9} tone="violet" width={2.5} />
      <ArmGlyph points={points} thickness={thickness} mount={false} shadow jointTones={["orange", "violet"]} />
    </g>
  );
}
