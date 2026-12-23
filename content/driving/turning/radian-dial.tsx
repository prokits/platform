"use client";

import { useState } from "react";
import { AngleArc, Disc, Dot, Handle, Label, Line, Path, Readout, Readouts, Stage, World } from "@/components/stage";
import { type Vec2, deg, fmt } from "@/lib/math/vec";

const FULL = 2 * Math.PI;
const START = 0.4;
/** Angles the dot settles on when it is let go close to one: one radian, and each quarter of a turn. */
const STOPS = [1, Math.PI / 2, Math.PI, (3 * Math.PI) / 2, FULL];
const QUARTERS: { angle: number; text: string; dx: number; dy: number }[] = [
  { angle: Math.PI / 2, text: "Quarter turn", dx: 0, dy: -16 },
  { angle: Math.PI, text: "Half turn", dx: -44, dy: 0 },
  { angle: (3 * Math.PI) / 2, text: "Three quarters", dx: 0, dy: 17 },
];

const on = (angle: number, radius = 1): Vec2 => ({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) });

/** The points of the arc from 0 to `angle` on a circle of this radius, close enough together to look round. */
function arc(angle: number, radius = 1): Vec2[] {
  const steps = Math.max(2, Math.ceil(angle / 0.04));
  return Array.from({ length: steps + 1 }, (_, i) => on((angle * i) / steps, radius));
}

/**
 * A circle of radius 1 with a dot to drag round it. The arc from the start to the dot is drawn as boldly as the
 * radius, and its length is read out in radii: when the two are equal the angle is one radian.
 */
export function RadianDial() {
  const [angle, setAngle] = useState(START);
  const atOne = Math.abs(angle - 1) < 0.005;
  const full = angle > FULL - 0.005;

  const drag = (point: Vec2) => {
    if (Math.hypot(point.x, point.y) < 0.15) return;
    setAngle((current) => {
      // Follow the pointer the short way round from where the dot is, so it can pass the start and not jump back.
      let turn = Math.atan2(point.y, point.x) - (current % FULL);
      if (turn > Math.PI) turn -= FULL;
      if (turn < -Math.PI) turn += FULL;
      const next = Math.min(FULL, Math.max(0, current + turn));
      return STOPS.find((stop) => Math.abs(stop - next) < 0.025) ?? Math.round(next * 100) / 100;
    });
  };

  return (
    <Stage
      title="One radian"
      aspect={16 / 10}
      aspectMobile={1}
      status={atOne ? { tone: "green", text: "Arc = radius: 1 radian" } : full ? { tone: "accent", text: "A full turn" } : null}
      onReset={() => setAngle(START)}
      readouts={
        <Readouts>
          <Readout label="Arc length" tone="accent" value={`${fmt(angle, 2)} × radius`} />
          <Readout label="Angle" value={fmt(angle, 2)} unit="rad" />
          <Readout label="In degrees" value={fmt(deg(angle), 1)} unit="°" />
        </Readouts>
      }
    >
      <World
        view={{ x: [-1.55, 1.55], y: [-1.3, 1.3] }}
        grid={false}
        scaleBar={false}
        label={`A circle with one radius drawn from its centre to the right. A dot on the circle marks an arc ${fmt(angle, 2)} times as long as the radius, which is an angle of ${fmt(angle, 2)} radians or ${fmt(deg(angle), 0)} degrees.`}
      >
        <Disc at={{ x: 0, y: 0 }} radius={1} tone="ink-4" width={2.5} />
        <Path points={[{ x: 0, y: 0 }, ...arc(angle)]} closed fill="accent" fillOpacity={0.12} tone="accent" width={0} />
        {QUARTERS.map((q) => (
          <g key={q.text}>
            <Dot at={on(q.angle)} r={4} tone="ink-3" />
            <Label at={on(q.angle)} dx={q.dx} dy={q.dy} tone="ink-3" size="xs">
              {q.text}
            </Label>
          </g>
        ))}
        <AngleArc at={{ x: 0, y: 0 }} from={0} to={angle} radius={30} tone="ink-2" fill={false} />
        <Line a={{ x: 0, y: 0 }} b={on(angle)} tone="ink-3" width={2.5} />
        <Line a={{ x: 0, y: 0 }} b={{ x: 1, y: 0 }} tone={atOne ? "green" : "ink"} width={5} />
        <Path points={arc(angle)} tone={atOne ? "green" : "accent"} width={5} />
        <Label at={{ x: 0.5, y: 0 }} dy={16} tone="ink" size="sm">
          Radius
        </Label>
        <Label at={on(angle / 2, 1)} dx={34 * Math.cos(angle / 2)} dy={-22 * Math.sin(angle / 2)} tone={atOne ? "green" : "accent"} size="sm">
          Arc
        </Label>
        <Dot at={{ x: 0, y: 0 }} r={5} tone="ink" />
        <Handle at={on(angle)} onDrag={drag} label="The end of the arc. Drag it round the circle." tone="accent" r={11} step={0.03} hint />
      </World>
    </Stage>
  );
}
