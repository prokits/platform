"use client";

import { type ReactNode, useState } from "react";
import { ArmGlyph, RoverGlyph, Stage, World, useWorld } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { DEFAULT_ROVER } from "@/lib/sim";

/** What each chapter gave the rover, and where to look for it: m from its middle, forward and to its left. */
const PARTS = [
  { name: "A distance sensor", does: "It sees how far away the thing ahead is.", at: [0.062, 0], r: 0.042 },
  { name: "A package lift", does: "A motor that holds its place, with a package on it.", at: [-0.03, 0], r: 0.06 },
  { name: "Encoders", does: "They count how far each wheel has turned.", at: [0, 0.066], r: 0.034 },
  { name: "A scanner", does: "It measures the distance to things all round.", at: [0.005, 0], r: 0.03 },
  { name: "A gyro and line sensors", does: "They let it hold a heading and follow a line of tape.", at: [0.074, 0], r: 0.044 },
  { name: "A bumper, and states", does: "It feels a touch, and chooses which job to do next.", at: [0.07, 0], r: 0.055 },
  { name: "A position estimate", does: "The violet outline is where it believes it is.", at: [-0.012, 0.014], r: 0.115 },
  { name: "A map and a planner", does: "It finds a way round what the map shows, and round what it doesn’t.", at: [0.19, 0.075], r: 0.05 },
  { name: "An arm", does: "It reaches out to a shelf and holds on to a package.", at: [0, -0.155], r: 0.045 },
  { name: "A learned skill", does: "A small network that copied somebody’s driving.", at: [-0.185, 0.105], r: 0.066 },
] as const;
const LAST = PARTS.length;

const VIEW = { x: [-0.27, 0.33] as [number, number], y: [-0.215, 0.185] as [number, number] };
const CELL = 0.05;
/** Blocked cells of the map, by column and row from the rover's middle. */
const BLOCKED = [
  [3, -1],
  [3, -2],
  [3, -3],
  [-2, 3],
  [-1, 3],
  [0, 3],
] as const;

/** Step 6: the rover of the last ten chapters, with a slider that takes its parts away and puts them back. */
export function GrownRover() {
  const [chapter, setChapter] = useState<number>(LAST);
  const part = PARTS[chapter - 1];
  return (
    <Stage
      title="What each chapter added"
      aspect={0.6 / 0.4}
      aspectMobile={0.6 / 0.44}
      controlColumns={1}
      readouts={
        <div className="flex min-h-[5.5rem] items-start gap-3 px-4 py-3.5 sm:px-5" aria-live="polite">
          <span aria-hidden className="tabular inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-base font-extrabold text-on-accent">
            {chapter}
          </span>
          <p className="min-w-0 text-[1.0625rem] leading-snug text-ink-2">
            <span className="block font-bold text-ink">
              Chapter {chapter}: {part.name[0].toLowerCase() + part.name.slice(1)}
            </span>
            {part.does}
          </p>
        </div>
      }
      controls={<Slider label="After chapter" value={chapter} onChange={setChapter} min={1} max={LAST} step={1} decimals={0} tone="accent" />}
      caption="Chapter 11 added no part. It put these to work together."
    >
      <World view={VIEW} padding={0} grid={false} scaleBar={false} label={`The rover from above, as it was after chapter ${chapter}. It has: ${PARTS.slice(0, chapter).map((p) => p.name.toLowerCase()).join(", ")}.`}>
        <Parts upTo={chapter} />
      </World>
    </Stage>
  );
}

