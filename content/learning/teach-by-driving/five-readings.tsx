"use client";

import { useMemo, useState } from "react";
import { CorridorFloor } from "@/components/robot/teach-recorder/courtyard";
import { ASPECT, Beams, FloorLine } from "@/components/robot/teach-recorder/picture";
import { Readout, Readouts, RoverGlyph, Stage, World, useWorld } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { BEAM_ANGLES, BEAM_NAMES, DECISION } from "@/lib/learn/corridor";
import { LOOP, type Moment, inCm, sampleLap } from "./readings";

const { bounds } = LOOP.world;
const VIEW = { x: [bounds.minX, bounds.maxX] as [number, number], y: [bounds.minY, bounds.maxY] as [number, number] };
/** Room for the readings of beams that end on the outer wall. */
const PADDING = { top: 36, right: 40, bottom: 38, left: 40 };
/** The picture opens on the straight before the first corner, s. */
const OPENS_AT = 1;

/** Step 1: the sample driver's first lap, one example at a time: five readings and a turn. */
export function FiveReadings() {
  const [time, setTime] = useState(OPENS_AT);
  const lap = useMemo(() => sampleLap(), []);
  const line = useMemo(() => lap.flatMap(({ pose }) => [pose.x, pose.y]), [lap]);
  const at = Math.min(lap.length - 1, Math.round(time / DECISION));
  const moment = lap[at];
  const turn = Math.abs(moment.turn) < 0.05 ? 0 : moment.turn;

  return (
    <div data-five-readings>
      <Stage
        title="One lap by the sample driver"
        aspect={1.5}
        aspectMobile={ASPECT.phone}
        controlColumns={1}
        readouts={
          <Readouts>
            {BEAM_NAMES.map((name, i) => (
              <Readout key={name} label={name} value={inCm(moment.seen[i])} unit="cm" tone="cyan" />
            ))}
            <Readout label="Turn" value={`${turn < 0 ? "−" : ""}${Math.abs(turn).toFixed(1)}`} unit="rad/s" tone="green" />
          </Readouts>
        }
        controls={<Slider label="Time into the lap" value={time} onChange={setTime} min={0} max={(lap.length - 1) * DECISION} step={DECISION} tone="green" format={(value) => `${value.toFixed(2)} s`} />}
        caption="A beam that finds nothing within 1 m counts as 100 cm. A turn to the left is positive."
      >
        <World
          view={VIEW}
          grid={false}
          scaleBar={false}
          padding={PADDING}
          label={`A corridor round a green courtyard, from above. The rover is ${time.toFixed(1)} seconds into a lap, with five beams from its middle to the walls. ${BEAM_NAMES.map((name, i) => `${name}: ${inCm(moment.seen[i])} cm`).join(". ")}.`}
        >
          <CorridorFloor world={LOOP.world} />
          <FloorLine points={line} count={at + 1} tone="green" />
          <Beams pose={moment.pose} seen={moment.seen} />
          <RoverGlyph pose={moment.pose} />
          <Tags moment={moment} />
        </World>
      </Stage>
    </div>
  );
}

/** Each beam's reading, on a tag just past the beam's end. */
function Tags({ moment: { pose, seen } }: { moment: Moment }) {
  const w = useWorld();
  const past = w.width < 420 ? 15 : 19;
  return (
    <g aria-hidden>
      {BEAM_ANGLES.map((angle, i) => {
        const way = pose.theta + angle;
        const x = w.x(pose.x + seen[i] * Math.cos(way)) + past * Math.cos(way);
        const y = w.y(pose.y + seen[i] * Math.sin(way)) - past * Math.sin(way);
        const text = inCm(seen[i]);
        const wide = text.length * 8 + 11;
        return (
          <g key={i}>
            <rect x={x - wide / 2} y={y - 10} width={wide} height={20} rx={10} fill="var(--mat)" stroke="var(--cyan)" strokeWidth={2} />
            <text x={x} y={y} dy="0.36em" textAnchor="middle" className="tabular fill-ink text-[0.8125rem] font-bold">
              {text}
            </text>
          </g>
        );
      })}
    </g>
  );
}
