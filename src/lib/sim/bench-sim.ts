/**
 * The side-view arm bench running in time (chapter 9, S27 and S28): what the arm code lab steps while a program
 * runs. `bench-arm.ts` is the geometry (where the hand is, what touches what) and `grasp.ts` the grasp; this file
 * adds everything that takes time: joints that turn at up to 2 rad/s and arrive together, fingers that take 0.2 s,
 * items that are held, let go, fall, squirt out and roll away, joints that give way under too much load, a feeder
 * that brings the next item, and the bins that count them. No React and no Python.
 *
 * Metres, radians, seconds and newtons. x is to the right of the shoulder and y is up.
 */
import {
  BENCH_ARM,
  BIN,
  ITEMS,
  type ArmPart,
  type Bench,
  type Bin,
  type BenchInput,
  type ItemColour,
  type ItemKind,
  itemName,
  type Joints,
  type Shape,
  type Solid,
  armShapesAt,
  bench as makeBench,
  elbowOf,
  gap,
  handOf,
  itemShape,
  solids,
} from "./bench-arm";
import { grasp, halfWidthAt } from "./grasp";
import { createRng } from "./rng";

/** What the feeder of the sorting bench brings: `count` boxes and cans drawn from `seed`, the `bottle`-th (from 1) a lying blue bottle instead. */
export type Feed = { seed: number; count?: number; bottle?: number };

/**
 * "standing": on the table. "held": in the fingers. "falling": let go, on its way down. "rolling": a round item that
 * squirted out, on its way off the table. "binned": through a bin's opening. "off": off the end of the table.
 */
export type ItemState = "standing" | "held" | "falling" | "rolling" | "binned" | "off";

export type LiveItem = {
  /** Its place in the order items came onto the bench, from 0. */
  id: number;
  kind: ItemKind;
  colour: ItemColour;
  /** Where its middle is across, m. */
  x: number;
  /** The height of its bottom, m. On the table that is the table top, −0.10. */
  bottom: number;
  /** How far a round item has turned, rad, clockwise. */
  spin: number;
  state: ItemState;
  /** The colour of the bin it went into. */
  bin: ItemColour | null;
  /** The arm had it and lost it or let it go somewhere that is not a bin. */
  dropped: boolean;
  /** It came from the feeder, so it counts in the results. */
  fed: boolean;
  /** It stands somewhere the arm is not: the arm's rover has driven away from it. Nothing here touches it or moves it. */
  away?: boolean;
};

/** Something an item can stand on, level with the table top (y = −0.10), from x to x. */
export type Ground = { name: string; from: number; to: number };

/** What is round the arm when it does not stand on its bench but on something that moves: a rover at a station, or between two. */
export type Surroundings = {
  ground: Ground[];
  /** Everything fixed the arm could touch, the ground itself included. */
  solids: Solid[];
  /** The floor under the ground, m: where an item that misses the ground ends up. */
  floor: number;
};

export type BenchEvent =
  | { t: number; type: "note"; text: string }
  | { t: number; type: "contact"; part: ArmPart; with: string }
  | { t: number; type: "gave-way"; joint: 0 | 1 }
  | { t: number; type: "gripped" | "released" | "squirted" | "slid"; item: number }
  | { t: number; type: "closed-on-nothing" }
  | { t: number; type: "landed"; item: number; where: "bin" | "table" | "off"; bin: ItemColour | null }
  | { t: number; type: "fed"; item: number };

/** One moment of the bench, as a picture needs it: nothing in it changes after it is taken. */
export type BenchFrame = {
  t: number;
  q: Joints;
  /** How far each finger's middle is from the gripper's, m. */
  fingers: number;
  /** The id of the held item, or -1. */
  held: number;
  items: Pick<LiveItem, "id" | "kind" | "colour" | "x" | "bottom" | "spin" | "state" | "bin">[];
  sorted: number;
  wrong: number;
  dropped: number;
  collisions: number;
};

