"use client";

import { World, useWorld } from "@/components/stage";
import { type Course, trackPoint } from "./gear-race-model";

/**
 * The course seen from the side: flat ground, then a ramp up to a deck with the delivery pad on it. Light comes
 * from the top of the screen, so every solid thing has a lighter strip along its top.
 *
 * Distances along the course are true. The rover is drawn larger than life, or it would be a speck on a phone:
 * what places it is the point where its driven wheels touch the ground.
 */

const VIEW = { x: [-0.3, 3.7] as [number, number], y: [-0.24, 1.08] as [number, number] };
/** Where the delivery pad ends and its flag stands, m across the picture. Clear of the parked rover on every course. */
const PAD_END = 3.6;
/** How far onto the pad the rover rolls once the clock has stopped, m. */
export const ROLL_ON = 0.18;
const DEG = 180 / Math.PI;
const px = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

function Ground({ course, arrived }: { course: Course; arrived: boolean }) {
  const w = useWorld();
  const y0 = w.y(0);
  const strip = px(w.s(0.04), 4, 6);
  const right = w.width + 12;
  const top = trackPoint(course, course.flat + course.ramp);
  const padX = w.x(top.x);
  const padY = w.y(top.y);
  const padW = w.x(PAD_END) - padX;
  const poleX = w.x(PAD_END) + 4;
  const pole = px(w.s(0.3), 26, 44);
  const note = px(w.s(0.13), 10.5, 12.5);
  const ticks = Array.from({ length: Math.round(course.flat / 0.5) + 1 }, (_, k) => k * 0.5);
  // The ramp's label is printed on the block under the deck, where there is room for it.
  const blockX = (padX + w.width) / 2;
  const blockY = (padY + strip + y0) / 2;
  return (
    <g aria-hidden>
      {course.ramp > 0 && (
        <>
          <path d={`M${w.x(course.flat)} ${y0}L${padX} ${padY}H${right}V${y0}Z`} fill="var(--wall)" />
          <path d={`M${w.x(course.flat)} ${y0}L${padX} ${padY}H${right}`} transform={`translate(0 ${strip / 2})`} fill="none" stroke="color-mix(in oklab, var(--wall) 74%, white)" strokeWidth={strip} strokeLinejoin="round" />
          <text textAnchor="middle" fill="var(--mat)" fontSize={note} className="tabular pointer-events-none font-bold">
            <tspan x={blockX} y={blockY - note * 0.2}>
              {course.angle}° ramp
            </tspan>
            <tspan x={blockX} y={blockY + note}>
              {course.ramp.toFixed(1)} m long
            </tspan>
          </text>
        </>
      )}
      {/* the floor: the white mat, seen from its edge */}
      <rect x={-12} y={y0} width={right + 12} height={w.height - y0 + 12} fill="var(--mat-edge)" />
      <rect x={-12} y={y0} width={course.ramp > 0 ? w.x(course.flat) + 12 + strip : right + 12} height={strip} fill="var(--mat)" />
      {ticks.map((at) => (
        <circle key={at} cx={w.x(at)} cy={y0 + strip + 6} r={at === 0 || at === course.flat ? 2.5 : 1.6} fill="var(--mat)" />
      ))}
      <text x={w.x(course.flat / 2)} y={y0 + strip + 6 + note * 1.25} textAnchor="middle" fill="var(--ink-3)" fontSize={note} className="tabular pointer-events-none font-bold">
        {course.flat.toFixed(1)} m
      </text>
      {/* the delivery pad and its flag */}
      <rect x={padX} y={padY} width={padW} height={strip} fill={arrived ? "var(--green)" : "var(--pad)"} />
      <rect x={poleX - 1.5} y={padY - pole} width={3} height={pole} rx={1.5} fill="var(--wall)" />
      <path d={`M${poleX + 1.5} ${padY - pole}l${pole * 0.52} ${pole * 0.19}l${-pole * 0.52} ${pole * 0.19}Z`} fill={arrived ? "var(--green)" : "var(--orange)"} />
    </g>
  );
}

