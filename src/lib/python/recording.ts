/**
 * What a run looked like, as received from the worker: frames at 100 Hz plus time-stamped console
 * lines, plot samples and events. The page plays it back by asking for the state at a time `t`.
 */
import type { Vec2 } from "@/lib/math/vec";
import { type ArmPart, type Joints, handOf } from "@/lib/sim/bench-arm";
import { BENCH_COLUMN, type BenchSample, SPEED_STEPS, readBench } from "./arm-bench";
import { type MountedSample, readMounted } from "./arm-rover";
import { isEstimate } from "./belief";
import { type ArmSample, type Batch, type FrameLayout, type MotorSample, type MotorShown, type RoverSample, type RunEvent, type RunOutcome, SIM_DT } from "./types";

export type ConsoleLine = { t: number; stream: "stdout" | "stderr" | "system"; text: string };
export type PlotSample = { t: number; y: number };
/** One stretch a text series spent on one value: the value, and when the stretch began. It lasts until the next one begins. */
export type TextRun = { t: number; value: string };
type Timed<T> = T & { t: number };
/** A dot the program put on the stage, m. */
export type PlacedDot = { t: number; x: number; y: number };
/** A cloud of poses the program drew on the stage: x, y and theta of each, back to back. */
export type DrawnCloud = { t: number; poses: Float32Array };
/** A line the program drew through points of the room, m. */
export type DrawnRoute = { t: number; points: Vec2[] };
/** A grid it laid over the room: its rows, the top one first. No rows once it has been taken away. */
export type DrawnGrid = { t: number; rows: string[] };

/** Number of items with time <= t in a list sorted by time. */
export function countUntil<T extends { t: number }>(items: T[], t: number): number {
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid].t <= t + 1e-9) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const TRAIL_SPACING = 0.012;
/** Two points of a trail further apart than this, m, are not joined by driving: the rover was carried from one to the other. */
const CARRIED = 0.05;

/** A trail in the pieces the rover drove. One, unless somebody picked it up. */
export function trailPieces(points: Vec2[]): Vec2[][] {
  const pieces: Vec2[][] = [];
  let from = 0;
  for (let i = 1; i < points.length; i++) {
    if (Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y) < CARRIED) continue;
    pieces.push(points.slice(from, i));
    from = i;
  }
  pieces.push(from === 0 ? points : points.slice(from));
  return pieces;
}

export class Recording {
  layout: FrameLayout | null = null;
  private frames = new Float32Array(0);
  /** Frames received so far. Frame i is at t = i * SIM_DT. */
  count = 0;
  /** Seconds of recording available. Grows while the program is still running. */
  duration = 0;
  /** True once the worker has reported how the run ended (or the run was cut short). */
  done = false;
  outcome: RunOutcome | null = null;

  readonly console: ConsoleLine[] = [];
  readonly plots = new Map<string, PlotSample[]>();
  /**
   * The series the program plotted as text (`plot("state", "follow")`), as the stretches each spent on one value.
   * Such a series is in `plots` too, with each sample's `y` its value's place among the values the series has used.
   */
  readonly texts = new Map<string, TextRun[]>();
  private labels = new Map<string, string[]>();
  private lastText = new Map<string, number>();
  readonly goals: Timed<{ id: string }>[] = [];
  readonly hits: Timed<{ x: number; y: number }>[] = [];
  readonly leds: Timed<{ r: number; g: number; b: number }>[] = [];
  readonly beeps: Timed<{ hz: number; seconds: number }>[] = [];
  readonly scans: Timed<{ x: number; y: number; theta: number; d: number[] }>[] = [];
  /** Laps of a track finished so far: `t` is when the line was crossed, `seconds` how long the lap took. */
  readonly laps: Timed<{ lap: number; seconds: number }>[] = [];
  /** Shoves the scene gave the rover (`knock`). */
  readonly knocks: Timed<{ angle: number }>[] = [];
  /** The rover went over an edge: when and where. At most one, and the run ends with it. */
  readonly falls: Timed<{ x: number; y: number }>[] = [];

