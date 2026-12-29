import type { ReactNode } from "react";

/*
 * The machine room, for the history figures: solid things on a flat backdrop, lit from above. Each shows a strip of its
 * near side in its edge colour and casts a short hard shadow (docs/curriculum/linux/media.md, section 1).
 */

const DEPTH = 9;

type Box = { x: number; y: number; w: number; h: number };

/** A solid block: its shadow, its near side and its face. */
export function Block({ x, y, w, h, r = 14, face, edge, depth = DEPTH, shadow = true, children }: Box & { r?: number; face: string; edge: string; depth?: number; shadow?: boolean; children?: ReactNode }) {
  return (
    <g>
      {shadow && <rect x={x + 3} y={y + depth} width={w - 6} height={h + 7} rx={r} fill="var(--scene-shadow)" />}
      <rect x={x} y={y} width={w} height={h + depth} rx={r} fill={edge} />
      <rect x={x} y={y} width={w} height={h} rx={r} fill={face} />
      {children}
    </g>
  );
}

/** The kernel: the navy slab everything stands on. */
export function Slab(box: Box) {
  return <Block {...box} r={16} face="var(--wall)" edge="var(--wall-edge)" depth={12} />;
}

const TONES = {
  studied: { face: "var(--accent)", edge: "var(--accent-edge)", ink: "var(--on-accent)" },
  other: { face: "var(--raised)", edge: "var(--line-strong)", ink: "var(--ink)" },
} as const;

/** A process, with its name on it. The one being followed is blue. */
export function Process({ name, tone, size = 19, children, ...box }: Box & { name: string[]; tone: keyof typeof TONES; size?: number; children?: ReactNode }) {
  const { face, edge, ink } = TONES[tone];
  const top = box.y + box.h / 2 - ((name.length - 1) * size * 1.15) / 2;
  return (
    <Block {...box} face={face} edge={edge}>
      {children ?? <Words lines={name} x={box.x + box.w / 2} y={top} size={size} fill={ink} />}
    </Block>
  );
}

export function Words({ lines, x, y, size, fill, mono = false, anchor = "middle", weight = 700 }: { lines: string[]; x: number; y: number; size: number; fill: string; mono?: boolean; anchor?: "start" | "middle" | "end"; weight?: number }) {
  return (
    <text x={x} textAnchor={anchor} dominantBaseline="central" fill={fill} fontSize={size} fontWeight={weight} fontFamily={mono ? "var(--font-mono)" : "var(--font-sans)"}>
      {lines.map((line, i) => (
        <tspan key={line} x={x} y={y + i * size * 1.15}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/** A disk: a low drum, cardboard-coloured as everything that holds files is. */
export function Disk({ x, y, w }: { x: number; y: number; w: number }) {
  const ry = w * 0.17;
  return (
    <g>
      <ellipse cx={x + w / 2} cy={y + ry * 2.7} rx={w / 2} ry={ry} fill="var(--scene-shadow)" />
      <path d={`M${x} ${y + ry} v${ry * 1.3} a${w / 2} ${ry} 0 0 0 ${w} 0 v${-ry * 1.3} z`} fill="var(--crate-edge)" />
      <ellipse cx={x + w / 2} cy={y + ry} rx={w / 2} ry={ry} fill="var(--crate)" />
      <ellipse cx={x + w / 2} cy={y + ry} rx={w / 7} ry={ry / 3.4} fill="var(--crate-tape)" />
    </g>
  );
}
