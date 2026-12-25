/**
 * One run of a learner program, as seen from inside the worker.
 *
 * A session owns the thing the program drives (a simulated rover, arm or motor, or a link to a real
 * robot on the page), turns `sleep()` into simulation steps, and records everything that happens so
 * the page can play it back: frames, console lines, plot samples and events, all stamped with time.
 *
 * Python reaches a session through the host object built by `createHost`.
 */
import { type Vec2, clamp } from "@/lib/math/vec";
import { type BehaviourController, Coverage, DEFAULT_MOTOR, LapTimer, MapScanner, Motor, OFF_TAPE, OpenFloor, PAYLOAD, type Pose, type Rng, Rover, type RoverNoise, type RoverParams, type Track, barOffset, clampJoints, coverGrid, createBehaviour, dropAt, firstStuck, insideGoal, streamFor, standing, tipOf, trackPoint, trackProgress } from "@/lib/sim";
import { handOf } from "@/lib/sim/bench-arm";
import { touchedThing } from "@/lib/sim/buildings";
import { BENCH_COLUMN, type BenchModel, PAD_REACHED, SPEED_STEPS, benchModel } from "./arm-bench";
import { type ArmDriver, NO_CAMERA, type Seen } from "./arm-driver";
import { MOUNTED_COLUMNS, RoverArmModel, hasMountedArm } from "./arm-rover";
import type { Facts, Trace } from "./checks";
import { lessonMap } from "./lesson-map";
import {
  type ArmScene,
  type Batch,
  type FrameLayout,
  type FromWorker,
  type HardwareCommand,
  type MotorScene,
  type MotorShown,
  type RobotCapabilities,
  type RobotConstants,
  type RobotTelemetry,
  type RoverScene,
  type RunEvent,
  type Scene,
  DEFAULT_SEED,
  SIM_DT,
  isBench,
  motorShown,
} from "./types";

/** Robot calls allowed without time passing before the run is ended as stuck. */
export const SPIN_LIMIT = 300_000;
const FLUSH_FRAMES = 25;
const FLUSH_MS = 16;
const MAX_CONSOLE_LINES = 2000;
const MAX_LINE_LENGTH = 1000;
const MAX_SERIES = 12;
/** A cloud on the stage is drawn with at most this many arrows. */
const MAX_CLOUD = 1000;
/** The most different text values one series can take: a lane of bands, not a place for print(). */
export const MAX_TEXT_VALUES = 24;
const MAX_TEXT_LENGTH = 40;
/** Longest the rover is given to coast to rest after its program ends, in steps. */
const SETTLE_STEPS = 80;
/** A rover that comes back against the same thing within this long, s, has not left it. */
const SCRAPE_GAP = 1;

export const NO_SLEEP_MESSAGE =
  "Your program made 300,000 robot calls in a row without calling sleep(), so time stood still. " +
  "Time only moves forward inside sleep(). Add sleep(0.02) inside the loop around {line}.";

/** An error thrown on purpose by the host, carrying a message written for learners. */
export class HostError extends Error {
  constructor(kind: string, message: string) {
    super(message);
    this.name = `Setpoint${kind}`;
  }
}

/** The kinds of thing `plot` draws in the room, as its messages name them. */
type Drawn = "dot" | "cloud" | "line" | "grid";

export type Post = (message: FromWorker, transfer?: Transferable[]) => void;

const now = (): number => performance.now();

/* -------------------------------------------------------------------------- */
/*  Shared: clock, console, plots, events, batching                           */
/* -------------------------------------------------------------------------- */


export abstract class Session {
  readonly runId: number;
  readonly maxTime: number;
  /** Which of the run's worlds this is. Stamped on everything sent to the page. */
  world = 0;
  protected readonly post: Post;
  /** stdout lines, for `console` checks. */
  readonly console: string[] = [];
  protected spin = 0;
  private lines = 0;
  private events: RunEvent[] = [];
  private series = new Map<string, number[]>();
  private seriesSent = new Map<string, number>();
  /** A series of text: its different values, in the order they first came. Its points hold an index into this list. */
  private labels = new Map<string, string[]>();
  private labelsSent = new Map<string, number>();
  /** What the program draws on the stage, by name: dots that build up, or a cloud, a line or a grid that each new one replaces. */
  private stage = new Map<string, Drawn>();
  private dots = new Map<string, number[]>();
  private clouds: { name: string; t: number; poses: Float32Array }[] = [];
  private routes: { name: string; t: number; points: Float32Array }[] = [];
  private grids: { name: string; t: number; rows: string }[] = [];
  /** The line or the grid standing under each name: drawing the same one again, as a loop may, is not worth sending. */
  private drawnLines = new Map<string, Float32Array>();
  private laid = new Map<string, string>();
  protected lastFlush = now();

  constructor(runId: number, maxTime: number, post: Post) {
    this.runId = runId;
    this.maxTime = maxTime;
    this.post = post;
  }

  abstract clock(): number;
  abstract readonly layout: FrameLayout | null;
  /** New frames since the last batch, already copied into a transferable buffer. */
  protected abstract takeFrames(): { frames: Float32Array | null; count: number };

  /** Count a robot call. A program that makes this many without sleeping is stuck in a loop. */
  protected touch(): void {
    if (++this.spin > SPIN_LIMIT) throw new HostError("NoSleep", NO_SLEEP_MESSAGE);
  }

  emit(event: RunEvent): void {
    this.events.push(event);
  }

  /** `at` is for something that happened within the step just taken; anything else is happening now. */
  out(stream: "stdout" | "stderr" | "system", text: string, at?: number): void {
    if (stream !== "system") this.touch();
    if (stream === "stdout") this.console.push(text);
    if (this.lines >= MAX_CONSOLE_LINES) {
      if (this.lines === MAX_CONSOLE_LINES) {
        this.lines += 1;
        this.emit({ t: this.clock(), k: "out", stream: "system", text: `The console stops showing output after ${MAX_CONSOLE_LINES} lines.` });
      }
      return;
    }
    this.lines += 1;
    const clipped = text.length > MAX_LINE_LENGTH ? `${text.slice(0, MAX_LINE_LENGTH)}…` : text;
    this.emit({ t: at ?? this.clock(), k: "out", stream, text: clipped });
  }

  plot(name: string, value: number | string): void {
    this.touch();
    const text = typeof value === "string";
    let points = this.series.get(name);
    if (!points && this.stage.has(name)) throw this.mixed(name, text ? "text" : "a number");
    if (!points) {
      if (this.series.size >= MAX_SERIES) {
        throw new HostError("TooManyPlots", `plot() can draw at most ${MAX_SERIES} different series. "${name}" would be one more.`);
      }
      points = [];
      this.series.set(name, points);
      this.seriesSent.set(name, 0);
      if (text) this.labels.set(name, []);
    }
    const labels = this.labels.get(name);
    if (text !== (labels !== undefined)) throw this.mixed(name, text ? "text" : "a number");
    if (!labels || !text) {
      points.push(this.clock(), value as number);
      return;
    }
    const word = value.length > MAX_TEXT_LENGTH ? `${value.slice(0, MAX_TEXT_LENGTH)}…` : value;
    let index = labels.indexOf(word);
    if (index < 0) {
      if (labels.length >= MAX_TEXT_VALUES) {
        throw new HostError("TooManyValues", `plot("${name}", ...) has been given ${MAX_TEXT_VALUES} different pieces of text, and "${word}" would be one more. A lane of bands is for a few names, such as the states of a state machine.`);
      }
      index = labels.push(word) - 1;
    }
    points.push(this.clock(), index);
  }

  /** A name keeps the kind of thing it was first given. */
  private mixed(name: string, given: string): HostError {
    const before = this.stage.has(name) ? `a ${this.stage.get(name)}` : this.labels.has(name) ? "text" : "a number";
    return new HostError("PlotKinds", `plot("${name}", ...) was given ${before} earlier and ${given} now. Use one kind per series.`);
  }

  /** The name is for something on the stage: claim it, or say why it cannot be. */
  private onStage(name: string, kind: Drawn): void {
    if (this.stage.get(name) === kind) return;
    if (this.stage.has(name) || this.series.has(name)) throw this.mixed(name, `a ${kind}`);
    if (this.layout && this.layout.kind !== "rover") throw new HostError("RobotError", `plot draws a ${kind} on the floor of a rover's room, and this lab has no room.`);
    if (this.stage.size >= MAX_SERIES) throw new HostError("TooManyPlots", `plot() can draw at most ${MAX_SERIES} different things on the stage. "${name}" would be one more.`);
    this.stage.set(name, kind);
  }

