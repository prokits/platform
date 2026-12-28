"use client";

import { Flag, Pause, Play, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { Stage, useFrame } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { machine, useMachine } from "@/lib/machine/machine";
import { Gate } from "./room/shared";
import { traceQuery } from "./room/queries";
import { decodeTrace, defaultCommand, defaultDirectory, replay, splitPipeline, type Recording } from "./room/pipeline";
import { recording } from "./room/recording";

/** What a pipeline looks like before it has run. */
function planned(command: string): Recording {
  return { stages: splitPipeline(command).map((command) => ({ command, pid: 0 })), events: [], output: "", truncated: false, error: "" };
}

const samples = [defaultCommand, "grep gale 2026-12-08.csv | wc -l", "yes | head -n 3"];

function Tube({ queued, bytes, lines, known }: ReturnType<typeof replay>["blocks"][number]) {
  return (
    <div className="flex h-14 items-center gap-3 pl-5">
      <svg width="34" height="56" aria-hidden>
        <rect x="3" width="28" height="56" rx="6" fill="var(--cyan)" />
        <rect x="7" width="20" height="56" fill="var(--panel)" />
        {Array.from({ length: Math.min(4, Math.ceil(queued / 4096)) }, (_, i) => (
          <rect key={i} x="10" y={41 - i * 11} width="14" height="8" rx="4" fill="var(--panel-cyan)" />
        ))}
        {[0, 49].map((y) => (
          <rect key={y} y={y} width={34} height="7" rx="3" fill="var(--panel-cyan)" />
        ))}
      </svg>
      <span className="tabular text-sm font-bold text-ink-2">
        {bytes.toLocaleString("en-GB")} {bytes === 1 ? "byte" : "bytes"},{" "}
        {known ? `${lines.toLocaleString("en-GB")} ${lines === 1 ? "line" : "lines"}` : "number of lines unknown"}
      </span>
    </div>
  );
}

function Playback({
  run,
  playing,
  setPlaying,
  cursor,
  seek,
}: {
  run: Recording;
  playing: boolean;
  setPlaying: (on: boolean) => void;
  cursor: number;
  seek: (n: number) => void;
}) {
  const total = run.events.length;
  const elapsed = useRef(0);
  useFrame((dt) => {
    elapsed.current += dt;
    const step = Math.min(0.7, 12 / total);
    const advance = Math.floor(elapsed.current / step);
    if (advance > 0) {
      elapsed.current -= advance * step;
      seek(Math.min(total, cursor + advance));
      if (cursor + advance >= total) setPlaying(false);
    }
  }, playing);
  return (
    <div className="flex items-center gap-3">
      <Button
        size="sm"
        className="min-w-24"
        onClick={() => {
          if (cursor === total) seek(0);
          elapsed.current = 0;
          setPlaying(!playing);
        }}
      >
        {playing ? (
          <>
            <Pause size={16} />
            Pause
          </>
        ) : cursor === total ? (
          <>
            <RotateCcw size={16} />
            Replay
          </>
        ) : (
          <>
            <Play size={16} />
            Play
          </>
        )}
      </Button>
      <input
        className="h-10 w-0 flex-1 cursor-pointer accent-accent"
        aria-label="Replay position"
        type="range"
        min={0}
        max={total}
        value={cursor}
        onChange={(e) => {
          setPlaying(false);
          seek(Number(e.target.value));
        }}
      />
      <span className="tabular text-sm font-semibold">
        {cursor} of {total}
      </span>
    </div>
  );
}

type Props = { command?: string; examples?: string[]; directory?: string; gate?: boolean };

export function PipelineView({ command = defaultCommand, examples = samples, directory = defaultDirectory, gate = false }: Props) {
  const { phase, busy, run: generation } = useMachine();
  const [input, setInput] = useState(command);
  const [result, setResult] = useState<{ run: Recording; generation: number }>();
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  // The recorded example belongs to the default command. Any other one is shown standing still until it has run.
  const [example] = useState(() => (command === defaultCommand ? recording : planned(command)));
  const [cursor, seek] = useState(example.events.length);
  const [playing, setPlaying] = useState(false);
  const ready = phase === "ready" && !busy;
  const live = result?.generation === generation && phase === "ready";
  const run = live ? result.run : example;
  const total = run.events.length;
  const at = Math.min(total, cursor);
  const { blocks, news, output } = replay(run, at);
  const visibleOutput = at === total ? run.output : new TextDecoder().decode(new TextEncoder().encode(run.output).slice(0, output));
  async function execute() {
    setPlaying(false);
    setWorking(true);
    setError("");
    try {
      const parts = splitPipeline(input.trim());
      const answer = await machine.ask(traceQuery, { input: directory + "\0" + input.trim() + "\0", seconds: 18 });
      if (answer.code !== 0) throw new Error("The machine could not finish the recording. Try it with a smaller file.");
      const run = await decodeTrace(answer.bytes, parts);
      setResult({ run, generation });
      seek(0);
      setPlaying(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The recording failed. Try another command.");
    } finally {
      setWorking(false);
    }
  }
  return (
    <div data-enter-passthrough>
      {gate && <Gate done={live && blocks.length > 1 && at === total && !run.error} hint="Press Run and watch the recording until the end." />}
      <Stage
        aspect="auto"
        title="Inside a pipeline"
        status={{
          tone: error ? "red" : live ? "accent" : "ink",
          text: working ? "Recording" : error ? "Stopped" : live ? "Your run" : total ? "Recorded example" : "Not started yet",
        }}
        readouts={
          !error &&
          total > 0 && (
            <div className="grid gap-2 px-4 py-3">
              <Playback {...{ run, playing, setPlaying, cursor: at, seek }} />
              <p className="min-h-5 text-sm font-semibold [overflow-wrap:anywhere]" role="status">
                {!news ? (
                  "All commands are still running."
                ) : (
                  <>
                    <code>{news.command}</code>{" "}
                    {news.kind === "close"
                      ? "has read enough and closes its end of the pipe. Nobody reads from this pipe any more."
                      : news.kind === "signal"
                        ? "tried to write into a pipe that nobody reads. The kernel stops it with the signal SIGPIPE."
                        : `ended with exit status ${news.status}.`}
                  </>
                )}
              </p>
              <div className="rounded-md bg-panel px-4 py-3 text-sm text-panel-ink">
                <div className="mb-1 font-bold text-panel-cyan">On the screen</div>
                <pre className="min-h-14 max-h-36 overflow-auto whitespace-pre-wrap break-all font-mono">
                  {visibleOutput.split("\n").slice(0, 5).join("\n") || (at === total ? "Nothing was printed" : "Nothing yet")}
                </pre>
              </div>
              {run.truncated && <p className="text-sm">The output was very long. Only the first 64 KiB were recorded.</p>}
              {visibleOutput.trimEnd().split("\n").length > 5 && <p className="text-sm">The output has more lines. You see the first five.</p>}
            </div>
          )
        }
        caption="Each box is one command, and each tube is a pipe. The number next to a tube shows how much text has gone into this pipe so far. Move the slider to go forwards and backwards in the recording."
      >
        <form
          className="grid gap-2 border-b-2 border-line bg-surface p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready && !working && input.trim()) void execute();
          }}
        >
          <div className="flex items-center justify-between gap-2 text-sm">
            <code className="min-w-0 break-all text-xs text-ink-2">{directory}</code>
            <select
              aria-label="Choose an example"
              value=""
              onChange={(e) => setInput(e.target.value)}
              disabled={working}
              className="w-28 shrink-0 rounded-sm bg-sunken px-2 py-2 font-bold"
            >
              <option value="" disabled>
                Examples
              </option>
              {[...new Set([command, ...examples])].map((example) => (
                <option key={example} value={example}>
                  {example}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <textarea
              aria-label="Pipeline"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={2}
              spellCheck={false}
              disabled={working}
              className="min-w-0 flex-1 rounded-md border-2 border-line-strong bg-bg p-2 font-mono text-sm"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <Button type="submit" variant="primary" disabled={!ready || working || !input.trim()} className="px-4">
              Run
            </Button>
          </div>
          {(error || run.error) && (
            <pre role="alert" className="max-h-36 overflow-auto whitespace-pre-wrap break-all text-sm text-red">
              {error || run.error}
            </pre>
          )}
        </form>
        {!error && (
          <div className="mx-auto max-w-[470px] px-4 pt-5 pb-7">
            {blocks.map((b, i) => (
              <div key={b.pid || i}>
                <div
                  className={`relative z-1 rounded-[15px] px-4 py-2 font-bold shadow-[0_6px_0_var(--side),0_10px_0_var(--scene-shadow)] ${i === 0 ? "bg-accent text-on-accent [--side:var(--accent-edge)]" : "bg-raised [--side:var(--line-strong)]"}`}
                >
                  <code className="font-mono text-[15px] [overflow-wrap:anywhere]">{b.command}</code>
                  <div className="tabular mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                    {b.pid > 0 && <span className="font-mono">PID {b.pid}</span>}
                    {b.signal && (
                      <span className="inline-flex items-center gap-1 rounded-xs bg-surface px-1.5 text-orange">
                        <Flag size={13} fill="currentColor" />
                        SIGPIPE
                      </span>
                    )}
                    <span className="ml-auto">{total ? b.status : "Not started yet"}</span>
                  </div>
                </div>
                {i < blocks.length - 1 && <Tube {...b} />}
              </div>
            ))}
          </div>
        )}
      </Stage>
    </div>
  );
}
