"use client";

import { type ReactNode, useMemo } from "react";
import { WorldScene, useWorld } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import type { RoverScene } from "@/lib/python";
import type { MountedSample } from "@/lib/python/arm-rover";
import { type Pose, type World as SimWorld } from "@/lib/sim";
import { handOf } from "@/lib/sim/bench-arm";
import type { Decor, Tint } from "@/lib/sim/buildings";
import { DOCKING, type Station, type StationId, placeAcross, rightOf } from "@/lib/sim/stations";

/**
 * Chapter 11's buildings from above: rooms with floors and rugs of their own, furniture that can be told apart, the
 * two docks with the way to face on them, and the arm and the package on the rover. `Room` is the shared room for every
 * rover scene: one without stations is drawn by `WorldScene` as it always was.
 *
 * Everything that stands on the floor is as big as the simulator collides with, shows a strip of its near side and
 * casts the same short shadow as the boxes of the other rooms.
 */

type Rect = { x: number; y: number; w: number; h: number };
type Side = "left" | "right" | "bottom" | "top";

const clampPx = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
/** A size on screen: a picture squeezed to a few pixels, as a page is while it is laid out, leaves nothing of a thin edge. */
const some = (size: number): number => Math.max(0, size);
const mix = (colour: string, share: number, into = "var(--mat)"): string => `color-mix(in oklab, ${colour} ${share}%, ${into})`;

const TINTS: Record<Tint, string> = { sand: "var(--crate)", sky: "var(--blue)", mint: "var(--green)", rose: "var(--red)" };
/** The bookshelf's wood, which is darker than a cardboard box's. */
export const WOOD = { face: mix("var(--orange)", 34, "var(--crate)"), edge: mix("var(--orange)", 42, "var(--crate-edge)"), light: mix("var(--crate-tape)", 70, "var(--crate)") };
/** The table tops. */
const TOP = { face: "var(--crate-tape)", edge: "var(--crate-edge)" };
/** The books, in the order they stand. */
export const BOOKS = ["var(--red)", "var(--blue)", "var(--yellow)", "var(--green)", "var(--orange)", "var(--cyan)"] as const;

/* -------------------------------------------------------------------------- */
/*  Pieces of furniture                                                       */
/* -------------------------------------------------------------------------- */

type Box = { left: number; top: number; width: number; height: number; rise: number; round: number };

/** Something solid that stands on the floor: its shadow, a strip of its near side, its top, and what is drawn on that. */
function Solid({ rect, face, edge, round = 3, children }: { rect: Rect; face: string; edge: string; round?: number; children?: (top: Box) => ReactNode }) {
  const w = useWorld();
  const width = w.s(rect.w);
  const full = w.s(rect.h);
  const left = w.x(rect.x) - width / 2;
  const top = w.y(rect.y) - full / 2;
  const rise = Math.min(clampPx(w.s(0.035), 3, 8), full * 0.3);
  const drop = clampPx(w.s(0.03), 3, 6);
  const height = full - rise;
  return (
    <g>
      <rect x={left} y={top + drop} width={width} height={full} rx={round} fill="var(--scene-shadow)" />
      <rect x={left} y={top} width={width} height={full} rx={round} fill={edge} />
      <rect x={left} y={top} width={width} height={height} rx={round} fill={face} />
      {children?.({ left, top, width, height, rise, round })}
    </g>
  );
}

/** The strip of a top along one side, `share` of its depth. */
function strip({ left, top, width, height }: Box, side: Side, share: number): { x: number; y: number; width: number; height: number } {
  if (side === "left") return { x: left, y: top, width: width * share, height };
  if (side === "right") return { x: left + width * (1 - share), y: top, width: width * share, height };
  if (side === "top") return { x: left, y: top, width, height: height * share };
  return { x: left, y: top + height * (1 - share), width, height: height * share };
}

const OPPOSITE: Record<Side, Side> = { left: "right", right: "left", top: "bottom", bottom: "top" };

