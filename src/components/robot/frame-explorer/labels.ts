/**
 * Where the labels on a picture go, so that none sits on another, on a line, or off the edge. Everything here is in
 * pixels, with y running down the screen, and nothing depends on React, so the placing can be checked in a test.
 *
 * Each label offers a few places it could go, best first. They are placed one at a time, each taking the place that
 * costs least given what is already there. A label keeps its first choice unless something is in the way, so labels
 * hold still while the learner drags, and move only when they have to.
 */

export type Px = { x: number; y: number };

/** A box, by its middle and its size. */
export type Box = { x: number; y: number; w: number; h: number };

export type Segment = { a: Px; b: Px; /** A dotted line is less of a problem to cross than a solid one. */ faint?: boolean };

export type Circle = { x: number; y: number; r: number };

export type LabelRequest = { key: string; w: number; h: number; /** Middles the label could take, best first. */ candidates: Px[] };

export type Clutter = { width: number; height: number; margin?: number; boxes?: Box[]; segments?: Segment[]; circles?: Circle[] };

/** The room a piece of label text takes, for the small semibold face the pictures use. */
export function textSize(text: string): { w: number; h: number } {
  return { w: Math.max(8, text.length * 6.7), h: 14 };
}

/**
 * Places beside the line from `a` to `b`: on the side `toward` points to, then on the other side, at each of the
 * fractions `ts` along it. The box clears the line by `gap`, whichever way the line runs.
 */
export function besideSegment(a: Px, b: Px, size: { w: number; h: number }, options: { toward: Px; ts?: number[]; gap?: number }): Px[] {
  const { toward, ts = [0.5, 0.3, 0.7], gap = 7 } = options;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  let nx: number;
  let ny: number;
  if (length < 1e-6) {
    const t = Math.hypot(toward.x, toward.y) || 1;
    nx = toward.x / t;
    ny = toward.y / t;
  } else {
    nx = -dy / length;
    ny = dx / length;
    if (nx * toward.x + ny * toward.y < 0) {
      nx = -nx;
      ny = -ny;
    }
  }
  // How far a box reaches in the direction of the normal: half its width when the line is upright, half its height when it is level.
  const reach = gap + (Math.abs(nx) * size.w) / 2 + (Math.abs(ny) * size.h) / 2;
  const at = (t: number, side: number): Px => ({ x: a.x + dx * t + nx * reach * side, y: a.y + dy * t + ny * reach * side });
  const [first, ...rest] = ts;
  return [at(first, 1), at(first, -1), ...rest.map((t) => at(t, 1)), ...rest.map((t) => at(t, -1))];
}

function boxesOverlap(p: Box, q: Box, slack = 1): boolean {
  return Math.abs(p.x - q.x) < (p.w + q.w) / 2 + slack && Math.abs(p.y - q.y) < (p.h + q.h) / 2 + slack;
}

/**
 * Whether a segment passes through a box (Liang–Barsky clipping). The box is taken a pixel smaller all round: text has a
 * little air about it, and a line that only brushes that air is no trouble.
 */
export function segmentHitsBox(segment: Segment, box: Box, slack = -1): boolean {
  const left = box.x - box.w / 2 - slack;
  const right = box.x + box.w / 2 + slack;
  const top = box.y - box.h / 2 - slack;
  const bottom = box.y + box.h / 2 + slack;
  const dx = segment.b.x - segment.a.x;
  const dy = segment.b.y - segment.a.y;
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, segment.a.x - left],
    [dx, right - segment.a.x],
    [-dy, segment.a.y - top],
    [dy, bottom - segment.a.y],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
  }
  return t0 <= t1;
}

function circleHitsBox(circle: Circle, box: Box): boolean {
  const nearX = Math.max(box.x - box.w / 2, Math.min(circle.x, box.x + box.w / 2));
  const nearY = Math.max(box.y - box.h / 2, Math.min(circle.y, box.y + box.h / 2));
  return Math.hypot(circle.x - nearX, circle.y - nearY) < circle.r;
}

