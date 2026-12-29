"use client";

import { useState } from "react";
import { Gate } from "@/components/linux/room/shared";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";

/** How busy the processor of gull was in each second of one minute, in percent. Recorded with vmstat, with three short bursts of work. */
const MINUTE = [
  3, 2, 5, 0, 5, 0, 5, 2, 4, 0, 4, 1, 5, 13, 100, 100, 100, 90, 4, 0,
  4, 0, 5, 0, 6, 0, 4, 0, 6, 0, 5, 0, 5, 1, 2, 1, 1, 4, 0, 30,
  100, 100, 100, 76, 0, 5, 1, 4, 0, 3, 2, 4, 1, 3, 31, 100, 100, 100, 73, 5,
];
const steps = [1, 10, 60].map((n) => ({ value: String(n), label: n === 1 ? "1 second" : `${n} seconds` }));

function average(step: number) {
  return Array.from({ length: 60 / step }, (_, i) => {
    const part = MINUTE.slice(i * step, (i + 1) * step);
    return part.reduce((sum, value) => sum + value, 0) / step;
  });
}

/** The same minute, averaged over 1, 10 and 60 seconds. */
export function Averages() {
  const [step, setStep] = useState("60");
  const [seen, setSeen] = useState(false);
  const bars = average(Number(step));
  const highest = Math.round(Math.max(...bars));

  function choose(next: string) {
    setStep(next);
    if (next === "1") setSeen(true);
  }

  return (
    <figure className="not-prose min-w-0 text-sm text-ink" data-enter-passthrough>
      <Gate done={seen} hint="Look at the minute with one value for each second." />
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="p-4">
          <p className="mb-1.5 font-bold" id="averages-step">One value for every</p>
          <Segmented aria-label="One value for every" value={step} onChange={choose} options={steps} className="flex w-full [&_button]:h-9 [&_button]:flex-1 [&_button]:px-1" />
        </div>
        <div className="border-y-2 border-line bg-stage px-4 pt-5 pb-3">
          <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2">
            <div className="tabular flex h-40 flex-col justify-between text-right text-[0.8125rem] leading-none text-ink-3" aria-hidden>
              <span className="-translate-y-1/2">100%</span><span>50%</span><span className="translate-y-1/2">0%</span>
            </div>
            <div className="relative h-40 border-b-2 border-line-strong">
              <span className="absolute inset-x-0 top-0 border-t border-line" aria-hidden />
              <span className="absolute inset-x-0 top-1/2 border-t border-line" aria-hidden />
              <div className={cn("absolute inset-0 flex items-end", step === "1" ? "gap-px" : "gap-1")} role="img" aria-label={`${bars.length} values. The highest one is ${highest}%.`}>
                {bars.map((value, i) => (
                  <span key={i} className="min-w-0 flex-1 rounded-t-xs bg-accent" style={{ height: `${Math.max(value, 1)}%` }} />
                ))}
              </div>
            </div>
            <span />
            <div className="tabular mt-1.5 flex justify-between text-[0.8125rem] text-ink-3" aria-hidden><span>0 s</span><span>30 s</span><span>60 s</span></div>
          </div>
        </div>
        <p role="status" className="px-4 py-3 text-[0.9375rem]">The highest value is <strong>{highest}%</strong>.</p>
      </div>
      <figcaption className="mt-2.5 px-1 leading-snug text-ink-3">How busy the processor of gull was during one minute. Recorded on gull with vmstat.</figcaption>
    </figure>
  );
}
