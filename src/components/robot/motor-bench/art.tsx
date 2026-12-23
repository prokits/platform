"use client";

import { useMemo } from "react";
import { WorldScene, useWorld } from "@/components/stage";
import { BENCH_SPOOL_RADIUS, BENCH_WHEEL_RADIUS } from "@/lib/sim/bench-motor";
import { type World as SimWorld } from "@/lib/sim/world";

/**
 * The bench, drawn in the course's illustration style: a white test board with printed dots a centimetre apart,
 * and on it a small gearmotor like the ones in the rover. Everything is in metres with the motor's shaft at the
 * origin, at true size, so a wheel of 33 mm radius turning at 15 rad/s really moves its rim at 0.495 m/s.
 *
 * One light, from the top of the screen: each solid thing shows a strip of its lower side in a darker shade and
 * casts a short hard shadow straight down. Parts that turn are drawn flat inside a rotating group, so their sides
 * and shadows stay where the light puts them.
 */

const DEG = 180 / Math.PI;
const px = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const darker = (token: string, keep = 70): string => `color-mix(in oklab, var(--${token}) ${keep}%, black)`;

/** Radius of the flywheel that stands in for the package, m. */
export const FLYWHEEL_RADIUS = 0.047;
/** Radius of the spool's flanges, m. The string winds on at BENCH_SPOOL_RADIUS. */
export const FLANGE_RADIUS = 0.026;
/** From the top of the hanger's hook to the underside of its plate, m. */
export const HANGER_LENGTH = 0.052;
/** Where the string leaves the spool, m to the right of the shaft. */
export const STRING_X = BENCH_SPOOL_RADIUS;
/** Length of the servo's horn and radius of the dial printed round it, m. */
export const HORN_LENGTH = 0.05;
export const DIAL_RADIUS = 0.062;

type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

/** The part of the picture the board covers: all of it but a small margin. */
function useBoardBounds(): Bounds {
  const w = useWorld();
  const margin = 9 / w.scale;
  const [x0, x1] = w.view.x;
  const [y0, y1] = w.view.y;
  return { minX: x0 + margin, maxX: x1 - margin, minY: y0 + margin + 5 / w.scale, maxY: y1 - margin };
}

/** The test board everything is mounted on. Its dots are 1 cm apart, bolder every 5 cm: the only scale. */
export function Board() {
  const { minX, maxX, minY, maxY } = useBoardBounds();
  const world = useMemo<SimWorld>(() => ({ bounds: { minX, maxX, minY, maxY }, obstacles: [], start: { x: 0, y: 0, theta: 0 } }), [minX, maxX, minY, maxY]);
  return (
    <g aria-hidden>
      <WorldScene world={world} noBounds grid={0.01} />
    </g>
  );
}

/** A block with some height: its shadow, its near side, and its top face. Pixels. */
function Slab({ x, y, width, height, r, fill, edge, rise, drop }: { x: number; y: number; width: number; height: number; r: number; fill: string; edge: string; rise: number; drop: number }) {
  return (
    <>
      {drop > 0 && <rect x={x} y={y + drop} width={width} height={height} rx={r} fill="var(--scene-shadow)" />}
      <rect x={x} y={y} width={width} height={height} rx={r} fill={edge} />
      <rect x={x} y={y} width={width} height={height - rise} rx={r} fill={fill} />
    </>
  );
}

/** A cable whose core lights up orange with the voltage it carries, as the wires on the wiring board do. */
function Cable({ d, lit, thick }: { d: string; lit: number; thick: number }) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke="var(--scene-shadow)" strokeWidth={thick + 3} transform="translate(0 3)" />
      <path d={d} stroke="var(--wall)" strokeWidth={thick + 3} />
      <path d={d} stroke="var(--mat)" strokeWidth={thick} />
      <path d={d} stroke="var(--orange)" strokeWidth={thick * 0.5} opacity={0.14 + 0.86 * px(lit, 0, 1)} />
    </g>
  );
}

