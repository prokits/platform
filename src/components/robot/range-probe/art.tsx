"use client";

import { type ReactNode, useId } from "react";
import { type WorldApi, useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import { type Vec2, clamp } from "@/lib/math/vec";
import { tidy } from "../frame-explorer/geometry";
import { CUSHION, DOOR, GLASS_LENGTH, POST_RADIUS, type Probe, type ProbeRay, RANGE_MAX, TABLE, type Thing, WALL_LENGTH, echoMs } from "./model";

/**
 * The drawings for the distance-sensor probe: the things on the table, the sound and the laser beam, the click
 * travelling out and back, and the strip that times it. Sound is cyan and the laser violet, here and in the readouts.
 */

const SOUND_COLOUR = "var(--cyan)";
const LASER_COLOUR = "var(--violet)";
/** How far the light's shadow falls down the screen, px. */
const DROP = 4;

type Px = { x: number; y: number };

type Box = { x0: number; y0: number; x1: number; y1: number };
/** Where a thing's name is printed, px, and which end of the word sits there. */
type Name = { x: number; y: number; anchor: "start" | "end" };
/** What is known of a thing before its name is placed: the word, its two homes and what the thing itself covers. */
type Named = { text: string; width: number; far: Px; near: Px; covers: (box: Box) => boolean };

/** A circle a name must stay out of: its middle and radius in the room's own units, plus `px` on the screen. */
export type Clear = { x: number; y: number; r: number; px?: number };
/** Half the height of a name, px. */
const NAME_HALF = 7;
const boxOf = (name: Name, width: number): Box => ({
  x0: name.anchor === "start" ? name.x : name.x - width,
  x1: name.anchor === "start" ? name.x + width : name.x,
  y0: name.y - NAME_HALF,
  y1: name.y + NAME_HALF,
});
const overlap = (a: Box, b: Box): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const around = (c: Px, rx: number, ry = rx): Box => ({ x0: c.x - rx, x1: c.x + rx, y0: c.y - ry, y1: c.y + ry });

/** Does the line from `a` to `b` pass through the box? (Liang and Barsky's clipping, kept to a yes or no.) */
function crosses(a: Px, b: Px, box: Box): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [p, q] of [
    [-dx, a.x - box.x0],
    [dx, box.x1 - a.x],
    [-dy, a.y - box.y0],
    [dy, box.y1 - a.y],
  ]) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

const panelThick = (w: WorldApi, glass: boolean): number => (glass ? clamp(w.s(0.025), 5, 7) : clamp(w.s(0.045), 6, 10));

/** A thing's name and the two places it would like to be: on its far side from the sensor, or else on its near side. */
function named(thing: Thing, w: WorldApi): Named | null {
  const c = w.p(thing);
  switch (thing.kind) {
    case "wall":
    case "glass": {
      const glass = thing.kind === "glass";
      const long = w.s(glass ? GLASS_LENGTH : WALL_LENGTH);
      const thick = panelThick(w, glass);
      // The name sits beside the end nearer the bottom of the screen (the grip is toward the other end).
      const sin = Math.sin(thing.angle);
      const cos = Math.cos(thing.angle);
      const lower = cos >= 0 ? 1 : -1;
      const along = Math.max(0, long / 2 - 9);
      const end = { x: c.x + lower * sin * along, y: c.y + lower * cos * along };
      const off = thick / 2 + 7;
      const half = { x: (sin * long) / 2, y: (cos * long) / 2 };
      const pad = thick / 2 + 2;
      return {
        text: glass ? "glass" : "wall",
        width: glass ? 30 : 24,
        far: { x: end.x + cos * off, y: end.y - sin * off },
        near: { x: end.x - cos * off, y: end.y + sin * off },
        covers: (box) => crosses({ x: c.x - half.x, y: c.y - half.y }, { x: c.x + half.x, y: c.y + half.y }, { x0: box.x0 - pad, x1: box.x1 + pad, y0: box.y0 - pad, y1: box.y1 + pad }),
      };
    }
    case "cushion": {
      const deep = w.s(CUSHION.deep);
      const body = around(c, deep / 2 + 2, w.s(CUSHION.wide) / 2 + 2);
      return { text: "cushion", width: 46, far: { x: c.x + deep / 2 + 7, y: c.y }, near: { x: c.x - deep / 2 - 7, y: c.y }, covers: (box) => overlap(box, body) };
    }
    case "post": {
      const body = around(c, 10);
      return { text: "chair leg", width: 52, far: { x: c.x + 14, y: c.y }, near: { x: c.x - 14, y: c.y }, covers: (box) => overlap(box, body) };
    }
    case "doorway":
      return null;
  }
}

