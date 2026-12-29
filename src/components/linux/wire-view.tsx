"use client";

import { Fragment, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Stage, type StageStatus } from "@/components/stage";
import { cn } from "@/lib/cn";
import { machine, useMachine } from "@/lib/machine/machine";
import type { Host } from "@/lib/machine/states";
import { type Kind, type Layer, type Row, type Sight, type Station, Wire, layers, readCapture } from "./room/frames";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";
import { recordedWire } from "./room/wire-recording";

export type WireViewProps = {
  /** Hold the step until this has passed on the network. A port can follow some of them: "handshake:80". */
  gate?: Sight;
  /** Kinds that are switched off to begin with. */
  hide?: Kind[];
  /** Show a file that tcpdump wrote instead of what passes now: "~/web.pcap". `on` is the computer it is on. */
  file?: string;
  on?: Host;
};

const hints: Record<string, string> = {
  arp: "Make desk ask for a hardware address, so that you see the question and the answer here.",
  ping: "Send a ping, so that you see the request and the answer here.",
  expired: "Send a packet whose time to live is too short for the way.",
  unreachable: "Send a packet to an address that cannot be reached, so that you see the error message here.",
  dns: "Ask the name server for a name, so that you see the question and the answer here.",
  "no such name": "Ask the name server for a name that does not exist.",
  handshake: "Open a TCP connection, so that you see its first three packets here.",
  refused: "Connect to a port on which no program is listening.",
  silent: "Connect to a port that does not give any answer.",
  http: "Get a page over HTTP, so that you see the request here.",
  ssh: "Connect to the other computer with SSH.",
  tls: "Open a TLS connection.",
};

const order: Station[] = ["stranger", "desk", "gull", "router", "outside"];
const stations: Record<Station, { name: string; address: string }> = {
  stranger: { name: "stranger", address: "10.20.0.66" },
  desk: { name: "desk", address: "10.20.0.3" },
  gull: { name: "gull", address: "10.20.0.2" },
  router: { name: "router", address: "10.20.0.1" },
  outside: { name: "outside.test", address: "192.0.2.10" },
};

const kinds: { kind: Kind; name: string; ink: string; line: string; fill: string }[] = [
  { kind: "arp", name: "ARP", ink: "text-orange", line: "bg-orange", fill: "fill-orange" },
  { kind: "icmp", name: "ICMP", ink: "text-violet", line: "bg-violet", fill: "fill-violet" },
  { kind: "dns", name: "DNS", ink: "text-cyan", line: "bg-cyan", fill: "fill-cyan" },
  { kind: "tcp", name: "TCP", ink: "text-accent", line: "bg-accent", fill: "fill-accent" },
  { kind: "udp", name: "UDP", ink: "text-pink", line: "bg-pink", fill: "fill-pink" },
  { kind: "ntp", name: "NTP", ink: "text-ink-2", line: "bg-ink-3", fill: "fill-ink-3" },
];
const bad = { ink: "text-red", line: "bg-red", fill: "fill-red" };
const look = (row: Row) => (row.bad ? bad : kinds.find((k) => k.kind === row.kind)!);

const levels: Record<Layer["level"], { edge: string; ink: string; soft: string }> = {
  link: { edge: "border-orange", ink: "text-orange", soft: "bg-orange-soft" },
  network: { edge: "border-green", ink: "text-green", soft: "bg-green-soft" },
  transport: { edge: "border-accent", ink: "text-accent", soft: "bg-accent-soft" },
  data: { edge: "border-violet", ink: "text-violet", soft: "bg-violet-soft" },
};

let recorded: Row[] | undefined;
function example(): Row[] {
  if (!recorded) {
    const wire = new Wire();
    for (const [at, frame] of recordedWire) wire.add(unpack(frame), at);
    recorded = wire.rows;
  }
  return recorded;
}

/** Rows that came together, one command's worth, with the time counted from the first of them. */
function bursts(rows: Row[]): { row: Row; ms: number; first: boolean }[] {
  let start = 0;
  let before = -Infinity;
  return rows.map((row) => {
    const first = row.at - before > 1500 && !row.again;
    if (first) start = row.at;
    before = row.at;
    return { row, ms: Math.round(row.at - start), first };
  });
}

