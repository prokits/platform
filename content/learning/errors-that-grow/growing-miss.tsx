"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { CorridorFloor } from "@/components/robot/teach-recorder/courtyard";
import { ASPECT, Bump, FloorLine, TakeTrail } from "@/components/robot/teach-recorder/picture";
import { useWorker } from "@/components/robot/teach-recorder/store";
import { useOnScreen } from "@/components/robot/use-on-screen";
import { Readout, Readouts, RoverGlyph, Stage, World, useWorld } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { DECISION } from "@/lib/learn/corridor";
import type { Job } from "@/lib/learn/jobs";
import { runChip } from "@/lib/learn/tests";
import type { Pose } from "@/lib/sim";
import { type Growing, LOOP, STRAIGHT_AT, type Moment, watchItGrow, wayOn } from "./moments";

/** The corner of the corridor where the run goes wrong, m. */
const VIEW = { x: [0.24, 1] as [number, number], y: [0.13, 0.7] as [number, number] };
const PADDING = { top: 14, right: 14, bottom: 4, left: 4 };
/** The arrows show this much of the way on, s, beginning just outside the rover. */
const ARROW = { from: 0.4, to: 0.8 };
/** Every so many moments the way the driver would have gone stays drawn beside the line, this long, s. */
const HAIR = { every: 2, long: 0.5 };

/** Worked out once for the page. */
let kept: Growing | null = null;
function* already(found: Growing): Job<Growing> {
  yield;
  return found;
}

const hard = (turn: number): string => Math.abs(turn).toFixed(1);
const way = (turn: number): string => (Math.abs(turn) < 0.05 ? "rad/s" : `rad/s ${turn > 0 ? "left" : "right"}`);
const inCm = (metres: number): string => (metres * 100).toFixed(0);

/** Step 2: the failed run a moment at a time, with the turn the sample driver would ask for in the same place. */
export function GrowingMiss() {
  const [frame, onScreen] = useOnScreen();
  const [run, setRun] = useState<Growing | null>(null);
  const [time, setTime] = useState(STRAIGHT_AT);
  const { start } = useWorker(onScreen);
  useEffect(() => {
    start(kept ? already(kept) : watchItGrow(), (made) => {
      kept = made;
      setRun(made);
    });
  }, [start]);

  const line = useMemo(() => (run ? [...run.moments.flatMap(({ pose }) => [pose.x, pose.y]), run.end.x, run.end.y] : []), [run]);
  const last = run ? run.moments.length : 0;
  const at = Math.round(time / DECISION);
  const over = run !== null && at >= last;
  const moment = run ? run.moments[Math.min(at, last - 1)] : null;
  const pose = over ? run.end : moment?.pose;

  return (
    <div ref={frame} data-growing-miss={run ? "ready" : "working"}>
      <Stage
        title="Coming up to a corner"
        status={!run ? { tone: "accent", text: "Finding the run" } : over ? { tone: "red", text: runChip("touched", run.time) } : null}
        aspect={ASPECT.wide}
        aspectMobile={ASPECT.phone}
        controlColumns={1}
        readouts={
          <>
            <Readouts>
              <Readout label="Network turns" value={moment ? hard(moment.network) : "0.0"} unit={way(moment?.network ?? 0)} tone="accent" />
              <Readout label="Driver would turn" value={moment ? hard(moment.driver) : "0.0"} unit={way(moment?.driver ?? 0)} tone="green" />
            </Readouts>
            {run && moment && (
              <div className="grid grid-cols-2 gap-3 border-t border-line px-3.5 pb-3 pt-2 sm:gap-5 sm:px-5">
                <Growth name="Miss" value={`${moment.miss.toFixed(1)} rad/s`} moments={run.moments} at={at} of={(one) => one.miss / 6} tone="red" />
                <Growth name="Nearest example" value={`${inCm(moment.unlike)} cm off`} moments={run.moments} at={at} of={(one) => one.unlike / 0.8} tone="ink-3" />
              </div>
            )}
          </>
        }
        controls={<Slider label="Time into the run" value={time} onChange={setTime} min={STRAIGHT_AT} max={Math.max(1, last) * DECISION} step={DECISION} disabled={!run} format={(value) => `${Math.min(value, run?.time ?? value).toFixed(2)} s`} />}
        caption="Green lines: the driver's laps, and at each place the way the driver would have gone on. Nearest example: how far off its worst reading is."
      >
        <World
          view={VIEW}
          grid={false}
          scaleBar={false}
          padding={PADDING}
          label={
            moment
              ? `The upper right corner of the corridor, close up. ${over ? "The rover has touched the block." : `${time.toFixed(2)} seconds into the run the network turns ${hard(moment.network)} ${way(moment.network)}, and the driver would turn ${hard(moment.driver)} ${way(moment.driver)}.`}`
              : "The upper right corner of the corridor, close up."
          }
        >
          <CorridorFloor world={LOOP.world} />
          {run && <TakeTrail trail={run.laps.trail} tone="green" opacity={0.28} width={3} />}
          {run && pose && moment && (
            <>
              {run.moments.map((one, i) => i * DECISION >= STRAIGHT_AT && i < at && i % HAIR.every === 0 && <FloorLine key={i} points={wayOn(one.pose, one.driver, HAIR.long)} tone="green" width={2.5} />)}
              <FloorLine points={line} count={over ? last + 1 : at + 1} tone="accent" width={4} />
              <RoverGlyph pose={pose} bumper={over} />
              {over ? (
                <Bump at={run.end} world={LOOP.world} />
              ) : (
                <>
                  <Way pose={pose} turn={moment.driver} tone="green" />
                  <Way pose={pose} turn={moment.network} tone="accent" />
                </>
              )}
            </>
          )}
        </World>
      </Stage>
    </div>
  );
}

