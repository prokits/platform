"use client";

import { Check, CircleDashed, LoaderCircle, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CodeText } from "@/components/codelab/inline";
import { useGate, useStepAction, useStepFeedback, useStepStatus } from "@/components/lesson/context";
import { Button } from "@/components/ui/button";
import type { CheckResult } from "@/lib/machine/checks";
import { machine, useMachine } from "@/lib/machine/machine";

export type TaskCheckProps = {
  /** The check's name in the lesson's lab/checks.sh: "gales" runs check_gales. */
  lab: string;
  /** The task, in one or two sentences. */
  children: ReactNode;
};

/** A task on the machine. The check looks at the machine afterwards, whatever way the learner got there. */
export function TaskCheck({ lab, children }: TaskCheckProps) {
  const [result, setResult] = useState<CheckResult | null>(null);
  const [running, setRunning] = useState(false);
  const [tries, setTries] = useState(0);
  const { phase, busy } = useMachine();
  const status = useStepStatus();
  const gate = useGate({ hint: "Do the task in the terminal, then check it." });
  const setFeedback = useStepFeedback();
  const onBar = status?.current ?? false;
  const passed = result?.ok ?? false;
  const answer = useRef<HTMLDivElement>(null);

  // What the check found can be longer than what is left of the window.
  useEffect(() => {
    if (tries) answer.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [tries]);

  const waiting = running || busy || phase === "loading";

  const check = async () => {
    if (waiting) return;
    setRunning(true);
    setFeedback(null);
    try {
      const next = await machine.check(lab);
      setResult(next);
      setTries((n) => n + 1);
      if (next.ok) {
        gate.pass();
        setFeedback({ tone: "correct", text: "The machine agrees" });
      } else setFeedback({ tone: "wrong", text: next.error ?? "Not there yet. See what the check found." });
    } catch {
      setResult({ ok: false, stages: [], notes: [], error: "The machine did not answer. Is it still running?" });
    } finally {
      setRunning(false);
    }
  };

  useStepAction(onBar && !passed ? { label: running ? "Checking" : tries ? "Check again" : "Check my work", disabled: waiting, onRun: () => void check() } : null);

  return (
    <section className={cn("not-prose rounded-xl border-2 bg-surface transition-colors duration-200", passed ? "border-green" : "border-line-strong")}>
      <div className="px-5 pt-4 pb-5 sm:px-6">
        <p className={cn("text-sm font-bold", passed ? "text-green" : "text-accent-ink")}>{passed ? "Task done" : "Your task"}</p>
        <div className="mt-1.5 flex flex-col gap-3 text-[1.0625rem] leading-relaxed font-medium text-pretty [&_code]:rounded-[0.35em] [&_code]:bg-sunken [&_code]:px-[0.35em] [&_code]:py-[0.1em] [&_code]:font-mono [&_code]:text-[0.9em] [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6">
          {children}
        </div>
        {!onBar && !passed && (
          <Button variant="ink" className="mt-4" disabled={waiting} onClick={() => void check()}>
            {running ? "Checking" : tries ? "Check again" : "Check my work"}
          </Button>
        )}
      </div>
      {(running || result) && (
        <div ref={answer} className="scroll-mt-24 scroll-mb-32 border-t-2 border-line px-5 py-4 sm:px-6" aria-live="polite">
          {running ? (
            <p className="flex items-center gap-3 font-semibold text-ink-2">
              <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" /> Asking the machine
            </p>
          ) : (
            result && <Stages result={result} />
          )}
        </div>
      )}
    </section>
  );
}

function Stages({ result }: { result: CheckResult }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {result.stages.map((stage, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden className={cn("mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-bg", stage.ok ? "bg-green" : "bg-red")}>
            {stage.ok ? <Check className="size-3.5" strokeWidth={3.5} /> : <X className="size-3.5" strokeWidth={3.5} />}
          </span>
          <div className="min-w-0">
            {stage.title && (
              <p className="font-semibold">
                <span className="sr-only">{stage.ok ? "Passed: " : "Failed: "}</span>
                <CodeText text={stage.title} />
              </p>
            )}
            {stage.message && (
              <p className="mt-0.5 text-ink-2">
                <CodeText text={stage.message} />
              </p>
            )}
          </div>
        </li>
      ))}
      {result.error && (
        <li className="flex gap-3 text-ink-2">
          <CircleDashed aria-hidden className="mt-0.5 size-6 shrink-0 text-ink-4" />
          {result.error}
        </li>
      )}
      {result.notes.map((note) => (
        <li key={note} className="pl-9 text-ink-2">
          <CodeText text={note} />
        </li>
      ))}
    </ol>
  );
}
