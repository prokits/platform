"use client";

import { type ReactNode, memo, useMemo } from "react";
import { World, WorldScene, useWorld } from "@/components/stage";
import { type RoverScene, type SearchRound, roverView } from "@/lib/python";
import { StartLine } from "../viewports";

/** A run's way as the picture needs it: how far along it the rover was at each point, m. */
function measured(way: Float32Array): Float32Array {
  const along = new Float32Array(way.length / 2);
  for (let i = 1; i < along.length; i++) along[i] = along[i - 1] + Math.hypot(way[2 * i] - way[2 * i - 2], way[2 * i + 1] - way[2 * i - 1]);
  return along;
}

/** Where on its way a rover is, `share` of the run's whole time in. The points are 0.2 s apart, so a run that ended early has fewer. */
function placeAt(way: Float32Array, along: Float32Array, seconds: number): { x: number; y: number; gone: number; faces: number } {
  const last = along.length - 1;
  if (last < 1) return { x: way[0], y: way[1], gone: 0, faces: 0 };
  const at = Math.min(last, seconds / 0.2);
  const i = Math.min(last - 1, Math.floor(at));
  const f = at - i;
  const dx = way[2 * i + 2] - way[2 * i];
  const dy = way[2 * i + 3] - way[2 * i + 1];
  // It faces the way it is going; one that hardly moves faces the way it was set down.
  const faces = Math.hypot(dx, dy) > 0.001 ? Math.atan2(dy, dx) : 0;
  return { x: way[2 * i] + dx * f, y: way[2 * i + 1] + dy * f, gone: along[i] + (along[i + 1] - along[i]) * f, faces };
}

/** The line of one way, worked out once: how much of it shows is a dash as long as the rover has gone. */
const Line = memo(function Line({ d, whole, gone, kept }: { d: string; whole: number; gone: number; kept: boolean | null }) {
  if (whole < 0.004) return null;
  return (
    <path
      d={d}
      pathLength={whole}
      strokeDasharray={`${gone.toFixed(3)} ${(whole + 1).toFixed(3)}`}
      fill="none"
      stroke="var(--accent)"
      strokeWidth={kept ? 3 : 2}
      strokeLinejoin="round"
      strokeLinecap={gone > 0.002 ? "round" : "butt"}
      opacity={kept === null ? 0.32 : kept ? 0.75 : 0.14}
      style={{ transition: "opacity 160ms var(--ease-out)" }}
    />
  );
});

/** A rover of the round, half its real size so that twenty of them fit: blue with its visor, or once it is out of the running a ring. */
function Small({ x, y, faces, r, solid }: { x: number; y: number; faces: number; r: number; solid: boolean }) {
  if (!solid) return <circle cx={x} cy={y} r={r * 0.62} fill="var(--mat)" stroke="var(--accent)" strokeWidth={1.75} />;
  const top = y - r * 0.12;
  const reach = r * 0.86;
  return (
    <g>
      <circle cx={x} cy={y} r={r + 1.5} fill="var(--mat)" />
      <circle cx={x} cy={y} r={r} fill="var(--accent-edge)" />
      <circle cx={x} cy={top} r={r * 0.94} fill="var(--accent)" />
      <path d={`M${(reach * 0.42).toFixed(2)} ${(-reach * 0.8).toFixed(2)}A${reach} ${reach} 0 0 1 ${(reach * 0.42).toFixed(2)} ${(reach * 0.8).toFixed(2)}Z`} transform={`translate(${x.toFixed(1)} ${top.toFixed(1)}) rotate(${((-faces * 180) / Math.PI).toFixed(1)})`} fill="var(--visor)" />
    </g>
  );
}

/**
 * One round of a search: its twenty rovers on the loop at once. While they drive all look the same. Once they are
 * done, the ones the next round is drawn from are solid and the others are rings; a cross marks where a run lost the tape.
 */
