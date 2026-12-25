/**
 * Buildings for chapter 11's delivery rover, made from a seed (docs/curriculum/widgets.md, S33). The same seed always
 * makes the same building. No React and no Python.
 *
 * A building is a walled rectangle cut into two to four rooms, with one doorway in each wall between them. A bookshelf
 * with the package on it stands in one room and the drop table in another, each against a wall with its dock in front.
 * The rooms are furnished with the pieces of chapter 8's flat. In about half the buildings a box stands on the floor
 * that the map does not show.
 *
 * Everything is laid out on the map's own 10 cm squares: walls run along the lines between squares and docks sit in the
 * middle of one, so that what a planner sees on `task.map` is what is there.
 */
import type { Vec2 } from "@/lib/math/vec";
import type { Pose } from "./diffdrive";
import { type Grid, cellIndex, cellOf, centreOf, gridFromWorld, inflate, isBlocked } from "./grid";
import { type Rng, createRng } from "./rng";
import { DOCKING, type Station, stationGoals } from "./stations";
import { type Obstacle, type World } from "./world";

/** What the generator draws from. Lengths in metres. */
export const BUILDING = {
  cell: 0.1,
  /** The outer walls: from the first to the second, in steps of a cell. */
  width: [2.6, 3.4],
  height: [2.0, 2.6],
  /** No room is narrower than this between its walls' middles. */
  room: 0.9,
  /** How thick a wall between two rooms is. */
  wall: 0.06,
  /** A doorway is 4 or 5 cells wide, and this many cells from the corner at each end of its wall. */
  doorway: [4, 5],
  fromCorner: 1,
  /** The bookshelf's length, and the drop table's. */
  shelf: [0.6, 1.0],
  table: 0.4,
  /** Pieces keep this far from each other, from the stations, the docks and the doorways, edge to edge: the rover is 0.18 m wide. */
  apart: 0.3,
  /** Docks keep this far from everything but their own station, and the start a little further: a rover that turns as it sets off swings wide. */
  open: 0.15,
  start: 0.2,
  /**
   * How a rover comes to the docks, going by the route the course's own planner finds. It always drives in along the
   * shelf, for this many cells at least, so that it stops facing the dock's way. At the table it does so too, but for
   * this share of the buildings, where it comes from the side and has to turn on the spot.
   */
  straight: 4,
  aside: 0.32,
  /** In this share of the buildings the way on from the shelf is back the way the rover came. */
  back: 0.12,
  /** Most pieces of furniture in one room. */
  pieces: 2,
  /** The box the map does not show: its side, how often there is one, and how far it keeps from the start, the docks and the doorways. */
  surprise: { side: 0.2, chance: 0.5, apart: 0.3 },
} as const;

/** What a floor or a rug is coloured, in the page's own pale paints. */
export type Tint = "sand" | "sky" | "mint" | "rose";
/** What there is to see on the floors besides the furniture. The rover drives over it and no sensor knows of it. */
export type Decor = {
  rooms: (Rect & { tint: Tint })[];
  rugs: (Rect & { tint: Tint; round?: true })[];
};

export type Building = {
  world: World;
  stations: Station[];
  /** Its rooms' floors, two to four of them, and the rugs on them. */
  decor: Decor;
  /** The box that is on no map, if this building has one. */
  surprise: { x: number; y: number; w: number; h: number } | null;
};

export type Rect = { x: number; y: number; w: number; h: number };
/** A room as cells: columns c0 up to c1 and rows r0 up to r1, rows counted from the bottom. */
type Room = { c0: number; c1: number; r0: number; r1: number };
/** A wall between two rooms, along the line `at` cells from the left (or from the bottom), from cell `from` to cell `to`, with its doorway. */
type Inner = { way: "up" | "across"; at: number; from: number; to: number; door: [number, number] };

const mm = (value: number): number => Math.round(value * 1000) / 1000;
const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.min(items.length - 1, Math.floor(rng.next() * items.length))];
/** A whole number from `low` to `high`, both included. */
const whole = (rng: Rng, low: number, high: number): number => low + Math.min(high - low, Math.floor(rng.next() * (high - low + 1)));

