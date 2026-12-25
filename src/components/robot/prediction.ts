"use client";

import { createContext, useContext, useEffect, useMemo } from "react";

/**
 * "predict": the learner has not committed yet. "ready": committed, waiting for the learner to press the
 * wrapped widget's own Run. "running": the outcome is being shown. "done": it has been seen.
 */
export type PredictionPhase = "predict" | "ready" | "running" | "done";

export type PredictionContextValue = {
  phase: PredictionPhase;
  run: number;
  drawing: boolean;
  begin: () => void;
  finish: () => void;
  setDrawn: (drawn: boolean) => void;
  claim: () => () => void;
  report: (value: number) => void;
};

export const PredictionContext = createContext<PredictionContextValue | null>(null);
const noop = () => {};

export type Prediction = {
  /** Hold everything still while this is "predict". Show the outcome from "running" on. */
  phase: PredictionPhase;
  /** Counts runs the panel has started, 0 before the first. Restart your simulation when it changes. */
  run: number;
  /** Call once the run has shown its outcome. Safe to call again and again. */
  finish: () => void;
  /** True when the panel asks the learner to draw their prediction on your stage first. */
  drawing: boolean;
  /** Tell the panel whether a drawing exists yet. */
  setDrawn: (drawn: boolean) => void;
  /** True inside a <PredictPanel>: the panel starts the run, so hide your own Run button. */
  managed: boolean;
  /** Tell the panel the number the run measured, for a slider guess whose answer is "measured". */
  report: (value: number) => void;
};

const STANDALONE: Prediction = { phase: "running", run: 0, finish: noop, drawing: false, setDrawn: noop, managed: false, report: noop };

/**
 * For a stage with no Run button of its own inside a <PredictPanel>: it waits while the learner predicts and
 * runs the moment they commit. Outside a panel it reports "running", so the same widget also works alone.
 *
 *   const prediction = usePrediction();
 *   const sim = useRoverSim({ world, controller, running: prediction.phase !== "predict",
 *     onStep: (robot) => { if (robot.time > 12) prediction.finish(); } });
 *   useEffect(() => sim.reset(), [prediction.run]);
 */
export function usePrediction(): Prediction {
  const ctx = useContext(PredictionContext);
  return useMemo<Prediction>(
    () => (ctx ? { phase: ctx.phase, run: ctx.run, finish: ctx.finish, drawing: ctx.drawing, setDrawn: ctx.setDrawn, managed: true, report: ctx.report } : STANDALONE),
    [ctx],
  );
}

export type PredictionLock = {
  /** The widget sits in a panel: what it shows has to wait for a run of this visit, or it would give the answer away. */
  inside: boolean;
  /** True until the learner has committed a prediction: disable your Run button and put `reason` on it. */
  locked: boolean;
  reason: string;
  /** Call when your Run starts. */
  begin: () => void;
  /** Call when the run has shown its outcome. */
  finish: () => void;
  /** Tell the panel the number the run measured, for a slider guess whose answer is "measured". Call it before finish(). */
  report: (value: number) => void;
};

const UNLOCKED: PredictionLock = { inside: false, locked: false, reason: "", begin: noop, finish: noop, report: noop };

/**
 * For a widget with its own Run button (a code lab, a bench, a batch of runs) that may sit inside a
 * <PredictPanel>. The panel then only locks the prediction in; the learner presses your Run to see the outcome.
 *
 *   const lock = usePredictionLock();
 *   <Button disabled={lock.locked} onClick={() => { lock.begin(); start(); }}>{lock.locked ? lock.reason : "Run"}</Button>
 *   // ...and when the run ends: lock.finish()
 */
export function usePredictionLock(): PredictionLock {
  const ctx = useContext(PredictionContext);
  const claim = ctx?.claim;
  useEffect(() => claim?.(), [claim]);
  return useMemo<PredictionLock>(
    () => (ctx ? { inside: true, locked: ctx.phase === "predict", reason: "Make your prediction first", begin: ctx.begin, finish: ctx.finish, report: ctx.report } : UNLOCKED),
    [ctx],
  );
}
