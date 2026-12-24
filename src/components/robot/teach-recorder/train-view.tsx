"use client";

import { ArrowRight, LoaderCircle, Sparkles } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Plot, type PlotPoint, Readout, Readouts, Stage, type StageStatus, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { type Job, missPass, teachFrom } from "@/lib/learn/jobs";
import { type Trainer, PASSES } from "@/lib/learn/network";
import type { Take, Version } from "@/lib/learn/notebook";
import { Buttons, Message, count, took } from "./bits";
import { useWorker } from "./store";

/** Passes shown in one frame at most, so that a fast machine's training can be watched: 300 of them take about a second. */
const PASSES_A_FRAME = 4;

export type TrainViewProps = {
  /** Examples there are to learn from. Null when some have still to be recorded, by the sample driver. */
  examples: number | null;
  /** The recordings, made ready: the sample driver's may have to be driven first. */
  gather: () => Job<Take[]>;
  /** The id the network is kept under, and in a project the network it is made from. */
  id: string;
  base?: string;
  /** The network, once taught. */
  version: Version | null;
  onScreen: boolean;
  onVersion: (version: Version) => void;
  /** Said before it is taught: what it will learn from. */
  before: ReactNode;
  next?: { label: string; go: () => void } | null;
  back?: ReactNode;
  caption?: ReactNode;
};

/** Teaching a network: a button, the miss falling as it learns, and how long this machine took. */
export function TrainView({ examples, gather, id, base, version, onScreen, onVersion, before, next, back, caption }: TrainViewProps) {
  const redraw = useRedraw();
  const worker = useWorker(onScreen, redraw);
  const [trainer, setTrainer] = useState<Trainer | null>(null);

  const train = () => {
    setTrainer(null);
    worker.start(
      watched(gather, { id, base, quiet: false }, (now) => setTrainer(now)),
      (made) => {
        setTrainer(null);
        onVersion(made);
      },
      PASSES_A_FRAME,
    );
  };

  const kept = useMemo<PlotPoint[]>(() => (version ? version.misses.map((miss, i) => ({ t: missPass(i), y: miss })) : []), [version]);
  const points = worker.busy ? (trainer ? trainer.misses.map((miss, i) => ({ t: i + 1, y: miss })) : []) : kept;
  const passes = worker.busy ? (trainer?.misses.length ?? 0) : version ? PASSES : 0;
  const now = points.length > 0 ? points[points.length - 1].y : null;
  const top = points.length > 0 ? Math.max(0.1, points[0].y * 1.08) : 1;
  const taught = version !== null && !worker.busy;
  const status: StageStatus | null = worker.busy ? { tone: "accent", text: "Training" } : taught ? { tone: "green", text: "Trained" } : null;

  return (
    <div data-teach="train" data-teach-state={worker.busy ? "training" : taught ? "trained" : "waiting"}>
      <Stage
        title="Training"
        status={status}
        aspect={2}
        aspectMobile={1.4}
        backdrop="plain"
        caption={caption}
        controlColumns={1}
        readouts={
          <Readouts>
            <Readout label="Examples" value={taught ? count(version.examples) : examples === null ? "–" : count(examples)} tone="cyan" />
            <Readout label="Passes" value={count(passes)} />
            <Readout label="Miss" value={now === null ? "–" : now.toFixed(3)} />
          </Readouts>
        }
        controls={
          <>
            <Message>
              {worker.busy ? (
                "Each pass nudges the network's 113 knobs so that its turns miss yours by less."
              ) : taught ? (
                <>
                  Trained on <b className="tabular font-bold text-ink">{count(version.examples)} examples</b> from {version.label}. The {PASSES} passes were <b className="tabular font-bold text-ink">{took(version.ms)}</b> of work for this machine.
                </>
              ) : (
                before
              )}
            </Message>
            <Buttons>
              {taught && next && (
                <Button variant="primary" onClick={next.go} data-teach-next>
                  {next.label} <ArrowRight aria-hidden className="size-4" strokeWidth={2.5} />
                </Button>
              )}
              {!taught && (
                <Button variant="primary" onClick={train} disabled={worker.busy} data-teach-train>
                  {worker.busy ? <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={2.5} /> : <Sparkles aria-hidden className="size-4" strokeWidth={2.5} />}
                  {worker.busy ? "Training" : "Train the network"}
                </Button>
              )}
              {taught && (
                <Button variant={next ? "ghost" : "secondary"} onClick={train} data-teach-train-again>
                  Train it again
                </Button>
              )}
              {!worker.busy && back}
            </Buttons>
          </>
        }
      >
        <Plot
          series={[{ id: "miss", points, tone: "blue", width: 2.5 }]}
          x={[0, PASSES]}
          y={[0, top]}
          xLabel="Passes over the examples"
          yLabel="Average squared miss, (rad/s)²"
          label={taught ? `The average squared miss falling from ${points[0]?.y.toFixed(2)} to ${now?.toFixed(3)} over ${PASSES} passes.` : "A chart of the average squared miss, empty until the network is trained."}
        />
      </Stage>
    </div>
  );
}

/** Gather the recordings, then teach, telling the plot after every pass. */
function* watched(gather: () => Job<Take[]>, made: Parameters<typeof teachFrom>[1], tell: (trainer: Trainer) => void): Job<Version> {
  return yield* teachFrom(yield* gather(), made, tell);
}
