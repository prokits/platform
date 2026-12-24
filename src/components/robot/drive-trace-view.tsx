"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import type { TraceSample, TraceSpec } from "./drive-trace";

export type TraceLine = {
  samples: TraceSample[];
  /** A CSS colour. */
  colour: string;
  /** Draw a dot on its newest sample: the trace is still being written. */
  live?: boolean;
};

function linePath(samples: TraceSample[], from: number, width: number, low: number, high: number): { d: string; head: { x: number; y: number } | null } {
  const height = high - low;
  let d = "";
  let head: { x: number; y: number } | null = null;
  for (const s of samples) {
    if (s.t < from - 0.06) continue;
    if (s.t > from + width + 1e-6) break;
    const x = Math.max(0, ((s.t - from) / width) * 100);
    // A reading off the top of the strip rides along its edge.
    const y = 100 - Math.min(1, Math.max(0, (s.value - low) / height)) * 100;
    d += `${d ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    head = { x, y };
  }
  return { d, head };
}

/** The wheel command as steps: it holds from one sample to the next. `area` is the same shape closed down to the zero line. */
function stepPath(samples: TraceSample[], from: number, width: number, full: number): { line: string; area: string } {
  let steps = "";
  let start: { x: number; y: number } | null = null;
  for (const s of samples) {
    if (s.t < from - 0.06) continue;
    if (s.t > from + width + 1e-6) break;
    const x = Math.max(0, ((s.t - from) / width) * 100);
    const y = 50 - Math.min(1, Math.max(-1, s.command / full)) * 44;
    if (!start) start = { x, y };
    else steps += `H${x.toFixed(2)}V${y.toFixed(2)}`;
  }
  if (!start) return { line: "", area: "" };
  const x0 = start.x.toFixed(2);
  return { line: `M${x0} ${start.y.toFixed(2)}${steps}`, area: `M${x0} 50V${start.y.toFixed(2)}${steps}V50Z` };
}

function LaneTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pl-10 text-xs">
      <span className="whitespace-nowrap font-bold text-ink-2">{children}</span>
      {/* Beside a throttle on a phone there is no room for it, and the numbers on the left say the same. */}
      {aside && <span className="hidden whitespace-nowrap text-ink-3 @[15rem]/trace:inline">{aside}</span>}
    </div>
  );
}

export type TraceStripProps = {
  spec: TraceSpec;
  /** One line per run laid on the strip. A live room has one. */
  lines: TraceLine[];
  /** The time at the strip's left edge, s, and the seconds across it. */
  from: number;
  window: number;
  /** The bottom and top of the reading's lane, m. */
  span: [number, number];
  /** The wheel speed at full command, m/s: the top of the wheel lane. */
  full: number;
  /** Words for the two ends of the time axis. */
  ends: [string, string];
  /** Give each run its own wheel lane, named, instead of one lane for the first. */
  wheelLanes?: string[];
  label: string;
  className?: string;
};

/**
 * A strip chart of the distance reading, with the value to hold as a line and the stretch that counts as holding
 * it as a green band, and under it the wheel command. It draws what it is given: the room that owns it decides
 * whether the strip scrolls.
 */
export function TraceStrip({ spec, lines, from, window, span, full, ends, wheelLanes, label, className }: TraceStripProps) {
  const [low, high] = span;
  const at = (value: number) => 100 - ((value - low) / (high - low)) * 100;
  const { setpoint, band } = spec;
  const drawn = lines.map((line) => ({ ...line, ...linePath(line.samples, from, window, low, high) }));
  const lanes = wheelLanes ? lines.map((line, i) => ({ line, name: wheelLanes[i] ?? "" })) : spec.wheels && lines[0] ? [{ line: lines[0], name: "Wheel command" }] : [];

  return (
    <div className={cn("@container/trace flex min-w-0 flex-col gap-1.5", className)} role="img" aria-label={label}>
      <LaneTitle aside={setpoint !== undefined && band !== undefined ? <><span aria-hidden className="mr-1.5 inline-block size-2.5 translate-y-px rounded-xs bg-green/35" />{fmt(setpoint - band, 2)} to {fmt(setpoint + band, 2)} m</> : undefined}>Distance ahead</LaneTitle>
      <div className="flex min-h-0 flex-1 items-stretch gap-2">
        <div className="tabular relative w-8 shrink-0 text-right text-[0.6875rem] font-semibold leading-none text-ink-3">
          <span className="absolute right-0 top-0">{fmt(high, 2)}</span>
          {setpoint !== undefined && (
            <span className="absolute right-0 -translate-y-1/2 font-bold text-ink" style={{ top: `${at(setpoint)}%` }}>
              {fmt(setpoint, 2)}
            </span>
          )}
          <span className="absolute bottom-0 right-0">{fmt(low, 2)}</span>
        </div>
        {/* The plot takes whatever height there is to spare, and never asks for more than its minimum. */}
        <div className="relative min-h-24 min-w-0 flex-1 overflow-hidden rounded-md bg-sunken">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
            {setpoint !== undefined && band !== undefined && <rect x={0} width={100} y={at(setpoint + band)} height={at(setpoint - band) - at(setpoint + band)} fill="var(--green)" opacity={0.2} />}
            {setpoint !== undefined && <line x1={0} x2={100} y1={at(setpoint)} y2={at(setpoint)} stroke="var(--ink-3)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
            {drawn.map((line, i) => line.d && <path key={i} d={line.d} fill="none" stroke={line.colour} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          </svg>
          {drawn.map(
            (line, i) =>
              line.live &&
              line.head && <span key={i} aria-hidden className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface" style={{ left: `${line.head.x}%`, top: `${line.head.y}%`, background: line.colour }} />,
          )}
        </div>
      </div>
      {lanes.map(({ line, name }, i) => {
        const steps = stepPath(line.samples, from, window, full);
        const colour = wheelLanes ? line.colour : "var(--orange)";
        return (
          <div key={i} className="flex flex-col gap-1.5">
            <LaneTitle>{name}</LaneTitle>
            <div className="flex items-stretch gap-2">
              <div className="tabular flex w-8 shrink-0 flex-col justify-between text-right text-[0.6875rem] font-semibold leading-none text-ink-3">
                <span>+{fmt(full, 1)}</span>
                <span>−{fmt(full, 1)}</span>
              </div>
              <div className="relative h-12 min-w-0 flex-1 overflow-hidden rounded-md bg-sunken">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
                  {steps.area && <path d={steps.area} fill={colour} opacity={0.16} />}
                  <line x1={0} x2={100} y1={50} y2={50} stroke="var(--line-strong)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                  {steps.line && <path d={steps.line} fill="none" stroke={colour} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
                </svg>
              </div>
            </div>
          </div>
        );
      })}
      <div className="flex justify-between pl-10 text-[0.6875rem] font-semibold leading-none text-ink-3">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  );
}

/** A ring that fills as the seconds add up, for the strip above the room. */
export function HeldRing({ seconds, of }: { seconds: number; of: number }) {
  const r = 6.5;
  const round = 2 * Math.PI * r;
  const done = Math.min(1, seconds / of);
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg viewBox="0 0 18 18" className="size-[1.125rem] shrink-0 -rotate-90" aria-hidden>
        <circle cx={9} cy={9} r={r} fill="none" stroke="var(--line-strong)" strokeWidth={3} />
        <circle cx={9} cy={9} r={r} fill="none" stroke="var(--green)" strokeWidth={3} strokeLinecap="round" strokeDasharray={`${(done * round).toFixed(2)} ${round.toFixed(2)}`} />
      </svg>
      <span className="tabular">
        {fmt(Math.min(seconds, of), 1)} of {of} s
      </span>
    </span>
  );
}
