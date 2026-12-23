"use client";

import type { ReactNode } from "react";
import { Path, Ray, RoverGlyph, type Tone, Trail, type View, World, WorldScene } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import { type World as SimWorld, robotToWorld } from "@/lib/sim";
import type { RoverSim } from "./use-rover-sim";

/** The whole room with a little air around it, for <World view>. */
export function roomView(world: SimWorld, margin = 0): View {
  const b = world.bounds;
  return { x: [b.minX - margin, b.maxX + margin], y: [b.minY - margin, b.maxY + margin] };
}

/** What the front distance sensor covers: one ray, or a cone when the sensor has a beam width. */
function Beam({ from, angle, length, spread, hit }: { from: Vec2; angle: number; length: number; spread: number; hit: boolean }) {
  if (spread <= 0) return <Ray from={from} angle={angle} length={length} hit={hit} />;
  const points: Vec2[] = [from];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = angle - spread + (2 * spread * i) / steps;
    points.push({ x: from.x + length * Math.cos(a), y: from.y + length * Math.sin(a) });
  }
  // The reading is the nearest thing anywhere in the cone, so the far edge is drawn at that distance.
  return (
    <g>
      <Path points={points} closed tone="cyan" width={1} opacity={0.55} fill="cyan" fillOpacity={0.16} />
      <Path points={points.slice(1)} tone="cyan" width={hit ? 2.5 : 1.5} dashed={!hit} />
    </g>
  );
}

export type RoverRoomProps = {
  sim: RoverSim;
  /** What the picture shows, for people who cannot see it. */
  label: string;
  /** The region in view, in metres. Defaults to the whole room. */
  view?: View;
  /** Grid spacing in metres, or false for a plain floor. Defaults to 0.1. */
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
export function RoverRoom({ sim, label, view, grid = 0.1, beam = false, range, trail = true, blind = false, tone = "accent", lineSensors = false, children, overlay }: RoverRoomProps) {
  const { rover, world } = sim;
  const reading = beam ? (range ?? rover.range()) : 0;
  return (
    <World view={view ?? roomView(world)} grid={grid} scaleBar={false} label={label}>
      {/* rover.scene is the room as it stands now: anything on a script has moved to where it has got to. */}
      {!blind && <WorldScene world={rover.scene} reached={rover.reached} />}
      {children}
      {trail && <Trail points={sim.trail} />}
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
        lineSensors={lineSensors}
      />
      {overlay}
    </World>
  );
}
