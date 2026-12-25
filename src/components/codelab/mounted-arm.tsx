"use client";

import type { CSSProperties } from "react";
import { World, useWorld } from "@/components/stage";
import { BenchArm, HandPath, Item } from "@/components/robot/arm-explorer/art";
import { cn } from "@/lib/cn";
import type { Recording, RoverSample, RoverScene } from "@/lib/python";
import type { MountedSample } from "@/lib/python/arm-rover";
import { type ArmPart, BENCH_ARM } from "@/lib/sim/bench-arm";
import { isUp } from "@/lib/sim/rover-arm";
import { BOOKS_HEIGHT, DOCKING, type Parked, ROVER_DECK, farText, nearestDock } from "@/lib/sim/stations";
import { BOOKS, WOOD } from "./building";

/**
 * The arm on the rover, seen from behind the rover: chapter 9's side view, with the rover under it and, while it is
 * docked, the bookshelf or the drop table to its right where the arm really has it. It stands beside the building seen
 * from above, or under it where the picture is narrow, for the whole of the run, so nothing moves when the rover docks.
 */

/** What the panel is tall where it goes under the building, px. Its place beside the building is as tall as the picture. */
export const ARM_PANEL_HEIGHT = 208;
/** How tall a lab's picture is with the two side by side, px: a building is wide, and at the usual height it would be small. */
export const BUILDING_ROOM = 330;

/** Width over height of a picture with the two in it, from the building's own: side by side on a wide page, one over the other on a phone. */
export const armAspect = (building: number): { wide: number; phone: number } => ({ wide: Math.min(2.3, building / 0.64), phone: 350 / (350 / building + ARM_PANEL_HEIGHT) });

const TOP = BENCH_ARM.table.y;
const FLOOR = TOP - ROVER_DECK.height;
/** Metres round the shoulder: from left of the rover to the back of a station, and from under the floor to over a raised arm. */
const VIEW = { x: [-0.145, 0.445] as [number, number], y: [-0.19, 0.385] as [number, number] };
/** How much of the hand's path stays in the picture, s of the run. */
const PATH_SECONDS = 4;
/** A part that touched something stays red this long, and the panel says so this long, s of the run. */
const TOUCH_SECONDS = 0.6;
const SAID_SECONDS = 1.6;

const mix = (colour: string, share: number, into = "var(--mat)"): string => `color-mix(in oklab, ${colour} ${share}%, ${into})`;

/** The rover from behind: a wheel at each side, the blue body, and its deck, which the arm stands on. */
function RoverBack() {
  const w = useWorld();
  const { half } = ROVER_DECK;
  const { pedestal } = BENCH_ARM;
  const wheel = { width: w.s(0.024), height: w.s(0.056) };
  const body = { left: w.x(-half), top: w.y(TOP), width: w.s(2 * half), height: w.s(ROVER_DECK.height - 0.016) };
  const lip = Math.max(2, body.height * 0.2);
  return (
    <g>
      <ellipse cx={w.x(0)} cy={w.y(FLOOR) + 1} rx={w.s(half) + 5} ry={Math.max(2, w.s(0.007))} fill="var(--scene-shadow)" />
      {[-1, 1].map((side) => (
        <rect key={side} x={w.x(side * (half - 0.014)) - wheel.width / 2} y={w.y(FLOOR) - wheel.height} width={wheel.width} height={wheel.height} rx={wheel.width * 0.35} fill="var(--tyre)" />
      ))}
      <rect {...{ x: body.left, y: body.top, width: body.width, height: body.height }} rx={body.height * 0.3} fill="var(--accent-edge)" />
      <rect x={body.left} y={body.top} width={body.width} height={body.height - lip} rx={body.height * 0.3} fill="var(--accent)" />
      <rect x={body.left + body.height * 0.3} y={body.top + body.height * 0.16} width={body.width - body.height * 0.6} height={Math.max(1.5, body.height * 0.12)} rx={1} fill="#fff" opacity={0.28} />
      {/* The arm's own foot, as on its bench. */}
      <rect x={w.x(-pedestal.width / 2) - w.s(0.012)} y={w.y(TOP) - w.s(0.007)} width={w.s(pedestal.width + 0.024)} height={w.s(0.007) + 1} rx={2} fill="var(--wall-edge)" />
      <rect x={w.x(-pedestal.width / 2)} y={w.y(0)} width={w.s(pedestal.width)} height={w.s(pedestal.height - 0.006)} fill="var(--wall)" />
      <rect x={w.x(pedestal.width * 0.22)} y={w.y(0)} width={w.s(pedestal.width * 0.28)} height={w.s(pedestal.height - 0.006)} fill="var(--wall-edge)" />
    </g>
  );
}

