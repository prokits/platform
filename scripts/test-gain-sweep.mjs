// GainSweep's model: node --import ./scripts/ts-hooks.mjs scripts/test-gain-sweep.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

const { Run, measure, meets, behaviours, slopeAt, gainStops, nearestStop, gainLabel, plantOf, PARK, LIFT } = await import("../src/components/robot/gain-sweep/model.ts");

const gains = (g) => ({ kp: 0, ki: 0, kd: 0, ...g });
const run = (plant, g, options) => new Run(plant, gains(g), options).finish();
const near = (actual, expected, tolerance, what) => assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);

test("a run is the same whatever the frame rate", () => {
  const whole = run("lift", { kp: 1.5 });
  const frames = new Run("lift", gains({ kp: 1.5 }));
  while (!frames.done) frames.advance(1 / 60 + (frames.samples.length % 3) * 0.004);
  assert.equal(frames.samples.length, whole.samples.length);
  assert.deepEqual(frames.samples.map((s) => s.y.toFixed(6)), whole.samples.map((s) => s.y.toFixed(6)));
});

test("lift, P only: 1.5 V/cm overshoots to 12 cm and takes 1.8 s; 0.5 still overshoots and is slower", () => {
  const strong = measure(run("lift", { kp: 1.5 }));
  near(strong.peak, 12.0, 0.1, "peak at 1.5");
  near(strong.settle, 1.84, 0.1, "settling at 1.5");
  const gentle = measure(run("lift", { kp: 0.5 }));
  near(gentle.peak, 10.6, 0.1, "peak at 0.5");
  near(gentle.settle, 2.04, 0.1, "settling at 0.5");
  assert.ok(gentle.settle > strong.settle);
});

test("lift, P and D: 0.25 brings it in at 10.1 cm in 0.9 s; more D is slower", () => {
  const a = measure(run("lift", { kp: 1.5, kd: 0.25 }));
  near(a.peak, 10.08, 0.05, "peak");
  near(a.settle, 0.88, 0.06, "settling");
  assert.ok(meets(a, { overshoot: 3, settle: 1.3 }), "meets lesson 5.5's target");
  assert.ok(!meets(measure(run("lift", { kp: 1.5 })), { overshoot: 3, settle: 1.3 }), "P alone does not");
  near(measure(run("lift", { kp: 1.5, kd: 0.5 })).settle, 1.72, 0.1, "settling at kd 0.5");
  assert.equal(measure(run("lift", { kp: 1.5, kd: 1 })).settle, null, "kd 1.0 has not settled after 3 s");
});

test("lift with the package: it sags by load / gain, and the I term closes the gap", () => {
  const sag = measure(run("lift", { kp: 1.5, kd: 0.25 }, { payload: true }));
  near(sag.error, 1.0, 0.02, "sag at kp 1.5");
  assert.deepEqual(behaviours(run("lift", { kp: 1.5, kd: 0.25 }, { payload: true }), sag), ["sag"]);
  const stiff = measure(run("lift", { kp: 5, kd: 0.25 }, { payload: true }));
  near(stiff.error, 0.3, 0.02, "sag at kp 5");
  near(stiff.peak, 10.44, 0.1, "peak at kp 5");
  const withI = run("lift", { kp: 1.5, kd: 0.25, ki: 1 }, { payload: true });
  const m = measure(withI);
  near(m.error, 0, 0.03, "error with ki 1");
  near(m.peak, 10.13, 0.08, "peak with ki 1");
  near(m.settle, 1.04, 0.1, "settling with ki 1");
  const last = withI.samples[withI.samples.length - 1];
  near(last.i, LIFT.packageLoad, 0.05, "the I term holds the package");
  near(last.p, 0, 0.05, "the P term has nothing left to do");
});

test("lift: the terms add up to the command, and the command stays within the supply", () => {
  for (const s of run("lift", { kp: 1.5, kd: 0.25, ki: 1 }, { payload: true }).samples) {
    assert.ok(Math.abs(s.u) <= LIFT.supply + 1e-9);
    if (Math.abs(s.p + s.i + s.d) < LIFT.supply) near(s.u, s.p + s.i + s.d, 1e-9, "sum of terms");
  }
});

test("lift: the slope of the curve under P 1.5 is steep on the way up and still steep at the mark", () => {
  const r = run("lift", { kp: 1.5 });
  const at = (height) => r.samples.findIndex((s) => s.y >= height);
  near(slopeAt(r.samples, at(7)), 22, 2.5, "slope 3 cm short");
  near(slopeAt(r.samples, at(10)), 17, 2.5, "slope at the mark");
});

