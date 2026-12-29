"use client";

import { useState } from "react";
import { Stage } from "@/components/stage";
import { useMachine } from "@/lib/machine/machine";
import { kinds, namespaceQuery, readNamespaces, type Kind, type Member, type Reading, type Table } from "./room/namespaces";
import { recordedNamespaces } from "./room/namespaces-recording";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

const names: Record<Kind, string> = { net: "Network", pid: "Processes", mnt: "Mounts", uts: "Name", user: "Users", ipc: "IPC", cgroup: "Control groups", time: "Clock" };
const always: Kind[] = ["net", "pid", "mnt", "uts"];
const looks = ["bg-violet text-bg", "bg-cyan text-bg", "bg-orange text-bg", "bg-green text-bg", "bg-accent text-on-accent"];

/** What stands in a table, in a few words. */
function contents({ kind, says, members }: Table) {
  if (kind === "net") return says ? `Cards: ${says.split(" ").join(", ")}` : "No card at all";
  if (kind === "uts") return `The name is ${says}`;
  if (kind === "mnt") return `${says} mounts`;
  if (kind === "pid") {
    const first = members.find(({ inside }) => inside === 1);
    return first ? `Number 1 is ${first.name}` : "Its number 1 is gone";
  }
  if (kind === "user") {
    const [inside, outside, count] = says.split(" ").map(Number);
    return count > 65536 ? "Every user is who they are" : `User ${inside} in here is ${outside} outside`;
  }
  return "";
}

type Props = { kind?: Kind; gate?: boolean };

