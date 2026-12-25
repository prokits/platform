"use client";

import { type PointerEvent, useEffect, useRef } from "react";
import { type StateTone, stateTones } from "@/components/robot/state-machine/model";
import { type Tokens, useRedraw, useTokens } from "@/components/stage";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { type EstimateGap, type ProgramKind, type Recording, type RoverScene, SIM_DT, type Scene, type TextRun, beliefOf, countUntil, isBench, roverParams } from "@/lib/python";
import { BENCH_COLUMN, itemName } from "@/lib/python/arm-bench";
import { DEFAULT_MOTOR } from "@/lib/sim";
import { BENCH_ARM, fingerOffset } from "@/lib/sim/bench-arm";
import { useLabFrame } from "./controller";
import type { Playback } from "./playback";

/**
 * What a lane of the recorder strip shows.
 * - wheels: what the program told each wheel, as orange steps. Left on top, right below.
 * - speed: how fast each wheel really turned. For the arm on its bench, each joint: shoulder on top, elbow below, a
 *   full row being the joints' 2 rad/s.
 * - range: the distance sensor's readings.
 * - line: one row per line sensor, dark while it sees tape.
 * - encoders: wheel ticks counted so far.
 * - heading: the gyro.
 * - bumper: red while the rover is pressed against something.
 * - est: how far the program's estimate (`est_x`, `est_y`) was from the truth, with a dashed line at what the lab's
 *   `estimate` check allows.
 * - command: a motor lab's own lane. The voltage the motor was given, as orange steps about a zero line, between two
 *   dashed lines at the driver's limit; a stretch spent on the limit has a dark cap along that line.
 * - joints: the bench arm's own lane. Its two joint angles, shoulder on top and elbow below, each row as tall as that
 *   joint's range, with a line at 0°.
 * - effort: the bench arm's. What the load asks of each joint, from nothing at the foot of its row, with a dashed line
 *   at the most the joint can give; red past it.
 * - grip: the bench arm's. A band while the fingers are shut, in the colour of what they hold and with its name on it.
 * - plot:<name>: a series the program sent to plot(): a line for numbers, bands of colour for text.
 * - state: the series the program sends with plot("state", text), as bands of colour, one colour a state, with
 *   the states named under it. Any kind of lab can have it.
 */
export type Lane = "wheels" | "speed" | "range" | "line" | "encoders" | "heading" | "bumper" | "est" | "command" | "joints" | "effort" | "grip" | "state" | `plot:${string}`;

const ROVER_LANES = new Set<string>(["wheels", "speed", "range", "line", "encoders", "heading", "bumper", "est"]);
const ARM_LANES = new Set<string>(["joints", "speed", "effort", "grip"]);

/** The lanes a lab of this kind can draw, out of the ones it was asked for. Rover labs show the wheel commands unless told otherwise. */
export function lanesFor(kind: ProgramKind, asked: readonly Lane[] | undefined): Lane[] {
  // A program with no robot takes no simulated time, so there is no strip to draw along.
  if (kind === "python") return [];
  const lanes = asked ?? (kind === "rover" ? (["wheels"] as Lane[]) : []);
  return [...new Set(lanes)].filter((lane) => lane === "state" || lane.startsWith("plot:") || (kind === "rover" && ROVER_LANES.has(lane)) || (kind === "arm" && ARM_LANES.has(lane)) || (kind === "motor" && lane === "command"));
}

/** The lanes of a widget that shows a finished run (a clip, a flight recorder) when the lesson names none: what a run of this scene is best read from. */
export function usualLanes(scene: Scene): Lane[] {
  return isBench(scene) ? ["joints", "grip"] : ["wheels", "range"];
}

/**
 * The states a lab's machine names, and a colour for any that should have a particular one. The lane, the diagram
 * and the ring round the rover all take their colours from this, so one state is one colour everywhere.
 */
export type StateLook = { states: readonly string[]; colours?: Readonly<Record<string, StateTone>> };

/** The series a lane draws from when it is one the program plots: "state" for the state lane. */
const seriesOf = (lane: Lane): string | null => (lane === "state" ? "state" : lane.startsWith("plot:") ? lane.slice(5) : null);

/** The order states take their colours in on the bench, where red, yellow and blue are the items' own. */
const BENCH_TONES: readonly StateTone[] = ["green", "violet", "orange", "cyan", "accent", "red", "yellow"];

/**
 * A colour for every value a text series has taken: the machine's states first, in its order and colours, then
 * every other value in the order it first appeared. The same value keeps its colour as a run grows.
 */
