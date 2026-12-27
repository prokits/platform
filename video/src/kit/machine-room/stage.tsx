import type { Caption } from "@remotion/captions";
import type { ReactNode } from "react";
import { Canvas } from "../layout";
import { c, font } from "../theme";
import type { Point } from "../motion";

// Light stage tokens from globals.css. Keep the legacy film palette intact.
export const room = {
  ...c,
  stage: "#e7ebfb",
  matEdge: "#c5cdee",
  wall: "#2a3157",
  wallEdge: "#1b2040",
  crate: "#f1bd72",
  crateEdge: "#d6963d",
  crateTape: "#fae0b1",
  shadow: "rgb(27 32 64 / 0.17)",
  mark: "rgb(255 213 46 / 0.62)",
  panel: "#111634",
  panelRaised: "#1b2149",
  panelInk: "#f2f4ff",
  panelCyan: "#52d6ea",
  eye: "#e6fbff",
  red: "#cc2c3b",
  redEdge: "#a82832",
  green: "#007c41",
  greenEdge: "#0b6336",
  orange: "#c03f00",
  cyan: "#00768a",
};
export type Placement = Point & { progress?: number };
export function Place({
  x,
  y,
  progress = 1,
  children,
}: Placement & { children: ReactNode }) {
  return (
    <g
      transform={`translate(${x} ${y + 18 * (1 - progress)})`}
      opacity={progress}
    >
      {children}
    </g>
  );
}

export function Solid({
  face,
  edge,
  shape,
  depth = 10,
  shadow = 9,
}: {
  face: string;
  edge: string;
  shape: ReactNode;
  depth?: number;
  shadow?: number;
}) {
  return (
    <>
      {shadow > 0 && (
        <g fill={room.shadow} transform={`translate(0 ${depth + shadow})`}>
          {shape}
        </g>
      )}
      <g fill={edge} transform={`translate(0 ${depth})`}>
        {shape}
      </g>
      <g fill={face}>{shape}</g>
    </>
  );
}

export function Lettering({
  x,
  y,
  size = 46,
  colour = room.ink,
  style = "code",
  align = "middle",
  children,
}: Point & {
  size?: number;
  colour?: string;
  style?: keyof typeof font;
  align?: "start" | "middle" | "end";
  children: ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      fill={colour}
      fontFamily={font[style]}
      fontWeight={style === "code" ? 500 : style === "title" ? 800 : 600}
      fontSize={size}
      textAnchor={align}
      dominantBaseline="central"
      xmlSpace="preserve"
    >
      {children}
    </text>
  );
}

// Coordinates are stage pixels. The header reserves y 0..164, captions 896..1080.
export function MachineRoom({
  title,
  children,
  progress = 1,
}: {
  title: string;
  children: ReactNode;
  progress?: number;
}) {
  return (
    <Canvas opacity={progress}>
      <rect width={1920} height={1080} fill={room.stage} />
      <rect width={1920} height={164} fill={room.bg} />
      <Lettering x={96} y={81} size={57} style="title" align="start">
        {title}
      </Lettering>
      {children}
    </Canvas>
  );
}

export function CaptionBand({
  cues,
  frame,
  code = [],
}: {
  code?: string[];
  cues: Caption[];
  frame: number;
}) {
  const cue = cues.find(
    ({ startMs, endMs }) =>
      frame >= Math.round(startMs * 0.03) && frame < Math.round(endMs * 0.03),
  );
  const lines = cue?.text.split("\n") ?? [];
  return (
    <g>
      <rect y={896} width={1920} height={184} fill={room.bg} />
      {lines.map((line, i) => (
        <Lettering
          key={i}
          x={960}
          y={986 + (i - (lines.length - 1) / 2) * 68}
          size={56}
          style="body"
        >
          {line.split(/(\s+)/).map((word, j) => {
            const token = word.replace(/[.,]$/, "");
            return code.includes(token) ? (
              <tspan
                key={j}
                fontFamily={font.code}
                fontWeight={500}
                fontSize={52}
              >
                {word}
              </tspan>
            ) : (
              word
            );
          })}
        </Lettering>
      ))}
    </g>
  );
}