/** The side of a station its dock is on: where the rover's arm comes in. */
function frontOf(station: Station): Side {
  const out = rightOf(station.dock.theta);
  // The station is on the rover's right, so its front looks the other way.
  if (Math.abs(out.x) > Math.abs(out.y)) return out.x > 0 ? "left" : "right";
  return out.y > 0 ? "bottom" : "top";
}

/** The side of a piece that is against a wall: a sofa's back goes there. */
function backOf(rect: Rect, world: SimWorld): Side {
  const b = world.bounds;
  const walls = world.obstacles.flatMap((o) => (o.kind === "rect" && o.label === "Wall" ? [o] : []));
  const beside = (gap: (wall: Rect) => number, over: (wall: Rect) => boolean, edge: number): number => Math.min(edge, ...walls.filter(over).map((wall) => Math.abs(gap(wall))));
  const level = (wall: Rect) => Math.abs(wall.y - rect.y) < (wall.h + rect.h) / 2;
  const above = (wall: Rect) => Math.abs(wall.x - rect.x) < (wall.w + rect.w) / 2;
  const gaps: [Side, number][] = [
    ["left", beside((wall) => rect.x - rect.w / 2 - (wall.x + wall.w / 2), level, rect.x - rect.w / 2 - b.minX)],
    ["right", beside((wall) => wall.x - wall.w / 2 - (rect.x + rect.w / 2), level, b.maxX - rect.x - rect.w / 2)],
    ["bottom", beside((wall) => rect.y - rect.h / 2 - (wall.y + wall.h / 2), above, rect.y - rect.h / 2 - b.minY)],
    ["top", beside((wall) => wall.y - wall.h / 2 - (rect.y + rect.h / 2), above, b.maxY - rect.y - rect.h / 2)],
  ];
  // In a corner the longer side is the back.
  const long: Side[] = rect.w >= rect.h ? ["top", "bottom"] : ["left", "right"];
  gaps.sort((one, other) => Math.round((one[1] - other[1]) * 100) || Number(long.includes(other[0])) - Number(long.includes(one[0])));
  return gaps[0][0];
}

/** A row of books seen from above: their top edges side by side, no two neighbours alike. */
function BookTops({ along, across, upright }: { along: [number, number]; across: [number, number]; upright: boolean }) {
  const books: ReactNode[] = [];
  const length = along[1] - along[0];
  const deep = across[1] - across[0];
  const usual = clampPx(length / 14, 3, 7);
  let at = along[0];
  for (let i = 0; at < along[1] - 1; i++) {
    const thick = Math.min(along[1] - at, usual * (0.75 + 0.5 * ((i * 7) % 5) * 0.25));
    // Books are not all as deep as one another.
    const short = deep * 0.22 * (((i * 5) % 4) / 3);
    const box = upright ? { x: across[0], y: at, width: some(deep - short), height: Math.max(1, thick - 0.75) } : { x: at, y: across[0], width: Math.max(1, thick - 0.75), height: some(deep - short) };
    books.push(<rect key={i} {...box} rx={0.75} fill={mix(BOOKS[(i * 5 + (i >> 2)) % BOOKS.length], 82)} />);
    at += thick;
  }
  return <g>{books}</g>;
}

/**
 * A bookcase whose bottom shelf comes out in front: the books stand along the back, and the clear strip before them is
 * where the package waits. The same depths as the side view has, so the two pictures agree.
 */
function Bookshelf({ rect, front }: { rect: Rect; front: Side }) {
  return (
    <Solid rect={rect} face={WOOD.face} edge={WOOD.edge}>
      {(top) => {
        const shelf = strip(top, front, DOCKING.books / DOCKING.depth);
        const back = strip(top, OPPOSITE[front], 1 - DOCKING.books / DOCKING.depth);
        const upright = front === "left" || front === "right";
        const pad = 2;
        return (
          <g>
            <rect x={shelf.x + 1.5} y={shelf.y + 1.5} width={some(shelf.width - 3)} height={some(shelf.height - 3)} rx={1.5} fill={WOOD.light} />
            <rect {...back} rx={top.round} fill={WOOD.edge} />
            {upright ? (
              <BookTops along={[back.y + pad, back.y + back.height - pad]} across={[back.x + pad, back.x + back.width - pad]} upright />
            ) : (
              <BookTops along={[back.x + pad, back.x + back.width - pad]} across={[back.y + pad, back.y + back.height - pad]} upright={false} />
            )}
          </g>
        );
      }}
    </Solid>
  );
}

