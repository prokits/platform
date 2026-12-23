import { type Vec2, closestOnSegment, rad } from "@/lib/math/vec";
import { type Pose, robotToWorld } from "./diffdrive";
import { type Obstacle, type World, distanceToTape, room } from "./world";
import { type RoverNoise, type RoverParams, DEFAULT_ROVER, Rover } from "./rover";
import { createRng } from "./rng";

/**
 * Tape tracks: closed loops of dark tape for the line-following lessons, how a lap is counted on one,
 * how leaving the tape is judged, a reference follower to time them with, and a generator of new ones.
 * No React here: the code lab, `GainMap` and the tests all read the same numbers.
 */

/* -------------------------------------------------------------------------- */
/*  Laying a track                                                            */
/* -------------------------------------------------------------------------- */

/** One piece of a track: a straight (its length, m), or a bend to the left or right (its radius, m) through `angle` degrees (90 by default). */
export type TrackPiece = { straight: number } | { left: number; angle?: number } | { right: number; angle?: number };

/** A bend is drawn as short chords, one for every this much of turn. At a 25 cm radius the chord is under 2.2 cm and sits 0.24 mm inside the true curve. */
const ARC_STEP = rad(5);

/** Walk the pieces from a start pose. Returns every corner of the centre line (the start first), where the walk ends, and the designed length. */
export function layPieces(start: Pose, pieces: TrackPiece[]): { points: Vec2[]; end: Pose; length: number } {
  let { x, y, theta } = start;
  let length = 0;
  const points: Vec2[] = [{ x, y }];
  for (const piece of pieces) {
    if ("straight" in piece) {
      if (piece.straight <= 0) continue;
      x += Math.cos(theta) * piece.straight;
      y += Math.sin(theta) * piece.straight;
      length += piece.straight;
      points.push({ x, y });
      continue;
    }
    const side = "left" in piece ? 1 : -1;
    const r = "left" in piece ? piece.left : piece.right;
    const sweep = rad(piece.angle ?? 90);
    const cx = x - side * r * Math.sin(theta);
    const cy = y + side * r * Math.cos(theta);
    const n = Math.max(1, Math.ceil(sweep / ARC_STEP - 1e-9));
    for (let i = 1; i <= n; i++) {
      const a = theta + (side * sweep * i) / n;
      x = cx + side * r * Math.sin(a);
      y = cy - side * r * Math.cos(a);
      points.push({ x, y });
    }
    theta += side * sweep;
    length += r * sweep;
  }
  return { points, end: { x, y, theta }, length };
}

/** A closed loop of tape with a place and a direction to start from. */
export type Track = {
  name: string;
  /** The room, the tape and the start pose. */
  world: World;
  /** The tape's centre line in driving order, starting at the start point. Closed: the last point joins the first. */
  centre: Vec2[];
  /** Distance along the centre line to each of its points, m; one more entry than `centre`, the last being the whole way round. */
  along: number[];
  /** The designed length of a lap, m (bends measured along the true curve). */
  length: number;
  /** The start line: two points either side of the tape at the start. */
  startLine: [Vec2, Vec2];
  /** The lap time to beat, s, on tracks that have one. */
  par?: number;
  /** Stripes across the tape: how far round the lap each one is, m, in driving order. */
  stripes?: number[];
};

export type TrackSpec = {
  name: string;
  /** Where the rover starts, on the tape and facing along it. */
  start: Pose;
  pieces: TrackPiece[];
  /** The room: width and height, m, centred on the origin. */
  room: [number, number];
  /** Tape width, m. Defaults to 0.04. */
  tape?: number;
  obstacles?: Obstacle[];
  par?: number;
};

const START_LINE = 0.1;

