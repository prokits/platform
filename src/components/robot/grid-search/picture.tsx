"use client";

import type { Vec2 } from "@/lib/math/vec";
import type { World as SimWorld } from "@/lib/sim";
import { useWorld } from "@/components/stage";
import { type Cell, type GridMap, type GridSearcher, toXY } from "./model";

/** What the found cells have written in them. */
export type CellNumbers = "none" | "steps" | "steps+guess" | "order";

/** A number as a cell shows it: whole when it is whole, one decimal when a diagonal step made it not. */
const brief = (value: number): string => (Math.abs(value - Math.round(value)) < 1e-9 ? String(Math.round(value)) : value.toFixed(1));

/** The smallest cell, in pixels, that can hold a number and still be read. */
const READABLE = 19;

/**
 * A room for a grid written out by hand: the right size, with a piece of wall for every run of blocked cells, so the
 * small room is drawn in the same hand as the flat.
 */
export function roomFromMap(map: GridMap): SimWorld {
  const obstacles: SimWorld["obstacles"] = [];
  const used = map.rows.map((row) => Array.from(row, () => false));
  const blocked = (col: number, row: number) => map.rows[row]?.[col] === "#";
  const add = (col: number, row: number, cols: number, rows: number) => {
    obstacles.push({ kind: "rect", x: map.left + (col + cols / 2) * map.cell, y: map.top - (row + rows / 2) * map.cell, w: cols * map.cell, h: rows * map.cell });
    for (let r = row; r < row + rows; r++) for (let c = col; c < col + cols; c++) used[r][c] = true;
  };
  // Runs along a row first, then what is left in runs down a column.
  for (let row = 0; row < map.count; row++) {
    for (let col = 0; col < map.cols; col++) {
      if (!blocked(col, row) || used[row][col]) continue;
      let end = col;
      while (blocked(end + 1, row) && !used[row][end + 1]) end++;
      if (end > col) add(col, row, end - col + 1, 1);
    }
  }
  for (let col = 0; col < map.cols; col++) {
    for (let row = 0; row < map.count; row++) {
      if (!blocked(col, row) || used[row][col]) continue;
      let end = row;
      while (blocked(col, end + 1) && !used[end + 1][col]) end++;
      add(col, row, 1, end - row + 1);
    }
  }
  const w = map.cols * map.cell;
  const h = map.count * map.cell;
  return { bounds: { minX: map.left, maxX: map.left + w, minY: map.top - h, maxY: map.top }, obstacles, goals: [], start: { x: 0, y: 0, theta: 0 } };
}

/** The lines between cells, and a shade over the blocked ones: darker where something stands, lighter where growing closed a cell. */
export function GridLayer({ map, shade }: { map: GridMap; shade: boolean }) {
  const w = useWorld();
  const size = w.s(map.cell);
  const x0 = w.x(map.left);
  const y0 = w.y(map.top);
  let lines = "";
  for (let c = 0; c <= map.cols; c++) lines += `M${(x0 + c * size).toFixed(1)} ${y0.toFixed(1)}v${(map.count * size).toFixed(1)}`;
  for (let r = 0; r <= map.count; r++) lines += `M${x0.toFixed(1)} ${(y0 + r * size).toFixed(1)}h${(map.cols * size).toFixed(1)}`;
  let solid = "";
  let grown = "";
  for (let r = 0; r < map.count; r++) {
    for (let c = 0; c < map.cols; c++) {
      const mark = map.rows[r][c];
      if (mark === ".") continue;
      const d = `M${(x0 + c * size).toFixed(1)} ${(y0 + r * size).toFixed(1)}h${size.toFixed(1)}v${size.toFixed(1)}h${(-size).toFixed(1)}z`;
      if (mark === "#") solid += d;
      else grown += d;
    }
  }
  return (
    <g>
      {grown && <path d={grown} fill="var(--cell-grown)" data-grid-grown />}
      {shade && solid && <path d={solid} fill="var(--cell-blocked)" data-grid-blocked />}
      <path d={lines} fill="none" stroke="var(--cell-line)" strokeWidth={size < 9 ? 0.5 : 0.75} opacity={size < 9 ? 0.7 : 1} />
    </g>
  );
}

/** What a search has done so far: the cells it has checked and the frontier. */
export function SearchLayer({ searcher }: { searcher: GridSearcher }) {
  const w = useWorld();
  const map = searcher.map;
  const size = w.s(map.cell);
  const x0 = w.x(map.left);
  const y0 = w.y(map.top);
  const box = (key: number, inset = 0): string => {
    const [c, r] = searcher.cellOf(key);
    const s = size - 2 * inset;
    return `M${(x0 + c * size + inset).toFixed(1)} ${(y0 + r * size + inset).toFixed(1)}h${s.toFixed(1)}v${s.toFixed(1)}h${(-s).toFixed(1)}z`;
  };
  let checked = "";
  for (const key of searcher.order) checked += box(key, 0.5);
  const head = searcher.order.length > 0 && !searcher.done ? searcher.order[searcher.order.length - 1] : null;
  const frontier = searcher.frontier();
  let rings = "";
  const inset = size >= 14 ? 2 : 1;
  for (const key of frontier) rings += box(key, inset);

  return (
    <g>
      {checked && <path d={checked} fill="var(--violet)" opacity={0.2} data-grid-checked />}
      {head !== null && <path d={box(head, 0.5)} fill="var(--violet)" opacity={0.55} />}
      {/* Once the search is over the frontier is what it never got to: still there, but it steps back for the route. */}
      {rings && <path d={rings} fill="var(--cyan-soft)" stroke="var(--cyan)" strokeWidth={size >= 14 ? 2 : 1.25} strokeLinejoin="round" opacity={searcher.done ? 0.45 : 1} data-grid-frontier />}
    </g>
  );
}