/** What has passed since this was opened or cleared. */
function useWire(live: boolean) {
  const [state, setState] = useState<{ rows: Row[]; seen: ReadonlySet<string> }>({ rows: [], seen: new Set() });
  const clear = useRef(() => {});
  useEffect(() => {
    if (!live) return;
    let wire = new Wire();
    let timer = 0;
    const seen = new Set<string>();
    const show = () => {
      timer = 0;
      wire.seen.forEach((sight) => seen.add(sight));
      setState({ rows: [...wire.rows], seen: new Set(seen) });
    };
    clear.current = () => {
      wire = new Wire();
      show();
    };
    const stop = machine.tap((frame) => {
      wire.add(frame, performance.now());
      timer ||= window.setTimeout(show, 120);
    });
    return () => {
      stop();
      window.clearTimeout(timer);
    };
  }, [live]);
  return { ...state, clear: () => clear.current() };
}

function Head({ x, right, fill }: { x: number; right: boolean; fill: string }) {
  return (
    <svg aria-hidden viewBox="0 0 10 12" className={cn("absolute top-1/2 h-3 w-2.5 -translate-y-1/2", fill, right ? "-translate-x-full" : "scale-x-[-1]")} style={{ left: `${x}%` }}>
      <path d="M0 0 10 6 0 12Z" />
    </svg>
  );
}

function Arrow({ row, places }: { row: Row; places: Map<Station, number> }) {
  const { line, fill } = look(row);
  const from = places.get(row.from)!;
  const targets = row.to === "all" ? [...places].filter(([s]) => s !== row.from && s !== "outside").map(([, x]) => x) : [places.get(row.to)!];
  const ends = [from, ...targets];
  const left = Math.min(...ends), right = Math.max(...ends);
  const far = row.from === "outside" || row.to === "outside";
  return (
    <span aria-hidden className="absolute inset-x-0 bottom-1 h-3">
      <span className={cn("absolute top-1/2 -translate-y-1/2", line, row.loaded ? "h-[5px]" : "h-0.5")} style={{ left: `${left}%`, width: `${right - left}%` }} />
      <span className={cn("absolute top-1/2 size-2 -translate-1/2 rounded-full", line)} style={{ left: `${from}%` }} />
      {far && <span className={cn("absolute top-1/2 size-2.5 -translate-1/2 rounded-full ring-2 ring-surface", line)} style={{ left: `${places.get("router")}%` }} />}
      {targets.map((x) => <Head key={x} x={x} right={x > from} fill={fill} />)}
    </span>
  );
}

const spoken = (row: Row) => `${stations[row.from].name} to ${row.to === "all" ? "everyone" : stations[row.to].name}: ${row.label}`;

function PacketRow({ row, ms, places, chosen, select }: { row: Row; ms: number; places: Map<Station, number>; chosen: boolean; select: () => void }) {
  const from = places.get(row.from)!;
  const ends = row.to === "all" ? [...places.values()] : [from, places.get(row.to)!];
  const left = Math.min(...ends), right = Math.max(...ends);
  // The words begin where the arrow does, on the side that leaves them the most room.
  const anchor = left <= 100 - right ? { left: `${left}%` } : { right: `${100 - right}%` };
  return (
    <button type="button" aria-pressed={chosen} aria-label={spoken(row)} onClick={select}
      className={cn("flex h-11 w-full items-stretch text-left", chosen ? "bg-accent-soft" : "hover:bg-sunken")}>
      <span aria-hidden className="tabular w-11 shrink-0 self-end pb-0.5 pr-1.5 text-right text-xs text-ink-2 sm:w-14">{ms.toLocaleString("en-GB")}</span>
      <span aria-hidden className="relative min-w-0 flex-1">
        <span className="absolute top-1.5 flex max-w-full" style={anchor}>
          <span className={cn("truncate rounded-sm px-1 text-xs leading-5 font-semibold sm:text-[13px]", look(row).ink, !chosen && "bg-surface")}>{row.label}</span>
        </span>
        <Arrow row={row} places={places} />
      </span>
    </button>
  );
}

const hex = (n: number) => n.toString(16).padStart(2, "0");

function Bytes({ row, parts }: { row: Row; parts: Layer[] }) {
  const shown = Math.min(row.frame.length, 256);
  return (
    <div className="grid gap-2">
      <p className="font-mono text-xs leading-6 [word-spacing:0.15em]">
        {parts.filter((part) => part.start < shown).map((part) => (
          <Fragment key={part.start}>
            <span className={cn("box-decoration-clone rounded-sm px-0.5 py-0.5", levels[part.level].soft, levels[part.level].ink)}>
              {Array.from(row.frame.subarray(part.start, Math.min(part.end, shown)), hex).join(" ")}
            </span>{" "}
          </Fragment>
        ))}
      </p>
      {shown < row.frame.length && <p className="text-xs text-ink-2">The first {shown} of {row.frame.length.toLocaleString("en-GB")} bytes.</p>}
    </div>
  );
}

