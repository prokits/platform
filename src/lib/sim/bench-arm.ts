/**
 * The side-view arm of chapter 9 (docs/curriculum/widgets.md, S27): two links in an upright plane, on a pedestal
 * beside a table, with a gripper that hangs straight down from the wrist.
 *
 * In here: the bench and what stands on it, where the hand is for a pair of joint angles, the two answers for a hand
 * position, what touches what, how a move runs in time, and what a motion or a load asks of each joint. No clock of
 * its own and nothing drawn, so the widgets and the code lab can both build on it.
 *
 * Angles are in radians. The shoulder's is measured from level, pointing right, counter-clockwise; the elbow's from
 * the line of the upper arm. "The hand" is the wrist, which is what `arm.tip()` returns.
 */
import { type Vec2, clamp } from "@/lib/math/vec";
import { inverseKinematics2, jacobian } from "./arm";

export type Joints = [number, number];
/** Which of the two answers for a hand position: the sign of the elbow's angle. -1 is elbow up when reaching right. */
export type Elbow = -1 | 1;

export const BENCH_ARM = {
  /** Upper arm and forearm, m. */
  links: [0.15, 0.2] as [number, number],
  /** How far each joint turns, rad: the shoulder from -20° to 200°, the elbow 149° either way. */
  limits: [
    [-0.35, Math.PI + 0.35],
    [-2.6, 2.6],
  ] as [[number, number], [number, number]],
  /** Fastest a joint turns, rad/s. */
  jointSpeed: 2,
  /** Most each joint can hold, N·m. */
  effort: [0.6, 0.5] as [number, number],
  /** How thick the upper arm and the forearm are, m. */
  thickness: [0.024, 0.02] as [number, number],
  /** Straight up. */
  start: [Math.PI / 2, 0] as Joints,
  pedestal: { width: 0.06, height: 0.1 },
  /** The table top's height and how far it runs either side of the shoulder, m. */
  table: { y: -0.1, minX: -0.45, maxX: 0.45, thick: 0.025 },
  gripper: {
    /** The palm sits this far below the wrist, m. */
    palm: 0.01,
    /** The fingertips are this far below the wrist. */
    reach: 0.055,
    /** Where the fingertips meet, and so where an item is held: this far below the wrist. */
    grasp: 0.05,
    /** A finger's thickness. */
    finger: 0.008,
    /** The gap between open fingers. */
    open: 0.05,
    /** Each finger's squeeze, N. */
    squeeze: 5,
  },
};

const [L1, L2] = BENCH_ARM.links;

/** The ring the hand can be in, m from the shoulder: straight out at the far edge, folded as far as the elbow goes at the near one. */
export const REACH = {
  inner: Math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(BENCH_ARM.limits[1][1])),
  outer: L1 + L2,
};

export type ItemKind = "box" | "can" | "bottle" | "package" | "parcel" | "tall box";
export type ItemColour = "red" | "blue" | "yellow";

/** What stands on the bench. Sizes in m, weights in N. A round item lies on its side; a fixed one is never picked up. */
export const ITEMS: Record<ItemKind, { width: number; height: number; weight: number; mu: number; round?: boolean; fixed?: boolean }> = {
  box: { width: 0.03, height: 0.03, weight: 0.5, mu: 0.5 },
  can: { width: 0.03, height: 0.04, weight: 1, mu: 0.4 },
  bottle: { width: 0.04, height: 0.04, weight: 2, mu: 0.3, round: true },
  package: { width: 0.04, height: 0.04, weight: 2, mu: 0.5 },
  // Chapter 11's package. A rover parks to a centimetre or so, and open fingers clear this one by 1 cm on either side,
  // where they clear chapter 9's by half that.
  parcel: { width: 0.03, height: 0.04, weight: 2, mu: 0.5 },
  "tall box": { width: 0.04, height: 0.12, weight: 0, mu: 0.5, fixed: true },
};

/** What a program and the console call an item: "red box". A package has no colour. */
export const itemName = ({ kind, colour }: { kind: ItemKind; colour: ItemColour }): string => (kind === "package" || kind === "parcel" ? "package" : `${colour} ${kind}`);

export type BenchItem = { kind: ItemKind; colour: ItemColour; /** Where its middle is along the table, m. */ x: number };
/** An opening in the table between two lips, for items of one colour. */
export type Bin = { colour: ItemColour; x: number };

