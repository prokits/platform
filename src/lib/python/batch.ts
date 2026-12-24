/**
 * Many runs of one program: the copies it runs in, each run in a form that is cheap to play back, and what
 * to say about how each ended. No React in here. The batch runner widget draws what this works out.
 */
import type { Vec2 } from "@/lib/math/vec";
import { type Behaviour, type Pose, type RoverParams, type RunResult, behaviourDuration, createBehaviour, createRng, fleet, streamFor } from "@/lib/sim";
import type { Recording } from "./recording";
import { SceneError, noiseOf, placed, resolveWorlds, roverParams } from "./scenes";
import { type LabError, type LabVariant, type LabWorld, type NoiseInput, type RoverScene, SIM_DT } from "./types";

/** One of the rovers or worlds a batch runs in. Everything but the label is optional: what is left out is the batch's own. */
export type BatchVariant = Pick<LabVariant, "label" | "scene" | "rover" | "noise" | "payload" | "seed" | "call">;

/**
 * Small differences between copies, as rovers from the same box have. Each is a standard deviation, and no
 * copy is ever more than two of them from the middle.
 */
export type BatchVary = {
  /** Each copy gets its own constant mismatch between its wheels. 0.005 is half a percent. */
  wheelBias?: number;
  /** Every copy's wheels slip a little, differently at every step. 0.02 is 2%. */
  wheelSlip?: number;
  /** Each copy gets its own top speed. 0.05 is about 5% either way. */
  maxWheelSpeed?: number;
  /** Each copy gets its own steady drift of the gyro, rad/s, either way. 0.0003 is about 1° a minute. */
  gyroDrift?: number;
  /** Each copy starts a little off its mark: metres of position, radians of heading. */
  start?: [metres: number, radians: number];
};

export type BatchOptions = {
  variants?: BatchVariant[];
  /** How many copies, when `variants` are not listed. */
  count?: number;
  vary?: BatchVary;
  /** Copy i uses seed + i unless its variant names one. Defaults to 1. */
  seed?: number;
  /** The seeds by name, one per copy, in place of seed + i. Without `variants` or `count`, there is one copy per seed. */
  seeds?: number[];
  /** Imperfections every copy has, under what its variant says: the noise of the code lab whose program this is. */
  noise?: NoiseInput;
};

/** The most copies a batch draws. */
export const BATCH_LIMIT = 100;

const sceneOf = (copy: LabWorld): RoverScene => copy.scene as RoverScene;

/**
 * The copies a batch runs in, each with everything worked out: its world, its rover, its imperfections and its seed.
 * The same options always give the same copies. Throws a SceneError, written for the lesson's author, when they cannot work.
 */