export function Terminal({
  command,
  typed = 1,
  prompt = "$",
  output = [],
  width = 960,
  size = 48,
  cursor = typed < 1,
  cursorRow = 0,
  ...place
}: Placement & {
  command: string;
  typed?: number;
  prompt?: string;
  output?: string[];
  width?: number;
  size?: number;
  cursor?: boolean;
  cursorRow?: number;
}) {
  const chars = command.slice(0, Math.floor(typed * command.length));
  const start = 36 + size * 0.6 * (prompt.length + 1);
  const step = size * 1.36;
  const cursorX =
    cursorRow === 0
      ? start + chars.length * size * 0.6
      : 36 + (output[cursorRow - 1]?.length ?? 0) * size * 0.6;
  return (
    <Place {...place}>
      <Solid
        shape={
          <rect width={width} height={102 + step * output.length} rx={25} />
        }
        face={room.panel}
        edge={room.wall}
        depth={8}
        shadow={6}
      />
      <Lettering
        x={36}
        y={50}
        size={size}
        colour={room.panelCyan}
        align="start"
      >
        {prompt}
      </Lettering>
      <Lettering
        x={start}
        y={50}
        size={size}
        colour={room.panelInk}
        align="start"
      >
        {chars}
      </Lettering>
      {cursor && (
        <rect
          x={cursorX + 3}
          y={50 + step * cursorRow - size * 0.5}
          width={size * 0.5}
          height={size}
          rx={3}
          fill={room.panelCyan}
        />
      )}
      {output.map((line, i) => (
        <Lettering
          key={i}
          x={36}
          y={50 + step * (i + 1)}
          size={size}
          colour={room.panelInk}
          align="start"
        >
          {line}
        </Lettering>
      ))}
    </Place>
  );
}

export function Socket({ x, y, progress = 1 }: Placement) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={progress}>
      <circle r={20} cy={4} fill={room.shadow} />
      <circle r={20} fill={room.wall} />
      <circle r={11} fill={room.cyan} />
    </g>
  );
}

// Follow this same quadratic when carrying a byte along a cable.
export function cordPoint(a: Point, b: Point, t: number, sag = 44) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t + 4 * sag * t * (1 - t),
  };
}
export function Cord({
  a,
  b,
  progress = 1,
  cut = 0,
  recoil = 30,
  sag = 44,
  width = 15,
  colour = room.cyan,
}: {
  a: Point;
  b: Point;
  progress?: number;
  cut?: number;
  recoil?: number;
  sag?: number;
  width?: number;
  colour?: string;
}) {
  if (progress <= 0 || cut >= 1) return null;
  // After a cut each end drops and recoils towards its socket.
  const section = (from: number, to: number, drop: number) => {
    const p = cordPoint(a, b, from, sag),
      q = cordPoint(a, b, to, sag);
    const mid = cordPoint(a, b, (from + to) / 2, sag);
    return `M${p.x} ${p.y} Q${mid.x} ${mid.y + sag * (to - from) ** 2 + drop} ${q.x} ${q.y + drop}`;
  };
  const length = 0.5 * (1 - cut),
    drop = recoil * Math.sin(cut * Math.PI);
  const path =
    cut === 0
      ? section(0, progress, 0)
      : section(0, length, drop) + section(1, 1 - length, drop);
  return (
    <g
      fill="none"
      strokeLinecap="round"
      strokeWidth={width}
      opacity={1 - cut ** 3}
    >
      <path d={path} stroke={room.shadow} transform="translate(0 9)" />
      <path d={path} stroke={room.wallEdge} transform="translate(0 3)" />
      <path d={path} stroke={colour} />
    </g>
  );
}
