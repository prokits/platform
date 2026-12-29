"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";

/*
 * All eighteen tunnels were opened on the lab's machines, and the port tried with curl and nc. What cannot be reached looks
 * the same each time from outside: `Connection reset by peer`. Port 80 of gull is open since lesson 11.3.
 */
type Kind = "L" | "R";
type Target = "127.0.0.1" | "gull" | "mast";
type Port = "22" | "80" | "8080";
type Computer = "desk" | "gull" | "mast";
type Way = { opens: Computer; connects: Computer; to: Computer | null; who?: string; result: string };

const kinds: { value: Kind; label: string }[] = [{ value: "L", label: "-L" }, { value: "R", label: "-R" }];
const targets: { value: Target; label: string }[] = [{ value: "127.0.0.1", label: "127.0.0.1" }, { value: "gull", label: "gull" }, { value: "mast", label: "mast" }];
const ports: { value: Port; label: string }[] = [{ value: "22", label: "22" }, { value: "80", label: "80" }, { value: "8080", label: "8080" }];

/** Which program listens on which port: [its name in the picture, the sentence below it]. */
const programs: Record<Computer, Partial<Record<Port, [string, string]>>> = {
  desk: { "22": ["sshd", "The SSH server of desk answers, so you could log in to desk."] },
  gull: { "22": ["sshd", "The SSH server of gull answers, so you could log in to gull."], "80": ["page", "nginx answers with the page of the station."], "8080": ["API", "The API of the station answers."] },
  mast: { "22": ["sshd", "The SSH server of mast answers, so you could log in to mast."], "80": ["battery", "The web service of mast answers with the state of its battery."] },
};

function follow(kind: Kind, target: Target, port: Port): Way {
  const [opens, connects]: Computer[] = kind === "L" ? ["desk", "gull"] : ["gull", "desk"];
  const to = target === "127.0.0.1" ? connects : target;
  if (to === "mast" && connects === "desk") return { opens, connects, to: null, result: "Nobody answers, because desk does not know the name `mast`, and it cannot reach this computer." };
  const found = programs[to][port];
  if (target === "gull" && port === "8080") return { opens, connects, to, result: "The connection is refused. The API only listens on 127.0.0.1, but the name `gull` leads to another address of gull." };
  if (!found) return { opens, connects, to, result: `The connection is refused, because no program listens on port ${port} of ${to}.` };
  return { opens, connects, to, who: found[0], result: found[1] };
}

const goals = [
  { id: "L 127.0.0.1 8080", text: "On desk, read the API of gull" },
  { id: "L mast 80", text: "On desk, read the battery of mast" },
  { id: "R 127.0.0.1 22", text: "On gull, log in to desk" },
];

const places: Record<Computer, number> = { desk: 15, gull: 50, mast: 85 };
const TUNNEL = 76, LAST = 148;

/** A port, as a chip in the middle of a computer. */
function Chip({ x, y, text, under, className }: { x: number; y: number; text: string; under: string; className: string }) {
  return (
    <svg x={`${x}%`} y={y} overflow="visible" className={className}>
      <rect x={-29} y={-13} width={58} height={26} rx={8} className="fill-surface stroke-current" strokeWidth={2.5} />
      <text textAnchor="middle" y={5} className="fill-current font-mono text-[13px] font-semibold">{text}</text>
      <text textAnchor="middle" y={28} className="fill-current text-[12.5px] font-bold">{under}</text>
    </svg>
  );
}

/** Through the tunnel from the computer that opens the port, then down and on to where the last connection goes. */
function Picture({ way, port }: { way: Way; port: Port }) {
  const { opens, connects, to, who } = way;
  const from = places[opens], x = places[connects], end = places[to ?? connects];
  const right = x > from;
  const last = who ? "text-green" : "text-red";
  return (
    <svg aria-hidden width="100%" height={190} className="block">
      {(Object.keys(places) as Computer[]).map((name) => (
        <g key={name}>
          <rect x={`${places[name] - 13}%`} y={2} width="26%" height={186} rx={12} className="fill-sunken" />
          <text x={`${places[name]}%`} y={32} textAnchor="middle" className="fill-ink font-mono text-[15px] font-bold">{name}</text>
        </g>
      ))}
      <line x1={`${from}%`} x2={`${x}%`} y1={TUNNEL} y2={TUNNEL} className="stroke-accent" strokeWidth={10} strokeLinecap="round" />
      <svg x="32.5%" y={TUNNEL} overflow="visible">
        <text textAnchor="middle" y={-12} className="fill-(--accent-ink) text-[13px] font-bold">SSH</text>
        <path d={right ? "M-3-3.5 3 0-3 3.5" : "M3-3.5-3 0 3 3.5"} className="fill-none stroke-surface" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <g className={last}>
        <line x1={`${x}%`} x2={`${x}%`} y1={TUNNEL} y2={LAST} className="stroke-current" strokeWidth={2.5} strokeDasharray={who ? undefined : "5 4"} />
        <line x1={`${x}%`} x2={`${end}%`} y1={LAST} y2={LAST} className="stroke-current" strokeWidth={2.5} strokeDasharray={who ? undefined : "5 4"} />
        <svg x={`${end}%`} y={LAST} overflow="visible">
          <path d={end === x ? "M-6-23 0-13 6-23Z" : "M-39-6-29 0-39 6Z"} className="fill-current" />
        </svg>
      </g>
      <circle cx={`${x}%`} cy={TUNNEL} r={7} className="fill-surface stroke-accent" strokeWidth={3} />
      <Chip x={from} y={TUNNEL} text="9000" under="opens" className="text-accent" />
      <Chip x={end} y={LAST} text={to ? port : "?"} under={who ?? "nobody"} className={last} />
    </svg>
  );
}