export function batchCopies(scene: RoverScene, options: BatchOptions = {}): LabWorld[] {
  const { variants, vary, seed = 1, seeds } = options;
  if (seeds && seeds.some((one) => !Number.isInteger(one))) throw new SceneError(`seeds is [${seeds.join(", ")}]. Each seed is a whole number.`);
  let copies: LabWorld[];
  if (variants && variants.length > 0) {
    copies = resolveWorlds("rover", scene, variants, options.noise);
  } else {
    const noise = noiseOf(options.noise);
    const count = options.count ?? seeds?.length ?? 1;
    if (!Number.isInteger(count) || count < 1 || count > BATCH_LIMIT) throw new SceneError(`count is ${count}. Give a whole number from 1 to ${BATCH_LIMIT}.`);
    copies = Array.from({ length: count }, (_, i) => ({ label: count === 1 ? "" : `Rover ${i + 1}`, scene, ...(noise ? { noise } : {}) }));
  }
  if (copies.length > BATCH_LIMIT) throw new SceneError(`A batch draws at most ${BATCH_LIMIT} runs. This one has ${copies.length}.`);
  if (seeds && seeds.length !== copies.length) throw new SceneError(`seeds names ${seeds.length} ${seeds.length === 1 ? "seed" : "seeds"} and there are ${copies.length} ${copies.length === 1 ? "run" : "runs"}. Give one seed for each run.`);

  return copies.map((copy, i) => {
    const own = copy.seed ?? seeds?.[i] ?? seed + i;
    if (!vary) return placed({ ...copy, seed: own });
    // A separate random stream for the copy's build differences, so it does not echo the rover's own noise.
    const rng = createRng(Math.imul(own, 0x9e3779b1) ^ 0x5bd1e995);
    const draw = (sigma: number): number => Math.max(-2 * sigma, Math.min(2 * sigma, rng.gauss(sigma)));
    let made = sceneOf(placed({ ...copy, seed: own }));
    const noise = { ...made.noise, ...copy.noise };
    if (vary.wheelBias) noise.wheelBias = (noise.wheelBias ?? 0) + draw(vary.wheelBias);
    if (vary.wheelSlip) noise.wheelSlip = Math.hypot(noise.wheelSlip ?? 0, vary.wheelSlip);
    if (vary.maxWheelSpeed) made = { ...made, rover: { ...made.rover, maxWheelSpeed: roverParams(made).maxWheelSpeed * Math.max(0.05, 1 + draw(vary.maxWheelSpeed)) } };
    if (vary.start) {
      const [metres, radians] = vary.start;
      const start = made.world.start;
      made = { ...made, world: { ...made.world, start: { x: start.x + draw(metres), y: start.y + draw(metres), theta: start.theta + draw(radians) } } };
    }
    // Drawn last: a batch that does not ask for it has the copies it always had.
    if (vary.gyroDrift) noise.gyroDrift = (noise.gyroDrift ?? 0) + draw(vary.gyroDrift);
    return { ...copy, scene: made, noise, seed: own };
  });
}

/* -------------------------------------------------------------------------- */
/*  Tiles: a row for each call                                                */
/* -------------------------------------------------------------------------- */

/**
 * The variants of a grid of tiles, each with a name of its own. In a grid the same seeds come back in every row, so
 * a run is named by its label or its seed, with its call in front when it has one: "localise(0.10, 0), Seed 3".
 */
export function tileVariants(variants: readonly BatchVariant[]): BatchVariant[] {
  return variants.map((variant, i) => {
    const own = variant.label?.trim() || (variant.seed !== undefined ? `Seed ${variant.seed}` : `Run ${i + 1}`);
    const call = variant.call?.trim();
    return { ...variant, label: call ? `${call}, ${own}` : own };
  });
}

/** Tiles in a row that has no call to share. */
const TILE_ROW = 10;

export type TileRow = {
  /** The call its runs share, or which runs they are: "Runs 1 to 10". */
  name: string;
  call: boolean;
  /** The runs in it, by their place in the batch. */
  runs: number[];
};

/** Runs that share a call share a row, in the order the calls first appear. Runs with no call go ten to a row. */
export function tileRows(copies: readonly LabWorld[]): TileRow[] {
  const rows: TileRow[] = [];
  const calls = new Map<string, TileRow>();
  let open: TileRow | null = null;
  copies.forEach((copy, i) => {
    if (copy.call) {
      let row = calls.get(copy.call);
      if (!row) {
        row = { name: copy.call, call: true, runs: [] };
        calls.set(copy.call, row);
        rows.push(row);
      }
      row.runs.push(i);
      return;
    }
    if (!open || open.runs.length >= TILE_ROW) {
      open = { name: "", call: false, runs: [] };
      rows.push(open);
    }
    open.runs.push(i);
  });
  for (const row of rows) if (!row.call) row.name = row.runs.length === 1 ? `Run ${row.runs[0] + 1}` : `Runs ${row.runs[0] + 1} to ${row.runs[row.runs.length - 1] + 1}`;
  return rows;
}

export type TileResult = {
  passed: boolean;
  /** What a check measured, where one has a number for it: "3 cm". */
  value: string;
  /** What the run's checks say, in one line: the first that failed, or the first of all. */
  said: string;
};