/**
 * The motor and its gearbox, fixed to the board on a plate, with the cable from its driver. The shaft is at the
 * origin and the motor lies to its left. `drive` is how hard it is being driven, 0 to 1: it lights the cable.
 */
export function Gearmotor({ drive }: { drive: number }) {
  const w = useWorld();
  const drop = px(w.s(0.003), 3, 6);
  const rise = px(w.s(0.003), 2.5, 5);
  const y0 = w.y(0);
  const box = { x: w.x(-0.088), y: w.y(0.0118), width: w.s(0.102), height: w.s(0.0236) };
  const can = { x: w.x(-0.122), y: w.y(0.0098), width: w.s(0.038), height: w.s(0.0196) };
  const plate = { x: w.x(-0.098), y: w.y(0.02), width: w.s(0.07), height: w.s(0.04) };
  const board = { x: w.x(-0.122), y: w.y(-0.034), width: w.s(0.036), height: w.s(0.024) };
  const screw = px(w.s(0.0016), 1.75, 3);
  const lead = `M${w.x(-0.121).toFixed(1)} ${y0.toFixed(1)}C${w.x(-0.142).toFixed(1)} ${y0.toFixed(1)} ${w.x(-0.104).toFixed(1)} ${w.y(-0.014).toFixed(1)} ${w.x(-0.104).toFixed(1)} ${(board.y + 3).toFixed(1)}`;
  return (
    <g aria-hidden>
      {/* the plate that holds it to the board: thin, so no side and only a sliver of shadow */}
      <rect x={plate.x} y={plate.y + 2} width={plate.width} height={plate.height} rx={6} fill="var(--scene-shadow)" />
      <rect x={plate.x} y={plate.y} width={plate.width} height={plate.height} rx={6} fill="var(--mat-edge)" />
      {[0.1, 0.9].map((fx) =>
        [0.16, 0.84].map((fy) => <circle key={`${fx}-${fy}`} cx={plate.x + plate.width * fx} cy={plate.y + plate.height * fy} r={screw} fill="var(--wall)" opacity={0.55} />),
      )}
      {/* the driver board the cable comes from, with a light that follows the voltage */}
      <Slab {...board} r={4} fill="var(--wall)" edge="var(--wall-edge)" rise={rise} drop={drop} />
      <circle cx={board.x + board.width * 0.74} cy={board.y + (board.height - rise) * 0.58} r={px(w.s(0.0028), 2.5, 5)} fill="var(--orange)" opacity={0.25 + 0.75 * px(drive, 0, 1)} />
      <rect x={board.x + board.width * 0.14} y={board.y + (board.height - rise) * 0.38} width={board.width * 0.34} height={(board.height - rise) * 0.4} rx={1.5} fill="var(--visor)" />
      <Cable d={lead} lit={drive} thick={px(w.s(0.0042), 5, 8)} />
      {/* the motor: a dark can with a bright band, its end cap toward the cable */}
      <Slab {...can} r={Math.min(7, can.height * 0.3)} fill="var(--wall)" edge="var(--wall-edge)" rise={rise} drop={drop} />
      <rect x={can.x + can.width * 0.2} y={can.y} width={can.width * 0.16} height={can.height - rise} fill="#fff" opacity={0.16} />
      <rect x={can.x + 3} y={can.y + (can.height - rise) * 0.18} width={can.width - 6} height={(can.height - rise) * 0.16} rx={2} fill="#fff" opacity={0.14} />
      {/* the gearbox: the yellow case these motors come in */}
      <Slab {...box} r={Math.min(6, box.height * 0.22)} fill="var(--crate)" edge="var(--crate-edge)" rise={rise} drop={drop} />
      <rect x={box.x + 4} y={box.y + (box.height - rise) * 0.16} width={box.width - 8} height={(box.height - rise) * 0.16} rx={2} fill="var(--crate-tape)" opacity={0.8} />
      {[0.08, 0.3].map((fx) => (
        <circle key={fx} cx={box.x + box.width * fx} cy={box.y + (box.height - rise) * 0.62} r={screw * 1.15} fill="var(--crate-edge)" />
      ))}
    </g>
  );
}