/**
 * Where each thing's name goes. A name is printed on the mat on its thing's far side from the sensor: that is the
 * side the thing's own shadow of the beam falls on, so the name stays clear of the rays. Where that would run off
 * the table, into another thing, into another name or into something in `clear` (the rover, the grips), it goes to
 * the near side instead, and failing that a line lower or higher. The first thing in the list chooses first.
 */
function placeNames(things: Thing[], w: WorldApi, clear: Clear[]): (Name | null)[] {
  const all = things.map((t) => named(t, w));
  const table: Box = { x0: w.x(TABLE.minX) + 3, x1: w.x(TABLE.maxX) - 3, y0: w.y(TABLE.maxY) + 3, y1: w.y(TABLE.minY) - 3 };
  const kept: Box[] = clear.map((c) => around(w.p(c), w.s(c.r) + (c.px ?? 0) + 2));
  return all.map((mine, i) => {
    if (!mine) return null;
    const onTable = (b: Box) => b.x0 >= table.x0 && b.x1 <= table.x1 && b.y0 >= table.y0 && b.y1 <= table.y1;
    const free = (b: Box) => onTable(b) && !kept.some((k) => overlap(b, k)) && !all.some((other, j) => j !== i && other !== null && other.covers(b));
    const homes: Name[] = [];
    for (const dy of [0, 14, -14, 28, -28]) {
      homes.push({ x: mine.far.x, y: mine.far.y + dy, anchor: "start" }, { x: mine.near.x, y: mine.near.y + dy, anchor: "end" });
    }
    // With nowhere free, the old rule: the far side unless the table ends there.
    const fallback: Name = mine.far.x + mine.width < table.x1 ? homes[0] : homes[1];
    const name = homes.find((home) => free(boxOf(home, mine.width))) ?? fallback;
    kept.push(boxOf(name, mine.width));
    return name;
  });
}

function MatLabel({ at, children }: { at: Name; children: ReactNode }) {
  return (
    <text
      x={at.x}
      y={at.y}
      textAnchor={at.anchor}
      dominantBaseline="central"
      fill="var(--ink-3)"
      stroke="var(--mat)"
      strokeWidth={4}
      strokeLinejoin="round"
      paintOrder="stroke"
      className="pointer-events-none text-[0.6875rem] font-semibold"
    >
      {children}
    </text>
  );
}

/** A flat panel standing on the table: a wall, or a pane of glass. */
function Panel({ thing, length, glass }: { thing: Thing; length: number; glass?: boolean }) {
  const w = useWorld();
  const c = w.p(thing);
  const long = w.s(length);
  const thick = panelThick(w, glass ?? false);
  const turn = `rotate(${(-thing.angle * 180) / Math.PI})`;
  const bar = <rect x={-thick / 2} y={-long / 2} width={thick} height={long} rx={thick / 2} />;
  return (
    <g>
      <g transform={`translate(${c.x} ${c.y + DROP}) ${turn}`} fill="var(--scene-shadow)" opacity={glass ? 0.5 : 1}>
        {bar}
      </g>
      {glass ? (
        <g transform={`translate(${c.x} ${c.y}) ${turn}`}>
          <rect x={-thick / 2} y={-long / 2} width={thick} height={long} rx={thick / 2} fill="var(--mat)" />
          <rect x={-thick / 2} y={-long / 2} width={thick} height={long} rx={thick / 2} fill="var(--cyan)" fillOpacity={0.4} />
          <rect x={-thick / 2 + 1} y={-long / 2 + 3} width={1.5} height={long - 6} rx={0.75} fill="#fff" fillOpacity={0.85} />
        </g>
      ) : (
        <g transform={`translate(${c.x} ${c.y}) ${turn}`} fill="var(--wall)">
          {bar}
        </g>
      )}
    </g>
  );
}

