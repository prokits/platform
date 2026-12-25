/**
 * The buildings a delivery project draws from (lesson 11.2), by number: `building-7` is number 7. They are those in
 * which the course's own delivery program leaves the package on the table without touching anything, five times out of
 * five: with the building's own random numbers and with four others. Where it cannot, a learner's good program could
 * lose by luck.
 *
 * Written by `node --import ./scripts/ts-hooks.mjs scripts/study-buildings.mjs --pool`: do not edit the lists by hand.
 */
export const BUILDING_SEEDS: readonly number[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 26,
  27, 28, 29, 31, 32, 33, 34, 35, 36, 37, 38, 40, 41, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 55,
  56, 57, 58, 60, 61, 62, 63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74, 75, 76, 78, 79, 80, 81, 82, 83,
  84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 105, 107, 108, 109, 110,
  111, 112, 113, 114, 115, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 129, 130, 131, 132, 133, 134, 135, 136, 137,
  138, 139, 140, 141, 143, 144, 145, 146, 147, 148, 149,
];

/**
 * The twenty buildings of lesson 11.1: of all the runs of twenty numbers in the pool, the one in which the lesson's two
 * programs do most nearly as they do in the whole of it.
 */
export const LESSON_TWENTY: readonly number[] = [76, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96];
