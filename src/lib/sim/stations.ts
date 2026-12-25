/**
 * Where a rover's arm can work (docs/curriculum/widgets.md, S29): a bookshelf with a package on its bottom shelf and a
 * drop table, each with a dock beside it. Parked on the dock and facing the dock's way, the rover has the station on its
 * right, within the reach of the arm of chapter 9.
 *
 * In here: how far a pose is from a dock, whether that counts as docked, and where the station is seen from the arm.
 * Metres and radians. No clock, no React and no Python.
 */
import { type Vec2 } from "@/lib/math/vec";
import { BENCH_ARM, type Solid } from "./bench-arm";
import type { Ground, Surroundings } from "./bench-sim";
import type { Pose } from "./diffdrive";
import type { Goal } from "./world";

export type StationId = "shelf" | "table";

export type Station = {
  /** What a program calls it: `task.stations["shelf"]`. */
  id: StationId;
  /** Where the rover's middle goes, and which way it faces: the station is then on its right. */
  dock: Pose;
};

export const DOCKING = {
  /** Docked: the rover's middle this near the dock spot, m, and its heading this near the dock's, rad (about 11°). */
  within: 0.05,
  turn: 0.2,
  /** Seen from the shoulder of a rover docked exactly: how far across the station's front edge is, and the package's middle, m. */
  edge: 0.175,
  package: 0.21,
  /** How deep a station is, m. */
  depth: 0.25,
  /** The bookshelf's books stand this far back from its front edge: the bottom shelf in front of them is clear above. */
  books: 0.15,
} as const;

/** The docks as goals of the room, for the picture and for `goal-reached` checks: in one is on the dock spot, facing any way. */
export const stationGoals = (stations: readonly Station[]): Goal[] =>
  stations.map(({ id, dock }) => ({ id, x: dock.x, y: dock.y, r: DOCKING.within, label: id === "shelf" ? "Shelf" : "Table", noun: "dock" }));

/** The rover's own deck, which the arm stands on: as wide as its body, level with the stations' surfaces, this high above the floor. */
export const ROVER_DECK = { half: 0.09, height: 0.07 } as const;
/** How high the books stand above the bottom shelf, m. */
export const BOOKS_HEIGHT = 0.17;

/** What the console calls each: "The arm touched the bookshelf." */
export const STATION_NAME: Record<StationId, string> = { shelf: "the bookshelf", table: "the table" };

/** Out to the rover's right: the way the arm reaches. */
export const rightOf = (theta: number): Vec2 => ({ x: Math.sin(theta), y: -Math.cos(theta) });
const aheadOf = (theta: number): Vec2 => ({ x: Math.cos(theta), y: Math.sin(theta) });

/** A place in the room as the arm on a rover sees it: `x` out to the right from the shoulder, `along` toward the rover's front. */
export function acrossFrom(pose: Pose, point: Vec2): { x: number; along: number } {
  const dx = point.x - pose.x;
  const dy = point.y - pose.y;
  const right = rightOf(pose.theta);
  const ahead = aheadOf(pose.theta);
  return { x: dx * right.x + dy * right.y, along: dx * ahead.x + dy * ahead.y };
}

/** The other way round: where in the room a place `x` across and `along` ahead is. */
export function placeAcross(pose: Pose, x: number, along: number): Vec2 {
  const right = rightOf(pose.theta);
  const ahead = aheadOf(pose.theta);
  return { x: pose.x + right.x * x + ahead.x * along, y: pose.y + right.y * x + ahead.y * along };
}

/** Where the package stands on the shelf: 0.21 m out from its dock. */
export const packageSpot = (shelf: Station): Vec2 => placeAcross(shelf.dock, DOCKING.package, 0);

export type Parked = {
  station: Station;
  /** How far the rover's middle is from the dock spot, m. */
  off: number;
  /** How far the rover is turned from the dock's heading, rad: positive to the left. */
  turn: number;
  /** Where the station's front edge is, m across from the shoulder. */
  edge: number;
  docked: boolean;
};

/** How a pose stands to one station's dock. */
export function parkedAt(station: Station, pose: Pose): Parked {
  const { dock } = station;
  const off = Math.hypot(pose.x - dock.x, pose.y - dock.y);
  const turn = Math.atan2(Math.sin(pose.theta - dock.theta), Math.cos(pose.theta - dock.theta));
  // The front edge runs along the dock's heading. Measured along the arm, it is a little further when the rover is turned.
  const right = rightOf(dock.theta);
  const nearer = (pose.x - dock.x) * right.x + (pose.y - dock.y) * right.y;
  const edge = (DOCKING.edge - nearer) / Math.max(0.2, Math.cos(turn));
  return { station, off, turn, edge, docked: off <= DOCKING.within + 1e-9 && Math.abs(turn) <= DOCKING.turn + 1e-9 };
}

/** The station whose dock is nearest. Null in a room with none. */
export function nearestDock(stations: readonly Station[], pose: Pose): Parked | null {
  let best: Parked | null = null;
  for (const station of stations) {
    const parked = parkedAt(station, pose);
    if (!best || parked.off < best.off) best = parked;
  }
  return best;
}

const FLOOR = BENCH_ARM.table.y - ROVER_DECK.height;
const DECK: Ground = { name: "the rover", from: -ROVER_DECK.half, to: ROVER_DECK.half };

/** What is round an arm on a rover: the rover's own deck and the floor, and the station it is parked at, if any, where it really is. */
export function surroundings(parked: Parked | null): Surroundings {
  const top = BENCH_ARM.table.y;
  const slab = (name: string, minX: number, maxX: number, minY: number, maxY: number): Solid => ({ name, shape: { kind: "rect", minX, maxX, minY, maxY } });
  const ground = [DECK];
  const solids = [slab("the rover", DECK.from, DECK.to, FLOOR + 0.01, top), slab("the floor", -1, 1, FLOOR - 0.05, FLOOR)];
  if (parked) {
    const name = STATION_NAME[parked.station.id];
    const back = parked.edge + DOCKING.depth;
    ground.push({ name, from: parked.edge, to: back });
    if (parked.station.id === "shelf") {
      solids.push(slab(name, parked.edge, back, FLOOR, top));
      solids.push(slab("the books", parked.edge + DOCKING.books, back, top, top + BOOKS_HEIGHT));
    } else solids.push(slab(name, parked.edge, back, top - BENCH_ARM.table.thick, top));
  }
  return { ground, solids, floor: FLOOR };
}

/** "0.42 m", or "4 cm" for something close. */
export const farText = (metres: number): string => (metres < 0.1 ? `${Math.max(1, Math.round(metres * 100))} cm` : `${metres.toFixed(2)} m`);
const degreesText = (radians: number): string => `${Math.round((Math.abs(radians) * 180) / Math.PI)}°`;

/** What keeps a rover from being docked, in a sentence. Null when it is docked. */
export function dockProblem(parked: Parked | null): string | null {
  if (!parked) return "There is no station in this room.";
  if (parked.docked) return null;
  const dock = `the ${parked.station.id}'s dock`;
  const turned = Math.abs(parked.turn) > DOCKING.turn;
  if (parked.off <= DOCKING.within) return `The rover is on ${dock}, but turned ${degreesText(parked.turn)} from the dock's heading.`;
  return `The rover is ${farText(parked.off)} from ${dock}${turned && parked.off < 0.3 ? `, and turned ${degreesText(parked.turn)} from the dock's heading` : ""}.`;
}
