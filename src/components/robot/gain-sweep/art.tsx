"use client";

import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Path, RoverGlyph, Trail, WorldScene, useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import { clamp } from "@/lib/math/vec";
import { DEFAULT_ROVER, PAYLOAD, type Pose, type World as SimWorld } from "@/lib/sim";
import { type GainName, HEADING, LIFT, PARK, type Plant, type Sample, slopeAt } from "./model";

/**
 * GainSweep's drawings. The signal being controlled is the accent blue, the setpoint is ink, earlier runs are
 * grey, the target is green, and everything the controller commands is orange.
 */

const SIGNAL = "var(--accent)";
const EFFORT = "var(--orange)";
const TARGET = "var(--green)";
const BODY = DEFAULT_ROVER.bodyRadius;

/* -------------------------------------------------------------------------- */
/*  The two rover pictures                                                    */
/* -------------------------------------------------------------------------- */

/** The rover in front of the wall it parks at, with its beam. */
export function ParkScene({ world, pose, payload }: { world: SimWorld; pose: Pose; payload: boolean }) {
  const w = useWorld();
  const front = pose.x + BODY;
  return (
    <>
      <WorldScene world={world} />
      {/* Where the rover's front should stop, painted across the floor: it shows whether the rover is short or past. */}
      <rect x={w.x(PARK.wallX - PARK.hold) - Math.max(2, w.s(0.008))} y={w.y(0.2)} width={Math.max(4, w.s(0.016))} height={w.y(-0.2) - w.y(0.2)} rx={2} fill="var(--yellow)" />
      <line x1={w.x(front)} y1={w.y(0)} x2={w.x(PARK.wallX)} y2={w.y(0)} stroke="var(--cyan)" strokeWidth={2.5} strokeLinecap="round" opacity={0.85} />
      <circle cx={w.x(PARK.wallX)} cy={w.y(0)} r={4} fill="var(--cyan)" />
      <RoverGlyph pose={pose} params={payload ? { ...DEFAULT_ROVER, ...PAYLOAD } : DEFAULT_ROVER} />
    </>
  );
}