export function textTones(runs: readonly TextRun[] | undefined, look?: StateLook, onBench = false): { names: string[]; tones: Record<string, StateTone> } {
  const names = [...(look?.states ?? [])];
  const seen = new Set(names);
  for (const run of runs ?? []) {
    if (seen.has(run.value)) continue;
    seen.add(run.value);
    names.push(run.value);
  }
  const own: Record<string, StateTone> = { ...look?.colours };
  if (onBench) {
    const spare = BENCH_TONES.filter((tone) => !Object.values(own).includes(tone));
    names.filter((name) => !own[name]).forEach((name, i) => (own[name] = spare[i % Math.max(1, spare.length)] ?? "green"));
  }
  return { names, tones: stateTones(names, own) };
}

/** Under the bands of a state lane: the name of every state beside its colour, px. */
const LEGEND_HEIGHT = 18;

type Look = {
  name: string;
  /** Tailwind class for the dot beside the name. Colour means what it means everywhere: orange commands, cyan sensing. */
  dot: string;
  /** The lane itself, px. */
  height: number;
  /** Room under the lane for the names of its values, px. */
  legend?: number;
};

function lookOf(lane: Lane, kind?: ProgramKind): Look {
  // The bars beside an arm's picture are orange, and the same speed is one colour everywhere.
  if (lane === "speed" && kind === "arm") return { name: "Speed", dot: "bg-orange", height: 34 };
  if (lane === "state") return { name: "State", dot: "bg-violet", height: 22, legend: LEGEND_HEIGHT };
  if (lane.startsWith("plot:")) return { name: lane.slice(5), dot: "bg-violet", height: 22 };
  const looks: Record<string, Look> = {
    wheels: { name: "Wheels", dot: "bg-orange", height: 34 },
    speed: { name: "Speed", dot: "bg-blue", height: 30 },
    range: { name: "Range", dot: "bg-cyan", height: 22 },
    line: { name: "Line", dot: "bg-ink", height: 26 },
    encoders: { name: "Ticks", dot: "bg-blue", height: 30 },
    heading: { name: "Heading", dot: "bg-blue", height: 22 },
    bumper: { name: "Bumper", dot: "bg-red", height: 14 },
    est: { name: "Off by", dot: "bg-violet", height: 34 },
    command: { name: "Command", dot: "bg-orange", height: 42 },
    joints: { name: "Joints", dot: "bg-accent", height: 40 },
    effort: { name: "Effort", dot: "bg-orange", height: 44 },
    grip: { name: "Grip", dot: "bg-ink", height: 18 },
  };
  return looks[lane] ?? { name: lane, dot: "bg-ink-4", height: 22 };
}

/** Wheel ticks counted up to each frame, worked out once per recording from the wheel speeds. */
const tickCache = new WeakMap<Recording, { count: number; left: Float64Array; right: Float64Array }>();
function ticks(recording: Recording, scene: RoverScene): { left: Float64Array; right: Float64Array } {
  const cached = tickCache.get(recording);
  if (cached && cached.count === recording.count) return cached;
  const params = roverParams(scene);
  const perMetre = params.ticksPerRev / (2 * Math.PI * params.wheelRadius);
  const left = new Float64Array(recording.count);
  const right = new Float64Array(recording.count);
  for (let i = 1; i < recording.count; i++) {
    left[i] = left[i - 1] + recording.at(i, 3) * SIM_DT * perMetre;
    right[i] = right[i - 1] + recording.at(i, 4) * SIM_DT * perMetre;
  }
  const made = { count: recording.count, left, right };
  tickCache.set(recording, made);
  return made;
}

/** The frame that holds the command in force at time t: a frame records the command that led to it. */
const commandFrame = (recording: Recording, t: number): number => Math.max(0, Math.min(recording.count - 1, Math.floor(t / SIM_DT + 1e-6) + 1));

const degrees = (radians: number): string => `${fmt((radians * 180) / Math.PI, 0)}°`;

/** The arm bench's numbers: the shoulder's above the elbow's, and one word for the fingers. */
function benchReadout(lane: Lane, recording: Recording | null, t: number): string[] {
  const now = recording?.bench(t);
  if (!recording || !now) return lane === "grip" ? [""] : ["", ""];
  if (lane === "joints") return now.q.map(degrees);
  if (lane === "speed") return recording.jointSpeeds(Math.min(recording.count - 1, Math.round(t / SIM_DT))).map((speed) => fmt(speed, 2));
  if (lane === "effort") return now.efforts.map((effort) => fmt(effort, 2));
  if (lane === "grip") return [now.holding ? "held" : now.fingers < OPEN_FINGERS ? "shut" : "open"];
  return [];
}

