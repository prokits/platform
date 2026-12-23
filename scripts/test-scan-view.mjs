/**
 * The scan view's model: a ring of distance readings from a spot in a room, and which reading points where.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-scan-view.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { Scanner, apart, beamAt, direction, bearing, nearest, shown } = await import("@/components/robot/scan-view/model");
const { DEFAULT_ROVER } = await import("@/lib/sim");

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(3)} is not within ${tol} of ${b}`);
const room = (obstacles = [], half = 1) => ({ kind: "rover", title: "Test room", world: { bounds: { minX: -half, maxX: half, minY: -half, maxY: half }, obstacles, goals: [], start: { x: 0, y: 0, theta: 0 } } });
const sonar = { ...DEFAULT_ROVER, rangeModel: "sonar" };

test("in the middle of a 2 m room every reading along an axis is 1 m, and the list starts ahead and goes round to the left", () => {
  const scan = new Scanner(room(), DEFAULT_ROVER, 36, 0).at({ x: 0, y: 0, theta: 0 });
  assert.equal(scan.beams.length, 36);
  for (const i of [0, 9, 18, 27]) near(scan.beams[i].distance, 1, 1e-9, `scan[${i}]`);
  assert.deepEqual([0, 9, 18, 27].map((i) => scan.beams[i].angle), [0, 90, 180, 270]);
  // scan[9] points up the screen for a rover facing right: to its left.
  near(scan.beams[9].end.x, 0, 1e-9, "scan[9] end x");
  near(scan.beams[9].end.y, 1, 1e-9, "scan[9] end y");
  near(scan.beams[4].distance, 1 / Math.cos((40 * Math.PI) / 180), 1e-9, "scan[4], 40 degrees");
});

test("the readings turn with the rover: facing up the screen, the wall on the right of the screen is to the rover's right", () => {
  const scanner = new Scanner(room([], 1), DEFAULT_ROVER, 36, 0);
  const scan = scanner.at({ x: 0.5, y: 0, theta: Math.PI / 2 });
  near(scan.beams[27].distance, 0.5, 1e-9, "scan[27], to the right");
  near(scan.beams[9].distance, 1.5, 1e-9, "scan[9], to the left");
  near(scan.beams[0].distance, 1, 1e-9, "scan[0], ahead");
});

test("the front sensor starts at the front of the body, the scan at its centre", () => {
  const scan = new Scanner(room(), DEFAULT_ROVER, 36, 0).at({ x: 0, y: 0, theta: 0 });
  near(scan.front, 1 - DEFAULT_ROVER.bodyRadius, 1e-9, "robot.range()");
  near(scan.beams[0].distance, 1, 1e-9, "scan[0]");
});

test("a beam with nothing in reach reads the scanner's longest, 2 m, and is marked as a miss", () => {
  const scan = new Scanner(room([], 3), DEFAULT_ROVER, 36, 0.01).at({ x: 0, y: 0, theta: 0 });
  assert.equal(scan.reach, 2);
  assert.ok(scan.beams.every((b) => !b.hit && b.distance === 2), "every beam runs out in a 6 m room");
  assert.equal(nearest(scan.beams), null);
});

test("noise wobbles each reading by about a centimetre, and a rover standing still reads the same numbers twice", () => {
  const scanner = new Scanner(room(), DEFAULT_ROVER, 36, 0.01);
  const exact = new Scanner(room(), DEFAULT_ROVER, 36, 0).at({ x: 0.2, y: -0.1, theta: 0.3 });
  const a = scanner.at({ x: 0.2, y: -0.1, theta: 0.3 });
  const b = scanner.at({ x: 0.2, y: -0.1, theta: 0.3 });
  assert.deepEqual(a.beams.map((x) => x.distance), b.beams.map((x) => x.distance));
  const off = a.beams.map((x, i) => x.distance - exact.beams[i].distance);
  assert.ok(off.some((d) => Math.abs(d) > 0.002), "some readings are off");
  assert.ok(off.every((d) => Math.abs(d) < 0.04), "none is off by more than 4 cm");
});

test("a doorway is a run of long readings between short ones", () => {
  // A wall 0.5 m to the rover's right (down the screen) with a 0.5 m gap level with the rover.
  const wall = [
    { kind: "rect", x: -0.625, y: -0.5, w: 0.75, h: 0.06 },
    { kind: "rect", x: 0.625, y: -0.5, w: 0.75, h: 0.06 },
  ];
  const scan = new Scanner(room(wall, 1), DEFAULT_ROVER, 36, 0).at({ x: 0, y: 0, theta: 0 });
  near(scan.beams[27].distance, 1, 1e-9, "scan[27] goes through the gap to the room's wall");
  near(scan.beams[24].distance, 0.47 / Math.cos((30 * Math.PI) / 180), 1e-6, "scan[24] meets the wall beside the gap");
  near(scan.beams[30].distance, 0.47 / Math.cos((30 * Math.PI) / 180), 1e-6, "scan[30] meets the wall on the other side");
  assert.ok(scan.beams[27].distance > 1.8 * scan.beams[24].distance);
});

test("the scanner looks straight through glass; the front sensor hears it", () => {
  const glass = [{ kind: "rect", x: 0.5, y: 0, w: 0.02, h: 0.6, glass: true }];
  const scan = new Scanner(room(glass, 1), sonar, 36, 0).at({ x: -0.4, y: 0, theta: 0 });
  near(scan.beams[0].distance, 1.4, 1e-9, "scan[0] reads the wall behind the glass");
  near(scan.front, 0.49 + 0.4 - DEFAULT_ROVER.bodyRadius, 0.011, "robot.range() reads the glass");
});

test("the rover fits in open floor, not in a wall or outside the room", () => {
  const scanner = new Scanner(room([{ kind: "rect", x: 0.5, y: 0, w: 0.2, h: 0.2 }]), DEFAULT_ROVER);
  assert.equal(scanner.fits({ x: 0, y: 0 }), true);
  assert.equal(scanner.fits({ x: 0.45, y: 0 }), false);
  assert.equal(scanner.fits({ x: 0.33, y: 0 }), false, "the body is 9 cm round");
  assert.equal(scanner.fits({ x: 0.3, y: 0 }), true);
  assert.equal(scanner.fits({ x: 0.95, y: 0.9 }), false);
});

test("angles: how far apart, which beam, and which way in words", () => {
  assert.equal(apart(350, 10), 20);
  assert.equal(apart(270, 255), 15);
  assert.equal(apart(0, 180), 180);
  assert.equal(beamAt(270, 36), 27);
  assert.equal(beamAt(356, 36), 0);
  assert.equal(beamAt(-90, 36), 27);
  assert.equal(direction(0), "straight ahead");
  assert.equal(direction(90), "to the left");
  assert.equal(direction(180), "straight behind");
  assert.equal(direction(270), "to the right");
  assert.equal(direction(40), "ahead and to the left");
  assert.equal(direction(300), "ahead and to the right");
  near(bearing({ x: 0, y: 0, theta: Math.PI / 2 }, { x: 1, y: 0 }), 270, 1e-9, "a point on the right of the screen, facing up");
  near(bearing({ x: 0, y: 0, theta: 0 }, { x: -1, y: 0 }), 180, 1e-9, "a point behind");
  assert.equal(shown(0.3749), "0.37");
});

test("the nearest reading is the shortest one that hit something", () => {
  const scan = new Scanner(room([{ kind: "circle", x: 0, y: 0.4, r: 0.05 }], 1), DEFAULT_ROVER, 36, 0).at({ x: 0, y: 0, theta: 0 });
  const n = nearest(scan.beams);
  assert.equal(n.index, 9);
  near(n.distance, 0.35, 1e-9, "the post to the left");
});

// Grid mode (lesson 8.1): a rover wanders by itself and the cell each reading ends in is marked.

const { MappingRun, MARKED } = await import("@/components/robot/scan-view/mapping");
const { WANDER, wanderTwist } = await import("@/components/robot/wander");
const { resolveScene, roverParams } = await import("@/lib/python/scenes");

const flat = resolveScene("rover", "plan-flat");
const mapping = (changes = {}) => new MappingRun({ world: flat.world, params: roverParams(flat), beams: 36, noise: 0.01, cell: 0.1, duration: 30, every: 1, seed: 4, ...changes });

test("the wander drives on when the strip ahead is clear, and turns on the spot toward the open side when it is not", () => {
  const clear = Array.from({ length: 36 }, () => 2);
  assert.deepEqual(wanderTwist(clear, 0, DEFAULT_ROVER), { v: WANDER.speed, w: 0, turning: 0 });
  // Something 0.3 m dead ahead, and a wall close on the right: it turns left, and keeps to that choice.
  const blocked = clear.map((d, i) => (i === 0 ? 0.3 : i > 18 ? 0.4 : d));
  assert.deepEqual(wanderTwist(blocked, 0, DEFAULT_ROVER), { v: 0, w: WANDER.turn, turning: 1 });
  assert.deepEqual(wanderTwist(blocked, -1, DEFAULT_ROVER), { v: 0, w: -WANDER.turn, turning: -1 });
  // 0.45 m ahead is far enough to drive on, but not far enough to stop a turn that has begun.
  const middling = clear.map((d, i) => (i === 0 ? 0.45 : d));
  assert.equal(wanderTwist(middling, 0, DEFAULT_ROVER).v, WANDER.speed);
  assert.equal(wanderTwist(middling, 1, DEFAULT_ROVER).w, WANDER.turn);
});

test("one scan in an empty room marks only cells along the walls, and a second scan from the same spot makes them count", () => {
  const world = { bounds: { minX: -1, maxX: 1, minY: -1, maxY: 1 }, obstacles: [], goals: [], start: { x: 0, y: 0, theta: 0 } };
  // A wander that never moves: the speed is zero, and nothing is near enough to turn from.
  const run = new MappingRun({ world, beams: 36, noise: 0, cell: 0.1, duration: 2, every: 1, wander: { speed: 0, near: 0.1 }, seed: 1 });
  assert.equal(run.scansDue, 2);
  run.advance(0.5);
  assert.equal(run.scans, 1);
  let once = run.counts();
  assert.equal(once.marked, 0, "nothing is marked after one scan");
  assert.ok(once.once > 0);
  for (let row = 1; row < 19; row++) for (let col = 1; col < 19; col++) assert.equal(run.marksAt(col, row), 0, `cell (${col}, ${row}) is not at a wall`);
  run.finish();
  assert.equal(run.scans, 2);
  const twice = run.counts();
  assert.equal(twice.once, 0);
  assert.equal(twice.marked, once.once, "the same cells, hit again");
  assert.equal(twice.blocked, 0);
  assert.equal(twice.wrong, twice.marked, "an empty room's map has no blocked cells, so every mark is where the map says free");
  assert.equal(run.wrongAtWalls(), twice.marked);
  assert.equal(MARKED, 2);
});

test("a reading that ends beyond a wall is off the map, and one that meets nothing ends nowhere", () => {
  const run = mapping();
  assert.equal(run.cellAt({ x: -1.301, y: 0 }), null);
  assert.equal(run.cellAt({ x: 1.3, y: 0 }), null);
  assert.equal(run.cellAt({ x: 0, y: 1.1001 }), null);
  assert.deepEqual(run.cellAt({ x: -1.299, y: 1.099 }), [0, 0]);
  assert.deepEqual(run.cellAt({ x: 1.299, y: -1.099 }), [25, 21]);
  // A 6 m hall: from its middle the scanner's 2 m reach meets nothing, and no cell is marked.
  const hall = { bounds: { minX: -3, maxX: 3, minY: -3, maxY: 3 }, obstacles: [], goals: [], start: { x: 0, y: 0, theta: 0 } };
  const far = new MappingRun({ world: hall, beams: 36, noise: 0.01, cell: 0.1, duration: 1, every: 1, wander: { speed: 0 }, seed: 1 });
  far.finish();
  assert.equal(far.last.missed, 36);
  assert.equal(far.last.ends.length, 0);
  assert.deepEqual(far.counts(), { once: 0, marked: 0, found: 0, wrong: 0, blocked: 0 });
});

test("thirty seconds on the flat: 30 scans, no bumps, and the marks the lesson quotes", () => {
  const run = mapping();
  assert.equal(run.scansDue, 30);
  run.finish();
  assert.ok(run.done);
  near(run.time, 30, 1e-9, "time");
  assert.equal(run.scans, 30);
  assert.equal(run.rover.collisions, 0, "the wander never touches anything");
  near(run.rover.odometer, 6.16, 0.02, "distance driven");
  const count = run.counts();
  assert.deepEqual(count, { once: 10, marked: 93, found: 37, wrong: 56, blocked: 80 });
  assert.equal(run.wrongAtWalls(), 52, "nearly all the marks where the map says free are along the walls");
  // The bookshelf's near face is found from top to bottom; its inside and its far face are never seen.
  for (let row = 6; row < 22; row++) {
    assert.ok(run.marksAt(17, row) >= MARKED, `bookshelf face, row ${row}`);
    if (row > 6) assert.equal(run.marksAt(18, row) + run.marksAt(19, row), 0, `bookshelf inside, row ${row}`);
  }
  // The other four marks where the map says free are beside a face that lies along a line between cells: the
  // bookshelf's top (row 5) and the cabinet's (row 14).
  const beside = [];
  for (let row = 1; row < 21; row++) for (let col = 1; col < 25; col++) if (run.marksAt(col, row) >= MARKED && run.map.rows[row][col] === ".") beside.push(`${col},${row}`);
  assert.deepEqual(beside, ["17,5", "19,5", "2,14", "3,14"]);
  // All four table legs.
  for (const [col, row] of [[6, 3], [10, 3], [6, 6], [10, 6]]) assert.ok(run.marksAt(col, row) >= MARKED, `table leg (${col}, ${row})`);
});

test("the run is the same however the time is handed to it, and the same again from the same seed", () => {
  const whole = mapping();
  whole.finish();
  const frames = mapping();
  // Uneven frames, as a browser gives them.
  let i = 0;
  while (!frames.done) frames.advance([0.016, 0.017, 0.033, 0.009][i++ % 4]);
  assert.deepEqual(Array.from(frames.marks), Array.from(whole.marks));
  assert.deepEqual(frames.rover.pose, whole.rover.pose);
  const other = mapping({ seed: 9 });
  other.finish();
  assert.notDeepEqual(Array.from(other.marks), Array.from(whole.marks), "another seed wobbles the readings differently");
  near(other.counts().found, 35, 3, "found, with another seed");
});
