"use client";

import { LoaderCircle, Lock, Pause, Play, RotateCcw } from "lucide-react";
import { Slider } from "radix-ui";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Wide, useGate } from "@/components/lesson";
import { usePredictionLock } from "@/components/robot/prediction";
import { Disc, Dot, Path, Readout, Readouts, RoverGlyph, Stage, type StageStatus, Trail, World, WorldScene, useConst, useFrame, useReducedMotion, useWorld } from "@/components/stage";
import { Button, IconButton } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { Vec2 } from "@/lib/math/vec";
import {
  type BatchSummary,
  type BatchVariant,
  type BatchVary,
  type LabNote,
  type LabWorld,
  type RoverScene,
  type RunHandle,
  SceneError,
  type SceneInput,
  type Track,
  type CheckSpec,
  batchCopies,
  computeRuns,
  drivenAt,
  lengthText,
  padWord,
  poseAt,
  recordingTrack,
  resolveScene,
  roverParams,
  roverView,
  runBehaviour,
  summarize,
  tileVariants,
  touchingAt,
  trailPieces,
  trailUntil,
  verdictOf,
  withAutopilot,
} from "@/lib/python";
import { type Pose, worldAt } from "@/lib/sim";
import { type BatchProgram, useBatchProgram } from "./batch-program";
import { type BatchReport, TileBatch } from "./batch-tiles";
import { useDelayed, useLessonLabel, useStable, useWarmPython } from "./hooks";
import { CodeText } from "./inline";
import { ErrorCard } from "./output";
import { useSharedLab } from "./registry";

export type BatchRunnerProps = {
  /**
   * The room, exactly as a code lab takes it: a scene name or an override object. Left out with `program={{ lab }}`, the
   * runs are in that lab's own room, with its rover, its noise, its driver (`autopilot`) and its time limit.
   */
  scene?: SceneInput;
  /**
   * What every rover runs: a ready-made behaviour, or `{ lab: "id" }` for the program of a code lab on the page, as it
   * stands when Run is pressed. `fallback` is the program to run while that lab holds no code of its own (a learner who
   * skipped it); the line under the button says when it was used.
   */
  program: BatchProgram;
  /**
   * "lanes" (default): up to four small pictures, one per run. "overlay": one picture with every run's trail in it.
   * "tiles": a small square per run that says whether it passed, a row for each `call`, and one picture for the run chosen.
   */
  layout?: "lanes" | "overlay" | "tiles";
  /** Tiles only. What each run has to do. The checks of the lab in `program` unless given. */
  checks?: CheckSpec[];
  /**
   * Tiles only. A summary over the tiles: how many went well, the give-or-take of that rate, and under the tiles the
   * failures by cause. `"rate"` leaves the causes out. `{ before: "first-delivery" }` puts the rate of the batch that ran
   * that lab's program on the same runs under this one. `{ causes: [{ when, text }] }` names causes of your own.
   */
  report?: BatchReport;
  /** The runs, when they differ by more than chance: another room, the package on board, another seed. Each needs a `label`; a tile can go by its `seed`. */
  variants?: BatchVariant[];
  /** How many copies to run, when `variants` are not listed. Defaults to 20 in an overlay. */
  count?: number;
  /** Small differences between copies, as rovers from the same box have. Each number is a standard deviation. */
  vary?: BatchVary;
  /**
   * Extras in the picture. `ruler`: a measuring tape along the rover's heading. `distances`: how far each lane's rover has
   * driven. `endpoints` (overlay, on unless switched off): a dot where each run ended. `spread` (overlay): the smallest
   * circle round every end point, and how far apart the two farthest are.
   */
  show?: { ruler?: boolean; endpoints?: boolean; spread?: boolean; distances?: boolean };
  /** Cap on simulated seconds for each run. A timed behaviour runs to its end by default, other behaviours for 10 s, Python for 30 s. */
  maxTime?: number;
  /** Copy i runs with seed + i, unless its variant names one. Defaults to 1. */
  seed?: number;
  /** The seeds by name, one per run, in place of seed + i: `seeds={[4, 9, 15]}`. Without `variants` or `count`, one run per seed. */
  seeds?: number[];
  /**
   * A line under each lane about that run, with a value from it: written as a code lab's `notes`, and for Python programs
   * only. `when` is a Python expression over the program's own variables and `sim`; `text` fills in `{...}` as an f-string:
   * `{ when: "reading < 0.3", text: "Stopped on a reading of {reading:.2f} m." }`. The first note that holds is shown.
   */
  notes?: LabNote[];
  /** "ran": hold the lesson's Continue button until the runs have been watched to the end. */
  gate?: "ran";
  /** Lengths in badges and readouts: metres (the default) or centimetres. */
  unit?: "m" | "cm";
  /** What a miss is measured from. "goal" (the default when the room has a pad): the pad nearest the end points. "start": where the rover began. */
  miss?: "goal" | "start";
  /** Inside a `<PredictPanel>` whose guess is `answer: "measured"`: the number to hand back to it, in `unit`. */
  measure?: "worst-miss" | "average-miss" | "spread";
  /** The name in the strip above an overlay. Defaults to the scene's. Lanes are named by their variants' labels. */
  title?: string;
  /** One line under the widget. */
  caption?: ReactNode;
  /** Keep three or four lanes inside the text column, where they stack, instead of letting them run wide. */
  narrow?: boolean;
};

