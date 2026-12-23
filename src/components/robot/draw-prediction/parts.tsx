"use client";

import { Check } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useId, useMemo, useState } from "react";
import { useGate } from "@/components/lesson";
import { Dimension, Disc, Dot, Path, type PointerPhase, Readout, Readouts, type Tone, type View, toneVar, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { type Vec2, clamp, dist, fmt } from "@/lib/math/vec";
import type { RoverScene, SceneInput } from "@/lib/python/types";
import { roverScene, sceneKey } from "../scene";
import { type PathGap, pathLength } from "./run";
import { SHAPES, type ShapeKind, shapeThumb } from "./shapes";

/** A number for a readout, with a real minus sign. */
export const num = (value: number, decimals = 2): string => fmt(value, decimals).replace("-", "−");

/**
 * Turn what the author wrote as `scene` into a rover scene, once per distinct value.
 * MDX hands over a new object on every render, so the scene is keyed by its contents.
 */
export function useRoverScene(input: SceneInput | undefined): { scene: RoverScene; error: null } | { scene: null; error: string } {
  const key = sceneKey(input);
  return useMemo(() => {
    try {
      return { scene: roverScene(input), error: null };
    } catch (error) {
      return { scene: null, error: error instanceof Error ? error.message : String(error) };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** The same value until its contents change: for arrays and objects written inline in MDX. */
export function useStable<T>(value: T): T {
  const key = JSON.stringify(value ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => value, [key]);
}

/** A note to the person writing the lesson, shown in place of a widget that cannot work as configured. */
export function AuthorNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="not-prose rounded-lg border-2 border-dashed border-line-strong bg-sunken px-5 py-4 text-[0.9375rem] leading-relaxed text-ink-2" role="note">
      <p className="text-xs font-bold text-ink-3">Note for the lesson author</p>
      <p className="mt-1 font-bold text-ink">{title}</p>
      <div className="mt-1.5 [&_code]:rounded-xs [&_code]:bg-surface [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.875em] [&_p+p]:mt-2">{children}</div>
    </div>
  );
}

/** Holds the lesson's Continue button until `passed`. Render it only when the widget was given a gate. */
export function GateWhen({ hint, passed }: { hint: string; passed: boolean }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (passed) gate.pass();
  }, [passed, gate]);
  return null;
}

/** Roughly how wide a stage label is, px, at the small label size. Good enough to keep labels off lines. */
export const textWidth = (text: string): number => text.length * 6.7 + 6;

/** Stage text at a pixel position, with the halo that keeps it readable over lines. */
export function PxText({ x, y, tone = "ink-2", children }: { x: number; y: number; tone?: Tone; children: ReactNode }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="middle"
      fill={toneVar(tone)}
      stroke="var(--sunken)"
      strokeWidth={3.5}
      strokeLinejoin="round"
      paintOrder="stroke"
      className="tabular pointer-events-none text-xs font-semibold"
    >
      {children}
    </text>
  );
}

/**
 * A label beside the line from a to b that never sits on the line, whatever its direction.
 * `side` picks which side (1 or -1); `along` is where along the line, 0 to 1, or past the end when over 1.
 */
export function SegmentLabel({ a, b, text, tone, side = 1, along = 0.5, gap = 6 }: { a: Vec2; b: Vec2; text: string; tone?: Tone; side?: 1 | -1; along?: number; gap?: number }) {
  const world = useWorld();
  const pa = world.p(a);
  const pb = world.p(b);
  const length = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
  const d = { x: (pb.x - pa.x) / length, y: (pb.y - pa.y) / length };
  const n = { x: -d.y * side, y: d.x * side };
  const reach = Math.abs(n.x) * (textWidth(text) / 2) + Math.abs(n.y) * 7 + gap;
  return (
    <PxText x={pa.x + (pb.x - pa.x) * along + n.x * reach} y={pa.y + (pb.y - pa.y) * along + n.y * reach} tone={tone}>
      {text}
    </PxText>
  );
}

