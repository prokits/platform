"use client";

import { type ReactNode, useId, useState, useSyncExternalStore } from "react";
import { useGate, useStepAction, useStepStatus } from "@/components/lesson";
import { Button } from "@/components/ui/button";

// The learner guesses in the first step and counts in the last one, perhaps on another day. So the guess is kept in the
// browser, as the progress is.
const KEY = "setpoint:guess:networking/tcpdump";
const listeners = new Set<() => void>();
/** For a browser that keeps nothing. */
let unkept: string | null = null;

function read(): string | null {
  try {
    return window.localStorage.getItem(KEY) ?? unkept;
  } catch {
    return unkept;
  }
}

function keep(guess: string): void {
  unkept = guess;
  try {
    window.localStorage.setItem(KEY, guess);
  } catch {
    // Blocked or full: it is known until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const useGuess = () => useSyncExternalStore(subscribe, read, () => null);

const packets = (n: string) => `${n} packet${n === "1" ? "" : "s"}`;

/** A number that nobody marks. It opens the step and turns up again at the end of the lesson. */
export function Guess({ children }: { children: ReactNode }) {
  const id = useId();
  const kept = useGuess();
  const [text, setText] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const gate = useGate({ hint: "Enter a number to continue. It is only a guess." });
  const onBar = useStepStatus()?.current ?? false;

  const shown = text ?? kept ?? "";
  const valid = /^[1-9]\d{0,2}$/.test(shown.trim());
  const save = () => {
    if (done || !valid) return;
    keep(shown.trim());
    setDone(true);
    gate.pass();
  };
  useStepAction(onBar && !done ? { label: "Keep this guess", disabled: !valid, onRun: save } : null);

  return (
    <div className="not-prose flex flex-col gap-3">
      <label htmlFor={id} className="text-[1.1875rem] leading-snug font-bold text-pretty [&>p]:inline">
        {children}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-[3.25rem] items-center rounded-lg border-2 border-line-strong bg-surface pr-4 transition-colors duration-150 focus-within:border-accent">
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={shown}
            placeholder="Your guess"
            onChange={(e) => {
              setText(e.target.value);
              setDone(false);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              save();
            }}
            className="tabular h-full w-32 rounded-lg bg-transparent px-4 text-lg font-bold outline-none placeholder:font-medium placeholder:text-ink-4"
          />
          <span className="text-base font-semibold text-ink-3">packets</span>
        </div>
        {!onBar && !done && (
          <Button variant="ink" disabled={!valid} onClick={save}>
            Keep this guess
          </Button>
        )}
      </div>
      <p role="status" className="min-h-6 text-[0.9375rem] text-ink-2">
        {done && "Kept. At the end you count them."}
      </p>
    </div>
  );
}

/** What the learner guessed, for the step in which they count. */
export function KeptGuess() {
  const kept = useGuess();
  return (
    <p>
      {kept ? (
        <>
          At the beginning you guessed <strong>{packets(kept)}</strong>. Now count.
        </>
      ) : (
        "How many packets do you expect? Now count."
      )}
    </p>
  );
}