  /** Times somebody lifted the rover (`pickup`), and where it was set down. */
  readonly pickups: Timed<{ x: number; y: number }>[] = [];

  /** Boxes somebody put down part-way through (`appear`). */
  readonly appeared: Timed<{ x: number; y: number; w: number; h: number }>[] = [];

  /** Contacts on the arm bench: which part touched what, and the lab's sentence for it. */
  readonly touches: Timed<{ part: ArmPart; with: string; what: string }>[] = [];
  /** Joints of the arm that were asked for more than they have: 0 the shoulder, 1 the elbow. At most once each. */
  readonly gaveWay: Timed<{ joint: 0 | 1 }>[] = [];
  /** Items from the feeder that came to rest, and whether that was in the right bin. */
  readonly landings: Timed<{ item: string; where: "bin" | "table" | "off"; right: boolean }>[] = [];

  /** Places the program put a dot at (`plot(name, (x, y))`), by name, in time order. */
  readonly dots = new Map<string, PlacedDot[]>();
  /** Clouds of poses it drew (`plot(name, [(x, y, theta), ...])`), by name: each stands from its moment until the next. */
  readonly clouds = new Map<string, DrawnCloud[]>();
  /** Lines it drew through the room (`plot(name, [(x, y), ...])`), by name, in the same way. */
  readonly routes = new Map<string, DrawnRoute[]>();
  /** Grids it laid over the room (`plot(name, ["..#", ...])`), by name, in the same way. */
  readonly grids = new Map<string, DrawnGrid[]>();

  /** The rover's path, thinned to one point every centimetre or so, with the frame each point came from. */
  readonly trail: Vec2[] = [];
  private trailFrames: number[] = [];

  /** Bumped on every change, so views can tell when to re-read. */
  version = 0;

  start(layout: FrameLayout | null): void {
    this.layout = layout;
    this.version += 1;
  }

  append(batch: Batch): void {
    const layout = this.layout;
    if (layout && batch.frames && batch.count > 0) {
      const needed = (this.count + batch.count) * layout.stride;
      if (needed > this.frames.length) {
        const bigger = new Float32Array(Math.max(needed, this.frames.length * 2, layout.stride * 512));
        bigger.set(this.frames.subarray(0, this.count * layout.stride));
        this.frames = bigger;
      }
      this.frames.set(batch.frames, this.count * layout.stride);
      if (layout.kind === "rover") {
        for (let i = 0; i < batch.count; i++) {
          const o = (this.count + i) * layout.stride;
          const x = this.frames[o];
          const y = this.frames[o + 1];
          const last = this.trail[this.trail.length - 1];
          if (!last || Math.hypot(last.x - x, last.y - y) >= TRAIL_SPACING) {
            this.trail.push({ x, y });
            this.trailFrames.push(this.count + i);
          }
        }
      }
      this.count += batch.count;
      this.duration = Math.max(this.duration, (this.count - 1) * SIM_DT);
    } else if (!layout) {
      // A hardware run has no frames: the clock is the program's own.
      this.duration = Math.max(this.duration, batch.time);
    }
    for (const event of batch.events) this.addEvent(event);
    for (const [name, values] of batch.labels ?? []) {
      this.labels.set(name, values);
      if (!this.texts.has(name)) this.texts.set(name, []);
    }
    for (const [name, flat] of batch.plots) {
      let points = this.plots.get(name);
      if (!points) {
        points = [];
        this.plots.set(name, points);
      }
      for (let i = 0; i < flat.length; i += 2) points.push({ t: flat[i], y: flat[i + 1] });
      const labels = this.labels.get(name);
      const runs = this.texts.get(name);
      if (!labels || !runs) continue;
      // A text series is plotted on every pass of a loop: keep only where it changes.
      let last = this.lastText.get(name) ?? -1;
      for (let i = 0; i < flat.length; i += 2) {
        if (flat[i + 1] === last) continue;
        last = flat[i + 1];
        runs.push({ t: flat[i], value: labels[last] ?? "" });
      }
      this.lastText.set(name, last);
    }
    for (const [name, flat] of batch.dots ?? []) {
      let placed = this.dots.get(name);
      if (!placed) this.dots.set(name, (placed = []));
      for (let i = 0; i < flat.length; i += 3) placed.push({ t: flat[i], x: flat[i + 1], y: flat[i + 2] });
    }
    for (const { name, t, poses } of batch.clouds ?? []) {
      let drawn = this.clouds.get(name);
      if (!drawn) this.clouds.set(name, (drawn = []));
      drawn.push({ t, poses });
    }
    for (const { name, t, points } of batch.routes ?? []) {
      let drawn = this.routes.get(name);
      if (!drawn) this.routes.set(name, (drawn = []));
      drawn.push({ t, points: Array.from({ length: points.length / 2 }, (_, i) => ({ x: points[2 * i], y: points[2 * i + 1] })) });
    }
    for (const { name, t, rows } of batch.grids ?? []) {
      let drawn = this.grids.get(name);
      if (!drawn) this.grids.set(name, (drawn = []));
      drawn.push({ t, rows: rows === "" ? [] : rows.split("\n") });
    }
    this.version += 1;
  }