/** The rover's wheel on the shaft, seen face on. `angle` is how far it has turned, rad, counter-clockwise. */
export function Wheel({ angle }: { angle: number }) {
  const w = useWorld();
  const cx = w.x(0);
  const cy = w.y(0);
  const r = w.s(BENCH_WHEEL_RADIUS);
  const lift = px(r * 0.09, 3, 6);
  const drop = px(r * 0.09, 3, 6);
  const rt = r - lift / 2;
  const ty = cy - lift / 2;
  const turn = `rotate(${(-(angle % (2 * Math.PI)) * DEG).toFixed(2)} ${cx.toFixed(1)} ${ty.toFixed(1)})`;
  return (
    <g aria-hidden>
      <circle cx={cx} cy={cy + drop} r={r} fill="var(--scene-shadow)" />
      <circle cx={cx} cy={cy} r={r} fill={darker("tyre", 62)} />
      <circle cx={cx} cy={ty} r={rt} fill="var(--tyre)" />
      <g transform={turn}>
        {/* tread blocks round the tyre, and one white mark so a turn can be counted */}
        {Array.from({ length: 18 }, (_, k) => {
          const a = (k * 2 * Math.PI) / 18;
          const c = Math.cos(a);
          const s = Math.sin(a);
          return <line key={k} x1={cx + c * rt * 0.86} y1={ty + s * rt * 0.86} x2={cx + c * rt * 0.97} y2={ty + s * rt * 0.97} stroke="#fff" strokeOpacity={0.2} strokeWidth={px(rt * 0.045, 1.5, 3)} strokeLinecap="round" />;
        })}
        <circle cx={cx + rt * 0.86} cy={ty} r={px(rt * 0.085, 3, 6)} fill="var(--eye)" />
        <circle cx={cx} cy={ty} r={rt * 0.7} fill="var(--accent)" />
        {[0, 1, 2, 3, 4].map((k) => {
          const a = (k * 2 * Math.PI) / 5 + 0.6;
          return <circle key={k} cx={cx + Math.cos(a) * rt * 0.42} cy={ty + Math.sin(a) * rt * 0.42} r={rt * 0.13} fill="var(--accent-edge)" />;
        })}
        <rect x={cx + rt * 0.2} y={ty - rt * 0.045} width={rt * 0.42} height={rt * 0.09} rx={rt * 0.045} fill="var(--eye)" />
      </g>
      {/* light from above: it stays put while the wheel turns under it */}
      <circle cx={cx} cy={ty - rt * 0.08} r={rt * 0.56} fill="#fff" opacity={0.13} />
      <circle cx={cx} cy={ty} r={rt * 0.17} fill="var(--visor)" />
      <circle cx={cx} cy={ty} r={rt * 0.075} fill="var(--eye)" />
    </g>
  );
}

/**
 * The "Package load": a heavy disc on the shaft behind the wheel, carrying three brass weights. It stands in for
 * the loaded rover's weight, so it is slow to get going. It fades in and out with the switch.
 */
