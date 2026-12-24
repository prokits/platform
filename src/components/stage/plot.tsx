"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export type PlotTone = "ink" | "ink-3" | "red" | "green" | "blue" | "violet" | "cyan" | "orange";
export type PlotPoint = { t: number; y: number };

export type PlotSeries = {
  id: string;
  /** Shown in the legend. Omit to leave this series out of the legend. */
  label?: ReactNode;
  tone?: PlotTone;
  points: PlotPoint[];
  dashed?: boolean;
  width?: number;
  /** Draw as a staircase: right for commands and anything sampled and held. */
  stepped?: boolean;
};

export type PlotLine = { y: number; label?: string; tone?: PlotTone; dashed?: boolean };
export type PlotBand = { from: number; to: number; tone?: PlotTone };
/** The space between a curve and a level, filled: an error over time, as the area between a signal and its setpoint. */
export type PlotArea = { id: string; points: PlotPoint[]; to: number; tone?: PlotTone };

export type PlotProps = {
  series: PlotSeries[];
  /** A fixed range [min, max], or { window } to show the most recent `window` units of x and scroll. */
  x?: [number, number] | { window: number };
  /** A fixed range [min, max], or "auto" to fit the data. */
  y?: [number, number] | "auto";
  xLabel?: string;
  yLabel?: string;
  /** Horizontal reference lines, such as a setpoint. */
  lines?: PlotLine[];
  /** Shaded horizontal bands, such as a tolerance. */
  bands?: PlotBand[];
  /** Filled areas between a curve and a level, drawn under the lines. */
  areas?: PlotArea[];
  /** A vertical marker at this x. */
  cursor?: number;
  /** Height in pixels. Omit inside a <Stage> to fill the viewport. */
  height?: number;
  legend?: boolean;
  className?: string;
  /** Describe the chart for people who cannot see it. */
  label?: string;
};

const tv = (tone: PlotTone = "ink") => `var(--${tone})`;

function niceStep(span: number, target: number): number {
  if (!(span > 0)) return 1;
  const raw = span / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * pow;
}

function ticks(min: number, max: number, target: number): number[] {
  const step = niceStep(max - min, target);
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : v);
  return out;
}

function tickLabel(v: number, step: number): string {
  const decimals = Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)));
  return v.toFixed(decimals);
}

