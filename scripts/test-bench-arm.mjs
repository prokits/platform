/**
 * The side-view arm of chapter 9: where the hand is, the two answers for a point, what touches what, how moves run
 * and what they ask of the joints. The numbers are the ones the chapter quotes.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-bench-arm.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { BENCH_ARM, REACH, ITEMS, bench, handOf, elbowOf, graspOf, solveHand, nearestInRing, pastLimit, clampToLimits, solids, contacts, clear, gap, jointMove, straightMove, jointSpeedsFor, effortsFor } = await import("@/lib/sim/bench-arm");

const rad = (degrees) => (degrees * Math.PI) / 180;
const deg = (radians) => (radians * 180) / Math.PI;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(4)} is not within ${tol} of ${b}`);
const at = (point, x, y, tol, what) => {
  near(point.x, x, tol, `${what} x`);
  near(point.y, y, tol, `${what} y`);
};
const angles = (q, shoulder, elbow, what) => {
  near(deg(q[0]), shoulder, 0.05, `${what} shoulder`);
  near(deg(q[1]), elbow, 0.05, `${what} elbow`);
};

test("the hand is at the end of two links: 0.15 m at the shoulder's angle, then 0.20 m at both angles added", () => {
  at(handOf([rad(90), rad(-90)]), 0.2, 0.15, 1e-9, "(90, -90)");
  at(handOf([rad(60), rad(-60)]), 0.275, 0.13, 0.0005, "(60, -60)");
  at(handOf([rad(-16.3), rad(90)]), 0.2, 0.15, 0.0005, "(-16.3, 90)");
  at(handOf(BENCH_ARM.start), 0, 0.35, 1e-9, "straight up");
  at(elbowOf([rad(90), rad(-90)]), 0, 0.15, 1e-9, "elbow");
  at(graspOf([rad(90), rad(-90)]), 0.2, 0.1, 1e-9, "where the fingertips meet");
});

test("a point has two answers, and the chapter's formulas give both", () => {
  angles(solveHand({ x: 0.3, y: 0 }, -1).q, 36.3, -62.7, "(0.30, 0) elbow up");
  angles(solveHand({ x: 0.2, y: 0.15 }, -1).q, 90, -90, "the pad, elbow up");
  angles(solveHand({ x: 0.2, y: 0.15 }, 1).q, -16.3, 90, "the pad, elbow down");
  angles(solveHand({ x: 0.2, y: -0.04 }, -1).q, 55.5, -110.4, "over the box");
  angles(solveHand({ x: 0.23, y: 0.05 }, -1).q, 69.8, -96.8, "above the pad");
  angles(solveHand({ x: -0.12, y: 0.05 }, 1).q, 66.5, 139.5, "above the red bin");
  for (const elbow of [-1, 1]) {
    for (const [x, y] of [[0.3, 0], [0.2, 0.15], [-0.25, 0.1], [0.05, 0.2], [-0.12, 0.05]]) {
      const hand = handOf(solveHand({ x, y }, elbow).q);
      at(hand, x, y, 1e-9, `back again from (${x}, ${y}) elbow ${elbow}`);
    }
  }
});

test("an answer may need a joint past its limit, and the shoulder's angle is given as the turn nearest straight up", () => {
  const down = solveHand({ x: 0.25, y: -0.04 }, 1);
  near(deg(down.q[0]), -61.2, 0.05, "elbow down at the table");
  assert.equal(down.limit, 0);
  assert.equal(solveHand({ x: 0.25, y: -0.04 }, -1).limit, null);
  // Far to the left the shoulder reads 136°, not -224°; the other answer there needs 205°, past its 200°.
  const left = solveHand({ x: -0.3, y: 0.05 }, 1);
  near(deg(left.q[0]), 135.8, 0.05, "far left");
  assert.equal(left.limit, null);
  const over = solveHand({ x: -0.3, y: 0.05 }, -1);
  near(deg(over.q[0]), 205.3, 0.05, "far left, other answer");
  assert.equal(over.limit, 0);
  assert.equal(pastLimit([rad(90), rad(150)]), 1);
  assert.deepEqual(clampToLimits([rad(250), rad(-170)]), [BENCH_ARM.limits[0][1], BENCH_ARM.limits[1][0]]);
});

test("the hand can be in a ring from 0.105 m to 0.35 m round the shoulder, and a point outside is pulled to its edge", () => {
  near(REACH.inner, 0.1053, 0.0001, "inner");
  near(REACH.outer, 0.35, 1e-12, "outer");
  assert.equal(solveHand({ x: 0.4, y: 0 }, -1).reachable, false);
  assert.equal(solveHand({ x: 0.02, y: 0.03 }, -1).reachable, false);
  const far = nearestInRing({ x: 0.6, y: 0.8 });
  near(Math.hypot(far.x, far.y), 0.35, 0.001, "pulled in");
  near(far.y / far.x, 0.8 / 0.6, 1e-9, "along the same line");
  const close = nearestInRing({ x: 0.03, y: 0 });
  near(Math.hypot(close.x, close.y), REACH.inner, 0.001, "pushed out");
  assert.equal(solveHand(close, -1).limit, null);
  assert.deepEqual(nearestInRing({ x: 0.2, y: 0.1 }), { x: 0.2, y: 0.1 });
});

test("shapes: the gap between capsules and rectangles is zero or less only when they overlap", () => {
  const box = { kind: "rect", minX: 0, maxX: 1, minY: 0, maxY: 1 };
  const ball = (x, y, r) => ({ kind: "capsule", a: { x, y }, b: { x, y }, r });
  near(gap(ball(2, 0.5, 0.25), box), 0.75, 1e-12, "ball beside a box");
  near(gap(ball(2, 2, 0.25), box), Math.SQRT2 - 0.25, 1e-12, "ball off a corner");
  assert.ok(gap(ball(0.5, 0.5, 0.1), box) < 0, "ball inside");
  assert.ok(gap({ kind: "capsule", a: { x: -1, y: 0.5 }, b: { x: 2, y: 0.5 }, r: 0.01 }, box) < 0, "a rod straight through");
  near(gap({ kind: "capsule", a: { x: -1, y: 1.5 }, b: { x: 2, y: 1.5 }, r: 0.1 }, box), 0.4, 1e-12, "a rod over the top");
  near(gap(ball(0, 0, 0.1), ball(1, 0, 0.2)), 0.7, 1e-12, "two balls");
  near(gap(box, { kind: "rect", minX: 1.5, maxX: 2, minY: 0, maxY: 1 }), 0.5, 1e-12, "two boxes side by side");
  near(gap(box, { kind: "rect", minX: 2, maxX: 3, minY: 2, maxY: 3 }), Math.SQRT2, 1e-12, "two boxes corner to corner");
  assert.ok(gap(box, { kind: "rect", minX: 0.5, maxX: 2, minY: 0.5, maxY: 2 }) < 0, "two boxes overlapping");
});

test("the fingers reach 5.5 cm below the hand, so the hand stops 4.5 cm above the table", () => {
  const plain = bench();
  assert.deepEqual(contacts(plain, BENCH_ARM.start), []);
  assert.ok(clear(plain, solveHand({ x: 0.25, y: -0.045 }, -1).q), "fingertips just on the table top");
  assert.deepEqual(contacts(plain, solveHand({ x: 0.25, y: -0.0451 }, -1).q), [{ part: "fingers", with: "the table" }]);
  // Elbow down at table height: on paper an answer, in the room the arm is through the table top.
  assert.deepEqual(contacts(plain, solveHand({ x: 0.25, y: -0.04 }, 1).q), [
    { part: "upper arm", with: "the table" },
    { part: "forearm", with: "the table" },
  ]);
});

test("the benches: a bare one, items by name, and the sorting bench's pad and three bins", () => {
  const plain = bench();
  assert.equal(plain.name, "arm-bench");
  assert.deepEqual(plain.start, [Math.PI / 2, 0]);
  assert.equal(solids(plain).length, 1);
  const sorting = bench("sorting-bench");
  assert.deepEqual(sorting.tray, [0.18, 0.28]);
  assert.deepEqual(sorting.bins.map((bin) => [bin.colour, bin.x]), [["red", -0.12], ["blue", -0.21], ["yellow", -0.3]]);
  const around = solids(sorting);
  assert.equal(around.filter((s) => s.name === "the table").length, 4, "the table in four pieces round three openings");
  assert.equal(around.filter((s) => s.name.endsWith("bin")).length, 6, "two lips a bin");
  const lip = around.find((s) => s.name === "the red bin").shape;
  near(lip.maxY, -0.04, 1e-12, "a lip's top");
  near(lip.maxX - lip.minX, 0.01, 1e-12, "a lip's thickness");
  const set = bench({ start: [1.571, -1.571], pad: [0.2, 0.15], items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] });
  assert.deepEqual(set.pad, { x: 0.2, y: 0.15 });
  assert.deepEqual(set.items.map((item) => item.colour), ["red", "yellow"]);
  assert.throws(() => bench({ items: [{ kind: "crate", x: 0 }] }), /no item called "crate"/);
  assert.throws(() => bench({ holding: "tall box" }), /fixed to the table/);
  assert.throws(() => bench("workbench"), /no bench called/);
  assert.equal(ITEMS.bottle.round, true);
});

test("a joint move turns both joints together at up to 2 rad/s: beside the tall box it bows 2.2 cm and the fingers touch it", () => {
  const tall = bench({ start: [1.571, -1.571], items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] });
  const to = solveHand({ x: 0.2, y: -0.04 }, -1).q;
  const move = jointMove(tall.start, to);
  near(move.duration, 0.301, 0.001, "duration");
  angles(move.at(0), 90, -90, "start");
  angles(move.at(9), 55.5, -110.4, "after the end");
  let bow = 0;
  let touched = null;
  for (let t = 0; t <= move.duration; t += 0.001) {
    const q = move.at(t);
    bow = Math.max(bow, handOf(q).x - 0.2);
    if (touched === null && !clear(tall, q)) touched = { t, hand: handOf(q), what: contacts(tall, q) };
  }
  near(bow, 0.022, 0.0005, "how far it bows to the right");
  near(touched.t, 0.115, 0.002, "when it touches");
  at(touched.hand, 0.221, 0.075, 0.001, "where the hand is then");
  assert.deepEqual(touched.what, [{ part: "fingers", with: "the tall box" }]);
  // Standing over the box with the fingers open either side of it, 5 mm above the table, nothing touches.
  assert.ok(clear(tall, to));
  near(graspOf(to).y - BENCH_ARM.table.y, 0.01, 1e-9, "grasp height over the table");
});

test("a straight move keeps the hand on its line: 1.9 s at 10 cm/s, a curve in joint space that passes the tall box", () => {
  const tall = bench({ start: [1.571, -1.571], items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] });
  const to = solveHand({ x: 0.2, y: -0.04 }, -1).q;
  const samples = straightMove({ x: 0.2, y: 0.15 }, { x: 0.2, y: -0.04 }, -1, 0.1);
  near(samples.at(-1).t, 1.9, 0.011, "time taken");
  at(samples.at(-1).hand, 0.2, -0.04, 1e-4, "where it ends");
  const [ux, uy] = [to[0] - tall.start[0], to[1] - tall.start[1]];
  let off = 0;
  let bend = 0;
  for (const sample of samples) {
    off = Math.max(off, Math.abs(sample.hand.x - 0.2));
    bend = Math.max(bend, deg(Math.abs((sample.q[0] - tall.start[0]) * uy - (sample.q[1] - tall.start[1]) * ux) / Math.hypot(ux, uy)));
    assert.ok(clear(tall, sample.q), `clear at ${sample.t.toFixed(2)} s`);
  }
  assert.ok(off < 1e-6, "the hand never leaves the line");
  near(bend, 11.8, 0.2, "how far the curve bows from the joint move's line, degrees");
});

test("a straight move asked for faster than the joints can turn falls behind on the line, and hardly leaves it", () => {
  // Straight out at shoulder height towards full stretch, at 20 cm/s: the elbow cannot keep up near the end.
  const samples = straightMove({ x: 0.2, y: 0 }, { x: 0.345, y: 0 }, -1, 0.2);
  near(samples.at(-1).t, 0.88, 0.011, "time taken, against 0.72 s asked for");
  for (const sample of samples) assert.ok(Math.abs(sample.hand.y) < 0.0002, `hand ${sample.hand.y.toFixed(5)} m off the line at ${sample.t.toFixed(2)} s`);
  for (let i = 1; i < samples.length; i++) {
    for (const joint of [0, 1]) assert.ok(Math.abs(samples[i].q[joint] - samples[i - 1].q[joint]) <= BENCH_ARM.jointSpeed * 0.01 + 1e-9, "no joint turns faster than 2 rad/s");
  }
  at(samples.at(-1).hand, 0.345, 0, 1e-4, "it gets there in the end");
  // Asked for five times too fast, the point it is sent to is at the end long before the hand: what is left is one
  // joint move, and the hand bows 5 mm off the line.
  let off = 0;
  for (const sample of straightMove({ x: 0.2, y: 0 }, { x: 0.345, y: 0 }, -1, 1)) off = Math.max(off, Math.abs(sample.hand.y));
  near(off, 0.0053, 0.0003, "how far a 1 m/s request leaves the line");
});

test("the swing over the top: from above the pad to above the red bin the elbow changes sides, and the arm is straight on the way", () => {
  const from = solveHand({ x: 0.23, y: 0.05 }, -1).q;
  const to = solveHand({ x: -0.12, y: 0.05 }, 1).q;
  const swing = jointMove(from, to);
  near(swing.duration, 2.06, 0.005, "duration");
  let top = 0;
  let straight = null;
  for (let t = 0; t <= swing.duration; t += 0.001) {
    const q = swing.at(t);
    top = Math.max(top, handOf(q).y);
    if (straight === null && q[1] >= 0) straight = { t, shoulder: deg(q[0]) };
    assert.ok(clear(bench("sorting-bench"), q), `clear at ${t.toFixed(2)} s`);
  }
  near(straight.t, 0.845, 0.002, "when the arm is straight");
  near(straight.shoulder, 68.4, 0.1, "which way it points then");
  near(top, 0.339, 0.0005, "how high the hand goes");
});

test("reaching straight out at 10 cm/s asks more and more of the joints: the elbow passes 2 rad/s at 0.335 m", () => {
  const speeds = (x) => jointSpeedsFor(solveHand({ x, y: 0 }, -1).q, { x: 0.1, y: 0 }).map(Math.abs);
  const expected = [[0.2, 0.52, 0.72], [0.3, 0.67, 1.13], [0.34, 1.4, 2.43], [0.349, 4.37, 7.64]];
  for (const [x, shoulder, elbow] of expected) {
    const [s, e] = speeds(x);
    near(s, shoulder, 0.006, `shoulder at ${x} m`);
    near(e, elbow, 0.006, `elbow at ${x} m`);
  }
  near(speeds(0.335)[1], 2, 0.01, "elbow at 0.335 m");
  assert.equal(jointSpeedsFor([Math.PI / 2, 0], { x: 0.1, y: 0 }), null, "a straight arm has no answer");
});

test("holding a weight: the shoulder needs the weight times how far across the hand is, and 2 N reaches its 0.6 N·m at 0.30 m", () => {
  const efforts = (x) => effortsFor(solveHand({ x, y: 0.05 }, -1).q, 2);
  near(efforts(0.2)[0], 0.4, 1e-9, "shoulder at 0.20 m");
  near(efforts(0.3)[0], BENCH_ARM.effort[0], 1e-9, "shoulder at 0.30 m");
  near(efforts(0.34)[0], 0.68, 1e-9, "shoulder at 0.34 m");
  near(efforts(0.3)[1], 0.385, 0.001, "elbow at 0.30 m");
  assert.ok(efforts(0.34)[1] < BENCH_ARM.effort[1], "the elbow is within its limit all the way");
});

test("a held item hangs 1 cm below where the fingers meet and touches the table before the fingers do", () => {
  const holding = bench({ holding: "package" });
  assert.ok(clear(holding, solveHand({ x: 0.2, y: 0.05 }, -1).q, "package"));
  assert.ok(clear(holding, solveHand({ x: 0.2, y: -0.04 }, -1).q, "package"), "resting on the table is not a touch");
  assert.deepEqual(contacts(holding, solveHand({ x: 0.2, y: -0.0405 }, -1).q, "package"), [{ part: "held item", with: "the table" }]);
});

test("on a 2° grid of every pose the tall-box bench leaves about seven in ten clear", () => {
  const tall = bench({ start: [1.571, -1.571], items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] });
  const around = solids(tall);
  let poses = 0;
  let free = 0;
  for (let shoulder = -20; shoulder <= 200; shoulder += 2) {
    for (let elbow = -149; elbow <= 149; elbow += 2) {
      poses++;
      if (clear(tall, [rad(shoulder), rad(elbow)], "open", around)) free++;
    }
  }
  assert.equal(poses, 16650);
  assert.equal(free, 11671);
});

// What the arm explorer (W25) works out from the model.

const { SWEEP_ROWS, rowElbow, sweepRow, playMove, poseAt, poseGrid, STRETCH, stretchAt, stretchLimit } = await import("@/components/robot/arm-explorer/model");

test("a workspace sweep paints a ring from 0.105 m to 0.35 m round the shoulder, cut off above the table", () => {
  const plain = bench("arm-bench");
  const around = solids(plain);
  assert.equal(SWEEP_ROWS, 299);
  near(deg(rowElbow(0)), -148.97, 0.01, "first row's elbow");
  near(deg(rowElbow(149)), 0, 1e-9, "middle row's elbow");
  near(deg(rowElbow(298)), 148.97, 0.01, "last row's elbow");
  let inner = Infinity;
  let outer = 0;
  let lowest = Infinity;
  let arcs = 0;
  for (let row = 0; row < SWEEP_ROWS; row++) {
    const swept = sweepRow(plain, around, "open", row);
    assert.ok(swept.arcs.length >= 1, `row ${row} has somewhere clear`);
    assert.ok(swept.widest, `row ${row} has a widest clear stretch`);
    assert.ok(clear(plain, [swept.widest[0], swept.elbow], "open", around) && clear(plain, [swept.widest[1], swept.elbow], "open", around), `row ${row}'s widest stretch is clear at both ends`);
    for (const arc of swept.arcs) {
      arcs++;
      inner = Math.min(inner, arc.radius);
      outer = Math.max(outer, arc.radius);
      assert.ok(arc.to > arc.from, "an arc runs anticlockwise");
      for (const direction of [arc.from, arc.to, (arc.from + arc.to) / 2]) lowest = Math.min(lowest, arc.radius * Math.sin(direction));
    }
  }
  near(inner, REACH.inner, 1e-4, "inside of the ring");
  near(outer, 0.35, 1e-9, "outside of the ring");
  // The fingers hang 5.5 cm below the hand and the table is 10 cm below the shoulder.
  near(lowest, -0.045, 0.002, "lowest painted point");
  assert.ok(arcs >= SWEEP_ROWS && arcs < SWEEP_ROWS * 3, `${arcs} arcs`);
  // A quarter turn of the elbow puts the hand 0.25 m out: the 3-4-5 triangle.
  near(sweepRow(plain, around, "open", 59).arcs[0].radius, 0.25, 1e-9, "radius with the elbow at -90°");
});

test("a played joint move beside the tall box stops when the fingers reach it; the asked-for route goes on", () => {
  const tall = bench({ start: [1.571, -1.571], items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] });
  const around = solids(tall);
  const played = playMove(tall, around, "open", { from: [0.2, 0.15], to: [0.2, -0.04], how: "joint" });
  angles(played.samples[0].q, 90, -90, "start");
  angles(played.goal, 55.5, -110.4, "goal");
  assert.deepEqual(played.stopped?.contact, { part: "fingers", with: "the tall box" });
  near(played.stopped.t, 0.12, 1e-9, "first sample that touches");
  near(played.duration, 0.11, 1e-9, "the arm stops at the sample before");
  assert.equal(played.samples.length, 12);
  assert.equal(played.route.length, 32);
  near(played.route.at(-1).t, 0.301, 0.001, "the whole move");
  angles(played.route.at(-1).q, 55.5, -110.4, "end of the route");
  for (const sample of played.samples) assert.ok(clear(tall, sample.q, "open", around), `clear at ${sample.t.toFixed(2)} s`);
  at(poseAt(played, 99).hand, 0.221, 0.078, 0.001, "where it stops");
  assert.equal(poseAt(played, -1), played.samples[0]);
  const between = poseAt(played, 0.055);
  near(between.q[0], (played.samples[5].q[0] + played.samples[6].q[0]) / 2, 1e-9, "halfway between two samples");
});

test("the same trip as a straight move runs to its end in 1.9 s, and the swing over the top in 2.06 s", () => {
  const tall = bench({ start: [1.571, -1.571], items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] });
  const straight = playMove(tall, solids(tall), "open", { from: [0.2, 0.15], to: [0.2, -0.04], how: "straight", speed: 0.1 });
  assert.equal(straight.stopped, null);
  near(straight.duration, 1.9, 0.011, "straight move");
  assert.equal(straight.route, straight.samples);
  for (const sample of straight.samples) near(sample.hand.x, 0.2, 2e-4, `on the line at ${sample.t.toFixed(2)} s`);
  at(straight.samples.at(-1).hand, 0.2, -0.04, 1e-3, "end of the line");

  const sorting = bench("sorting-bench");
  const swing = playMove(sorting, solids(sorting), "open", { from: [0.23, 0.05], to: [-0.12, 0.05], elbowFrom: -1, elbowTo: 1, how: "joint" });
  assert.equal(swing.stopped, null);
  near(swing.duration, 2.062, 0.002, "swing");
  angles(swing.samples[0].q, 69.8, -96.8, "swing start");
  angles(swing.goal, 66.5, 139.5, "swing end");
  near(Math.max(...swing.samples.map((sample) => sample.hand.y)), 0.339, 0.001, "top of the swing");
});

test("the joint-space square: 16,650 poses on a 2° grid, 4,979 of them touching on the tall-box bench", () => {
  const tall = bench({ start: [1.571, -1.571], items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] });
  const grid = poseGrid(tall, solids(tall), "open");
  assert.equal(grid.shoulders.length, 111);
  assert.equal(grid.elbows.length, 150);
  assert.equal(grid.touching.length, 16650);
  assert.equal(grid.touching.reduce((sum, value) => sum + value, 0), 16650 - 11671);
  // The start of the tall-box move is clear, its end is clear, and straight between them is not.
  const cell = (shoulder, elbow) => grid.touching[grid.elbows.indexOf(elbow) * grid.shoulders.length + grid.shoulders.indexOf(shoulder)];
  assert.equal(cell(90, -89), 0);
  assert.equal(cell(56, -111), 0);
  assert.equal(cell(72, -101), 1);
});

test("reaching straight out at 10 cm/s: the elbow needs more than 2 rad/s from 0.335 m, the shoulder from a little further", () => {
  assert.deepEqual(STRETCH, { y: 0, from: 0.2, to: 0.349, speed: 0.1 });
  for (const [x, shoulder, elbow] of [[0.2, 0.52, 0.72], [0.3, 0.67, 1.13], [0.34, 1.4, 2.43], [0.349, 4.37, 7.64]]) {
    const { q, speeds } = stretchAt(STRETCH, x);
    at(handOf(q), x, 0, 1e-9, `hand ${x} m out`);
    near(speeds[0], shoulder, 0.006, `shoulder speed at ${x}`);
    near(speeds[1], elbow, 0.006, `elbow speed at ${x}`);
  }
  near(stretchLimit(STRETCH, 1), 0.335, 0.0005, "elbow passes its limit");
  const shoulder = stretchLimit(STRETCH, 0);
  assert.ok(shoulder > 0.335 && shoulder < 0.349, `shoulder passes its limit at ${shoulder}`);
  assert.equal(stretchLimit({ ...STRETCH, to: 0.3 }, 1), null);
});

// The grasp model (S28) and what the grip lab (W26) plays.

const { grasp, graspHeights, holdingHeights, squeezeNeeded, halfWidthAt, GRASP } = await import("@/lib/sim/grasp");
const { LIFT, liftPose, restPose } = await import("@/components/robot/grip-lab/model");

test("friction carries an item when 2 × μ × squeeze is at least its weight", () => {
  const box = grasp({ kind: "box" });
  assert.equal(box.outcome, "held");
  near(box.carry, 5, 1e-9, "the box at 5 N a finger");
  assert.equal(box.tilt, 0);
  assert.equal(grasp({ kind: "box", squeeze: 0.49 }).outcome, "slid");
  assert.equal(grasp({ kind: "box", squeeze: 0.5 }).outcome, "held");
  near(squeezeNeeded("box"), 0.5, 1e-9, "least squeeze for the box");
  near(squeezeNeeded("bottle"), 3.333, 0.001, "least squeeze for the bottle");
  near(squeezeNeeded("can"), 1.25, 1e-9, "least squeeze for the can");
  assert.equal(grasp({ kind: "can" }).outcome, "held");
  assert.equal(grasp({ kind: "can", mu: 0.1, squeeze: 4 }).outcome, "slid");
  assert.equal(grasp({ kind: "box", squeeze: 0 }).outcome, "slid");
});

test("the lying bottle squirts out when the tilt under the fingertips is outside the cone", () => {
  const low = grasp({ kind: "bottle", height: 0.01 });
  near(deg(low.tilt), 30, 1e-9, "tilt 1 cm up");
  near(deg(low.cone), 16.7, 0.01, "cone for μ = 0.3");
  assert.equal(low.inside, false);
  assert.equal(low.outcome, "squirted");
  assert.equal(low.squirts, "up");
  near(low.halfWidth, 0.01732, 1e-5, "half width 1 cm up");
  assert.equal(grasp({ kind: "bottle", height: 0.03 }).squirts, "down");
  // A harder squeeze does not help; grippier fingertips do.
  assert.equal(grasp({ kind: "bottle", height: 0.01, squeeze: 50 }).outcome, "squirted");
  const rubber = grasp({ kind: "bottle", height: 0.01, mu: 1 });
  near(deg(rubber.cone), 45, 1e-9, "cone for μ = 1");
  assert.equal(rubber.outcome, "held");
  near(rubber.carry, 10, 1e-9, "rubber fingertips carry");
  // Through the middle the surface is upright.
  const middle = grasp({ kind: "bottle", height: 0.02 });
  assert.equal(middle.tilt, 0);
  assert.equal(middle.outcome, "held");
  assert.equal(grasp({ kind: "bottle", height: 0.02, squeeze: 3.3 }).outcome, "slid");
  assert.equal(grasp({ kind: "bottle", height: 0.02, squeeze: 3.34 }).outcome, "held");
  const [from, to] = holdingHeights("bottle");
  near(from, 0.01425, 5e-5, "lowest height that holds");
  near(to, 0.02575, 5e-5, "highest height that holds");
  assert.equal(grasp({ kind: "bottle", height: 0.0143 }).outcome, "held");
  assert.equal(grasp({ kind: "bottle", height: 0.0142 }).outcome, "squirted");
  assert.equal(grasp({ kind: "bottle", height: 0.0257 }).outcome, "held");
  assert.equal(grasp({ kind: "bottle", height: 0.0258 }).outcome, "squirted");
  assert.deepEqual(holdingHeights("box"), graspHeights("box"));
});

test("the fingers close on nothing below an item's bottom or within 5 mm of its top", () => {
  assert.equal(GRASP.top, 0.005);
  assert.equal(graspHeights("box")[0], 0);
  near(graspHeights("box")[1], 0.025, 1e-12, "highest grasp on the box");
  near(graspHeights("bottle")[1], 0.035, 1e-12, "highest grasp on the bottle");
  assert.equal(grasp({ kind: "box", height: 0.025 }).outcome, "held");
  assert.equal(grasp({ kind: "box", height: 0.026 }).outcome, "missed");
  assert.equal(grasp({ kind: "box", height: 0 }).outcome, "missed");
  assert.equal(grasp({ kind: "can", height: 0.035 }).outcome, "held");
  assert.equal(halfWidthAt("box", 0.01), 0.015);
  assert.equal(halfWidthAt("box", 0.031), 0);
  near(halfWidthAt("bottle", 0.02), 0.02, 1e-12, "the bottle's middle");
  assert.throws(() => grasp({ kind: "brick" }), /no item called/);
});

test("the grasp numbers the authoring guide quotes, at the stops of the widget's sliders", () => {
  const ending = (input) => grasp(input).outcome;
  assert.deepEqual([0.4, 0.5].map((squeeze) => ending({ kind: "box", squeeze })), ["slid", "held"]);
  assert.deepEqual([1.2, 1.3].map((squeeze) => ending({ kind: "can", squeeze })), ["slid", "held"]);
  assert.deepEqual([3.3, 3.4].map((squeeze) => ending({ kind: "bottle", height: 0.02, squeeze })), ["slid", "held"]);
  assert.deepEqual([0.014, 0.015, 0.025, 0.026].map((height) => ending({ kind: "bottle", height })), ["squirted", "held", "held", "squirted"]);
  near((grasp({ kind: "bottle", height: 0.014 }).tilt * 180) / Math.PI, 17.46, 0.01, "just outside the cone");
  near((grasp({ kind: "bottle", height: 0.005 }).tilt * 180) / Math.PI, 48.59, 0.01, "the slider's end");
  assert.deepEqual([0.55, 0.6].map((mu) => ending({ kind: "bottle", mu })), ["squirted", "held"]);
  near((grasp({ kind: "bottle", mu: 0.6 }).cone * 180) / Math.PI, 30.96, 0.01, "rubber enough");
  near(grasp({ kind: "bottle", mu: 1 }).carry, 10, 1e-12, "carry with μ 1");
  assert.equal(grasp({ kind: "bottle", height: 0.03 }).squirts, "down");
});

test("a lift plays its ending: held rises with the fingers, slid stays, squirted pops out and rolls away", () => {
  const held = grasp({ kind: "box" });
  assert.deepEqual(restPose(held), { fingerY: 0.01, half: 0.015, item: { x: 0, bottom: 0, spin: 0 } });
  assert.deepEqual(liftPose(held, 0), restPose(held));
  const up = liftPose(held, 1);
  near(up.fingerY, 0.01 + LIFT.rise, 1e-12, "fingers up");
  near(up.item.bottom, LIFT.rise, 1e-12, "the box with them");
  assert.equal(up.half, 0.015);

  const slid = grasp({ kind: "box", squeeze: 0.2 });
  const left = liftPose(slid, 1);
  near(left.fingerY, 0.03, 1e-12, "fingers at the box's top");
  assert.equal(left.item.bottom, 0);
  // From higher up the fingers come clear of the top and close.
  near(liftPose(grasp({ kind: "box", squeeze: 0.2, height: 0.025 }), 1).half, LIFT.shut, 1e-12, "fingers shut above the box");
  // On the round bottle they follow its side.
  const round = grasp({ kind: "bottle", height: 0.02, squeeze: 1 });
  near(liftPose(round, 1).half, LIFT.shut, 1e-9, "fingers shut over the bottle");
  assert.ok(liftPose(round, 0.2).half < 0.02 && liftPose(round, 0.2).half > 0.01);

  const squirt = grasp({ kind: "bottle", height: 0.01 });
  // While the fingers close, the bottle's side stays on the fingertips: its middle is one radius from each.
  for (const u of [0.05, 0.15, 0.25, 0.35]) {
    const pose = liftPose(squirt, u);
    near(Math.hypot(pose.half, pose.item.bottom + 0.02 - pose.fingerY), 0.02, 1e-9, `on the fingertips at ${u}`);
    assert.equal(pose.item.x, 0);
  }
  const perched = liftPose(squirt, LIFT.closing);
  near(perched.half, LIFT.shut, 1e-12, "fingers shut");
  near(perched.item.bottom, 0.0099, 1e-4, "the bottle sits on the shut fingertips");
  // It comes down onto the table and rolls along it as far as the table's end, then falls.
  const rolling = liftPose(squirt, LIFT.closing + (1 - LIFT.closing) * 0.6);
  near(rolling.item.bottom, 0, 1e-12, "on the table");
  assert.ok(rolling.item.x > 0.03 && rolling.item.x < LIFT.edge, `still on the table at ${rolling.item.x}`);
  const gone = liftPose(squirt, 1);
  near(gone.item.x, LIFT.roll, 1e-12, "rolled past the table's end");
  assert.ok(LIFT.roll > LIFT.edge);
  near(gone.item.bottom, -LIFT.drop, 1e-12, "and fell off it");
  near(gone.item.spin, LIFT.roll / 0.02, 1e-9, "turned as far as it rolled");

  const pressed = grasp({ kind: "bottle", height: 0.03 });
  const over = liftPose(pressed, LIFT.closing);
  assert.equal(over.item.bottom, 0);
  near(over.fingerY, 0.0399, 1e-4, "fingertips ride up to the bottle's top");
  assert.deepEqual(liftPose(pressed, 0), restPose(pressed));

  const missed = liftPose(grasp({ kind: "box", height: 0.028 }), 1);
  near(missed.half, LIFT.shut, 1e-12, "closed on nothing");
});
