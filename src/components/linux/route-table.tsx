"use client";

import { type ReactNode, useState } from "react";
import { Stage } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import type { Host } from "@/lib/machine/states";
import { type Route, agree, bits, choose, fits, number, prefix, readRoutes, recordedRoutes, routeQuery } from "./room/routes";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

export type RouteTableProps = {
  /** The computer whose table is shown first. */
  on?: Host;
  /** Destinations to choose from. The first is chosen to begin with. */
  examples?: string[];
  /** Hold the step until the learner has seen one go straight there and one go to the router. */
  gate?: boolean;
};

const DEFAULTS = ["10.20.0.9", "192.0.2.10", "127.0.0.1"];

/** 32 bits in their four groups. `tone` colours each. */
function Bits({ value, tone, label }: { value: number; tone: (i: number) => string; label: string }) {
  const text = bits(value);
  return (
    <span role="img" aria-label={label} className="flex gap-1.5 font-mono text-[11px] leading-5 font-semibold sm:gap-2.5 sm:text-sm">
      {[0, 8, 16, 24].map((start) => (
        <span key={start} className="flex flex-1">
          {Array.from(text.slice(start, start + 8), (bit, i) => (
            <span key={i} className={cn("flex-1 text-center", tone(start + i))}>{bit}</span>
          ))}
        </span>
      ))}
    </span>
  );
}

function RouteRow({ route, to, won, shorter }: { route: Route; to: number; won: boolean; shorter: boolean }) {
  const same = agree(route.network, to);
  const fit = fits(route, to);
  return (
    <li className={cn("grid gap-1 rounded-md border-2 px-2 py-2 sm:px-3", won ? "border-green bg-green-soft" : "border-line")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px] sm:text-sm">
        <span className="font-mono font-bold">
          {prefix(route)}
          <span className="font-medium text-ink-2">{route.kind === "own" ? " this machine" : `${route.via ? ` via ${route.via}` : ""}${route.dev ? ` dev ${route.dev}` : " unreachable"}`}</span>
        </span>
        <span className={cn("font-bold", won ? "text-green" : fit ? "text-ink-2" : "text-red")}>
          {won ? "Decides" : fit ? (shorter ? "Fits, but is shorter" : "Fits, with a higher metric") : `Differs at bit ${same + 1}`}
        </span>
      </div>
      <Bits value={route.network} label={`${route.length} bits count, ${Math.min(same, route.length)} agree`}
        tone={(i) => (i >= route.length ? "text-ink-4/45" : i < same ? "bg-green/20 text-green" : i === same ? "bg-red/20 text-red" : "text-ink-3")} />
    </li>
  );
}

function verdict(route: Route | undefined, to: string): ReactNode {
  if (!route) return <>No route fits. The program is told at once: <code>Network is unreachable</code>.</>;
  if (route.kind === "own") return <>{to} is this machine itself. The packet never leaves it.</>;
  if (route.kind === "refused") return <>A route that says no. The program is told at once that {to} cannot be reached.</>;
  if (route.kind === "router") return <>The packet stays addressed to {to}. The frame around it goes to the hardware address of <strong>{route.via}</strong>, which passes it on.</>;
  return <>{to} is on the same network as {route.dev}. The frame goes <strong>straight to it</strong>, once ARP has found its hardware address.</>;
}

export function RouteTable({ on = "gull", examples = DEFAULTS, gate = false }: RouteTableProps) {
  const { phase, hosts } = useMachine();
  const [picked, setPicked] = useState<Host>(on);
  // Before the machines are on, `hosts` does not say whether desk will be there.
  const host = phase === "off" || hosts.includes(picked) ? picked : "gull";
  const { ref, text } = useReading(routeQuery, "", "poll", 1500, host);
  const [typed, setTyped] = useState(examples[0]);
  const [met, setMet] = useState<ReadonlySet<Route["kind"]>>(new Set());
  const live = text !== undefined;
  const routes = readRoutes(text ?? recordedRoutes(host));
  const to = number(typed);
  const route = to === undefined ? undefined : choose(routes, to);

  function aim(address: string) {
    setTyped(address);
    const n = number(address);
    const found = n === undefined ? undefined : choose(routes, n);
    if (found && !met.has(found.kind)) setMet(new Set(met).add(found.kind));
  }

  // The example that is chosen from the start counts as seen.
  const first = choose(routes, number(examples[0]) ?? 0)?.kind;
  const seen = (kind: Route["kind"]) => met.has(kind) || first === kind;

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      {gate && <Gate done={seen("link") && seen("router")} hint="Find an address that is reached directly, and one that goes by the router." />}
      <Stage title={<>Routes of <span className="font-mono">{live ? host : "gull"}</span></>} aspect="auto" backdrop="plain" className={labControls}
        status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Recorded example" }}
        toolbar={hosts.includes("desk") && <Segmented size="sm" aria-label="Computer" value={host} onChange={setPicked} options={[{ value: "desk", label: "desk" }, { value: "gull", label: "gull" }]} />}
        caption={<>
          {phase === "failed" && `${machineFailed} `}
          The bits that count are dark or coloured, the rest is pale. The longest prefix whose bits all agree decides.
        </>}>
        <div className="grid gap-3 p-3 sm:p-4">
          <div className="grid gap-2">
            <label className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-sm font-bold">To</span>
              <input value={typed} onChange={(e) => aim(e.target.value)} aria-invalid={to === undefined || undefined} inputMode="decimal"
                spellCheck={false} autoCorrect="off" autoCapitalize="off" maxLength={15}
                className="w-44 rounded-md border-2 border-line-strong bg-bg px-3 py-2 font-mono text-base font-semibold" />
            </label>
            <div role="group" aria-label="Examples" className="flex flex-wrap gap-1.5">
              {examples.map((address) => (
                <button key={address} type="button" aria-pressed={address === typed} onClick={() => aim(address)}
                  className={cn("rounded-full border-2 px-3 font-mono text-[13px] font-bold", address === typed ? "border-accent text-accent" : "border-line-strong text-ink-2 hover:text-ink")}>
                  {address}
                </button>
              ))}
            </div>
            <div className="rounded-md border-2 border-transparent bg-sunken px-2 py-2 sm:px-3">
              {to === undefined ? <p className="text-sm font-semibold">Four numbers from 0 to 255, with dots between them.</p> : (
                <Bits value={to} label={`${typed} in binary`} tone={(i) => (route && i < route.length ? "text-green" : "text-ink")} />
              )}
            </div>
          </div>
          {to !== undefined && (
            <>
              <ol className="grid gap-1.5" aria-label="Routes, longest prefix first">
                {routes.map((r) => <RouteRow key={r.id} route={r} to={to} won={r === route} shorter={Boolean(route && r.length < route.length)} />)}
              </ol>
              <p role="status" className="text-sm leading-snug">{verdict(route, typed.trim())} <span className="text-ink-2">The kernel&apos;s own answer: <code className="font-bold whitespace-nowrap">ip route get {typed.trim()}</code></span></p>
            </>
          )}
        </div>
      </Stage>
    </div>
  );
}