/** An arrow from the rover's rim along the way a steady turn would take it. */
function Way({ pose, turn, tone }: { pose: Pose; turn: number; tone: "green" | "accent" }) {
  const w = useWorld();
  const points = wayOn(pose, turn, ARROW.to, ARROW.from);
  const count = points.length / 2;
  const px = Array.from({ length: count }, (_, i) => [w.x(points[2 * i]), w.y(points[2 * i + 1])] as const);
  const [tipX, tipY] = px[count - 1];
  // The head points the way the rover would by then.
  const facing = pose.theta + turn * ARROW.to;
  const [cos, sin] = [Math.cos(facing), -Math.sin(facing)];
  const size = Math.min(13, Math.max(9, w.s(0.022)));
  const corner = (ahead: number, aside: number): string => `${(tipX + ahead * cos - aside * sin).toFixed(1)} ${(tipY + ahead * sin + aside * cos).toFixed(1)}`;
  const d = px.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const head = `M${corner(size, 0)}L${corner(-size * 0.35, size * 0.8)}L${corner(-size * 0.35, -size * 0.8)}Z`;
  return (
    <g strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} fill="none" stroke="var(--mat)" strokeWidth={10} />
      <path d={head} fill="var(--mat)" stroke="var(--mat)" strokeWidth={5} />
      <path d={d} fill="none" stroke={`var(--${tone})`} strokeWidth={5.5} />
      <path d={head} fill={`var(--${tone})`} stroke={`var(--${tone})`} strokeWidth={2} />
    </g>
  );
}

const WIDE = 300;

/** One number against time, drawn as far as the slider has come. */
function Growth({ name, value, moments, at, of, tone }: { name: string; value: ReactNode; moments: readonly Moment[]; at: number; of: (moment: Moment) => number; tone: "red" | "ink-3" }) {
  const from = Math.round(STRAIGHT_AT / DECISION);
  const shown = moments.slice(from, at + 1);
  const x = (i: number): number => (i / (moments.length - 1 - from)) * (WIDE - 8) + 4;
  const y = (share: number): number => 96 - Math.min(1, share) * 90;
  const line = shown.map((one, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(of(one)).toFixed(1)}`).join("");
  return (
    <div>
      <div className="flex flex-col gap-x-2 text-xs font-semibold text-ink-3 sm:flex-row sm:items-baseline sm:justify-between">
        {name}
        <span className="tabular text-sm font-bold text-ink">{value}</span>
      </div>
      <svg viewBox={`0 0 ${WIDE} 100`} preserveAspectRatio="none" className="mt-1 h-16 w-full rounded-sm bg-sunken" aria-hidden>
        {shown.length > 1 && <path d={`${line}L${x(shown.length - 1).toFixed(1)} 100L4 100Z`} fill={`var(--${tone})`} opacity={0.16} />}
        <path d={shown.length > 1 ? line : `${line}h0.1`} fill="none" stroke={`var(--${tone})`} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