function Cushion({ thing }: { thing: Thing }) {
  const w = useWorld();
  const c = w.p(thing);
  const deep = w.s(CUSHION.deep);
  const wide = w.s(CUSHION.wide);
  const round = Math.min(deep, wide) * 0.32;
  const rise = Math.min(4, wide * 0.14);
  const face = "color-mix(in oklab, var(--orange) 46%, var(--mat))";
  const side = "color-mix(in oklab, var(--orange) 72%, var(--wall-edge))";
  return (
    <g>
      <rect x={c.x - deep / 2} y={c.y - wide / 2 + DROP} width={deep} height={wide} rx={round} fill="var(--scene-shadow)" />
      <rect x={c.x - deep / 2} y={c.y - wide / 2} width={deep} height={wide} rx={round} fill={side} />
      <rect x={c.x - deep / 2} y={c.y - wide / 2} width={deep} height={wide - rise} rx={round} fill={face} />
      {/* the button in the middle, and the dimple round it */}
      <circle cx={c.x} cy={c.y - rise / 2} r={Math.min(deep, wide) * 0.2} fill={side} fillOpacity={0.22} />
      <circle cx={c.x} cy={c.y - rise / 2} r={Math.max(1.5, Math.min(deep, wide) * 0.07)} fill={side} />
    </g>
  );
}

/** A round post seen from above. It is drawn no smaller than the eye can find, whatever its true size. */
function Post({ at, radius, wood, flat }: { at: Vec2; radius: number; wood?: boolean; /** No shadow: it is drawn on top of something. */ flat?: boolean }) {
  const w = useWorld();
  const c = w.p(at);
  const r = Math.max(wood ? 4.5 : 4, w.s(radius));
  return (
    <g className="pointer-events-none">
      {!flat && <circle cx={c.x} cy={c.y + DROP - 1} r={r} fill="var(--scene-shadow)" />}
      <circle cx={c.x} cy={c.y + 1} r={r} fill={wood ? "var(--crate-edge)" : "var(--wall-edge)"} />
      <circle cx={c.x} cy={c.y - 0.5} r={r - 0.5} fill={wood ? "var(--crate)" : "var(--wall)"} />
    </g>
  );
}

/** The chair leg again, to go on top of the grip that moves it: the grip is bigger than the leg and would hide it. */
export function ChairLegCap({ at }: { at: Vec2 }) {
  return <Post at={at} radius={POST_RADIUS} wood flat />;
}

function Doorway({ thing }: { thing: Thing }) {
  const w = useWorld();
  const x = w.x(thing.x);
  const thick = clamp(w.s(0.045), 6, 10);
  const half = DOOR.gap / 2;
  const top = w.y(TABLE.maxY);
  const bottom = w.y(TABLE.minY);
  const upper = w.y(thing.y + half);
  const lower = w.y(thing.y - half);
  const panels = (dy: number) => (
    <>
      <rect x={x - thick / 2} y={top + dy} width={thick} height={upper - top} />
      <rect x={x - thick / 2} y={lower + dy} width={thick} height={bottom - lower - dy} />
    </>
  );
  return (
    <g>
      <g fill="var(--scene-shadow)">{panels(DROP)}</g>
      <g fill="var(--wall)">{panels(0)}</g>
      <Post at={{ x: thing.x, y: thing.y + half }} radius={DOOR.post} />
      <Post at={{ x: thing.x, y: thing.y - half }} radius={DOOR.post} />
    </g>
  );
}

