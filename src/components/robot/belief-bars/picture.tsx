"use client";

import { type CSSProperties } from "react";
import { Box, Line, Path, Ray, RoverGlyph, World, WorldScene } from "@/components/stage";
import { cn } from "@/lib/cn";
import type { World as SimWorld } from "@/lib/sim";
import type { Corridor, Slice } from "./model";

/** One place is this long, m, and the corridor is this wide. */
const PLACE = 0.3;
const WIDTH = 0.3;
/** A doorway is a gap this wide in the far wall, with its door standing open beyond it. */
const DOOR = 0.18;
/** The picture runs on a little past each end of the corridor: this much of a place. */
export const MARGIN = 0.6;
/** How much of the picture's width one place takes, and where the first one starts, in percent. */
const column = (places: number) => 100 / (places + 2 * MARGIN);
const inset = (places: number) => MARGIN * column(places);

export const two = (value: number): string => (Math.round(value * 100) / 100).toFixed(2);

function corridorWorld(c: Corridor): SimWorld {
  const length = c.places * PLACE;
  // A loop runs off both sides of the picture; a corridor with ends stops at a wall.
  const run = c.loop ? PLACE * 2 : 0;
  const obstacles: SimWorld["obstacles"] = [{ kind: "wall", a: { x: -run, y: 0 }, b: { x: length + run, y: 0 } }];
  let from = -run;
  for (let i = 0; i < c.places; i++) {
    if (!c.doors[i]) continue;
    const gap = i * PLACE + (PLACE - DOOR) / 2;
    obstacles.push({ kind: "wall", a: { x: from, y: WIDTH }, b: { x: gap, y: WIDTH } });
    from = gap + DOOR;
  }
  obstacles.push({ kind: "wall", a: { x: from, y: WIDTH }, b: { x: length + run, y: WIDTH } });
  if (!c.loop) {
    obstacles.push({ kind: "wall", a: { x: 0, y: 0 }, b: { x: 0, y: WIDTH } });
    obstacles.push({ kind: "wall", a: { x: length, y: 0 }, b: { x: length, y: WIDTH } });
  }
  return { bounds: { minX: -run, maxX: length + run, minY: 0, maxY: WIDTH }, walled: false, obstacles, start: { x: 0, y: WIDTH / 2, theta: 0 } };
}

/** An open door: the leaf at right angles to the wall, and the arc it swings through. */
function Door({ place }: { place: number }) {
  const hinge = { x: place * PLACE + (PLACE - DOOR) / 2, y: WIDTH };
  const arc = Array.from({ length: 9 }, (_, i) => {
    const a = (Math.PI / 2) * (1 - i / 8);
    return { x: hinge.x + DOOR * Math.cos(a), y: hinge.y + DOOR * Math.sin(a) };
  });
  return (
    <g>
      <Path points={arc} tone="ink" width={1.25} opacity={0.35} dashed />
      <Line a={hinge} b={{ x: hinge.x, y: hinge.y + DOOR }} tone="ink" width={2.5} opacity={0.7} />
    </g>
  );
}

export type CorridorStripProps = {
  corridor: Corridor;
  /** The places the latest reading fits, to tint; null when there is no reading to show. */
  fits: boolean[] | null;
  /** Where the robot is, in places, once it may be seen. Halfway through a move it is between two. */
  robot: number | null;
  /** Draw the robot's sensor looking at the wall beside it. */
  sensing: boolean;
  label: string;
};

/** The corridor from above: a strip of floor, a wall with doorways along its far side, and the robot once found. */
export function CorridorStrip({ corridor: c, fits, robot, sensing, label }: CorridorStripProps) {
  const length = c.places * PLACE;
  const view = { x: [-MARGIN * PLACE, length + MARGIN * PLACE] as [number, number], y: [-0.06, WIDTH + DOOR + 0.07] as [number, number] };
  const aspect = (view.x[1] - view.x[0]) / (view.y[1] - view.y[0]);
  const world = corridorWorld(c);
  // A robot going round the join is drawn leaving one side and arriving at the other.
  const copies = robot === null ? [] : c.loop && robot > c.places - 1 ? [robot, robot - c.places] : [robot];
  return (
    <div className="relative w-full" style={{ aspectRatio: String(aspect) }} data-belief-corridor>
      <World view={view} grid={false} scaleBar={false} padding={0} label={label}>
        <g style={{ "--sunken": "var(--mat)" } as CSSProperties}>
          <WorldScene world={world} grid={0.1} />
          {fits?.map((fit, i) => fit && <Box key={i} center={{ x: (i + 0.5) * PLACE, y: WIDTH / 2 }} w={PLACE} h={WIDTH} tone="cyan" width={0} fill="cyan" fillOpacity={0.2} />)}
          {Array.from({ length: c.places + 1 }, (_, i) => (
            <Line key={i} a={{ x: i * PLACE, y: 0.025 }} b={{ x: i * PLACE, y: WIDTH - 0.025 }} tone="ink" width={1.25} opacity={0.22} dashed />
          ))}
          {c.doors.map((door, i) => door && <Door key={i} place={i} />)}
          {copies.map((at) => {
            const pose = { x: (at + 0.5) * PLACE, y: WIDTH / 2, theta: 0 };
            return (
              <g key={at > c.places - 1 ? "leaving" : "here"}>
                {sensing && <Ray from={pose} angle={Math.PI / 2} length={WIDTH / 2 + (c.doors[Math.round(at)] ? DOOR * 0.6 : -0.012)} tone="cyan" width={2} />}
                <RoverGlyph pose={pose} />
              </g>
            );
          })}
        </g>
      </World>
    </div>
  );
}

