"use client";

import { useId } from "react";
import { useWorld } from "@/components/stage";
import { RULER, WHEEL_RADIUS } from "./encoder-model";

/**
 * The two pictures of the encoder wheel, drawn in the course's illustration style: solid shapes, one light from
 * the top of the screen, and cyan for the light the sensor reads.
 *
 * `Track` and `Wheel` are the side view: a wheel on a floor with a wooden ruler along its front edge.
 * `LightGate` is the close-up, looking down on the rim of the slotted disc where it passes between the lamp and
 * the light sensor.
 */

const px = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const ICE = "color-mix(in oklab, var(--cyan) 48%, var(--mat))";

/** The floor seen from its edge, and the ruler lying against it. The wheel stands on y = 0. */
export function Track({ ice }: { ice: boolean }) {
  const w = useWorld();
  const y0 = w.y(0);
  const surface = px(w.s(0.004), 4, 7);
  const left = w.x(-0.034);
  const right = w.x(RULER + 0.012);
  const top = y0 + surface;
  const tall = px(w.s(0.017), 22, 30);
  const side = 4;
  const type = px(w.s(0.0068), 10, 12.5);
  const marks = Array.from({ length: Math.round(RULER * 100) + 1 }, (_, cm) => cm);
  return (
    <g aria-hidden>
      <rect x={-12} y={y0} width={w.width + 24} height={w.height - y0 + 12} fill="var(--mat-edge)" />
      <rect x={-12} y={y0} width={w.width + 24} height={surface} fill={ice ? ICE : "var(--mat)"} />
      {ice &&
        [0.02, 0.085, 0.14, 0.215].map((at) => (
          <rect key={at} x={w.x(at)} y={y0 + surface * 0.3} width={px(w.s(0.014), 10, 22)} height={Math.max(1.5, surface * 0.28)} rx={1} fill="var(--eye)" />
        ))}
      {/* the ruler: wood, with its near side and its shadow below it */}
      <rect x={left} y={top + side + 3} width={right - left} height={tall} rx={3} fill="var(--scene-shadow)" />
      <rect x={left} y={top + side} width={right - left} height={tall} rx={3} fill="var(--crate-edge)" />
      <rect x={left} y={top} width={right - left} height={tall} rx={3} fill="var(--crate)" />
      {marks.map((cm) => {
        const x = w.x(cm / 100);
        const long = cm % 5 === 0;
        return <rect key={cm} x={x - (long ? 1 : 0.75)} y={top} width={long ? 2 : 1.5} height={long ? tall * 0.36 : tall * 0.2} fill="var(--visor)" opacity={long ? 0.9 : 0.6} />;
      })}
      <g fill="var(--visor)" fontSize={type} textAnchor="middle" className="tabular pointer-events-none font-bold">
        {marks
          .filter((cm) => cm % 5 === 0)
          .map((cm) => (
            <text key={cm} x={w.x(cm / 100)} y={top + tall * 0.36 + type}>
              {cm}
            </text>
          ))}
        <text x={w.x(-0.019)} y={top + tall * 0.36 + type}>
          cm
        </text>
      </g>
    </g>
  );
}

/**
 * The wheel from the side, with its axle at `x` metres along the ruler. `turned` is in degrees, clockwise.
 * The disc turns with the wheel. The light gate is fixed to the rover, so it stays at the top.
 */
export function Wheel({ x, turned }: { x: number; turned: number }) {
  const w = useWorld();
  const cx = w.x(x);
  const y0 = w.y(0);
  const R = w.s(WHEEL_RADIUS);
  const cy = y0 - R;
  const hub = 0.7 * R;
  const ring = 0.5 * R;
  const mark = px(R * 0.12, 4, 7);
  return (
    <g aria-hidden>
      <rect x={cx - R * 0.55} y={y0} width={R * 1.1} height={Math.max(2, R * 0.05)} rx={1.5} fill="var(--scene-shadow)" />
      {/* where the wheel touches the floor, pointing at the ruler */}
      <path d={`M${cx - mark} ${y0 + 1}h${2 * mark}l${-mark} ${mark * 1.25}Z`} fill="var(--accent)" />
      <circle cx={cx} cy={cy} r={R} fill="var(--tyre)" />
      <g transform={`translate(${cx} ${cy}) rotate(${turned.toFixed(2)})`}>
        {Array.from({ length: 20 }, (_, k) => {
          const a = (k * 2 * Math.PI) / 20;
          return <line key={k} x1={Math.cos(a) * R * 0.8} y1={Math.sin(a) * R * 0.8} x2={Math.cos(a) * R * 0.95} y2={Math.sin(a) * R * 0.95} stroke="white" strokeOpacity={0.2} strokeWidth={px(R * 0.05, 1.5, 3)} strokeLinecap="round" />;
        })}
        {/* one pale mark on the tyre: it starts on the floor and comes back to it once a turn */}
        <circle cx={0} cy={R * 0.875} r={px(R * 0.075, 2.5, 4.5)} fill="var(--eye)" />
        <circle r={hub} fill="var(--accent-edge)" />
        <circle r={hub * 0.93} fill="var(--accent)" />
        {/* the slotted disc: its 360 slots are too fine to see at this size */}
        <circle r={ring} fill="none" stroke="var(--wall)" strokeWidth={R * 0.17} />
      </g>
      {/* the light gate on its bracket */}
      <rect x={cx - R * 0.055} y={cy - ring} width={R * 0.11} height={ring} rx={R * 0.05} fill="var(--visor)" />
      <rect x={cx - R * 0.14} y={cy - ring - R * 0.19} width={R * 0.28} height={R * 0.38} rx={R * 0.07} fill="var(--visor)" />
      <circle cx={cx} cy={cy - ring} r={px(R * 0.07, 2, 4)} fill="var(--cyan)" />
    </g>
  );
}

