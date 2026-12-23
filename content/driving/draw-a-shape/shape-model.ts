/**
 * The geometry of a planned shape: a closed outline of corners on a 0.1 m grid. No React in here.
 *
 * The plan is drawn in the rover's starting frame: corner 1 is (0, 0), where the rover starts, x runs the way it
 * first faces and y to its left. Corner 2 lies on the x axis, so the first side runs straight ahead. Every corner
 * stays inside a square of 2.4 m. With those rules a shape that does not cross itself is always walked
 * anticlockwise, so the inside of the shape is on the rover's left all the way round.
 */

export type Corner = { x: number; y: number };

/** The square the corners have to stay in, m. */
export const SIZE = 2.4;
/** Corners sit on a grid of this spacing, m. */
export const GRID = 0.1;
/** The shortest side the rover is asked to drive, m. */
export const MIN_SIDE = 0.3;
export const MIN_CORNERS = 3;
export const MAX_CORNERS = 8;
/** Where every plan starts. */
export const START: Corner = { x: 0, y: 0 };

/** Grid steps are whole numbers of tenths of a metre: comparing them as whole numbers avoids 0.30000000000000004. */
const tenths = (value: number): number => Math.round(value / GRID);
const fromTenths = (steps: number): number => steps / 10;
const same = (a: Corner, b: Corner): boolean => tenths(a.x) === tenths(b.x) && tenths(a.y) === tenths(b.y);

/** The grid point nearest a point, kept inside the square. */
export function snap(point: Corner): Corner {
  const limit = tenths(SIZE);
  const inside = (value: number) => fromTenths(Math.min(limit, Math.max(0, tenths(value))));
  return { x: inside(point.x), y: inside(point.y) };
}

/** Where corner `index` may go when it is dropped at `point`: on the grid, in the square, and on the x axis for corner 2. */
export function place(index: number, point: Corner): Corner {
  const snapped = snap(point);
  if (index === 0) return START;
  if (index === 1) return { x: Math.max(MIN_SIDE, snapped.x), y: 0 };
  return snapped;
}

/** True when no other corner already sits on this grid point. */
export function isFree(corners: readonly Corner[], point: Corner, except = -1): boolean {
  return corners.every((corner, i) => i === except || !same(corner, point));
}

/** How many sides the outline has: none for one corner, one for two, and from three corners on the shape closes. */
export function sideCount(corners: readonly Corner[]): number {
  return corners.length < 2 ? 0 : corners.length === 2 ? 1 : corners.length;
}

/** The corner after corner `i`, going round. */
const after = (corners: readonly Corner[], i: number): number => (i + 1) % corners.length;
const before = (corners: readonly Corner[], i: number): number => (i - 1 + corners.length) % corners.length;

/** Length of the side that leaves corner `i`, m. */
export function sideLength(corners: readonly Corner[], i: number): number {
  const a = corners[i];
  const b = corners[after(corners, i)];
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** All the way round the outline, m. */
export function perimeter(corners: readonly Corner[]): number {
  let total = 0;
  for (let i = 0; i < sideCount(corners); i++) total += sideLength(corners, i);
  return total;
}

/**
 * How far the path turns at corner `i`, in degrees: positive to the left, negative to the right, from -180 to 180.
 * This is the number `turn()` needs. The planner never shows it.
 */
export function turnAt(corners: readonly Corner[], i: number): number {
  const a = corners[before(corners, i)];
  const b = corners[i];
  const c = corners[after(corners, i)];
  const into = Math.atan2(b.y - a.y, b.x - a.x);
  const out = Math.atan2(c.y - b.y, c.x - b.x);
  let turn = ((out - into) * 180) / Math.PI;
  while (turn > 180) turn -= 360;
  while (turn <= -180) turn += 360;
  return turn;
}

/** The angle inside the shape at corner `i`, degrees, from 0 to 360. More than 180 is a corner that points inward. */
export function insideAngle(corners: readonly Corner[], i: number): number {
  return 180 - turnAt(corners, i);
}

/* -------------------------------------------------------------------------- */
/*  What is wrong with a plan                                                 */
/* -------------------------------------------------------------------------- */

export type Problem = {
  kind: "few" | "many" | "start" | "axis" | "outside" | "short" | "straight" | "back" | "cross";
  /** One sentence for the learner. */
  text: string;
  /** Corners to mark in the picture, as indexes. */
  corners: number[];
  /** Sides to mark in the picture: the index of the corner each one leaves. */
  sides: number[];
};

const cross = (o: Corner, a: Corner, b: Corner): number => (tenths(a.x) - tenths(o.x)) * (tenths(b.y) - tenths(o.y)) - (tenths(a.y) - tenths(o.y)) * (tenths(b.x) - tenths(o.x));
const within = (a: Corner, b: Corner, p: Corner): boolean =>
  Math.min(tenths(a.x), tenths(b.x)) <= tenths(p.x) && tenths(p.x) <= Math.max(tenths(a.x), tenths(b.x)) && Math.min(tenths(a.y), tenths(b.y)) <= tenths(p.y) && tenths(p.y) <= Math.max(tenths(a.y), tenths(b.y));

/** Do the stretches a-b and c-d touch or cross? Exact, because grid points are whole tenths. */
function segmentsMeet(a: Corner, b: Corner, c: Corner, d: Corner): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return (d1 === 0 && within(c, d, a)) || (d2 === 0 && within(c, d, b)) || (d3 === 0 && within(a, b, c)) || (d4 === 0 && within(a, b, d));
}