export const BENCH_SIM = {
  /** How long the fingers take to close or to open, s. */
  fingers: 0.2,
  /** How fast a joint that has given way turns, rad/s. */
  giveWay: 1,
  /** How long after an item has landed the feeder brings the next, s. */
  feedAfter: 1,
  /** Where the feeder puts an item's middle, m: anywhere from the first to the second. */
  feedSpan: [0.2, 0.26] as [number, number],
  /** Where the feeder puts a bottle. */
  bottleAt: 0.24,
  /** How fast a squirted bottle rolls along the table, m/s. */
  roll: 0.25,
  gravity: 9.81,
  /** How far under the table top a binned item comes to rest, and how far a fallen one drops before it is gone, m. */
  binDepth: 0.05,
  fallOut: 0.3,
};

/** Overlap by less than this is not a touch. */
const TOUCH = 1e-6;
/** Fingers on the sides of a round item sit a little inside its widest part; that much overlap with the item they are on is let pass. */
const PINCH = 0.0012;
const OPEN = BENCH_ARM.gripper.open / 2;
const JOINT = ["shoulder", "elbow"] as const;
/** Whole degrees as the console writes them, with a true minus sign. */
const degrees = (radians: number) => {
  const whole = Math.round((radians * 180) / Math.PI);
  return whole < 0 ? `−${-whole}` : String(whole);
};
const plain = (value: number, digits = 2) => String(Number(value.toFixed(digits)));
/** The items a feed brings, in order. The same seed always gives the same items. */
export function feedItems(feed: Feed): { kind: ItemKind; colour: ItemColour; x: number }[] {
  const rng = createRng(feed.seed);
  const colours: ItemColour[] = ["red", "blue", "yellow"];
  const out: { kind: ItemKind; colour: ItemColour; x: number }[] = [];
  const count = feed.count ?? 10;
  for (let i = 0; i < count; i++) {
    // Every item draws the same three numbers, so a bottle in the feed does not change the items after it.
    const kind: ItemKind = rng.next() < 0.5 ? "box" : "can";
    const colour = colours[Math.min(2, Math.floor(rng.next() * 3))];
    const x = Number(rng.range(BENCH_SIM.feedSpan[0], BENCH_SIM.feedSpan[1]).toFixed(3));
    out.push(feed.bottle === i + 1 ? { kind: "bottle", colour: "blue", x: BENCH_SIM.bottleAt } : { kind, colour, x });
  }
  return out;
}

export class BenchSim {
  readonly bench: Bench;
  /** The joint angles now, and where the arm has been told to go. */
  q: Joints;
  target: Joints;
  t = 0;
  /** Half the gap between the fingers' inner faces, m: 0.025 open, 0 shut on nothing. */
  half = OPEN;
  /** Everything that has been on the bench, in the order it came. Fixed things (the tall box) are part of the bench, not items. */
  readonly items: LiveItem[] = [];
  held: LiveItem | null = null;
  /** New contacts so far: what `no-collisions` counts. */
  collisions = 0;
  readonly events: BenchEvent[] = [];

  /** The table, the lips and whatever is fixed to the table. */
  private fixed: Solid[];
  /** What items can stand on: the whole table, on the bench. */
  private ground: Ground[] = [{ name: "the table", from: BENCH_ARM.table.minX, to: BENCH_ARM.table.maxX }];
  /** Where an item that misses the ground stops falling, m. */
  private floor = BENCH_ARM.table.y - BENCH_SIM.fallOut;
  /** The lips, joined where two bins share one: from x to x, with the bin that opens on each side (null for table). */
  private readonly ridges: { from: number; to: number; left: Bin | null; right: Bin | null }[];
  private readonly queue: { kind: ItemKind; colour: ItemColour; x: number }[];
  /** When the feeder may bring the next item, once the pad is clear; null while the last one has not landed. */
  private feedDue: number | null = null;
  private closing = false;
  /** Time left of the fingers' 0.2 s. */
  private fingerTime = 0;
  /** How high above its bottom the held item was gripped. */
  private heldAt = 0.01;
  /** An item the shut fingers rest against without holding it. */
  private between: LiveItem | null = null;
  private fallSpeed = new Map<number, number>();
  private rollWay = new Map<number, 1 | -1>();
  private touching = new Set<string>();
  private said = new Set<string>();
  private moving = false;
  private gaveWay: [boolean, boolean] = [false, false];

