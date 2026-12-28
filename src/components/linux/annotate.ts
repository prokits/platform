/** The geometry of <AnnotatedOutput>: which characters belong to a part, and where its name and arrow go. */

/** Characters `from` up to but not including `to` of one line. */
export type Mark = { name: string; row: number; from: number; to: number };
export type Band = { name: string; top: number; bottom: number; from: number; to: number };
export type Arrow = { name: string; left: number; top: number; line: string; head: string };

/** Output with its parts between guillemets, `«size:4096»`, taken apart into plain lines and what each part covers. */
export function readMarks(marked: string): { lines: string[]; marks: Mark[] } {
  const marks: Mark[] = [];
  const lines = marked.replace(/^\n|\n$/g, "").split("\n").map((text, row) => {
    let line = "";
    // A tab goes to the next column that can be divided by eight, as it does in a terminal.
    const add = (piece: string) => {
      for (const char of piece) line += char === "\t" ? " ".repeat(8 - (line.length % 8)) : char;
    };
    let at = 0;
    for (const hit of text.matchAll(/«([\w-]+):([^»]*)»/g)) {
      add(text.slice(at, hit.index));
      const from = line.length;
      add(hit[2]);
      marks.push({ name: hit[1], row, from, to: line.length });
      at = hit.index + hit[0].length;
    }
    add(text.slice(at));
    return line;
  });
  return { lines, marks };
}

/** Marks of one name on lines that follow each other, as one box: a column. */
export function bandsOf(marks: Mark[]): Band[] {
  const bands: Band[] = [];
  for (const mark of marks) {
    const above = bands.find((band) => band.name === mark.name && band.bottom === mark.row - 1 && band.from < mark.to && mark.from < band.to);
    if (above) Object.assign(above, { bottom: mark.row, from: Math.min(above.from, mark.from), to: Math.max(above.to, mark.to) });
    else bands.push({ name: mark.name, top: mark.row, bottom: mark.row, from: mark.from, to: mark.to });
  }
  return bands;
}

/** Whether an arrow can come up to each part from below without crossing other text. */
export function columnsClear(lines: string[], bands: Band[]): boolean {
  const last = new Map(bands.map((band) => [band.name, band]));
  return [...last.values()].every((band) => {
    const middle = Math.floor((band.from + band.to - 1) / 2);
    return lines.slice(band.bottom + 1).every((line) => line.slice(Math.max(0, middle - 1), middle + 2).trim() === "");
  });
}

