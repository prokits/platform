"use client";

import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { RoverGlyph, WorldScene, useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import type { World as SimWorld } from "@/lib/sim";
import { type Lag, type Reading, SCOPE_SECONDS } from "./model";

/**
 * The drawings for the filter scope: the rover and what it faces, seen from above, and under it the scope itself.
 * A reading is cyan and the filtered signal violet, in the picture, on the scope and in the readouts.
 */

const READING = "var(--cyan)";
const FILTERED = "var(--violet)";
const TRUE = "var(--ink)";

/** Half the rover's body, m: the sensor is on its front edge. */
export const BODY = 0.09;
/** The box that slides in: its side, and where it waits off to one side, m. */
export const BOX_SIDE = 0.16;
const BOX_PARKED = 0.2;
/** How fast the box slides, m/s. */
const BOX_SPEED = 0.55;
const WALL_THICK = 0.06;

/**
 * Where the box's centre is across the beam, m. `inFront` says which side of a jump we are on, `since` how long
 * ago the last jump was and `until` how long until the next. The box's edge crosses the middle of the beam at
 * the moment the distance jumps, so the picture and the readings agree: it sets off a little before each jump.
 */
export function boxOffset(inFront: boolean, since: number, until: number): number {
  // The edge is on the beam's centre line when the box's centre is half a side away from it.
  const edge = BOX_SIDE / 2;
  if (inFront) return Math.max(0, edge - since * BOX_SPEED, edge - until * BOX_SPEED);
  return Math.min(BOX_PARKED, edge + since * BOX_SPEED, edge + until * BOX_SPEED);
}

export type SceneProps = {
  /** Where the rover's centre is along the table, m. Its sensor looks along +x. */
  roverX: number;
  /** The wall's face, m along the table. */
  wallX: number;
  /** The box's near face along the table and its centre across it, m; null for no box. */
  box: { faceX: number; y: number } | null;
  /** Where the latest reading says the nearest thing is, m along the table; null before the first. */
  reading: number | null;
  /** Where the filtered signal says it is; null when no filter is on show. */
  filtered: number | null;
  /** The tape printed on the table: where its zero is, m along the table, and which way its numbers run. */
  ruler: { zero: number; length: number; direction: 1 | -1 };
};

/** The table from above: the rover, the wall it faces, the box, and where the sensor and the filter say the wall is. */
export function Scene({ roverX, wallX, box, reading, filtered, ruler }: SceneProps) {
  const w = useWorld();
  const [vx0, vx1] = w.view.x;
  const [vy0, vy1] = w.view.y;
  const margin = 9 / w.scale;
  const world = useMemo<SimWorld>(() => {
    const bounds = { minX: vx0 + margin, maxX: vx1 - margin, minY: vy0 + margin, maxY: vy1 - margin };
    const tall = Math.max(0.1, bounds.maxY - bounds.minY - 0.1);
    const obstacles: SimWorld["obstacles"] = [{ kind: "rect", x: wallX + WALL_THICK / 2, y: 0, w: WALL_THICK, h: tall }];
    if (box) obstacles.push({ kind: "rect", x: box.faceX + BOX_SIDE / 2, y: box.y, w: BOX_SIDE, h: BOX_SIDE });
    return { bounds, obstacles, goals: [], start: { x: 0, y: 0, theta: 0 } };
  }, [vx0, vx1, vy0, vy1, margin, wallX, box]);

  const sensor = roverX + BODY;
  const y = w.y(0);
  const tick = Math.max(9, w.s(0.07));
  // The tape runs below the rover, numbered every half metre.
  const tapeY = w.y(-(BODY + 0.045));
  const marks = Math.round(ruler.length / 0.1);
  const fine = w.s(0.1) >= 7;
  const at = (i: number) => w.x(ruler.zero + ruler.direction * i * 0.1);
  const atWall = (i: number) => Math.abs(ruler.zero + ruler.direction * i * 0.1 - wallX) < 0.02;
  return (
    <>
      <WorldScene world={world} grid={false} />
      <g aria-hidden>
        <line x1={at(0)} x2={at(marks)} y1={tapeY} y2={tapeY} stroke="var(--ink-3)" strokeWidth={1.5} strokeLinecap="round" />
        {Array.from({ length: marks + 1 }, (_, i) => {
          const major = i % 5 === 0;
          if (!major && !fine) return null;
          return (
            <g key={i}>
              <line x1={at(i)} x2={at(i)} y1={tapeY} y2={tapeY + (major ? 7 : 4)} stroke="var(--ink-3)" strokeWidth={major ? 1.5 : 1} strokeLinecap="round" />
              {major && (
                // The mark at the wall is under the wall, so its number ends short of it.
                <text x={at(i) - (atWall(i) ? 4 : 0)} y={tapeY + 16} textAnchor={atWall(i) ? "end" : "middle"} className="tabular fill-ink-3 text-2xs font-semibold">
                  {(i / 10).toFixed(1)}
                  {i === marks ? " m" : ""}
                </text>
              )}
            </g>
          );
        })}
      </g>
      {reading !== null && (
        <g>
          <line x1={w.x(sensor)} x2={w.x(reading)} y1={y} y2={y} stroke={READING} strokeWidth={Math.max(3, w.s(0.022))} strokeLinecap="round" opacity={0.3} />
          <circle cx={w.x(reading)} cy={y} r={Math.max(3.5, w.s(0.02))} fill={READING} />
        </g>
      )}
      {filtered !== null && <line x1={w.x(filtered)} x2={w.x(filtered)} y1={y - tick} y2={y + tick} stroke={FILTERED} strokeWidth={3} strokeLinecap="round" />}
      <RoverGlyph pose={{ x: roverX, y: 0, theta: 0 }} />
    </>
  );
}

/** A label with a mark in the colour of the thing it names. */
export function Key({ colour, shape = "dot", children }: { colour: "reading" | "filtered" | "true"; shape?: "dot" | "line"; children: ReactNode }) {
  const bg = colour === "reading" ? "bg-cyan" : colour === "filtered" ? "bg-violet" : "bg-ink";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cn("shrink-0 rounded-full", bg, shape === "dot" ? "size-2" : "h-[3px] w-3.5")} />
      {children}
    </span>
  );
}

