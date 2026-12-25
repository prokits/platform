/**
 * The arm on the rover (chapter 11, widgets.md S29) as the code lab runs and records it: `RoverArmModel` steps
 * `RoverArm` for the session and answers the program's `arm.` calls, and the functions above it lay the arm out in a
 * rover's frames, behind the rover's own columns, and read it back for the picture and the lanes.
 *
 * The arm's columns are the bench's, written and read by the same code (`arm-bench.ts`), so an arm on a rover is drawn
 * by whatever draws one on its bench.
 */
import type { Vec2 } from "@/lib/math/vec";
import { BENCH_ARM } from "@/lib/sim/bench-arm";
import type { Pose } from "@/lib/sim/diffdrive";
import { type PackagePlace, RoverArm, isUp } from "@/lib/sim/rover-arm";
import { DOCKING, type StationId, acrossFrom, dockProblem, packageSpot } from "@/lib/sim/stations";
import { type BenchLayout, type BenchSample, BenchModel, benchLayoutOf, readBench } from "./arm-bench";
import type { ArmDriver, Seen } from "./arm-driver";
import type { RoverScene, RunEvent } from "./types";

/** What arm calls say away from a dock. The sentence after it is about this run; reports group runs by this one. */
export const NOT_DOCKED = "The arm can only reach a station when the rover is docked at it.";
/** What the console says, once, when the program drives with the arm out. */
export const ARM_OUT = "The arm is out: move it back to straight up, [1.571, 0], before driving.";

/* -------------------------------------------------------------------------- */
/*  Frames                                                                    */
/* -------------------------------------------------------------------------- */

const PLACES: readonly PackagePlace[] = ["shelf", "held", "falling", "table", "floor", "rover"];
const ITEMS: BenchLayout["items"] = [{ kind: "parcel", colour: "red", fed: false }];
/** The bench's columns for an arm and one package. */
export const MOUNTED_LAYOUT: BenchLayout = benchLayoutOf(ITEMS);
/** Behind them: where the package is in the room, x and y, and what it is on or in. */
const ROOM_COLUMNS = 3;
/** How many columns the arm adds to a rover's frame. */
export const MOUNTED_COLUMNS = MOUNTED_LAYOUT.stride + ROOM_COLUMNS;

/** The arm on its rover at one moment of a recording. */
export type MountedSample = BenchSample & {
  /** The package in the room, seen from above. */
  package: { x: number; y: number; place: PackagePlace };
};

/** One recorded frame, or a moment `u` of the way to the next. `o` and `next` are where the arm's columns start in each. */
export function readMounted(frames: Float32Array, o: number, t: number, next = o, u = 0): MountedSample {
  const c = MOUNTED_LAYOUT.stride;
  const mix = (column: number): number => frames[o + column] + (frames[next + column] - frames[o + column]) * u;
  return { ...readBench(frames, MOUNTED_LAYOUT, o, t, next, u), package: { x: mix(c), y: mix(c + 1), place: PLACES[Math.round(frames[o + c + 2])] ?? "shelf" } };
}

/** The arm before anything has moved: up, with the package on its shelf. */
export function restingMounted(scene: RoverScene): MountedSample | null {
  if (!hasMountedArm(scene)) return null;
  const model = new RoverArmModel(scene, () => scene.world.start, () => {}, () => {});
  const frame = new Float32Array(MOUNTED_COLUMNS);
  model.write(frame, 0);
  return readMounted(frame, 0, 0);
}

/** True for a rover that carries the arm. */
export const hasMountedArm = (scene: RoverScene): boolean => scene.arm === true && (scene.stations?.length ?? 0) > 0;

/* -------------------------------------------------------------------------- */
/*  The arm running                                                           */
/* -------------------------------------------------------------------------- */

