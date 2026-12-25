/**
 * How two programs came out in every place they can be tested in. These are runs of the course's own simulator, written
 * down so that the pictures of this lesson can draw samples from them without driving 191 runs again.
 *
 * Two tests hold them: `pnpm test:delivery` runs `first-delivery` in each of BUILDING_SEEDS, seeded with the building's
 * number, and `pnpm test:deciding` lesson 6.5's vacuum with the reversing escape in each of ROOM_SEEDS for 600 s. When one
 * of them fails after a change to the simulator, it prints what belongs here.
 */

/** The lesson's twenty buildings, in the order of the tiles. */
export const LESSON_BUILDINGS = [76, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96];

/** The buildings of the pool of 136 in which `first-delivery` does not deliver: 60 of them. */
export const NOT_DELIVERED: ReadonlySet<number> = new Set([
  1, 2, 3, 6, 7, 8, 10, 11, 12, 13, 15, 16, 20, 21, 23, 27, 31, 32, 33, 35, 40, 43, 46, 47, 48, 50, 52, 57, 58, 61, 64, 65, 70, 71, 72, 74, 75, 76, 80, 82, 84, 88, 89, 90, 93, 95, 98, 100, 110, 113, 115,
  119, 121, 133, 139, 140, 144, 145, 147, 148,
]);

/** The rooms of lesson 6.5's pool of 55 in which the reversing vacuum falls, and where it goes over the edge, m. */
export const FALLS: ReadonlyMap<number, { x: number; y: number }> = new Map([
  [4, { x: -1.01, y: 0.73 }],
  [27, { x: 1.0, y: -0.55 }],
  [29, { x: 1.1, y: -0.04 }],
  [30, { x: -1.0, y: 0.64 }],
  [39, { x: 0.8, y: 0.7 }],
  [44, { x: 0.62, y: 0.91 }],
  [45, { x: 0.53, y: -0.7 }],
  [50, { x: -0.9, y: 0.7 }],
  [61, { x: 0.9, y: -0.62 }],
  [64, { x: 1.06, y: 0.24 }],
]);