function finish(name: string, world: World, centre: Vec2[], length: number, par?: number): Track {
  const along = [0];
  for (let i = 0; i < centre.length; i++) {
    const a = centre[i];
    const b = centre[(i + 1) % centre.length];
    along.push(along[i] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const start = world.start ?? { x: centre[0].x, y: centre[0].y, theta: 0 };
  const nx = -Math.sin(start.theta);
  const ny = Math.cos(start.theta);
  const startLine: [Vec2, Vec2] = [
    { x: start.x - nx * START_LINE, y: start.y - ny * START_LINE },
    { x: start.x + nx * START_LINE, y: start.y + ny * START_LINE },
  ];
  return { name, world, centre, along, length, startLine, par };
}

/** Build a track from its pieces. The pieces must come back to the start: a track that does not close is a mistake in the numbers, and throws. */
export function makeTrack(spec: TrackSpec): Track {
  const { points, end, length } = layPieces(spec.start, spec.pieces);
  const gap = Math.hypot(end.x - spec.start.x, end.y - spec.start.y);
  if (gap > 1e-6) throw new Error(`Track "${spec.name}" does not close: it ends ${gap.toFixed(4)} m from its start.`);
  const centre = points.slice(0, -1);
  const world: World = {
    bounds: room(spec.room[0], spec.room[1]),
    obstacles: spec.obstacles ?? [],
    tapes: [{ points: centre, width: spec.tape ?? 0.04, closed: true }],
    goals: [],
    start: spec.start,
  };
  return finish(spec.name, world, centre, length, spec.par);
}

/** The same tape driven the other way round: the start pose turns about, and the centre line runs backwards from the same point. */
export function reverseTrack(track: Track, name = track.name): Track {
  const start = track.world.start ?? { x: track.centre[0].x, y: track.centre[0].y, theta: 0 };
  const centre = [track.centre[0], ...track.centre.slice(1).reverse()];
  const world: World = { ...track.world, start: { ...start, theta: start.theta + Math.PI } };
  return finish(name, world, centre, track.length, track.par);
}

/** Pieces of a rounded rectangle `w` by `h` with corners of radius `r`, driven anticlockwise from the middle of its bottom side. */
export function roundedRectangle(w: number, h: number, r: number): TrackPiece[] {
  const a = w - 2 * r;
  const b = h - 2 * r;
  return [{ straight: a / 2 }, { left: r }, { straight: b }, { left: r }, { straight: a }, { left: r }, { straight: b }, { left: r }, { straight: a / 2 }];
}

/* -------------------------------------------------------------------------- */
/*  The course's tracks                                                       */
/* -------------------------------------------------------------------------- */

/** Chapter 5's test loop: a rounded rectangle 1.6 × 1.0 m with 0.3 m corners in a 2.0 × 1.4 m room. A lap is 4.69 m. */
export function testLoop(direction: "anticlockwise" | "clockwise" = "anticlockwise"): Track {
  const track = makeTrack({ name: "test-loop", start: { x: 0, y: -0.5, theta: 0 }, pieces: roundedRectangle(1.6, 1.0, 0.3), room: [2.0, 1.4] });
  return direction === "clockwise" ? reverseTrack(track) : track;
}

/** A stripe across the tape: 2 cm of tape 12 cm long, so all four line sensors are over it at once even when the rover is a little off the line. */
export const STRIPE = { width: 0.02, length: 0.12 };

/**
 * Lesson 7.2's loop: the test loop with four stripes across the tape, a quarter of a lap apart (1.17 m), the first at
 * the start. Each lies in the middle of a straight. A rover that counts its wheel turns can set the count right at each one.
 */
export function stationLoop(): Track {
  const track = testLoop();
  const total = track.along[track.along.length - 1];
  const stripes = [0, 1, 2, 3].map((i) => (i * total) / 4);
  const tapes = stripes.map((s) => {
    const at = trackPoint(track, s);
    const nx = -Math.sin(at.theta);
    const ny = Math.cos(at.theta);
    const half = STRIPE.length / 2;
    return { points: [{ x: at.x - nx * half, y: at.y - ny * half }, { x: at.x + nx * half, y: at.y + ny * half }], width: STRIPE.width };
  });
  return { ...track, name: "station-loop", world: { ...track.world, tapes: [...(track.world.tapes ?? []), ...tapes] }, stripes };
}

/** The first practice track of the line race: a rounded rectangle 2.2 × 1.6 m, 7.08 m round. Par 17.7 s (`parOf`; a test holds it there). */
export function raceA(): Track {
  return makeTrack({ name: "race-a", start: { x: 0, y: -0.8, theta: 0 }, pieces: roundedRectangle(2.2, 1.6, 0.3), room: [2.8, 2.2], par: 17.7 });
}

/**
 * The second practice track: 2.2 × 1.4 m overall with a bay pushed into its top side, 7.76 m round.
 * The bay holds the only right turns and the tightest curves (25 cm).
 */
export function raceB(): Track {
  return makeTrack({
    name: "race-b",
    start: { x: 0, y: -0.7, theta: 0 },
    pieces: [
      { straight: 0.8 },
      { left: 0.3 },
      { straight: 0.8 },
      { left: 0.3 },
      { straight: 0.3 },
      { left: 0.25 },
      { straight: 0.25 },
      { right: 0.25 },
      { right: 0.25 },
      { straight: 0.25 },
      { left: 0.25 },
      { straight: 0.3 },
      { left: 0.3 },
      { straight: 0.8 },
      { left: 0.3 },
      { straight: 0.8 },
    ],
    room: [2.8, 2.0],
    par: 20.4,
  });
}

/** The test loop with a box across the tape on the top straight: a line follower drives into it and stays there. */
export function boxOnLine(): Track {
  const track = testLoop();
  const world: World = {
    ...track.world,
    obstacles: [{ kind: "rect", x: 0, y: 0.5, w: 0.2, h: 0.3, label: "Box" }],
    goals: [
      { id: "east", x: 0.19, y: 0.5, r: 0.04, label: "East" },
      { id: "west", x: -0.19, y: 0.5, r: 0.04, label: "West" },
    ],
  };
  return { ...track, name: "box-on-line", world };
}

/* -------------------------------------------------------------------------- */
/*  Where the rover is on a track                                             */
/* -------------------------------------------------------------------------- */

/** The nearest point of the centre line to `p`: how far round the lap it is, m, and how far from `p`. */
export function trackProgress(track: Track, p: Vec2): { s: number; distance: number } {
  const n = track.centre.length;
  let best = Infinity;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const hit = closestOnSegment(p, track.centre[i], track.centre[(i + 1) % n]);
    if (hit.distance < best) {
      best = hit.distance;
      s = track.along[i] + hit.t * (track.along[i + 1] - track.along[i]);
    }
  }
  return { s, distance: best };
}

/** The point a distance `s` round the centre line, and the heading of the tape there. */
export function trackPoint(track: Track, s: number): Pose {
  const total = track.along[track.along.length - 1];
  const d = ((s % total) + total) % total;
  const n = track.centre.length;
  let i = 0;
  while (i < n - 1 && track.along[i + 1] < d) i++;
  const a = track.centre[i];
  const b = track.centre[(i + 1) % n];
  const span = track.along[i + 1] - track.along[i] || 1;
  const k = (d - track.along[i]) / span;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, theta: Math.atan2(b.y - a.y, b.x - a.x) };
}

