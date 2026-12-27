"use client";

import { type ReactNode, useId, useRef, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { useGate, useStepAction, useStepFeedback, useStepStatus } from "./context";
import { Explanation } from "./quiz";
import { shake } from "./shake";

export type NumericAnswerProps = {
  /** The question. */
  children: ReactNode;
  /** The right answer. */
  answer: number;
  /** Accept anything within ±tolerance of the answer. Defaults to 1% of the answer (or 0.01 when the answer is 0). */
  tolerance?: number;
  /** Shown after the input, e.g. "m/s". */
  unit?: string;
  /** Explanation shown once the question is settled. */
  explain?: ReactNode;
  /** Hint shown after the first wrong attempt. */
  hint?: string;
  placeholder?: string;
};

function parse(text: string): number | null {
  const cleaned = text.trim().replace(/,/g, ".").replace(/−/g, "-");
  if (cleaned === "") return null;
  // Allow simple fractions such as 3/4.
  const fraction = cleaned.match(/^(-?\d*\.?\d+)\s*\/\s*(-?\d*\.?\d+)$/);
  if (fraction) {
    const d = Number(fraction[2]);
    return d === 0 ? null : Number(fraction[1]) / d;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** A question answered by typing a number. After three misses the answer is shown. */
export function NumericAnswer({ children, answer, tolerance, unit, explain, hint, placeholder = "Your answer" }: NumericAnswerProps) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"answering" | "wrong" | "solved">("answering");
  const [misses, setMisses] = useState(0);
  // The row is shaken where it stands: remounting it would take the focus out of the box the learner is typing in.
  const row = useRef<HTMLDivElement>(null);
  const id = useId();
  const status = useStepStatus();
  const gate = useGate({ hint: "Enter your answer to continue." });
  const setFeedback = useStepFeedback();
  const onBar = status?.current ?? false;
  const tol = tolerance ?? (answer === 0 ? 0.01 : Math.abs(answer) * 0.01);
  const value = parse(text);
  const solved = state === "solved";

  const check = () => {
    if (solved || value === null) return;
    if (Math.abs(value - answer) <= tol + 1e-12) {
      setState("solved");
      setFeedback({ tone: "correct", text: misses === 0 ? "Correct" : "That's it" });
      gate.pass();
      return;
    }
    const n = misses + 1;
    setMisses(n);
    if (n >= 3) {
      setState("solved");
      setText(String(answer));
      setFeedback({ tone: "wrong", text: "Not quite. Here is the answer." });
      gate.pass();
      return;
    }
    setState("wrong");
    shake(row.current);
    setFeedback({ tone: "wrong", text: hint && n >= 1 ? hint : value > answer ? "Too high. Try again." : "Too low. Try again." });
  };

  useStepAction(onBar && !solved ? { label: "Check answer", disabled: value === null, onRun: check } : null);

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={id} className="text-[1.1875rem] font-bold leading-snug text-pretty [&>p]:inline">
        {children}
      </label>
      <div ref={row} className="flex flex-wrap items-center gap-3">
        <div
          className={cn(
            "flex h-[3.25rem] items-center rounded-lg border-2 bg-surface pr-4 transition-colors duration-150",
            solved ? "border-green bg-green-soft" : state === "wrong" ? "border-red" : "border-line-strong focus-within:border-accent",
          )}
        >
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            value={text}
            readOnly={solved}
            placeholder={placeholder}
            onChange={(e) => {
              setText(e.target.value);
              if (state === "wrong") {
                setState("answering");
                setFeedback(null);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                check();
              }
            }}
            className="tabular h-full w-36 rounded-lg bg-transparent px-4 text-lg font-bold outline-none placeholder:font-medium placeholder:text-ink-4"
          />
          {unit && <span className="text-base font-semibold text-ink-3">{unit}</span>}
        </div>
        {!onBar && !solved && (
          <Button variant="ink" disabled={value === null} onClick={check}>
            Check answer
          </Button>
        )}
      </div>
      {solved && explain && (
        <Explanation>{typeof explain === "string" ? <CodeText text={explain} /> : explain}</Explanation>
      )}
    </div>
  );
}