export type Bars = {
  /** How many readings fell in each slice of the distance axis, lowest slice first. */
  counts: number[];
  /** The slices' boundaries, m: one more than there are counts. */
  edges: number[];
  peak: number;
  /** Mean and spread of the readings counted, m. Null with too few to say. */
  mean: number | null;
  spread: number | null;
};

export type ScopeChartProps = {
  readings: Reading[];
  /** One filtered value per reading, or null to draw the readings alone. */
  filtered: number[] | null;
  /** The time at the scope's leading edge, s. */
  now: number;
  /** The real distance at a time, m, or null to leave it off the scope. */
  truth: ((t: number) => number) | null;
  axis: { y: [number, number]; step: number; decimals: number };
  lag: Lag | null;
  /** The bar chart beside the scope; null for none. `hidden` keeps the bars back while a prediction is open. */
  bars: (Bars & { hidden: boolean }) | null;
  /** Fill the scope a screenful at a time and do not scroll it: for people who asked for less motion. */
  paged: boolean;
  /** The names in the key, in the order reading, true distance, filtered. Null leaves one out. */
  names: { reading: string; truth: string | null; filtered: string | null };
  /** Thresholds drawn across the scope, m: one, or a lower and an upper with the stretch between them shaded. */
  thresholds?: number[];
  /** A lane under the scope on the same time axis: a warning light's history, or the speed a controller asks for. */
  lane?: ScopeLane | null;
  label: string;
};

export type ScopeLane =
  /** What a light showed at each reading: red while on, green while off. */
  | { kind: "light"; marks: { t: number; on: boolean }[] }
  /** One value per reading, m/s, drawn between −`full` and +`full` with the rover's top speed marked. */
  | { kind: "command"; values: number[]; full: number; limit: number };