/** The middle of the rover's line-sensor bar, in its own frame: 7.75 cm ahead of the wheel axle on the reference rover. */
export function sensorBar(params: Pick<RoverParams, "lineSensors"> = DEFAULT_ROVER): Vec2 {
  const n = params.lineSensors.length || 1;
  return { x: params.lineSensors.reduce((sum, s) => sum + s.x, 0) / n, y: params.lineSensors.reduce((sum, s) => sum + s.y, 0) / n };
}

/** Further than this from the tape's centre line, m, the sensor bar has left the tape: every sensor reads floor. */
export const OFF_TAPE = 0.06;

/**
 * How far the middle of the sensor bar is from the tape's centre line, m. This is the simulator's truth, not a
 * sensor reading: with 4 cm tape and the outer sensors 3 cm either side, both outer sensors read bright floor on
 * a rover that is perfectly centred, so "both outer sensors bright" cannot tell centred from lost.
 */
export function barOffset(world: World, pose: Pose, params: Pick<RoverParams, "lineSensors"> = DEFAULT_ROVER): number {
  return distanceToTape(world, robotToWorld(pose, sensorBar(params))).distance;
}

/**
 * Counts laps. A lap counts when the rover's centre crosses the start line in the track's direction, having been
 * round the far half of the track since the last crossing, so shuffling back and forth over the line counts nothing.
 * Call `update` once per step.
 */
