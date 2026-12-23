"use client";

import { useId } from "react";
import { useWorld } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import type { UltrasonicReading } from "@/lib/sim";

/**
 * The front distance sensor in the lab's picture, drawn the way the lesson rooms draw it
 * (src/components/robot/rover-room.tsx keeps the originals; these differ only in having no broken lines).
 */

/**
 * What a one-ray sensor covers, out to its reading: a line, or a wedge when the sensor has a beam width.
 * Where the sound came back from something the far end is bright; with nothing in range the whole of it is faint.
 */
export function RangeBeam({ from, angle, length, spread, hit }: { from: Vec2; angle: number; length: number; spread: number; hit: boolean }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const ox = w.x(from.x);
  const oy = w.y(from.y);
  const reach = Math.max(1, w.s(length));
  const at = (a: number): string => `${(ox + reach * Math.cos(a)).toFixed(1)} ${(oy - reach * Math.sin(a)).toFixed(1)}`;
  if (spread <= 0) {
    const ex = ox + reach * Math.cos(angle);
    const ey = oy - reach * Math.sin(angle);
    return (
      <g data-lab-beam={hit ? "hit" : "clear"}>
        <line x1={ox} y1={oy} x2={ex} y2={ey} stroke="var(--cyan)" strokeOpacity={hit ? 0.75 : 0.3} strokeWidth={2} strokeLinecap="round" />
        {hit && (
          <g>
            <circle cx={ex} cy={ey} r={6} fill="var(--cyan)" fillOpacity={0.22} />
            <circle cx={ex} cy={ey} r={3} fill="var(--cyan)" />
          </g>
        )}
      </g>
    );
  }
  // The reading is the nearest thing anywhere in the wedge, so its far edge is drawn at that distance.
  return (
    <g data-lab-beam={hit ? "hit" : "clear"}>
      <defs>
        <radialGradient id={`beam-${id}`} gradientUnits="userSpaceOnUse" cx={ox} cy={oy} r={reach}>
          <stop offset="0" stopColor="var(--cyan)" stopOpacity={hit ? 0.42 : 0.24} />
          <stop offset="1" stopColor="var(--cyan)" stopOpacity={hit ? 0.1 : 0.03} />
        </radialGradient>
      </defs>
      <path d={`M${ox.toFixed(1)} ${oy.toFixed(1)}L${at(angle + spread)}A${reach} ${reach} 0 0 1 ${at(angle - spread)}Z`} fill={`url(#beam-${id})`} />
      {hit && <path d={`M${at(angle + spread)}A${reach} ${reach} 0 0 1 ${at(angle - spread)}`} fill="none" stroke="var(--cyan)" strokeWidth={3} strokeLinecap="round" />}
    </g>
  );
}

/**
 * What a sonar's sound does: the wedge it fills, cut off where it lands, and a line to the spot that sent an echo
 * back. With no echo there is only the wedge, however near the wall it lands on.
 */
export function SoundCone({ from, cone }: { from: Vec2; cone: UltrasonicReading }) {
  const w = useWorld();
  const o = w.p(from);
  const wedge = `M${o.x.toFixed(1)} ${o.y.toFixed(1)}${cone.rays.map((ray) => `L${w.x(ray.point.x).toFixed(1)} ${w.y(ray.point.y).toFixed(1)}`).join("")}Z`;
  const heard = cone.point ? w.p(cone.point) : null;
  return (
    <g data-lab-cone={cone.echo ? "echo" : "silent"}>
      <path d={wedge} fill="var(--cyan)" fillOpacity={cone.echo ? 0.16 : 0.09} />
      {heard && (
        <g>
          <line x1={o.x} y1={o.y} x2={heard.x} y2={heard.y} stroke="var(--cyan)" strokeWidth={2} strokeLinecap="round" />
          <circle cx={heard.x} cy={heard.y} r={6} fill="var(--cyan)" fillOpacity={0.22} />
          <circle cx={heard.x} cy={heard.y} r={3} fill="var(--cyan)" />
        </g>
      )}
    </g>
  );
}
