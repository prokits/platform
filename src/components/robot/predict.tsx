"use client";

import { Check, Play, RotateCcw, X } from "lucide-react";
import { type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { useGate, useStepAction, useStepFeedback, useStepStatus } from "@/components/lesson";
import { LessonInfoContext, StepApiContext } from "@/components/lesson/context";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import type { SceneInput } from "@/lib/python/types";
import type { Behaviour } from "@/lib/sim/behaviours";
import { DriveRoom } from "./drive-room";
import { type PredictionContextValue, type PredictionPhase, PredictionContext } from "./prediction";

const noop = () => {};

export type PredictOption = {
  label: string;
  /** Mark the outcome that really happens. Exactly one option has it. */
  correct?: boolean;
  /** Shown under this option after the run, if the learner chose it. For a wrong one: what would have to be true for it to happen. */
  feedback?: string;
};

export type PredictGuess = {
  /** What the number is, for example "Where it stops". */
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** What the run will measure. "measured" takes the number the wrapped widget reports when it has run. */
  answer: number | "measured";
  /** A guess within this much of the answer counts as right. */
  tolerance: number;
};

export type PredictPanelProps = {
  /** The stage that shows the outcome: a widget that reads usePrediction() or usePredictionLock(). */
  children?: ReactNode;
  /** Or, in place of children, let the panel make the stage: a room, and what the rover does in it once the prediction is locked in. */
  scene?: SceneInput;
  /** What the rover in `scene` does. */
  behaviour?: Behaviour;
  /** Put the package on the rover in `scene`. */
  payload?: boolean;
  /** What the learner is asked to predict. */
  question: ReactNode;
  /** A single choice between outcomes. */
  options?: PredictOption[];
  /** Or a number, guessed on a slider. */
  guess?: PredictGuess;
  /** Or a path drawn on the stage (the stage must support it; see DrawPrediction). */
  draw?: boolean;
  /** Shown after the run, whatever was predicted: why it happened. */
  explain?: ReactNode;
  /** "ran" (default): the step opens once the run has been seen. "committed": as soon as the prediction is locked in. */
  gate?: "ran" | "committed";
  /** The run counts as seen after this many seconds, in case the stage never calls finish(). Defaults to 30. */
  duration?: number;
};

const STORE = "setpoint:predictions";

function remember(key: string, entry: { choice: string; correct: boolean }): void {
  try {
    const all = JSON.parse(window.localStorage.getItem(STORE) ?? "{}") as Record<string, unknown>;
    all[key] = { ...entry, at: new Date().toISOString() };
    window.localStorage.setItem(STORE, JSON.stringify(all));
  } catch {
    // Storage is blocked or full: the lesson works the same without the record.
  }
}

function scrollToStage(el: HTMLElement | null): void {
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el?.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
}

/**
 * Predict, then run. The learner commits to an outcome before anything moves, then watches what happens.
 * Being wrong is expected and never blocks: the run is the feedback.
 *
 *   <PredictPanel
 *     question="What will the rover do when it gets close to the crate?"
 *     options={[
 *       { label: "Drive straight into it", feedback: "It would, if it could not measure the gap." },
 *       { label: "Turn away before it touches", correct: true },
 *     ]}
 *     explain="It measures the distance ahead and turns when that number gets small."
 *   >
 *     <DriveRoom scene="first-room" control="auto" behaviour={{ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }} />
 *   </PredictPanel>
 */
export function PredictPanel({ children, scene, behaviour, payload, question, options, guess, draw = false, explain, gate: gateOn = "ran", duration = 30 }: PredictPanelProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [guessed, setGuessed] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [measured, setMeasured] = useState<number | null>(null);
  const [phase, setPhase] = useState<PredictionPhase>("predict");
  const [run, setRun] = useState(0);
  // True from the end of the first run on: later replays do not hide the outcome again.
  const [seen, setSeen] = useState(false);
  // Widgets inside that have their own Run button. With one present, the panel locks in and they run.
  const [manual, setManual] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const status = useStepStatus();
  const step = useContext(StepApiContext);
  const lesson = useContext(LessonInfoContext);
  const gate = useGate({ hint: draw ? "Draw the path you expect, then run it." : guess ? "Set your guess, then run it." : "Pick what you think will happen, then run it." });
  const setFeedback = useStepFeedback();
  const onBar = status?.current ?? false;

  const correctIndex = options?.findIndex((o) => o.correct) ?? -1;
  const guessValue = guessed ?? (guess ? guess.min : 0);
  // The number the guess is judged against: given by the author, or reported by the run.
  const answer = guess ? (guess.answer === "measured" ? measured : guess.answer) : null;
  const right = options ? selected !== null && selected === correctIndex : guess ? guessed !== null && answer !== null && Math.abs(guessed - answer) <= guess.tolerance : false;
  const judged = Boolean(options || (guess && answer !== null));
  const chosen = (!options || selected !== null) && (!guess || guessed !== null) && (!draw || drawn);

  const finish = useCallback(() => setPhase((p) => (p === "running" || p === "ready" ? "done" : p)), []);
  const begin = useCallback(() => {
    setPhase((p) => (p === "predict" ? p : "running"));
    setRun((n) => n + 1);
  }, []);
  const claim = useCallback(() => {
    setManual((n) => n + 1);
    return () => setManual((n) => n - 1);
  }, []);

  if (phase === "done" && !seen) setSeen(true);
  // The first run's end opens the step and says so, once.
  const told = useRef(false);
  useEffect(() => {
    if (!seen || told.current) return;
    told.current = true;
    gate.pass();
    if (judged && right) setFeedback({ tone: "correct", text: "You predicted it" });
  }, [seen, judged, right, gate, setFeedback]);

  useEffect(() => {
    if (phase !== "running" || manual > 0) return;
    const timer = window.setTimeout(finish, duration * 1000);
    return () => window.clearTimeout(timer);
  }, [phase, run, manual, duration, finish]);

  const commit = useCallback(() => {
    if (!chosen || phase !== "predict") return;
    const choice = options && selected !== null ? options[selected].label : guess && guessed !== null ? `${guessed} ${guess.unit}` : "drawing";
    remember(`${lesson?.id ?? "preview"}#${step?.index ?? 0}`, { choice, correct: right });
    if (gateOn === "committed") gate.pass();
    if (manual > 0) {
      setPhase("ready");
    } else {
      setRun((n) => n + 1);
      setPhase("running");
    }
    scrollToStage(stage.current);
  }, [chosen, phase, options, selected, guess, guessed, lesson, step, right, gateOn, gate, manual]);

  const again = useCallback(() => {
    setRun((n) => n + 1);
    setPhase("running");
    scrollToStage(stage.current);
  }, []);

  const commitLabel = manual > 0 ? "Lock it in" : "Lock in and run";
  const action =
    phase === "predict"
      ? { label: commitLabel, disabled: !chosen, onRun: commit }
      : phase === "running" && manual === 0 && !seen
        ? { label: "Running", disabled: true, onRun: noop }
        : null;
  useStepAction(onBar ? action : null);

  // Number keys pick an option while this is the active question.
  const optionCount = options?.length ?? 0;
  useEffect(() => {
    if (!onBar || phase !== "predict" || optionCount === 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable || target.closest(".cm-editor"))) return;
      const n = Number(event.key);
      if (!Number.isInteger(n) || n < 1 || n > optionCount) return;
      event.preventDefault();
      setSelected(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBar, phase, optionCount]);

  const value = useMemo<PredictionContextValue>(() => ({ phase, run, drawing: draw, begin, finish, setDrawn, claim, report: setMeasured }), [phase, run, draw, begin, finish, claim]);
  const locked = phase !== "predict";
  const reveal = phase === "done" || seen;

  return (
    <PredictionContext.Provider value={value}>
      <div className="flex flex-col gap-4" role="group" data-predict={phase}>
        <div className="text-[1.1875rem] font-bold leading-snug text-pretty">{question}</div>
        {draw && phase === "predict" && <p className="-mt-2 text-[0.9375rem] font-medium text-ink-3">Draw the path you expect on the picture.</p>}
        <div ref={stage} className="scroll-mb-32 scroll-mt-24">
          {children ?? (scene !== undefined && <DriveRoom scene={scene} control="auto" behaviour={behaviour} payload={payload} show={{ range: behaviour?.type === "wander" || behaviour?.type === "stop-at" }} />)}
        </div>

        {options && (
          <div className="flex flex-col gap-3 text-[1.0625rem] leading-relaxed" role="radiogroup" aria-label="Your prediction">
            {options.map((option, i) => {
              const picked = selected === i;
              const showRight = reveal && i === correctIndex;
              const showWrong = reveal && picked && !showRight;
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={picked}
                  disabled={locked}
                  data-enter-passthrough
                  onClick={() => setSelected(i)}
                  className={cn(
                    "pressable group flex w-full items-start gap-3.5 rounded-lg border-2 bg-surface px-4 py-3.5 text-left font-medium",
                    !picked && !showRight && "border-line-strong [--edge:var(--line-strong)] hover:bg-sunken",
                    picked && !reveal && "border-accent bg-accent-soft [--edge:var(--accent)]",
                    showRight && "border-green bg-green-soft !shadow-[0_3px_0_var(--green)]",
                    showWrong && "border-red bg-red-soft !shadow-[0_3px_0_var(--red)]",
                    locked && !picked && !showRight && "text-ink-3",
                    locked && "cursor-default",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "tabular mt-px inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-[0.8125rem] font-bold transition-colors duration-150",
                      !picked && !showRight && "border-line-strong text-ink-3",
                      picked && !reveal && "border-accent bg-accent text-on-accent",
                      showRight && "border-green bg-green text-bg",
                      showWrong && "border-red bg-red text-bg",
                    )}
                  >
                    {showRight ? <Check className="size-4" strokeWidth={3.25} /> : showWrong ? <X className="size-4" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                      <span className="min-w-0">{typeof option.label === "string" ? <CodeText text={option.label} inherit /> : option.label}</span>
                      {picked && locked && <span className="mt-0.5 shrink-0 rounded-full bg-violet-soft px-2.5 py-0.5 text-xs font-bold text-violet">Your prediction</span>}
                    </span>
                    {reveal && picked && option.feedback && (
                      <span className="text-[0.9375rem] font-normal leading-snug text-ink-2">
                        <CodeText text={option.feedback} />
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {guess && (
          <div className="rounded-lg border-2 border-line-strong bg-surface px-4 py-4">
            <Slider label={guess.label} value={guessValue} onChange={setGuessed} min={guess.min} max={guess.max} step={guess.step} unit={guess.unit} tone="violet" disabled={locked} />
            {guessed === null && <p className="mt-2 text-sm text-ink-3">Drag to set your guess.</p>}
            {reveal && <GuessResult guess={guess} value={guessValue} answer={answer} right={right} />}
          </div>
        )}

        {!onBar && phase === "predict" && (
          <div>
            <Button variant="ink" disabled={!chosen} onClick={commit}>
              <Play className="size-4" strokeWidth={2.5} /> {commitLabel}
            </Button>
          </div>
        )}
        {phase === "ready" && <p className="text-[0.9375rem] font-bold text-violet">Locked in. Now run it and watch.</p>}

        {reveal && (explain || judged) && (
          <Outcome judged={judged} right={right} explain={explain} running={phase === "running"} onAgain={manual > 0 ? undefined : again} />
        )}
      </div>
    </PredictionContext.Provider>
  );
}

function GuessResult({ guess, value, answer, right }: { guess: PredictGuess; value: number; answer: number | null; right: boolean }) {
  const places = Math.max(0, (String(guess.step).split(".")[1] ?? "").length);
  const at = (v: number) => `${(Math.min(1, Math.max(0, (v - guess.min) / (guess.max - guess.min))) * 100).toFixed(2)}%`;
  return (
    <div className="rise-enter mt-5">
      <div className="relative mx-2.5 h-2 rounded-full bg-sunken">
        <span aria-hidden className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-violet bg-surface" style={{ left: at(value) }} />
        {answer !== null && (
          <span aria-hidden className={cn("absolute top-1/2 h-5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full", right ? "bg-green" : "bg-ink")} style={{ left: at(answer) }} />
        )}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[0.9375rem]">
        <span className="font-bold text-violet">
          Your guess: {fmt(value, places)} {guess.unit}
        </span>
        {answer !== null && (
          <span className={cn("font-bold", right ? "text-green" : "text-ink")}>
            Measured: {fmt(answer, places)} {guess.unit}
          </span>
        )}
      </p>
    </div>
  );
}

function Outcome({ judged, right, explain, running, onAgain }: { judged: boolean; right: boolean; explain?: ReactNode; running: boolean; onAgain?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
  }, []);
  return (
    <div ref={ref} className={cn("rise-enter scroll-mb-32 scroll-mt-24 rounded-lg px-5 py-4 text-[1.0625rem] leading-relaxed text-ink", right ? "bg-green-soft" : "bg-violet-soft")}>
      {judged && <p className={cn("font-bold", right ? "text-green" : "text-violet")}>{right ? "You predicted it." : "Not what you predicted."}</p>}
      {explain && <div className={cn("[&>p+p]:mt-3", judged && "mt-2")}>{typeof explain === "string" ? <CodeText text={explain} inherit /> : explain}</div>}
      {onAgain && (
        <div className="mt-3.5">
          <Button size="sm" disabled={running} onClick={onAgain} data-enter-passthrough>
            <RotateCcw className="size-4" strokeWidth={2.25} /> Run it again
          </Button>
        </div>
      )}
    </div>
  );
}
