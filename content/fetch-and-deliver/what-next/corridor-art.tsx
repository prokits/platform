"use client";

import { memo, useMemo } from "react";
import { RoverGlyph, useWorld } from "@/components/stage";
import { DEFAULT_ROVER, createRng } from "@/lib/sim";
import { type Look, Person } from "./person";
import type { Drive, Try } from "./stop-model";
import { Block, Parcel, Plant, WOOD, mixed } from "./things";

/** What the picture shows, m, counted from the rover's front: the view goes along with it. */
export const VIEW = { x: [-0.42, 1.4] as [number, number], y: [-0.47, 0.67] as [number, number] };
export const ASPECT = 1.82 / 1.14;

/** The corridor's floor, its wall, and how wide a doorway is, m. */
const SIDE = 0.4;
const WALL = 0.07;
const DOOR = 0.56;
/** Where somebody who has stepped out ends up, across the corridor, m, and how long the step takes, s. */
const LANE = 0.03;
const STEP = 0.45;

const FLOOR = mixed("crate", 34);
const SEAM = mixed("crate", 62);
const RUNNER = mixed("cyan", 26);
const RUNNER_EDGE = mixed("cyan", 48);
const ROOMS = [mixed("violet", 24), mixed("green", 26), mixed("pink", 22), mixed("yellow", 36), mixed("blue", 24)];

const LOOKS: readonly Look[] = [
  { skin: 0, hair: 1, wears: "orange", long: true },
  { skin: 3, hair: 0, wears: "yellow" },
  { skin: 2, hair: 2, wears: "green" },
  { skin: 1, hair: 0, wears: "pink", long: true },
  { skin: 0, hair: 3, wears: "violet" },
  { skin: 3, hair: 0, wears: "cyan", long: true },
];

type Room = { door: number; from: number; to: number; colour: string; /** Which furniture stands in it. */ kind: number };

/** The rooms along the corridor, built out both ways from the door that will open. Their widths vary, so that a door going by gives nothing away. */
function roomsAround(door: number, seed: number): Room[] {
  const rng = createRng(seed + 17);
  const doors = [door];
  while (doors[0] > -1.2) doors.unshift(doors[0] - rng.range(0.86, 1.3));
  while (doors[doors.length - 1] < door + 1.6) doors.push(doors[doors.length - 1] + rng.range(0.86, 1.3));
  const shift = Math.floor(rng.range(0, ROOMS.length));
  return doors.map((x, i) => {
    const from = i === 0 ? x - 0.6 : (x + doors[i - 1]) / 2;
    const to = i === doors.length - 1 ? x + 0.6 : (x + doors[i + 1]) / 2;
    return { door: x, from, to, colour: ROOMS[(i + shift) % ROOMS.length], kind: (i + shift) % 4 };
  });
}

