"use client";

import { type ReactNode, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CodeText } from "@/components/codelab/inline";
import { useGate, useStepAction, useStepFeedback, useStepStatus } from "@/components/lesson/context";
import { Explanation } from "@/components/lesson/quiz";
import { shake } from "@/components/lesson/shake";
import { Button } from "@/components/ui/button";
import { machine, useMachine } from "@/lib/machine/machine";

export type MachineAnswerProps = {
  /** The answer's name in the lesson's lab/checks.sh: "lines_today" runs answer_lines_today. */
  compute: string;
  /** The question. */
  children: ReactNode;
  kind?: "number" | "text" | "path";
  /** For text: capitals matter, as they do in an option or a file name. */
  exact?: boolean;
  /** For numbers: accept anything this far from the right answer. For values that move while the learner types. */
  tolerance?: number;
  unit?: string;
  /** Shown after the first miss. */
  hint?: string;
  /** Shown once the question is settled. */
  explain?: ReactNode;
  placeholder?: string;
};

const tidy = (text: string) => text.trim().replace(/^["'`]|["'`]$/g, "").replace(/\s+/g, " ");

/** An answer that prints several lines accepts any of them, and shows the first. */
const matches = (given: string, right: string, ...how: [Kind, number, boolean]) => right.split("\n").some((line) => same(given, line, ...how));

type Kind = "number" | "text" | "path";
function same(given: string, right: string, kind: Kind, tolerance: number, exact: boolean): boolean {
  if (kind === "number") {
    const number = Number(given.replace(/[,_\s]/g, ""));
    return given.trim() !== "" && Number.isFinite(number) && Math.abs(number - Number(right)) <= tolerance + 1e-9;
  }
  if (kind === "path") return tidy(given).replace(/^~(?=\/|$)/, "/home/learner").replace(/(?<=.)\/$/, "") === tidy(right).replace(/(?<=.)\/$/, "");
  return exact ? tidy(given) === tidy(right) : tidy(given).toLowerCase() === tidy(right).toLowerCase();
}

/** A question whose right answer is worked out on the learner's own machine at the moment they answer it. */
export function MachineAnswer({ compute, children, kind = "number", tolerance = 0, exact = false, unit, hint, explain, placeholder = "Your answer" }: MachineAnswerProps) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"answering" | "asking" | "wrong" | "solved">("answering");
  const [misses, setMisses] = useState(0);
  const [how, setHow] = useState("");
  const [trouble, setTrouble] = useState("");
  const row = useRef<HTMLDivElement>(null);
  const id = useId();
  const { phase } = useMachine();
  const status = useStepStatus();
  const gate = useGate({ hint: "Find the answer on the machine to continue." });
  const setFeedback = useStepFeedback();
  const onBar = status?.current ?? false;
  const solved = state === "solved";
  const off = text.trim() === "" || state === "asking" || phase !== "ready";

  const check = async () => {
    if (solved || off) return;
    setState("asking");
    setTrouble("");
    try {
      const { value, code } = await machine.answer(compute);
      if (matches(text, value, kind, tolerance, exact)) {
        setHow(code);
        setState("solved");
        setFeedback({ tone: "correct", text: misses === 0 ? "Correct" : "That's it" });
        gate.pass();
        return;
      }
      const n = misses + 1;
      setMisses(n);
      if (n >= 3) {
        setHow(code);
        const [first] = value.split("\n");
        setText(first);
        setState("solved");
        setFeedback({ tone: "wrong", text: `The machine says ${first}.` });
        gate.pass();
        return;
      }
      setState("wrong");
      shake(row.current);
      setFeedback({ tone: "wrong", text: hint ?? "The machine says something else. Look again." });
    } catch (error) {
      setState("answering");
      setTrouble(error instanceof Error ? error.message : "The machine did not answer.");
    }
  };

  useStepAction(onBar && !solved ? { label: "Check answer", disabled: off, onRun: () => void check() } : null);

  return (
    <div className="not-prose flex flex-col gap-3">
      <label htmlFor={id} className="text-[1.1875rem] font-bold leading-snug text-pretty [&>p]:inline [&_code]:rounded-[0.35em] [&_code]:bg-sunken [&_code]:px-[0.35em] [&_code]:py-[0.1em] [&_code]:font-mono [&_code]:text-[0.9em]">
        {children}
      </label>
      <div ref={row} className="flex flex-wrap items-center gap-3">
        <div
          className={cn(
            "flex h-[3.25rem] max-w-full items-center rounded-lg border-2 bg-surface pr-4 transition-colors duration-150",
            solved ? "border-green bg-green-soft" : state === "wrong" ? "border-red" : "border-line-strong focus-within:border-accent",
          )}
        >
          <input
            id={id}
            inputMode={kind === "number" ? "decimal" : "text"}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={text}
            readOnly={solved}
            placeholder={placeholder}
            onChange={(event) => {
              setText(event.target.value);
              if (state === "wrong") {
                setState("answering");
                setFeedback(null);
              }
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              void check();
            }}
            className={cn("h-full min-w-0 rounded-lg bg-transparent px-4 text-lg font-bold outline-none placeholder:font-sans placeholder:font-medium placeholder:text-ink-4", kind === "number" ? "tabular w-40" : "w-72 font-mono text-base")}
          />
          {unit && <span className="text-base font-semibold text-ink-3">{unit}</span>}
        </div>
        {!onBar && !solved && (
          <Button variant="ink" disabled={off} onClick={() => void check()}>
            Check answer
          </Button>
        )}
      </div>
      {trouble && <p className="text-sm font-medium text-ink-2">{trouble}</p>}
      {solved && explain && <Explanation>{typeof explain === "string" ? <CodeText text={explain} /> : explain}</Explanation>}
      {solved && how && (
        <details className="group text-[0.9375rem]">
          <summary className="cursor-pointer font-bold text-ink-2 hover:text-ink">How the machine worked it out</summary>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-panel px-4 py-3 font-mono text-[0.8125rem] leading-relaxed text-panel-ink">{how}</pre>
        </details>
      )}
    </div>
  );
}
