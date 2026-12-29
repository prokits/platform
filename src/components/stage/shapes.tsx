"use client";

import { type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type Vec2, add, angleOf, fromAngle, mix, norm, perp, scale, sub } from "@/lib/math/vec";
import { type Pose } from "@/lib/sim/diffdrive";
import { cn } from "@/lib/cn";
import { useWorld } from "./world";

/** Any colour token. Drawn through CSS variables, so shapes follow the theme. */
export type Tone =
  | "ink"
  | "ink-2"
  | "ink-3"
  | "ink-4"
  | "accent"
  | "red"
  | "green"
  | "blue"
  | "violet"
  | "cyan"
  | "orange"
  | "yellow"
  | "pink"
  | "surface"
  | "raised"
  | "sunken"
  | "bg";

export const toneVar = (tone: Tone): string => `var(--${tone})`;
/** The same for words: on a dark page the accent has a lighter blue for them. */
export const textVar = (tone: Tone): string => (tone === "accent" ? "var(--accent-ink)" : toneVar(tone));

const softVar = (tone: Tone): string =>
  tone === "accent" || tone === "red" || tone === "green" || tone === "blue" || tone === "violet" || tone === "cyan" || tone === "orange" || tone === "yellow" || tone === "pink"
    ? `var(--${tone}-soft)`
    : "var(--line)";

type Stroke = {
  tone?: Tone;
  /** Stroke width in pixels. */
  width?: number;
  dashed?: boolean | string;
  opacity?: number;
};

const dash = (dashed: Stroke["dashed"]): string | undefined =>
  dashed === true ? "5 5" : dashed === false || dashed === undefined ? undefined : dashed;

/** A straight line between two world points. */
export function Line({ a, b, tone = "ink", width = 2, dashed, opacity, className }: Stroke & { a: Vec2; b: Vec2; className?: string }) {
  const w = useWorld();
  return (
    <line
      x1={w.x(a.x)}
      y1={w.y(a.y)}
      x2={w.x(b.x)}
      y2={w.y(b.y)}
      stroke={toneVar(tone)}
      strokeWidth={width}
      strokeDasharray={dash(dashed)}
      strokeLinecap="round"
      opacity={opacity}
      className={className}
    />
  );
}

/** A polyline (or closed polygon) through world points. */
export function Path({
  points,
  closed,
  tone = "ink",
  width = 2,
  dashed,
  opacity,
  fill,
  fillOpacity,
  className,
}: Stroke & { points: Vec2[]; closed?: boolean; fill?: Tone | "soft"; fillOpacity?: number; className?: string }) {
  const w = useWorld();
  if (points.length < 2) return null;
  let d = "";
  for (let i = 0; i < points.length; i++) {
    d += `${i === 0 ? "M" : "L"}${w.x(points[i].x).toFixed(1)} ${w.y(points[i].y).toFixed(1)}`;
  }
  if (closed) d += "Z";
  return (
    <path
      d={d}
      fill={fill === undefined ? "none" : fill === "soft" ? softVar(tone) : toneVar(fill)}
      fillOpacity={fillOpacity}
      stroke={toneVar(tone)}
      strokeWidth={width}
      strokeDasharray={dash(dashed)}
      strokeLinejoin="round"
      strokeLinecap="round"
      opacity={opacity}
      className={className}
    />
  );
}

/** A path that fades toward its start: for the trail a robot leaves behind. */
export function Trail({ points, tone = "ink-3", width = 2, segments = 6 }: { points: Vec2[]; tone?: Tone; width?: number; segments?: number }) {
  if (points.length < 2) return null;
  const size = Math.ceil(points.length / segments);
  const parts: ReactNode[] = [];
  for (let i = 0; i < segments; i++) {
    const slice = points.slice(Math.max(0, i * size - 1), (i + 1) * size);
    if (slice.length < 2) continue;
    parts.push(<Path key={i} points={slice} tone={tone} width={width} opacity={0.15 + (0.85 * (i + 1)) / segments} />);
  }
  return <g>{parts}</g>;
}