  constructor(input: BenchInput | Bench = "arm-bench", options: { feed?: Feed } = {}) {
    this.bench = typeof input === "object" && "bins" in input ? input : makeBench(input);
    this.q = [...this.bench.start];
    this.target = [...this.q];
    this.fixed = solids({ ...this.bench, items: this.bench.items.filter((item) => ITEMS[item.kind].fixed) });
    this.ridges = [];
    for (const bin of [...this.bench.bins].sort((a, b) => a.x - b.x)) {
      const open: [number, number] = [bin.x - BIN.opening / 2, bin.x + BIN.opening / 2];
      const last = this.ridges[this.ridges.length - 1];
      // This bin's left lip starts where the last bin's right lip ends: one ridge between two bins.
      if (last && Math.abs(last.to - (open[0] - BIN.lip)) < 1e-9) {
        last.to = open[0];
        last.right = bin;
      } else this.ridges.push({ from: open[0] - BIN.lip, to: open[0], left: null, right: bin });
      this.ridges.push({ from: open[1], to: open[1] + BIN.lip, left: bin, right: null });
    }
    for (const item of this.bench.items) {
      if (!ITEMS[item.kind].fixed) this.add(item.kind, item.colour, item.x, false);
    }
    if (this.bench.holding) {
      const item = this.add(this.bench.holding, "red", handOf(this.q).x, false);
      item.state = "held";
      this.held = item;
      this.heldAt = 0.01;
      this.half = halfWidthAt(item.kind, this.heldAt);
      this.closing = true;
      this.place(item);
    }
    this.queue = options.feed ? feedItems(options.feed) : [];
    if (this.queue.length > 0) this.feedNext();
  }

  /** Put other things round the arm: what a rover under it has driven up to, or away from. Items keep their places until `move` gives them new ones. */
  surround({ ground, solids: around, floor }: Surroundings): void {
    this.ground = ground;
    this.fixed = around;
    this.floor = floor;
  }

  /** An item the arm does not hold is somewhere else across the arm now, or nowhere near it (null). */
  move(id: number, x: number | null): void {
    const item = this.items[id];
    item.away = x === null;
    if (x !== null) item.x = x;
  }

  /** The name of what is under a place across the arm, at the height of the table: null over a gap, or past the end. */
  under(x: number): string | null {
    return this.ground.find((one) => x >= one.from && x <= one.to)?.name ?? null;
  }

  /** The fingers are shut, or closing. */
  get closed(): boolean {
    return this.closing;
  }

  // What a program can ask.

  /**
   * Start a move to these angles. An angle outside a joint's range that is inside it a full turn on is taken as
   * that (the chapter's `ik` gives the shoulder −220° for a point low on the left, which is 140°). Otherwise the
   * joint stops at its limit, and the console is told once.
   */
  setJoints(to: Joints): void {
    const limited: Joints = [to[0], to[1]];
    for (const i of [0, 1] as const) {
      const [low, high] = BENCH_ARM.limits[i];
      for (const turn of [2 * Math.PI, -2 * Math.PI]) {
        if ((limited[i] < low - 1e-9 || limited[i] > high + 1e-9) && limited[i] + turn >= low - 1e-9 && limited[i] + turn <= high + 1e-9) limited[i] += turn;
      }
      if (limited[i] < low - 1e-9 || limited[i] > high + 1e-9) {
        limited[i] = limited[i] < low ? low : high;
        this.sayOnce(`limit-${i}`, `The ${JOINT[i]} can turn from ${degrees(low)}° to ${degrees(high)}°; it stopped at ${degrees(limited[i])}°.`);
      }
    }
    this.target = limited;
    if (Math.abs(limited[0] - this.q[0]) > 1e-9 || Math.abs(limited[1] - this.q[1]) > 1e-9) this.moving = true;
  }

  /** True once the arm is where it was sent, or has stopped short: against something, or with a joint that gave way. */
  arrived(): boolean {
    return !this.moving;
  }

  /** The wrist. */
  tip(): { x: number; y: number } {
    return handOf(this.q);
  }

