/**
 * The line-sensor close-up's model: readings across a strip of tape, and the steering signal.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-line-zoom.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { tapeWorld, poseAt, readings, steering, regionOf, curve, sensorSpots } = await import("@/components/robot/line-zoom/model");
const { Rover } = await import("@/lib/sim");

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(4)} is not within ${tol} of ${b}`);
const world = tapeWorld(0.04);
const at = (mm, angle = 0) => poseAt(mm / 1000, angle);
const signal = (mm, angle = 0) => steering(readings(world, at(mm, angle)));

test("centred on 4 cm tape the inner pair is on the tape and the outer pair on the floor", () => {
  assert.deepEqual(readings(world, at(0)), [1, 0, 0, 1]);
  assert.equal(signal(0), 0);
  // The sensors run left to right across the screen for a rover facing up it.
  const xs = sensorSpots(at(0)).map((p) => p.x);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] > xs[i - 1]);
});

test("the readings are what the simulator's rover reads in the same place", () => {
  const rover = new Rover(world, {}, {}, 1);
  for (const [mm, angle] of [[0, 0], [9, 0], [-23, 0], [50, 0], [12, 15], [-30, -25]]) {
    rover.place(at(mm, angle));
    assert.deepEqual(readings(world, at(mm, angle)), rover.line(), `at ${mm} mm, ${angle} degrees`);
  }
});

test("the signal: nothing within 4 mm, full by 16 mm, full to 44 mm, nothing again past 56 mm", () => {
  for (const mm of [0, 2, 4]) near(signal(mm), 0, 1e-9, `${mm} mm`);
  near(signal(10), 0.5, 1e-9, "10 mm, half way up the slope");
  for (const mm of [16, 20, 30, 44]) near(signal(mm), 1, 1e-9, `${mm} mm`);
  near(signal(50), 0.5, 1e-9, "50 mm, half way down the cliff");
  for (const mm of [56, 60, 80]) near(signal(mm), 0, 1e-9, `${mm} mm`);
});

test("right of the tape the signal is positive (turn left, back to the tape); left of it, negative", () => {
  assert.ok(signal(20) > 0);
  assert.ok(signal(-20) < 0);
  for (const mm of [3, 9, 17, 33, 48, 70]) near(signal(-mm), -signal(mm), 1e-9, `${mm} mm either side`);
});

test("the regions have names: dead zone, slope, flat top, cliff, line lost", () => {
  const name = (mm, angle = 0) => regionOf(world, at(mm, angle));
  assert.equal(name(0), "dead");
  assert.equal(name(-3), "dead");
  assert.equal(name(10), "slope");
  assert.equal(name(-12), "slope");
  assert.equal(name(30), "flat");
  assert.equal(name(-40), "flat");
  assert.equal(name(50), "cliff");
  assert.equal(name(60), "lost");
  assert.equal(name(-75), "lost");
});

test("turning the rover moves its sensors sideways: the nose is 7.5 cm ahead of the wheels", () => {
  // Turned 10 degrees to the left over the middle of the tape, the nose is 13 mm left of it: on the slope.
  const spots = sensorSpots(at(0, 10));
  near((spots[0].x + spots[3].x) / 2, -0.075 * Math.sin((10 * Math.PI) / 180), 1e-9, "the middle of the outer pair");
  assert.equal(regionOf(world, at(0, 10)), "slope");
  assert.ok(signal(0, 10) < 0, "the tape is to the right of the nose: turn right");
  assert.ok(signal(0, -10) > 0);
});

test("the curve is the signal at every offset, end to end", () => {
  const points = curve(world, 0, [-0.08, 0.08], 161);
  assert.equal(points.length, 161);
  near(points[0].x, -0.08, 1e-12, "first");
  near(points[160].x, 0.08, 1e-12, "last");
  near(points[80].signal, 0, 1e-12, "middle");
  near(points[110].signal, 1, 1e-9, "30 mm right");
  near(points[50].signal, -1, 1e-9, "30 mm left");
});

test("wider tape widens the flat top and closes the dead zone", () => {
  const wide = tapeWorld(0.06);
  const s = (mm) => steering(readings(wide, at(mm)));
  // 6 cm tape reaches the outer sensors' spots even when centred: both read half dark, and cancel.
  near(readings(wide, at(0))[0], 0.5, 1e-9, "left sensor on the edge");
  near(s(0), 0, 1e-9, "centred");
  assert.ok(Math.abs(s(2)) > 0.1, "2 mm off centre already steers");
});
