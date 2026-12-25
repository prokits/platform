"use client";

import type { ReactNode } from "react";
import { AngleArc, Label, useWorld } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import { BENCH_ARM, BIN, ITEMS, type ArmPart, type Bench, type Grip, type ItemColour, type ItemKind, type Joints, elbowOf, fingerOffset, handOf, heldBottom, solids } from "@/lib/sim/bench-arm";

/**
 * The drawings for the side-view arm of chapter 9: the bench with what stands on it, the arm with its hanging
 * gripper, and the marks that go with them. Light comes from above, so every solid thing shows a darker strip along
 * its underside, as the rover and the crates do in the rooms seen from above.
 */

const COLOUR: Record<ItemColour, { face: string; edge: string }> = {
  red: { face: "var(--red)", edge: "var(--red-edge)" },
  blue: { face: "var(--blue)", edge: "color-mix(in oklab, var(--blue) 70%, black)" },
  yellow: { face: "var(--yellow)", edge: "color-mix(in oklab, var(--yellow) 72%, black)" },
};
const CRATE = { face: "var(--crate)", edge: "var(--crate-edge)" };

const deg = (radians: number) => (radians * 180) / Math.PI;
/** An angle as the page writes it: whole degrees, with a real minus sign. */
export const degrees = (radians: number) => `${Math.round(deg(radians)) === 0 ? 0 : Math.round(deg(radians))}°`.replace("-", "−");

/** One item, with its bottom on `bottom` (the table top unless it is held). With `spin`, a round item carries a mark that turns with it. */
export function Item({ kind, colour, x, bottom = BENCH_ARM.table.y, spin }: { kind: ItemKind; colour: ItemColour; x: number; bottom?: number; spin?: number }) {
  const w = useWorld();
  const item = ITEMS[kind];
  const width = w.s(item.width);
  const height = w.s(item.height);
  const left = w.x(x) - width / 2;
  const top = w.y(bottom + item.height);
  const paint = kind === "package" || kind === "parcel" || kind === "tall box" ? CRATE : COLOUR[colour];
  const lip = Math.max(1.5, Math.min(3, height * 0.12));
  if (item.round) {
    // A bottle lying on its side, seen end on: a circle, with the ring of its base.
    const r = width / 2;
    return (
      <g data-arm-item={kind}>
        <circle cx={w.x(x)} cy={top + r} r={r} fill={paint.edge} />
        <circle cx={w.x(x)} cy={top + r - lip * 0.5} r={r - lip * 0.5} fill={paint.face} />
        <circle cx={w.x(x)} cy={top + r - lip * 0.5} r={r * 0.42} fill="none" stroke={paint.edge} strokeWidth={1.5} opacity={0.7} />
        {spin !== undefined && (
          <path
            d={`M${w.x(x)} ${top + r - r * 0.52}V${top + r - r * 0.86}`}
            transform={`rotate(${((spin * 180) / Math.PI).toFixed(1)} ${w.x(x).toFixed(1)} ${(top + r).toFixed(1)})`}
            stroke="var(--mat)"
            strokeWidth={Math.max(2, r * 0.14)}
            strokeLinecap="round"
            opacity={0.85}
          />
        )}
      </g>
    );
  }
  const round = Math.min(3, width * 0.14);
  return (
    <g data-arm-item={kind}>
      <rect x={left} y={top} width={width} height={height} rx={round} fill={paint.edge} />
      <rect x={left} y={top} width={width} height={height - lip} rx={round} fill={paint.face} />
      {kind === "can" && (
        <>
          <rect x={left} y={top + height * 0.16} width={width} height={1.5} fill={paint.edge} opacity={0.55} />
          <rect x={left} y={top + height * 0.74} width={width} height={1.5} fill={paint.edge} opacity={0.55} />
        </>
      )}
      {(kind === "package" || kind === "parcel") && <rect x={left + width * 0.4} y={top} width={width * 0.2} height={height - lip} fill="var(--crate-tape)" />}
      {kind === "tall box" && (
        <>
          <rect x={left} y={top + height * 0.22} width={width} height={Math.max(2, height * 0.05)} fill="var(--crate-tape)" />
          <rect x={left} y={top + height * 0.7} width={width} height={Math.max(2, height * 0.05)} fill="var(--crate-tape)" />
        </>
      )}
    </g>
  );
}