export class LapTimer {
  /** How long each finished lap took, s. The first lap runs from the start of the run. */
  readonly laps: number[] = [];
  private far = false;
  private lastD: number | null = null;
  private lastT = 0;
  private lapStart = 0;
  private readonly start: Pose;
  private readonly total: number;
  private readonly track: Track;

  constructor(track: Track) {
    this.track = track;
    this.start = track.world.start ?? { x: track.centre[0].x, y: track.centre[0].y, theta: 0 };
    this.total = track.along[track.along.length - 1];
  }

  /** Time into the lap being driven, s. */
  lapTime(t: number): number {
    return t - this.lapStart;
  }

  /** Returns true on the step a lap is completed. */
  update(t: number, p: Vec2): boolean {
    const dx = p.x - this.start.x;
    const dy = p.y - this.start.y;
    const d = dx * Math.cos(this.start.theta) + dy * Math.sin(this.start.theta);
    const side = -dx * Math.sin(this.start.theta) + dy * Math.cos(this.start.theta);
    if (!this.far) {
      const progress = trackProgress(this.track, p);
      const share = progress.s / this.total;
      if (share > 0.4 && share < 0.6 && progress.distance < 0.15) this.far = true;
    }
    let done = false;
    if (this.far && this.lastD !== null && this.lastD < 0 && d >= 0 && Math.abs(side) < 0.15) {
      const crossed = this.lastT + ((t - this.lastT) * -this.lastD) / (d - this.lastD);
      this.laps.push(crossed - this.lapStart);
      this.lapStart = crossed;
      this.far = false;
      done = true;
    }
    this.lastD = d;
    this.lastT = t;
    return done;
  }
}

/* -------------------------------------------------------------------------- */
/*  The cargo rover and a follower to time tracks with                        */
/* -------------------------------------------------------------------------- */

/**
 * The rover carrying a full crate (chapter 5's "heavier rover"): each wheel loses 0.04 m/s as with the package,
 * and the motors take ten times as long to respond. Spread it into `params`.
 */
export const CARGO: Partial<RoverParams> = { load: 0.04, motorTau: 0.3, brakeTau: 0.1, payload: "crate" };

export type FollowerGains = {
  /** Turn rate for a full-strength error of 1, rad/s. */
  kp: number;
  /** Turn rate for each unit per second of change in the error, rad/s. Defaults to 0. */
  kd?: number;
  /** Forward speed, m/s. Defaults to 0.5. */
  speed?: number;
};

export type FollowOptions = {
  /** Changes to the reference rover, for example `CARGO`. */
  rover?: Partial<RoverParams>;
  noise?: RoverNoise;
  seed?: number;
  /** Laps to drive before stopping. Defaults to 2. */
  laps?: number;
  /** Longest the run may last, s. Defaults to 30. */
  maxTime?: number;
  /** Simulation step, s. Defaults to 0.01, the code lab's. */
  dt?: number;
  /** Seconds between passes of the loop. Defaults to 0.02, the labs' `sleep(0.02)`. */
  period?: number;
  /** Longest the sensor bar may be off the tape, s, before the run is called lost. Defaults to 0.5. */
  maxOff?: number;
  /** Keep the rover's pose every this many steps, for a replay. 0 (the default) keeps nothing. */
  record?: number;
};