/** A line chart for live or recorded signals. Time (or any x) runs left to right. */
export function Plot({ series, x, y = "auto", xLabel, yLabel, lines = [], bands = [], areas = [], cursor, height, legend = true, className, label }: PlotProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const clipId = useId().replace(/:/g, "");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height: h } = entry.contentRect;
      setSize((prev) => (prev && prev.width === width && prev.height === h ? prev : { width, height: h }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  let content: ReactNode = null;
  if (size && size.width > 0 && size.height > 0) {
    const m = { left: yLabel ? 54 : 42, right: 14, top: 14, bottom: xLabel ? 40 : 26 };
    const pw = Math.max(10, size.width - m.left - m.right);
    const ph = Math.max(10, size.height - m.top - m.bottom);

    let tMin = Infinity;
    let tMax = -Infinity;
    for (const s of series) {
      if (s.points.length) {
        tMin = Math.min(tMin, s.points[0].t);
        tMax = Math.max(tMax, s.points[s.points.length - 1].t);
      }
    }
    if (!Number.isFinite(tMin)) {
      tMin = 0;
      tMax = 1;
    }
    let x0: number;
    let x1: number;
    if (Array.isArray(x)) {
      [x0, x1] = x;
    } else if (x) {
      x1 = Math.max(tMax, x.window);
      x0 = x1 - x.window;
    } else {
      x0 = tMin;
      x1 = tMax > tMin ? tMax : tMin + 1;
    }

    let y0: number;
    let y1: number;
    if (Array.isArray(y)) {
      [y0, y1] = y;
    } else {
      y0 = Infinity;
      y1 = -Infinity;
      for (const s of series) {
        for (const p of s.points) {
          if (p.t < x0 || p.t > x1) continue;
          if (p.y < y0) y0 = p.y;
          if (p.y > y1) y1 = p.y;
        }
      }
      for (const l of lines) {
        y0 = Math.min(y0, l.y);
        y1 = Math.max(y1, l.y);
      }
      if (!Number.isFinite(y0)) {
        y0 = 0;
        y1 = 1;
      }
      const pad = (y1 - y0 || Math.abs(y1) || 1) * 0.12;
      y0 -= pad;
      y1 += pad;
    }

    const sx = (t: number) => m.left + ((t - x0) / (x1 - x0)) * pw;
    const sy = (v: number) => m.top + (1 - (v - y0) / (y1 - y0)) * ph;
    const xt = ticks(x0, x1, Math.max(2, Math.floor(pw / 80)));
    const yt = ticks(y0, y1, Math.max(2, Math.floor(ph / 40)));
    const xStep = niceStep(x1 - x0, Math.max(2, Math.floor(pw / 80)));
    const yStep = niceStep(y1 - y0, Math.max(2, Math.floor(ph / 40)));

    const pathFor = (s: PlotSeries): string => {
      let d = "";
      let started = false;
      let prevY = 0;
      for (const p of s.points) {
        if (p.t < x0 - (x1 - x0) * 0.02) continue;
        if (p.t > x1 + (x1 - x0) * 0.02) break;
        const px = sx(p.t).toFixed(1);
        const py = sy(p.y);
        if (!started) {
          d += `M${px} ${py.toFixed(1)}`;
          started = true;
        } else if (s.stepped) {
          d += `H${px}V${py.toFixed(1)}`;
        } else {
          d += `L${px} ${py.toFixed(1)}`;
        }
        prevY = py;
      }
      void prevY;
      return d;
    };

    content = (
      <svg width={size.width} height={size.height} className="absolute inset-0 block select-none" role={label ? "img" : undefined} aria-label={label}>
        <defs>
          <clipPath id={`clip-${clipId}`}>
            <rect x={m.left} y={m.top} width={pw} height={ph} />
          </clipPath>
        </defs>
        {bands.map((b, i) => (
          <rect key={i} x={m.left} y={sy(Math.max(b.from, b.to))} width={pw} height={Math.abs(sy(b.from) - sy(b.to))} fill={`var(--${b.tone ?? "green"}-soft)`} clipPath={`url(#clip-${clipId})`} />
        ))}
        {yt.map((v) => (
          <g key={`y${v}`}>
            <line x1={m.left} x2={m.left + pw} y1={Math.round(sy(v)) + 0.5} y2={Math.round(sy(v)) + 0.5} stroke={v === 0 ? "var(--grid-strong)" : "var(--grid)"} />
            <text x={m.left - 8} y={sy(v)} textAnchor="end" dominantBaseline="middle" className="tabular fill-ink-3 text-2xs font-medium">
              {tickLabel(v, yStep)}
            </text>
          </g>
        ))}
        {xt.map((v) => (
          <g key={`x${v}`}>
            <line y1={m.top} y2={m.top + ph} x1={Math.round(sx(v)) + 0.5} x2={Math.round(sx(v)) + 0.5} stroke="var(--grid)" />
            <text x={sx(v)} y={m.top + ph + 14} textAnchor="middle" className="tabular fill-ink-3 text-2xs font-medium">
              {tickLabel(v, xStep)}
            </text>
          </g>
        ))}
        <path d={`M${m.left + 0.5} ${m.top}V${m.top + ph + 0.5}H${m.left + pw}`} fill="none" stroke="var(--ink-3)" strokeWidth={1} />
        {xLabel && (
          <text x={m.left + pw / 2} y={size.height - 6} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
            {xLabel}
          </text>
        )}
        {yLabel && (
          <text transform={`translate(13 ${m.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
            {yLabel}
          </text>
        )}
        <g clipPath={`url(#clip-${clipId})`}>
          {areas.map((a) => {
            const inside = a.points.filter((p) => p.t >= x0 - (x1 - x0) * 0.02 && p.t <= x1 + (x1 - x0) * 0.02);
            if (inside.length < 2) return null;
            const level = sy(a.to).toFixed(1);
            const edge = inside.map((p) => `L${sx(p.t).toFixed(1)} ${sy(p.y).toFixed(1)}`).join("");
            return <path key={a.id} data-plot-area={a.id} d={`M${sx(inside[0].t).toFixed(1)} ${level}${edge}L${sx(inside[inside.length - 1].t).toFixed(1)} ${level}Z`} fill={tv(a.tone ?? "violet")} opacity={0.2} />;
          })}
          {lines.map((l, i) => (
            <g key={i}>
              <line x1={m.left} x2={m.left + pw} y1={sy(l.y)} y2={sy(l.y)} stroke={tv(l.tone ?? "ink-3")} strokeWidth={1.5} strokeDasharray={l.dashed === false ? undefined : "6 4"} />
              {l.label && (
                <text x={m.left + pw - 6} y={sy(l.y) - 6} textAnchor="end" fill={tv(l.tone ?? "ink-3")} stroke="var(--sunken)" strokeWidth={3} paintOrder="stroke" className="text-2xs font-semibold">
                  {l.label}
                </text>
              )}
            </g>
          ))}
          {series.map((s) => (
            <path key={s.id} d={pathFor(s)} fill="none" stroke={tv(s.tone)} strokeWidth={s.width ?? 2} strokeDasharray={s.dashed ? "5 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {cursor !== undefined && <line x1={sx(cursor)} x2={sx(cursor)} y1={m.top} y2={m.top + ph} stroke="var(--ink)" strokeWidth={1} />}
        </g>
      </svg>
    );
  }

  const named = series.filter((s) => s.label !== undefined);

  return (
    <div className={cn(height === undefined ? "absolute inset-0" : "relative w-full", className)} style={height === undefined ? undefined : { height }}>
      <div ref={ref} className="absolute inset-0">
        {content}
      </div>
      {legend && named.length > 0 && (
        <div
          className="pointer-events-none absolute top-2.5 flex flex-wrap gap-x-3 gap-y-1 rounded-sm bg-sunken px-1.5 py-0.5 text-xs font-medium text-ink-2"
          style={{ left: (yLabel ? 54 : 42) + 8 }}
        >
          {named.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 rounded-full" style={{ background: tv(s.tone) }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** A growing list of (t, y) samples with a length cap, for feeding a live <Plot>. */
export class SeriesBuffer {
  points: PlotPoint[] = [];
  constructor(private limit = 900) {}
  push(t: number, y: number): void {
    this.points.push({ t, y });
    if (this.points.length > this.limit) this.points.splice(0, this.points.length - this.limit);
  }
  clear(): void {
    this.points = [];
  }
}