  /** Close the fingers (true) or open them. Either takes 0.2 s and does not wait. Opening lets go at once. */
  grip(closed: boolean): void {
    if (closed === this.closing) return;
    this.closing = closed;
    this.fingerTime = BENCH_SIM.fingers;
    if (!closed) {
      this.between = null;
      if (this.held) this.release(this.held);
    }
  }

  /** The held item, colour then kind ("red box"; a package is just "package"), or null. */
  holding(): string | null {
    return this.held ? itemName(this.held) : null;
  }

  /** What is on the pad: colour, kind and the x of its middle, or null while the pad is empty. Only the sorting bench has the camera. */
  look(): [ItemColour, ItemKind, number] | null {
    const tray = this.bench.tray;
    if (!tray) throw new Error("There is no camera over a pad in this scene.");
    const seen = this.items.find((item) => item.state === "standing" && item.x >= tray[0] - 1e-9 && item.x <= tray[1] + 1e-9);
    return seen ? [seen.colour, seen.kind, seen.x] : null;
  }

  /** Each bin's middle across and the height of the tops of its lips: `task.bins`. */
  bins(): Record<string, [number, number]> {
    const out: Record<string, [number, number]> = {};
    for (const bin of this.bench.bins) out[bin.colour] = [bin.x, Number((BENCH_ARM.table.y + BIN.height).toFixed(4))];
    return out;
  }

  // What the checks read.

  /** Fed items in the bin of their own colour. */
  get sorted(): number {
    return this.items.filter((item) => item.fed && item.state === "binned" && item.bin === item.colour).length;
  }

  /** Fed items in another colour's bin. */
  get wrong(): number {
    return this.items.filter((item) => item.fed && item.state === "binned" && item.bin !== item.colour).length;
  }

  /** Fed items the arm lost or let go anywhere else: on the table, on the pad, off the table's end. */
  get dropped(): number {
    return this.items.filter((item) => item.fed && (item.state === "off" || (item.state === "standing" && item.dropped))).length;
  }

  /** Items the feeder has still to bring. */
  get waiting(): number {
    return this.queue.length;
  }

  /** How far each finger's middle is from the gripper's, for drawing and for contact tests. */
  get fingerOffset(): number {
    return this.half + BENCH_ARM.gripper.finger / 2;
  }

  /** The bench as it is now, copied, for a recording or a picture. */
  frame(): BenchFrame {
    return {
      t: this.t,
      q: [this.q[0], this.q[1]],
      fingers: this.fingerOffset,
      held: this.held ? this.held.id : -1,
      items: this.items.map(({ id, kind, colour, x, bottom, spin, state, bin }) => ({ id, kind, colour, x, bottom, spin, state, bin })),
      sorted: this.sorted,
      wrong: this.wrong,
      dropped: this.dropped,
      collisions: this.collisions,
    };
  }

  // Time.

  step(dt: number): void {
    this.t += dt;
    this.feed();
    this.moveFingers(dt);
    this.moveArm(dt);
    if (this.held) this.place(this.held);
    this.moveItems(dt);
  }

  private add(kind: ItemKind, colour: ItemColour, x: number, fed: boolean): LiveItem {
    const item: LiveItem = { id: this.items.length, kind, colour, x, bottom: BENCH_ARM.table.y, spin: 0, state: "standing", bin: null, dropped: false, fed };
    this.items.push(item);
    return item;
  }

  private say(text: string): void {
    this.events.push({ t: this.t, type: "note", text });
  }

  private sayOnce(key: string, text: string): void {
    if (this.said.has(key)) return;
    this.said.add(key);
    this.say(text);
  }

  /** A held item hangs under the wrist, at the height it was gripped. */
  private place(item: LiveItem): void {
    const hand = handOf(this.q);
    item.x = hand.x;
    item.bottom = hand.y - BENCH_ARM.gripper.grasp - this.heldAt;
  }

  // The feeder.

  private padClear(): boolean {
    const tray = this.bench.tray;
    if (!tray) return true;
    return !this.items.some((item) => {
      if (item.state !== "standing") return false;
      const w = ITEMS[item.kind].width / 2;
      return item.x + w > tray[0] && item.x - w < tray[1];
    });
  }