export type FollowRun = {
  /** How long each finished lap took, s. */
  laps: number[];
  /** Set when the rover left the tape for longer than `maxOff`: when it went off, and how far round the lap it was, m. */
  left?: { t: number; s: number };
  /** The bumper was pressed at some point. */
  contact: boolean;
  /** How long the run lasted, s. */
  time: number;
  /** Seconds spent with the sensor bar off the tape, in all. */
  off: number;
  /** Poses kept for a replay (see `record`), each with the steering error the program last read. */
  path: { t: number; x: number; y: number; theta: number; error: number }[];
};

/** The steering signal the labs use: the right outer sensor minus the left. Positive means the tape is to the left, so turn left. */
export function lineError(line: number[]): number {
  return line[line.length - 1] - line[0];
}

/**
 * Drive a track with the course's line follower, exactly as the lab program does it:
 * every `period` the turn rate is `kp × error + kd × rate` at a fixed forward speed.
 * The same track, gains and options always give the same run.
 */
export function followTrack(track: Track, gains: FollowerGains, options: FollowOptions = {}): FollowRun {
  const { rover: params, noise, seed = 1, laps: want = 2, maxTime = 30, dt = 0.01, period = 0.02, maxOff = 0.5, record = 0 } = options;
  const { kp, kd = 0, speed = 0.5 } = gains;
  const rover = new Rover(track.world, params, noise, seed);
  const timer = new LapTimer(track);
  const every = Math.max(1, Math.round(period / dt));
  const steps = Math.ceil(maxTime / dt - 1e-9);
  const path: FollowRun["path"] = [];
  let prev = lineError(rover.line());
  let offSince: number | null = null;
  let off = 0;
  let contact = false;
  let left: FollowRun["left"];
  let t = 0;
  let error = prev;
  if (record > 0) path.push({ t: 0, ...rover.pose, error });
  for (let k = 0; k < steps; k++) {
    if (k % every === 0) {
      error = lineError(rover.line());
      const rate = (error - prev) / (every * dt);
      rover.setTwist(speed, kp * error + kd * rate);
      prev = error;
    }
    rover.step(dt);
    t = (k + 1) * dt;
    if (rover.bumper) contact = true;
    if (record > 0 && (k + 1) % record === 0) path.push({ t, ...rover.pose, error });
    timer.update(t, rover.pose);
    if (barOffset(track.world, rover.pose, rover.params) > OFF_TAPE) {
      off += dt;
      offSince ??= t;
      if (t - offSince > maxOff) {
        left = { t: offSince, s: trackProgress(track, rover.pose).s };
        break;
      }
    } else offSince = null;
    if (timer.laps.length >= want) break;
  }
  if (record > 0 && path[path.length - 1]?.t !== t) path.push({ t, ...rover.pose, error });
  return { laps: [...timer.laps], left, contact, time: t, off, path };
}

/** The gains the course's reference line follower uses: the pair chapter 5 arrives at for the cargo rover. */
export const REFERENCE_FOLLOWER: Required<FollowerGains> = { kp: 3, kd: 0.4, speed: 0.5 };

/** A track's par: the reference follower's first lap with the cargo rover, plus 5%. Undefined if the reference cannot lap it. */
export function parOf(track: Track): number | undefined {
  const run = followTrack(track, REFERENCE_FOLLOWER, { rover: CARGO, laps: 1, maxTime: 60 });
  return run.laps.length > 0 && !run.left ? Math.round(run.laps[0] * 1.05 * 10) / 10 : undefined;
}

/* -------------------------------------------------------------------------- */
/*  New tracks                                                                */
/* -------------------------------------------------------------------------- */

