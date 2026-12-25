/**
 * Chapter 9's arm standing on chapter 8's rover (docs/curriculum/widgets.md, S29). The joints, the fingers, the grasp,
 * the contacts and the effort are `BenchSim`'s own: this file only tells it, at every step, what the rover has brought
 * the arm to. The shoulder is over the rover's middle and the arm reaches out to the rover's right.
 *
 * The package is somewhere in the room: on a station, in the fingers, on the rover or on the floor. Where the arm sees
 * it follows from where the rover really is, so a rover parked 2 cm out has a package 2 cm out.
 */
import { type Vec2 } from "@/lib/math/vec";
import { BENCH_ARM, type Bench, type ItemColour, type ItemKind, type Joints, REACH } from "./bench-arm";
import { BenchSim, type LiveItem } from "./bench-sim";
import type { Pose } from "./diffdrive";
import { DOCKING, type Parked, type Station, type StationId, acrossFrom, nearestDock, packageSpot, parkedAt, placeAcross, surroundings } from "./stations";

/** Straight up: how the arm rides while the rover drives. */
export const ARM_UP: Joints = [Math.PI / 2, 0];
/** The arm counts as up while each joint is this near it, rad. */
export const UP_WITHIN = 0.05;

export const isUp = (q: readonly number[]): boolean => Math.abs(q[0] - ARM_UP[0]) <= UP_WITHIN + 1e-9 && Math.abs(q[1] - ARM_UP[1]) <= UP_WITHIN + 1e-9;

/** Where the package is. */
export type PackagePlace = "shelf" | "table" | "held" | "falling" | "rover" | "floor";

/** The arm and what stands beside it. `BenchSim` steps this bench once the rover's surroundings have replaced its table. */
const mounted = (): Bench => ({ name: "arm-bench", title: "Arm on the rover", start: [...ARM_UP], pad: null, tray: null, items: [{ kind: "parcel", colour: "red", x: DOCKING.package }], bins: [], holding: null });

export class RoverArm {
  readonly stations: readonly Station[];
  readonly sim: BenchSim;
  /** When the package came to rest on the drop table, s. Null while it is not lying there. */
  deliveredAt: number | null = null;
  /** The station the arm has beside it, and where. Null out on the floor. */
  parked: Parked | null = null;
  /** Where the package stands in the room, while neither the arm nor the rover carries it. */
  private anchor: Vec2 | null;
  /** How far ahead of the arm's plane the package is, m: it rides in the fingers as it was taken. */
  private along = 0;
  private pose: Pose;

  constructor(stations: readonly Station[], pose: Pose) {
    this.stations = stations;
    this.sim = new BenchSim(mounted());
    this.pose = pose;
    const shelf = stations.find((one) => one.id === "shelf");
    this.anchor = shelf ? packageSpot(shelf) : null;
    this.arrange();
  }

  get package(): LiveItem {
    return this.sim.items[0];
  }

  /** The arm is out: more than 0.05 rad from straight up. The wheels are locked while it is. */
  get out(): boolean {
    return !isUp(this.sim.q);
  }

  /** The rover is docked at a station: the arm may work. */
  get docked(): boolean {
    return this.parked?.docked ?? false;
  }

  /** How the rover stands to the nearest dock, docked or not. */
  nearest(): Parked | null {
    return nearestDock(this.stations, this.pose);
  }

  /** Where the package is in the room. */
  get at(): Vec2 {
    return this.anchor ?? placeAcross(this.pose, this.package.x, this.along);
  }

  get place(): PackagePlace {
    const item = this.package;
    if (item.state === "held") return "held";
    if (item.state === "off") return "floor";
    if (item.state === "falling" || item.state === "rolling") return "falling";
    if (!this.anchor) return "rover";
    return this.stands ?? "floor";
  }
  /** The station the package stands on. */
  private stands: StationId | null = "shelf";

  /** What the camera sees on the station the rover is docked at: the package and how far across its middle is, or null. */
  look(): { colour: ItemColour | null; kind: ItemKind; x: number } | null {
    const item = this.package;
    if (!this.parked || item.away || item.state !== "standing" || this.stands !== this.parked.station.id) return null;
    if (Math.abs(item.x) > REACH.outer) return null;
    return { colour: null, kind: "package", x: item.x };
  }

  /** The rover has moved: put the station and the package where the arm now has them. */
  private arrange(): void {
    const nearest = this.nearest();
    // An arm that is already out keeps the station it was reaching into, should the rover roll on a little.
    const kept = this.out && this.parked ? parkedAt(this.parked.station, this.pose) : null;
    this.parked = nearest?.docked ? nearest : kept;
    this.sim.surround(surroundings(this.parked));
    if (!this.anchor) return;
    const seen = acrossFrom(this.pose, this.anchor);
    this.along = seen.along;
    // Something on the floor is only a sight; something on a station can be taken, once the rover is docked there.
    const here = this.package.state === "off" ? Math.hypot(seen.x, seen.along) < 0.6 : this.parked !== null && this.stands === this.parked.station.id;
    this.sim.move(this.package.id, here ? seen.x : null);
  }

  step(dt: number, pose: Pose): void {
    this.pose = pose;
    this.arrange();
    const item = this.package;
    const before = item.state;
    const x = item.x;
    this.sim.step(dt);
    // Fingers that close on it push it to their middle, and it stays where they pushed it.
    if (item.state === "standing" && this.anchor && !item.away && item.x !== x) this.anchor = placeAcross(pose, item.x, this.along);
    if (item.state === before) return;
    if (item.state === "held") {
      this.anchor = null;
      this.stands = null;
      this.deliveredAt = null;
    } else if (item.state === "standing" || item.state === "off") {
      const under = item.state === "off" ? null : this.sim.under(item.x);
      // On the rover's own deck it rides along. Anywhere else it stays in the room.
      this.anchor = under === "the rover" ? null : placeAcross(pose, item.x, this.along);
      this.stands = under && under !== "the rover" && this.parked ? this.parked.station.id : null;
      if (this.stands === "table") this.deliveredAt = this.sim.t;
    }
  }

  /** The package is on the drop table and the fingers have let go of it. */
  get delivered(): boolean {
    return this.deliveredAt !== null && this.place === "table";
  }
}

/** Where the hand is when the arm is up: over the rover's middle, 0.35 m above the shoulder. */
export const HAND_UP = BENCH_ARM.links[0] + BENCH_ARM.links[1];
