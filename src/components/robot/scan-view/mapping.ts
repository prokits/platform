/**
 * The scan view's grid mode (lesson 8.1): a rover wanders a room by itself, scans once a second from where it
 * truly is, and the cell each reading ends in gets a mark. No React in here, so it can be tested by itself
 * (scripts/test-scan-view.mjs).
 *
 * One mark is a light cell; two or more make it a marked cell, so a single stray reading does not block one.
 * The marks are compared with the room's own map (`mapFromWorld`, the same cells chapter 8 plans on).
 */
import type { Vec2 } from "@/lib/math/vec";
import { type Pose, type RoverParams, type World, DEFAULT_ROVER, Rover, createRng } from "@/lib/sim";
import { type Cell, type GridMap, mapFromWorld } from "../grid-search/model";
import { type Wander, WANDER, wanderTwist } from "../wander";

export type MappingSetup = {
  world: World;
  params?: Partial<RoverParams>;
  /** Readings in a scan. */
  beams: number;
  /** Spread of the wobble in each reading, m. */
  noise: number;
  /** The side of a cell, m. */
  cell: number;
  /** How long the rover wanders, s. */
  duration: number;
  /** Seconds between scans. */
  every: number;
  /** Changes to the wander's own numbers. */
  wander?: Partial<Wander>;
  seed: number;
};

/** One scan as it was taken: where the rover was, and where each reading that hit something put it. */
export type ScanShot = {
  /** Which scan this is, counting from 1. */
  number: number;
  /** When it was taken, s. */
  at: number;
  from: Pose;
  /** Where the readings that ended on something ended, in the room. */
  ends: Vec2[];
  /** How many of those ended on the map; the rest ended a little outside a wall and are not marked. */
  onMap: number;
  /** Readings that ran out without meeting anything. */
  missed: number;
};

export type MappingCounts = {
  /** Cells with exactly one mark. */
  once: number;
  /** Cells with two marks or more: the cells that count as marked. */
  marked: number;
  /** Marked cells the map says are blocked. */
  found: number;
  /** Marked cells the map says are free. */
  wrong: number;
  /** Blocked cells on the map. */
  blocked: number;
};

const DT = 0.01;

/** A mark counts once a cell has this many. */
export const MARKED = 2;

export class MappingRun {
  readonly setup: MappingSetup;
  /** The room's own map: what the marks are compared against. */
  readonly map: GridMap;
  /** Marks in each cell, row by row from the top. */
  readonly marks: Uint16Array;
  readonly rover: Rover;
  /** Every scan so far counts here; `last` is the newest. */
  scans = 0;
  last: ScanShot | null = null;
  /** Where the rover has been, a point every tenth of a second. */
  readonly trail: Vec2[];
  private readonly wander: Wander;
  private readonly rng;
  private readonly params: RoverParams;
  private readonly total: number;
  private readonly scanEvery: number;
  private readonly lookEvery: number;
  private steps = 0;
  private turning = 0;
  /** Time handed to `advance` that has not yet made a whole step, s. */
  private owed = 0;

  constructor(setup: MappingSetup) {
    this.setup = setup;
    this.map = mapFromWorld(setup.world, setup.cell);
    this.marks = new Uint16Array(this.map.cols * this.map.count);
    this.params = { ...DEFAULT_ROVER, ...setup.params };
    this.wander = { ...WANDER, ...setup.wander };
    // The rover itself is perfect here: the marks are made from where it truly is. The wobble in each reading is added
    // below, and only to readings that met something, so one that ran out is exactly the scanner's longest.
    this.rover = new Rover(setup.world, setup.params, {}, setup.seed);
    this.rng = createRng(setup.seed);
    this.total = Math.max(1, Math.round(setup.duration / DT));
    this.scanEvery = Math.max(1, Math.round(setup.every / DT));
    this.lookEvery = Math.max(1, Math.round(this.wander.look / DT));
    this.trail = [{ x: this.rover.pose.x, y: this.rover.pose.y }];
  }

  /** Seconds wandered so far. */
  get time(): number {
    return this.steps * DT;
  }

