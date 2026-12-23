"use client";

import { Check } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Handle, Readout, Readouts, Stage, type StageStatus, World, WorldScene } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { clamp } from "@/lib/math/vec";
import { Curve, Sensors, Underside } from "./line-zoom/art";
import { REGION_NAME, type Region, curve, poseAt, readings, regionOf, sensorSpots, steering, tapeWorld } from "./line-zoom/model";
import { GatePass } from "./motor-bench/gate-pass";

export type LineSensorZoomGate =
  /** The rover has been in each of these parts of the curve. */
  | { type: "visited"; regions: Region[] }
  /** The rover has been moved or turned. */
  | { type: "moved" };

export type LineSensorZoomProps = {
  /** Width of the tape, m. Defaults to 0.04. */
  tapeWidth?: number;
  /** The ends of the sideways slider, m. Defaults to [-0.08, 0.08]: negative is left of the tape. */
  offset?: [number, number];
  /** The ends of the turn slider, degrees. Defaults to [-30, 30]: positive is turned to the left. */
  angle?: [number, number];
  /** Where the rover starts: metres right of the tape's middle, and degrees turned. Defaults to 0.03 and 0. */
  initialOffset?: number;
  initialAngle?: number;
  /** Draw the steering signal against the sideways offset under the picture. Defaults to true. */
  showCurve?: boolean;
  gate?: LineSensorZoomGate;
  title?: string;
  caption?: ReactNode;
};

/** How far past the outer sensors the picture reaches on each side, m. */
const MARGIN = 0.045;
/** The picture runs from a little behind the rover's middle to above the gauges, m. */
const VIEW_Y: [number, number] = [-0.035, 0.165];
const GAUGE_Y = 0.1;
/** The sensor's spot on the floor: its reading blurs over this much either side of an edge, m. */
const SPOT = 0.006;

const side = (mm: number): string => (mm === 0 ? "centred" : `${Math.abs(mm)} mm ${mm > 0 ? "right" : "left"}`);

/**
 * A close-up of the rover's nose over a strip of tape: what each floor sensor reads as the rover sits further
 * to one side, and the steering signal `line[-1] - line[0]` that comes of it. Under the picture, on the same
 * sideways scale, that signal is drawn against the offset: a dead zone in the middle, a slope, a flat stretch, and a
 * cliff beyond which the line is lost and the signal says "centred" again.
 *
 *   <LineSensorZoom gate={{ type: "visited", regions: ["dead", "slope", "flat", "lost"] }} />
 */