  /** A dot at a place in the room. Dots of one name build up. */
  plotDot(name: string, x: number, y: number): void {
    this.touch();
    this.onStage(name, "dot");
    let points = this.dots.get(name);
    if (!points) this.dots.set(name, (points = []));
    points.push(this.clock(), x, y);
  }

  /** A cloud of poses, x, y and theta back to back. It replaces the last one of its name. A big one is thinned evenly. */
  plotCloud(name: string, poses: Float32Array): void {
    this.touch();
    this.onStage(name, "cloud");
    const n = poses.length / 3;
    let kept = poses;
    if (n > MAX_CLOUD) {
      kept = new Float32Array(MAX_CLOUD * 3);
      for (let i = 0; i < MAX_CLOUD; i++) {
        const from = Math.floor((i * n) / MAX_CLOUD) * 3;
        kept.set(poses.subarray(from, from + 3), i * 3);
      }
    }
    const t = this.clock();
    // Two clouds at one moment: only the second would ever be seen.
    const last = this.clouds.findIndex((cloud) => cloud.name === name && cloud.t === t);
    if (last >= 0) this.clouds.splice(last, 1);
    this.clouds.push({ name, t, poses: kept });
  }

  /** A line through points, x and y back to back. It replaces the last one of its name. */
  plotRoute(name: string, points: Float32Array): void {
    this.touch();
    this.onStage(name, "line");
    const last = this.drawnLines.get(name);
    if (last && last.length === points.length && last.every((value, i) => value === points[i])) return;
    this.drawnLines.set(name, points.slice());
    const t = this.clock();
    this.routes = this.routes.filter((one) => one.name !== name || one.t !== t);
    this.routes.push({ name, t, points });
  }

  /** The size of the map a grid has to match, or null where the lesson gives no map. */
  protected mapSize(): { rows: number; cols: number } | null {
    return null;
  }

  /** A grid over the room, its rows from the top with a line break between them. It replaces the last one of its name. */
  plotGrid(name: string, rows: string): void {
    this.touch();
    this.onStage(name, "grid");
    const size = this.mapSize();
    if (!size) throw new HostError("RobotError", "plot lays a grid over the lesson's map, and this lesson gives no map.");
    const lines = rows.split("\n");
    const odd = lines.findIndex((line) => line.length !== size.cols);
    if (lines.length !== size.rows || odd >= 0) {
      const yours = lines.length !== size.rows ? `Yours has ${lines.length} ${lines.length === 1 ? "row" : "rows"}.` : `Row ${odd} of yours has ${lines[odd].length}.`;
      throw new HostError("RobotError", `This grid is not the size of the map: ${size.rows} rows of ${size.cols}. ${yours}`);
    }
    this.lay(name, rows);
  }

  private lay(name: string, rows: string): void {
    if (this.laid.get(name) === rows) return;
    this.laid.set(name, rows);
    const t = this.clock();
    this.grids = this.grids.filter((one) => one.name !== name || one.t !== t);
    this.grids.push({ name, t, rows });
  }

  /** An empty list: whatever stood under this name goes. Dots stay, because they build up. */
  plotNothing(name: string): void {
    const kind = this.stage.get(name);
    if (kind === "cloud") this.plotCloud(name, new Float32Array(0));
    else if (kind === "line") this.plotRoute(name, new Float32Array(0));
    else {
      this.touch();
      if (kind === "grid") this.lay(name, "");
      else if (this.series.has(name)) throw this.mixed(name, "an empty list");
    }
  }

  /** The different values of a text series, in the order they first came. Null for a series of numbers, or one that does not exist. */
  plotLabels(name: string): string[] | null {
    return this.labels.get(name) ?? null;
  }

  /**
   * A text series as the stretches it spent on one value: `{ value, from }` for each, in time order, up to `until`.
   * Null when the program plotted no text under this name.
   */
  textRuns(name: string, until = Infinity): { value: string; from: number }[] | null {
    const labels = this.labels.get(name);
    const flat = this.series.get(name);
    if (!labels || !flat) return null;
    const runs: { value: string; from: number }[] = [];
    let last = -1;
    for (let i = 0; i < flat.length && flat[i] <= until + 1e-9; i += 2) {
      if (flat[i + 1] === last) continue;
      last = flat[i + 1];
      runs.push({ value: labels[last], from: flat[i] });
    }
    return runs;
  }

  plotTrace(name: string): Trace | null {
    const flat = this.series.get(name);
    if (!flat) return null;
    const n = flat.length / 2;
    const t = new Float64Array(n);
    const v = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      t[i] = flat[2 * i];
      v[i] = flat[2 * i + 1];
    }
    return { t, v };
  }

  /** Send everything recorded since the last batch to the page. */
  flush(): void {
    const { frames, count } = this.takeFrames();
    const plots: [string, Float32Array][] = [];
    for (const [name, flat] of this.series) {
      const sent = this.seriesSent.get(name) ?? 0;
      if (flat.length > sent) {
        plots.push([name, Float32Array.from(flat.slice(sent))]);
        this.seriesSent.set(name, flat.length);
      }
    }
    const batch: Batch = { type: "batch", runId: this.runId, world: this.world, frames, count, events: this.events, plots, time: this.clock() };
    // The names a text series has used so far travel whole whenever there is a new one: there are only ever a few.
    const labels: [string, string[]][] = [];
    for (const [name, values] of this.labels) {
      if (values.length > (this.labelsSent.get(name) ?? 0)) {
        labels.push([name, [...values]]);
        this.labelsSent.set(name, values.length);
      }
    }
    if (labels.length > 0) batch.labels = labels;
    this.events = [];
    const transfer: Transferable[] = plots.map(([, data]) => data.buffer as ArrayBuffer);
    if (this.dots.size > 0) {
      batch.dots = [...this.dots].map(([name, flat]) => [name, Float32Array.from(flat)]);
      for (const [, data] of batch.dots) transfer.push(data.buffer as ArrayBuffer);
      this.dots.clear();
    }
    if (this.clouds.length > 0) {
      batch.clouds = this.clouds;
      for (const { poses } of this.clouds) transfer.push(poses.buffer as ArrayBuffer);
      this.clouds = [];
    }
    if (this.routes.length > 0) {
      batch.routes = this.routes;
      for (const { points } of this.routes) transfer.push(points.buffer as ArrayBuffer);
      this.routes = [];
    }
    if (this.grids.length > 0) {
      batch.grids = this.grids;
      this.grids = [];
    }
    if (frames) transfer.push(frames.buffer as ArrayBuffer);
    this.post(batch, transfer);
    this.lastFlush = now();
  }
}

/* -------------------------------------------------------------------------- */
/*  Simulated rover, arm and motor                                            */
/* -------------------------------------------------------------------------- */

/** Columns of a rover frame before the line sensors. See FrameLayout in types.ts. */
const ROVER_COLUMNS = 9;

class RoverModel {
  readonly rover: Rover;
  /** What the gyro read before the program's first line. robot.heading() counts from here. */
  readonly headingZero: number;
  readonly params: RoverParams;
  readonly scanner: number;
  readonly lineCount: number;
  readonly reached: { id: string; t: number }[] = [];
  readonly hits: { t: number; x: number; y: number }[] = [];
  /** What the front sensor would read with nothing wrong with it, one value per recorded frame: the signal `range-true`. */
  readonly truth: number[] = [];
  /** A track scene: the laps finished so far (when each ended, and how long it took). */
  readonly laps: { t: number; seconds: number }[] = [];
  /** A scene with tape: the stretches the sensor bar has spent off it. The last one is still open while `offSince` is set. */
  readonly offTape: { from: number; to: number; bend?: "left" | "right" | "straight" }[] = [];
  readonly track: Track | null;
  private readonly lapTimer: LapTimer | null;
  private readonly taped: boolean;
  private offSince: number | null = null;
  private readonly knock: { t: number; angle: number } | null;
  private knocked = false;
  /** Somebody lifts the rover, once: when, and where it is set down. */
  private pickup: { at: number; to: Pose } | null = null;
  /** Boxes somebody will put down, the first one first. The simulator puts them there: this is for saying so. */
  private readonly landings: { at: number; x: number; y: number; w: number; h: number }[];
  /** The lesson drives this rover: what has the wheels, until the program ends. */
  private pilot: BehaviourController | null = null;
  /** A goal the rover starts inside only counts once it has left and come back. */
  private armed = new Map<string, boolean>();
  private pressed = false;
  private scanStep = -1;
  /** The rover's centre crossed onto floor that ends: when and where. The run is over. */
  fell: { t: number; x: number; y: number } | null = null;

