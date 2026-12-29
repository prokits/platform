"use client";

import { useState } from "react";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { type Switch, search, switches } from "./search";

/** The way of the loader from place to place, with what the learner has done to help it. */
export function LibrarySearch() {
  const [on, setOn] = useState<ReadonlySet<Switch>>(new Set());
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const stops = search(on);
  const found = stops.find((stop) => stop.state === "found");

  function flip(id: Switch) {
    const next = new Set(on);
    if (!next.delete(id)) next.add(id);
    // The list cannot be made again before there is something new for it.
    if (id === "copied") next.delete("ldconfig");
    setOn(next);
    const hit = search(next).find((stop) => stop.state === "found");
    if (hit) setSeen(new Set(seen).add(hit.id));
  }

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={seen.has("variable") && seen.has("cache")} hint="Let the loader find the library once with the variable, and once in its list." />
      <Stage
        title="Where is libunits.so?"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={{ tone: found ? "green" : "red", text: found ? "Found" : "Not found" }}
        readouts={
          <p role="status" className="min-h-[4.75rem] px-4 py-3.5 font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere] sm:px-5">
            {found ? "10.0 m/s are 19.4 knots" : "./wind: error while loading shared libraries: libunits.so: cannot open shared object file: No such file or directory"}
          </p>
        }
      >
        <ul className="grid divide-y-2 divide-line border-b-2 border-line">
          {switches.map(({ id, name, about }) => {
            const active = on.has(id);
            const off = id === "ldconfig" && !on.has("copied");
            return (
              <li key={id} className={cn("grid grid-cols-[1fr_auto] items-center gap-x-3 px-3 py-2 sm:px-5", off && "opacity-50")}>
                <div className="grid min-w-0 gap-0.5">
                  <p className="font-mono text-[13px] leading-snug font-semibold [overflow-wrap:anywhere]">{name}</p>
                  <p className="text-sm leading-snug text-ink-2">{about}</p>
                </div>
                <button type="button" role="switch" aria-checked={active} aria-label={about} disabled={off} onClick={() => flip(id)}
                  className={cn("relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors motion-reduce:transition-none", active ? "border-accent bg-accent" : "border-line-strong bg-sunken")}>
                  <span aria-hidden className={cn("absolute top-0.5 left-0.5 size-5 rounded-full transition-transform motion-reduce:transition-none", active ? "translate-x-5 bg-on-accent" : "bg-ink-3")} />
                </button>
              </li>
            );
          })}
        </ul>
        <ol className="grid gap-1.5 px-3 py-3 sm:px-5 sm:py-4">
          {stops.map((stop, i) => (
            <li key={stop.id} className={cn("grid grid-cols-[1.75rem_1fr] items-start gap-x-2.5 rounded-md border-2 px-3 py-2",
              stop.state === "found" ? "border-green bg-green-soft" : stop.state === "unused" ? "border-line opacity-55" : "border-line")}>
              <span className={cn("grid size-6 place-items-center rounded-full text-[13px] font-bold", stop.state === "found" ? "bg-green text-on-accent" : "bg-sunken text-ink-2")}>{i + 1}</span>
              <div className="grid min-w-0 gap-0.5">
                <p className="text-sm font-bold">{stop.where}</p>
                <p className={cn("text-sm leading-snug [overflow-wrap:anywhere]", stop.state === "found" ? "font-mono text-[13px] font-semibold text-green" : "text-ink-2")}>{stop.says}</p>
              </div>
            </li>
          ))}
        </ol>
      </Stage>
    </div>
  );
}