/** The drop table: a pale top with a yellow mat on it, the colour of the docks, where the package is to go. */
function DropTable({ rect, done }: { rect: Rect; done: boolean }) {
  return (
    <Solid rect={rect} face={TOP.face} edge={TOP.edge}>
      {({ left, top, width, height }) => {
        const inset = Math.min(width, height) * 0.16;
        return <rect x={left + inset} y={top + inset} width={some(width - 2 * inset)} height={some(height - 2 * inset)} rx={3} fill={done ? "var(--pad-done)" : "var(--pad)"} stroke={done ? "var(--green)" : "var(--yellow)"} strokeWidth={2} />;
      }}
    </Solid>
  );
}

/** A painted cupboard: two doors with a knob each, on its near side when that is the way it opens, and a bowl on top. */
function Cabinet({ rect }: { rect: Rect }) {
  const face = mix("var(--cyan)", 34);
  const edge = mix("var(--cyan)", 62, "var(--wall-edge)");
  return (
    <Solid rect={rect} face={face} edge={edge}>
      {({ left, top, width, height }) => {
        const wide = width >= height;
        const cx = left + width / 2;
        const cy = top + height / 2;
        const knob = clampPx(Math.min(width, height) * 0.06, 1.25, 2.5);
        const bowl = Math.min(width, height) * 0.2;
        return (
          <g>
            <path d={wide ? `M${cx} ${top + 2}V${top + height - 2}` : `M${left + 2} ${cy}H${left + width - 2}`} stroke={edge} strokeWidth={1.25} opacity={0.7} />
            {[-1, 1].map((k) => (
              <circle key={k} cx={wide ? cx + k * knob * 2.6 : left + width - knob * 2.2} cy={wide ? top + height - knob * 2.2 : cy + k * knob * 2.6} r={knob} fill="var(--yellow)" />
            ))}
            <circle cx={wide ? left + width * 0.2 : cx} cy={wide ? cy : top + height * 0.2} r={bowl} fill="var(--mat)" stroke={edge} strokeWidth={1.25} />
          </g>
        );
      }}
    </Solid>
  );
}

/** A sofa, or an armchair when it is as deep as it is wide: a back along the wall, an arm at each end, and cushions. */
function Sofa({ rect, back, tone, seats }: { rect: Rect; back: Side; tone: string; seats: number }) {
  const face = mix(tone, 48);
  const edge = mix(tone, 74, "var(--wall-edge)");
  const cushion = mix(tone, 30);
  return (
    <Solid rect={rect} face={face} edge={edge} round={5}>
      {(box) => {
        const { left, top, width, height } = box;
        const across = back === "left" || back === "right";
        const seat = strip(box, OPPOSITE[back], 0.7);
        const arm = (across ? height : width) * (seats > 1 ? 0.1 : 0.17);
        const run = (across ? height : width) - 2 * arm;
        const gap = 1.5;
        return (
          <g>
            {Array.from({ length: seats }, (_, i) => {
              const from = arm + (i * run) / seats + gap / 2;
              const size = run / seats - gap;
              return across ? (
                <rect key={i} x={seat.x + 1.5} y={top + from} width={some(seat.width - 3)} height={size} rx={3.5} fill={cushion} />
              ) : (
                <rect key={i} x={left + from} y={seat.y + 1.5} width={size} height={some(seat.height - 3)} rx={3.5} fill={cushion} />
              );
            })}
          </g>
        );
      }}
    </Solid>
  );
}

