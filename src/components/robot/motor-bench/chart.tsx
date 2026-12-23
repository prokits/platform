"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";

/** Where things go inside a chart: value to pixel for each axis, and the plotting area. */
export type ChartBox = {
  x: (value: number) => number;
  y: (value: number) => number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Put `clipPath={clip}` on anything that must not spill out of the plotting area. */
  clip: string;
};

export type ChartKey = { label: string; colour: string; dashed?: boolean; faint?: boolean };

export type ChartProps = {
  x: [number, number];
  y: [number, number];
  /** Distance between gridlines on each axis, in the axis's own units. */
  xStep: number;
  yStep: number;
  xLabel: string;
  yLabel: string;
  /** Decimal places on the tick labels. */
  xDecimals?: number;
  yDecimals?: number;
  /** The key to the lines, top left of the plotting area. */
  keys?: ChartKey[];
  /** Describe the chart for people who cannot see it. */
  label: string;
  children: (box: ChartBox) => ReactNode;
};

/**
 * Axes, gridlines and a key in the same look as the stage kit's <Plot>, with the drawing left to the caller:
 * the bench needs a marker on a curve, a ghost of the last run and a dot on a line, which <Plot> has no place for.
 * Fills its parent, which must be positioned.
 */
export function Chart({ x, y, xStep, yStep, xLabel, yLabel, xDecimals = 1, yDecimals = 1, keys = [], label, children }: ChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const id = useId().replace(/:/g, "");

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
  const left = 50;
  if (size && size.width > 0 && size.height > 0) {
    const right = size.width - 14;
    const top = keys.length ? 34 : 14;
    const bottom = size.height - 40;
    const [x0, x1] = x;
    const [y0, y1] = y;
    const sx = (value: number) => left + ((value - x0) / (x1 - x0)) * Math.max(10, right - left);
    const sy = (value: number) => bottom - ((value - y0) / (y1 - y0)) * Math.max(10, bottom - top);
    const ticks = (from: number, to: number, step: number): number[] => {
      const out: number[] = [];
      for (let k = Math.ceil(from / step - 1e-9); k * step <= to + step * 1e-6; k++) out.push(k * step);
      return out;
    };
    // Leave out every other label when they would run into each other.
    const xt = ticks(x0, x1, xStep);
    const skip = (right - left) / Math.max(1, xt.length - 1) < 34 ? 2 : 1;
    const box: ChartBox = { x: sx, y: sy, left, right, top, bottom, clip: `url(#chart-${id})` };
    content = (
      <svg width={size.width} height={size.height} className="absolute inset-0 block select-none" role="img" aria-label={label}>
        <defs>
          <clipPath id={`chart-${id}`}>
            <rect x={left} y={top - 8} width={right - left + 8} height={bottom - top + 8} />
          </clipPath>
        </defs>
        {ticks(y0, y1, yStep).map((v) => (
          <g key={`y${v}`}>
            <line x1={left} x2={right} y1={Math.round(sy(v)) + 0.5} y2={Math.round(sy(v)) + 0.5} stroke={Math.abs(v) < 1e-9 ? "var(--grid-strong)" : "var(--grid)"} />
            <text x={left - 8} y={sy(v)} textAnchor="end" dominantBaseline="middle" className="tabular fill-ink-3 text-2xs font-medium">
              {v.toFixed(yDecimals)}
            </text>
          </g>
        ))}
        {xt.map((v, k) => (
          <g key={`x${k}`}>
            <line y1={top} y2={bottom} x1={Math.round(sx(v)) + 0.5} x2={Math.round(sx(v)) + 0.5} stroke="var(--grid)" />
            {Math.round(v / xStep) % skip === 0 && (
              <text x={sx(v)} y={bottom + 14} textAnchor="middle" className="tabular fill-ink-3 text-2xs font-medium">
                {v.toFixed(xDecimals)}
              </text>
            )}
          </g>
        ))}
        <path d={`M${left + 0.5} ${top}V${bottom + 0.5}H${right}`} fill="none" stroke="var(--ink-3)" strokeWidth={1} />
        <text x={(left + right) / 2} y={size.height - 7} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
          {xLabel}
        </text>
        <text transform={`translate(13 ${(top + bottom) / 2}) rotate(-90)`} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
          {yLabel}
        </text>
        {children(box)}
      </svg>
    );
  }

  return (
    <div className="absolute inset-0">
      <div ref={ref} className="absolute inset-0">
        {content}
      </div>
      {keys.length > 0 && (
        <div className="pointer-events-none absolute top-2 flex flex-wrap gap-x-3.5 gap-y-0.5 text-xs font-semibold text-ink-2" style={{ left: left + 2 }}>
          {keys.map((key) => (
            <span key={key.label} className="inline-flex items-center gap-1.5">
              <svg width={18} height={4} aria-hidden>
                <line x1={2} x2={16} y1={2} y2={2} stroke={key.colour} strokeWidth={3} strokeLinecap="round" strokeDasharray={key.dashed ? "4 5" : undefined} opacity={key.faint ? 0.4 : 1} />
              </svg>
              {key.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Text inside a chart, cut out of the backdrop with a halo in its colour. */
export function ChartText({ x, y, anchor = "start", colour = "var(--ink-2)", children }: { x: number; y: number; anchor?: "start" | "middle" | "end"; colour?: string; children: ReactNode }) {
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fill={colour} stroke="var(--sunken)" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke" className="tabular pointer-events-none text-xs font-bold">
      {children}
    </text>
  );
}
