"use client";

import { type ReactNode, memo } from "react";
import { RoverGlyph, World, useWorld } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import { type Corridor, BEAM_ANGLES, nearestSpot } from "@/lib/learn/corridor";
import type { RunPath } from "@/lib/learn/jobs";
import type { Stretch } from "@/lib/learn/session";
import type { Pose, World as SimWorld } from "@/lib/sim";
import { CorridorFloor } from "./courtyard";

/**
 * The corridor from above and what is drawn on its floor: where the learner drove (green), where the network drove
 * (blue), where the wheel was taken (orange), and a red burst where a wall was touched.
 */

/** The picture's shape, wide and on a phone. */
export const ASPECT = { wide: 1.62, phone: 1.36 };

export function CorridorPicture({ corridor, world, label, children }: { corridor: Corridor; world?: SimWorld; label: string; children?: ReactNode }) {
  // A varied world is a little bigger or smaller: the frame stays the clean one's, so that the picture does not jump.
  const { bounds } = corridor.world;
  return (
    <World view={{ x: [bounds.minX, bounds.maxX], y: [bounds.minY, bounds.maxY] }} grid={false} scaleBar={false} padding={{ top: 14, right: 12, bottom: 16, left: 12 }} label={label}>
      <CorridorFloor world={world ?? corridor.world} />
      <StartLine corridor={corridor} />
      {children}
    </World>
  );
}

/** Paint on the floor: a little of the walls' colour, in either theme. */
const PRINT = "color-mix(in oklab, var(--wall) 26%, var(--mat))";

/** A line across the corridor where a lap begins and ends, and two chevrons for the way round. */
const StartLine = memo(function StartLine({ corridor }: { corridor: Corridor }) {
  const w = useWorld();
  const { x, y, theta } = corridor.route.start;
  const [cos, sin] = [Math.cos(theta), Math.sin(theta)];
  const at = (ahead: number, left: number): string => `${w.x(x + ahead * cos - left * sin).toFixed(1)} ${w.y(y + ahead * sin + left * cos).toFixed(1)}`;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={`M${at(0, 0.18)}L${at(0, -0.18)}`} stroke={PRINT} strokeWidth={Math.max(3, w.s(0.018))} strokeDasharray={`${w.s(0.028)} ${w.s(0.034)}`} />
      {[0.19, 0.25].map((ahead) => (
        <path key={ahead} d={`M${at(ahead - 0.03, 0.045)}L${at(ahead, 0)}L${at(ahead - 0.03, -0.045)}`} stroke={PRINT} strokeWidth={Math.max(2.5, w.s(0.014))} />
      ))}
    </g>
  );
});

/* -------------------------------------------------------------------------- */
/*  Lines on the floor                                                        */
/* -------------------------------------------------------------------------- */

export type LineTone = "green" | "accent" | "orange";

/** Points in one piece of a line. A finished piece is drawn once and left alone, so a line three laps long costs no more to extend than a short one. */
const PIECE = 48;

const Piece = memo(function Piece({ points, from, to, unit, tone, width }: { points: ArrayLike<number>; from: number; to: number; unit: number; tone: LineTone; width: number }) {
  const w = useWorld();
  let d = "";
  for (let i = from; i < to; i++) d += `${i === from ? "M" : "L"}${w.x(points[2 * i] * unit).toFixed(1)} ${w.y(points[2 * i + 1] * unit).toFixed(1)}`;
  return <path d={d} fill="none" stroke={`var(--${tone})`} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
});

/** A line through x and y in turn. `unit` is what one step of the numbers is worth, m; `count` draws only the first points. */
export function FloorLine({ points, count, unit = 1, tone, width = 3.5, opacity }: { points: ArrayLike<number>; count?: number; unit?: number; tone: LineTone; width?: number; opacity?: number }) {
  const total = Math.min(points.length / 2, count ?? Infinity);
  const pieces: ReactNode[] = [];
  for (let from = 0; from < total - 1; from += PIECE) pieces.push(<Piece key={from} points={points} from={from} to={Math.min(total, from + PIECE + 1)} unit={unit} tone={tone} width={width} />);
  return <g opacity={opacity}>{pieces}</g>;
}

const HAND_TONE: Record<Stretch["by"], LineTone> = { person: "green", network: "accent" };

/** Where the rover has been in a session, each hand in its own colour. */
export function Stretches({ stretches, person = "green" }: { stretches: readonly Stretch[]; person?: LineTone }) {
  return (
    <>
      {stretches.map((stretch, i) => (
        <FloorLine key={i} points={stretch.points} tone={stretch.by === "person" ? person : HAND_TONE[stretch.by]} width={stretch.by === "person" && person === "orange" ? 5 : 3.5} />
      ))}
    </>
  );
}

/** A recording's own trail. */
export const TakeTrail = memo(function TakeTrail({ trail, tone, opacity, width }: { trail: readonly Int16Array[]; tone: LineTone; opacity?: number; width?: number }) {
  return (
    <g opacity={opacity}>
      {trail.map((points, i) => (
        <FloorLine key={i} points={points} unit={0.001} tone={tone} width={width} />
      ))}
    </g>
  );
});

