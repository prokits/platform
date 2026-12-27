"use client";

import { type ReactNode, createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import type { LabFiles } from "@/lib/machine/machine";

/** The one primary thing the learner can do in a step right now, shown on the lesson bar (e.g. "Check answer"). */
export type StepAction = { label: string; disabled: boolean; run: () => void };

export type StepFeedback = { tone: "correct" | "wrong"; text: ReactNode } | null;

export type GateState = { passed: boolean; hint?: string };

export type StepUi = {
  gates: Record<string, GateState>;
  actions: Record<string, StepAction>;
  feedback: StepFeedback;
};

export const EMPTY_STEP_UI: StepUi = { gates: {}, actions: {}, feedback: null };

/** Stable functions a step hands to the interactives inside it. */
export type StepApi = {
  index: number;
  registerGate: (id: string, hint?: string) => void;
  unregisterGate: (id: string) => void;
  setGate: (id: string, passed: boolean) => void;
  setAction: (id: string, action: StepAction | null) => void;
  setFeedback: (feedback: StepFeedback) => void;
};

export type StepStatus = {
  /** True for the step the learner is on: the last one revealed in an unfinished lesson. */
  current: boolean;
  /** True once the learner has moved past this step. */
  done: boolean;
  ui: StepUi;
};

export const StepApiContext = createContext<StepApi | null>(null);
export const StepStatusContext = createContext<StepStatus | null>(null);

/** Read whether the enclosing step is the one the learner is on. Outside a lesson, returns null. */
export function useStepStatus(): StepStatus | null {
  return useContext(StepStatusContext);
}

export type Gate = {
  /** True once the learner has done what this gate asks. */
  passed: boolean;
  /** Call when the learner achieves the goal. Safe to call repeatedly. */
  pass: () => void;
  /** Lock again (rarely needed). */
  reset: () => void;
};

/**
 * Hold the lesson's Continue button until the learner does something.
 *
 *   const gate = useGate({ hint: "Drive the rover onto the pad" });
 *   useEffect(() => { if (reached) gate.pass(); }, [reached, gate]);
 *
 * The hint is shown on the lesson bar while the gate is closed. Learners can always skip, so a gate
 * should mark real understanding, not busywork. Outside a lesson this is a harmless local flag.
 */
export function useGate(options: { hint?: string } = {}): Gate {
  const api = useContext(StepApiContext);
  const status = useContext(StepStatusContext);
  const id = useId();
  const [local, setLocal] = useState(false);
  const { hint } = options;

  useEffect(() => {
    if (!api) return;
    api.registerGate(id, hint);
    return () => api.unregisterGate(id);
  }, [api, id, hint]);

  const passed = api ? (status?.ui.gates[id]?.passed ?? false) : local;

  return useMemo<Gate>(
    () => ({
      passed,
      pass: () => (api ? api.setGate(id, true) : setLocal(true)),
      reset: () => (api ? api.setGate(id, false) : setLocal(false)),
    }),
    [api, id, passed],
  );
}

/**
 * Put a primary action on the lesson bar for the current step (the bar shows it instead of Continue).
 * Pass null when there is nothing to do. Used by quizzes; rarely needed in custom widgets.
 */
export function useStepAction(action: { label: string; disabled?: boolean; onRun: () => void } | null): void {
  const api = useContext(StepApiContext);
  const id = useId();
  const run = useRef(action?.onRun);
  useEffect(() => {
    run.current = action?.onRun;
  });
  const present = action !== null;
  const label = action?.label ?? "";
  const disabled = action?.disabled ?? false;

  useEffect(() => {
    if (!api || !present) return;
    api.setAction(id, { label, disabled, run: () => run.current?.() });
    return () => api.setAction(id, null);
  }, [api, id, present, label, disabled]);
}

/** Show "Correct" / "Not quite" on the lesson bar for the current step. */
export function useStepFeedback(): (feedback: StepFeedback) => void {
  const api = useContext(StepApiContext);
  return useMemo(() => (feedback: StepFeedback) => api?.setFeedback(feedback), [api]);
}

/** Facts about the lesson being shown, provided by the page around the MDX content. */
export type LessonInfo = {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  chapterTitle: string;
  chapterNumber: number;
  lessonNumber: number;
  hardware: boolean;
  /** Slug of the course the lesson belongs to. */
  course: string;
  backHref: string;
  next: { title: string; href: string; chapterTitle: string; newChapter: boolean } | null;
  /** With no lesson after this one: the ids of those the course has out, so its ending counts and offers only them. */
  published?: string[];
  /** Which step each code lab is in, by lab id, so a link to a lab can open the lesson at its step. */
  labs?: Record<string, number>;
  /** The scripts for the lesson's Linux machine, when it has one. */
  lab?: LabFiles;
};

export const LessonInfoContext = createContext<LessonInfo | null>(null);

export function LessonInfoProvider({ info, children }: { info: LessonInfo; children: ReactNode }) {
  return <LessonInfoContext.Provider value={info}>{children}</LessonInfoContext.Provider>;
}