function View({ reading, live, kind: first, gate, caption }: { reading: Reading; live: boolean; kind: Kind; gate: boolean; caption: React.ReactNode }) {
  const [kind, setKind] = useState<Kind>(first);
  const [chosen, setChosen] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const [found, setFound] = useState(false);
  const { members, tables, threads } = reading;
  const of = (one: Kind) => tables.filter((table) => table.kind === one);
  const offered = kinds.filter((one) => always.includes(one) || of(one).length > 1);
  const home = of(kind).find((table) => table.home)!;
  const others = of(kind).filter((table) => !table.home);
  const member = members.find(({ pid }) => pid === chosen);

  // A box keeps its colour in every kind of table: that of the oldest process it came from, below number 1.
  const root = (one: Member): number => {
    const parent = members.find(({ pid }) => pid === one.parent);
    return !parent || parent.pid === 1 ? one.pid : root(parent);
  };
  // Those with the most of their own come first and get different ones.
  const roots = [...new Set(members.filter(({ own }) => own.length > 0).sort((a, b) => b.own.length - a.own.length || a.pid - b.pid).map(root))];
  const look = (table: Table) => (table.members.length > 0 ? looks[roots.indexOf(root(table.members[0])) % looks.length] : "bg-ink-3 text-bg");

  // In gull's own box most processes have nothing to tell. They wait behind a button.
  const plain = home.members.filter(({ pid, own, name, user }) => pid !== 1 && own.length === 0 && !(name === "bash" && user === "learner") && pid !== chosen);
  const shown = all ? home.members : home.members.filter((one) => !plain.includes(one));

  const chip = (one: Member, away: boolean) => (
    <button
      key={one.pid}
      type="button"
      aria-pressed={one.pid === chosen}
      onClick={() => {
        setChosen(one.pid === chosen ? null : one.pid);
        if (away) setFound(true);
      }}
      className={`rounded-lg border px-2.5 font-mono text-[13px] ${one.pid === chosen ? "border-accent bg-accent text-on-accent" : "border-line bg-surface text-ink hover:border-ink-3"}`}
    >
      {one.name} <span className={one.pid === chosen ? "" : "text-ink-3"}>{one.pid}</span>
    </button>
  );
  const list = (which: Kind[]) =>
    which.map((one, i) => {
      const table = tables.find((table) => table.kind === one && table.id === member!.tables[one]);
      const says = table && !table.home ? contents(table) : "";
      return <span key={one}>{i > 0 && ", "}<b>{names[one]}</b>{says && ` (${says.charAt(0).toLowerCase()}${says.slice(1)})`}</span>;
    });

  return (
    <>
      {gate && <Gate done={found} hint="Select a process that is in a box of its own." />}
      <Stage title="Who shares which table" aspect="auto" backdrop="plain" className={labControls} status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Recorded" }} caption={caption}>
        <div className="grid gap-3 p-3 text-sm sm:p-4">
          <div role="group" aria-label="Kind of table" className="flex flex-wrap gap-1.5">
            {offered.map((one) => (
              <button
                key={one}
                type="button"
                aria-pressed={one === kind}
                onClick={() => setKind(one)}
                className={`rounded-lg px-3 text-[13px] font-semibold ${one === kind ? "bg-accent text-on-accent" : "bg-sunken text-ink-2 hover:text-ink"}`}
              >
                {names[one]} {of(one).length}
              </button>
            ))}
          </div>

          <section aria-label="gull's own table" className="overflow-hidden rounded-xl border-2 border-ink-3">
            <header className="flex flex-wrap items-baseline justify-between gap-x-3 bg-ink-3 px-3 py-1.5 text-bg">
              <b>gull&apos;s own</b>
              <span className="text-[13px] font-semibold">{contents(home)}</span>
            </header>
            <div className="flex flex-wrap gap-1.5 p-2.5">
              {shown.map((one) => chip(one, false))}
              {plain.length > 0 && (
                <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="rounded-lg px-2.5 text-[13px] font-semibold text-accent">
                  {all ? "Fewer" : `${plain.length} more`}
                </button>
              )}
            </div>
            <p className="px-3 pb-2 text-[13px] text-ink-2">
              <code>{kind}:[{home.id}]</code>{all && `, with ${threads} threads of the kernel`}
            </p>
          </section>

          {others.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {others.map((table) => (
                <section key={table.id} aria-label={`Table ${table.id}`} className="min-w-0 overflow-hidden rounded-xl border-2 border-line">
                  <header className={`px-3 py-1.5 font-semibold ${look(table)}`}>{contents(table)}</header>
                  <div className="flex flex-wrap gap-1.5 p-2.5">
                    {table.members.length > 0 ? table.members.map((one) => chip(one, true)) : <p className="py-2 text-ink-2">No process is in it.</p>}
                  </div>
                  <p className="px-3 pb-2 text-[13px] text-ink-2 [overflow-wrap:anywhere]"><code>{kind}:[{table.id}]</code>{table.file && <>, held by <code>{table.file}</code></>}</p>
                </section>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border-2 border-dashed border-line px-3 py-4 text-center text-ink-2">Every process uses gull&apos;s own.</p>
          )}

          <div role="status" className="grid min-h-36 content-start gap-2 rounded-lg bg-sunken px-3.5 py-3 leading-relaxed [overflow-wrap:anywhere]">
            {member ? (
              <>
                <p>
                  <b className="font-mono">{member.name}</b>, process {member.pid}, runs as {member.user}.
                  {member.inside !== member.pid && ` In its own box its number is ${member.inside}.`}
                </p>
                <p>{member.own.length > 0 ? <>Not the same as process 1: {list(member.own)}.</> : "It uses the same tables as process 1, all of them."}</p>
                {member.own.length > 0 && <p className="text-ink-2">The same: {list(kinds.filter((one) => member.tables[one] && !member.own.includes(one)))}.</p>}
              </>
            ) : (
              <p className="text-ink-2">Each box is one table of the kernel, and the processes in it get their answers from there. Select a process to see all its tables.</p>
            )}
          </div>
        </div>
      </Stage>
    </>
  );
}

/** gull's processes in the namespaces they are in, one kind at a time. */
export function NamespaceView({ kind = "net", gate = false }: Props) {
  const { phase, run } = useMachine();
  const { ref, latest } = useReading(namespaceQuery, "", "poll", 2000);
  const live = latest ? readNamespaces(latest.text) : null;
  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <View
        key={live ? run : "recorded"}
        reading={live ?? readNamespaces(recordedNamespaces)!}
        live={live !== null}
        kind={kind}
        gate={gate}
        caption={live ? "The number in square brackets is the one that ls -l /proc/PID/ns shows." : phase === "failed" ? machineFailed : "A recorded example. With the machine running it shows gull as it is now."}
      />
    </div>
  );
}
