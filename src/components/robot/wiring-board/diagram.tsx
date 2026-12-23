"use client";

import { type ReactNode } from "react";
import { Arrow, Label, World, useWorld } from "@/components/stage";
import { type Vec2, angleDiff, clamp } from "@/lib/math/vec";
import { type Pose } from "@/lib/sim/diffdrive";
import { type Light } from "@/lib/sim/sensors";
import { type VehicleId, drive, wiringOf } from "./vehicle";

/** The diagram's own units: the vehicle sits at the origin with its nose pointing up, so its left is your left. */
const BODY = 0.6;
const EYES: Vec2[] = [
  { x: -0.25, y: 0.37 },
  { x: 0.25, y: 0.37 },
];
const MOTORS: Vec2[] = [
  { x: -0.3, y: -0.24 },
  { x: 0.3, y: -0.24 },
];
const WHEEL_X = 0.67;
const SIDES = ["Left", "Right"] as const;
const px = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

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

/**
 * The vehicle drawn large, in the same style as the small one on the floor: a blue puck with its two eyes
 * on a dark visor, two motors, and the two wires between them. Each wire lights up with its signal.
 */
export function WiringDiagram({ vehicle, readings, commands, pose, lamps }: DiagramProps) {
  const { crossed, slower } = wiringOf(vehicle);
  const wiring = crossed ? "crossed, so each sensor drives the motor on the other side" : "straight, so each sensor drives the motor on its own side";
  const label = `The vehicle from above with its nose up. Its wires are ${wiring}. Left sensor reads ${readings[0].toFixed(2)}, right sensor reads ${readings[1].toFixed(2)}.`;
  return (
    <World view={{ x: [-1.12, 1.12], y: [-0.86, 0.98] }} grid={false} scaleBar={false} padding={6} label={label}>
      <LampMarks pose={pose} lamps={lamps} />
      <Body>
        {[0, 1].map((eye) => (
          <Wire key={eye} from={EYES[eye]} to={MOTORS[crossed ? 1 - eye : eye]} signal={readings[eye]} />
        ))}
        {[0, 1].map((side) => (
          <Motor key={side} side={side} slower={slower} />
        ))}
        {[0, 1].map((side) => (
          <Eye key={side} side={side} reading={readings[side]} />
        ))}
      </Body>
      {[0, 1].map((side) => (
        <SensorLabel key={side} side={side} reading={readings[side]} />
      ))}
      {[0, 1].map((side) => (
        <MotorLabel key={side} side={side} command={commands[side]} />
      ))}
    </World>
  );
}

/** The puck, its tyres and its visor. Whatever sits on its top face goes in as children, lifted with it. */
function Body({ children }: { children: ReactNode }) {
  const w = useWorld();
  const c = w.p({ x: 0, y: 0 });
  const r = w.s(BODY);
  // Light from the top of the screen: the top face sits a little up the screen and a crescent of the side shows below.
  const lift = px(r * 0.09, 4, 9);
  const drop = px(r * 0.07, 3, 7);
  const rt = r - lift / 2;
  const ty = c.y - lift / 2;
  const wheelW = w.s(0.17);
  const wheelH = w.s(0.56);
  const wheelY = w.y(MOTORS[0].y) - wheelH / 2;
  const rv = rt * 0.9;
  const chord = rt * 0.34;
  const reach = Math.sqrt(rv * rv - chord * chord);
  return (
    <g>
      <g aria-hidden>
        {[-1, 1].map((side) => {
          const x = w.x(side * WHEEL_X) - wheelW / 2;
          return (
            <g key={side}>
              <rect x={x} y={wheelY + drop} width={wheelW} height={wheelH} rx={wheelW * 0.3} fill="var(--scene-shadow)" />
              <rect x={x} y={wheelY} width={wheelW} height={wheelH} rx={wheelW * 0.3} fill="var(--wall)" />
              {[1, 2, 3, 4, 5].map((k) => (
                <line key={k} x1={x + 2.5} x2={x + wheelW - 2.5} y1={wheelY + (wheelH * k) / 6} y2={wheelY + (wheelH * k) / 6} stroke="#fff" strokeOpacity={0.22} strokeWidth={1.5} />
              ))}
            </g>
          );
        })}
        <circle cx={c.x} cy={c.y + drop} r={r} fill="var(--scene-shadow)" />
        <circle cx={c.x} cy={c.y} r={r} fill="var(--accent-edge)" />
        <circle cx={c.x} cy={ty} r={rt} fill="var(--accent)" />
        <circle cx={c.x} cy={ty - rt * 0.1} r={rt * 0.78} fill="#fff" opacity={0.14} />
        {/* the visor: the front slice of the top face */}
        <path d={`M${(c.x - reach).toFixed(1)} ${(ty - chord).toFixed(1)}A${rv.toFixed(1)} ${rv.toFixed(1)} 0 0 1 ${(c.x + reach).toFixed(1)} ${(ty - chord).toFixed(1)}Z`} fill="var(--visor)" />
      </g>
      <g transform={`translate(0 ${(-lift / 2).toFixed(1)})`}>{children}</g>
    </g>
  );
}