/** How a finished run did, judged as a code lab judges a case: it ran, and every check passed. */
export function tileResult(take: Recording): TileResult | null {
  const outcome = take.outcome;
  if (!outcome || outcome.status === "stopped" || outcome.status === "unavailable") return null;
  const ran = outcome.status === "ok" || outcome.status === "time-limit";
  if (!ran) return { passed: false, value: "Error", said: outcome.error ? `${outcome.error.title}. ${outcome.error.message}` : "The program stopped with an error." };
  const failed = outcome.checks.find((check) => !check.pass);
  return { passed: !failed, value: outcome.checks.find((check) => check.gauge)?.gauge ?? "", said: (failed ?? outcome.checks[0])?.message ?? "The program ran to its end." };
}

/* -------------------------------------------------------------------------- */
/*  One run, ready to play back                                               */
/* -------------------------------------------------------------------------- */

export type Track = {
  label: string;
  /** The world this copy ran in, and the rover that ran in it. */
  scene: RoverScene;
  params: RoverParams;
  /** Seconds between steps. Step i is at t = i * dt. */
  dt: number;
  count: number;
  x: Float32Array;
  y: Float32Array;
  theta: Float32Array;
  /** 1 at steps in which the rover was pressed against something. */
  bumper: Uint8Array;
  duration: number;
  /** The path, thinned to a point about every centimetre, and the step each point was taken at. */
  trail: Vec2[];
  trailStep: number[];
  /** When each goal was first touched, s. */
  goals: { id: string; t: number }[];
  /** When the rover first touched something, s. Null if it never did. */
  contactAt: number | null;
  /** Distance driven by each step, m, and by the end. */
  odometer: Float32Array;
  distance: number;
  /** Set when the program stopped with an error in this copy. */
  error?: LabError;
  /** What the batch's `notes` had to say about this run. Python programs only. */
  notes?: string[];
};

const TRAIL_SPACING = 0.012;

function makeTrack(copy: LabWorld, count: number, sample: (i: number) => { x: number; y: number; theta: number; bumper: boolean }, goals: { id: string; t: number }[], error?: LabError, /** Steps in which somebody carried the rover: not distance driven. */ carried?: ReadonlySet<number>): Track {
  const scene = sceneOf(copy);
  const n = Math.max(1, count);
  const track: Track = {
    label: copy.label,
    scene,
    params: roverParams(scene),
    dt: SIM_DT,
    count: n,
    x: new Float32Array(n),
    y: new Float32Array(n),
    theta: new Float32Array(n),
    bumper: new Uint8Array(n),
    duration: (n - 1) * SIM_DT,
    trail: [],
    trailStep: [],
    goals,
    contactAt: null,
    odometer: new Float32Array(n),
    distance: 0,
    error,
  };
  for (let i = 0; i < n; i++) {
    const at = count > 0 ? sample(i) : { ...scene.world.start, bumper: false };
    track.x[i] = at.x;
    track.y[i] = at.y;
    track.theta[i] = at.theta;
    if (at.bumper) {
      track.bumper[i] = 1;
      track.contactAt ??= i * SIM_DT;
    }
    if (i > 0 && !carried?.has(i)) track.distance += Math.hypot(track.x[i] - track.x[i - 1], track.y[i] - track.y[i - 1]);
    track.odometer[i] = track.distance;
    const last = track.trail[track.trail.length - 1];
    if (!last || i === n - 1 || Math.hypot(last.x - track.x[i], last.y - track.y[i]) >= TRAIL_SPACING) {
      track.trail.push({ x: track.x[i], y: track.y[i] });
      track.trailStep.push(i);
    }
  }
  return track;
}

