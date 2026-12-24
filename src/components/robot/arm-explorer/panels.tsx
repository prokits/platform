"use client";

import { Handle, World, useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import { BENCH_ARM, type Joints } from "@/lib/sim/bench-arm";
import type { PoseGrid } from "./model";

const deg = (radians: number) => (radians * 180) / Math.PI;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** The square's edges, degrees: the shoulder across, the elbow up. */
const SQUARE = { x: [-20, 200] as [number, number], y: [-149, 149] as [number, number] };

export type JointSquareProps = {
  q: Joints;
  /** The other answer for the same hand position, as a pale dot. */
  other?: Joints | null;
  /** Poses to shade grey: the arm would touch something there. */
  grid?: PoseGrid | null;
  /** The pose's route so far, and the rest of it still to come. */
  path?: Joints[];
  ahead?: Joints[];
  /** A straight line to compare the route with: the joint move between the same two poses. */
  chord?: [Joints, Joints] | null;
  /** True while the pose touches something. */
  touching?: boolean;
  onDrag?: (q: Joints) => void;
  hint?: boolean;
  label: string;
};

/**
 * Joint space: every pose of the arm as one point, the shoulder's angle across and the elbow's up. The page calls it
 * a square; drawn with a degree the same size both ways it is a little taller than wide.
 */
export function JointSquare(props: JointSquareProps) {
  return (
    <World view={SQUARE} grid={false} scaleBar={false} padding={{ top: 28, right: 12, bottom: 26, left: 40 }} label={props.label}>
      <Square {...props} />
    </World>
  );
}

function Square({ q, other, grid, path, ahead, chord, touching, onDrag, hint }: JointSquareProps) {
  const w = useWorld();
  const left = w.x(SQUARE.x[0]);
  const right = w.x(SQUARE.x[1]);
  const top = w.y(SQUARE.y[1]);
  const bottom = w.y(SQUARE.y[0]);
  const at = (pose: Joints) => ({ x: w.x(deg(pose[0])), y: w.y(deg(pose[1])) });
  const line = (poses: Joints[]) => poses.map((pose, i) => `${i === 0 ? "M" : "L"}${at(pose).x.toFixed(1)} ${at(pose).y.toFixed(1)}`).join("");

  let shade = "";
  if (grid) {
    const half = grid.step / 2;
    const cols = grid.shoulders.length;
    for (let j = 0; j < grid.elbows.length; j++) {
      let run = -1;
      for (let i = 0; i <= cols; i++) {
        const on = i < cols && grid.touching[j * cols + i] === 1;
        if (on && run < 0) run = i;
        if (!on && run >= 0) {
          const x0 = Math.max(left, w.x(grid.shoulders[run] - half));
          const x1 = Math.min(right, w.x(grid.shoulders[i - 1] + half));
          const y0 = Math.max(top, w.y(grid.elbows[j] + half));
          const y1 = Math.min(bottom, w.y(grid.elbows[j] - half));
          shade += `M${x0.toFixed(1)} ${y0.toFixed(1)}H${x1.toFixed(1)}V${y1.toFixed(1)}H${x0.toFixed(1)}z`;
          run = -1;
        }
      }
    }
  }

  const dot = at(q);
  const small = right - left < 150;
  const tick = "tabular fill-ink-3 text-[0.625rem] font-semibold";
  return (
    <g data-arm-square>
      <rect x={left} y={top} width={right - left} height={bottom - top} rx={3} fill="var(--mat)" stroke="var(--mat-edge)" strokeWidth={2} />
      {shade && <path d={shade} fill="var(--cell-blocked)" data-arm-shade />}
      {/* Elbow at 0°: the arm is straight. */}
      <path d={`M${left} ${w.y(0)}H${right}`} stroke="var(--ink-4)" strokeWidth={1.25} strokeDasharray="3 4" />
      {[0, 90, 180].map((value) => (
        <g key={`x${value}`}>
          <path d={`M${w.x(value)} ${bottom}v5`} stroke="var(--ink-3)" strokeWidth={1.5} />
          <text x={w.x(value)} y={bottom + 16} textAnchor="middle" className={tick}>
            {value}°
          </text>
        </g>
      ))}
      {[-90, 0, 90].map((value) => (
        <g key={`y${value}`}>
          <path d={`M${left} ${w.y(value)}h-5`} stroke="var(--ink-3)" strokeWidth={1.5} />
          <text x={left - 8} y={w.y(value) + 3.5} textAnchor="end" className={tick}>
            {String(value).replace("-", "−")}°
          </text>
        </g>
      ))}
      <text x={(left + right) / 2} y={top - 9} textAnchor="middle" className="fill-ink-2 text-[0.6875rem] font-bold">
        {small ? "Shoulder across, elbow up" : "Shoulder angle across, elbow angle up"}
      </text>
      {chord && <path d={line(chord)} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" fill="none" />}
      {ahead && ahead.length > 1 && <path d={line(ahead)} stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" fill="none" opacity={0.6} />}
      {path && path.length > 1 && <path d={line(path)} stroke="var(--accent)" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" fill="none" data-arm-square-path />}
      {other && <circle cx={at(other).x} cy={at(other).y} r={5} fill="var(--mat)" stroke="var(--accent)" strokeWidth={1.75} strokeDasharray="2.5 2.5" opacity={0.8} />}
      {onDrag ? (
        <Handle
          at={{ x: deg(q[0]), y: deg(q[1]) }}
          label="The pose in joint space. Drag it, or use the arrow keys: across turns the shoulder, up and down the elbow."
          tone={touching ? "red" : "accent"}
          r={7}
          step={1}
          hint={hint}
          onDrag={(p) =>
            onDrag([
              Math.min(BENCH_ARM.limits[0][1], Math.max(BENCH_ARM.limits[0][0], rad(Math.round(p.x)))),
              Math.min(BENCH_ARM.limits[1][1], Math.max(BENCH_ARM.limits[1][0], rad(Math.round(p.y)))),
            ])
          }
        />
      ) : (
        <circle cx={dot.x} cy={dot.y} r={6} fill={touching ? "var(--red)" : "var(--accent)"} stroke="var(--mat)" strokeWidth={2} data-arm-dot />
      )}
    </g>
  );
}

/** A bar for something a joint is asked for, against the most it can give: orange inside the limit, red past it. */
export function LimitBar({ label, value, limit, unit, digits = 2 }: { label: string; value: number; limit: number; unit: string; digits?: number }) {
  // The limit sits two thirds of the way along, so there is room to show how far past it a value goes.
  const full = limit * 1.5;
  const share = Math.min(1, Math.max(0, value / full));
  const over = value > limit + 1e-9;
  const shown = Number.isFinite(value) ? value.toFixed(digits) : "no limit";
  return (
    <div className="flex flex-col gap-1.5" data-arm-bar={over ? "over" : "within"}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-bold text-ink-2">{label}</span>
        <span className={cn("tabular font-bold", over ? "text-red" : "text-ink")}>
          {shown} <span className="font-medium text-ink-3">{unit}</span>
          {value > full && Number.isFinite(value) ? <span className="ml-1.5 font-medium text-ink-3">(off the bar)</span> : null}
        </span>
      </div>
      <div className="relative h-3.5 rounded-full bg-sunken">
        <div className={cn("absolute inset-y-0 left-0 rounded-full", over ? "bg-red" : "bg-orange")} style={{ width: `${(share * 100).toFixed(1)}%` }} />
        <div className="absolute -inset-y-1 w-0.5 rounded-full bg-ink" style={{ left: `${((limit / full) * 100).toFixed(1)}%` }} />
      </div>
      <div className="relative h-4 text-xs font-semibold text-ink-3">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((limit / full) * 100).toFixed(1)}%` }}>
          limit {limit} {unit}
        </span>
      </div>
    </div>
  );
}