  get duration(): number {
    return this.total * DT;
  }

  /** Scans a whole run takes. */
  get scansDue(): number {
    return Math.ceil(this.total / this.scanEvery);
  }

  get done(): boolean {
    return this.steps >= this.total;
  }

  /** Let `seconds` pass. True when a scan was taken in them. */
  advance(seconds: number): boolean {
    this.owed += seconds;
    let scanned = false;
    while (this.owed >= DT - 1e-9 && !this.done) {
      this.owed -= DT;
      if (this.step()) scanned = true;
    }
    if (this.done) this.owed = 0;
    return scanned;
  }

  /** Run to the end. */
  finish(): void {
    while (!this.done) this.step();
  }

  /** One hundredth of a second. True when it began with a scan. */
  private step(): boolean {
    const scanned = this.steps % this.scanEvery === 0;
    if (scanned) this.scan();
    if (this.steps % this.lookEvery === 0) {
      const next = wanderTwist(this.rover.scan(this.setup.beams), this.turning, this.params, this.wander);
      this.turning = next.turning;
      this.rover.setTwist(next.v, next.w);
    }
    this.rover.step(DT);
    this.steps++;
    if (this.steps % 10 === 0) this.trail.push({ x: this.rover.pose.x, y: this.rover.pose.y });
    if (this.done) this.rover.stop();
    return scanned;
  }

  /** Take a scan and mark the cell each of its readings ends in. */
  private scan(): void {
    const { beams } = this.setup;
    const reach = this.params.rangeMax;
    const from = { ...this.rover.pose };
    const exact = this.rover.scan(beams, reach);
    const ends: Vec2[] = [];
    let onMap = 0;
    let missed = 0;
    for (let i = 0; i < beams; i++) {
      // A reading at the scanner's longest met nothing, so it ends at nothing.
      if (exact[i] >= reach - 1e-6) {
        missed++;
        continue;
      }
      const reading = Math.min(reach, Math.max(0, exact[i] + this.rng.gauss(this.setup.noise)));
      const a = from.theta + (i / beams) * Math.PI * 2;
      const end = { x: from.x + Math.cos(a) * reading, y: from.y + Math.sin(a) * reading };
      ends.push(end);
      const cell = this.cellAt(end);
      if (!cell) continue;
      onMap++;
      this.marks[cell[1] * this.map.cols + cell[0]]++;
    }
    this.scans++;
    this.last = { number: this.scans, at: this.time, from, ends, onMap, missed };
  }

  /** The cell a point of the room is in, or null when it is off the map: beyond a wall. */
  cellAt(point: Vec2): Cell | null {
    const { map } = this;
    const col = Math.floor((point.x - map.left) / map.cell);
    const row = Math.floor((map.top - point.y) / map.cell);
    if (col < 0 || col >= map.cols || row < 0 || row >= map.count) return null;
    return [col, row];
  }

  /** Marks in a cell. */
  marksAt(col: number, row: number): number {
    return this.marks[row * this.map.cols + col] ?? 0;
  }

  counts(): MappingCounts {
    const { map, marks } = this;
    const out: MappingCounts = { once: 0, marked: 0, found: 0, wrong: 0, blocked: 0 };
    for (let row = 0; row < map.count; row++) {
      for (let col = 0; col < map.cols; col++) {
        const solid = map.rows[row][col] !== ".";
        if (solid) out.blocked++;
        const n = marks[row * map.cols + col];
        if (n === 0) continue;
        if (n < MARKED) out.once++;
        else {
          out.marked++;
          if (solid) out.found++;
          else out.wrong++;
        }
      }
    }
    return out;
  }

  /** Of the marked cells the map says are free, how many touch the edge of the map: the walls. */
  wrongAtWalls(): number {
    const { map, marks } = this;
    let n = 0;
    for (let row = 0; row < map.count; row++) {
      for (let col = 0; col < map.cols; col++) {
        if (marks[row * map.cols + col] < MARKED || map.rows[row][col] !== ".") continue;
        if (row === 0 || col === 0 || row === map.count - 1 || col === map.cols - 1) n++;
      }
    }
    return n;
  }
}
