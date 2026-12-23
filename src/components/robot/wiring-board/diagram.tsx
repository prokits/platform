"use client";

import { useId } from "react";
import { Arrow, Label, World, useWorld } from "@/components/stage";
import { type Vec2, angleDiff, clamp } from "@/lib/math/vec";
import { type Pose } from "@/lib/sim/diffdrive";
import { type Light } from "@/lib/sim/sensors";
import { type VehicleId, drive, wiringOf } from "./vehicle";

/** The diagram's own units: the vehicle sits at the origin with its nose pointing up, so its left is your left. */
const BODY = 0.6;
const EYES: Vec2[] = [
  { x: -0.27, y: 0.44 },
  { x: 0.27, y: 0.44 },
];
const MOTORS: Vec2[] = [
  { x: -0.4, y: -0.2 },
  { x: 0.4, y: -0.2 },
];
const WHEEL_X = 0.74;
const SIDES = ["Left", "Right"] as const;

export type DiagramProps = {
  vehicle: VehicleId;
  /** Sensor readings, left then right, 0 to 1. */
  readings: readonly number[];
  /** Motor commands, left then right, as fractions of full speed. */
  commands: readonly number[];
  /** Where the vehicle is, to show where each lamp lies from its point of view. */
  pose: Pose;
  lamps: Light[];
};

/** The vehicle drawn large: two eyes, two motors, and the two wires between them, each glowing with its signal. */
export function WiringDiagram({ vehicle, readings, commands, pose, lamps }: DiagramProps) {
  const { crossed, slower } = wiringOf(vehicle);
  const wiring = crossed ? "crossed, so each sensor drives the motor on the other side" : "straight, so each sensor drives the motor on its own side";
  const label = `The vehicle from above with its nose up. Its wires are ${wiring}. Left sensor reads ${readings[0].toFixed(2)}, right sensor reads ${readings[1].toFixed(2)}.`;
  return (
    <World view={{ x: [-1.12, 1.12], y: [-0.86, 0.98] }} grid={false} scaleBar={false} padding={6} label={label}>
      <Body />
      <LampMarks pose={pose} lamps={lamps} />
      {[0, 1].map((eye) => (
        <Wire key={eye} from={EYES[eye]} to={MOTORS[crossed ? 1 - eye : eye]} signal={readings[eye]} />
      ))}
      {[0, 1].map((side) => (
        <Motor key={side} side={side} command={commands[side]} slower={slower} />
      ))}
      {[0, 1].map((side) => (
        <Eye key={side} side={side} reading={readings[side]} />
      ))}
    </World>
  );
}

function Body() {
  const w = useWorld();
  const wheelW = w.s(0.15);
  const wheelH = w.s(0.5);
  return (
    <g aria-hidden>
      {[-1, 1].map((side) => (
        <rect key={side} x={w.x(side * WHEEL_X) - wheelW / 2} y={w.y(-0.2) - wheelH / 2} width={wheelW} height={wheelH} rx={5} fill="var(--ink)" />
      ))}
      <circle cx={w.x(0)} cy={w.y(0)} r={w.s(BODY)} fill="var(--surface)" />
      <circle cx={w.x(0)} cy={w.y(0)} r={w.s(BODY)} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={2.25} />
      {/* the nose, as on the small rover */}
      <path d={`M${w.x(0)} ${w.y(BODY - 0.04)}L${w.x(-0.07)} ${w.y(BODY - 0.16)}L${w.x(0.07)} ${w.y(BODY - 0.16)}Z`} fill="var(--accent)" />
    </g>
  );
}

/** A wire from a sensor to a motor. The glow is the signal: cyan where it is sensed, orange where it becomes a command. */
function Wire({ from, to, signal }: { from: Vec2; to: Vec2; signal: number }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const a = w.p(from);
  const b = w.p(to);
  const bend = (b.y - a.y) * 0.55;
  const d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}C${a.x.toFixed(1)} ${(a.y + bend).toFixed(1)} ${b.x.toFixed(1)} ${(b.y - bend).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  return (
    <g aria-hidden fill="none" strokeLinecap="round">
      <defs>
        <linearGradient id={`wire-${id}`} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
          <stop offset={0.15} stopColor="var(--cyan)" />
          <stop offset={0.85} stopColor="var(--orange)" />
        </linearGradient>
      </defs>
      <path d={d} stroke="var(--surface)" strokeWidth={9} />
      <path d={d} stroke="var(--line-strong)" strokeWidth={5} />
      <path d={d} stroke={`url(#wire-${id})`} strokeWidth={5} opacity={clamp(signal, 0, 1)} />
    </g>
  );
}