/** How far apart two upright rectangles are, edge to edge. 0 when they touch or overlap. */
function rectGap(a: Rect, b: Rect): number {
  const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
  const dy = Math.abs(a.y - b.y) - (a.h + b.h) / 2;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
}
const pointGap = (r: Rect, p: Vec2): number => rectGap(r, { x: p.x, y: p.y, w: 0, h: 0 });

/** The shapes a building can have: two rooms, one of them cut in two again, three in a row, or both sides cut in two. */
const SHAPES = ["two", "side", "side", "row", "four"] as const;
type Shape = (typeof SHAPES)[number];

/** How the rooms lie, in cells. Null when this shape does not fit the walls drawn. */
function layout(rng: Rng, kind: Shape, cols: number, rows: number): { rooms: Room[]; inner: Omit<Inner, "door">[] } | null {
  const least = Math.round(BUILDING.room / BUILDING.cell);
  const cut = (length: number): number | null => (length < 2 * least ? null : whole(rng, least, length - least));
  if (kind === "row") {
    // Three rooms in a row.
    if (cols < 3 * least) return null;
    const a = whole(rng, least, cols - 2 * least);
    const b = whole(rng, a + least, cols - least);
    return {
      rooms: [{ c0: 0, c1: a, r0: 0, r1: rows }, { c0: a, c1: b, r0: 0, r1: rows }, { c0: b, c1: cols, r0: 0, r1: rows }],
      inner: [{ way: "up", at: a, from: 0, to: rows }, { way: "up", at: b, from: 0, to: rows }],
    };
  }
  const at = cut(cols);
  if (at === null) return null;
  const inner: Omit<Inner, "door">[] = [{ way: "up", at, from: 0, to: rows }];
  const sides: Room[] = [{ c0: 0, c1: at, r0: 0, r1: rows }, { c0: at, c1: cols, r0: 0, r1: rows }];
  if (kind === "two") return { rooms: sides, inner };
  // One side of the building, or both, is cut in two again.
  const split = kind === "four" ? [0, 1] : [whole(rng, 0, 1)];
  const rooms: Room[] = [];
  for (const side of [0, 1]) {
    const room = sides[side];
    const across = split.includes(side) ? cut(rows) : null;
    if (split.includes(side) && across === null) return null;
    if (across === null) rooms.push(room);
    else {
      rooms.push({ ...room, r1: across }, { ...room, r0: across });
      inner.push({ way: "across", at: across, from: room.c0, to: room.c1 });
    }
  }
  return { rooms, inner };
}

/** What is settled about a building before it is laid out: its shape, how the rover comes to the table and leaves the shelf, and whether a box stands on the floor. */
type Kind = { shape: Shape; aside: boolean; back: boolean; box: boolean };

type Side = "left" | "right" | "bottom" | "top";
const SIDES: readonly Side[] = ["left", "right", "bottom", "top"];

