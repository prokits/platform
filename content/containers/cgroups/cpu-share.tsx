"use client";

import { useState } from "react";
import { Gate } from "@/components/linux/room/shared";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { divide, type Group } from "./share";

const weights = ["100", "200", "300", "400"].map((value) => ({ value, label: value }));
const limits = [
  { value: "100", label: "None" },
  { value: "50", label: "50%" },
  { value: "20", label: "20%" },
];
const colours = ["bg-accent text-on-accent", "bg-orange text-bg"];

/** Two groups that want the same processor. The learner sets weights and limits, and sees who gets how much time. */
export function CpuShare() {
  const [groups, setGroups] = useState<Group[]>([
    { name: "station", busy: true, weight: 100, limit: 100 },
    { name: "report", busy: true, weight: 100, limit: 100 },
  ]);
  const [quarter, setQuarter] = useState(false);
  const [capped, setCapped] = useState(false);
  const got = divide(groups);
  const idle = Math.round(100 - got[0] - got[1]);

  function change(at: number, part: Partial<Group>) {
    const next = groups.map((group, i) => (i === at ? { ...group, ...part } : group));
    const [, report] = divide(next);
    setGroups(next);
    if (next[0].busy && report === 25 && next[1].limit === 100) setQuarter(true);
    if (!next[0].busy && report === 20) setCapped(true);
  }

  return (
    <figure className="not-prose min-w-0 text-sm text-ink" data-enter-passthrough>
      <Gate done={quarter && capped} hint="Reach both goals in the picture." />
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="grid divide-y-2 divide-line sm:grid-cols-2 sm:divide-x-2 sm:divide-y-0">
          {groups.map((group, i) => (
            <section key={group.name} className="grid content-start gap-3 p-4">
              <div className="flex items-center gap-2">
                <span className={cn("size-3.5 rounded-xs", colours[i])} aria-hidden />
                <h3 className="font-mono text-[0.9375rem] font-bold">{group.name}</h3>
              </div>
              <Switch label="Has work to do" checked={group.busy} onChange={(busy) => change(i, { busy })} />
              <div>
                <p className="mb-1.5 font-semibold text-ink-2">Weight</p>
                <Segmented aria-label={`Weight of ${group.name}`} value={String(group.weight)} onChange={(value) => change(i, { weight: Number(value) })} options={weights} className="flex w-full [&_button]:h-9 [&_button]:flex-1 [&_button]:px-1" />
              </div>
              <div>
                <p className="mb-1.5 font-semibold text-ink-2">Limit</p>
                <Segmented aria-label={`Limit of ${group.name}`} value={String(group.limit)} onChange={(value) => change(i, { limit: Number(value) })} options={limits} className="flex w-full [&_button]:h-9 [&_button]:flex-1 [&_button]:px-1" />
              </div>
            </section>
          ))}
        </div>
        <div className="border-y-2 border-line bg-stage p-4">
          <p className="mb-2 font-bold">Time of the processor</p>
          <div className="flex h-12 gap-0.5 overflow-hidden rounded-lg bg-sunken" aria-hidden>
            {got.map((part, i) => part > 0 && (
              <span key={i} className={cn("tabular grid min-w-0 place-items-center text-[0.9375rem] font-bold transition-[width] duration-300 motion-reduce:transition-none", colours[i])} style={{ width: `${part}%` }}>
                {Math.round(part)}%
              </span>
            ))}
            {idle > 0 && <span className="tabular grid flex-1 place-items-center text-ink-3">{idle > 12 ? `Free ${idle}%` : ""}</span>}
          </div>
          <p role="status" className="mt-2 text-ink-2">
            <code>station</code> gets {Math.round(got[0])}%, <code>report</code> gets {Math.round(got[1])}%, and {idle}% is not used.
          </p>
        </div>
        <ol className="grid gap-2 p-4 leading-snug">
          {[
            { done: quarter, text: "While both have work, report gets one quarter of the time. Use only the weights." },
            { done: capped, text: "report gets no more than 20%, even if station has nothing to do." },
          ].map(({ done, text }, i) => (
            <li key={text} className="flex gap-2.5">
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[0.8125rem] font-bold", done ? "bg-green text-bg" : "bg-sunken text-ink-2")} aria-label={done ? "Reached" : `Goal ${i + 1}`}>
                {done ? "✓" : i + 1}
              </span>
              <span className={cn("pt-0.5", done && "text-ink-2")}>{text}</span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
