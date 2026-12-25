"use client";

/**
 * The report on many runs of one program, as a batch of tiles and a code lab's project show it: the rate with its
 * give-or-take, a tile for each run, and the failures by cause. The numbers come from `src/lib/python/report.ts`.
 */
import { Check, LoaderCircle, Play, X } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { type CauseGroup, type CauseTone, type RoverScene, type RunNote, type RunReport, type Scene, changesOf, changesText, rateText, reportOf } from "@/lib/python";
import { hasMountedArm } from "@/lib/python/arm-rover";

export const REPORT_STORE = "setpoint:report:";

export type ReportWords = {
  /** What one run is: "run", "building". */
  noun: string;
  /** What it means for one to go well: "12 of 20 delivered". */
  done: string;
};

/** The words for a report on runs in this kind of place. A rover with the arm on it delivers, in buildings. */
export function reportWords(scene: Scene, noun?: string): ReportWords {
  const delivers = scene.kind === "rover" && hasMountedArm(scene as RoverScene);
  return { noun: noun?.trim().toLowerCase() || (delivers ? "building" : "run"), done: delivers ? "delivered" : "passed" };
}

/** Text on the badge: the page's own ground on the darker colours, and always dark on yellow. */
const badgeLook = (tone: CauseTone): CSSProperties => ({ background: `var(--${tone})`, color: tone === "yellow" ? "#12151f" : "var(--bg)" });

/** The letter of a cause in its colour: beside its name in the list, and on each of its tiles. */
export function CauseBadge({ group, className }: { group: Pick<CauseGroup, "letter" | "tone">; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex size-[1.125rem] shrink-0 items-center justify-center rounded-[5px] text-[0.6875rem] font-bold leading-none", className)} style={badgeLook(group.tone)}>
      {group.letter}
    </span>
  );
}

const at = (share: number): string => `${(Math.max(0, Math.min(1, share)) * 100).toFixed(2)}%`;

/** A rate on a line from 0% to 100%, with the stretch its give-or-take covers. */
function RateLine({ percent, give, tone }: { /** Null before there is a rate. */ percent: number | null; give: number | null; tone: "now" | "before" }) {
  const p = (percent ?? 0) / 100;
  const e = (give ?? 0) / 100;
  return (
    <div className="relative h-3">
      <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
      {percent !== null && (
        <>
      <div
        className={cn("absolute top-1/2 h-2 -translate-y-1/2 rounded-full transition-[left,right] duration-250 ease-out motion-reduce:transition-none", tone === "now" ? "bg-green/35" : "bg-ink-4/45")}
        style={{ left: at(p - e), right: at(1 - p - e) }}
      />
      <div
        className={cn("absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface transition-[left] duration-250 ease-out motion-reduce:transition-none", tone === "now" ? "bg-green" : "bg-ink-3")}
        style={{ left: at(p) }}
      />
        </>
      )}
    </div>
  );
}

/**
 * "11 of 20 delivered", "55%, give or take 11 points", and the two on a line from 0% to 100%. With `before`, the same
 * runs with the program as it was before a change: its rate under this one, and what the change did.
 */