/** A wire from a sensor to a motor: a white cable whose core lights up with the signal it carries. */
function Wire({ from, to, signal }: { from: Vec2; to: Vec2; signal: number }) {
  const w = useWorld();
  const a = w.p(from);
  const b = w.p(to);
  const bend = (b.y - a.y) * 0.55;
  const d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}C${a.x.toFixed(1)} ${(a.y + bend).toFixed(1)} ${b.x.toFixed(1)} ${(b.y - bend).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  const thick = px(w.s(0.075), 7, 12);
  return (
    <g aria-hidden fill="none" strokeLinecap="round">
      <path d={d} stroke="var(--accent-edge)" strokeWidth={thick + 4} />
      <path d={d} stroke="#fff" strokeWidth={thick} />
      <path d={d} stroke="var(--cyan)" strokeWidth={thick * 0.5} opacity={0.12 + 0.88 * clamp(signal * 1.6, 0, 1)} />
    </g>
  );
}

function Eye({ side, reading }: { side: number; reading: number }) {
  const w = useWorld();
  const sign = side === 0 ? -1 : 1;
  const r = Math.max(10, w.s(0.115));
  // Each eye is turned 30° outward from straight ahead.
  const facing = Math.PI / 2 - sign * (Math.PI / 6);
  const c = w.p(EYES[side]);
  const lit = clamp(reading * 1.6, 0, 1);
  const tick = (spread: number, length: number) => {
    const angle = facing + spread;
    const from = r + 5;
    return `M${(c.x + Math.cos(angle) * from).toFixed(1)} ${(c.y - Math.sin(angle) * from).toFixed(1)}L${(c.x + Math.cos(angle) * (from + length)).toFixed(1)} ${(c.y - Math.sin(angle) * (from + length)).toFixed(1)}`;
  };
  return (
    <g aria-hidden>
      <path d={`${tick(-0.5, 6)}${tick(0, 9)}${tick(0.5, 6)}`} stroke="var(--yellow)" strokeWidth={2.5} strokeLinecap="round" opacity={lit} />
      <circle cx={c.x} cy={c.y} r={r} fill="var(--cyan)" />
      <circle cx={c.x} cy={c.y} r={r * 0.7} fill="var(--visor)" />
      {/* the eye fills with light as its reading rises */}
      <circle cx={c.x} cy={c.y} r={r * 0.7} fill="var(--eye)" opacity={0.1 + 0.9 * lit} />
    </g>
  );
}

