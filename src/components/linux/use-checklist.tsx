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
    utilisation: ["vmstat 1 2", "The columns us and sy in the last line. Add them up. The line above is the average since the start."],
    saturation: ["cat /proc/pressure/cpu", "The value avg10 in the line some. It is the part of the last ten seconds in which at least one process had to wait."],
    errors: ["sudo dmesg | grep -i 'hardware error'", "On a healthy computer, this command prints nothing."],
  },
  memory: {
    utilisation: ["free -m", "The column available. The column free is not important, because the page cache is not counted there."],
    saturation: ["cat /proc/pressure/memory", "The value avg10 in the line some. In vmstat, the columns si and so show how much is read from swap and written to it."],
    errors: ["sudo journalctl -k -g 'out of memory'", "A line for each process that the kernel has killed, with its name and the time."],
  },
  disk: {
    utilisation: ["iostat -dxys 1 1", "The last column, %util. It is the part of the time in which the disk was busy."],
    saturation: ["iostat -dxys 1 1", "The column aqu-sz shows how many requests were in the queue, and await shows how many milliseconds a request took."],
    errors: ["sudo journalctl -k -g 'I/O error'", "The name of the disk, and the place where it could not read or write."],
  },
  network: {
    utilisation: ["sar -n DEV 1 1", "The columns rxkB/s (received) and txkB/s (sent) for eth0."],
    saturation: ["nstat -az TcpRetransSegs", "The number of segments that were sent again since you last used this command."],
    errors: ["ip -s link", "The columns errors and dropped, once for RX (received) and once for TX (sent)."],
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
      {gate && <Gate done={opened} hint="Press Measure, and then select a cell. If a cell is orange, select this one." />}
      <Stage
        title="Utilisation, saturation, errors"
        aspect="auto"
        className={labControls}
        status={measured.length ? { tone: "accent", text: "Live" } : !live ? { tone: "ink", text: "Recorded" } : { tone: "ink", text: "Not measured" }}
        caption={
          <>
            {phase === "failed" && `${machineFailed} `}
            An orange cell shows a resource at its limit. It does not show which process is the reason.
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
              {failed ? "gull has not answered in time. Please try again." : !live ? "Start the machine if you want to measure it." : asking ? "This takes one or two seconds." : ""}
            </span>
          </div>
          <div className="mx-1.5 mb-1.5 grid min-h-36 content-start gap-2 rounded-lg bg-surface px-3.5 py-3 leading-relaxed [overflow-wrap:anywhere]">
            {chosen ? (
              <>
                {answer && <p>{answer.detail}</p>}
                <p><span className="font-semibold">The command for this:</span> <code>{commands[chosen.resource][chosen.question][0]}</code></p>
                <p className="text-ink-2">What to look for: {commands[chosen.resource][chosen.question][1]}</p>
              </>
            ) : (
              <p className="text-ink-2">Select a cell to see where its number comes from, and which command shows you the same.</p>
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