export function ReportHead({ report, words, need, before, beforeName = "Before the change", notes, className }: { report: RunReport; words: ReportWords; /** Runs that have to go well: a mark on the line. */ need?: number; before?: readonly RunNote[]; beforeName?: string; /** This report's runs, for what changed. */ notes: readonly (RunNote | null)[]; className?: string }) {
  const old = before ? reportOf(before) : null;
  const changes = before ? changesOf(before, notes) : null;
  const over = report.done === report.total;
  return (
    <div className={cn("grid items-center gap-x-6 gap-y-2 @xl/report:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]", className)} data-report-head data-report-good={report.good} data-report-done={report.done}>
      <div className="tabular min-w-0" role={over ? "status" : undefined}>
        <p className="text-[1.0625rem] font-bold leading-6 text-ink">{report.done === 0 ? `${report.total} ${words.noun}s, none run yet` : `${report.good} of ${report.done} ${words.done}`}</p>
        {/* The line keeps its height before there is a rate, so that the tiles under it stay put. */}
        <p className="min-h-6 text-[0.9375rem] font-medium leading-6 text-ink-2" data-report-rate>
          {rateText(report, words.noun)}
        </p>
      </div>
      <div aria-hidden className="min-w-0">
        <div className="relative">
          <RateLine percent={report.done > 0 ? report.percent : null} give={report.give} tone="now" />
          {old && <RateLine percent={old.percent} give={old.give} tone="before" />}
          {need !== undefined && <div className="absolute -bottom-0.5 -top-0.5 w-0.5 -translate-x-1/2 rounded-full bg-ink" style={{ left: at(need / report.total) }} />}
        </div>
        <div className="tabular relative mt-1 h-4 text-2xs font-semibold leading-4 text-ink-3">
          <span className="absolute left-0">0%</span>
          {need !== undefined && (
            <span className="absolute -translate-x-1/2 whitespace-nowrap text-ink-2" style={{ left: at(need / report.total) }}>
              {need} to pass
            </span>
          )}
          {(need === undefined || need / report.total < 0.7) && <span className="absolute right-0">100%</span>}
        </div>
      </div>
      {old && (
        <p className="tabular text-[0.8125rem] font-medium leading-snug text-ink-3 @xl/report:col-span-2" data-report-before>
          {/* The dot of the grey line. */}
          <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-ink-3" />
          {beforeName}: {old.good} of {old.total}, {old.percent}%.{changes && ` ${changesText(changes)}`}
        </p>
      )}
    </div>
  );
}

