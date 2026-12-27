"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Stage } from "@/components/stage";
import { useMachine } from "@/lib/machine/machine";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";
import { readTrace, traceQuery, type Class, type Line, type Trace } from "./room/trace";
import { recordedTraces } from "./room/trace-recording";

const classes: Record<Class, string> = {
  file: "Files",
  data: "Reading and writing",
  memory: "Memory",
  process: "Processes",
  network: "Network",
  self: "Housekeeping",
};
type Filter = Class | "all" | "failed";

const failed = (line: Line) => (line.kind === "call" ? line.error !== null && !line.harmless : line.kind !== "gap" && line.bad);
const shows = (line: Line, filter: Filter) => filter === "all" || (filter === "failed" ? failed(line) : line.kind === "call" && line.class === filter);
const time = (seconds: number) => (seconds < 0.0995 ? `${(1000 * seconds).toFixed(seconds < 0.00995 ? 1 : 0)} ms` : `${seconds.toFixed(seconds < 9.95 ? 2 : 0)} s`);

function Target({ text: whole }: { text: string }) {
  // "the UDP socket to 10.20.0.9:53": the row has room for the address only.
  const text = whole.replace(/^(?:the (?:UDP socket|connection|socket) (?:to|from|at) |an? |the )/, "");
  // The end of a path says more than its beginning, so the beginning is what gives way.
  const cut = /^\/\S+\/[^/]+$/.test(text) ? text.lastIndexOf("/") + 1 : 0;
  return (
    <span className="flex min-w-0">
      {cut > 0 && <span className="truncate text-ink-3">{text.slice(0, cut)}</span>}
      <span className={cut > 0 ? "max-w-full shrink-0 truncate" : "truncate"}>{text.slice(cut)}</span>
    </span>
  );
}

type Props = { path?: string; recording?: keyof typeof recordedTraces; gate?: boolean };