/** Floor, walls and rooms. Drawn once for each drive and slid along as one piece. */
const Scenery = memo(function Scenery({ door, seed }: { door: number; seed: number }) {
  const w = useWorld();
  const rooms = useMemo(() => roomsAround(door, seed), [door, seed]);
  const left = rooms[0].from;
  const right = rooms[rooms.length - 1].to;
  const [x, y, s] = [w.x, w.y, w.s];
  const edge = Math.max(3, s(0.018));
  const seams = Array.from({ length: Math.ceil((right - left) / 0.25) }, (_, i) => Math.ceil(left / 0.25) * 0.25 + i * 0.25);
  const top = w.view.y[1] + 0.1;
  return (
    <g>
      <rect x={x(left)} y={y(SIDE)} width={s(right - left)} height={s(2 * SIDE)} fill={FLOOR} />
      {seams.map((at) => (
        <line key={at} x1={x(at)} x2={x(at)} y1={y(SIDE)} y2={y(-SIDE)} stroke={SEAM} strokeWidth={1.5} opacity={0.6} />
      ))}
      <rect x={x(left)} y={y(0.15)} width={s(right - left)} height={s(0.3)} fill={RUNNER_EDGE} />
      <rect x={x(left)} y={y(0.132)} width={s(right - left)} height={s(0.264)} fill={RUNNER} />
      {seams.map((at) => (
        <path key={at} d={`M${x(at + 0.1)} ${y(0.05)}l${s(0.04)} ${s(0.05)}l${-s(0.04)} ${s(0.05)}`} fill="none" stroke={RUNNER_EDGE} strokeWidth={Math.max(2, s(0.012))} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {/* the near wall */}
      <rect x={x(left)} y={y(-SIDE)} width={s(right - left)} height={s(0.4)} fill="var(--wall)" />
      <rect x={x(left)} y={y(-SIDE)} width={s(right - left)} height={edge} fill="var(--wall-edge)" />
      {rooms.map((room) => {
        const jamb = [room.door - DOOR / 2, room.door + DOOR / 2];
        return (
          <g key={room.door}>
            <rect x={x(room.from)} y={y(top)} width={s(room.to - room.from) + 0.5} height={s(top - SIDE)} fill={room.colour} />
            {/* the wall between this room and the last */}
            <rect x={x(room.from) - s(0.025)} y={y(top)} width={s(0.05)} height={s(top - SIDE)} fill="var(--wall)" />
            {/* the wall's shadow on the corridor, and the wall with a gap for the door */}
            <rect x={x(room.from)} y={y(SIDE)} width={s(jamb[0] - room.from)} height={s(0.05)} fill="var(--scene-shadow)" />
            <rect x={x(jamb[1])} y={y(SIDE)} width={s(room.to - jamb[1])} height={s(0.05)} fill="var(--scene-shadow)" />
            {[
              [room.from, jamb[0]],
              [jamb[1], room.to],
            ].map(([a, b]) => (
              <g key={a}>
                <rect x={x(a) - 0.5} y={y(SIDE + WALL)} width={s(b - a) + 1} height={s(WALL) + edge} fill="var(--wall-edge)" />
                <rect x={x(a) - 0.5} y={y(SIDE + WALL)} width={s(b - a) + 1} height={s(WALL)} fill="var(--wall)" />
              </g>
            ))}
            {/* a doormat */}
            <rect x={x(room.door - 0.17)} y={y(SIDE - 0.02)} width={s(0.34)} height={s(0.11)} rx={s(0.015)} fill={room.colour} stroke={SEAM} strokeWidth={1.5} />
            <Furniture room={room} />
          </g>
        );
      })}
    </g>
  );
});

/** A room's few things behind its door, and what stands along the near wall opposite. */
function Furniture({ room }: { room: Room }) {
  const w = useWorld();
  const [x, y, s] = [w.x, w.y, w.s];
  const left = room.from + 0.13;
  const right = room.to - 0.13;
  const low = -SIDE + 0.085;
  return (
    <g>
      {room.kind === 0 && (
        <>
          <Plant x={x(left)} y={y(0.57)} r={s(0.065)} />
          <Block x={x(room.door + 0.04)} y={y(0.65)} w={s(0.36)} h={s(0.14)} {...WOOD}>
            <rect x={s(0.12)} y={s(0.05)} width={s(0.11)} height={s(0.055)} rx={2} fill="var(--wall)" />
          </Block>
          <Block x={x(room.door)} y={y(low)} w={s(0.42)} h={s(0.12)} {...WOOD} />
        </>
      )}
      {room.kind === 1 && (
        <>
          <ellipse cx={x(room.door)} cy={y(0.64)} rx={s(0.24)} ry={s(0.1)} fill={mixed("orange", 40)} />
          <Plant x={x(right)} y={y(0.58)} r={s(0.06)} />
          <Plant x={x(room.door + 0.18)} y={y(low)} r={s(0.06)} />
        </>
      )}
      {room.kind === 2 && (
        <>
          <Parcel x={x(left + 0.02)} y={y(0.58)} size={s(0.14)} />
          <Parcel x={x(right)} y={y(0.6)} size={s(0.11)} />
          <Parcel x={x(room.door - 0.2)} y={y(low)} size={s(0.13)} />
          <Parcel x={x(room.door - 0.05)} y={y(low)} size={s(0.1)} />
        </>
      )}
      {room.kind === 3 && (
        <>
          <Block x={x(room.door)} y={y(0.66)} w={s(0.44)} h={s(0.13)} top="var(--violet)" side="color-mix(in oklab, var(--violet) 70%, black)" round={s(0.035)} />
          <circle cx={x(left)} cy={y(0.58)} r={s(0.05)} fill="var(--lamp-light)" />
          <Plant x={x(room.door - 0.2)} y={y(low)} r={s(0.055)} />
          <Block x={x(room.door + 0.1)} y={y(low)} w={s(0.34)} h={s(0.12)} {...WOOD} />
        </>
      )}
    </g>
  );
}

/** One stopping point: a ring for 0.25 m/s, a filled diamond for 0.5 m/s. */
export function StopMark({ x, y, r, speed }: { x: number; y: number; r: number; speed: number }) {
  return speed < 0.4 ? (
    <circle cx={x} cy={y} r={r} fill="var(--mat)" stroke="var(--accent)" strokeWidth={Math.max(2, r * 0.5)} />
  ) : (
    <path d={`M${x} ${y - r * 1.45}L${x + r * 1.45} ${y}L${x} ${y + r * 1.45}L${x - r * 1.45} ${y}Z`} fill="var(--accent)" stroke="var(--mat)" strokeWidth={1.5} strokeLinejoin="round" />
  );
}

const ease = (p: number) => 1 - (1 - p) ** 3;

/** Everything in the picture for one moment of a drive. */
export function CorridorScene({ drive, tries, person, still }: { drive: Drive; tries: readonly Try[]; person: number; still: boolean }) {
  const w = useWorld();
  const { front, line, since, phase } = drive;
  const away = line === null ? null : line - front;
  const step = still ? 1 : Math.min(1, since / STEP);
  const at = { x: drive.door - front, y: SIDE + WALL / 2 + (LANE - SIDE - WALL / 2) * ease(step) };
  // They come out facing the corridor, then turn to the rover.
  const heading = -Math.PI / 2 - (Math.PI / 2) * Math.max(0, (step - 0.55) / 0.45);
  const greeting = phase === "stopped" && step >= 1;
  return (
    <g>
      <g transform={`translate(${-w.s(front)} 0)`}>
        <Scenery door={drive.door} seed={drive.seed} />
      </g>
      {away !== null && phase === "stopped" && (
        <g>
          <line x1={w.x(away)} x2={w.x(away)} y1={w.y(0.16)} y2={w.y(-0.36)} stroke="var(--yellow)" strokeWidth={Math.max(3, w.s(0.014))} strokeLinecap="round" />
          {tries.map((t, i) => (
            <StopMark key={i} x={w.x(away + t.distance)} y={w.y(t.speed < 0.4 ? -0.21 : -0.3)} r={Math.max(3.5, w.s(0.014))} speed={t.speed} />
          ))}
        </g>
      )}
      <RoverGlyph pose={{ x: -DEFAULT_ROVER.bodyRadius, y: 0, theta: 0 }} wheelTravel={{ left: front, right: front }} />
      {away !== null && (
        <Person
          x={w.x(at.x)}
          y={w.y(at.y)}
          scale={w.s(0.01)}
          heading={heading}
          look={LOOKS[person % LOOKS.length]}
          stride={step < 1 ? Math.sin(step * Math.PI * 2) * 0.8 : 0}
          wave={greeting}
          swing={greeting && !still ? 0.28 * Math.sin(since * 9) * Math.max(0, 1 - since / 2.4) : 0}
        />
      )}
    </g>
  );
}
