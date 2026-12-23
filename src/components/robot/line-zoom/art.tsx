"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useWorld } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import type { Pose } from "@/lib/sim/diffdrive";
import { DEFAULT_ROVER } from "@/lib/sim/rover";

/**
 * The drawings for the line-sensor close-up: the sensor spots with a gauge over each, and under the picture the
 * steering signal against how far the rover is from the tape, on the same sideways scale as the picture.
 * A reading is cyan; the steering signal, which becomes a command, is orange.
 */

const READING = "var(--cyan)";
const SIGNAL = "var(--orange)";

/**
 * The rover as if its body were glass: the floor shows through, and so does the strip under the nose that
 * carries the floor sensors. The usual rover drawing has a face, and at this size its two round eyes would
 * be taken for sensors.
 */
export function Underside({ pose }: { pose: Pose }) {
  const w = useWorld();
  const r = w.s(DEFAULT_ROVER.bodyRadius);
  const half = w.s(DEFAULT_ROVER.wheelBase / 2);
  const wheelLen = w.s(DEFAULT_ROVER.wheelRadius * 2);
  const wheelThick = w.s(0.026);
  // Robot frame: x ahead, y to the left, which is up the screen before the turn.
  const turn = `translate(${w.x(pose.x)} ${w.y(pose.y)}) rotate(${(-pose.theta * 180) / Math.PI})`;
  return (
    <g transform={turn}>
      <circle r={r} fill="var(--accent)" opacity={0.26} />
      {[-1, 1].map((side) => (
        <rect key={side} x={-wheelLen / 2} y={side * half - wheelThick / 2} width={wheelLen} height={wheelThick} rx={Math.min(6, wheelThick / 4)} fill="var(--tyre)" opacity={0.5} />
      ))}
      <rect x={w.s(0.066)} y={-w.s(0.041)} width={w.s(0.023)} height={w.s(0.082)} rx={w.s(0.005)} fill="var(--visor)" opacity={0.55} />
    </g>
  );
}

/** The four spots of floor the sensors look at, each filled with what it sees, and a gauge above the rover for each. */
export function Sensors({ spots, line, spot, gaugeY }: { spots: Vec2[]; line: number[]; spot: number; gaugeY: number }) {
  const w = useWorld();
  const r = Math.max(4, w.s(spot));
  const tall = Math.max(26, Math.min(46, w.height * 0.2));
  const wide = Math.max(7, Math.min(12, w.s(0.006)));
  const base = w.y(gaugeY);
  const small = w.width < 480;
  return (
    <g>
      {spots.map((p, i) => {
        const at = w.p(p);
        return (
          <g key={i}>
            {/* A thread from each spot up to its gauge, so the eye can pair them when the rover is turned. */}
            <line x1={at.x} y1={at.y - r} x2={at.x} y2={base + 2} stroke={READING} strokeWidth={1} opacity={0.35} />
            <circle cx={at.x} cy={at.y} r={r} fill={`color-mix(in oklab, var(--mat) ${Math.round(line[i] * 100)}%, var(--tape, var(--ink)))`} stroke={READING} strokeWidth={2} />
            <rect x={at.x - wide / 2} y={base - tall} width={wide} height={tall} rx={wide / 2} fill="var(--sunken)" stroke="var(--line-strong)" strokeWidth={1} />
            <rect x={at.x - wide / 2} y={base - Math.max(wide, tall * line[i])} width={wide} height={Math.max(wide, tall * line[i])} rx={wide / 2} fill={READING} opacity={line[i] < 0.02 ? 0.25 : 1} />
            <text x={at.x} y={base - tall - 6} textAnchor="middle" fill="var(--ink)" stroke="var(--mat)" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" className="tabular pointer-events-none text-2xs font-bold">
              {small ? line[i].toFixed(1) : line[i].toFixed(2)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export type CurveProps = {
  /** The signal at each offset, m, left to right. */
  points: { x: number; signal: number }[];
  /** Half the width the picture above shows, m: the chart uses the same sideways scale. */
  half: number;
  offset: number;
  signal: number;
  tapeWidth: number;
  label: string;
};

/** The steering signal against the rover's distance from the middle of the tape. Fills its parent, which must be positioned. */
export function Curve({ points, half, offset, signal, tapeWidth, label }: CurveProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  let content: ReactNode = null;
  if (size && size.width > 0 && size.height > 0) {
    const top = 16;
    const bottom = size.height - 38;
    const sx = (x: number) => size.width / 2 + (x / half) * (size.width / 2);
    const sy = (s: number) => (top + bottom) / 2 - (s * (bottom - top)) / 2;
    const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.x).toFixed(1)} ${sy(p.signal).toFixed(1)}`).join("");
    const every = size.width < 480 ? 0.04 : 0.02;
    const ticks: number[] = [];
    for (let k = -Math.floor(half / every); k * every <= half + 1e-9; k++) ticks.push(k * every);
    const mx = sx(offset);
    const my = sy(signal);
    content = (
      <svg width={size.width} height={size.height} className="absolute inset-0 block select-none" role="img" aria-label={label}>
        {/* The tape carries on down from the picture as a band, so the two line up by eye. */}
        <rect x={sx(-tapeWidth / 2)} y={0} width={sx(tapeWidth / 2) - sx(-tapeWidth / 2)} height={bottom} fill="var(--ink)" opacity={0.07} />
        {[1, 0, -1].map((s) => (
          <g key={s}>
            <line x1={0} x2={size.width} y1={Math.round(sy(s)) + 0.5} y2={Math.round(sy(s)) + 0.5} stroke={s === 0 ? "var(--grid-strong)" : "var(--grid)"} />
            <text x={8} y={sy(s) - 7} className="fill-ink-3 text-2xs font-semibold">
              {s === 1 ? "+1 turn left" : s === -1 ? "−1 turn right" : "0"}
            </text>
          </g>
        ))}
        {ticks.map((x) =>
          // A number that would be cut by the edge of the chart is left out.
          sx(x) < 14 || sx(x) > size.width - 14 ? null : (
          <g key={x.toFixed(3)}>
            <line x1={sx(x)} x2={sx(x)} y1={bottom} y2={bottom + 5} stroke="var(--ink-3)" />
            <text x={sx(x)} y={bottom + 16} textAnchor="middle" className="tabular fill-ink-3 text-2xs font-medium">
              {Math.round(x * 1000)}
            </text>
          </g>
          ),
        )}
        <line x1={0} x2={size.width} y1={bottom + 0.5} y2={bottom + 0.5} stroke="var(--ink-3)" />
        <text x={size.width / 2} y={size.height - 6} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
          Rover right of the tape&rsquo;s middle (mm)
        </text>
        <path d={path} fill="none" stroke={SIGNAL} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <line x1={mx} x2={mx} y1={0} y2={bottom} stroke="var(--ink)" strokeWidth={1.5} opacity={0.45} />
        <circle cx={mx} cy={my} r={6.5} fill={SIGNAL} stroke="var(--stage)" strokeWidth={2.5} />
      </svg>
    );
  }
  return (
    <div ref={ref} className="absolute inset-0">
      {content}
    </div>
  );
}
