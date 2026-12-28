"use client";

import { ChevronDown, ChevronRight, Folder, FolderOpen } from "lucide-react";
import { Fragment, useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { useMachine } from "@/lib/machine/machine";
import { recordedGroups } from "./room/cgroup-recording";
import { basename, cgroupQuery, groupTree, limit, newLimit, readGroups, type Group } from "./room/cgroups";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

type Props = { root?: string; gate?: boolean };

function bytes(n: number) {
  const power = n < 1024 ? 0 : n < 1024 ** 2 ? 1 : n < 1024 ** 3 ? 2 : 3;
  return `${Number((n / 1024 ** power).toFixed(1))} ${["B", "KiB", "MiB", "GiB"][power]}`;
}

function Reading({ group, label, file, value, format }: {
  group: Group; label: string; file: string; value?: number; format: (n: number) => string;
}) {
  const max = limit(group, file);
  if (value === undefined && !group.files[file] && !(label === "CPU" && group.usage !== undefined)) return null;
  return (
    <span className="grid content-start text-[13px] leading-snug">
      <span className="font-semibold text-ink-2">{label}</span>
      <strong>{value === undefined ? "Sampling" : format(value)}</strong>
      {max !== undefined ? (
        <>
          <span className="text-ink-2">of {format(max)}</span>
          <span aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
            <span className={`block h-full rounded-full ${value !== undefined && value >= max ? "bg-orange" : "bg-cyan"}`}
              style={{ width: `${Math.min(100, 100 * (value ?? 0) / (max || 1))}%` }} />
          </span>
        </>
      ) : group.files[file] && <span className="text-ink-2">No limit</span>}
    </span>
  );
}

function Details({ group }: { group: Group }) {
  const [quota, period] = group.files["cpu.max"]?.split(" ") ?? [];
  return (
    <div role="region" aria-label={`Files and processes in ${group.path}`} className="grid gap-2 border-t border-line p-3">
      <code className="font-bold text-accent">/sys/fs/cgroup{group.path}</code>
      <p className="font-semibold">Processes in this group</p>
      {group.processes.length ? (
        <div className="grid max-h-40 grid-cols-[auto_1fr] gap-x-3 gap-y-1 overflow-auto font-mono text-[13px]">
          {group.processes.map(({ pid, command }) => (
            <Fragment key={pid}>
              <span className="font-bold text-cyan">PID {pid}</span>
              <code className="whitespace-pre-wrap">{command}</code>
            </Fragment>
          ))}
        </div>
      ) : <p>There are no processes in this group itself. The numbers above include the groups below it.</p>}
      {Object.keys(group.files).length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md bg-panel p-2.5 font-mono text-[13px] text-panel-ink">
          {Object.entries(group.files).map(([file, value]) => (
            <Fragment key={file}>
              <dt className="text-panel-cyan">{file}</dt><dd className="whitespace-pre-wrap">{value}</dd>
            </Fragment>
          ))}
        </dl>
      )}
      {Object.values(group.files).some((value) => value.startsWith("max")) && (
        <p>The word <code>max</code> means that this group has no limit. A group above it can still have one.</p>
      )}
      {quota && (
        <p>In <code>cpu.max</code>, the first value is the processor time that the group may use in each period
          {quota !== "max" && ` (${quota} microseconds)`}. The second value is the length of a period ({period} microseconds).</p>
      )}
    </div>
  );
}

// Keep each parent's line running down to its last visible child, even
// through an open file panel. Each level is one 12 px step to the right.
function branches(rows: ReturnType<typeof groupTree>) {
  const continuing = new Set<number>();
  return rows.toReversed().map(({ depth }) => {
    for (const level of continuing) if (level > depth) continuing.delete(level);
    const lines = [...continuing];
    if (depth) continuing.add(depth);
    return lines;
  }).reverse();
}