/* -------------------------------------------------------------------------- */
/*  Drawing a path                                                            */
/* -------------------------------------------------------------------------- */

export type Stroke = {
  /** The path in metres, oldest point first. A single point means "it stays where it is". */
  points: Vec2[];
  /** True once there is a finished path that counts: long enough, or a chosen shape. */
  valid: boolean;
  /** True while a finger or the mouse is down. */
  drawing: boolean;
  /** True when the last attempt was too short to count. */
  tooShort: boolean;
  /** The shape that was picked, if the path came from the shape list. */
  shape: ShapeKind | null;
  /** Hand this to <World onPointer> while drawing is allowed. */
  onPointer: (point: Vec2, phase: PointerPhase) => void;
  /** Use a ready-made path instead of a drawn one. */
  pick: (shape: ShapeKind, points: Vec2[]) => void;
  clear: () => void;
};

type StrokeState = { points: Vec2[]; status: "none" | "drawing" | "done" | "short"; shape: ShapeKind | null };

const NO_STROKE: StrokeState = { points: [], status: "none", shape: null };
/** A new point is kept once the pointer has moved this far, m. */
const POINT_SPACING = 0.008;
/** A stroke that begins this close to the rover begins at the rover, m. */
const START_SNAP = 0.14;

/**
 * One hand-drawn path on a <World>. Drawing again replaces it.
 * `start` is where the rover is; `within` keeps the path inside the picture; `minLength` is in metres.
 */
export function useStroke(start: Vec2, within: View, minLength = 0.2): Stroke {
  const [state, setState] = useState<StrokeState>(NO_STROKE);
  const sx = start.x;
  const sy = start.y;
  const [x0, x1] = within.x;
  const [y0, y1] = within.y;

  const onPointer = useCallback(
    (raw: Vec2, phase: PointerPhase) => {
      const point = { x: clamp(raw.x, x0, x1), y: clamp(raw.y, y0, y1) };
      if (phase === "down") {
        const origin = { x: sx, y: sy };
        setState({ points: dist(point, origin) <= START_SNAP ? [origin, point] : [point], status: "drawing", shape: null });
      } else if (phase === "move") {
        setState((s) => {
          if (s.status !== "drawing") return s;
          return dist(s.points[s.points.length - 1], point) < POINT_SPACING ? s : { ...s, points: [...s.points, point] };
        });
      } else if (phase === "up") {
        setState((s) => {
          if (s.status !== "drawing") return s;
          return pathLength(s.points) >= minLength ? { ...s, status: "done" } : { points: [], status: "short", shape: null };
        });
      }
    },
    [sx, sy, x0, x1, y0, y1, minLength],
  );

  const pick = useCallback((shape: ShapeKind, points: Vec2[]) => setState({ points, status: "done", shape }), []);
  const clear = useCallback(() => setState(NO_STROKE), []);

  return {
    points: state.points,
    valid: state.status === "done",
    drawing: state.status === "drawing",
    tooShort: state.status === "short",
    shape: state.shape,
    onPointer,
    pick,
    clear,
  };
}

/** The learner's path, in the colour of predictions. Goes inside a <World>. `around` is the rover's radius, for a path that goes nowhere. */
export function StrokePath({ stroke, around = 0.09 }: { stroke: Stroke; around?: number }) {
  const { points } = stroke;
  if (points.length === 0) return null;
  if (points.length === 1) return <Disc at={points[0]} radius={around + 0.045} tone="violet" width={3} dashed="2 7" />;
  return (
    <g>
      <Path points={points} tone="violet" width={3.5} opacity={stroke.drawing ? 0.75 : 1} />
      <Dot at={points[points.length - 1]} r={4.5} tone="violet" />
    </g>
  );
}