/** A number in each cell a search has found. It goes over the route, with a light edge so that the line does not cross it out. */
export function CellNumbersLayer({ searcher, numbers }: { searcher: GridSearcher; numbers: CellNumbers }) {
  const w = useWorld();
  const map = searcher.map;
  const size = w.s(map.cell);
  const x0 = w.x(map.left);
  const y0 = w.y(map.top);
  const texts: { key: number; x: number; y: number; text: string; waiting: boolean }[] = [];
  if (numbers !== "none" && size >= READABLE) {
    const place = (key: number, text: string, waiting: boolean) => {
      const [c, r] = searcher.cellOf(key);
      texts.push({ key, x: x0 + (c + 0.5) * size, y: y0 + (r + 0.5) * size, text, waiting });
    };
    if (numbers === "order") searcher.order.forEach((key, i) => place(key, String(i + 1), false));
    else {
      for (const { key, steps, checked: done } of searcher.found()) {
        place(key, numbers === "steps" ? brief(steps) : `${brief(steps)}+${brief(searcher.guess(searcher.cellOf(key)))}`, !done);
      }
    }
  }
  const long = texts.some((t) => t.text.length > 3);
  const font = Math.min(15, size * (numbers === "steps+guess" ? (long ? 0.27 : 0.33) : 0.42));

  if (texts.length === 0) return null;
  return (
    <g fontSize={font} fontWeight={700} textAnchor="middle" stroke="var(--surface)" strokeWidth={searcher.done ? 4 : 0} strokeLinejoin="round" paintOrder="stroke" className="tabular select-none">
      {texts.map((t) => (
        <text key={t.key} x={t.x} y={t.y} dominantBaseline="central" fill={t.waiting ? "var(--cyan)" : "var(--ink)"}>
          {t.text}
        </text>
      ))}
    </g>
  );
}

function trace(w: ReturnType<typeof useWorld>, points: Vec2[]): string {
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${w.x(p.x).toFixed(1)} ${w.y(p.y).toFixed(1)}`).join("");
}

/** A route through the middles of its cells: yellow with a dark edge, so it shows on the mat and on the shaded cells alike. */
export function RouteLine({ points, ghost = false, tone = "yellow" }: { points: Vec2[]; ghost?: boolean; tone?: "yellow" | "violet" }) {
  const w = useWorld();
  if (points.length < 2) return null;
  const d = trace(w, points);
  if (ghost) return <path d={d} fill="none" stroke="var(--ink-3)" strokeWidth={2.5} strokeDasharray="1 6" strokeLinecap="round" strokeLinejoin="round" opacity={0.85} data-grid-ghost />;
  if (tone === "violet") return <path d={d} fill="none" stroke="var(--violet)" strokeWidth={3} strokeDasharray="1 6" strokeLinecap="round" strokeLinejoin="round" data-grid-way />;
  return (
    <g data-grid-route>
      <path d={d} fill="none" stroke="var(--wall-edge)" strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="var(--yellow)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** The start or the goal of a grid that has no rover and no pad: a lettered tile in its cell. */
export function Marker({ map, cell, letter, tone }: { map: GridMap; cell: Cell; letter: string; tone: "accent" | "yellow" }) {
  const w = useWorld();
  const size = w.s(map.cell);
  const at = w.p(toXY(map, cell));
  const side = Math.max(10, Math.min(size - 6, 34));
  const face = tone === "accent" ? "var(--accent)" : "var(--yellow)";
  const edge = tone === "accent" ? "var(--accent-edge)" : "var(--crate-edge)";
  return (
    <g>
      <rect x={at.x - side / 2} y={at.y - side / 2 + 2} width={side} height={side} rx={side * 0.26} fill={edge} />
      <rect x={at.x - side / 2} y={at.y - side / 2 - 1} width={side} height={side} rx={side * 0.26} fill={face} />
      {side >= 14 && (
        <text x={at.x} y={at.y - 1} textAnchor="middle" dominantBaseline="central" fontSize={side * 0.56} fontWeight={800} fill={tone === "accent" ? "var(--on-accent)" : "#3d2c00"} className="select-none">
          {letter}
        </text>
      )}
    </g>
  );
}

/** The cell the learner tapped: an outline, and a dot at its middle. */
export function PickedCell({ map, cell }: { map: GridMap; cell: Cell }) {
  const w = useWorld();
  const size = w.s(map.cell);
  const x = w.x(map.left) + cell[0] * size;
  const y = w.y(map.top) + cell[1] * size;
  return (
    <g data-grid-picked>
      <rect x={x} y={y} width={size} height={size} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={2.5} rx={2} />
      <circle cx={x + size / 2} cy={y + size / 2} r={Math.min(3.5, size / 4)} fill="var(--accent)" />
    </g>
  );
}
