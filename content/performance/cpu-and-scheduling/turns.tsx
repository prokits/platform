"use client";

import { useState } from "react";
import { Gate } from "@/components/linux/room/shared";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { play, TURN } from "./fair";

const names = ["forecast", "thumbs"];
const colours = ["bg-accent", "bg-orange"];
const nices = ["0", "5", "10"].map((value) => ({ value, label: value }));
const SHOWN = 60;

/** The scheduler turn by turn: the process with the smallest counted time gets the processor next. */
export function Turns() {
  const [nice, setNice] = useState([0, 0]);
  const [turns, setTurns] = useState(0);
  const [seen, setSeen] = useState(false);
  const { counted, order, next } = play(nice, turns);
  const highest = Math.max(...counted, TURN * 10);
  const share = (i: number) => (turns ? Math.round((100 * order.filter((who) => who === i).length) / turns) : 0);

  function go(by: number) {
    setTurns(turns + by);
    if (turns + by >= 50 && nice[0] !== nice[1]) setSeen(true);
  }

  return (
    <figure className="not-prose min-w-0 text-sm text-ink" data-enter-passthrough>
      <Gate done={seen} hint="Give one of the two processes a higher nice value, and let the scheduler choose 50 times." />
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="grid divide-y-2 divide-line sm:grid-cols-2 sm:divide-x-2 sm:divide-y-0">
          {names.map((name, i) => (
            <section key={name} className="grid content-start gap-3 p-4">
              <div className="flex h-7 items-center gap-2">
                <span className={cn("size-3.5 rounded-xs", colours[i])} aria-hidden />
                <h3 className="font-mono text-[0.9375rem] font-bold">{name}</h3>
                {i === next && <span className="ml-auto rounded-full bg-green-soft px-2.5 py-1 text-[0.8125rem] leading-none font-semibold">Next</span>}
              </div>
              <div>
                <p className="mb-1.5 font-semibold text-ink-2">Nice value</p>
                <Segmented
                  aria-label={`Nice value of ${name}`}
                  value={String(nice[i])}
                  onChange={(value) => { setNice(nice.map((old, at) => (at === i ? Number(value) : old))); setTurns(0); }}
                  options={nices}
                  className="flex w-full [&_button]:h-9 [&_button]:flex-1 [&_button]:px-1"
                />
              </div>
              <div>
                <p className="mb-1.5 flex justify-between gap-2"><span className="font-semibold text-ink-2">Counted time</span><span className="tabular">{Math.round(counted[i])} ms</span></p>
                <div className="h-3 overflow-hidden rounded-full bg-sunken" aria-hidden>
                  <div className={cn("h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none", colours[i])} style={{ width: `${(100 * counted[i]) / highest}%` }} />
                </div>
              </div>
            </section>
          ))}
        </div>
        <div className="grid gap-3 border-t-2 border-line bg-stage p-4">
          <p className="font-bold">Who had the processor</p>
          <div className="flex h-8 gap-px overflow-hidden rounded-md bg-sunken" aria-hidden>
            {order.slice(-SHOWN).map((who, i) => <span key={i} className={cn("h-full", colours[who])} style={{ width: `calc(${100 / SHOWN}% - 1px)` }} />)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => go(1)}>Next turn</Button>
            <Button size="sm" onClick={() => go(50)}>50 turns</Button>
            <Button size="sm" disabled={!turns} onClick={() => setTurns(0)}>Start again</Button>
          </div>
          <p role="status" className="min-h-[2lh] text-ink-2">
            {turns ? <>After {turns} {turns === 1 ? "turn" : "turns"} of {TURN} ms, <code>forecast</code> has had {share(0)}% of the time, and <code>thumbs</code> has had {share(1)}%.</> : "Nobody has had the processor yet. Both counted times are 0."}
          </p>
        </div>
      </div>
    </figure>
  );
}
