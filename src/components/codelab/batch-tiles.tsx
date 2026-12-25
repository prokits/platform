"use client";

/**
 * `<BatchRunner layout="tiles">`: many runs of one program as a grid of small squares. Each says whether its run
 * passed and what the first check measured, a row for each call; pressing one plays that run in the picture above.
 * The runs are recorded whole, so the picture is the code lab's own: the ghost, the cloud, the pickup and all.
 */
import { Check, LoaderCircle, Lock, Play, RotateCcw, Square, X } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useGate } from "@/components/lesson";
import { usePredictionLock } from "@/components/robot/prediction";
import { type StageStatus, useConst, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type CauseGroup, type CheckSpec, type LabError, type LabWorld, type Recording, type ReportCause, type RoverScene, type RunHandle, type RunNote, type TileResult, computeRuns, keepReport, readReport, reportOf, courseVersions, resolveToolbox, COURSE_TOOLBOX, runNote, tileResult, tileRows, toolboxImports, toolboxStore } from "@/lib/python";
import { type BatchProgram, useBatchProgram } from "./batch-program";
import { useDelayed, useLessonLabel, useStable, useWarmPython } from "./hooks";
import { CodeText } from "./inline";
import { ErrorCard } from "./output";
import { Player } from "./playback";
import type { TimeFlag } from "./recorder";
import { DeckRow, RecorderDeck } from "./recorder-deck";
import { useStored, writeStored } from "./replay-run";
import { CauseBadge, CauseList, REPORT_STORE, ReportHead, ReportTiles, reportWords } from "./report";

/** A run of a minute is watched in a quarter of one, unless the learner asks for less hurry. */
const SPEEDS = [1, 4, 16] as const;
const FIRST_SPEED = 4;

/** The runs of one press of the button, outside React: they arrive one at a time from the worker. */
class Tiles {
  phase: "idle" | "computing" | "done" = "idle";
  takes: (Recording | null)[] = [];
  results: (TileResult | null)[] = [];
  /** Runs that have ended. */
  count = 0;
  /** True while Python itself is still loading. */
  starting = false;
  stopped = false;
  problem: string | null = null;
  /** The program that ran was the lesson's own, in place of an empty lab. */
  spare = false;
  /** Presses that ran to the end. */
  finished = 0;
  /** One run being made again to be watched, of a report from an earlier visit. -1 when none is. */
  fetching = -1;
  tick = 0;
  private handle: RunHandle | null = null;
  private fetched: RunHandle | null = null;
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    this.tick += 1;
    for (const listener of [...this.listeners]) listener();
  }

  fail(problem: string): void {
    this.problem = problem;
    this.emit();
  }

  /** Make one run again, and say when its recording is there. */
  fetch(run: number, begin: (done: (take: Recording) => void) => RunHandle, ready: (take: Recording) => void): void {
    this.fetched?.stop();
    this.fetching = run;
    this.problem = null;
    this.fetched = begin((take) => {
      this.fetched = null;
      this.fetching = -1;
      if (take.layout) ready(take);
      else this.problem = take.outcome?.error?.message ?? "Python could not load. Check your connection and reload the page.";
      this.emit();
    });
    this.emit();
  }

  start(total: number, spare: boolean, begin: (each: (world: number, take: Recording) => void, done: () => void, loading: (on: boolean) => void) => RunHandle, ended: () => void): void {
    this.dispose();
    this.phase = "computing";
    this.takes = Array.from({ length: total }, () => null);
    this.results = Array.from({ length: total }, () => null);
    this.count = 0;
    this.stopped = false;
    this.problem = null;
    this.spare = spare;
    const mine = begin(
      (world, take) => {
        if (this.handle !== mine) return;
        if (take.outcome?.status === "unavailable") {
          this.problem = take.outcome.error?.message ?? "Python could not load. Check your connection and reload the page.";
          return;
        }
        this.takes[world] = take;
        this.results[world] = tileResult(take);
        this.count += 1;
        this.emit();
      },
      () => {
        if (this.handle !== mine) return;
        this.handle = null;
        this.starting = false;
        this.phase = this.problem ? "idle" : "done";
        if (!this.problem) {
          this.finished += 1;
          ended();
        }
        this.emit();
      },
      (on) => {
        this.starting = on;
        this.emit();
      },
    );
    this.handle = mine;
    this.emit();
  }

  /** Stop where it is. The runs that have ended stay. */
  stop(): void {
    if (this.phase !== "computing") return;
    this.handle?.stop();
    this.handle = null;
    this.starting = false;
    this.stopped = true;
    this.phase = this.count > 0 ? "done" : "idle";
    this.emit();
  }

  reset(): void {
    this.dispose();
    this.phase = "idle";
    this.takes = [];
    this.results = [];
    this.count = 0;
    this.starting = false;
    this.stopped = false;
    this.problem = null;
    this.emit();
  }

  dispose(): void {
    this.handle?.stop();
    this.handle = null;
    this.fetched?.stop();
    this.fetched = null;
    this.fetching = -1;
  }
}

