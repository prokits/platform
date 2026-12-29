"use client";

import { useState } from "react";
import { Stage } from "@/components/stage";
import { useMachine } from "@/lib/machine/machine";
import { memoryQuery, readMemory, type Area, type Kind, type Mapping, type Reading } from "./room/memory";
import { recordedMemory } from "./room/memory-recording";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

/** `full` for pages of its own, `half` for those that others have too. Both are written out for Tailwind. */
const kinds: Record<Kind, { name: string; full: string; half: string; says: string }> = {
  stack: { name: "Stack", full: "bg-ink-2", half: "bg-ink-2/40", says: "The variables of the functions that are running at the moment. The stack grows downwards when the program needs more of it." },
  kernel: { name: "From the kernel", full: "bg-ink-3", half: "bg-ink-3/40", says: "A few pages that the kernel adds to every process. With their help, a program can read the clock without a system call." },
  library: { name: "Libraries", full: "bg-cyan", half: "bg-cyan/40", says: "The shared libraries that the loader has found. The instructions of a library are in memory only once, and all processes use the same copy." },
  file: { name: "Other files", full: "bg-orange", half: "bg-orange/40", says: "Files that the program reads as if they were memory. Each page is read from the disk when the program uses it for the first time." },
  fresh: { name: "Memory on request", full: "bg-violet", half: "bg-violet/40", says: "Memory that the program has requested with mmap. A large malloc uses it too. A page to which nobody has written does not need any real memory yet." },
  heap: { name: "Heap", full: "bg-green", half: "bg-green/40", says: "Memory for small pieces of data. malloc takes them from here. The heap grows upwards when the program needs more of it." },
  program: { name: "The program", full: "bg-accent", half: "bg-accent/40", says: "The file of the program itself: its instructions, its constants and its variables. Each part has its own permissions." },
};
const GB = 1024 ** 3;

const count = (n: number) => n.toLocaleString("en-GB");
const size = (kb: number) => (kb < 1024 ? `${count(kb)} kB` : `${(kb / 1024).toFixed(kb < 102400 ? 1 : 0)} MB`);
const pages = (kb: number) => `${count(kb / 4)} page${kb === 4 ? "" : "s"}`;
const rights = (text: string) => [text[0] === "r" && "read", text[1] === "w" && "write", text[2] === "x" && "run"].filter(Boolean).join(", ") || "nothing";
const base = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Neighbours in one file with the same name are told together. */
function files(mappings: Mapping[]) {
  const groups: { path: string; mappings: Mapping[] }[] = [];
  for (const one of mappings) {
    const last = groups.at(-1);
    if (last && last.path === one.path) last.mappings.push(one);
    else groups.push({ path: one.path, mappings: [one] });
  }
  return groups;
}

/** Every process has 4 GB of addresses. This is where something is behind them, to scale. */
function Whole({ areas, chosen }: { areas: Area[]; chosen: Kind | null }) {
  return (
    <div>
      <div role="img" aria-label="The 4 GB of addresses to scale: hardly any are in use, and the top quarter belongs to the kernel" className="relative h-9 overflow-hidden rounded-md border border-line bg-surface">
        {areas.flatMap((area) =>
          area.mappings.map((one) => (
            <span
              key={one.from}
              className={`absolute inset-y-0 ${kinds[area.kind].full} ${chosen && chosen !== area.kind ? "opacity-25" : ""}`}
              style={{ left: `${(100 * one.from) / (4 * GB)}%`, width: `max(2px, ${(100 * (one.to - one.from)) / (4 * GB)}%)` }}
            />
          )),
        )}
        <span className="absolute inset-y-0 right-0 grid w-1/4 place-items-center bg-ink-3 text-[13px] font-semibold text-bg">The kernel</span>
      </div>
      <div aria-hidden className="relative mt-1 h-5 text-[13px] font-semibold text-ink-3">
        {[0, 1, 2, 3].map((n) => <span key={n} className={`absolute ${n ? "-translate-x-1/2" : ""}`} style={{ left: `${25 * n}%` }}>{n ? `${n} GB` : "0"}</span>)}
        <span className="absolute right-0">4 GB</span>
      </div>
    </div>
  );
}

const row = "grid max-w-sm grid-cols-[4.75rem_3rem_1fr_1fr] gap-x-2";