  private addEvent(event: RunEvent): void {
    switch (event.k) {
      case "out":
        this.console.push({ t: event.t, stream: event.stream, text: event.text });
        break;
      case "goal":
        this.goals.push({ t: event.t, id: event.id });
        break;
      case "hit":
        this.hits.push({ t: event.t, x: event.x, y: event.y });
        break;
      case "led":
        this.leds.push({ t: event.t, r: event.r, g: event.g, b: event.b });
        break;
      case "beep":
        this.beeps.push({ t: event.t, hz: event.hz, seconds: event.seconds });
        break;
      case "scan":
        this.scans.push({ t: event.t, x: event.x, y: event.y, theta: event.theta, d: event.d });
        break;
      case "lap":
        this.laps.push({ t: event.t, lap: event.lap, seconds: event.seconds });
        break;
      case "knock":
        this.knocks.push({ t: event.t, angle: event.angle });
        break;
      case "fall":
        this.falls.push({ t: event.t, x: event.x, y: event.y });
        break;
      case "pickup":
        this.pickups.push({ t: event.t, x: event.x, y: event.y });
        break;
      case "appear":
        this.appeared.push({ t: event.t, x: event.x, y: event.y, w: event.w, h: event.h });
        break;
      case "touch":
        this.touches.push({ t: event.t, part: event.part, with: event.with, what: event.what });
        break;
      case "gave-way":
        this.gaveWay.push({ t: event.t, joint: event.joint });
        break;
      case "landed":
        this.landings.push({ t: event.t, item: event.item, where: event.where, right: event.right });
        break;
    }
  }

  /** Add a line that did not come from the program, such as "Stopped at 3.2 s." */
  note(text: string, t = this.duration): void {
    this.console.push({ t, stream: "system", text });
    this.version += 1;
  }

  finish(outcome: RunOutcome, duration?: number): void {
    this.outcome = outcome;
    this.done = true;
    if (duration !== undefined && !this.layout) this.duration = Math.max(this.duration, duration);
    if (this.layout) {
      // The clock runs a fraction of a step ahead of the last frame after a sleep such as sleep(0.019). A line
      // printed then is stamped later than the recording is long, and playback would never reach it.
      const end = this.duration;
      const hold = <T extends { t: number }>(items: T[]) => {
        for (let i = items.length - 1; i >= 0 && items[i].t > end; i--) items[i].t = end;
      };
      hold(this.console);
      hold(this.goals);
      hold(this.hits);
      hold(this.leds);
      hold(this.beeps);
      hold(this.scans);
      hold(this.laps);
      hold(this.knocks);
      hold(this.falls);
      hold(this.pickups);
      hold(this.appeared);
      hold(this.touches);
      hold(this.gaveWay);
      hold(this.landings);
      for (const points of this.plots.values()) hold(points);
      for (const placed of this.dots.values()) hold(placed);
      for (const drawn of this.clouds.values()) hold(drawn);
      for (const drawn of this.routes.values()) hold(drawn);
      for (const drawn of this.grids.values()) hold(drawn);
      for (const runs of this.texts.values()) hold(runs);
    }
    this.version += 1;
  }