/** A run recorded by the code lab's worker, as a track. */
export function recordingTrack(copy: LabWorld, recording: Recording): Track {
  const rover = recording.layout?.kind === "rover";
  const outcome = recording.outcome;
  const error = outcome && outcome.status !== "ok" && outcome.status !== "time-limit" ? outcome.error : undefined;
  const track = makeTrack(
    copy,
    rover ? recording.count : 0,
    (i) => ({ x: recording.at(i, 0), y: recording.at(i, 1), theta: recording.at(i, 2), bumper: recording.at(i, 6) > 0.5 }),
    recording.goals.map((goal) => ({ id: goal.id, t: goal.t })),
    error,
    recording.pickups.length > 0 ? new Set(recording.pickups.map((one) => Math.round(one.t / SIM_DT))) : undefined,
  );
  if (outcome?.notes && outcome.notes.length > 0) track.notes = outcome.notes;
  return track;
}

function resultTrack(copy: LabWorld, result: RunResult): Track {
  const frames = result.frames;
  const goals: { id: string; t: number }[] = [];
  const seen = new Set<string>();
  for (const frame of frames) {
    if (frame.goals.length === seen.size) continue;
    for (const id of frame.goals) {
      if (seen.has(id)) continue;
      seen.add(id);
      goals.push({ id, t: frame.t });
    }
  }
  return makeTrack(copy, frames.length, (i) => ({ x: frames[i].pose.x, y: frames[i].pose.y, theta: frames[i].pose.theta, bumper: frames[i].bumper }), goals);
}

/** A behaviour with no fixed length runs for this long, s, unless the author says otherwise. */
const OPEN_ENDED_SECONDS = 10;

/** How long a behaviour is given, s: `maxTime`, or its own length plus the moment the wheels take to stop. */
export function behaviourLimit(behaviour: Behaviour, maxTime?: number): number {
  const known = behaviourDuration(behaviour);
  return maxTime ?? (known !== undefined ? known + 2 : OPEN_ENDED_SECONDS);
}

/**
 * Run a ready-made behaviour once in every copy, without a screen, with the simulator's own fleet runner.
 * Each copy gets a fresh controller, its own world, rover and seed.
 */
export function runBehaviour(copies: LabWorld[], behaviour: Exclude<Behaviour, { type: "python" }>, maxTime?: number): Track[] {
  const limit = behaviourLimit(behaviour, maxTime);
  const group = (from: number, count: number): Track[] => {
    let brain = createBehaviour(behaviour);
    const { runs } = fleet(count, sceneOf(copies[from]).world, () => {}, {
      duration: limit,
      dt: SIM_DT,
      seed: copies[from].seed ?? 1,
      vary: (i) => {
        const copy = copies[from + i];
        const scene = sceneOf(copy);
        const mine = createBehaviour(behaviour, undefined, streamFor(copy.seed ?? 1, "autopilot"));
        brain = mine;
        return { world: scene.world, controller: (rover, t) => mine.step(rover, t), params: roverParams(scene), noise: { ...scene.noise, ...copy.noise } };
      },
      // The run is over when the program is, and the wheels have stopped. Reaching a pad does not end it.
      stopWhen: (rover) => brain.done() && Math.abs(rover.left) < 1e-4 && Math.abs(rover.right) < 1e-4,
    });
    return runs.map((run, i) => resultTrack(copies[from + i], run));
  };
  // The fleet gives copy i the seed after copy i - 1. Copies whose seeds do not run on like that go one at a time.
  const tracks: Track[] = [];
  for (let from = 0; from < copies.length; ) {
    let count = 1;
    while (from + count < copies.length && copies[from + count].seed === (copies[from].seed ?? 1) + count) count++;
    tracks.push(...group(from, count));
    from += count;
  }
  return tracks;
}

/* -------------------------------------------------------------------------- */
/*  Reading a track                                                           */
/* -------------------------------------------------------------------------- */

/** Where the rover is t seconds into its run. Past the end it stays where it stopped. */
export function poseAt(track: Track, t: number): Pose {
  const position = Math.max(0, Math.min(track.count - 1, t / track.dt));
  const a = Math.floor(position);
  const b = Math.min(track.count - 1, a + 1);
  const f = position - a;
  return { x: track.x[a] + (track.x[b] - track.x[a]) * f, y: track.y[a] + (track.y[b] - track.y[a]) * f, theta: track.theta[a] + (track.theta[b] - track.theta[a]) * f };
}

