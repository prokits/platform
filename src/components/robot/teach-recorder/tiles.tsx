"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Outcome } from "@/lib/learn/corridor";
import type { TestStart } from "@/lib/learn/session";
import { runText, tenths } from "@/lib/learn/tests";

export type TilesProps = {
  starts: readonly TestStart[];
  /** Runs that have ended, in order. */
  outcomes: readonly Outcome[];
  times: readonly number[];
  /** The run in the picture. */
  chosen: number | null;
  choose: (index: number) => void;
  /** Only the runs that did not get round, for picking one to look into. */
  failedOnly?: boolean;
};

const HALVES = [
  ["-anticlockwise", "Anticlockwise"],
  ["-clockwise", "Clockwise"],
] as const;

/** One square for each run: a tick or a cross, and how many seconds it took. Pressing one plays it. A test both ways round has a row for each. */
export function Tiles(props: TilesProps) {
  const { starts, outcomes, failedOnly } = props;
  const indexes = starts.map((_, i) => i).filter((i) => !failedOnly || (outcomes[i] && outcomes[i] !== "round"));
  const clockwise = indexes.filter((i) => starts[i].corridor.name.endsWith("-clockwise"));
  if (clockwise.length === 0 || clockwise.length === starts.length) return <Grid {...props} indexes={indexes} name="Runs" />;
  const rows = [indexes.filter((i) => !clockwise.includes(i)), clockwise];
  return (
    <div className="flex flex-col gap-3">
      {rows.map((row, k) => {
        const all = starts.map((_, i) => i).filter((i) => starts[i].corridor.name.endsWith("-clockwise") === (k === 1));
        const over = all.every((i) => outcomes[i]);
        const round = all.filter((i) => outcomes[i] === "round").length;
        return (
          <div key={HALVES[k][1]}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[0.8125rem] font-semibold text-ink-2">
              <span>{HALVES[k][1]}</span>
              <span className="tabular font-bold text-ink">{over ? `${round} of ${all.length}` : ""}</span>
            </div>
            {row.length > 0 ? <Grid {...props} indexes={row} name={HALVES[k][1]} /> : <p className="text-sm font-medium text-ink-3">Every one of these got round.</p>}
          </div>
        );
      })}
    </div>
  );
}

function Grid({ indexes, outcomes, times, chosen, choose, name }: TilesProps & { indexes: readonly number[]; name: string }) {
  return (
    <div role="group" aria-label={name} className="@container/tiles">
      <div className="grid grid-cols-5 gap-1.5 @md/tiles:grid-cols-10">
        {indexes.map((i) => {
          const outcome = outcomes[i];
          const round = outcome === "round";
          const selected = chosen === i;
          return (
            <button
              key={i}
              type="button"
              disabled={!outcome}
              aria-pressed={selected}
              aria-label={`Start ${i + 1}: ${outcome ? runText(outcome, times[i]) : "not run yet"}`}
              onClick={() => choose(i)}
              data-teach-tile={outcome ?? "waiting"}
              className={cn(
                "flex h-11 min-w-0 items-center justify-center gap-1 rounded-md text-xs font-bold leading-none",
                "transition-[background-color,box-shadow,transform] duration-150 ease-out enabled:active:scale-[0.96]",
                !outcome ? "bg-sunken" : round ? "bg-green-soft text-ink enabled:hover:shadow-[inset_0_0_0_1.5px_var(--green)]" : "bg-red-soft text-ink enabled:hover:shadow-[inset_0_0_0_1.5px_var(--red)]",
                selected && "shadow-[inset_0_0_0_2px_var(--ink)] enabled:hover:shadow-[inset_0_0_0_2px_var(--ink)]",
              )}
            >
              {outcome && (
                <>
                  <span className="animate-pop-in motion-reduce:animate-none" aria-hidden>
                    {round ? <Check className="size-4 text-green" strokeWidth={3} /> : <X className="size-4 text-red" strokeWidth={3} />}
                  </span>
                  <span className="tabular">{times[i] < 9.95 ? tenths(times[i]) : Math.round(times[i])}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
