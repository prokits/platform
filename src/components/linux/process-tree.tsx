"use client";

import { ChevronDown, ChevronRight, Terminal } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { Stage } from "@/components/stage";
import { useMachine } from "@/lib/machine/machine";
import { Gate, machineFailed, useReading } from "./room/shared";
import { changes, identity, processQuery, readProcesses, tree, type Process } from "./room/processes";
import { recordedProcesses } from "./room/process-recording";

type Props = { root?: string | number; gate?: boolean };
const states: Record<string, string> = {
  R: "Running or ready to run",
  S: "Sleeping, waiting for something",
  D: "Uninterruptible, waiting inside the kernel, usually for a disk",
  T: "Stopped",
  t: "Stopped by a debugger",
  Z: "Zombie, ended and waiting for its parent to ask for its exit status",
  X: "Dead",
  I: "Idle",
};

function Details({ process: p, boot }: { process: Process; boot: number }) {
  // gull reports 100 clock ticks per second in /proc/PID/stat.
  const started = new Date((boot + p.start / 100) * 1000).toISOString().slice(0, 19).replace("T", " ");
  return (
    <div className="grid gap-2 px-4 py-3 text-sm [overflow-wrap:anywhere]" role="region" aria-label={`Details of PID ${p.pid}`}>
      <div className="flex flex-wrap items-baseline gap-x-3 font-bold">
        <span className="tabular text-accent">PID {p.pid}</span>
        <code className="min-w-0 whitespace-pre-wrap">{p.command}</code>
      </div>
      <p className="font-semibold">{states[p.state] ?? p.state}.</p>
      <dl className="tabular grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 [&_dt]:font-semibold [&_dt]:text-ink-2">
        <dt>Parent</dt><dd>{p.parent ? `PID ${p.parent}` : "No parent"}</dd>
        <dt>User</dt><dd>{p.user}</dd>
        <dt>Threads</dt><dd>{p.threads}</dd>
        <dt>Started</dt><dd>{started} UTC</dd>
        {p.cwd && <><dt>Directory</dt><dd className="font-mono whitespace-pre-wrap">{p.cwd}</dd></>}
        {p.exe && <><dt>Program</dt><dd className="font-mono whitespace-pre-wrap">{p.exe}</dd></>}
      </dl>
      {p.state === "Z" ? (
        <p>The kernel keeps the number and exit status, but no longer shows a working directory, program file or open descriptors.</p>
      ) : (
        <div>
          <strong>Open descriptors{p.fds.length === 8 ? " (first eight)" : ""}</strong>
          {!p.fds.length && <p>None visible.</p>}
          {p.fds.map(([fd, path]) => (
            <div key={fd} className="mt-1 flex items-baseline gap-2">
              <span className="tabular min-w-7 rounded-xs bg-panel px-1 text-center text-xs font-bold text-panel-cyan">{fd}</span>
              <code className="min-w-0 text-[13px] whitespace-pre-wrap">{path}</code>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const height = 40;
type Row = { p: Process; x: number; parentIndex: number; open: boolean; branch: boolean };

function layout(model: ReturnType<typeof tree>, expanded: Record<string, boolean>) {
  const rows: Row[] = [];
  function visit(p: Process, depth: number, parentIndex: number) {
    const children = model.children.get(p.pid) ?? [];
    const open = expanded[identity(p)] ?? !model.folded.has(p.pid);
    const index = rows.length;
    rows.push({ p, x: Math.min(5, depth) * 15, parentIndex, open, branch: !!children.length });
    if (open) for (const child of children) visit(child, depth + 1, index);
  }
  for (const p of model.roots) visit(p, 0, -1);
  return rows;
}

function Cords({ rows }: { rows: Row[] }) {
  return (
    <svg className="pointer-events-none absolute top-0 left-0 text-cyan" width="100" height={height * rows.length} aria-hidden>
      {rows.map(({ p, parentIndex, x }, i) => {
        if (parentIndex < 0) return null;
        const from = rows[parentIndex].x + 16;
        return (
          <path key={p.pid} d={`M${from} ${height * parentIndex + 20} V${i * height + 12} q0 8 8 8 H${x + 16}`}
            fill="none" stroke="currentColor" strokeWidth="3" />
        );
      })}
    </svg>
  );
}

function Branch({ row, selected, toggle, select, shell }: {
  row: Row; selected: boolean; toggle: () => void; select: () => void; shell: boolean;
}) {
  const { p, branch, open } = row;
  const zombie = p.state === "Z";
  const command = p.command.replace(/^\/[^\s]*\//, "");
  const state = p.state === "R" ? "bg-green-soft text-green" : p.state === "S" ? "bg-cyan-soft text-cyan" : "bg-orange-soft text-orange";
  return (
    <>
      {branch ? (
        <button type="button" aria-label={`Children of PID ${p.pid}`} aria-expanded={open} onClick={toggle}
          className="flex h-10 w-8 shrink-0 items-center justify-center rounded-sm motion-safe:active:scale-95">
          <span className="rounded-full bg-panel text-panel-cyan shadow-[0_2px_0_var(--scene-shadow)]">
            {open ? <ChevronDown size={21} strokeWidth={3} /> : <ChevronRight size={21} strokeWidth={3} />}
          </span>
        </button>
      ) : <span className="grid w-8 shrink-0 place-items-center" aria-hidden><span className="size-2.5 rounded-full bg-cyan" /></span>}
      <button
        type="button" title={p.command} aria-pressed={selected} onClick={select}
        aria-label={`PID ${p.pid}, ${p.user}, ${states[p.state] ?? p.state}, ${p.command}. Parent ${p.parent || "none"}.${shell ? " Login shell." : ""}`}
        className={`grid h-8 min-w-0 flex-1 grid-cols-[3rem_minmax(0,1fr)_4.5rem_1.75rem] items-center gap-1 rounded-md pr-1 text-left text-[13px] font-bold motion-safe:active:scale-[0.98] ${
          zombie ? "ring-2 ring-inset ring-orange" : "bg-raised shadow-[0_3px_0_var(--mat-edge),0_5px_0_var(--scene-shadow)] hover:bg-surface"
        } ${selected ? "outline-2 outline-offset-1 outline-accent" : ""}`}
      >
        <span className={`tabular grid h-full place-items-center rounded-l-md ${zombie ? "text-orange" : shell ? "bg-accent text-on-accent" : "bg-panel text-panel-ink"}`}>
          {p.pid}
        </span>
        <code className={`truncate pl-1 ${shell ? "text-accent" : ""}`}>
          {shell && <Terminal size={15} strokeWidth={2.5} className="mr-1 inline-block" aria-hidden />}
          {command}
        </code>
        <span className="truncate text-ink-2">{p.user}</span>
        <span className={`grid size-6 place-items-center justify-self-end rounded-full ${state}`}>{p.state}</span>
      </button>
    </>
  );
}

function Picture({ root, gate, text, failed }: Props & { text?: string; failed: boolean }) {
  const reduce = useReducedMotion();
  const sample = useMemo(() => text === undefined ? recordedProcesses : readProcesses(text), [text]);
  const [last, setLast] = useState(sample);
  const [delta, setDelta] = useState(() => changes([], []));
  if (last !== sample) {
    setDelta(changes(last.processes, sample.processes));
    setLast(sample);
  }
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selection, setSelection] = useState<string>();
  const live = text !== undefined;
  const model = tree(sample.processes, live ? root : undefined);
  const rows = layout(model, expanded);
  const visible = new Set(rows.map(({ p }) => p.pid));
  const selected = rows.find(({ p }) => identity(p) === selection)?.p;
  const started = delta.appeared.some((p) => visible.has(p.pid) && model.family.has(p.pid) && p !== model.shell);
  const moved = delta.moved.find((p) => visible.has(p.pid));
  return (
    <>
      {gate && <Gate done={live && started} hint="Start a process from your shell and watch it appear here." />}
      <Stage
        title="Process tree" aspect="auto"
        status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Recorded branch" }}
        caption={
          <>
            {failed && `${machineFailed} `}
            The tree leaves out {sample.kernel} kernel threads and the course agent. A process that starts and ends between checks will not appear.
          </>
        }
        readouts={
          selected ? <Details process={selected} boot={sample.boot} /> :
            <p className="px-4 py-3 text-sm font-semibold" role="status">
              {selection && !sample.processes.some((p) => identity(p) === selection) ? "That process has ended. " : ""}
              Select a process to see its details.
            </p>
        }
      >
        {rows.length ? (
          <div className="px-2 pt-3 pb-4">
            <div className="grid grid-cols-[3rem_1fr_4.5rem_2rem] gap-1 pr-1 pl-8 text-xs font-bold text-ink-2" aria-hidden>
              <span className="text-center">PID</span><span className="pl-1">Command</span><span>User</span><span>State</span>
            </div>
            <ol className="relative mt-1" aria-label="Processes">
              <Cords rows={rows} />
              <AnimatePresence initial={false} mode="popLayout">
                {rows.map((row) => {
                  const key = identity(row.p);
                  return (
                    <motion.li
                      key={key} layout={reduce ? false : "position"} style={{ marginLeft: row.x }} className="relative flex h-10 items-center"
                      initial={{ opacity: 0, x: reduce ? 0 : -10 }} animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: reduce ? 0 : 10, transition: { duration: 0.14 } }}
                      transition={{ duration: 0.22, ease: "easeOut", layout: { duration: 0.24, ease: "easeInOut" } }}
                    >
                      <Branch row={row} selected={selection === key} shell={row.p === model.shell}
                        toggle={() => setExpanded({ ...expanded, [key]: !row.open })}
                        select={() => setSelection(selection === key ? undefined : key)} />
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
            <p role="status" className="px-2 pt-1 text-sm font-bold empty:hidden">
              {moved && `PID ${moved.pid} now has PID ${moved.parent} as its parent.`}
              <span className="sr-only">
                {delta.appeared.filter((p) => visible.has(p.pid)).map((p) => `PID ${p.pid} appeared. `)}
                {delta.left.map((p) => `PID ${p.pid} ended. `)}
              </span>
            </p>
          </div>
        ) : <p className="break-all p-4 text-sm font-semibold" role="status">No process matches {root} yet.</p>}
      </Stage>
    </>
  );
}

export function ProcessTree(props: Props) {
  const { phase, run } = useMachine();
  const { ref, text } = useReading(processQuery);
  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <Picture key={text === undefined ? "recorded" : run} {...props} text={text} failed={phase === "failed"} />
    </div>
  );
}