export const BIN = { opening: 0.07, lip: 0.01, height: 0.06 };

export type Bench = {
  name: "arm-bench" | "sorting-bench";
  title: string;
  start: Joints;
  /** A yellow target for the hand, in the air. */
  pad: Vec2 | null;
  /** A marked stretch of table where items arrive, from x to x. */
  tray: [number, number] | null;
  items: BenchItem[];
  bins: Bin[];
  /** An item in the fingers from the start, gripped 1 cm above its bottom. */
  holding: ItemKind | null;
};

export type BenchInput =
  | "arm-bench"
  | "sorting-bench"
  | {
      base?: "arm-bench" | "sorting-bench";
      title?: string;
      start?: [number, number];
      pad?: [number, number];
      items?: { kind: ItemKind; colour?: ItemColour; x: number }[];
      holding?: ItemKind;
    };

/** A bench from its name, or from a name and what to change on it. */
export function bench(input: BenchInput = "arm-bench"): Bench {
  const options = typeof input === "string" ? { base: input } : input;
  const name = options.base ?? "arm-bench";
  if (name !== "arm-bench" && name !== "sorting-bench") throw new Error(`There is no bench called "${String(name)}". The benches are "arm-bench" and "sorting-bench".`);
  const sorting = name === "sorting-bench";
  const items = (options.items ?? []).map((item): BenchItem => {
    if (!ITEMS[item.kind]) throw new Error(`There is no item called "${String(item.kind)}". The items are ${Object.keys(ITEMS).join(", ")}.`);
    return { kind: item.kind, colour: item.colour ?? (item.kind === "tall box" ? "yellow" : "red"), x: item.x };
  });
  if (options.holding && ITEMS[options.holding]?.fixed) throw new Error(`The ${options.holding} is fixed to the table: the arm cannot start with it in its fingers.`);
  return {
    name,
    title: options.title ?? (sorting ? "Sorting bench" : "Arm bench"),
    start: options.start ? [options.start[0], options.start[1]] : [...BENCH_ARM.start],
    pad: options.pad ? { x: options.pad[0], y: options.pad[1] } : null,
    tray: sorting ? [0.18, 0.28] : null,
    items,
    bins: sorting
      ? [
          { colour: "red", x: -0.12 },
          { colour: "blue", x: -0.21 },
          { colour: "yellow", x: -0.3 },
        ]
      : [],
    holding: options.holding ?? null,
  };
}

// Where things are.

export function elbowOf(q: Joints): Vec2 {
  return { x: L1 * Math.cos(q[0]), y: L1 * Math.sin(q[0]) };
}

/** The hand: the wrist, at the end of the forearm. */
export function handOf(q: Joints): Vec2 {
  const a = q[0] + q[1];
  return { x: L1 * Math.cos(q[0]) + L2 * Math.cos(a), y: L1 * Math.sin(q[0]) + L2 * Math.sin(a) };
}

/** Where the fingertips meet, below the hand. */
export function graspOf(q: Joints): Vec2 {
  const hand = handOf(q);
  return { x: hand.x, y: hand.y - BENCH_ARM.gripper.grasp };
}

/** Which joint, if either, is past its limit: 0 the shoulder, 1 the elbow. */
export function pastLimit(q: Joints): 0 | 1 | null {
  const slack = 1e-9;
  for (const joint of [0, 1] as const) {
    if (q[joint] < BENCH_ARM.limits[joint][0] - slack || q[joint] > BENCH_ARM.limits[joint][1] + slack) return joint;
  }
  return null;
}

export function clampToLimits(q: Joints): Joints {
  return [clamp(q[0], BENCH_ARM.limits[0][0], BENCH_ARM.limits[0][1]), clamp(q[1], BENCH_ARM.limits[1][0], BENCH_ARM.limits[1][1])];
}

export type HandSolution = {
  q: Joints;
  /** False when the point is outside the ring two links of these lengths can reach at all, whatever the limits. */
  reachable: boolean;
  /** The joint this answer needs turned past its limit, if it does. */
  limit: 0 | 1 | null;
};

/**
 * The joint angles that put the hand at a point, by the chapter's formulas (lesson 9.2), for one of the two answers.
 * The shoulder's angle is given as the turn nearest straight up, so an answer on the far left reads 190°, not -170°.
 */