/** The numbers shown at the right of a lane: what it reads at the playback time. */
function readout(lane: Lane, recording: Recording | null, t: number, scene: Scene): string[] {
  const series = seriesOf(lane);
  if (series !== null) {
    // Text: the state lane names its states underneath, and any other text series says its value here.
    if (recording?.texts.has(series)) return lane === "state" ? [] : [recording.textAt(series, t) ?? ""];
    const points = recording?.plots.get(series);
    const n = points ? countUntil(points, t) : 0;
    return [points && n > 0 ? fmt(points[n - 1].y, 2) : ""];
  }
  if (scene.kind === "motor") return lane === "command" ? [`${fmt(recording?.layout?.kind === "motor" ? recording.at(commandFrame(recording, t), 2) : 0, 1)} V`] : [];
  if (isBench(scene)) return benchReadout(lane, recording, t);
  const sample = scene.kind === "rover" ? recording?.rover(t) : null;
  if (scene.kind !== "rover") return [];
  switch (lane) {
    case "wheels":
      return [fmt(sample?.cmdLeft ?? 0, 2), fmt(sample?.cmdRight ?? 0, 2)];
    case "speed":
      return [fmt(sample?.left ?? 0, 2), fmt(sample?.right ?? 0, 2)];
    case "range": {
      if (!sample) return [""];
      return [sample.range >= roverParams(scene).rangeMax - 1e-3 ? "max" : fmt(sample.range, 2)];
    }
    case "encoders": {
      if (!recording || !sample) return ["0", "0"];
      const counted = ticks(recording, scene);
      const frame = Math.min(recording.count - 1, Math.round(t / SIM_DT));
      return [String(Math.floor(counted.left[frame])), String(Math.floor(counted.right[frame]))];
    }
    case "heading":
      return [fmt(sample?.pose.theta ?? scene.world.start.theta, 2)];
    case "est": {
      const gaps = recording ? beliefOf(recording).gaps : [];
      const n = countUntil(gaps, t);
      return [n > 0 ? `${fmt(gaps[n - 1].gap * 100, gaps[n - 1].gap < 0.00995 ? 1 : 0)} cm` : ""];
    }
    case "bumper":
      return [sample?.bumper ? "on" : ""];
    default:
      return [];
  }
}

/** How tall the strip is with these lanes, px: the lab makes room for it so the picture keeps its size. */
export function recorderHeight(lanes: readonly Lane[], kind?: ProgramKind): number {
  if (lanes.length === 0) return 0;
  // The lanes, 6 px between them, 6 px above and below, and the line on top.
  return lanes.reduce((sum, lane) => sum + lookOf(lane, kind).height + (lookOf(lane, kind).legend ?? 0), 0) + 6 * (lanes.length - 1) + 13;
}

type Drawing = {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  tokens: Tokens;
  recording: Recording;
  /** Seconds the whole width stands for. */
  span: number;
  /** Where playback is, px. */
  now: number;
  /** Show what comes after `now` too, faintly: the run is over and can be scrubbed. */
  future: boolean;
  /** The page's own typeface, for words drawn in a lane. */
  font: string;
  /** The colours of a text series' values. */
  tones: Record<string, StateTone>;
  /** The `est` lane: how far from the truth the lab lets an estimate be, m. */
  within?: number;
};

const FAINT = 0.28;

/** Draw something across the lane twice: boldly up to now, and faintly after it when the future is known. */
function pastAndFuture(d: Drawing, paint: (from: number, to: number) => void): void {
  const { ctx, W, H, now } = d;
  const stretch = (from: number, to: number, alpha: number) => {
    if (to <= from) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(from, 0, to - from, H);
    ctx.clip();
    ctx.globalAlpha = alpha;
    paint(Math.floor(from), Math.ceil(to));
    ctx.restore();
  };
  stretch(0, Math.min(W, now), 1);
  if (d.future) stretch(Math.max(0, now), W, FAINT);
}

/** The frame that holds what a signal read at pixel x. */
const frameAt = (d: Drawing, x: number): number => Math.max(0, Math.min(d.recording.count - 1, Math.round(((x / d.W) * d.span) / SIM_DT)));
/** The frame that holds the command in force at pixel x: a frame records the command that led to it. */
const commandAt = (d: Drawing, x: number): number => Math.max(0, Math.min(d.recording.count - 1, Math.floor(((x / d.W) * d.span) / SIM_DT + 1e-6) + 1));

/**
 * Two rows, the left wheel above the right, each a value in -1..1 about its own zero line.
 * A command is a solid block standing on the zero line (it is one value until the next command); a measurement is a line.
 */