const COMMAND = "var(--orange)";

/**
 * The scope: readings as dots against time, the real distance as a thin line and the filtered signal as a heavier
 * one, scrolling. With `bars`, a bar chart shares its distance axis: each dot lands in the bar level with it.
 * Fills its parent, which must be positioned.
 */
export function ScopeChart({ readings, filtered, now, truth, axis, lag, bars, paged, names, thresholds = [], lane = null, label }: ScopeChartProps) {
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

  const left = 50;
  let content: ReactNode = null;
  let barsLeft = 0;
  if (size && size.width > 0 && size.height > 0) {
    const narrow = size.width < 480;
    const barsWide = bars ? Math.round(Math.min(230, Math.max(84, size.width * 0.27))) : 0;
    const right = size.width - 14 - (bars ? barsWide + 14 : 0);
    barsLeft = right + 14;
    // Three names in the key take two lines on a phone.
    const top = narrow && names.filtered ? 54 : 34;
    // A lane sits between the scope and the time axis, so the seconds are read once for both.
    const laneBottom = size.height - 40;
    const laneTall = !lane ? 0 : lane.kind === "light" ? 20 : Math.round(Math.min(118, Math.max(62, size.height * 0.26)));
    const laneTop = laneBottom - laneTall;
    const bottom = lane ? laneTop - (lane.kind === "light" ? 12 : 22) : laneBottom;
    const [y0, y1] = axis.y;
    // The scope fills from the left, then scrolls with the newest reading at its right edge.
    const start = paged ? Math.floor(now / SCOPE_SECONDS) * SCOPE_SECONDS : Math.max(0, now - SCOPE_SECONDS);
    const sx = (t: number) => left + ((t - start) / SCOPE_SECONDS) * Math.max(10, right - left);
    const sy = (v: number) => bottom - ((v - y0) / (y1 - y0)) * Math.max(10, bottom - top);
    const px = (n: number) => n.toFixed(1);

    const yTicks: number[] = [];
    for (let k = Math.ceil(y0 / axis.step - 1e-6); k * axis.step <= y1 + axis.step * 1e-6; k++) yTicks.push(k * axis.step);
    const xTicks: number[] = [];
    for (let s = Math.ceil(start - 1e-6); s <= start + SCOPE_SECONDS + 1e-6; s++) xTicks.push(s);

    // The real distance, sampled finely enough that a jump stays upright.
    let truthPath = "";
    if (truth) {
      const until = Math.min(now, start + SCOPE_SECONDS);
      const dt = 0.02;
      for (let t = start; t < until + dt; t += dt) {
        const at = Math.min(t, until);
        truthPath += `${truthPath === "" ? "M" : "L"}${px(sx(at))} ${px(sy(truth(at)))}`;
      }
    }

    // Every reading as one path of zero-length strokes with round ends: hundreds of dots, one element.
    let dots = "";
    let line = "";
    const r = narrow ? 1.9 : 2.4;
    for (let i = 0; i < readings.length; i++) {
      const reading = readings[i];
      if (reading.t < start - 1e-9) continue;
      const x = px(sx(reading.t));
      dots += `M${x} ${px(sy(reading.raw))}h0`;
      if (filtered) line += `${line === "" ? "M" : "L"}${x} ${px(sy(filtered[i]))}`;
    }

    let lagMark: ReactNode = null;
    if (lag && lag.crossedAt !== null && lag.seconds !== null && lag.seconds > 1e-6 && lag.seenAt >= start) {
      const y = sy((lag.jump.from + lag.jump.to) / 2);
      const xa = sx(lag.seenAt);
      const xb = sx(lag.crossedAt);
      lagMark = (
        <g>
          <path d={`M${px(xa)} ${px(y - 5)}v10M${px(xb)} ${px(y - 5)}v10M${px(xa)} ${px(y)}H${px(xb)}`} fill="none" stroke={TRUE} strokeWidth={2} strokeLinecap="round" />
          <text
            x={xb + 7}
            y={y}
            dominantBaseline="central"
            fill="var(--ink)"
            stroke="var(--stage)"
            strokeWidth={4}
            strokeLinejoin="round"
            paintOrder="stroke"
            className="tabular pointer-events-none text-xs font-bold"
          >
            {lag.seconds.toFixed(2)} s behind
          </text>
        </g>
      );
    }

    let barChart: ReactNode = null;
    if (bars) {
      const full = Math.max(bars.peak, 12);
      // The longest bar stops short of the edge, which keeps the words "mean" and "spread" clear of it.
      const wide = barsWide * 0.64;
      const edge = barsLeft + barsWide - 5;
      const halo = { stroke: "var(--stage)", strokeWidth: 4, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
      barChart = (
        <g>
          {bars.mean !== null && bars.spread !== null && !bars.hidden && (
            <rect x={barsLeft} y={sy(Math.min(y1, bars.mean + bars.spread))} width={barsWide} height={Math.max(0, sy(Math.max(y0, bars.mean - bars.spread)) - sy(Math.min(y1, bars.mean + bars.spread)))} fill="var(--cyan-soft)" rx={3} />
          )}
          {!bars.hidden &&
            bars.counts.map((count, i) => {
              if (count === 0) return null;
              const yTop = sy(bars.edges[i + 1]);
              const tall = Math.max(1, sy(bars.edges[i]) - yTop - 1);
              return <rect key={i} x={barsLeft} y={yTop + 0.5} width={Math.max(2, (count / full) * wide)} height={tall} fill={READING} rx={Math.min(2, tall / 2)} />;
            })}
          {bars.mean !== null && !bars.hidden && (
            <g>
              <line x1={barsLeft} x2={barsLeft + barsWide} y1={sy(bars.mean)} y2={sy(bars.mean)} stroke={TRUE} strokeWidth={1.5} strokeLinecap="round" />
              <text x={edge} y={sy(bars.mean) + 11} textAnchor="end" dominantBaseline="central" fill="var(--ink)" {...halo} className="pointer-events-none text-2xs font-bold">
                mean
              </text>
              {bars.spread !== null && bars.spread > 0 && (
                <>
                  {/* A bracket one spread long, from the mean up. */}
                  <path d={`M${px(edge - 4)} ${px(sy(bars.mean + bars.spread))}h8M${px(edge)} ${px(sy(bars.mean + bars.spread))}V${px(sy(bars.mean))}`} fill="none" stroke={TRUE} strokeWidth={1.5} strokeLinecap="round" />
                  <text x={edge - 8} y={Math.min(sy(bars.mean) - 9, (sy(bars.mean) + sy(bars.mean + bars.spread)) / 2)} textAnchor="end" dominantBaseline="central" fill="var(--ink)" {...halo} className="pointer-events-none text-2xs font-bold">
                    spread
                  </text>
                </>
              )}
            </g>
          )}
          {bars.hidden && (
            <text x={barsLeft + barsWide / 2} y={(top + bottom) / 2} textAnchor="middle" dominantBaseline="central" className="fill-ink-3 text-3xl font-bold">
              ?
            </text>
          )}
          <path d={`M${barsLeft - 0.5} ${top}V${bottom + 0.5}H${barsLeft + barsWide}`} fill="none" stroke="var(--ink-3)" strokeWidth={1} />
          <text x={barsLeft + barsWide / 2} y={size.height - 7} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
            How often
          </text>
        </g>
      );
    }

    // Thresholds: a line each, named at its right end, and the stretch between two of them shaded.
    let thresholdMarks: ReactNode = null;
    if (thresholds.length > 0) {
      const sorted = [...thresholds].sort((a, b) => a - b);
      const halo = { stroke: "var(--stage)", strokeWidth: 4, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
      const two = sorted.length > 1 && sorted[sorted.length - 1] - sorted[0] > 1e-9;
      const low = sorted[0];
      const high = sorted[sorted.length - 1];
      thresholdMarks = (
        <g>
          {two && <rect x={left} width={Math.max(0, right - left)} y={sy(high)} height={Math.max(0, sy(low) - sy(high))} fill="var(--ink)" opacity={0.07} />}
          {(two ? [low, high] : [low]).map((v, i) => (
            <line key={i} x1={left} x2={right} y1={sy(v)} y2={sy(v)} stroke="var(--ink)" strokeWidth={2} />
          ))}
          {two ? (
            <>
              <text x={right - 6} y={sy(high) - 9} textAnchor="end" dominantBaseline="central" fill="var(--green)" {...halo} className="tabular pointer-events-none text-2xs font-bold">
                off above {high.toFixed(axis.decimals + 1).replace(/0$/, "")} m
              </text>
              <text x={right - 6} y={sy(low) + 10} textAnchor="end" dominantBaseline="central" fill="var(--red)" {...halo} className="tabular pointer-events-none text-2xs font-bold">
                on below {low.toFixed(axis.decimals + 1).replace(/0$/, "")} m
              </text>
            </>
          ) : null}
        </g>
      );
    }

    let laneMarks: ReactNode = null;
    let laneAxis: ReactNode = null;
    if (lane?.kind === "light") {
      // One bar for each stretch the light stayed the same.
      const runs: { from: number; to: number; on: boolean }[] = [];
      for (const mark of lane.marks) {
        const last = runs[runs.length - 1];
        if (last && last.on === mark.on) last.to = mark.t;
        else {
          if (last) last.to = mark.t;
          runs.push({ from: mark.t, to: mark.t, on: mark.on });
        }
      }
      if (runs.length > 0) runs[runs.length - 1].to = Math.max(runs[runs.length - 1].to, now);
      laneMarks = runs.map((run, i) => {
        const x0 = Math.max(left, sx(run.from));
        const x1 = Math.min(right, sx(run.to));
        return x1 > x0 ? <rect key={i} x={x0} y={laneTop} width={x1 - x0} height={laneTall} fill={run.on ? "var(--red)" : "var(--green)"} /> : null;
      });
      laneAxis = (
        <text x={left - 8} y={laneTop + laneTall / 2} textAnchor="end" dominantBaseline="central" className="fill-ink-3 text-2xs font-bold">
          Light
        </text>
      );
    } else if (lane?.kind === "command") {
      const cy = (v: number) => laneTop + laneTall / 2 - (Math.min(1, Math.max(-1, v / lane.full)) * laneTall) / 2;
      let path = "";
      for (let i = 0; i < readings.length; i++) {
        if (readings[i].t < start - 1e-9) continue;
        // A command holds until the next reading: steps, not a slope.
        const x = px(sx(readings[i].t));
        path += path === "" ? `M${x} ${px(cy(lane.values[i]))}` : `H${x}V${px(cy(lane.values[i]))}`;
      }
      if (path) path += `H${px(Math.min(right, sx(now)))}`;
      laneMarks = (
        <>
          <rect x={left} width={Math.max(0, right - left)} y={cy(lane.limit)} height={Math.max(0, cy(-lane.limit) - cy(lane.limit))} fill="var(--orange)" opacity={0.08} />
          <line x1={left} x2={right} y1={cy(0)} y2={cy(0)} stroke="var(--ink-3)" strokeWidth={1} />
          {path && <path d={path} fill="none" stroke={COMMAND} strokeWidth={2} strokeLinejoin="round" />}
        </>
      );
      laneAxis = (
        <>
          {[lane.limit, 0, -lane.limit].map((v) => (
            <text key={v} x={left - 8} y={cy(v)} textAnchor="end" dominantBaseline="middle" className="tabular fill-ink-3 text-2xs font-medium">
              {v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0"}
            </text>
          ))}
          <text x={left + 4} y={laneTop - 9} dominantBaseline="central" className="fill-ink-2 text-xs font-semibold">
            Speed a controller would ask for (m/s)
          </text>
          <path d={`M${left + 0.5} ${laneTop}V${laneBottom}`} fill="none" stroke="var(--ink-3)" strokeWidth={1} />
        </>
      );
    }

    content = (
      <svg width={size.width} height={size.height} className="absolute inset-0 block select-none" role="img" aria-label={label}>
        <defs>
          <clipPath id={`scope-${id}`}>
            <rect x={left} y={top - 6} width={Math.max(0, right - left + 4)} height={bottom - top + 12} />
          </clipPath>
          <clipPath id={`lane-${id}`}>
            <rect x={left} y={laneTop - 1} width={Math.max(0, right - left)} height={laneTall + 2} rx={lane?.kind === "light" ? 5 : 0} />
          </clipPath>
        </defs>
        {yTicks.map((v) => (
          <g key={`y${v.toFixed(4)}`}>
            <line x1={left} x2={right} y1={Math.round(sy(v)) + 0.5} y2={Math.round(sy(v)) + 0.5} stroke="var(--grid)" />
            <text x={left - 8} y={sy(v)} textAnchor="end" dominantBaseline="middle" className="tabular fill-ink-3 text-2xs font-medium">
              {v.toFixed(axis.decimals)}
            </text>
          </g>
        ))}
        {xTicks.map((s) => {
          const x = sx(s);
          if (x < left - 0.5 || x > right + 0.5) return null;
          return (
            <g key={`x${s}`}>
              <line y1={top} y2={bottom} x1={x} x2={x} stroke="var(--grid)" />
              {/* A label about to slide off either end is dropped before it is cut in half. */}
              {x > left + 6 && x < right - 6 && (
                <text x={x} y={laneBottom + 14} textAnchor="middle" className="tabular fill-ink-3 text-2xs font-medium">
                  {s}
                </text>
              )}
            </g>
          );
        })}
        <path d={`M${left + 0.5} ${top}V${bottom + 0.5}H${right}`} fill="none" stroke="var(--ink-3)" strokeWidth={1} />
        <text x={(left + right) / 2} y={size.height - 7} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
          Time (s)
        </text>
        <text transform={`translate(13 ${(top + bottom) / 2}) rotate(-90)`} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
          Distance (m)
        </text>
        {lane && (
          <>
            {laneAxis}
            <g clipPath={`url(#lane-${id})`}>{laneMarks}</g>
          </>
        )}
        <g clipPath={`url(#scope-${id})`}>
          {thresholdMarks}
          {truthPath && <path d={truthPath} fill="none" stroke={TRUE} strokeWidth={1.5} strokeLinejoin="round" opacity={0.7} />}
          {line && <path d={line} fill="none" stroke={FILTERED} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
          {dots && <path d={dots} fill="none" stroke={READING} strokeWidth={r * 2} strokeLinecap="round" />}
          {lagMark}
        </g>
        {barChart}
      </svg>
    );
  }

  return (
    <div className="absolute inset-0">
      <div ref={ref} className="absolute inset-0">
        {content}
      </div>
      <div className="pointer-events-none absolute top-2 right-3 flex flex-wrap gap-x-3.5 gap-y-0.5 text-xs font-semibold text-ink-2" style={{ left: left + 2 }}>
        <Key colour="reading">{names.reading}</Key>
        {names.truth && (
          <Key colour="true" shape="line">
            {names.truth}
          </Key>
        )}
        {names.filtered && (
          <Key colour="filtered" shape="line">
            {names.filtered}
          </Key>
        )}
        {/* One threshold runs through the thick of the dots, so it is named up here. Two are named on the scope, clear of them. */}
        {thresholds.length === 1 && (
          <Key colour="true" shape="line">
            Light on below {thresholds[0].toFixed(axis.decimals)} m
          </Key>
        )}
      </div>
    </div>
  );
}
