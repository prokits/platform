"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type Did, type Gull, type Way, lines, run, shown, starts, tell } from "./two-ways";

const saidTones: Record<Did["tone"], string> = { changed: "text-ink", same: "text-ink-2", error: "text-red" };

function Choice({ label, options, value, onChange }: { label: string; options: string[]; value: number; onChange: (next: number) => void }) {
  return (
    <div role="group" aria-label={label} className="grid gap-1">
      <span aria-hidden className="text-sm font-bold">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((name, i) => (
          <button key={name} type="button" aria-pressed={i === value} onClick={() => onChange(i)}
            className={cn("rounded-md border-2 px-2.5 py-1.5 text-sm font-semibold", i === value ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-2 hover:text-ink")}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

const WAYS: Way[] = ["script", "description"];

/** Four facts about gull. The learner chooses how gull looks before, and runs a script or a description on it, twice. */
export function ScriptOrState() {
  const [start, setStart] = useState(0);
  const [way, setWay] = useState<Way>("script");
  const [now, setNow] = useState<{ gull: Gull; did: Did[]; times: number }>({ gull: starts[0].gull, did: [], times: 0 });
  // The ways that have been run twice in a row.
  const [seen, setSeen] = useState<ReadonlySet<Way>>(new Set());

  const facts = shown(now.gull);
  const right = facts.filter((fact) => fact.right).length;
  const again = (to: number) => setNow({ gull: starts[to].gull, did: [], times: 0 });

  function press() {
    const { gull, did } = run(way, now.gull);
    setNow({ gull, did, times: now.times + 1 });
    if (now.times === 1) setSeen(new Set(seen).add(way));
  }

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={seen.size === 2} hint="Run the script twice, and run the description twice." />
      <Stage
        title="Two ways to set up gull"
        aspect="auto"
        backdrop="plain"
        controlColumns={1}
        className={labControls}
        status={{ tone: right === facts.length ? "green" : "ink", text: `${right} of ${facts.length} right` }}
        onReset={now.times ? () => again(start) : undefined}
        caption="This is a model with four facts. The messages are the ones that Debian prints."
        readouts={
          <p role="status" className="min-h-[7.5rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[5.25rem] sm:px-5">
            <CodeText text={now.times ? tell(way, now.times, now.gull, now.did) : starts[start].about} />
          </p>
        }
        controls={
          <div className="grid gap-3.5">
            <Choice label="gull before the first run" options={starts.map((one) => one.name)} value={start} onChange={(to) => { setStart(to); again(to); }} />
            <Choice label="What you run" options={["The script", "The description"]} value={WAYS.indexOf(way)} onChange={(to) => { setWay(WAYS[to]); again(start); }} />
            <Button variant="primary" size="sm" className="h-10 justify-self-start" onClick={press}>{now.times ? "Run it again" : "Run it"}</Button>
          </div>
        }
      >
        <ol className="grid divide-y-2 divide-line">
          {lines.map(({ fact, script, state }, i) => {
            const { value, right: good } = facts[i];
            const did = now.did[i];
            return (
              <li key={fact} className="grid grid-cols-[1.5rem_1fr] gap-x-2.5 px-3 py-2.5 sm:px-5">
                <span className={cn("mt-0.5 grid size-5 place-items-center rounded-full", good ? "bg-green-soft text-green" : "bg-red-soft text-red")}>
                  {good ? <Check aria-label="right" className="size-3.5" strokeWidth={3.5} /> : <X aria-label="not right" className="size-3.5" strokeWidth={3.5} />}
                </span>
                <div className="grid min-w-0 gap-1">
                  <p className={cn("text-[13px] leading-snug", way === "script" ? "font-mono font-semibold [overflow-wrap:anywhere]" : "text-sm font-semibold")}>{way === "script" ? script : state}</p>
                  <p className="flex flex-wrap gap-x-2 text-sm leading-snug">
                    <span className="text-ink-2">{fact}:</span>
                    <span className={cn("font-mono text-[13px] font-semibold", good ? "text-green" : "text-red")}>{value}</span>
                  </p>
                  <p className={cn("min-h-5 text-[13px] leading-snug [overflow-wrap:anywhere]", did && saidTones[did.tone], did?.tone === "error" && "font-mono")}>{did?.said}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Stage>
    </div>
  );
}
