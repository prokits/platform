/**
 * The arm bench (chapter 9) as the code lab runs and records it: `BenchModel` steps `BenchSim` for the session, and
 * the functions above it lay the bench out in a recording's frames and read it back for the picture and the lanes.
 */
import { type Vec2, lerp } from "@/lib/math/vec";
import { BENCH_ARM, ITEMS, type Bench, type ItemColour, type ItemKind, type Joints, type Solid, bench as makeBench, effortsFor, gap, handOf, itemShape, solids } from "@/lib/sim/bench-arm";
import { type BenchFrame, BenchSim, type ItemState, feedItems } from "@/lib/sim/bench-sim";
import { type ArmDriver, type Seen } from "./arm-driver";
import { type BenchScene, type FrameLayout, type RunEvent } from "./types";

/** An item as the console and `arm.holding()` name it: colour then kind. A package is cardboard, with no colour to name. */
export const itemName = (item: { kind: ItemKind; colour: ItemColour }): string => (item.kind === "package" ? "package" : `${item.colour} ${item.kind}`);

/** The bench a scene describes. */
export function benchOf(scene: BenchScene): Bench {
  return makeBench({ base: scene.bench, title: scene.title, start: scene.start, pad: scene.pad, items: scene.items, holding: scene.holding });
}

/* -------------------------------------------------------------------------- */
/*  Frames                                                                    */
/* -------------------------------------------------------------------------- */

export type BenchLayout = Extract<FrameLayout, { kind: "bench" }>;

/** Where each number is in a frame. The items follow, four numbers each. */
export const BENCH_COLUMN = { shoulder: 0, elbow: 1, fingers: 2, held: 3, sorted: 4, wrong: 5, dropped: 6, collisions: 7, shoulderEffort: 8, elbowEffort: 9 } as const;
const HEAD = 10;
/** Its middle across, the height of its bottom, how far it has turned, and what it is doing. */
const PER_ITEM = 4;
const STATES: readonly ItemState[] = ["standing", "held", "falling", "rolling", "off", "binned"];
const COLOURS: readonly ItemColour[] = ["red", "blue", "yellow"];
/** An item that is still in the feeder. */
const ABSENT = -1;

/** What an item is doing as one number: its state, and in the tens the bin it is in or falling through. */
const codeOf = (item: { state: ItemState; bin: ItemColour | null }): number => STATES.indexOf(item.state) + 10 * (item.bin ? COLOURS.indexOf(item.bin) + 1 : 0);

/** The frames of a run on this bench: a place for every item that can come onto it, in the order `BenchSim` numbers them. */
export function benchLayout(scene: BenchScene): BenchLayout {
  const bench = benchOf(scene);
  const items: BenchLayout["items"] = bench.items.filter((item) => !ITEMS[item.kind].fixed).map(({ kind, colour }) => ({ kind, colour, fed: false }));
  if (bench.holding) items.push({ kind: bench.holding, colour: "red", fed: false });
  if (scene.feed) for (const { kind, colour } of feedItems(scene.feed)) items.push({ kind, colour, fed: true });
  return { kind: "bench", stride: HEAD + PER_ITEM * items.length, items };
}

/** The bench at one moment of a recording: what `BenchLive` draws, with the efforts and the name of what is held. */
export type BenchSample = BenchFrame & {
  /** What the load asks of the shoulder and the elbow, N·m. */
  efforts: Joints;
  holding: string | null;
};