/** A plant in its pot. The leaves stay inside the round the rover would touch. */
function Plant({ at, r }: { at: Vec2; r: number }) {
  const w = useWorld();
  const x = w.x(at.x);
  const y = w.y(at.y);
  const R = w.s(r);
  const drop = clampPx(w.s(0.03), 3, 6);
  return (
    <g>
      <circle cx={x} cy={y + drop} r={R} fill="var(--scene-shadow)" />
      <circle cx={x} cy={y} r={R * 0.62} fill={mix("var(--orange)", 62, "var(--crate)")} />
      {Array.from({ length: 7 }, (_, i) => (
        <ellipse key={i} cx={R * 0.56} cy={0} rx={R * 0.44} ry={R * 0.25} fill={mix("var(--green)", i % 2 ? 78 : 58, "var(--mat)")} transform={`translate(${x} ${y}) rotate(${(i * 360) / 7 + 12})`} />
      ))}
      <circle cx={x} cy={y} r={R * 0.24} fill={mix("var(--green)", 88, "var(--wall-edge)")} />
    </g>
  );
}

/** A round pillar that holds the ceiling up: stone, with a lighter top. */
function Pillar({ at, r }: { at: Vec2; r: number }) {
  const w = useWorld();
  const x = w.x(at.x);
  const y = w.y(at.y);
  const R = w.s(r);
  const rise = Math.min(clampPx(w.s(0.035), 3, 8), R * 0.35);
  return (
    <g>
      <circle cx={x} cy={y + clampPx(w.s(0.03), 3, 6)} r={R} fill="var(--scene-shadow)" />
      <circle cx={x} cy={y} r={R} fill="var(--wall)" />
      <circle cx={x} cy={y - rise / 2} r={some(R - rise / 2)} fill={mix("var(--wall)", 34)} />
      <circle cx={x} cy={y - rise / 2} r={some((R - rise / 2) * 0.62)} fill={mix("var(--wall)", 16)} />
    </g>
  );
}

/** A table to drive under: four legs, and a top one can see through, since the gaps between the legs are what matters to a rover. */
function LegTable({ legs }: { legs: { x: number; y: number; r: number }[] }) {
  const w = useWorld();
  const reach = legs[0].r + 0.012;
  const left = w.x(Math.min(...legs.map((leg) => leg.x)) - reach);
  const right = w.x(Math.max(...legs.map((leg) => leg.x)) + reach);
  const top = w.y(Math.max(...legs.map((leg) => leg.y)) + reach);
  const bottom = w.y(Math.min(...legs.map((leg) => leg.y)) - reach);
  return (
    <g>
      <rect x={left} y={top + clampPx(w.s(0.03), 3, 6)} width={right - left} height={bottom - top} rx={5} fill="var(--scene-shadow)" opacity={0.45} />
      {legs.map((leg, i) => (
        <circle key={i} cx={w.x(leg.x)} cy={w.y(leg.y)} r={Math.max(2, w.s(leg.r))} fill={WOOD.edge} />
      ))}
      <rect x={left} y={top} width={right - left} height={bottom - top} rx={5} fill={TOP.face} fillOpacity={0.42} stroke={TOP.edge} strokeWidth={1.75} strokeOpacity={0.8} />
    </g>
  );
}