/** For each part the place behind it where its name can stand, if every part ends its line and no two share one. */
export function lineEnds(lines: string[], bands: Band[]): LineEnd[] | null {
  const ends: LineEnd[] = [];
  for (const name of new Set(bands.map((band) => band.name))) {
    const band = bands.find((one) => {
      const rest = lines.slice(one.top, one.bottom + 1).map((line) => line.slice(one.to).trim());
      const row = (one.top + one.bottom) / 2;
      return one.name === name && rest.every((text) => /^[")}\],;]{0,2}$/.test(text)) && !ends.some((other) => Math.abs(other.row - row) < 1);
    });
    if (!band) return null;
    ends.push({ name, row: (band.top + band.bottom) / 2, end: Math.max(...lines.slice(band.top, band.bottom + 1).map((line) => line.trimEnd().length)) });
  }
  return ends;
}

export type LineEnd = { name: string; row: number; end: number };

/** Room for the arrow between the end of a line and a name beside it. */
const REACH = 40;
/** Names beside shorter lines move this much to the right at most, to stand under each other. */
const SLACK = 90;

/** Names behind the lines, with an arrow back to each part. Tries smaller letters before it gives up. */
export function beside(ends: LineEnd[], cols: number, widths: Record<string, number>, width: number, line: number, advance: number): { size: number; arrows: Arrow[] } | null {
  for (const size of [15, 14, 13, 12.5]) {
    const step = size * advance;
    const longest = Math.max(...ends.map((one) => one.end)) * step;
    if (cols * step > width || ends.some((one) => one.end * step + REACH + (widths[one.name] ?? 0) > width)) continue;
    return {
      size,
      arrows: ends.map(({ name, row, end }, i) => {
        const left = Math.min(longest + REACH, end * step + REACH + SLACK, width - (widths[name] ?? 0));
        const y = (row + 0.5) * line * size;
        return { name, left: Math.round(left), top: Math.round(y - 12), ...back(left - 7, end * step + 7, y, i) };
      }),
    };
  }
  return null;
}

/** A line from the right to the left, a little bent. */
function back(x: number, tipX: number, y: number, nth: number): { line: string; head: string } {
  const bend = Math.min(5, (x - tipX) * 0.14) * (nth % 2 === 0 ? 1 : -1);
  const c1 = [x - (x - tipX) * 0.35, y + bend] as const;
  const c2 = [tipX + (x - tipX) * 0.4, y + bend * 0.9] as const;
  const along = Math.atan2(c2[1] - y, c2[0] - tipX);
  const stroke = (turn: number, length: number) => `${n(tipX + Math.cos(along + turn) * length)} ${n(y + Math.sin(along + turn) * length)}`;
  return { line: `M${n(x)} ${n(y)}C${c1.map(n).join(" ")} ${c2.map(n).join(" ")} ${n(tipX)} ${n(y)}`, head: `M${stroke(-0.6, 8)}L${n(tipX)} ${n(y)}L${stroke(0.55, 8.5)}` };
}

const FIRST = 32;
const LANE = 27;
const HEIGHT = 26;
const GAP = 9;
/** Room on both sides of an arrow where it passes a name. */
const CLEAR = 5;
const LANES = [0, 1, 2, 3, 4];
/** How far a name may stand from the middle of its column, in pixels. */
const SHIFTS = [0, 8, -8, 16, -16, 24, -24, 32, -32, 41, -41, 50, -50];
/** Of the ways that have the last three names in the same rows, how many are followed further. */
const KEPT = 2;

type Wanted = { name: string; x: number; width: number };
type Spot = { lane: number; left: number; start: number };
type Try = { cost: number; spots: Spot[] };

/**
 * Names under their columns, in as few rows as will do: no name over another, and no arrow through a name that stands
 * higher. A search from left to right that keeps the best few ways of each kind.
 */
export function place(wanted: Wanted[], width: number): Placed {
  // Asked again and again while a page settles, mostly with the same numbers.
  const key = JSON.stringify([Math.round(width), wanted.map((one) => [one.name, Math.round(one.x), one.width])]);
  if (!placed.has(key)) placed.set(key, search(wanted, width));
  return placed.get(key) ?? null;
}

type Placed = { arrows: Arrow[]; height: number } | null;
const placed = new Map<string, Placed>();

function search(wanted: Wanted[], width: number): Placed {
  const order = wanted.map((_, i) => i).sort((a, b) => wanted[a].x - wanted[b].x);
  let tries: Try[] = [{ cost: 0, spots: [] }];
  for (const index of order) {
    const { x, width: w } = wanted[index];
    const next: Try[] = [];
    for (const before of tries) {
      for (const lane of LANES) {
        for (const shift of SHIFTS) {
          const left = Math.min(Math.max(0, x - w / 2 + shift), Math.max(0, width - w));
          const start = Math.min(Math.max(x, left + Math.min(10, w / 2)), left + w - Math.min(10, w / 2));
          const spot = { lane, left, start };
          const free = before.spots.every((other, i) => {
            const theirs = wanted[order[i]];
            if (other.lane === lane) return other.left + theirs.width + GAP <= left || left + w + GAP <= other.left;
            const [high, wide, low, tip] = other.lane < lane ? [other, theirs.width, spot, x] : [spot, w, other, theirs.x];
            const near = Math.min(low.start, tip) - CLEAR;
            const far = Math.max(low.start, tip) + CLEAR;
            return high.left + wide < near || far < high.left;
          });
          if (free) next.push({ cost: before.cost + lane * 26 + Math.abs(left + w / 2 - x) * 0.6, spots: [...before.spots, spot] });
        }
      }
    }
    if (next.length === 0) return null;
    const kinds = new Map<string, number>();
    tries = next
      .sort((a, b) => a.cost - b.cost)
      .filter(({ spots }) => {
        const kind = spots.slice(-3).map((spot) => spot.lane).join();
        const seen = kinds.get(kind) ?? 0;
        kinds.set(kind, seen + 1);
        return seen < KEPT;
      });
  }
  const { spots } = tries[0];
  const depth = Math.max(...spots.map((spot) => spot.lane));
  return {
    arrows: spots.map((spot, i) => ({ name: wanted[order[i]].name, left: Math.round(spot.left), top: FIRST + spot.lane * LANE, ...draw(spot.start, FIRST + spot.lane * LANE - 1, wanted[order[i]].x, 5, i) })),
    height: FIRST + depth * LANE + HEIGHT,
  };
}

const n = (value: number) => value.toFixed(1);

/** A line as a pen would draw it, a little bent, with a head of two strokes. */
function draw(x: number, y: number, tipX: number, tipY: number, nth: number): { line: string; head: string } {
  const side = Math.abs(tipX - x) > 4 ? Math.sign(tipX - x) : nth % 2 === 0 ? 1 : -1;
  const bend = Math.min(9, (y - tipY) * 0.22) * side;
  const from = [x - bend * 0.35, y] as const;
  const c1 = [x - bend, y - (y - tipY) * 0.4] as const;
  const c2 = [tipX - bend * 0.8, tipY + (y - tipY) * 0.42] as const;
  const along = Math.atan2(c2[1] - tipY, c2[0] - tipX);
  const stroke = (turn: number, length: number) => `${n(tipX + Math.cos(along + turn) * length)} ${n(tipY + Math.sin(along + turn) * length)}`;
  return {
    line: `M${from.map(n).join(" ")}C${c1.map(n).join(" ")} ${c2.map(n).join(" ")} ${n(tipX)} ${n(tipY)}`,
    head: `M${stroke(-0.62, 8.5)}L${n(tipX)} ${n(tipY)}L${stroke(0.55, 9)}`,
  };
}
