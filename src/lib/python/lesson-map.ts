/**
 * The map a lesson gives its program (api-requests.md A8, widgets.md S25): `task.map`, `task.cell` and `task.top_left`,
 * worked out from the scene in one place, so the worker that hands it to Python and the page that shades a program's
 * grid over the room read the same cells. The same cells as `<GridSearch>` shows, too. No React.
 */
import { mapRows } from "@/lib/sim";
import type { RoverScene } from "./types";

/** The size of a cell when a scene says only that it has a map, m. */
export const MAP_CELL = 0.1;

/** `rows` from the top, "#" blocked and "." free; `cell` in metres; (`left`, `top`) the map's top-left corner in the room. */
export type LessonMap = { rows: string[]; cell: number; left: number; top: number };

const maps = new WeakMap<RoverScene, LessonMap>();

/** The map of a scene, or null for one whose lesson gives none. */
export function lessonMap(scene: RoverScene): LessonMap | null {
  if (!scene.map) return null;
  let map = maps.get(scene);
  if (!map) {
    const { minX, maxY } = scene.world.bounds;
    map = { rows: mapRows(scene.world, scene.map.cell), cell: scene.map.cell, left: minX, top: maxY };
    maps.set(scene, map);
  }
  return map;
}

/**
 * A program's grid set beside the lesson's map, a mark for each cell: "#" blocked on both, "+" blocked on the
 * program's alone (what growing the walls added, or a box the rover found), "." not blocked on the program's.
 */
export function shadeRows(map: LessonMap, rows: readonly string[]): string[] {
  return rows.map((row, r) => Array.from(row, (mark, c) => (mark !== "#" ? "." : map.rows[r]?.[c] === "#" ? "#" : "+")).join(""));
}
