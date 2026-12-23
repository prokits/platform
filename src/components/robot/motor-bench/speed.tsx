"use client";

import { Check, StepForward } from "lucide-react";
import { useRef, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, World, useConst, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { BENCH_SUPPLY } from "@/lib/sim/bench-motor";
import { usePredictionLock } from "../prediction";
import { useOnScreen } from "../use-on-screen";
import { Board, CommandArc, Flywheel, Gearmotor, Wheel } from "./art";
import { Chart, type ChartBox, ChartText } from "./chart";
import { GatePass } from "./gate-pass";
import { Keyed, Panes } from "./parts";
import { LAG_SHARE, RIG_DT, type RigSample, SpeedRig, type StepRun } from "./rig";
import { useFixedStep } from "./use-fixed-step";

export type SpeedBenchProps = {
  payloadSwitch: boolean;
  /** The command the step button jumps to, 0 to 1. Absent: no button. */
  stepButton?: number;
  /** Hold Continue until the motor has been stepped with the package off and with it on. */
  gate: boolean;
  /** Mark the moment a step reaches 63% of its final speed, with the time it took. */
  lagMarker: boolean;
  /** Seconds of history on the plot. */
  timeWindow: number;
  title: string;
  caption?: string;
};

const VIEW = { x: [-0.127, 0.064] as [number, number], y: [-0.066, 0.066] as [number, number] };
const percent = (fraction: number): number => Math.round(fraction * 100);
/** A rim speed for a readout. Full speed is 0.495 m/s, which a computer stores a hair under: it reads 0.50, not 0.49. */
const speed = (metresPerSecond: number): string => fmt(metresPerSecond + 1e-9, 2);

/** Speed mode: a command goes in, and the wheel's real speed follows late and a little short. */
export function SpeedBench({ payloadSwitch, stepButton, gate, lagMarker, timeWindow, title, caption }: SpeedBenchProps) {
  const rig = useConst(() => new SpeedRig(timeWindow));
  const [awake, setAwake] = useState(false);
  const redraw = useRedraw();
  const [frame, onScreen] = useOnScreen();
  const lock = usePredictionLock();
  const counted = useRef(0);

  useFixedStep(() => {
    rig.step();
    if (rig.finished !== counted.current) {
      counted.current = rig.finished;
      lock.finish();
    }
    if (rig.idle) setAwake(false);
  }, awake && onScreen);

  const wake = () => {
    setAwake(true);
    redraw();
  };
  const reset = () => {
    rig.reset();
    counted.current = 0;
    setAwake(false);
    redraw();
  };

  const stepping = stepButton !== undefined;
  const target = stepButton ?? 0;
  const { off, on } = rig.steps;
  const done = stepping ? off !== null && on !== null : rig.seen.off && rig.seen.on;
  const doneText = stepping ? "Both steps run" : "Run both ways";
  const status: StageStatus | null = rig.stuck ? { tone: "ink", text: "Too weak to turn" } : gate && done ? { tone: "green", text: doneText } : null;
  const label = `A small gearmotor on a test board with the rover's wheel on its shaft${rig.loaded ? " and a heavy disc behind the wheel" : ""}. The command is ${percent(rig.command)}% and the rim of the wheel is moving at ${fmt(rig.rim, 2)} metres per second.`;

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={status}
        aspect={1.9}
        aspectMobile={0.78}
        caption={caption}
        onReset={reset}
        controlColumns={1}
        readouts={
          <Readouts>
            <Readout label={<Keyed colour="orange">Commanded</Keyed>} value={speed(rig.asked)} unit="m/s" />
            <Readout label={<Keyed colour="accent">Actual</Keyed>} value={speed(rig.rim)} unit="m/s" />
            <Readout label="Shaft speed" value={fmt(rig.motor.velocity, 1)} unit="rad/s" />
          </Readouts>
        }
        controls={
          <div className="flex flex-col gap-4">
            {gate && payloadSwitch && <GatePass hint={stepping ? `Step to ${percent(target)}% with the package off, then on.` : "Run the motor with the package off, then on."} done={done} />}
            <Slider
              label="Command"
              value={percent(rig.command)}
              onChange={(value) => {
                rig.setCommand(value / 100);
                wake();
              }}
              min={0}
              max={100}
              step={1}
              tone="orange"
              disabled={lock.locked}
              format={(value) => `${value}% (${fmt((value / 100) * BENCH_SUPPLY, 1)} V)`}
            />
            {(payloadSwitch || stepping) && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                {payloadSwitch && (
                  <Switch
                    label="Package load"
                    checked={rig.loaded}
                    disabled={lock.locked}
                    onChange={(loaded) => {
                      rig.setLoaded(loaded);
                      wake();
                    }}
                  />
                )}
                {stepping && (
                  <Button
                    variant="primary"
                    disabled={lock.locked}
                    data-enter-passthrough
                    className="w-full sm:ml-auto sm:w-auto"
                    onClick={() => {
                      lock.begin();
                      rig.stepTo(target);
                      wake();
                    }}
                  >
                    {lock.locked ? (
                      lock.reason
                    ) : (
                      <>
                        <StepForward aria-hidden className="size-4" strokeWidth={2.5} /> Step to {percent(target)}%
                      </>
                    )}
                  </Button>
                )}
              </div>
            )}
            {stepping && payloadSwitch && <StepResults off={off} on={on} lag={lagMarker} />}
          </div>
        }
      >
        <Panes
          scene={
            <World view={VIEW} grid={false} scaleBar={false} padding={18} label={label}>
              <Board />
              <Gearmotor drive={rig.command} />
              <Flywheel angle={rig.motor.position} on={rig.loaded} />
              <Wheel angle={rig.motor.position} />
              <CommandArc fraction={rig.command} />
            </World>
          }
          chart={<Scope rig={rig} window={timeWindow} lagMarker={lagMarker} />}
        />
      </Stage>
    </div>
  );
}