/** One try at a building. Null when the pieces drawn do not fit together. */
function draw(rng: Rng, kind: Kind): Building | null {
  const B = BUILDING;
  const cells = (length: number): number => Math.round(length / B.cell);
  const cols = whole(rng, cells(B.width[0]), cells(B.width[1]));
  const rows = whole(rng, cells(B.height[0]), cells(B.height[1]));
  const bounds = { minX: mm((-cols * B.cell) / 2), maxX: mm((cols * B.cell) / 2), minY: mm((-rows * B.cell) / 2), maxY: mm((rows * B.cell) / 2) };
  const X = (col: number): number => bounds.minX + col * B.cell;
  const Y = (row: number): number => bounds.minY + row * B.cell;

  const plan = layout(rng, kind.shape, cols, rows);
  if (!plan) return null;
  // Where another wall meets this one there can be no doorway.
  const inner: Inner[] = [];
  for (const wall of plan.inner) {
    const meets = plan.inner.filter((other) => other !== wall && other.way !== wall.way && (other.from === wall.at || other.to === wall.at)).map((other) => other.at);
    const width = pick(rng, B.doorway);
    const places: number[] = [];
    for (let from = wall.from + B.fromCorner; from + width <= wall.to - B.fromCorner; from++) {
      if (meets.every((at) => at <= from - B.fromCorner || at >= from + width + B.fromCorner)) places.push(from);
    }
    if (places.length === 0) return null;
    const from = pick(rng, places);
    inner.push({ ...wall, door: [from, from + width] });
  }

  const thick = B.wall;
  const bar = (wall: Inner, from: number, to: number): Rect =>
    wall.way === "up" ? { x: mm(X(wall.at)), y: mm((Y(from) + Y(to)) / 2), w: thick, h: mm(Y(to) - Y(from)) } : { x: mm((X(from) + X(to)) / 2), y: mm(Y(wall.at)), w: mm(X(to) - X(from)), h: thick };
  const walls: Rect[] = inner.flatMap((wall) => [bar(wall, wall.from, wall.door[0]), bar(wall, wall.door[1], wall.to)]);
  const doorways: Rect[] = inner.map((wall) => bar(wall, wall.door[0], wall.door[1]));
  const pieces: Rect[] = [];

  /** A room's floor, between the faces of its walls. */
  const floorOf = (room: Room) => ({
    minX: X(room.c0) + (room.c0 === 0 ? 0 : thick / 2),
    maxX: X(room.c1) - (room.c1 === cols ? 0 : thick / 2),
    minY: Y(room.r0) + (room.r0 === 0 ? 0 : thick / 2),
    maxY: Y(room.r1) - (room.r1 === rows ? 0 : thick / 2),
  });

  /** A station against a wall of a room, with its dock in the middle of a cell. `reach` is how far the furniture runs to each side of the dock. */
  const station = (room: Room, id: Station["id"], back: number, ahead: number): { rect: Rect; station: Station } | null => {
    const side = pick(rng, SIDES);
    const floor = floorOf(room);
    const upright = side === "left" || side === "right";
    const [low, high] = upright ? [room.r0, room.r1] : [room.c0, room.c1];
    const cell = whole(rng, low + 1, high - 2);
    const middle = upright ? Y(cell) + B.cell / 2 : X(cell) + B.cell / 2;
    // The dock is in the middle of a cell, the fifth from the wall, and the furniture fills the room between its edge and the wall.
    const out = 4.5 * B.cell;
    const thickness = { left: floor.minX - X(room.c0), right: X(room.c1) - floor.maxX, bottom: floor.minY - Y(room.r0), top: Y(room.r1) - floor.maxY }[side];
    const deep = out - DOCKING.edge - thickness;
    // The rover faces so that the wall is on its right.
    const at: Record<Side, { dock: Pose; rect: Rect }> = {
      right: { dock: { x: X(room.c1) - out, y: middle, theta: Math.PI / 2 }, rect: { x: floor.maxX - deep / 2, y: middle + (ahead - back) / 2, w: deep, h: back + ahead } },
      left: { dock: { x: X(room.c0) + out, y: middle, theta: -Math.PI / 2 }, rect: { x: floor.minX + deep / 2, y: middle + (back - ahead) / 2, w: deep, h: back + ahead } },
      top: { dock: { x: middle, y: Y(room.r1) - out, theta: Math.PI }, rect: { x: middle + (back - ahead) / 2, y: floor.maxY - deep / 2, w: back + ahead, h: deep } },
      bottom: { dock: { x: middle, y: Y(room.r0) + out, theta: 0 }, rect: { x: middle + (ahead - back) / 2, y: floor.minY + deep / 2, w: back + ahead, h: deep } },
    };
    const { dock, rect } = at[side];
    const e = 1e-6;
    if (rect.x - rect.w / 2 < floor.minX - e || rect.x + rect.w / 2 > floor.maxX + e || rect.y - rect.h / 2 < floor.minY - e || rect.y + rect.h / 2 > floor.maxY + e) return null;
    if (doorways.some((door) => rectGap(door, rect) < B.apart - e)) return null;
    const pose = { x: mm(dock.x), y: mm(dock.y), theta: Number(dock.theta.toFixed(3)) };
    const open = [...walls, ...pieces].every((other) => pointGap(other, pose) >= B.open - e) && pose.x - bounds.minX >= B.open - e && bounds.maxX - pose.x >= B.open - e && pose.y - bounds.minY >= B.open - e && bounds.maxY - pose.y >= B.open - e;
    if (!open) return null;
    return { rect: { x: mm(rect.x), y: mm(rect.y), w: mm(rect.w), h: mm(rect.h) }, station: { id, dock: pose } };
  };

  const order = plan.rooms.map((room, i) => ({ room, i, key: rng.next() })).sort((a, b) => a.key - b.key);
  const [shelfRoom, tableRoom] = order;
  // The package stands somewhere along the shelf, with at least 0.15 m of shelf to either side of it.
  const length = whole(rng, cells(B.shelf[0]), cells(B.shelf[1])) * B.cell;
  const back = 0.15 + whole(rng, 0, cells(length - 0.3)) * B.cell;
  const shelf = station(shelfRoom.room, "shelf", mm(back), mm(length - back));
  if (!shelf) return null;
  pieces.push(shelf.rect);
  const table = station(tableRoom.room, "table", B.table / 2, B.table / 2);
  if (!table) return null;
  pieces.push(table.rect);
  const stations = [shelf.station, table.station];
  const docks = stations.map((one) => one.dock);

  // Furniture: against a wall, or far enough from it to drive behind.
  const obstacles: Obstacle[] = [
    ...walls.map((wall): Obstacle => ({ kind: "rect", ...wall, label: "Wall" })),
    { kind: "rect", ...shelf.rect, label: "Bookshelf" },
    { kind: "rect", ...table.rect, label: "Drop table" },
  ];
  const clearOf = (rect: Rect, room: Room): boolean => {
    const floor = floorOf(room);
    const gaps = [rect.x - rect.w / 2 - floor.minX, floor.maxX - rect.x - rect.w / 2, rect.y - rect.h / 2 - floor.minY, floor.maxY - rect.y - rect.h / 2];
    if (gaps.some((gap) => gap < -1e-6 || (gap > 0.005 && gap < B.apart - 1e-6))) return false;
    return pieces.every((other) => rectGap(rect, other) >= B.apart - 1e-6) && doorways.every((door) => rectGap(rect, door) >= B.apart - 1e-6) && docks.every((dock) => pointGap(rect, dock) >= B.apart - 1e-6);
  };
  for (const { room } of order) {
    const count = whole(rng, 0, B.pieces);
    for (let n = 0; n < count; n++) {
      const piece = pick(rng, ["cabinet", "table", "pillar", "box"] as const);
      const side = pick(rng, SIDES);
      const floor = floorOf(room);
      const upright = side === "left" || side === "right";
      const size = piece === "cabinet" ? (upright ? { w: 0.3, h: 0.5 } : { w: 0.5, h: 0.3 }) : piece === "table" ? { w: 0.45, h: 0.4 } : piece === "pillar" ? { w: 0.14, h: 0.14 } : { w: 0.3, h: 0.3 };
      for (let tries = 0; tries < 12; tries++) {
        // A cabinet and a box stand against a wall; a table and a pillar are out on the floor.
        const at = { x: rng.range(floor.minX + size.w / 2, floor.maxX - size.w / 2), y: rng.range(floor.minY + size.h / 2, floor.maxY - size.h / 2) };
        if (piece === "cabinet" || piece === "box") {
          if (side === "left") at.x = floor.minX + size.w / 2;
          else if (side === "right") at.x = floor.maxX - size.w / 2;
          else if (side === "bottom") at.y = floor.minY + size.h / 2;
          else at.y = floor.maxY - size.h / 2;
        }
        const rect = { x: Math.round(at.x * 1000) / 1000, y: Math.round(at.y * 1000) / 1000, ...size };
        if (!clearOf(rect, room)) continue;
        pieces.push(rect);
        if (piece === "pillar") obstacles.push({ kind: "circle", x: rect.x, y: rect.y, r: 0.07, label: "Pillar" });
        else if (piece === "table") {
          for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) obstacles.push({ kind: "circle", x: mm(rect.x + i * 0.2), y: mm(rect.y + j * 0.175), r: 0.025, ...(i === 1 && j === 1 ? { label: "Table" } : {}) });
        } else obstacles.push({ kind: "rect", ...rect, label: piece === "cabinet" ? "Cabinet" : "Box" });
        break;
      }
    }
  }

  // The start: a room with neither station where there is one, on open floor, facing any way.
  const empty = order.slice(2);
  const room = empty.length > 0 ? pick(rng, empty).room : pick(rng, [shelfRoom.room, tableRoom.room]);
  const floor = floorOf(room);
  const solids: Rect[] = [...walls, ...pieces];
  let start: Pose | null = null;
  for (let tries = 0; tries < 40 && !start; tries++) {
    const at = { x: Math.round(rng.range(floor.minX + B.start, floor.maxX - B.start) * 100) / 100, y: Math.round(rng.range(floor.minY + B.start, floor.maxY - B.start) * 100) / 100 };
    if (solids.every((other) => pointGap(other, at) >= B.start) && docks.every((dock) => Math.hypot(dock.x - at.x, dock.y - at.y) >= 0.4)) start = { ...at, theta: Math.round(rng.range(-Math.PI, Math.PI) * 100) / 100 };
  }
  if (!start) return null;

  const world: World = {
    bounds,
    obstacles,
    goals: stationGoals(stations),
    start,
  };
  const known = gridFromWorld(world, B.cell);
  const grown = inflate(known, B.cell);
  const stops = [start, docks[0], docks[1]];
  const there = planned(grown, start, docks[0]);
  const on = planned(grown, docks[0], docks[1]);
  if (!there || !on) return null;
  if (alongEnd(there, docks[0]) < B.straight || ahead(on, docks[0]) < 0 !== kind.back) return null;
  if (kind.aside ? alongEnd(on, docks[1]) > 0 : alongEnd(on, docks[1]) < B.straight) return null;

  // In about half the buildings, a box on the floor that nobody put on the map.
  let surprise: Rect | null = null;
  if (kind.box) {
    const side = B.surprise.side;
    for (let tries = 0; tries < 60 && !surprise; tries++) {
      const rect = { x: mm(X(whole(rng, 1, cols - 1))), y: mm(Y(whole(rng, 1, rows - 1))), w: side, h: side };
      if (rect.x - side / 2 - bounds.minX < B.apart || bounds.maxX - rect.x - side / 2 < B.apart || rect.y - side / 2 - bounds.minY < B.apart || bounds.maxY - rect.y - side / 2 < B.apart) continue;
      if (solids.some((other) => rectGap(rect, other) < B.surprise.apart - 1e-6) || doorways.some((door) => rectGap(rect, door) < B.surprise.apart - 1e-6)) continue;
      if (stops.some((stop) => pointGap(rect, stop) < B.surprise.apart - 1e-6)) continue;
      // It must be possible to drive round it.
      const withBox = gridFromWorld({ ...world, obstacles: [...obstacles, { kind: "rect", ...rect }] }, B.cell);
      if (joined(inflate(withBox, B.cell), stops)) surprise = rect;
    }
    // There from the start, and on no map: that is what an `appears` of 0 says.
    if (surprise) obstacles.push({ kind: "rect", ...surprise, label: "Box", appears: 0 });
  }
  const rooms = plan.rooms.map((one): Rect => {
    const floor = floorOf(one);
    return { x: mm((floor.minX + floor.maxX) / 2), y: mm((floor.minY + floor.maxY) / 2), w: mm(floor.maxX - floor.minX), h: mm(floor.maxY - floor.minY) };
  });
  return { world, stations, decor: { rooms: rooms.map((one) => ({ ...one, tint: "sand" })), rugs: [] }, surprise };
}