export type TrackOptions = {
  /** Shortest and longest lap, m. Defaults to [5, 8]. */
  length?: [number, number];
  /** Tightest bend, m. Defaults to 0.25. */
  minRadius?: number;
  /** Tape width, m. Defaults to 0.04. */
  tape?: number;
  /** Largest room, m. Defaults to [2.8, 2.2]. */
  room?: [number, number];
};

/** Floor left clear between the tape's centre line and the walls, m, as on the practice tracks. */
const CLEAR = 0.3;
/** Parts of the tape more than `APART_ALONG` apart along it must be at least `APART` apart on the floor, so the sensors never see two tapes. */
const APART = 0.25;
const APART_ALONG = 0.8;

/** A dent in one side of the loop: its pieces, how much of the side it takes up, and how far in it reaches. */
type Dent = { pieces: TrackPiece[]; span: number; depth: number };

/** A bay: the tape turns into the loop, runs in, comes round a U and runs back out. Two left and two right quarter-bends. */
function bay(r: number, run: number): Dent {
  return { pieces: [{ left: r }, { straight: run }, { right: r }, { right: r }, { straight: run }, { left: r }], span: 4 * r, depth: 2 * r + run };
}

/** A chicane: the tape leans into the loop and back out, through `angle` degrees each way. */
function chicane(r: number, angle: number, hold: number): Dent {
  const a = rad(angle);
  return {
    pieces: [{ left: r, angle }, { right: r, angle }, { straight: hold }, { right: r, angle }, { left: r, angle }],
    span: 4 * r * Math.sin(a) + hold,
    depth: 2 * r * (1 - Math.cos(a)),
  };
}

function apart(points: Vec2[], along: number[]): boolean {
  const total = along[along.length - 1];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const gap = along[j] - along[i];
      if (Math.min(gap, total - gap) <= APART_ALONG) continue;
      if (Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) < APART) return false;
    }
  }
  return true;
}

/** Points along a polyline no more than `step` apart, so two stretches of tape cannot pass close between corners unnoticed. */
function densify(points: Vec2[], step: number): { points: Vec2[]; along: number[] } {
  const out: Vec2[] = [];
  const along: number[] = [];
  let run = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.ceil(span / step));
    for (let k = 0; k < n; k++) {
      out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
      along.push(run + (span * k) / n);
    }
    run += span;
  }
  along.push(run);
  return { points: out, along };
}