  constructor(scene: RoverScene, noise: RoverNoise | undefined, seed: number | undefined) {
    this.rover = new Rover(scene.world, { ...(scene.payload ? PAYLOAD : {}), ...(scene.rover ?? {}) }, { ...(scene.noise ?? {}), ...(noise ?? {}) }, seed ?? DEFAULT_SEED);
    this.headingZero = this.rover.heading();
    this.params = this.rover.params;
    this.scanner = scene.scanner ?? 0;
    this.lineCount = this.params.lineSensors.length;
    for (const goal of scene.world.goals ?? []) this.armed.set(goal.id, !insideGoal(goal, this.rover.pose));
    // The sim core keeps its own list; ours is the one with the leave-and-return rule.
    this.track = scene.track ? { name: scene.title, world: scene.world, centre: scene.track.centre, along: scene.track.along, length: scene.track.length, startLine: [scene.world.start, scene.world.start], par: scene.track.par } : null;
    this.lapTimer = this.track ? new LapTimer(this.track) : null;
    this.taped = (scene.world.tapes ?? []).length > 0;
    this.knock = scene.knock && Number.isFinite(scene.knock.t) && Number.isFinite(scene.knock.angle) ? scene.knock : null;
    this.landings = scene.world.obstacles.flatMap((o) => (o.kind === "rect" && o.appears !== undefined ? [{ at: o.appears, x: o.x, y: o.y, w: o.w, h: o.h }] : [])).sort((a, b) => a.at - b.at).filter(({ at }) => at > 0);
    if (scene.pickup?.to) this.pickup = { at: scene.pickup.at, to: scene.pickup.to };
    if (scene.autopilot) {
      const own = seed ?? DEFAULT_SEED;
      this.pilot = createBehaviour(scene.autopilot, 20, streamFor(own, "autopilot"));
      // What the program reads, and how often, leaves the drive as it was: two programs in one lab see the same run.
      this.rover.senses = streamFor(own, "senses");
    }
  }

  get piloted(): boolean {
    return this.pilot !== null;
  }
  /** The program is over, and the drive with it. */
  land(): void {
    this.pilot = null;
  }

  /** Which way the tape is turning where the rover is: read off the centre line 5 cm either side of the nearest point. */
  private bend(): "left" | "right" | "straight" | undefined {
    if (!this.track) return undefined;
    const s = trackProgress(this.track, this.rover.pose).s;
    const before = trackPoint(this.track, s - 0.05).theta;
    const after = trackPoint(this.track, s + 0.05).theta;
    const turn = Math.atan2(Math.sin(after - before), Math.cos(after - before));
    // Under 0.05 rad in 10 cm is a bend wider than 2 m: a straight, as far as a learner can see.
    return Math.abs(turn) < 0.05 ? "straight" : turn > 0 ? "left" : "right";
  }

  step(dt: number, t: number, emit: (event: RunEvent) => void): void {
    const rover = this.rover;
    if (this.knock && !this.knocked && t >= this.knock.t - 1e-9) {
      this.knocked = true;
      rover.knock(this.knock.angle);
      emit({ t, k: "knock", angle: this.knock.angle });
    }
    if (this.pickup && t >= this.pickup.at - 1e-9) {
      const { to } = this.pickup;
      this.pickup = null;
      rover.carry(to);
      emit({ t, k: "pickup", x: to.x, y: to.y });
    }
    while (this.landings.length > 0 && t >= this.landings[0].at - 1e-6) {
      const { at, ...box } = this.landings.shift()!;
      emit({ t: Math.max(at, 0), k: "appear", ...box });
    }
    if (rover.senses) {
      // The rover's own workings and the behaviour that drives it draw from the rover's stream, not the program's.
      const program = rover.senses;
      rover.senses = null;
      this.pilot?.step(rover, rover.time);
      rover.step(dt);
      rover.senses = program;
    } else rover.step(dt);
    if (!this.fell && dropAt(rover.world, rover.pose)) {
      this.fell = { t, x: rover.pose.x, y: rover.pose.y };
      emit({ t, k: "fall", x: rover.pose.x, y: rover.pose.y });
    }
    if (this.lapTimer && this.lapTimer.update(t, rover.pose)) {
      const seconds = this.lapTimer.laps[this.lapTimer.laps.length - 1];
      // The timer works out where between two steps the line was crossed: the lap ended then, not at the step.
      const ended = this.laps.reduce((sum, lap) => sum + lap.seconds, 0) + seconds;
      this.laps.push({ t: ended, seconds });
      emit({ t, k: "lap", lap: this.laps.length, seconds });
    }
    if (this.taped) {
      if (barOffset(rover.world, rover.pose, this.params) > OFF_TAPE) {
        if (this.offSince === null) {
          this.offSince = t;
          this.offTape.push({ from: t, to: t, bend: this.bend() });
        }
        this.offTape[this.offTape.length - 1].to = t;
      } else this.offSince = null;
    }
    if (rover.bumper && !this.pressed) {
      this.hits.push({ t, x: rover.pose.x, y: rover.pose.y });
      emit({ t, k: "hit", x: rover.pose.x, y: rover.pose.y });
    }
    this.pressed = rover.bumper;
    for (const goal of rover.world.goals ?? []) {
      const inside = insideGoal(goal, rover.pose);
      // A goal with `after` does not count before then, though leaving it early still arms it.
      if (inside && goal.after !== undefined && t < goal.after - 1e-9) continue;
      if (!inside) this.armed.set(goal.id, true);
      else if (this.armed.get(goal.id) && !this.reached.some((r) => r.id === goal.id)) {
        this.reached.push({ id: goal.id, t });
        emit({ t, k: "goal", id: goal.id });
      }
    }
  }

  write(out: Float32Array, o: number): void {
    const rover = this.rover;
    out[o] = rover.pose.x;
    out[o + 1] = rover.pose.y;
    out[o + 2] = rover.pose.theta;
    out[o + 3] = rover.left;
    out[o + 4] = rover.right;
    out[o + 5] = rover.range();
    this.truth.push(rover.trueRange());
    out[o + 6] = rover.bumper ? 1 : 0;
    out[o + 7] = rover.cmdLeft / this.params.maxWheelSpeed;
    out[o + 8] = rover.cmdRight / this.params.maxWheelSpeed;
    const line = rover.line();
    for (let i = 0; i < this.lineCount; i++) out[o + ROVER_COLUMNS + i] = line[i];
  }

  scan(step: number, t: number, emit: (event: RunEvent) => void): number[] {
    const d = this.rover.scan(this.scanner);
    // One drawing per simulation step is plenty.
    if (step !== this.scanStep) {
      this.scanStep = step;
      const p = this.rover.pose;
      emit({ t, k: "scan", x: p.x, y: p.y, theta: p.theta, d });
    }
    return d;
  }
}

/** The older arm, seen from above. The bench seen from the side is `BenchModel` in arm-bench.ts. */
class ArmModel implements ArmDriver {
  readonly scene: ArmScene;
  readonly links: readonly number[];
  readonly limits: readonly (readonly [number, number])[];
  q: number[];
  target: number[];
  closed = false;
  /** 0 closed .. 1 open, animated. */
  gripper = 1;
  held = -1;
  readonly objects: { id: string; x: number; y: number; r: number }[];
  readonly reached: { id: string; t: number }[] = [];
  private warned = new Set<number>();
  private readonly warn: (text: string) => void;

  constructor(scene: ArmScene, warn: (text: string) => void) {
    this.scene = scene;
    this.links = scene.links;
    this.limits = scene.limits;
    this.warn = warn;
    this.q = clampJoints([...scene.start], scene.limits);
    this.target = [...this.q];
    this.objects = scene.objects.map((o) => ({ id: o.id, x: o.x, y: o.y, r: o.r }));
  }

  tip(): Vec2 {
    return tipOf(this.q, this.scene.links);
  }

  joints(): number[] {
    return [...this.q];
  }

  holding(): string | null {
    return this.held >= 0 ? this.objects[this.held].id : null;
  }

  look(): never {
    throw new HostError("RobotError", NO_CAMERA);
  }