/** True when the rover is pressed against something t seconds into its run. */
export function touchingAt(track: Track, t: number): boolean {
  return track.bumper[Math.max(0, Math.min(track.count - 1, Math.floor(t / track.dt + 1e-6)))] === 1;
}

/** Metres driven t seconds into the run. */
export function drivenAt(track: Track, t: number): number {
  const position = Math.max(0, Math.min(track.count - 1, t / track.dt));
  const a = Math.floor(position);
  const b = Math.min(track.count - 1, a + 1);
  return track.odometer[a] + (track.odometer[b] - track.odometer[a]) * (position - a);
}

/** The path driven by time t, ending exactly where the rover is. */
export function trailUntil(track: Track, t: number): Vec2[] {
  if (t >= track.duration) return track.trail;
  const step = t / track.dt;
  let lo = 0;
  let hi = track.trailStep.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.trailStep[mid] <= step) lo = mid + 1;
    else hi = mid;
  }
  const points = track.trail.slice(0, lo);
  const now = poseAt(track, t);
  points.push({ x: now.x, y: now.y });
  return points;
}

/** Where the run ended. */
export function endOf(track: Track): Pose {
  const last = track.count - 1;
  return { x: track.x[last], y: track.y[last], theta: track.theta[last] };
}

/** How a number of metres reads in a badge or readout: "0.20 m", or "20 cm". */
export function lengthText(metres: number, unit: "m" | "cm" = "m"): string {
  return unit === "cm" ? `${Math.round(metres * 100)} cm` : `${metres.toFixed(2)} m`;
}

export type Verdict = {
  /** "green" on a pad, "red" for contact or an error, "ink" for anything else worth saying. */
  tone: "green" | "red" | "ink";
  text: string;
  /** The moment in the run from which this is true, s: the badge appears when playback gets there. */
  at: number;
};

/**
 * What to say about how a run ended, in a few words: "Contact", "On the pad", "0.20 m short". A goal that
 * names its own word (`noun: "mark"`) is called that: "On the mark".
 * Null when there is nothing to say (no pads, nothing touched).
 */
export function verdictOf(track: Track, unit: "m" | "cm" = "m"): Verdict | null {
  if (track.error) return { tone: "red", text: "Stopped with an error", at: track.duration };
  if (track.contactAt !== null) return { tone: "red", text: "Contact", at: track.contactAt };
  const goals = track.scene.world.goals ?? [];
  if (goals.length === 0) return null;
  const end = endOf(track);
  const start = { x: track.x[0], y: track.y[0] };
  let goal = goals[0];
  for (const one of goals) if (Math.hypot(one.x - end.x, one.y - end.y) < Math.hypot(goal.x - end.x, goal.y - end.y)) goal = one;
  const miss = Math.hypot(goal.x - end.x, goal.y - end.y);
  if (miss <= goal.r) return { tone: "green", text: `On the ${goal.noun ?? "pad"}`, at: track.duration };
  // Short of the pad or past it, measured along the line from the start to the pad. A miss to the side is just "off".
  const reach = Math.hypot(goal.x - start.x, goal.y - start.y);
  if (reach < 1e-6) return { tone: "ink", text: `${lengthText(miss, unit)} off`, at: track.duration };
  const ux = (goal.x - start.x) / reach;
  const uy = (goal.y - start.y) / reach;
  const along = (end.x - start.x) * ux + (end.y - start.y) * uy;
  const across = Math.abs((end.x - start.x) * uy - (end.y - start.y) * ux);
  const gap = Math.abs(reach - along);
  if (across > gap) return { tone: "ink", text: `${lengthText(miss, unit)} off`, at: track.duration };
  return { tone: "ink", text: `${lengthText(gap, unit)} ${along < reach ? "short" : "past"}`, at: track.duration };
}

/** What a scene's goals are called in a sentence: "pad", unless its first goal names its own word. */
export function padWord(scene: RoverScene): string {
  return scene.world.goals?.[0]?.noun ?? "pad";
}