/** The bench: the table (in pieces round the bins), the bins, the pedestal the shoulder sits on, and the items. */
export function BenchScene({ bench }: { bench: Bench }) {
  const w = useWorld();
  const { table, pedestal } = BENCH_ARM;
  const top = w.y(table.y);
  const slab = w.s(table.thick);
  const under = Math.max(3, slab * 0.3);
  const pieces = solids(bench).filter((solid) => solid.name === "the table");
  const half = w.s(pedestal.width) / 2;
  const foot = w.s(0.012);
  return (
    <g>
      {/* The bins hang under their openings. */}
      {bench.bins.map((bin) => {
        const left = w.x(bin.x - BIN.opening / 2 - BIN.lip);
        const width = w.s(BIN.opening + 2 * BIN.lip);
        const depth = w.s(0.05);
        const paint = COLOUR[bin.colour];
        return (
          <g key={bin.colour} data-arm-bin={bin.colour}>
            <path
              d={`M${left} ${top}v${depth - 6}a6 6 0 0 0 6 6h${width - 12}a6 6 0 0 0 6 -6v${-(depth - 6)}z`}
              fill={`color-mix(in oklab, ${paint.face} 26%, var(--mat))`}
              stroke={paint.face}
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </g>
        );
      })}
      {pieces.map((piece, i) => {
        if (piece.shape.kind !== "rect") return null;
        const left = w.x(piece.shape.minX);
        const width = w.s(piece.shape.maxX - piece.shape.minX);
        return (
          <g key={i}>
            <rect x={left} y={top} width={width} height={slab} fill="var(--mat-edge)" />
            <rect x={left} y={top} width={width} height={slab - under} fill="var(--mat)" />
          </g>
        );
      })}
      {/* Where items arrive on the sorting bench. */}
      {bench.tray && <rect x={w.x(bench.tray[0])} y={top} width={w.s(bench.tray[1] - bench.tray[0])} height={Math.max(3, slab * 0.34)} fill="var(--yellow)" data-arm-tray />}
      {bench.bins.flatMap((bin) =>
        [-1, 1].map((side) => {
          const inner = bin.x + (side * BIN.opening) / 2;
          const x = side < 0 ? inner - BIN.lip : inner;
          return <rect key={`${bin.colour}${side}`} x={w.x(x)} y={w.y(table.y + BIN.height)} width={w.s(BIN.lip)} height={w.s(BIN.height)} rx={1.5} fill={COLOUR[bin.colour].face} />;
        }),
      )}
      {/* The pedestal: a post from the table up to the shoulder, on a wider foot. */}
      <rect x={w.x(0) - half - foot} y={top - foot * 0.55} width={2 * (half + foot)} height={foot * 0.55} rx={2} fill="var(--wall-edge)" />
      <rect x={w.x(0) - half} y={w.y(0)} width={2 * half} height={w.s(pedestal.height) - foot * 0.5} fill="var(--wall)" />
      <rect x={w.x(0) + half * 0.45} y={w.y(0)} width={half * 0.55} height={w.s(pedestal.height) - foot * 0.5} fill="var(--wall-edge)" />
      {bench.items.map((item, i) => (
        <Item key={i} kind={item.kind} colour={item.colour} x={item.x} />
      ))}
    </g>
  );
}

/** A yellow target for the hand, in the air. Green once the hand is on it. */
export function PadTarget({ at, done, radius = 0.01 }: { at: Vec2; done: boolean; radius?: number }) {
  const w = useWorld();
  const c = w.p(at);
  const r = Math.max(7, w.s(radius));
  const colour = done ? "var(--green)" : "var(--yellow)";
  return (
    <g data-arm-pad={done ? "done" : ""}>
      <circle cx={c.x} cy={c.y} r={r + 5} fill={done ? "var(--pad-done)" : "var(--pad)"} opacity={0.9} />
      <circle cx={c.x} cy={c.y} r={r} fill="none" stroke={colour} strokeWidth={2.5} />
      <path d={`M${c.x - r - 9} ${c.y}h6M${c.x + r + 3} ${c.y}h6M${c.x} ${c.y - r - 9}v6M${c.x} ${c.y + r + 3}v6`} stroke={colour} strokeWidth={2} strokeLinecap="round" />
    </g>
  );
}