/** Marks where the two paths are furthest apart. Goes inside a <World>. */
export function GapMark({ gap }: { gap: PathGap }) {
  const world = useWorld();
  // Too small to label without covering the paths it measures.
  if (world.s(gap.max) < 26) return null;
  return <Dimension a={gap.from} b={gap.to} offset={0} label={`${fmt(gap.max, 2)} m`} tone="ink-2" />;
}

/** "How far off" in two numbers, with the same sentence for screen readers. */
export function GapReadouts({ gap, close }: { gap: PathGap; close: boolean }) {
  return (
    <>
      <Readouts>
        <Readout label="Average distance from the real path" value={fmt(gap.mean, 2)} unit="m" tone="violet" />
        <Readout label="Largest distance" value={fmt(gap.max, 2)} unit="m" />
      </Readouts>
      <p className="sr-only" role="status">
        {close ? "Close. " : ""}On average your path was {fmt(gap.mean, 2)} m from the real one; at most {fmt(gap.max, 2)} m.
      </p>
    </>
  );
}

/** With reduced motion a run appears all at once; this lets the learner look through it. */
export function Scrub({ time, duration, onSeek }: { time: number; duration: number; onSeek: (time: number) => void }) {
  return <Slider label="Look through the run" value={Math.min(time, duration)} onChange={onSeek} min={0} max={duration} step={0.05} decimals={1} unit="s" tone="accent" className="sm:col-span-full" />;
}

/* -------------------------------------------------------------------------- */
/*  Choosing a shape instead of drawing                                       */
/* -------------------------------------------------------------------------- */

function Thumb({ kind }: { kind: ShapeKind }) {
  const size = 22;
  const pad = 3;
  const points = useMemo(() => shapeThumb(kind).map((p) => ({ x: pad + p.x * (size - 2 * pad), y: pad + p.y * (size - 2 * pad) })), [kind]);
  return (
    <svg aria-hidden width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      {points.length === 0 ? (
        <circle cx={size / 2} cy={size / 2} r={6.5} fill="none" stroke="currentColor" strokeWidth={2.25} strokeDasharray="2 4" strokeLinecap="round" />
      ) : (
        <>
          <path d={points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("")} fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={points[0].x} cy={points[0].y} r={2.75} fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/**
 * A few ready-made paths to choose from. Drawing needs a pointer, so this is how a prediction is made from a
 * keyboard or a screen reader. It is also the only way to predict that the rover goes nowhere.
 */
export function ShapePicker({ value, onPick, disabled, open: forced }: { value: ShapeKind | null; onPick: (kind: ShapeKind) => void; disabled?: boolean; open?: boolean }) {
  const [opened, setOpened] = useState(false);
  const id = useId();
  const open = forced ?? opened;
  return (
    <div className="flex flex-col gap-3 sm:col-span-full">
      <div>
        <Button variant="ghost" className="-mx-2 px-3" aria-expanded={open} aria-controls={id} disabled={disabled} onClick={() => setOpened((o) => !o)}>
          {open ? "Hide the shapes" : "Or pick a shape instead of drawing"}
        </Button>
      </div>
      {open && (
        <div id={id} role="radiogroup" aria-label="Pick the path you expect" className="grid grid-cols-2 gap-2.5 pb-1 sm:grid-cols-4">
          {SHAPES.map(({ kind, label }) => {
            const picked = value === kind;
            return (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={picked}
                disabled={disabled}
                onClick={() => onPick(kind)}
                className={cn(
                  "pressable flex min-h-11 items-center gap-2 rounded-md border-2 bg-surface px-2.5 py-1.5 text-left text-[0.8125rem] font-semibold leading-tight [--edge-depth:2px]",
                  picked ? "border-violet bg-violet-soft text-violet [--edge:var(--violet)]" : "border-line-strong text-ink-2 [--edge:var(--line-strong)] hover:bg-sunken",
                  disabled && "opacity-50",
                )}
              >
                {picked ? <Check aria-hidden className="size-[22px] shrink-0 p-0.5" strokeWidth={3} /> : <Thumb kind={kind} />}
                <span className="min-w-0">{label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