export function solveHand(target: Vec2, elbow: Elbow): HandSolution {
  const solution = inverseKinematics2(target, L1, L2, elbow);
  let shoulder = solution.q[0];
  // The same direction, written as the angle within half a turn of straight up.
  while (shoulder <= Math.PI / 2 - Math.PI) shoulder += Math.PI * 2;
  while (shoulder > Math.PI / 2 + Math.PI) shoulder -= Math.PI * 2;
  const q: Joints = [shoulder, solution.q[1]];
  return { q, reachable: solution.reachable, limit: pastLimit(q) };
}

/** The point of the ring nearest to a point: itself when it is inside, or pulled in to the outer edge, or pushed out to the inner one. */
export function nearestInRing(point: Vec2, margin = 1e-4): Vec2 {
  const d = Math.hypot(point.x, point.y);
  const want = clamp(d, REACH.inner + margin, REACH.outer - margin);
  if (d < 1e-9) return { x: 0, y: want };
  return { x: (point.x / d) * want, y: (point.y / d) * want };
}

// What touches what.

/** A shape for contact tests: a stadium (a segment with a radius; a circle when its ends meet) or an upright rectangle. */
export type Shape = { kind: "capsule"; a: Vec2; b: Vec2; r: number } | { kind: "rect"; minX: number; maxX: number; minY: number; maxY: number };

export type ArmPart = "upper arm" | "forearm" | "fingers" | "held item";
export type Solid = { name: string; shape: Shape };
export type Contact = { part: ArmPart; with: string };

/** How the fingers are set: open, closed on nothing, or closed on an item. */
export type Grip = "open" | "closed" | ItemKind;

const rect = (minX: number, maxX: number, minY: number, maxY: number): Shape => ({ kind: "rect", minX, maxX, minY, maxY });
const capsule = (a: Vec2, b: Vec2, r: number): Shape => ({ kind: "capsule", a, b, r });

/** The shape of an item standing on the table at `x`, or with its bottom at `bottom`. */
export function itemShape(kind: ItemKind, x: number, bottom = BENCH_ARM.table.y): Shape {
  const item = ITEMS[kind];
  if (item.round) {
    const r = item.width / 2;
    return capsule({ x, y: bottom + r }, { x, y: bottom + r }, r);
  }
  return rect(x - item.width / 2, x + item.width / 2, bottom, bottom + item.height);
}

/** Everything on the bench the arm could touch: the table (in pieces, when bins open it), the bins' lips and the items standing on it. */
export function solids(b: Bench): Solid[] {
  const { table } = BENCH_ARM;
  const out: Solid[] = [];
  const openings = b.bins.map((bin) => [bin.x - BIN.opening / 2, bin.x + BIN.opening / 2] as const).sort((p, q) => p[0] - q[0]);
  let from = table.minX;
  for (const [left, right] of openings) {
    if (left > from) out.push({ name: "the table", shape: rect(from, left, table.y - table.thick, table.y) });
    from = right;
  }
  out.push({ name: "the table", shape: rect(from, table.maxX, table.y - table.thick, table.y) });
  for (const bin of b.bins) {
    for (const side of [-1, 1]) {
      const inner = bin.x + (side * BIN.opening) / 2;
      const outer = inner + side * BIN.lip;
      out.push({ name: `the ${bin.colour} bin`, shape: rect(Math.min(inner, outer), Math.max(inner, outer), table.y, table.y + BIN.height) });
    }
  }
  for (const item of b.items) out.push({ name: `the ${item.kind}`, shape: itemShape(item.kind, item.x) });
  return out;
}

/** How far each finger's middle is from the gripper's: open, closed on nothing, or closed on an item's sides. */
export function fingerOffset(grip: Grip): number {
  const { finger, open } = BENCH_ARM.gripper;
  if (grip === "open") return open / 2 + finger / 2;
  if (grip === "closed") return finger / 2;
  return ITEMS[grip].width / 2 + finger / 2;
}

/** The arm's own shapes for a pose: two links, the gripper, and whatever it holds. */
export function armShapes(q: Joints, grip: Grip = "open"): { part: ArmPart; shape: Shape }[] {
  const held = grip !== "open" && grip !== "closed" ? { kind: grip, bottom: heldBottom(handOf(q)) } : undefined;
  return armShapesAt(q, fingerOffset(grip), held);
}