export type BenchArmProps = {
  q: Joints;
  grip?: Grip;
  /** The colour a held item is drawn in. */
  heldColour?: ItemColour;
  /** The fingers anywhere between open and shut: how far each one's middle is from the gripper's, m. Overrides `grip`. */
  fingers?: number;
  /** A held item at any height, for a live bench. Overrides the item `grip` names. */
  holding?: { kind: ItemKind; colour: ItemColour; bottom: number };
  /** Draw as a pale shape with no detail: the other answer, or an answer the arm cannot use. */
  ghost?: "other" | "bad";
  /** Parts that are touching something, drawn red. */
  touching?: ArmPart[];
};

/** The arm: upper arm and forearm from the shoulder, and the gripper hanging straight down from the wrist. */
export function BenchArm({ q, grip = "open", heldColour = "red", fingers, holding, ghost, touching = [] }: BenchArmProps) {
  const w = useWorld();
  const { thickness, gripper } = BENCH_ARM;
  const shoulder = w.p({ x: 0, y: 0 });
  const elbow = w.p(elbowOf(q));
  const handAt = handOf(q);
  const hand = w.p(handAt);
  const t0 = w.s(thickness[0]);
  const t1 = w.s(thickness[1]);
  const finger = Math.max(2.5, w.s(gripper.finger));
  const off = w.s(fingers ?? fingerOffset(grip));
  const palmY = hand.y + w.s(gripper.palm);
  const tipY = hand.y + w.s(gripper.reach) - finger / 2;
  const jaws = `M${hand.x - off} ${tipY}V${palmY}H${hand.x + off}V${tipY}`;

  if (ghost) {
    const colour = ghost === "bad" ? "var(--red)" : "var(--accent)";
    return (
      <g data-arm-ghost={ghost} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <g opacity={ghost === "bad" ? 0.2 : 0.17}>
          <path d={`M${shoulder.x} ${shoulder.y}L${elbow.x} ${elbow.y}`} stroke={colour} strokeWidth={t0} />
          <path d={`M${elbow.x} ${elbow.y}L${hand.x} ${hand.y}`} stroke={colour} strokeWidth={t1} />
        </g>
        <path d={`M${shoulder.x} ${shoulder.y}L${elbow.x} ${elbow.y}L${hand.x} ${hand.y}`} stroke={colour} strokeWidth={1.75} strokeDasharray="5 5" opacity={0.75} />
        <path d={`M${hand.x} ${hand.y}V${palmY}${jaws}`} stroke={colour} strokeWidth={Math.max(1.5, finger * 0.5)} opacity={0.5} />
        <circle cx={elbow.x} cy={elbow.y} r={Math.max(3, t0 * 0.3)} fill="var(--mat)" stroke={colour} strokeWidth={1.75} opacity={0.85} />
      </g>
    );
  }

  const paint = (part: ArmPart) => (touching.includes(part) ? { face: "var(--red)", edge: "var(--red-edge)" } : { face: "var(--accent)", edge: "var(--accent-edge)" });
  const upper = paint("upper arm");
  const fore = paint("forearm");
  const lift = Math.max(1.5, t0 * 0.16);
  const claw = touching.includes("fingers") ? "var(--red)" : "var(--wall-edge)";
  const held = grip !== "open" && grip !== "closed" ? grip : null;
  const joint = (at: Vec2, r: number, edge: string): ReactNode => (
    <g>
      <circle cx={at.x} cy={at.y} r={r} fill="var(--mat)" stroke={edge} strokeWidth={Math.max(2, r * 0.3)} />
      <circle cx={at.x} cy={at.y} r={Math.max(1.5, r * 0.28)} fill={edge} />
    </g>
  );
  return (
    <g data-arm strokeLinecap="round" strokeLinejoin="round">
      {holding ? <Item kind={holding.kind} colour={holding.colour} x={handAt.x} bottom={holding.bottom} /> : held && <Item kind={held} colour={heldColour} x={handAt.x} bottom={heldBottom(handAt)} />}
      {/* The gripper: a short stem, the palm across, a finger down each side. */}
      <path d={`M${hand.x} ${hand.y}V${palmY}`} stroke={claw} strokeWidth={Math.max(3, finger * 0.9)} fill="none" />
      <path d={jaws} stroke={claw} strokeWidth={finger} fill="none" />
      {/* The underside of each link, then the links. */}
      <path d={`M${shoulder.x} ${shoulder.y + lift}L${elbow.x} ${elbow.y + lift}`} stroke={upper.edge} strokeWidth={t0} />
      <path d={`M${elbow.x} ${elbow.y + lift}L${hand.x} ${hand.y + lift}`} stroke={fore.edge} strokeWidth={t1} />
      <path d={`M${elbow.x} ${elbow.y}L${hand.x} ${hand.y}`} stroke={fore.face} strokeWidth={t1} />
      <path d={`M${shoulder.x} ${shoulder.y}L${elbow.x} ${elbow.y}`} stroke={upper.face} strokeWidth={t0} />
      {joint(shoulder, Math.max(4.5, t0 * 0.42), upper.edge)}
      {joint(elbow, Math.max(4, t0 * 0.38), upper.edge)}
      {joint(hand, Math.max(3, t1 * 0.34), fore.edge)}
    </g>
  );
}

