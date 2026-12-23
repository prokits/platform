"use client";

import { useEffect } from "react";
import { usePrediction } from "@/components/robot";
import { Stage, useReducedMotion } from "@/components/stage";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";

type Batch = { name: string; fault: string; readings: number[] };

/** Five readings in a row, as the lesson's question gives them: one set far from the wall, one beside it. */
const BATCHES: Batch[] = [
  { name: "Wall 1.00 m away", fault: "One false short reading", readings: [1.0, 1.01, 0.12, 0.99, 1.0] },
  { name: "Wall 0.30 m away", fault: "One missed echo", readings: [0.31, 0.3, 2.0, 0.29, 0.3] },
];
/** The top of the distance axis, m: a little over the sensor's 2 m maximum. */
const TOP = 2.2;
const MARKS = [0, 1, 2];
/** How long the sorted dots and their two summaries are on show before the panel says what happened, ms. */
const LOOK = 1600;

const up = (metres: number) => `${(metres / TOP) * 100}%`;

function summarise(readings: number[]) {
  // order[slot] is the reading that sits in that place once they are sorted. Equal readings keep their order.
  const order = readings.map((_, i) => i).sort((a, b) => readings[a] - readings[b] || a - b);
  const average = readings.reduce((sum, r) => sum + r, 0) / readings.length;
  const middle = order[Math.floor(readings.length / 2)];
  return { order, average, middle, median: readings[middle] };
}

/** One set of readings as dots: by arrival before the reveal, sorted after it, with the average and the middle one marked. */
function Chart({ batch, sorted }: { batch: Batch; sorted: boolean }) {
  const { readings } = batch;
  const { order, average, middle, median } = summarise(readings);
  // The marks wait for the dots to finish moving.
  const late = cn("transition-opacity duration-300 ease-out motion-reduce:transition-none", sorted ? "opacity-100 delay-500 motion-reduce:delay-0" : "opacity-0");

  return (
    <div className="min-w-0">
      <p className="text-sm font-bold text-ink">{batch.name}</p>
      <p className="text-xs font-semibold text-ink-3">{batch.fault}</p>
      <div className="relative mt-3 ml-9 h-44">
        <div className="absolute inset-x-0 top-0 bottom-6">
          {MARKS.map((m) => (
            <div key={m} className={cn("absolute inset-x-0 border-t", m === 0 ? "border-line-strong" : "border-line")} style={{ bottom: up(m) }}>
              <span className="tabular absolute right-full -translate-y-1/2 pr-2 text-xs font-semibold whitespace-nowrap text-ink-3">{m} m</span>
            </div>
          ))}
          <div className={cn("absolute inset-x-0 border-t-2 border-dashed border-violet", late)} style={{ bottom: up(average) }} />
        </div>
        {readings.map((reading, i) => (
          <div
            key={i}
            className="absolute inset-y-0 left-0 w-1/5 transition-transform duration-500 ease-(--ease-in-out) motion-reduce:transition-none"
            style={{ transform: `translateX(${(sorted ? order.indexOf(i) : i) * 100}%)` }}
          >
            <div className="absolute inset-x-0 top-0 bottom-6">
              {i === middle && <span className={cn("absolute left-1/2 size-6 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-violet", late)} style={{ bottom: up(reading) }} />}
              <span className="absolute left-1/2 size-3 -translate-x-1/2 translate-y-1/2 rounded-full bg-cyan" style={{ bottom: up(reading) }} />
            </div>
            <span className={cn("tabular absolute inset-x-0 bottom-0 text-center text-xs font-semibold transition-colors duration-300", sorted && i === middle ? "text-violet" : "text-ink-2")}>{fmt(reading, 2)}</span>
          </div>
        ))}
      </div>
      <p className="mt-1 ml-9 text-center text-xs font-semibold text-ink-3">{sorted ? "Sorted, smallest first" : "In the order they arrived"}</p>
      <ul className={cn("mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-ink-2", late)} aria-hidden={!sorted}>
        <li className="flex items-center gap-2">
          <span className="w-5 border-t-2 border-dashed border-violet" />
          Average <span className="tabular font-bold text-ink">{fmt(average, 2)} m</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="grid size-4.5 place-items-center rounded-full border-2 border-violet">
            <span className="size-2 rounded-full bg-cyan" />
          </span>
          Middle one <span className="tabular font-bold text-ink">{fmt(median, 2)} m</span>
        </li>
      </ul>
    </div>
  );
}

/**
 * The stage of the prediction "which summary ignores the glitch?". Two sets of five readings are drawn as dots, in
 * the order they arrived. Once the learner commits, each set is sorted, its middle reading is ringed and its
 * average is drawn as a dashed line, both worked out here from the readings.
 */
export function FiveReadings() {
  const prediction = usePrediction();
  const reduced = useReducedMotion();
  const sorted = prediction.phase !== "predict";
  const { phase, finish } = prediction;

  useEffect(() => {
    if (phase !== "running") return;
    const id = window.setTimeout(finish, reduced ? 400 : LOOK);
    return () => window.clearTimeout(id);
  }, [phase, finish, reduced]);

  const label =
    "Two sets of five distance readings, drawn as dots. " +
    BATCHES.map((batch) => {
      const { average, median } = summarise(batch.readings);
      const list = batch.readings.map((r) => fmt(r, 2)).join(", ");
      return `${batch.name}: ${list} metres.` + (sorted ? ` Sorted, the middle one is ${fmt(median, 2)} and the average is ${fmt(average, 2)}.` : "");
    }).join(" ");

  return (
    <Stage title="Five readings in a row" aspect="auto" backdrop="plain">
      <div className="grid gap-x-10 gap-y-7 p-4 sm:grid-cols-2 sm:p-5" role="img" aria-label={label}>
        {BATCHES.map((batch) => (
          <Chart key={batch.name} batch={batch} sorted={sorted} />
        ))}
      </div>
    </Stage>
  );
}