function Runs({ round, drive, kept, seconds }: { round: SearchRound; drive: number; /** Null until the round's best are known. */ kept: ReadonlySet<number> | null; seconds: number }) {
  const w = useWorld();
  const { ways, facts } = round;
  const drawn = useMemo(
    () =>
      ways.map((way) => {
        let d = "";
        for (let i = 0; i < way.length; i += 2) d += `${i === 0 ? "M" : "L"}${w.x(way[i]).toFixed(1)} ${w.y(way[i + 1]).toFixed(1)}`;
        const along = measured(way);
        return { d, along, whole: along[along.length - 1] ?? 0 };
      }),
    [ways, w],
  );
  const t = drive * seconds;
  const places = drawn.map(({ along }, i) => placeAt(ways[i], along, t));
  // The kept ones last, so that they lie on top.
  const order = drawn.map((_, i) => i).sort((a, b) => Number(kept?.has(a) ?? false) - Number(kept?.has(b) ?? false));
  const r = Math.max(6, Math.min(12, w.s(0.045)));
  return (
    <g data-reward-round={round.round + 1}>
      {order.map((i) => (
        <Line key={i} d={drawn[i].d} whole={drawn[i].whole} gone={places[i].gone} kept={kept ? kept.has(i) : null} />
      ))}
      {order.map((i) => {
        const { x, y, faces } = places[i];
        const px = w.x(x);
        const py = w.y(y);
        const lost = facts[i].left !== null && t >= facts[i].time - 1e-6;
        if (lost && !kept?.has(i))
          return (
            <path key={i} d={`M${px - 4} ${py - 4}l8 8M${px - 4} ${py + 4}l8 -8`} stroke="var(--red)" strokeWidth={2.5} strokeLinecap="round" opacity={kept ? 0.6 : 1} data-reward-run={i} data-lost="" />
          );
        return (
          <g key={i} data-reward-run={i} data-kept={kept?.has(i) ? "" : undefined}>
            <Small x={px} y={py} faces={faces} r={r} solid={kept === null || kept.has(i)} />
          </g>
        );
      })}
    </g>
  );
}

/** The room of the lab with a round of a search in it. */
export function RoundPicture({ scene, round, drive, kept, seconds, children }: { scene: RoverScene; round: SearchRound | null; drive: number; kept: ReadonlySet<number> | null; seconds: number; children?: ReactNode }) {
  return (
    <World view={roverView(scene)} grid={false} scaleBar={false} label={round ? `The ${round.scores.length} runs of round ${round.round + 1} on the loop, all at once.` : "The loop."}>
      <WorldScene world={scene.world} grid={scene.grid ?? 0.1} />
      <StartLine at={scene.world.start} />
      {round && <Runs round={round} drive={drive} kept={kept} seconds={seconds} />}
      {children}
    </World>
  );
}

/** A small picture of one drive round the loop, for the list of searches. `way` is in centimetres. */
export function WayThumb({ tape, way, view }: { tape: readonly { x: number; y: number }[]; way: readonly number[]; view: { x: [number, number]; y: [number, number] } }) {
  const [x0, x1] = view.x;
  const [y0, y1] = view.y;
  const px = (x: number): number => (x - x0) * 100;
  const py = (y: number): number => (y1 - y) * 100;
  const line = tape.map((p, i) => `${i === 0 ? "M" : "L"}${px(p.x).toFixed(0)} ${py(p.y).toFixed(0)}`).join("");
  let d = "";
  for (let i = 0; i + 1 < way.length; i += 2) d += `${i === 0 ? "M" : "L"}${px(way[i] / 100).toFixed(0)} ${py(way[i + 1] / 100).toFixed(0)}`;
  const end = way.length >= 2 ? { x: px(way[way.length - 2] / 100), y: py(way[way.length - 1] / 100) } : null;
  return (
    <svg viewBox={`0 0 ${(x1 - x0) * 100} ${(y1 - y0) * 100}`} className="block h-14 w-20 shrink-0 rounded-sm bg-stage" aria-hidden>
      <rect x={4} y={4} width={(x1 - x0) * 100 - 8} height={(y1 - y0) * 100 - 8} rx={8} fill="var(--mat)" />
      <path d={`${line}Z`} fill="none" stroke="var(--line-strong)" strokeWidth={9} strokeLinejoin="round" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" />
      {end && <circle cx={end.x} cy={end.y} r={13} fill="var(--accent)" stroke="var(--mat)" strokeWidth={4} />}
    </svg>
  );
}