/** Furniture that takes up the same floor and can stand in for the pieces of chapter 8's flat, so that no two buildings look alike. */
const LOOKS: Record<string, readonly string[]> = { Cabinet: ["Cabinet", "Sofa"], Box: ["Armchair", "Box"], Pillar: ["Pillar", "Plant", "Plant"] };
const TINTS: readonly Tint[] = ["sand", "sky", "mint", "rose"];

/**
 * Colour a building in: which piece is a sofa and which a cabinet, each room's floor, and a rug where there is room for
 * one. It draws from random numbers of its own, so nothing here moves a wall, a dock or the start.
 */
function furnish(rng: Rng, made: Building): Building {
  const obstacles = made.world.obstacles.map((o): Obstacle => {
    const looks = o.appears === undefined && o.label ? LOOKS[o.label] : undefined;
    return looks ? { ...o, label: pick(rng, looks) } : o;
  });
  const first = whole(rng, 0, TINTS.length - 1);
  const rooms = made.decor.rooms.map((room, i) => ({ ...room, tint: TINTS[(first + i) % TINTS.length] }));
  const things = obstacles.flatMap((o): Rect[] => (o.kind === "rect" ? [o] : o.kind === "circle" ? [{ x: o.x, y: o.y, w: 2 * o.r, h: 2 * o.r }] : []));
  const rugs: Decor["rugs"] = [];
  for (const [i, room] of rooms.entries()) {
    for (let tries = 0; tries < 30; tries++) {
      const round = rng.next() < 0.35;
      const w = round ? 0.44 : pick(rng, [0.4, 0.5, 0.6]);
      const h = round ? 0.44 : pick(rng, [0.4, 0.5, 0.6]);
      const spare = { x: room.w - w - 0.16, y: room.h - h - 0.16 };
      if (spare.x < 0 || spare.y < 0) continue;
      const rug = { x: mm(room.x + (rng.next() - 0.5) * spare.x), y: mm(room.y + (rng.next() - 0.5) * spare.y), w, h };
      if (things.some((thing) => rectGap(thing, rug) < 0.05) || made.stations.some(({ dock }) => pointGap(rug, dock) < 0.16)) continue;
      rugs.push({ ...rug, tint: TINTS[(first + i + 1 + whole(rng, 0, 1)) % TINTS.length], ...(round ? { round } : {}) });
      break;
    }
  }
  return { ...made, world: { ...made.world, obstacles }, decor: { rooms, rugs } };
}