/** A point marker with a fixed size on screen. */
export function Dot({ at, r = 4, tone = "ink", ring, opacity }: { at: Vec2; r?: number; tone?: Tone; ring?: boolean; opacity?: number }) {
  const w = useWorld();
  return (
    <circle
      cx={w.x(at.x)}
      cy={w.y(at.y)}
      r={r}
      fill={ring ? "var(--sunken)" : toneVar(tone)}
      stroke={ring ? toneVar(tone) : undefined}
      strokeWidth={ring ? 2 : undefined}
      opacity={opacity}
    />
  );
}

/** A circle whose radius is in metres. */
export function Disc({
  at,
  radius,
  tone = "ink",
  width = 1.5,
  dashed,
  fill,
  fillOpacity,
  opacity,
}: Stroke & { at: Vec2; radius: number; fill?: Tone | "soft"; fillOpacity?: number }) {
  const w = useWorld();
  return (
    <circle
      cx={w.x(at.x)}
      cy={w.y(at.y)}
      r={Math.max(0, w.s(radius))}
      fill={fill === undefined ? "none" : fill === "soft" ? softVar(tone) : toneVar(fill)}
      fillOpacity={fillOpacity}
      stroke={toneVar(tone)}
      strokeWidth={width}
      strokeDasharray={dash(dashed)}
      opacity={opacity}
    />
  );
}

/** A rectangle given by its centre, size in metres and rotation in radians. */
export function Box({
  center,
  w: bw,
  h: bh,
  angle = 0,
  tone = "ink",
  width = 1.5,
  dashed,
  fill,
  fillOpacity,
  opacity,
  radius = 0,
}: Stroke & { center: Vec2; w: number; h: number; angle?: number; fill?: Tone | "soft"; fillOpacity?: number; radius?: number }) {
  const w = useWorld();
  const pw = w.s(bw);
  const ph = w.s(bh);
  return (
    <rect
      x={-pw / 2}
      y={-ph / 2}
      width={pw}
      height={ph}
      rx={radius}
      transform={`translate(${w.x(center.x)} ${w.y(center.y)}) rotate(${(-angle * 180) / Math.PI})`}
      fill={fill === undefined ? "none" : fill === "soft" ? softVar(tone) : toneVar(fill)}
      fillOpacity={fillOpacity}
      stroke={toneVar(tone)}
      strokeWidth={width}
      strokeDasharray={dash(dashed)}
      opacity={opacity}
    />
  );
}

/** An arrow from one world point to another: velocities, forces, axes. */
export function Arrow({
  from,
  to,
  tone = "ink",
  width = 2,
  head = 9,
  dashed,
  opacity,
  label,
  labelOffset = 12,
}: Stroke & { from: Vec2; to: Vec2; head?: number; label?: ReactNode; labelOffset?: number }) {
  const w = useWorld();
  const a = w.p(from);
  const b = w.p(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.5) return null;
  const ux = dx / length;
  const uy = dy / length;
  const h = Math.min(head, length * 0.6);
  const bx = b.x - ux * h;
  const by = b.y - uy * h;
  const nx = -uy * h * 0.45;
  const ny = ux * h * 0.45;
  return (
    <g opacity={opacity}>
      <line x1={a.x} y1={a.y} x2={bx} y2={by} stroke={toneVar(tone)} strokeWidth={width} strokeDasharray={dash(dashed)} strokeLinecap="round" />
      <path d={`M${b.x} ${b.y}L${bx + nx} ${by + ny}L${bx - nx} ${by - ny}Z`} fill={toneVar(tone)} stroke={toneVar(tone)} strokeWidth={1} strokeLinejoin="round" />
      {label !== undefined && (
        <PixelLabel x={b.x + ux * labelOffset} y={b.y + uy * labelOffset} tone={tone}>
          {label}
        </PixelLabel>
      )}
    </g>
  );
}

