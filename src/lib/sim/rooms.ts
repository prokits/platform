/**
 * Rooms for the robot vacuum of lesson 6.5, made from a seed (widgets.md S16). The same seed always makes the
 * same room. No React and no Python.
 *
 * A room is a walled rectangle with a box near one wall, perhaps a second box out on the floor, one or two stools,
 * and the top of a staircase along one wall: a stretch where the floor ends. The rover starts on its dock in the
 * bottom-left corner.
 */
import { coverGrid } from "./coverage";
import { type Pose } from "./diffdrive";
import { type Rng, createRng } from "./rng";
import { type Drop, type Obstacle, type World, room } from "./world";

/** What the generator draws from. Lengths in metres. */
export const VACUUM_ROOM = {
  widths: [2.4, 2.6, 2.8, 3.0],
  heights: [2.0, 2.2, 2.4],
  /** The box by the wall: how long it is along the wall, how deep, and how far from the wall it stands. */
  box: { length: [0.6, 1.0], depth: [0.25, 0.4], gap: 0.3 },
  /** The box out on the floor, in about half the rooms: each side, and how far it keeps from every wall. */
  island: { side: [0.3, 0.6], fromWalls: 0.5 },
  /** A stool: four legs at the corners of a square this wide, each of this radius. Between two legs is 15 cm; the rover is 18 cm wide. */
  stool: { size: 0.19, leg: 0.02, fromWalls: 0.3 },
  /** Furniture keeps this far apart, edge to edge, so the rover fits between any two pieces. */
  apart: 0.3,
  /** The stairs: how long the drop is along its wall, how deep, how far it keeps from furniture and from the start. */
  stairs: { length: [0.6, 0.9], depth: 0.3, fromFurniture: 0.35, fromStart: 0.6 },
  /** The start, which is also the dock: this far from the left wall and from the bottom wall, facing 0.5 rad. */
  start: { inset: 0.35, theta: 0.5 },
  /** Furniture keeps this far from the start, edge to centre. */
  fromStart: 0.35,
  /** A room is kept only if the rover can reach this share of the floor it could stand on. */
  reachable: 0.97,
} as const;

type Rect = { x: number; y: number; w: number; h: number };

/** How far apart two upright rectangles are, edge to edge. 0 when they touch or overlap. */
function rectGap(a: Rect, b: Rect): number {
  const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
  const dy = Math.abs(a.y - b.y) - (a.h + b.h) / 2;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
}

/** How far a point is from an upright rectangle. 0 inside it. */
function pointGap(r: Rect, x: number, y: number): number {
  return Math.hypot(Math.max(Math.abs(x - r.x) - r.w / 2, 0), Math.max(Math.abs(y - r.y) - r.h / 2, 0));
}

/** To the millimetre: sums of centimetres should not end in ...0000001. */
const mm = (value: number): number => Math.round(value * 1000) / 1000;
const tidy = (r: Rect): Rect => ({ x: mm(r.x), y: mm(r.y), w: mm(r.w), h: mm(r.h) });

/** A number between two ends, rounded to the centimetre so a room can be written down. */
const between = (rng: Rng, [lo, hi]: readonly [number, number] | readonly number[]): number => Math.round(rng.range(lo, hi) * 100) / 100;
const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.min(items.length - 1, Math.floor(rng.next() * items.length))];

type Wall = "bottom" | "right" | "top" | "left";
const WALLS: readonly Wall[] = ["bottom", "right", "top", "left"];

/**
 * A rectangle `along` long and `deep` deep standing `gap` from a wall, its middle `at` along the wall
 * (x for the bottom and top walls, y for the side walls).
 */
function byWall(wall: Wall, W: number, H: number, along: number, deep: number, gap: number, at: number): Rect {
  switch (wall) {
    case "bottom":
      return tidy({ x: at, y: -H / 2 + gap + deep / 2, w: along, h: deep });
    case "top":
      return tidy({ x: at, y: H / 2 - gap - deep / 2, w: along, h: deep });
    case "left":
      return tidy({ x: -W / 2 + gap + deep / 2, y: at, w: deep, h: along });
    case "right":
      return tidy({ x: W / 2 - gap - deep / 2, y: at, w: deep, h: along });
  }
}

/** The four legs of a stool centred on (x, y). */
export function stoolLegs(x: number, y: number): Obstacle[] {
  const h = VACUUM_ROOM.stool.size / 2;
  const r = VACUUM_ROOM.stool.leg;
  return [
    { kind: "circle", x: x - h, y: y - h, r, label: "Stool" },
    { kind: "circle", x: x - h, y: y + h, r, label: "Stool" },
    { kind: "circle", x: x + h, y: y - h, r, label: "Stool" },
    { kind: "circle", x: x + h, y: y + h, r, label: "Stool" },
  ];
}

