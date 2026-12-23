"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { AngleArc, ArmGlyph, Disc, Handle, Line, Readout, Readouts, Stage, World } from "@/components/stage";
import { type Vec2, add, deg, fmt, fromAngle, len, norm, scale } from "@/lib/math/vec";
import { forwardKinematics, inverseKinematics2 } from "@/lib/sim";

const L1 = 0.42;
const L2 = 0.34;
const REACH = L1 + L2;
const INNER = Math.abs(L1 - L2);

/**
 * Reference widget: drag the target and a two-link arm solves inverse kinematics to follow it.
 * Shows the pattern for direct manipulation: state is the thing being dragged; everything else is derived from it.
 */
export function ArmDemo({ caption }: { caption?: string }) {
  const [target, setTarget] = useState<Vec2>({ x: 0.46, y: 0.36 });
  const [elbow, setElbow] = useState<"up" | "down">("up");

  const sign = elbow === "up" ? 1 : -1;
  // Elbow "up" on screen means the elbow sits above the line from base to target.
  const side = (target.x >= 0 ? -1 : 1) * sign;
  const solution = inverseKinematics2(target, L1, L2, side as 1 | -1);
  const other = inverseKinematics2(target, L1, L2, -side as 1 | -1);
  const points = forwardKinematics(solution.q, [L1, L2]);
  const otherPoints = forwardKinematics(other.q, [L1, L2]);
  const [q1, q2] = solution.q;

  const drag = (p: Vec2) => {
    // Keep the target above the floor and let it leave the workspace a little, so "out of reach" is discoverable.
    const d = len(p);
    const limited = d > REACH * 1.25 ? scale(norm(p), REACH * 1.25) : p;
    setTarget({ x: limited.x, y: Math.max(-0.05, limited.y) });
  };

  return (
    <Stage
      aspect={16 / 9}
      title="Two-link arm"
      caption={caption}
      onReset={() => {
        setTarget({ x: 0.46, y: 0.36 });
        setElbow("up");
      }}
      readouts={
        <Readouts>
          <Readout label="Shoulder" value={fmt(deg(q1), 0)} unit="°" tone="red" />
          <Readout label="Elbow" value={fmt(deg(q2), 0)} unit="°" tone="blue" />
          <Readout label="Tip x" value={fmt(points[2].x, 2)} unit="m" />
          <Readout label="Tip y" value={fmt(points[2].y, 2)} unit="m" />
        </Readouts>
      }
      controls={
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          <p className="text-sm text-ink-2">
            {solution.reachable ? "Two different poses put the tip on the same point." : "Out of reach. The arm stretches toward the target."}
          </p>
          <Segmented
            aria-label="Elbow configuration"
            value={elbow}
            onChange={setElbow}
            options={[
              { value: "up", label: "Elbow up" },
              { value: "down", label: "Elbow down" },
            ]}
          />
        </div>
      }
    >
      <World view={{ x: [-0.95, 0.95], y: [-0.12, 0.9] }} grid={0.1} label="A two-link robot arm reaching for a draggable target.">
        <Line a={{ x: -2, y: 0 }} b={{ x: 2, y: 0 }} tone="ink-3" width={1.5} />
        <Disc at={{ x: 0, y: 0 }} radius={REACH} tone="ink-4" dashed />
        <Disc at={{ x: 0, y: 0 }} radius={INNER} tone="ink-4" dashed />
        {solution.reachable && <ArmGlyph points={otherPoints} ghost mount={false} />}
        <Line a={points[0]} b={add(points[0], fromAngle(0, 0.16))} tone="ink-3" width={1.25} dashed />
        <Line a={points[1]} b={add(points[1], fromAngle(q1, 0.16))} tone="ink-3" width={1.25} dashed />
        <AngleArc at={points[0]} from={0} to={q1} radius={34} tone="red" label="θ₁" />
        <AngleArc at={points[1]} from={q1} to={q1 + q2} radius={26} tone="blue" label="θ₂" />
        <ArmGlyph points={points} jointTones={["red", "blue"]} />
        <Handle at={target} onDrag={drag} label="Target position" tone={solution.reachable ? "accent" : "red"} hint shape="diamond" r={8} />
      </World>
    </Stage>
  );
}