/**
 * The route the course's own `astar` (lesson 8.3) finds from one place to another over a grown map: up, down and
 * sideways, the smallest steps-so-far-plus-guess first; on a tie the smaller guess, then the column furthest left, then
 * the row nearest the top. Which of many equally short routes it takes decides which way a rover faces at a dock.
 */
export function planned(grid: Grid, from: Vec2, to: Vec2): Vec2[] | null {
  const { cols, rows } = grid;
  const a = cellOf(grid, from);
  const b = cellOf(grid, to);
  if (isBlocked(grid, a.col, a.row) || isBlocked(grid, b.col, b.row)) return null;
  const guess = (col: number, row: number): number => Math.abs(col - b.col) + Math.abs(row - b.row);
  const cost = new Int32Array(cols * rows).fill(-1);
  const came = new Int32Array(cols * rows).fill(-1);
  // What sorts the frontier, as one number: priority, guess, column, row from the top.
  const heap: number[] = [];
  const key = (col: number, row: number, steps: number): number => (((steps + guess(col, row)) * 256 + guess(col, row)) * 256 + col) * 256 + (rows - 1 - row);
  const swap = (i: number, j: number): void => {
    [heap[i], heap[j]] = [heap[j], heap[i]];
  };
  const push = (value: number): void => {
    heap.push(value);
    for (let i = heap.length - 1; i > 0 && heap[i] < heap[(i - 1) >> 1]; i = (i - 1) >> 1) swap(i, (i - 1) >> 1);
  };
  const pop = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      for (let i = 0; ; ) {
        const small = [2 * i + 1, 2 * i + 2].filter((c) => c < heap.length).reduce((best, c) => (heap[c] < heap[best] ? c : best), i);
        if (small === i) break;
        swap(i, small);
        i = small;
      }
    }
    return top;
  };
  cost[cellIndex(grid, a.col, a.row)] = 0;
  push(key(a.col, a.row, 0));
  while (heap.length > 0) {
    const top = pop();
    const row = rows - 1 - (top % 256);
    const col = Math.floor(top / 256) % 256;
    const here = cellIndex(grid, col, row);
    const steps = Math.floor(top / 256 ** 3) - guess(col, row);
    if (steps > cost[here]) continue;
    if (col === b.col && row === b.row) {
      const cells: Vec2[] = [];
      for (let i = here; i >= 0; i = came[i]) cells.push(centreOf(grid, i % cols, Math.floor(i / cols)));
      return cells.reverse();
    }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (isBlocked(grid, col + dc, row + dr)) continue;
      const next = cellIndex(grid, col + dc, row + dr);
      if (cost[next] >= 0 && steps + 1 >= cost[next]) continue;
      cost[next] = steps + 1;
      came[next] = here;
      push(key(col + dc, row + dr, steps + 1));
    }
  }
  return null;
}