function ThingArt({ thing }: { thing: Thing }) {
  switch (thing.kind) {
    case "wall":
      return <Panel thing={thing} length={WALL_LENGTH} />;
    case "glass":
      return <Panel thing={thing} length={GLASS_LENGTH} glass />;
    case "cushion":
      return <Cushion thing={thing} />;
    case "doorway":
      return <Doorway thing={thing} />;
    case "post":
      return <Post at={thing} radius={POST_RADIUS} wood />;
  }
}

/**
 * The things on the table, each with its name printed on the mat beside it. `clear` lists what a name must not be
 * printed over besides the things themselves: the rover, the grips.
 */
export function ThingsArt({ things, clear = [] }: { things: Thing[]; clear?: Clear[] }) {
  const w = useWorld();
  const names = placeNames(things, w, clear);
  const words = things.map((t) => named(t, w)?.text);
  return (
    <>
      {things.map((t) => (
        <ThingArt key={t.id} thing={t} />
      ))}
      {things.map((t, i) => {
        const at = names[i];
        return at ? (
          <MatLabel key={t.id} at={at}>
            {words[i]}
          </MatLabel>
        ) : null;
      })}
    </>
  );
}

const fan = (origin: Px, points: Px[]): string => `M${origin.x.toFixed(1)} ${origin.y.toFixed(1)}${points.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("")}Z`;

/**
 * What the sensors send out and what comes back. `plain` draws only the shape of the sound cone, with nothing
 * about what it met, for the moment before a prediction is locked in.
 */
