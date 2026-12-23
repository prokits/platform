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
