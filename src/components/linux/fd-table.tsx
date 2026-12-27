"use client";

import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { Button, IconButton } from "@/components/ui/button";
import { machine, useMachine } from "@/lib/machine/machine";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";
import { choices, commandOrder, exampleCommand, liveQuery, pipe, readRun, redirects, runInput, runQuery, table, type Piece } from "./room/descriptors";
import { FdScene } from "./room/fd-scene";

type Props = { command?: string; pieces?: readonly Piece[]; start?: readonly Piece[]; gate?: boolean; pid?: string | number };

// Recorded for the login shell on gull, and for ls with > out.txt.
const shell = ["bash", "528", ...[0, 1, 2, 255].flatMap((fd) => [fd, "/dev/ttyS0", 0, fd === 255 ? "02100002" : "0100002"])].join("\0");
const example = {
  status: 2,
  files: { screen: "ls: cannot access '/etc/staton': No such file or directory\n", "out.txt": "/etc/station:\napi.d\nstation.conf\n" },
};

function LiveTable({ pid, gate }: { pid: string | number; gate?: boolean }) {
  const { phase } = useMachine();
  const { ref, text } = useReading(liveQuery, String(pid) + "\0");
  const { name, pid: id, rows } = table(text ?? shell);
  const more = rows.some((row) => row.fd > 2 && row.fd !== 255);
  return (
    <div ref={ref}>
      {gate && <Gate done={text !== undefined && more} hint="Open another descriptor on the process." />}
      <Stage
        aspect="auto"
        title="Open descriptors"
        status={{ tone: text === undefined ? "ink" : "accent", text: text === undefined ? "Recorded shell" : "Live" }}
        caption={phase === "failed" ? machineFailed : "The offset is the current position in bytes. Access comes from the flags in /proc."}
      >
        {!id ? (
          <p className="px-4 py-7 text-sm font-semibold" role="status">
            No process matches <code className="break-all">{pid}</code> yet.
          </p>
        ) : (
          <>
            <FdScene name={name} fds={[0, 1, 2].map((i) => rows.find((row) => row.fd === i)?.target)} />
            <div className="border-t-2 border-line bg-surface p-3">
              <p className="mb-2 font-mono text-sm font-bold">
                {name} PID {id}
              </p>
              <table className="w-full table-fixed text-left text-[13px]">
                <thead className="text-ink-2">
                  <tr>
                    <th className="w-9">Fd</th>
                    <th>Target</th>
                    <th className="w-12 text-right">Offset</th>
                    <th className="w-28 pl-3">Access</th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {rows.map((row) => (
                    <tr key={row.fd} className="border-t border-line">
                      <th className="py-2">
                        <span className="rounded-xs bg-panel px-1 py-0.5 text-panel-ink">{row.fd}</span>
                      </th>
                      <td className="font-mono whitespace-pre-wrap [overflow-wrap:anywhere]">{row.target}</td>
                      <td className="break-all text-right">{row.offset}</td>
                      <td className="pl-3">{row.mode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Stage>
    </div>
  );
}

function Results({ result, recorded, input }: { result: ReturnType<typeof readRun>; recorded?: boolean; input: boolean }) {
  return (
    <div className="grid min-w-0 gap-2.5 text-sm">
      <strong>
        {recorded
          ? "Recorded on gull with ls /etc/station /etc/staton > out.txt"
          : result.status === 124
            ? "Stopped after 10 seconds."
            : `The command finished with status ${result.status}.`}
      </strong>
      {Object.entries(result.files).map(([name, content]) =>
        name === "in.txt" && !input ? null : (
          <div key={name} className={`min-w-0 rounded-md px-3 py-2 ${name === "screen" ? "bg-panel text-panel-ink" : "bg-sunken"}`}>
            <strong className={name === "screen" ? "text-panel-cyan" : ""}>
              {name === "screen" ? "Terminal" : name === "pipe.txt" ? "Pipe into wc -l" : name}
            </strong>
            <pre className="max-h-36 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[13px]">{content || "Empty"}</pre>
          </div>
        ),
      )}
    </div>
  );
}

function Builder({ command = exampleCommand, pieces = choices, start = [], gate }: Omit<Props, "pid">) {
  const { phase, busy, run } = useMachine();
  const [placed, setPlaced] = useState<readonly Piece[]>(start);
  const [step, setStep] = useState(commandOrder(start).length);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ value: ReturnType<typeof readRun>; run: number }>();
  const order = commandOrder(placed);
  const steps = redirects(order);
  const frame = steps[step];
  const ready = phase === "ready";
  const shown = ready && result?.run === run && step === order.length ? result.value : undefined;
  const applied = steps.slice(1, step + 1).map((s) => s.piece);
  const extra = [];
  if (applied.includes(pipe)) extra.push(pipe);
  if (order.includes("> out.txt") || order.includes(">> out.txt")) extra.push("out.txt");
  if (applied.includes("2> err.txt")) extra.push("err.txt");
  function change(next: readonly Piece[]) {
    if (working) return;
    setPlaced(next);
    setStep(commandOrder(next).length);
    setResult(undefined);
    setError("");
  }
  async function execute() {
    if (working) return;
    setWorking(true);
    setStep(order.length);
    setError("");
    setResult(undefined);
    try {
      const answer = await machine.ask(runQuery, { input: runInput(command, order), seconds: 15 });
      if (answer.code !== 0) throw new Error("The command did not finish. Try a shorter one.");
      setResult({ value: readRun(answer.text), run });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The machine could not run this command.");
    } finally {
      setWorking(false);
    }
  }
  return (
    <div data-enter-passthrough>
      {gate && <Gate done={Boolean(shown && order.length && shown.status !== 124)} hint="Add a redirection and run the command." />}
      <Stage
        title="Where the streams go"
        className={labControls}
        aspect="auto"
        controlColumns={1}
        onReset={() => change(start)}
        readouts={
          <div className="grid gap-2 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <Button size="sm" className="px-2" disabled={!step || working} onClick={() => setStep(step - 1)}>
                <ChevronLeft size={16} />
                Back
              </Button>
              <span className="tabular text-sm font-bold">{order.length ? `Step ${step} of ${order.length}` : "Add a piece"}</span>
              <Button size="sm" className="px-2" disabled={step === order.length || working} onClick={() => setStep(step + 1)}>
                Next
                <ChevronRight size={16} />
              </Button>
            </div>
            <p className="min-h-10 text-sm font-semibold" role="status">
              {frame.note}
            </p>
          </div>
        }
        controls={
          <div className="grid min-w-0 grid-cols-1 gap-3">
            <div className="flex flex-wrap gap-2 gap-y-2.5">
              {pieces.map((piece) => (
                <Button
                  key={piece}
                  size="sm"
                  className="px-2.5 font-mono text-[13px]"
                  disabled={working || (piece === pipe && order.includes(pipe))}
                  onClick={() => change([...placed, piece])}
                >
                  {piece}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <IconButton label="Undo last piece" disabled={working || !placed.length} onClick={() => change(placed.slice(0, -1))}>
                <Undo2 />
              </IconButton>
              <Button size="sm" variant="ghost" disabled={working || !placed.length} onClick={() => change([])}>
                Clear
              </Button>
              <Button className="ml-auto" variant="primary" disabled={!ready || busy} aria-disabled={working} onClick={execute}>
                {working ? "Running" : "Run"}
              </Button>
            </div>
            {error && (
              <p role="alert" className="text-sm text-red">
                {error}
              </p>
            )}
            <div aria-live="polite" className="empty:hidden">
              {(!ready || shown) && <Results result={shown ?? example} recorded={!ready} input={order.includes("< in.txt")} />}
            </div>
          </div>
        }
        caption={
          phase === "failed"
            ? machineFailed
            : "Each run starts in a private directory. The file out.txt starts with one line of earlier output. The terminal here shows the captured streams."
        }
      >
        <div className="flex flex-wrap items-center gap-1.5 border-b-2 border-line bg-surface px-4 py-3 font-mono text-sm">
          <code className="break-all">{command}</code>
          {order.map((piece, i) => {
            const at = piece === pipe ? 1 : i + (order.includes(pipe) ? 2 : 1);
            return (
              <code
                key={i}
                className={`whitespace-pre rounded-xs px-1.5 py-0.5 font-bold ${at === step ? "bg-accent text-on-accent" : at < step ? "bg-accent-soft text-accent" : "bg-sunken text-ink-3"}`}
              >
                {piece}
              </code>
            );
          })}
        </div>
        <FdScene name={command.split(/\s+/)[0]} fds={frame.fds} extra={extra} before={shown ? undefined : frame.emptied ? "Empty" : "Earlier output"} />
      </Stage>
    </div>
  );
}

export function FdTable({ pid, ...props }: Props) {
  return pid === undefined ? <Builder {...props} /> : <LiveTable pid={pid} gate={props.gate} />;
}
