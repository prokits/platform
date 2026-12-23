/**
 * Tests for the arithmetic behind GearRace (content/making-things-move/strong-or-fast/gear-race-model.ts), and for
 * the test-stand numbers the same lesson quotes. Every number here is one lesson 2.3 prints or the page shows, so a
 * failure means the lesson is now wrong.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-gear-race.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const model = await import("../content/making-things-move/strong-or-fast/gear-race-model.ts");
const bench = await import("@/lib/sim/bench-motor");
const { COURSES, drive, race, momentAt, fastest, trackPoint, wheelLoad, slopeTorque, wheelTeeth, ratioName, callOptions, judge, verdict } = model;

const RATIOS = [1, 1.5, 2, 3, 5];
/** A number as a readout or a table cell prints it. */
const shown = (value, decimals) => value.toFixed(decimals);
const near = (actual, expected, tolerance, message = "") =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected} ± ${tolerance}, got ${actual}`.trim());
const column = (course, pick, decimals) => RATIOS.map((ratio) => pick(race(ratio, COURSES[course]))).map((v) => (v === null ? null : shown(v, decimals)));

/* ------------------------------------------------ the test stand ------------------------------------------------ */

test("on the stand, 100 g is 0.020 N·m and lifts at 12.1 rad/s, which is about 0.24 W", () => {
  const point = bench.liftPoint(6, 100);
  assert.equal(shown(point.loadTorque, 3), "0.020");
  assert.equal(shown(point.speed, 1), "12.1");
  assert.equal(shown(point.loadTorque * point.speed, 2), "0.24");
});

test("every 10 g costs the same 0.3 rad/s, and the lightest mass it cannot lift at 6 V is 510 g", () => {
  for (const grams of [0, 100, 250, 400]) {
    assert.equal(shown(bench.liftPoint(6, grams).speed - bench.liftPoint(6, grams + 10).speed, 1), "0.3");
  }
  assert.equal(bench.liftPoint(6, 500).stalled, false);
  assert.equal(bench.liftPoint(6, 510).stalled, true);
  assert.equal(shown(bench.liftPoint(6, 510).loadTorque, 2), "0.10");
});

test("the line runs from 15 rad/s to 0.10 N·m at 6 V, and from 7.5 rad/s to 0.05 N·m at 3 V", () => {
  near(bench.liftPoint(6, 0).speed, 15, 1e-9);
  near(bench.liftPoint(3, 0).speed, 7.5, 1e-9);
  near(bench.benchOperatingPoint(6, 0.05).speed, 7.5, 1e-9, "the answer to the question in step 5:");
  assert.equal(bench.benchOperatingPoint(6, 0.0999).stalled, false);
  assert.equal(bench.benchOperatingPoint(6, 0.1).stalled, true);
  assert.equal(bench.benchOperatingPoint(3, 0.0499).stalled, false);
  assert.equal(bench.benchOperatingPoint(3, 0.05).stalled, true);
});

test("the race uses the same motor as the stand", () => {
  assert.equal(model.NO_LOAD_SPEED, bench.BENCH_GEARMOTOR.motorNoLoadSpeed);
  assert.equal(model.STALL_TORQUE, bench.BENCH_GEARMOTOR.motorStallTorque);
  assert.equal(model.WHEEL_RADIUS, bench.BENCH_WHEEL_RADIUS);
  near(drive(1, 0).motorSpeed, bench.benchOperatingPoint(6, model.ROLLING_TORQUE).speed, 1e-9);
  assert.equal(model.PEAK_MOTOR_POWER, 0.375);
  // the peak really is at half the stall torque
  const power = (torque) => torque * (model.NO_LOAD_SPEED - model.SPEED_PER_TORQUE * torque);
  assert.ok(power(0.05) > power(0.049) && power(0.05) > power(0.051));
});

/* ------------------------------------------------ the load ------------------------------------------------ */

test("a slope pulls back with 0.178 × sin(angle) N·m at each wheel, on top of 0.008 N·m of rolling", () => {
  assert.equal(shown(slopeTorque(90), 3), "0.178");
  assert.equal(shown(wheelLoad(0), 3), "0.008");
  assert.equal(shown(wheelLoad(35), 3), "0.110");
  assert.equal(shown(wheelLoad(40), 3), "0.122");
});

test("at 1:1 the rover crosses the flat at 45.5 cm/s and stalls at the foot of the 35° ramp", () => {
  const run = race(1, COURSES.ramp);
  assert.equal(shown(run.flat.speed * 100, 1), "45.5");
  assert.equal(shown(run.flatTime, 1), "4.4");
  assert.equal(run.stalled, true);
  assert.equal(run.total, null);
  assert.equal(shown(run.ramp.motorTorque, 3), "0.110");
  assert.ok(run.ramp.motorTorque > model.STALL_TORQUE);
  assert.equal(run.ramp.speed, 0);
});

/* ------------------------------------------------ the three courses ------------------------------------------------ */

test("ramp course: the table the page fills in", () => {
  assert.deepEqual(column("ramp", (run) => run.flatTime, 1), ["4.4", "6.4", "8.5", "12.5", "20.6"]);
  assert.deepEqual(column("ramp", (run) => run.rampTime, 1), [null, "16.4", "10.4", "10.2", "13.4"]);
  assert.deepEqual(column("ramp", (run) => run.total, 1), [null, "22.9", "18.9", "22.7", "33.9"]);
  assert.deepEqual(column("ramp", (run) => run.ramp.motorTorque, 3), ["0.110", "0.082", "0.061", "0.041", "0.024"]);
});

test("ramp course: only 2:1 gets to the pad in under 20 s", () => {
  const under = RATIOS.filter((ratio) => (race(ratio, COURSES.ramp).total ?? Infinity) < 20);
  assert.deepEqual(under, [2]);
  assert.equal(fastest(RATIOS, COURSES.ramp), 2);
  assert.equal(fastest([1], COURSES.ramp), null);
  assert.equal(fastest([1, 5, 3], COURSES.ramp), 3);
});

test("flat only: 1:1 takes 6.6 s and 2:1 takes 12.7 s", () => {
  assert.deepEqual(column("flat", (run) => run.total, 1), ["6.6", "9.7", "12.7", "18.7", "30.9"]);
  assert.deepEqual(column("flat", (run) => run.flat.motorTorque, 3), ["0.008", "0.006", "0.004", "0.003", "0.002"]);
  assert.equal(fastest(RATIOS, COURSES.flat), 1);
  assert.ok(RATIOS.every((ratio) => race(ratio, COURSES.flat).rampTime === null && !race(ratio, COURSES.flat).stalled));
});

test("40° ramp: 2:1 crawls at 7.9 cm/s for 12.6 s, 3:1 takes 11.1 s but has lost 4 s on the flat", () => {
  const two = race(2, COURSES.steep);
  const three = race(3, COURSES.steep);
  assert.equal(shown(two.ramp.speed * 100, 1), "7.9");
  assert.equal(shown(two.rampTime, 1), "12.6");
  assert.equal(shown(three.rampTime, 1), "11.1");
  assert.equal(shown(three.flatTime - two.flatTime, 0), "4");
  assert.deepEqual(column("steep", (run) => run.total, 1), [null, "39.0", "21.1", "23.6", "34.4"]);
  assert.deepEqual(column("steep", (run) => run.ramp.motorTorque, 3), ["0.122", "0.091", "0.068", "0.045", "0.027"]);
  assert.equal(fastest(RATIOS, COURSES.steep), 2);
});

/* ------------------------------------------------ gears ------------------------------------------------ */

test("a ratio of N divides the wheel's speed by N and the motor's share of the load by N, less a tenth for friction", () => {
  for (const ratio of RATIOS) {
    for (const angle of [0, 35, 40]) {
      const d = drive(ratio, angle);
      const kept = ratio === 1 ? 1 : 0.9;
      near(d.motorTorque, wheelLoad(angle) / (ratio * kept), 1e-12);
      if (!d.stalled) near(d.wheelSpeed, d.motorSpeed / ratio, 1e-12);
      near(d.speed, d.wheelSpeed * 0.033, 1e-12);
    }
  }
});

test("the motor's gear has 10 teeth and the wheel's has 10, 15, 20, 30 or 50", () => {
  assert.equal(model.MOTOR_TEETH, 10);
  assert.deepEqual(RATIOS.map(wheelTeeth), [10, 15, 20, 30, 50]);
  assert.deepEqual(RATIOS.map(ratioName), ["1:1", "1.5:1", "2:1", "3:1", "5:1"]);
});

test("ignoring friction, a 3:1 stage holds 0.30 N·m at the wheel and tops out at 5 rad/s", () => {
  near(3 * model.STALL_TORQUE, 0.3, 1e-12);
  near(model.NO_LOAD_SPEED / 3, 5, 1e-12);
});

/* ------------------------------------------------ power ------------------------------------------------ */

test("on the 35° ramp at 3:1 the motor gives 0.362 W and the wheel gets 0.326 W", () => {
  assert.deepEqual(column("ramp", (run) => run.ramp.motorPower, 3), ["0.000", "0.225", "0.356", "0.362", "0.277"]);
  assert.deepEqual(column("ramp", (run) => run.ramp.wheelPower, 3), ["0.000", "0.203", "0.321", "0.326", "0.250"]);
});

test("the wheel never gets more power than the motor gives, and no ratio beats 0.375 W", () => {
  for (const ratio of RATIOS) {
    for (const angle of [0, 35, 40]) {
      const d = drive(ratio, angle);
      if (d.stalled) {
        assert.equal(d.motorPower, 0);
        assert.equal(d.wheelPower, 0);
        continue;
      }
      near(d.wheelPower, d.motorPower * (ratio === 1 ? 1 : 0.9), 1e-12);
      assert.ok(d.motorPower <= model.PEAK_MOTOR_POWER);
    }
  }
});

/* ------------------------------------------------ a run through time ------------------------------------------------ */

test("a run is flat, then ramp, then done, and the clock stops at the finish", () => {
  const run = race(2, COURSES.ramp);
  assert.deepEqual(momentAt(run, 0), { distance: 0, where: "flat", drive: run.flat, clock: 0 });
  assert.equal(momentAt(run, 4).where, "flat");
  near(momentAt(run, 4).distance, 4 * run.flat.speed, 1e-12);
  assert.equal(momentAt(run, 12).where, "ramp");
  near(momentAt(run, 12).distance, 2 + (12 - run.flatTime) * run.ramp.speed, 1e-12);
  const end = momentAt(run, 60);
  assert.equal(end.where, "done");
  assert.equal(end.distance, 3);
  assert.equal(end.drive, null);
  assert.equal(shown(end.clock, 1), "18.9");
});

test("a stalled run stops at the foot of the ramp with the motor still loaded", () => {
  const run = race(1, COURSES.ramp);
  const stuck = momentAt(run, 30);
  assert.equal(stuck.where, "stalled");
  assert.equal(stuck.distance, 2);
  assert.equal(stuck.drive.speed, 0);
  assert.equal(shown(stuck.drive.motorTorque, 3), "0.110");
  const flat = momentAt(race(1, COURSES.flat), 30);
  assert.equal(flat.where, "done");
  assert.equal(flat.distance, 3);
  assert.equal(shown(flat.clock, 1), "6.6");
});

test("the course is 2 m of flat, then 1 m of slope up to a level deck", () => {
  assert.deepEqual(trackPoint(COURSES.ramp, 1.5), { x: 1.5, y: 0, angle: 0 });
  assert.deepEqual(trackPoint(COURSES.ramp, -0.2), { x: -0.2, y: 0, angle: 0 });
  const top = trackPoint(COURSES.ramp, 3);
  near(top.x, 2 + Math.cos((35 * Math.PI) / 180), 1e-12);
  near(top.y, Math.sin((35 * Math.PI) / 180), 1e-12);
  assert.equal(top.angle, 35);
  const deck = trackPoint(COURSES.ramp, 3.2);
  near(deck.x, top.x + 0.2, 1e-12);
  near(deck.y, top.y, 1e-12);
  assert.equal(deck.angle, 0);
  assert.deepEqual(trackPoint(COURSES.flat, 3.2), { x: 3.2, y: 0, angle: 0 });
});

test("played at 4× speed in frames of 1/60 s, a race still reports its real time, and the close-up turns at ¼ speed", () => {
  const run = race(2, COURSES.ramp);
  const clock = new model.RaceClock();
  let frames = 0;
  while (!clock.advance(1 / 60, run, 4)) frames += 1;
  assert.equal(shown(momentAt(run, clock.seconds).clock, 1), "18.9");
  // 18.9 s of race at 4× is 4.7 s of screen time, then the roll onto the pad
  near(frames / 60, run.total / 4 + model.SETTLE, 0.05);
  assert.equal(clock.settle, 1);
  // the wheel in the close-up has turned a quarter as far as the real one would in that screen time
  near(clock.turn, (run.flat.wheelSpeed * run.flatTime + run.ramp.wheelSpeed * run.rampTime) * model.GEAR_SLOWDOWN / 4, 0.05);
});

test("a stalled race ends the moment the rover stops, and asking for less motion goes straight to the end", () => {
  const stuck = race(1, COURSES.ramp);
  const clock = new model.RaceClock();
  let frames = 0;
  while (!clock.advance(1 / 60, stuck, 1)) frames += 1;
  near(frames / 60, stuck.flatTime, 0.05);
  assert.equal(momentAt(stuck, clock.seconds).where, "stalled");
  assert.equal(shown(momentAt(stuck, clock.seconds).clock, 1), "4.4");
  const jump = new model.RaceClock();
  jump.finish(race(3, COURSES.ramp));
  assert.equal(momentAt(race(3, COURSES.ramp), jump.seconds).where, "done");
  assert.equal(jump.settle, 1);
  jump.finish(stuck);
  assert.equal(momentAt(stuck, jump.seconds).where, "stalled");
  jump.restart();
  assert.equal(jump.seconds, 0);
  assert.equal(jump.settle, 0);
});

/* ------------------------------------------------ the learner's call ------------------------------------------------ */

test("what can be called before a race depends on the course and on whether there is a time to beat", () => {
  const labels = (options) => options.map((o) => o.label);
  assert.deepEqual(labels(callOptions(COURSES.ramp, null, true)), ["Reaches the top", "Stalls"]);
  assert.deepEqual(labels(callOptions(COURSES.ramp, 18.87, true)), ["Beats 18.9 s", "Slower", "Stalls"]);
  assert.deepEqual(labels(callOptions(COURSES.flat, null, true)), ["Race"]);
  assert.deepEqual(labels(callOptions(COURSES.flat, 6.59, true)), ["Beats 6.6 s", "Slower"]);
  assert.deepEqual(labels(callOptions(COURSES.ramp, 18.87, false)), ["Race"]);
});

test("a call is judged against what the race really did", () => {
  const stalled = race(1, COURSES.ramp);
  const two = race(2, COURSES.ramp);
  const three = race(3, COURSES.ramp);
  assert.equal(judge("stalls", stalled, null), true);
  assert.equal(judge("top", stalled, null), false);
  assert.equal(judge("beats", stalled, 20), false);
  assert.equal(judge("slower", stalled, 20), false);
  assert.equal(judge("top", two, null), true);
  assert.equal(judge("stalls", two, null), false);
  assert.equal(judge("beats", two, three.total), true);
  assert.equal(judge("slower", two, three.total), false);
  assert.equal(judge("beats", three, two.total), false);
  assert.equal(judge("slower", three, two.total), true);
});

test("the sentence under the table says what happened", () => {
  const two = race(2, COURSES.ramp);
  const three = race(3, COURSES.ramp);
  assert.equal(verdict(race(1, COURSES.ramp), null, false), "It stalled at the foot of the ramp.");
  assert.equal(verdict(race(1, COURSES.ramp), two.total, true), "1:1 stalled at the foot of the ramp.");
  assert.equal(verdict(two, null, true), "2:1 took 18.9 s.");
  assert.equal(verdict(two, three.total, true), "2:1 took 18.9 s, the best so far.");
  assert.equal(verdict(three, two.total, true), "3:1 took 22.7 s. The best is still 18.9 s.");
});