  /** Throw away everything after time t: the learner pressed Stop while watching. */
  truncate(t: number): void {
    if (this.layout) {
      this.count = Math.max(1, Math.min(this.count, Math.floor(t / SIM_DT + 1e-6) + 1));
      this.duration = (this.count - 1) * SIM_DT;
      const keep = this.trailFrames.findIndex((frame) => frame >= this.count);
      if (keep >= 0) {
        this.trail.length = keep;
        this.trailFrames.length = keep;
      }
    } else {
      this.duration = Math.min(this.duration, t);
    }
    const cut = <T extends { t: number }>(items: T[]) => {
      items.length = countUntil(items, this.duration);
    };
    cut(this.console);
    cut(this.goals);
    cut(this.hits);
    cut(this.leds);
    cut(this.beeps);
    cut(this.scans);
    cut(this.laps);
    cut(this.knocks);
    cut(this.falls);
    cut(this.pickups);
    cut(this.appeared);
    cut(this.touches);
    cut(this.gaveWay);
    cut(this.landings);
    for (const points of this.plots.values()) cut(points);
    for (const placed of this.dots.values()) cut(placed);
    for (const drawn of this.clouds.values()) cut(drawn);
    for (const drawn of this.routes.values()) cut(drawn);
    for (const drawn of this.grids.values()) cut(drawn);
    for (const [name, runs] of this.texts) {
      cut(runs);
      // What comes next is compared with the last stretch kept.
      const labels = this.labels.get(name) ?? [];
      this.lastText.set(name, runs.length > 0 ? labels.indexOf(runs[runs.length - 1].value) : -1);
    }
    this.version += 1;
  }

  /** True once the program has drawn something over the room: a dot, a cloud, a route or a grid. */
  get drew(): boolean {
    return this.dots.size + this.clouds.size + this.routes.size + this.grids.size > 0;
  }

  /**
   * The plotted series a chart draws as lines: the numbers, but for the program's estimate of its pose. Text is bands
   * in a lane. `est_x`, `est_y` and `est_theta` are the ghost in the picture and the "Off by" lane, and on a chart a
   * heading that never wraps would flatten everything beside it.
   */
  get chartedNames(): string[] {
    return [...this.plots.keys()].filter((name) => !this.texts.has(name) && !(this.layout?.kind === "rover" && isEstimate(name)));
  }

  get charted(): number {
    return this.chartedNames.length;
  }

  /** The value a text series had at time t: the state in charge then. Null before its first value, or for a series that is not text. */
  textAt(name: string, t: number): string | null {
    const runs = this.texts.get(name);
    if (!runs) return null;
    const n = countUntil(runs, t);
    return n > 0 ? runs[n - 1].value : null;
  }

