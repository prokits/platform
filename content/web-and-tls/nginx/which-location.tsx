"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { type Location, choose, end, locations, objection } from "./locations";

const paths = ["/index.html", "/status.js", "/health", "/api/day/2026-12-25", "/api/status.js", "/.old/status.js"];
/** The path that ends elsewhere when `^~` stands in front of /api/. */
const TWICE = "/api/status.js";
const FIRM = "api";

const key = (path: string, firm: boolean) => `${path} ${firm && path === TWICE}`;
const goals = [...paths.map((path) => key(path, false)), key(TWICE, true)];

function Row({ location, firm, note, state, onPick }: { location: Location; firm: boolean; note?: string; state?: "right" | "wrong"; onPick: () => void }) {
  const short = location.does.length < 20;
  return (
    <li>
      <button type="button" onClick={onPick} aria-label={`location ${firm ? "^~ " : ""}${location.name}${note ? `: ${note}` : ""}`}
        className={cn("relative grid w-full gap-x-4 rounded-md border-2 px-2.5 py-1.5 text-left @min-[30rem]/which:grid-cols-[minmax(0,1fr)_auto] @min-[30rem]/which:items-center sm:px-3",
          state === "right" ? "border-green bg-green-soft" : state === "wrong" ? "border-red bg-red-soft" : "border-line-strong hover:border-ink-3")}>
        <span className="min-w-0 font-mono text-[13px] leading-snug sm:text-sm">
          <span className="font-bold"><span className="text-ink-2">location</span> {firm && <span className="text-accent">^~ </span>}{location.name}</span>{" { "}
          {short ? <span className="text-[11px] text-ink-2 sm:text-xs">{location.does} </span> : <span className="block pl-3 text-[11px] leading-normal whitespace-pre-line text-ink-2 sm:text-xs">{location.does}</span>}
          {"}"}
        </span>
        <span className={cn("text-[13px] leading-snug font-semibold @min-[30rem]/which:static @min-[30rem]/which:text-right", location.kind !== "expression" && "absolute right-2.5 bottom-2", state === "right" ? "text-green" : "text-ink-2")}>{note}</span>
      </button>
    </li>
  );
}

/** Six locations of one site, and paths to send there: the learner says which one answers, and sees how nginx gets to it. */
export function WhichLocation() {
  const [path, setPath] = useState(paths[0]);
  const [firm, setFirm] = useState(false);
  const [picked, setPicked] = useState<Location>();
  const [done, setDone] = useState<string[]>([]);
  const choice = choose(path, firm ? FIRM : undefined);
  const right = picked === choice.winner;
  const count = goals.filter((goal) => done.includes(goal)).length;
  const next = paths.every((p) => done.includes(key(p, false)));

  const ask = (to: string, hat = firm) => {
    setPath(to);
    setFirm(hat);
    setPicked(undefined);
  };
  const pick = (location: Location) => {
    if (right) return;
    setPicked(location);
    if (location === choice.winner) setDone((old) => (old.includes(key(path, firm)) ? old : [...old, key(path, firm)]));
  };

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={count === goals.length} hint={next ? "Now switch ^~ on, and ask for /api/status.js again." : "Say for each path which location answers."} />
      <Stage title="Which one answers?" aspect="auto" backdrop="plain" className={cn("@container/which", labControls)}
        status={{ tone: count === goals.length ? "green" : "ink", text: `${count} of ${goals.length}` }}
        controls={<Switch checked={firm} onChange={(on) => ask(path, on)} label={<span><span className="font-mono">^~</span> in front of <span className="font-mono">/api/</span></span>} />}>
        <div className="grid gap-3 p-3 sm:p-4">
          <div role="group" aria-label="Path" className="flex flex-wrap gap-2">
            {paths.map((p) => {
              const known = done.includes(key(p, firm));
              return (
                <button key={p} type="button" aria-pressed={p === path} onClick={() => ask(p)}
                  className={cn("relative rounded-full border-2 px-2.5 font-mono text-[13px] font-bold", p === path ? "border-accent text-accent" : "border-line-strong text-ink-2 hover:text-ink")}>
                  {p}{known && <><span aria-hidden className="absolute -top-1 -right-1 grid size-4 place-content-center rounded-full bg-green text-bg"><Check className="size-3" strokeWidth={4} /></span><span className="sr-only">, known</span></>}
                </button>
              );
            })}
          </div>
          <div role="status" className="min-h-[7.75rem] text-[0.9375rem] leading-relaxed @min-[30rem]/which:min-h-[4.75rem]">
            {!picked ? (
              <p>A visitor asks for <strong className="font-mono text-[0.92em]">{path}</strong>. Select the location that answers.</p>
            ) : right ? (
              <p><CodeText text={choice.why} /> <strong className="font-bold"><CodeText text={end(path, choice.winner)} /></strong></p>
            ) : (
              <p><strong>Not this one.</strong> <CodeText text={objection(picked, path, choice)} /></p>
            )}
          </div>
          <div>
            <p className="font-mono text-[13px] leading-relaxed text-ink-2 sm:text-sm">root /var/www/station;</p>
            <ul aria-label={`Which location answers for ${path}?`} className="mt-1 grid gap-1.5">
              {locations.map((location) => (
                <Row key={location.id} location={location} firm={firm && location.id === FIRM} onPick={() => pick(location)}
                  note={right ? choice.notes[location.id] : undefined}
                  state={location === picked ? (right ? "right" : "wrong") : undefined} />
              ))}
            </ul>
          </div>
        </div>
      </Stage>
    </div>
  );
}
