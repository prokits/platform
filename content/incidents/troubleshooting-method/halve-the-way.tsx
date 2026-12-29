"use client";

import { Check, Search } from "lucide-react";
import { useState } from "react";
import { Gate } from "@/components/linux/room/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { faults, inOrder, parts, points, suspects, works } from "./way";

const NEEDED = 2;

/** The way of a reading, with a fault somewhere on it. The learner chooses where to measure until one part is left. */
export function HalveTheWay() {
  const [fault, setFault] = useState(0);
  const [measured, setMeasured] = useState<number[]>([]);
  const [found, setFound] = useState(0);
  const [first, last] = suspects(fault, measured);
  const done = first === last;
  const latest = measured.at(-1);
  const count = `${measured.length} ${measured.length === 1 ? "measurement" : "measurements"}`;

  function measure(point: number) {
    const next = [...measured, point];
    setMeasured(next);
    const [from, to] = suspects(fault, next);
    if (from === to) setFound(found + 1);
  }
  function another() {
    setFault((fault + 1) % faults.length);
    setMeasured([]);
  }

  return (
    <figure className="not-prose min-w-0 text-sm text-ink" data-enter-passthrough>
      <Gate done={found >= NEEDED} hint={`Find ${NEEDED} faults. Measure until only one part is left.`} />
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b-2 border-line px-4 py-3">
          <p className="text-[0.9375rem] font-bold">Fault {fault + 1} of {faults.length}: the display on desk shows no new reading</p>
          <span className="tabular shrink-0 text-ink-2">{count}</span>
        </div>
        <ol className="grid bg-stage p-4">
          {parts.map((part, i) => {
            const state = i < first ? "good" : i > last ? "later" : done ? "found" : "open";
            const point = points[i];
            const known = measured.includes(i);
            return (
              <li key={part.name}>
                <div className={cn(
                  "flex items-center gap-3 rounded-lg border-2 px-3.5 py-2.5",
                  state === "found" ? "border-orange bg-surface" : state === "open" ? "border-line-strong bg-surface" : "border-transparent bg-sunken text-ink-3",
                )}>
                  <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[0.8125rem] font-bold", state === "good" ? "bg-green text-bg" : state === "found" ? "bg-orange text-bg" : "bg-sunken text-ink-2")} aria-hidden>
                    {state === "good" ? <Check size={15} strokeWidth={3} /> : i + 1}
                  </span>
                  <span className="min-w-0 leading-snug">
                    <strong className="mr-2 text-[0.9375rem]">{part.name}</strong>
                    <span className={state === "open" || state === "found" ? "text-ink-2" : ""}>{state === "good" ? "It works." : state === "later" ? "The fault is before this part." : part.what}</span>
                  </span>
                </div>
                {point && (
                  <div className="flex min-h-11 items-center gap-2 border-l-4 border-line-strong py-1 pl-3 ml-5.5">
                    {known ? (
                      <span className={cn("font-semibold", works(fault, i) ? "text-green" : "text-orange")}>{works(fault, i) ? "A new reading arrives here" : "No new reading arrives here"}</span>
                    ) : (
                      <Button size="sm" disabled={done} aria-label={`Measure between ${part.name} and ${parts[i + 1].name}`} onClick={() => measure(i)}><Search size={15} aria-hidden /> Measure here</Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <div className="grid min-h-44 content-start gap-3 border-t-2 border-line p-4" role="status">
          {latest === undefined ? <p className="text-[0.9375rem] text-ink-2">Choose a place where you want to measure. The answers were recorded on gull and desk.</p> : (
            <>
              <pre className="overflow-x-auto rounded-lg bg-sunken px-3.5 py-3 font-mono text-[0.8125rem] leading-relaxed"><strong>{points[latest].on}: {points[latest].command}</strong>{"\n"}{faults[fault].answers[latest]}</pre>
              {done && (
                <>
                  <p className="text-[0.9375rem] leading-relaxed"><strong>The fault is here: {parts[first].name}.</strong> {faults[fault].reason} You needed {count}. From the top to the bottom, it would have been {inOrder(fault)}.</p>
                  <div><Button variant="primary" size="sm" onClick={another}>Next fault</Button></div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </figure>
  );
}