function twoRows(d: Drawing, tone: string, value: (frame: number, row: 0 | 1) => number, frame: (d: Drawing, x: number) => number, solid: boolean): void {
  const { ctx, W, H, tokens } = d;
  const gap = 4;
  const rowH = (H - gap) / 2;
  for (const row of [0, 1] as const) {
    const mid = Math.round(row * (rowH + gap) + rowH / 2);
    const reach = rowH / 2;
    ctx.fillStyle = tokens["line-strong"];
    ctx.fillRect(0, mid - 0.5, W, 1);
    pastAndFuture(d, (from, to) => {
      ctx.fillStyle = tone;
      if (solid) {
        for (let x = from; x <= to; x++) {
          const v = Math.max(-1, Math.min(1, value(frame(d, x), row)));
          if (v === 0) continue;
          // Even a small command is tall enough to see.
          const tall = Math.max(2, Math.abs(v) * reach);
          ctx.fillRect(x, v > 0 ? mid - tall : mid, 1, tall);
        }
        return;
      }
      ctx.strokeStyle = tone;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let x = from; x <= to; x++) {
        const y = mid - Math.max(-1, Math.min(1, value(frame(d, x), row))) * (reach - 1);
        if (x === from) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
  }
}

/**
 * A text series as bands: each value holds from the moment it was plotted until the next one, in its own colour,
 * with its name on it where the band is wide enough to hold the word. A band is never thinner than a pixel, so a
 * state that lasted a moment of a long run still leaves a mark.
 */
function drawBands(d: Drawing, runs: readonly TextRun[]): void {
  const { ctx, W, H, tokens } = d;
  const px = (t: number): number => (t / d.span) * W;
  pastAndFuture(d, (from, to) => {
    ctx.font = `700 10.5px ${d.font}`;
    ctx.textBaseline = "middle";
    for (let i = 0; i < runs.length; i++) {
      const x0 = px(runs[i].t);
      const x1 = i + 1 < runs.length ? px(runs[i + 1].t) : W;
      if (x1 < from - 1 || x0 > to + 1) continue;
      ctx.fillStyle = tokens[d.tones[runs[i].value] ?? "accent"];
      ctx.fillRect(x0, 0, Math.max(1, x1 - x0), H);
      const room = x1 - x0 - 10;
      if (room < 16 || ctx.measureText(runs[i].value).width > room) continue;
      ctx.fillStyle = tokens.bg;
      ctx.fillText(runs[i].value, x0 + 5, H / 2 + 0.5);
    }
  });
}

/**
 * A motor's command: the voltage it was given, as solid steps standing on a zero line. The two dashed lines are the
 * most the driver can give, either way, named at the right; a stretch spent on one of them gets a dark cap along it,
 * so a command that is pinned at the limit is plain to see.
 */
function drawCommand(d: Drawing, limit: number): void {
  const { ctx, W, H, tokens, recording } = d;
  const mid = Math.round(H / 2);
  const reach = Math.floor(H / 2) - 3;
  ctx.fillStyle = tokens["line-strong"];
  ctx.fillRect(0, mid - 0.5, W, 1);
  pastAndFuture(d, (from, to) => {
    for (let x = from; x <= to; x++) {
      const v = recording.at(commandAt(d, x), 2);
      if (v === 0) continue;
      const share = Math.min(1, Math.abs(v) / limit);
      // Even a small command is tall enough to see.
      const tall = Math.max(2, share * reach);
      ctx.fillStyle = tokens.orange;
      ctx.fillRect(x, v > 0 ? mid - tall : mid, 1, tall);
      if (share >= 1 - 1e-6) {
        // On the limit: a dark cap along the dashed line, which orange alone would hide.
        ctx.fillStyle = tokens.ink;
        ctx.fillRect(x, v > 0 ? mid - reach - 2 : mid + reach - 1, 1, 3);
      }
    }
  });
  ctx.save();
  ctx.strokeStyle = tokens["ink-3"];
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  for (const y of [mid - reach - 0.5, mid + reach + 0.5]) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.restore();
  // The limits by name, where a run that has settled leaves the lane empty.
  ctx.font = `700 9.5px ${d.font}`;
  ctx.textAlign = "right";
  ctx.fillStyle = tokens["ink-3"];
  ctx.textBaseline = "top";
  ctx.fillText(`${Number(limit.toFixed(1))} V`, W - 4, mid - reach + 2);
  ctx.textBaseline = "bottom";
  ctx.fillText(`−${Number(limit.toFixed(1))} V`, W - 4, mid + reach - 1);
  ctx.textAlign = "left";
}

/**
 * How far the estimate was from the truth, from nothing at the foot of the lane up, and a dashed line at what the lab
 * allows. The scale fits both, so a good estimate hugs the foot with the line far above it, and a lost one climbs past it.
 */
function drawGap(d: Drawing, gaps: readonly EstimateGap[]): void {
  const { ctx, W, H, tokens, within } = d;
  if (gaps.length === 0) return;
  let most = 0;
  for (const one of gaps) if (one.gap > most) most = one.gap;
  // Never so close that a millimetre looks like a mistake.
  const top = Math.max(most * 1.06, (within ?? 0) * 1.4, 0.02);
  const yOf = (metres: number): number => H - 2 - (metres / top) * (H - 4);
  const stride = Math.max(1, Math.floor(gaps.length / (W * 2)));
  pastAndFuture(d, () => {
    ctx.strokeStyle = tokens.violet;
    ctx.lineWidth = 1.75;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < gaps.length; i += stride) {
      const x = (gaps[i].t / d.span) * W;
      if (i === 0) ctx.moveTo(x, yOf(gaps[i].gap));
      else ctx.lineTo(x, yOf(gaps[i].gap));
    }
    ctx.stroke();
  });
  if (within === undefined) return;
  const y = Math.round(yOf(within)) + 0.5;
  ctx.save();
  ctx.strokeStyle = tokens["ink-3"];
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(W, y);
  ctx.stroke();
  ctx.restore();
  ctx.font = `700 9.5px ${d.font}`;
  ctx.textAlign = "right";
  ctx.fillStyle = tokens["ink-3"];
  // Above the line where there is room for it, and under it where there is not.
  const above = y > 12;
  ctx.textBaseline = above ? "bottom" : "top";
  ctx.fillText(`${Number((within * 100).toFixed(1))} cm`, W - 4, above ? y - 1 : y + 2);
  ctx.textAlign = "left";
}

/** Half the gap between the fingers when they are open, less a hair: anything narrower is a grip that is closing or shut. */
const OPEN_FINGERS = fingerOffset("open") - 1e-4;

/** The two joints of the arm on its bench, each a line in a row as tall as the joint's own range, with 0° marked. */
function drawJoints(d: Drawing): void {
  const { ctx, W, H, tokens, recording } = d;
  const gap = 4;
  const rowH = (H - gap) / 2;
  for (const row of [0, 1] as const) {
    const [low, high] = BENCH_ARM.limits[row];
    const foot = row * (rowH + gap) + rowH - 1;
    const yOf = (angle: number): number => foot - ((angle - low) / (high - low)) * (rowH - 2);
    ctx.fillStyle = tokens["line-strong"];
    ctx.fillRect(0, Math.round(yOf(0)) - 0.5, W, 1);
    pastAndFuture(d, (from, to) => {
      ctx.strokeStyle = tokens.accent;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let x = from; x <= to; x++) {
        const y = yOf(recording.at(frameAt(d, x), row === 0 ? BENCH_COLUMN.shoulder : BENCH_COLUMN.elbow));
        if (x === from) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
  }
}

/** What the load asks of the two joints, each a solid shape standing on the foot of its row, with a dashed line at the most the joint can give. */
function drawEfforts(d: Drawing): void {
  const { ctx, W, H, tokens, recording } = d;
  const gap = 4;
  const rowH = (H - gap) / 2;
  for (const row of [0, 1] as const) {
    const limit = BENCH_ARM.effort[row];
    const foot = Math.round(row * (rowH + gap) + rowH);
    // The limit sits a little under the top of the row, so there is room to go past it.
    const tall = (effort: number): number => Math.min(rowH, (effort / limit) * rowH * 0.78);
    ctx.fillStyle = tokens["line-strong"];
    ctx.fillRect(0, foot - 1, W, 1);
    pastAndFuture(d, (from, to) => {
      for (let x = from; x <= to; x++) {
        const effort = recording.at(frameAt(d, x), row === 0 ? BENCH_COLUMN.shoulderEffort : BENCH_COLUMN.elbowEffort);
        if (effort <= 0.002) continue;
        ctx.fillStyle = effort > limit + 1e-6 ? tokens.red : tokens.orange;
        const h = Math.max(2, tall(effort));
        ctx.fillRect(x, foot - h, 1, h);
      }
    });
    ctx.save();
    ctx.strokeStyle = tokens["ink-3"];
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    const y = Math.round(foot - tall(limit)) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    ctx.restore();
  }
}

const ITEM_TONE = { red: "red", blue: "blue", yellow: "yellow" } as const;

/** The fingers: nothing while they are open, a grey band while they are shut on nothing, and one in the item's colour, with its name, while they hold it. */
function drawGrip(d: Drawing): void {
  const { ctx, W, H, tokens, recording } = d;
  const { layout } = recording;
  if (layout?.kind !== "bench") return;
  // Stretches of the run in which the fingers did one thing: -2 open, -1 shut on nothing, else the item they hold.
  const what = (frame: number): number => {
    const held = Math.round(recording.at(frame, BENCH_COLUMN.held));
    return held >= 0 ? held : recording.at(frame, BENCH_COLUMN.fingers) < OPEN_FINGERS ? -1 : -2;
  };
  const px = (frame: number): number => ((frame * SIM_DT) / d.span) * W;
  pastAndFuture(d, () => {
    ctx.font = `700 10.5px ${d.font}`;
    ctx.textBaseline = "middle";
    for (let from = 0; from < recording.count; ) {
      const now = what(from);
      let to = from + 1;
      while (to < recording.count && what(to) === now) to++;
      if (now >= -1) {
        const x0 = px(from);
        const x1 = Math.min(W, px(to));
        const item = now >= 0 ? layout.items[now] : null;
        ctx.fillStyle = item ? (itemName(item) === "package" ? tokens["ink-3"] : tokens[ITEM_TONE[item.colour]]) : tokens["ink-4"];
        ctx.fillRect(x0, item ? 0 : H * 0.3, Math.max(1, x1 - x0), item ? H : H * 0.4);
        const name = item ? itemName(item) : "";
        if (name && ctx.measureText(name).width <= x1 - x0 - 10) {
          ctx.fillStyle = tokens.bg;
          ctx.fillText(name, x0 + 5, H / 2 + 0.5);
        }
      }
      from = to;
    }
  });
}

function drawLane(lane: Lane, d: Drawing, scene: Scene): void {
  const { ctx, W, H, tokens, recording } = d;
  const series = seriesOf(lane);
  if (series !== null) {
    const runs = recording.texts.get(series);
    if (runs) {
      drawBands(d, runs);
      return;
    }
    const points = recording.plots.get(series);
    if (!points || points.length === 0) return;
    let lo = Infinity;
    let hi = -Infinity;
    for (const point of points) {
      if (point.y < lo) lo = point.y;
      if (point.y > hi) hi = point.y;
    }
    const room = hi - lo || 1;
    const stride = Math.max(1, Math.floor(points.length / (W * 2)));
    pastAndFuture(d, () => {
      ctx.strokeStyle = tokens.violet;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < points.length; i += stride) {
        const x = (points[i].t / d.span) * W;
        const y = H - 2.5 - ((points[i].y - lo) / room) * (H - 5);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    return;
  }
  if (scene.kind === "motor" && recording.layout?.kind === "motor") {
    if (lane === "command") drawCommand(d, scene.params?.maxInput ?? DEFAULT_MOTOR.maxInput);
    return;
  }
  if (recording.layout?.kind === "bench") {
    if (lane === "joints") drawJoints(d);
    else if (lane === "speed") twoRows(d, tokens.orange, (frame, row) => recording.jointSpeeds(frame)[row] / BENCH_ARM.jointSpeed, frameAt, false);
    else if (lane === "effort") drawEfforts(d);
    else if (lane === "grip") drawGrip(d);
    return;
  }
  if (scene.kind !== "rover" || recording.layout?.kind !== "rover") return;
  const params = roverParams(scene);
  switch (lane) {
    case "wheels":
      twoRows(d, tokens.orange, (frame, row) => recording.at(frame, 7 + row), commandAt, true);
      break;
    case "speed":
      twoRows(d, tokens.blue, (frame, row) => recording.at(frame, 3 + row) / params.maxWheelSpeed, frameAt, false);
      break;
    case "encoders": {
      const counted = ticks(recording, scene);
      let most = 1;
      for (let i = 0; i < recording.count; i += 8) most = Math.max(most, Math.abs(counted.left[i]), Math.abs(counted.right[i]));
      twoRows(d, tokens.blue, (frame, row) => (row === 0 ? counted.left[frame] : counted.right[frame]) / most, frameAt, false);
      break;
    }
    case "range":
      pastAndFuture(d, (from, to) => {
        ctx.fillStyle = tokens.cyan;
        for (let x = Math.ceil(from / 5) * 5; x <= to; x += 5) {
          const v = recording.at(frameAt(d, x), 5);
          const far = v >= params.rangeMax - 1e-3;
          const y = H - 2.5 - (Math.min(v, params.rangeMax) / params.rangeMax) * (H - 5);
          const alpha = ctx.globalAlpha;
          // Nothing in range: the reading is the sensor's limit, not a distance.
          if (far) ctx.globalAlpha = alpha * 0.4;
          ctx.beginPath();
          ctx.arc(x, y, 1.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = alpha;
        }
      });
      break;
    case "line": {
      const n = recording.layout.lineSensors;
      if (n === 0) return;
      const gap = 2;
      const rowH = (H - gap * (n - 1)) / n;
      pastAndFuture(d, (from, to) => {
        ctx.fillStyle = tokens.ink;
        for (let k = 0; k < n; k++) {
          const top = k * (rowH + gap);
          for (let x = from; x <= to; x++) if (recording.at(frameAt(d, x), 9 + k) < 0.5) ctx.fillRect(x, top, 1, rowH);
        }
      });
      break;
    }
    case "heading": {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < recording.count; i += 4) {
        const v = recording.at(i, 2);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      // A rover that drives straight has a flat heading: do not blow sensor noise up to fill the lane.
      const room = Math.max(hi - lo, 0.2);
      const base = (lo + hi) / 2 - room / 2;
      pastAndFuture(d, (from, to) => {
        ctx.strokeStyle = tokens.blue;
        ctx.lineWidth = 1.5;
        ctx.lineJoin = "round";
        ctx.beginPath();
        for (let x = from; x <= to; x++) {
          const y = H - 2.5 - ((recording.at(frameAt(d, x), 2) - base) / room) * (H - 5);
          if (x === from) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      break;
    }
    case "est":
      drawGap(d, beliefOf(recording).gaps);
      break;
    case "bumper":
      pastAndFuture(d, (from, to) => {
        ctx.fillStyle = tokens.red;
        for (let x = from; x <= to; x++) if (recording.at(frameAt(d, x), 6) > 0.5) ctx.fillRect(x, 0, 1, H);
      });
      break;
    default:
      break;
  }
}

/**
 * Something to point at on the time axis of the lanes: a line at a moment (an author's note, the cause of a failure)
 * or a tinted stretch (the window a picked moment has to fall in).
 */
export type TimeFlag = { t: number; to?: number; tone: "ink" | "red" | "green" | "accent"; /** On the timeline, a ring round the moment instead of a tick: for the one moment a widget is about. */ ring?: boolean };

function drawFlags(d: Drawing, flags: readonly TimeFlag[]): void {
  const { ctx, W, H, tokens } = d;
  for (const flag of flags) {
    const x = (flag.t / d.span) * W;
    ctx.fillStyle = tokens[flag.tone];
    if (flag.to !== undefined) {
      ctx.globalAlpha = 0.18;
      ctx.fillRect(x, 0, Math.max(2, ((flag.to - flag.t) / d.span) * W), H);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillRect(Math.max(0, Math.min(W - 2, x - 1)), 0, 2, H);
    }
  }
}

/** Where something happened to the robot that its program did not do: a hand lifted the rover, a box landed, a joint of the arm gave way. A dashed line through every lane, named in the top one. */
function drawEvents(d: Drawing, named: boolean): void {
  const { ctx, W, H, tokens } = d;
  const events = [...d.recording.pickups.map(({ t }) => ({ t, name: "Picked up" })), ...d.recording.appeared.map(({ t }) => ({ t, name: "Box lands" })), ...d.recording.gaveWay.map(({ t, joint }) => ({ t, name: joint === 0 ? "Shoulder gives way" : "Elbow gives way" }))];
  for (const { t, name } of events) {
    const x = Math.max(0.75, Math.min(W - 0.75, (t / d.span) * W));
    if (!d.future && x > d.now) continue;
    ctx.save();
    ctx.strokeStyle = tokens.ink;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
    if (named) {
      ctx.setLineDash([]);
      ctx.font = `700 10px ${d.font}`;
      ctx.textBaseline = "top";
      const width = ctx.measureText(name).width;
      const left = x + 5 + width > W ? x - 5 - width : x + 5;
      // On its own patch of the lane's colour, so the line it lies on does not run through the words.
      ctx.fillStyle = tokens.sunken;
      ctx.fillRect(left - 2, 1, width + 4, 12);
      ctx.fillStyle = tokens.ink;
      ctx.fillText(name, left, 2);
    }
    ctx.restore();
  }
}

function LaneRow({ lab, lane, scene, flags, states, within, top = false }: { lab: Playback; lane: Lane; scene: Scene; flags?: readonly TimeFlag[]; states?: StateLook; within?: number; /** The strip's first lane, where a mark that runs through them all is named. */ top?: boolean }) {
  useLabFrame(lab);
  const tokens = useTokens();
  const redraw = useRedraw();
  const canvas = useRef<HTMLCanvasElement>(null);
  const look = lookOf(lane, scene.kind);
  // A run on a real robot has no frames, so there is nothing here to draw from.
  const recording = lab.recording?.layout ? lab.recording : null;
  const values = readout(lane, recording, lab.t, scene);
  // A series of text: its values and their colours. Only the state lane takes the machine's.
  const series = seriesOf(lane);
  const runs = series !== null ? recording?.texts.get(series) : undefined;
  const { names, tones } = textTones(runs, lane === "state" ? states : undefined, scene.kind === "arm");
  const value = series !== null && runs ? (recording?.textAt(series, lab.t) ?? null) : null;

  // The picture is redrawn on every playback frame, and when the lane changes size.
  useEffect(() => {
    const el = canvas.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => redraw());
    observer.observe(el);
    return () => observer.disconnect();
  }, [redraw]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const W = el.clientWidth;
    const H = el.clientHeight;
    if (W === 0 || H === 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (el.width !== Math.round(W * dpr) || el.height !== Math.round(H * dpr)) {
      el.width = Math.round(W * dpr);
      el.height = Math.round(H * dpr);
    }
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!recording || recording.count < 2) return;
    const span = Math.max(recording.duration, SIM_DT);
    const now = (lab.t / span) * W;
    const drawing: Drawing = { ctx, W, H, tokens, recording, span, now, future: lab.complete, font: getComputedStyle(el).fontFamily || "sans-serif", tones, within };
    drawLane(lane, drawing, scene);
    if (flags && flags.length > 0) drawFlags(drawing, flags);
    if (recording.pickups.length + recording.appeared.length + recording.gaveWay.length > 0) drawEvents(drawing, top);
    // Where playback is.
    ctx.fillStyle = tokens.ink;
    ctx.fillRect(Math.max(0, Math.min(W - 1.5, now - 0.75)), 0, 1.5, H);
  });

  const seek = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width > 0) lab.seek(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * lab.duration);
  };
  const usable = recording !== null && lab.duration > 0;

  const row = (
    <div className="flex items-stretch gap-2" style={{ height: look.height }} data-lane={look.legend ? undefined : lane} data-lane-text={value ?? undefined}>
      <span className="flex w-[4.25rem] shrink-0 items-center gap-1.5 overflow-hidden text-2xs font-bold text-ink-3">
        <span className={cn("size-1.5 shrink-0 rounded-full", look.dot)} aria-hidden />
        <span className="truncate">{look.name}</span>
      </span>
      <div
        className={cn("relative min-w-0 flex-1 touch-none overflow-hidden rounded-sm bg-sunken", usable && "cursor-pointer")}
        onPointerDown={(event) => {
          if (!usable) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          seek(event);
        }}
        onPointerMove={(event) => {
          if (usable && event.currentTarget.hasPointerCapture(event.pointerId)) seek(event);
        }}
      >
        <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />
      </div>
      <span className="tabular flex w-11 shrink-0 flex-col justify-around text-right text-2xs font-bold leading-none text-ink-2" data-lane-value>
        {values.map((shown, i) =>
          value !== null ? (
            // A word, not a number: it is cut short with its whole self a hover away.
            <span key={i} className="truncate" title={shown}>
              {shown}
            </span>
          ) : (
            <span key={i} className="flex justify-between gap-1">
              {/* Two rows are the two wheels, left above right, or the arm's two joints, shoulder above elbow, as in the lane. */}
              <span className="font-semibold text-ink-4">{values.length === 2 ? (scene.kind === "arm" ? "SE" : "LR")[i] : ""}</span>
              {shown}
            </span>
          ),
        )}
      </span>
    </div>
  );
  if (!look.legend) return row;
  return (
    <div className="flex flex-col" data-lane={lane} data-lane-state={value ?? undefined}>
      {row}
      {/* The states by name, each beside its colour: the one in charge at the playback time stands out. */}
      <div className="[scrollbar-width:none] flex items-end gap-x-3 overflow-x-auto pl-[4.75rem] text-2xs font-bold leading-none text-ink-3 @max-md/strip:gap-x-2.5 @max-md/strip:pl-0" style={{ height: look.legend }} data-lane-legend>
        {names.map((name) => (
          <span key={name} className={cn("flex shrink-0 items-center gap-1 whitespace-nowrap", name === value && "text-ink")} data-on={name === value ? "" : undefined}>
            <span className="size-2 shrink-0 rounded-[3px]" style={{ background: `var(--${tones[name] ?? "accent"})`, opacity: value === null || name === value ? 1 : 0.55 }} aria-hidden />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The flight recorder as a strip under the picture: one thin lane per signal, over the same time as the
 * playback bar and in step with it. Press or drag on a lane to go to that moment.
 */
export function RecorderStrip({
  lab,
  lanes,
  scene,
  flags,
  states,
  within,
  first = false,
}: {
  lab: Playback;
  lanes: Lane[];
  scene: Scene;
  flags?: readonly TimeFlag[];
  /** The lab's machine: the state lane takes its states and their colours from it. */
  states?: StateLook;
  /** What the lab's `estimate` check allows, m: the dashed line across the `est` lane. */
  within?: number;
  /** Nothing of the same block sits above it, so it draws no line on top. */
  first?: boolean;
}) {
  if (lanes.length === 0) return null;
  const names = lanes.map((lane) => lookOf(lane).name.toLowerCase()).join(", ");
  return (
    <div className={cn("@container/strip flex shrink-0 flex-col gap-1.5 bg-surface px-3 py-1.5", !first && "border-t border-line")} role="group" aria-label={`Recorder: ${names}, over the time of the run`} data-lab-recorder>
      {lanes.map((lane, i) => (
        <LaneRow key={lane} top={i === 0} lab={lab} lane={lane} scene={scene} flags={flags} states={states} within={within} />
      ))}
    </div>
  );
}