function Parts({ upTo }: { upTo: number }) {
  const w = useWorld();
  const [x, y, s] = [w.x, w.y, w.s];
  const has = (n: number) => upTo >= n;
  const part = PARTS[upTo - 1];
  const from = (n: number, children: ReactNode) => (has(n) ? <g data-part={n}>{children}</g> : null);
  const cells = { cols: [-6, 7], rows: [-5, 4] };
  return (
    <g>
      <rect width={w.width} height={w.height} fill="color-mix(in oklab, var(--crate) 30%, var(--mat))" />
      {from(
        8,
        <g>
          {Array.from({ length: cells.cols[1] - cells.cols[0] }, (_, i) => cells.cols[0] + i).map((c) => (
            <line key={c} x1={x((c - 0.5) * CELL)} x2={x((c - 0.5) * CELL)} y1={0} y2={w.height} stroke="var(--cell-line)" strokeWidth={1} />
          ))}
          {Array.from({ length: cells.rows[1] - cells.rows[0] + 1 }, (_, i) => cells.rows[0] + i).map((r) => (
            <line key={r} x1={0} x2={w.width} y1={y((r - 0.5) * CELL)} y2={y((r - 0.5) * CELL)} stroke="var(--cell-line)" strokeWidth={1} />
          ))}
          {BLOCKED.map(([c, r]) => (
            <rect key={`${c} ${r}`} x={x((c - 0.5) * CELL)} y={y((r + 0.5) * CELL)} width={s(CELL)} height={s(CELL)} fill="var(--cell-blocked)" />
          ))}
          <circle cx={x(0.285)} cy={y(-0.04)} r={s(0.026)} fill="var(--pad)" stroke="var(--yellow)" strokeWidth={3} />
          <path d={`M${x(0.09)} ${y(0)}C${x(0.115)} ${y(0.06)} ${x(0.15)} ${y(0.085)} ${x(0.2)} ${y(0.085)}S${x(0.285)} ${y(0.04)} ${x(0.285)} ${y(-0.01)}`} fill="none" stroke="var(--violet)" strokeWidth={4} strokeDasharray="2 9" strokeLinecap="round" strokeLinejoin="round" />
        </g>,
      )}
      {from(
        4,
        Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).map((a, i) => <circle key={i} cx={x(0.135 * Math.cos(a))} cy={y(0.135 * Math.sin(a))} r={3} fill="var(--cyan)" opacity={0.75} />),
      )}
      <path d={`M${x(0.085)} ${y(0)}L${x(0.4)} ${y(0.062)}V${y(-0.062)}Z`} fill="var(--cyan)" opacity={0.16} />
      {from(7, <RoverGlyph pose={{ x: -0.022, y: 0.024, theta: 0.1 }} ghost tone="violet" />)}
      <RoverGlyph pose={{ x: 0, y: 0, theta: 0 }} params={{ ...DEFAULT_ROVER, payload: has(2) }} lineSensors={has(5)} />
      {from(
        3,
        [1, -1].map((side) => (
          <g key={side} transform={`translate(${x(0)} ${y(side * 0.066) - 2})`}>
            {Array.from({ length: 9 }, (_, i) => (
              <line key={i} x1={s(-0.024 + i * 0.006)} x2={s(-0.024 + i * 0.006)} y1={-s(0.008)} y2={s(0.008)} stroke="var(--lamp-light)" strokeWidth={2} />
            ))}
          </g>
        )),
      )}
      {from(
        5,
        <g transform={`translate(${x(-0.062)} ${y(-0.046)})`}>
          <rect x={-s(0.013)} y={-s(0.013)} width={s(0.026)} height={s(0.026)} rx={3} fill="var(--green)" stroke="var(--visor)" strokeWidth={1.5} />
          <path d={`M${s(0.006)} ${-s(0.003)}A${s(0.0065)} ${s(0.0065)} 0 1 0 ${s(0.0055)} ${s(0.004)}`} fill="none" stroke="var(--mat)" strokeWidth={2} strokeLinecap="round" />
        </g>,
      )}
      {from(
        6,
        <g>
          <path d={`M${x(0.095 * Math.cos(0.8))} ${y(0.095 * Math.sin(0.8))}A${s(0.095)} ${s(0.095)} 0 0 1 ${x(0.095 * Math.cos(0.8))} ${y(-0.095 * Math.sin(0.8))}`} fill="none" stroke="var(--tyre)" strokeWidth={s(0.011)} strokeLinecap="round" />
          <circle cx={x(-0.062)} cy={y(0.046)} r={s(0.0085)} fill="var(--lamp-light)" stroke="var(--visor)" strokeWidth={2} />
        </g>,
      )}
      {from(
        4,
        <g transform={`translate(${x(0.005)} ${y(0)})`}>
          <circle cy={3} r={s(0.021)} fill="var(--wall-edge)" />
          <circle r={s(0.021)} fill="var(--wall)" />
          <circle r={s(0.012)} fill="none" stroke="var(--cyan)" strokeWidth={3} />
        </g>,
      )}
      {from(9, <ArmGlyph points={[{ x: 0.005, y: 0 }, { x: 0.045, y: -0.08 }, { x: 0.005, y: -0.145 }]} thickness={s(0.022)} mount={false} shadow gripper={0.8} />)}
      {from(10, <Network x={x(-0.185)} y={y(0.105)} s={s(0.01)} />)}
      <circle cx={x(part.at[0])} cy={y(part.at[1])} r={s(part.r)} fill="none" stroke="var(--mat)" strokeWidth={8} />
      <circle cx={x(part.at[0])} cy={y(part.at[1])} r={s(part.r)} fill="none" stroke="var(--yellow)" strokeWidth={4.5} data-ring />
    </g>
  );
}

/** Chapter 10's small network on a card, tied to the rover it steers. */
function Network({ x, y, s }: { x: number; y: number; s: number }) {
  const layers = [
    [-2, 0, 2],
    [-3, -1, 1, 3],
    [0],
  ].map((ys, i) => ys.map((ny) => ({ x: (i - 1) * 3 * s, y: ny * s })));
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${3 * s} ${3 * s}L${11 * s} ${7 * s}`} stroke="var(--accent)" strokeWidth={4} strokeLinecap="round" strokeDasharray="1 8" />
      <rect x={-4.7 * s} y={-4.1 * s} width={9.4 * s} height={8.2 * s} rx={1.2 * s} fill="var(--accent-edge)" transform="translate(0 4)" />
      <rect x={-4.7 * s} y={-4.1 * s} width={9.4 * s} height={8.2 * s} rx={1.2 * s} fill="var(--mat)" stroke="var(--accent)" strokeWidth={3} />
      {layers.slice(0, -1).flatMap((layer, i) => layer.flatMap((a, j) => layers[i + 1].map((b, k) => <line key={`${i} ${j} ${k}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent)" strokeWidth={1.5} opacity={0.5} />)))}
      {layers.flat().map((n, i) => (
        <circle key={i} cx={n.x} cy={n.y} r={0.72 * s} fill="var(--accent)" />
      ))}
    </g>
  );
}