/** How a step of a route goes, seen from a heading: 1 along it, -1 the opposite way, 0 to the side. */
const goes = (from: Vec2, to: Vec2, theta: number): number => Math.round(((to.x - from.x) * Math.cos(theta) + (to.y - from.y) * Math.sin(theta)) / Math.hypot(to.x - from.x, to.y - from.y));

/** How many of a route's last steps, one after another up to its end, go the dock's way. */
export function alongEnd(route: readonly Vec2[], dock: Pose): number {
  let n = 0;
  while (n < route.length - 1 && goes(route[route.length - 2 - n], route[route.length - 1 - n], dock.theta) === 1) n++;
  return n;
}

/** Whether a route sets off from a dock forwards (1), to the side (0) or back the way the rover came (-1). */
export const ahead = (route: readonly Vec2[], dock: Pose): number => (route.length < 2 ? 0 : goes(route[0], route[1], dock.theta));

/** True when a planner can get from the first of these places to every other, over the free cells of a grown map, without cutting corners. */
export function joined(grid: Grid, places: readonly Vec2[]): boolean {
  const cells = places.map((place) => cellOf(grid, place));
  if (cells.some(({ col, row }) => isBlocked(grid, col, row))) return false;
  const seen = new Uint8Array(grid.cols * grid.rows);
  const queue = [cells[0]];
  seen[cellIndex(grid, cells[0].col, cells[0].row)] = 1;
  while (queue.length > 0) {
    const { col, row } = queue.pop()!;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = col + dc;
      const r = row + dr;
      if (isBlocked(grid, c, r) || seen[cellIndex(grid, c, r)]) continue;
      seen[cellIndex(grid, c, r)] = 1;
      queue.push({ col: c, row: r });
    }
  }
  return cells.every(({ col, row }) => seen[cellIndex(grid, col, row)] === 1);
}

