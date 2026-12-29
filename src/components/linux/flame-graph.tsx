"use client";

import { useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { useMachine } from "@/lib/machine/machine";
import { allFrames, flameQuery, readFlame, type Frame, type Kind } from "./room/flame";
import { recordedFlames } from "./room/flame-recording";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

const kinds: Record<Kind, { name: string; look: string; under: string }> = {
  p: { name: "The program", look: "bg-accent text-on-accent", under: "bg-accent-soft" },
  l: { name: "A library", look: "bg-cyan text-bg", under: "bg-cyan-soft" },
  k: { name: "The kernel", look: "bg-violet text-bg", under: "bg-violet-soft" },
  u: { name: "Unknown", look: "bg-ink-3 text-bg", under: "bg-sunken" },
};
const ROW = 30;

const percent = (share: number) => (share >= 0.995 ? "100" : share < 0.1 ? (100 * share).toFixed(1) : String(Math.round(100 * share)));

type Props = { file?: string; recording?: keyof typeof recordedFlames; gate?: boolean };

function Picture({ root, live, ready, file, failed, gate }: { root: Frame; live: boolean; ready: boolean; file: string; failed: boolean; gate: boolean }) {
  const frames = allFrames(root);
  const [chosen, setChosen] = useState<string | null>(null);
  const [found, setFound] = useState(false);
  const zoom = frames.find(({ id }) => id === chosen) ?? root;
  const heaviest = frames.reduce((most, frame) => (frame.self > most.self ? frame : most));

  const above: Frame[] = [];
  for (let frame = zoom.parent; frame; frame = frame.parent) above.push(frame);
  const visible = [...above, ...allFrames(zoom)].filter((frame) => above.includes(frame) || frame.total / zoom.total > 0.003);
  // A tower of a few samples may be thirty calls high. It is cut where the wide ones end.
  const top = (frames: Frame[]) => Math.max(...frames.map(({ depth }) => depth)) - root.depth + 1;
  const rows = top(visible.filter((frame) => above.includes(frame) || frame.total / zoom.total > 0.04));
  const cut = top(visible) > rows;
  const height = Math.max(rows, 5) * ROW;
  const kindsShown = (Object.keys(kinds) as Kind[]).filter((kind) => frames.some((frame) => frame.kind === kind));
  const caller = zoom.parent?.name;

  return (
    <>
      {gate && <Gate done={found} hint="Select the box in which the processor spent most of its time. It is the widest box with nothing above it." />}
      <Stage
        title="Where the time went"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={live ? { tone: "accent", text: `${root.total} samples` } : { tone: "ink", text: "Recorded" }}
        caption={
          <>
            {failed && `${machineFailed} `}
            Each box is a function. The function below it has called it. A wide box means that the program was often in this function. From left to right, the boxes are sorted by name, and not by time.
          </>
        }
      >
        <div className="grid gap-3 p-3 text-sm sm:p-4">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-ink-2">
            {kindsShown.map((kind) => (
              <li key={kind} className="flex items-center gap-1.5"><span aria-hidden className={`size-3 rounded-sm ${kinds[kind].look}`} />{kinds[kind].name}</li>
            ))}
          </ul>
          <div role="group" aria-label="Flame graph" className="relative overflow-hidden" style={{ height }}>
            {visible.map((frame) => {
              const under = above.includes(frame);
              const [from, width] = under ? [0, 1] : [(frame.from - zoom.from) / zoom.total, frame.total / zoom.total];
              return (
                <button
                  key={frame.id}
                  type="button"
                  title={frame.name}
                  aria-label={`${frame.name}, ${percent(frame.total / root.total)} percent`}
                  aria-pressed={frame === zoom && chosen !== null}
                  onClick={() => {
                    setChosen(frame.id);
                    if (frame === heaviest) setFound(true);
                  }}
                  className={`absolute !min-h-0 !min-w-0 overflow-hidden rounded-[5px] border border-surface text-left font-mono text-[13px] whitespace-nowrap ${under ? kinds[frame.kind].under : kinds[frame.kind].look} ${width > 0.06 ? "px-1.5" : ""}`}
                  style={{ left: `${100 * from}%`, width: `${100 * width}%`, bottom: (frame.depth - root.depth) * ROW, height: ROW }}
                >
                  {width > 0.06 ? frame.name : ""}
                </button>
              );
            })}
          </div>
          <div role="status" className="grid min-h-28 content-start gap-2 rounded-lg bg-sunken px-3.5 py-3 leading-relaxed [overflow-wrap:anywhere]">
            {chosen === null ? (
              <p className="text-ink-2">
                {!file ? "This profile was recorded on gull. " : live ? <>This picture was made from the file <code>{file}</code>. </> : ready ? <>This is a recorded example, because the file <code>{file}</code> does not exist yet. </> : null}
                Select a box to make it as wide as the picture.{cut && " Some narrow columns are higher than the picture, so you cannot see their top."}
              </p>
            ) : (
              <>
                <p><code className="font-bold">{zoom.name}</code> is in {zoom.total} of {root.total} samples, which is {percent(zoom.total / root.total)}%.{caller ? <> It was called by <code>{caller}</code>.</> : null}</p>
                <p>
                  {zoom.self === zoom.total ? "In all of these samples, the processor was working in this function itself. It did not call another one."
                    : zoom.self === 0 ? "In all of these samples, this function was waiting for another function that it had called. You see this function in the box above."
                      : `In ${percent(zoom.self / root.total)}% of all samples, the processor was working in this function itself. In the others, it was working in a function that this one had called.`}
                </p>
                {zoom !== root && <div><Button size="sm" onClick={() => setChosen(null)}>Show everything</Button></div>}
              </>
            )}
          </div>
        </div>
      </Stage>
    </>
  );
}

/** Brendan Gregg's flame graph of a file that `perf record` wrote on gull, or of a recorded one. With an empty `file`, always the recorded one. */
export function FlameGraph({ file = "~/perf.data", recording = "api", gate = false }: Props) {
  const { phase, run } = useMachine();
  const { ref, latest } = useReading(flameQuery, file, "poll", 2500);
  const live = latest ? readFlame(latest.text) : null;
  const root = live ?? readFlame(recordedFlames[recording])!;
  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <Picture key={live ? `${run}:${latest!.text.split("\n", 1)[0]}` : "recorded"} root={root} live={live !== null} ready={phase === "ready"} file={file} failed={phase === "failed"} gate={gate} />
    </div>
  );
}
