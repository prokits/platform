"use client";

import { X } from "lucide-react";
import { useMemo } from "react";
import { cn } from "@/lib/cn";
import type { Vec2 } from "@/lib/math/vec";
import { type LabKind, type PlotSample, type Recording, runLabels } from "@/lib/python";
import { type Ghost, type LabController, useLab } from "./controller";

/*
 * Earlier runs, kept faint behind the one on screen so that two values of a number can be compared. A ghost never
 * changes once it is kept, so what is drawn of it is worked out once.
 */

const trails = new WeakMap<Recording, Vec2[]>();
/** The whole path a rover took in an earlier run. */
export function ghostTrail(take: Recording): Vec2[] {
  let trail = trails.get(take);
  if (!trail) trails.set(take, (trail = take.trailUntil(take.duration)));
  return trail;
}

const signals = new WeakMap<Recording, Map<number, PlotSample[]>>();
/** A motor's angle (column 0) or speed (column 1) over the whole of an earlier run. */
export function ghostSignal(take: Recording, column: 0 | 1 | 2): PlotSample[] {
  let columns = signals.get(take);
  if (!columns) signals.set(take, (columns = new Map()));
  let series = columns.get(column);
  if (!series) columns.set(column, (series = take.motorSeries(column, take.duration)));
  return series;
}

/** The recording of a ghost that belongs in the picture: the world on show, or the only one it has. */
export const ghostTake = (ghost: Ghost, shown: number): Recording | undefined => ghost.takes[shown] ?? ghost.takes[0];

/**
 * The row that names the earlier runs. Each is a button: pressing one draws that run boldly, so it can be told
 * from the others. One row that scrolls sideways when the names do not fit, so its height never changes.
 */
export function GhostChips({ lab, kind }: { lab: LabController; kind: LabKind }) {
  const ghosts = useLab(lab, (l) => l.ghosts);
  const emphasis = useLab(lab, (l) => l.emphasis);
  const code = useLab(lab, (l) => l.code);
  const labels = useMemo(() => runLabels(ghosts.map((ghost) => ghost.code), code), [ghosts, code]);

  return (
    <div className="flex h-11 shrink-0 items-center gap-1 border-t border-line bg-surface pl-3 pr-1.5" role="group" aria-label="Earlier runs, kept to compare" data-lab-ghosts={ghosts.length}>
      {ghosts.length === 0 ? (
        <span className="truncate text-[0.8125rem] font-medium text-ink-3">Earlier runs stay in the picture, faint.</span>
      ) : (
        <>
          {/* The names scroll sideways when they do not fit; the button that clears them stays put. */}
          <div className="scroll-quiet flex h-full min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
            {ghosts.map((ghost, i) => {
              const bold = emphasis === ghost.run;
              const name = labels.earlier[i] ?? `Run ${ghost.run}`;
              return (
                <button
                  key={ghost.run}
                  type="button"
                  aria-pressed={bold}
                  aria-label={`Earlier run, ${name}. ${bold ? "Shown boldly." : "Press to show it boldly."}`}
                  onClick={() => lab.emphasise(bold ? null : ghost.run)}
                  data-ghost={name}
                  className={cn(
                    // The chip is 32 px tall; the invisible layer behind it makes the place to tap 44 px.
                    "relative inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-2.5 pr-3 font-mono text-xs font-semibold",
                    "transition-[background-color,color,box-shadow,transform] duration-150 ease-out after:absolute after:-inset-y-1.5 after:inset-x-0 active:scale-[0.97]",
                    bold ? "bg-sunken text-ink shadow-[inset_0_0_0_1.5px_var(--ink-2)]" : "bg-sunken text-ink-2 hover:text-ink",
                  )}
                >
                  <span aria-hidden className={cn("w-4 rounded-full", bold ? "h-[3px] bg-ink" : "h-0.5 bg-ink-3")} />
                  {name}
                </button>
              );
            })}
            <span className="inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap pl-2 pr-1 font-mono text-xs font-semibold text-ink" data-ghost-current={labels.current ?? ""}>
              <span aria-hidden className={cn("h-[3px] w-4 rounded-full", kind === "motor" ? "bg-blue" : "bg-accent")} />
              {labels.current ?? "This run"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => lab.forgetGhosts()}
            aria-label="Clear the earlier runs"
            title="Clear the earlier runs"
            data-ghost-clear
            className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink-3 transition-[background-color,color,transform] duration-150 ease-out after:absolute after:-inset-1.5 hover:bg-sunken hover:text-ink active:scale-[0.97]"
          >
            <X className="size-4" strokeWidth={2.5} />
          </button>
        </>
      )}
    </div>
  );
}