/** How often a seed may try. No seed below 1,000 needs more than half of it. */
const TRIES = 20000;

/** The building a seed makes. Null when its tries make none that fits together. */
export function building(seed: number): Building | null {
  const rng = createRng(Math.max(1, Math.floor(seed)) * 6101 + 29);
  // What kind of building it is is drawn once: some kinds are harder to fit together, and would otherwise be rare.
  const kind: Kind = { shape: pick(rng, SHAPES), aside: rng.next() < BUILDING.aside, back: rng.next() < BUILDING.back, box: rng.next() < BUILDING.surprise.chance };
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const made = draw(rng, kind);
    if (made) return furnish(createRng(Math.max(1, Math.floor(seed)) * 7919 + 11), made);
  }
  return null;
}

/** What a thing is called when the rover runs into it. A label not listed here is said as it is written. */
const NAMES: Record<string, string> = { Bookshelf: "the bookshelf", "Drop table": "the drop table", Table: "a table leg", Cabinet: "a cabinet", Sofa: "a sofa", Armchair: "an armchair", Pillar: "a pillar", Plant: "a plant", Box: "a box", Wall: "a wall" };

/** The thing nearest a rover that has just touched something, by name: "the bookshelf", "a door frame". */
export function touchedThing(world: World, at: Vec2): string {
  const b = world.bounds;
  let best = Math.min(at.x - b.minX, b.maxX - at.x, at.y - b.minY, b.maxY - at.y);
  let name = "a wall";
  const rects = world.obstacles.flatMap((o) => (o.kind === "rect" ? [o] : []));
  for (const o of world.obstacles) {
    if (o.kind === "wall") continue;
    const gap = o.kind === "circle" ? Math.hypot(at.x - o.x, at.y - o.y) - o.r : pointGap(o, at);
    if (gap >= best) continue;
    best = gap;
    // The legs of a table have one label between them.
    name = o.appears === 0 ? "the box that isn't on the map" : (NAMES[o.label ?? (o.kind === "circle" ? "Table" : "")] ?? (o.label ? `“${o.label}”` : "something"));
    if (o.kind !== "rect" || o.label !== "Wall") continue;
    // The end of a wall that meets nothing is the side of a doorway.
    const upright = o.h > o.w;
    for (const end of [-1, 1]) {
      const tip = upright ? { x: o.x, y: o.y + (end * o.h) / 2 } : { x: o.x + (end * o.w) / 2, y: o.y };
      const free = Math.min(tip.x - b.minX, b.maxX - tip.x, tip.y - b.minY, b.maxY - tip.y) > 0.02 && rects.every((other) => other === o || pointGap(other, tip) > 0.02);
      if (free && Math.hypot(at.x - tip.x, at.y - tip.y) < 0.15) name = "a door frame";
    }
  }
  return name;
}