  private feedNext(): void {
    const next = this.queue.shift();
    if (!next) return;
    const item = this.add(next.kind, next.colour, next.x, true);
    this.feedDue = null;
    this.events.push({ t: this.t, type: "fed", item: item.id });
  }

  private feed(): void {
    if (this.queue.length === 0 || this.feedDue === null) return;
    if (this.t >= this.feedDue - 1e-9 && this.padClear()) this.feedNext();
  }

  private landed(item: LiveItem, where: "bin" | "table" | "off"): void {
    this.events.push({ t: this.t, type: "landed", item: item.id, where, bin: item.bin });
    if (item.fed) this.feedDue = this.t + BENCH_SIM.feedAfter;
  }

  // The fingers.

  /** The item the grasp point is inside, if any: above its bottom, and between its sides at that height. */
  private inGrasp(): { item: LiveItem; height: number } | null {
    const hand = handOf(this.q);
    const point = { x: hand.x, y: hand.y - BENCH_ARM.gripper.grasp };
    for (const item of this.items) {
      if (item.state !== "standing" || item.away) continue;
      const height = point.y - item.bottom;
      if (height <= 0 || height > ITEMS[item.kind].height) continue;
      if (Math.abs(point.x - item.x) <= Math.max(halfWidthAt(item.kind, height), 1e-6)) return { item, height };
    }
    return null;
  }

  private moveFingers(dt: number): void {
    if (this.fingerTime <= 0) return;
    const before = this.fingerTime;
    this.fingerTime = Math.max(0, this.fingerTime - dt);
    const done = this.fingerTime <= 1e-9;
    const rate = OPEN / BENCH_SIM.fingers;
    if (!this.closing) {
      this.half = done ? OPEN : Math.min(OPEN, this.half + rate * (before - this.fingerTime));
      return;
    }
    if (this.held) {
      // Already holding (a scene that starts with an item in the fingers).
      this.fingerTime = 0;
      return;
    }
    const found = this.inGrasp();
    // The fingers stop on the sides of whatever is between them, and push it to their middle on the way.
    const stop = found ? halfWidthAt(found.item.kind, Math.min(found.height, ITEMS[found.item.kind].height)) : 0;
    this.half = Math.max(stop, this.half - rate * (before - this.fingerTime));
    if (done) this.half = stop;
    this.between = found ? found.item : null;
    if (found) {
      const middle = handOf(this.q).x;
      const room = this.half - stop;
      found.item.x = Math.min(middle + room, Math.max(middle - room, found.item.x));
    }
    if (!done) return;
    if (!found) {
      this.events.push({ t: this.t, type: "closed-on-nothing" });
      return;
    }
    const { item, height } = found;
    const result = grasp({ kind: item.kind, height });
    if (result.outcome === "held") {
      item.state = "held";
      item.dropped = false;
      this.held = item;
      this.heldAt = height;
      this.between = null;
      this.place(item);
      // An item picked up again has not landed after all: the feeder waits for it.
      if (item.fed) this.feedDue = null;
      this.events.push({ t: this.t, type: "gripped", item: item.id });
    } else if (result.outcome === "squirted") {
      // The squeeze pushes it out, and the fingers shut on nothing. A round item rolls away from the arm.
      this.half = 0;
      this.between = null;
      item.dropped = true;
      item.state = "rolling";
      if (item.fed) this.feedDue = null;
      this.rollWay.set(item.id, item.x >= 0 ? 1 : -1);
      this.events.push({ t: this.t, type: "squirted", item: item.id });
    } else if (result.outcome === "slid") {
      // The fingers are on its sides but cannot carry it: it stays where it is when they rise.
      this.between = item;
      this.events.push({ t: this.t, type: "slid", item: item.id });
    } else {
      // Too near its top to grip: the fingers rest on its sides and hold nothing.
      this.between = item;
      this.events.push({ t: this.t, type: "closed-on-nothing" });
    }
  }

  private release(item: LiveItem): void {
    this.held = null;
    item.state = "falling";
    this.fallSpeed.set(item.id, 0);
    this.events.push({ t: this.t, type: "released", item: item.id });
  }

  // The arm.