/**
 * The same with the fingers anywhere between open and shut: `off` is how far each finger's middle is from the
 * gripper's. A held item hangs under the wrist with its bottom at `bottom`.
 */
export function armShapesAt(q: Joints, off: number, held?: { kind: ItemKind; bottom: number }): { part: ArmPart; shape: Shape }[] {
  const { thickness, gripper } = BENCH_ARM;
  const elbow = elbowOf(q);
  const hand = handOf(q);
  const r = gripper.finger / 2;
  const palmY = hand.y - gripper.palm;
  const tipY = hand.y - gripper.reach + r;
  const out: { part: ArmPart; shape: Shape }[] = [
    { part: "upper arm", shape: capsule({ x: 0, y: 0 }, elbow, thickness[0] / 2) },
    { part: "forearm", shape: capsule(elbow, hand, thickness[1] / 2) },
    { part: "fingers", shape: capsule({ x: hand.x - off, y: palmY }, { x: hand.x + off, y: palmY }, r) },
    { part: "fingers", shape: capsule({ x: hand.x - off, y: palmY }, { x: hand.x - off, y: tipY }, r) },
    { part: "fingers", shape: capsule({ x: hand.x + off, y: palmY }, { x: hand.x + off, y: tipY }, r) },
  ];
  if (held) out.push({ part: "held item", shape: itemShape(held.kind, hand.x, held.bottom) });
  return out;
}

/** Where the bottom of a held item is: it was gripped 1 cm above its bottom, so it hangs that far below the fingertips' meeting point. */
export function heldBottom(hand: Vec2): number {
  return hand.y - BENCH_ARM.gripper.grasp - 0.01;
}

const segmentDistance = (a: Vec2, b: Vec2, c: Vec2, d: Vec2): number => {
  // The least distance between segments ab and cd: zero when they cross, else the least of the four end-to-segment distances.
  const cross = (p: Vec2, q: Vec2, s: Vec2) => (q.x - p.x) * (s.y - p.y) - (q.y - p.y) * (s.x - p.x);
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  const toSegment = (p: Vec2, s: Vec2, e: Vec2) => {
    const ex = e.x - s.x;
    const ey = e.y - s.y;
    const l2 = ex * ex + ey * ey;
    const t = l2 < 1e-18 ? 0 : clamp(((p.x - s.x) * ex + (p.y - s.y) * ey) / l2, 0, 1);
    return Math.hypot(p.x - (s.x + t * ex), p.y - (s.y + t * ey));
  };
  return Math.min(toSegment(a, c, d), toSegment(b, c, d), toSegment(c, a, b), toSegment(d, a, b));
};

const inside = (p: Vec2, r: Extract<Shape, { kind: "rect" }>) => p.x >= r.minX && p.x <= r.maxX && p.y >= r.minY && p.y <= r.maxY;

/** The gap between two shapes, m: zero or less when they overlap. */
export function gap(s: Shape, t: Shape): number {
  if (s.kind === "rect" && t.kind === "rect") {
    const dx = Math.max(s.minX - t.maxX, t.minX - s.maxX);
    const dy = Math.max(s.minY - t.maxY, t.minY - s.maxY);
    return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
  }
  if (s.kind === "capsule" && t.kind === "capsule") return segmentDistance(s.a, s.b, t.a, t.b) - s.r - t.r;
  const c = s.kind === "capsule" ? s : (t as Extract<Shape, { kind: "capsule" }>);
  const r = s.kind === "rect" ? s : (t as Extract<Shape, { kind: "rect" }>);
  if (inside(c.a, r) || inside(c.b, r)) return -c.r;
  const corners: Vec2[] = [
    { x: r.minX, y: r.minY },
    { x: r.maxX, y: r.minY },
    { x: r.maxX, y: r.maxY },
    { x: r.minX, y: r.maxY },
  ];
  let least = Infinity;
  for (let i = 0; i < 4; i++) least = Math.min(least, segmentDistance(c.a, c.b, corners[i], corners[(i + 1) % 4]));
  return least - c.r;
}

/** Overlap by less than this is not a touch: an item resting on the table, a finger against the item it holds. */
const TOUCH = 1e-6;

/**
 * Everything the arm touches in a pose. The pedestal is part of the arm and never counts. A held item is tested
 * against the bench as the arm's own parts are, but not against the fingers that hold it.
 */
