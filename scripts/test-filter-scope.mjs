/**
 * The filter scope's model: a sensor's readings over time, and what filters make of them.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-filter-scope.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { Scope, applyFilter, statsSince, lagAfter, expectedLag, alphaFor, Tried, windowStep, axisFor, BOX, APPROACH, GLITCH, SCOPE_SECONDS, TRY_SECONDS } = await import("@/components/robot/filter-scope/model");
const { mean, stdDev } = await import("@/lib/sim");

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(4)} is not within ${tol} of ${b}`);
const settings = (over = {}) => ({ signal: "still", distance: 1, rate: 20, noise: 0.01, outliers: 0, seed: 1, ...over });
/** Run a scope for `seconds` in frame-sized steps and return every reading it took. */
const run = (scope, seconds, dt = 1 / 60) => {
  const all = [];
  let seen = 0;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    scope.advance(dt);
    all.push(...scope.collected.slice(seen));
    seen = scope.collected.length;
  }
  return all;
};

test("parked 1 m from a wall, the readings centre on 1.00 m with a spread of 0.01 m", () => {
  const scope = new Scope(settings());
  const raws = run(scope, 100);
  assert.ok(raws.length >= 2000 && raws.length <= 2001, `20 readings a second for 100 s, got ${raws.length}`);
  near(mean(raws), 1, 0.001, "mean");
  near(stdDev(raws), 0.01, 0.0006, "spread");
});

test("the same seed deals the same readings, and the noise slider scales the wobble that was coming anyway", () => {
  const a = run(new Scope(settings()), 5);
  const b = run(new Scope(settings()), 5);
  assert.deepEqual(a, b);
  const double = run(new Scope(settings({ noise: 0.02 })), 5);
  for (let i = 0; i < a.length; i++) near(double[i] - 1, 2 * (a[i] - 1), 1e-12, `reading ${i}`);
  const other = run(new Scope(settings({ seed: 2 })), 5);
  assert.notDeepEqual(a, other);
});

test("with no noise every reading is the true distance", () => {
  const raws = run(new Scope(settings({ noise: 0 })), 3);
  assert.ok(raws.every((r) => r === 1));
});

test("the rate sets how many readings there are, and a change of rate takes effect at once", () => {
  const scope = new Scope(settings({ rate: 5 }));
  const few = run(scope, 4).length;
  assert.ok(few === 20 || few === 21, `5 readings a second for 4 s, got ${few}`);
  scope.setRate(50);
  scope.clearCollected();
  const more = run(scope, 2).length;
  assert.ok(more >= 99 && more <= 101, `about 100 readings in 2 s at 50 a second, got ${more}`);
});

test("glitches: the asked-for share of readings are false short ones between 0.03 and 0.30 m", () => {
  const scope = new Scope(settings({ outliers: 0.05 }));
  run(scope, 200);
  const short = scope.collected.filter((r) => r < 0.5);
  near(short.length / scope.collected.length, 0.05, 0.012, "share of glitches");
  assert.ok(short.every((r) => r >= GLITCH[0] && r < GLITCH[1]));
});

test("the scope keeps the readings it shows and a little more, and no more than that", () => {
  const scope = new Scope(settings());
  run(scope, 30);
  const oldest = scope.readings[0].t;
  assert.ok(oldest <= scope.time - SCOPE_SECONDS - 2.9 && oldest >= scope.time - SCOPE_SECONDS - 3.1, `oldest kept reading is ${(scope.time - oldest).toFixed(2)} s old`);
  assert.equal(scope.count, scope.collected.length);
});