/** The rover on its way to the doorway, with the path it has taken and the paths of earlier runs. */
export function HeadingScene({ world, pose, path, earlier }: { world: SimWorld; pose: Pose; path: Pose[]; earlier: Pose[][] }) {
  const w = useWorld();
  return (
    <>
      <WorldScene world={world} />
      {/* The line it was asked to hold, printed on the floor like a lane marking. */}
      <line x1={w.x(HEADING.startX)} y1={w.y(0)} x2={w.x(w.view.x[1])} y2={w.y(0)} stroke="var(--ink)" strokeWidth={Math.max(2, w.s(0.012))} opacity={0.1} strokeLinecap="round" />
      {earlier.map((points, k) => (
        <Path key={k} points={points} tone="ink-3" width={1.5} opacity={0.4} />
      ))}
      <Trail points={path} tone="accent" width={2.5} />
      <RoverGlyph pose={pose} />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  The plot                                                                  */
/* -------------------------------------------------------------------------- */

/** Round steps for an axis: about five of them across the range. */
function ticks([lo, hi]: [number, number], about = 5): number[] {
  const rough = (hi - lo) / about;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

const trim = (value: number): string => String(Math.round(value * 100) / 100);

/**
 * The package lift, drawn up the plot's left edge with the plot's own height scale, so the platform is always level
 * with the curve. It is the lift of the code lab (`codelab/lift.tsx`) in a narrower frame: the same white board,
 * yellow gearbox, blue spool and tray, dark shelves and package, and the same mark, which turns green when reached.
 */
function LiftColumn({ height, payload, extra, x, width, sy, mark, reached, bottom }: {
  height: number;
  payload: boolean;
  extra: boolean;
  x: number;
  width: number;
  sy: (cm: number) => number;
  mark: number;
  reached: boolean;
  bottom: number;
}) {
  const small = width < 64;
  const boardTop = 6;
  const r = small ? 10.5 : 13;
  const cx = x + width * 0.66;
  const cy = boardTop + r + 5;
  // The cord winds onto the drum inside the flange, 2 cm from the shaft on a flange of 2.6 cm.
  const cord = cx + r * 0.77;
  const face = sy(height);
  const hook = face - (small ? 9 : 11);
  const tray = { x: x + (small ? 11 : 13), to: cord + (small ? 6 : 8) };
  const box = { x: tray.x + 2, width: small ? 18 : 23, height: small ? 15 : 19 };
  const floor = sy(0) + 5;
  const goal = reached ? "var(--green)" : "var(--yellow)";
  const turn = `rotate(${((-(height / LIFT.cmPerRad) * 180) / Math.PI).toFixed(1)} ${cx.toFixed(1)} ${(cy - 1.5).toFixed(1)})`;
  return (
    <g aria-hidden data-lift-column={height.toFixed(1)}>
      {/* the board everything is mounted on */}
      <rect x={x} y={boardTop + 4} width={width} height={bottom - boardTop} rx={8} fill="var(--mat-edge)" />
      <rect x={x} y={boardTop} width={width} height={bottom - boardTop} rx={8} fill="var(--mat)" />
      {/* the height to reach: a shelf at the left, and a line across to the plot */}
      <line x1={tray.x} x2={x + width - 2} y1={sy(mark)} y2={sy(mark)} stroke={goal} strokeWidth={2.5} strokeDasharray="5 4" strokeLinecap="round" />
      <rect x={x + 2} y={sy(mark) + 3} width={tray.x - x - 4} height={5} rx={2} fill="var(--scene-shadow)" />
      <rect x={x + 2} y={sy(mark)} width={tray.x - x - 4} height={5} rx={2} fill="var(--wall)" />
      {/* the floor the platform starts on */}
      <rect x={tray.x - 4} y={floor + 3} width={tray.to - tray.x + 8} height={5} rx={2} fill="var(--scene-shadow)" />
      <rect x={tray.x - 4} y={floor} width={tray.to - tray.x + 8} height={5} rx={2} fill="var(--wall)" />
      {/* the motor in its dark can, and the gearbox */}
      <rect x={x + 5} y={cy - 2} width={width * 0.3} height={10} rx={3.5} fill="var(--scene-shadow)" />
      <rect x={x + 5} y={cy - 5} width={width * 0.3} height={10} rx={3.5} fill="var(--wall)" />
      <rect x={x + width * 0.24} y={cy - 3} width={cx - x - width * 0.24} height={12} rx={3} fill="var(--scene-shadow)" />
      <rect x={x + width * 0.24} y={cy - 6} width={cx - x - width * 0.24} height={12} rx={3} fill="var(--crate-edge)" />
      <rect x={x + width * 0.24} y={cy - 6} width={cx - x - width * 0.24} height={10} rx={3} fill="var(--crate)" />
      {/* the cord, the hook and the tray it carries */}
      <line x1={cord} x2={cord} y1={cy} y2={face} stroke="var(--wall)" strokeWidth={2} />
      <circle cx={cord} cy={hook} r={2.75} fill="var(--mat)" stroke="var(--wall)" strokeWidth={2} />
      <rect x={tray.x} y={face + 4} width={tray.to - tray.x} height={5} rx={2} fill="var(--scene-shadow)" />
      {payload && (
        <g>
          <rect x={box.x} y={face - box.height} width={box.width} height={box.height} rx={2.5} fill="var(--crate-edge)" />
          <rect x={box.x} y={face - box.height} width={box.width} height={box.height - 3} rx={2.5} fill="var(--crate)" />
          <rect x={box.x + box.width * 0.4} y={face - box.height} width={box.width * 0.2} height={box.height - 3} fill="var(--crate-tape)" opacity={0.85} />
        </g>
      )}
      {/* the weight added part way through a run: on top of the package, or on the tray */}
      {extra && <rect x={box.x + box.width / 2 - 6} y={face - (payload ? box.height : 0) - 9} width={12} height={9} rx={2} fill="var(--ink-3)" />}
      <rect x={tray.x} y={face} width={tray.to - tray.x} height={5} rx={2} fill="var(--accent-edge)" />
      <rect x={tray.x} y={face} width={tray.to - tray.x} height={3} rx={1.5} fill="var(--accent)" />
      {/* the spool, turning as it winds: one radian for each 2 cm */}
      <circle cx={cx} cy={cy + 3} r={r} fill="var(--scene-shadow)" />
      <circle cx={cx} cy={cy} r={r} fill="var(--accent-edge)" />
      <circle cx={cx} cy={cy - 1.5} r={r - 1.5} fill="var(--accent)" />
      <g transform={turn}>
        {[0, 1, 2, 3].map((k) => {
          const a = (k * Math.PI) / 2 + 0.5;
          return <circle key={k} cx={cx + Math.cos(a) * r * 0.52} cy={cy - 1.5 + Math.sin(a) * r * 0.52} r={r * 0.15} fill="var(--accent-edge)" />;
        })}
        <circle cx={cx + r * 0.7} cy={cy - 1.5} r={1.75} fill="var(--eye)" />
      </g>
      <circle cx={cx} cy={cy - 1.5} r={r * 0.19} fill="var(--visor)" />
    </g>
  );
}

export type GhostLine = { id: number; samples: Sample[]; label: string };

export type SweepPlotProps = {
  plant: Plant;
  /** The run on show, as far as it has got. */
  samples: Sample[];
  ghosts: GhostLine[];
  /** The earlier run to bring forward. */
  picked: number | null;
  y: [number, number];
  /** The target: settled inside the band by `settle`, and never past `ceiling` on the way. */
  spec?: { settle?: number; band: number; ceiling?: number } | null;
  /** Shade the error between the curve and the setpoint. */
  area?: boolean;
  /** Draw the slope of the curve at the scrubbed moment. */
  slope?: boolean;
  /** The sample being looked at, when the learner is scrubbing. */
  scrub: number | null;
  /** Given once a run is over: the plot can then be scrubbed. */
  onScrub?: (index: number) => void;
  /** The lift drawn up the plot's left edge, on the plot's own height scale. */
  lift?: { height: number; payload: boolean; extra: boolean } | null;
  pushedAt?: number | null;
  pushLabel?: string;
  label: string;
};

/** The signal against time, with earlier runs behind it. Fills its parent, which must be positioned. */
export function SweepPlot({ plant, samples, ghosts, picked, y, spec, area, slope, scrub, onScrub, lift, pushedAt, pushLabel, label }: SweepPlotProps) {
  const ref = useRef<HTMLDivElement>(null);
  const clip = useId();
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
    const narrow = size.width < 480;
    const column = lift ? (narrow ? 64 : 84) : 0;
    const left = (narrow ? 34 : 42) + column;
    const right = size.width - (narrow ? 10 : 16);
    // The lift's motor and spool stand above the highest point the plot can show, so the platform never meets them.
    const top = lift ? 44 : 14;
    const bottom = size.height - 26;
    const [lo, hi] = y;
    const sx = (t: number) => left + (t / plant.duration) * (right - left);
    const sy = (v: number) => top + ((hi - v) / (hi - lo)) * (bottom - top);
    const line = (points: Sample[]) => points.map((s, k) => `${k === 0 ? "M" : "L"}${sx(s.t).toFixed(1)} ${sy(s.y).toFixed(1)}`).join("");
    const last = samples.length > 0 ? samples[samples.length - 1] : null;
    const at = scrub !== null && samples[scrub] ? samples[scrub] : null;
    const set = plant.setpoint;
    const everySecond = plant.duration > 8 ? 2 : 1;
    const seconds: number[] = [];
    for (let t = 0; t <= plant.duration + 1e-9; t += everySecond) seconds.push(t);

    const pick = (clientX: number) => {
      if (!onScrub || samples.length === 0 || !ref.current) return;
      const x = clientX - ref.current.getBoundingClientRect().left;
      const t = clamp(((x - left) / (right - left)) * plant.duration, 0, plant.duration);
      onScrub(clamp(Math.round(t / plant.loop), 0, samples.length - 1));
    };
    const onPointer = (event: PointerEvent<SVGRectElement>) => {
      // A mouse scrubs by moving over the plot; a finger by touching and sliding.
      if (event.type === "pointermove" && event.pointerType !== "mouse" && event.buttons === 0) return;
      pick(event.clientX);
    };
    const onKey = (event: KeyboardEvent<SVGRectElement>) => {
      if (!onScrub || samples.length === 0) return;
      const now = scrub ?? samples.length - 1;
      const jump = event.shiftKey ? 10 : 1;
      const next = event.key === "ArrowLeft" ? now - jump : event.key === "ArrowRight" ? now + jump : event.key === "Home" ? 0 : event.key === "End" ? samples.length - 1 : null;
      if (next === null) return;
      event.preventDefault();
      onScrub(clamp(next, 0, samples.length - 1));
    };

    const tangent = (() => {
      if (!slope || !at || scrub === null) return null;
      const k = slopeAt(samples, scrub);
      const half = plant.duration * 0.055;
      // Keep the little line a fixed length on the screen however steep it is.
      const dx = sx(half) - sx(0);
      const dy = sy(0) - sy(k * half);
      const scale = (narrow ? 26 : 34) / Math.hypot(dx, dy);
      return { k, x1: sx(at.t) - dx * scale, y1: sy(at.y) + dy * scale, x2: sx(at.t) + dx * scale, y2: sy(at.y) - dy * scale };
    })();

    content = (
      <svg width={size.width} height={size.height} className="absolute inset-0 block select-none" role={onScrub && samples.length > 0 ? "group" : "img"} aria-label={label}>
        <clipPath id={clip}>
          {/* a little past the right edge, for the dot at the end of a finished run */}
          <rect x={left} y={top - 8} width={right - left + 8} height={bottom - top + 8} />
        </clipPath>
        {ticks(y).map((v) => (
          <g key={v}>
            <line x1={left} x2={right} y1={Math.round(sy(v)) + 0.5} y2={Math.round(sy(v)) + 0.5} stroke="var(--grid)" />
            <text x={left - 6} y={sy(v) + 4} textAnchor="end" className="tabular fill-ink-3 text-2xs font-medium">
              {trim(v)}
            </text>
          </g>
        ))}
        {seconds.map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={bottom} y2={bottom + 4} stroke="var(--ink-3)" />
            <text x={sx(t)} y={bottom + 17} textAnchor={t >= plant.duration - 1e-9 ? "end" : "middle"} className="tabular fill-ink-3 text-2xs font-medium">
              {t >= plant.duration - 1e-9 ? `${t} s` : t}
            </text>
          </g>
        ))}
        <line x1={left} x2={right} y1={bottom + 0.5} y2={bottom + 0.5} stroke="var(--ink-3)" />
        <g clipPath={`url(#${clip})`}>
          {lo < 0 && plant.name === "park" && <rect x={left} y={sy(0)} width={right - left} height={bottom - sy(0)} fill="var(--red)" opacity={0.16} />}
          {spec && (
            <g>
              <rect x={sx(spec.settle ?? 0)} y={sy(set + spec.band)} width={right - sx(spec.settle ?? 0)} height={Math.max(3, sy(set - spec.band) - sy(set + spec.band))} fill={TARGET} opacity={0.2} />
              {spec.ceiling !== undefined && <line x1={left} x2={sx(spec.settle ?? plant.duration)} y1={sy(spec.ceiling)} y2={sy(spec.ceiling)} stroke={TARGET} strokeWidth={2} opacity={0.7} />}
            </g>
          )}
          <line x1={left} x2={right} y1={sy(set)} y2={sy(set)} stroke="var(--ink)" strokeWidth={1.5} opacity={0.75} />
          {ghosts.map((g) => (
            <path key={g.id} d={line(g.samples)} fill="none" stroke={g.id === picked ? "var(--ink)" : "var(--ink-3)"} strokeWidth={g.id === picked ? 2.25 : 1.5} opacity={g.id === picked ? 0.9 : 0.4} strokeLinejoin="round" />
          ))}
          {area && samples.length > 1 && (
            <path d={`${line(samples)}L${sx(last!.t).toFixed(1)} ${sy(set).toFixed(1)}L${sx(samples[0].t).toFixed(1)} ${sy(set).toFixed(1)}Z`} fill="var(--violet)" opacity={0.2} />
          )}
          {pushedAt !== null && pushedAt !== undefined && <line x1={sx(pushedAt)} x2={sx(pushedAt)} y1={top} y2={bottom} stroke="var(--ink-3)" strokeWidth={1.5} />}
          {samples.length > 1 && <path d={line(samples)} fill="none" stroke={SIGNAL} strokeWidth={2.75} strokeLinejoin="round" strokeLinecap="round" />}
          {!at && last && <circle cx={sx(last.t)} cy={sy(last.y)} r={5} fill={SIGNAL} stroke="var(--stage)" strokeWidth={2} />}
          {at && (
            <g>
              <line x1={sx(at.t)} x2={sx(at.t)} y1={top} y2={bottom} stroke="var(--ink)" strokeWidth={1.5} opacity={0.4} />
              {tangent && <line x1={tangent.x1} y1={tangent.y1} x2={tangent.x2} y2={tangent.y2} stroke="var(--violet)" strokeWidth={3.5} strokeLinecap="round" />}
              <circle cx={sx(at.t)} cy={sy(at.y)} r={5.5} fill={SIGNAL} stroke="var(--stage)" strokeWidth={2} />
            </g>
          )}
        </g>
        {/* The setpoint's name sits where the curves are far from it: they start at it when holding a heading, and end at it otherwise. */}
        <text
          x={plant.name === "heading" ? right - 4 : left + 6}
          y={plant.name === "heading" ? sy(set) - 6 : sy(set) + 14}
          textAnchor={plant.name === "heading" ? "end" : "start"}
          fill="var(--ink)"
          stroke="var(--stage)"
          strokeWidth={3.5}
          strokeLinejoin="round"
          paintOrder="stroke"
          className="tabular text-2xs font-bold"
        >
          {plant.name === "heading" ? "0°" : plant.name === "park" ? `${set.toFixed(2)} m` : `${trim(set)} cm`}
        </text>
        {pushedAt !== null && pushedAt !== undefined && pushLabel && (
          <text x={Math.min(sx(pushedAt) + 5, right - 60)} y={top + 9} fill="var(--ink-2)" stroke="var(--stage)" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" className="text-2xs font-semibold">
            {pushLabel}
          </text>
        )}
        {at && (
          <text
            x={clamp(sx(at.t), left + 44, right - 44)}
            y={bottom - 8}
            textAnchor="middle"
            fill={tangent ? "var(--violet)" : "var(--ink)"}
            stroke="var(--stage)"
            strokeWidth={3.5}
            strokeLinejoin="round"
            paintOrder="stroke"
            className="tabular text-xs font-bold"
          >
            {tangent ? `${tangent.k >= 0 ? "+" : "−"}${Math.abs(tangent.k).toFixed(Math.abs(tangent.k) >= 10 ? 0 : 1)} ${plant.unit}/s` : `${at.t.toFixed(2)} s`}
          </text>
        )}
        {lift && <LiftColumn {...lift} x={narrow ? 6 : 10} width={column - (narrow ? 8 : 12)} sy={sy} mark={set} reached={Math.abs(lift.height - set) <= 0.2} bottom={size.height - 10} />}
        {onScrub && samples.length > 0 && (
          <rect
            x={left}
            y={top - 8}
            width={right - left}
            height={bottom - top + 8}
            fill="transparent"
            tabIndex={0}
            role="slider"
            aria-label="Moment in the run"
            aria-valuemin={0}
            aria-valuemax={Number(plant.duration.toFixed(2))}
            aria-valuenow={Number((at ?? last!).t.toFixed(2))}
            aria-valuetext={`${(at ?? last!).t.toFixed(2)} seconds: ${trim((at ?? last!).y)} ${plant.unit}`}
            style={{ touchAction: "pan-y", cursor: "crosshair" }}
            className="outline-none focus-visible:stroke-accent focus-visible:[stroke-width:2]"
            onPointerDown={onPointer}
            onPointerMove={onPointer}
            onKeyDown={onKey}
          />
        )}
      </svg>
    );
  }
  return (
    <div ref={ref} className="absolute inset-0">
      {content}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  The three terms                                                           */
/* -------------------------------------------------------------------------- */

const TERM_NAME: Record<GainName, string> = { kp: "P", ki: "I", kd: "D" };

/** One bar for each term of the controller and one for the command they add up to, on the command's own scale. */
export function TermBars({ sample, shown, limit, unit }: { sample: Sample | null; shown: GainName[]; limit: number; unit: string }) {
  const rows: { key: string; name: string; value: number; total?: boolean }[] = [
    ...shown.map((g) => ({ key: g, name: TERM_NAME[g], value: sample ? (g === "kp" ? sample.p : g === "ki" ? sample.i : sample.d) : 0 })),
    { key: "u", name: "Command", value: sample?.u ?? 0, total: true },
  ];
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 sm:px-5" role="group" aria-label="The controller's terms">
      {rows.map((row) => {
        const share = clamp(row.value / limit, -1, 1);
        return (
          <div key={row.key} className="contents">
            <span className={cn("text-sm font-semibold", row.total ? "text-ink" : "text-ink-2")}>{row.name}</span>
            <span className="relative h-2.5 rounded-full bg-sunken" aria-hidden>
              <span className="absolute inset-y-[-3px] left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-line-strong" />
              <span
                className="absolute inset-y-0 rounded-full"
                style={{ left: `${share >= 0 ? 50 : 50 + share * 50}%`, width: `${Math.abs(share) * 50}%`, background: row.total ? "var(--ink-2)" : EFFORT, minWidth: Math.abs(row.value) > 0.005 ? 3 : 0 }}
              />
            </span>
            <span className="tabular w-[4.5rem] text-right text-sm font-bold text-ink">
              {row.value > 0.004 ? "+" : row.value < -0.004 ? "−" : ""}
              {Math.abs(row.value).toFixed(2)} {unit}
            </span>
          </div>
        );
      })}
    </div>
  );
}