/** One try at a room. Null when the pieces drawn do not fit together. */
function draw(rng: Rng): World | null {
  const G = VACUUM_ROOM;
  const W = pick(rng, G.widths);
  const H = pick(rng, G.heights);
  const start: Pose = { x: mm(-W / 2 + G.start.inset), y: mm(-H / 2 + G.start.inset), theta: G.start.theta };
  const furniture: Rect[] = [];
  const fits = (r: Rect, fromWalls: number): boolean =>
    r.x - r.w / 2 >= -W / 2 + fromWalls - 1e-9 &&
    r.x + r.w / 2 <= W / 2 - fromWalls + 1e-9 &&
    r.y - r.h / 2 >= -H / 2 + fromWalls - 1e-9 &&
    r.y + r.h / 2 <= H / 2 - fromWalls + 1e-9 &&
    pointGap(r, start.x, start.y) >= G.fromStart &&
    furniture.every((other) => rectGap(r, other) >= G.apart - 1e-9);

  // The box by a wall, with a gap behind it that the rover fits into.
  const wall = pick(rng, WALLS);
  const length = between(rng, G.box.length);
  const depth = between(rng, G.box.depth);
  const run = wall === "bottom" || wall === "top" ? W : H;
  const reach = run / 2 - G.box.gap - length / 2;
  if (reach < 0) return null;
  const box = byWall(wall, W, H, length, depth, G.box.gap, between(rng, [-reach, reach]));
  if (!fits(box, G.box.gap)) return null;
  furniture.push(box);
  const obstacles: Obstacle[] = [{ kind: "rect", ...box, label: "Box" }];

  // In about half the rooms, a second box out on the floor.
  if (rng.next() < 0.5) {
    const w = between(rng, G.island.side);
    const h = between(rng, G.island.side);
    let placed: Rect | null = null;
    for (let tries = 0; tries < 30 && !placed; tries++) {
      const r = { x: between(rng, [-W / 2 + G.island.fromWalls + w / 2, W / 2 - G.island.fromWalls - w / 2]), y: between(rng, [-H / 2 + G.island.fromWalls + h / 2, H / 2 - G.island.fromWalls - h / 2]), w, h };
      if (fits(r, G.island.fromWalls)) placed = r;
    }
    if (!placed) return null;
    furniture.push(placed);
    obstacles.push({ kind: "rect", ...placed, label: "Box" });
  }

  // One or two stools.
  const stools = rng.next() < 0.5 ? 1 : 2;
  const seat = G.stool.size + 2 * G.stool.leg;
  for (let i = 0; i < stools; i++) {
    let placed: Rect | null = null;
    for (let tries = 0; tries < 40 && !placed; tries++) {
      const r = { x: between(rng, [-W / 2 + G.stool.fromWalls + seat / 2, W / 2 - G.stool.fromWalls - seat / 2]), y: between(rng, [-H / 2 + G.stool.fromWalls + seat / 2, H / 2 - G.stool.fromWalls - seat / 2]), w: seat, h: seat };
      if (fits(r, G.stool.fromWalls)) placed = r;
    }
    if (!placed) return null;
    furniture.push(placed);
    obstacles.push(...stoolLegs(placed.x, placed.y));
  }

  // The top of the stairs, along a wall: clear of the furniture and well away from the dock.
  let stairs: Drop | null = null;
  for (let tries = 0; tries < 40 && !stairs; tries++) {
    const side = pick(rng, WALLS);
    const long = between(rng, G.stairs.length);
    const span = (side === "bottom" || side === "top" ? W : H) / 2 - long / 2;
    const r = byWall(side, W, H, long, G.stairs.depth, 0, between(rng, [-span, span]));
    if (pointGap(r, start.x, start.y) < G.stairs.fromStart) continue;
    if (furniture.some((piece) => rectGap(r, piece) < G.stairs.fromFurniture - 1e-9)) continue;
    stairs = { ...r, label: "Stairs" };
  }
  if (!stairs) return null;

  const world: World = {
    bounds: room(W, H),
    obstacles,
    drops: [stairs],
    goals: [{ id: "dock", x: start.x, y: start.y, r: 0.06, label: "Dock", noun: "dock" }],
    start,
  };
  // Nearly all the floor must be floor the rover can get to: no room hides a patch behind a gap it cannot pass.
  const grid = coverGrid(world);
  if (grid.free === 0 || grid.count / grid.free < G.reachable) return null;
  return world;
}

/**
 * The room a seed makes: 2.4 to 3.0 m long and 2.0 to 2.4 m wide, with the dock at its bottom-left. Null when two
 * hundred tries from this seed make no room that fits together, which no seed below 1,000 does.
 */
export function vacuumRoom(seed: number): World | null {
  const rng = createRng(Math.max(1, Math.floor(seed)) * 7919 + 17);
  for (let attempt = 0; attempt < 200; attempt++) {
    const world = draw(rng);
    if (world) return world;
  }
  return null;
}