  setJoints(q: number[]): void {
    const limited = clampJoints(q, this.scene.limits);
    limited.forEach((value, i) => {
      if (Math.abs(value - q[i]) > 1e-9 && !this.warned.has(i)) {
        this.warned.add(i);
        const [lo, hi] = this.scene.limits[i];
        this.warn(`Joint ${i + 1} cannot reach ${q[i].toFixed(2)} rad. Its limits are ${lo.toFixed(2)} to ${hi.toFixed(2)}, so it stops at ${value.toFixed(2)}.`);
      }
    });
    this.target = limited;
  }

  arrived(): boolean {
    return this.q.every((value, i) => Math.abs(value - this.target[i]) < 1e-6);
  }

  grip(closed: boolean): void {
    this.closed = closed;
    if (!closed) {
      this.held = -1;
      return;
    }
    if (this.held >= 0) return;
    const tip = this.tip();
    let best = -1;
    let bestDistance = Infinity;
    this.objects.forEach((object, i) => {
      const d = Math.hypot(object.x - tip.x, object.y - tip.y);
      const reach = this.scene.gripRange ?? object.r + 0.01;
      if (d <= reach && d < bestDistance) {
        best = i;
        bestDistance = d;
      }
    });
    this.held = best;
  }

  step(dt: number, t: number, emit: (event: RunEvent) => void): void {
    const most = (this.scene.jointSpeed ?? 2) * dt;
    for (let i = 0; i < this.q.length; i++) this.q[i] += clamp(this.target[i] - this.q[i], -most, most);
    const goal = this.closed ? 0 : 1;
    this.gripper += clamp(goal - this.gripper, -dt / 0.15, dt / 0.15);
    const tip = this.tip();
    if (this.held >= 0) {
      this.objects[this.held].x = tip.x;
      this.objects[this.held].y = tip.y;
    }
    for (const target of this.scene.targets) {
      if (!this.reached.some((r) => r.id === target.id) && Math.hypot(tip.x - target.x, tip.y - target.y) <= target.r) {
        this.reached.push({ id: target.id, t });
        emit({ t, k: "goal", id: target.id });
      }
    }
  }

  write(out: Float32Array, o: number): void {
    const n = this.q.length;
    for (let i = 0; i < n; i++) out[o + i] = this.q[i];
    out[o + n] = this.gripper;
    out[o + n + 1] = this.held;
    this.objects.forEach((object, i) => {
      out[o + n + 2 + 2 * i] = object.x;
      out[o + n + 3 + 2 * i] = object.y;
    });
  }
}

class MotorModel {
  readonly motor: Motor;
  input = 0;

  constructor(scene: MotorScene) {
    this.motor = new Motor({ ...DEFAULT_MOTOR, ...(scene.params ?? {}) });
  }

  step(dt: number): void {
    this.motor.step(this.input, dt);
  }

  write(out: Float32Array, o: number): void {
    out[o] = this.motor.position;
    out[o + 1] = this.motor.velocity;
    out[o + 2] = this.motor.input;
  }
}

export class SimSession extends Session {
  readonly scene: Scene;
  readonly layout: FrameLayout;
  private rover: RoverModel | null = null;
  /** The arm the program's calls go to, whatever it stands on. One of the three below. */
  private arm: ArmDriver | null = null;
  private topDown: ArmModel | null = null;
  private bench: BenchModel | null = null;
  /** The arm on the rover, when this rover carries one. The rover is then there too. */
  private mounted: RoverArmModel | null = null;
  private motor: MotorModel | null = null;

  /** The rover's sensors the program has read, by method name. The lab's picture shows a sensor's beam only for a program that looks. */
  readonly used = new Set<string>();

  /** A rover with an arm: what its body has run into, by name. */
  private readonly touched: { t: number; what: string }[] = [];
  /** The last thing it was against, and when. */
  private scraping: { t: number; what: string } | null = null;

  private steps = 0;
  /** Sleep that has been asked for but is not yet a whole step. */
  private carry = 0;
  private frames: Float32Array;
  private count = 0;
  private sent = 0;
  /** Set when the program ends: its time and how many frames belong to it (the rest is the rover coasting). */
  private programTime: number | null = null;
  private programFrames = 0;
  private commandedStop = false;
  private timeUp = false;
  /** A world judged on laps: the run is over when this many are done. 0 for no such rule. */
  lapsWanted = 0;
  /** True when the run ended because the laps asked for were done, not because time ran out. */
  lapsDone = false;
  /** The last light the program asked for, so asking for the same one on every pass is recorded once. */
  private lit = "";
  /** When the program last set the wheels, s. */
  private commandedAt = 0;
  private traces = new Map<string, Trace | null>();
  private readonly seed: number | undefined;
  /** What `task` knows about the room, made when a program first asks. */
  private known: { scanner: MapScanner; floor: OpenFloor; rng: Rng } | null = null;

  constructor(runId: number, scene: Scene, maxTime: number, noise: RoverNoise | undefined, post: Post, seed?: number, world = 0) {
    super(runId, maxTime, post);
    this.scene = scene;
    this.seed = seed;
    this.world = world;
    if (scene.kind === "rover") {
      const model = new RoverModel(scene, noise, seed);
      this.rover = model;
      const own = ROVER_COLUMNS + model.lineCount;
      this.layout = { kind: "rover", stride: own, lineSensors: model.lineCount };
      if (hasMountedArm(scene)) {
        this.mounted = new RoverArmModel(scene, () => model.rover.pose, (event) => this.emit(event), (text, t) => this.out("system", text, t));
        this.arm = this.mounted;
        this.layout = { ...this.layout, stride: own + MOUNTED_COLUMNS, arm: own };
      }
    } else if (isBench(scene)) {
      this.bench = benchModel(scene, (event) => this.emit(event), (text, t) => this.out("system", text, t));
      this.arm = this.bench;
      this.layout = this.bench.layout;
    } else if (scene.kind === "arm") {
      this.topDown = new ArmModel(scene, (text) => this.out("system", text));
      this.arm = this.topDown;
      this.layout = { kind: "arm", stride: scene.links.length + 2 + 2 * scene.objects.length, joints: scene.links.length, objects: scene.objects.length };
    } else if (scene.kind === "motor") {
      this.motor = new MotorModel(scene);
      this.layout = { kind: "motor", stride: 3 };
    } else throw new Error("A lab with no robot runs in a NumbersSession.");
    this.frames = new Float32Array(this.layout.stride * 1024);
    this.record();
  }

  /** What Python needs to know before the program starts. */
  config(): Record<string, unknown> {
    const config: Record<string, unknown> = { backend: "sim", kind: this.scene.kind, maxTime: this.maxTime };
    if (this.seed !== undefined) config.seed = this.seed;
    if (this.rover) {
      const p = this.rover.params;
      config.constants = { WHEEL_BASE: p.wheelBase, WHEEL_RADIUS: p.wheelRadius, TICKS_PER_REV: p.ticksPerRev, MAX_SPEED: p.maxWheelSpeed, RANGE_MAX: p.rangeMax };
      config.caps = { encoders: true, line: this.rover.lineCount, bumper: true, heading: true, led: true, beep: true, scan: this.rover.scanner };
      config.beams = this.beams;
      if (this.rover.piloted) config.piloted = true;
      config.task = this.lesson();
    }
    if (this.arm) config.arm = { links: this.arm.links, limits: this.arm.limits };
    // The bins are the one thing a lesson tells an arm's program: `task.bins`.
    const bins = this.bench?.bins();
    if (bins) config.task = { bins };
    if (this.motor) config.motor = { maxInput: this.motor.motor.params.maxInput };
    return config;
  }

  clock(): number {
    return this.steps * SIM_DT + this.carry;
  }

  private record(): void {
    const stride = this.layout.stride;
    if ((this.count + 1) * stride > this.frames.length) {
      const bigger = new Float32Array(this.frames.length * 2);
      bigger.set(this.frames);
      this.frames = bigger;
    }
    const o = this.count * stride;
    if (this.rover) {
      this.rover.write(this.frames, o);
      if (this.mounted && this.layout.kind === "rover") this.mounted.write(this.frames, o + this.layout.arm!);
    } else if (this.bench) this.bench.write(this.frames, o);
    else if (this.topDown) this.topDown.write(this.frames, o);
    else if (this.motor) this.motor.write(this.frames, o);
    this.count += 1;
  }

