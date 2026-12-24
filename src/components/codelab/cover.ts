/**
 * The floor a rover has been over, worked out on the page from a recording, for the picture's green tint and its
 * "Covered" readout. The same grid and the same rule as the `coverage` check (src/lib/sim/coverage.ts), so the
 * number on the picture and the number in the check's sentence agree.
 */
import { type Recording, type RoverScene, SIM_DT, roverParams } from "@/lib/python";
import { type CoverGrid, Coverage, coverGrid } from "@/lib/sim";

export type FloorCover = {
  grid: CoverGrid;
  /** The cells the `coverage` check counts: the ones the rover's centre could reach. */
  cover: Coverage;
  /** Every cell of floor the rover's body has been over, up to the walls: what the picture tints. */
  swept: Coverage;
  /** The times at which a cell was covered, s, in order: one entry a cell. */
  times: number[];
  /** Frames of the recording taken in so far. */
  frames: number;
};

const grids = new WeakMap<RoverScene, CoverGrid>();
const covers = new WeakMap<Recording, FloorCover>();

/** The grid of a scene's floor: which cells the rover could reach at all. Worked out once a scene. */
export function floorGrid(scene: RoverScene): CoverGrid {
  let grid = grids.get(scene);
  if (!grid) {
    grid = coverGrid(scene.world, roverParams(scene).bodyRadius);
    grids.set(scene, grid);
  }
  return grid;
}

/**
 * What a recording has covered, kept up to date as the recording grows: each call takes in the frames that have
 * arrived since the last one, so a ten-minute run costs its frames once and not once a picture.
 */
export function floorCover(recording: Recording, scene: RoverScene): FloorCover {
  const grid = floorGrid(scene);
  let made = covers.get(recording);
  // A recording cut short (Stop), or one of another room: start again.
  if (!made || made.grid !== grid || made.frames > recording.count) {
    made = { grid, cover: new Coverage(grid), swept: new Coverage({ ...grid, reachable: grid.floor }), times: [], frames: 0 };
    covers.set(recording, made);
  }
  for (let i = made.frames; i < recording.count; i++) {
    const x = recording.at(i, 0);
    const y = recording.at(i, 1);
    const before = made.cover.count;
    if (made.cover.visit(x, y, i * SIM_DT)) for (let k = before; k < made.cover.count; k++) made.times.push(i * SIM_DT);
    made.swept.visit(x, y, i * SIM_DT);
  }
  made.frames = recording.count;
  return made;
}

/** How many cells were covered by time `t`. */
export function coveredBy(cover: FloorCover, t: number): number {
  const times = cover.times;
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t + 1e-9) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The share of the reachable floor covered by time `t`, 0 to 1. */
export function shareBy(cover: FloorCover, t: number): number {
  return cover.grid.count > 0 ? coveredBy(cover, t) / cover.grid.count : 1;
}
