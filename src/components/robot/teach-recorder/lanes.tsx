"use client";

import { type KeyboardEvent, type PointerEvent, memo, useRef } from "react";
import { cn } from "@/lib/cn";
import { MAX_TURN } from "@/lib/learn/network";
import type { Run } from "@/lib/learn/session";
import { fmt } from "@/lib/math/vec";
import { cm } from "./bits";
import type { Playback } from "./playback";

/** The top of the nearest-wall lane, m: in the middle of the corridor the rover has 11 cm on each side. */
const TOP = 0.14;
const W = 1000;

export type LanesProps = {
  playback: Playback;
  /** The teacher kept at least this far from every wall, 19 times in 20, m. Left out for a run whose teacher is not known. */
  low?: number;
  /** Whose driving the band stands for: "your driving", "the sample driving". */
  whose?: string;
  /** Show the turn as well. */
  turn?: boolean;
  /** The playhead was moved by hand. */
  seek: (t: number) => void;
};

/** A run against time, under the picture: how near a wall it was, with a band where the teacher's driving was, and how hard it turned. Drag along it to move the playhead. */
export function Lanes({ playback, low, whose, turn = false, seek }: LanesProps) {
  const pointer = useRef<number | null>(null);
  const { run, t, length } = playback;
  const i = playback.index;
  const share = length > 0 ? t / length : 0;
  const near = run.frames.near[i];

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    seek((Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * length));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const by = event.key === "ArrowRight" ? 0.05 : event.key === "ArrowLeft" ? -0.05 : 0;
    if (by === 0) return;
    event.preventDefault();
    seek(t + by);
  };

  return (
    <div className="px-4 pb-3 pt-2.5 sm:px-5" data-teach-lanes>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Moment in the run"
        aria-valuemin={0}
        aria-valuemax={Number(length.toFixed(2))}
        aria-valuenow={Number(t.toFixed(2))}
        aria-valuetext={`${t.toFixed(2)} seconds, ${cm(near)} cm from the nearest wall`}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pointer.current = event.pointerId;
          follow(event);
        }}
        onPointerMove={(event) => {
          if (pointer.current === event.pointerId) follow(event);
        }}
        onPointerUp={() => {
          pointer.current = null;
        }}
        onPointerCancel={() => {
          pointer.current = null;
        }}
        className="relative cursor-ew-resize touch-pan-y select-none rounded-sm outline-offset-4 outline-accent focus-visible:outline-3"
      >
        <LaneHead name="Nearest wall" dot="bg-accent" value={`${cm(near)} cm`} warn={low !== undefined && near < low} />
        <div className="relative h-24 overflow-hidden rounded-sm bg-sunken">
          <NearLane run={run} low={low} />
          <span className="absolute bottom-1 left-2 text-2xs font-semibold leading-none text-ink-3">Touching</span>
        </div>
        {turn && (
          <>
            <LaneHead name="Turn, left is up" dot="bg-orange" value={`${fmt(Math.abs(run.frames.turn[i]), 1)} rad/s ${run.frames.turn[i] > 0.05 ? "left" : run.frames.turn[i] < -0.05 ? "right" : ""}`} className="relative z-1 -mb-px mt-2 h-6.5 bg-surface pt-0.5" />
            <div className="relative h-14 overflow-hidden rounded-sm bg-sunken">
              <TurnLane run={run} />
            </div>
          </>
        )}
        <span aria-hidden className="pointer-events-none absolute bottom-0 top-6 w-0.5 -translate-x-1/2 rounded-full bg-ink" style={{ left: `${(share * 100).toFixed(2)}%` }} />
      </div>
      {low !== undefined && (
        <div className="mt-2 flex items-start gap-1.5 text-xs font-medium leading-snug text-ink-3">
          <span aria-hidden className="mt-0.5 h-3 w-5 shrink-0 rounded-xs bg-line-strong opacity-70" />
          <span>
            Where {whose} was, 19 times in 20: {cm(low)} cm or more from a wall
          </span>
        </div>
      )}
    </div>
  );
}

function LaneHead({ name, dot, value, warn, className }: { name: string; dot: string; value: string; warn?: boolean; className?: string }) {
  return (
    <div className={cn("flex h-6 items-center gap-1.5 text-xs font-semibold text-ink-3", className)}>
      <span aria-hidden className={cn("size-2 rounded-full", dot)} />
      {name}
      <span className={cn("tabular ml-auto text-sm font-bold", warn ? "text-red" : "text-ink")}>{value}</span>
    </div>
  );
}

const line = (run: Run, y: (i: number) => number): string => run.frames.t.map((t, i) => `${i === 0 ? "M" : "L"}${((t / run.time) * W).toFixed(1)} ${y(i).toFixed(1)}`).join("");

const NearLane = memo(function NearLane({ run, low }: { run: Run; low?: number }) {
  const y = (metres: number): number => (1 - Math.min(1, Math.max(0, metres) / TOP)) * 94 + 3;
  return (
    <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
      {low !== undefined && <rect x={0} y={0} width={W} height={y(low)} fill="var(--line-strong)" opacity={0.6} />}
      <path d={line(run, (i) => y(run.frames.near[i]))} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
});

const TurnLane = memo(function TurnLane({ run }: { run: Run }) {
  const y = (turn: number): number => 50 - (turn / MAX_TURN) * 44;
  return (
    <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
      <path d={`M0 50H${W}`} stroke="var(--line-strong)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      <path d={line(run, (i) => y(run.frames.turn[i]))} fill="none" stroke="var(--orange)" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
});