  private step(): void {
    this.steps += 1;
    const t = this.steps * SIM_DT;
    const emit = (event: RunEvent) => this.emit(event);
    if (this.rover) {
      const model = this.rover;
      const { rover } = model;
      // The interlock: with the arm out, the wheels stand still whatever they were told.
      if (this.mounted && (rover.cmdLeft !== 0 || rover.cmdRight !== 0) && this.mounted.locks()) rover.stop();
      const hits = model.hits.length;
      model.step(SIM_DT, t, emit);
      if (this.mounted) {
        this.mounted.step(SIM_DT, t);
        if (model.hits.length > hits) {
          const what = touchedThing(rover.world, rover.pose);
          // Scraping along something is one touch, however often the body comes away from it and back.
          if (what !== this.scraping?.what || t - this.scraping.t > SCRAPE_GAP) {
            this.touched.push({ t, what });
            this.out("system", `The rover touched ${what}.`, t);
          }
          this.scraping = { t, what };
        }
      }
    } else if (this.bench) this.bench.step(SIM_DT, t);
    else if (this.topDown) this.topDown.step(SIM_DT, t, emit);
    else if (this.motor) this.motor.step(SIM_DT);
    this.record();
  }

  protected takeFrames(): { frames: Float32Array | null; count: number } {
    const n = this.count - this.sent;
    if (n <= 0) return { frames: null, count: 0 };
    const stride = this.layout.stride;
    const frames = this.frames.slice(this.sent * stride, this.count * stride);
    this.sent = this.count;
    return { frames, count: n };
  }

  /**
   * Advance simulated time. Returns 1 when the program asked for time beyond the cap and must end.
   * A program that sleeps exactly up to the cap and then finishes by itself ends normally.
   */
  sleep(seconds: number): number {
    if (this.timeUp) {
      this.touch();
      return 1;
    }
    this.carry += seconds;
    const n = Math.floor(this.carry / SIM_DT + 1e-6);
    if (n > 0) {
      this.spin = 0;
      this.carry = Math.max(0, this.carry - n * SIM_DT);
    } else {
      // Too short to move time on by a whole step: a loop of these is still a stuck loop.
      this.touch();
    }
    for (let i = 0; i < n; i++) {
      if (this.steps * SIM_DT >= this.maxTime - 1e-9) {
        this.timeUp = true;
        this.carry = 0;
        break;
      }
      this.step();
      if (this.rover?.fell) {
        // Over the edge: nothing the program does from here matters, so the run ends as it does at a time limit.
        this.timeUp = true;
        this.carry = 0;
        break;
      }
      if (this.lapsWanted > 0 && this.rover && this.rover.laps.length >= this.lapsWanted) {
        // The last lap is in: the race is over, and the program ends as it does at a time limit.
        this.timeUp = true;
        this.lapsDone = true;
        this.carry = 0;
        break;
      }
    }
    if (this.count - this.sent >= FLUSH_FRAMES || now() - this.lastFlush >= FLUSH_MS) this.flush();
    return this.timeUp ? 1 : 0;
  }

  /** The program is over, for whatever reason: stop the robot and let it come to rest. */
  finish(): void {
    if (this.programTime !== null) return;
    this.carry = 0;
    this.programTime = this.steps * SIM_DT;
    this.programFrames = this.count;
    if (this.rover) {
      const rover = this.rover.rover;
      this.rover.land();
      this.commandedStop = rover.cmdLeft === 0 && rover.cmdRight === 0;
      rover.stop();
      this.mounted?.halt();
      // A rover that has fallen is not coasting anywhere: the recording ends where the floor did. A package let go with the last line finishes falling.
      const settling = (): boolean => Math.abs(rover.left) > 0.002 || Math.abs(rover.right) > 0.002 || (this.mounted?.settling ?? false);
      for (let i = 0; !this.rover.fell && i < SETTLE_STEPS && settling(); i++) this.step();
    } else if (this.bench) {
      // The arm stays where it is. What it has let go of finishes falling, so an item dropped over its bin with the last line lands in it.
      this.bench.halt();
      for (let i = 0; i < SETTLE_STEPS && this.bench.settling; i++) this.step();
    } else if (this.topDown) {
      this.topDown.target = [...this.topDown.q];
    } else if (this.motor) {
      this.motor.input = 0;
    }
    this.flush();
  }

  /** When the rover went over an edge, s. Null if it did not. */
  get fellAt(): number | null {
    return this.rover?.fell?.t ?? null;
  }

  /** Seconds covered by the recording, including the rover coasting to rest. */
  duration(): number {
    return (this.count - 1) * SIM_DT;
  }

  /* ------------------------------- rover API ------------------------------ */

  private needRover(): RoverModel {
    if (!this.rover) throw new HostError("WrongLab", "This lab has no rover.");
    return this.rover;
  }

  wheels(left: number, right: number): void {
    this.touch();
    if (this.rover?.piloted) return;
    if ((left !== 0 || right !== 0) && this.mounted?.locks()) return;
    this.needRover().rover.setWheels(left, right);
    this.commandedAt = this.clock();
  }
  /** The lab drives by itself, after a settings search: a forward speed and a turn rate, given to the wheels as the search's own runs give them. */
  twist(v: number, w: number): void {
    this.touch();
    this.needRover().rover.setTwist(v, w);
    this.commandedAt = this.clock();
  }
  led(r: number, g: number, b: number): void {
    this.touch();
    // A state machine sets its light on every pass. Only a change is worth recording.
    const key = `${r},${g},${b}`;
    if (key === this.lit) return;
    this.lit = key;
    this.emit({ t: this.clock(), k: "led", r, g, b });
  }
  beep(hz: number, seconds: number): void {
    this.touch();
    this.emit({ t: this.clock(), k: "beep", hz, seconds });
  }
  range(): number {
    this.touch();
    this.used.add("range");
    return this.needRover().rover.range();
  }
  line(): number[] {
    this.touch();
    this.used.add("line");
    return this.needRover().rover.line();
  }
  encoders(): number[] {
    this.touch();
    this.used.add("encoders");
    return this.needRover().rover.encoders();
  }
  bumper(): boolean {
    this.touch();
    return this.needRover().rover.bumper;
  }
  heading(): number {
    this.touch();
    this.used.add("heading");
    // A gyro reads 0 when the program starts, whichever way the rover faces in the room: the same on a real robot.
    const model = this.needRover();
    return model.rover.heading() - model.headingZero;
  }
  scan(): number[] {
    this.touch();
    this.used.add("scan");
    return this.needRover().scan(this.steps, this.clock(), (event) => this.emit(event));
  }
  pose(): number[] {
    this.touch();
    const p = this.needRover().rover.pose;
    return [p.x, p.y, p.theta];
  }

  /* ------------------------ what the lesson tells it ----------------------- */

  /** How many readings `task.scan_at` gives: as many as the rover's own scanner, or 36 on a rover without one. */
  private get beams(): number {
    return this.rover?.scanner || 36;
  }

  /** What `task` says that never changes during a run: the map, if the lesson gives one, and the middle of the first goal. */
  private lesson(): { map: string[] | null; cell: number; topLeft: [number, number]; goal: [number, number] | null; stations: Record<string, [number, number, number]> | null } {
    if (this.scene.kind !== "rover") throw new Error("Only a rover's room has a map.");
    const map = lessonMap(this.scene);
    const goal = this.scene.world.goals?.[0];
    return { map: map?.rows ?? null, cell: map?.cell ?? 0, topLeft: [map?.left ?? 0, map?.top ?? 0], goal: goal ? [goal.x, goal.y] : null, stations: this.scene.stations ? Object.fromEntries(this.scene.stations.map(({ id, dock }) => [id, [dock.x, dock.y, dock.theta] as [number, number, number]])) : null };
  }

  protected override mapSize(): { rows: number; cols: number } | null {
    const map = this.scene.kind === "rover" ? lessonMap(this.scene) : null;
    return map && { rows: map.rows.length, cols: map.rows[0].length };
  }

  private map(): { scanner: MapScanner; floor: OpenFloor; rng: Rng } {
    if (this.known) return this.known;
    const model = this.needRover();
    // What turns up later is not on any map, and a pose on open floor may be where it will stand.
    const world = standing(model.rover.world);
    return (this.known = { scanner: new MapScanner(world, this.beams, model.params.rangeMax), floor: new OpenFloor(world), rng: streamFor(this.seed ?? DEFAULT_SEED, "task") });
  }