function Picture({ root = "/", gate, text, failed }: Props & { text?: string; failed: boolean }) {
  const live = text !== undefined;
  const [reading, setReading] = useState(() => ({ text, sample: live ? readGroups(text) : recordedGroups }));
  const [first] = useState(reading.sample);
  if (text !== undefined && reading.text !== text) setReading({ text, sample: readGroups(text, reading.sample) });
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selection, setSelection] = useState<string>();
  const [opened, setOpened] = useState(false);
  const [mounts, setMounts] = useState(false);
  const scoped = groupTree(reading.sample, root, expanded);
  const all = !live && !scoped.length ? groupTree(reading.sample, "/", expanded) : scoped;
  const foldMounts = root === "/" && all.filter(({ group }) => group.path.endsWith(".mount")).length > 3;
  const rows = foldMounts && !mounts ? all.filter(({ group }) => !group.path.endsWith(".mount")) : all;
  const lines = branches(rows);
  const changed = live && rows.some(({ group }) => newLimit(group, first));
  return (
    <>
      {gate && <Gate done={opened && changed} hint="Set a limit for a group in this picture with a command in the terminal, and select a group to see its files." />}
      <Stage title="Control groups" aspect="auto" className={labControls}
        status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Example" }}
        caption={<>
          {failed && `${machineFailed} `}
          Select a group to see its files and processes. &quot;Tasks&quot; is the number of processes and threads. &quot;CPU&quot; is the share of one
          processor that the group has used since the last measurement.
        </>}>
        {!rows.length && <p role="status" className="p-4 text-sm font-semibold">There is no control group with the name {root} at the moment.</p>}
        <ol aria-label="Control groups in /sys/fs/cgroup" className="py-2 pr-2 text-sm [overflow-wrap:anywhere]">
          {rows.map(({ group, depth, open, count }, i) => {
            const { path, files } = group;
            const selected = selection === path;
            const added = live && newLimit(group, first);
            return (
              <li key={path} className="relative flex items-start py-1" style={{ marginLeft: Math.min(depth, 5) * 12 }}>
                {lines[i].map((level) => (
                  <span key={level} aria-hidden className="absolute inset-y-0 border-l-2 border-cyan"
                    style={{ left: 7 - 12 * (Math.min(5, depth) - Math.min(5, level)) }} />
                ))}
                {depth > 0 && <span aria-hidden className="absolute top-0 left-[7px] h-6 w-[33px] rounded-bl-md border-b-2 border-l-2 border-cyan" />}
                {open && count > 0 && <span aria-hidden className="absolute top-6 bottom-0 left-[19px] border-l-2 border-cyan" />}
                {count ? (
                  <button type="button" aria-expanded={open} aria-label={`Children of ${path}`}
                    onClick={() => setExpanded({ ...expanded, [path]: !open })}
                    className="relative grid shrink-0 place-items-center rounded-sm motion-safe:active:scale-95">
                    <span className="rounded-full bg-panel text-panel-cyan">
                      {open ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
                    </span>
                  </button>
                ) : <span className="w-10 shrink-0" />}
                <div className={`min-w-0 flex-1 rounded-md bg-raised shadow-[0_2px_0_var(--mat-edge)] ${selected ? "ring-2 ring-accent" : ""}`}>
                  <button type="button" aria-expanded={selected}
                    onClick={() => { setSelection(selected ? undefined : path); setOpened(true); }}
                    className="grid w-full gap-2 rounded-md px-2.5 py-2 text-left hover:bg-accent-soft motion-safe:active:scale-[0.99]">
                    <span className="flex items-start gap-2">
                      {selected ? <FolderOpen size={18} className="shrink-0 text-accent" /> : <Folder size={18} className="shrink-0 text-cyan" />}
                      <code className="font-bold">{basename(path)}</code>
                      {!!count && !open && <span className="ml-auto shrink-0 text-[13px] font-semibold text-ink-2">{count} groups</span>}
                    </span>
                    {added && <strong className="text-green">New limit</strong>}
                    <span className="tabular grid grid-cols-[1.2fr_1fr_1fr] gap-2">
                      <Reading label="Memory" group={group} file="memory.max" value={files["memory.current"] ? Number(files["memory.current"]) : undefined} format={bytes} />
                      <Reading label="Tasks" group={group} file="pids.max" value={files["pids.current"] ? Number(files["pids.current"]) : undefined} format={String} />
                      <Reading label="CPU" group={group} file="cpu.max" value={group.cpu} format={(n) => `${Number(n.toFixed(1))}%`} />
                    </span>
                  </button>
                  {selected && <Details group={group} />}
                </div>
              </li>
            );
          })}
        </ol>
        {foldMounts && <Button size="sm" variant="ghost" className="mb-2 ml-3" aria-expanded={mounts} onClick={() => setMounts(!mounts)}>
          {mounts ? "Hide mount groups" : `Show ${all.length - rows.length} mount groups`}
        </Button>}
      </Stage>
    </>
  );
}

export function CgroupTree(props: Props) {
  const { phase, run } = useMachine();
  const { ref, text } = useReading(cgroupQuery, "", "poll", 2000);
  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <Picture key={`${text === undefined ? "recorded" : run}:${props.root}`} {...props} text={text} failed={phase === "failed"} />
    </div>
  );
}
