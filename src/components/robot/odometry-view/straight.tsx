"use client";

import { Play, RotateCcw } from "lucide-react";
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";
import { Label, Line, Readout, Readouts, RoverGlyph, Stage, type StageStatus, World, WorldScene, useFrame, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { DEFAULT_ROVER } from "@/lib/sim";
import { GatePass } from "../motor-bench/gate-pass";
import { usePrediction } from "../prediction";
import { useOnScreen } from "../use-on-screen";
import { FLOOR, Rulers, degrees, num } from "./art";
import { type StraightRun, straightAt, straightRun } from "./model";

export type StraightModeProps = {
  distance: number;
  wheelBias: number;
  gated: boolean;
  title: string;
  caption?: ReactNode;
};

const HIDDEN = "?";
/** Readouts sit two to a row on a phone, so four of them make a tidy block. */
const PAIR = "max-sm:min-w-[45%]";
/** Half the width the close-up asks for, m, at the least. */
const CLOSE = 0.4;

/** Further apart than this, m, the rover and a ghost no longer overlap, and a line can be drawn between them. */
const APART = 0.21;

const cm = (metres: number): string => `${num(metres * 100, 1)} cm`;

/**
 * A straight drive on tyres that do not match. The rover curves while its counts say straight, and two ghosts pull
 * the error apart: one that knows the true heading and trusts the counted distance, one that knows the true
 * distance and trusts the counted heading.
 */
export function StraightMode({ distance, wheelBias, gated, title, caption }: StraightModeProps) {
  const prediction = usePrediction();
  const [frame, onScreen] = useOnScreen();
  const run = useMemo(() => straightRun(distance, wheelBias), [distance, wheelBias]);
  const [t, setT] = useState(0);
  const [going, setGoing] = useState(false);
  const [ran, setRan] = useState(false);
  // Inside a PredictPanel the panel starts each run; every new run begins from the start line.
  const [seenRun, setSeenRun] = useState(prediction.run);
  if (prediction.managed && prediction.run !== seenRun) {
    setSeenRun(prediction.run);
    setT(0);
  }

  const asking = prediction.managed && prediction.phase === "predict";
  const finished = t >= run.duration;
  const playing = prediction.managed ? prediction.phase === "running" && !finished : going;

  useFrame((dt) => {
    const next = Math.min(run.duration, t + dt);
    setT(next);
    if (next >= run.duration) {
      setGoing(false);
      setRan(true);
      prediction.finish();
    }
  }, playing && onScreen);

  const start = () => {
    setT(0);
    setGoing(true);
  };

  const now = straightAt(run, t);
  const distanceGap = Math.hypot(now.rover.x - now.distanceGhost.x, now.rover.y - now.distanceGhost.y);
  const headingGap = Math.hypot(now.rover.x - now.headingGhost.x, now.rover.y - now.headingGhost.y);
  const status: StageStatus | null = finished ? { tone: "ink", text: `${num(distance, 0, 1)} m driven` } : null;
  const percent = num(Math.abs(wheelBias) * 100, 1, 2);
  const label = `A rover seen from above, close up, driving on equal wheel commands with its ${wheelBias >= 0 ? "right" : "left"} tyre ${percent}% larger. ${
    asking ? "It has not set off yet." : `Its counts say ${num(now.counted)} m. A ghost with only the distance error is ${cm(distanceGap)} from it; a ghost with only the heading error is ${cm(headingGap)} from it.`
  }`;

  // The close-up keeps the rover and the heading ghost both in view, however far apart they get, with room
  // above and below for their names, and more below, where the ruler's numbers are.
  const midX = (now.rover.x + now.headingGhost.x) / 2;
  const low = Math.min(now.rover.y, now.headingGhost.y) - 0.33;
  const high = Math.max(now.rover.y, now.headingGhost.y) + 0.25;
  const halfX = Math.max(CLOSE, (high - low) * 0.7);

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={status}
        aspect="auto"
        caption={caption}
        readouts={
          <>
            {gated && <GatePass hint="Run the drive to continue." done={ran} />}
            <Readouts>
              <Readout className={PAIR} label="Counts say" value={num(now.counted)} unit="m" />
              <Readout className={PAIR} label="Rover has turned" value={asking ? HIDDEN : degrees(now.rover.theta)} tone="accent" />
              <Readout className={PAIR} label="Distance error only" value={asking ? HIDDEN : `${cm(distanceGap)} off`} tone="violet" />
              <Readout className={PAIR} label="Heading error only" value={asking ? HIDDEN : `${cm(headingGap)} off`} tone="violet" />
            </Readouts>
          </>
        }
        controls={
          prediction.managed ? undefined : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-full">
              <Button variant="primary" onClick={start} disabled={going} data-odometry-run>
                {ran && !going ? <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4" strokeWidth={2.5} />}
                {ran && !going ? "Drive again" : `Drive ${num(distance, 0, 1)} m`}
              </Button>
            </div>
          )
        }
      >
        <div className="relative aspect-[1.5] w-full sm:aspect-[2.3]" data-odometry="straight">
          <World view={{ x: [midX - halfX, midX + halfX], y: [low, high] }} grid={false} scaleBar={false} padding={0} label={label}>
            <g style={{ "--sunken": "var(--mat)" } as CSSProperties}>
              <WorldScene world={FLOOR} noBounds grid={0.1} />
              <Rulers />
              <Paths run={run} t={t} />
              {!asking && headingGap > APART && <Line a={now.rover} b={now.headingGhost} tone="red" width={3} />}
              <RoverGlyph pose={now.rover} wheelTravel={{ left: now.counted, right: now.counted }} />
              <RoverGlyph pose={now.headingGhost} tone="violet" ghost />
              <RoverGlyph pose={now.distanceGhost} tone="violet" ghost />
              <GhostNames rover={now.rover} heading={now.headingGhost} gap={asking ? null : headingGap} />
            </g>
          </World>
        </div>
        <div className="relative h-16 w-full border-t-2 border-line sm:h-20" data-odometry-map>
          <World view={{ x: [-0.14, distance + 0.2], y: [Math.min(0, run.samples[run.samples.length - 1].rover.y) - 0.1, Math.max(0, run.samples[run.samples.length - 1].rover.y) + 0.1] }} grid={false} scaleBar={false} padding={10} label={`The whole drive from above: ${num(distance, 0, 1)} m along, the rover's true path curving away from the straight line its counts describe.`}>
            <g style={{ "--sunken": "var(--stage)" } as CSSProperties}>
              <Map run={run} t={t} distance={distance} />
            </g>
          </World>
        </div>
      </Stage>
    </div>
  );
}