  /** Where the rover starts. Null when it was set down at random: that is for the program to find out. */
  taskStart(): number[] | null {
    this.touch();
    if (this.scene.kind === "rover" && this.scene.randomStart) return null;
    const start = this.needRover().rover.world.start;
    return [start.x, start.y, start.theta];
  }
  /** The scan from any pose, into `out`. False when the pose is not one. */
  taskScan(x: number, y: number, theta: number, out: Float64Array): boolean {
    this.touch();
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(theta)) return false;
    this.map().scanner.scanAt(x, y, theta, out);
    return true;
  }
  /** A pose on open floor, drawn from this run's own stream, into `out`. */
  taskRandom(out: Float64Array): void {
    this.touch();
    const { floor, rng } = this.map();
    const pose = floor.pose(rng);
    if (!pose) throw new HostError("RobotError", "This room has no open floor to put a pose on.");
    out[0] = pose.x;
    out[1] = pose.y;
    out[2] = pose.theta;
  }

  /* -------------------------------- arm API ------------------------------- */

  private needArm(): ArmDriver {
    if (!this.arm) throw new HostError("WrongLab", "This lab has no arm.");
    return this.arm;
  }

  armJoints(): number[] {
    this.touch();
    return this.needArm().joints();
  }
  /** An arm on a rover works only at a dock. Reading its joints and what it holds is allowed anywhere. */
  private reach(q?: readonly number[]): ArmDriver {
    const arm = this.needArm();
    const refusal = this.mounted?.refusal(q);
    if (refusal) throw new HostError("NotDocked", refusal);
    return arm;
  }

  armSet(q: number[]): void {
    this.touch();
    const to = Array.from(q);
    this.reach(to).setJoints(to);
  }
  armArrived(): boolean {
    return this.needArm().arrived();
  }
  armTip(): number[] {
    this.touch();
    const tip = this.needArm().tip();
    return [tip.x, tip.y];
  }
  armGrip(closed: boolean): void {
    this.touch();
    this.reach().grip(closed);
  }
  armHolding(): string {
    this.touch();
    return this.needArm().holding() ?? "";
  }
  armLook(): Seen | null {
    this.touch();
    return this.reach().look();
  }

  /* ------------------------------- motor API ------------------------------ */

  private needMotor(): MotorModel {
    if (!this.motor) throw new HostError("WrongLab", "This lab has no motor.");
    return this.motor;
  }

  motorSet(u: number): void {
    this.touch();
    const model = this.needMotor();
    const max = model.motor.params.maxInput;
    model.input = clamp(u, -max, max);
  }
  motorAngle(): number {
    this.touch();
    return this.needMotor().motor.position;
  }
  motorSpeed(): number {
    this.touch();
    return this.needMotor().motor.velocity;
  }

  /* ---------------------------- facts for checks -------------------------- */

  /** A recorded signal, over the program's own time only. */
  trace(signal: string): Trace | null {
    if (signal.startsWith("plot:")) return this.plotTrace(signal.slice(5));
    if (this.traces.has(signal)) return this.traces.get(signal) ?? null;
    const pick = this.picker(signal);
    let trace: Trace | null = null;
    if (pick) {
      const n = this.programTime === null ? this.count : this.programFrames;
      const t = new Float64Array(n);
      const v = new Float64Array(n);
      const stride = this.layout.stride;
      for (let i = 0; i < n; i++) {
        t[i] = i * SIM_DT;
        v[i] = pick(this.frames, i * stride);
      }
      trace = { t, v };
    }
    this.traces.set(signal, trace);
    return trace;
  }

  private picker(signal: string): ((f: Float32Array, o: number) => number) | null {
    if (this.rover) {
      const base = this.rover.params.wheelBase;
      if (signal === "range-true") {
        // Not a column of the frame: kept beside it, one value per frame.
        const truth = this.rover.truth;
        const stride = this.layout.stride;
        return (_, o) => truth[o / stride];
      }
      const table: Record<string, (f: Float32Array, o: number) => number> = {
        x: (f, o) => f[o],
        y: (f, o) => f[o + 1],
        heading: (f, o) => f[o + 2],
        left: (f, o) => f[o + 3],
        right: (f, o) => f[o + 4],
        speed: (f, o) => (f[o + 3] + f[o + 4]) / 2,
        "turn-rate": (f, o) => (f[o + 4] - f[o + 3]) / base,
        range: (f, o) => f[o + 5],
        "left-command": (f, o) => f[o + 7],
        "right-command": (f, o) => f[o + 8],
      };
      if (table[signal]) return table[signal];
      return this.mounted && this.layout.kind === "rover" ? this.armPicker(signal, this.layout.arm!) : null;
    }
    if (this.bench) return this.armPicker(signal, 0);
    if (this.topDown) {
      const links = this.topDown.scene.links;
      const n = links.length;
      const joint = /^q(\d+)$/.exec(signal);
      if (joint) {
        const index = Number(joint[1]) - 1;
        return index >= 0 && index < n ? (f, o) => f[o + index] : null;
      }
      if (signal === "tip-x" || signal === "tip-y") {
        const axis = signal === "tip-x" ? "x" : "y";
        return (f, o) => tipOf(Array.from(f.subarray(o, o + n)), links)[axis];
      }
      return null;
    }
    const table: Record<string, (f: Float32Array, o: number) => number> = {
      angle: (f, o) => f[o],
      speed: (f, o) => f[o + 1],
      input: (f, o) => f[o + 2],
    };
    // A scene that says its angle another way has that as a signal too, in its own unit: the lift's "height", in cm.
    const shown = this.shown();
    if (shown && signal === shown.name) return (f, o) => f[o] * shown.scale;
    return table[signal] ?? null;
  }

  /** The side-view arm's signals, from the columns that start `from` into a frame. */
  private armPicker(signal: string, from: number): ((f: Float32Array, o: number) => number) | null {
    const column = { q1: BENCH_COLUMN.shoulder, q2: BENCH_COLUMN.elbow, "effort-1": BENCH_COLUMN.shoulderEffort, "effort-2": BENCH_COLUMN.elbowEffort }[signal];
    if (column !== undefined) return (f, o) => f[o + from + column];
    const speed = { "speed-1": BENCH_COLUMN.shoulder, "speed-2": BENCH_COLUMN.elbow }[signal];
    // How far a joint came over the last few steps, as `Recording.jointSpeeds` has it: before the first frame it stood still.
    if (speed !== undefined) return (f, o) => (f[o + from + speed] - f[Math.max(0, o - SPEED_STEPS * this.layout.stride) + from + speed]) / (SPEED_STEPS * SIM_DT);
    if (signal === "tip-x" || signal === "tip-y") {
      const axis = signal === "tip-x" ? "x" : "y";
      return (f, o) => handOf([f[o + from + BENCH_COLUMN.shoulder], f[o + from + BENCH_COLUMN.elbow]])[axis];
    }
    return null;
  }

  /** How a motor scene says its angle (the lift: a height in centimetres), when it says it another way at all. */
  private shown(): MotorShown | undefined {
    return motorShown(this.scene);
  }

  facts(status: "ok" | "time-limit"): Facts {
    const facts: Facts = {
      kind: this.scene.kind,
      programTime: this.programTime ?? this.steps * SIM_DT,
      status,
      maxTime: this.maxTime,
      console: this.console,
      trace: (signal) => this.trace(signal),
      states: this.textRuns("state", this.programTime ?? this.steps * SIM_DT),
    };
    if (this.rover) {
      const rover = this.rover.rover;
      facts.rover = {
        pose: { ...rover.pose },
        commandedStop: this.commandedStop,
        distance: rover.odometer,
        hits: this.rover.hits,
        reached: this.rover.reached,
        goals: rover.world.goals ?? [],
        // The run ends at a fall, so the last wheel command is the one that drove the rover over the edge.
        fell: this.rover.fell ? { ...this.rover.fell, commandedAt: this.commandedAt } : null,
        drops: (rover.world.drops ?? []).length,
        coverage: () => this.coverage(),
        stuck: (window, minMove) => this.stuck(window, minMove),
      };
      const end = facts.programTime;
      // Laps and time off the tape are the program's own: the rover coasting to rest afterwards adds nothing.
      if (this.rover.track) facts.rover.track = { laps: this.rover.laps.filter((lap) => lap.t <= end + 1e-9), par: this.rover.track.par };
      if ((rover.world.tapes ?? []).length > 0) {
        facts.rover.offTape = this.rover.offTape.filter((stretch) => stretch.from <= end + 1e-9).map((stretch) => ({ ...stretch, to: Math.min(stretch.to, end) }));
      }
    }
    if (this.mounted) {
      const { arm, reaches, touches } = this.mounted;
      facts.mounted = {
        q: [...arm.sim.q],
        tip: arm.sim.tip(),
        holding: arm.sim.holding(),
        docked: arm.docked,
        place: arm.place,
        deliveredAt: arm.delivered ? arm.deliveredAt : null,
        armTouches: [...touches],
        roverTouches: this.touched,
        reaches,
        refused: this.mounted.refused,
        fellAt: this.mounted.fellAt,
        lockedAt: this.mounted.lockedAt,
      };
    }
    if (this.bench) {
      const { sim, reached, touches } = this.bench;
      const pad = sim.bench.pad;
      facts.arm = {
        q: [...sim.q],
        tip: sim.tip(),
        holding: sim.holding(),
        objects: [],
        zones: [],
        targets: pad ? [{ id: "pad", x: pad.x, y: pad.y, r: PAD_REACHED, label: "Pad" }] : [],
        reached,
        touches,
        sorting: { sorted: sim.sorted, wrong: sim.wrong, dropped: sim.dropped },
      };
    }
    if (this.topDown) {
      const arm = this.topDown;
      const scene = arm.scene;
      facts.arm = {
        q: [...arm.q],
        tip: arm.tip(),
        holding: arm.held >= 0 ? arm.objects[arm.held].id : null,
        objects: arm.objects.map((o, i) => ({ ...scene.objects[i], x: o.x, y: o.y })),
        zones: scene.zones,
        targets: scene.targets,
        reached: arm.reached,
      };
    }
    if (this.motor) {
      const motor = this.motor.motor;
      facts.motor = { angle: motor.position, speed: motor.velocity, input: motor.input };
      const shown = this.shown();
      if (shown) facts.shown = shown;
    }
    return facts;
  }

  private covered: { reachable: number; times: Float64Array } | null = null;

  /**
   * Floor coverage over the program's own time (widgets.md S14): how many cells the rover's centre could reach, and
   * when each one that was covered first was, in time order. Worked out once, from the recorded path.
   */
  coverage(): { reachable: number; times: Float64Array } {
    if (this.covered) return this.covered;
    const model = this.rover;
    if (!model) return (this.covered = { reachable: 0, times: new Float64Array(0) });
    const cover = new Coverage(coverGrid(model.rover.world, model.params.bodyRadius));
    const n = this.programTime === null ? this.count : this.programFrames;
    const stride = this.layout.stride;
    const times: number[] = [];
    for (let i = 0; i < n; i++) {
      const before = cover.count;
      if (cover.visit(this.frames[i * stride], this.frames[i * stride + 1])) for (let k = before; k < cover.count; k++) times.push(i * SIM_DT);
    }
    return (this.covered = { reachable: cover.grid.count, times: Float64Array.from(times) });
  }

  /** The first span of `window` seconds in which the rover's centre never got `minMove` metres from where the span began. */
  stuck(window: number, minMove: number): { from: number; at: number } | null {
    const x = this.trace("x");
    const y = this.trace("y");
    return x && y ? firstStuck(x.v, y.v, SIM_DT, window, minMove) : null;
  }

  /** The same facts as plain JSON, for the `sim` object that `expr` checks see in Python. */
  simObject(facts: Facts): Record<string, unknown> {
    const sim: Record<string, unknown> = { kind: facts.kind, time: facts.programTime, output: facts.console };
    if (facts.rover) {
      const r = facts.rover;
      Object.assign(sim, {
        x: r.pose.x,
        y: r.pose.y,
        theta: r.pose.theta,
        pose: [r.pose.x, r.pose.y, r.pose.theta],
        distance: r.distance,
        collisions: r.hits.length,
        reached: r.reached.map((g) => g.id),
        stopped: r.commandedStop,
        laps: (r.track?.laps ?? []).map((lap) => lap.seconds),
        par: r.track?.par ?? null,
        off_tape: (r.offTape ?? []).reduce((sum, stretch) => sum + (stretch.to - stretch.from), 0),
        fell: r.fell ? r.fell.t : null,
      });
    }
    if (facts.states) {
      // The program's states as it named them: each one it was in, in order, and how often it changed.
      sim.states = facts.states.map((run) => run.value);
      sim.state_changes = Math.max(0, facts.states.length - 1);
      sim.state_times = facts.states.map((run) => run.from);
    }
    if (facts.arm) {
      const a = facts.arm;
      Object.assign(sim, {
        joints: a.q,
        tip: [a.tip.x, a.tip.y],
        holding: a.holding,
        objects: Object.fromEntries(a.objects.map((o) => [o.id, [o.x, o.y]])),
        reached: a.reached.map((g) => g.id),
        ...(a.touches ? { collisions: a.touches.length } : {}),
        // Items from the feeder: in the bin of their colour, in another's, and anywhere else.
        ...a.sorting,
      });
    }
    if (facts.mounted) {
      const m = facts.mounted;
      Object.assign(sim, {
        joints: m.q,
        tip: [m.tip.x, m.tip.y],
        holding: m.holding,
        docked: m.docked,
        package: m.place,
        delivered: m.deliveredAt !== null,
        delivered_at: m.deliveredAt,
        collisions: m.roverTouches.length + m.armTouches.length,
        arm_touched: m.armTouches.map((one) => one.what.replace(/^.* touched /, "")),
        rover_touched: m.roverTouches.map((one) => one.what),
        // The program told the wheels to turn while the arm was out, and they stayed locked.
        wheels_locked: m.lockedAt !== null,
        // How the rover stood at each station when the program first used the arm there.
        parked: m.reaches,
      });
    }
    if (facts.motor) Object.assign(sim, { angle: facts.motor.angle, speed: facts.motor.speed, input: facts.motor.input });
    // The lift's `sim.height`: the final angle as the scene says it, beside the angle itself.
    if (facts.motor && facts.shown) sim[facts.shown.name] = facts.motor.angle * facts.shown.scale;
    return sim;
  }
}