  /** Everything the arm could touch now: the bench, and the items standing on it. */
  private around(): { solid: Solid; item: LiveItem | null }[] {
    const out: { solid: Solid; item: LiveItem | null }[] = this.fixed.map((solid) => ({ solid, item: null }));
    for (const item of this.items) {
      if (item.state === "standing" && !item.away) out.push({ solid: { name: `the ${item.kind === "parcel" ? "package" : item.kind}`, shape: itemShape(item.kind, item.x, item.bottom) }, item });
    }
    return out;
  }

  private heldShape(q: Joints): { kind: ItemKind; bottom: number } | undefined {
    if (!this.held) return undefined;
    return { kind: this.held.kind, bottom: handOf(q).y - BENCH_ARM.gripper.grasp - this.heldAt };
  }

  /**
   * The worst overlap in a pose (0 or more when nothing overlaps), and which pairs overlap. The fingers are meant to
   * touch the item they are closing on, and may sit a little into its round side once shut.
   */
  private overlap(q: Joints, around = this.around()): { worst: number; pairs: { part: ArmPart; with: string }[] } {
    let worst = 0;
    const pairs: { part: ArmPart; with: string }[] = [];
    for (const { part, shape } of armShapesAt(q, this.fingerOffset, this.heldShape(q))) {
      for (const { solid, item } of around) {
        const gripping = part === "fingers" && item !== null && item === this.between;
        if (gripping && this.fingerTime > 0) continue;
        const slack = gripping ? PINCH : TOUCH;
        const g = gap(shape, solid.shape);
        if (g < -slack) {
          worst = Math.min(worst, g);
          if (!pairs.some((pair) => pair.part === part && pair.with === solid.name)) pairs.push({ part, with: solid.name });
        }
      }
    }
    return { worst, pairs };
  }

  /** True when the held item is resting on something: the table, a lip or another item carries its weight. */
  private supported(q: Joints): boolean {
    const held = this.heldShape(q);
    if (!held) return false;
    const lowered: Shape = itemShape(held.kind, handOf(q).x, held.bottom - 0.0005);
    return this.around().some(({ solid }) => gap(lowered, solid.shape) < -TOUCH);
  }

  /** True while the held item rests on something, which then carries its weight. */
  get resting(): boolean {
    return this.supported(this.q);
  }

  /** Which joints are asked for more than they can give in a pose, holding what the arm holds. */
  private overloaded(q: Joints): [boolean, boolean] {
    if (!this.held || this.supported(q)) return [false, false];
    const weight = ITEMS[this.held.kind].weight;
    const hand = handOf(q);
    const elbow = elbowOf(q);
    return [weight * Math.abs(hand.x) > BENCH_ARM.effort[0] + 1e-9, weight * Math.abs(hand.x - elbow.x) > BENCH_ARM.effort[1] + 1e-9];
  }

