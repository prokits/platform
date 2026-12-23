"use client";

import { useId } from "react";
import { Handle, Label, useWorld } from "@/components/stage";
import { type Vec2, clamp } from "@/lib/math/vec";
import { type Pose, robotToWorld } from "@/lib/sim/diffdrive";
import { DEFAULT_LIGHT_SENSORS, type Light } from "@/lib/sim/sensors";
import { type Floor, LAMP_RADIUS } from "./vehicle";

/** How far a lamp's pool of light is drawn, m. A sensor 1.5 m away still reads 0.09. */
const POOL = 1.5;

/** Brightness a sensor would read at each fraction of the pool's radius: intensity ÷ distance², flat once it saturates at 1. */
const POOL_STOPS = [0, 0.15, 0.3, 0.4, 0.5, 0.65, 0.8, 1].map((f) => ({ f, level: f >= 1 ? 0 : Math.min(1, 0.2 / (f * POOL) ** 2) - 0.2 / POOL ** 2 }));

/** The dim floor, its walls, and a pool of light around each lamp that fades the way the sensors read it. */
export function FloorLayer({ floor, lamps }: { floor: Floor; lamps: Light[] }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const x = w.x(-floor.width / 2);
  const y = w.y(floor.height / 2);
  const width = w.s(floor.width);
  const height = w.s(floor.height);
  return (
    <g aria-hidden>
      <defs>
        <clipPath id={`floor-${id}`}>
          <rect x={x} y={y} width={width} height={height} rx={5} />
        </clipPath>
        <radialGradient id={`pool-${id}`}>
          {POOL_STOPS.map((stop) => (
            <stop key={stop.f} offset={stop.f} stopColor="var(--yellow)" stopOpacity={0.62 * Math.max(0, stop.level)} />
          ))}
        </radialGradient>
      </defs>
      <rect x={x} y={y} width={width} height={height} rx={5} fill="var(--line-strong)" fillOpacity={0.6} />
      <g clipPath={`url(#floor-${id})`}>
        {lamps.map((lamp, i) => (
          <circle key={i} cx={w.x(lamp.x)} cy={w.y(lamp.y)} r={w.s(POOL * Math.sqrt(lamp.intensity / 0.2))} fill={`url(#pool-${id})`} />
        ))}
      </g>
      <rect x={x} y={y} width={width} height={height} rx={5} fill="none" stroke="var(--ink)" strokeWidth={2.5} />
    </g>
  );
}

export type LampSpec = Light & { draggable: boolean };

/** A lamp on the floor. A draggable one is a handle: mouse, touch or the arrow keys. */
export function Lamp({ lamp, index, count, floor, keepClear, onMove }: { lamp: LampSpec; index: number; count: number; floor: Floor; keepClear: Vec2; onMove: (index: number, to: Vec2) => void }) {
  const w = useWorld();
  const r = Math.max(8, w.s(LAMP_RADIUS));
  const name = count > 1 ? `Lamp ${index + 1}` : "Lamp";
  const at = { x: lamp.x, y: lamp.y };
  // The label goes under the lamp unless that would run it into the bottom wall.
  const below = lamp.y > -floor.height / 2 + 0.22;
  const label = (
    <Label at={at} dy={below ? r + 13 : -r - 12} size="xs" tone="ink-2">
      {name}
    </Label>
  );
  if (!lamp.draggable) {
    return (
      <g>
        <circle cx={w.x(lamp.x)} cy={w.y(lamp.y)} r={r} fill="var(--yellow)" stroke="var(--ink)" strokeWidth={1.75} />
        {label}
      </g>
    );
  }
  const margin = LAMP_RADIUS + 0.04;
  const clear = 0.09 + LAMP_RADIUS + 0.01;
  return (
    <g>
      {label}
      <Handle
        at={at}
        label={`${name}. Drag it, or use the arrow keys.`}
        tone="yellow"
        r={r}
        step={0.05}
        hint={index === 0}
        onDrag={(point) => {
          let px = clamp(point.x, -floor.width / 2 + margin, floor.width / 2 - margin);
          let py = clamp(point.y, -floor.height / 2 + margin, floor.height / 2 - margin);
          // A lamp cannot be put down on top of the vehicle.
          const d = Math.hypot(px - keepClear.x, py - keepClear.y);
          if (d < clear) {
            const ux = d > 1e-6 ? (px - keepClear.x) / d : 1;
            const uy = d > 1e-6 ? (py - keepClear.y) / d : 0;
            px = keepClear.x + ux * clear;
            py = keepClear.y + uy * clear;
          }
          onMove(index, { x: px, y: py });
        }}
      />
    </g>
  );
}

/** The vehicle's two eyes, drawn on top of the rover glyph. Each fills in as its reading rises. */
export function Eyes({ pose, readings }: { pose: Pose; readings: readonly number[] }) {
  const w = useWorld();
  const r = Math.max(2.75, w.s(0.022));
  return (
    <g aria-hidden>
      {DEFAULT_LIGHT_SENSORS.map((sensor, i) => {
        const p = robotToWorld(pose, sensor);
        return (
          <g key={i}>
            <circle cx={w.x(p.x)} cy={w.y(p.y)} r={r} fill="var(--surface)" stroke="var(--ink)" strokeWidth={1.25} />
            <circle cx={w.x(p.x)} cy={w.y(p.y)} r={r - 0.6} fill="var(--cyan)" fillOpacity={0.25 + 0.75 * clamp(readings[i] ?? 0, 0, 1)} />
          </g>
        );
      })}
    </g>
  );
}