/** The bookshelf end on: the bottom shelf comes out in front, clear above, and the books stand behind it under a board. */
function ShelfSide({ edge }: { edge: number }) {
  const w = useWorld();
  const back = edge + DOCKING.depth;
  const books = edge + DOCKING.books;
  const board = w.s(0.014);
  const each = (back - books) / 4;
  return (
    <g>
      <rect x={w.x(edge)} y={w.y(TOP)} width={w.s(back - edge)} height={w.y(FLOOR) - w.y(TOP)} rx={2} fill={WOOD.edge} />
      <rect x={w.x(edge)} y={w.y(TOP)} width={w.s(back - edge)} height={board} rx={2} fill={WOOD.face} />
      {/* The case behind the books, and the board over them. */}
      <rect x={w.x(books) - 2} y={w.y(TOP + BOOKS_HEIGHT)} width={w.s(back - books) + 4} height={w.s(BOOKS_HEIGHT)} fill={mix(WOOD.edge, 60, "var(--wall-edge)")} opacity={0.55} />
      {BOOKS.slice(0, 4).map((colour, i) => {
        const tall = w.s(BOOKS_HEIGHT * [0.86, 0.72, 0.9, 0.78][i] - 0.014);
        const width = w.s(each) - 1.25;
        const x = w.x(books + i * each) + 0.6;
        const y = w.y(TOP) - tall;
        return (
          <g key={colour}>
            <rect x={x} y={y} width={width} height={tall} rx={1.5} fill={mix(colour, 84)} />
            <path d={`M${x + width * 0.25} ${y + tall * 0.16}h${width * 0.5}M${x + width * 0.25} ${y + tall * 0.24}h${width * 0.5}`} stroke="var(--mat)" strokeOpacity={0.75} strokeWidth={1.5} strokeLinecap="round" />
          </g>
        );
      })}
      <rect x={w.x(books) - 3} y={w.y(TOP + BOOKS_HEIGHT)} width={w.s(back - books) + 6} height={board} rx={2} fill={WOOD.face} stroke={WOOD.edge} strokeWidth={1} />
    </g>
  );
}

/** The drop table end on: two legs, a pale top, and the yellow mat where the package is to go. */
function TableSide({ edge, done }: { edge: number; done: boolean }) {
  const w = useWorld();
  const back = edge + DOCKING.depth;
  const thick = w.s(BENCH_ARM.table.thick);
  const leg = w.s(0.016);
  return (
    <g>
      {[edge + 0.022, back - 0.022].map((x) => (
        <rect key={x} x={w.x(x) - leg / 2} y={w.y(TOP) + thick * 0.5} width={leg} height={w.y(FLOOR) - w.y(TOP) - thick * 0.5} rx={1.5} fill="var(--crate-edge)" />
      ))}
      <rect x={w.x(edge)} y={w.y(TOP)} width={w.s(DOCKING.depth)} height={thick} rx={2.5} fill="var(--crate-edge)" />
      <rect x={w.x(edge)} y={w.y(TOP)} width={w.s(DOCKING.depth)} height={thick * 0.68} rx={2.5} fill="var(--crate-tape)" />
      <rect x={w.x(edge + 0.02)} y={w.y(TOP)} width={w.s(DOCKING.depth - 0.04)} height={Math.max(3, thick * 0.34)} rx={1} fill={done ? "var(--green)" : "var(--yellow)"} />
    </g>
  );
}

