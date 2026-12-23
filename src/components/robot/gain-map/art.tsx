"use client";

import { type KeyboardEvent, useRef } from "react";
import { RoverGlyph, Trail, WorldScene, useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import { CARGO, DEFAULT_ROVER, type RoverParams, type Track } from "@/lib/sim";
import { type Cell, type MapGain, type MapRover, GAIN_NAME, strength, tidy } from "./model";

const CARGO_ROVER: RoverParams = { ...DEFAULT_ROVER, ...CARGO };

/* -------------------------------------------------------------------------- */
/*  The loop the tests are driven on                                          */
/* -------------------------------------------------------------------------- */

/** The test loop from above, the lap so far drawn behind the rover. Goes inside a <World>. */
export function TrackScene({ track, path, rover }: { track: Track; path: { x: number; y: number; theta: number }[]; rover: MapRover }) {
  const w = useWorld();
  // The painted line is shorter than the one laps are counted on: it only has to mark the place.
  const [a, b] = track.startLine;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const reach = 0.62;
  const pose = path[path.length - 1] ?? track.world.start ?? { x: 0, y: 0, theta: 0 };
  return (
    <>
      <WorldScene world={track.world} grid={0} />
      {/* The start line, painted across the tape. */}
      <line
        x1={w.x(mid.x + (a.x - mid.x) * reach)}
        y1={w.y(mid.y + (a.y - mid.y) * reach)}
        x2={w.x(mid.x + (b.x - mid.x) * reach)}
        y2={w.y(mid.y + (b.y - mid.y) * reach)}
        stroke="var(--yellow)"
        strokeWidth={Math.max(3, w.s(0.022))}
        strokeLinecap="round"
      />
      <Trail points={path} tone="accent" width={2.5} />
      <RoverGlyph pose={pose} params={rover === "cargo" ? CARGO_ROVER : DEFAULT_ROVER} />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  The steering error over the lap                                           */
/* -------------------------------------------------------------------------- */

/**
 * The steering error the program read, over the stretch being played: a zigzag when the rover weaves, a line
 * that hugs the middle when it does not. `shown` is how many samples have been played so far.
 */
export function ErrorStrip({ samples, shown, span }: { samples: { t: number; error: number }[]; shown: number; span: [number, number] }) {
  const [from, to] = span;
  const width = Math.max(1e-6, to - from);
  const upto = samples.slice(0, Math.max(0, shown));
  const d = upto.map((p, k) => `${k === 0 ? "M" : "L"}${(((p.t - from) / width) * 100).toFixed(2)} ${(50 - p.error * 42).toFixed(2)}`).join("");
  return (
    <div className="flex min-h-0 flex-1 items-stretch gap-2 px-3 py-2">
      <div className="flex w-5 shrink-0 flex-col justify-between text-right text-[0.6875rem] leading-none font-semibold text-ink-3 tabular">
        <span>+1</span>
        <span>0</span>
        <span>−1</span>
      </div>
      {/* The plot takes whatever height the column has to spare, and never asks for any itself. */}
      <div className="relative min-h-16 min-w-0 flex-1">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" role="img" aria-label="The steering error over the lap: a zigzag when the rover weaves.">
          <line x1={0} x2={100} y1={50} y2={50} stroke="var(--line-strong)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          {d && <path d={d} fill="none" stroke="var(--cyan)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
        </svg>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  The map                                                                   */
/* -------------------------------------------------------------------------- */

export type MapCellView = {
  /** Its lap is known to the learner: it has been tested, or the whole map is on show. */
  open: boolean;
  /** The learner tested it: its place in the order they went, from 1. 0 for cells they never tested. */
  order: number;
  cell: Cell | null;
  /** Its test is being played now, so its score is not shown yet. */
  pending: boolean;
  /** Within the target of the best lap (only marked once the map is revealed). */
  near: boolean;
  best: boolean;
};

export type MapGridProps = {
  x: { gain: MapGain; values: number[] };
  y: { gain: MapGain; values: number[] };
  /** One entry per cell, `cells[j][i]`: row `j` counted from the bottom, column `i` from the left. */
  cells: MapCellView[][];
  /** The cell on the stage. */
  selected: { i: number; j: number } | null;
  /** The best and slowest laps on the whole map, which fix the colours. */
  scale: { best: number; slowest: number };
  /** Tests cost nothing now: every cell may be pressed. */
  revealed: boolean;
  /** No cell may be pressed (a prediction is waiting, or the tests have run out). */
  disabled: boolean;
  /** Why not, said on each cell. */
  reason?: string;
  /** The learner's tests in order, drawn as a path once the map is revealed. */
  path: { i: number; j: number }[];
  onPick: (i: number, j: number) => void;
};

/** A lap's colour: deep green for the best, fading to almost nothing for the slowest that still lapped. */
function fill(score: number, scale: { best: number; slowest: number }): string {
  const k = strength(score, scale.best, scale.slowest);
  return `color-mix(in oklab, var(--green) ${Math.round(12 + k * 58)}%, var(--surface))`;
}

const HATCH = "repeating-linear-gradient(135deg, color-mix(in oklab, var(--red) 30%, var(--surface)) 0 3px, color-mix(in oklab, var(--red) 9%, var(--surface)) 3px 7px)";

/**
 * The grid of gain pairs. Each cell is a button: pressing one that is still hidden spends a test on it.
 * Arrow keys move between cells.
 */
export function MapGrid({ x, y, cells, selected, scale, revealed, disabled, reason, path, onPick }: MapGridProps) {
  const nx = x.values.length;
  const ny = y.values.length;
  const root = useRef<HTMLDivElement>(null);
  const focusAt = (i: number, j: number) => root.current?.querySelector<HTMLButtonElement>(`[data-map-cell="${i},${j}"]`)?.focus();
  const onKey = (e: KeyboardEvent, i: number, j: number) => {
    const move: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const step = move[e.key];
    if (!step) return;
    e.preventDefault();
    focusAt(Math.min(nx - 1, Math.max(0, i + step[0])), Math.min(ny - 1, Math.max(0, j + step[1])));
  };
  // One cell is in the tab order: the one on the stage, or the bottom-left corner.
  const home = selected ?? { i: 0, j: 0 };

  // The edge of the region within the target, as segments between cells, and the learner's path, both in cell units.
  const edges: string[] = [];
  if (revealed) {
    const near = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < nx && j < ny && cells[j][i].near;
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        if (!near(i, j)) continue;
        const top = ny - 1 - j;
        if (!near(i, j + 1)) edges.push(`M${i} ${top}H${i + 1}`);
        if (!near(i, j - 1)) edges.push(`M${i} ${top + 1}H${i + 1}`);
        if (!near(i - 1, j)) edges.push(`M${i} ${top}V${top + 1}`);
        if (!near(i + 1, j)) edges.push(`M${i + 1} ${top}V${top + 1}`);
      }
    }
  }
  // The path joins the corners where each test's number sits, so it runs beside the lap times and not through them.
  const route = path.map((p, k) => `${k === 0 ? "M" : "L"}${p.i + 0.2} ${ny - 1 - p.j + 0.22}`).join("");

  return (
    <div ref={root} className="grid w-full grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] gap-x-1.5 gap-y-1" data-map-grid>
      <div className="flex items-stretch gap-1">
        <div className="flex items-center">
          <span className="text-xs font-bold text-ink-2 [writing-mode:vertical-rl] rotate-180">{GAIN_NAME[y.gain]}</span>
        </div>
        <div className="grid text-right text-[0.6875rem] font-semibold text-ink-3 tabular" style={{ gridTemplateRows: `repeat(${ny}, minmax(0, 1fr))` }} aria-hidden>
          {[...y.values].reverse().map((value) => (
            <span key={value} className="flex items-center justify-end">
              {tidy(value)}
            </span>
          ))}
        </div>
      </div>
      <div className="relative isolate">
        <div role="grid" aria-label={`A map of ${nx * ny} pairs of gains: ${GAIN_NAME[x.gain]} across, ${GAIN_NAME[y.gain]} up.`} className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${nx}, minmax(0, 1fr))` }}>
          {Array.from({ length: ny }, (_, row) => {
            const j = ny - 1 - row;
            return (
              <div key={j} role="row" className="contents">
                {cells[j].map((view, i) => {
                  const { cell } = view;
                  const shown = view.open && !view.pending && cell !== null;
                  const picked = selected !== null && selected.i === i && selected.j === j;
                  const locked = disabled && !view.open;
                  const gains = `${GAIN_NAME[x.gain]} ${tidy(x.values[i])}, ${GAIN_NAME[y.gain]} ${tidy(y.values[j])}`;
                  const outcome = view.pending ? "being tested" : !shown ? "not tested" : cell.score === null ? "left the tape" : `lap ${cell.score.toFixed(2)} seconds${view.best ? ", the best on the map" : ""}`;
                  return (
                    <button
                      key={i}
                      type="button"
                      role="gridcell"
                      data-map-cell={`${i},${j}`}
                      data-state={view.pending ? "pending" : !shown ? "hidden" : cell.score === null ? "off" : "lapped"}
                      tabIndex={home.i === i && home.j === j ? 0 : -1}
                      aria-label={`${gains}: ${outcome}`}
                      aria-disabled={locked || undefined}
                      title={locked ? reason : undefined}
                      onKeyDown={(e) => onKey(e, i, j)}
                      onClick={() => {
                        if (!locked) onPick(i, j);
                      }}
                      className={cn(
                        "relative flex aspect-square min-w-0 items-center justify-center rounded-[5px] text-[0.6875rem] font-bold text-ink tabular outline-none",
                        "transition-transform duration-150 ease-out focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface",
                        !locked && "active:scale-[0.94]",
                        !shown && !view.pending && (locked ? "bg-sunken opacity-60" : "bg-sunken [@media(hover:hover)]:hover:bg-line-strong"),
                        view.pending && "bg-accent-soft",
                        picked && "z-[5] ring-2 ring-ink ring-offset-1 ring-offset-surface",
                        view.best && shown && !picked && "ring-2 ring-ink",
                      )}
                      style={shown ? { background: cell.score === null ? HATCH : fill(cell.score, scale) } : undefined}
                    >
                      {view.pending ? (
                        <span aria-hidden className="size-1.5 rounded-full bg-accent" />
                      ) : shown ? (
                        // Above the path drawn over the map, on a patch of the cell's own colour, so the path never strikes a number out.
                        <span className={cn("relative z-[2] rounded-sm px-0.5 leading-none", cell.score === null && "text-red", view.order === 0 && "font-semibold text-ink-2", revealed && view.order > 0 && "translate-y-[3px]")} style={{ background: "inherit" }}>
                          {cell.score === null ? "off" : cell.score.toFixed(1)}
                        </span>
                      ) : null}
                      {revealed && view.order > 0 && (
                        <span aria-hidden className="absolute top-0.5 left-0.5 z-[2] rounded-sm px-0.5 text-[0.5625rem] leading-none font-bold text-ink-2" style={{ background: "inherit" }}>
                          {view.order}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        {revealed && (
          <svg viewBox={`0 0 ${nx} ${ny}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-[1] size-full overflow-visible" aria-hidden>
            {route && <path d={route} fill="none" stroke="var(--ink)" strokeOpacity={0.5} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
            {edges.length > 0 && <path d={edges.join("")} fill="none" stroke="var(--green)" strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
          </svg>
        )}
      </div>
      <div />
      <div>
        <div className="grid gap-[3px] text-center text-[0.6875rem] font-semibold text-ink-3 tabular" style={{ gridTemplateColumns: `repeat(${nx}, minmax(0, 1fr))` }} aria-hidden>
          {x.values.map((value) => (
            <span key={value}>{tidy(value)}</span>
          ))}
        </div>
        <div className="mt-0.5 text-center text-xs font-bold text-ink-2">{GAIN_NAME[x.gain]}</div>
      </div>
    </div>
  );
}

/** What the colours mean. */
export function MapKey({ scale, revealed, percent }: { scale: { best: number; slowest: number }; revealed: boolean; percent: number | null }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-ink-2">
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="h-3 w-12 rounded-sm" style={{ background: `linear-gradient(90deg, ${fill(scale.best, scale)}, ${fill((scale.best + scale.slowest) / 2, scale)}, ${fill(scale.slowest, scale)})` }} />
        Fast lap to slow lap
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="size-3 rounded-sm" style={{ background: HATCH }} />
        Left the tape
      </span>
      {revealed && percent !== null && (
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-sm border-[2.5px] border-green" />
          Within {percent}% of the best
        </span>
      )}
    </div>
  );
}