/** Every run of a test at once: faint where it went well, plain where it did not, and a burst where it touched. */
export const AllRuns = memo(function AllRuns({ runs, count, world }: { runs: readonly RunPath[]; count: number; world: SimWorld }) {
  const w = useWorld();
  const line = ({ points }: RunPath): string => {
    let d = "";
    for (let i = 0; i < points.length; i += 2) d += `${i === 0 ? "M" : "L"}${w.x(points[i]).toFixed(1)} ${w.y(points[i + 1]).toFixed(1)}`;
    return d;
  };
  const shown = runs.slice(0, count);
  const failed = shown.filter((run) => run.outcome !== "round");
  return (
    <g fill="none" stroke="var(--accent)" strokeLinecap="round" strokeLinejoin="round">
      {shown.map((run, i) => run.outcome === "round" && <path key={i} d={line(run)} strokeWidth={2} opacity={0.16} />)}
      {failed.map((run, i) => (
        <path key={i} d={line(run)} strokeWidth={2.75} opacity={0.75} />
      ))}
      {failed.map((run, i) => {
        const end = { x: run.points[run.points.length - 2], y: run.points[run.points.length - 1] };
        const at = run.outcome === "touched" ? nearestSpot(world, end) : end;
        return run.outcome === "touched" ? <circle key={i} cx={w.x(at.x)} cy={w.y(at.y)} r={5} fill="var(--red)" stroke="var(--mat)" strokeWidth={1.75} /> : <circle key={i} cx={w.x(at.x)} cy={w.y(at.y)} r={5} fill="var(--orange)" stroke="var(--mat)" strokeWidth={1.75} />;
      })}
    </g>
  );
});

/** A red burst where a rover standing `at` this place touches the nearest wall. */
export function Bump({ at: rover, world }: { at: Vec2; world: SimWorld }) {
  const w = useWorld();
  const at = nearestSpot(world, rover);
  const x = w.x(at.x);
  const y = w.y(at.y);
  let d = "";
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 8.5 : 4.2;
    d += `${i === 0 ? "M" : "L"}${(x + r * Math.sin(a)).toFixed(1)} ${(y - r * Math.cos(a)).toFixed(1)}`;
  }
  return (
    <g strokeLinejoin="round">
      <path d={`${d}Z`} fill="var(--red)" stroke="var(--mat)" strokeWidth={2} />
      <circle cx={x} cy={y} r={2} fill="var(--mat)" />
    </g>
  );
}

/** The five beams the network sees, from the rover to what they found. */
export function Beams({ pose, seen }: { pose: Pose; seen: ArrayLike<number> }) {
  const w = useWorld();
  return (
    <g aria-hidden>
      {BEAM_ANGLES.map((angle, i) => {
        const x = w.x(pose.x + seen[i] * Math.cos(pose.theta + angle));
        const y = w.y(pose.y + seen[i] * Math.sin(pose.theta + angle));
        return (
          <g key={i}>
            <line x1={w.x(pose.x)} y1={w.y(pose.y)} x2={x} y2={y} stroke="var(--cyan)" strokeWidth={1.75} opacity={0.5} />
            <circle cx={x} cy={y} r={3} fill="var(--cyan)" />
          </g>
        );
      })}
    </g>
  );
}

/** The rover between two simulator steps: 60 frames a second do not fall on whole hundredths. */
export function between(before: Pose, now: Pose, share: number): Pose {
  let turned = now.theta - before.theta;
  if (turned > Math.PI) turned -= 2 * Math.PI;
  if (turned < -Math.PI) turned += 2 * Math.PI;
  // Set down somewhere else: there is nothing in between.
  if (Math.hypot(now.x - before.x, now.y - before.y) > 0.05) return now;
  return { x: before.x + (now.x - before.x) * share, y: before.y + (now.y - before.y) * share, theta: before.theta + turned * share };
}

/** The rover. `held` puts an orange ring round it: a person has the wheel. */
export function RoverAt({ pose, touching, held }: { pose: Pose; touching?: boolean; held?: boolean }) {
  const w = useWorld();
  return (
    <>
      {held && <circle cx={w.x(pose.x)} cy={w.y(pose.y)} r={w.s(0.09) + 6} fill="var(--orange-soft)" stroke="var(--orange)" strokeWidth={3} />}
      <RoverGlyph pose={pose} bumper={touching} />
    </>
  );
}

/** Where a wall was touched while recording: the driving went on from a little way back. */
export function TouchDot({ at, world }: { at: Vec2; world: SimWorld }) {
  const w = useWorld();
  const { x, y } = nearestSpot(world, at);
  return <circle cx={w.x(x)} cy={w.y(y)} r={4.5} fill="var(--red)" stroke="var(--mat)" strokeWidth={1.75} />;
}