function Choice<T extends string>({ title, options, value, onChange }: { title: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={title} className="grid content-start gap-1.5">
      <p aria-hidden className="text-sm font-bold">{title}</p>
      <div className="flex gap-1.5">
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}
            className={cn("rounded-md border-2 px-2.5 py-1.5 font-mono text-sm font-semibold", option.value === value ? "border-accent bg-accent-soft text-ink" : "border-line-strong text-ink-2 hover:text-ink")}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One tunnel between desk and gull: on which computer the port is opened, which computer connects to the destination, and who answers. */
export function Tunnel() {
  const [kind, setKind] = useState<Kind>("L");
  const [target, setTarget] = useState<Target>("127.0.0.1");
  const [port, setPort] = useState<Port>("22");
  const [reached, setReached] = useState<string[]>([]);
  const way = follow(kind, target, port);

  const choose = (next: { kind?: Kind; target?: Target; port?: Port }) => {
    const now = { kind, target, port, ...next };
    setKind(now.kind);
    setTarget(now.target);
    setPort(now.port);
    setReached([...reached, `${now.kind} ${now.target} ${now.port}`]);
  };

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={goals.every(({ id }) => reached.includes(id))} hint="Find a tunnel for each of the three goals." />
      <Stage title="An SSH tunnel" aspect="auto" backdrop="plain" controlColumns={1} className={cn("@container/tunnel", labControls)}
        status={way.who ? { tone: "green", text: "There is an answer" } : { tone: "red", text: "There is no answer" }}
        controls={
          <div className="flex flex-wrap gap-x-6 gap-y-4">
            <Choice title="Option" options={kinds} value={kind} onChange={(value) => choose({ kind: value })} />
            <Choice title="Address" options={targets} value={target} onChange={(value) => choose({ target: value })} />
            <Choice title="Port" options={ports} value={port} onChange={(value) => choose({ port: value })} />
          </div>
        }>
        <div className="grid gap-3 px-3 pt-4 pb-4 sm:px-5">
          <ul aria-label="Goals" className="grid gap-1.5 border-b-2 border-line pb-3 text-sm font-semibold">
            {goals.map(({ id, text }) => {
              const done = reached.includes(id);
              return (
                <li key={id} className={cn("flex items-center gap-2", done ? "text-green" : "text-ink-2")}>
                  <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", done ? "border-green bg-green-soft" : "border-line-strong")}>
                    {done && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  {text}
                  <span className="sr-only">{done ? "reached" : "not reached yet"}</span>
                </li>
              );
            })}
          </ul>
          <p className="text-center font-mono text-sm font-semibold sm:text-base">
            ssh -fN -{kind} <span className="text-accent">9000</span>:<span className={way.who ? "text-green" : "text-red"}>{target}:{port}</span> gull
          </p>
          <Picture way={way} port={port} />
          <div role="status" className="min-h-[12.5rem] text-[0.9375rem] leading-relaxed @min-[28rem]/tunnel:min-h-[8.5rem]">
            <ol className="grid list-decimal gap-1 pl-5">
              <li>Port 9000 is opened on <strong>{way.opens}</strong>.</li>
              <li>Everything that arrives there is sent to <strong>{way.connects}</strong> through SSH.</li>
              <li>
                Then <strong>{way.connects}</strong> {way.to ? "connects" : "tries to connect"} to port {port} of {target}.{target === "127.0.0.1" && ` This address leads back to ${way.connects} itself.`}
              </li>
            </ol>
            <p className={cn("mt-2 font-semibold", way.who ? "text-green" : "text-red")}><CodeText text={way.result} /></p>
          </div>
        </div>
      </Stage>
    </div>
  );
}
