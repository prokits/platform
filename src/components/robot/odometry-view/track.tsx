"use client";

import { Check, Pause, Play, RotateCcw } from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";
import { Readout, Readouts, RoverGlyph, Stage, type StageStatus, World, WorldScene, useFrame, useRedraw, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { type RoverNoise, type Track, stationLoop, trackPoint } from "@/lib/sim";
import { GatePass } from "../motor-bench/gate-pass";
import { roomView } from "../rover-room";
import { useOnScreen } from "../use-on-screen";
import { num } from "./art";
import { type DriftSample, LoopCount, LoopPlayback } from "./model";

export type TrackModeProps = {
  rover: { seed: number; noise: RoverNoise };
  laps: number;
  resets: boolean;
  gate: "tried-both" | "ran" | null;
  title: string;
  caption?: ReactNode;
};

/** Readouts sit two to a row on a phone, so four of them make a tidy block. */
const PAIR = "max-sm:min-w-[45%]";

const TRACK: Track = stationLoop();
const DT = 0.01;

type Speed = "1" | "10" | "50";
const SPEEDS: { value: Speed; label: string }[] = [
  { value: "1", label: "1×" },
  { value: "10", label: "10×" },
  { value: "50", label: "50×" },
];

function playback(rover: TrackModeProps["rover"], resets: boolean): LoopPlayback {
  return new LoopPlayback(new LoopCount(TRACK, { noise: rover.noise, seed: rover.seed, resets, dt: DT }), DT);
}

/** "63 cm behind", "0.4 cm ahead": how far the count is from the truth. */
function offBy(error: number): string {
  const size = Math.abs(error) * 100;
  const text = `${num(size, size < 9.95 ? 1 : 0)} cm`;
  return size < 0.05 ? text : `${text} ${error < 0 ? "behind" : "ahead"}`;
}

/**
 * A distance count round a taped loop. The rover follows the tape and counts its wheel turns; a violet ghost on
 * the tape shows where the count says it is. With the switch on, each stripe it crosses sets the count right.
 */
export function TrackMode({ rover, laps, resets, gate, title, caption }: TrackModeProps) {
  const [frame, onScreen] = useOnScreen();
  const redraw = useRedraw();
  const [live, setLive] = useState(() => playback(rover, resets));
  const [running, setRunning] = useState(false);
  const [useStripes, setUseStripes] = useState(resets);
  const [speed, setSpeed] = useState<Speed>("10");
  /** Full laps finished before the last "Run again" or reset, without resets and with them. Starting over does not undo them. */
  const [before, setBefore] = useState<readonly [boolean, boolean]>([false, false]);
  const { loop, samples } = live;
  const done = loop.lap >= laps;

  useFrame((dt) => {
    if (live.advance(dt * Number(speed), laps)) setRunning(false);
    redraw();
  }, running && onScreen && !done);

  const lapLength = loop.lapLength;
  const tried = [before[0] || loop.longest[0] >= lapLength, before[1] || loop.longest[1] >= lapLength] as const;

  const restart = (go: boolean) => {
    setBefore(tried);
    setLive(playback(rover, useStripes));
    setRunning(go);
  };
  const flip = (on: boolean) => {
    setUseStripes(on);
    loop.setResets(on);
  };

  const passed = gate === "tried-both" ? tried[0] && tried[1] : gate === "ran" ? done : false;
  const status: StageStatus | null = done ? { tone: "green", text: `${laps} laps done` } : null;
  const counted = loop.countedPose();
  const stripe = useStripes && loop.lastReset && TRACK.stripes ? trackPoint(TRACK, TRACK.stripes[loop.lastReset.stripe % TRACK.stripes.length]) : null;
  const label = `A rover following a loop of tape with four stripes across it, seen from above. It is on lap ${Math.min(laps, loop.lap + 1)} of ${laps}. Its count says ${num(loop.count)} m; it has truly gone ${num(loop.truth)} m, so the count is ${offBy(loop.error)}. A violet outline on the tape marks where the count puts it.`;

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={status}
        aspect="auto"
        onReset={loop.time > 0 ? () => restart(false) : undefined}
        caption={caption}
        readouts={
          <>
            {gate && <GatePass hint={gate === "tried-both" ? "Drive a full lap with the switch each way." : `Let it finish its ${laps} laps.`} done={passed} />}
            <Readouts>
              <Readout className={PAIR} label="Lap" value={`${Math.min(laps, loop.lap + 1)} of ${laps}`} />
              <Readout className={PAIR} label="Off by" value={offBy(loop.error)} />
              <Readout className={PAIR} label="Count says" value={num(loop.count)} unit="m" tone="violet" />
              <Readout className={PAIR} label="Truly" value={num(loop.truth)} unit="m" tone="accent" />
            </Readouts>
          </>
        }
        controls={
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 sm:col-span-full">
              <Button variant="primary" onClick={() => (done ? restart(true) : setRunning(!running))} data-odometry-run>
                {done ? <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> : running ? <Pause aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4" strokeWidth={2.5} />}
                {done ? "Run again" : running ? "Pause" : loop.time > 0 ? "Carry on" : "Run"}
              </Button>
              <Segmented value={speed} onChange={setSpeed} options={SPEEDS} size="sm" aria-label="Playing speed" />
              <Switch checked={useStripes} onChange={flip} label="Reset at the stripes" />
            </div>
            {gate === "tried-both" && (
              <div role="list" className="flex flex-wrap gap-2 sm:col-span-full" aria-label="A full lap each way">
                {["A lap without resets", "A lap with resets"].map((name, i) => (
                  <span role="listitem" key={name} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold", tried[i] ? "bg-green-soft text-green" : "bg-sunken text-ink-3")}>
                    {tried[i] && <Check aria-hidden className="size-3.5" strokeWidth={3.25} />}
                    {name}
                    <span className="sr-only">{tried[i] ? ", done" : ", not done yet"}</span>
                  </span>
                ))}
              </div>
            )}
          </>
        }
      >
        <div className="relative w-full" style={{ aspectRatio: "2.0 / 1.4" }} data-odometry="track">
          <World view={roomView(TRACK.world)} grid={false} scaleBar={false} label={label}>
            <g style={{ "--sunken": "var(--mat)" } as CSSProperties}>
              <WorldScene world={TRACK.world} grid={0.1} />
              {stripe && <StripeMark at={stripe} />}
              <RoverGlyph pose={loop.rover.pose} lineSensors />
              <RoverGlyph pose={counted} tone="violet" ghost />
            </g>
          </World>
        </div>
        <DriftChart samples={samples} laps={laps} now={live.now} />
      </Stage>
    </div>
  );
}

/** The stripe that last set the count right. */
function StripeMark({ at }: { at: { x: number; y: number } }) {
  const w = useWorld();
  return <circle cx={w.x(at.x)} cy={w.y(at.y)} r={Math.max(9, w.s(0.05))} fill="var(--green)" fillOpacity={0.18} stroke="var(--green)" strokeWidth={2.5} />;
}

const CEILINGS = [5, 10, 20, 50, 100, 200];

/** How far the count has fallen behind the truth, lap by lap. */
function DriftChart({ samples, laps, now }: { samples: DriftSample[]; laps: number; now: DriftSample }) {
  const all = [...samples, now];
  const worst = all.reduce((most, s) => Math.max(most, Math.abs(s.behind) * 100), 0);
  const top = CEILINGS.find((c) => c >= worst * 1.05) ?? CEILINGS[CEILINGS.length - 1];
  // The picture's own units: laps across, centimetres up, with the count ahead of the truth drawn below the zero line.
  const low = -top * 0.12;
  const x = (s: DriftSample) => (Math.min(laps, s.laps) / laps) * 100;
  const y = (s: DriftSample) => 100 - ((Math.max(low, Math.min(top, s.behind * 100)) - low) / (top - low)) * 100;
  const d = all.map((s, i) => `${i === 0 ? "M" : "L"}${x(s).toFixed(2)} ${y(s).toFixed(2)}`).join("");
  const zero = 100 - ((0 - low) / (top - low)) * 100;
  const ticks = [0, laps / 4, laps / 2, (3 * laps) / 4, laps].filter((v) => Number.isInteger(v));
  return (
    <div className="border-t-2 border-line bg-surface px-3.5 pb-2 pt-2.5 sm:px-4" data-odometry-chart>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-xs font-semibold text-ink-3">Count behind the truth</span>
        <span className="tabular text-xs font-semibold text-ink-3">{top} cm</span>
      </div>
      <div className="relative h-20 w-full sm:h-24">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" role="img" aria-label={`A chart of how far the count is behind the truth over ${laps} laps. Now: ${num(now.behind * 100, 1)} centimetres.`}>
          <line x1={0} x2={100} y1={0} y2={0} stroke="var(--line)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          <line x1={0} x2={100} y1={zero} y2={zero} stroke="var(--line-strong)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          <path d={d} fill="none" stroke="var(--violet)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet" style={{ left: `${x(now)}%`, top: `${y(now)}%` }} />
      </div>
      <div className="relative mt-1 h-4" aria-hidden>
        {ticks.map((v) => (
          <span key={v} className={cn("tabular absolute whitespace-nowrap text-2xs font-semibold text-ink-3", v === 0 ? "" : v === laps ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: `${(v / laps) * 100}%` }}>
            {v === 0 ? "start" : `lap ${v}`}
          </span>
        ))}
      </div>
    </div>
  );
}
