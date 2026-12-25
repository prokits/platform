/**
 * Run a program without a picture: once in each world, as fast as Python goes, and hand back the recordings.
 * For widgets that show many runs at once, or need a run's path before anything is played.
 */
import { COURSE_TOOLBOX } from "./course-toolbox";
import { Recording } from "./recording";
import { DEFAULT_MAX_TIME, type RunHandle, startRun } from "./runtime";
import { type ToolboxEntry, courseVersions, resolveToolbox, toolboxImports, toolboxStore, usesToolbox } from "./toolbox";
import type { CheckSpec, LabNote, LabWorld, ReportCause } from "./types";

export type HeadlessOptions = {
  code: string;
  /** The worlds to run in, one after another. Each may carry its own seed. */
  worlds: LabWorld[];
  checks?: CheckSpec[];
  /** Cap on simulated seconds in each world. Defaults to 60. */
  maxTime?: number;
  /**
   * The lesson the program runs in ("3.4"), which decides the version of each toolbox function it imports: the
   * newest from an earlier lesson. Without it, the learner's newest. Only matters to a program that imports from `toolbox`.
   */
  lesson?: string | null;
  /** The toolbox to run with, instead of working it out from the program's imports and `lesson`. */
  toolbox?: ToolboxEntry[];
  /** Take every toolbox function from the course, whatever the learner has saved: for a run whose numbers a lesson quotes. */
  courseToolbox?: boolean;
  /** Things to say about each run, as a code lab's `notes`: they come back in each recording's outcome. */
  notes?: LabNote[];
  /** Say why each failed run failed, for a report: see `RunOptions.causes`. */
  causes?: ReportCause[];
  /** Told as each world's run ends, in order, before `done`: for a widget that shows them one by one. */
  each?: (world: number, take: Recording) => void;
};

export type HeadlessResult = {
  /** One finished recording per world, in order. `outcome` says how each ended. */
  takes: Recording[];
  /** Milliseconds Python took for all of them. */
  computeMs: number;
};

/**
 * Start the runs. `done` is called once, when every world has finished (or could not be run: each recording's
 * outcome says so). `phase` reports "starting" while Python is still loading. Stopping means `done` is never called.
 */
export function computeRuns(options: HeadlessOptions, done: (result: HeadlessResult) => void, phase?: (phase: "starting" | "running") => void): RunHandle {
  const worlds = options.worlds;
  const takes = worlds.map(() => new Recording());
  if (worlds.length === 0) {
    let stopped = false;
    queueMicrotask(() => {
      if (!stopped) done({ takes, computeMs: 0 });
    });
    return { stop: () => void (stopped = true) };
  }
  // A program that imports from the toolbox gets what it asks for: the learner's own functions, or the course's.
  const names = toolboxImports(options.code);
  const lesson = options.lesson ?? null;
  const toolbox = options.toolbox ?? (usesToolbox(options.code) ? (options.courseToolbox ? courseVersions(names, lesson, COURSE_TOOLBOX) : resolveToolbox(names, lesson, toolboxStore.get(), COURSE_TOOLBOX)).entries : undefined);
  return startRun(
    { code: options.code, scene: worlds[0].scene, noise: worlds[0].noise, worlds, checks: options.checks ?? [], maxTime: options.maxTime ?? DEFAULT_MAX_TIME, target: "sim", toolbox, notes: options.notes, causes: options.causes },
    {
      onPhase: (now) => phase?.(now),
      onStarted: (world, layout) => takes[world]?.start(layout),
      onBatch: (batch) => takes[batch.world]?.append(batch),
      onFinished: (world, outcome, duration) => {
        const take = takes[world];
        if (!take) return;
        take.finish(outcome, duration);
        options.each?.(world, take);
      },
      onDone: (computeMs) => done({ takes, computeMs }),
    },
  );
}
