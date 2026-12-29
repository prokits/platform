"use client";

import { useState } from "react";
import { Gate } from "@/components/linux/room/shared";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { divideTwice, type Group } from "./fair";

const start: Group[] = [
  { name: "forecast.service", weight: 100, processes: [{ name: "forecast", nice: 0 }] },
  { name: "thumbs.service", weight: 100, processes: [{ name: "resize", nice: 0 }, { name: "compress", nice: 0 }] },
];
const weights = ["10", "100"].map((value) => ({ value, label: value }));
const nices = ["0", "19"].map((value) => ({ value, label: value }));
const colours = ["bg-accent", "bg-orange"];
const choice = "[&_button]:h-8 [&_button]:min-w-12 [&_button]:px-2";

function Bar({ share, colour, thin }: { share: number; colour: string; thin?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className={cn("min-w-0 flex-1 overflow-hidden rounded-full bg-sunken", thin ? "h-2.5" : "h-4")} aria-hidden>
        <div className={cn("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none", colour)} style={{ width: `${share}%` }} />
      </div>
      <span className="tabular w-10 text-right font-bold">{Math.round(share)}%</span>
    </div>
  );
}

/** The two levels of the scheduler: weights divide the processor between services, and nice values divide what one service got. */
export function Shares() {
  const [groups, setGroups] = useState(start);
  const [low, setLow] = useState(false);
  const [inner, setInner] = useState(false);
  const got = divideTwice(groups);

  function change(next: Group[]) {
    setGroups(next);
    const now = divideTwice(next);
    if (now[0].share < 10) setLow(true);
    if (now[1].processes[0] < now[1].processes[1]) setInner(true);
  }
  const setWeight = (at: number, weight: number) => change(groups.map((group, i) => (i === at ? { ...group, weight } : group)));
  const setNice = (at: number, process: number, nice: number) =>
    change(groups.map((group, i) => (i === at ? { ...group, processes: group.processes.map((p, j) => (j === process ? { ...p, nice } : p)) } : group)));

  return (
    <figure className="not-prose min-w-0 text-sm text-ink" data-enter-passthrough>
      <Gate done={low && inner} hint="Reach both goals below the picture." />
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="grid divide-y-2 divide-line">
          {groups.map((group, i) => (
            <section key={group.name} className="grid gap-3 p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h3 className="font-mono text-[0.9375rem] font-bold">{group.name}</h3>
                <span className="ml-auto flex items-center gap-3">
                  <span className="font-semibold text-ink-2" aria-hidden>Weight</span>
                  <Segmented aria-label={`Weight of ${group.name}`} value={String(group.weight)} onChange={(value) => setWeight(i, Number(value))} options={weights} className={choice} />
                </span>
              </div>
              <Bar share={got[i].share} colour={colours[i]} />
              <ul className="ml-1.5 grid gap-3 border-l-2 border-line-strong pl-4">
                {group.processes.map((process, j) => (
                  <li key={process.name} className="grid gap-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span className="mr-auto font-mono">{process.name}</span>
                      <span className="text-ink-2" aria-hidden>Nice value</span>
                      <Segmented aria-label={`Nice value of ${process.name}`} value={String(process.nice)} onChange={(value) => setNice(i, j, Number(value))} options={nices} className={choice} />
                    </div>
                    <Bar share={got[i].processes[j]} colour={colours[i]} thin />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <ol className="grid gap-2 border-t-2 border-line bg-stage p-4 leading-snug">
          {[
            { done: low, text: "forecast.service gets less than 10% of the processor." },
            { done: inner, text: "The process resize gets less time than the process compress." },
          ].map(({ done, text }, i) => (
            <li key={text} className="flex gap-2.5">
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[0.8125rem] font-bold", done ? "bg-green text-bg" : "bg-surface text-ink-2")} aria-label={done ? "Reached" : `Goal ${i + 1}`}>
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