export function LineSensorZoom({ tapeWidth = 0.04, offset: offsetRange = [-0.08, 0.08], angle: angleRange = [-30, 30], initialOffset = 0.03, initialAngle = 0, showCurve = true, gate, title = "Floor sensors", caption }: LineSensorZoomProps) {
  const world = useMemo(() => tapeWorld(tapeWidth), [tapeWidth]);
  const [offset, setOffset] = useState(clamp(initialOffset, offsetRange[0], offsetRange[1]));
  const [angle, setAngle] = useState(clamp(initialAngle, angleRange[0], angleRange[1]));
  const [moved, setMoved] = useState(false);
  const [visited, setVisited] = useState<Region[]>([]);

  const pose = poseAt(offset, angle);
  const spots = sensorSpots(pose);
  const line = readings(world, pose);
  const signal = steering(line);
  const region = regionOf(world, pose);
  // Being somewhere is enough to have visited it; the list only ever grows.
  if (!visited.includes(region)) setVisited([...visited, region]);

  const points = useMemo(() => curve(world, angle, offsetRange), [world, angle, offsetRange[0], offsetRange[1]]); // eslint-disable-line react-hooks/exhaustive-deps -- the range's two ends are what matter, not the array.
  const half = Math.max(Math.abs(offsetRange[0]), Math.abs(offsetRange[1])) + MARGIN;

  const wanted = gate?.type === "visited" ? gate.regions : null;
  const done = gate?.type === "visited" ? gate.regions.every((r) => visited.includes(r)) : gate?.type === "moved" ? moved : false;
  const hint = gate?.type === "visited" ? "Take the rover through every part of the curve." : "Move the rover across the tape.";
  // The strip names where on the curve the rover is; the chips below keep the score.
  const status: StageStatus = { tone: "ink", text: REGION_NAME[region] };

  const move = (next: number) => {
    setOffset(clamp(Math.round(next * 1000) / 1000, offsetRange[0], offsetRange[1]));
    setMoved(true);
  };
  const mm = Math.round(offset * 1000);
  const label = `A close-up from above of the rover's nose over a strip of dark tape ${Math.round(tapeWidth * 1000)} millimetres wide. The rover is ${side(mm)}${mm === 0 ? "" : " of the tape's middle"}${
    angle === 0 ? "" : `, turned ${Math.abs(angle)} degrees to the ${angle > 0 ? "left" : "right"}`
  }. Its four floor sensors read ${line.map((v) => v.toFixed(2)).join(", ")} from left to right.`;

  return (
    <Stage
      title={title}
      status={status}
      aspect="auto"
      caption={caption}
      readouts={
        <>
          {gate && <GatePass hint={hint} done={done} />}
          <Readouts>
            <Readout label="Leftmost" value={line[0].toFixed(2)} code="line[0]" tone="cyan" />
            <Readout label="Rightmost" value={line[line.length - 1].toFixed(2)} code="line[-1]" tone="cyan" />
            <Readout label="Steering signal" value={`${signal > 0.004 ? "+" : signal < -0.004 ? "−" : ""}${Math.abs(signal).toFixed(2)}`} code="line[-1] - line[0]" tone="orange" />
          </Readouts>
        </>
      }
      controls={
        <>
          {wanted && (
            <div role="list" className="flex flex-wrap gap-2 sm:col-span-full" aria-label="Parts of the curve to visit">
              {wanted.map((r) => {
                const ok = visited.includes(r);
                return (
                  <span role="listitem" key={r} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold", ok ? "bg-green-soft text-green" : "bg-sunken text-ink-3")}>
                    {ok && <Check aria-hidden className="size-3.5" strokeWidth={3.25} />}
                    {REGION_NAME[r]}
                    <span className="sr-only">{ok ? ", visited" : ", not visited yet"}</span>
                  </span>
                );
              })}
            </div>
          )}
          <Slider label="Sideways" value={mm} onChange={(value) => move(value / 1000)} min={Math.round(offsetRange[0] * 1000)} max={Math.round(offsetRange[1] * 1000)} step={1} tone="accent" origin={0} format={side} />
          <Slider
            label="Turned"
            value={angle}
            onChange={(value) => {
              setAngle(value);
              setMoved(true);
            }}
            min={angleRange[0]}
            max={angleRange[1]}
            step={1}
            tone="accent"
            origin={0}
            format={(value) => (value === 0 ? "straight" : `${Math.abs(value)}° ${value > 0 ? "left" : "right"}`)}
          />
        </>
      }
    >
      <div className="relative w-full" style={{ aspectRatio: `${2 * half} / ${VIEW_Y[1] - VIEW_Y[0]}` }}>
        <World view={{ x: [-half, half], y: VIEW_Y }} grid={false} scaleBar={false} padding={0} label={label}>
          <WorldScene world={world} noBounds grid={0.01} />
          <Underside pose={pose} />
          <Sensors spots={spots} line={line} spot={SPOT} gaugeY={GAUGE_Y} />
          <Handle at={{ x: offset, y: 0.012 }} label="The rover. Drag it across the tape, or use the left and right arrow keys." tone="accent" r={8} step={0.002} hint={!moved} onDrag={(p) => move(p.x)} />
        </World>
      </div>
      {showCurve && (
        <div className="relative h-40 w-full border-t-2 border-line sm:h-44">
          <Curve
            points={points}
            half={half}
            offset={offset}
            signal={signal}
            tapeWidth={tapeWidth}
            label={`The steering signal against how far the rover is to the right of the tape's middle, from ${Math.round(offsetRange[0] * 1000)} to ${Math.round(offsetRange[1] * 1000)} millimetres. Here it is ${signal.toFixed(2)}: ${REGION_NAME[region].toLowerCase()}.`}
          />
        </div>
      )}
    </Stage>
  );
}