const path = (points: RigSample[], box: ChartBox, stepped: boolean): string => {
  let d = "";
  for (const p of points) {
    const x = box.x(p.t).toFixed(1);
    const y = box.y(p.y).toFixed(1);
    // A command holds its value until the next one, so it is drawn as a staircase: up first, then along.
    d += d === "" ? `M${x} ${y}` : stepped ? `V${y}H${x}` : `L${x} ${y}`;
  }
  return d;
};

/** Commanded and actual rim speed against time, scrolling. */
function Scope({ rig, window, lagMarker }: { rig: SpeedRig; window: number; lagMarker: boolean }) {
  const end = Math.max(rig.time, window);
  const run = rig.run;
  const ghost = run && rig.ghost ? rig.ghost : null;
  const keys = [
    { label: "Commanded", colour: "var(--orange)", dashed: true },
    { label: "Actual", colour: "var(--accent)" },
    ...(ghost ? [{ label: "Last step", colour: "var(--accent)", faint: true }] : []),
  ];
  return (
    <Chart
      x={[end - window, end]}
      y={[0, 0.55]}
      xStep={window <= 1.5 ? 0.2 : window <= 4 ? 0.5 : 1}
      yStep={0.1}
      xLabel="Time (s)"
      yLabel="Rim speed (m/s)"
      keys={keys}
      label={`Commanded and actual rim speed over the last ${window} seconds. Commanded ${fmt(rig.asked, 2)}, actual ${fmt(rig.rim, 2)} metres per second.`}
    >
      {(box) => {
        const mark = lagMarker && run && run.lag !== null ? { x: box.x(run.t0 + run.lag), y: box.y(LAG_SHARE * run.final), lag: run.lag } : null;
        return (
          <g clipPath={box.clip} fill="none" strokeLinejoin="round" strokeLinecap="round">
            {ghost && run && (
              <path d={path(ghost.trace.map((y, k) => ({ t: run.t0 + k * RIG_DT, y })), box, false)} stroke="var(--accent)" strokeWidth={2.5} opacity={0.3} />
            )}
            <path d={path(rig.commanded, box, true)} stroke="var(--orange)" strokeWidth={2.25} strokeDasharray="5 5" strokeLinecap="butt" />
            <path d={path(rig.actual, box, false)} stroke="var(--accent)" strokeWidth={2.75} />
            {mark && (
              <g>
                <line x1={mark.x} y1={mark.y} x2={mark.x} y2={box.bottom} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="3 4" />
                <circle cx={mark.x} cy={mark.y} r={5} fill="var(--accent)" stroke="var(--sunken)" strokeWidth={2.5} />
                <ChartText x={mark.x + 11} y={mark.y + 12}>
                  63% in {fmt(mark.lag, 2)} s
                </ChartText>
              </g>
            )}
          </g>
        );
      }}
    </Chart>
  );
}

/** What each step came to, side by side, so the two can be compared after the plot has scrolled on. */
function StepResults({ off, on, lag }: { off: StepRun | null; on: StepRun | null; lag: boolean }) {
  const rows: [string, StepRun | null][] = [
    ["Package off", off],
    ["Package on", on],
  ];
  return (
    <div role="list" className="grid overflow-hidden rounded-lg border-2 border-line sm:grid-cols-2">
      {rows.map(([name, run], i) => (
        <div role="listitem" key={name} className={cn("flex flex-col gap-0.5 px-3.5 py-2.5", i > 0 && "border-t border-line sm:border-l sm:border-t-0")}>
          <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
            {run && <Check aria-hidden className="size-3.5 text-green" strokeWidth={3} />}
            {name}
          </span>
          {run && run.settled !== null ? (
            <span className="rise-enter tabular text-sm font-bold text-ink">
              {run.final > 0 ? `Levelled off at ${speed(run.settled)} m/s` : "Did not turn"}
              {lag && run.lag !== null && <span className="font-semibold text-ink-2">, lag {fmt(run.lag, 2)} s</span>}
            </span>
          ) : (
            <span className="text-sm font-semibold text-ink-3">Not stepped yet</span>
          )}
        </div>
      ))}
    </div>
  );
}
