"use client";

import { Check, X } from "lucide-react";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CodeText } from "@/components/codelab/inline";
import { Button } from "@/components/ui/button";
import { StepApiContext, type StepFeedback, useGate, useStepAction, useStepFeedback, useStepStatus } from "./context";
import { shake } from "./shake";

type QuizPhase = "answering" | "wrong" | "solved";

type QuizContextValue = {
  multiple: boolean;
  phase: QuizPhase;
  selected: ReadonlySet<string>;
  /** Options already tried and found wrong. */
  rejected: ReadonlySet<string>;
  /** Set once the quiz is solved, so the correct options can show themselves. */
  reveal: boolean;
  register: (id: string, correct: boolean, feedback?: string) => number;
  unregister: (id: string) => void;
  toggle: (id: string) => void;
};

const QuizContext = createContext<QuizContextValue | null>(null);

export type QuizProps = {
  /** The question, then the <Option>s, then optionally an <Explain>. */
  children: ReactNode;
  /** Allow more than one option to be selected. Every correct option must be chosen, and no wrong one. */
  multiple?: boolean;
  /** Shown on the lesson bar when the answer is right. Defaults to "Correct". */
  praise?: string;
};

/**
 * A multiple-choice question. Wrong answers are never dead ends: the learner tries again,
 * and after two misses the answer is shown with its explanation.
 *
 *   <Quiz>
 *     The left wheel spins faster than the right. Which way does the robot turn?
 *     <Option>Left</Option>
 *     <Option correct>Right</Option>
 *     <Option feedback="It can only go straight when both wheels match.">It goes straight</Option>
 *     <Explain>The faster wheel covers more ground, so the robot swings toward the slower side.</Explain>
 *   </Quiz>
 */