export function Beams({ sensor, state, sonar, laser, showRays, plain, quiet }: { sensor: Vec2; state: Probe; sonar: boolean; laser: boolean; showRays: boolean; plain?: boolean; /** Draw the cone faintly and leave the rays out, while a click is on its way. */ quiet?: boolean }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const s = w.p(sensor);
  const end = (ray: ProbeRay, distance: number): Px => w.p({ x: sensor.x + distance * Math.cos(ray.angle), y: sensor.y + distance * Math.sin(ray.angle) });
  const heard = state.sonar.echo ? state.rays.reduce<ProbeRay | null>((best, r) => (r.fate === "returned" && (!best || r.distance < best.distance) ? r : best), null) : null;
  // Every third ray is drawn, and one more for anything only the rays between them meet (a thin chair leg).
  const met = new Set(state.rays.filter((_, i) => i % 3 === 0).map((r) => r.thing));
  const drawn = state.rays.map((r, i) => {
    if (i % 3 === 0) return true;
    if (r.thing < 0 || met.has(r.thing)) return false;
    met.add(r.thing);
    return true;
  });
  const full = state.rays.map((r) => end(r, RANGE_MAX));
  const lit = state.rays.map((r) => w.p(r.point));
  const tip = w.p(state.laser.point ?? { x: sensor.x + RANGE_MAX, y: sensor.y });
  return (
    <g strokeLinecap="round">
      <defs>
        <clipPath id={`table-${id}`}>
          <rect x={w.x(TABLE.minX)} y={w.y(TABLE.maxY)} width={w.s(TABLE.maxX - TABLE.minX)} height={w.s(TABLE.maxY - TABLE.minY)} rx={3} />
        </clipPath>
      </defs>
      <g clipPath={`url(#table-${id})`}>
        {sonar && <path d={fan(s, plain ? full : lit)} fill={SOUND_COLOUR} fillOpacity={plain || quiet ? 0.07 : 0.1} />}
        {sonar && !plain && !quiet && (
          <g stroke={SOUND_COLOUR} fill="none">
            {showRays &&
              state.rays.map((r, i) => {
                const p = w.p(r.point);
                if (r === heard || !drawn[i]) return null;
                if (r.fate === "returned") return <line key={i} x1={s.x} y1={s.y} x2={p.x} y2={p.y} strokeWidth={1.5} strokeOpacity={0.7} />;
                if (r.fate === "bounced") {
                  // The sound that leaves: a short line off the surface, with a head to show which way it went.
                  const away = w.p({ x: r.point.x + 0.3 * Math.cos(r.bounce), y: r.point.y + 0.3 * Math.sin(r.bounce) });
                  const ux = Math.cos(r.bounce);
                  const uy = -Math.sin(r.bounce);
                  const head = `M${(away.x + ux * 6).toFixed(1)} ${(away.y + uy * 6).toFixed(1)}L${(away.x - uy * 3.2).toFixed(1)} ${(away.y + ux * 3.2).toFixed(1)}L${(away.x + uy * 3.2).toFixed(1)} ${(away.y - ux * 3.2).toFixed(1)}Z`;
                  return (
                    <g key={i}>
                      <polyline points={`${s.x},${s.y} ${p.x},${p.y} ${away.x},${away.y}`} strokeWidth={1.5} strokeOpacity={0.3} strokeLinejoin="round" />
                      <path d={head} fill={SOUND_COLOUR} fillOpacity={0.5} stroke="none" />
                    </g>
                  );
                }
                return <line key={i} x1={s.x} y1={s.y} x2={p.x} y2={p.y} strokeWidth={1.5} strokeOpacity={r.fate === "absorbed" ? 0.3 : 0.16} />;
              })}
            {heard && (
              <>
                <line x1={s.x} y1={s.y} x2={w.x(heard.point.x)} y2={w.y(heard.point.y)} strokeWidth={2.5} />
                <circle cx={w.x(heard.point.x)} cy={w.y(heard.point.y)} r={4} fill={SOUND_COLOUR} stroke="var(--mat)" strokeWidth={1.5} />
              </>
            )}
          </g>
        )}
        {laser && !plain && !quiet && (
          <g>
            <line x1={s.x} y1={s.y} x2={tip.x} y2={tip.y} stroke={LASER_COLOUR} strokeWidth={2} strokeOpacity={state.laser.echo ? 1 : 0.4} />
            {state.laser.echo && <circle cx={tip.x} cy={tip.y} r={3.5} fill={LASER_COLOUR} stroke="var(--mat)" strokeWidth={1.5} />}
          </g>
        )}
      </g>
    </g>
  );
}

/** How far a bounced-away wave is followed before it fades out, m. */
const AWAY = 0.5;

/**
 * The click on its way: three wavefronts close together, `travelled` metres into their trip. Each ray of the cone
 * carries its bit of the front out to whatever it meets, then back to the sensor if it was sent straight back, or off
 * to the side if it was not.
 */
