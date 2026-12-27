"use client";

import { Check, CornerDownRight, Minus, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { type Chain, type Hook, type Mark, type Packet, type Sender, type Traced, listener, readRules, recordedRules, rulesQuery, send } from "./room/netfilter";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

type Goal = "dropped" | "both";
export type NetfilterPathProps = {
  /** Ports to choose from. The first is chosen to begin with. */
  ports?: number[];
  /** Hold the step until a packet was dropped, or until one port let desk in and dropped the stranger. */
  gate?: Goal;
};

const hints: Record<Goal, string> = {
  dropped: "Send a packet that the rules drop.",
  both: "Find a port that lets desk in and drops the stranger.",
};
const names: Record<Sender, string> = { desk: "desk", stranger: "10.20.0.66", gull: "gull itself" };
const others: Hook[] = ["forward", "output", "postrouting"];
const STEP = 340;

type State = "waiting" | "no" | "on" | "accept" | "drop" | "unread";

function Row({ state, children }: { state: State; children: ReactNode }) {
  const Icon = { waiting: null, unread: null, no: Minus, on: CornerDownRight, accept: Check, drop: X }[state];
  const said = { waiting: "", unread: "not asked", no: "does not match", on: "matches, goes on", accept: "accepts", drop: "drops" }[state];
  return (
    <li className={cn("flex items-start gap-2 rounded-sm px-2 py-1 transition-colors duration-150 motion-reduce:transition-none",
      state === "accept" && "bg-green-soft", state === "drop" && "bg-red-soft", state === "on" && "bg-accent-soft")}>
      <span aria-hidden className={cn("mt-0.5 grid size-4 shrink-0 place-items-center", state === "accept" ? "text-green" : state === "drop" ? "text-red" : state === "on" ? "text-accent" : "text-ink-2")}>
        {Icon && <Icon className="size-4" strokeWidth={3} />}
      </span>
      <span className={cn("min-w-0 font-mono text-[13px] leading-5 [overflow-wrap:anywhere]", (state === "no" || state === "unread") && "text-ink-2", (state === "accept" || state === "drop") && "font-bold")}>{children}</span>
      {said && <span className="sr-only">: {said}</span>}
    </li>
  );
}

function ChainCard({ chain, marks, over }: { chain: Chain; marks: Mark[]; over: boolean }) {
  const of = (rule: Mark["rule"]): State => marks.find((m) => m.chain === chain.id && m.rule === rule)?.verdict ?? (over ? "unread" : "waiting");
  return (
    <div className="rounded-md border-2 border-line bg-surface px-1 py-1.5 sm:px-1.5">
      <p className="px-2 text-[13px] text-ink-2">table <strong className="font-mono text-ink">{chain.table}</strong>, chain <strong className="font-mono text-ink">{chain.name}</strong></p>
      {chain.sets.length > 0 && (
        <p className="px-2 font-mono text-[13px] leading-5 text-ink-2 [overflow-wrap:anywhere]">
          {chain.sets.map((set) => <span key={set.name} className="block">@{set.name} = {set.elements || "empty"}</span>)}
        </p>
      )}
      <ol className="mt-1">
        {chain.rules.map((rule, i) => <Row key={`${i} ${rule}`} state={of(i)}>{rule}</Row>)}
        {chain.hook && <Row state={of("policy")}>policy {chain.policy}</Row>}
      </ol>
    </div>
  );
}

function Stop({ name, note, tone = "ink", children }: { name: ReactNode; note?: ReactNode; tone?: "ink" | "green" | "red" | "faint"; children?: ReactNode }) {
  return (
    <li className="relative grid gap-1.5 pb-3 pl-7 last:pb-0 before:absolute before:top-3 before:bottom-[-0.75rem] before:left-[7px] before:w-0.5 before:bg-line-strong last:before:hidden">
      <span aria-hidden className={cn("absolute top-1 left-0 size-4 rounded-full border-[3px] bg-surface", tone === "green" ? "border-green bg-green" : tone === "red" ? "border-red bg-red" : tone === "faint" ? "border-line-strong" : "border-ink-2")} />
      <p className="text-sm leading-6"><strong className="mr-2">{name}</strong><span className="text-ink-2">{note}</span></p>
      {children}
    </li>
  );
}

function ending({ packet, heard, end, next }: Traced, program?: string): ReactNode {
  const who = names[packet.from];
  const one = end === "drop"
    ? heard === "refused" ? <>A rule turned the packet away, and {who} was told.</> : <>The packet is dropped. {who} hears nothing and waits.</>
    : packet.port === "ping" ? <>The kernel answers the ping itself.</>
    : heard === "answered" ? <><strong>{program ?? "A program"}</strong> answers {who}.</>
    : heard === "refused" ? <>The rules let it in, but no program listens there. {who} is refused.</>
    : <>The rules let it in, and still {who} hears nothing.</>;
  return (
    <>
      {one}
      {next && end === "accept" && packet.port !== "ping" && <> The next packet of this connection was accepted by {next.first ? "the first rule" : "the rule"} <code className="font-semibold">{next.rule}</code>.</>}
    </>
  );
}

/** The learner's own rules, and a real packet that the kernel follows through them. */
export function NetfilterPath({ ports = [22, 80, 8080], gate }: NetfilterPathProps) {
  const { phase, busy, hosts, run } = useMachine();
  const { ref, text } = useReading(rulesQuery, "", "poll", 1500);
  const [from, setFrom] = useState<Sender>("stranger");
  const [port, setPort] = useState(String(ports[0]));
  const [sending, setSending] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const [way, setWay] = useState<{ traced: Traced; rules: string; run: number }>();
  const [step, setStep] = useState(0);
  const [met, setMet] = useState<ReadonlySet<string>>(new Set());

  const live = text !== undefined;
  const rules = readRules(text ?? recordedRules);
  const now = JSON.stringify(rules.chains);
  // What was sent belongs to the rules it met. Other rules, or another machine, and it says nothing any more.
  const traced = way && way.run === run && way.rules === now ? way.traced : undefined;
  const marks = traced?.marks ?? [];
  const over = Boolean(traced) && step >= marks.length;
  const shown = marks.slice(0, step);

  useEffect(() => {
    if (!traced || over) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setStep((n) => (still ? marks.length : n + 1)), still ? 0 : STEP);
    return () => window.clearTimeout(timer);
  });

  const packet: Packet | undefined = port === "ping" ? { from, port } : /^\d{1,5}$/.test(port) && Number(port) > 0 && Number(port) < 65536 ? { from, port: Number(port) } : undefined;
  const senders: Sender[] = hosts.includes("desk") ? ["stranger", "desk", "gull"] : ["stranger", "gull"];

  async function go() {
    if (!packet || sending) return;
    setSending(true);
    setTrouble(false);
    setWay(undefined);
    try {
      const traced = await send(rules, packet);
      setStep(0);
      setWay({ traced, rules: now, run });
      setMet((old) => new Set(old).add(`${packet.from} ${packet.port} ${traced.end}`));
    } catch {
      setTrouble(true);
    } finally {
      setSending(false);
    }
  }
  const choose = (change: () => void) => { change(); setWay(undefined); };

  const dropped = [...met].some((m) => m.endsWith(" drop"));
  const both = [...met].some((m) => m.startsWith("desk ") && m.endsWith(" accept") && met.has(m.replace("desk", "stranger").replace(/accept$/, "drop")));
  const at = (hook: Hook) => rules.chains.filter((c) => c.hook === hook);
  const inside = [...at("input"), ...rules.chains.filter((c) => !c.hook && marks.some((m) => m.chain === c.id))];
  const early = at("prerouting");
  const program = packet && packet.port !== "ping" ? listener(rules, packet) : undefined;
  const card = from === "gull" ? "lo" : "eth0";

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      {gate && <Gate done={over && (gate === "both" ? both : dropped)} hint={hints[gate]} />}
      <Stage title={<>A packet for <span className="font-mono">gull</span></>} aspect="auto" backdrop="plain" className={labControls}
        status={sending ? { tone: "accent", text: "On its way" } : over && traced ? (traced.end === "drop" ? { tone: "red", text: "Dropped" } : { tone: "green", text: "Accepted" }) : live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Recorded example" }}
        caption={<>{phase === "failed" && `${machineFailed} `}The rules are gull&apos;s own, read as they are now. A real packet is sent, and the kernel says which rules it met (<code>nft monitor trace</code>).</>}>
        <form className="grid gap-2.5 border-b-2 border-line p-3 sm:px-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="w-10 text-sm font-bold">From</span>
            <Segmented size="sm" aria-label="From" value={from} onChange={(v) => choose(() => setFrom(v))} options={senders.map((value) => ({ value, label: names[value] }))} />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <label htmlFor="netfilter-port" className="w-10 text-sm font-bold">Port</label>
            <input id="netfilter-port" value={port} onChange={(e) => choose(() => setPort(e.target.value.trim()))} inputMode="numeric" maxLength={5} spellCheck={false} autoComplete="off" aria-invalid={!packet || undefined}
              className="h-10 w-20 rounded-md border-2 border-line-strong bg-bg px-2.5 font-mono text-base font-semibold" />
            <div role="group" aria-label="Examples" className="flex flex-wrap gap-1.5">
              {[...ports.map(String), "ping"].map((value) => (
                <button key={value} type="button" aria-pressed={value === port} onClick={() => choose(() => setPort(value))}
                  className={cn("rounded-full border-2 px-3 font-mono text-[13px] font-bold", value === port ? "border-accent text-accent" : "border-line-strong text-ink-2 hover:text-ink")}>
                  {value}
                </button>
              ))}
            </div>
            <Button type="submit" size="sm" variant="primary" className="ml-auto" disabled={phase !== "ready" || busy || sending || !live || !packet}>Send</Button>
          </div>
        </form>
        <ol className="px-3 py-3.5 sm:px-4">
          <Stop name={<span className="font-mono">{card}</span>} note={packet ? <>{packet.port === "ping" ? "A ping" : <>The first packet to port {packet.port}</>} arrives from {names[from]}.</> : "Which port?"} />
          <Stop name="prerouting" tone={early.length ? "ink" : "faint"} note={early.length ? undefined : "No chain hangs here."}>
            {early.map((chain) => <ChainCard key={chain.id} chain={chain} marks={shown} over={over} />)}
          </Stop>
          <Stop name="For this machine?" note={<>Yes, so the next hook is <strong className="text-ink">input</strong>.</>} />
          <Stop name="input" tone={inside.length ? "ink" : "faint"} note={inside.length ? undefined : "No chain hangs here, so everything passes."}>
            {inside.map((chain) => <ChainCard key={chain.id} chain={chain} marks={shown} over={over} />)}
          </Stop>
          <Stop name={packet?.port === "ping" ? "The kernel" : (program ?? "Nobody")} tone={over && traced ? (traced.end === "drop" ? "red" : "green") : "ink"}
            note={over && traced?.end === "drop" ? "never hears of it." : packet?.port === "ping" ? "answers pings." : program ? `listens on port ${port}.` : packet ? `listens on port ${port} here.` : ""} />
        </ol>
        <div role="status" className="border-t-2 border-line bg-surface px-3 py-2.5 text-sm leading-snug sm:px-4">
          {trouble ? "The packet could not be followed. Send it again." : over && traced ? ending(traced, program) : sending || traced ? "The packet is on its way." : live ? "Nothing has been sent yet." : "Packets can be sent once the machine is on."}
        </div>
        <p className="border-t-2 border-line px-3 py-2 text-[13px] leading-snug text-ink-2 sm:px-4">
          Other hooks: {others.map((hook, i) => {
            const chains = at(hook);
            return <span key={hook}>{i > 0 && ", "}<strong>{hook}</strong> {chains.length ? chains.map((c) => `with ${c.table} ${c.name}, policy ${c.policy}`).join(" and ") : "empty"}</span>;
          })}.
        </p>
      </Stage>
    </div>
  );
}