const name = (i: number): string => `corner ${i + 1}`;
const sideName = (corners: readonly Corner[], i: number): string => `the side from corner ${i + 1} to corner ${after(corners, i) + 1}`;
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Everything that keeps a plan from being driven, most basic first. An empty list means the plan is ready. */
export function problems(corners: readonly Corner[]): Problem[] {
  const found: Problem[] = [];
  const n = corners.length;
  if (n === 0 || !same(corners[0], START)) found.push({ kind: "start", text: "Corner 1 must be at (0, 0), where the rover starts.", corners: [0], sides: [] });
  if (n < MIN_CORNERS) {
    const missing = MIN_CORNERS - n;
    found.push({ kind: "few", text: `A shape needs at least ${MIN_CORNERS} corners. Add ${missing} more.`, corners: [], sides: [] });
  }
  if (n > MAX_CORNERS) found.push({ kind: "many", text: `Your shape has ${n} corners. The limit is ${MAX_CORNERS}: remove ${n - MAX_CORNERS}.`, corners: [], sides: [] });
  if (n > 1 && (tenths(corners[1].y) !== 0 || tenths(corners[1].x) <= 0)) found.push({ kind: "axis", text: "Corner 2 must lie on the x axis, so the first side runs straight ahead.", corners: [1], sides: [] });
  corners.forEach((corner, i) => {
    const out = tenths(corner.x) < 0 || tenths(corner.y) < 0 || tenths(corner.x) > tenths(SIZE) || tenths(corner.y) > tenths(SIZE);
    if (out) found.push({ kind: "outside", text: `${cap(name(i))} is outside the ${SIZE} m square.`, corners: [i], sides: [] });
  });
  for (let i = 0; i < sideCount(corners); i++) {
    const length = sideLength(corners, i);
    if (length < MIN_SIDE - 1e-9) found.push({ kind: "short", text: `${cap(sideName(corners, i))} is ${length.toFixed(2)} m. Make it at least ${MIN_SIDE} m.`, corners: [], sides: [i] });
  }
  if (n < MIN_CORNERS) return found;
  for (let i = 0; i < n; i++) {
    // Two sides that share this corner and lie along one line: the corner is no corner, or the outline doubles back.
    const a = corners[before(corners, i)];
    const b = corners[i];
    const c = corners[after(corners, i)];
    if (same(a, b) || same(b, c) || cross(a, b, c) !== 0) continue;
    const ahead = (tenths(b.x) - tenths(a.x)) * (tenths(c.x) - tenths(b.x)) + (tenths(b.y) - tenths(a.y)) * (tenths(c.y) - tenths(b.y)) > 0;
    if (ahead) found.push({ kind: "straight", text: `${cap(name(i))} is in the middle of a straight line, so it is not a corner. Move it or remove it.`, corners: [i], sides: [] });
    else found.push({ kind: "back", text: `At ${name(i)} the outline doubles back over the side before it. Move it.`, corners: [i], sides: [] });
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      // Sides next to each other share a corner and are dealt with above.
      if (after(corners, j) === i) continue;
      if (segmentsMeet(corners[i], corners[after(corners, i)], corners[j], corners[after(corners, j)])) {
        found.push({ kind: "cross", text: `${cap(sideName(corners, i))} crosses ${sideName(corners, j)}. Move a corner so the outline does not cross itself.`, corners: [], sides: [i, j] });
      }
    }
  }
  return found;
}

/** A plan the rover can be asked to draw: 3 to 8 corners and nothing wrong with it. */
export function isValid(corners: readonly Corner[]): boolean {
  return problems(corners).length === 0;
}

/* -------------------------------------------------------------------------- */
/*  A plan as text                                                            */
/* -------------------------------------------------------------------------- */

/** 0 is written "0", everything else with one decimal: (0, 0), (1.2, 0), (1.0, 1.6). */
const coordinate = (value: number): string => (tenths(value) === 0 ? "0" : fromTenths(tenths(value)).toFixed(1));

export function cornerText(corner: Corner): string {
  return `(${coordinate(corner.x)}, ${coordinate(corner.y)})`;
}

/** The plan as a line of Python: `corners = [(0, 0), (1.2, 0), (0.6, 0.8)]`. */
export function toPython(corners: readonly Corner[]): string {
  return `corners = [${corners.map(cornerText).join(", ")}]`;
}