const PYTHON_SECONDS = 30;
const LANE_LIMIT = 4;
const OVERLAY_COUNT = 20;
/** Runs longer than this are played faster than they were driven, s. */
const REAL_TIME_SECONDS = 30;

const SPARE_READY = "The code lab above is still empty, so Run uses a program of ours that parks there.";
const SPARE_RAN = "The code lab was empty, so these ran a program of ours.";

/* -------------------------------------------------------------------------- */
/*  State                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * - idle: nothing has run yet.
 * - computing: the runs are being worked out (Python).
 * - playing: the runs are being shown for the first time.
 * - done: they have been shown to the end. They can be scrubbed and replayed.
 */
type BatchPhase = "idle" | "computing" | "playing" | "done";

/** One batch outside React: the runs, and where playback is in them. Every lane plays from the same clock. */
class BatchController {
  phase: BatchPhase = "idle";
  tracks: Track[] | null = null;
  /** Playback time, s. */
  t = 0;
  duration = 0;
  playing = false;
  /** True while Python itself is still loading. */
  starting = false;
  /** Why the last Run could not happen. */
  problem: string | null = null;
  /** Counts batches watched to the end. */
  finished = 0;
  /** Bumped on every change, including each playback frame. */
  tick = 0;
  private onDone: ((tracks: Track[]) => void) | null = null;

  private handle: RunHandle | null = null;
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

  /** What to do when a batch has been watched to the end. Read then, so it only needs to be current by then. */
  whenDone(onDone: (tracks: Track[]) => void): void {
    this.onDone = onDone;
  }

  /** Show runs that are already worked out. `instant` goes straight to how they ended, for people who asked for less motion. */
  show(tracks: Track[], instant: boolean): void {
    this.handle?.stop();
    this.handle = null;
    this.tracks = tracks;
    this.duration = tracks.reduce((longest, track) => Math.max(longest, track.duration), 0);
    this.problem = null;
    this.starting = false;
    this.t = 0;
    this.phase = "playing";
    this.playing = true;
    if (instant || this.duration === 0) this.end();
    this.emit();
  }

  /** Work the runs out somewhere else, then show them. `start` hands back how to stop. */
  compute(start: (done: (result: Track[] | string) => void, starting: (on: boolean) => void) => RunHandle, instant: boolean): void {
    this.handle?.stop();
    this.problem = null;
    this.phase = "computing";
    this.playing = false;
    const handle = start(
      (result) => {
        if (this.handle !== handle) return;
        this.handle = null;
        if (typeof result === "string") this.fail(result);
        else this.show(result, instant);
      },
      (on) => {
        this.starting = on;
        this.emit();
      },
    );
    this.handle = handle;
    this.emit();
  }

  fail(problem: string): void {
    this.handle?.stop();
    this.handle = null;
    this.problem = problem;
    this.starting = false;
    this.playing = false;
    this.phase = this.tracks && this.finished > 0 ? "done" : "idle";
    this.emit();
  }

  private end(): void {
    this.t = this.duration;
    this.playing = false;
    if (this.phase !== "playing" || !this.tracks) return;
    this.phase = "done";
    this.finished += 1;
    this.onDone?.(this.tracks);
  }

  /** How many times faster than real time it plays: 1 for a short batch, more for one nobody would sit through. */
  get rate(): number {
    let rate = 1;
    while (this.duration / rate > REAL_TIME_SECONDS && rate < 32) rate *= 2;
    return rate;
  }

  /** Called once per animation frame while `playing`. */
  advance(dt: number): void {
    if (!this.playing || !this.tracks) return;
    this.t = Math.min(this.duration, this.t + dt * this.rate);
    if (this.t >= this.duration - 1e-9) this.end();
    this.emit();
  }