const OUTSIDE = 1000;
const ON_LABEL = 400;
const ON_CIRCLE = 200;
const ON_LINE = 120;
const ON_FAINT_LINE = 45;
const LATER_CHOICE = 3;

/** What it costs to put a label's box here: nothing when it is in the clear. */
export function placeCost(box: Box, clutter: Clutter, placed: Box[] = []): number {
  const margin = clutter.margin ?? 4;
  let cost = 0;
  const over = Math.max(0, margin - (box.x - box.w / 2), box.x + box.w / 2 - (clutter.width - margin), margin - (box.y - box.h / 2), box.y + box.h / 2 - (clutter.height - margin));
  if (over > 0) cost += OUTSIDE + over * 20;
  for (const other of placed) if (boxesOverlap(box, other)) cost += ON_LABEL;
  for (const other of clutter.boxes ?? []) if (boxesOverlap(box, other)) cost += ON_LABEL;
  for (const circle of clutter.circles ?? []) if (circleHitsBox(circle, box)) cost += ON_CIRCLE;
  for (const segment of clutter.segments ?? []) if (segmentHitsBox(segment, box)) cost += segment.faint ? ON_FAINT_LINE : ON_LINE;
  return cost;
}

/**
 * A place for every label, by its key. The places are chosen together, so that the whole picture costs least; where two
 * arrangements cost the same, the one that gives earlier labels their earlier choices wins. More than six labels are
 * placed one after another instead, each making do with what the ones before it left.
 */
export function placeLabels(requests: LabelRequest[], clutter: Clutter): Record<string, Px> {
  // What each place costs against the things that do not move: lines, circles, the edge of the picture.
  const alone = requests.map((request) => request.candidates.map((candidate, index) => placeCost({ ...candidate, w: request.w, h: request.h }, clutter) + index * LATER_CHOICE));
  const order = alone.map((costs) => costs.map((_, index) => index).sort((p, q) => costs[p] - costs[q]));
  const together = requests.length <= 6;

  let best = Infinity;
  let bestPick: number[] = [];
  const pick: number[] = [];
  const boxes: (Box | null)[] = [];
  const visit = (index: number, cost: number) => {
    if (cost >= best) return;
    if (index === requests.length) {
      best = cost;
      bestPick = pick.slice();
      return;
    }
    const request = requests[index];
    if (request.candidates.length === 0) {
      pick[index] = -1;
      boxes[index] = null;
      visit(index + 1, cost);
      return;
    }
    let tried = 0;
    let cheapest = Infinity;
    let cheapestAt = 0;
    for (const choice of order[index]) {
      const box: Box = { ...request.candidates[choice], w: request.w, h: request.h };
      let total = alone[index][choice];
      for (let earlier = 0; earlier < index; earlier++) {
        const other = boxes[earlier];
        if (other && boxesOverlap(box, other)) total += ON_LABEL;
      }
      if (together) {
        pick[index] = choice;
        boxes[index] = box;
        visit(index + 1, cost + total);
      } else if (total < cheapest) {
        cheapest = total;
        cheapestAt = choice;
      }
      tried += 1;
    }
    if (!together && tried > 0) {
      pick[index] = cheapestAt;
      boxes[index] = { ...request.candidates[cheapestAt], w: request.w, h: request.h };
      visit(index + 1, cost + cheapest);
    }
  };
  visit(0, 0);

  const out: Record<string, Px> = {};
  requests.forEach((request, index) => {
    const choice = bestPick[index];
    if (choice !== undefined && choice >= 0) out[request.key] = request.candidates[choice];
  });
  return out;
}

/** Slide a box's middle sideways and up or down, just far enough for the whole box to be in the picture. */
export function keepInside(at: Px, size: { w: number; h: number }, picture: { width: number; height: number }, margin = 6): Px {
  const clampTo = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, value)));
  return { x: clampTo(at.x, margin + size.w / 2, picture.width - margin - size.w / 2), y: clampTo(at.y, margin + size.h / 2, picture.height - margin - size.h / 2) };
}