test("the box slides in at 2 s, out at 5 s, and comes back every 6 s", () => {
  const scope = new Scope(settings({ signal: "step" }));
  assert.equal(scope.truthAt(0), 1);
  assert.equal(scope.truthAt(1.99), 1);
  assert.equal(scope.truthAt(2), 0.5);
  assert.equal(scope.truthAt(4.99), 0.5);
  assert.equal(scope.truthAt(5), 1);
  assert.equal(scope.truthAt(8.2), 0.5);
  assert.equal(scope.lastJump(1), null);
  assert.deepEqual(scope.lastJump(3), { at: 2, from: 1, to: 0.5 });
  assert.deepEqual(scope.lastJump(6), { at: 5, from: 0.5, to: 1 });
  assert.deepEqual(scope.lastJump(8), { at: 8, from: 1, to: 0.5 });
  assert.equal(BOX.firstIn, 2);
});

test("a window of N readings lags by (N − 1) ÷ 2 of them; no filter lags by nothing", () => {
  for (const rate of [10, 20, 50]) {
    for (const [filter, window] of [["none", 1], ["average", 5], ["median", 5], ["average", 9], ["median", 9], ["median", 15], ["average", 15]]) {
      const scope = new Scope(settings({ signal: "step", noise: 0, rate }));
      run(scope, 3.5);
      const filtered = applyFilter(scope.readings.map((r) => r.raw), filter, window);
      const lag = lagAfter(scope.readings, filtered, scope.lastJump(scope.time));
      assert.ok(lag && lag.seconds !== null, `${filter} of ${window} at ${rate} a second crossed`);
      near(lag.seconds, filter === "none" ? 0 : expectedLag(window, rate), 1e-6, `${filter} of ${window} at ${rate} a second`);
    }
  }
  near(expectedLag(5, 20), 0.1, 1e-12, "a median of 5 at 20 a second");
  near(expectedLag(9, 20), 0.2, 1e-12, "a median of 9 at 20 a second");
});

test("the lag is also measured when the box slides away again, and waits while the signal has not got there", () => {
  const scope = new Scope(settings({ signal: "step", noise: 0 }));
  run(scope, 5.12);
  const raws = scope.readings.map((r) => r.raw);
  const jump = scope.lastJump(scope.time);
  assert.deepEqual(jump, { at: 5, from: 0.5, to: 1 });
  const slow = lagAfter(scope.readings, applyFilter(raws, "average", 15), jump);
  assert.equal(slow.seconds, null, "an average of 15 has not crossed 0.12 s after the jump");
  const quick = lagAfter(scope.readings, applyFilter(raws, "median", 3), jump);
  near(quick.seconds, 0.05, 1e-6, "a median of 3");
});

test("exponential smoothing is quicker off the mark than an average of the same window", () => {
  const scope = new Scope(settings({ signal: "step", noise: 0 }));
  run(scope, 3.5);
  const raws = scope.readings.map((r) => r.raw);
  const jump = scope.lastJump(scope.time);
  const expo = lagAfter(scope.readings, applyFilter(raws, "exponential", 9), jump).seconds;
  const avg = lagAfter(scope.readings, applyFilter(raws, "average", 9), jump).seconds;
  assert.ok(expo < avg, `${expo} s against ${avg} s`);
  near(alphaFor(9), 0.2, 1e-12, "alpha for a window of 9");
});

test("an average of 9 readings cuts the spread to a third; a median helps a little less", () => {
  const scope = new Scope(settings());
  const raws = run(scope, 200);
  const avg = applyFilter(raws, "average", 9).slice(20);
  const med = applyFilter(raws, "median", 9).slice(20);
  near(stdDev(avg), 0.01 / 3, 0.0004, "average of 9");
  assert.ok(stdDev(med) > stdDev(avg) && stdDev(med) < 0.005, `median of 9 spread ${stdDev(med).toFixed(4)}`);
});

test("a median of 5 ignores glitches that an average of 5 flinches at", () => {
  const scope = new Scope(settings({ outliers: 0.05 }));
  const raws = run(scope, 200);
  const off = (values) => values.slice(10).filter((v) => Math.abs(v - 1) > 0.05).length / (values.length - 10);
  const avg = off(applyFilter(raws, "average", 5));
  const med = off(applyFilter(raws, "median", 5));
  assert.ok(avg > 0.15, `the average is more than 5 cm off ${(avg * 100).toFixed(1)}% of the time`);
  assert.ok(med < 0.01, `the median is more than 5 cm off ${(med * 100).toFixed(2)}% of the time`);
});