  private moveArm(dt: number): void {
    const q = this.q;
    const began = this.t - dt;
    const d: Joints = [this.target[0] - q[0], this.target[1] - q[1]];
    const most = BENCH_ARM.jointSpeed * dt;
    const furthest = Math.max(Math.abs(d[0]), Math.abs(d[1]));
    const share = furthest <= most ? 1 : most / furthest;
    const step: Joints = [d[0] * share, d[1] * share];

    // A joint asked for more than it can give turns the way the load pulls, whatever it was told.
    const over = this.overloaded(q);
    const hand = handOf(q);
    const elbow = elbowOf(q);
    const levers = [hand.x, hand.x - elbow.x];
    for (const i of [0, 1] as const) {
      if (!over[i]) continue;
      step[i] = -Math.sign(levers[i]) * BENCH_SIM.giveWay * dt;
      if (!this.gaveWay[i] && this.held) {
        this.gaveWay[i] = true;
        this.events.push({ t: this.t, type: "gave-way", joint: i });
        const weight = ITEMS[this.held.kind].weight;
        this.sayOnce(`gave-way-${i}`, `The ${JOINT[i]} gave way: holding ${plain(weight)} N ${Math.abs(levers[i]).toFixed(2)} m out${i === 1 ? " from the elbow" : ""} needs more than its ${plain(BENCH_ARM.effort[i])} N·m.`);
      }
    }
    if (!over[0] && !over[1] && this.held && this.supported(q)) {
      // Resting on something out where a joint could not carry it: that joint cannot lift it off again.
      for (let pass = 0; pass < 2; pass++) {
        const tried = this.overloaded([q[0] + step[0], q[1] + step[1]]);
        if (tried[0]) step[0] = 0;
        if (tried[1]) step[1] = 0;
      }
    }
    for (const i of [0, 1] as const) {
      const [low, high] = BENCH_ARM.limits[i];
      step[i] = Math.min(high, Math.max(low, q[i] + step[i])) - q[i];
    }
    if (Math.abs(step[0]) < 1e-12 && Math.abs(step[1]) < 1e-12) {
      this.moving = false;
      this.forget();
      return;
    }

    // Stop where things touch. A move that makes an overlap no worse is a move away, and is let through.
    const around = this.around();
    const at = (share: number): Joints => [q[0] + step[0] * share, q[1] + step[1] * share];
    const now = this.overlap(q, around);
    const full = this.overlap(at(1), around);
    let reach = 1;
    if (full.worst < 0 && full.worst < now.worst - 1e-9) {
      let low = 0;
      let high = 1;
      for (let i = 0; i < 12; i++) {
        const mid = (low + high) / 2;
        const there = this.overlap(at(mid), around);
        if (there.worst >= 0 || there.worst >= now.worst - 1e-9) low = mid;
        else high = mid;
      }
      reach = low;
      for (const pair of full.pairs) this.touch(pair, began + dt * reach);
    }
    this.q = at(reach);
    this.moving = reach > 1e-6 && (over[0] || over[1] || Math.abs(this.q[0] - this.target[0]) > 1e-9 || Math.abs(this.q[1] - this.target[1]) > 1e-9);
    this.forget();
  }

  /** A new contact: counted, and named in the console. A held item coming to rest on the table, or whatever else items stand on, is neither. */
  private touch(pair: { part: ArmPart; with: string }, t: number): void {
    const key = `${pair.part}|${pair.with}`;
    if (this.touching.has(key)) return;
    this.touching.add(key);
    if (pair.part === "held item" && this.ground.some((one) => one.name === pair.with)) return;
    this.collisions += 1;
    this.events.push({ t, type: "contact", part: pair.part, with: pair.with });
    const what = pair.part === "held item" && this.held ? `The ${itemName(this.held)}` : "The arm";
    this.events.push({ t, type: "note", text: `${what} touched ${pair.with}.` });
  }

  /** Contacts the arm has moved clear of can be made, and counted, again. */
  private forget(): void {
    if (this.touching.size === 0) return;
    const shapes = armShapesAt(this.q, this.fingerOffset, this.heldShape(this.q));
    const around = this.around();
    for (const key of [...this.touching]) {
      const [part, name] = key.split("|");
      const near = shapes.some((mine) => mine.part === part && around.some(({ solid }) => solid.name === name && gap(mine.shape, solid.shape) < 0.001));
      if (!near) this.touching.delete(key);
    }
  }

  // Items on their own.

  private moveItems(dt: number): void {
    const { table } = BENCH_ARM;
    for (const item of this.items) {
      const spec = ITEMS[item.kind];
      const w = spec.width / 2;
      if (item.state === "rolling") {
        const way = this.rollWay.get(item.id) ?? 1;
        // It comes down onto the table first, then rolls.
        if (item.bottom > table.y) item.bottom = Math.max(table.y, item.bottom - 0.2 * dt);
        const next = item.x + way * BENCH_SIM.roll * dt;
        const blocked = this.around().some(({ solid, item: other }) => other !== item && !this.ground.some((one) => one.name === solid.name) && gap(itemShape(item.kind, next, table.y), solid.shape) < -TOUCH);
        if (blocked) {
          item.state = "standing";
          item.bottom = table.y;
          this.landed(item, "table");
          continue;
        }
        item.spin += (way * BENCH_SIM.roll * dt) / w;
        item.x = next;
        if (this.under(item.x) === null) {
          item.state = "falling";
          this.fallSpeed.set(item.id, 0);
        }
        continue;
      }
      if (item.state !== "falling") continue;
      const speed = (this.fallSpeed.get(item.id) ?? 0) + BENCH_SIM.gravity * dt;
      this.fallSpeed.set(item.id, speed);
      const before = item.bottom;
      item.bottom -= speed * dt;
      const offTable = this.under(item.x) === null;
      if (offTable || item.bin) {
        // Past the table's end, or through a bin's opening: it keeps falling until it is out of the way.
        const floor = item.bin ? table.y - BENCH_SIM.binDepth : this.floor;
        if (item.bottom <= floor) {
          item.bottom = floor;
          item.state = item.bin ? "binned" : "off";
          if (!item.bin) {
            item.dropped = true;
            this.landed(item, "off");
          }
        }
        continue;
      }
      // What is under it as it comes down: the top of a lip or of another item, or the table.
      const rest = this.restingPlace(item, before);
      if (rest === null) continue;
      if (rest.bin) {
        item.bin = rest.bin;
        item.x = rest.x;
        this.landed(item, "bin");
        continue;
      }
      item.x = rest.x;
      item.bottom = table.y;
      item.state = "standing";
      item.dropped = true;
      this.landed(item, "table");
    }
  }