export function Wavefront({ sensor, rays, travelled }: { sensor: Vec2; rays: ProbeRay[]; travelled: number }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const fronts = [0, 0.05, 0.1].map((lag, k) => {
    const s = travelled - lag;
    if (s <= 0) return null;
    type Bit = { phase: "out" | "back" | "away"; at: Px; fade: number };
    const bits: (Bit | null)[] = rays.map((r) => {
      const cos = Math.cos(r.angle);
      const sin = Math.sin(r.angle);
      if (s <= r.distance) return { phase: "out", at: w.p({ x: sensor.x + cos * s, y: sensor.y + sin * s }), fade: 1 };
      const after = s - r.distance;
      if (r.fate === "returned") return after < r.distance ? { phase: "back", at: w.p({ x: r.point.x - cos * after, y: r.point.y - sin * after }), fade: 1 } : null;
      if (r.fate === "bounced") return after < AWAY ? { phase: "away", at: w.p({ x: r.point.x + Math.cos(r.bounce) * after, y: r.point.y + Math.sin(r.bounce) * after }), fade: 1 - after / AWAY } : null;
      return null;
    });
    // Join neighbouring rays that are in the same part of their trip into one stroke.
    const strokes: { phase: Bit["phase"]; points: Px[]; fade: number }[] = [];
    for (const bit of bits) {
      const last = strokes[strokes.length - 1];
      if (!bit) {
        if (last && last.points.length > 0) strokes.push({ phase: "out", points: [], fade: 1 });
        continue;
      }
      if (last && last.phase === bit.phase && last.points.length > 0) {
        last.points.push(bit.at);
        last.fade = Math.min(last.fade, bit.fade);
      } else if (last && last.points.length === 0) {
        last.phase = bit.phase;
        last.points.push(bit.at);
        last.fade = bit.fade;
      } else strokes.push({ phase: bit.phase, points: [bit.at], fade: bit.fade });
    }
    const strength = [0.95, 0.5, 0.24][k];
    return strokes.map((stroke, i) =>
      stroke.points.length === 0 ? null : stroke.points.length === 1 ? (
        <circle key={`${k}-${i}`} cx={stroke.points[0].x} cy={stroke.points[0].y} r={1.5} fill={SOUND_COLOUR} fillOpacity={strength * stroke.fade} />
      ) : (
        <polyline
          key={`${k}-${i}`}
          points={stroke.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
          fill="none"
          stroke={SOUND_COLOUR}
          strokeWidth={3}
          strokeOpacity={strength * stroke.fade * (stroke.phase === "away" ? 0.5 : 1)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ),
    );
  });
  return (
    <g>
      <defs>
        <clipPath id={`wave-${id}`}>
          <rect x={w.x(TABLE.minX)} y={w.y(TABLE.maxY)} width={w.s(TABLE.maxX - TABLE.minX)} height={w.s(TABLE.maxY - TABLE.minY)} rx={3} />
        </clipPath>
      </defs>
      <g clipPath={`url(#wave-${id})`}>{fronts}</g>
    </g>
  );
}

/** The longest wait the strip shows, ms: a little more than an echo from the sensor's 2 m limit takes. */
const STRIP_MS = 12;

/**
 * The stopwatch under the picture: time since the click, filling from the left, with a mark where the echo arrived.
 * `ms` is null before a click has been sent; `echoAt` is null while nothing has come back.
 */
export function EchoTimeline({ ms, echoAt, over, held }: { ms: number | null; echoAt: number | null; /** The wait is over: the echo is in, or it never came. */ over: boolean; /** Keep the numbers back: a prediction is waiting. */ held?: boolean }) {
  const shown = ms ?? 0;
  const said = held ? "?" : ms === null ? "Not sent yet" : over && echoAt === null ? `No echo after ${tidy(echoMs(RANGE_MAX))} ms` : `${tidy(shown)} ms`;
  return (
    <div className="border-b-2 border-line px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-xs font-semibold text-ink-3">
        <span>Time since the click</span>
        <span className={cn("tabular text-sm font-bold", over && echoAt === null && !held ? "text-red" : "text-ink")}>{said}</span>
      </div>
      <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-line">
        <div className="absolute inset-0 origin-left rounded-full bg-cyan" style={{ transform: `scaleX(${clamp(shown / STRIP_MS, 0, 1)})` }} />
      </div>
      <div className="relative mt-1.5 h-4 text-[0.6875rem] font-semibold text-ink-3" aria-hidden>
        {[0, 2, 4, 6, 8, 10, 12].map((tick) => (
          <span key={tick} className={cn("tabular absolute top-0", tick === 0 ? "left-0" : tick === STRIP_MS ? "right-0" : "-translate-x-1/2")} style={tick === 0 || tick === STRIP_MS ? undefined : { left: `${(tick / STRIP_MS) * 100}%` }}>
            {tick}
            {tick === STRIP_MS ? " ms" : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