/** On the box that is on no map: a question mark, so that it is not taken for one the planner knew about. */
function NotOnMap({ rect }: { rect: Rect }) {
  const w = useWorld();
  const r = clampPx(w.s(0.055), 7, 10);
  const x = w.x(rect.x + rect.w / 2) - 1;
  const y = w.y(rect.y + rect.h / 2) + 1;
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="var(--ink)" stroke="var(--mat)" strokeWidth={1.75} />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill="var(--mat)" fontSize={r * 1.45} className="pointer-events-none font-extrabold">
        ?
      </text>
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*  Floors and docks                                                          */
/* -------------------------------------------------------------------------- */

function Floors({ decor }: { decor: Decor }) {
  const w = useWorld();
  return (
    <g>
      {decor.rooms.map((room, i) => (
        <rect key={i} x={w.x(room.x - room.w / 2)} y={w.y(room.y + room.h / 2)} width={w.s(room.w)} height={w.s(room.h)} fill={TINTS[room.tint]} opacity={room.tint === "sand" ? 0.2 : 0.085} />
      ))}
      {decor.rugs.map((rug, i) => {
        const width = w.s(rug.w);
        const height = w.s(rug.h);
        const x = w.x(rug.x);
        const y = w.y(rug.y);
        const face = mix(TINTS[rug.tint], rug.tint === "sand" ? 52 : 24);
        const line = mix(TINTS[rug.tint], rug.tint === "sand" ? 88 : 46);
        const inset = clampPx(w.s(0.035), 3, 6);
        return rug.round ? (
          <g key={i}>
            <circle cx={x} cy={y} r={width / 2} fill={face} />
            <circle cx={x} cy={y} r={some(width / 2 - inset)} fill="none" stroke={line} strokeWidth={1.75} />
            <circle cx={x} cy={y} r={some(width / 2 - inset * 2.6)} fill="none" stroke={line} strokeWidth={1.25} strokeDasharray="1 5" strokeLinecap="round" />
          </g>
        ) : (
          <g key={i}>
            <rect x={x - width / 2} y={y - height / 2} width={width} height={height} rx={4} fill={face} />
            <rect x={x - width / 2 + inset} y={y - height / 2 + inset} width={some(width - 2 * inset)} height={some(height - 2 * inset)} rx={2} fill="none" stroke={line} strokeWidth={1.75} />
          </g>
        );
      })}
    </g>
  );
}

/** Half the side of the plate drawn for a dock, m: a little more than the rover's own body, so that it shows round a parked rover. */
const PLATE = 0.115;

/** One dock: a yellow plate as big as the rover, and an arrow past its front edge for the way to face. Green once the arm may work there. */
function Dock({ station, done }: { station: Station; done: boolean }) {
  const w = useWorld();
  const { dock } = station;
  const half = w.s(PLATE);
  const colour = done ? "var(--green)" : "var(--yellow)";
  const tip = clampPx(w.s(0.055), 6, 11);
  return (
    <g transform={`translate(${w.x(dock.x)} ${w.y(dock.y)}) rotate(${(-dock.theta * 180) / Math.PI})`} data-lab-dock={station.id} data-docked={done ? "" : undefined}>
      <rect x={-half} y={-half} width={2 * half} height={2 * half} rx={half * 0.32} fill={done ? "var(--pad-done)" : "var(--pad)"} stroke={colour} strokeWidth={2.25} />
      <circle r={Math.max(3, w.s(DOCKING.within))} fill="none" stroke={colour} strokeWidth={1.75} />
      <path d={`M${half + 3} ${-tip * 0.75}L${half + 3 + tip} 0L${half + 3} ${tip * 0.75}Z`} fill={colour} stroke={colour} strokeWidth={1.5} strokeLinejoin="round" />
    </g>
  );
}

const DOCK_NAME: Record<StationId, string> = { shelf: "Shelf", table: "Table" };

/** Where a dock's name has room: on the side away from its station, or else behind the dock or in front of it. */
function DockName({ station, world, done }: { station: Station; world: SimWorld; done: boolean }) {
  const w = useWorld();
  const name = DOCK_NAME[station.id];
  const { dock } = station;
  const half = { x: name.length * 3.5 + 2, y: 8 };
  const right = rightOf(dock.theta);
  const ahead = { x: Math.cos(dock.theta), y: Math.sin(dock.theta) };
  // Clear of the ring a clip draws round a rover that stands here, 20 px at the least (`WorldNotes`).
  const reach = Math.max(24, w.s(PLATE) + 3);
  const b = world.bounds;
  const spots = [
    { out: { x: -right.x, y: -right.y }, extra: 0 },
    { out: { x: -ahead.x, y: -ahead.y }, extra: 0 },
    { out: ahead, extra: clampPx(w.s(0.055), 6, 11) + 3 },
  ].map(({ out, extra }) => {
    const push = reach + extra + Math.abs(out.x) * half.x + Math.abs(out.y) * half.y;
    const x = w.x(dock.x) + out.x * push;
    const y = w.y(dock.y) - out.y * push;
    const walls = [x - half.x - w.x(b.minX), w.x(b.maxX) - x - half.x, y - half.y - w.y(b.maxY), w.y(b.minY) - y - half.y];
    let room = Math.min(...walls);
    for (const o of world.obstacles) {
      if (o.kind === "wall") continue;
      const size = o.kind === "circle" ? { w: 2 * o.r, h: 2 * o.r } : o;
      room = Math.min(room, Math.max(Math.abs(w.x(o.x) - x) - w.s(size.w) / 2 - half.x, Math.abs(w.y(o.y) - y) - w.s(size.h) / 2 - half.y));
    }
    return { x, y, room };
  });
  const best = spots.find((spot) => spot.room >= 0) ?? spots.reduce((one, other) => (other.room > one.room ? other : one));
  return (
    <text x={best.x} y={best.y} textAnchor="middle" dominantBaseline="central" fill={done ? "var(--green)" : "var(--ink-2)"} stroke="var(--mat)" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke" className="pointer-events-none text-xs font-bold">
      {name}
    </text>
  );
}

/* -------------------------------------------------------------------------- */
/*  The room                                                                  */
/* -------------------------------------------------------------------------- */

type Piece = { key: number; art: ReactNode };

/**
 * Furniture has art of its own; walls and boxes are the shared room's. Legs come four to a table, and only one of the
 * four has the name.
 */
function sortOut(world: SimWorld, stations: readonly Station[], delivered: boolean): { plain: SimWorld; pieces: Piece[]; unmapped: Rect[] } {
  const shelf = stations.find((one) => one.id === "shelf");
  const plain: SimWorld["obstacles"] = [];
  const pieces: Piece[] = [];
  const unmapped: Rect[] = [];
  let legs: { x: number; y: number; r: number }[] = [];
  world.obstacles.forEach((o, key) => {
    const add = (art: ReactNode) => pieces.push({ key, art });
    if (o.kind === "circle" && o.r < 0.04 && (!o.label || o.label === "Table")) {
      legs.push(o);
      if (legs.length === 4) {
        add(<LegTable legs={legs} />);
        legs = [];
      }
    } else if (o.kind === "circle" && o.label === "Plant") add(<Plant at={o} r={o.r} />);
    else if (o.kind === "circle" && o.label === "Pillar") add(<Pillar at={o} r={o.r} />);
    else if (o.kind === "rect" && o.label === "Bookshelf" && shelf) add(<Bookshelf rect={o} front={frontOf(shelf)} />);
    else if (o.kind === "rect" && o.label === "Drop table") add(<DropTable rect={o} done={delivered} />);
    else if (o.kind === "rect" && o.label === "Cabinet") add(<Cabinet rect={o} />);
    else if (o.kind === "rect" && o.label === "Sofa") add(<Sofa rect={o} back={backOf(o, world)} tone="var(--orange)" seats={2} />);
    else if (o.kind === "rect" && o.label === "Armchair") add(<Sofa rect={o} back={backOf(o, world)} tone="var(--green)" seats={1} />);
    else {
      plain.push(o);
      if (o.kind === "rect" && o.appears === 0) unmapped.push(o);
    }
  });
  // Docks are drawn as plates with a heading, not as round pads.
  return { plain: { ...world, obstacles: plain, goals: (world.goals ?? []).filter((goal) => !stations.some((one) => one.id === goal.id)) }, pieces, unmapped };
}

/** The floor of a rover scene and all that stands on it. `docked` are the stations the rover has been docked at so far. */
export function Room({ scene, world, reached, grid, docked = [], delivered = false }: { scene: RoverScene; world: SimWorld; reached?: Iterable<string>; grid?: number | false; docked?: readonly StationId[]; delivered?: boolean }) {
  const stations = scene.stations;
  const sorted = useMemo(() => (stations ? sortOut(world, stations, delivered) : null), [world, stations, delivered]);
  if (!stations || !sorted) return <WorldScene world={world} reached={reached} grid={grid} />;
  return (
    <g data-lab-building>
      <WorldScene
        world={sorted.plain}
        reached={reached}
        grid={grid}
        floor={
          <>
            {scene.decor && <Floors decor={scene.decor} />}
            {stations.map((station) => (
              <Dock key={station.id} station={station} done={docked.includes(station.id)} />
            ))}
          </>
        }
      />
      {sorted.pieces.map(({ key, art }) => (
        <g key={key}>{art}</g>
      ))}
      {sorted.unmapped.map((rect, i) => (
        <NotOnMap key={i} rect={rect} />
      ))}
    </g>
  );
}

/** The docks' names, drawn over the routes that run across them. */
export function DockNames({ scene, world, docked = [] }: { scene: RoverScene; world: SimWorld; docked?: readonly StationId[] }) {
  return (
    <g aria-hidden data-lab-dock-names>
      {(scene.stations ?? []).map((station) => (
        <DockName key={station.id} station={station} world={world} done={docked.includes(station.id)} />
      ))}
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*  The arm and the package                                                   */
/* -------------------------------------------------------------------------- */

/** The package from above: a small brown box with tape across it, at its true size but never too small to see. */
export function PackageTop({ at, lost, raised }: { at: Vec2; lost?: boolean; raised?: boolean }) {
  const w = useWorld();
  const side = Math.max(9, w.s(0.04));
  const x = w.x(at.x) - side / 2;
  // On a shelf or a table it stands on the piece's top, which is drawn a little up the screen from its foot.
  const y = w.y(at.y) - side / 2 - (raised ? clampPx(w.s(0.035), 3, 8) / 2 : 0);
  return (
    <g data-lab-package={`${at.x.toFixed(3)} ${at.y.toFixed(3)}`}>
      <title>The package</title>
      <rect x={x - 1.25} y={y - 1.25} width={side + 2.5} height={side + 2.5} rx={3} fill={lost ? "var(--red)" : "var(--mat)"} />
      <rect x={x} y={y} width={side} height={side} rx={2} fill="var(--crate)" stroke="var(--crate-edge)" strokeWidth={1.25} />
      <path d={`M${x + side / 2} ${y + 0.75}V${y + side - 0.75}`} stroke={WOOD.edge} strokeWidth={Math.max(1.75, side * 0.18)} />
    </g>
  );
}

/** The arm from above, over the rover: its foot on the rover's middle and, when it is out, the arm to where the hand is. */
export function ArmTop({ pose, arm, radius }: { pose: Pose; arm: MountedSample; radius: number }) {
  const w = useWorld();
  const hand = handOf(arm.q);
  const end = placeAcross(pose, hand.x, 0);
  const x = w.x(pose.x);
  const y = w.y(pose.y);
  const foot = Math.max(3.5, w.s(radius) * 0.3);
  const out = Math.abs(hand.x) > 0.015;
  // The fingers stand one behind the other, seen along the arm, as far apart as they are open.
  const near = placeAcross(pose, hand.x - arm.fingers - 0.004, 0);
  const far = placeAcross(pose, hand.x + arm.fingers + 0.004, 0);
  return (
    <g data-lab-arm={out ? "out" : "up"} strokeLinecap="round">
      {out && (
        <>
          <path d={`M${x} ${y + 2.5}L${w.x(end.x)} ${w.y(end.y) + 2.5}`} stroke="var(--scene-shadow)" strokeWidth={foot * 1.15} />
          <path d={`M${x} ${y}L${w.x(end.x)} ${w.y(end.y)}`} stroke="var(--accent-edge)" strokeWidth={foot * 1.15} />
          <path d={`M${x} ${y}L${w.x(end.x)} ${w.y(end.y)}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={foot * 0.35} />
        </>
      )}
      <circle cx={x} cy={y} r={foot} fill="var(--mat)" stroke="var(--accent-edge)" strokeWidth={Math.max(1.75, foot * 0.4)} />
      {out && <path d={`M${w.x(near.x)} ${w.y(near.y)}L${w.x(far.x)} ${w.y(far.y)}`} stroke="var(--wall-edge)" strokeWidth={Math.max(3, foot * 0.7)} />}
    </g>
  );
}