function Lines({ trace, live, note, gate }: { trace: Trace; live: boolean; note: React.ReactNode; gate: boolean }) {
  const { lines, suspect, slowest, timed } = trace;
  const wanted = suspect ?? slowest;
  const [chosen, setChosen] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [found, setFound] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const visible = lines.flatMap((line, i) => (shows(line, filter) || (line.kind === "gap" && filter === "all") ? [i] : []));
  const present = (Object.keys(classes) as Class[]).filter((one) => lines.some((line) => line.kind === "call" && line.class === one));
  const filters: { filter: Filter; name: string }[] = [
    { filter: "all", name: "All" },
    ...(lines.some(failed) ? [{ filter: "failed" as const, name: "Failed" }] : []),
    ...(present.length > 1 ? present.map((filter) => ({ filter, name: classes[filter] })) : []),
  ];

  // Scrolls inside the list only, never the page.
  function reveal(index: number, middle = false) {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>(`[data-line="${index}"]`);
    if (!box || !row) return;
    const top = row.offsetTop - box.offsetTop;
    if (middle) box.scrollTop = top - box.clientHeight / 2;
    else if (top < box.scrollTop) box.scrollTop = top;
    else if (top + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + row.offsetHeight - box.clientHeight;
  }
  useEffect(() => {
    if (wanted !== null) reveal(wanted, true);
  }, [wanted, filter]);

  function choose(index: number) {
    if (lines[index].kind === "gap") return;
    setChosen(index);
    if (index === wanted) setFound(true);
    reveal(index);
  }
  function onKeyDown(event: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8, Home: -Infinity, End: Infinity };
    const step = steps[event.key];
    if (!step || visible.length === 0) return;
    event.preventDefault();
    const at = chosen === null ? -1 : visible.indexOf(chosen);
    const next = at < 0 && Math.abs(step) < Infinity ? (step > 0 ? 0 : visible.length - 1) : Math.min(visible.length - 1, Math.max(0, at + step));
    choose(visible[next]);
  }

  const line = chosen === null ? null : lines[chosen];
  const many = trace.processes > 1;
  return (
    <>
      {gate && wanted !== null && (
        <Gate done={found} hint={suspect !== null ? "Select the last call that failed before the program gave up. Read from the bottom." : "Select the call that waited longest."} />
      )}
      <Stage
        title="The trace, line by line"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={live ? { tone: "accent", text: `${lines.length} lines` } : { tone: "ink", text: "Recorded" }}
        caption={note}
      >
        <div className="grid gap-3 p-3 text-sm sm:p-4">
          {filters.length > 1 && (
            <div role="group" aria-label="Which calls to show" className="flex flex-wrap gap-1.5">
              {filters.map(({ filter: one, name }) => (
                <button
                  key={one}
                  type="button"
                  aria-pressed={filter === one}
                  onClick={() => setFilter(one)}
                  className={`rounded-lg px-3 text-[13px] font-semibold ${filter === one ? "bg-accent text-on-accent" : "bg-sunken text-ink-2 hover:text-ink"}`}
                >
                  {name} {lines.filter((line) => line.kind !== "gap" && shows(line, one)).length}
                </button>
              ))}
            </div>
          )}
          <div
            ref={list}
            role="listbox"
            tabIndex={0}
            aria-label="The lines of the trace"
            aria-activedescendant={chosen !== null && visible.includes(chosen) ? `${id}-${chosen}` : undefined}
            onKeyDown={onKeyDown}
            className="max-h-[340px] overflow-y-auto overscroll-contain rounded-lg border border-line py-1 text-[13px]"
          >
            {visible.map((i) => {
              const one = lines[i];
              if (one.kind === "gap") return <p key={i} className="px-3 py-2 text-ink-2">{one.skipped.toLocaleString("en-GB")} lines are left out here.</p>;
              const bad = failed(one);
              const on = i === chosen;
              return (
                <div
                  key={i}
                  id={`${id}-${i}`}
                  data-line={i}
                  role="option"
                  aria-selected={on}
                  onClick={() => choose(i)}
                  className={`flex h-[34px] cursor-pointer items-center gap-2.5 px-3 font-mono ${on ? "bg-accent-soft" : i === suspect ? "bg-red-soft" : i === slowest && suspect === null ? "bg-orange-soft" : "hover:bg-sunken"}`}
                >
                  {many && <span className="w-10 shrink-0 text-ink-3">{one.pid}</span>}
                  {one.kind === "call" ? (
                    <>
                      <span className="w-[5.6rem] shrink-0 truncate font-bold">{one.name}</span>
                      <span className="min-w-0 flex-1"><Target text={one.target} /></span>
                      <span className={`max-w-28 shrink-0 truncate text-right ${bad ? "font-bold text-red" : "text-ink-2"}`}>{one.error ?? one.result.split(" ")[0]}</span>
                    </>
                  ) : (
                    <span className={`min-w-0 flex-1 truncate font-bold ${one.bad ? "text-red" : "text-ink-2"}`}>{one.kind === "exit" ? "The end: " : "A signal: "}{one.name}</span>
                  )}
                  {timed && <span className={`w-14 shrink-0 text-right ${i === slowest ? "font-bold text-orange" : "text-ink-3"}`}>{one.took === null ? "" : time(one.took)}</span>}
                </div>
              );
            })}
          </div>
          <div role="status" className="grid min-h-44 content-start gap-2 rounded-lg bg-sunken px-3.5 py-3 leading-relaxed [overflow-wrap:anywhere]">
            {line === null || line.kind === "gap" ? (
              <p className="text-ink-2">
                Select a line to see what it says.
                {suspect !== null ? " The red one is the last call that failed before the program gave up." : slowest !== null ? " The orange one is where the program waited longest." : ""}
              </p>
            ) : (
              <>
                <code className="block bg-transparent p-0 text-[13px]">{line.text}</code>
                <p>{line.says}</p>
                {line.kind === "call" && <p className={failed(line) ? "font-semibold text-red" : ""}>{line.answer}</p>}
                {line.took !== null && line.took >= 0.01 && <p className="text-ink-2">{timed === "call" ? `The call took ${time(line.took)}.` : `The next line came ${time(line.took)} later.`}</p>}
                {chosen === suspect && <p>After this call the program gave up. Start your search here.</p>}
              </>
            )}
          </div>
        </div>
      </Stage>
    </>
  );
}

/** A file of `strace -o` on gull, or a recorded one: each line in words, with the last failure marked. */
export function TraceView({ path = "~/api-fail.trace", recording = "api", gate = false }: Props) {
  const { phase, run } = useMachine();
  const { ref, latest } = useReading(traceQuery, path, "poll", 2500);
  const text = latest?.text ?? "";
  const stamp = text.slice(0, text.indexOf("\n"));
  const mine = stamp ? readTrace(text.slice(stamp.length + 1)) : null;
  const live = mine !== null && mine.lines.length > 0;
  const trace = live ? mine : readTrace(recordedTraces[recording]);
  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <Lines
        key={live ? `${run}:${stamp}` : "recorded"}
        trace={trace}
        live={live}
        gate={gate}
        note={
          live ? <>From <code>{path}</code>.</>
            : phase === "failed" ? machineFailed
              : mine ? <>There are no lines of strace in <code>{path}</code>, so this is a recorded example.</>
                : phase === "ready" ? <>There is no <code>{path}</code> yet, so this is a recorded example.</> : "A recorded example. With the machine running it shows your own file."
        }
      />
    </div>
  );
}
