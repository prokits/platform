"use client";

import { useId, useMemo } from "react";
import { Handle, Label, WorldScene, useWorld } from "@/components/stage";
import { type Vec2, clamp } from "@/lib/math/vec";
import { type Pose, robotToWorld } from "@/lib/sim/diffdrive";
import { DEFAULT_LIGHT_SENSORS, type Light } from "@/lib/sim/sensors";
import { type World as SimWorld, room } from "@/lib/sim/world";
import { type Floor, LAMP_RADIUS } from "./vehicle";

/**
 * A lamp's light is drawn as flat rings, one for each of these sensor readings, so the picture shows what a
 * sensor would read there: the reading is intensity ÷ distance², so each ring's radius is √(intensity ÷ reading).
 */
const RINGS = [0.12, 0.25, 0.5, 1];

/** The arena with its lights down, and a pool of light round each lamp. */
export function FloorLayer({ floor, lamps }: { floor: Floor; lamps: Light[] }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const x = w.x(-floor.width / 2);
  const y = w.y(floor.height / 2);
  const width = w.s(floor.width);
  const height = w.s(floor.height);
  const world = useMemo<SimWorld>(() => ({ bounds: room(floor.width, floor.height), obstacles: [], start: { x: 0, y: 0, theta: 0 } }), [floor.width, floor.height]);
  return (
    <g aria-hidden>
      <WorldScene world={world} grid={0.1} />
      <defs>
        <clipPath id={`floor-${id}`}>
          <rect x={x} y={y} width={width} height={height} rx={3} />
        </clipPath>
      </defs>
      <g clipPath={`url(#floor-${id})`}>
        <rect x={x} y={y} width={width} height={height} fill="var(--dusk)" />
        {/* Light from two lamps adds up, as the readings do: the rings are see-through and stack. */}
        {RINGS.map((reading) =>
          lamps.map((lamp, i) => <circle key={`${reading}-${i}`} cx={w.x(lamp.x)} cy={w.y(lamp.y)} r={w.s(Math.sqrt(lamp.intensity / reading))} fill="var(--lamp-light)" opacity={0.2} />),
        )}
      </g>
    </g>
  );
}

/** A lamp standing on the floor: a dark base with a lit bulb on it. */
function LampArt({ x, y, r, bulb }: { x: number; y: number; r: number; bulb: boolean }) {
  return (
    <g aria-hidden>
      <circle cx={x} cy={y + 5} r={r + 3} fill="var(--scene-shadow)" />
      <circle cx={x} cy={y + 2.5} r={r + 3} fill="var(--wall-edge)" />
      <circle cx={x} cy={y} r={r + 3} fill="var(--wall)" />
      {bulb && (
        <>
          <circle cx={x} cy={y} r={r} fill="var(--yellow)" />
          <circle cx={x - r * 0.3} cy={y - r * 0.32} r={r * 0.28} fill="#fff" opacity={0.75} />
        </>
      )}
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
        <LampArt x={w.x(lamp.x)} y={w.y(lamp.y)} r={r} bulb />
        {label}
      </g>
    );
  }
  const margin = LAMP_RADIUS + 0.04;
  const clear = 0.09 + LAMP_RADIUS + 0.01;
  return (
    <g>
      {label}
      {/* the bulb is the handle itself */}
      <LampArt x={w.x(lamp.x)} y={w.y(lamp.y)} r={r} bulb={false} />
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

/** The vehicle's two light sensors, drawn over the rover's own eyes. Each fills with light as its reading rises. */
export function Eyes({ pose, readings }: { pose: Pose; readings: readonly number[] }) {
  const w = useWorld();
  const r = Math.max(3, w.s(0.024));
  return (
    <g aria-hidden>
      {DEFAULT_LIGHT_SENSORS.map((sensor, i) => {
        const p = robotToWorld(pose, sensor);
        // Lifted with the rover's top face.
        const cy = w.y(p.y) - 1.5;
        return (
          <g key={i}>
            <circle cx={w.x(p.x)} cy={cy} r={r} fill="var(--cyan)" />
            <circle cx={w.x(p.x)} cy={cy} r={r * 0.66} fill="var(--visor)" />
            <circle cx={w.x(p.x)} cy={cy} r={r * 0.66} fill="var(--eye)" opacity={0.3 + 0.7 * clamp((readings[i] ?? 0) * 1.6, 0, 1)} />
          </g>
        );
      })}
    </g>
  );
}