function Eye({ side, reading }: { side: number; reading: number }) {
  const w = useWorld();
  const at = EYES[side];
  const sign = side === 0 ? -1 : 1;
  const r = Math.max(9, w.s(0.09));
  // Each eye is turned 30° outward from straight ahead.
  const facing = Math.PI / 2 - sign * (Math.PI / 6);
  const c = w.p(at);
  const tick = (spread: number, length: number) => {
    const angle = facing + spread;
    return `M${(c.x + Math.cos(angle) * (r + 3)).toFixed(1)} ${(c.y - Math.sin(angle) * (r + 3)).toFixed(1)}L${(c.x + Math.cos(angle) * (r + 3 + length)).toFixed(1)} ${(c.y - Math.sin(angle) * (r + 3 + length)).toFixed(1)}`;
  };
  return (
    <g>
      <path aria-hidden d={`${tick(-0.5, 6)}${tick(0, 8)}${tick(0.5, 6)}`} stroke="var(--cyan)" strokeWidth={2} strokeLinecap="round" opacity={0.3 + 0.7 * clamp(reading, 0, 1)} />
      <circle cx={c.x} cy={c.y} r={r} fill="var(--surface)" stroke="var(--cyan)" strokeWidth={2.25} />
      <circle cx={c.x} cy={c.y} r={r - 3} fill="var(--cyan)" fillOpacity={0.12 + 0.88 * clamp(reading, 0, 1)} />
      <Label at={{ x: sign * 0.78, y: 0.8 }} tone="cyan" size="md" anchor={side === 0 ? "start" : "end"} dx={side === 0 ? -w.s(0.3) : w.s(0.3)}>
        {reading.toFixed(2)}
      </Label>
      <Label at={{ x: sign * 0.78, y: 0.8 }} tone="ink-3" size="xs" bold={false} anchor={side === 0 ? "start" : "end"} dx={side === 0 ? -w.s(0.3) : w.s(0.3)} dy={-16}>
        {SIDES[side]} sensor
      </Label>
    </g>
  );
}

function Motor({ side, command, slower }: { side: number; command: number; slower: boolean }) {
  const w = useWorld();
  const at = MOTORS[side];
  const sign = side === 0 ? -1 : 1;
  const c = w.p(at);
  const size = Math.max(22, w.s(0.2));
  const turning = drive(command) > 0;
  const edge = sign * (WHEEL_X + 0.17);
  const length = 0.62 * (drive(command) / 0.6);
  const textX = sign * 1.08;
  const anchor = side === 0 ? "start" : "end";
  return (
    <g>
      <g aria-hidden>
        {/* the shaft from the motor to its wheel */}
        <line x1={c.x} y1={c.y} x2={w.x(sign * WHEEL_X)} y2={c.y} stroke="var(--ink)" strokeWidth={4} />
        <rect x={c.x - size / 2} y={c.y - size / 2} width={size} height={size} rx={6} fill="var(--surface)" stroke="var(--orange)" strokeWidth={2.25} />
        <path
          d={slower ? `M${c.x - 5} ${c.y}h10` : `M${c.x - 5} ${c.y}h10M${c.x} ${c.y - 5}v10`}
          stroke="var(--orange)"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      </g>
      {turning && <Arrow from={{ x: edge, y: -0.42 }} to={{ x: edge, y: -0.42 + length }} tone="orange" width={3} head={10} />}
      <Label at={{ x: textX, y: -0.62 }} tone="orange" size="md" anchor={anchor}>
        {Math.round(command * 100)}%
      </Label>
      <Label at={{ x: textX, y: -0.62 }} tone="ink-3" size="xs" bold={false} anchor={anchor} dy={16}>
        {turning ? `${SIDES[side]} motor` : "Too weak to turn"}
      </Label>
    </g>
  );
}

/** A dot on the rim for each lamp, placed where that lamp lies from the vehicle's point of view. */
function LampMarks({ pose, lamps }: { pose: Pose; lamps: Light[] }) {
  const w = useWorld();
  return (
    <g aria-hidden>
      {lamps.map((lamp, i) => {
        const dx = lamp.x - pose.x;
        const dy = lamp.y - pose.y;
        const bearing = angleDiff(Math.atan2(dy, dx), pose.theta);
        const strength = clamp(lamp.intensity / Math.max(dx * dx + dy * dy, 0.04), 0, 1);
        const ring = BODY + 0.2;
        const at = w.p({ x: -Math.sin(bearing) * ring, y: Math.cos(bearing) * ring });
        const centre = w.p({ x: 0, y: 0 });
        return (
          <g key={i}>
            <line x1={centre.x} y1={centre.y} x2={at.x} y2={at.y} stroke="var(--yellow)" strokeWidth={w.s(0.5)} strokeLinecap="round" opacity={0.05 + 0.2 * strength} />
            <circle cx={at.x} cy={at.y} r={5 + 4 * strength} fill="var(--yellow)" stroke="var(--ink)" strokeWidth={1.5} />
          </g>
        );
      })}
    </g>
  );
}
