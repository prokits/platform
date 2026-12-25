"use client";

import { RoverGlyph, Stage, World, useWorld } from "@/components/stage";
import { DEFAULT_ROVER } from "@/lib/sim";
import { type Look, Person } from "./person";
import { Block, Parcel, Plant, WOOD, mixed } from "./things";

const GROUPS = [
  { who: "People who work beside it", ask: "Is it safe, and does it set their pace?" },
  { who: "People whose jobs change", ask: "What will they do now, and who asked them? In some warehouses robots carry the shelves, and people pick from them." },
  { who: "People nearby", ask: "Who answers for a delivery robot that knocks somebody over on a pavement?" },
  { who: "People at home", ask: "Who sees the map, and the pictures, that a robot vacuum makes?" },
] as const;

/** Half the picture's width and height, m. */
const W = 1.5;
const H = 1.05;

/** Step 5: one robot in the middle, and four rooms with somebody in each whom it concerns. */
export function FourGroups() {
  return (
    <Stage title="One robot, four groups of people" aspect={W / H} aspectMobile={W / H}>
      <World
        view={{ x: [-W, W], y: [-H, H] }}
        padding={0}
        grid={false}
        scaleBar={false}
        label="A blue rover seen from above, where four places meet. Top left, someone packs boxes at a bench. Top right, someone stands among warehouse shelves. Bottom left, someone walks a dog along a pavement. Bottom right, someone sits on a sofa at home."
      >
        <Places />
      </World>
    </Stage>
  );
}

