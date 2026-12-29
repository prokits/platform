"use client";

import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { type Place, type Server, places, tell, winner } from "./places";

const SERVERS: Server[] = ["gull", "lighthouse"];

/** One variable and the four places that can give it a value. The learner switches them on and off for two servers. */
export function WhichValue() {
  const [server, setServer] = useState<Server>("gull");
  const [on, setOn] = useState<ReadonlySet<Place["id"]>>(new Set<Place["id"]>(["defaults"]));
  // The places that have already won once.
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set(["defaults"]));
  const won = winner(server, on);

  function show(nextServer: Server, nextOn: ReadonlySet<Place["id"]>) {
    setServer(nextServer);
    setOn(nextOn);
    const next = winner(nextServer, nextOn);
    if (next) setSeen(new Set(seen).add(next.id));
  }
  function flip(id: Place["id"]) {
    const next = new Set(on);
    if (!next.delete(id)) next.add(id);
    show(server, next);
  }

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={seen.has("group") && seen.has("host")} hint="Find a case in which group_vars wins, and one in which host_vars wins." />
      <Stage
        title="Which value wins?"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={{ tone: won ? "green" : "red", text: won ? won.value === 1 ? "1 second" : `${won.value} seconds` : "no value" }}
        readouts={<p role="status" className="min-h-[6rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[4.75rem] sm:px-5"><CodeText text={tell(server, on)} /></p>}
      >
        <div role="group" aria-label="Server" className="flex flex-wrap items-center gap-1.5 border-b-2 border-line px-3 py-3 sm:px-5">
          <span aria-hidden className="mr-1 text-sm font-bold">Server</span>
          {SERVERS.map((name) => (
            <button key={name} type="button" aria-pressed={name === server} onClick={() => show(name, on)}
              className={cn("rounded-md border-2 px-2.5 py-1.5 text-sm font-semibold", name === server ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-2 hover:text-ink")}>
              {name}
            </button>
          ))}
        </div>
        <ol className="grid divide-y-2 divide-line">
          {places.map((place) => {
            const active = on.has(place.id);
            const wins = won?.id === place.id;
            const mute = active && !wins;
            return (
              <li key={place.id} className={cn("grid grid-cols-[1fr_auto] items-center gap-x-3 px-3 py-2.5 sm:px-5", wins && "bg-green-soft")}>
                <div className="grid min-w-0 gap-0.5">
                  <p className="font-mono text-[13px] leading-snug font-semibold [overflow-wrap:anywhere]">{place.where}</p>
                  <p className="text-sm leading-snug text-ink-2">{place.about}</p>
                  {place.id !== "extra" && (
                    <p className={cn("min-h-5 font-mono text-[13px] leading-5", wins ? "font-bold text-green" : "text-ink-2", mute && "line-through")}>
                      {active ? place.line : ""}
                    </p>
                  )}
                </div>
                <button type="button" role="switch" aria-checked={active} aria-label={place.where} onClick={() => flip(place.id)}
                  className={cn("relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors motion-reduce:transition-none", active ? "border-accent bg-accent" : "border-line-strong bg-sunken")}>
                  <span aria-hidden className={cn("absolute top-0.5 left-0.5 size-5 rounded-full transition-transform motion-reduce:transition-none", active ? "translate-x-5 bg-on-accent" : "bg-ink-3")} />
                </button>
              </li>
            );
          })}
        </ol>
        <p className="border-t-2 border-line bg-sunken px-3 py-3 font-mono text-[13px] leading-5 sm:px-5">
          <span className="block font-sans text-sm text-ink-2">/etc/station/station.conf on {server}</span>
          <span className="block">station_name = <strong>{server}</strong></span>
          <span className="block">interval_s = <strong className={won ? "text-green" : "text-red"}>{won ? won.value : "?"}</strong></span>
        </p>
      </Stage>
    </div>
  );
}
