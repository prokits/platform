/**
 * Tests for the odometry view's model (chapter 7): one move by the rule of update_pose(), a straight drive on
 * tyres that do not match, and a distance count round the station loop that stripes can set right.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-odometry.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { moveBy, moveAt, slideAt, straightRun, straightAt, LoopCount, LoopPlayback } = await import("@/components/robot/odometry-view/model");
const { REALISTIC, STRIPE, reflectanceAt, stationLoop, testLoop, trackPoint } = await import("@/lib/sim");
const { COURSE_SCENES } = await import("@/lib/python/course-scenes");

const rad = (degrees) => (degrees * Math.PI) / 180;
const near = (actual, expected, within, what) => assert.ok(Math.abs(actual - expected) <= within, `${what}: ${actual} is not within ${within} of ${expected}`);

test("a move with equal wheels goes straight: lesson 7.1's first question", () => {
  const move = moveBy({ x: 1, y: 0.5, theta: rad(30) }, 0.1, 0.1);
  near(move.d, 0.1, 1e-12, "forward");
  assert.equal(move.turn, 0);
  near(move.across, 0.0866, 0.0001, "across");
  near(move.up, 0.05, 1e-9, "up");
  near(move.to.x, 1.087, 0.0005, "new x");
  near(move.to.y, 0.55, 1e-9, "new y");
  near(move.to.theta, rad(30), 1e-12, "new heading");
});

test("a move with unequal wheels turns by their difference over the wheel base: lesson 7.1's second question", () => {
  const move = moveBy({ x: 1, y: 0.5, theta: rad(30) }, 0.03, 0.05);
  near(move.d, 0.04, 1e-12, "forward");
  near(move.turn, 0.1429, 0.0001, "turn in radians");
  near((move.turn * 180) / Math.PI, 8.2, 0.05, "turn in degrees");
  // The share across and up is taken at the heading the move began with, as update_pose() does.
  near(move.to.x, 1 + 0.04 * Math.cos(rad(30)), 1e-12, "new x");
  near(move.to.y, 0.5 + 0.04 * Math.sin(rad(30)), 1e-12, "new y");
});

test("a spin on the spot moves nothing, and backwards is backwards", () => {
  const spin = moveBy({ x: 0, y: 0, theta: 0 }, -0.05, 0.05);
  assert.equal(spin.d, 0);
  near(spin.to.x, 0, 1e-12, "x after a spin");
  near(spin.turn, 0.1 / 0.14, 1e-12, "spin");
  const back = moveBy({ x: 0, y: 0, theta: rad(90) }, -0.1, -0.1);
  near(back.to.y, -0.1, 1e-12, "y after reversing");
});

test("a move plays as a slide and then a turn, and ends where the sum says", () => {
  const move = moveBy({ x: 1, y: 0.5, theta: rad(30) }, 0.03, 0.05);
  assert.deepEqual(moveAt(move, 0), move.from);
  const end = moveAt(move, 1);
  near(end.x, move.to.x, 1e-12, "x at the end");
  near(end.theta, move.to.theta, 1e-12, "heading at the end");
  // Half way through the slide the rover has not begun to turn.
  const early = moveAt(move, 0.3);
  assert.equal(early.theta, move.from.theta);
  assert.ok(early.x > move.from.x && early.x < move.to.x);
  // Once the slide is over only the heading changes.
  const late = moveAt(move, 0.8);
  near(late.x, move.to.x, 1e-12, "x during the turn");
  assert.ok(late.theta > move.from.theta && late.theta < move.to.theta);
  assert.equal(slideAt(move, 0), 0);
  assert.equal(slideAt(move, 1), 1);
  // A move with no turn is all slide, and a spin is all turn.
  const straight = moveBy({ x: 0, y: 0, theta: 0 }, 0.1, 0.1);
  near(moveAt(straight, 0.5).x, 0.05, 1e-9, "half of a straight move");
  const spin = moveBy({ x: 0, y: 0, theta: 0 }, -0.05, 0.05);
  near(moveAt(spin, 0.5).theta, spin.turn / 2, 1e-9, "half of a spin");
});

test("2 m on a tyre 0.6% larger: the distance ghost ends 6 mm away, the heading ghost 8.6 cm", () => {
  const run = straightRun(2, 0.006);
  near(run.distanceGap, 0.006, 0.0012, "distance ghost");
  near(run.headingGap, 0.086, 0.002, "heading ghost");
  near((run.turned * 180) / Math.PI, 4.9, 0.1, "the turn the counts missed");
  const last = run.samples[run.samples.length - 1];
  assert.ok(last.counted >= 2 && last.counted < 2.005, `counted ${last.counted}`);
  // The counted heading never leaves 0, and the rover curves to the left of it.
  assert.equal(last.headingGhost.y, 0);
  assert.ok(last.rover.y > 0.08);
});

test("twice as far gives four times the sideways error", () => {
  const two = straightRun(2, 0.006);
  const four = straightRun(4, 0.006);
  near(four.headingGap, 0.344, 0.004, "heading ghost at 4 m");
  near(four.headingGap / two.headingGap, 4, 0.05, "ratio of the heading gaps");
  near(four.distanceGap / two.distanceGap, 2, 0.25, "ratio of the distance gaps");
});

test("a smaller right tyre curves the other way, and matched tyres leave no gap", () => {
  const right = straightRun(2, -0.006);
  assert.ok(right.samples[right.samples.length - 1].rover.y < -0.08);
  const matched = straightRun(2, 0);
  assert.ok(matched.headingGap < 1e-9 && matched.distanceGap < 0.001, `gaps ${matched.headingGap}, ${matched.distanceGap}`);
});

test("the run can be read at any time, eased between its samples", () => {
  const run = straightRun(2, 0.006);
  assert.deepEqual(straightAt(run, -1), run.samples[0]);
  assert.deepEqual(straightAt(run, run.duration + 5), run.samples[run.samples.length - 1]);
  const a = run.samples[10];
  const b = run.samples[11];
  const mid = straightAt(run, (a.t + b.t) / 2);
  near(mid.rover.x, (a.rover.x + b.rover.x) / 2, 1e-9, "x between two samples");
  near(mid.counted, (a.counted + b.counted) / 2, 1e-9, "count between two samples");
});

test("the station loop is the test loop with four stripes, each in the middle of a straight", () => {
  const track = stationLoop();
  const plain = testLoop();
  assert.equal(track.stripes.length, 4);
  assert.equal(track.world.tapes.length, 5);
  near(track.stripes[1] - track.stripes[0], 4.685 / 4, 0.002, "stripe spacing");
  assert.deepEqual(track.centre, plain.centre);
  for (const s of track.stripes) {
    const at = trackPoint(track, s);
    // A point beside the tape, on the stripe: dark on the station loop, bright floor on the plain one.
    const beside = { x: at.x - Math.sin(at.theta) * 0.04, y: at.y + Math.cos(at.theta) * 0.04 };
    assert.equal(reflectanceAt(track.world, beside), 0);
    assert.equal(reflectanceAt(plain.world, beside), 1);
    assert.ok(Math.abs(Math.sin(2 * at.theta)) < 1e-9, "the tape runs straight along x or y at a stripe");
  }
  assert.equal(STRIPE.width, 0.02);
  assert.equal(COURSE_SCENES["station-loop"].world.tapes.length, 5);
});

test("where a stripe crosses the tape, a sensor reads the darker of the two", () => {
  const track = stationLoop();
  const at = trackPoint(track, track.stripes[1]);
  const along = { x: Math.cos(at.theta), y: Math.sin(at.theta) };
  // 1.9 cm from the tape's middle sideways and 1.2 cm along from the stripe's: still on the 4 cm tape.
  const p = { x: at.x - along.y * 0.019 + along.x * 0.012, y: at.y + along.x * 0.019 + along.y * 0.012 };
  near(reflectanceAt(track.world, p), reflectanceAt(testLoop().world, p), 1e-12, "reading on the tape beside a stripe");
});

function laps(noise, seed, resets, count = 20) {
  const loop = new LoopCount(stationLoop(), { noise, seed, resets });
  while (loop.lap < count && loop.time < 60 * count) loop.step();
  return loop;
}

test("without resets the count falls behind: 25 cm on a clean rover after 20 laps, more on a realistic one", () => {
  const clean = laps({}, 1, false);
  assert.equal(clean.lap, 20);
  near(clean.error, -0.256, 0.02, "clean rover");
  const first = laps(REALISTIC[0].noise, REALISTIC[0].seed, false);
  near(first.error, -0.637, 0.04, "Realistic 1");
  const second = laps(REALISTIC[1].noise, REALISTIC[1].seed, false);
  const third = laps(REALISTIC[2].noise, REALISTIC[2].seed, false);
  assert.ok(Math.abs(second.error) < Math.abs(clean.error), "a smaller right tyre hides some of the corner-cutting");
  assert.ok(Math.abs(third.error) > Math.abs(first.error), "a larger tyre difference drifts further");
  near(clean.worst, Math.abs(clean.error), 0.005, "the worst error is the last one");
});

test("with resets at the stripes the count stays within 2.5 cm on every realistic rover", () => {
  for (const rover of [{ name: "clean", noise: {}, seed: 1 }, ...REALISTIC]) {
    const loop = laps(rover.noise, rover.seed, true, 8);
    assert.equal(loop.lap, 8);
    assert.ok(loop.worst < 0.025, `${rover.name}: worst ${loop.worst}`);
    assert.equal(loop.lastReset.stripe, 32);
    near(loop.truth, 8 * loop.lapLength, 0.01, `${rover.name}: truth after 8 laps`);
  }
});

test("flipping the switch mid-run: the next stripe takes back what had built up", () => {
  const loop = new LoopCount(stationLoop(), { noise: REALISTIC[0].noise, seed: 1 });
  while (loop.lap < 6) loop.step();
  const before = Math.abs(loop.error);
  assert.ok(before > 0.15, `error before the switch ${before}`);
  assert.ok(loop.longest[0] >= 6 * loop.lapLength - 0.01);
  assert.equal(loop.longest[1], 0);
  loop.setResets(true);
  assert.equal(loop.worst, 0);
  while (loop.lap < 8) loop.step();
  assert.ok(Math.abs(loop.error) < 0.02, `error after the switch ${loop.error}`);
  // The error the count had before the first stripe does not count against the stripes.
  assert.ok(loop.worst < 0.025, `worst with the stripes ${loop.worst}`);
  assert.ok(loop.longest[1] >= loop.lapLength, "a full lap with resets");
  // The count's place on the tape is beside the rover again.
  const counted = loop.countedPose();
  assert.ok(Math.hypot(counted.x - loop.rover.pose.x, counted.y - loop.rover.pose.y) < 0.05);
});

test("playback takes simulated time in fixed steps, stops at its laps, and keeps the drift chart", () => {
  const play = new LoopPlayback(new LoopCount(stationLoop(), { noise: {}, seed: 1 }));
  assert.equal(play.advance(1, 2), false);
  // Whole steps only: what is left of a step is carried to the next call.
  near(play.loop.time, 1, 0.0101, "time after one second");
  // A budget of steps: a frame that asks for too much gets what the budget allows.
  const before = play.loop.time;
  play.advance(100, 2, 200);
  near(play.loop.time - before, 2, 1e-9, "time played by a budgeted frame");
  let frames = 0;
  while (!play.advance(0.5, 2) && frames < 1000) frames += 1;
  assert.equal(play.loop.lap, 2);
  assert.equal(play.advance(10, 2), true);
  const t = play.loop.time;
  play.advance(10, 2);
  assert.equal(play.loop.time, t, "nothing moves once the laps are done");
  assert.ok(play.samples.length > 60, `samples ${play.samples.length}`);
  const last = play.samples[play.samples.length - 1];
  near(last.laps, 2, 0.01, "the chart ends at lap 2");
  assert.ok(last.behind > 0.01, "the count is behind");
  for (let i = 1; i < play.samples.length; i++) assert.ok(play.samples[i].laps >= play.samples[i - 1].laps - 1e-9);
});