type LabelStyle = {
  tone?: Tone;
  size?: "xs" | "sm" | "md";
  anchor?: "start" | "middle" | "end";
  italic?: boolean;
  bold?: boolean;
};

function PixelLabel({ x, y, children, tone = "ink-2", size = "sm", anchor = "middle", italic, bold = true }: LabelStyle & { x: number; y: number; children: ReactNode }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      dominantBaseline="middle"
      fill={textVar(tone)}
      stroke="var(--sunken)"
      strokeWidth={3.5}
      strokeLinejoin="round"
      paintOrder="stroke"
      className={cn(
        "tabular pointer-events-none",
        size === "xs" && "text-2xs",
        size === "sm" && "text-xs",
        size === "md" && "text-sm",
        bold ? "font-semibold" : "font-medium",
        italic && "italic",
      )}
    >
      {children}
    </text>
  );
}

/** Text anchored at a world point, nudged by dx/dy pixels (dy positive moves it down). */
export function Label({ at, dx = 0, dy = 0, children, ...style }: LabelStyle & { at: Vec2; dx?: number; dy?: number; children: ReactNode }) {
  const w = useWorld();
  return (
    <PixelLabel x={w.x(at.x) + dx} y={w.y(at.y) + dy} {...style}>
      {children}
    </PixelLabel>
  );
}

/**
 * The arc of an angle at a point, from angle `from` to angle `to` (radians, counter-clockwise positive).
 * `radius` is in pixels.
 */