/** One recorded frame, or a moment `u` of the way to the next (`next` is its offset). */
export function readBench(frames: Float32Array, layout: BenchLayout, o: number, t: number, next = o, u = 0): BenchSample {
  const at = (column: number): number => lerp(frames[o + column], frames[next + column], u);
  const held = Math.round(frames[o + BENCH_COLUMN.held]);
  const items: BenchSample["items"] = [];
  layout.items.forEach(({ kind, colour }, i) => {
    const c = HEAD + PER_ITEM * i;
    const code = Math.round(frames[o + c + 3]);
    if (code === ABSENT) return;
    // An item that starts or stops doing something between two frames does not slide from one place to the other.
    const same = Math.round(frames[next + c + 3]) === code;
    const bin = Math.floor(code / 10);
    const value = (k: number): number => (same ? at(c + k) : frames[o + c + k]);
    items.push({ id: i, kind, colour, x: value(0), bottom: value(1), spin: value(2), state: STATES[code % 10], bin: bin > 0 ? COLOURS[bin - 1] : null });
  });
  return {
    t,
    q: [at(BENCH_COLUMN.shoulder), at(BENCH_COLUMN.elbow)],
    fingers: at(BENCH_COLUMN.fingers),
    held,
    items,
    sorted: frames[o + BENCH_COLUMN.sorted],
    wrong: frames[o + BENCH_COLUMN.wrong],
    dropped: frames[o + BENCH_COLUMN.dropped],
    collisions: frames[o + BENCH_COLUMN.collisions],
    efforts: [at(BENCH_COLUMN.shoulderEffort), at(BENCH_COLUMN.elbowEffort)],
    holding: held >= 0 && layout.items[held] ? itemName(layout.items[held]) : null,
  };
}

/** The bench before anything has moved: what the picture shows while there is no run. */
export function restingBench(scene: BenchScene): BenchSample {
  const model = new BenchModel(scene, () => {}, () => {});
  const frame = new Float32Array(model.layout.stride);
  model.write(frame, 0);
  return readBench(frame, model.layout, 0, 0);
}

/**
 * A joint's speed is how far it turned over the last this many steps. A program that asks for a new pose every 0.02 s
 * gets it in one step of 0.01 s and leaves the joint standing for the next, so the speed of a single step would jump
 * between twice the joint's speed and nothing.
 */
export const SPEED_STEPS = 4;

/* -------------------------------------------------------------------------- */
/*  The bench running                                                         */
/* -------------------------------------------------------------------------- */

/** The hand is on the pad within this much, m. */
export const PAD_REACHED = 0.002;

/** An item resting on something is lowered by this much to see what it meets, m: as `BenchSim` does. */
const REST = 0.0005;

export class BenchModel implements ArmDriver {
  readonly sim: BenchSim;
  readonly layout: BenchLayout;
  readonly links = BENCH_ARM.links;
  readonly limits = BENCH_ARM.limits;
  /** When the hand first reached the pad. */
  readonly reached: { id: string; t: number }[] = [];
  /** Every contact so far. */
  readonly touches: { t: number; what: string }[] = [];
  private readonly fixed: Solid[];
  /** How many of the simulator's events have been passed on. */
  private told = 0;
  /** Where events and console lines go: the session owns both. */
  private readonly emit: (event: RunEvent) => void;
  private readonly say: (text: string, t: number) => void;

  constructor(scene: BenchScene, emit: (event: RunEvent) => void, say: (text: string, t: number) => void) {
    this.sim = new BenchSim(benchOf(scene), { feed: scene.feed });
    this.layout = benchLayout(scene);
    this.emit = emit;
    this.say = say;
    const { bench } = this.sim;
    this.fixed = solids({ ...bench, items: bench.items.filter((item) => ITEMS[item.kind].fixed) });
    this.arrive(0);
  }

  joints(): number[] {
    return [...this.sim.q];
  }
  setJoints(q: number[]): void {
    this.sim.setJoints([q[0], q[1]]);
    this.tell();
  }
  arrived(): boolean {
    return this.sim.arrived();
  }
  tip(): Vec2 {
    return this.sim.tip();
  }
  grip(closed: boolean): void {
    this.sim.grip(closed);
    this.tell();
  }
  holding(): string | null {
    return this.sim.holding();
  }
  /** Whether this bench has the camera over a pad. */
  get camera(): boolean {
    return this.sim.bench.tray !== null;
  }
  look(): Seen | null {
    const seen = this.sim.look();
    return seen && { colour: seen[0], kind: seen[1], x: seen[2] };
  }