/** The failures, sorted: a button for each cause, the commonest first. Pressing one plays the first of its runs. */
export function CauseList({ report, before, known, words, names, chosen, onPlay, className }: { report: RunReport; before?: readonly RunNote[]; /** The causes in the order of their letters. */ known?: readonly string[]; words: ReportWords; /** The runs by name. */ names: readonly string[]; /** The run in the picture. */ chosen: number; onPlay: (run: number) => void; className?: string }) {
  const was = new Map((before ? reportOf(before).groups : []).map((group) => [group.cause, group.runs.length]));
  // What the change did away with is as good to read as what is left.
  const gone = before ? reportOf(before, known).groups.filter((group) => !report.groups.some((one) => one.cause === group.cause)) : [];
  if (report.groups.length === 0 && gone.length === 0) return null;
  return (
    <div className={cn("min-w-0", className)} data-report-causes={report.groups.length}>
      <p className="text-[0.8125rem] font-medium leading-snug text-ink-3">
        {report.groups.length > 0 ? (
          <>
            <span className="font-bold text-ink">Why the others failed.</span> Press a cause to watch its first {words.noun}.
          </>
        ) : (
          <span className="font-bold text-ink">No failures left to look into.</span>
        )}
      </p>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {report.groups.map((group) => {
          const first = group.runs[0];
          const count = group.runs.length;
          const old = was.get(group.cause);
          return (
            <li key={group.cause}>
              <button
                type="button"
                onClick={() => onPlay(first)}
                data-report-cause={group.cause}
                data-report-count={count}
                className={cn(
                  "group flex min-h-11 w-full items-center gap-2.5 rounded-md bg-sunken py-1.5 pl-3 pr-2.5 text-left text-sm font-semibold leading-snug text-ink",
                  "transition-[box-shadow,transform] duration-150 ease-out hover:shadow-[inset_0_0_0_1.5px_var(--line-strong)] active:scale-[0.97]",
                  group.runs.includes(chosen) && "shadow-[inset_0_0_0_1.5px_var(--ink)] hover:shadow-[inset_0_0_0_1.5px_var(--ink)]",
                )}
              >
                <CauseBadge group={group} />
                <span className="min-w-0 flex-1 text-pretty">{group.cause}</span>
                {old !== undefined && old !== count && <span className="tabular shrink-0 text-[0.8125rem] font-medium text-ink-3">was {old}</span>}
                <span className="tabular shrink-0 text-base font-bold">{count}</span>
                <span className="sr-only">
                  {count === 1 ? words.noun : `${words.noun}s`}. Play {names[first]}
                </span>
                <Play className="size-3.5 shrink-0 fill-current text-ink-3 transition-colors duration-150 group-hover:text-ink" strokeWidth={2.5} aria-hidden />
              </button>
            </li>
          );
        })}
        {gone.map((group) => (
          <li key={group.cause} className="flex min-h-9 items-center gap-2.5 py-1 pl-3 pr-2.5 text-sm font-medium leading-snug text-ink-3" data-report-gone={group.cause}>
            <CauseBadge group={group} className="opacity-60" />
            <span className="min-w-0 flex-1 text-pretty">{group.cause}</span>
            <span className="tabular shrink-0 text-[0.8125rem]">was {group.runs.length}</span>
            <span className="tabular shrink-0 text-base font-bold">0</span>
            <Check className="size-3.5 shrink-0 text-green" strokeWidth={3} aria-hidden />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "84" out of "Building 84": what a tile has room for. Nothing before the buildings are drawn. */
const short = (name: string): string => name.match(/(\d+)\s*$/)?.[1] ?? "";

/** The runs as tiles: green with a tick, red with a cross and its cause's letter. Pressing one plays its run. */
export function ReportTiles({ names, notes, report, badges, now, loading, chosen, onPlay, className }: { names: readonly string[]; notes: readonly (RunNote | null)[]; report: RunReport; /** Put the letter of its cause on each failed tile. Off while the runs are still coming in, when the order of the causes changes with each. */ badges: boolean; /** The run being worked out. -1 when none is. */ now: number; /** The run being fetched to be watched. */ loading?: number; chosen: number; onPlay: (run: number) => void; className?: string }) {
  const groupOf = (i: number) => report.groups.find((group) => group.runs.includes(i));
  return (
    // Five across on a phone, so that a finger can hit one; ten where there is room.
    <div className={cn("grid grid-cols-5 gap-1.5 @xl/report:grid-cols-10", className)} role="group" aria-label="The runs, one tile each" data-report-tiles>
      {names.map((name, i) => {
        const note = notes[i] ?? null;
        const group = badges && note && !note.passed ? groupOf(i) : undefined;
        const selected = i === chosen && note !== null;
        const busy = i === now || i === loading;
        return (
          <button
            key={i}
            type="button"
            disabled={!note}
            aria-pressed={selected}
            title={note?.cause}
            onClick={() => onPlay(i)}
            data-tile={note ? (note.passed ? "pass" : "fail") : "pending"}
            data-tile-cause={group?.letter}
            className={cn(
              "flex h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-md text-xs font-bold leading-none",
              "transition-[background-color,box-shadow,transform] duration-150 ease-out enabled:active:scale-[0.97]",
              !note ? "bg-sunken text-ink-3" : note.passed ? "bg-green-soft text-ink enabled:hover:shadow-[inset_0_0_0_1.5px_var(--green)]" : "bg-red-soft text-ink enabled:hover:shadow-[inset_0_0_0_1.5px_var(--red)]",
              selected && "shadow-[inset_0_0_0_2px_var(--ink)] enabled:hover:shadow-[inset_0_0_0_2px_var(--ink)]",
            )}
          >
            <span className="flex h-[1.125rem] items-center gap-1" aria-hidden>
              {busy ? (
                <LoaderCircle className="size-4 animate-spin text-ink-3 motion-reduce:animate-none" strokeWidth={2.5} />
              ) : note ? (
                <span className="flex animate-pop-in items-center gap-1 motion-reduce:animate-none">
                  {note.passed ? <Check className="size-4 text-green" strokeWidth={3} /> : <X className="size-4 text-red" strokeWidth={3} />}
                  {group && <CauseBadge group={group} />}
                </span>
              ) : null}
            </span>
            <span className="tabular text-[0.6875rem] font-semibold">
              <span className="sr-only">{short(name) ? name.slice(0, -short(name).length) : name || `Run ${i + 1}`}</span>
              {short(name) || "\u00a0"}
              <span className="sr-only">: {note ? (note.passed ? "went well" : `failed. ${group ? `${group.letter}, ` : ""}${note.cause}`) : i === now ? "running" : "not run yet"}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