export function AngleArc({
  at,
  from,
  to,
  radius = 30,
  tone = "ink",
  width = 1.75,
  label,
  fill = true,
}: {
  at: Vec2;
  from: number;
  to: number;
  radius?: number;
  tone?: Tone;
  width?: number;
  label?: ReactNode;
  fill?: boolean;
}) {
  const w = useWorld();
  const c = w.p(at);
  const sweep = to - from;
  if (Math.abs(sweep) < 1e-4) return null;
  const p0 = { x: c.x + radius * Math.cos(from), y: c.y - radius * Math.sin(from) };
  const p1 = { x: c.x + radius * Math.cos(to), y: c.y - radius * Math.sin(to) };
  const large = Math.abs(sweep) > Math.PI ? 1 : 0;
  const dir = sweep > 0 ? 0 : 1;
  const arc = `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}A${radius} ${radius} 0 ${large} ${dir} ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  const mid = from + sweep / 2;
  return (
    <g>
      {fill && <path d={`${arc}L${c.x} ${c.y}Z`} fill={softVar(tone)} />}
      <path d={arc} fill="none" stroke={toneVar(tone)} strokeWidth={width} strokeLinecap="round" />
      {label !== undefined && (
        <PixelLabel x={c.x + (radius + 14) * Math.cos(mid)} y={c.y - (radius + 14) * Math.sin(mid)} tone={tone}>
          {label}
        </PixelLabel>
      )}
    </g>
  );
}

/** An engineering dimension line between two world points, set off to one side by `offset` pixels. */
export function Dimension({ a, b, offset = 18, label, tone = "ink-3" }: { a: Vec2; b: Vec2; offset?: number; label: ReactNode; tone?: Tone }) {
  const w = useWorld();
  const pa = w.p(a);
  const pb = w.p(b);
  const d = norm(sub(pb, pa));
  const n = perp(d);
  const oa = add(pa, scale(n, offset));
  const ob = add(pb, scale(n, offset));
  const tick = scale(n, 4);
  const over = scale(n, offset + Math.sign(offset) * 5);
  const m = mix(oa, ob, 0.5);
  return (
    <g className="pointer-events-none">
      <path
        d={`M${pa.x} ${pa.y}L${pa.x + over.x} ${pa.y + over.y}M${pb.x} ${pb.y}L${pb.x + over.x} ${pb.y + over.y}`}
        stroke={toneVar(tone)}
        strokeWidth={1}
        opacity={0.6}
        fill="none"
      />
      <path
        d={`M${oa.x} ${oa.y}L${ob.x} ${ob.y}M${oa.x - tick.x - d.x * 3} ${oa.y - tick.y - d.y * 3}L${oa.x + tick.x + d.x * 3} ${oa.y + tick.y + d.y * 3}M${ob.x - tick.x - d.x * 3} ${ob.y - tick.y - d.y * 3}L${ob.x + tick.x + d.x * 3} ${ob.y + tick.y + d.y * 3}`}
        stroke={toneVar(tone)}
        strokeWidth={1.25}
        fill="none"
      />
      <PixelLabel x={m.x + n.x * 11 * Math.sign(offset || 1)} y={m.y + n.y * 11 * Math.sign(offset || 1)} tone={tone}>
        {label}
      </PixelLabel>
    </g>
  );
}

/**
 * A coordinate frame: red x arrow and green y arrow at a pose.
 * `size` is the arrow length in metres; pass `pixels` to fix it on screen instead.
 */
export function Frame({ pose, size = 0.2, pixels, label, opacity, width = 2.25 }: { pose: Pose; size?: number; pixels?: number; label?: ReactNode; opacity?: number; width?: number }) {
  const w = useWorld();
  const length = pixels !== undefined ? pixels / w.scale : size;
  const o = { x: pose.x, y: pose.y };
  const xTip = add(o, fromAngle(pose.theta, length));
  const yTip = add(o, fromAngle(pose.theta + Math.PI / 2, length));
  return (
    <g opacity={opacity}>
      <Arrow from={o} to={xTip} tone="red" width={width} head={8} />
      <Arrow from={o} to={yTip} tone="green" width={width} head={8} />
      <circle cx={w.x(o.x)} cy={w.y(o.y)} r={3} fill="var(--ink)" />
      {label !== undefined && (
        <Label at={o} dx={-12 * Math.cos(pose.theta + Math.PI / 4)} dy={12 * Math.sin(pose.theta + Math.PI / 4) + 2} tone="ink-2" size="xs">
          {label}
        </Label>
      )}
    </g>
  );
}

/** A sensor ray: a thin line from the sensor to where it hits, with a dot at the hit. */
export function Ray({ from, angle, length, tone = "cyan", hit = true, dashed, width = 1.5, opacity }: Stroke & { from: Vec2; angle: number; length: number; hit?: boolean }) {
  const end = add(from, fromAngle(angle, length));
  return (
    <g opacity={opacity}>
      <Line a={from} b={end} tone={tone} width={width} dashed={dashed} />
      {hit && <Dot at={end} r={3} tone={tone} />}
    </g>
  );
}

export type HandleProps = {
  /** Where the handle is, in world coordinates. You own this state. */
  at: Vec2;
  /** Called with the new world position while dragging or nudging with the arrow keys. Clamp or snap it yourself. */
  onDrag: (point: Vec2) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  /** Name for screen readers, e.g. "Target position". Required. */
  label: string;
  tone?: Tone;
  /** Visible radius in pixels. The touch target is always at least 44 px. */
  r?: number;
  /** Gently pulse until the learner first touches it, to show that it can be dragged. */
  hint?: boolean;
  /** Distance moved per arrow-key press, in metres. Shift moves ten times as far. */
  step?: number;
  shape?: "circle" | "square" | "diamond";
  disabled?: boolean;
};

/** A draggable point. Works with mouse, touch, pen and the arrow keys. */
export function Handle({ at, onDrag, onDragStart, onDragEnd, label, tone = "accent", r = 9, hint, step = 0.01, shape = "circle", disabled }: HandleProps) {
  const w = useWorld();
  const [dragging, setDragging] = useState(false);
  const [touched, setTouched] = useState(false);
  const active = useRef<{ id: number; offset: Vec2 } | null>(null);
  const node = useRef<SVGGElement>(null);
  const px = w.x(at.x);
  const py = w.y(at.y);

  // A finger that lands on a handle must drag it, not scroll the page. `touch-action: none` asks for that, and
  // browsers ignore it on a shape inside an SVG: the page scrolls and the drag is cancelled. So the touch is claimed
  // here, with a listener that is allowed to say so (React's own touch listeners are passive).
  useEffect(() => {
    const el = node.current;
    if (!el || disabled) return;
    const claim = (event: TouchEvent) => event.preventDefault();
    el.addEventListener("touchstart", claim, { passive: false });
    return () => el.removeEventListener("touchstart", claim);
  }, [disabled]);

  const down = (event: ReactPointerEvent<SVGGElement>) => {
    if (disabled || active.current) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const p = w.toWorld(event.clientX, event.clientY);
    active.current = { id: event.pointerId, offset: sub(at, p) };
    setDragging(true);
    setTouched(true);
    onDragStart?.();
  };
  const move = (event: ReactPointerEvent<SVGGElement>) => {
    const a = active.current;
    if (!a || a.id !== event.pointerId) return;
    event.stopPropagation();
    onDrag(add(w.toWorld(event.clientX, event.clientY), a.offset));
  };
  const up = (event: ReactPointerEvent<SVGGElement>) => {
    const a = active.current;
    if (!a || a.id !== event.pointerId) return;
    event.stopPropagation();
    active.current = null;
    setDragging(false);
    onDragEnd?.();
  };
  const key = (event: KeyboardEvent<SVGGElement>) => {
    if (disabled) return;
    const k = event.shiftKey ? step * 10 : step;
    const delta: Record<string, Vec2> = {
      ArrowLeft: { x: -k, y: 0 },
      ArrowRight: { x: k, y: 0 },
      ArrowUp: { x: 0, y: k },
      ArrowDown: { x: 0, y: -k },
    };
    const d = delta[event.key];
    if (!d) return;
    event.preventDefault();
    setTouched(true);
    onDrag(add(at, d));
  };

  const body =
    shape === "circle" ? (
      <circle r={r} />
    ) : shape === "square" ? (
      <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={2.5} />
    ) : (
      <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={2} transform="rotate(45)" />
    );

  return (
    <g
      ref={node}
      transform={`translate(${px} ${py})`}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuetext={`x ${at.x.toFixed(2)}, y ${at.y.toFixed(2)}`}
      aria-disabled={disabled}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className={cn("group outline-none", disabled && "opacity-50")}
      style={{ cursor: disabled ? "default" : dragging ? "grabbing" : "grab", touchAction: "none" }}
    >
      {/* generous invisible touch target */}
      <circle r={Math.max(22, r + 10)} fill="transparent" />
      {hint && !touched && !disabled && (
        <circle r={r + 5} fill="none" stroke={toneVar(tone === "accent" ? "ink" : tone)} strokeWidth={1.5} opacity={0.5}>
          <animate attributeName="r" values={`${r + 3};${r + 12};${r + 3}`} dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.55;0;0.55" dur="1.8s" repeatCount="indefinite" />
        </circle>
      )}
      {/* focus ring */}
      <circle r={r + 5} fill="none" stroke="var(--ink)" strokeWidth={2} className="opacity-0 group-focus-visible:opacity-100" />
      <g
        fill={toneVar(tone)}
        stroke="var(--ink)"
        strokeWidth={1.75}
        style={{ transform: dragging ? "scale(1.18)" : "scale(1)", transition: "transform 140ms cubic-bezier(0.23, 1, 0.32, 1)" }}
        className="group-hover:[&>*]:brightness-105"
      >
        {body}
      </g>
    </g>
  );
}

/** Midpoint and direction helpers that are handy when placing labels. */
export const midpoint = (a: Vec2, b: Vec2): Vec2 => mix(a, b, 0.5);
export const directionOf = (a: Vec2, b: Vec2): number => angleOf(sub(b, a));