export type BarsProps = {
  places: number;
  /** A chance for each place, when the bars are standing still or being multiplied or rescaled. */
  values: number[];
  /** The shares of a move on their way; when given, they are drawn in place of the bars. */
  slices?: Slice[] | null;
  /** 0 hides the numbers above the bars, 1 shows them. */
  numbers: number;
  /** What each bar is being multiplied by, shown above its number. */
  factors?: { values: number[]; fits: boolean[] } | null;
  fits: boolean[] | null;
  /** The place whose bar is the highest, to pick out its number; null when none stands out. */
  top: number | null;
};

const TONE: Record<Slice["part"], number> = { exact: 0, short: 0.5, long: 0.5 };

/** A tube over every place, filled as far as the chance that the robot is there. A full tube is 1. */
export function Bars({ places, values, slices, numbers, factors, fits, top }: BarsProps) {
  const col = column(places);
  const left = inset(places);
  const fill = (x: number, y: number, height: number, key: string, opacity: number) =>
    height > 0 && (
      <span
        key={key}
        aria-hidden
        className="absolute rounded-[3px] bg-violet"
        style={{ left: `${left + (x + 0.16) * col}%`, width: `${col * 0.68}%`, bottom: `${y * 100}%`, height: `max(${height * 100}%, 2px)`, opacity }}
      />
    );
  return (
    <div className="relative h-44 w-full overflow-x-clip pt-11 sm:h-56" data-belief-bars>
      <div className="relative size-full">
        {[1, 0.5, 0].map((mark) => (
          <span key={mark} aria-hidden className="tabular absolute -translate-y-1/2 text-right text-2xs font-semibold text-ink-3" style={{ bottom: `${mark * 100}%`, left: 0, width: `calc(${left}% - 5px)`, transform: "translateY(50%)" }}>
            {mark}
          </span>
        ))}
        {values.map((_, i) => (
          <span
            key={i}
            aria-hidden
            className={cn("absolute inset-y-0 rounded-[5px] transition-colors duration-200", fits?.[i] ? "bg-cyan-soft" : "bg-mat")}
            style={{ left: `${left + (i + 0.1) * col}%`, width: `${col * 0.8}%` }}
          />
        ))}
        {slices
          ? slices.flatMap((s) => {
              const shade = 1 - TONE[s.part] * s.apart;
              if (!s.wrapped) return [fill(s.x, s.y, s.height, s.key, shade)];
              return [fill(s.x, s.y, s.height, `${s.key}-out`, shade * (1 - s.trip)), fill(s.x - places, s.y, s.height, `${s.key}-in`, shade * s.trip)];
            })
          : values.map((v, i) => fill(i, 0, v, String(i), 1))}
        <p className="sr-only">{numbers > 0.5 ? `The chance for each place: ${values.map((v, i) => `place ${i}, ${two(v)}`).join("; ")}.` : ""}</p>
        {values.map((v, i) => (
          <span
            key={i}
            aria-hidden
            className="absolute flex -translate-x-1/2 flex-col items-center gap-0.5"
            style={{ left: `${left + (i + 0.5) * col}%`, bottom: `calc(${Math.min(1, v) * 100}% + 3px)`, opacity: numbers }}
          >
            {factors && (
              <span className={cn("tabular rounded-[4px] text-2xs font-bold leading-4 sm:px-1 sm:text-white", factors.fits[i] ? "text-cyan sm:bg-cyan" : "text-ink-3 sm:bg-ink-4")}>×{trim(factors.values[i])}</span>
            )}
            <span className={cn("tabular text-2xs font-bold leading-none sm:text-xs sm:leading-none", top === i ? "text-violet" : "text-ink")} data-belief-value={i}>
              {two(v)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** A factor without the noughts it does not need: 0.9, 0.1, 1, 0. */
export const trim = (value: number): string => String(Math.round(value * 100) / 100);

/** The place numbers under the corridor. In a loop, the neighbour round the join is printed faintly at each end. */
export function PlaceNumbers({ places, loop }: { places: number; loop: boolean }) {
  const col = column(places);
  const left = inset(places);
  const at = (i: number) => ({ left: `${left + (i + 0.5) * col}%` });
  return (
    <div className="relative h-5 w-full overflow-x-clip" aria-hidden>
      {loop && (
        <span className="tabular absolute -translate-x-1/2 text-xs font-semibold text-ink-4" style={at(-1)}>
          {places - 1}
        </span>
      )}
      {Array.from({ length: places }, (_, i) => (
        <span key={i} className="tabular absolute -translate-x-1/2 text-xs font-bold text-ink-2" style={at(i)}>
          {i}
        </span>
      ))}
      {loop && (
        <span className="tabular absolute -translate-x-1/2 text-xs font-semibold text-ink-4" style={at(places)}>
          0
        </span>
      )}
    </div>
  );
}

/** Every bar laid end to end against a track one unit long: full when the bars add to 1. */
export function TotalTrack({ values, total }: { values: number[]; total: number }) {
  return (
    <div className="flex items-center gap-3 border-t-2 border-line bg-surface px-3.5 py-2.5 sm:px-4" data-belief-total>
      <span className="shrink-0 text-xs font-semibold text-ink-3">Bars end to end</span>
      <span className="relative h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-sunken" aria-hidden>
        <span className="absolute inset-y-0 left-0 flex" style={{ width: `${Math.min(1, total) * 100}%` }}>
          {values.map((v, i) => (
            <span key={i} className={cn("h-full", i % 2 ? "bg-violet/70" : "bg-violet")} style={{ width: `${total > 0 ? (v / total) * 100 : 0}%` }} />
          ))}
        </span>
      </span>
      <span className={cn("tabular shrink-0 text-xs font-bold", Math.abs(total - 1) < 0.005 ? "text-ink" : "text-orange")}>{two(total)} of 1</span>
    </div>
  );
}