/**
 * The report on a batch of tiles: how many went well, how far that rate can wander, and the failures by cause.
 * - `true`: all of it.
 * - `"rate"`: the rate and the tiles, without the causes: for a step that comes before the one about them.
 * - `causes`: causes of the lesson's own, tried in order before the lab's: Python on `sim`, as a code lab's `notes`.
 * - `before`: the id of the code lab whose program ran on the same runs before a change. Its rate goes under this one.
 */
export type BatchReport = boolean | "rate" | { causes?: ReportCause[]; before?: string };

export type TileBatchProps = {
  program: BatchProgram;
  /** What each run has to do. The lab's checks unless given. */
  checks?: CheckSpec[];
  gate?: "ran";
  caption?: ReactNode;
  maxTime: number;
  base: RoverScene;
  copies: LabWorld[];
  report?: BatchReport;
};

const NO_NOTES: readonly RunNote[] = [];

export function TileBatch({ program, checks, gate, caption, maxTime, base, copies, report: rawReport = false }: TileBatchProps) {
  const tiles = useConst(() => new Tiles());
  const player = useConst(() => {
    const made = new Player();
    made.speed = FIRST_SPEED;
    return made;
  });
  const root = useRef<HTMLElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const lock = usePredictionLock();
  const reduced = useReducedMotion();
  const lesson = useLessonLabel();
  const { labId, lab, python, useSpare, problem: noProgram, read } = useBatchProgram(program);
  const judged = checks ?? lab?.setup?.checks;
  const [chosen, setChosen] = useState(0);
  const rows = useMemo(() => tileRows(copies), [copies]);
  const asked = useStable(rawReport);
  const reported = asked !== false;
  const causes = !reported ? undefined : typeof asked === "object" ? (asked.causes ?? []) : [];
  const words = reportWords(base);
  const names = useMemo(() => copies.map((copy, i) => copy.label || `Run ${i + 1}`), [copies]);
  // A report is kept in the browser with the program it is about, so a reload brings it back and any run of it can be watched.
  const store = reported && labId !== undefined ? REPORT_STORE + labId : null;
  const stored = useStored(store);
  const compared = typeof asked === "object" ? asked.before : undefined;
  const other = useStored(compared === undefined ? null : REPORT_STORE + compared);

  useSyncExternalStore(
    tiles.subscribe,
    () => tiles.tick,
    () => tiles.tick,
  );
  useWarmPython(root, python);
  useEffect(() => () => tiles.dispose(), [tiles]);

  // Other runs make the ones on screen pictures of somewhere else.
  const ranIn = useRef(copies);
  useEffect(() => {
    if (ranIn.current === copies) return;
    ranIn.current = copies;
    tiles.reset();
    player.load(null);
  }, [copies, tiles, player]);

  /** The report of an earlier visit, or of the same batch in an earlier step, while this one has run nothing itself. */
  const kept = useMemo(() => {
    const one = readReport(stored);
    return one && one.notes.length > 0 && one.labels.join("\n") === names.join("\n") ? one : null;
  }, [stored, names]);
  const before = useMemo(() => {
    if (compared === undefined) return null;
    const one = readReport(other);
    return one && one.notes.length > 0 && one.labels.join("\n") === names.join("\n") ? one : null;
  }, [compared, other, names]);
  const ranHere = tiles.phase !== "idle";
  // Inside a <PredictPanel>, an earlier visit's report would give the answer away.
  const recalled = !ranHere && !lock.inside ? kept : null;
  const notes: readonly (RunNote | null)[] = !reported ? NO_NOTES : ranHere ? tiles.takes.map(runNote) : (recalled?.notes ?? copies.map(() => null));
  const known = before?.known ?? kept?.known;
  const report = reportOf(notes, known);

  const total = copies.length;
  const computing = tiles.phase === "computing";
  const slow = useDelayed(computing, 200);
  // A shorter list of runs than before leaves the choice past its end.
  const shown = Math.min(chosen, total - 1);
  const copy = copies[shown];
  const result = tiles.results[shown] ?? null;
  const passed = tiles.results.filter((one) => one?.passed).length;

  const run = () => {
    if (lock.locked) return;
    const source = read();
    if ("problem" in source) return tiles.fail(source.problem);
    lock.begin();
    player.load(null);
    tiles.start(
      total,
      source.spare,
      (each, done, loading) =>
        computeRuns(
          {
            code: source.code,
            worlds: copies,
            checks: judged ?? [],
            maxTime,
            lesson,
            courseToolbox: lab?.setup?.courseToolbox,
            causes,
            each: (world, take) => {
              each(world, take);
              // The run in the picture is shown as it ended until the learner plays it.
              if (world === shown && take.layout) player.load(take, Infinity);
            },
          },
          done,
          (phase) => loading(phase === "starting"),
        ),
      () => {
        const ran = tiles.takes.map(runNote);
        lock.report(ran.filter((note) => note?.passed).length);
        lock.finish();
        if (store === null || ran.some((note) => note === null)) return;
        const imports = toolboxImports(source.code);
        const toolbox = imports.length === 0 ? undefined : (lab?.setup?.courseToolbox ? courseVersions(imports, lesson, COURSE_TOOLBOX) : resolveToolbox(imports, lesson, toolboxStore.get(), COURSE_TOOLBOX)).entries;
        writeStored(store, JSON.stringify(keepReport(readReport(stored), { labels: names, notes: ran as RunNote[], code: source.code, toolbox })));
      },
    );
  };

  /** Put a run in the picture and play it. One from an earlier visit is worked out again first: the same program in the same place does the same. */
  const choose = (i: number) => {
    const take = tiles.takes[i];
    if (take) return watch(i, take);
    if (!recalled) return;
    const { code, toolbox } = recalled;
    tiles.fetch(
      i,
      (done) => computeRuns({ code, toolbox, worlds: [copies[i]], checks: judged ?? [], maxTime, lesson, causes }, ({ takes }) => done(takes[0])),
      (made) => watch(i, made),
    );
  };

  const watch = (i: number, take: Recording) => {
    setChosen(i);
    player.load(take);
    if (reduced) player.finish();
    else {
      player.seek(0);
      player.play();
    }
    deck.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  };

  const told = notes[shown] ?? null;
  const inPicture = useSyncExternalStore(
    player.subscribe,
    () => player.recording !== null,
    () => false,
  );
  /** Where it went wrong, on the timeline. */
  const flags: TimeFlag[] | undefined = told?.at === undefined ? undefined : [{ t: told.at, tone: "red" }];
  const error: LabError | undefined = tiles.takes.find((take) => take?.outcome?.error && take.outcome.status !== "stopped")?.outcome?.error;
  const status: StageStatus | null = reported ? (told && inPicture ? { tone: told.passed ? "green" : "red", text: told.passed ? capital(words.done) : `Not ${words.done}` } : null) : result ? { tone: result.passed ? "green" : "red", text: result.value || (result.passed ? "Passed" : "Did not pass") } : null;

  let message = "";
  let tone = "text-ink-2";
  if (tiles.problem ?? noProgram) {
    message = (tiles.problem ?? noProgram) as string;
    tone = "text-red";
  } else if (computing) {
    message = tiles.starting ? "Starting Python. The first run takes a few seconds." : slow ? `Run ${Math.min(total, tiles.count + 1)} of ${total}` : "";
  } else if (tiles.phase === "done") {
    message = `${tiles.stopped ? `Stopped after ${tiles.count} of ${total}. ` : ""}${tiles.spare ? "The code lab was empty, so these ran a program of ours. " : ""}${reported ? "" : `${passed} of ${tiles.count} passed.`}`;
  } else if (!lock.locked) {
    message = useSpare ? "The code lab above is still empty, so Run uses a program of ours." : labId !== undefined ? "Runs the program from the code lab as it stands now." : "";
  }

  return (
    <figure ref={root} className="@container/tiles not-prose my-0 w-full min-w-0 text-base text-ink" data-batch="tiles" data-phase={tiles.phase} data-runs={total} data-passed={tiles.phase === "done" ? passed : ""}>
      {gate === "ran" && <RanGate tiles={tiles} before={recalled !== null} />}
      <RecorderDeck
        frame={deck}
        player={player}
        scene={copy.scene}
        mode="replay"
        lanes={[]}
        speeds={SPEEDS}
        flags={inPicture ? flags : undefined}
        title={copy.label || base.title}
        status={status}
      >
        <DeckRow className="min-h-12 text-[0.8125rem] font-medium leading-snug" data-tile-said="">
          {reported ? (
            told && inPicture ? (
              <Told take={player.recording!} group={typeof asked === "string" ? undefined : report.groups.find((one) => one.runs.includes(shown))} />
            ) : (
              <span className="text-ink-3">{report.done > 0 ? `Press a tile below to watch its ${words.noun} here.` : `Each tile below is one ${words.noun}. Run them all, then press one to watch it here.`}</span>
            )
          ) : result ? (
            <CodeText text={result.said} boxed />
          ) : (
            <span className="text-ink-3">{tiles.count > 0 ? "This run has not finished." : "Each square below is one run. Press one to watch it here."}</span>
          )}
        </DeckRow>
      </RecorderDeck>

      <div className="mt-3 rounded-xl border-2 border-line bg-surface px-3.5 py-3.5 @xl/tiles:px-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {computing ? (
            <Button onClick={() => tiles.stop()} data-batch-stop>
              <Square className="size-3.5 fill-current" strokeWidth={2.5} /> Stop
            </Button>
          ) : (
            <Button variant="primary" onClick={run} disabled={lock.locked || noProgram !== null} data-batch-run>
              {lock.locked ? (
                <>
                  <Lock className="size-4" strokeWidth={2.5} /> {lock.reason}
                </>
              ) : (
                <>
                  {tiles.phase === "done" || recalled ? <RotateCcw className="size-4" strokeWidth={2.5} /> : <Play className="size-4 fill-current" strokeWidth={2.5} />} {tiles.phase === "done" || recalled ? "Run again" : `Run all ${total}`}
                </>
              )}
            </Button>
          )}
          <p className={cn("tabular min-w-0 flex-1 text-[0.9375rem] font-medium leading-6", tone)} role={computing ? undefined : "status"} data-batch-message>
            {message}
          </p>
        </div>
        <div
          className={cn("mt-3 h-1.5 overflow-hidden rounded-full", computing ? "bg-line" : "bg-transparent")}
          {...(computing ? { role: "progressbar", "aria-label": "Runs finished", "aria-valuemin": 0, "aria-valuemax": total, "aria-valuenow": tiles.count } : { "aria-hidden": true })}
        >
          {computing && <div className="h-full origin-left rounded-full bg-accent transition-transform duration-200 ease-out" style={{ transform: `scaleX(${tiles.count / total})` }} />}
        </div>
        {error && !computing && !reported && (
          <div className="-mx-3 mt-2">
            <ErrorCard error={error} />
          </div>
        )}
        {reported ? (
          <div className="@container/report mt-2">
            <ReportHead report={report} words={words} notes={notes} before={before?.notes} />
            <ReportTiles
              className="mt-3"
              names={names}
              notes={notes}
              report={report}
              badges={!computing && typeof asked !== "string"}
              now={computing && !tiles.starting ? tiles.count : -1}
              loading={tiles.fetching}
              chosen={inPicture ? shown : -1}
              onPlay={choose}
            />
            {!computing && typeof asked !== "string" && <CauseList className="mt-4" report={report} before={before?.notes} known={known} words={words} names={names} chosen={inPicture ? shown : -1} onPlay={choose} />}
          </div>
        ) : (
          <div className="mt-2 flex flex-col gap-3.5">
            {rows.map((row) => (
              <Row key={row.name} name={row.name} call={row.call} runs={row.runs} copies={copies} tiles={tiles} shown={tiles.count > 0 ? shown : -1} choose={choose} />
            ))}
          </div>
        )}
      </div>
      {caption != null && <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">{caption}</figcaption>}
    </figure>
  );
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** What became of the run in the picture: its cause with the badge its tiles carry, and what the run itself said. */
function Told({ take, group }: { take: Recording; /** Left out where the causes are not told yet. */ group?: CauseGroup }) {
  // Of an error, what is wrong. The kind of error and the line it was on are for whoever is mending the program.
  const said = take.outcome?.error?.message.replace(/^In .*?, line \d+: /, "") ?? tileResult(take)?.said;
  if (!group) return <CodeText text={said ?? ""} boxed />;
  return (
    <span className="flex items-start gap-2">
      <CauseBadge group={group} className="mt-px" />
      <span className="min-w-0 flex-1">
        <span className="font-bold text-ink">{group.cause}.</span> {said && <CodeText text={said} boxed />}
      </span>
    </span>
  );
}