export function Flywheel({ angle, on }: { angle: number; on: boolean }) {
  const w = useWorld();
  const cx = w.x(0);
  const cy = w.y(0);
  const r = w.s(FLYWHEEL_RADIUS);
  const lift = px(r * 0.12, 4, 9);
  const drop = px(r * 0.1, 4, 8);
  const rt = r - lift / 2;
  const ty = cy - lift / 2;
  const turn = `rotate(${(-(angle % (2 * Math.PI)) * DEG).toFixed(2)} ${cx.toFixed(1)} ${ty.toFixed(1)})`;
  return (
    <g
      aria-hidden
      className="transition-[opacity,transform] duration-200 ease-(--ease-out) motion-reduce:transition-none"
      style={{ opacity: on ? 1 : 0, transform: on ? "scale(1)" : "scale(0.96)", transformOrigin: `${cx}px ${cy}px` }}
    >
      <circle cx={cx} cy={cy + drop} r={r} fill="var(--scene-shadow)" />
      <circle cx={cx} cy={cy} r={r} fill="var(--wall-edge)" />
      <circle cx={cx} cy={ty} r={rt} fill="var(--wall)" />
      <circle cx={cx} cy={ty - rt * 0.06} r={rt * 0.9} fill="#fff" opacity={0.07} />
      <g transform={turn}>
        {[0, 1, 2, 3, 4, 5].map((k) => {
          const a = (k * Math.PI) / 3 + 0.35;
          const x = cx + Math.cos(a) * rt * 0.855;
          const y = ty + Math.sin(a) * rt * 0.855;
          return k % 2 === 0 ? (
            <g key={k}>
              <circle cx={x} cy={y} r={rt * 0.115} fill="var(--crate)" />
              <circle cx={x} cy={y} r={rt * 0.045} fill="var(--crate-edge)" />
            </g>
          ) : (
            <circle key={k} cx={x} cy={y} r={rt * 0.05} fill="var(--wall-edge)" />
          );
        })}
      </g>
    </g>
  );
}

/**
 * The command, drawn as an orange arrow curving round the wheel the way it is asked to turn. Its length is the
 * command, 0 to 1, so it can be compared at a glance with how fast the blue wheel is really going.
 */
