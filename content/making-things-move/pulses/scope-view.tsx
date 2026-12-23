"use client";

import type { ReactNode } from "react";
import { fmt } from "@/lib/math/vec";
import { BAND_ABOVE, FULL_SPEED, type Pulses, SUPPLY, rateLabel, spanLabel, speedSamples, steady, voltageCorners } from "./pwm-model";

/** The drawing is 1000 units wide and 100 tall, stretched to fill its lane. A level from 0 to 1 sits between these. */
const TOP = 30;
const BOTTOM = 90;
const y = (level: number) => BOTTOM - level * (BOTTOM - TOP);

function path(points: [number, number][], span: number): string {
  return points.map(([t, level], i) => `${i ? "L" : "M"}${((t / span) * 1000).toFixed(1)} ${y(level).toFixed(2)}`).join("");
}

/** One strip of the scope: a name, the top of its scale, and a drawing that shares the time axis with the other strip. */
function Lane({ name, top, note, children }: { name: string; top: string; note?: string; children: ReactNode }) {
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-md border-2 border-line bg-surface">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
        <line x1={0} x2={1000} y1={y(1)} y2={y(1)} className="stroke-line" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        <line x1={0} x2={1000} y1={y(0)} y2={y(0)} className="stroke-line-strong" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {children}
      </svg>
      <span className="absolute left-2 top-1 rounded-xs bg-surface px-1 text-xs font-bold text-ink">{name}</span>
      <span className="tabular absolute right-2 top-1 rounded-xs bg-surface px-1 text-xs font-semibold text-ink-3">{note ?? top}</span>
    </div>
  );
}

/**
 * The picture of the PWM scope: the voltage at the motor above, the motor's speed below, on one time axis.
 * `end` is the time at the right-hand edge and `span` the seconds across. Pulses too close to draw become a band.
 */
export function ScopeView({ pulses, end, span, average }: { pulses: Pulses; end: number; span: number; average: boolean }) {
  const { duty, rate } = pulses;
  const switching = duty > 0 && duty < 1;
  const band = switching && span * rate > BAND_ABOVE;
  const swing = steady(pulses);
  const volts = voltageCorners(pulses, end, span);
  const label =
    `A scope with two strips, ${spanLabel(span)} across. Above, the voltage at the motor switches between 0 and ${SUPPLY} volts ${rateLabel(rate)} times a second, on for ${Math.round(duty * 100)}% of each cycle. ` +
    `Below, the motor's speed swings between ${fmt(swing.low * FULL_SPEED, 1)} and ${fmt(swing.high * FULL_SPEED, 1)} radians per second.`;

  return (
    <div className="absolute inset-0 flex flex-col gap-2 p-2.5 sm:p-3" role="img" aria-label={label}>
      <Lane name="Voltage at the motor" top={`${SUPPLY} V at the top`} note={average ? `Average ${fmt(duty * SUPPLY, 1)} V` : undefined}>
        {band ? (
          <rect x={0} width={1000} y={y(1)} height={y(0) - y(1)} className="fill-orange" opacity={0.55} />
        ) : (
          <>
            <path d={`${path(volts, span)}L1000 ${y(0)}L0 ${y(0)}Z`} className="fill-orange" opacity={0.2} />
            <path d={path(volts, span)} fill="none" className="stroke-orange" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </>
        )}
        {average && switching && <line x1={0} x2={1000} y1={y(duty)} y2={y(duty)} className="stroke-ink" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />}
      </Lane>
      <Lane name="Motor speed" top={`${FULL_SPEED} rad/s at the top`}>
        {band ? (
          <>
            <rect x={0} width={1000} y={y(swing.high)} height={Math.max(y(swing.low) - y(swing.high), 0.01)} className="fill-accent" opacity={0.35} />
            <line x1={0} x2={1000} y1={y(swing.mean)} y2={y(swing.mean)} className="stroke-accent" strokeWidth={3} vectorEffect="non-scaling-stroke" />
          </>
        ) : (
          <path d={path(speedSamples(pulses, end, span, 720), span)} fill="none" className="stroke-accent" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        )}
      </Lane>
      <p className="tabular -mt-0.5 flex justify-between px-1 text-xs font-semibold text-ink-3">
        <span>Earlier</span>
        <span>{spanLabel(span)} across</span>
        <span>Now</span>
      </p>
    </div>
  );
}