/** True when the run ended with the rover on one of its world's pads. */
export function onPad(track: Track): boolean {
  const end = endOf(track);
  return (track.scene.world.goals ?? []).some((goal) => Math.hypot(goal.x - end.x, goal.y - end.y) <= goal.r);
}

/* -------------------------------------------------------------------------- */
/*  All of them together                                                      */
/* -------------------------------------------------------------------------- */

/** The smallest circle with every point inside it. */
export function enclosingCircle(points: Vec2[]): { x: number; y: number; r: number } | null {
  if (points.length === 0) return null;
  type Circle = { x: number; y: number; r: number };
  const inside = (c: Circle, p: Vec2) => Math.hypot(p.x - c.x, p.y - c.y) <= c.r + 1e-9;
  const two = (a: Vec2, b: Vec2): Circle => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: Math.hypot(a.x - b.x, a.y - b.y) / 2 });
  const three = (a: Vec2, b: Vec2, c: Vec2): Circle => {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-12) {
      // In a line: the two farthest apart decide.
      const pairs = [two(a, b), two(a, c), two(b, c)];
      return pairs.reduce((best, one) => (one.r > best.r ? one : best));
    }
    const x = ((a.x * a.x + a.y * a.y) * (b.y - c.y) + (b.x * b.x + b.y * b.y) * (c.y - a.y) + (c.x * c.x + c.y * c.y) * (a.y - b.y)) / d;
    const y = ((a.x * a.x + a.y * a.y) * (c.x - b.x) + (b.x * b.x + b.y * b.y) * (a.x - c.x) + (c.x * c.x + c.y * c.y) * (b.x - a.x)) / d;
    return { x, y, r: Math.hypot(a.x - x, a.y - y) };
  };
  // Welzl's method, written as loops: grow the circle only when a point falls outside it.
  let circle: Circle = { x: points[0].x, y: points[0].y, r: 0 };
  for (let i = 1; i < points.length; i++) {
    if (inside(circle, points[i])) continue;
    circle = { x: points[i].x, y: points[i].y, r: 0 };
    for (let j = 0; j < i; j++) {
      if (inside(circle, points[j])) continue;
      circle = two(points[i], points[j]);
      for (let k = 0; k < j; k++) if (!inside(circle, points[k])) circle = three(points[i], points[j], points[k]);
    }
  }
  return circle;
}

export type BatchSummary = {
  count: number;
  /** Where each run ended. */
  ends: Vec2[];
  /** The two end points farthest apart are this far apart, m. */
  spread: number;
  /** The smallest circle round every end point. */
  circle: { x: number; y: number; r: number } | null;
  /** How far each run ended from the target, m, and the worst and the average of those. Empty without a target. */
  misses: number[];
  worstMiss: number;
  averageMiss: number;
  /** Runs that ended on a pad, runs in which the rover touched something, and runs the program did not finish. */
  onPad: number;
  contact: number;
  errors: number;
};

/** What a batch of finished runs adds up to. `target` is the point a miss is measured from. */
export function summarize(tracks: Track[], target: Vec2 | null): BatchSummary {
  const ends = tracks.map((track) => {
    const end = endOf(track);
    return { x: end.x, y: end.y };
  });
  let spread = 0;
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) spread = Math.max(spread, Math.hypot(ends[i].x - ends[j].x, ends[i].y - ends[j].y));
  const misses = target ? ends.map((end) => Math.hypot(end.x - target.x, end.y - target.y)) : [];
  return {
    count: tracks.length,
    ends,
    spread,
    circle: enclosingCircle(ends),
    misses,
    worstMiss: misses.length > 0 ? Math.max(...misses) : NaN,
    averageMiss: misses.length > 0 ? misses.reduce((sum, miss) => sum + miss, 0) / misses.length : NaN,
    onPad: tracks.filter(onPad).length,
    contact: tracks.filter((track) => track.contactAt !== null).length,
    errors: tracks.filter((track) => track.error).length,
  };
}