/** The arm, the rover under it and the station beside it, inside a `World`. */
function Scene({ arm, station, touching, path }: { arm: MountedSample; station: Parked | null; touching: ArmPart[]; path: { x: number; y: number }[] }) {
  const w = useWorld();
  const [parcel] = arm.items;
  const held = parcel !== undefined && parcel.id === arm.held;
  return (
    <g>
      <rect x={0} y={w.y(FLOOR)} width={w.width} height={Math.max(0, w.height - w.y(FLOOR))} fill="var(--mat-edge)" />
      <rect x={0} y={w.y(FLOOR)} width={w.width} height={3} fill="var(--wall)" opacity={0.35} />
      {station && (
        <g className="fade-enter" key={station.station.id} data-lab-station={station.station.id}>
          {station.station.id === "shelf" ? <ShelfSide edge={station.edge} /> : <TableSide edge={station.edge} done={arm.package.place === "table"} />}
        </g>
      )}
      <RoverBack />
      {parcel && !held && <Item kind={parcel.kind} colour={parcel.colour} x={parcel.x} bottom={parcel.bottom} />}
      <BenchArm q={arm.q} fingers={arm.fingers} holding={held ? { kind: parcel.kind, colour: parcel.colour, bottom: parcel.bottom } : undefined} touching={touching} />
      <HandPath points={path} />
    </g>
  );
}

type Said = { text: string; tone: "ink" | "green" | "red" | "yellow" };
const DOT: Record<Said["tone"], string> = { ink: "bg-ink-4", green: "bg-green", red: "bg-red", yellow: "bg-yellow" };

/** One line over the picture of the arm: where the rover has it, or what has just gone wrong. */
function saying(arm: MountedSample, sample: RoverSample, nearest: Parked | null, recording: Recording | null, t: number): Said {
  const touch = recording?.touches.findLast((one) => one.t <= t + 1e-9 && one.t > t - SAID_SECONDS);
  if (touch) return { text: touch.what.replace(/\.$/, ""), tone: "red" };
  if (arm.package.place === "floor") return { text: "The package is on the floor", tone: "red" };
  // Driving asks for speed and gets none while the arm is out.
  if (!isUp(arm.q) && Math.abs(sample.cmdLeft) + Math.abs(sample.cmdRight) > 1e-3) return { text: "Arm out: the wheels are locked", tone: "red" };
  const place = nearest?.station.id;
  if (nearest?.docked) return arm.package.place === "table" && place === "table" ? { text: "Delivered", tone: "green" } : { text: `Docked at the ${place}`, tone: "green" };
  const degrees = nearest ? Math.round((Math.abs(nearest.turn) * 180) / Math.PI) : 0;
  if (nearest && nearest.off <= DOCKING.within) return { text: `At the ${place}, facing ${degrees}° off`, tone: "yellow" };
  if (nearest && nearest.off < 0.25) return { text: `${farText(nearest.off)} from the ${place}'s dock`, tone: "yellow" };
  return { text: arm.held >= 0 ? "Driving with the package" : arm.package.place === "table" ? "Delivered" : "Arm up for driving", tone: arm.package.place === "table" ? "green" : "ink" };
}

/** Beside the building seen from above: the arm at the same moment of the run, and a line that says where it stands. */
export function MountedArmPanel({ scene, recording, t, arm, sample, className }: { scene: RoverScene; recording: Recording | null; t: number; arm: MountedSample; sample: RoverSample; className?: string }) {
  const nearest = nearestDock(scene.stations ?? [], sample.pose);
  const docked = nearest?.docked ? nearest : null;
  const said = saying(arm, sample, nearest, recording, t);
  const touching = (recording?.touches ?? []).filter((touch) => touch.t <= t + 1e-9 && touch.t > t - TOUCH_SECONDS).map((touch) => touch.part);
  const path = docked && recording ? recording.handPath(Math.max(0, t - PATH_SECONDS), t) : [];
  const holding = arm.held >= 0 ? ", holding the package" : "";
  return (
    <div className={cn("flex min-h-0 min-w-0 flex-col bg-stage", className)} style={{ "--arm-panel": `${ARM_PANEL_HEIGHT}px` } as CSSProperties} data-lab-arm-panel={docked ? docked.station.id : "driving"}>
      <div className="flex h-7 shrink-0 items-center gap-1.5 px-2.5 text-xs font-bold text-ink-2" data-lab-arm-says>
        <span className={cn("size-2 shrink-0 rounded-full", DOT[said.tone])} aria-hidden />
        <span className={cn("truncate", said.tone === "red" && "text-red")}>{said.text}</span>
      </div>
      <div className="relative min-h-0 flex-1">
        <World view={VIEW} grid={false} scaleBar={false} padding={{ top: 2, right: 8, bottom: 0, left: 8 }} label={`The arm on the rover, seen from behind. ${said.text}${holding}.`}>
          <Scene arm={arm} station={docked} touching={touching} path={path} />
        </World>
      </div>
    </div>
  );
}
