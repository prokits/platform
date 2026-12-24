import { CORRIDOR_ROUTES, COURSE_SCENES } from "@/lib/python/course-scenes";
import type { Corridor } from "./corridor";

/** The course's corridors, ready to drive: each room of `CORRIDOR_ROUTES` with its middle line. */

export type CorridorName = "corridor-loop" | "corridor-l";
/** Which way round: the scene as named, or its `-clockwise` twin. */
export type Way = "anticlockwise" | "clockwise";

const build = (name: keyof typeof CORRIDOR_ROUTES): Corridor => {
  const scene = COURSE_SCENES[name];
  return { name, title: scene.title, world: scene.world, route: CORRIDOR_ROUTES[name], noise: scene.noise?.range ?? 0 };
};

const ALL: Record<CorridorName, Record<Way, Corridor>> = {
  "corridor-loop": { anticlockwise: build("corridor-loop"), clockwise: build("corridor-loop-clockwise") },
  "corridor-l": { anticlockwise: build("corridor-l"), clockwise: build("corridor-l-clockwise") },
};

export const CORRIDOR_NAMES = Object.keys(ALL) as CorridorName[];

export const corridorOf = (name: CorridorName, way: Way = "anticlockwise"): Corridor => ALL[name][way];