function attempt(seed: number, tryNo: number, options: Required<TrackOptions>): Track | null {
  const rng = createRng(seed * 7919 + tryNo * 104729 + 13);
  const pick = <T,>(items: T[]): T => items[Math.floor(rng.next() * items.length)];
  const stepped = (lo: number, hi: number, step: number): number => lo + step * Math.floor(rng.next() * (Math.round((hi - lo) / step) + 1));
  const { minRadius, length: [shortest, longest], room: [roomW, roomH], tape } = options;
  const w = stepped(1.6, roomW - 2 * CLEAR, 0.1);
  const h = stepped(1.0, roomH - 2 * CLEAR, 0.1);
  const corner = Math.max(minRadius, pick([0.25, 0.3, 0.35, 0.4]));
  // Sides in driving order: bottom, right, top, left. Each may carry one dent.
  const sides = [w - 2 * corner, h - 2 * corner, w - 2 * corner, h - 2 * corner];
  const across = [h, w, h, w];
  const dents: (Dent & { at: number })[] = [];
  const layout: TrackPiece[][] = sides.map((side, i) => {
    const roll = rng.next();
    if (roll < 0.35) return [{ straight: side }];
    const r = Math.max(minRadius, pick([0.25, 0.25, 0.3]));
    const dent = roll < 0.75 ? bay(r, stepped(0, 0.3, 0.05)) : chicane(Math.max(minRadius, pick([0.25, 0.3, 0.4])), pick([40, 50, 60]), stepped(0, 0.3, 0.1));
    const spare = side - dent.span;
    // A dent needs a little straight tape either side, and must stop well short of the far side of the loop.
    if (spare < 0.2 || dent.depth > across[i] - 0.5) return [{ straight: side }];
    const before = 0.1 + stepped(0, Math.floor((spare - 0.2) / 0.05) * 0.05, 0.05);
    dents.push({ ...dent, at: i });
    return [{ straight: before }, ...dent.pieces, { straight: spare - before }];
  });
  if (dents.length === 0) return null;
  // Start in the middle of the longest straight, so the rover is up to speed before the first bend.
  const ring: TrackPiece[] = [];
  layout.forEach((side) => ring.push(...side, { left: corner }));
  let longestAt = 0;
  ring.forEach((piece, i) => {
    const best = ring[longestAt];
    if ("straight" in piece && (!("straight" in best) || piece.straight > best.straight)) longestAt = i;
  });
  const first = ring[longestAt];
  if (!("straight" in first) || first.straight < 0.4) return null;
  // Lay the ring once from the bottom-left corner to find where that straight is, then again starting from its middle.
  const origin: Pose = { x: -w / 2 + corner, y: -h / 2, theta: 0 };
  const lead = layPieces(origin, ring.slice(0, longestAt)).end;
  const half = first.straight / 2;
  const start: Pose = { x: lead.x + Math.cos(lead.theta) * half, y: lead.y + Math.sin(lead.theta) * half, theta: lead.theta };
  const pieces: TrackPiece[] = [{ straight: half }, ...ring.slice(longestAt + 1), ...ring.slice(0, longestAt), { straight: half }];
  const laid = layPieces(start, pieces);
  if (Math.hypot(laid.end.x - start.x, laid.end.y - start.y) > 1e-6) return null;
  if (laid.length < shortest || laid.length > longest) return null;
  const centre = laid.points.slice(0, -1);
  const dense = densify(centre, 0.03);
  if (!apart(dense.points, dense.along)) return null;
  const xs = centre.map((p) => p.x);
  const ys = centre.map((p) => p.y);
  if (Math.min(...xs) < -w / 2 - 1e-6 || Math.max(...xs) > w / 2 + 1e-6 || Math.min(...ys) < -h / 2 - 1e-6 || Math.max(...ys) > h / 2 + 1e-6) return null;
  const world: World = {
    bounds: room(w + 2 * CLEAR, h + 2 * CLEAR),
    obstacles: [],
    tapes: [{ points: centre, width: tape, closed: true }],
    goals: [],
    start,
  };
  const name = `track-${seed}`;
  const track = finish(name, world, centre, laid.length);
  // A random direction, so a program cannot lean on every corner being a left.
  return rng.next() < 0.5 ? reverseTrack(track) : track;
}

/**
 * A new track from a seed: a closed, smooth loop of tape that never crosses itself, with turns both ways, in a room
 * of at most 2.8 × 2.2 m with 0.3 m of floor clear all round. It starts on its longest straight, in a direction
 * the seed picks, and carries its par. The same seed always gives the same track. Returns null for a seed that
 * yields no track the reference follower can lap: use `TRACK_SEEDS` for seeds that are known to be good.
 */
export function trackWorld(seed: number, options: TrackOptions = {}): Track | null {
  const full: Required<TrackOptions> = { length: options.length ?? [5, 8], minRadius: options.minRadius ?? 0.25, tape: options.tape ?? 0.04, room: options.room ?? [2.8, 2.2] };
  for (let tryNo = 0; tryNo < 40; tryNo++) {
    const track = attempt(seed, tryNo, full);
    if (!track) continue;
    const par = parOf(track);
    if (par === undefined) continue;
    return { ...track, par };
  }
  return null;
}

/**
 * Seeds whose tracks have been checked: each one is made, lapped twice inside its par by the reference follower,
 * and lapped by a gentler follower too (a test runs all of them). The line race draws its tracks from this pool.
 */
export const TRACK_SEEDS: readonly number[] = Array.from({ length: 36 }, (_, i) => i + 1);
