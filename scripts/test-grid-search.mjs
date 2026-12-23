/**
 * Tests for the arithmetic behind GridSearch (src/components/robot/grid-search/model.ts). The numbers are the ones
 * chapter 8's lessons quote and its code labs print, so a failure means a lesson is now wrong.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-grid-search.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { mapFromWorld, mapFromRows, toCell, toXY, tally, grow, guessBetween, GridSearcher, search, routeSteps, routeCells, SMALL_ROOM } = await import("@/components/robot/grid-search/model");
const { COURSE_SCENES } = await import("@/lib/python/course-scenes");

const flat = COURSE_SCENES["plan-flat"].world;
const map = mapFromWorld(flat, 0.1);
const START = toCell(map, flat.start.x, flat.start.y);
const DOCK = toCell(map, flat.goals[0].x, flat.goals[0].y);
const SPOT = toCell(map, 0.25, -0.95);
const small = mapFromRows(SMALL_ROOM);

test("the flat at 10 cm is 26 × 22 cells with 80 blocked, and at 5 and 20 cm as lesson 8.1 says", () => {
  assert.deepEqual([map.cols, map.count], [26, 22]);
  assert.deepEqual(tally(map), { cells: 572, blocked: 80, grown: 0, free: 492 });
  const fine = mapFromWorld(flat, 0.05);
  assert.deepEqual([fine.cols, fine.count, tally(fine).cells, tally(fine).blocked], [52, 44, 2288, 280]);
  const coarse = mapFromWorld(flat, 0.2);
  assert.deepEqual([coarse.cols, coarse.count, tally(coarse).cells, tally(coarse).blocked], [13, 11, 143, 28]);
});

test("the bookshelf ends on a cell edge and the row above it stays free", () => {
  // The bookshelf fills columns 17 to 19 from row 6 down; a table leg 5 cm across blocks one cell or two.
  assert.equal(map.rows[5].slice(17, 20), "...");
  assert.equal(map.rows[6].slice(17, 20), "###");
  assert.equal(map.rows[21].slice(17, 20), "###");
  assert.equal(map.rows[6][6], "#");
  assert.equal(map.rows[2][6] + map.rows[3][6], "##");
});

test("the rover starts in cell (3, 2), the dock is cell (22, 18) and the open spot is (15, 20)", () => {
  assert.deepEqual(START, [3, 2]);
  assert.deepEqual(DOCK, [22, 18]);
  assert.deepEqual(SPOT, [15, 20]);
  assert.deepEqual([map.left, map.top], [-1.3, 1.1]);
  const middle = toXY(map, START);
  assert.ok(Math.abs(middle.x - -0.95) < 1e-9 && Math.abs(middle.y - 0.85) < 1e-9);
  // Lesson 8.1's cup at (0.38, −0.47): column 16, row 15.
  assert.deepEqual(toCell(map, 0.38, -0.47), [16, 15]);
});

test("breadth-first search: 35 steps after 469 cells on the flat, 6 after 20 in the small room", () => {
  const dock = search(map, START, DOCK, { algorithm: "bfs" });
  assert.deepEqual([dock.steps, dock.checked], [35, 469]);
  const spot = search(map, START, SPOT, { algorithm: "bfs" });
  assert.deepEqual([spot.steps, spot.checked], [30, 437]);
  const room = search(small, [0, 5], [4, 3], { algorithm: "bfs" });
  assert.deepEqual([room.steps, room.checked], [6, 20]);
  assert.deepEqual(room.route, [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [4, 4], [4, 3]]);
});

test("taking the newest cell first wanders: 209 steps after 298 cells", () => {
  const dock = search(map, START, DOCK, { algorithm: "bfs", newestFirst: true });
  assert.deepEqual([dock.steps, dock.checked], [209, 298]);
});

test("A*: the same 35 steps after 206 cells; 30 after 31 over open floor; 6 after 11 in the small room", () => {
  const dock = search(map, START, DOCK, { algorithm: "astar" });
  assert.deepEqual([dock.steps, dock.checked], [35, 206]);
  const spot = search(map, START, SPOT, { algorithm: "astar" });
  assert.deepEqual([spot.steps, spot.checked], [30, 31]);
  const room = search(small, [0, 5], [4, 3], { algorithm: "astar" });
  assert.deepEqual([room.steps, room.checked], [6, 11]);
  assert.equal(guessBetween(START, DOCK), 35);
  assert.equal(guessBetween(START, SPOT), 30);
});

test("the guess alone: 61 steps after 169 cells to the dock, 30 after 31 over open floor", () => {
  const dock = search(map, START, DOCK, { algorithm: "greedy" });
  assert.deepEqual([dock.steps, dock.checked], [61, 169]);
  const spot = search(map, START, SPOT, { algorithm: "greedy" });
  assert.deepEqual([spot.steps, spot.checked], [30, 31]);
});

test("with diagonal steps the route to the dock is 3.21 m, and it never cuts a corner", () => {
  const dock = search(map, START, DOCK, { algorithm: "astar", diagonal: true });
  assert.equal(((dock.cells ?? 0) * map.cell).toFixed(2), "3.21");
  const route = dock.route ?? [];
  for (let i = 1; i < route.length; i++) {
    const [c0, r0] = route[i - 1];
    const [c1, r1] = route[i];
    if (c0 !== c1 && r0 !== r1) assert.ok(map.rows[r0][c1] === "." && map.rows[r1][c0] === ".", `the step into (${c1}, ${r1}) cuts a corner`);
  }
  // Six straight steps and four diagonal ones on 10 cm cells: 1.17 m (lesson 8.3).
  const zigzag = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 1], [8, 2], [9, 3], [10, 4]];
  assert.equal((routeCells(zigzag) * 0.1).toFixed(2), "1.17");
  assert.equal(routeSteps(zigzag), 10);
});

test("growing the blocked cells: 310, 151 and 22 free cells; routes of 43 and 47 steps; then none", () => {
  assert.deepEqual([1, 2, 3].map((n) => tally(grow(map, n)).free), [310, 151, 22]);
  assert.equal(grow(map, 0), map);
  assert.deepEqual([0, 1, 2, 3].map((n) => search(grow(map, n), START, DOCK, { algorithm: "astar" }).steps), [35, 43, 47, null]);
  const grown = tally(grow(map, 1));
  assert.deepEqual([grown.blocked, grown.grown, grown.free], [80, 182, 310]);
});

test("a search steps one cell at a time and says what it has found", () => {
  const searcher = new GridSearcher(small, [0, 5], [4, 3], { algorithm: "bfs" });
  assert.deepEqual([searcher.checked, searcher.frontierSize, searcher.done], [0, 1, false]);
  assert.equal(searcher.step(), true);
  // The start has been checked; its two free neighbours, right and up, wait on the frontier one step away.
  assert.deepEqual([searcher.checked, searcher.frontierSize], [1, 2]);
  assert.deepEqual(searcher.frontier().map((key) => searcher.cellOf(key)), [[1, 5], [0, 4]]);
  assert.deepEqual(searcher.frontier().map((key) => searcher.stepsTo(key)), [1, 1]);
  assert.equal(searcher.route(), null);
  let turns = 1;
  while (searcher.step()) turns++;
  assert.deepEqual([turns, searcher.checked, searcher.done, searcher.reached], [20, 20, true, true]);
  assert.equal(searcher.step(), false);
  assert.equal(searcher.order.length, 20);
  assert.deepEqual(searcher.cellOf(searcher.order[0]), [0, 5]);
  assert.deepEqual(searcher.cellOf(searcher.order[19]), [4, 3]);
});

test("a goal that is walled off ends the search with no route", () => {
  const walled = mapFromRows(["....", ".###", ".#..", ".#.."]);
  const result = search(walled, [0, 0], [3, 3], { algorithm: "bfs" });
  assert.equal(result.route, null);
  assert.equal(result.checked, 7);
  for (const algorithm of ["astar", "greedy"]) assert.equal(search(walled, [0, 0], [3, 3], { algorithm }).route, null);
});