/* -------------------------------------------------------------------------- */
/*  No robot: a program about numbers (widgets.md C20)                        */
/* -------------------------------------------------------------------------- */

/**
 * A program with nothing to drive. Nothing here takes simulated time, so everything it prints is stamped 0 and shows
 * at once. `maxTime` is real seconds here: Python itself stops a `while` loop that is still going by then, and the page
 * ends anything else a second later (see `startRun`).
 */
export class NumbersSession extends Session {
  readonly layout = null;
  /** Seconds the program has asked to sleep, which is all its clock() can count. */
  slept = 0;
  private readonly seed: number | undefined;
  private readonly began = now();
  private took: number | null = null;

  constructor(runId: number, maxTime: number, post: Post, seed?: number, world = 0) {
    super(runId, maxTime, post);
    this.seed = seed;
    this.world = world;
  }

  config(): Record<string, unknown> {
    return { backend: "sim", kind: "python", patience: this.maxTime, ...(this.seed === undefined ? {} : { seed: this.seed }) };
  }
  clock(): number {
    return 0;
  }
  protected takeFrames(): { frames: null; count: number } {
    return { frames: null, count: 0 };
  }
  /** A loop with no sleep() in it is what these programs are made of. */
  protected override touch(): void {}

  override out(stream: "stdout" | "stderr" | "system", text: string, at?: number): void {
    super.out(stream, text, at);
    // A program caught in a loop is ended from outside: what it had printed by then should be on the page. The first
    // lines go at once, because a program that is stuck has often printed only a few.
    if (this.console.length <= 20 || now() - this.lastFlush >= FLUSH_MS) this.flush();
  }

  sleep(seconds: number): number {
    this.slept += seconds;
    return 0;
  }

  finish(): void {
    this.took ??= (now() - this.began) / 1000;
    this.flush();
  }

  facts(status: "ok" | "time-limit"): Facts {
    return { kind: "python", programTime: this.took ?? 0, status, maxTime: this.maxTime, console: this.console, trace: () => null };
  }
  simObject(facts: Facts): Record<string, unknown> {
    return { time: facts.programTime, output: facts.console };
  }
}

/* -------------------------------------------------------------------------- */
/*  A real robot, reached through the page                                    */
/* -------------------------------------------------------------------------- */

/** How often a sleeping hardware program checks in, ms. Also the heartbeat the page's watchdog listens for. */
const SLICE_MS = 50;

export class HardwareSession extends Session {
  readonly layout = null;
  private readonly constants: RobotConstants;
  private readonly caps: RobotCapabilities;
  private telemetry: RobotTelemetry | null;
  private readonly start = now();
  private timeUp = false;

  constructor(runId: number, maxTime: number, robot: { constants: RobotConstants; capabilities: RobotCapabilities; telemetry: RobotTelemetry | null }, post: Post) {
    super(runId, maxTime, post);
    this.constants = robot.constants;
    this.caps = robot.capabilities;
    this.telemetry = robot.telemetry;
  }