test("the spread readout looks at the last two seconds only", () => {
  const scope = new Scope(settings());
  run(scope, 10);
  const raws = scope.readings.map((r) => r.raw);
  const stats = statsSince(scope.readings, raws, scope.time - 2);
  assert.ok(stats.count >= 40 && stats.count <= 41, `${stats.count} readings in 2 s`);
  near(stats.spread, 0.01, 0.004, "spread of 40 readings");
  assert.equal(statsSince(scope.readings, raws, scope.time + 1), null);
});

test("driving at the wall: the distance falls at 0.25 m/s, stops at 0.30 m, and the run ends", () => {
  const scope = new Scope(settings({ signal: "approach", noise: 0 }));
  near(scope.truthAt(0), APPROACH.from, 1e-12, "start");
  near(scope.truthAt(2), 1, 1e-12, "after 2 s");
  near(scope.truthAt(60), 0.3, 1e-12, "stopped");
  run(scope, 4);
  assert.equal(scope.ended, false);
  run(scope, 4);
  assert.equal(scope.ended, true);
  const frozen = scope.time;
  assert.equal(scope.advance(1), 0);
  assert.equal(scope.time, frozen);
  // Filtered through an average of 9, the signal runs behind by 4 readings: 0.2 s at 0.25 m/s is 5 cm.
  const moving = scope.readings.filter((r) => r.t > 1 && r.t < 4);
  const filtered = applyFilter(scope.readings.map((r) => r.raw), "average", 9);
  const behind = moving.map((r) => filtered[scope.readings.indexOf(r)] - r.truth);
  near(mean(behind), 0.05, 1e-6, "behind by");
});

test("restart goes back to time zero with the same readings", () => {
  const scope = new Scope(settings({ outliers: 0.05 }));
  const first = run(scope, 4);
  scope.restart();
  assert.equal(scope.time, 0);
  assert.equal(scope.readings.length, 0);
  assert.deepEqual(run(scope, 4), first);
});

test("a filter counts as tried after two seconds with a wide enough window and, on a jumping signal, a jump seen through it", () => {
  const tried = new Tried();
  const scope = new Scope(settings({ signal: "step" }));
  const step = (filter, window, seconds) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.05) {
      scope.advance(0.05);
      tried.note(filter, window, 5, 0.05, scope.lastJump(scope.time)?.at ?? null);
    }
  };
  step("average", 3, 4); // too narrow a window: neither the time nor the jump at 2 s counts
  assert.equal(tried.has("average", true), false);
  step("average", 5, 0.9); // wide enough now, but no jump seen through it yet (the next is at 5 s)
  assert.equal(tried.has("average", true), false);
  step("average", 5, 1.2); // through the jump at 5 s
  assert.equal(tried.has("average", true), true);
  assert.equal(tried.has("median", true), false);
  step("median", 7, 1); // 7.1 s: time, but the jump at 8 s is still to come
  assert.equal(tried.has("median", false), false, `${TRY_SECONDS} s are needed`);
  step("median", 7, 1.5);
  assert.equal(tried.has("median", true), true);
  tried.reset();
  assert.equal(tried.has("average", false), false);
});

test("the window slider offers odd sizes when both its ends are odd, and the axis suits the signal", () => {
  assert.equal(windowStep([1, 15]), 2);
  assert.equal(windowStep([2, 10]), 1);
  assert.deepEqual(axisFor("still", 1, false), { y: [0.94, 1.06], step: 0.02, decimals: 2 });
  assert.deepEqual(axisFor("step", 1, false).y, [0, 1.2]);
  assert.deepEqual(axisFor("still", 1, true).y, [0, 1.2]);
  assert.deepEqual(axisFor("approach", 1, false).y, [0, 1.6]);
});