  /** `task.bins`, on a bench that has bins. */
  bins(): Record<string, [number, number]> | null {
    return this.sim.bench.bins.length > 0 ? this.sim.bins() : null;
  }

  step(dt: number, t: number): void {
    this.sim.step(dt);
    this.tell();
    this.arrive(t);
  }

  /** True while something the arm let go of is still on its way: worth waiting for once a program has ended. */
  get settling(): boolean {
    return this.sim.items.some((item) => item.state === "falling" || item.state === "rolling");
  }

  /** The program is over: the arm stays where it is. */
  halt(): void {
    this.sim.setJoints([...this.sim.q]);
  }

  private arrive(t: number): void {
    const pad = this.sim.bench.pad;
    if (!pad || this.reached.length > 0) return;
    const hand = this.sim.tip();
    if (Math.hypot(hand.x - pad.x, hand.y - pad.y) > PAD_REACHED) return;
    this.reached.push({ id: "pad", t });
    if (t > 0) this.emit({ t, k: "goal", id: "pad" });
  }

  /** Pass on what has happened in the simulator since the last time. */
  private tell(): void {
    const { events, items } = this.sim;
    for (; this.told < events.length; this.told++) {
      const event = events[this.told];
      if (event.type === "note") this.say(event.text, event.t);
      else if (event.type === "contact") {
        const held = this.sim.holding();
        const what = `${event.part === "held item" && held ? `The ${held}` : "The arm"} touched ${event.with}`;
        this.touches.push({ t: event.t, what });
        this.emit({ t: event.t, k: "touch", part: event.part, with: event.with, what });
      } else if (event.type === "gave-way") this.emit({ t: event.t, k: "gave-way", joint: event.joint });
      else if (event.type === "landed" && items[event.item].fed) {
        this.emit({ t: event.t, k: "landed", item: itemName(items[event.item]), where: event.where, right: event.bin === items[event.item].colour });
      }
    }
  }

  /** What the held item asks of the shoulder and the elbow now, N·m: nothing when it rests on something, or when nothing is held. */
  efforts(): Joints {
    const { held, q, items } = this.sim;
    if (!held) return [0, 0];
    const lowered = itemShape(held.kind, handOf(q).x, held.bottom - REST);
    const meets = (solid: Solid): boolean => gap(lowered, solid.shape) < -1e-6;
    const rests = this.fixed.some(meets) || items.some((item) => item.state === "standing" && meets({ name: item.kind, shape: itemShape(item.kind, item.x, item.bottom) }));
    return rests ? [0, 0] : effortsFor(q, ITEMS[held.kind].weight);
  }

  write(out: Float32Array, o: number): void {
    const { sim } = this;
    out[o + BENCH_COLUMN.shoulder] = sim.q[0];
    out[o + BENCH_COLUMN.elbow] = sim.q[1];
    out[o + BENCH_COLUMN.fingers] = sim.fingerOffset;
    out[o + BENCH_COLUMN.held] = sim.held ? sim.held.id : -1;
    out[o + BENCH_COLUMN.sorted] = sim.sorted;
    out[o + BENCH_COLUMN.wrong] = sim.wrong;
    out[o + BENCH_COLUMN.dropped] = sim.dropped;
    out[o + BENCH_COLUMN.collisions] = sim.collisions;
    const efforts = this.efforts();
    out[o + BENCH_COLUMN.shoulderEffort] = efforts[0];
    out[o + BENCH_COLUMN.elbowEffort] = efforts[1];
    for (let i = 0; i < this.layout.items.length; i++) {
      const item = sim.items[i];
      const c = o + HEAD + PER_ITEM * i;
      out[c] = item?.x ?? 0;
      out[c + 1] = item?.bottom ?? 0;
      out[c + 2] = item?.spin ?? 0;
      out[c + 3] = item ? codeOf(item) : ABSENT;
    }
  }
}