test("parking: a small gain creeps, a middling one parks in 2 to 3 s, a big one shakes", () => {
  const creep = measure(run("park", { kp: 0.5 }));
  assert.equal(creep.settle, null);
  near(creep.error, -0.055, 0.01, "still out after 6 s at 0.5");
  for (const kp of [2, 4, 8]) {
    const m = measure(run("park", { kp }));
    assert.ok(m.settle !== null && m.settle >= 1.9 && m.settle <= 2.9, `kp ${kp} settles in ${m.settle}`);
    assert.ok(!m.contact);
  }
  const calm = measure(run("park", { kp: 4 }));
  const buzz = measure(run("park", { kp: 20 }));
  assert.ok(buzz.shake > 4 * calm.shake, `shake ${buzz.shake} against ${calm.shake}`);
  assert.ok(buzz.overshoot > 0.01 && buzz.overshoot < 0.03, `goes ${buzz.overshoot} m past`);
});

test("parking: D on a noisy reading shakes the wheels", () => {
  const shakes = [0, 0.3, 0.5, 1].map((kd) => measure(run("park", { kp: 4, kd })).shake);
  for (let k = 1; k < shakes.length; k++) assert.ok(shakes[k] > shakes[k - 1] * 1.2, `shake rises with kd: ${shakes.join(", ")}`);
  assert.ok(shakes[2] > measure(run("park", { kp: 10 })).shake, "kd 0.5 shakes harder than a gain of 10");
});

test("parking: on-off control never rests, and the loaded rover is slower", () => {
  const onOff = measure(run("park", {}, { law: "on-off" }));
  assert.ok(onOff.oscillating && onOff.shake > 0.2);
  assert.equal(plantOf("park", true).limit, 0.46);
  const loaded = measure(run("park", { kp: 4 }, { payload: true }));
  assert.ok(loaded.settle > measure(run("park", { kp: 4 })).settle);
});

test("parking: a shove toward the wall is corrected", () => {
  const r = new Run("park", gains({ kp: 4 }));
  r.advance(4);
  const before = r.samples[r.samples.length - 1].y;
  r.push();
  r.advance(0.05);
  near(before - r.samples[r.samples.length - 1].y, PARK.push, 0.03, "pushed 15 cm closer");
  r.finish();
  near(r.samples[r.samples.length - 1].y, PARK.hold, 0.02, "back at 0.30 m");
});

test("heading: more gain, less drift at the doorway; too little and the rover clips the frame", () => {
  const drift = (kp) => measure(run("heading", { kp }));
  near(drift(0.5).driftAtDoor, 8.9, 0.5, "drift at 0.5");
  near(drift(2).driftAtDoor, 2.6, 0.3, "drift at 2");
  near(drift(5).driftAtDoor, 1.1, 0.2, "drift at 5");
  near(drift(10).driftAtDoor, 0.5, 0.2, "drift at 10");
  assert.ok(drift(0.2).contact, "0.2 touches the door frame");
  assert.ok(!drift(0.5).contact);
});

test("heading: after a knock the rover turns back but keeps the sideways step", () => {
  const r = new Run("heading", gains({ kp: 5 }));
  r.advance(4);
  r.push();
  r.advance(0.05);
  near(r.samples[r.samples.length - 1].y, 20, 1.5, "knocked 20 degrees");
  r.finish();
  const last = r.samples[r.samples.length - 1];
  near(last.y, 0.2, 0.3, "heading is back");
  assert.ok(last.aux > 1.5, `it now runs ${last.aux} cm to the side`);
});

test("slider stops: round steps on a straight scale, round numbers on a logarithmic one", () => {
  assert.deepEqual(gainStops([0, 1]).slice(0, 6), [0, 0.05, 0.1, 0.15, 0.2, 0.25]);
  assert.ok(gainStops([0.25, 5]).includes(0.5) && gainStops([0.25, 5]).includes(1.5));
  assert.ok(gainStops([0, 2]).includes(1));
  const log = gainStops([0.5, 30], true);
  assert.deepEqual(log, [0.5, 0.6, 0.8, 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30]);
  for (const g of [0.2, 0.5, 2, 5, 10]) assert.ok(gainStops([0.1, 50], true).includes(g), `${g} is a stop`);
  assert.equal(log[nearestStop(log, 1.1, true)], 1.2);
  assert.equal(log[nearestStop(log, 100, true)], 30);
  assert.equal(gainLabel({ kp: 1.5, ki: 0, kd: 0.25 }, ["kp", "kd"]), "P 1.5, D 0.25");
});