/** The question each group should be able to ask, under the picture and numbered like it. */
export function FourQuestions() {
  return (
    <ol className="not-prose grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {GROUPS.map(({ who, ask }, i) => (
        <li key={who} className="flex gap-3">
          <span aria-hidden className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-bg">
            {i + 1}
          </span>
          <span className="min-w-0 text-[1.0625rem] leading-snug">
            <span className="block font-bold text-ink">{who}</span>
            <span className="mt-0.5 block text-ink-2">{ask}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Places() {
  const w = useWorld();
  const [x, y, s] = [w.x, w.y, w.s];
  const person = (cx: number, cy: number, heading: number, look: Look, wave = false, stride = 0) => <Person x={x(cx)} y={y(cy)} scale={s(0.0112)} heading={heading} look={look} wave={wave} stride={stride} />;
  const block = (cx: number, cy: number, width: number, height: number, paint: { top: string; side: string }, round = 0.02) => <Block x={x(cx)} y={y(cy)} w={s(width)} h={s(height)} round={s(round)} rise={s(0.03)} {...paint} />;
  const box = (cx: number, cy: number, size: number) => <Parcel x={x(cx)} y={y(cy)} size={s(size)} />;
  const sofa = { top: "var(--violet)", side: "color-mix(in oklab, var(--violet) 70%, black)" };
  const shelf = { top: "var(--wall)", side: "var(--wall-edge)" };
  return (
    <g>
      {/* four floors */}
      <rect x={x(-W)} y={y(H)} width={s(W)} height={s(H)} fill={mixed("cyan", 26)} />
      <rect x={x(0)} y={y(H)} width={s(W)} height={s(H)} fill={mixed("violet", 22)} />
      <rect x={x(-W)} y={y(0)} width={s(W)} height={s(H)} fill={mixed("green", 34)} />
      <rect x={x(0)} y={y(0)} width={s(W)} height={s(H)} fill={mixed("crate", 40)} />

      {/* 1: a packing bench, with somebody behind it */}
      {person(-0.84, 0.72, -Math.PI / 2 + 0.25, { skin: 3, hair: 0, wears: "orange" })}
      {block(-0.86, 0.32, 0.98, 0.27, WOOD)}
      {box(-1.2, 0.36, 0.18)}
      {box(-0.98, 0.35, 0.13)}
      {box(-0.55, 0.36, 0.18)}

      {/* 2: shelves with boxes, and somebody between them */}
      {block(0.86, 0.91, 1.0, 0.2, shelf)}
      {[0.48, 0.68, 0.92, 1.14].map((at, i) => (
        <g key={at}>{box(at, 0.93, i % 2 === 0 ? 0.15 : 0.12)}</g>
      ))}
      {block(1.02, 0.17, 0.76, 0.2, shelf)}
      {[0.78, 1.0, 1.24].map((at, i) => (
        <g key={at}>{box(at, 0.19, i % 2 === 0 ? 0.15 : 0.12)}</g>
      ))}
      {person(0.92, 0.57, -Math.PI / 2 - 0.45, { skin: 1, hair: 0, wears: "yellow", long: true })}

      {/* 3: a pavement beside grass, and a dog */}
      <rect x={x(-W)} y={y(-0.24)} width={s(W)} height={s(0.56)} fill={mixed("ink-4", 34)} />
      {[-1.25, -0.9, -0.55, -0.2].map((at) => (
        <line key={at} x1={x(at)} x2={x(at)} y1={y(-0.24)} y2={y(-0.8)} stroke="var(--mat)" strokeWidth={2} opacity={0.7} />
      ))}
      {[
        [-1.28, -0.1],
        [-0.72, -0.94],
        [-1.3, -0.95],
      ].map(([tx, ty]) => (
        <g key={tx} transform={`translate(${x(tx)} ${y(ty)})`}>
          <circle cy={s(0.035)} r={s(0.11)} fill="var(--scene-shadow)" />
          <circle r={s(0.11)} fill="color-mix(in oklab, var(--green) 82%, var(--mat))" />
          <circle cx={-s(0.02)} cy={-s(0.025)} r={s(0.07)} fill="color-mix(in oklab, var(--green) 62%, var(--mat))" />
        </g>
      ))}
      <path d={`M${x(-0.73)} ${y(-0.7)}Q${x(-0.45)} ${y(-0.78)} ${x(-0.26)} ${y(-0.6)}`} fill="none" stroke="var(--red)" strokeWidth={Math.max(2, s(0.012))} />
      <Dog x={x(-0.4)} y={y(-0.57)} scale={s(0.0105)} />
      {person(-0.92, -0.5, 0, { skin: 0, hair: 3, wears: "violet" }, false, 0.8)}

      {/* 4: a sofa with somebody on it, a rug, a lamp and a plant */}
      <ellipse cx={x(0.86)} cy={y(-0.78)} rx={s(0.5)} ry={s(0.2)} fill={mixed("pink", 40)} />
      <ellipse cx={x(0.86)} cy={y(-0.78)} rx={s(0.42)} ry={s(0.14)} fill="none" stroke="var(--mat)" strokeWidth={3} opacity={0.7} />
      {block(0.86, -0.24, 0.84, 0.24, sofa, 0.07)}
      {block(0.86, -0.42, 0.8, 0.24, { ...sofa, top: mixed("violet", 82) }, 0.05)}
      {block(0.48, -0.36, 0.14, 0.4, sofa, 0.06)}
      {block(1.24, -0.36, 0.14, 0.4, sofa, 0.06)}
      {person(0.86, -0.4, -Math.PI / 2 - 0.3, { skin: 2, hair: 1, wears: "green", long: true }, true)}
      <circle cx={x(1.4)} cy={y(-0.62) + s(0.025)} r={s(0.075)} fill="var(--scene-shadow)" />
      <circle cx={x(1.4)} cy={y(-0.62)} r={s(0.075)} fill="var(--lamp-light)" />
      <circle cx={x(1.4)} cy={y(-0.62)} r={s(0.03)} fill="var(--mat)" />
      <Plant x={x(0.2)} y={y(-0.92)} r={s(0.09)} />

      {/* the walls between them, open in the middle, where the robot is */}
      {[
        [-W, 0, 0.92, 0],
        [0.58, 0, 0.92, 0],
        [0, H, 0, 0.5],
        [0, -0.55, 0, 0.5],
      ].map(([ax, ay, along, down]) => (
        <rect key={`${ax} ${ay}`} x={x(ax) - (down ? s(0.025) : 0)} y={y(ay) - (along ? s(0.025) : 0)} width={along ? s(along) : s(0.05)} height={down ? s(down) : s(0.05)} rx={s(0.015)} fill="var(--wall)" />
      ))}
      <circle cx={x(0)} cy={y(0)} r={s(0.34)} fill="var(--mat)" />
      <circle cx={x(0)} cy={y(0)} r={s(0.29)} fill="none" stroke="var(--mat-dot)" strokeWidth={2} />
      <RoverGlyph pose={{ x: 0, y: 0, theta: 0.5 }} params={{ ...DEFAULT_ROVER, bodyRadius: 0.22, wheelBase: 0.34, wheelRadius: 0.08, payload: true }} />
      {[
        [-1.38, 0.93],
        [1.38, 0.93],
        [-1.38, -0.68],
        [1.38, -0.93],
      ].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={x(cx)} cy={y(cy)} r={11.5} fill="var(--ink)" stroke="var(--mat)" strokeWidth={2} />
          <text x={x(cx)} y={y(cy) + 4.5} textAnchor="middle" fill="var(--bg)" className="text-xs font-bold">
            {i + 1}
          </text>
        </g>
      ))}
    </g>
  );
}

function Dog({ x, y, scale }: { x: number; y: number; scale: number }) {
  const coat = "var(--crate-edge)";
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cy={5} rx={17} ry={8} fill="var(--scene-shadow)" />
      <path d="M-15 0Q-24 -2 -26 -8" stroke={coat} strokeWidth={4} fill="none" strokeLinecap="round" />
      <ellipse cy={2} rx={16} ry={8} fill="color-mix(in oklab, var(--crate-edge) 70%, var(--wall-edge))" />
      <ellipse rx={16} ry={8} fill={coat} />
      <circle cx={17} r={7.5} fill={coat} />
      <ellipse cx={15} cy={-7} rx={4} ry={2.6} fill="var(--visor)" />
      <ellipse cx={15} cy={7} rx={4} ry={2.6} fill="var(--visor)" />
      <circle cx={25} r={2.4} fill="var(--visor)" />
    </g>
  );
}