export function CommandArc({ fraction }: { fraction: number }) {
  const w = useWorld();
  if (fraction < 0.005) return null;
  const cx = w.x(0);
  const cy = w.y(0);
  const r = w.s(0.0555);
  const from = -1.2;
  const to = from + 0.45 + 3.2 * Math.min(1, fraction);
  const head = px(w.s(0.007), 9, 13);
  const stop = to - head / r;
  const at = (a: number): string => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy - Math.sin(a) * r).toFixed(1)}`;
  const arc = `M${at(from)}A${r.toFixed(1)} ${r.toFixed(1)} 0 ${stop - from > Math.PI ? 1 : 0} 0 ${at(stop)}`;
  const tipX = cx + Math.cos(to) * r;
  const tipY = cy - Math.sin(to) * r;
  const baseX = cx + Math.cos(stop) * r;
  const baseY = cy - Math.sin(stop) * r;
  const nx = Math.cos(stop) * head * 0.55;
  const ny = -Math.sin(stop) * head * 0.55;
  const tip = `M${tipX.toFixed(1)} ${tipY.toFixed(1)}L${(baseX + nx).toFixed(1)} ${(baseY + ny).toFixed(1)}L${(baseX - nx).toFixed(1)} ${(baseY - ny).toFixed(1)}Z`;
  const width = px(w.s(0.0028), 3.5, 5);
  return (
    <g aria-hidden strokeLinecap="round" strokeLinejoin="round">
      <path d={arc} fill="none" stroke="var(--mat)" strokeWidth={width + 4} />
      <path d={tip} fill="var(--mat)" stroke="var(--mat)" strokeWidth={5} />
      <path d={arc} fill="none" stroke="var(--orange)" strokeWidth={width} />
      <path d={tip} fill="var(--orange)" stroke="var(--orange)" strokeWidth={1.5} />
    </g>
  );
}

/** The spool the string winds onto, seen face on: its front flange, with slots that show it turning. */
export function Spool({ angle }: { angle: number }) {
  const w = useWorld();
  const cx = w.x(0);
  const cy = w.y(0);
  const r = w.s(FLANGE_RADIUS);
  const lift = px(r * 0.11, 3, 6);
  const drop = px(r * 0.12, 3, 6);
  const rt = r - lift / 2;
  const ty = cy - lift / 2;
  const turn = `rotate(${(-(angle % (2 * Math.PI)) * DEG).toFixed(2)} ${cx.toFixed(1)} ${ty.toFixed(1)})`;
  return (
    <g aria-hidden>
      <circle cx={cx} cy={cy + drop} r={r} fill="var(--scene-shadow)" />
      <circle cx={cx} cy={cy} r={r} fill="var(--accent-edge)" />
      <circle cx={cx} cy={ty} r={rt} fill="var(--accent)" />
      <g transform={turn}>
        {[0, 1, 2, 3].map((k) => {
          const a = (k * Math.PI) / 2 + 0.5;
          return <circle key={k} cx={cx + Math.cos(a) * rt * 0.56} cy={ty + Math.sin(a) * rt * 0.56} r={rt * 0.17} fill="var(--accent-edge)" />;
        })}
        <circle cx={cx + rt * 0.8} cy={ty} r={px(rt * 0.1, 2.5, 5)} fill="var(--eye)" />
      </g>
      <circle cx={cx} cy={ty - rt * 0.1} r={rt * 0.74} fill="#fff" opacity={0.13} />
      <circle cx={cx} cy={ty} r={rt * 0.2} fill="var(--visor)" />
      <circle cx={cx} cy={ty} r={rt * 0.09} fill="var(--eye)" />
    </g>
  );
}

/**
 * The string from the spool, the hanger on its end and the brass weights on the hanger: one disc for each 100 g
 * and a thinner one for what is left over. `top` is the height of the hanger's hook, m (the shaft is at zero).
 * Drawn before the spool, so the flange covers where the string winds on.
 */
export function Hanger({ top, grams }: { top: number; grams: number }) {
  const w = useWorld();
  const x = w.x(STRING_X);
  const hook = w.y(top);
  const foot = w.y(top - HANGER_LENGTH);
  const cord = px(w.s(0.0013), 2, 3);
  const plateW = w.s(0.05);
  const plateH = px(w.s(0.004), 3, 6);
  const discW = w.s(0.043);
  const discH = w.s(0.0066);
  const drop = px(w.s(0.005), 4, 8);
  // Each disc is 100 g; the top one is thinner by what it lacks, but never too thin to see.
  const discs: number[] = [];
  for (let left = grams; left > 0.5; left -= 100) discs.push(Math.max(2.5, Math.min(1, left / 100) * discH));
  const stackH = discs.reduce((sum, h) => sum + h, 0);
  const shadowTop = foot - plateH - stackH;
  return (
    <g aria-hidden>
      <line x1={x} y1={w.y(0)} x2={x} y2={hook} stroke="var(--wall)" strokeWidth={cord} />
      {/* what hangs in front of the board throws one shadow on it */}
      <rect x={x - plateW / 2} y={shadowTop + drop} width={plateW} height={foot - shadowTop} rx={3} fill="var(--scene-shadow)" />
      <circle cx={x} cy={hook + cord * 1.6} r={cord * 1.6} fill="none" stroke="var(--wall)" strokeWidth={cord} />
      <line x1={x} y1={hook + cord * 3.2} x2={x} y2={foot - plateH} stroke="var(--wall)" strokeWidth={cord * 1.5} />
      {discs.map((h, k) => {
        const below = discs.slice(0, k).reduce((sum, d) => sum + d, 0);
        const y = foot - plateH - below - h;
        const side = Math.min(h * 0.38, px(discH * 0.3, 1.5, 3.5));
        const gap = h > 4 ? 0.5 : 0;
        return (
          <g key={k}>
            <rect x={x - discW / 2} y={y + gap} width={discW} height={h - gap} rx={Math.min(2.5, h / 2)} fill="var(--crate-edge)" />
            <rect x={x - discW / 2} y={y + gap} width={discW} height={h - gap - side} rx={Math.min(2.5, h / 2)} fill="var(--crate)" />
          </g>
        );
      })}
      <rect x={x - plateW / 2} y={foot - plateH} width={plateW} height={plateH} rx={Math.min(2.5, plateH / 2)} fill="var(--wall-edge)" />
      <rect x={x - plateW / 2} y={foot - plateH} width={plateW} height={plateH * 0.62} rx={Math.min(2.5, plateH / 2)} fill="var(--wall)" />
      <text
        x={x - plateW / 2 - 9}
        y={foot - plateH - Math.max(stackH, discH * 1.4) / 2}
        textAnchor="end"
        dominantBaseline="middle"
        fill="var(--ink-2)"
        stroke="var(--mat)"
        strokeWidth={4}
        strokeLinejoin="round"
        paintOrder="stroke"
        className="tabular pointer-events-none text-xs font-bold"
      >
        {Math.round(grams)} g
      </text>
    </g>
  );
}

/** The shelf the mass rests on between lifts. `top` is its upper surface, m. */
export function Shelf({ top, from, to }: { top: number; from: number; to: number }) {
  const w = useWorld();
  const height = px(w.s(0.008), 6, 10);
  return (
    <g aria-hidden>
      <Slab x={w.x(from)} y={w.y(top)} width={w.s(to - from)} height={height} r={3} fill="var(--wall)" edge="var(--wall-edge)" rise={height * 0.4} drop={px(w.s(0.003), 3, 5)} />
    </g>
  );
}

/** The scale printed on the board round the servo: 0° on the right, 90° straight up, 180° on the left. */
export function Dial() {
  const w = useWorld();
  const c = w.p({ x: 0, y: 0 });
  const r = w.s(DIAL_RADIUS);
  const at = (degrees: number, radius: number) => ({ x: c.x + Math.cos(degrees / DEG) * radius, y: c.y - Math.sin(degrees / DEG) * radius });
  const minor = px(w.s(0.004), 5, 9);
  const major = px(w.s(0.0065), 8, 14);
  return (
    <g aria-hidden>
      <path d={`M${c.x + r} ${c.y}A${r} ${r} 0 0 0 ${c.x - r} ${c.y}`} fill="none" stroke="var(--mat-dot)" strokeWidth={px(w.s(0.0035), 5, 9)} strokeLinecap="round" />
      {Array.from({ length: 19 }, (_, k) => {
        const degrees = k * 10;
        const big = degrees % 30 === 0;
        const a = at(degrees, r + 1);
        const b = at(degrees, r + (big ? major : minor));
        const t = at(degrees, r + major + 12);
        return (
          <g key={k}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={big ? "var(--ink-3)" : "var(--ink-4)"} strokeWidth={big ? 2.25 : 1.75} strokeLinecap="round" />
            {big && (
              <text x={t.x} y={t.y} textAnchor="middle" dominantBaseline="middle" fill="var(--ink-3)" stroke="var(--mat)" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" className="tabular pointer-events-none text-2xs font-semibold">
                {degrees}°
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** The servo's case, fixed to the board by its two ears, with the round boss the horn turns on at the origin. */
export function ServoCase() {
  const w = useWorld();
  const drop = px(w.s(0.003), 3, 7);
  const rise = px(w.s(0.003), 3, 7);
  const ears = { x: w.x(-0.027), y: w.y(-0.016), width: w.s(0.054), height: w.s(0.011) };
  const body = { x: w.x(-0.0165), y: w.y(0.014), width: w.s(0.033), height: w.s(0.058) };
  const top = body.height - rise;
  const boss = w.s(0.0115);
  return (
    <g aria-hidden>
      <Slab {...ears} r={4} fill="var(--mat-edge)" edge="var(--mat-edge)" rise={0} drop={2} />
      {[0.09, 0.91].map((fx) => (
        <circle key={fx} cx={ears.x + ears.width * fx} cy={ears.y + ears.height / 2} r={px(w.s(0.0017), 2, 4)} fill="var(--wall)" opacity={0.55} />
      ))}
      <Slab {...body} r={Math.min(9, body.width * 0.2)} fill="var(--wall)" edge="var(--wall-edge)" rise={rise} drop={drop} />
      <rect x={body.x + body.width * 0.16} y={body.y + top * 0.56} width={body.width * 0.68} height={top * 0.3} rx={3} fill="var(--mat)" opacity={0.92} />
      <path
        d={`M${body.x + body.width * 0.27} ${body.y + top * 0.66}h${body.width * 0.46}M${body.x + body.width * 0.27} ${body.y + top * 0.76}h${body.width * 0.28}`}
        stroke="var(--wall)"
        strokeOpacity={0.5}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <circle cx={w.x(0)} cy={w.y(0) + rise * 0.6} r={boss} fill="var(--wall-edge)" />
      <circle cx={w.x(0)} cy={w.y(0)} r={boss} fill={darker("wall", 82)} />
    </g>
  );
}

/** Where the servo has been told to hold the horn: a dashed orange line from the middle, and a pointer on the scale. */
export function SetpointMark({ degrees }: { degrees: number }) {
  const w = useWorld();
  const c = w.p({ x: 0, y: 0 });
  const a = degrees / DEG;
  const ux = Math.cos(a);
  const uy = -Math.sin(a);
  const inner = w.s(0.016);
  const outer = w.s(DIAL_RADIUS) - 5;
  const tip = w.s(DIAL_RADIUS) - 3;
  const size = px(w.s(0.006), 8, 12);
  const bx = c.x + ux * (tip - size);
  const by = c.y + uy * (tip - size);
  return (
    <g aria-hidden>
      <line x1={c.x + ux * inner} y1={c.y + uy * inner} x2={c.x + ux * (outer - size)} y2={c.y + uy * (outer - size)} stroke="var(--orange)" strokeWidth={2.5} strokeDasharray="5 6" strokeLinecap="round" />
      <path
        d={`M${c.x + ux * tip} ${c.y + uy * tip}L${bx - uy * size * 0.55} ${by + ux * size * 0.55}L${bx + uy * size * 0.55} ${by - ux * size * 0.55}Z`}
        fill="var(--orange)"
        stroke="var(--orange)"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </g>
  );
}

/** A short blue mark on the scale at the furthest the horn swung past the setpoint after it was let go. */
export function SwingMark({ degrees }: { degrees: number }) {
  const w = useWorld();
  const c = w.p({ x: 0, y: 0 });
  const ux = Math.cos(degrees / DEG);
  const uy = -Math.sin(degrees / DEG);
  const from = w.s(DIAL_RADIUS) - px(w.s(0.006), 8, 12) - 2;
  const to = w.s(DIAL_RADIUS) + 1;
  return <line aria-hidden x1={c.x + ux * from} y1={c.y + uy * from} x2={c.x + ux * to} y2={c.y + uy * to} stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" opacity={0.55} />;
}

/** The shadow the horn throws on the board. The horn itself is the course's arm link, drawn by ArmGlyph. */
export function HornShadow({ degrees, thickness }: { degrees: number; thickness: number }) {
  const w = useWorld();
  const c = w.p({ x: 0, y: 0 });
  const length = w.s(HORN_LENGTH);
  const offset = Math.max(2, thickness * 0.2) + px(thickness * 0.22, 3, 6);
  return (
    <line
      aria-hidden
      x1={c.x}
      y1={c.y + offset}
      x2={c.x + Math.cos(degrees / DEG) * length}
      y2={c.y - Math.sin(degrees / DEG) * length + offset}
      stroke="var(--scene-shadow)"
      strokeWidth={thickness}
      strokeLinecap="round"
    />
  );
}