  seek(t: number): void {
    if (!this.tracks) return;
    this.t = Math.max(0, Math.min(this.duration, t));
    this.playing = false;
    if (this.t >= this.duration - 1e-9) this.end();
    this.emit();
  }

  toggle(): void {
    if (!this.tracks) return;
    if (this.playing) {
      this.playing = false;
    } else {
      if (this.t >= this.duration - 1e-9) this.t = 0;
      this.playing = true;
    }
    this.emit();
  }

  /** Forget the runs on screen (the room changed under them). */
  reset(): void {
    this.handle?.stop();
    this.handle = null;
    this.tracks = null;
    this.phase = "idle";
    this.t = 0;
    this.duration = 0;
    this.playing = false;
    this.starting = false;
    this.problem = null;
    this.emit();
  }

  dispose(): void {
    this.handle?.stop();
    this.handle = null;
  }
}

function useBatch<T>(batch: BatchController, select: (batch: BatchController) => T): T {
  return useSyncExternalStore(
    batch.subscribe,
    () => select(batch),
    () => select(batch),
  );
}

/** Re-render on every change, including each playback frame. For the things that move. */
const useBatchFrame = (batch: BatchController): number => useBatch(batch, (b) => b.tick);

/* -------------------------------------------------------------------------- */
/*  The widget                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Run one program on several rovers or in several rooms at once: side by side to compare a few, or laid over
 * each other to see how far they spread. The course's answer to "it worked once".
 *
 *   <BatchRunner
 *     scene="pad-strip"
 *     program={{ type: "timed", steps: [[0.5, 0.5, 2]] }}
 *     variants={[{ label: "Empty" }, { label: "Loaded", payload: true }]}
 *     show={{ ruler: true, distances: true }}
 *   />
 */
