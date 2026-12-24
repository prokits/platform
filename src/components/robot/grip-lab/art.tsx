"use client";

import { AngleArc, Arrow, useWorld } from "@/components/stage";
import { BENCH_ARM, ITEMS, type ItemColour, type ItemKind } from "@/lib/sim/bench-arm";
import type { Grasp } from "@/lib/sim/grasp";
import { Item } from "../arm-explorer/art";
import { LIFT, type LiftPose } from "./model";

/**
 * The drawings for the grip lab: a close-up, from the side, of an item on the table between the gripper's two
 * fingers. The table top is y = 0 and the item's middle is x = 0.
 */

/** The table, seen from the side: its top, and its end on the right, where a rolling item falls off. */
export function GripTable() {
  const w = useWorld();
  const top = w.y(0);
  const end = w.x(LIFT.edge);
  const bottom = Math.max(top, w.height) + 12;
  const corner = 7;
  return (
    <g>
      <path d={`M-4 ${top}H${end - corner}a${corner} ${corner} 0 0 1 ${corner} ${corner}V${bottom}H-4Z`} fill="var(--mat)" />
      <path d={`M-4 ${top + 1.25}H${end - corner}a${corner - 1.25} ${corner - 1.25} 0 0 1 ${corner - 1.25} ${corner - 1.25}V${bottom}`} fill="none" stroke="var(--mat-edge)" strokeWidth={2.5} />
    </g>
  );
}

/** The item, wherever the lift has put it. A round one carries a seam, so that it can be seen to roll. */
export function GripItem({ kind, colour, pose }: { kind: ItemKind; colour: ItemColour; pose: LiftPose["item"] }) {
  const w = useWorld();
  const item = ITEMS[kind];
  const r = item.width / 2;
  const cx = w.x(pose.x);
  const cy = w.y(pose.bottom + r);
  const turn = (pose.spin * 180) / Math.PI;
  return (
    <g data-grip-item={kind}>
      <Item kind={kind} colour={colour} x={pose.x} bottom={pose.bottom} />
      {item.round && (
        <g transform={`rotate(${turn.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`}>
          <path d={`M${cx} ${cy - w.s(r) * 0.52}V${cy - w.s(r) * 0.86}`} stroke="var(--mat)" strokeWidth={Math.max(2, w.s(r) * 0.07)} strokeLinecap="round" opacity={0.85} />
        </g>
      )}
    </g>
  );
}

/** The gripper from the wrist down: the palm across, a finger each side, and the end of the forearm above. */
export function Fingers({ pose }: { pose: LiftPose }) {
  const w = useWorld();
  const { finger, open, grasp, palm, reach } = BENCH_ARM.gripper;
  const thick = Math.max(4, w.s(finger));
  const wrist = w.y(pose.fingerY + grasp);
  const palmY = w.y(pose.fingerY + grasp - palm);
  // The middle of each finger's rounded end.
  const tip = w.y(pose.fingerY - (reach - grasp) + finger / 2);
  const off = w.s(pose.half + finger / 2);
  const wide = w.s(open / 2 + finger / 2);
  const cx = w.x(0);
  const arm = w.s(BENCH_ARM.thickness[1]);
  const joint = Math.max(4, arm * 0.34);
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none" data-grip-fingers>
      {/* The forearm comes down from above the picture. */}
      <path d={`M${cx} ${wrist}V${-arm}`} stroke="var(--accent)" strokeWidth={arm} />
      <path d={`M${cx} ${wrist}V${palmY}`} stroke="var(--wall-edge)" strokeWidth={Math.max(4, thick * 0.9)} />
      <path d={`M${cx - wide} ${palmY}H${cx + wide}`} stroke="var(--wall-edge)" strokeWidth={thick} />
      <path d={`M${cx - off} ${tip}V${palmY}M${cx + off} ${tip}V${palmY}`} stroke="var(--wall-edge)" strokeWidth={thick} />
      <circle cx={cx} cy={wrist} r={joint} fill="var(--mat)" stroke="var(--accent-edge)" strokeWidth={Math.max(2, joint * 0.3)} />
      <circle cx={cx} cy={wrist} r={Math.max(1.5, joint * 0.28)} fill="var(--accent-edge)" stroke="none" />
    </g>
  );
}

