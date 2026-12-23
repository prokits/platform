"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { LinkState, Telemetry } from "@/lib/hardware/link";
import { fmt } from "@/lib/math/vec";

/** A small dot that says where the connection is. Always shown next to words, never alone. */
export function StateDot({ state, stale = false, className }: { state: LinkState; stale?: boolean; className?: string }) {
  const tone =
    state === "connected"
      ? stale
        ? "bg-orange"
        : "bg-green"
      : state === "connecting"
        ? "bg-accent motion-safe:animate-pulse"
        : state === "lost" || state === "error"
          ? "bg-red"
          : "bg-ink-4";
  return <span aria-hidden className={cn("inline-block size-2.5 shrink-0 rounded-full", tone, className)} />;
}

/** In words, for the same states the dot shows in colour. */
export function stateLabel(state: LinkState, stale = false): string {
  switch (state) {
    case "connected":
      return stale ? "Connected, but quiet" : "Connected";
    case "connecting":
      return "Connecting";
    case "lost":
      return "Connection lost";
    case "error":
      return "Could not connect";
    default:
      return "Not connected";
  }
}

/** A labelled reading: a quiet label over a confident number. */
export function Reading({ label, value, unit, tone, className }: { label: ReactNode; value: ReactNode; unit?: string; tone?: "cyan" | "red" | "ink"; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="truncate text-sm font-semibold text-ink-3">{label}</div>
      <div className={cn("tabular mt-0.5 truncate text-2xl font-bold leading-tight", tone === "cyan" ? "text-cyan" : tone === "red" ? "text-red" : "text-ink")}>
        {value}
        {unit && <span className="ml-1 text-base font-semibold text-ink-3">{unit}</span>}
      </div>
    </div>
  );
}

const PLOT_W = 600;
const PLOT_H = 160;

/**
 * The range sensor over the last few seconds. Time runs left to right and "now" is the right edge,
 * so the trace scrolls the way an oscilloscope does. The time axis is the robot's own clock.
 */
export function RangePlot({ history, seconds = 8, max, className }: { history: readonly Telemetry[]; seconds?: number; max: number; className?: string }) {
  const top = max > 0 ? max : 2;
  const last = history.length > 0 ? history[history.length - 1] : null;
  let line = "";
  let area = "";
  let endY: number | null = null;

  if (last) {
    const points: string[] = [];
    let firstX = PLOT_W;
    let newer = Infinity;
    for (let i = history.length - 1; i >= 0; i--) {
      const sample = history[i];
      // The robot's clock starts again when it restarts: draw only what came since.
      if (sample.t > newer || last.t - sample.t > seconds) break;
      newer = sample.t;
      if (sample.range === null) continue;
      const x = PLOT_W * (1 - (last.t - sample.t) / seconds);
      const y = PLOT_H * (1 - Math.min(sample.range, top) / top);
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      firstX = x;
      if (endY === null) endY = y;
    }
    if (points.length > 1) {
      line = `M${points.join("L")}`;
      area = `${line}L${firstX.toFixed(1)},${PLOT_H}L${PLOT_W},${PLOT_H}Z`;
    }
  }

  return (
    <div className={cn("relative", className)}>
      <svg viewBox={`0 0 ${PLOT_W} ${PLOT_H}`} preserveAspectRatio="none" className="block h-full w-full overflow-visible" role="img" aria-label={`Range over the last ${seconds} seconds`}>
        {[0, 0.5, 1].map((f) => (
          <line key={f} x1={0} x2={PLOT_W} y1={PLOT_H * f} y2={PLOT_H * f} className={f === 1 ? "stroke-grid-strong" : "stroke-grid"} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        ))}
        {area && <path d={area} className="fill-cyan-soft" />}
        {line && <path d={line} fill="none" className="stroke-cyan" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
      </svg>
      {endY !== null && (
        <span aria-hidden className="absolute right-0 size-2.5 translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan ring-2 ring-surface" style={{ top: `${(endY / PLOT_H) * 100}%` }} />
      )}
      <span className="tabular pointer-events-none absolute left-0 top-0 -translate-y-1/2 bg-surface pr-1.5 text-xs font-semibold text-ink-3">{fmt(top, 1)} m</span>
      <span className="tabular pointer-events-none absolute bottom-0 left-0 translate-y-1/2 bg-surface pr-1.5 text-xs font-semibold text-ink-3">0</span>
    </div>
  );
}

/**
 * Line sensors, left to right as seen from behind the robot. A bar fills as its sensor sees darker
 * floor, so a bar that is full is over the tape.
 */
export function LineBars({ values, className }: { values: readonly number[]; className?: string }) {
  return (
    <div className={cn("flex items-end gap-2", className)} role="img" aria-label={`Line sensors, left to right: ${values.map((v) => fmt(v, 2)).join(", ")}. 0 is dark tape, 1 is bright floor.`}>
      {values.map((value, i) => {
        const dark = Math.min(1, Math.max(0, 1 - value));
        return (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" style={{ maxWidth: "3.5rem" }}>
            <div className="relative h-16 w-full overflow-hidden rounded-sm border-2 border-line bg-sunken">
              <div className="absolute inset-0 origin-bottom bg-ink" style={{ transform: `scaleY(${dark.toFixed(3)})` }} />
            </div>
            <span className="tabular text-xs font-semibold text-ink-3">{fmt(value, 2)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** One wheel's command, drawn from the middle: right of centre is forwards. */
export function WheelBar({ label, value }: { label: string; value: number }) {
  const v = Math.min(1, Math.max(-1, value));
  const left = v >= 0 ? 50 : 50 + v * 50;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-11 shrink-0 font-semibold text-ink-3">{label}</span>
      <div className="relative h-2.5 min-w-0 flex-1 rounded-full bg-line">
        <span className="absolute inset-y-0 rounded-full bg-orange" style={{ left: `${left}%`, width: `${Math.abs(v) * 50}%` }} />
        <span className="absolute left-1/2 top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-4" />
      </div>
      <span className="tabular w-12 shrink-0 text-right font-bold text-ink">{Math.round(v * 100)}%</span>
    </div>
  );
}

/** A tinted strip for something the learner should know about the connection right now. */
export function Notice({ tone, title, children, action }: { tone: "orange" | "red" | "blue"; title: string; children?: ReactNode; action?: ReactNode }) {
  const bg = tone === "red" ? "bg-red-soft" : tone === "orange" ? "bg-orange-soft" : "bg-blue-soft";
  const text = tone === "red" ? "text-red" : tone === "orange" ? "text-orange" : "text-blue";
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[0.9375rem] sm:px-5", bg)} role="status">
      <p className="min-w-0 flex-1 basis-64 leading-snug text-ink-2">
        <strong className={cn("font-bold", text)}>{title}</strong> {children}
      </p>
      {action}
    </div>
  );
}
