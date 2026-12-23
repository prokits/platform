"use client";

import { type PointerEvent, useEffect, useRef } from "react";
import { type Tokens, useRedraw, useTokens } from "@/components/stage";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { type LabKind, type Recording, type RoverScene, SIM_DT, type Scene, countUntil, roverParams } from "@/lib/python";
import { useLabFrame } from "./controller";
import type { Playback } from "./playback";

/**
 * What a lane of the recorder strip shows.
 * - wheels: what the program told each wheel, as orange steps. Left on top, right below.
 * - speed: how fast each wheel really turned.
 * - range: the distance sensor's readings.
 * - line: one row per line sensor, dark while it sees tape.
 * - encoders: wheel ticks counted so far.
 * - heading: the gyro.
 * - bumper: red while the rover is pressed against something.
 * - plot:<name>: a series the program sent to plot().
 * - state: reserved for plot("state", text); not drawn yet.
 */
export type Lane = "wheels" | "speed" | "range" | "line" | "encoders" | "heading" | "bumper" | "state" | `plot:${string}`;

const ROVER_LANES = new Set<string>(["wheels", "speed", "range", "line", "encoders", "heading", "bumper"]);

/** The lanes a lab of this kind can draw, out of the ones it was asked for. Rover labs show the wheel commands unless told otherwise. */
export function lanesFor(kind: LabKind, asked: readonly Lane[] | undefined): Lane[] {
  const lanes = asked ?? (kind === "rover" ? (["wheels"] as Lane[]) : []);
  return [...new Set(lanes)].filter((lane) => lane.startsWith("plot:") || (kind === "rover" && ROVER_LANES.has(lane)));
}

type Look = {
  name: string;
  /** Tailwind class for the dot beside the name. Colour means what it means everywhere: orange commands, cyan sensing. */
  dot: string;
  height: number;
};

function lookOf(lane: Lane): Look {
  if (lane.startsWith("plot:")) return { name: lane.slice(5), dot: "bg-violet", height: 22 };
  const looks: Record<string, Look> = {
    wheels: { name: "Wheels", dot: "bg-orange", height: 34 },
    speed: { name: "Speed", dot: "bg-blue", height: 30 },
    range: { name: "Range", dot: "bg-cyan", height: 22 },
    line: { name: "Line", dot: "bg-ink", height: 26 },
    encoders: { name: "Ticks", dot: "bg-blue", height: 30 },
    heading: { name: "Heading", dot: "bg-blue", height: 22 },
    bumper: { name: "Bumper", dot: "bg-red", height: 14 },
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

/** The numbers shown at the right of a lane: what it reads at the playback time. */
function readout(lane: Lane, recording: Recording | null, t: number, scene: Scene): string[] {
  if (lane.startsWith("plot:")) {
    const points = recording?.plots.get(lane.slice(5));
    const n = points ? countUntil(points, t) : 0;
    return [points && n > 0 ? fmt(points[n - 1].y, 2) : ""];
  }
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
    case "bumper":
      return [sample?.bumper ? "on" : ""];
    default:
      return [];
  }
}

/** How tall the strip is with these lanes, px: the lab makes room for it so the picture keeps its size. */
export function recorderHeight(lanes: readonly Lane[]): number {
  if (lanes.length === 0) return 0;
  // The lanes, 6 px between them, 6 px above and below, and the line on top.
  return lanes.reduce((sum, lane) => sum + lookOf(lane).height, 0) + 6 * (lanes.length - 1) + 13;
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

function drawLane(lane: Lane, d: Drawing, scene: Scene): void {
  const { ctx, W, H, tokens, recording } = d;
  if (lane.startsWith("plot:")) {
    const points = recording.plots.get(lane.slice(5));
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

function LaneRow({ lab, lane, scene, flags }: { lab: Playback; lane: Lane; scene: Scene; flags?: readonly TimeFlag[] }) {
  useLabFrame(lab);
  const tokens = useTokens();
  const redraw = useRedraw();
  const canvas = useRef<HTMLCanvasElement>(null);
  const look = lookOf(lane);
  // A run on a real robot has no frames, so there is nothing here to draw from.
  const recording = lab.recording?.layout ? lab.recording : null;
  const values = readout(lane, recording, lab.t, scene);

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
    const drawing: Drawing = { ctx, W, H, tokens, recording, span, now, future: lab.complete };
    drawLane(lane, drawing, scene);
    if (flags && flags.length > 0) drawFlags(drawing, flags);
    // Where playback is.
    ctx.fillStyle = tokens.ink;
    ctx.fillRect(Math.max(0, Math.min(W - 1.5, now - 0.75)), 0, 1.5, H);
  });

  const seek = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width > 0) lab.seek(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * lab.duration);
  };
  const usable = recording !== null && lab.duration > 0;

  return (
    <div className="flex items-stretch gap-2" style={{ height: look.height }} data-lane={lane}>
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
        {values.map((value, i) => (
          <span key={i} className="flex justify-between gap-1">
            {/* Two rows are the two wheels: left above right, as in the lane. */}
            <span className="font-semibold text-ink-4">{values.length === 2 ? (i === 0 ? "L" : "R") : ""}</span>
            {value}
          </span>
        ))}
      </span>
    </div>
  );
}

/**
 * The flight recorder as a strip under the picture: one thin lane per signal, over the same time as the
 * playback bar and in step with it. Press or drag on a lane to go to that moment.
 */
export function RecorderStrip({ lab, lanes, scene, flags, first = false }: { lab: Playback; lanes: Lane[]; scene: Scene; flags?: readonly TimeFlag[]; /** Nothing of the same block sits above it, so it draws no line on top. */ first?: boolean }) {
  if (lanes.length === 0) return null;
  const names = lanes.map((lane) => lookOf(lane).name.toLowerCase()).join(", ");
  return (
    <div className={cn("flex shrink-0 flex-col gap-1.5 bg-surface px-3 py-1.5", !first && "border-t border-line")} role="group" aria-label={`Recorder: ${names}, over the time of the run`} data-lab-recorder>
      {lanes.map((lane) => (
        <LaneRow key={lane} lab={lab} lane={lane} scene={scene} flags={flags} />
      ))}
    </div>
  );
}