/** The rover from the side: the same round body, visor and package, on one of its two driven wheels. */
function Rover({ course, distance }: { course: Course; distance: number }) {
  const w = useWorld();
  const R = px(w.s(0.4), 54, 84) / 5.4;
  const reach = (2 * R) / w.scale;
  const at = (d: number) => {
    const p = trackPoint(course, d);
    return { x: w.x(p.x), y: w.y(p.y) };
  };
  // The body rests on the ground a little ahead of and behind the wheel, so its tilt is the line between the two.
  const rear = at(distance - reach);
  const front = at(distance + reach);
  const wheel = at(distance);
  const tilt = Math.atan2(rear.y - front.y, front.x - rear.x);
  const nx = -Math.sin(tilt);
  const ny = -Math.cos(tilt);
  // How far the wheel's patch of ground stands above that line: above it on a crest, below it in a hollow.
  const above = (wheel.x - (rear.x + front.x) / 2) * nx + (wheel.y - (rear.y + front.y) / 2) * ny;
  const hang = Math.min(0, above);
  const roll = ((distance * w.scale) / R) * DEG;
  const edge = 0.32 * R;
  const shade = Math.max(2.5, 0.22 * R);
  return (
    <g aria-hidden>
      {/* its shadow lies on the ground, whatever the body is doing */}
      <path d={`M${rear.x.toFixed(1)} ${rear.y.toFixed(1)}L${wheel.x.toFixed(1)} ${wheel.y.toFixed(1)}L${front.x.toFixed(1)} ${front.y.toFixed(1)}`} transform={`translate(0 ${shade / 2})`} fill="none" stroke="var(--scene-shadow)" strokeWidth={shade} strokeLinejoin="round" />
      <g transform={`translate(${(wheel.x - nx * hang).toFixed(2)} ${(wheel.y - ny * hang).toFixed(2)}) rotate(${(-tilt * DEG).toFixed(2)})`}>
        {/* the package, strapped on behind the visor */}
        <rect x={-2.2 * R} y={-4.15 * R} width={2 * R} height={1.6 * R} rx={0.18 * R} fill="var(--crate-edge)" />
        <rect x={-2.2 * R} y={-4.15 * R} width={2 * R} height={1.36 * R} rx={0.18 * R} fill="var(--crate)" />
        <rect x={-1.4 * R} y={-4.15 * R} width={0.4 * R} height={1.36 * R} fill="var(--crate-tape)" />
        {/* the body: a low round puck, so from the side a slab with round ends. The package throws a shadow on it. */}
        <rect x={-2.7 * R} y={-2.6 * R} width={5.4 * R} height={2.25 * R} rx={0.85 * R} fill="var(--accent-edge)" />
        <rect x={-2.7 * R} y={-2.6 * R} width={5.4 * R} height={2.25 * R - edge} rx={0.85 * R} fill="var(--accent)" />
        <rect x={-2.2 * R} y={-2.6 * R} width={2 * R} height={0.16 * R} fill="var(--scene-shadow)" />
        <rect x={-2.05 * R} y={-2.3 * R} width={2.9 * R} height={0.22 * R} rx={0.11 * R} fill="white" opacity={0.2} />
        <rect x={1.05 * R} y={-2.38 * R} width={1.48 * R} height={1.12 * R} rx={0.5 * R} fill="var(--visor)" />
        <circle cx={1.96 * R} cy={-1.82 * R} r={0.33 * R} fill="var(--eye)" stroke="var(--cyan)" strokeWidth={Math.max(1, 0.12 * R)} />
        {/* the driven wheel, which keeps to the ground when the body bridges the foot of the ramp */}
        <g transform={`translate(0 ${(-R - hang).toFixed(2)})`}>
          <circle r={R} fill="var(--tyre)" />
          <circle cy={-0.08 * R} r={0.86 * R} fill="white" opacity={0.08} />
          <g transform={`rotate(${roll.toFixed(1)})`}>
            <circle r={0.52 * R} fill="var(--accent)" />
            <rect x={0.08 * R} y={-0.1 * R} width={0.72 * R} height={0.2 * R} rx={0.1 * R} fill="var(--eye)" />
          </g>
          <circle r={0.16 * R} fill="var(--visor)" />
        </g>
      </g>
    </g>
  );
}

export type CourseViewProps = {
  course: Course;
  /** How far along the course the rover's driven wheels are, m. */
  distance: number;
  /** The rover is on the pad. */
  arrived: boolean;
  /** What the picture shows, for people who cannot see it. */
  label: string;
};

export function CourseView({ course, distance, arrived, label }: CourseViewProps) {
  return (
    <World view={VIEW} grid={false} scaleBar={false} label={label}>
      <Ground course={course} arrived={arrived} />
      <Rover course={course} distance={distance} />
    </World>
  );
}