/** Each joint's angle drawn at the joint: the shoulder's from level, the elbow's from the line of the upper arm. */
export function JointAngles({ q }: { q: Joints }) {
  const w = useWorld();
  const elbowAt = elbowOf(q);
  const shoulder = w.p({ x: 0, y: 0 });
  const elbow = w.p(elbowAt);
  const reach = w.s(0.075);
  const on = { x: elbow.x + Math.cos(q[0]) * w.s(0.06), y: elbow.y - Math.sin(q[0]) * w.s(0.06) };
  return (
    <g data-arm-angles>
      <path d={`M${shoulder.x} ${shoulder.y}h${reach}`} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="3 4" strokeLinecap="round" />
      <path d={`M${elbow.x} ${elbow.y}L${on.x} ${on.y}`} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="3 4" strokeLinecap="round" />
      <Angle at={{ x: 0, y: 0 }} from={0} sweep={q[0]} radius={Math.min(34, reach * 0.62)} />
      <Angle at={elbowAt} from={q[0]} sweep={q[1]} radius={Math.min(28, reach * 0.5)} />
    </g>
  );
}

/**
 * One joint's angle: the arc from the line it is measured from, and its size in degrees. A wide angle is labelled
 * inside its own opening. A narrow one has no room there, so its label goes on the far side of the line it is
 * measured from, where no part of the arm is.
 */
function Angle({ at, from, sweep, radius }: { at: Vec2; from: number; sweep: number; radius: number }) {
  const narrow = Math.abs(sweep) < 0.75;
  const toward = narrow ? from - (sweep < 0 ? -1 : 1) * 0.5 : from + sweep / 2;
  const across = Math.cos(toward);
  const far = radius + (Math.abs(across) > 0.35 ? 7 : 13);
  return (
    <>
      <AngleArc at={at} from={from} to={from + sweep} radius={radius} tone="ink" />
      <Label at={at} dx={far * across} dy={-far * Math.sin(toward)} tone="ink" anchor={across > 0.35 ? "start" : across < -0.35 ? "end" : "middle"}>
        {degrees(sweep)}
      </Label>
    </>
  );
}

/** The line the hand has drawn through the air. */
export function HandPath({ points, tone = "accent", dashed }: { points: Vec2[]; tone?: "accent" | "ink"; dashed?: boolean }) {
  const w = useWorld();
  if (points.length < 2) return null;
  let d = "";
  for (let i = 0; i < points.length; i++) d += `${i === 0 ? "M" : "L"}${w.x(points[i].x).toFixed(1)} ${w.y(points[i].y).toFixed(1)}`;
  return <path d={d} fill="none" stroke={tone === "accent" ? "var(--accent)" : "var(--ink-3)"} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dashed ? "2 5" : undefined} opacity={0.85} data-arm-path />;
}
