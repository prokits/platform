"use client";

import { useRef, useState } from "react";
import { Plot, Readout, Readouts, Stage, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { fmt } from "@/lib/math/vec";
import { LoadTrace, minutes, samplesPerMinute, windowMinutes } from "./load";

const tones = ["blue", "orange", "violet"] as const;

// Inside Stage so the clock pauses when the plot goes off screen.
function Clock({ advance }: { advance: () => void }) {
  const elapsed = useRef(0);
  useFrame((dt) => {
    elapsed.current += dt * samplesPerMinute;
    if (elapsed.current < 1) return;
    elapsed.current -= 1;
    advance();
  });
  return null;
}

export function LoadGraph() {
  const [trace, setTrace] = useState(() => new LoadTrace());
  const [ready, setReady] = useState(0);
  const [waiting, setWaiting] = useState(2);
  const [end, setEnd] = useState(0);
  const reduced = useReducedMotion();
  const redraw = useRedraw();
  const running = trace.ticks < end;
  const count = ready + waiting;
  const { history, last } = trace;
  const peak = Math.max(2, ...history.map((p) => Math.max(p.count, ...p.values)));

  function run(duration: number) {
    const ticks = duration * samplesPerMinute;
    if (reduced) {
      trace.advance(ticks, count);
      redraw();
    } else {
      setEnd(trace.ticks + ticks);
    }
  }

  function reset() {
    setEnd(0);
    setReady(0);
    setWaiting(2);
    setTrace(new LoadTrace());
  }

  return (
    <Stage
      title="Load average model"
      backdrop="plain"
      aspect={2}
      aspectMobile={1.55}
      onReset={reset}
      readouts={
        <div aria-live="polite" aria-atomic aria-busy={running}>
          <Readouts>
            {minutes.map((m, i) => (
              <Readout key={m} label={`${m} min`} tone={tones[i]} value={fmt(last.values[i])} />
            ))}
          </Readouts>
        </div>
      }
      controlColumns={1}
      controls={
        <>
          <Slider label="Running or ready (R)" min={0} max={3} step={1} value={ready} onChange={setReady} />
          <Slider label="Uninterruptible wait (D)" min={0} max={3} step={1} value={waiting} onChange={setWaiting} />
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="primary" disabled={running} onClick={() => run(1)}>Run 1 min</Button>
            <Button size="sm" disabled={running} onClick={() => run(5)}>Run 5 min</Button>
            <span className="tabular text-sm font-bold text-ink-2">R + D = {count}</span>
          </div>
        </>
      }
      caption="The dashed line shows the task count. Each sample represents five seconds."
    >
      {running && <Clock advance={() => { trace.advance(1, count); redraw(); }} />}
      <Plot
        label={`Load after ${fmt(last.t)} minutes. The last sample counted ${last.count} tasks.`}
        x={{ window: Math.min(windowMinutes, Math.max(4, Math.ceil(last.t))) }}
        y={[0, Math.ceil(peak) + 0.2]}
        xLabel="Minutes"
        yLabel="Tasks"
        series={[
          { id: "count", tone: "ink", dashed: true, stepped: true, width: 1.5, points: history.map(({ t, count }) => ({ t, y: count })) },
          ...minutes.map((m, i) => ({
            id: String(m), tone: tones[i], width: 2.5,
            points: history.map(({ t, values }) => ({ t, y: values[i] })),
          })),
        ]}
      />
    </Stage>
  );
}