  /**
   * Where a falling item ends up once it is down to whatever is under it, or null while it is still in the air.
   * Wholly over an opening it goes through. Clipping a lip it tips to the side its middle is on: into the bin on
   * that side, or onto the table beside the lip. On another item, or on the pedestal, it lands on the table beside
   * that. Otherwise it stays where it lands.
   */
  private restingPlace(item: LiveItem, before: number): { x: number; bin: ItemColour | null } | null {
    const { table, pedestal } = BENCH_ARM;
    const w = ITEMS[item.kind].width / 2;
    const left = item.x - w;
    const right = item.x + w;
    const into = (bin: { colour: ItemColour; x: number }) => ({ x: clampBetween(item.x, bin.x - BIN.opening / 2 + w, bin.x + BIN.opening / 2 - w), bin: bin.colour });

    // An item is narrower than an opening, so it can be over one stretch of lip at most.
    const lip = this.ridges.find((r) => right > r.from && left < r.to);
    if (lip) {
      // A side of it is over a lip: nothing happens until it is down to the lips' tops.
      const lipTop = table.y + BIN.height;
      if (item.bottom > lipTop && before > lipTop) return null;
      const inside = this.bench.bins.find((bin) => Math.abs(item.x - bin.x) < BIN.opening / 2);
      if (inside) return into(inside);
      // Its middle is on a lip, or on the table just past one: it tips away from the middle of that lip.
      const goesLeft = item.x < (lip.from + lip.to) / 2;
      const bin = goesLeft ? lip.left : lip.right;
      if (bin) return into(bin);
      return { x: goesLeft ? lip.from - w : lip.to + w, bin: null };
    }
    const opening = this.bench.bins.find((bin) => Math.abs(item.x - bin.x) < BIN.opening / 2);
    if (opening) return item.bottom <= table.y ? into(opening) : null;

    if (item.bottom > table.y) {
      // Still above the table: has it met the top of the pedestal, or of something standing there?
      const tops: { from: number; to: number; top: number }[] = [{ from: -pedestal.width / 2, to: pedestal.width / 2, top: 0 }];
      for (const { solid, item: other } of this.around()) {
        if (other === item || (!other && !STANDING_TALL.includes(solid.name))) continue;
        const shape = solid.shape;
        if (shape.kind === "rect") tops.push({ from: shape.minX, to: shape.maxX, top: shape.maxY });
        else tops.push({ from: Math.min(shape.a.x, shape.b.x) - shape.r, to: Math.max(shape.a.x, shape.b.x) + shape.r, top: Math.max(shape.a.y, shape.b.y) + shape.r });
      }
      for (const under of tops) {
        if (right <= under.from || left >= under.to || item.bottom > under.top) continue;
        return { x: item.x < (under.from + under.to) / 2 ? under.from - w : under.to + w, bin: null };
      }
      return null;
    }
    return { x: item.x, bin: null };
  }
}

/** Fixed things an item can land on, and tips off: they stand up from the ground. */
const STANDING_TALL: readonly string[] = ["the tall box", "the books"];

const clampBetween = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value)));