function Detail({ area }: { area: Area }) {
  const [all, setAll] = useState(false);
  const groups = files(area.mappings).sort((a, b) => b.mappings[0].from - a.mappings[0].from);
  const shown = all ? groups : groups.slice(0, 3);
  return (
    <>
      <p>{kinds[area.kind].says}</p>
      <p>
        {area.size === area.rss ? `${pages(area.size)}, all of them in memory` : `${pages(area.size)}, and ${count(area.rss / 4)} of them in memory`}
        {area.shared > 0 && `, ${count(area.shared / 4)} shared with other processes`}
        {area.swap > 0 && `, ${count(area.swap / 4)} on the swap device`}.
      </p>
      <p aria-hidden className={`${row} text-[13px] font-semibold text-ink-2`}><span>Address</span><span>Rights</span><span className="text-right">Size</span><span className="text-right">In memory</span></p>
      {shown.map((group) => (
        <div key={group.mappings[0].from} className="min-w-0">
          <p className="font-mono text-[13px] font-bold" title={group.path}>{group.path.startsWith("/") ? base(group.path) : group.path || "No file"}</p>
          <ul className="text-[13px] text-ink-2">
            {[...group.mappings].reverse().map((one) => (
              <li key={one.from} className={`${row} font-mono`}>
                <span>{one.from.toString(16).padStart(8, "0")}</span>
                <abbr title={rights(one.rights)} className="no-underline">{one.rights}</abbr>
                <span className="text-right">{size(one.size)}</span>
                <span className={`text-right ${one.rss === 0 ? "text-ink-3" : "text-ink"}`}>{one.rss === 0 ? "none" : one.rss === one.size ? "all" : size(one.rss)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {groups.length > 3 && <div><button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="rounded-lg text-[13px] font-semibold text-accent">{all ? "Fewer" : `${groups.length - 3} more`}</button></div>}
    </>
  );
}

type Props = { process?: string; gate?: boolean };

function View({ reading, live, waiting, pick, gate, caption }: { reading: Reading; live: boolean; waiting: boolean; pick: (pid: number) => void; gate: boolean; caption: React.ReactNode }) {
  const [chosen, setChosen] = useState<Kind | null>(null);
  const [found, setFound] = useState(false);
  const { offers, process, areas } = reading;
  const area = areas.find(({ kind }) => kind === chosen);
  const largest = areas.reduce((most, one) => (one.size > most.size ? one : most));
  const total = (what: string, kb: number, note: string) => (
    <div className="grid content-start">
      <dt className="text-[13px] font-semibold text-ink-2">{what}</dt>
      <dd className="tabular text-lg leading-tight font-bold">{size(kb)}</dd>
      <dd className="text-[13px] leading-snug text-ink-2">{note}</dd>
    </div>
  );
  return (
    <>
      {gate && <Gate done={found} hint="Select the area with the most addresses." />}
      <Stage title="The memory of a process" aspect="auto" backdrop="plain" className={labControls} status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Recorded" }} caption={caption}>
        <div className="grid gap-3 p-3 text-sm sm:p-4">
          <div role="group" aria-label="Process" className="flex flex-wrap gap-1.5">
            {[...offers].sort((a, b) => Number(b.mine) - Number(a.mine) || a.pid - b.pid).map((one) => (
              <button
                key={one.pid}
                type="button"
                disabled={!live}
                aria-pressed={one.pid === process.pid}
                onClick={() => pick(one.pid)}
                className={`rounded-lg px-3 font-mono text-[13px] font-semibold ${one.pid === process.pid ? "bg-accent text-on-accent" : "bg-sunken text-ink-2 enabled:hover:text-ink disabled:opacity-60"}`}
              >
                {one.name} {one.pid}
              </button>
            ))}
          </div>

          <Whole areas={areas} chosen={chosen} />

          <dl className={`grid grid-cols-3 gap-3 ${waiting ? "opacity-50" : ""}`}>
            {total("Promised", reading.size, "VmSize")}
            {total("In memory", reading.rss, "VmRSS")}
            {total("Its share", reading.pss, "Pss")}
          </dl>

          <ul className={`grid gap-1 ${waiting ? "opacity-50" : ""}`}>
            {areas.map((one) => {
              const { name, full, half } = kinds[one.kind];
              return (
                <li key={one.kind}>
                  <button
                    type="button"
                    aria-pressed={one.kind === chosen}
                    onClick={() => {
                      setChosen(one.kind === chosen ? null : one.kind);
                      if (one === largest) setFound(true);
                    }}
                    className={`grid w-full gap-1.5 rounded-lg px-2.5 py-2 text-left ${one.kind === chosen ? "bg-accent-soft" : "hover:bg-sunken"}`}
                  >
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="flex items-center gap-2 font-semibold"><span aria-hidden className={`size-3 rounded-sm ${full}`} />{name}</span>
                      <span className="tabular text-[13px] text-ink-2">{size(one.size)}, {one.rss === 0 ? "nothing in memory" : `${size(one.rss)} in memory`}</span>
                    </span>
                    <span aria-hidden className="flex h-3 overflow-hidden rounded-sm border border-line bg-surface">
                      <span className={full} style={{ width: `${(100 * (one.rss - one.shared)) / one.size}%` }} />
                      <span className={half} style={{ width: `${(100 * one.shared) / one.size}%` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-ink-2">
            <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-sm bg-ink-2" />Its own</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-sm bg-ink-2/40" />Shared</li>
            <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-sm border border-ink-3 bg-surface" />Promised, not in memory</li>
          </ul>

          <div role="status" className="grid min-h-32 content-start gap-2 rounded-lg bg-sunken px-3.5 py-3 leading-relaxed [overflow-wrap:anywhere]">
            {area ? <Detail key={`${process.pid} ${area.kind}`} area={area} />
              : <p className="text-ink-2">The strip has all 4 GB to scale. The areas below it are in the same order as their addresses, the highest first. Select one to see what it is for.</p>}
          </div>
        </div>
      </Stage>
    </>
  );
}

/** The addresses of one process of gull: what it was promised, what is in memory, and what it shares. */
export function MemoryMap({ process = "bash", gate = false }: Props) {
  const { phase, run } = useMachine();
  const [picked, setPicked] = useState<{ run: number; pid: number } | null>(null);
  const wanted = picked?.run === run ? String(picked.pid) : process;
  const { ref, latest } = useReading(memoryQuery, wanted, "poll", 1500);
  const live = latest ? readMemory(latest.text) : null;
  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <View
        key={live ? run : "recorded"}
        reading={live ?? readMemory(recordedMemory)!}
        live={live !== null}
        waiting={live !== null && latest!.input !== wanted}
        pick={(pid) => setPicked({ run, pid })}
        gate={gate}
        caption={live ? "Read from the file /proc/PID/smaps. Your own programs come first." : phase === "failed" ? machineFailed : "A recorded example. With the machine running it shows your own processes."}
      />
    </div>
  );
}
