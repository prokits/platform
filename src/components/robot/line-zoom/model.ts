/**
 * The line-sensor close-up's model: what each floor sensor reads as the rover sits across a strip of tape, and
 * the steering signal that comes of it. No React in here, so it can be tested by itself (scripts/test-line-zoom.mjs).
 *
 * The tape runs up the screen through x = 0 and the rover faces up it, so the rover's left is the screen's left
 * and the readings run left to right as they do in robot.line().
 */
import { DEFAULT_ROVER, type Pose, type RoverParams, type World, reflectanceAt, robotToWorld } from "@/lib/sim";

/** "dead": both outer sensors on floor with the tape between them. "slope": one is on the tape's near edge.
 *  "flat": one is fully on the tape. "cliff": it is sliding off the far edge. "lost": the tape is outside them both. */
export type Region = "dead" | "slope" | "flat" | "cliff" | "lost";

export const REGION_NAME: Record<Region, string> = { dead: "Dead zone", slope: "Slope", flat: "Flat stretch", cliff: "Cliff", lost: "Line lost" };

/** A floor with one straight strip of tape up the middle of it. */
export function tapeWorld(tapeWidth: number): World {
  return {
    bounds: { minX: -1, maxX: 1, minY: -1, maxY: 1 },
    walled: false,
    obstacles: [],
    tapes: [{ points: [{ x: 0, y: -1 }, { x: 0, y: 1 }], width: tapeWidth }],
    goals: [],
    start: { x: 0, y: 0, theta: Math.PI / 2 },
  };
}

/** The rover `offset` metres to the right of the tape's middle (negative: to its left), turned `angle` degrees to its left. */
export function poseAt(offset: number, angle: number): Pose {
  return { x: offset, y: 0, theta: Math.PI / 2 + (angle * Math.PI) / 180 };
}

/** Where each floor sensor is on the floor, left to right. */
export function sensorSpots(pose: Pose, params: RoverParams = DEFAULT_ROVER) {
  return params.lineSensors.map((s) => robotToWorld(pose, s));
}

/** What robot.line() returns there: left to right, 1 over bright floor, 0 over dark tape. */
export function readings(world: World, pose: Pose, params: RoverParams = DEFAULT_ROVER): number[] {
  return sensorSpots(pose, params).map((p) => reflectanceAt(world, p));
}

/**
 * The steering signal, from −1 to 1: the rightmost reading minus the leftmost, as the labs compute it
 * (`line[-1] - line[0]`). Positive means the tape is to the left: turn left.
 */
export function steering(line: number[]): number {
  return line[line.length - 1] - line[0];
}

/** Which part of the signal's curve the rover is on. */
export function regionOf(world: World, pose: Pose, params: RoverParams = DEFAULT_ROVER): Region {
  const spots = sensorSpots(pose, params);
  const line = spots.map((p) => reflectanceAt(world, p));
  const signal = Math.abs(line[line.length - 1] - line[0]);
  const left = spots[0].x;
  const right = spots[spots.length - 1].x;
  const between = Math.min(left, right) < 0 && Math.max(left, right) > 0;
  if (signal < 0.005) return between ? "dead" : "lost";
  if (signal > 0.995) return "flat";
  return between ? "slope" : "cliff";
}

/** The steering signal at every offset across a range, for the rover held at one angle. */
export function curve(world: World, angle: number, range: [number, number], points = 241, params: RoverParams = DEFAULT_ROVER): { x: number; signal: number }[] {
  const out: { x: number; signal: number }[] = [];
  for (let i = 0; i < points; i++) {
    const x = range[0] + ((range[1] - range[0]) * i) / (points - 1);
    out.push({ x, signal: steering(readings(world, poseAt(x, angle), params)) });
  }
  return out;
}