export function contacts(b: Bench, q: Joints, grip: Grip = "open", around: Solid[] = solids(b)): Contact[] {
  const out: Contact[] = [];
  for (const { part, shape } of armShapes(q, grip)) {
    for (const solid of around) {
      if (gap(shape, solid.shape) < -TOUCH && !out.some((c) => c.part === part && c.with === solid.name)) out.push({ part, with: solid.name });
    }
  }
  return out;
}

/** True when nothing touches in this pose. */
export function clear(b: Bench, q: Joints, grip: Grip = "open", around?: Solid[]): boolean {
  return contacts(b, q, grip, around).length === 0;
}

// Moves.

export type Move = {
  /** How long it takes, s. */
  duration: number;
  /** The joint angles at a time into the move; before it starts and after it ends, the first and the last. */
  at(t: number): Joints;
};

/**
 * A joint move: both joints start and stop together, the one with further to go turning at full speed, so the pose
 * travels a straight line in joint space. A target past a limit stops at the limit.
 */
export function jointMove(from: Joints, to: Joints, speed = BENCH_ARM.jointSpeed): Move {
  const end = clampToLimits(to);
  const duration = Math.max(Math.abs(end[0] - from[0]), Math.abs(end[1] - from[1])) / speed;
  return {
    duration,
    at(t) {
      const u = duration < 1e-12 ? 1 : clamp(t / duration, 0, 1);
      return [from[0] + (end[0] - from[0]) * u, from[1] + (end[1] - from[1]) * u];
    },
  };
}

export type Sample = { t: number; q: Joints; hand: Vec2 };

/**
 * A straight move as lesson 9.3's `move_straight` makes one: the point the hand is sent to slides along the line at
 * `speed` m/s, and every `dt` the joints are sent to that point's angles. The joints turn no faster than they can,
 * each step a small joint move, so when one reaches its speed limit the hand falls behind on the line instead of
 * leaving it. Ends when the hand has arrived (within 0.1 mm), or after `limit` seconds.
 */
export function straightMove(from: Vec2, to: Vec2, elbow: Elbow, speed = 0.1, options: { dt?: number; jointSpeed?: number; start?: Joints; limit?: number } = {}): Sample[] {
  const { dt = 0.01, jointSpeed = BENCH_ARM.jointSpeed, limit = 60 } = options;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  let q: Joints = options.start ?? solveHand(from, elbow).q;
  const samples: Sample[] = [{ t: 0, q, hand: handOf(q) }];
  const most = jointSpeed * dt;
  for (let step = 1; step * dt <= limit + 1e-9; step++) {
    const t = step * dt;
    const along = length < 1e-12 ? 1 : Math.min(1, (speed * t) / length);
    const want = clampToLimits(solveHand({ x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along }, elbow).q);
    const d0 = want[0] - q[0];
    const d1 = want[1] - q[1];
    const furthest = Math.max(Math.abs(d0), Math.abs(d1));
    const share = furthest <= most ? 1 : most / furthest;
    q = [q[0] + d0 * share, q[1] + d1 * share];
    const hand = handOf(q);
    samples.push({ t, q, hand });
    if (along >= 1 && Math.hypot(hand.x - to.x, hand.y - to.y) < 1e-4) break;
  }
  return samples;
}

// What a motion and a load ask of the joints.

/** The joint speeds, rad/s, that move the hand at a velocity, m/s, from a pose. Very large near a straight arm; null when it is exactly straight or folded flat. */
export function jointSpeedsFor(q: Joints, velocity: Vec2): Joints | null {
  const [jx, jy] = jacobian(q, BENCH_ARM.links);
  const det = jx[0] * jy[1] - jx[1] * jy[0];
  if (Math.abs(det) < 1e-12) return null;
  return [(jy[1] * velocity.x - jx[1] * velocity.y) / det, (-jy[0] * velocity.x + jx[0] * velocity.y) / det];
}

/**
 * The turning effort, N·m, each joint needs to hold a weight hanging from the hand. The links weigh nothing: the
 * shoulder needs the weight times how far across the hand is from it, the elbow the weight times how far across the
 * hand is from the elbow.
 */
export function effortsFor(q: Joints, weight: number): Joints {
  const hand = handOf(q);
  const elbow = elbowOf(q);
  return [weight * Math.abs(hand.x), weight * Math.abs(hand.x - elbow.x)];
}