  /** Points of the trail laid down by time t. */
  trailUntil(t: number): Vec2[] {
    const frame = t / SIM_DT;
    let lo = 0;
    let hi = this.trailFrames.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.trailFrames[mid] <= frame) lo = mid + 1;
      else hi = mid;
    }
    return lo === this.trail.length ? this.trail : this.trail.slice(0, lo);
  }

  private locate(t: number): { a: number; b: number; f: number } | null {
    if (!this.layout || this.count === 0) return null;
    const position = Math.max(0, Math.min(this.count - 1, t / SIM_DT));
    const index = Math.floor(position);
    const stride = this.layout.stride;
    return { a: index * stride, b: Math.min(index + 1, this.count - 1) * stride, f: position - index };
  }

  rover(t: number): RoverSample | null {
    const at = this.locate(t);
    if (!at || this.layout?.kind !== "rover") return null;
    const { a, b, f } = at;
    const m = this.frames;
    const mix = (i: number) => m[a + i] + (m[b + i] - m[a + i]) * f;
    const line: number[] = [];
    for (let i = 0; i < this.layout.lineSensors; i++) line.push(mix(9 + i));
    // Commands are steps, not ramps. A frame holds the command that was in force over the step that led to it,
    // so the one in force now is in the next frame.
    return { t, pose: { x: mix(0), y: mix(1), theta: mix(2) }, left: mix(3), right: mix(4), cmdLeft: m[b + 7], cmdRight: m[b + 8], range: mix(5), bumper: m[a + 6] > 0.5, line };
  }

  arm(t: number): ArmSample | null {
    const at = this.locate(t);
    if (!at || this.layout?.kind !== "arm") return null;
    const { a, b, f } = at;
    const m = this.frames;
    const mix = (i: number) => m[a + i] + (m[b + i] - m[a + i]) * f;
    const n = this.layout.joints;
    const q: number[] = [];
    for (let i = 0; i < n; i++) q.push(mix(i));
    const objects: Vec2[] = [];
    for (let i = 0; i < this.layout.objects; i++) objects.push({ x: mix(n + 2 + 2 * i), y: mix(n + 3 + 2 * i) });
    return { t, q, gripper: mix(n), held: Math.round(m[a + n + 1]), objects };
  }

  /** The arm bench at time t, ready to draw. */
  bench(t: number): BenchSample | null {
    const at = this.locate(t);
    if (!at || this.layout?.kind !== "bench") return null;
    return readBench(this.frames, this.layout, at.a, t, at.b, at.f);
  }

  /** A rover's arm and its package at time t, ready to draw. Null for a rover without one. */
  mounted(t: number): MountedSample | null {
    const at = this.locate(t);
    if (!at || this.layout?.kind !== "rover" || this.layout.arm === undefined) return null;
    const from = this.layout.arm;
    return readMounted(this.frames, at.a + from, t, at.b + from, at.f);
  }

  /** Where an arm's columns start in a frame, on its bench or on a rover. Null in a recording without one. */
  get armColumn(): number | null {
    if (this.layout?.kind === "bench") return 0;
    return this.layout?.kind === "rover" ? (this.layout.arm ?? null) : null;
  }

  /** The arm's joint angles in one frame, rad: the bench arm's, or a rover's. */
  joints(frame: number): Joints {
    const from = this.armColumn ?? 0;
    return [this.at(frame, from + BENCH_COLUMN.shoulder), this.at(frame, from + BENCH_COLUMN.elbow)];
  }

  /** How fast each joint of the bench arm was turning at a frame, rad/s: how far it came over the last `SPEED_STEPS` steps. */
  jointSpeeds(frame: number): Joints {
    if (frame < 1 || frame >= this.count) return [0, 0];
    const [now, before] = [this.joints(frame), this.joints(Math.max(0, frame - SPEED_STEPS))];
    return [(now[0] - before[0]) / (SPEED_STEPS * SIM_DT), (now[1] - before[1]) / (SPEED_STEPS * SIM_DT)];
  }

  /** The arm's poses from `from` to `to`, s, leaving out those that are all but the one before: its route through joint space. */
  poses(from: number, to: number): Joints[] {
    if (this.armColumn === null) return [];
    const last = Math.min(this.count - 1, Math.floor(to / SIM_DT + 1e-6));
    const out: Joints[] = [];
    for (let i = Math.max(0, Math.ceil(from / SIM_DT - 1e-6)); i <= last; i++) {
      const q = this.joints(i);
      const before = out[out.length - 1];
      if (!before || Math.abs(q[0] - before[0]) + Math.abs(q[1] - before[1]) > 4e-3) out.push(q);
    }
    return out;
  }

  /**
   * Where the arm's hand has been, seen from its shoulder, from `from` to `to`, s: a point a frame while it moves, none while it stands
   * still. The recording is the same whichever way it is watched, so scrubbing back takes the line back.
   */
  handPath(from: number, to: number): Vec2[] {
    if (this.armColumn === null) return [];
    const last = Math.min(this.count - 1, Math.floor(to / SIM_DT + 1e-6));
    const out: Vec2[] = [];
    for (let i = Math.max(0, Math.ceil(from / SIM_DT - 1e-6)); i <= last; i++) {
      const hand = handOf(this.joints(i));
      const before = out[out.length - 1];
      if (!before || Math.hypot(hand.x - before.x, hand.y - before.y) > 5e-4) out.push(hand);
    }
    return out;
  }

  motor(t: number): MotorSample | null {
    const at = this.locate(t);
    if (!at || this.layout?.kind !== "motor") return null;
    const { a, b, f } = at;
    const m = this.frames;
    const mix = (i: number) => m[a + i] + (m[b + i] - m[a + i]) * f;
    return { t, angle: mix(0), speed: mix(1), input: m[a + 2] };
  }

  /** One number straight from a frame (see FrameLayout for the columns). For drawing a whole run without an object per frame. */
  at(frame: number, column: number): number {
    return this.layout ? this.frames[frame * this.layout.stride + column] : NaN;
  }

  /**
   * One number that sums a run up, for a prediction to be compared with: where things were when it was all over.
   * NaN when this kind of run has no such number. `shown` is how the scene says its motor's angle, if it has a way.
   */
  measure(what: string, shown?: MotorShown): number {
    if (what === "time") return this.outcome?.programTime ?? this.duration;
    if (what.startsWith("plot:")) {
      const points = this.plots.get(what.slice(5));
      return points && points.length > 0 ? points[points.length - 1].y : NaN;
    }
    const layout = this.layout;
    if (!layout || this.count === 0) return NaN;
    const last = this.count - 1;
    if (layout.kind === "rover") {
      if (what === "distance") {
        let total = 0;
        // Being carried is not driving.
        const carried = new Set(this.pickups.map((one) => Math.round(one.t / SIM_DT)));
        for (let i = 1; i <= last; i++) if (!carried.has(i)) total += Math.hypot(this.at(i, 0) - this.at(i - 1, 0), this.at(i, 1) - this.at(i - 1, 1));
        return total;
      }
      const column = { x: 0, y: 1, heading: 2, range: 5 }[what];
      return column === undefined ? NaN : this.at(last, column);
    }
    if (layout.kind === "bench") {
      if (what === "contact") return this.touches[0]?.t ?? NaN;
      if (what === "gave-way") return this.gaveWay[0]?.t ?? NaN;
      if (what === "sorted") return this.at(last, BENCH_COLUMN.sorted);
      const q = this.joints(last);
      const value = { q1: q[0], q2: q[1], "tip-x": handOf(q).x, "tip-y": handOf(q).y }[what];
      return value ?? NaN;
    }
    if (layout.kind === "motor") {
      // A scene that says its angle another way hands the angle back that way: the lift's height, in centimetres.
      if (shown && (what === "angle" || what === shown.name)) return this.at(last, 0) * shown.scale;
      const column = { angle: 0, speed: 1 }[what];
      return column === undefined ? NaN : this.at(last, column);
    }
    return NaN;
  }

  /** One column of the motor recording as plot points, thinned for drawing. */
  motorSeries(column: 0 | 1 | 2, until: number): PlotSample[] {
    if (this.layout?.kind !== "motor") return [];
    const last = Math.min(this.count - 1, Math.floor(until / SIM_DT + 1e-6));
    const stride = Math.max(1, Math.ceil((last + 1) / 1200));
    const out: PlotSample[] = [];
    for (let i = 0; i <= last; i += stride) out.push({ t: i * SIM_DT, y: this.frames[i * 3 + column] });
    if (last >= 0 && (out.length === 0 || out[out.length - 1].t < last * SIM_DT)) out.push({ t: last * SIM_DT, y: this.frames[last * 3 + column] });
    return out;
  }
}