/** How the rover stood when the program first used the arm at a station: what the lab's notes can quote. */
export type FirstReach = {
  /** Whether it was docked. */
  docked: boolean;
  /** From the dock spot, m, and from the dock's heading, rad. */
  off: number;
  turn: number;
  /** Across from the shoulder, m: the station's front edge and, at the shelf, the package's middle. */
  edge: number;
  x: number | null;
  t: number;
};

export class RoverArmModel implements ArmDriver {
  readonly arm: RoverArm;
  readonly links = BENCH_ARM.links;
  readonly limits = BENCH_ARM.limits;
  /** The first arm call at each station. */
  readonly reaches: Partial<Record<StationId, FirstReach>> = {};
  private readonly bench: BenchModel;
  private readonly pose: () => Pose;
  private readonly say: (text: string, t: number) => void;
  /** How the rover stood when the arm last refused to work. */
  refused: { off: number; turn: number } | null = null;
  /** When the package first hit the floor, s, and when the wheels were first told to turn with the arm out. */
  fellAt: number | null = null;
  lockedAt: number | null = null;

  constructor(scene: RoverScene, pose: () => Pose, emit: (event: RunEvent) => void, say: (text: string, t: number) => void) {
    this.pose = pose;
    this.say = say;
    this.arm = new RoverArm(scene.stations ?? [], pose());
    this.bench = new BenchModel(this.arm.sim, MOUNTED_LAYOUT, emit, say);
  }

  /** Why the arm will not do this here, or null when it will. Straight up is allowed anywhere. */
  refusal(q?: readonly number[]): string | null {
    if (q && isUp(q)) return null;
    this.noteReach();
    if (this.arm.docked) return null;
    const nearest = this.arm.nearest();
    this.refused = nearest && { off: nearest.off, turn: nearest.turn };
    return `${NOT_DOCKED} ${dockProblem(nearest)}`;
  }

  private noteReach(): void {
    const nearest = this.arm.nearest();
    if (!nearest || this.reaches[nearest.station.id]) return;
    const shelf = nearest.station.id === "shelf";
    this.reaches[nearest.station.id] = {
      docked: nearest.docked,
      off: nearest.off,
      turn: nearest.turn,
      edge: nearest.edge,
      x: shelf ? acrossFrom(this.pose(), packageSpot(nearest.station)).x : null,
      t: this.arm.sim.t,
    };
  }

  /** The wheels are locked: the arm is out. Says so, once. */
  locks(): boolean {
    if (!this.arm.out) return false;
    if (this.lockedAt === null) {
      this.lockedAt = this.arm.sim.t;
      this.say(ARM_OUT, this.arm.sim.t);
    }
    return true;
  }

  joints(): number[] {
    return this.bench.joints();
  }
  setJoints(q: number[]): void {
    this.bench.setJoints(q);
  }
  arrived(): boolean {
    return this.bench.arrived();
  }
  tip(): Vec2 {
    return this.bench.tip();
  }
  grip(closed: boolean): void {
    this.bench.grip(closed);
  }
  holding(): string | null {
    return this.bench.holding();
  }
  look(): Seen | null {
    return this.arm.look();
  }

  step(dt: number, t: number): void {
    this.arm.step(dt, this.pose());
    this.bench.pass(t);
    if (this.fellAt === null && this.arm.place === "floor") {
      this.fellAt = t;
      this.say("The package fell to the floor.", t);
    }
  }

  get touches(): readonly { t: number; what: string }[] {
    return this.bench.touches;
  }
  /** The package is still on its way down. */
  get settling(): boolean {
    return this.bench.settling;
  }
  /** The program is over: the arm stays where it is. */
  halt(): void {
    this.bench.halt();
  }

  write(out: Float32Array, o: number): void {
    this.bench.write(out, o);
    const { at, place } = this.arm;
    const c = o + MOUNTED_LAYOUT.stride;
    out[c] = at.x;
    out[c + 1] = at.y;
    out[c + 2] = PLACES.indexOf(place);
  }
}

/** How far across the package is on a rover docked exactly, m. */
export const PACKAGE_ACROSS = DOCKING.package;
