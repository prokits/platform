/**
 * Run a program without a picture: once in each world, as fast as Python goes, and hand back the recordings.
 * For widgets that show many runs at once, or need a run's path before anything is played.
 */
import { Recording } from "./recording";
import { DEFAULT_MAX_TIME, type RunHandle, startRun } from "./runtime";
import type { CheckSpec, LabWorld } from "./types";

export type HeadlessOptions = {
  code: string;
  /** The worlds to run in, one after another. Each may carry its own seed. */
  worlds: LabWorld[];
  checks?: CheckSpec[];
  /** Cap on simulated seconds in each world. Defaults to 60. */
  maxTime?: number;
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
  return startRun(
    { code: options.code, scene: worlds[0].scene, noise: worlds[0].noise, worlds, checks: options.checks ?? [], maxTime: options.maxTime ?? DEFAULT_MAX_TIME, target: "sim" },
    {
      onPhase: (now) => phase?.(now),
      onStarted: (world, layout) => takes[world]?.start(layout),
      onBatch: (batch) => takes[batch.world]?.append(batch),
      onFinished: (world, outcome, duration) => takes[world]?.finish(outcome, duration),
      onDone: (computeMs) => done({ takes, computeMs }),
    },
  );
}