/** The straight line the counts describe, and the path the rover truly took, up to now. */
function Paths({ run, t }: { run: StraightRun; t: number }) {
  const w = useWorld();
  const now = straightAt(run, t);
  const past = run.samples.filter((s) => s.t <= t);
  const d = [...past, now].map((s, i) => `${i === 0 ? "M" : "L"}${w.x(s.rover.x).toFixed(1)} ${w.y(s.rover.y).toFixed(1)}`).join("");
  return (
    <g>
      <line x1={w.x(0)} y1={w.y(0)} x2={w.x(now.headingGhost.x)} y2={w.y(0)} stroke="var(--violet)" strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" />
      <path d={d} fill="none" stroke="var(--accent)" strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** Which ghost is which, written beside them: the heading ghost on the side away from the rover, the distance ghost on the other. */
function GhostNames({ rover, heading, gap }: { rover: { x: number; y: number }; heading: { x: number; y: number }; gap: number | null }) {
  const w = useWorld();
  const r = w.s(DEFAULT_ROVER.bodyRadius);
  const side = rover.y >= heading.y ? 1 : -1;
  return (
    <g>
      <Label at={heading} dy={side * (r + 13)} tone="violet" size="sm" bold>
        heading error only
      </Label>
      <Label at={rover} dy={-side * (r + 13)} tone="violet" size="sm" bold>
        distance error only
      </Label>
      {/* the gap between them: beside the line once they have parted, and beside the pair while they still overlap */}
      {gap !== null && gap > APART && (
        <Label at={{ x: (rover.x + heading.x) / 2, y: (rover.y + heading.y) / 2 }} dx={-10} anchor="end" tone="red" size="sm" bold>
          {cm(gap)}
        </Label>
      )}
      {gap !== null && gap > 0.02 && gap <= APART && (
        <Label at={{ x: Math.max(rover.x, heading.x) + DEFAULT_ROVER.bodyRadius, y: (rover.y + heading.y) / 2 }} dx={12} anchor="start" tone="red" size="sm" bold>
          {cm(gap)} apart
        </Label>
      )}
    </g>
  );
}

/** The whole drive, small: a ruler of metres, the counted line, the true path, and a dot for the rover and for the heading ghost. */
function Map({ run, t, distance }: { run: StraightRun; t: number; distance: number }) {
  const w = useWorld();
  const now = straightAt(run, t);
  const past = run.samples.filter((s) => s.t <= t);
  const d = [...past, now].map((s, i) => `${i === 0 ? "M" : "L"}${w.x(s.rover.x).toFixed(1)} ${w.y(s.rover.y).toFixed(1)}`).join("");
  const metres: number[] = [];
  for (let m = 0; m <= distance + 1e-9; m += distance > 2.5 ? 1 : 0.5) metres.push(m);
  const below = run.samples[run.samples.length - 1].rover.y >= 0;
  const textY = below ? w.y(0) + 15 : w.y(0) - 9;
  return (
    <g>
      <line x1={w.x(0)} y1={w.y(0)} x2={w.x(distance)} y2={w.y(0)} stroke="var(--ink-3)" strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" />
      {metres.map((m) => (
        <g key={m}>
          <line x1={w.x(m)} x2={w.x(m)} y1={w.y(0) - 4} y2={w.y(0) + 4} stroke="var(--ink-3)" strokeOpacity={0.6} strokeWidth={1.5} />
          <text x={w.x(m)} y={textY} textAnchor="middle" className="tabular text-2xs font-semibold" fill="var(--ink-3)">
            {m === 0 ? "0" : `${num(m, 0, 1)} m`}
          </text>
        </g>
      ))}
      <line x1={w.x(0)} y1={w.y(0)} x2={w.x(now.headingGhost.x)} y2={w.y(0)} stroke="var(--violet)" strokeWidth={3} strokeLinecap="round" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={w.x(now.headingGhost.x)} cy={w.y(0)} r={5} fill="var(--stage)" stroke="var(--violet)" strokeWidth={2.5} />
      <circle cx={w.x(now.rover.x)} cy={w.y(now.rover.y)} r={5.5} fill="var(--accent)" stroke="var(--accent-edge)" strokeWidth={1.5} />
    </g>
  );
}
