/**
 * Tests for the record behind DriveRoom's trace and for the hold-distance rule (lesson 5.1):
 * src/components/robot/drive-trace.ts and the "hold-distance" behaviour in src/lib/sim/behaviours.ts.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-hold.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { COURSE_SCENES } = await import("@/lib/python/course-scenes");
const { TraceLog, TRACE_RATE, keepRun, keptRun, loopSpan, runRule, traceSpan, traceWindow } = await import("@/components/robot/drive-trace");

const scene = COURSE_SCENES["pushed-box"];
const BAND = { target: 0.3, within: 0.05 };
const onOff = (speed = 0.5) => ({ type: "hold-distance", law: "on-off", target: 0.3, speed });

/** Reversals per second over the second round of the box, and the reading's swing in it. */
function secondRound(behaviour, loopRate) {
  const { log, touches } = runRule(scene, behaviour, { duration: 28, loopRate, band: BAND });
  const samples = log.slice(14, 28);
  let flips = 0;
  for (let i = 1; i < samples.length; i++) if (Math.sign(samples[i].command) !== Math.sign(samples[i - 1].command)) flips += 1;
  return { perSecond: flips / 14, swing: log.swing(14, 28), held: log.heldBetween(14, 28, 0.3, 0.05), touches };
}

test("the pushed box goes round once every 14 s, the moving box every 12", () => {
  assert.equal(loopSpan(scene.world), 14);
  assert.equal(loopSpan(COURSE_SCENES["moving-box"].world), 12);
  assert.equal(loopSpan(COURSE_SCENES["dock-wall"].world), 0);
});

test("a strip is as long as the run, or one round of the room, and sits 0.3 m either side of the setpoint", () => {
  const spec = { signal: "range", setpoint: 0.3, band: 0.05 };
  assert.equal(traceWindow(spec, scene.world), 14);
  assert.equal(traceWindow(spec, scene.world, 10), 10);
  assert.equal(traceWindow({ ...spec, window: 6 }, scene.world, 10), 6);
  assert.equal(traceWindow(spec, COURSE_SCENES["dock-wall"].world), 10);
  assert.deepEqual(traceSpan(spec, 2), [0, 0.6]);
  assert.deepEqual(traceSpan({ signal: "range" }, 2), [0, 2]);
});

test("the on-off rule holds the gap inside the band, never touches, and reverses 7 to 9 times a second", () => {
  const { perSecond, swing, held, touches } = secondRound(onOff(), 20);
  assert.equal(touches, 0);
  assert.ok(perSecond >= 7 && perSecond <= 9, `reversals ${perSecond}`);
  // The reading, noise and all, stays between about 0.24 and 0.37 m.
  assert.ok(swing[0] > 0.22 && swing[0] < 0.27, `low ${swing[0]}`);
  assert.ok(swing[1] > 0.33 && swing[1] < 0.38, `high ${swing[1]}`);
  assert.ok(held > 12, `held ${held}`);
});

test("a slower loop swings wider and reverses less; a faster one than the sensor changes nothing much", () => {
  const slow = secondRound(onOff(), 5);
  const usual = secondRound(onOff(), 20);
  const fast = secondRound(onOff(), 50);
  assert.ok(slow.perSecond < usual.perSecond - 2, `${slow.perSecond} against ${usual.perSecond}`);
  assert.ok(slow.swing[1] - slow.swing[0] > usual.swing[1] - usual.swing[0] + 0.05);
  assert.ok(Math.abs(fast.perSecond - usual.perSecond) < 1.5, `${fast.perSecond} against ${usual.perSecond}`);
  assert.ok(Math.abs(fast.swing[1] - fast.swing[0] - (usual.swing[1] - usual.swing[0])) < 0.03);
});

test("at 0.2 m/s the swing is smaller, and at 0.1 m/s the rover cannot keep up with the box", () => {
  const usual = secondRound(onOff(), 20);
  const gentle = secondRound(onOff(0.2), 20);
  const slow = secondRound(onOff(0.1), 20);
  assert.ok(gentle.swing[1] - gentle.swing[0] < usual.swing[1] - usual.swing[0]);
  assert.ok(slow.swing[1] > 0.5, `high ${slow.swing[1]}`);
  assert.ok(slow.held < 9, `held ${slow.held}`);
});

test("a proportional rule holds the gap with fewer reversals than on-off", () => {
  const p = secondRound({ type: "hold-distance", law: "proportional", target: 0.3, speed: 0.5, gain: 6 }, 20);
  const usual = secondRound(onOff(), 20);
  assert.equal(p.touches, 0);
  assert.ok(p.held > 13, `held ${p.held}`);
  assert.ok(p.perSecond < usual.perSecond - 1, `${p.perSecond} against ${usual.perSecond}`);
});

test("the log counts seconds in the band and reversals over the last three seconds", () => {
  const log = new TraceLog();
  // A stand-in rover: forward for a second, then flipping every 0.1 s.
  const rover = { time: 0, cmdLeft: 0, cmdRight: 0 };
  for (let i = 1; i <= 500; i++) {
    rover.time = i * 0.01;
    const forward = i <= 100 ? true : Math.floor((i - 100) / 10) % 2 === 1;
    rover.cmdLeft = rover.cmdRight = forward ? 0.5 : -0.5;
    // In the band for the first two seconds only.
    log.observe(rover, i <= 200 ? 0.31 : 0.5, 0.01, BAND);
  }
  assert.ok(Math.abs(log.held - 2) < 1e-6, `held ${log.held}`);
  assert.equal(log.samples.length, 5 * TRACE_RATE);
  // Flips every 0.1 s: ten a second.
  assert.ok(Math.abs(log.reversals(5) - 10) < 0.5, `reversals ${log.reversals(5)}`);
  assert.equal(log.reversals(0.2), 0);
  assert.ok(Math.abs(log.heldBetween(0, 5, 0.3, 0.05) - 2) < 0.06);
  assert.equal(log.slice(1, 2).length, TRACE_RATE);
  assert.ok(log.slice(1, 2)[0].t < 0.06);
});

test("a kept run comes back under its name, and another lesson's does not", () => {
  const run = { round: 1, held: 9.5, samples: [{ t: 0, value: 0.3, command: 0.1 }] };
  keepRun("5.1", "hand", run);
  assert.deepEqual(keptRun("5.1", "hand"), run);
  assert.equal(keptRun("5.2", "hand"), null);
  assert.equal(keptRun("5.1", "other"), null);
});
