"use client";

import { Check, Minus, X } from "lucide-react";
import { useState } from "react";
import { Gate } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { NIGHTS, type State, type Step } from "./nights";

const marks: Record<State, { icon: typeof Check; look: string; word: string }> = {
  done: { icon: Check, look: "bg-green text-bg", word: "done" },
  failed: { icon: X, look: "bg-red text-bg", word: "failed" },
  skipped: { icon: Minus, look: "border-2 border-dashed border-line-strong text-ink-3", word: "does not happen" },
};

function Computer({ name, steps, told, good }: { name: "gull" | "desk"; steps: Step[]; told?: string; good: boolean }) {
  const off = steps.length === 0;
  return (
    <section aria-label={name} className="flex min-w-0 flex-col gap-2.5">
      <h4 className="flex items-baseline justify-between gap-2 text-sm font-bold">
        <span className="font-mono">{name}</span>
        <span className={cn("rounded-sm px-1.5 py-0.5 text-xs", told ? "bg-accent-soft text-accent" : good ? "bg-sunken text-ink-2" : "bg-red-soft text-red")}>
          {told ? "tells you" : "is silent"}
        </span>
      </h4>
      <ul className={cn("grid content-start gap-1.5 sm:min-h-[8.25rem]", name === "gull" ? "min-h-[4.6rem]" : "min-h-[2.9rem]")}>
        {off && <li className="text-sm text-ink-2">Switched off all night</li>}
        {steps.map(({ time, text, state }) => {
          const { icon: Icon, look, word } = marks[state];
          return (
            <li key={text} className="flex items-start gap-2 text-sm leading-snug">
              <span className={cn("mt-px grid size-5 shrink-0 place-items-center rounded-full", look)}>
                <Icon aria-hidden className="size-3" strokeWidth={3.5} />
              </span>
              <span className={cn("min-w-0", state === "skipped" && "text-ink-3")}>
                <span className="tabular mr-1.5 font-semibold">{time}</span>
                {text}
                <span className="sr-only">: {word}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto rounded-md bg-panel px-3 py-2.5 font-mono text-xs leading-relaxed text-panel-ink">
        <p className="text-panel-ink-2">{off ? "(no answer)" : `${name} login: learner`}</p>
        <p className="min-h-[2lh] break-words font-semibold text-panel-red">{told}</p>
        <p className={cn(off && "invisible")}>learner@{name}:~$</p>
      </div>
    </section>
  );
}

/** Seven nights, and what the next login on each computer shows. On three of the bad ones gull says nothing, on one desk does not. */
export function SilentNights() {
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set([0]));
  const night = NIGHTS[at];
  const good = night.id === "good";

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={seen.size === NIGHTS.length} hint="Choose each of the seven nights." />
      <Stage
        title="The next morning"
        aspect="auto"
        backdrop="plain"
        controlColumns={1}
        status={{ tone: "ink", text: `${seen.size} of ${NIGHTS.length}` }}
        caption="The dark boxes show what the two computers print when you log in the next morning."
        readouts={
          <p role="status" className="min-h-[9.5rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[6.35rem] sm:px-5">{night.why}</p>
        }
        controls={
          <div role="group" aria-label="Night" className="flex flex-wrap gap-2">
            {NIGHTS.map(({ id, name }, i) => (
              <button
                key={id}
                type="button"
                aria-pressed={at === i}
                onClick={() => {
                  setAt(i);
                  setSeen((old) => new Set(old).add(i));
                }}
                className={cn(
                  "h-10 rounded-md border-2 px-3 text-sm font-bold",
                  at === i ? "border-accent bg-accent-soft text-accent" : seen.has(i) ? "border-line text-ink-3 hover:text-ink" : "border-line-strong text-ink-2 hover:text-ink",
                )}
              >
                {name}
              </button>
            ))}
          </div>
        }
      >
        <div className="grid gap-5 px-4 pt-3.5 pb-4 sm:grid-cols-2 sm:px-5">
          <Computer name="gull" steps={night.gull} told={night.told.gull} good={good} />
          <Computer name="desk" steps={night.desk} told={night.told.desk} good={good} />
        </div>
      </Stage>
    </div>
  );
}
