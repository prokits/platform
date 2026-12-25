"use client";

import { Check, Flag, Info, RotateCcw, SkipForward } from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type RoverScene, countUntil, roverView } from "@/lib/python";
import { scoreText } from "@/lib/python/reward-verdict";
import { useLab } from "../controller";
import { CodeText } from "../inline";
import { type SearchController, driven, keptOf } from "./controller";
import { WayThumb } from "./round-picture";
import { type SearchRow, readList, watchList } from "./searches";

/* ---- under the picture, while a round is in it ------------------------------------------------------------------ */

/** What the round's best and its others did, side by side: the marks are the chart's, and the rovers' in the picture. */
export function RoundBar({ lab, keep, pop }: { lab: SearchController; keep: number; pop: number }) {
  const shown = useLab(lab, (l) => {
    const view = l.inView;
    if (!view) return null;
    // Numbers come when a round's rovers have stopped, and stay until the next round's have.
    return view.settled || l.look !== null ? view.round : (l.rounds[view.round.round - 1] ?? null);
  });
  const looking = useLab(lab, (l) => l.look);
  const facts = (() => {
    if (!shown) return null;
    const kept = keptOf(shown, keep);
    return { best: driven(shown, (i) => kept.has(i)), rest: driven(shown, (i) => !kept.has(i)) };
  })();
  return (
    <div className="flex min-h-[2.875rem] items-center gap-3 border-t border-line bg-surface px-3 py-1.5 @max-5xl/lab:min-h-[4.6875rem]" data-reward-bar={looking === null ? "search" : `round-${looking + 1}`}>
      {facts ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-0.5 text-[0.8125rem] font-semibold text-ink-2">
          <span className="whitespace-nowrap text-ink-3 @max-md/lab:basis-full">Drove on average</span>
          <Went mark={<span aria-hidden className="size-2.5 rounded-full bg-accent" />} who={`best ${facts.best.runs}`} metres={facts.best.metres} />
          <Went mark={<span aria-hidden className="size-2.5 rounded-full border-2 border-accent" />} who={`other ${facts.rest.runs}`} metres={facts.rest.metres} />
        </div>
      ) : (
        <span className="text-[0.8125rem] font-semibold text-ink-2">{pop} rovers at once, each with its own kp, kd and speed</span>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {looking === null ? (
          <IconButton label="Skip to the best run" size="sm" onClick={() => lab.skipToEnd()} className="-mr-1.5" data-reward-skip>
            <SkipForward strokeWidth={2.25} />
          </IconButton>
        ) : (
          <>
            <IconButton label="Play this round again" size="sm" onClick={() => lab.lookAt(looking)}>
              <RotateCcw strokeWidth={2.25} />
            </IconButton>
            <Button variant="secondary" size="sm" onClick={() => lab.lookAt(null)} data-reward-back>
              Best run
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function Went({ mark, who, metres }: { mark: ReactNode; who: string; metres: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {mark}
      {who}
      <span className="tabular min-w-[3.4em] font-bold text-ink">{metres.toFixed(1)} m</span>
    </span>
  );
}

/* ---- the result ------------------------------------------------------------------------------------------------- */

/** The score as it stood `t` seconds into the drive. */
function climbed(lab: SearchController): number | null {
  const { found, recording } = lab;
  if (!found || !recording) return null;
  if (lab.t >= recording.duration - 1e-6) return found.score;
  const at = lab.t / 0.5;
  const i = Math.floor(at);
  const from = i === 0 ? 0 : (found.climb[i - 1] ?? found.score);
  const to = found.climb[i] ?? found.score;
  return from + (to - from) * (at - i);
}

/** The score in the strip over the picture, climbing with the drive. */
export function ScoreValue({ lab, best }: { lab: SearchController; /** While the rounds are on: the best so far. */ best: boolean }) {
  const text = useLab(lab, (l) => {
    const value = best ? l.bestSoFar : climbed(l);
    return value === null ? "" : scoreText(value);
  });
  if (text === "") return null;
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap text-xs" data-reward-score={text}>
      <span className="font-semibold text-ink-3">{best ? "Best score so far" : "Score"}</span>
      <span className="tabular inline-block text-right font-bold text-ink" style={{ minWidth: "5ch" }}>
        {text}
      </span>
    </span>
  );
}

function Tile({ label, value, unit }: { label: string; value: string | null; unit?: string }) {
  return (
    <div className="min-w-0" data-reward-tile={label}>
      <div className="text-xs font-semibold text-ink-3">{label}</div>
      <div className="tabular mt-0.5 whitespace-nowrap text-base font-bold leading-tight text-ink">
        {value ?? <span className="text-ink-4">–</span>}
        {value !== null && unit && <span className="ml-1 text-xs font-semibold text-ink-3">{unit}</span>}
      </div>
    </div>
  );
}

/** What the search found: the verdict in words, the settings and what they did, and what the lab has to say about it. */
export function SearchResult({ lab, headline, passed, notes, runs }: { lab: SearchController; /** The verdict, once the drive is over. */ headline: string | null; passed: boolean; notes: readonly string[]; runs: number }) {
  const found = useLab(lab, (l) => l.found);
  const score = useLab(lab, (l) => {
    const value = climbed(l);
    return value === null ? null : scoreText(value);
  });
  const laps = useLab(lab, (l) => (l.found && l.recording ? countUntil(l.recording.laps, l.t) : null));
  return (
    <div className="border-t-2 border-line px-4 py-3.5 @3xl/lab:px-5" data-reward-result={headline === null ? "" : passed ? "passed" : "found"}>
      <div className="flex min-h-6 items-start gap-2 text-[0.9375rem] font-bold leading-6 text-ink" role="status">
        {headline !== null && (passed ? <Check className="mt-1 size-4 shrink-0 text-green" strokeWidth={3} /> : <Flag className="mt-1 size-4 shrink-0 text-accent" strokeWidth={2.5} />)}
        {headline !== null ? <span data-reward-verdict>{headline}</span> : <span className="font-medium text-ink-3">{found ? `The best of ${runs} runs is on the loop now.` : `The best of ${runs} runs shows up here.`}</span>}
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-x-4 gap-y-3 @2xl/lab:grid-cols-6">
        <Tile label="kp" value={found ? found.settings.kp.toFixed(2) : null} />
        <Tile label="kd" value={found ? found.settings.kd.toFixed(2) : null} />
        <Tile label="Speed" value={found ? found.settings.speed.toFixed(3) : null} unit="m/s" />
        <Tile label="Score" value={score} />
        <Tile label="Along the tape" value={headline !== null && found ? found.facts.distance.toFixed(1).replace("-", "\u2212") : null} unit="m" />
        <Tile label="Laps" value={laps === null ? null : String(laps)} />
      </div>
      {notes.length > 0 && (
        <div className="fade-enter mt-3.5 flex flex-col gap-1.5" data-lab-notes>
          {notes.map((note, i) => (
            <div key={i} className="flex min-w-0 gap-2.5 text-[0.875rem] font-medium leading-snug text-ink" role="note" data-lab-note>
              <Info className="mt-px size-[1.125rem] shrink-0 text-accent" strokeWidth={2.5} aria-hidden />
              <div className="min-w-0 flex-1">
                <CodeText text={note} boxed />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---- the searches so far ---------------------------------------------------------------------------------------- */

const NONE: SearchRow[] = [];

export function useSearchList(name: string): SearchRow[] {
  return useSyncExternalStore(
    (listener) => watchList(name, listener),
    () => readList(name),
    () => NONE,
  );
}

/** Every search so far, newest first: a small picture of the best run, what it did, and the first line of its reward. */
export function SearchList({ rows, scene }: { rows: readonly SearchRow[]; scene: RoverScene }) {
  if (rows.length === 0) return null;
  const tape = scene.world.tapes?.[0]?.points ?? [];
  const view = roverView(scene);
  return (
    <div className="border-t-2 border-line px-4 py-3.5 @3xl/lab:px-5" data-reward-list={rows.length}>
      <div className="text-sm font-bold text-ink">Your searches</div>
      <div role="list" className="mt-2.5 grid gap-x-8 gap-y-2.5 @3xl/lab:grid-cols-2">
        {rows.map((row, i) => (
          <div key={`${row.lab}-${row.line}-${rows.length - i}`} role="listitem" className="flex min-w-0 items-center gap-3" data-reward-row={row.kind}>
            <WayThumb tape={tape} way={row.way} view={view} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-sm font-bold leading-snug text-ink">{row.did}</span>
                <span className="tabular shrink-0 text-[0.8125rem] font-semibold text-ink-3">
                  score <span className="font-bold text-ink">{scoreText(row.score)}</span>
                </span>
              </div>
              <div className={cn("mt-0.5 truncate font-mono text-xs text-ink-2")} title={row.line}>
                {row.line}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