/** A number on a pale tag, so that it reads on an item of any colour. */
function Tag({ x, y, colour, text }: { x: number; y: number; colour: string; text: string }) {
  const width = text.length * 7 + 11;
  return (
    <g className="pointer-events-none">
      <rect x={x - width / 2} y={y - 9.5} width={width} height={19} rx={7} fill="var(--mat)" opacity={0.94} />
      <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="middle" fill={colour} className="tabular text-xs font-bold">
        {text}
      </text>
    </g>
  );
}

/**
 * The two contacts of a grasp at rest. At each: the friction cone, a wedge round the line square to the surface
 * with half-angle tan⁻¹ μ, opening into the item; that line, dotted; and the finger's push, an orange arrow straight
 * across. The cone is green when the push lies inside it and red when it does not; `quiet` keeps it grey, for while
 * the learner is still predicting. The left contact carries the cone's half-angle and the right one, on a round
 * side, the tilt between the push and the dotted line.
 */
export function Contacts({ grasp, quiet }: { grasp: Grasp; quiet?: boolean }) {
  const w = useWorld();
  const item = ITEMS[grasp.kind];
  const r = item.width / 2;
  const reach = Math.min(64, Math.max(26, w.s(0.0155)));
  const tone = quiet ? "ink-3" : grasp.inside ? "green" : "red";
  const edge = `var(--${tone})`;
  const degrees = (angle: number) => `${((angle * 180) / Math.PI).toFixed(1).replace(/\.0$/, "")}°`;
  // Longer for a harder squeeze, and never so long that the two arrows meet.
  const push = grasp.squeeze <= 0 ? 0 : Math.min(grasp.halfWidth * 0.82, Math.max(0.004, grasp.squeeze * 0.0021));
  // Which way the dotted line leans from the push: up for a grasp under the middle of a round item, down above it.
  const lean = item.round && grasp.height > r ? -1 : 1;
  return (
    <g data-grip-contacts={quiet ? "quiet" : grasp.inside ? "inside" : "outside"}>
      {([-1, 1] as const).map((side) => {
        const at = { x: side * grasp.halfWidth, y: grasp.height };
        // The line square to the surface, pointing into the item: level on an upright side, toward the middle of a round one.
        const axis = item.round ? Math.atan2(r - at.y, -at.x) : side > 0 ? Math.PI : 0;
        const p = w.p(at);
        const point = (angle: number, length: number) => ({ x: p.x + length * Math.cos(angle), y: p.y - length * Math.sin(angle) });
        const to = (angle: number, length: number) => {
          const q = point(angle, length);
          return `${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
        };
        const wedge = `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${to(axis - grasp.cone, reach)}A${reach} ${reach} 0 0 0 ${to(axis + grasp.cone, reach)}Z`;
        // The cone's edge on the side away from the push, and a point just outside it for the number.
        const far = axis - side * lean * grasp.cone;
        const out = point(far - side * lean * 0.3, reach * 0.78 + 16);
        return (
          <g key={side}>
            {/* A pale wedge, so that it reads on an item of any colour, tinted with its verdict. */}
            <path d={wedge} fill="var(--mat)" opacity={0.88} />
            <path d={wedge} fill={edge} fillOpacity={0.16} stroke={edge} strokeWidth={2} strokeLinejoin="round" data-grip-cone />
            <path d={`M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${to(axis, reach + 9)}`} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="3 4" strokeLinecap="round" />
            {side < 0 && (
              <>
                <AngleArc at={at} from={axis} to={far} radius={reach * 0.7} tone={tone} fill={false} />
                <Tag x={out.x} y={out.y} colour={edge} text={degrees(grasp.cone)} />
              </>
            )}
            {/* On a round side, the angle between the push and the line square to the surface. */}
            {side > 0 && grasp.tilt > 0.05 && (
              <>
                <AngleArc at={at} from={Math.PI} to={Math.PI - lean * grasp.tilt} radius={reach * 0.46} tone="ink" fill={false} />
                <Tag x={p.x - reach * 0.46 - 8} y={p.y + lean * 16} colour="var(--ink)" text={degrees(grasp.tilt)} />
              </>
            )}
            {push > 0 && <Arrow from={at} to={{ x: at.x - side * push, y: at.y }} tone="orange" width={3} head={9} />}
            <circle cx={p.x} cy={p.y} r={3.5} fill="var(--mat)" stroke="var(--ink)" strokeWidth={1.75} />
          </g>
        );
      })}
    </g>
  );
}