/** A number without trailing zeros, to at most `places` decimals: 90, 126.9, 0.85. */
const tidy = (value: number, places: number): string => String(Number(value.toFixed(places)));

/**
 * The program's `sides` list for a plan, one pair per side: how far to drive, then how far to turn at the corner
 * the side ends at. Lengths to the centimetre and turns to a tenth of a degree, which is closer than the rover drives.
 */
export function sidesAnswer(corners: readonly Corner[]): { metres: string; degrees: string }[] {
  return Array.from({ length: sideCount(corners) }, (_, i) => ({ metres: tidy(sideLength(corners, i), 2), degrees: tidy(turnAt(corners, after(corners, i)), 1) }));
}

/* -------------------------------------------------------------------------- */
/*  The floor the plan is drawn on, and how well a line follows it            */
/* -------------------------------------------------------------------------- */

/** Floor left clear round the shape, m: room for the rover's body and for a line that strays. */
const MARGIN = 0.4;
/** The floor is never smaller than this across, m, so a small shape does not fill the whole picture. */
const MIN_SPAN = 1.2;

export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

/** A walled floor that fits the plan, in the plan's own frame: the rover starts at (0, 0), facing along x. */
export function floorFor(corners: readonly Corner[]): Bounds {
  const span = (values: number[]): [number, number] => {
    const low = Math.min(0, ...values);
    const high = Math.max(0, ...values);
    const spare = Math.max(0, MIN_SPAN - (high - low)) / 2;
    // Whole tenths, so the floor's edge falls on a row of its dots.
    return [fromTenths(Math.floor(tenths(low - spare - MARGIN))), fromTenths(Math.ceil(tenths(high + spare + MARGIN)))];
  };
  const [minX, maxX] = span(corners.map((corner) => corner.x));
  const [minY, maxY] = span(corners.map((corner) => corner.y));
  return { minX, maxX, minY, maxY };
}

/** How far a point is from the piece of line between a and b, m. */
function toPiece(point: Corner, a: Corner, b: Corner): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  const u = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length2));
  return Math.hypot(point.x - (a.x + u * dx), point.y - (a.y + u * dy));
}

/** How far a point is from the closed outline, m. */
export function distanceToOutline(point: Corner, corners: readonly Corner[]): number {
  let best = Infinity;
  for (let i = 0; i < corners.length; i++) best = Math.min(best, toPiece(point, corners[i], corners[after(corners, i)]));
  return best;
}

/**
 * For a line the rover drew: how far apart the line and the outline get at their worst, and how far the line's end
 * is from its start, m. "Apart" is measured both ways, as the lab's own check does: the furthest the line strays
 * from the outline, and the furthest any part of the outline is from the line (a side that was never drawn).
 */
export function lineMiss(line: readonly Corner[], corners: readonly Corner[]): { off: number; gap: number } {
  if (line.length === 0 || corners.length === 0) return { off: 0, gap: 0 };
  // The line, with points closer together than 4 mm left out.
  const path: Corner[] = [];
  line.forEach((point, i) => {
    const last = path[path.length - 1];
    if (!last || i === line.length - 1 || Math.hypot(point.x - last.x, point.y - last.y) >= 0.004) path.push(point);
  });
  let off = 0;
  for (const point of path) off = Math.max(off, distanceToOutline(point, corners));
  // The outline, a point every centimetre.
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[after(corners, i)];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.01));
    for (let k = 0; k <= steps; k++) {
      const point = { x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps };
      let best = path.length === 1 ? Math.hypot(point.x - path[0].x, point.y - path[0].y) : Infinity;
      for (let j = 1; j < path.length && best > 1e-4; j++) best = Math.min(best, toPiece(point, path[j - 1], path[j]));
      off = Math.max(off, best);
    }
  }
  const first = path[0];
  const last = path[path.length - 1];
  return { off, gap: Math.hypot(last.x - first.x, last.y - first.y) };
}

/* -------------------------------------------------------------------------- */
/*  Shapes the course draws                                                   */
/* -------------------------------------------------------------------------- */

const shape = (...points: [number, number][]): Corner[] => points.map(([x, y]) => ({ x, y }));

export const EXAMPLES: { name: string; corners: Corner[] }[] = [
  { name: "Triangle", corners: shape([0, 0], [1.2, 0], [0.6, 0.8]) },
  { name: "House", corners: shape([0, 0], [1.2, 0], [1.2, 1.0], [0.6, 1.6], [0, 1.0]) },
  { name: "Arrowhead", corners: shape([0, 0], [1.6, 0], [0.6, 0.6], [0, 1.6]) },
  { name: "Crown", corners: shape([0, 0], [1.6, 0], [1.6, 1.0], [1.2, 0.6], [0.8, 1.0], [0.4, 0.6], [0, 1.0]) },
];

/** The shape the lab falls back on while the learner has no finished plan. */
export const HOUSE: Corner[] = EXAMPLES[1].corners;
