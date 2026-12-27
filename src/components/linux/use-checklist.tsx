"use client";

import { Cpu, HardDrive, MemoryStick, Network, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { machine, useMachine } from "@/lib/machine/machine";
import { Gate, labControls, machineFailed } from "./room/shared";
import { readUse, useQuery, type Question, type Resource, type Use } from "./room/use";
import { recordedUse } from "./room/use-recording";

const resources: { id: Resource; name: string; Icon: LucideIcon }[] = [
  { id: "cpu", name: "Processor", Icon: Cpu },
  { id: "memory", name: "Memory", Icon: MemoryStick },
  { id: "disk", name: "Disk", Icon: HardDrive },
  { id: "network", name: "Network", Icon: Network },
];
const questions: { id: Question; name: string }[] = [
  { id: "utilisation", name: "Utilisation" },
  { id: "saturation", name: "Saturation" },
  { id: "errors", name: "Errors" },
];

/** What to type for the same answer, and where to look in what comes back. */
const commands: Record<Resource, Record<Question, [command: string, look: string]>> = {
  cpu: {
    utilisation: ["vmstat 1 2", "us and sy in the last line. The line above it is the average since the start."],
    saturation: ["cat /proc/pressure/cpu", "avg10: the last ten seconds. In vmstat it is r, which must not stay above the number of processors."],
    errors: ["sudo dmesg | grep -i 'hardware error'", "Nothing, on a healthy machine."],
  },
  memory: {
    utilisation: ["free -m", "available, not free."],
    saturation: ["cat /proc/pressure/memory", "avg10. In vmstat it is si and so, pages from swap and to swap."],
    errors: ["sudo journalctl -k -g 'out of memory'", "Which process the kernel has killed, and when."],
  },
  disk: {
    utilisation: ["iostat -dxy 1 1", "%util, the last column."],
    saturation: ["iostat -dxy 1 1", "aqu-sz, how many requests were on their way, and r_await, how long each took. cat /proc/pressure/io says how long programs waited."],
    errors: ["sudo journalctl -k -g 'I/O error'", "The name of the disk, and the sector."],
  },
  network: {
    utilisation: ["sar -n DEV 1 1", "rxkB/s and txkB/s."],
    saturation: ["nstat -az TcpRetransSegs", "The count since you last asked."],
    errors: ["ip -s link", "errors and dropped, for both directions."],
  },
};

/** Small differences are noise: every second is a little different. */
const changed = (was: string, now: string) => Math.abs(Number.parseFloat(was) - Number.parseFloat(now)) >= 10;

type Cell = { resource: Resource; question: Question };

function Table({ use, before, chosen, choose }: { use: Use | null; before: Use | null; chosen: Cell | null; choose: (cell: Cell) => void }) {
  return (
    <table className="w-full table-fixed border-separate border-spacing-1.5">
      <thead>
        <tr className="text-left text-[13px] font-semibold text-ink-2">
          <th scope="col" className="w-[21%] sm:w-[24%]"><span className="sr-only">Resource</span></th>
          {questions.map(({ id, name }) => <th key={id} scope="col" className="px-1">{name}</th>)}
        </tr>
      </thead>
      <tbody>
        {resources.map(({ id: resource, name, Icon }) => (
          <tr key={resource}>
            <th scope="row" className="text-left align-middle text-[13px] font-bold sm:text-sm">
              <span className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                <Icon size={20} className="shrink-0 text-accent" aria-hidden />
                {name}
              </span>
            </th>
            {questions.map(({ id: question }) => {
              const answer = use?.[resource][question];
              const was = before?.[resource][question];
              const on = chosen?.resource === resource && chosen.question === question;
              return (
                <td key={question} className="h-px p-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => choose({ resource, question })}
                    className={`grid h-full min-h-[5.25rem] w-full content-start rounded-lg px-2 py-2 text-left leading-tight sm:px-2.5 ${
                      answer?.out ? "bg-orange text-bg" : answer ? "bg-green-soft" : "bg-surface"
                    } ${on ? "ring-2 ring-accent ring-offset-2 ring-offset-stage" : ""}`}
                  >
                    <strong className="tabular text-lg">{answer?.value ?? "?"}</strong>
                    <span className={`text-[13px] ${answer?.out ? "" : "text-ink-2"}`}>{answer?.words ?? "not measured"}</span>
                    {answer && was && changed(was.value, answer.value) && (
                      <span className={`mt-1 text-[13px] font-semibold ${answer.out ? "" : "text-ink-2"}`}>before: {was.value}</span>
                    )}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Checklist({ gate }: { gate: boolean }) {
  const { phase, busy } = useMachine();
  const live = phase === "ready";
  const [measured, setMeasured] = useState<Use[]>([]);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<Cell | null>(null);
  const [opened, setOpened] = useState(false);

  const use = measured.at(-1) ?? (live ? null : readUse(recordedUse));
  const answer = chosen && use?.[chosen.resource][chosen.question];
  const standsOut = use && resources.some(({ id }) => questions.some((q) => use[id][q.id].out));

  async function measure() {
    setAsking(true);
    setFailed(false);
    try {
      const next = readUse((await machine.ask(useQuery, { seconds: 30 })).text);
      if (next) setMeasured((all) => [...all, next].slice(-2));
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setAsking(false);
    }
  }

  const choose = (cell: Cell) => {
    setChosen(cell);
    if (measured.length && (use?.[cell.resource][cell.question].out || !standsOut)) setOpened(true);
  };

  return (
    <div className="min-w-0 text-sm" data-enter-passthrough>
      {gate && <Gate done={opened} hint="Measure, then select a cell that stands out. If none does, select any." />}
      <Stage
        title="Utilisation, saturation, errors"
        aspect="auto"
        className={labControls}
        status={measured.length ? { tone: "accent", text: "Live" } : !live ? { tone: "ink", text: "Recorded" } : { tone: "ink", text: "Not measured" }}
        caption={
          <>
            {phase === "failed" && `${machineFailed} `}
            Orange: look here first. It says where the machine is at its limit, not who does it.
          </>
        }
      >
        <div className="grid gap-3 p-2 sm:p-3">
          <Table use={use} before={measured.length > 1 ? measured[0] : null} chosen={chosen} choose={choose} />
          <div className="flex flex-wrap items-center gap-3 px-1.5">
            <Button variant="primary" size="sm" disabled={asking || busy || !live} onClick={() => void measure()}>
              {asking ? "Measuring" : measured.length ? "Measure again" : "Measure"}
            </Button>
            <span role="status" className="text-ink-2">
              {failed ? "gull did not answer in time. Try again." : !live ? "Start the machine to measure it." : asking ? "This takes a second or two." : ""}
            </span>
          </div>
          <div className="mx-1.5 mb-1.5 grid min-h-36 content-start gap-2 rounded-lg bg-surface px-3.5 py-3 leading-relaxed [overflow-wrap:anywhere]">
            {chosen ? (
              <>
                {answer && <p>{answer.detail}</p>}
                <p><span className="font-semibold">Ask it yourself:</span> <code>{commands[chosen.resource][chosen.question][0]}</code></p>
                <p className="text-ink-2">Look for: {commands[chosen.resource][chosen.question][1]}</p>
              </>
            ) : (
              <p className="text-ink-2">Select a cell to see where its number comes from, and which command says the same.</p>
            )}
          </div>
        </div>
      </Stage>
    </div>
  );
}

/** Brendan Gregg's USE method on gull: utilisation, saturation and errors for each resource, measured on request. */
export function UseChecklist({ gate = false }: { gate?: boolean }) {
  const { run } = useMachine();
  return <Checklist key={run} gate={gate} />;
}