  config(): Record<string, unknown> {
    return { backend: "hardware", kind: "rover", maxTime: this.maxTime, constants: this.constants, caps: this.caps };
  }

  clock(): number {
    return (now() - this.start) / 1000;
  }

  protected takeFrames(): { frames: Float32Array | null; count: number } {
    return { frames: null, count: 0 };
  }

  setTelemetry(telemetry: RobotTelemetry | null): void {
    this.telemetry = telemetry;
  }

  private send(command: HardwareCommand): void {
    this.post({ type: "hw", runId: this.runId, command });
  }

  private reading(): RobotTelemetry {
    if (!this.telemetry) throw new HostError("RobotError", "The robot has not sent any readings yet. Wait a moment and try again.");
    return this.telemetry;
  }

  /** Really waits. Python blocks on the returned promise through JSPI, so the program stays synchronous. */
  async sleepAsync(seconds: number): Promise<number> {
    if (this.timeUp) return 1;
    this.spin = 0;
    const until = now() + seconds * 1000;
    const cap = this.start + this.maxTime * 1000;
    this.flush();
    for (;;) {
      const t = now();
      if (t >= cap) {
        this.timeUp = true;
        break;
      }
      const left = Math.min(until, cap) - t;
      if (left <= 0) break;
      await new Promise((resolve) => setTimeout(resolve, Math.min(left, SLICE_MS)));
      // Doubles as the heartbeat: the page knows the program is alive and waiting.
      this.flush();
    }
    return this.timeUp ? 1 : 0;
  }

  finish(): void {
    this.send({ op: "wheels", left: 0, right: 0 });
    this.flush();
  }

  wheels(left: number, right: number): void {
    this.touch();
    this.send({ op: "wheels", left: clamp(left, -1, 1), right: clamp(right, -1, 1) });
  }
  led(r: number, g: number, b: number): void {
    this.touch();
    this.send({ op: "led", r, g, b });
  }
  beep(hz: number, seconds: number): void {
    this.touch();
    this.send({ op: "beep", hz, seconds });
  }
  range(): number {
    this.touch();
    const { range } = this.reading();
    if (range === null || range === undefined) throw new HostError("RobotError", "This robot has no distance sensor.");
    return range;
  }
  line(): number[] {
    this.touch();
    const { line } = this.reading();
    if (!line) throw new HostError("RobotError", "The line sensor has not sent a reading yet.");
    return [...line];
  }
  encoders(): number[] {
    this.touch();
    const { encoders } = this.reading();
    if (!encoders) throw new HostError("RobotError", "The encoders have not sent a reading yet.");
    return [encoders[0], encoders[1]];
  }
  bumper(): boolean {
    this.touch();
    return this.reading().bumper ?? false;
  }
  heading(): number {
    this.touch();
    const { heading } = this.reading();
    if (heading === null || heading === undefined) throw new HostError("RobotError", "The gyro has not sent a reading yet.");
    return heading;
  }
  scan(): number[] {
    this.touch();
    const { scan } = this.reading();
    if (!scan) throw new HostError("RobotError", "The scanner has not finished its first sweep yet.");
    return [...scan];
  }
}

/* -------------------------------------------------------------------------- */
/*  The object Python imports as _setpoint_host                               */
/* -------------------------------------------------------------------------- */

/** A Python array this side can write numbers into. */
type NumberBuffer = { copy(): NumberBuffer; destroy(): void; getBuffer(type: "f64"): { data: Float64Array; release(): void } };

/**
 * A Python array, seen from here. Python's memory moves when it grows, and a view of it is then empty: this looks
 * again when that happens.
 */
class SharedNumbers {
  private proxy: NumberBuffer | null = null;
  private held: { data: Float64Array; release(): void } | null = null;

  use(proxy: NumberBuffer): void {
    this.held?.release();
    this.proxy?.destroy();
    this.held = null;
    // The proxy Python passes is gone when the call returns. A copy stays.
    this.proxy = proxy.copy();
  }

  get data(): Float64Array {
    if (this.held && this.held.data.length > 0) return this.held.data;
    if (!this.proxy) throw new HostError("NoRun", "No program is running.");
    this.held?.release();
    this.held = this.proxy.getBuffer("f64");
    return this.held.data;
  }
}

/**
 * Plain functions only, with stable identities: Python looks each one up once and keeps it.
 * Arrays go back as JavaScript arrays (Python calls .to_py() on them); "nothing" is an empty string, never null.
 */
export function createHost(current: () => Session | null) {
  const any = (): Session => {
    const session = current();
    if (!session) throw new HostError("NoRun", "No program is running.");
    return session;
  };
  const sim = (): SimSession => {
    const session = any();
    if (session instanceof NumbersSession) throw new HostError("RobotError", "This lab has no robot: it is about the numbers.");
    if (!(session instanceof SimSession)) throw new HostError("RobotError", "That only works in the simulator.");
    return session;
  };
  const rover = (): SimSession | HardwareSession => any() as SimSession | HardwareSession;
  const numbers = new SharedNumbers();

  return {
    wheels: (left: number, right: number) => rover().wheels(left, right),
    led: (r: number, g: number, b: number) => rover().led(r, g, b),
    beep: (hz: number, seconds: number) => rover().beep(hz, seconds),
    range: () => rover().range(),
    line: () => rover().line(),
    encoders: () => rover().encoders(),
    bumper: () => rover().bumper(),
    heading: () => rover().heading(),
    scan: () => rover().scan(),
    pose: () => sim().pose(),
    task_buffer: (buffer: NumberBuffer) => numbers.use(buffer),
    task_start: () => sim().taskStart() ?? undefined,
    task_scan: (x: number, y: number, theta: number) => sim().taskScan(x, y, theta, numbers.data),
    task_random: () => sim().taskRandom(numbers.data),
    arm_joints: () => sim().armJoints(),
    arm_set: (q: number[]) => sim().armSet(q),
    arm_arrived: () => sim().armArrived(),
    arm_tip: () => sim().armTip(),
    arm_grip: (closed: boolean) => sim().armGrip(closed),
    arm_holding: () => sim().armHolding(),
    // [colour, kind, x], with an empty colour for a thing that has none; nothing at all for an empty pad.
    arm_look: () => {
      const seen = sim().armLook();
      return seen ? [seen.colour ?? "", seen.kind, seen.x] : undefined;
    },
    motor_set: (u: number) => sim().motorSet(u),
    motor_angle: () => sim().motorAngle(),
    motor_speed: () => sim().motorSpeed(),
    sleep: (seconds: number) => {
      const session = any();
      return session instanceof NumbersSession ? session.sleep(seconds) : sim().sleep(seconds);
    },
    sleep_async: (seconds: number) => {
      const session = any();
      if (!(session instanceof HardwareSession)) throw new HostError("RobotError", "sleep_async is for hardware runs.");
      return session.sleepAsync(seconds);
    },
    clock: () => {
      const session = any();
      return session instanceof NumbersSession ? session.slept : session.clock();
    },
    plot: (name: string, value: number | string) => any().plot(name, value),
    plot_dot: (name: string, x: number, y: number) => any().plotDot(name, x, y),
    plot_cloud: (name: string, poses: { getBuffer(type: "f32"): { data: Float32Array; release(): void } }) => {
      const buffer = poses.getBuffer("f32");
      const copy = buffer.data.slice();
      buffer.release();
      any().plotCloud(name, copy);
    },
    plot_line: (name: string, points: { getBuffer(type: "f32"): { data: Float32Array; release(): void } }) => {
      const buffer = points.getBuffer("f32");
      const copy = buffer.data.slice();
      buffer.release();
      any().plotRoute(name, copy);
    },
    plot_grid: (name: string, rows: string) => any().plotGrid(name, rows),
    plot_nothing: (name: string) => any().plotNothing(name),
    labels: (signal: string) => any().plotLabels(signal.replace(/^plot:/, "")) ?? [],
    out: (stream: "stdout" | "stderr" | "system", text: string) => any().out(stream, text),
    trace: (signal: string) => {
      const session = any();
      const trace = session instanceof SimSession ? session.trace(signal) : session.plotTrace(signal.replace(/^plot:/, ""));
      if (!trace) return [];
      const flat: number[] = new Array(trace.v.length * 2);
      for (let i = 0; i < trace.v.length; i++) {
        flat[2 * i] = trace.t[i];
        flat[2 * i + 1] = trace.v[i];
      }
      return flat;
    },
  };
}
