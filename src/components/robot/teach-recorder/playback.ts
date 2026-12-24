import type { Run } from "@/lib/learn/session";
import type { Pose } from "@/lib/sim";
import { between } from "./picture";

/** One finished run, played back: where the playhead is, and what the rover was doing there. */
export class Playback {
  readonly run: Run;
  t = 0;
  playing = false;
  /** It has been watched to its end at least once. */
  seen = false;

  constructor(run: Run) {
    this.run = run;
  }

  get length(): number {
    return this.run.time;
  }
  get ended(): boolean {
    return this.t >= this.length - 1e-9;
  }

  play(): void {
    if (this.ended) this.t = 0;
    this.playing = true;
  }
  pause(): void {
    this.playing = false;
  }
  seek(t: number): void {
    this.t = Math.min(this.length, Math.max(0, t));
    if (this.ended) this.stop();
  }
  /** Go on by this many of the run's seconds. */
  forward(seconds: number): void {
    if (!this.playing) return;
    this.t = Math.min(this.length, this.t + seconds);
    if (this.ended) this.stop();
  }
  private stop(): void {
    this.playing = false;
    this.seen = true;
  }

  /** The last frame at or before the playhead. */
  get index(): number {
    const { t } = this.run.frames;
    let low = 0;
    let high = t.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (t[middle] <= this.t + 1e-9) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  get pose(): Pose {
    const { t, x, y, theta } = this.run.frames;
    const i = this.index;
    const here = { x: x[i], y: y[i], theta: theta[i] };
    if (i === t.length - 1) return here;
    return between(here, { x: x[i + 1], y: y[i + 1], theta: theta[i + 1] }, (this.t - t[i]) / Math.max(1e-6, t[i + 1] - t[i]));
  }
}

/** x and y in turn, for a `FloorLine`. */
export function lineOf({ frames }: Run): number[] {
  const points: number[] = [];
  for (let i = 0; i < frames.x.length; i++) points.push(frames.x[i], frames.y[i]);
  return points;
}
