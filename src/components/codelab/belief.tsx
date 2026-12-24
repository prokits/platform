"use client";

import { useMemo } from "react";
import { Dot, RoverGlyph, useWorld } from "@/components/stage";
import { GridLayer, RouteLine } from "@/components/robot/grid-search/picture";
import { type DrawnCloud, type LessonMap, type PlacedDot, type Recording, type RoverScene, beliefOf, countUntil, ghostAt, lessonMap, shadeRows } from "@/lib/python";
import type { RoverParams } from "@/lib/sim";

/*
 * What a program draws in the picture (api-requests.md A9 and A12): where it believes it is, places it has marked,
 * clouds of guesses, routes through the room and grids laid over it. Everything plot() puts on the stage is drawn
 * here, each as it stood at the moment on screen.
 */

/**
 * Where the program believes the rover is: a violet ghost rover beside the blue one, for a program that plots
 * `est_x`, `est_y` and `est_theta`, and a violet dot for one that leaves the heading out. The same ghost as the one
 * in `<OdometryView>`: violet is the course's colour for belief.
 */
export function BeliefGhost({ recording, t, params }: { recording: Recording; t: number; params: RoverParams }) {
  const at = ghostAt(beliefOf(recording).estimates, t);
  if (!at) return null;
  return (
    <g data-lab-belief={`${at.x.toFixed(3)} ${at.y.toFixed(3)}${at.theta === null ? "" : ` ${at.theta.toFixed(3)}`}`} aria-hidden>
      {at.theta === null ? <Dot at={at} r={5} tone="violet" /> : <RoverGlyph pose={{ x: at.x, y: at.y, theta: at.theta }} params={params} tone="violet" ghost />}
    </g>
  );
}

/** Dots of one name kept on the stage: older ones go. */
const DOTS_KEPT = 2000;

function Dots({ placed, until }: { placed: PlacedDot[]; until: number }) {
  const w = useWorld();
  // One path for all of them: a stroke with a round end and no length is a dot.
  const d = useMemo(() => {
    let path = "";
    for (let i = Math.max(0, until - DOTS_KEPT); i < until; i++) path += `M${w.x(placed[i].x).toFixed(1)} ${w.y(placed[i].y).toFixed(1)}h0`;
    return path;
  }, [placed, until, w]);
  return <path d={d} fill="none" stroke="var(--cyan)" strokeWidth={Math.max(3, Math.min(4.5, w.s(0.014)))} strokeLinecap="round" />;
}

/** Places the program marked with plot(name, (x, y)): cyan, the colour of what the sensors see. They build up over the run. */
export function PlacedDots({ recording, t }: { recording: Recording; t: number }) {
  if (recording.dots.size === 0) return null;
  return (
    <g aria-hidden>
      {[...recording.dots].map(([name, placed]) => {
        const until = countUntil(placed, t);
        return until === 0 ? null : (
          <g key={name} data-lab-dots={Math.min(until, DOTS_KEPT)}>
            <Dots placed={placed} until={until} />
          </g>
        );
      })}
    </g>
  );
}

/** One small arrowhead: a guess at this pixel, facing this way. The same one as in `<ParticleView>`. */
function head(x: number, y: number, theta: number, size: number): string {
  const c = Math.cos(theta);
  const s = -Math.sin(theta);
  const backX = x - c * size * 0.7;
  const backY = y - s * size * 0.7;
  const wing = size * 0.62;
  return `M${(x + c * size).toFixed(1)} ${(y + s * size).toFixed(1)}L${(backX - s * wing).toFixed(1)} ${(backY + c * wing).toFixed(1)}L${(backX + s * wing).toFixed(1)} ${(backY - c * wing).toFixed(1)}Z`;
}

function Cloud({ cloud, faint }: { cloud: DrawnCloud; faint: boolean }) {
  const w = useWorld();
  const d = useMemo(() => {
    const size = Math.max(3.2, Math.min(5.5, w.s(0.022)));
    const p = cloud.poses;
    let path = "";
    for (let i = 0; i + 2 < p.length; i += 3) if (Number.isFinite(p[i] + p[i + 1] + p[i + 2])) path += head(w.x(p[i]), w.y(p[i + 1]), p[i + 2], size);
    return path;
  }, [cloud, w]);
  return <path d={d} fill="var(--violet)" opacity={faint ? 0.3 : 0.7} />;
}

/**
 * Clouds the program drew with plot(name, [(x, y, theta), ...]): violet, the colour of belief. The latest of each name
 * is the one that stands. Drawn under the rover, and once more over it with `faint`.
 */
export function DrawnClouds({ recording, t, faint = false }: { recording: Recording; t: number; faint?: boolean }) {
  if (recording.clouds.size === 0) return null;
  return (
    <g aria-hidden>
      {[...recording.clouds].map(([name, drawn]) => {
        const n = countUntil(drawn, t);
        return n === 0 ? null : (
          <g key={name} data-lab-cloud={faint ? undefined : drawn[n - 1].poses.length / 3}>
            <Cloud cloud={drawn[n - 1]} faint={faint} />
          </g>
        );
      })}
    </g>
  );
}

function Grid({ map, rows }: { map: LessonMap; rows: string[] }) {
  // Dark where the lesson's map is blocked too, light where only the program's grid is: what growing the walls added.
  const shaded = useMemo(() => ({ rows: shadeRows(map, rows), cols: map.rows[0].length, count: map.rows.length, cell: map.cell, left: map.left, top: map.top }), [map, rows]);
  return <GridLayer map={shaded} shade />;
}

/** Grids the program laid over the room with plot(name, ["..#", ...]). Drawn on the floor, under everything else. */
export function DrawnGrids({ recording, scene, t }: { recording: Recording; scene: RoverScene; t: number }) {
  const map = recording.grids.size > 0 ? lessonMap(scene) : null;
  if (!map) return null;
  return (
    <g aria-hidden>
      {[...recording.grids].map(([name, drawn]) => {
        const n = countUntil(drawn, t);
        const rows = n === 0 ? [] : drawn[n - 1].rows;
        return rows.length === 0 ? null : (
          <g key={name} data-lab-grid={name}>
            <Grid map={map} rows={rows} />
          </g>
        );
      })}
    </g>
  );
}

/** Lines the program drew through the room with plot(name, [(x, y), ...]): yellow, the colour of goals and plans. */
export function DrawnRoutes({ recording, t }: { recording: Recording; t: number }) {
  if (recording.routes.size === 0) return null;
  return (
    <g aria-hidden>
      {[...recording.routes].map(([name, drawn]) => {
        const n = countUntil(drawn, t);
        const points = n === 0 ? [] : drawn[n - 1].points;
        return points.length === 0 ? null : (
          <g key={name} data-lab-route={points.length}>
            {points.length === 1 ? <Dot at={points[0]} r={4} tone="yellow" /> : <RouteLine points={points} />}
          </g>
        );
      })}
    </g>
  );
}
