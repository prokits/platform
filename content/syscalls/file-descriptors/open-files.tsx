"use client";

import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { LINES, type Act, type Table, START, act, possible, shared } from "./table";

const COLOURS = [
  { box: "border-accent bg-accent-soft", text: "text-accent", dot: "bg-accent" },
  { box: "border-orange bg-orange-soft", text: "text-orange", dot: "bg-orange" },
  { box: "border-green bg-green-soft", text: "text-green", dot: "bg-green" },
];

/** The numbers of a shell, the open files of the kernel and the file on the disk. The learner opens, copies, reads and closes. */
export function OpenFiles() {
  const [table, setTable] = useState<Table>(START);
  const [last, setLast] = useState<{ command: string; says: string; moved: number | null } | null>(null);
  const [found, setFound] = useState(false);

  function run(what: Act) {
    const next = act(table, what);
    setTable(next.table);
    setLast({ command: next.command, says: next.says, moved: next.moved });
    if (next.moved !== null && shared(next.table, next.moved)) setFound(true);
  }
  const button = "rounded-md border-2 border-line-strong bg-surface px-2.5 py-1.5 font-mono text-[13px] font-semibold hover:border-accent hover:text-accent disabled:opacity-40 disabled:hover:border-line-strong disabled:hover:text-inherit";

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={found} hint="Make a copy of a descriptor, and then read a line with one of the two numbers." />
      <Stage
        title="Who shares a position?"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={{ tone: "accent", text: table.open.length === 1 ? "1 open file" : `${table.open.length} open files` }}
        onReset={() => { setTable(START); setLast(null); }}
        readouts={
          <div role="status" className="min-h-[7.5rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[6rem] sm:px-5">
            {last ? <><code className="mb-1 block font-mono text-[13px] font-bold">{last.command}</code><CodeText text={last.says} /></> : "Select a command below. The picture shows what the kernel stores after it."}
          </div>
        }
      >
        <div className="grid gap-4 p-3 sm:grid-cols-[1fr_1.15fr_1.1fr] sm:gap-3 sm:p-5">
          <section>
            <h3 className="mb-2 text-sm font-bold">The shell</h3>
            <ul className="grid gap-1.5">
              {table.numbers.map((one, n) => one !== null && (
                <li key={n} className={cn("flex items-center justify-between rounded-md border-2 px-3 py-1.5 font-mono text-sm font-bold", COLOURS[one].box)}>
                  <span>{n + 3}</span>
                  <span className={cn("font-sans text-[13px] font-semibold", COLOURS[one].text)}>open file {"ABC"[one]}</span>
                </li>
              ))}
              {table.open.length === 0 && <li className="rounded-md border-2 border-dashed border-line px-3 py-1.5 text-sm text-ink-2">No descriptor above 2</li>}
            </ul>
          </section>
          <section>
            <h3 className="mb-2 text-sm font-bold">Open files in the kernel</h3>
            <ul className="grid gap-1.5">
              {table.open.map(({ id, at }) => (
                <li key={id} className={cn("grid gap-0.5 rounded-md border-2 px-3 py-1.5 text-[13px]", COLOURS[id].box, last?.moved === id && "ring-2 ring-current ring-offset-2 ring-offset-surface")}>
                  <span className={cn("font-bold", COLOURS[id].text)}>Open file {"ABC"[id]}</span>
                  <span>Position: <strong className="font-mono">{LINES.slice(0, at).join("\n").length + (at > 0 ? 1 : 0)}</strong></span>
                  <span>Used by: <strong className="font-mono">{table.numbers.flatMap((one, n) => (one === id ? [n + 3] : [])).join(", ")}</strong></span>
                </li>
              ))}
              {table.open.length === 0 && <li className="rounded-md border-2 border-dashed border-line px-3 py-1.5 text-sm text-ink-2">The file is not open</li>}
            </ul>
          </section>
          <section>
            <h3 className="mb-2 text-sm font-bold">The file <code className="font-mono">names</code></h3>
            <ol className="rounded-md border-2 border-line bg-sunken py-1.5 font-mono text-[13px]">
              {[...LINES, ""].map((line, i) => (
                <li key={i} className="flex h-6 items-center gap-1.5 px-2.5">
                  <span className="flex w-7 shrink-0 gap-0.5">
                    {table.open.filter(({ at }) => at === i).map(({ id }) => <span key={id} title={`Position of open file ${"ABC"[id]}`} className={cn("size-2.5 rounded-full", COLOURS[id].dot)} />)}
                  </span>
                  {line || <span className="whitespace-nowrap font-sans text-ink-3">the end</span>}
                </li>
              ))}
            </ol>
          </section>
        </div>
        <div role="group" aria-label="Commands" className="flex flex-wrap gap-1.5 border-t-2 border-line px-3 py-3 sm:px-5">
          {possible(table).map(({ act: what, label, off }) => (
            <button key={label} type="button" disabled={off} onClick={() => run(what)} className={button}>{label}</button>
          ))}
        </div>
      </Stage>
    </div>
  );
}
