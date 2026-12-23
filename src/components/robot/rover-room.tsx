"use client";

import { type CSSProperties, type ReactNode, useId } from "react";
import { RoverGlyph, type Tone, Trail, type View, World, WorldScene, useWorld } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import { type World as SimWorld, robotToWorld } from "@/lib/sim";
import type { RoverSim } from "./use-rover-sim";

/** The whole room with a little air around it, for <World view>. */
export function roomView(world: SimWorld, margin = 0): View {
  const b = world.bounds;
  return { x: [b.minX - margin, b.maxX + margin], y: [b.minY - margin, b.maxY + margin] };
}

/**
 * What the front distance sensor covers, out to its reading: one ray, or a cone when the sensor has a beam width.
 * It fades with distance, and the far edge is bright where the sound came back from something.
 */
function Beam({ from, angle, length, spread, hit }: { from: Vec2; angle: number; length: number; spread: number; hit: boolean }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const ox = w.x(from.x);
  const oy = w.y(from.y);
  const reach = Math.max(1, w.s(length));
  const at = (a: number): string => `${(ox + reach * Math.cos(a)).toFixed(1)} ${(oy - reach * Math.sin(a)).toFixed(1)}`;
  if (spread <= 0) {
    return (
      <g>
        <line x1={ox} y1={oy} x2={ox + reach * Math.cos(angle)} y2={oy - reach * Math.sin(angle)} stroke="var(--cyan)" strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round" strokeDasharray={hit ? undefined : "2 6"} />
        {hit && (
          <g>
            <circle cx={ox + reach * Math.cos(angle)} cy={oy - reach * Math.sin(angle)} r={6} fill="var(--cyan)" fillOpacity={0.22} />
            <circle cx={ox + reach * Math.cos(angle)} cy={oy - reach * Math.sin(angle)} r={3} fill="var(--cyan)" />
          </g>
        )}
      </g>
    );
  }
  // The reading is the nearest thing anywhere in the cone, so the far edge is drawn at that distance.
  const arc = `M${at(angle + spread)}A${reach} ${reach} 0 0 1 ${at(angle - spread)}`;
  return (
    <g>
      <defs>
        <radialGradient id={`beam-${id}`} gradientUnits="userSpaceOnUse" cx={ox} cy={oy} r={reach}>
          <stop offset="0" stopColor="var(--cyan)" stopOpacity={0.42} />
          <stop offset="1" stopColor="var(--cyan)" stopOpacity={0.1} />
        </radialGradient>
      </defs>
      <path d={`M${ox.toFixed(1)} ${oy.toFixed(1)}L${at(angle + spread)}A${reach} ${reach} 0 0 1 ${at(angle - spread)}Z`} fill={`url(#beam-${id})`} />
      <path d={arc} fill="none" stroke="var(--cyan)" strokeWidth={hit ? 3 : 1.5} strokeOpacity={hit ? 1 : 0.5} strokeLinecap="round" strokeDasharray={hit ? undefined : "2 6"} />
    </g>
  );
}

export type RoverRoomProps = {
  sim: RoverSim;
  /** What the picture shows, for people who cannot see it. */
  label: string;
  /** The region in view, in metres. Defaults to the whole room. */
  view?: View;
  /** Spacing of the dots printed on the floor, in metres, or false for a plain floor. Defaults to 0.1. */
  grid?: number | false;
  /** Draw what the front distance sensor covers, out to its reading. */
  beam?: boolean;
  /**
   * The reading to draw the beam at, m. Defaults to a fresh reading. Pass one you sampled in `onStep` when the
   * sensor is noisy: every reading draws a random number, so reading while drawing would change the run.
   */
  range?: number;
  /** Draw where the rover has been. Defaults to true. */
  trail?: boolean;
  /** Hide the walls, obstacles, tape and goals: the learner sees only the rover. */
  blind?: boolean;
  /**
   * Tick a pad once the rover has been on it. Defaults to true. Turn it off when getting to the pad is not
   * the task, so a rover that wanders across one does not look as if it meant to.
   */
  markReached?: boolean;
  /** Colour of the rover. Defaults to the accent blue. */
  tone?: Tone;
  /** Show where the line sensors sit under the front of the rover. */
  lineSensors?: boolean;
  /** Extra drawing in metres, placed above the floor and below the rover. */
  children?: ReactNode;
  /** Extra drawing in metres, placed above the rover. */
  overlay?: ReactNode;
};

/**
 * The standard picture of a simulated rover in its room. Goes inside a <Stage>.
 *
 *   <Stage onReset={sim.reset}>
 *     <RoverRoom sim={sim} beam label="A rover facing a crate." />
 *   </Stage>
 */
export function RoverRoom({ sim, label, view, grid = 0.1, beam = false, range, trail = true, blind = false, markReached = true, tone = "accent", lineSensors = false, children, overlay }: RoverRoomProps) {
  const { rover, world } = sim;
  const reading = beam ? (range ?? rover.range()) : 0;
  const [ticksLeft, ticksRight] = rover.encoders();
  const perTick = (Math.PI * 2 * rover.params.wheelRadius) / rover.params.ticksPerRev;
  return (
    <World view={view ?? roomView(world)} grid={false} scaleBar={false} label={label}>
      {/* Labels drawn over the floor are cut out of it in the floor's own colour. */}
      <g style={{ "--sunken": "var(--mat)" } as CSSProperties}>
        {/* rover.scene is the room as it stands now: anything on a script has moved to where it has got to. */}
        {!blind && <WorldScene world={rover.scene} reached={markReached ? rover.reached : undefined} grid={grid} />}
        {children}
        {trail && <Trail points={sim.trail} tone="accent" width={3} />}
        {beam && (
          <Beam
            from={robotToWorld(rover.pose, { x: rover.params.bodyRadius, y: 0 })}
            angle={rover.pose.theta}
            length={reading}
            spread={rover.params.rangeBeam ?? 0}
            hit={reading < rover.params.rangeMax - 1e-6}
          />
        )}
        <RoverGlyph
          pose={rover.pose}
          params={rover.params}
          tone={tone}
          bumper={rover.bumper}
          wheelSpeeds={{ left: rover.left, right: rover.right }}
          wheelTravel={{ left: ticksLeft * perTick, right: ticksRight * perTick }}
          lineSensors={lineSensors}
        />
        {overlay}
      </g>
    </World>
  );
}