export function BatchRunner(props: BatchRunnerProps) {
  const { scene: input, layout = "lanes", count, seed, seeds, narrow = false } = props;
  const variants = useStable(props.variants);
  const vary = useStable(props.vary);
  const labId = "lab" in props.program ? props.program.lab : undefined;
  const lab = useSharedLab(labId);
  const setup = lab?.setup;
  const sceneKey = typeof input === "string" ? input : JSON.stringify(input ?? null);
  const resolved = useMemo<{ scene: RoverScene; copies: LabWorld[] } | { problem: string } | "waiting">(() => {
    try {
      if (input === undefined && labId === undefined) return { problem: "A batch needs a scene to run in. It can only be left out when the program is a code lab's: the runs are then in that lab's room." };
      // The lab is not on the page yet, or is not about a rover: the widget says which once it is sure.
      if (input === undefined && !setup) return "waiting";
      // A lab the lesson drives has the same driver wherever its program runs.
      const scene = input === undefined && setup ? setup.scene : (withAutopilot(resolveScene("rover", input), setup?.autopilot) as RoverScene);
      const noise = input === undefined ? setup?.noise : undefined;
      const listed = layout === "tiles" && variants ? tileVariants(variants) : variants;
      const copies = batchCopies(scene, { variants: listed, count: count ?? (seeds ? undefined : layout === "lanes" ? 1 : OVERLAY_COUNT), vary, seed, seeds, noise });
      if (layout === "lanes" && copies.length > LANE_LIMIT) {
        return { problem: `Lanes show up to ${LANE_LIMIT} runs side by side, and this asks for ${copies.length}. Use layout="overlay" to see more of them in one picture.` };
      }
      if (layout === "tiles" && labId === undefined && (props.program as { type?: string }).type !== "python") {
        return { problem: 'Tiles run a Python program and show how its checks came out: program={{ lab: "that-id" }}, or { type: "python", code } with `checks`. A ready-made behaviour goes in lanes or an overlay.' };
      }
      return { scene, copies };
    } catch (error) {
      if (error instanceof SceneError) return { problem: error.message };
      throw error;
    }
    // An inline scene object is new on every render; its JSON says whether it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneKey, variants, vary, count, seed, seeds, layout, labId, setup]);

  if (resolved === "waiting") return <Waiting program={props.program} />;
  if ("problem" in resolved) {
    return (
      <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-4" data-batch-problem>
        <div className="text-sm font-bold text-red">This batch of runs is set up wrong</div>
        <div className="mt-1 text-sm leading-snug text-ink-2">{resolved.problem}</div>
      </div>
    );
  }
  const maxTime = props.maxTime ?? (input === undefined || layout === "tiles" ? setup?.maxTime : undefined);
  if (layout === "tiles") {
    const { program, checks, gate, caption, report } = props;
    return <TileBatch program={program} checks={checks} gate={gate} caption={caption} report={report} maxTime={maxTime ?? PYTHON_SECONDS} base={resolved.scene} copies={resolved.copies} />;
  }
  const body = <Batch {...props} maxTime={maxTime} layout={layout} base={resolved.scene} copies={resolved.copies} />;
  // Three or four pictures side by side need more room than the text column has.
  return layout === "lanes" && resolved.copies.length >= 3 && !narrow ? <Wide>{body}</Wide> : body;
}

/** In place of a batch whose room is a code lab's, until that lab is on the page. Says so when it never comes. */
function Waiting({ program }: { program: BatchProgram }) {
  const { problem } = useBatchProgram(program);
  return (
    <div className="not-prose min-h-24 rounded-xl border-2 border-line bg-surface px-5 py-4" data-batch-waiting>
      {problem && (
        <>
          <div className="text-sm font-bold text-red">This batch of runs is set up wrong</div>
          <div className="mt-1 text-sm leading-snug text-ink-2">{problem}</div>
        </>
      )}
    </div>
  );
}

/** The point a miss is measured from: the pad nearest where the runs ended, or where they began. */
function missTarget(scene: RoverScene, tracks: Track[], miss: "goal" | "start" | undefined): Vec2 | null {
  const goals = scene.world.goals ?? [];
  if (miss === "start") return { x: scene.world.start.x, y: scene.world.start.y };
  if (goals.length === 0 || tracks.length === 0) return null;
  const ends = summarize(tracks, null).ends;
  const mean = { x: ends.reduce((sum, end) => sum + end.x, 0) / ends.length, y: ends.reduce((sum, end) => sum + end.y, 0) / ends.length };
  let nearest = goals[0];
  for (const goal of goals) if (Math.hypot(goal.x - mean.x, goal.y - mean.y) < Math.hypot(nearest.x - mean.x, nearest.y - mean.y)) nearest = goal;
  return { x: nearest.x, y: nearest.y };
}

type Shown = { ruler: boolean; endpoints: boolean; spread: boolean; distances: boolean };

function Batch({
  base,
  copies,
  program,
  layout,
  show,
  maxTime,
  gate,
  unit = "m",
  miss,
  measure,
  title,
  caption,
  notes,
}: Omit<BatchRunnerProps, "scene" | "variants" | "count" | "vary" | "seed" | "seeds" | "narrow" | "layout" | "checks" | "report"> & { base: RoverScene; copies: LabWorld[]; layout: "lanes" | "overlay" }) {
  const batch = useConst(() => new BatchController());
  const root = useRef<HTMLElement>(null);
  const lock = usePredictionLock();
  const instant = useReducedMotion();
  // A program that imports from the toolbox gets the versions this lesson should have.
  const lesson = useLessonLabel();
  const { plan, labId, python, useSpare, problem: noProgram, read } = useBatchProgram(program);
  const [ranSpare, setRanSpare] = useState(false);
  const shown: Shown = { ruler: show?.ruler ?? false, endpoints: show?.endpoints ?? true, spread: show?.spread ?? false, distances: show?.distances ?? false };

  const phase = useBatch(batch, (b) => b.phase);
  const playing = useBatch(batch, (b) => b.playing);
  const starting = useBatch(batch, (b) => b.starting);
  const problem = useBatch(batch, (b) => b.problem);
  const tracks = useBatch(batch, (b) => b.tracks);
  const slow = useDelayed(phase === "computing", 200);

  useFrame((dt) => batch.advance(dt), playing);
  useWarmPython(root, python);
  useEffect(() => () => batch.dispose(), [batch]);

  // Other copies make the runs on screen pictures of somewhere else.
  const ranIn = useRef(copies);
  useEffect(() => {
    if (ranIn.current === copies) return;
    ranIn.current = copies;
    batch.reset();
  }, [copies, batch]);

  const summary = useMemo(() => (tracks ? summarize(tracks, missTarget(base, tracks, miss)) : null), [tracks, base, miss]);

  useEffect(() => {
    batch.whenDone((finished) => {
      const total = summarize(finished, missTarget(base, finished, miss));
      const value = measure === "spread" ? total.spread : measure === "worst-miss" ? total.worstMiss : measure === "average-miss" ? total.averageMiss : NaN;
      if (Number.isFinite(value)) lock.report(unit === "cm" ? Math.round(value * 1000) / 10 : value);
      lock.finish();
    });
  });

  const run = () => {
    if (lock.locked) return;
    if ("lab" in plan || plan.type === "python") {
      const source = read();
      if ("problem" in source) return batch.fail(source.problem);
      setRanSpare(source.spare);
      lock.begin();
      batch.compute(
        (done, loading) =>
          computeRuns(
            { code: source.code, worlds: copies, maxTime: maxTime ?? PYTHON_SECONDS, lesson, notes },
            ({ takes }) => {
              const failed = takes.find((take) => take.outcome?.status === "unavailable");
              done(failed ? (failed.outcome?.error?.message ?? "Python could not load. Check your connection and reload the page.") : takes.map((take, i) => recordingTrack(copies[i], take)));
            },
            (now) => loading(now === "starting"),
          ),
        instant,
      );
      return;
    }
    lock.begin();
    batch.show(runBehaviour(copies, plan, maxTime), instant);
  };

  const error = tracks?.find((track) => track.error)?.error;
  const n = copies.length;
  const hasPads = copies.some((copy) => ((copy.scene as RoverScene).world.goals ?? []).length > 0);
  const pad = padWord(base);

  let message: ReactNode = "";
  let tone = "text-ink-2";
  if (problem) {
    message = problem;
    tone = "text-red";
  } else if (noProgram) {
    message = noProgram;
    tone = "text-red";
  } else if (phase === "computing") {
    message = starting ? "Starting Python. The first run takes a few seconds." : slow ? "Working out the runs." : "";
  } else if (phase === "done" && summary) {
    const parts: string[] = [];
    if (summary.errors > 0) parts.push(summary.errors === n ? "The program stopped with an error." : `The program stopped with an error in ${summary.errors} of ${n} runs.`);
    // An overlay says these in the strip above its picture; lanes have a strip each, so the count goes here.
    else if (hasPads && layout === "lanes") parts.push(n === 1 ? (summary.onPad === 1 ? `It ended on the ${pad}.` : `It did not end on the ${pad}.`) : `${summary.onPad} of ${n} ended on the ${pad}.`);
    if (summary.contact > 0 && layout === "lanes") parts.push(n === 1 ? "It touched something." : `${summary.contact} of ${n} touched something.`);
    if (ranSpare) parts.unshift(SPARE_RAN);
    message = parts.join(" ");
  } else if (phase === "idle") {
    message = lock.locked ? "" : useSpare ? SPARE_READY : labId !== undefined ? "Runs the program from the code lab as it stands now." : "";
  }

  const controls = (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button variant="primary" onClick={run} disabled={lock.locked || phase === "computing" || noProgram !== null} data-batch-run>
          {lock.locked ? (
            <>
              <Lock className="size-4" strokeWidth={2.5} /> {lock.reason}
            </>
          ) : phase === "computing" ? (
            <>
              <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={2.5} /> Working
            </>
          ) : tracks ? (
            <>
              <RotateCcw className="size-4" strokeWidth={2.5} /> Run again
            </>
          ) : (
            <>
              <Play className="size-4 fill-current" strokeWidth={2.5} /> Run
            </>
          )}
        </Button>
        <PlayBar batch={batch} />
      </div>
      <p className={cn("min-h-6 text-[0.9375rem] font-medium leading-6", tone)} role="status" data-batch-message>
        {message}
      </p>
      {error && phase !== "computing" && (
        <div className="-mx-3 -mb-1" data-batch-error>
          <ErrorCard error={error} />
        </div>
      )}
    </div>
  );

  return (
    <figure
      ref={root}
      className="@container/batch not-prose my-0 w-full min-w-0 text-base text-ink"
      data-batch={layout}
      data-phase={phase}
      data-runs={n}
      data-spread={summary ? summary.spread.toFixed(4) : ""}
      data-worst-miss={summary && Number.isFinite(summary.worstMiss) ? summary.worstMiss.toFixed(4) : ""}
    >
      {gate === "ran" && <RanGate batch={batch} />}
      {layout === "overlay" ? (
        <Overlay batch={batch} scene={base} count={n} shown={shown} unit={unit} title={title ?? base.title} controls={controls} summary={summary} hasTarget={miss === "start" || hasPads} />
      ) : (
        <>
          <div className={cn("grid gap-3", n === 2 && "@xl/batch:grid-cols-2", n === 3 && "@4xl/batch:grid-cols-3", n === 4 && "@xl/batch:grid-cols-2 @5xl/batch:grid-cols-4")} data-batch-lanes>
            {copies.map((copy, i) => (
              <Lane key={i} batch={batch} index={i} copy={copy} shown={shown} unit={unit} title={copy.label || title || (copy.scene as RoverScene).title} hasNotes={(notes?.length ?? 0) > 0} />
            ))}
          </div>
          <div className="mt-3 rounded-xl border-2 border-line bg-surface px-4 py-3.5">{controls}</div>
        </>
      )}
      {caption != null && <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">{caption}</figcaption>}
    </figure>
  );
}

/** Holds the lesson's Continue button until a batch has been watched to the end. */
function RanGate({ batch }: { batch: BatchController }) {
  const gate = useGate({ hint: "Run it and watch to the end to continue." });
  const ran = useBatch(batch, (b) => b.finished > 0);
  useEffect(() => {
    if (ran) gate.pass();
  }, [ran, gate]);
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Playback controls                                                         */
/* -------------------------------------------------------------------------- */

/** Play, a timeline to scrub, and the clock. One bar moves every lane. */
function PlayBar({ batch }: { batch: BatchController }) {
  useBatchFrame(batch);
  const usable = batch.tracks !== null && batch.duration > 0;
  const atEnd = usable && batch.t >= batch.duration - 1e-9;
  const step = Math.max(0.01, Math.round(batch.duration / 2) / 100);
  return (
    <div className="flex min-w-40 flex-1 items-center gap-2.5">
      <IconButton label={batch.playing ? "Pause" : atEnd ? "Replay" : "Play"} size="sm" disabled={!usable} onClick={() => batch.toggle()}>
        {batch.playing ? <Pause strokeWidth={2.25} /> : atEnd ? <RotateCcw strokeWidth={2.25} /> : <Play strokeWidth={2.25} />}
      </IconButton>
      <Slider.Root
        value={[usable ? batch.t : 0]}
        min={0}
        max={usable ? batch.duration : 1}
        step={step}
        disabled={!usable}
        onValueChange={([value]) => batch.seek(value)}
        className="group relative flex h-11 min-w-0 flex-1 touch-none select-none items-center data-[disabled]:opacity-60"
      >
        <Slider.Track className="relative h-1.5 grow rounded-full bg-line">
          <Slider.Range className="absolute h-full rounded-full bg-accent" />
        </Slider.Track>
        <Slider.Thumb
          aria-label="Playback position, for every run at once"
          aria-valuetext={`${batch.t.toFixed(1)} of ${batch.duration.toFixed(1)} seconds`}
          className="block size-4 rounded-full bg-raised shadow-[0_0_0_2px_var(--accent)] transition-transform duration-150 ease-out hover:scale-110 active:scale-110 group-data-[disabled]:hidden"
        />
      </Slider.Root>
      <span className="tabular whitespace-nowrap text-xs font-bold text-ink" data-batch-clock>
        {batch.t.toFixed(2)}
        <span className="mx-1 font-semibold text-ink-4">/</span>
        <span className="font-semibold text-ink-3">{batch.duration.toFixed(2)}</span>
        <span className="ml-1 font-semibold text-ink-3">s</span>
        {usable && batch.rate > 1 && (
          <span className="ml-2 font-semibold text-ink-3" data-batch-rate>
            <span aria-hidden>{batch.rate}×</span>
            <span className="sr-only">Played {batch.rate} times faster</span>
          </span>
        )}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Pictures                                                                  */
/* -------------------------------------------------------------------------- */

const viewAspect = (scene: RoverScene, low: number, high: number): number => {
  const view = roverView(scene);
  return Math.min(high, Math.max(low, (view.x[1] - view.x[0]) / (view.y[1] - view.y[0])));
};

/** The trail so far: in one piece, unless somebody picked the rover up on the way. */
const piecesOf = (track: Track, t: number): Vec2[][] => (track.scene.pickup ? trailPieces(trailUntil(track, t)) : [trailUntil(track, t)]);

/** Labels drawn over the floor are cut out of it in the floor's own colour. */
const onMat = { "--sunken": "var(--mat)" } as CSSProperties;

/**
 * A measuring tape printed on the floor beside the rover's path: it starts level with the rover's centre and runs
 * the way the rover faces, with a tick every 10 cm and a number every half metre.
 */
function Ruler({ start, offset, scene }: { start: Pose; offset: number; scene: RoverScene }) {
  const w = useWorld();
  const cos = Math.cos(start.theta);
  const sin = Math.sin(start.theta);
  // To the rover's right, which is down the screen for a rover facing right.
  const side = { x: sin, y: -cos };
  const origin = { x: start.x + side.x * offset, y: start.y + side.y * offset };
  const bounds = scene.world.bounds;
  const inside = (p: Vec2): boolean => p.x >= Math.max(bounds.minX, w.view.x[0]) && p.x <= Math.min(bounds.maxX, w.view.x[1]) && p.y >= Math.max(bounds.minY, w.view.y[0]) && p.y <= Math.min(bounds.maxY, w.view.y[1]);
  let ticks = 0;
  while (ticks < 60 && inside({ x: origin.x + cos * (ticks + 1) * 0.1, y: origin.y + sin * (ticks + 1) * 0.1 })) ticks++;
  if (ticks === 0) return null;
  const fine = w.s(0.1) >= 6;
  const numbered = w.s(0.5) >= 44 ? 5 : 10;
  // On screen: the direction away from the rover.
  const bx = side.x;
  const by = -side.y;
  const at = (i: number) => ({ x: w.x(origin.x + cos * i * 0.1), y: w.y(origin.y + sin * i * 0.1) });
  const from = at(0);
  const to = at(ticks);
  return (
    <g aria-hidden>
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--ink-3)" strokeWidth={1.5} strokeLinecap="round" />
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const major = i % 5 === 0;
        if (!major && !fine) return null;
        const p = at(i);
        const length = major ? 7 : 4;
        const metres = i / 10;
        return (
          <g key={i}>
            <line x1={p.x} y1={p.y} x2={p.x + bx * length} y2={p.y + by * length} stroke="var(--ink-3)" strokeWidth={major ? 1.5 : 1} strokeLinecap="round" />
            {i % numbered === 0 && (
              <text
                x={p.x + bx * 17}
                y={p.y + by * 17}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--ink-2)"
                stroke="var(--mat)"
                strokeWidth={3}
                paintOrder="stroke"
                className="tabular pointer-events-none text-[0.625rem] font-bold"
              >
                {i === 0 ? "0" : `${Number.isInteger(metres) ? metres : metres.toFixed(1)} m`}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** One run in its own small picture: its name and how it ended in the strip above, the rover and its trail below. */
function Lane({ batch, index, copy, shown, unit, title, hasNotes }: { batch: BatchController; index: number; copy: LabWorld; shown: Shown; unit: "m" | "cm"; title: string; hasNotes: boolean }) {
  useBatchFrame(batch);
  const scene = copy.scene as RoverScene;
  const params = useMemo(() => roverParams(scene), [scene]);
  const track = batch.tracks?.[index] ?? null;
  const t = batch.t;
  const pose = track ? poseAt(track, t) : scene.world.start;
  const verdict = useMemo(() => (track ? verdictOf(track, unit) : null), [track, unit]);
  // The badge appears when the picture gets to the moment it is about, and goes again when scrubbed back past it.
  const status: StageStatus | null = verdict && t >= verdict.at - 1e-6 ? { tone: verdict.tone, text: verdict.text } : null;
  const reached = track ? track.goals.filter((goal) => goal.t <= t + 1e-9).map((goal) => goal.id) : [];
  const aspect = viewAspect(scene, 1.6, 2.8);
  // What the batch's notes say about this run, once the picture has got to the end of it.
  const note = track && t >= track.duration - 1e-6 ? track.notes?.[0] : undefined;

  return (
    <div data-batch-lane={index} data-label={title} data-verdict={status?.text ?? ""} data-tone={status?.tone ?? ""} data-note={note ?? ""}>
      <Stage
        title={title}
        status={status}
        aspect={aspect}
        // Stacked on a phone, three or four of these have to fit on about a screen: keep each one short.
        aspectMobile={Math.max(aspect, 2.2)}
        readouts={
          shown.distances || hasNotes ? (
            <>
              {shown.distances && (
                <div className="flex items-baseline gap-2 px-3.5 py-2 text-sm" data-batch-distance>
                  <span className="font-semibold text-ink-3">Distance</span>
                  <span className="tabular font-bold text-ink">{lengthText(track ? drivenAt(track, t) : 0, unit)}</span>
                </div>
              )}
              {/* The line keeps its place while it is empty, so the lanes do not change height when the runs end. */}
              {hasNotes && (
                <div className={cn("min-h-9 px-3.5 py-2 text-[0.8125rem] font-medium leading-snug text-ink", shown.distances && "border-t border-line")} data-batch-note>
                  {note && <CodeText text={note} boxed />}
                </div>
              )}
            </>
          ) : undefined
        }
      >
        <World view={roverView(scene)} grid={false} scaleBar={false} padding={12} label={`${title}. Top view of the rover in the scene “${scene.title}”.`}>
          <g style={onMat}>
            <WorldScene world={worldAt(scene.world, track ? t : 0)} reached={reached} grid={scene.grid ?? 0.1} />
            {shown.ruler && <Ruler start={scene.world.start} offset={params.bodyRadius + 0.07} scene={scene} />}
            {track && piecesOf(track, t).map((piece, i) => <Trail key={i} points={piece} tone="accent" width={2.5} />)}
            <RoverGlyph pose={pose} params={params} bumper={track ? touchingAt(track, t) : false} />
          </g>
        </World>
      </Stage>
    </div>
  );
}

/** Every run in one picture: thin trails, a dot where each rover is, and, at the end, how far apart they finished. */
function Overlay({
  batch,
  scene,
  count: n,
  shown,
  unit,
  title,
  controls,
  summary,
  hasTarget,
}: {
  batch: BatchController;
  /** The room as the author gave it: the one picture every run is drawn in. */
  scene: RoverScene;
  count: number;
  shown: Shown;
  unit: "m" | "cm";
  title: string;
  controls: ReactNode;
  /** What the runs on screen add up to. Null before the first. */
  summary: BatchSummary | null;
  hasTarget: boolean;
}) {
  useBatchFrame(batch);
  const params = useMemo(() => roverParams(scene), [scene]);
  const tracks = batch.tracks;
  const t = batch.t;
  const over = tracks !== null && t >= batch.duration - 1e-9;
  const reached = new Set<string>();
  for (const track of tracks ?? []) for (const goal of track.goals) if (goal.t <= t + 1e-9) reached.add(goal.id);
  const aspect = viewAspect(scene, 1.2, 2.4);
  const result = over ? summary : null;

  let status: StageStatus | null = null;
  // Short, so that a phone's strip has room for all of it beside the title.
  if (result && result.contact > 0) status = { tone: "red", text: `${result.contact} of ${n} hit something` };
  else if (result && (scene.world.goals ?? []).length > 0) status = { tone: result.onPad === n ? "green" : "ink", text: `${result.onPad} of ${n} on the ${padWord(scene)}` };

  const length = (metres: number | undefined): string => (metres === undefined || !Number.isFinite(metres) ? "–" : unit === "cm" ? String(Math.round(metres * 100)) : metres.toFixed(2));
  return (
    <div data-batch-overlay data-verdict={status?.text ?? ""}>
      <Stage
        title={title}
        status={status}
        aspect={aspect}
        aspectMobile={Math.min(aspect, 1.6)}
        controlColumns={1}
        controls={controls}
        readouts={
          shown.spread || hasTarget ? (
            <Readouts>
              {/* Never narrower than their words: on a phone the row wraps to a second line before a label does. */}
              {hasTarget && <Readout label="Worst miss" value={length(result?.worstMiss)} unit={unit} className="min-w-max!" />}
              {hasTarget && <Readout label="Average miss" value={length(result?.averageMiss)} unit={unit} className="min-w-max!" />}
              {shown.spread && <Readout label="End points up to" value={length(result?.spread)} unit={`${unit} apart`} className="min-w-max!" />}
            </Readouts>
          ) : undefined
        }
      >
        <World view={roverView(scene)} grid={false} scaleBar={false} label={`${title}. Top view of ${n} runs of the rover in the scene “${scene.title}”, drawn over each other.`}>
          <g style={onMat}>
            <WorldScene world={worldAt(scene.world, tracks ? t : 0)} reached={reached} grid={scene.grid ?? 0.1} />
            {shown.ruler && <Ruler start={scene.world.start} offset={params.bodyRadius + 0.07} scene={scene} />}
            {tracks ? (
              <>
                {/* Where they all set off from. */}
                <RoverGlyph pose={scene.world.start} params={params} ghost />
                {tracks.map((track, i) => (
                  <g key={i} data-batch-trail>
                    {piecesOf(track, t).map((piece, k) => (
                      <Path key={k} points={piece} tone="accent" width={1.25} opacity={n > 8 ? 0.4 : 0.6} />
                    ))}
                  </g>
                ))}
                {result && shown.spread && result.circle && n > 1 && (
                  <g data-batch-circle>
                    <Disc at={result.circle} radius={Math.max(result.circle.r, 0.012)} tone="ink-2" dashed="5 4" width={1.5} />
                  </g>
                )}
                {(shown.endpoints || !over) &&
                  tracks.map((track, i) => (
                    <g key={i} data-batch-end>
                      <Dot at={poseAt(track, t)} r={n > 30 ? 2.5 : 3.5} tone={track.contactAt !== null && t >= track.contactAt ? "red" : "accent"} />
                    </g>
                  ))}
              </>
            ) : (
              <RoverGlyph pose={scene.world.start} params={params} />
            )}
          </g>
        </World>
      </Stage>
    </div>
  );
}