export function Quiz({ children, multiple = false, praise = "Correct" }: QuizProps) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [rejected, setRejected] = useState<ReadonlySet<string>>(new Set());
  const [phase, setPhase] = useState<QuizPhase>("answering");
  const [misses, setMisses] = useState(0);
  const block = useRef<HTMLDivElement>(null);
  const options = useRef(new Map<string, { correct: boolean; feedback?: string; order: number }>());
  // Kept separately so an option keeps its number if it re-registers (React re-runs effects in development).
  const orders = useRef(new Map<string, number>());
  const status = useStepStatus();
  const gate = useGate({ hint: "Answer the question to continue." });
  // In a lesson the bar says whether the answer was right. An article has no bar, so there the quiz says it itself.
  const inStep = useContext(StepApiContext) !== null;
  const [said, setSaid] = useState<StepFeedback>(null);
  const tellBar = useStepFeedback();
  const setFeedback = inStep ? tellBar : setSaid;
  const onBar = status?.current ?? false;

  const register = useCallback((id: string, correct: boolean, feedback?: string) => {
    let n = orders.current.get(id);
    if (n === undefined) {
      n = orders.current.size;
      orders.current.set(id, n);
    }
    options.current.set(id, { correct, feedback, order: n });
    return n;
  }, []);
  const unregister = useCallback((id: string) => {
    options.current.delete(id);
  }, []);

  const solved = phase === "solved";

  const toggle = useCallback(
    (id: string) => {
      if (solved) return;
      setPhase("answering");
      setFeedback(null);
      setSelected((prev) => {
        if (!multiple) return prev.has(id) ? prev : new Set([id]);
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    },
    [multiple, solved, setFeedback],
  );

  const check = useCallback(() => {
    if (solved || selected.size === 0) return;
    const all = [...options.current.entries()];
    const correctIds = all.filter(([, o]) => o.correct).map(([id]) => id);
    const right = correctIds.length === selected.size && correctIds.every((id) => selected.has(id));
    if (right) {
      setPhase("solved");
      setFeedback({ tone: "correct", text: misses === 0 ? praise : "That's it" });
      gate.pass();
      return;
    }
    const nextMisses = misses + 1;
    setMisses(nextMisses);
    const wrongPicked = [...selected].filter((id) => !options.current.get(id)?.correct);
    const written = wrongPicked.map((id) => options.current.get(id)?.feedback).find(Boolean);
    // Code between backticks in an option's feedback is set in the code font, as it is in the lesson's own text.
    const specific = written ? <CodeText text={written} inherit /> : undefined;
    const remaining = all.filter(([id, o]) => !o.correct && !rejected.has(id) && !wrongPicked.includes(id)).length;
    if (nextMisses >= 2 || (!multiple && remaining === 0)) {
      // Show the answer rather than leaving the learner to guess by elimination.
      setRejected(new Set([...rejected, ...wrongPicked]));
      setSelected(new Set(correctIds));
      setPhase("solved");
      setFeedback({ tone: "wrong", text: specific ?? "Not quite. Here is the answer." });
      gate.pass();
      return;
    }
    setPhase("wrong");
    shake(block.current);
    if (!multiple) {
      setRejected(new Set([...rejected, ...wrongPicked]));
      setSelected(new Set());
    }
    setFeedback({ tone: "wrong", text: specific ?? (multiple ? "Not quite. Adjust your selection and try again." : "Not quite. Try again.") });
  }, [solved, selected, misses, praise, gate, setFeedback, rejected, multiple]);

  useStepAction(onBar && !solved ? { label: "Check answer", disabled: selected.size === 0, onRun: check } : null);

  // Number keys pick options while this quiz is the active question.
  useEffect(() => {
    if (!onBar || solved) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable || target.closest(".cm-editor"))) return;
      const n = Number(event.key);
      if (!Number.isInteger(n) || n < 1) return;
      const hit = [...options.current.entries()].find(([, o]) => o.order === n - 1);
      if (!hit || rejected.has(hit[0])) return;
      event.preventDefault();
      toggle(hit[0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBar, solved, toggle, rejected]);

  const value = useMemo<QuizContextValue>(
    () => ({ multiple, phase, selected, rejected, reveal: solved, register, unregister, toggle }),
    [multiple, phase, selected, rejected, solved, register, unregister, toggle],
  );

  return (
    <QuizContext.Provider value={value}>
      <div className="quiz" role="group" data-phase={phase}>
        <div ref={block} className="flex flex-col gap-3 text-[1.0625rem] leading-relaxed [&>p]:mb-2 [&>p]:text-[1.1875rem] [&>p]:font-bold [&>p]:leading-snug [&>p]:text-pretty">
          {children}
        </div>
        {/* A right answer shows itself: the option turns green and the explanation opens. */}
        {said && (
          <p role="status" className={said.tone === "correct" ? "sr-only" : "rise-enter mt-4 text-[1.0625rem] font-semibold leading-relaxed text-red"}>
            {said.text}
          </p>
        )}
        {!onBar && !solved && (
          <div className="mt-4">
            <Button variant="ink" disabled={selected.size === 0} onClick={check}>
              Check answer
            </Button>
          </div>
        )}
      </div>
    </QuizContext.Provider>
  );
}

export type OptionProps = {
  children: ReactNode;
  /** Mark the right answer(s). */
  correct?: boolean;
  /** Shown when the learner picks this wrong option: name the misconception and point at the fix. */
  feedback?: string;
};

export function Option({ children, correct = false, feedback }: OptionProps) {
  const quiz = useContext(QuizContext);
  const id = useId();
  const [order, setOrder] = useState<number | null>(null);

  useEffect(() => {
    if (!quiz) return;
    // Registering is what gives this option its place in the quiz, so the place can only be known here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrder(quiz.register(id, correct, feedback));
    return () => quiz.unregister(id);
    // Registration must not re-run on every quiz state change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, correct, feedback, quiz?.register, quiz?.unregister]);

  if (!quiz) return null;

  const selected = quiz.selected.has(id);
  const rejected = quiz.rejected.has(id);
  const showRight = quiz.reveal && correct;
  const showWrong = rejected || (quiz.reveal && selected && !correct);
  const locked = quiz.reveal || rejected;

  return (
    <button
      type="button"
      role={quiz.multiple ? "checkbox" : "radio"}
      aria-checked={selected}
      disabled={locked}
      data-enter-passthrough
      onClick={() => quiz.toggle(id)}
      className={cn(
        "pressable group flex w-full items-start gap-3.5 rounded-lg border-2 bg-surface px-4 py-3.5 text-left font-medium",
        !selected && !showRight && !showWrong && "border-line-strong [--edge:var(--line-strong)] hover:bg-sunken",
        selected && !quiz.reveal && "border-accent bg-accent-soft [--edge:var(--accent)]",
        showRight && "border-green bg-green-soft !shadow-[0_3px_0_var(--green)]",
        showWrong && "border-line bg-transparent text-ink-3",
        locked && "cursor-default",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "tabular mt-px inline-flex size-7 shrink-0 items-center justify-center border-2 text-[0.8125rem] font-bold transition-colors duration-150",
          quiz.multiple ? "rounded-xs" : "rounded-full",
          !selected && !showRight && !showWrong && "border-line-strong text-ink-3",
          selected && !quiz.reveal && "border-accent bg-accent text-on-accent",
          showRight && "border-green bg-green text-bg",
          showWrong && "border-line-strong text-ink-4",
        )}
      >
        {showRight ? <Check className="size-4" strokeWidth={3.25} /> : showWrong ? <X className="size-4" strokeWidth={2.75} /> : order !== null ? order + 1 : ""}
      </span>
      <span className="min-w-0 flex-1 [&_.katex]:text-[1.02em]">{children}</span>
    </button>
  );
}

/** Shown once the question is settled. Explain why the right answer is right; do not just restate it. */
export function Explain({ children }: { children: ReactNode }) {
  const quiz = useContext(QuizContext);
  if (!quiz || !quiz.reveal) return null;
  return <Explanation>{children}</Explanation>;
}

/** The green panel that explains a settled answer. It scrolls itself clear of the lesson bar when it appears. */
export function Explanation({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
  }, []);
  return (
    <div ref={ref} className="rise-enter mt-1 scroll-mb-32 scroll-mt-24 rounded-lg bg-green-soft px-5 py-4 text-[1.0625rem] leading-relaxed text-ink [&>*+p]:mt-3 [&>p+*]:mt-3">
      {children}
    </div>
  );
}
