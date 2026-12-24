import { type Corridor, CorridorDrive } from "@/lib/learn/corridor";
import { corridorOf } from "@/lib/learn/corridors";
import { SAMPLE } from "@/lib/learn/driver";
import { INPUTS, WIDTH } from "@/lib/learn/network";
import { LapSession, type TestStart } from "@/lib/learn/session";
import type { Pose } from "@/lib/sim";

/** What this lesson's own pictures show, from the engine the recorder runs on. No React here. */

export const LOOP: Corridor = corridorOf("corridor-loop");

/** The five readings in centimetres, as the page writes them. */
export const inCm = (metres: number): string => (metres * 100).toFixed(0);

/** One example, and where the rover was when it was written. */
export type Moment = { pose: Pose; seen: number[]; turn: number };

let lap: Moment[] | null = null;

/** The first of the sample driver's three laps, an example at a time. The same lap "Use the sample driving" begins with. */
export function sampleLap(): Moment[] {
  if (lap) return lap;
  const session = new LapSession(LOOP, { laps: 1, seed: 1, sample: SAMPLE });
  const poses: Pose[] = [];
  while (!session.done) {
    if (session.drive.due) poses.push({ ...session.drive.rover.pose });
    session.step();
  }
  const { rows } = session.examples;
  lap = poses.map((pose, n) => ({ pose, seen: rows.slice(n * WIDTH, n * WIDTH + INPUTS), turn: rows[n * WIDTH + INPUTS] }));
  return lap;
}

/** What the network sees at a start, before it has moved. */
export const firstLook = ({ corridor, start, seed }: TestStart): number[] => [...new CorridorDrive(corridor, { start, seed }).look()];

/** The example most like these readings: the one whose worst reading is the least far off. */
export function closestExample(rows: ArrayLike<number>, seen: readonly number[]): { seen: number[]; worst: number; gap: number } {
  let best = { seen: [] as number[], worst: 0, gap: Infinity };
  for (let n = 0; n < rows.length; n += WIDTH) {
    let worst = 0;
    let gap = -1;
    for (let i = 0; i < INPUTS; i++) {
      const off = Math.abs(rows[n + i] - seen[i]);
      if (off > gap) [worst, gap] = [i, off];
    }
    if (gap < best.gap) best = { seen: Array.from({ length: INPUTS }, (_, i) => rows[n + i]), worst, gap };
  }
  return best;
}
