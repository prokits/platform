"use client";

import { Archive, Camera, Check, CopyCheck, FileText, HardDrive, Minus, type LucideIcon, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { ACCIDENTS, COPIES, type Copy, fates, outcome, type Rule, type State } from "./copies";

const icons: Record<Copy, LucideIcon> = { raid: HardDrive, archives: Archive, mirror: CopyCheck, away: Camera };
const marks: Record<State, { icon: LucideIcon; solid: string; text: string; word: string }> = {
  good: { icon: Check, solid: "bg-green text-bg", text: "text-green", word: "saved" },
  old: { icon: Minus, solid: "bg-orange text-bg", text: "text-orange", word: "partly saved" },
  lost: { icon: X, solid: "bg-red text-bg", text: "text-red", word: "lost" },
};

function Mark({ state, className }: { state: State; className?: string }) {
  const { icon: Icon, solid, word } = marks[state];
  return (
    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", solid, className)}>
      <Icon className="size-3.5" strokeWidth={3} aria-hidden />
      <span className="sr-only">{word}</span>
    </span>
  );
}

/** Choose the copies, choose an accident, see what is left. */
export function BackupPlan() {
  const [plan, setPlan] = useState<ReadonlySet<Copy | Rule>>(new Set(["archives"]));
  const [chosen, setChosen] = useState(ACCIDENTS[0].id);
  const accident = ACCIDENTS.find(({ id }) => id === chosen) ?? ACCIDENTS[0];
  const now = fates(accident, plan);
  const saved = ACCIDENTS.filter((a) => outcome(a, plan) === "good").length;

  const flip = (part: Copy | Rule) => setPlan((old) => {
    const next = new Set(old);
    if (!next.delete(part)) next.add(part);
    return next;
  });

  const tile = (id: Copy) => {
    const { name } = COPIES.find((copy) => copy.id === id)!;
    const Icon = icons[id];
    const on = plan.has(id);
    const state = now.find((copy) => copy.id === id)?.state;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={on}
        onClick={() => flip(id)}
        className={cn(
          "relative flex h-14 flex-1 flex-col sm:h-[4.25rem] items-center justify-center gap-1 rounded-lg px-1 text-[0.8125rem] leading-tight font-bold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97]",
          on ? "bg-accent text-on-accent" : "border-2 border-dashed border-line-strong bg-surface text-ink-3 hover:text-ink",
        )}
      >
        <Icon className="size-5" aria-hidden />
        {name}
        {state && <Mark state={state} className="absolute -top-1.5 -right-1.5 ring-2 ring-stage" />}
      </button>
    );
  };

  return (
    <figure className="not-prose mx-auto max-w-[620px] text-ink">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="grid gap-3 bg-stage p-3 sm:grid-cols-[2.1fr_1fr] sm:p-4">
          <Place name="The station" burnt={chosen === "fire"} roof="bg-cyan">
            <Machine name="gull">
              <div className="relative flex h-14 flex-1 flex-col sm:h-[4.25rem] items-center justify-center gap-1 rounded-lg bg-mat px-1 text-[0.8125rem] leading-tight font-bold ring-2 ring-line-strong ring-inset">
                <FileText className="size-5" aria-hidden />
                Readings
              </div>
              {tile("raid")}
              {tile("archives")}
            </Machine>
            <Machine name="desk">{tile("mirror")}</Machine>
          </Place>
          <Place name="Another building" roof="bg-violet">
            <div className="flex items-center gap-3 sm:mt-6 sm:flex-col sm:items-stretch">
              <div className="flex grow">{tile("away")}</div>
              <Switch
                label="gull can add, but not delete"
                checked={plan.has("adds")}
                disabled={!plan.has("away")}
                onChange={() => flip("adds")}
              />
            </div>
          </Place>
        </div>
        <div className="border-t-2 border-line px-3 py-1.5 sm:px-4">
          <Switch label="Somebody gets a message if the backup fails" checked={plan.has("told")} onChange={() => flip("told")} />
        </div>
        <div className="border-t-2 border-line p-3 sm:p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Accidents">
            {ACCIDENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={a.id === chosen}
                onClick={() => setChosen(a.id)}
                className={cn(
                  "flex h-11 items-center gap-2 rounded-lg border-2 px-2.5 text-left text-[0.8125rem] leading-tight font-bold transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.98]",
                  a.id === chosen ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong",
                )}
              >
                <Mark state={outcome(a, plan)} />
                {a.name}
              </button>
            ))}
          </div>
          <div className="mt-3.5 min-h-[9.5rem] text-[0.9375rem] leading-snug" aria-live="polite">
            <p className="font-semibold">{accident.story}</p>
            {now.length ? (
              <ul className="mt-2 grid gap-1.5">
                {now.map(({ id, name, state, why }) => (
                  <li key={id} className="text-ink-2"><strong className={marks[state].text}>{name}.</strong> {why}</li>
                ))}
              </ul>
            ) : <p className="mt-2 text-ink-2">There is no copy, so everything is lost.</p>}
          </div>
          <p className="mt-2 border-t-2 border-line pt-3 text-sm font-bold">
            {saved === ACCIDENTS.length
              ? `All six accidents have a good ending. You use ${plan.size} parts.`
              : `${saved} of the 6 accidents ${saved === 1 ? "has" : "have"} a good ending.`}
          </p>
        </div>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">All copies are made every night. The mirror is always an exact copy of gull. Archives are kept for 7 nights, and snapshots for 30.</figcaption>
    </figure>
  );
}

function Place({ name, roof, burnt, children }: { name: string; roof: string; burnt?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <div className={cn("flex h-8 items-center justify-between rounded-t-lg px-3 text-sm font-bold text-bg transition-colors duration-200", burnt ? "bg-red" : roof)}>
        {name}
        {burnt && <span>burned down</span>}
      </div>
      <div className="flex grow flex-col gap-2 rounded-b-lg bg-surface p-2.5">{children}</div>
    </div>
  );
}

function Machine({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 sm:block">
      <p className="w-8 shrink-0 font-mono text-[0.8125rem] font-semibold text-ink-2 sm:mb-1">{name}</p>
      <div className="flex grow gap-2.5">{children}</div>
    </div>
  );
}