/** A motor: an orange block with its near side showing, and a shaft out to its wheel. */
function Motor({ side, slower }: { side: number; slower: boolean }) {
  const w = useWorld();
  const sign = side === 0 ? -1 : 1;
  const c = w.p(MOTORS[side]);
  const size = Math.max(24, w.s(0.21));
  const rise = px(size * 0.14, 3, 5);
  const mark = size * 0.2;
  return (
    <g aria-hidden>
      <line x1={c.x} y1={c.y} x2={w.x(sign * (WHEEL_X - 0.04))} y2={c.y} stroke="var(--visor)" strokeWidth={px(size * 0.2, 5, 8)} />
      <rect x={c.x - size / 2} y={c.y - size / 2 + rise} width={size} height={size} rx={6} fill="color-mix(in oklab, var(--orange) 68%, black)" />
      <rect x={c.x - size / 2} y={c.y - size / 2} width={size} height={size} rx={6} fill="var(--orange)" />
      <path
        d={slower ? `M${c.x - mark} ${c.y}h${mark * 2}` : `M${c.x - mark} ${c.y}h${mark * 2}M${c.x} ${c.y - mark}v${mark * 2}`}
        stroke="#fff"
        strokeWidth={2.75}
        strokeLinecap="round"
      />
    </g>
  );
}

function SensorLabel({ side, reading }: { side: number; reading: number }) {
  const w = useWorld();
  const sign = side === 0 ? -1 : 1;
  const at = { x: sign * 0.78, y: 0.8 };
  const anchor = side === 0 ? "start" : "end";
  const dx = sign * w.s(0.3);
  return (
    <g>
      <Label at={at} tone="cyan" size="md" anchor={anchor} dx={dx}>
        {reading.toFixed(2)}
      </Label>
      <Label at={at} tone="ink-3" size="xs" bold={false} anchor={anchor} dx={dx} dy={-16}>
        {SIDES[side]} sensor
      </Label>
    </g>
  );
}

function MotorLabel({ side, command }: { side: number; command: number }) {
  const sign = side === 0 ? -1 : 1;
  const turning = drive(command) > 0;
  const edge = sign * (WHEEL_X + 0.2);
  const length = 0.62 * (drive(command) / 0.6);
  const at = { x: sign * 1.08, y: -0.62 };
  const anchor = side === 0 ? "start" : "end";
  return (
    <g>
      {turning && <Arrow from={{ x: edge, y: -0.46 }} to={{ x: edge, y: -0.46 + length }} tone="orange" width={3.5} head={10} />}
      <Label at={at} tone="orange" size="md" anchor={anchor}>
        {Math.round(command * 100)}%
      </Label>
      <Label at={at} tone="ink-3" size="xs" bold={false} anchor={anchor} dy={16}>
        {turning ? `${SIDES[side]} motor` : "Too weak to turn"}
      </Label>
    </g>
  );
}

/** A small lamp beside the vehicle for each lamp on the floor, placed where that lamp lies from the vehicle's point of view. */
function LampMarks({ pose, lamps }: { pose: Pose; lamps: Light[] }) {
  const w = useWorld();
  return (
    <g aria-hidden>
      {lamps.map((lamp, i) => {
        const dx = lamp.x - pose.x;
        const dy = lamp.y - pose.y;
        const bearing = angleDiff(Math.atan2(dy, dx), pose.theta);
        const strength = clamp(lamp.intensity / Math.max(dx * dx + dy * dy, 0.04), 0, 1);
        const ring = BODY + 0.22;
        const at = w.p({ x: -Math.sin(bearing) * ring, y: Math.cos(bearing) * ring });
        const r = 6 + 4 * strength;
        return (
          <g key={i}>
            <circle cx={at.x} cy={at.y} r={r * 2.3} fill="var(--lamp-light)" opacity={0.18 + 0.3 * strength} />
            <circle cx={at.x} cy={at.y + 2} r={r + 2} fill="var(--wall)" />
            <circle cx={at.x} cy={at.y} r={r} fill="var(--yellow)" />
          </g>
        );
      })}
    </g>
  );
}