/** Each part inside the one that carries it. */
function Nest({ parts }: { parts: Layer[] }) {
  const [part, ...inner] = parts;
  const { edge, ink } = levels[part.level];
  return (
    <div role="group" aria-label={part.name} className={cn("grid gap-1.5 rounded-md border-2 bg-surface p-2 sm:p-2.5", edge)}>
      <p className={cn("text-[13px] font-bold", ink)}>{part.name}</p>
      <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] leading-snug [overflow-wrap:anywhere]">
        {part.fields.map(([key, value], i) => (
          <div key={i} className="flex gap-1.5">
            <dt className="shrink-0 text-ink-2">{key}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {part.text && <pre className="max-h-40 overflow-auto rounded-sm bg-sunken p-2 font-mono text-xs leading-snug whitespace-pre-wrap [overflow-wrap:anywhere]">{part.text}</pre>}
      {inner.length > 0 && <Nest parts={inner} />}
    </div>
  );
}

function Details({ row }: { row: Row }) {
  const [bytes, setBytes] = useState(false);
  const parts = layers(row);
  return (
    <div role="region" aria-label="The chosen packet" className="grid gap-2.5 border-t-2 border-line bg-surface p-3 sm:px-4">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm font-bold [overflow-wrap:anywhere]">{row.count > 1 ? "The first of these packets" : row.label}</p>
        <button type="button" aria-pressed={bytes} onClick={() => setBytes(!bytes)} className="shrink-0 rounded-md px-2 text-[13px] font-bold text-accent hover:bg-accent-soft">
          {bytes ? "Hide the bytes" : "Show the bytes"}
        </button>
      </div>
      {bytes && <Bytes row={row} parts={parts} />}
      <Nest parts={parts} />
    </div>
  );
}

const nothing: ReadonlySet<string> = new Set();
const unpack = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export function WireView({ file, on, ...props }: WireViewProps) {
  return file ? <CapturedWire file={file} on={on} {...props} /> : <LiveWire {...props} />;
}

function LiveWire(props: WireViewProps) {
  const live = useMachine().phase === "ready";
  const { rows, seen, clear } = useWire(live);
  return (
    <Ladder {...props} rows={live ? rows : example()} seen={live ? seen : nothing} follows={live} clear={live && rows.length ? clear : undefined}
      status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Recorded example" }}
      empty="There are no packets yet. Run a command in the terminal, and its packets will appear here." />
  );
}

const PATH = 'read -r f; f=${f/#\\~/\\/home\\/learner}; ';
/** Look every other second whether the file has changed, and fetch it only then. */
const stampQuery = `${PATH}stat -c '%Y %s' -- "$f" 2> /dev/null || echo none`;
const fileQuery = `${PATH}head -c 98304 -- "$f" 2> /dev/null | base64 -w 0`;

function CapturedWire({ file, on = "gull", ...props }: WireViewProps & { file: string }) {
  const { ref, text: stamp } = useReading(stampQuery, `${file}\n`, "poll", 2000, on);
  const there = stamp !== undefined && stamp.trim() !== "none";
  const { ref: inner, text } = useReading(fileQuery, there ? `${file}\n${stamp}` : "\n", "search", 0, on);
  const { rows, seen, strange } = useMemo(() => {
    const frames = there && text && /^[\w+/=\s]+$/.test(text) ? readCapture(unpack(text)) : [];
    const wire = new Wire(1000);
    for (const [ms, frame] of frames ?? []) wire.add(frame, ms);
    return { rows: wire.rows, seen: wire.seen, strange: frames === null };
  }, [text, there]);
  return (
    <div ref={ref}>
      <div ref={inner}>
        <Ladder {...props} captured rows={stamp === undefined ? example() : rows} seen={seen}
          status={stamp === undefined ? { tone: "ink", text: "Recorded example" } : { tone: there ? "accent" : "ink", text: <span className="font-mono">{file}</span> }}
          empty={strange ? "This file does not contain packets of an Ethernet card. Record it again on the interface eth0." : there ? "There are no packets in this file yet. tcpdump may write them only when you stop it." : `The file ${file} does not exist on ${on} yet.`} />
      </div>
    </div>
  );
}

type LadderProps = Pick<WireViewProps, "gate" | "hide"> & { rows: Row[]; seen: ReadonlySet<string>; captured?: boolean; follows?: boolean; clear?: () => void; status: StageStatus; empty: ReactNode };

function Ladder({ gate, hide = ["ntp"], rows: all, seen, captured = false, follows = false, clear, status, empty }: LadderProps) {
  const { phase, hosts } = useMachine();
  const [hidden, setHidden] = useState<Kind[]>(hide);
  const [picked, setPicked] = useState<number>();
  const box = useRef<HTMLDivElement>(null);
  const follow = useRef(true);

  const rows = all.filter((row) => !hidden.includes(row.kind));
  const row = picked === undefined ? undefined : rows.find((r) => r.id === picked);
  const present = order.filter((s) => (s === "desk" ? hosts.includes("desk") : s !== "stranger") || all.some((r) => r.from === s || r.to === s));
  const places = new Map(present.map((s, i) => [s, ((i + 0.5) / present.length) * 100]));
  const last = rows[rows.length - 1];

  // Stay at the newest packet, unless the learner has scrolled up to an older one.
  useLayoutEffect(() => {
    const el = box.current;
    if (el && follows && follow.current) el.scrollTop = el.scrollHeight;
  }, [last, follows]);

  return (
    <div className="min-w-0" data-enter-passthrough>
      {gate && <Gate done={seen.has(gate)} hint={hints[gate.split(":")[0]]} />}
      <Stage title="On the wire" aspect="auto" backdrop="plain" className={labControls} controlColumns={1}
        status={status}
        onReset={clear && (() => { clear(); setPicked(undefined); follow.current = true; })}
        caption={<>
          {phase === "failed" && `${machineFailed} `}
          You see every packet {captured ? "in the file" : <>on the lab&apos;s network</>}. The number on the left is the time in milliseconds since the first packet of the group. A thick line means that the packet carries data. Select a packet to see what is inside.
        </>}
        controls={
          <div role="group" aria-label="Kinds of packet shown" className="flex flex-wrap gap-1.5">
            {kinds.map(({ kind, name, line }) => {
              const on = !hidden.includes(kind);
              return (
                <button key={kind} type="button" aria-pressed={on} onClick={() => setHidden(on ? [...hidden, kind] : hidden.filter((k) => k !== kind))}
                  className={cn("flex items-center gap-1.5 rounded-full border-2 px-3 text-[13px] font-bold", on ? "border-line-strong text-ink" : "border-line text-ink-3")}>
                  <span aria-hidden className={cn("size-2.5 rounded-full", on ? line : "bg-line-strong")} />
                  {name}
                </button>
              );
            })}
          </div>
        }>
        <div className="flex border-b-2 border-line bg-surface py-2">
          <span className="w-11 shrink-0 self-end pr-1.5 text-right text-xs text-ink-2 sm:w-14">ms</span>
          <div className="flex flex-1">
            {present.map((s) => (
              <span key={s} className="min-w-0 flex-1 text-center leading-tight">
                <strong className={cn("inline-block max-w-full truncate rounded-sm px-1.5 py-0.5 font-mono text-xs sm:px-2 sm:text-[13px]", s === "desk" || s === "gull" ? "bg-panel text-panel-ink" : "bg-sunken text-ink")}>{s === "outside" ? "outside" : stations[s].name}</strong>
                <span className="tabular block text-[11px] text-ink-2 sm:text-xs">{stations[s].address}</span>
              </span>
            ))}
          </div>
        </div>
        <div ref={box} role="region" aria-label="Packets, oldest first" tabIndex={0} className="relative h-[21rem] overflow-y-auto overscroll-contain"
          onScroll={(e) => { const el = e.currentTarget; follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}>
          <div className="relative min-h-full">
            <div aria-hidden className="pointer-events-none absolute inset-y-0 left-11 right-0 sm:left-14">
              {[...places].map(([s, x]) => <span key={s} className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-line" style={{ left: `${x}%` }} />)}
            </div>
            <div className="relative">
              {bursts(rows).map(({ row: r, ms, first }, i) => (
                <div key={r.id} className={cn(first && i > 0 && "border-t-2 border-dashed border-line-strong")}>
                  <PacketRow row={r} ms={ms} places={places} chosen={r.id === picked} select={() => setPicked(r.id === picked ? undefined : r.id)} />
                </div>
              ))}
            </div>
            {!rows.length && (
              <p className="absolute inset-x-6 top-1/3 mx-auto max-w-xs bg-surface p-3 text-center text-sm text-ink-2">
                {all.length ? "There are packets, but their kinds are switched off below." : empty}
              </p>
            )}
          </div>
        </div>
        {row && <Details key={row.id} row={row} />}
      </Stage>
    </div>
  );
}