/** Holds the lesson's Continue button until every run has ended, in this visit or, for a report, in an earlier one. */
function RanGate({ tiles, before }: { tiles: Tiles; before: boolean }) {
  const gate = useGate({ hint: "Run them all to continue." });
  const ran = useSyncExternalStore(
    tiles.subscribe,
    () => tiles.finished > 0,
    () => false,
  );
  useEffect(() => {
    if (ran || before) gate.pass();
  }, [ran, before, gate]);
  return null;
}

/** One row: what its runs have in common, how many passed once all have ended, and a square for each. */
function Row({ name, call, runs, copies, tiles, shown, choose }: { name: string; call: boolean; runs: number[]; copies: LabWorld[]; tiles: Tiles; shown: number; choose: (i: number) => void }) {
  const over = runs.every((i) => tiles.results[i]);
  const passed = runs.filter((i) => tiles.results[i]?.passed).length;
  // The run being worked out now: they go in order.
  const now = tiles.phase === "computing" && !tiles.starting ? tiles.count : -1;
  return (
    <div role="group" aria-label={name} data-tile-row={name}>
      <div className="flex min-h-6 items-baseline justify-between gap-3">
        <span className={cn("min-w-0 truncate text-[0.8125rem] font-semibold text-ink-2", call && "font-mono font-medium text-ink")}>{name}</span>
        <span className="tabular shrink-0 text-[0.8125rem] font-bold text-ink" data-tile-count>
          {over ? `${passed} of ${runs.length}` : ""}
        </span>
      </div>
      {/* Five across on a phone, so that a finger can hit one; ten where there is room. */}
      <div className="mt-1 grid grid-cols-5 gap-1.5 @xl/tiles:grid-cols-10">
        {runs.map((i) => {
          const result = tiles.results[i] ?? null;
          const selected = i === shown;
          const said = !result ? (i === now ? "running" : "not run yet") : `${result.passed ? "passed" : "did not pass"}${result.value ? `, ${result.value}` : ""}`;
          return (
            <button
              key={i}
              type="button"
              disabled={!result}
              aria-pressed={selected}
              aria-label={`${copies[i].label || `Run ${i + 1}`}: ${said}`}
              title={copies[i].label || undefined}
              onClick={() => choose(i)}
              data-tile={result ? (result.passed ? "pass" : "fail") : "pending"}
              className={cn(
                "flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md text-xs font-bold leading-none",
                "transition-[background-color,box-shadow,transform] duration-150 ease-out enabled:active:scale-[0.96]",
                !result ? "bg-sunken" : result.passed ? "bg-green-soft text-ink enabled:hover:shadow-[inset_0_0_0_1.5px_var(--green)]" : "bg-red-soft text-ink enabled:hover:shadow-[inset_0_0_0_1.5px_var(--red)]",
                selected && "shadow-[inset_0_0_0_2px_var(--ink)] enabled:hover:shadow-[inset_0_0_0_2px_var(--ink)]",
              )}
            >
              {result ? (
                <span className="animate-pop-in motion-reduce:animate-none" aria-hidden>
                  {result.passed ? <Check className="size-4 text-green" strokeWidth={3} /> : <X className="size-4 text-red" strokeWidth={3} />}
                </span>
              ) : i === now ? (
                <LoaderCircle className="size-4 animate-spin text-ink-3 motion-reduce:animate-none" strokeWidth={2.5} aria-hidden />
              ) : null}
              {result?.value && <span className="tabular max-w-full truncate px-0.5">{result.value}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