/**
 * The light gate close up, looking down on the rim of the disc. The slots pass from left to right as the wheel
 * rolls to the right. `turned` is in slots. With `blurred` they pass too fast to tell apart.
 */
export function LightGate({ turned, lit, blurred }: { turned: number; lit: boolean; blurred: boolean }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const cx = w.width / 2;
  const inset = 8;
  const top = inset;
  const bottom = w.height - inset - 4;
  const pitch = px(w.width / 26, 15, 22);
  const tooth = px((bottom - top) * 0.22, 17, 24);
  const mid = (top + bottom) / 2;
  const bandTop = mid - tooth / 2;
  const side = 3;
  const block = px(pitch * 2.6, 40, 56);
  const lampH = bandTop - top - 13;
  const sensorTop = bandTop + tooth + side + 10;
  const sensorH = bottom - sensorTop - side;
  const beam = pitch * 0.26;
  // A tooth is centred on the beam at every whole number of slots, and a slot half way between.
  const phase = ((turned % 1) + 1) % 1;
  const count = Math.ceil(w.width / pitch / 2) + 1;
  const slots = Array.from({ length: 2 * count + 1 }, (_, i) => cx + (phase + 0.5 + i - count) * pitch);
  const rail = 3;
  const through = blurred || lit;
  const type = 11.5;
  return (
    <g aria-hidden>
      {/* the board the close-up is drawn on */}
      <rect x={inset} y={inset + 4} width={w.width - 2 * inset} height={w.height - 2 * inset - 4} rx={12} fill="var(--mat-edge)" />
      <rect x={inset} y={inset} width={w.width - 2 * inset} height={w.height - 2 * inset - 4} rx={12} fill="var(--mat)" />
      <clipPath id={id}>
        <rect x={inset} y={inset} width={w.width - 2 * inset} height={w.height - 2 * inset - 4} rx={12} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        {/* the lamp, above the disc in this picture */}
        <rect x={cx - block / 2} y={top} width={block} height={lampH + side} rx={5} fill="var(--accent-edge)" />
        <rect x={cx - block / 2} y={top} width={block} height={lampH} rx={5} fill="var(--accent)" />
        <circle cx={cx} cy={top + lampH - 5} r={4.5} fill="var(--eye)" />
        {/* the sensor, below it */}
        <rect x={cx - block / 2} y={sensorTop} width={block} height={sensorH + side} rx={5} fill="var(--accent-edge)" />
        <rect x={cx - block / 2} y={sensorTop} width={block} height={sensorH} rx={5} fill="var(--accent)" />
        <rect x={cx - block * 0.3} y={sensorTop + 4} width={block * 0.6} height={Math.max(5, sensorH * 0.4)} rx={2.5} fill="var(--visor)" />
        {through && <rect x={cx - block * 0.3} y={sensorTop + 4} width={block * 0.6} height={Math.max(5, sensorH * 0.4)} rx={2.5} fill="var(--eye)" opacity={blurred ? 0.55 : 1} />}
        {/* the beam: it ends on a tooth, or goes on through a slot to the sensor */}
        <rect x={cx - beam / 2} y={top + lampH - 5} width={beam} height={(through ? sensorTop + 5 : bandTop + rail) - (top + lampH - 5)} fill="var(--cyan)" opacity={blurred ? 0.5 : 1} />
        {/* the rim of the disc: one strip, with its slots cut through it */}
        <rect x={0} y={bandTop + side + 3} width={w.width} height={tooth} fill="var(--scene-shadow)" />
        <rect x={0} y={bandTop + side} width={w.width} height={tooth} fill="var(--wall-edge)" />
        <rect x={0} y={bandTop} width={w.width} height={tooth} fill="var(--wall)" />
        {blurred ? (
          <rect x={0} y={bandTop + rail} width={w.width} height={tooth - 2 * rail} fill="var(--mat)" opacity={0.5} />
        ) : (
          slots.map((x, i) => <rect key={i} x={x - pitch / 4} y={bandTop + rail} width={pitch / 2} height={tooth - 2 * rail} rx={1.5} fill={lit && Math.abs(x - cx) < pitch / 4 ? "var(--cyan)" : "var(--mat)"} />)
        )}
        {blurred && <rect x={cx - beam / 2} y={bandTop + rail} width={beam} height={tooth - 2 * rail} fill="var(--cyan)" opacity={0.5} />}
      </g>
      <g fontSize={type} fill="var(--ink-2)" className="pointer-events-none font-bold">
        <text x={cx + block / 2 + 8} y={top + lampH / 2 + type * 0.36}>
          Lamp
        </text>
        <text x={cx + block / 2 + 8} y={sensorTop + sensorH / 2 + type * 0.36}>
          Light sensor
        </text>
      </g>
    </g>
  );
}
