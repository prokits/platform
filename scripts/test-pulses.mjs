/**
 * Tests for the arithmetic behind lesson 2.2's widgets (content/making-things-move/pulses/pwm-model.ts and
 * h-bridge-model.ts). Every number here is one the lesson prints or the page shows, so a failure means the lesson
 * is now wrong.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-pulses.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const pwm = await import("../content/making-things-move/pulses/pwm-model.ts");
const bridge = await import("../content/making-things-move/pulses/h-bridge-model.ts");
const { RATES, WINDOWS, LAG, FULL_SPEED, averageVoltage, reading, smooth, steady, speedAt, powered, rateLabel, spanLabel, slowdown, surge, PulsedRover } = pwm;
const { ALL_OPEN, bridgeState, bridgeLine, BRIDGE_STATUS, BridgeMotor, BRIDGE_SPEED } = bridge;

/** A number as a readout prints it. */
const shown = (value, decimals) => value.toFixed(decimals);
/** The three readouts of the scope: average voltage, average speed, ripple. */
const readouts = (duty, rate) => {
  const r = reading({ duty, rate });
  return [shown(r.volts, 1), shown(r.speed, 1), shown(r.ripple, 1)];
};

/* ---------------------------------------------------- the scope --------------------------------------------------- */

test("average voltage is duty cycle times supply voltage", () => {
  assert.equal(shown(averageVoltage(0.5), 1), "3.0");
  assert.equal(shown(averageVoltage(0.3), 1), "1.8");
  assert.equal(shown(averageVoltage(0.5, 5.2), 1), "2.6");
});

test("the motor's lag is 0.10 s and its full speed 15 rad/s, as on the bench with the load", () => {
  assert.equal(LAG, 0.1);
  assert.equal(FULL_SPEED, 15);
});

test("at 50% duty the scope reads 3.0 V and 7.5 rad/s at every rate, and the ripple the lesson quotes", () => {
  assert.deepEqual(readouts(0.5, 10), ["3.0", "7.5", "49.0"]);
  assert.deepEqual(readouts(0.5, 20), ["3.0", "7.5", "24.9"]);
  assert.deepEqual(readouts(0.5, 200), ["3.0", "7.5", "2.5"]);
  assert.deepEqual(readouts(0.5, 250), ["3.0", "7.5", "2.0"]);
});

test("the gate opens at 250 Hz for 50% duty and at 350 Hz for 30%, and never outside 30% to 70%", () => {
  const first = (duty) => RATES.find((rate) => smooth({ duty, rate }));
  assert.equal(first(0.5), 250);
  assert.equal(first(0.3), 350);
  assert.equal(first(0.7), 150);
  assert.equal(first(0.2), undefined);
  assert.equal(first(0.8), undefined);
  assert.deepEqual(readouts(0.3, 300), ["1.8", "4.5", "2.3"]);
  assert.deepEqual(readouts(0.3, 350), ["1.8", "4.5", "2.0"]);
});

test("the speed trace swings between the steady low and high, and its mean is the duty cycle", () => {
  const pulses = { duty: 0.5, rate: 10 };
  const s = steady(pulses);
  assert.equal(shown(s.low * FULL_SPEED, 2), "5.66");
  assert.equal(shown(s.high * FULL_SPEED, 2), "9.34");
  assert.equal(s.mean, 0.5);
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < 1000; i++) {
    const v = speedAt(pulses, i / 10000);
    low = Math.min(low, v);
    high = Math.max(high, v);
  }
  // the trace is a fraction of full speed, like `steady`
  assert.ok(Math.abs(low - s.low) < 0.001 && Math.abs(high - s.high) < 0.001, `trace runs ${low} to ${high}`);
  assert.equal(powered(pulses, 0.01), true);
  assert.equal(powered(pulses, 0.06), false);
});

test("labels read as the page shows them", () => {
  assert.equal(rateLabel(10), "10 Hz");
  assert.equal(rateLabel(250), "250 Hz");
  assert.equal(rateLabel(20000), "20 kHz");
  assert.equal(spanLabel(1), "1 s");
  assert.equal(spanLabel(0.02), "20 ms");
  assert.equal(slowdown(1), 1);
  assert.equal(slowdown(0.02), 50);
  assert.ok(WINDOWS.includes(0.02));
});

/* ---------------------------------------------------- the rover --------------------------------------------------- */

test("at 2 Hz the rover swings between 0.04 and 0.46 m/s, and at 200 Hz it holds 0.25", () => {
  const slow = surge({ duty: 0.5, rate: 2 });
  assert.deepEqual([shown(slow.slowest, 2), shown(slow.fastest, 2)], ["0.04", "0.46"]);
  const fast = surge({ duty: 0.5, rate: 200 });
  assert.deepEqual([shown(fast.slowest, 2), shown(fast.fastest, 2)], ["0.25", "0.25"]);
});

test("the 1.8 m trip takes a little over 7 s at every switching rate", () => {
  for (const rate of [1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100, 150, 200]) {
    const rover = new PulsedRover();
    while (rover.distance < 1.8) rover.advance({ duty: 0.5, rate }, 1 / 60);
    assert.ok(rover.time > 7.1 && rover.time < 7.5, `${rate} Hz took ${rover.time} s`);
  }
});

/* --------------------------------------------------- the H-bridge ------------------------------------------------- */

const closed = (...ids) => ({ ...ALL_OPEN, ...Object.fromEntries(ids.map((id) => [id, true])) });

test("each pair of switches gives the state the lesson names", () => {
  assert.equal(bridgeState(ALL_OPEN), "idle");
  assert.equal(bridgeState(closed("upperLeft")), "idle");
  assert.equal(bridgeState(closed("upperLeft", "lowerRight")), "forward");
  assert.equal(bridgeState(closed("upperRight", "lowerLeft")), "reverse");
  assert.equal(bridgeState(closed("lowerLeft", "lowerRight")), "brake");
  assert.equal(bridgeState(closed("upperLeft", "upperRight")), "brake");
  assert.equal(bridgeState(closed("upperLeft", "lowerLeft")), "short");
  assert.equal(bridgeState(closed("upperRight", "lowerRight")), "short");
  assert.equal(bridgeState(closed("upperLeft", "lowerRight", "lowerLeft")), "short");
});

test("the short circuit carries the plan's warning", () => {
  assert.equal(BRIDGE_STATUS.short, "Short circuit");
  assert.equal(bridgeLine(closed("upperLeft", "lowerLeft"), false), "This connects the battery straight across. Real drivers make this impossible.");
});

test("the bridge motor spins one way, then the other, and brakes to rest", () => {
  const motor = new BridgeMotor();
  for (let i = 0; i < 120; i++) motor.step("forward", 1 / 60);
  const forward = motor.speed;
  assert.ok(Math.abs(Math.abs(forward) - BRIDGE_SPEED) < 0.01, `forward speed ${forward}`);
  for (let i = 0; i < 120; i++) motor.step("reverse", 1 / 60);
  assert.ok(Math.abs(motor.speed + forward) < 0.01, `reverse speed ${motor.speed}`);
  for (let i = 0; i < 60; i++) motor.step("brake", 1 / 60);
  assert.ok(Math.abs(motor.speed) < 0.01, `braked speed ${motor.speed}`);
});
