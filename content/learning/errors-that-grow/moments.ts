import { type Corridor, CorridorDrive, DECISION, HOLD, SPEED } from "@/lib/learn/corridor";
import { corridorOf } from "@/lib/learn/corridors";
import { Driver, SAMPLE } from "@/lib/learn/driver";
import { type Job, gather, teachFrom } from "@/lib/learn/jobs";
import { INPUTS, WIDTH, askNetwork } from "@/lib/learn/network";
import { EMPTY_NOTEBOOK, type Take, rowsOf } from "@/lib/learn/notebook";
import { TELLING, startsOf } from "@/lib/learn/tests";
import type { Pose } from "@/lib/sim";

/** Step 2's run, from the engine the recorder runs on, a moment at a time. No React here. */

export const LOOP: Corridor = corridorOf("corridor-loop");

/** The run step 1 shows for the sample driver's network, of the 100 more starts, counted from 1. */
const START = 90;
/**
 * The rover is set down turned 36° toward the outer wall. By now it has straightened up, and its readings are within
 * 6 cm of an example's: from here on its mistakes are its own. s.
 */
export const STRAIGHT_AT = 0.45;

export type Moment = {
  t: number;
  pose: Pose;
  /** The turn the network asks for, and the one the sample driver would ask for here, rad/s to the left. */
  network: number;
  driver: number;
  /** How far apart the two are, rad/s. */
  miss: number;
  /** The reading that is furthest off in the most similar example, m. */
  unlike: number;
};

export type Growing = { laps: Take; moments: Moment[]; time: number; end: Pose };

/** The sample driver's network, taught from its three laps, drives until it touches the block. */
export function* watchItGrow(): Job<Growing> {
  const takes = yield* gather(EMPTY_NOTEBOOK, "corridor-loop", "laps");
  const { knobs } = yield* teachFrom(takes, { id: "laps", quiet: true });
  const rows = rowsOf(takes);
  const { start, seed } = startsOf("corridor-loop", TELLING)[START - 1];
  const drive = new CorridorDrive(LOOP, { start, seed });
  // The sample driver's rule for the place the rover is at now, without its slow reactions and its unsteady hand.
  const rule = new Driver(LOOP.route, 1, { ...SAMPLE, delay: 0, wobble: 0 });
  const moments: Moment[] = [];
  while (!drive.outcome()) {
    const seen = drive.look();
    const pose = { ...drive.rover.pose };
    const network = askNetwork(knobs, seen);
    const driver = rule.decide(pose);
    moments.push({ t: drive.time, pose, network, driver, miss: Math.abs(network - driver), unlike: unlike(rows, seen) });
    drive.steer(network);
    for (let k = 0; k < HOLD && !drive.outcome(); k++) drive.step();
  }
  return { laps: takes[0], moments, time: drive.time, end: { ...drive.rover.pose } };
}

/** How far off the most similar example is, m: the one whose worst reading is the least far off, as in lesson 10.2. */
function unlike(rows: ArrayLike<number>, seen: ArrayLike<number>): number {
  let best = Infinity;
  for (let n = 0; n < rows.length; n += WIDTH) {
    let off = 0;
    for (let i = 0; i < INPUTS; i++) off = Math.max(off, Math.abs(rows[n + i] - seen[i]));
    if (off < best) best = off;
  }
  return best;
}

/** The line the rover's middle would follow from here at a steady turn, x and y in turn, from `from` to `to` seconds on. */
export function wayOn({ x, y, theta }: Pose, turn: number, to: number, from = 0): number[] {
  const points: number[] = [];
  const count = Math.max(2, Math.ceil((to - from) / (DECISION / 2)));
  for (let i = 0; i <= count; i++) {
    const t = from + ((to - from) * i) / count;
    const now = theta + turn * t;
    const straight = Math.abs(turn) < 1e-3;
    points.push(x + (straight ? SPEED * t * Math.cos(theta) : (SPEED / turn) * (Math.sin(now) - Math.sin(theta))));
    points.push(y + (straight ? SPEED * t * Math.sin(theta) : (SPEED / turn) * (Math.cos(theta) - Math.cos(now))));
  }
  return points;
}
