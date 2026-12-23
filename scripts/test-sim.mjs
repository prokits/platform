/**
 * Tests for the simulation core added for chapters 2 to 8 and 11 (src/lib/sim: filters, actuators, sensors, grid,
 * localization, fsm, runner).
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-sim.mjs
 *
 * Runs the real TypeScript sources. Everything is seeded, so a failure is repeatable.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sim = await import("@/lib/sim");
const { angleDiff, dist, rad } = await import("@/lib/math/vec");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NEW_FILES = ["filters", "actuators", "sensors", "grid", "localization", "fsm", "runner"];

/* ------------------------------------------------ helpers ------------------------------------------------ */

function near(actual, expected, tolerance, message = "") {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected} ± ${tolerance}, got ${actual}`.trim());
}

const sum = (values) => Array.from(values).reduce((a, b) => a + b, 0);
const argmax = (values) => values.reduce((best, v, i) => (v > values[best] ? i : best), 0);

/** A room with a box, a post, a turned box and a stub wall: nothing in it is symmetric. */
const ROOM = {
  bounds: sim.room(3, 2),
  obstacles: [
    { kind: "rect", x: -0.6, y: 0.35, w: 0.5, h: 0.3 },
    { kind: "circle", x: 0.5, y: -0.3, r: 0.18 },
    { kind: "rect", x: 1.0, y: 0.55, w: 0.25, h: 0.5, angle: 0.4 },
    { kind: "wall", a: { x: -0.2, y: -1 }, b: { x: -0.2, y: -0.45 } },
  ],
  start: { x: -1.2, y: -0.6, theta: 0.3 },
};
/** A loop round ROOM through every part of it, planned leg by leg so that it stays clear of everything. */
const STOPS = [ROOM.start, { x: -1.1, y: 0.7 }, { x: 0.3, y: 0.65 }, { x: 0.1, y: 0.1 }, { x: 1.2, y: -0.1 }, { x: 1.2, y: -0.7 }, { x: 0.1, y: -0.75 }, { x: -0.6, y: -0.1 }, { x: -1.1, y: -0.1 }, ROOM.start];
const TOUR = STOPS.flatMap((stop, i) => (i === 0 ? [{ x: stop.x, y: stop.y }] : sim.planPath(ROOM, STOPS[i - 1], stop).slice(1)));

const OPEN = { bounds: sim.room(8, 8), obstacles: [], start: { x: 0, y: 0, theta: 0 } };

function randomGrid(rng, cols, rows, density) {
  const grid = sim.createGrid(cols, rows, 0.1);
  for (let i = 0; i < grid.blocked.length; i++) grid.blocked[i] = rng.next() < density ? 1 : 0;
  return grid;
}

function randomFreeCell(rng, grid) {
  for (;;) {
    const cell = { col: Math.floor(rng.next() * grid.cols), row: Math.floor(rng.next() * grid.rows) };
    if (!sim.isBlocked(grid, cell.col, cell.row)) return cell;
  }
}

/** A cell-by-cell path is legal: starts and ends in the right place, moves one cell at a time, never enters a blocked cell, never clips a corner. */
function assertLegalPath(grid, cells, start, goal, diagonal) {
  assert.deepEqual(cells[0], start);
  assert.deepEqual(cells[cells.length - 1], goal);
  for (let i = 0; i < cells.length; i++) {
    assert.ok(!sim.isBlocked(grid, cells[i].col, cells[i].row), "path enters a blocked cell");
    if (i === 0) continue;
    const dc = cells[i].col - cells[i - 1].col;
    const dr = cells[i].row - cells[i - 1].row;
    assert.ok(Math.abs(dc) <= 1 && Math.abs(dr) <= 1 && (dc !== 0 || dr !== 0), "path jumps");
    if (dc !== 0 && dr !== 0) {
      assert.ok(diagonal, "diagonal step on a 4-connected search");
      assert.ok(!sim.isBlocked(grid, cells[i - 1].col + dc, cells[i - 1].row), "path cuts a corner");
      assert.ok(!sim.isBlocked(grid, cells[i - 1].col, cells[i - 1].row + dr), "path cuts a corner");
    }
  }
}

/* ------------------------------------------------ hygiene ------------------------------------------------ */

test("new files use no wall-clock time, unseeded randomness or browser globals", () => {
  for (const name of NEW_FILES) {
    const source = readFileSync(path.join(root, "src/lib/sim", `${name}.ts`), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    for (const banned of ["Math.random", "Date.now", "performance.now", "from \"react\"", "requestAnimationFrame", "setTimeout", "setInterval"]) {
      assert.ok(!code.includes(banned), `${name}.ts uses ${banned}`);
    }
    // `window` and `document` as globals, not as a property such as `filter.window`.
    assert.equal(/(^|[^.\w])(window|document|navigator|localStorage)\s*[.[]/m.test(code), false, `${name}.ts touches a browser global`);
    assert.equal(/^\s*import\b(?![^;]*\bfrom\s+"(\.\/|@\/lib\/math\/vec")).*$/m.test(code), false, `${name}.ts imports something outside the sim core`);
  }
});

test("everything is exported from the index, and nothing old went missing", () => {
  for (const name of [
    "MovingAverage", "MovingMedian", "ExpSmoother", "Hysteresis", "RateLimiter", "ComplementaryFilter", "Delay", "histogram",
    "pwmSample", "pwmAverage", "motorTorque", "operatingPoint", "DEFAULT_GEARMOTOR", "Servo",
    "ultrasonic", "lidarScan", "lidarWorld", "lightAt", "lightSensors",
    "gridFromWorld", "inflate", "createSearch", "simplifyPath", "pathToWorld", "pathLength", "purePursuit",
    "odometryStep", "uniformBelief", "senseUpdate", "moveUpdate", "normalise", "entropy",
    "createParticles", "predict", "weigh", "resample", "estimate", "effectiveSampleSize", "fuseGaussians", "kalmanPredict", "kalmanUpdate",
    "createMachine", "simulate", "fleet", "randomRoom",
    "Rover", "Pid", "Motor", "DEFAULT_MOTOR", "raycast", "createRng", "inverseKinematics2",
  ]) {
    assert.ok(name in sim, `missing export ${name}`);
  }
});

/* ------------------------------------------------ filters ------------------------------------------------ */

test("filters: the median rejects an outlier that the mean does not", () => {
  const readings = [1.0, 1.01, 0.99, 1.0, 9.0];
  near(sim.median(readings), 1.0, 1e-12);
  near(sim.mean(readings), 2.6, 1e-12);
  assert.equal(sim.median([]), 0);
  near(sim.median([4, 1, 3, 2]), 2.5, 1e-12);
  near(sim.stdDev([2, 4, 4, 4, 5, 5, 7, 9]), 2, 1e-12);

  // The same thing as a stream: one wild reading in a steady signal.
  const average = new sim.MovingAverage(5);
  const middle = new sim.MovingMedian(5);
  let worstAverage = 0;
  let worstMedian = 0;
  for (let i = 0; i < 40; i++) {
    const x = i === 20 ? 9 : 1;
    worstAverage = Math.max(worstAverage, Math.abs(average.push(x) - 1));
    worstMedian = Math.max(worstMedian, Math.abs(middle.push(x) - 1));
  }
  near(worstAverage, 8 / 5, 1e-12);
  assert.equal(worstMedian, 0);
});

test("filters: stateful windows match the whole-list versions and a brute-force window", () => {
  const rng = sim.createRng(3);
  const values = Array.from({ length: 200 }, () => rng.gauss(1, 5));
  for (const window of [1, 2, 7, 30]) {
    const averaged = sim.movingAverage(values, window);
    const medians = sim.movingMedian(values, window);
    const a = new sim.MovingAverage(window);
    const m = new sim.MovingMedian(window);
    values.forEach((v, i) => {
      const slice = values.slice(Math.max(0, i - window + 1), i + 1);
      near(a.push(v), sim.mean(slice), 1e-12);
      near(m.push(v), sim.median(slice), 1e-12);
      near(averaged[i], a.value, 1e-12);
      near(medians[i], m.value, 1e-12);
      assert.equal(a.count, slice.length);
    });
  }
});

test("filters: resizing a window keeps the newest samples", () => {
  const a = new sim.MovingAverage(6);
  const m = new sim.MovingMedian(6);
  for (const v of [1, 2, 3, 4, 5, 6, 7, 8]) {
    a.push(v);
    m.push(v);
  }
  a.window = 3;
  m.window = 3;
  near(a.value, 7, 1e-12); // 6, 7, 8
  near(m.value, 7, 1e-12);
  a.window = 10;
  assert.equal(a.count, 3);
  near(a.push(11), (6 + 7 + 8 + 11) / 4, 1e-12);
  a.reset();
  assert.equal(a.value, 0);
  assert.equal(a.count, 0);
});

test("filters: a longer average is smoother and later", () => {
  const rng = sim.createRng(11);
  const lag = (window) => {
    const filter = new sim.MovingAverage(window);
    for (let i = 0; i < 400; i++) if (filter.push(i < 100 ? 0 : 1) >= 0.9) return i - 100;
    return Infinity;
  };
  const wobble = (window) => sim.stdDev(sim.movingAverage(Array.from({ length: 2000 }, () => rng.gauss(1)), window).slice(window));
  assert.ok(lag(40) > lag(10) && lag(10) > lag(2));
  assert.ok(wobble(40) < wobble(10) && wobble(10) < wobble(2));
});

test("filters: exponential smoothing follows its time constant", () => {
  const dt = 0.01;
  const tau = 0.5;
  const filter = new sim.ExpSmoother(sim.smoothingAlpha(tau, dt));
  assert.equal(filter.push(0), 0);
  let y = 0;
  for (let i = 0; i < Math.round(tau / dt); i++) y = filter.push(1);
  near(y, 1 - Math.exp(-1), 1e-9);
  assert.equal(sim.smoothingAlpha(0, dt), 1);
  assert.deepEqual(sim.exponentialSmoothing([2, 4, 4], 0.5), [2, 3, 3.5]);
  near(sim.expSmooth(10, 20, 0.25), 12.5, 1e-12);
});

test("filters: two thresholds calm a flickering switch", () => {
  const rng = sim.createRng(5);
  // A reading that drifts slowly across 0.5 with noise on top.
  const signal = Array.from({ length: 600 }, (_, i) => 0.5 + 0.3 * Math.sin(i / 60) + rng.gauss(0.04));
  const single = new sim.Hysteresis(0.5, 0.5);
  const banded = new sim.Hysteresis(0.4, 0.6);
  for (const x of signal) {
    single.update(x);
    banded.update(x);
  }
  assert.ok(single.flips > 3 * banded.flips, `single ${single.flips}, banded ${banded.flips}`);
  assert.ok(banded.flips >= 3 && banded.flips <= 4, `one flip per crossing, got ${banded.flips}`);

  const h = new sim.Hysteresis(0.3, 0.7);
  assert.equal(h.update(0.5), false);
  assert.equal(h.update(0.7), true);
  assert.equal(h.update(0.5), true);
  assert.equal(h.update(0.3), false);
  assert.equal(h.flips, 2);
  // Thresholds dragged past each other still behave.
  const swapped = new sim.Hysteresis(0.7, 0.3);
  assert.equal(swapped.update(0.5), false);
  assert.equal(swapped.update(0.8), true);
});

test("filters: the rate limiter never changes faster than its limit", () => {
  const limiter = new sim.RateLimiter(2, 0);
  const dt = 0.05;
  let previous = 0;
  for (let i = 0; i < 100; i++) {
    const y = limiter.step(i < 50 ? 10 : -10, dt);
    assert.ok(Math.abs(y - previous) <= 2 * dt + 1e-12);
    previous = y;
  }
  near(sim.rateLimit(0, 1, 100, 0.1), 1, 1e-12);
  near(sim.rateLimit(0, 1, 2, 0.1), 0.2, 1e-12);
  near(sim.rateLimit(0, -1, 2, 0.1), -0.2, 1e-12);
});

test("filters: the complementary filter beats both of its sources", () => {
  const rng = sim.createRng(9);
  const dt = 0.01;
  const filter = new sim.ComplementaryFilter(0.5);
  let gyroOnly = 0;
  let errFilter = 0;
  let errGyro = 0;
  let errAccel = 0;
  const steps = 3000;
  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    const truth = 0.5 * Math.sin(t);
    const rate = 0.5 * Math.cos(t) + 0.08; // a gyro that reads 0.08 rad/s when still
    const accel = truth + rng.gauss(0.08); // an accelerometer that jitters
    gyroOnly = i === 0 ? truth : gyroOnly + rate * dt;
    const blended = filter.update(rate, accel, dt);
    if (i > 300) {
      errFilter += (blended - truth) ** 2;
      errGyro += (gyroOnly - truth) ** 2;
      errAccel += (accel - truth) ** 2;
    }
  }
  assert.ok(errFilter < errAccel / 3, `filter ${errFilter}, accelerometer ${errAccel}`);
  assert.ok(errFilter < errGyro / 100, `filter ${errFilter}, gyro ${errGyro}`);

  // The extremes of the slider: all accelerometer, all gyro.
  const accelOnly = new sim.ComplementaryFilter(0, 0);
  near(accelOnly.update(5, 0.3, dt), 0.3, 1e-12);
  const gyro = new sim.ComplementaryFilter(Infinity, 0);
  near(gyro.update(2, 99, 0.1), 0.2, 1e-12);
  // The correction takes the short way round the circle.
  near(sim.complementary(3.1, 0, -3.1, 0.5, 0.01), 3.1 + 0.5 * (2 * Math.PI - 6.2), 1e-9);
});

test("filters: the delay line delays by the right time", () => {
  const dt = 0.01;
  const delay = new sim.Delay(0.25);
  for (let k = 1; k <= 200; k++) {
    const t = k * dt;
    const out = delay.step(t, dt);
    if (k >= 26) near(out, t - 0.25, 1e-9, `at t=${t}`);
    else near(out, dt, 1e-12, "before the delay has passed it holds the first value");
  }

  // A step in the input comes out a quarter of a second later, whatever the frame times are.
  const rng = sim.createRng(2);
  const jittery = new sim.Delay(0.25, 0);
  let t = 0;
  let seen = null;
  while (t < 2) {
    const step = rng.range(0.005, 0.03);
    t += step;
    const out = jittery.step(t >= 1 ? 1 : 0, step);
    if (seen === null && out >= 0.5) seen = t;
  }
  near(seen, 1.25, 0.03);

  // A delay that is not a whole number of steps is interpolated, and zero delay passes straight through.
  const fine = new sim.Delay(0.033);
  let last = 0;
  for (let k = 1; k <= 50; k++) last = fine.step(k * dt, dt);
  near(last, 0.5 - 0.033, 1e-9);
  const none = new sim.Delay(0);
  assert.equal(none.step(7, dt), 7);

  // An explicit starting value is what comes out first; reset starts again.
  const seeded = new sim.Delay(0.1, -3);
  assert.equal(seeded.step(5, 0.01), -3);
  seeded.reset();
  assert.equal(seeded.step(8, 0.01), -3);
});

test("filters: a delay makes a controller that was fine unstable", () => {
  // A proportional controller steering a simple motor toward 1. `seconds` of sensor delay are added.
  const overshoot = (seconds) => {
    const delay = new sim.Delay(seconds, 0);
    const motor = new sim.Motor({ gain: 1, tau: 0.05 });
    let peak = 0;
    for (let i = 0; i < 1500; i++) {
      const seenPosition = delay.step(motor.position, 0.005);
      motor.step(6 * (1 - seenPosition), 0.005);
      peak = Math.max(peak, Math.abs(motor.position - 1));
    }
    return { peak, final: Math.abs(motor.position - 1) };
  };
  assert.ok(overshoot(0).final < 0.01);
  assert.ok(overshoot(0.05).final < 0.01);
  assert.ok(overshoot(0.4).final > 0.5, "with enough delay it never settles");
});

test("filters: histogram counts every value once and puts it in the right bin", () => {
  const h = sim.histogram([0, 0.1, 0.25, 0.5, 0.99, 1, -1, 2, NaN], 0, 1, 4);
  assert.deepEqual(h.counts, [2, 1, 1, 2]);
  assert.equal(h.below, 1);
  assert.equal(h.above, 1);
  assert.equal(h.total, 8);
  assert.equal(h.peak, 2);
  near(h.binWidth, 0.25, 1e-12);
  assert.deepEqual(h.edges, [0, 0.25, 0.5, 0.75, 1]);

  const rng = sim.createRng(1);
  const readings = Array.from({ length: 5000 }, () => rng.gauss(0.02, 1.5));
  const bell = sim.histogram(readings, 1.4, 1.6, 20);
  assert.equal(sum(bell.counts) + bell.below + bell.above, 5000);
  assert.ok(Math.abs(argmax(bell.counts) - 9.5) <= 1, "the pile is centred on the true distance");
  assert.equal(sim.histogram([1, 1, 1], 1, 1, 3).counts[0], 3, "a zero-width range does not divide by zero");
});

/* ------------------------------------------------ actuators ------------------------------------------------ */

test("actuators: PWM is on for the duty fraction of each period", () => {
  let on = 0;
  const samples = 10000;
  for (let i = 0; i < samples; i++) on += sim.pwmSample(0.3, 50, (i + 0.5) / samples);
  near(on / samples, 0.3, 1e-3);
  assert.equal(sim.pwmSample(0.3, 50, 0.001), 1);
  assert.equal(sim.pwmSample(0.3, 50, 0.007), 0);
  assert.equal(sim.pwmSample(0, 50, 0.001), 0);
  assert.equal(sim.pwmSample(1, 50, 0.019999), 1);

  near(sim.pwmAverage(0.3, 50, 0, 1), 0.3, 1e-12);
  near(sim.pwmAverage(0.3, 50, 0.123, 0.123 + 4 / 50), 0.3, 1e-9, "any whole number of periods averages to the duty");
  near(sim.pwmAverage(0.5, 100, 0, 0.005), 1, 1e-12, "inside the on-part");
  near(sim.pwmAverage(0.5, 100, 0.005, 0.01), 0, 1e-12, "inside the off-part");
  // Against brute force, on a window that starts and ends mid-pulse.
  let area = 0;
  const n = 200000;
  for (let i = 0; i < n; i++) area += sim.pwmSample(0.37, 80, 0.0031 + ((i + 0.5) / n) * 0.0456);
  near(sim.pwmAverage(0.37, 80, 0.0031, 0.0031 + 0.0456), area / n, 1e-4);
});

test("actuators: faster pulses blur into a steady level", () => {
  // Brute force: a first-order lag fed with the pulses.
  const tau = 0.05;
  const settle = (frequency) => {
    let y = 0.4;
    let low = Infinity;
    let high = -Infinity;
    const dt = 1 / (frequency * 2000);
    const total = Math.ceil((10 * tau + 3 / frequency) / dt);
    for (let i = 0; i < total; i++) {
      y += (sim.pwmSample(0.4, frequency, i * dt) - y) * (dt / tau);
      if (i * dt > 10 * tau) {
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    return { low, high };
  };
  for (const frequency of [5, 20, 200]) {
    const ripple = sim.pwmRipple(0.4, frequency, tau);
    const brute = settle(frequency);
    near(ripple.min, brute.low, 5e-3, `min at ${frequency} Hz`);
    near(ripple.max, brute.high, 5e-3, `max at ${frequency} Hz`);
    assert.equal(ripple.mean, 0.4);
  }
  const slow = sim.pwmRipple(0.4, 5, tau);
  const fast = sim.pwmRipple(0.4, 500, tau);
  assert.ok(slow.max - slow.min > 0.5);
  assert.ok(fast.max - fast.min < 0.02);
  assert.deepEqual(sim.pwmRipple(1, 50, tau), { min: 1, max: 1, mean: 1 });
});

test("actuators: the default gearmotor matches the figures in its comment", () => {
  const m = sim.DEFAULT_GEARMOTOR;
  near(sim.stallTorque(m), 0.078, 0.002, "stall torque, N·m");
  near((sim.noLoadSpeed(m) * 60) / (2 * Math.PI), 200, 3, "no-load speed, rpm");
  near(sim.motorCurrent(m, 6, 0), 1.5, 1e-12);
  near(sim.motorCurrent(m, 6, sim.noLoadSpeed(m)), 0, 1e-9);
  // Half the voltage: half the stall torque, half the top speed.
  near(sim.stallTorque(m, 3), sim.stallTorque(m) / 2, 1e-12);
  near(sim.noLoadSpeed(m, 3), sim.noLoadSpeed(m) / 2, 1e-12);
});

test("actuators: operating points sit on the torque-speed line", () => {
  const m = sim.DEFAULT_GEARMOTOR;
  for (const voltage of [6, 4.5, 3, -6]) {
    const stall = sim.stallTorque(m, Math.abs(voltage));
    let previous = Infinity;
    for (let k = 0; k <= 14; k++) {
      const load = (k / 10) * stall;
      const op = sim.operatingPoint(m, voltage, load);
      near(sim.motorTorque(m, voltage, op.speed), op.torque, 1e-12, "on the line");
      if (load < stall) {
        assert.equal(op.stalled, false);
        near(Math.abs(op.torque), load, 1e-12, "motor torque balances the load");
        assert.ok(Math.abs(op.speed) < previous, "more load, less speed");
        assert.equal(Math.sign(op.speed), Math.sign(voltage));
        previous = Math.abs(op.speed);
      } else {
        assert.equal(op.stalled, true);
        assert.equal(op.speed, 0);
        near(Math.abs(op.torque), stall, 1e-12);
      }
      near(op.power, op.torque * op.speed, 1e-12);
    }
  }
  const free = sim.operatingPoint(m, 6, 0);
  near(free.speed, sim.noLoadSpeed(m), 1e-12);
  near(free.torque, 0, 1e-12);
});

test("actuators: gears trade speed for torque and never add power", () => {
  const low = { ...sim.DEFAULT_GEARMOTOR, gearRatio: 20 };
  const high = { ...sim.DEFAULT_GEARMOTOR, gearRatio: 100 };
  near(sim.stallTorque(high) / sim.stallTorque(low), 5, 1e-9);
  near(sim.noLoadSpeed(low) / sim.noLoadSpeed(high), 5, 1e-9);
  const peak = (m) => sim.motorPower(m, 6, sim.noLoadSpeed(m) / 2);
  near(peak(low), peak(high), 1e-12, "peak power is the same for any ratio");
  const bare = { ...sim.DEFAULT_GEARMOTOR, gearRatio: 1, gearEfficiency: 1 };
  assert.ok(peak(low) < peak(bare), "and less than the bare motor's, by the gearbox losses");
  near(peak(low) / peak(bare), sim.DEFAULT_GEARMOTOR.gearEfficiency, 1e-9);
  // Power is zero at both ends and largest halfway.
  near(sim.motorPower(low, 6, 0), 0, 1e-12);
  near(sim.motorPower(low, 6, sim.noLoadSpeed(low)), 0, 1e-9);
  assert.ok(peak(low) > sim.motorPower(low, 6, sim.noLoadSpeed(low) * 0.3));
  assert.ok(peak(low) > sim.motorPower(low, 6, sim.noLoadSpeed(low) * 0.7));
});

test("actuators: a servo goes to its target, no faster than its speed limit", () => {
  const servo = new sim.Servo();
  servo.setTarget(rad(60));
  let fastest = 0;
  let arrived = null;
  for (let i = 0; i < 600; i++) {
    servo.step(0.001);
    fastest = Math.max(fastest, Math.abs(servo.velocity));
    if (arrived === null && Math.abs(servo.angle - rad(60)) < rad(1)) arrived = servo.time;
  }
  assert.ok(fastest <= servo.params.maxSpeed + 1e-9, `peaked at ${fastest}`);
  assert.ok(fastest > 0.9 * servo.params.maxSpeed, "it does get up to speed");
  assert.ok(arrived > 0.1 && arrived < 0.25, `60° took ${arrived} s; the quoted 0.1 s is the limit`);
  near(servo.angle, rad(60), 1e-3);
  near(servo.torque, 0, 1e-3, "holding with no load takes no torque");
  // The same answer with a coarse step.
  const coarse = new sim.Servo();
  coarse.setTarget(rad(60));
  for (let i = 0; i < 36; i++) coarse.step(1 / 60);
  near(coarse.angle, servo.angle, 1e-3);
  // Targets outside the travel are held at the end stop.
  coarse.setTarget(10);
  near(coarse.target, Math.PI / 2, 1e-12);
});

test("actuators: a servo pushes back when pushed, up to its torque limit", () => {
  const servo = new sim.Servo();
  const { stallTorque, gain } = servo.params;
  // A push of half the stall torque bends it a little, and it answers with an equal and opposite torque.
  for (let i = 0; i < 1000; i++) servo.step(0.001, 0.5 * stallTorque);
  near(servo.torque, -0.5 * stallTorque, 1e-4);
  near(servo.angle, 0.5 / gain, 1e-3, "deflection grows with the push");
  near(servo.velocity, 0, 1e-3);
  // Let go and it returns.
  for (let i = 0; i < 1000; i++) servo.step(0.001, 0);
  near(servo.angle, 0, 1e-3);
  // Push harder than it can resist and it is driven to the end stop.
  for (let i = 0; i < 3000; i++) servo.step(0.001, 1.5 * stallTorque);
  near(servo.angle, servo.params.maxAngle, 1e-9);
  near(servo.drive, -1, 1e-12, "it is trying as hard as it can");
  near(servo.torque, -stallTorque, 1e-9);
});

/* ------------------------------------------------ sensors ------------------------------------------------ */

test("sensors: the fast ray caster agrees exactly with raycast", () => {
  const cw = sim.compileWorld(ROOM);
  const rw = sim.packWorld(cw);
  const rng = sim.createRng(4);
  for (let i = 0; i < 2000; i++) {
    const origin = { x: rng.range(-1.6, 1.6), y: rng.range(-1.1, 1.1) };
    const angle = rng.range(-7, 7);
    const expected = sim.raycast(cw, origin, angle, 3);
    assert.equal(sim.rayRange(rw, origin.x, origin.y, angle, 3), expected);
    const hit = sim.castRay(cw, origin, angle, 3);
    assert.equal(hit.distance, expected);
    assert.equal(hit.hit, expected < 3);
    near(sim.clearanceAt(rw, origin.x, origin.y), sim.clearance(cw, origin), 1e-12);
    if (hit.hit) {
      near(Math.hypot(hit.normal.x, hit.normal.y), 1, 1e-9);
      assert.ok(hit.normal.x * Math.cos(angle) + hit.normal.y * Math.sin(angle) <= 1e-9, "the normal faces the ray");
      assert.ok(hit.incidence >= 0 && hit.incidence <= Math.PI / 2 + 1e-9);
    }
  }
});

test("sensors: packWorld sees an obstacle that has moved", () => {
  const world = { bounds: sim.room(4, 4), obstacles: [{ kind: "wall", a: { x: 1, y: -1 }, b: { x: 1, y: 1 } }], start: sim.pose() };
  const cw = sim.compileWorld(world);
  near(sim.rayRange(sim.packWorld(cw), 0, 0, 0, 5), 1, 1e-12);
  world.obstacles[0].a.x = 1.5;
  world.obstacles[0].b.x = 1.5;
  near(sim.rayRange(sim.packWorld(cw), 0, 0, 0, 5), 1.5, 1e-12);
});

test("sensors: insideSolid knows boxes, posts and the outside", () => {
  const rw = sim.packWorld(sim.compileWorld(ROOM));
  assert.equal(sim.insideSolid(rw, -0.6, 0.35), true); // middle of the box
  assert.equal(sim.insideSolid(rw, 0.5, -0.3), true); // middle of the post
  assert.equal(sim.insideSolid(rw, 1.0, 0.55), true); // middle of the turned box
  assert.equal(sim.insideSolid(rw, 1.2, 0.81), false, "a corner of its bounding box that the turned box does not cover");
  assert.equal(sim.insideSolid(rw, 1.11, 0.35), true, "and a point that only the turned box covers");
  assert.equal(sim.insideSolid(rw, 0, 0), false);
  assert.equal(sim.insideSolid(rw, 1.6, 0), true); // beyond the wall
  const open = sim.packWorld(sim.compileWorld({ ...ROOM, walled: false }));
  assert.equal(sim.insideSolid(open, 1.6, 0), false);
});

test("sensors: an ultrasonic echo is lost when the wall is turned too far", () => {
  const wallAt = (tilt) => {
    // A long wall through (1, 0), square-on to the sensor when tilt is 0.
    const along = { x: -Math.sin(tilt), y: Math.cos(tilt) };
    return sim.compileWorld({
      bounds: sim.room(20, 20),
      walled: false,
      obstacles: [{ kind: "wall", a: { x: 1 - 3 * along.x, y: -3 * along.y }, b: { x: 1 + 3 * along.x, y: 3 * along.y } }],
      start: sim.pose(),
    });
  };
  const sensor = sim.pose(0, 0, 0);
  const limit = sim.DEFAULT_ULTRASONIC.halfAngle + sim.DEFAULT_ULTRASONIC.maxIncidence;
  near(limit, rad(20), 1e-9);
  let lostAt = null;
  for (let degrees = 0; degrees <= 80; degrees += 1) {
    const reading = sim.ultrasonic(wallAt(rad(degrees)), sensor);
    if (rad(degrees) <= limit - rad(1)) {
      assert.equal(reading.echo, true, `echo expected at ${degrees}°`);
      // It reports the nearest part of the wall that faces it: close to the perpendicular distance.
      near(reading.distance, Math.cos(rad(degrees)), 0.01, `distance at ${degrees}°`);
      near(dist(reading.point, sensor), reading.distance, 1e-9);
    }
    if (!reading.echo && lostAt === null) lostAt = degrees;
    if (lostAt !== null) {
      assert.equal(reading.echo, false, `no echo expected at ${degrees}° once it was lost at ${lostAt}°`);
      assert.equal(reading.distance, sim.DEFAULT_ULTRASONIC.maxRange);
      assert.equal(reading.point, null);
      assert.ok(reading.rays.some((r) => r.hit), "the sound does reach the wall; it just does not come back");
    }
  }
  assert.ok(lostAt >= 20 && lostAt <= 22, `echo lost at ${lostAt}°`);

  // The straight-ahead ray bounces off at twice the tilt.
  const tilted = sim.ultrasonic(wallAt(rad(30)), sensor, { rays: 1 });
  near(Math.abs(angleDiff(tilted.rays[0].bounce, Math.PI)), rad(60), 1e-9);
  // A wider tolerance (a rough wall) brings the echo back.
  assert.equal(sim.ultrasonic(wallAt(rad(30)), sensor, { maxIncidence: rad(20) }).echo, true);
});

test("sensors: an ultrasonic sensor sees a round post anywhere in its cone, and nothing outside it", () => {
  const post = (bearing) =>
    sim.compileWorld({
      bounds: sim.room(20, 20),
      walled: false,
      obstacles: [{ kind: "circle", x: 1.5 * Math.cos(bearing), y: 1.5 * Math.sin(bearing), r: 0.1 }],
      start: sim.pose(),
    });
  for (const degrees of [0, 5, -10, 12]) {
    const reading = sim.ultrasonic(post(rad(degrees)), sim.pose(0, 0, 0));
    assert.equal(reading.echo, true, `post at ${degrees}°`);
    near(reading.distance, 1.4, 0.01);
  }
  assert.equal(sim.ultrasonic(post(rad(30)), sim.pose(0, 0, 0)).echo, false);
  assert.equal(sim.ultrasonic(post(0), sim.pose(0, 0, 0), { maxRange: 1 }).echo, false, "too far away");

  // A thin post far away is narrower than the gap between two rays. It must still answer at every bearing inside the
  // cone, not only where a ray happens to line up with it, and the cone must keep its shape while it does.
  const thin = (bearing) =>
    sim.compileWorld({
      bounds: sim.room(20, 20),
      walled: false,
      obstacles: [{ kind: "circle", x: 3 * Math.cos(bearing), y: 3 * Math.sin(bearing), r: 0.03 }],
      start: sim.pose(),
    });
  const facing = 0.4;
  for (let degrees = -14.9; degrees <= 14.9; degrees += 0.13) {
    const reading = sim.ultrasonic(thin(facing + rad(degrees)), sim.pose(0, 0, facing));
    assert.equal(reading.echo, true, `thin post at ${degrees.toFixed(2)}°`);
    near(reading.distance, 2.97, 1e-9, `thin post at ${degrees.toFixed(2)}°`);
    assert.equal(reading.rays.length, sim.DEFAULT_ULTRASONIC.rays);
    for (let i = 1; i < reading.rays.length; i++) {
      const gap = angleDiff(reading.rays[i].angle, reading.rays[i - 1].angle);
      assert.ok(gap > rad(0.49) && gap < rad(1.51), `rays stay in order and evenly spread, gap ${gap}`);
    }
    near(angleDiff(reading.rays[0].angle, facing), -sim.DEFAULT_ULTRASONIC.halfAngle, rad(0.5) + 1e-9);
  }
  for (let degrees = 15.2; degrees <= 60; degrees += 0.7) {
    assert.equal(sim.ultrasonic(thin(facing + rad(degrees)), sim.pose(0, 0, facing)).echo, false, `outside the cone at ${degrees.toFixed(1)}°`);
    assert.equal(sim.ultrasonic(thin(facing - rad(degrees)), sim.pose(0, 0, facing)).echo, false, `outside the cone at -${degrees.toFixed(1)}°`);
  }
  // Two posts on one bearing: the nearer one is the echo, and a wall in front hides both.
  const two = sim.compileWorld({
    bounds: sim.room(20, 20),
    walled: false,
    obstacles: [{ kind: "circle", x: 3, y: 0.004, r: 0.03 }, { kind: "circle", x: 2, y: 0.003, r: 0.03 }],
    start: sim.pose(),
  });
  near(sim.ultrasonic(two, sim.pose(0, 0, 0)).distance, 1.97, 1e-4);
  const hidden = sim.compileWorld({
    bounds: sim.room(20, 20),
    walled: false,
    obstacles: [{ kind: "circle", x: 3, y: 0.004, r: 0.03 }, { kind: "wall", a: { x: 1, y: -2 }, b: { x: 1, y: 2 } }],
    start: sim.pose(),
  });
  near(sim.ultrasonic(hidden, sim.pose(0, 0, 0)).distance, 1, 1e-4);
  // Close things read as the minimum range, and noise needs a seeded source.
  const close = sim.compileWorld({ bounds: sim.room(20, 20), walled: false, obstacles: [{ kind: "circle", x: 0.11, y: 0, r: 0.1 }], start: sim.pose() });
  near(sim.ultrasonic(close, sim.pose(0, 0, 0)).distance, 0.02, 1e-12);
  const a = sim.ultrasonic(post(0), sim.pose(0, 0, 0), { noise: 0.01 }, sim.createRng(3)).distance;
  const b = sim.ultrasonic(post(0), sim.pose(0, 0, 0), { noise: 0.01 }, sim.createRng(3)).distance;
  assert.equal(a, b);
  assert.notEqual(a, sim.ultrasonic(post(0), sim.pose(0, 0, 0), { noise: 0.01 }).distance);
});

test("sensors: a lidar scan lands on the walls, matches Rover.scan, and misses glass", () => {
  const world = {
    ...ROOM,
    obstacles: [...ROOM.obstacles, { kind: "wall", a: { x: 0.9, y: -1 }, b: { x: 0.9, y: -0.2 }, glass: true }],
  };
  const solid = sim.compileWorld(world);
  const seen = sim.lidarWorld(world);
  const pose = { x: 0.1, y: -0.7, theta: 0.2 };

  const scan = sim.lidarScan(solid, pose, { count: 72, maxRange: 5 });
  assert.equal(scan.ranges.length, 72);
  scan.points.forEach((p, i) => {
    assert.equal(scan.hits[i], true, "in a closed room every beam hits something");
    near(sim.clearance(solid, p), 0, 1e-9, "hit points lie on a surface");
    near(dist(p, pose), scan.ranges[i], 1e-9);
  });
  // The same convention as the rover's own scan, which does not see glass either.
  const rover = new sim.Rover(world);
  rover.pose = { ...pose };
  assert.deepEqual(sim.lidarScan(seen, pose, { count: 72, maxRange: 5 }).ranges, rover.scan(72, 5));
  const plain = new sim.Rover({ ...world, obstacles: world.obstacles.map((o) => ({ ...o, glass: false })) });
  plain.pose = { ...pose };
  assert.deepEqual(scan.ranges, plain.scan(72, 5), "with the pane made of something else, the rover's scan sees it");
  assert.deepEqual(scan.angles, sim.beamAngles(72));
  assert.deepEqual(sim.scanPoints(pose, scan.angles, scan.ranges), scan.points);

  // Glass: the lidar's view equals a world with the pane taken out, and differs from the solid one.
  const without = sim.lidarScan(sim.compileWorld(ROOM), pose, { count: 72, maxRange: 5 });
  const through = sim.lidarScan(seen, pose, { count: 72, maxRange: 5 });
  assert.deepEqual(through.ranges, without.ranges);
  const fooled = scan.ranges.filter((r, i) => through.ranges[i] > r + 0.05).length;
  assert.ok(fooled >= 5, `${fooled} beams pass through the glass`);
  // But the pane is still solid: the rover cannot drive through it.
  assert.equal(sim.discCollides(solid, { x: 0.9, y: -0.6 }, 0.09), true);
  // Choosing obstacles by index or by test gives the same view.
  assert.deepEqual(sim.lidarScan(sim.lidarWorld(world, [4]), pose, { count: 72, maxRange: 5 }).ranges, through.ranges);
  assert.deepEqual(sim.lidarScan(sim.lidarWorld(world, (o) => o.kind === "wall" && o.glass === true), pose, { count: 72, maxRange: 5 }).ranges, through.ranges);
});

test("sensors: a narrow scan, misses and seeded noise", () => {
  const cw = sim.compileWorld(ROOM);
  const pose = { x: 0, y: 0, theta: 0 };
  const narrow = sim.lidarScan(cw, pose, { count: 5, fov: rad(90), maxRange: 0.2 });
  near(narrow.angles[0], -rad(45), 1e-12);
  near(narrow.angles[4], rad(45), 1e-12);
  assert.ok(narrow.hits.every((h) => !h) && narrow.ranges.every((r) => r === 0.2));
  assert.equal(sim.scanPoints(pose, narrow.angles, narrow.ranges, 0.2).length, 0, "beams that hit nothing are left out");
  const noisy = (seed) => sim.lidarScan(cw, pose, { count: 36, noise: 0.02, rng: sim.createRng(seed) }).ranges;
  assert.deepEqual(noisy(1), noisy(1));
  assert.notDeepEqual(noisy(1), noisy(2));
  assert.deepEqual(sim.lidarScan(cw, pose, { count: 36, noise: 0.02 }).ranges, sim.lidarScan(cw, pose, { count: 36 }).ranges, "no rng, no noise");
});

test("sensors: light falls off with the square of distance and saturates", () => {
  const lamp = [{ x: 0, y: 0, intensity: 0.5 }];
  near(sim.lightAt(lamp, { x: 1, y: 0 }), 0.5, 1e-12);
  near(sim.lightAt(lamp, { x: 2, y: 0 }), 0.125, 1e-12);
  near(sim.lightAt(lamp, { x: 0, y: 4 }), 0.5 / 16, 1e-12);
  assert.equal(sim.lightAt(lamp, { x: 0.1, y: 0 }), 1, "capped close to the lamp");
  assert.equal(sim.lightAt(lamp, { x: 0, y: 0 }), 1);
  near(sim.lightAt(lamp, { x: 0.1, y: 0 }, 100), 50, 1e-9);
  near(sim.lightAt([...lamp, { x: 2, y: 0, intensity: 0.5 }], { x: 1, y: 0 }), 1, 1e-12, "lights add");
  assert.equal(sim.lightAt([], { x: 1, y: 0 }), 0);

  // Two eyes: the one nearer and turned toward the lamp reads more.
  const [left, right] = sim.lightSensors(sim.pose(0, 0, 0), [{ x: 1, y: 1, intensity: 0.5 }]);
  assert.ok(left > right && right > 0);
  const [l2, r2] = sim.lightSensors(sim.pose(0, 0, 0), [{ x: 1, y: -1, intensity: 0.5 }]);
  near(l2, right, 1e-12);
  near(r2, left, 1e-12);
  assert.deepEqual(sim.lightSensors(sim.pose(0, 0, 0), [{ x: -2, y: 0, intensity: 0.5 }]), [0, 0], "blind to light from behind");
  // Without a facing direction a sensor reads the plain brightness at its position.
  const plain = sim.lightSensors(sim.pose(1, 1, Math.PI / 2), lamp, [{ x: 0.5, y: 0 }]);
  near(plain[0], sim.lightAt(lamp, { x: 1, y: 1.5 }), 1e-12);
});

test("sensors: crossed wires chase the light and straight wires flee it", () => {
  const lights = [{ x: 1.5, y: 1, intensity: 0.6 }];
  const world = { bounds: sim.room(12, 12), obstacles: [], start: { x: -1, y: 0, theta: 0 } };
  const vehicle = (crossed) => (robot) => {
    const [left, right] = sim.lightSensors(robot.pose, lights);
    // Each sensor drives one motor: its own side, or the opposite side.
    if (crossed) robot.setWheels(0.15 + 2 * right, 0.15 + 2 * left);
    else robot.setWheels(0.15 + 2 * left, 0.15 + 2 * right);
  };
  const closest = (crossed) => {
    const run = sim.simulate(world, vehicle(crossed), { duration: 12, sampleEvery: 6 });
    return Math.min(...run.frames.map((f) => dist(f.pose, lights[0])));
  };
  assert.ok(closest(true) < 0.2, `crossed gets to the lamp (${closest(true)})`);
  assert.ok(closest(false) > 1, `straight keeps away (${closest(false)})`);
});

/* ------------------------------------------------ grid ------------------------------------------------ */

test("grid: cells and world points convert both ways", () => {
  const grid = sim.createGrid(8, 5, 0.25, { x: -1, y: -0.5 });
  assert.deepEqual(sim.cellOf(grid, { x: -1, y: -0.5 }), { col: 0, row: 0 });
  assert.deepEqual(sim.cellOf(grid, { x: 0.99, y: 0.74 }), { col: 7, row: 4 });
  assert.deepEqual(sim.centreOf(grid, 0, 0), { x: -0.875, y: -0.375 });
  for (let row = 0; row < 5; row++) for (let col = 0; col < 8; col++) assert.deepEqual(sim.cellOf(grid, sim.centreOf(grid, col, row)), { col, row });
  assert.equal(sim.inBounds(grid, 7, 4), true);
  assert.equal(sim.inBounds(grid, 8, 4), false);
  assert.equal(sim.inBounds(grid, -1, 0), false);
  assert.equal(sim.isBlocked(grid, 8, 0), true, "off the grid counts as blocked");
  sim.setBlocked(grid, 3, 2);
  assert.equal(sim.isBlocked(grid, 3, 2), true);
  assert.equal(grid.blocked[sim.cellIndex(grid, 3, 2)], 1);
  sim.setBlocked(grid, 3, 2, false);
  assert.equal(sim.isBlocked(grid, 3, 2), false);
  sim.setBlocked(grid, 99, 99); // ignored
  assert.equal(grid.cost, undefined);
  sim.setCost(grid, 1, 1, 5);
  assert.equal(grid.cost[sim.cellIndex(grid, 1, 1)], 5);
  assert.equal(grid.cost[0], 1);
});

test("grid: rasterising a world covers every obstacle and little else", () => {
  const cw = sim.compileWorld(ROOM);
  const rw = sim.packWorld(cw);
  const rng = sim.createRng(8);
  for (const cell of [0.05, 0.1, 0.13]) {
    const grid = sim.gridFromWorld(ROOM, cell);
    assert.ok(grid.cols * cell >= 3 - 1e-9 && grid.rows * cell >= 2 - 1e-9);
    assert.deepEqual(grid.origin, { x: -1.5, y: -1 });
    // Cautious: any point inside an obstacle, or on the stub wall, is in a blocked cell.
    for (let i = 0; i < 4000; i++) {
      const p = { x: rng.range(-1.5, 1.5), y: rng.range(-1, 1) };
      const c = sim.cellOf(grid, p);
      if (sim.insideSolid(rw, p.x, p.y)) assert.ok(sim.isBlocked(grid, c.col, c.row), `solid point ${p.x}, ${p.y} in a free cell`);
    }
    for (let y = -1; y <= -0.45; y += 0.01) {
      const c = sim.cellOf(grid, { x: -0.2, y });
      assert.ok(sim.isBlocked(grid, c.col, c.row), "the wall is blocked along its whole length");
    }
    // Not wasteful: a blocked cell always has something solid in it or touching it.
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        if (!grid.blocked[sim.cellIndex(grid, col, row)]) continue;
        const centre = sim.centreOf(grid, col, row);
        const outside = centre.x + cell / 2 > 1.5 + 1e-9 || centre.y + cell / 2 > 1 + 1e-9;
        const reach = (cell * Math.SQRT2) / 2 + 1e-6;
        assert.ok(outside || sim.insideSolid(rw, centre.x, centre.y) || sim.clearanceAt(rw, centre.x, centre.y) <= reach, `cell ${col},${row} blocked for nothing`);
      }
    }
  }
  // A room that is a whole number of cells across has no blocked cells along its edges.
  const empty = sim.gridFromWorld({ bounds: sim.room(1.1, 0.7), obstacles: [], start: sim.pose() }, 0.1);
  assert.equal(empty.cols, 11);
  assert.equal(empty.rows, 7);
  assert.equal(sum(empty.blocked), 0);
});

test("grid: BFS, Dijkstra and A* agree on the shortest path, and A* checks no more cells", () => {
  const rng = sim.createRng(21);
  let withPath = 0;
  let saved = 0;
  for (let trial = 0; trial < 300; trial++) {
    const grid = randomGrid(rng, 8 + Math.floor(rng.next() * 25), 8 + Math.floor(rng.next() * 25), rng.range(0.1, 0.4));
    const start = randomFreeCell(rng, grid);
    const goal = randomFreeCell(rng, grid);
    const bfs = sim.createSearch(grid, start, goal, { algorithm: "bfs" }).run();
    const dijkstra = sim.createSearch(grid, start, goal, { algorithm: "dijkstra" }).run();
    const astar = sim.createSearch(grid, start, goal, { algorithm: "astar" }).run();
    const greedy = sim.createSearch(grid, start, goal, { algorithm: "greedy" }).run();
    assert.equal(bfs.found, dijkstra.found);
    assert.equal(bfs.found, astar.found);
    assert.equal(bfs.found, greedy.found);
    assert.ok(astar.expanded <= dijkstra.expanded, `A* expanded ${astar.expanded}, Dijkstra ${dijkstra.expanded}`);
    if (!bfs.found) {
      assert.equal(bfs.path(), null);
      assert.equal(astar.path(), null);
      assert.equal(astar.expanded, dijkstra.expanded, "with no path, both search everything they can reach");
      continue;
    }
    withPath += 1;
    saved += dijkstra.expanded - astar.expanded;
    for (const search of [bfs, dijkstra, astar, greedy]) assertLegalPath(grid, search.path(), start, goal, false);
    assert.equal(astar.path().length, bfs.path().length);
    assert.equal(dijkstra.path().length, bfs.path().length);
    assert.ok(greedy.path().length >= bfs.path().length);
    near(astar.gScore[sim.cellIndex(grid, goal.col, goal.row)], bfs.path().length - 1, 1e-9);
  }
  assert.ok(withPath > 100, `only ${withPath} trials had a path`);
  assert.ok(saved > 0, "over many grids A* saves work");
});

test("grid: diagonal searches are optimal and never cut a corner", () => {
  const rng = sim.createRng(22);
  let diagonalSteps = 0;
  for (let trial = 0; trial < 300; trial++) {
    const grid = randomGrid(rng, 8 + Math.floor(rng.next() * 25), 8 + Math.floor(rng.next() * 25), rng.range(0.1, 0.35));
    const start = randomFreeCell(rng, grid);
    const goal = randomFreeCell(rng, grid);
    const options = { diagonal: true };
    const dijkstra = sim.createSearch(grid, start, goal, { algorithm: "dijkstra", ...options }).run();
    const astar = sim.createSearch(grid, start, goal, { algorithm: "astar", ...options }).run();
    const bfs = sim.createSearch(grid, start, goal, { algorithm: "bfs", ...options }).run();
    assert.equal(astar.found, dijkstra.found);
    assert.equal(bfs.found, dijkstra.found);
    assert.ok(astar.expanded <= dijkstra.expanded);
    if (!astar.found) continue;
    for (const search of [dijkstra, astar, bfs]) assertLegalPath(grid, search.path(), start, goal, true);
    near(sim.pathCost(grid, astar.path()), sim.pathCost(grid, dijkstra.path()), 1e-9);
    near(astar.gScore[sim.cellIndex(grid, goal.col, goal.row)], sim.pathCost(grid, astar.path()), 1e-9);
    assert.ok(sim.pathCost(grid, bfs.path()) >= sim.pathCost(grid, astar.path()) - 1e-9);
    // Four neighbours can never do better than eight.
    const four = sim.findPath(grid, start, goal);
    if (four) assert.ok(sim.pathCost(grid, four) >= sim.pathCost(grid, astar.path()) - 1e-9);
    diagonalSteps += astar.path().filter((c, i, cells) => i > 0 && c.col !== cells[i - 1].col && c.row !== cells[i - 1].row).length;
  }
  assert.ok(diagonalSteps > 100);

  // The classic trap: two blocked cells meeting at a corner leave no way through.
  const pinch = sim.createGrid(2, 2);
  sim.setBlocked(pinch, 1, 0);
  sim.setBlocked(pinch, 0, 1);
  assert.equal(sim.findPath(pinch, { col: 0, row: 0 }, { col: 1, row: 1 }, { diagonal: true }), null);
  // One blocked cell beside the diagonal is enough to forbid it.
  const corner = sim.createGrid(2, 2);
  sim.setBlocked(corner, 1, 0);
  assert.deepEqual(sim.findPath(corner, { col: 0, row: 0 }, { col: 1, row: 1 }, { diagonal: true }), [{ col: 0, row: 0 }, { col: 0, row: 1 }, { col: 1, row: 1 }]);
});

test("grid: on a plain grid A* finds the same length as BFS with far fewer cells checked", () => {
  const grid = sim.createGrid(40, 40);
  const start = { col: 5, row: 20 };
  const goal = { col: 35, row: 20 };
  const bfs = sim.createSearch(grid, start, goal, { algorithm: "bfs" }).run();
  const astar = sim.createSearch(grid, start, goal, { algorithm: "astar" }).run();
  assert.equal(bfs.path().length, 31);
  assert.equal(astar.path().length, 31);
  assert.equal(astar.expanded, 31, "with nothing in the way A* walks straight there");
  assert.ok(bfs.expanded > 20 * astar.expanded, `BFS checked ${bfs.expanded}`);
});

test("grid: costs change the best route, and A* stays optimal with them", () => {
  // A band of mud across the middle with a dry gap at the top.
  const grid = sim.createGrid(11, 9);
  for (let row = 0; row < 8; row++) sim.setCost(grid, 5, row, 20);
  const start = { col: 0, row: 1 };
  const goal = { col: 10, row: 1 };
  const straight = sim.findPath({ ...grid, cost: undefined }, start, goal);
  assert.equal(straight.length, 11);
  const detour = sim.findPath(grid, start, goal);
  assert.ok(detour.some((c) => c.row === 8), "goes round by the dry gap");
  assert.ok(detour.every((c) => grid.cost[sim.cellIndex(grid, c.col, c.row)] === 1));
  near(sim.pathCost(grid, detour), 24, 1e-9); // 7 up, 10 across, 7 down, against 9 + 20 straight through
  // Shallow mud is worth wading through.
  for (let row = 0; row < 8; row++) sim.setCost(grid, 5, row, 3);
  const wade = sim.findPath(grid, start, goal);
  assert.equal(wade.length, 11);
  near(sim.pathCost(grid, wade), 12, 1e-9);
  // BFS ignores cost altogether.
  assert.equal(sim.createSearch(grid, start, goal, { algorithm: "bfs" }).run().path().length, 11);

  const rng = sim.createRng(23);
  for (let trial = 0; trial < 150; trial++) {
    const g = randomGrid(rng, 20, 16, 0.2);
    g.cost = Float32Array.from({ length: g.blocked.length }, () => rng.range(0.25, 6));
    const a = randomFreeCell(rng, g);
    const b = randomFreeCell(rng, g);
    for (const diagonal of [false, true]) {
      const dijkstra = sim.createSearch(g, a, b, { algorithm: "dijkstra", diagonal }).run();
      const astar = sim.createSearch(g, a, b, { algorithm: "astar", diagonal }).run();
      assert.equal(astar.found, dijkstra.found);
      if (!astar.found) continue;
      near(sim.pathCost(g, astar.path()), sim.pathCost(g, dijkstra.path()), 1e-6, "A* is still optimal with cells cheaper than 1");
      assert.ok(astar.expanded <= dijkstra.expanded);
    }
  }
});

test("grid: awkward starts and goals finish cleanly", () => {
  const grid = sim.createGrid(6, 4);
  sim.setBlocked(grid, 3, 1);
  const here = { col: 1, row: 1 };
  const same = sim.createSearch(grid, here, here, { algorithm: "astar" });
  assert.equal(same.done, false);
  assert.equal(same.step(), false);
  assert.equal(same.found, true);
  assert.equal(same.expanded, 1);
  assert.deepEqual(same.path(), [here]);
  near(sim.pathLength(sim.pathToWorld(grid, same.path())), 0, 1e-12);

  for (const [start, goal] of [
    [{ col: 3, row: 1 }, here], // start blocked
    [here, { col: 3, row: 1 }], // goal blocked
    [{ col: -1, row: 0 }, here], // start off the grid
    [here, { col: 6, row: 0 }], // goal off the grid
  ]) {
    for (const algorithm of ["bfs", "dijkstra", "greedy", "astar"]) {
      const search = sim.createSearch(grid, start, goal, { algorithm });
      assert.equal(search.done, true);
      assert.equal(search.found, false);
      assert.equal(search.step(), false);
      assert.equal(search.run().expanded, 0);
      assert.equal(search.path(), null);
      assert.deepEqual(search.open, []);
    }
  }
  // Walled in: the search runs out of cells and stops.
  const jail = sim.createGrid(5, 5);
  for (const [c, r] of [[1, 2], [3, 2], [2, 1], [2, 3], [1, 1], [3, 3], [1, 3], [3, 1]]) sim.setBlocked(jail, c, r);
  const stuck = sim.createSearch(jail, { col: 2, row: 2 }, { col: 0, row: 0 }, { algorithm: "astar", diagonal: true }).run();
  assert.equal(stuck.found, false);
  assert.equal(stuck.done, true);
  assert.equal(stuck.expanded, 1);
});

test("grid: a search can be stepped, and its state stays consistent", () => {
  const rng = sim.createRng(24);
  const grid = randomGrid(rng, 30, 20, 0.2);
  sim.setBlocked(grid, 0, 0, false);
  sim.setBlocked(grid, 29, 19, false);
  for (const algorithm of ["bfs", "dijkstra", "greedy", "astar"]) {
    const search = sim.createSearch(grid, { col: 0, row: 0 }, { col: 29, row: 19 }, { algorithm });
    assert.equal(search.expanded, 0);
    assert.deepEqual(search.open, [{ col: 0, row: 0 }]);
    let steps = 0;
    let more = true;
    while (more) {
      assert.equal(search.path(), null, "no path before the goal is reached");
      more = search.step();
      steps += 1;
      assert.equal(search.expanded, steps);
      assert.equal(search.done, !more);
      if (steps % 25 === 0 || !more) {
        const open = search.open;
        const closed = search.closed;
        assert.equal(closed.length, steps);
        assert.equal(open.length, search.status.filter((s) => s === 1).length);
        assert.equal(closed.length, search.status.filter((s) => s === 2).length);
        closed.forEach((c, i) => assert.equal(search.order[i], sim.cellIndex(grid, c.col, c.row)));
        for (const c of open) assert.equal(search.status[sim.cellIndex(grid, c.col, c.row)], 1);
        // Every cell reached can be traced back to the start.
        for (const c of [...open, ...closed.slice(-5)]) assert.deepEqual(search.pathTo(c.col, c.row)[0], { col: 0, row: 0 });
      }
    }
    assert.equal(search.step(), false, "stepping a finished search does nothing");
    assert.equal(search.expanded, steps);
    if (algorithm !== "greedy" && algorithm !== "bfs") {
      // Cells come off the frontier in order of cost, so costs along the expansion order never fall for Dijkstra.
      if (algorithm === "dijkstra") for (let i = 1; i < steps; i++) assert.ok(search.gScore[search.order[i]] >= search.gScore[search.order[i - 1]] - 1e-9);
    }
    // run(k) expands at most k cells.
    const again = sim.createSearch(grid, { col: 0, row: 0 }, { col: 29, row: 19 }, { algorithm });
    assert.equal(again.run(7).expanded, 7);
    assert.equal(again.run(5).expanded, 12);
    assert.deepEqual(again.run().path(), search.path(), "a stepped search and a run search agree");
    assert.equal(search.pathTo(-1, 0), null);
  }
});

test("grid: growing the obstacles by the robot's radius closes gaps it cannot fit through", () => {
  const withGap = (gap) => ({
    bounds: sim.room(3, 2),
    obstacles: [
      { kind: "wall", a: { x: 0, y: -1 }, b: { x: 0, y: -gap / 2 } },
      { kind: "wall", a: { x: 0, y: gap / 2 }, b: { x: 0, y: 1 } },
    ],
    start: { x: -1, y: 0, theta: 0 },
  });
  const radius = sim.DEFAULT_ROVER.bodyRadius;
  const crosses = (gap, inflateBy) => {
    const raw = sim.gridFromWorld(withGap(gap), 0.05);
    const grid = inflateBy > 0 ? sim.inflate(raw, inflateBy) : raw;
    return sim.findPath(grid, sim.cellOf(grid, { x: -1, y: 0.02 }), sim.cellOf(grid, { x: 1, y: 0.02 }), { diagonal: true }) !== null;
  };
  assert.equal(crosses(0.12, 0), true, "a point fits through a 12 cm gap");
  assert.equal(crosses(0.12, radius), false, "an 18 cm rover does not");
  assert.equal(crosses(0.17, radius), false);
  assert.equal(crosses(0.4, radius), true, "it fits through a 40 cm gap");
  assert.equal(crosses(0.4, 0.3), false, "a much wider robot does not");
  // And the rover really cannot get through the narrow one: driving at it, it is stopped.
  const blocked = sim.simulate({ ...withGap(0.12), goals: [{ id: "far", x: 1, y: 0, r: 0.2 }] }, (robot) => robot.setWheels(1, 1), { duration: 8, sampleEvery: 0 });
  assert.equal(blocked.success, false);
  assert.ok(blocked.collisions > 0);
});

test("grid: inflate blocks exactly the cells where the robot would overlap something", () => {
  const rng = sim.createRng(25);
  for (let trial = 0; trial < 12; trial++) {
    const grid = randomGrid(rng, 14, 11, 0.08);
    const radius = rng.range(0.03, 0.26);
    for (const walls of [true, false]) {
      const grown = sim.inflate(grid, radius, walls);
      assert.notEqual(grown.blocked, grid.blocked, "a new grid, not the old one changed");
      for (let row = 0; row < grid.rows; row++) {
        for (let col = 0; col < grid.cols; col++) {
          // Brute force: distance from this cell's centre to the nearest blocked square, and to the edge.
          let nearest = Infinity;
          for (let r = 0; r < grid.rows; r++) {
            for (let c = 0; c < grid.cols; c++) {
              if (!grid.blocked[sim.cellIndex(grid, c, r)]) continue;
              const gx = Math.max(0, Math.abs(c - col) - 0.5) * grid.cell;
              const gy = Math.max(0, Math.abs(r - row) - 0.5) * grid.cell;
              nearest = Math.min(nearest, Math.hypot(gx, gy));
            }
          }
          const edge = (Math.min(col, grid.cols - 1 - col, row, grid.rows - 1 - row) + 0.5) * grid.cell;
          const expected = nearest < radius - 1e-7 || (walls && edge < radius - 1e-7);
          const unsure = Math.abs(nearest - radius) < 1e-6 || Math.abs(edge - radius) < 1e-6;
          if (!unsure) assert.equal(grown.blocked[sim.cellIndex(grid, col, row)] === 1, expected, `cell ${col},${row} radius ${radius}`);
        }
      }
    }
  }
  const grid = sim.createGrid(5, 5, 0.1);
  sim.setBlocked(grid, 2, 2);
  sim.setCost(grid, 0, 0, 4);
  assert.deepEqual(sim.inflate(grid, 0).blocked, grid.blocked);
  assert.equal(sum(sim.inflate(grid, 0.05, false).blocked), 1, "a robot half a cell wide fits in the next cell");
  assert.equal(sum(sim.inflate(grid, 0.06, false).blocked), 5, "a little wider and it overlaps from the four cells beside it");
  assert.equal(sum(sim.inflate(grid, 0.08, false).blocked), 9, "wider still and the four diagonal cells go too");
  assert.equal(sum(sim.inflate(grid, 0.06).blocked), 16 + 5, "with walls, the ring of cells along the edge is closed as well");
  assert.equal(sim.inflate(grid, 0.06).cost[0], 4, "costs are carried over");
});

test("grid: simplifyPath keeps the ends, stays in the clear and is never longer", () => {
  const rng = sim.createRng(26);
  let shortened = 0;
  for (let trial = 0; trial < 200; trial++) {
    const grid = randomGrid(rng, 30, 22, rng.range(0.05, 0.25));
    const start = randomFreeCell(rng, grid);
    const goal = randomFreeCell(rng, grid);
    const diagonal = trial % 2 === 0;
    const cells = sim.findPath(grid, start, goal, { diagonal });
    if (!cells) continue;
    const simple = sim.simplifyPath(grid, cells);
    assert.deepEqual(simple[0], start);
    assert.deepEqual(simple[simple.length - 1], goal);
    assert.ok(simple.length <= cells.length);
    assert.equal(sim.pathIsClear(grid, simple), true);
    // Each kept cell is a cell of the original path, in order.
    let at = 0;
    for (const c of simple) {
      while (at < cells.length && (cells[at].col !== c.col || cells[at].row !== c.row)) at += 1;
      assert.ok(at < cells.length, "simplified path is not a sub-sequence");
    }
    const before = sim.pathLength(sim.pathToWorld(grid, cells));
    const after = sim.pathLength(sim.pathToWorld(grid, simple));
    assert.ok(after <= before + 1e-9);
    if (after < before - 1e-9) shortened += 1;
    // Sample along each straight stretch: no point of it lies in a blocked cell.
    const points = sim.pathToWorld(grid, simple);
    for (let i = 1; i < points.length; i++) {
      for (let k = 0; k <= 40; k++) {
        const p = { x: points[i - 1].x + ((points[i].x - points[i - 1].x) * k) / 40, y: points[i - 1].y + ((points[i].y - points[i - 1].y) * k) / 40 };
        const c = sim.cellOf(grid, p);
        assert.ok(!sim.isBlocked(grid, c.col, c.row), "a shortcut crosses a blocked cell");
      }
    }
  }
  assert.ok(shortened > 50, `only ${shortened} paths got shorter`);
  assert.deepEqual(sim.simplifyPath(sim.createGrid(3, 3), []), []);
  assert.deepEqual(sim.simplifyPath(sim.createGrid(3, 3), [{ col: 1, row: 1 }]), [{ col: 1, row: 1 }]);
  // An open floor: the whole staircase collapses to one line.
  const open = sim.createGrid(20, 20);
  assert.equal(sim.simplifyPath(open, sim.findPath(open, { col: 1, row: 2 }, { col: 17, row: 11 })).length, 2);
});

test("grid: simplifyPath does not take a shortcut through mud", () => {
  const grid = sim.createGrid(11, 9);
  for (let row = 0; row < 8; row++) sim.setCost(grid, 5, row, 20);
  const cells = sim.findPath(grid, { col: 0, row: 1 }, { col: 10, row: 1 });
  assert.ok(cells.every((c) => grid.cost[sim.cellIndex(grid, c.col, c.row)] === 1), "the planned route keeps out of the mud");
  const simple = sim.simplifyPath(grid, cells);
  assert.ok(simple.length < cells.length);
  const points = sim.pathToWorld(grid, simple);
  for (let i = 1; i < points.length; i++) {
    sim.traceLine(grid, points[i - 1], points[i], (col, row) => assert.equal(grid.cost[sim.cellIndex(grid, col, row)], 1, `shortcut wades through mud at ${col},${row}`));
  }
});

test("grid: line of sight and line tracing", () => {
  const grid = sim.createGrid(10, 10, 0.1);
  const a = { col: 1, row: 1 };
  assert.equal(sim.lineOfSight(grid, a, { col: 8, row: 6 }), true);
  assert.equal(sim.lineOfSight(grid, a, a), true);
  sim.setBlocked(grid, 4, 3);
  assert.equal(sim.lineOfSight(grid, a, { col: 7, row: 5 }), false);
  assert.equal(sim.lineOfSight(grid, { col: 7, row: 5 }, a), false, "the same both ways");
  assert.equal(sim.lineOfSight(grid, a, { col: 12, row: 1 }), false, "off the grid is blocked");
  // A diagonal line may not squeeze past the corner of a blocked cell.
  const pinch = sim.createGrid(4, 4);
  sim.setBlocked(pinch, 2, 1);
  assert.equal(sim.lineOfSight(pinch, { col: 0, row: 0 }, { col: 3, row: 3 }), false);
  assert.equal(sim.pathIsClear(pinch, [{ col: 0, row: 0 }, { col: 3, row: 3 }]), false);
  assert.equal(sim.pathIsClear(pinch, [{ col: 0, row: 0 }, { col: 0, row: 3 }, { col: 3, row: 3 }]), true);
  assert.equal(sim.pathIsClear(pinch, [{ col: 2, row: 1 }]), false);

  // traceLine walks a connected chain of cells from one end to the other and stays near the line.
  const rng = sim.createRng(27);
  for (let trial = 0; trial < 200; trial++) {
    const from = { x: rng.range(0, 1), y: rng.range(0, 1) };
    const to = { x: rng.range(0, 1), y: rng.range(0, 1) };
    const cells = [];
    sim.traceLine(grid, from, to, (col, row) => void cells.push({ col, row }));
    assert.deepEqual(cells[0], sim.cellOf(grid, from));
    assert.deepEqual(cells[cells.length - 1], sim.cellOf(grid, to));
    for (let i = 1; i < cells.length; i++) assert.equal(Math.abs(cells[i].col - cells[i - 1].col) + Math.abs(cells[i].row - cells[i - 1].row), 1);
    for (const c of cells) {
      const centre = sim.centreOf(grid, c.col, c.row);
      const d = Math.abs((to.x - from.x) * (from.y - centre.y) - (from.x - centre.x) * (to.y - from.y)) / Math.max(1e-9, dist(from, to));
      assert.ok(d <= 0.1 * Math.SQRT1_2 + 1e-9, "a traced cell does not touch the line");
    }
  }
  let visited = 0;
  sim.traceLine(grid, { x: 0.05, y: 0.05 }, { x: 0.95, y: 0.05 }, () => ++visited < 3);
  assert.equal(visited, 3, "returning false stops the walk");
});

test("grid: nearestFree finds the closest open cell", () => {
  const grid = sim.createGrid(7, 7);
  for (let r = 2; r <= 4; r++) for (let c = 2; c <= 4; c++) sim.setBlocked(grid, c, r);
  assert.deepEqual(sim.nearestFree(grid, { col: 0, row: 0 }), { col: 0, row: 0 });
  const out = sim.nearestFree(grid, { col: 3, row: 3 });
  assert.equal(Math.abs(out.col - 3) + Math.abs(out.row - 3), 2);
  assert.deepEqual(sim.nearestFree(grid, { col: 20, row: 3 }), { col: 6, row: 3 });
  grid.blocked.fill(1);
  assert.equal(sim.nearestFree(grid, { col: 3, row: 3 }), null);
});

test("grid: pure pursuit handles empty, single-point and zero-length paths", () => {
  const pose = sim.pose(0, 0, 0);
  const none = sim.purePursuit(pose, [], 0.2);
  assert.equal(none.done, true);
  assert.deepEqual(none.target, { x: 0, y: 0 });
  assert.deepEqual(sim.pursuitTwist(none, 0.3), { v: 0, w: 0 });

  const one = sim.purePursuit(pose, [{ x: 1, y: 0 }], 0.2);
  assert.equal(one.done, false);
  assert.deepEqual(one.target, { x: 1, y: 0 });
  near(one.curvature, 0, 1e-12);
  assert.equal(sim.purePursuit(sim.pose(0.99, 0, 0), [{ x: 1, y: 0 }], 0.2).done, true);

  const stacked = sim.purePursuit(pose, [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], 0.2);
  assert.equal(stacked.done, true);
  assert.ok(Number.isFinite(stacked.curvature) && Number.isFinite(stacked.bearing));

  // On a straight path the target is one lookahead ahead; off to the left of the nose means turn left.
  const line = [{ x: 0, y: 0 }, { x: 3, y: 0 }];
  const on = sim.purePursuit(sim.pose(1, 0, 0), line, 0.25);
  near(on.target.x, 1.25, 1e-9);
  near(on.curvature, 0, 1e-9);
  near(on.remaining, 2, 1e-9);
  near(on.progress, 1, 1e-9);
  near(on.speed, 1, 1e-9);
  const below = sim.purePursuit(sim.pose(1, -0.1, 0), line, 0.25);
  near(dist(below.target, { x: 1, y: -0.1 }), 0.25, 1e-9, "the target is a lookahead away from the robot");
  assert.ok(below.curvature > 0 && below.bearing > 0);
  near(below.curvature, (2 * 0.1) / 0.25 ** 2, 1e-9);
  // Far from the path, the target is the nearest point of it.
  const far = sim.purePursuit(sim.pose(1, -2, 0), line, 0.25);
  near(far.target.x, 1, 1e-9);
  near(far.target.y, 0, 1e-9);
  // A path that crosses itself. Standing on the crossing, a little off the first leg, the later leg is nearer.
  const crossing = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 1, y: -1 }];
  const atCrossing = sim.pose(1, 0.05, 0);
  const inOrder = sim.purePursuit(atCrossing, crossing, 0.15, { from: 0.9 });
  near(inOrder.progress, 1, 1e-9, "told where it was, it stays on the first leg");
  assert.ok(inOrder.target.x > 1.1 && Math.abs(inOrder.target.y) < 1e-9);
  near(inOrder.remaining, 5, 1e-9);
  assert.ok(sim.purePursuit(atCrossing, crossing, 0.15).progress > 4, "not told, it takes the nearest leg and skips most of the path");
  // It never looks behind `from` either.
  near(sim.purePursuit(sim.pose(0.5, 0, 0), crossing, 0.15, { from: 0.9 }).progress, 0.9, 1e-9);
  // Facing the wrong way: turn on the spot first.
  const backwards = sim.pursuitTwist(sim.purePursuit(sim.pose(1, 0, Math.PI), line, 0.25), 0.3);
  assert.equal(backwards.v, 0);
  assert.equal(Math.abs(backwards.w), 3);
});

test("grid: a rover follows a path with pure pursuit and stops at the end", () => {
  const path = [{ x: -2, y: -1 }, { x: 0, y: -1 }, { x: 0, y: 1 }, { x: 1.5, y: 1.5 }];
  const rover = new sim.Rover({ ...OPEN, start: { x: -2, y: -1.05, theta: 1 } });
  let from = 0;
  let worst = 0;
  let done = false;
  for (let i = 0; i < 60 * 40 && !done; i++) {
    const p = sim.purePursuit(rover.pose, path, 0.15, { from });
    from = p.progress;
    done = p.done;
    const { v, w } = sim.pursuitTwist(p, 0.3);
    rover.setTwist(v, w);
    rover.step(1 / 60);
    let off = Infinity;
    for (let k = 1; k < path.length; k++) {
      const ax = path[k].x - path[k - 1].x;
      const ay = path[k].y - path[k - 1].y;
      const t = Math.min(1, Math.max(0, ((rover.pose.x - path[k - 1].x) * ax + (rover.pose.y - path[k - 1].y) * ay) / (ax * ax + ay * ay)));
      off = Math.min(off, Math.hypot(rover.pose.x - path[k - 1].x - ax * t, rover.pose.y - path[k - 1].y - ay * t));
    }
    if (rover.time > 2) worst = Math.max(worst, off);
  }
  assert.equal(done, true, "it arrives");
  assert.ok(dist(rover.pose, path[3]) < 0.05, `stopped ${dist(rover.pose, path[3])} m from the end`);
  assert.ok(worst < 0.06, `strayed ${worst} m from the path`);
  assert.ok(rover.time < 25, `took ${rover.time} s for a ${sim.pathLength(path)} m path`);
});

test("grid: with `from`, an out-and-back path is driven in order", () => {
  const path = [{ x: 0, y: 0 }, { x: 1.2, y: 0 }, { x: 0, y: 0 }];
  const run = sim.simulate({ ...OPEN, start: sim.pose(0, 0, 0) }, sim.pathFollower(path, { lookahead: 0.15, speed: 0.3 }), { duration: 30, sampleEvery: 6 });
  const furthest = Math.max(...run.frames.map((f) => f.pose.x));
  // Pure pursuit turns for home about one lookahead before the far end.
  assert.ok(furthest > 1.0 && furthest < 1.2, `it went out to x = ${furthest}`);
  assert.ok(dist(run.pose, { x: 0, y: 0 }) < 0.06, `and came back to ${run.pose.x}, ${run.pose.y}`);
  near(run.distance, 2.2, 0.2);
});

test("grid: planPath gives a route the rover can drive without touching anything", () => {
  const cw = sim.compileWorld(ROOM);
  const goal = { x: 1.25, y: -0.75 };
  const route = sim.planPath(ROOM, ROOM.start, goal);
  assert.ok(route && route.length >= 2);
  assert.ok(dist(route[0], ROOM.start) < 0.08 && dist(route[route.length - 1], goal) < 0.08);
  for (let i = 1; i < route.length; i++) {
    for (let k = 0; k <= 50; k++) {
      const p = { x: route[i - 1].x + ((route[i].x - route[i - 1].x) * k) / 50, y: route[i - 1].y + ((route[i].y - route[i - 1].y) * k) / 50 };
      assert.ok(sim.clearance(cw, p) >= 0.13 - 0.04, `way-point line passes ${sim.clearance(cw, p)} m from an obstacle`);
    }
  }
  const world = { ...ROOM, goals: [{ id: "g", x: goal.x, y: goal.y, r: 0.12 }] };
  const run = sim.simulate(world, sim.pathFollower(route), { duration: 40, sampleEvery: 0 });
  assert.equal(run.success, true);
  assert.equal(run.collisions, 0);
  // The cell-by-cell route is longer than the straightened one.
  const stairs = sim.planPath(ROOM, ROOM.start, goal, { simplify: false });
  assert.ok(sim.pathLength(stairs) >= sim.pathLength(route) - 1e-9);
  assert.ok(stairs.length > route.length);
  // A robot too fat for this room has no route.
  assert.equal(sim.planPath(ROOM, ROOM.start, goal, { radius: 0.45 }), null);
});

test("grid: a box dropped on the plan makes it expire, and a new plan goes round", () => {
  const grid = sim.inflate(sim.gridFromWorld({ bounds: sim.room(3, 2), obstacles: [], start: sim.pose() }, 0.1), 0.09);
  const start = { col: 2, row: 10 };
  const goal = { col: 27, row: 10 };
  const plan = sim.findPath(grid, start, goal);
  assert.equal(sim.pathIsClear(grid, plan), true);
  for (let row = 6; row <= 14; row++) sim.setBlocked(grid, 15, row);
  assert.equal(sim.pathIsClear(grid, plan), false);
  const replanned = sim.findPath(grid, plan[5], goal);
  assert.equal(sim.pathIsClear(grid, replanned), true);
  assert.ok(replanned.length > plan.length - 5);
});

/* ------------------------------------------------ localization ------------------------------------------------ */

/** Drive a rover on a wandering course in an empty hall, keeping a believed pose from its encoders. */
function deadReckon(noise, seed = 1, seconds = 20) {
  const rover = new sim.Rover(OPEN, {}, noise, seed);
  let believed = { ...OPEN.start };
  let [ticksLeft, ticksRight] = rover.encoders();
  for (let i = 0; i < seconds * 60; i++) {
    rover.setTwist(0.3, 0.9 * Math.sin(rover.time * 0.7));
    rover.step(1 / 60);
    const [left, right] = rover.encoders();
    believed = sim.odometryStep(believed, left - ticksLeft, right - ticksRight, rover.params);
    ticksLeft = left;
    ticksRight = right;
  }
  assert.equal(rover.collisions, 0);
  return { error: dist(believed, rover.pose), heading: Math.abs(angleDiff(believed.theta, rover.pose.theta)), distance: rover.odometer };
}

test("localization: odometry with perfect encoders matches the true pose, and drifts with wheel slip", () => {
  const perfect = deadReckon({});
  assert.ok(perfect.distance > 5, `drove ${perfect.distance} m`);
  assert.ok(perfect.error < 0.02, `perfect wheels: ${perfect.error} m off`);
  assert.ok(perfect.heading < 0.02, `perfect wheels: ${perfect.heading} rad off`);

  const errors = [1, 2, 3, 4, 5, 6].map((seed) => deadReckon({ wheelSlip: 0.15 }, seed).error);
  assert.ok(Math.min(...errors) > 2 * perfect.error, `slip errors ${errors}`);
  assert.ok(sim.mean(errors) > 0.05, `mean slip error ${sim.mean(errors)} m`);
  // A constant mismatch between the wheels is worse: the error keeps growing in one direction.
  const biased = deadReckon({ wheelBias: 0.03 });
  assert.ok(biased.error > 0.3, `biased wheels: ${biased.error} m off`);
  // More slip, more drift (averaged over several runs).
  const heavy = [1, 2, 3, 4, 5, 6].map((seed) => deadReckon({ wheelSlip: 0.4 }, seed).error);
  assert.ok(sim.mean(heavy) > sim.mean(errors));
});

test("localization: odometry geometry", () => {
  near(sim.ticksToDistance(360), 2 * Math.PI * 0.033, 1e-12);
  near(sim.ticksToDistance(100, { wheelRadius: 0.05, ticksPerRev: 200 }), Math.PI * 0.05, 1e-12);
  // Equal counts: straight ahead.
  const straight = sim.odometryStep(sim.pose(1, 2, Math.PI / 2), 360, 360);
  near(straight.x, 1, 1e-12);
  near(straight.y, 2 + 2 * Math.PI * 0.033, 1e-12);
  near(straight.theta, Math.PI / 2, 1e-12);
  // Opposite counts: a turn on the spot.
  const spin = sim.odometryStep(sim.pose(1, 2, 0), -100, 100);
  near(spin.x, 1, 1e-12);
  near(spin.y, 2, 1e-12);
  near(spin.theta, (2 * sim.ticksToDistance(100)) / 0.14, 1e-12);
  // An arc agrees with the exact unicycle step.
  const arc = sim.odometryStep(sim.pose(0, 0, 0.3), 200, 260);
  const exact = sim.stepDiffDrive(sim.pose(0, 0, 0.3), sim.ticksToDistance(200), sim.ticksToDistance(260), 0.14, 1);
  near(arc.x, exact.x, 1e-12);
  near(arc.y, exact.y, 1e-12);
  near(arc.theta, exact.theta, 1e-12);
  assert.deepEqual(sim.odometryStep(sim.pose(1, 2, 3), 0, 0), sim.pose(1, 2, 3));
});

test("localization: the corridor filter finds the robot from a unique pattern of doors", () => {
  const doors = [true, false, false, true, true, false, false, false, true, false];
  const n = doors.length;
  for (let start = 0; start < n; start++) {
    let belief = sim.uniformBelief(n);
    let position = start;
    let previous = sim.entropy(belief);
    near(previous, Math.log2(n), 1e-12);
    for (let k = 0; k < 14; k++) {
      belief = sim.senseUpdate(belief, doors, doors[position], 0.9, 0.1);
      near(sum(belief), 1, 1e-9);
      position = (position + 1) % n;
      belief = sim.moveUpdate(belief, 1, 0.8, 0.1, 0.1);
      near(sum(belief), 1, 1e-9);
      if (k === 0) assert.ok(sim.entropy(belief) < previous, "the first look already says something");
    }
    belief = sim.senseUpdate(belief, doors, doors[position], 0.9, 0.1);
    assert.equal(argmax(belief), position, `started at ${start}`);
    assert.ok(belief[position] > 0.6, `belief at the true cell is ${belief[position]}`);
    assert.ok(sim.entropy(belief) < 1.5);
  }
});

test("localization: corridor filter steps behave at the edges", () => {
  assert.deepEqual(sim.uniformBelief(4), [0.25, 0.25, 0.25, 0.25]);
  assert.deepEqual(sim.uniformBelief(0), []);
  assert.deepEqual(sim.normalise([0, 0, 0, 0]), [0.25, 0.25, 0.25, 0.25], "all zeros becomes uniform");
  assert.deepEqual(sim.normalise([NaN, 2, 2]), [0, 0.5, 0.5]);
  assert.deepEqual(sim.normalise([1, 3]), [0.25, 0.75]);
  assert.equal(sim.entropy([0, 1, 0]), 0);
  assert.equal(sim.entropy([0, 0, 0]), 0);
  near(sim.entropy([0.5, 0.5]), 1, 1e-12);

  // One look: cells that agree with the reading end up three times as likely.
  const seen = sim.senseUpdate(sim.uniformBelief(5), [false, true, true, false, false], true, 0.6, 0.2);
  near(seen[1] / seen[0], 3, 1e-9);
  near(sum(seen), 1, 1e-12);
  // A reading that contradicts a certain belief leaves nothing; the filter starts again from uniform.
  assert.deepEqual(sim.senseUpdate([1, 0], [true, false], false, 1, 0), [0.5, 0.5]);

  // Moving: exact, overshoot and undershoot land where they should, in both directions.
  assert.deepEqual(sim.moveUpdate([0, 1, 0, 0, 0], 2, 0.8, 0.1, 0.1), [0, 0, 0.1, 0.8, 0.1]);
  assert.deepEqual(sim.moveUpdate([0, 0, 0, 1, 0], 2, 0.8, 0.1, 0.1), [0.8, 0.1, 0, 0, 0.1], "round the end of a cyclic corridor");
  assert.deepEqual(sim.moveUpdate([0, 0, 0, 1, 0], -2, 0.8, 0.15, 0.05), [0.15, 0.8, 0.05, 0, 0]);
  assert.deepEqual(sim.moveUpdate([0, 1, 0], 0), [0, 1, 0], "not moving changes nothing");
  // A corridor with end walls: the robot piles up against the wall and nothing is lost.
  const walled = sim.moveUpdate([0, 0, 0, 0.5, 0.5], 1, 0.8, 0.1, 0.1, false);
  near(walled[4], 0.95, 1e-12);
  near(walled[3], 0.05, 1e-12);
  near(sum(walled), 1, 1e-12);
  // Moving without sensing only ever spreads the belief.
  let belief = [0, 0, 1, 0, 0, 0, 0, 0];
  let h = 0;
  for (let i = 0; i < 6; i++) {
    belief = sim.moveUpdate(belief, 1);
    assert.ok(sim.entropy(belief) > h);
    h = sim.entropy(belief);
  }
});

test("localization: particles start on the free floor", () => {
  const cw = sim.compileWorld(ROOM);
  const rw = sim.packWorld(cw);
  const p = sim.createParticles(3000, ROOM, sim.createRng(1));
  assert.equal(p.n, 3000);
  assert.ok(p.x instanceof Float32Array && p.weight instanceof Float32Array);
  near(sum(p.weight), 1, 1e-4);
  let left = 0;
  for (let i = 0; i < p.n; i++) {
    assert.equal(sim.insideSolid(rw, p.x[i], p.y[i]), false);
    assert.ok(sim.clearanceAt(rw, p.x[i], p.y[i]) >= 0.09 - 1e-6, "no particle where the rover could not be");
    assert.ok(p.theta[i] > -Math.PI - 1e-6 && p.theta[i] <= Math.PI + 1e-6);
    if (p.x[i] < 0) left += 1;
  }
  assert.ok(left > 1200 && left < 1800, `${left} of 3000 in the left half`);
  near(sim.effectiveSampleSize(p), 3000, 0.5);

  const around = sim.createParticles(2000, cw, sim.createRng(2), { around: { x: 0.2, y: -0.1, theta: 3.1 }, spread: 0.05, headingSpread: 0.1 });
  const e = sim.estimate(around);
  near(e.x, 0.2, 0.01);
  near(e.y, -0.1, 0.01);
  near(Math.abs(angleDiff(e.theta, 3.1)), 0, 0.02, "headings straddling ±π still average correctly");
  near(e.spread, 0.05 * Math.SQRT2, 0.01);
});

test("localization: predict moves particles like the robot, and noise spreads them at the same rate for any time step", () => {
  const p = sim.createParticles(50, OPEN, sim.createRng(3));
  const before = { x: Array.from(p.x), y: Array.from(p.y), theta: Array.from(p.theta) };
  sim.predict(p, 0.3, 0.8, 0.5, {}, sim.createRng(4));
  for (let i = 0; i < p.n; i++) {
    const exact = sim.stepUnicycle({ x: before.x[i], y: before.y[i], theta: before.theta[i] }, 0.3, 0.8, 0.5);
    near(p.x[i], exact.x, 1e-5);
    near(p.y[i], exact.y, 1e-5);
    near(Math.abs(angleDiff(p.theta[i], exact.theta)), 0, 1e-5);
  }

  const spreadAfter = (dt, seconds) => {
    const cloud = sim.createParticles(4000, OPEN, sim.createRng(5), { around: sim.pose(0, 0, 0), spread: 0, headingSpread: 0 });
    const rng = sim.createRng(6);
    for (let i = 0; i < Math.round(seconds / dt); i++) sim.predict(cloud, 0.3, 0, dt, { drive: 0.2, position: 0.02, heading: 0.05 }, rng);
    return { along: sim.stdDev(cloud.x), heading: sim.stdDev(cloud.theta), mean: sim.mean(cloud.x) };
  };
  const fine = spreadAfter(1 / 120, 4);
  const coarse = spreadAfter(1 / 20, 4);
  near(fine.mean, 1.2, 0.01);
  near(fine.heading, 0.05 * 2, 0.01, "heading jitter grows with the square root of time");
  near(coarse.heading, fine.heading, 0.01);
  near(coarse.along / fine.along, 1, 0.08);
  const longer = spreadAfter(1 / 20, 16);
  near(longer.heading / coarse.heading, 2, 0.1, "four times as long, twice the spread");
});

test("localization: weights follow the sensor reading, with safe fallbacks", () => {
  const cw = sim.compileWorld(ROOM);
  const truth = { x: 0.9, y: -0.6, theta: 1 };
  const angles = sim.beamAngles(12);
  const scan = sim.lidarScan(cw, truth, { count: 12, maxRange: 3 }).ranges;
  const p = sim.createParticles(4, cw, sim.createRng(1));
  const place = (i, x, y, theta) => {
    p.x[i] = x;
    p.y[i] = y;
    p.theta[i] = theta;
  };
  place(0, truth.x, truth.y, truth.theta); // right
  place(1, truth.x + 0.05, truth.y, truth.theta); // close
  place(2, -1, 0.7, 0); // far away
  place(3, -0.6, 0.35, 0); // inside the box
  const fit = sim.weigh(p, cw, scan, angles, 3, 0.1);
  near(sum(p.weight), 1, 1e-6);
  assert.ok(p.weight[0] > p.weight[1] && p.weight[1] > p.weight[2]);
  assert.equal(p.weight[3], 0, "a particle inside an obstacle cannot be right");
  assert.ok(fit > 0 && fit <= 1);
  near(sim.effectiveSampleSize(p), 1 / (p.weight[0] ** 2 + p.weight[1] ** 2 + p.weight[2] ** 2), 1e-3);
  const e = sim.estimate(p);
  assert.ok(dist(e, truth) < 0.05);

  // The fit says how well the cloud explains the reading.
  const good = sim.createParticles(200, cw, sim.createRng(2), { around: truth, spread: 0.01, headingSpread: 0.01 });
  const lost = sim.createParticles(200, cw, sim.createRng(2), { around: { x: -1.1, y: 0.7, theta: -2 }, spread: 0.01, headingSpread: 0.01 });
  assert.ok(sim.weigh(good, cw, scan, angles, 3, 0.1) > 0.8);
  assert.ok(sim.weigh(lost, cw, scan, angles, 3, 0.1) < 0.05);

  // Every particle impossible: the weights fall back to equal rather than to NaN.
  const stuck = sim.createParticles(5, cw, sim.createRng(3));
  for (let i = 0; i < 5; i++) {
    stuck.x[i] = 0.5;
    stuck.y[i] = -0.3;
  }
  assert.equal(sim.weigh(stuck, cw, scan, angles, 3, 0.1), 0);
  assert.deepEqual(Array.from(stuck.weight), Array.from(new Float32Array(5).fill(0.2)));
  // A hopeless reading with a tiny sigma underflows every weight: same fallback.
  const hopeless = sim.createParticles(50, cw, sim.createRng(4));
  sim.weigh(hopeless, cw, scan.map(() => 0.001), angles, 3, 1e-5);
  assert.ok(Array.from(hopeless.weight).every((w) => Number.isFinite(w) && w >= 0));
  near(sum(hopeless.weight), 1, 1e-4);
  // No beams: nothing learned, nothing changed.
  const untouched = sim.createParticles(10, cw, sim.createRng(5));
  assert.equal(sim.weigh(untouched, cw, [], [], 3, 0.1), 1);
  near(sim.effectiveSampleSize(untouched), 10, 1e-4);
});

test("localization: resampling copies particles in proportion to their weight", () => {
  const cw = sim.compileWorld(ROOM);
  const n = 1000;
  const p = sim.createParticles(n, cw, sim.createRng(1));
  for (let i = 0; i < n; i++) {
    p.x[i] = i;
    p.weight[i] = 0;
  }
  p.weight[10] = 0.5;
  p.weight[20] = 0.3;
  p.weight[30] = 0.2;
  near(sim.effectiveSampleSize(p), 1 / (0.25 + 0.09 + 0.04), 1e-3);
  sim.resample(p, sim.createRng(2));
  const count = (value) => p.x.filter((x) => x === value).length;
  assert.ok(Math.abs(count(10) - 500) <= 1, "low-variance resampling is exact to within one copy");
  assert.ok(Math.abs(count(20) - 300) <= 1);
  assert.ok(Math.abs(count(30) - 200) <= 1);
  assert.equal(count(10) + count(20) + count(30), n);
  near(sim.effectiveSampleSize(p), n, 0.5);

  // All weights zero: every particle is kept once.
  const zero = sim.createParticles(100, cw, sim.createRng(3));
  const xs = Array.from(zero.x);
  zero.weight.fill(0);
  near(sim.effectiveSampleSize(zero), 100, 1e-9);
  const guess = sim.estimate(zero);
  near(guess.x, sim.mean(xs), 1e-5);
  sim.resample(zero, sim.createRng(4));
  assert.deepEqual(Array.from(zero.x), xs);
  near(sum(zero.weight), 1, 1e-5);

  // Injection replaces the asked-for share with strays on the free floor.
  const cloud = sim.createParticles(n, cw, sim.createRng(5), { around: { x: -1.2, y: -0.6, theta: 0 }, spread: 0.01 });
  sim.resample(cloud, sim.createRng(6), { fraction: 0.1, world: cw });
  const strays = [];
  for (let i = 0; i < n; i++) if (Math.hypot(cloud.x[i] + 1.2, cloud.y[i] + 0.6) > 0.1) strays.push({ x: cloud.x[i], y: cloud.y[i], theta: cloud.theta[i] });
  assert.ok(strays.length >= 95 && strays.length <= 100, `${strays.length} strays`);
  // They are scattered over the whole room, facing every way, not dropped in one spot.
  assert.equal(new Set(strays.map((p) => `${p.x},${p.y}`)).size, strays.length);
  assert.ok(sim.stdDev(strays.map((p) => p.x)) > 0.6 && sim.stdDev(strays.map((p) => p.y)) > 0.4);
  assert.ok(sim.stdDev(strays.map((p) => p.theta)) > 1.2);
  const rw = sim.packWorld(cw);
  for (let i = 0; i < n; i++) assert.equal(sim.insideSolid(rw, cloud.x[i], cloud.y[i]), false);
  for (const p of strays) assert.ok(sim.clearanceAt(rw, p.x, p.y) >= 0.09 - 1e-6);
  // Same seed, same cloud.
  const again = sim.createParticles(n, cw, sim.createRng(5), { around: { x: -1.2, y: -0.6, theta: 0 }, spread: 0.01 });
  sim.resample(again, sim.createRng(6), { fraction: 0.1, world: cw });
  assert.deepEqual(again.x, cloud.x);
});

test("localization: the estimate averages headings round the circle", () => {
  const p = sim.createParticles(2, OPEN, sim.createRng(1));
  p.x.set([1, 3]);
  p.y.set([0, 2]);
  p.theta.set([Math.PI - 0.1, -Math.PI + 0.1]);
  const e = sim.estimate(p);
  near(e.x, 2, 1e-6);
  near(e.y, 1, 1e-6);
  near(Math.abs(e.theta), Math.PI, 1e-5, "not zero, which a plain average would give");
  near(e.spread, Math.SQRT2, 1e-6);
  p.weight.set([0.75, 0.25]);
  near(sim.estimate(p).x, 1.5, 1e-6);
  near(sim.effectiveSampleSize(p), 1.6, 1e-5);
  p.weight.set([1, 0]);
  near(sim.effectiveSampleSize(p), 1, 1e-9);
});

/** Drive the tour of ROOM while a particle filter tracks the rover from its 16-beam scan. Returns the error at each scan. */
function localise({ seed, inject, kidnapAt = Infinity, seconds, particles = 2000, around = false }) {
  const cw = sim.compileWorld(ROOM);
  const rover = new sim.Rover(ROOM, {}, { range: 0.01, wheelSlip: 0.02 }, seed);
  const rng = sim.createRng(seed * 7 + 3);
  const cloud = sim.createParticles(particles, cw, rng, around ? { around: ROOM.start, spread: 0.15, headingSpread: 0.3 } : {});
  const angles = sim.beamAngles(16);
  const dt = 1 / 60;
  const errors = [];
  let from = 0;
  let kidnapped = false;
  for (let i = 0; i * dt < seconds; i++) {
    if (!kidnapped && rover.time >= kidnapAt) {
      // Picked up and put down in the far corner of the room, facing another way.
      rover.pose = { x: -1.1, y: 0.7, theta: -1 };
      kidnapped = true;
      from = undefined;
    }
    const pursuit = sim.purePursuit(rover.pose, TOUR, 0.2, { from });
    from = pursuit.done ? 0 : pursuit.progress;
    const twist = sim.pursuitTwist(pursuit, 0.25);
    rover.setTwist(twist.v, twist.w);
    rover.step(dt);
    // The filter is told what the wheels did, never where the rover is.
    const { v, w } = sim.wheelsToTwist(rover.left, rover.right, rover.params.wheelBase);
    sim.predict(cloud, v, w, dt, { drive: 0.2, turn: 0.2, position: 0.02, heading: 0.05 }, rng);
    if (i % 6 === 0) {
      sim.weigh(cloud, cw, rover.scan(16, 3), angles, 3, 0.1);
      const e = sim.estimate(cloud);
      errors.push({ t: rover.time, position: dist(e, rover.pose), heading: Math.abs(angleDiff(e.theta, rover.pose.theta)), spread: e.spread });
      if (sim.effectiveSampleSize(cloud) < particles / 2) sim.resample(cloud, rng, inject ? { fraction: inject, world: cw } : undefined);
    }
  }
  assert.equal(rover.collisions, 0, "the scripted drive touches nothing");
  return errors;
}

test("localization: the particle filter finds the rover from anywhere in the room", () => {
  assert.ok(sim.estimate(sim.createParticles(2000, ROOM, sim.createRng(1))).spread > 0.8, "a fresh cloud has no idea where the rover is");
  for (const seed of [1, 2, 3]) {
    const errors = localise({ seed, inject: 0.05, seconds: 30 });
    const end = errors[errors.length - 1];
    assert.ok(end.spread < 0.5, "the cloud has gathered");
    assert.ok(end.position < 0.1, `seed ${seed}: ${end.position} m from the truth after 30 s`);
    assert.ok(end.heading < 0.1, `seed ${seed}: heading ${end.heading} rad off`);
    // And it stays found: the last five seconds are all within 10 cm.
    assert.ok(errors.filter((e) => e.t > 25).every((e) => e.position < 0.1));
  }
});

test("localization: a rough starting guess is enough for a small cloud to track the rover", () => {
  const errors = localise({ seed: 4, seconds: 30, particles: 300, around: true });
  assert.ok(errors.filter((e) => e.t > 3).every((e) => e.position < 0.1), `worst ${Math.max(...errors.filter((e) => e.t > 3).map((e) => e.position))} m`);
  assert.ok(errors[errors.length - 1].spread < 0.1);
});

test("localization: after a kidnapping the filter recovers, but only with random injection", () => {
  const at = (errors, t) => errors.reduce((best, e) => (Math.abs(e.t - t) < Math.abs(best.t - t) ? e : best));
  const worst = (errors, from, to) => Math.max(...errors.filter((e) => e.t > from && e.t <= to).map((e) => e.position));
  // With strays, every seed recovers. How long it takes is luck: sometimes a stray lands beside the rover at once.
  for (const seed of [9, 1, 4]) {
    const withStrays = localise({ seed, inject: 0.05, kidnapAt: 15, seconds: 45 });
    assert.ok(at(withStrays, 14.5).position < 0.1, "found before the kidnapping");
    assert.ok(worst(withStrays, 40, 45) < 0.1, `seed ${seed}: recovered to ${worst(withStrays, 40, 45)} m`);
    if (seed === 9) assert.ok(worst(withStrays, 15, 16) > 1, "in this run it is well and truly lost just afterwards");
  }
  const without = localise({ seed: 9, inject: 0, kidnapAt: 15, seconds: 45 });
  assert.ok(at(without, 14.5).position < 0.1);
  assert.ok(worst(without, 40, 45) > 1, "with no strays the cloud never leaves the wrong place");
});

test("localization: 2,000 particles fit in a frame", (t) => {
  const cw = sim.compileWorld(ROOM);
  const rng = sim.createRng(1);
  const cloud = sim.createParticles(2000, cw, rng);
  const angles = sim.beamAngles(16);
  const scan = sim.lidarScan(cw, ROOM.start, { count: 16, maxRange: 3 }).ranges;
  const cycles = 60;
  const started = process.hrtime.bigint();
  for (let i = 0; i < cycles; i++) {
    sim.predict(cloud, 0.3, 0.5, 1 / 60, { drive: 0.2, turn: 0.2, position: 0.02, heading: 0.05 }, rng);
    sim.weigh(cloud, cw, scan, angles, 3, 0.1);
    sim.estimate(cloud);
    sim.resample(cloud, rng, { fraction: 0.05, world: cw });
  }
  const each = Number(process.hrtime.bigint() - started) / 1e6 / cycles;
  t.diagnostic(`predict + weigh + estimate + resample, 2,000 particles, 16 beams: ${each.toFixed(2)} ms per cycle`);
  assert.ok(each < 16, `one full cycle took ${each} ms`);
});

test("localization: two guesses fuse into a sharper one", () => {
  const fused = sim.fuseGaussians({ mean: 10, variance: 4 }, { mean: 13, variance: 1 });
  near(fused.mean, 12.4, 1e-12);
  near(fused.variance, 0.8, 1e-12);
  assert.ok(fused.variance < 1, "sharper than either");
  assert.ok(Math.abs(fused.mean - 13) < Math.abs(fused.mean - 10), "closer to the sharper source");
  const even = sim.fuseGaussians({ mean: 0, variance: 2 }, { mean: 4, variance: 2 });
  assert.deepEqual(even, { mean: 2, variance: 1 });
  // Order does not matter.
  const swapped = sim.fuseGaussians({ mean: 13, variance: 1 }, { mean: 10, variance: 4 });
  near(swapped.mean, fused.mean, 1e-12);
  near(swapped.variance, fused.variance, 1e-12);
  // Certain, and clueless, sources.
  assert.deepEqual(sim.fuseGaussians({ mean: 1, variance: 0 }, { mean: 5, variance: 3 }), { mean: 1, variance: 0 });
  assert.deepEqual(sim.fuseGaussians({ mean: 1, variance: 3 }, { mean: 5, variance: 0 }), { mean: 5, variance: 0 });
  assert.deepEqual(sim.fuseGaussians({ mean: 1, variance: 0 }, { mean: 5, variance: 0 }), { mean: 3, variance: 0 });
  assert.deepEqual(sim.fuseGaussians({ mean: 1, variance: Infinity }, { mean: 5, variance: 2 }), { mean: 5, variance: 2 });
  assert.deepEqual(sim.fuseGaussians({ mean: 1, variance: 2 }, { mean: 5, variance: Infinity }), { mean: 1, variance: 2 });
  assert.deepEqual(sim.fuseGaussians({ mean: 1, variance: Infinity }, { mean: 5, variance: Infinity }), { mean: 3, variance: Infinity });
  assert.deepEqual(sim.fuseGaussians({ mean: 1, variance: -2 }, { mean: 5, variance: 3 }), { mean: 1, variance: 0 }, "a negative variance is read as zero");

  near(sim.gaussianPdf(0, 0, 1), 1 / Math.sqrt(2 * Math.PI), 1e-12);
  near(sim.gaussianPdf(1, 0, 1) / sim.gaussianPdf(0, 0, 1), Math.exp(-0.5), 1e-12);
  assert.equal(sim.gaussianPdf(1, 0, 0), 0);
  // The fused curve is the product of the two, scaled: check it at a few points.
  const a = { mean: 10, variance: 4 };
  const b = { mean: 13, variance: 1 };
  const ratio = (x) => (sim.gaussianPdf(x, a.mean, a.variance) * sim.gaussianPdf(x, b.mean, b.variance)) / sim.gaussianPdf(x, fused.mean, fused.variance);
  near(ratio(11), ratio(12.4), 1e-12);
  near(ratio(14), ratio(12.4), 1e-12);
});

test("localization: a scalar Kalman filter homes in on a noisy measurement", () => {
  const moved = sim.kalmanPredict({ mean: 2, variance: 0.5 }, 3, 0.25);
  assert.deepEqual(moved, { mean: 5, variance: 0.75 });
  const updated = sim.kalmanUpdate({ mean: 5, variance: 0.75 }, 6, 0.25);
  near(updated.gain, 0.75, 1e-12);
  near(updated.mean, 5.75, 1e-12);
  near(updated.variance, 0.1875, 1e-12);
  assert.equal(sim.kalmanUpdate({ mean: 5, variance: 0 }, 6, 0).gain, 0.5);
  assert.equal(sim.kalmanUpdate({ mean: 5, variance: Infinity }, 6, 1).mean, 6);
  assert.equal(sim.kalmanUpdate({ mean: 5, variance: 1 }, 6, Infinity).gain, 0);
  assert.equal(sim.kalmanUpdate({ mean: 5, variance: 1 }, 5, 1).gain, 0.5);

  // A cart rolling at a steady pace, with a noisy position sensor.
  const rng = sim.createRng(7);
  let truth = 0;
  let state = { mean: 0, variance: 100 };
  let squaredFilter = 0;
  let squaredSensor = 0;
  for (let i = 0; i < 400; i++) {
    truth += 0.1 + rng.gauss(0.02);
    state = sim.kalmanPredict(state, 0.1, 0.02 ** 2);
    const z = truth + rng.gauss(0.3);
    state = sim.kalmanUpdate(state, z, 0.3 ** 2);
    if (i > 50) {
      squaredFilter += (state.mean - truth) ** 2;
      squaredSensor += (z - truth) ** 2;
    }
  }
  assert.ok(squaredFilter < squaredSensor / 4, `filter ${squaredFilter}, raw sensor ${squaredSensor}`);
  assert.ok(state.variance < 0.3 ** 2 / 4 && state.variance > 0);
});

/* ------------------------------------------------ fsm ------------------------------------------------ */

const VACUUM = {
  states: ["clean", "backUp", "turn", "dock"],
  transitions: [
    { from: "*", to: "dock", when: (c) => c.battery < 0.2, label: "battery low" },
    { from: "clean", to: "backUp", when: (c) => c.bumper, label: "bumped" },
    { from: "backUp", to: "turn", when: (_, t) => t >= 0.5, label: "backed off" },
    { from: "turn", to: "clean", when: (_, t) => t >= 1, label: "turned" },
    { from: ["clean", "turn"], to: "clean", when: () => false, label: "never" },
  ],
};

test("fsm: transitions fire in priority order, one per step, and are logged", () => {
  const m = sim.createMachine(VACUUM, "clean");
  const ctx = { battery: 1, bumper: false };
  const dt = 0.125; // an eighth of a second adds up exactly
  assert.equal(m.step(ctx, dt), null);
  assert.equal(m.state, "clean");
  assert.equal(m.timeInState, 0.125);

  ctx.bumper = true;
  const taken = m.step(ctx, dt);
  assert.equal(taken, VACUUM.transitions[1]);
  assert.equal(m.state, "backUp");
  assert.equal(m.timeInState, 0);
  ctx.bumper = false;
  for (let i = 0; i < 3; i++) assert.equal(m.step(ctx, dt), null);
  assert.equal(m.step(ctx, dt).label, "backed off");
  assert.equal(m.state, "turn");
  for (let i = 0; i < 7; i++) assert.equal(m.step(ctx, dt), null);
  assert.equal(m.step(ctx, dt).label, "turned");
  assert.equal(m.state, "clean");
  assert.deepEqual(m.history, [
    { t: 0.25, from: "clean", to: "backUp", label: "bumped", index: 1 },
    { t: 0.75, from: "backUp", to: "turn", label: "backed off", index: 2 },
    { t: 1.75, from: "turn", to: "clean", label: "turned", index: 3 },
  ]);
  assert.equal(m.time, 1.75);

  // Two arrows are true at once: the earlier one in the list wins.
  ctx.bumper = true;
  ctx.battery = 0.1;
  assert.equal(m.step(ctx, dt).label, "battery low");
  assert.equal(m.state, "dock");
  // The wildcard also leaves "dock" for "dock": at most one arrow per step, every step.
  const before = m.history.length;
  m.step(ctx, dt);
  assert.equal(m.history.length, before + 1);
  assert.equal(m.history[before].from, "dock");

  m.reset();
  assert.equal(m.state, "clean");
  assert.equal(m.time, 0);
  assert.deepEqual(m.history, []);
  m.reset("turn");
  assert.equal(m.state, "turn");
});

test("fsm: dead ends can be found, typos are caught, and the log is bounded", () => {
  const broken = {
    states: ["explore", "stuck"],
    transitions: [{ from: "explore", to: "stuck", when: (c) => c.bumper }],
  };
  assert.equal(sim.transitionsFrom(broken, "explore").length, 1);
  assert.equal(sim.transitionsFrom(broken, "stuck").length, 0, "the missing arrow");
  assert.equal(sim.transitionsFrom(VACUUM, "turn").length, 3);
  const m = sim.createMachine(broken, "explore");
  m.step({ bumper: true }, 1);
  for (let i = 0; i < 100; i++) assert.equal(m.step({ bumper: false }, 1), null);
  assert.equal(m.state, "stuck");
  near(m.timeInState, 100, 1e-9);
  assert.equal(m.history[0].label, "explore → stuck", "a default label");

  assert.throws(() => sim.createMachine(broken, "exploring"), /initial state "exploring"/);
  assert.throws(() => sim.createMachine({ states: ["a"], transitions: [{ from: "a", to: "b", when: () => true }] }, "a"), /goes to "b"/);
  assert.throws(() => sim.createMachine({ states: ["a"], transitions: [{ from: ["a", "c"], to: "a", when: () => true }] }, "a"), /leaves "c"/);
  assert.throws(() => m.reset("nowhere"));

  const flip = sim.createMachine({ states: ["a", "b"], transitions: [{ from: "a", to: "b", when: () => true }, { from: "b", to: "a", when: () => true }] }, "a", { maxHistory: 10 });
  for (let i = 0; i < 35; i++) flip.step(null, 0.1);
  assert.equal(flip.history.length, 10);
  near(flip.history[9].t, 3.5, 1e-9);
  assert.equal(flip.state, "b");
});

test("fsm: a state machine drives the rover out of a corner", () => {
  const world = { bounds: sim.room(2, 2), obstacles: [], start: { x: 0, y: 0, theta: 0.4 }, goals: [] };
  const machine = sim.createMachine(VACUUM, "clean");
  const controller = (robot, t, dt) => {
    machine.step({ battery: 1, bumper: robot.bumper }, dt);
    if (machine.state === "clean") robot.setWheels(0.8, 0.8);
    else if (machine.state === "backUp") robot.setWheels(-0.5, -0.5);
    else robot.setWheels(-0.5, 0.5);
  };
  const run = sim.simulate(world, controller, { duration: 40, sampleEvery: 0 });
  const bumps = machine.history.filter((h) => h.label === "bumped").length;
  assert.ok(bumps >= 4, `it met a wall ${bumps} times and carried on`);
  assert.ok(run.distance > 5, `it kept moving: ${run.distance} m`);
  assert.ok(run.collisions < 60 * 40 * 0.1, "and spent little time pressed against walls");
});

/* ------------------------------------------------ runner ------------------------------------------------ */

const PAD_WORLD = {
  bounds: sim.room(3.2, 2),
  obstacles: [{ kind: "rect", x: 0.1, y: -0.25, w: 0.3, h: 0.9 }],
  goals: [{ id: "pad", x: 1.1, y: 0.45, r: 0.2, label: "Pad" }],
  start: { x: -1.1, y: -0.5, theta: 0 },
};

/** Open-loop: drive a 0.6 m square by the clock. */
const squareByClock = (robot, t) => {
  const phase = t % 3.1;
  if (phase < 2) robot.setWheels(0.6, 0.6);
  else robot.setWheels(-0.2, 0.2);
};

test("runner: simulate is repeatable, samples frames as asked and stops at the goal", () => {
  const follower = sim.pathFollower(sim.planPath(PAD_WORLD, PAD_WORLD.start, PAD_WORLD.goals[0]));
  const options = { duration: 30, noise: { wheelSlip: 0.05, range: 0.02 }, seed: 12 };
  const a = sim.simulate(PAD_WORLD, follower, options);
  const b = sim.simulate(PAD_WORLD, follower, options);
  assert.deepEqual(a, b);
  assert.equal(a.success, true);
  assert.deepEqual(a.reached, ["pad"]);
  assert.ok(a.time < 15, "it stopped as soon as the pad was reached");
  assert.equal(a.frames[0].t, 0);
  near(a.frames[a.frames.length - 1].t, a.time, 1e-12);
  assert.equal(a.frames.length, Math.round(a.time * 60) + 1);
  assert.deepEqual(a.frames[a.frames.length - 1].pose, a.pose);
  assert.ok(a.distance > 2);
  assert.notDeepEqual(sim.simulate(PAD_WORLD, follower, { ...options, seed: 13 }).pose, a.pose);

  const sparse = sim.simulate(PAD_WORLD, follower, { duration: 30, sampleEvery: 10 });
  const steps = Math.round(sparse.time * 60);
  assert.equal(sparse.frames.length, 1 + Math.floor(steps / 10) + (steps % 10 === 0 ? 0 : 1));
  near(sparse.frames[sparse.frames.length - 1].t, sparse.time, 1e-12);
  const lastOnly = sim.simulate(PAD_WORLD, follower, { duration: 30, sampleEvery: 0 });
  assert.equal(lastOnly.frames.length, 1);
  assert.deepEqual(lastOnly.pose, sparse.pose, "with no sensor noise, how often frames are kept does not change the run");
});

test("runner: duration, stopWhen and success rules", () => {
  const sit = () => {};
  const idle = sim.simulate(PAD_WORLD, sit, { duration: 2 });
  near(idle.time, 2, 1e-9);
  assert.equal(idle.frames.length, 121);
  assert.equal(idle.success, false);
  assert.deepEqual(idle.reached, []);
  assert.deepEqual(idle.pose, PAD_WORLD.start);

  const forward = (robot) => robot.setWheels(1, 1);
  const crash = sim.simulate(PAD_WORLD, forward, { duration: 6 });
  assert.equal(crash.success, false);
  assert.ok(crash.collisions > 0);
  near(crash.time, 6, 1e-9);
  const early = sim.simulate(PAD_WORLD, forward, { duration: 6, stopWhen: (robot) => robot.bumper });
  assert.equal(early.collisions, 1, "stopped at first contact");
  assert.ok(early.time < 4);
  const custom = sim.simulate(PAD_WORLD, forward, { duration: 6, success: (robot) => robot.pose.x > -0.5 });
  assert.equal(custom.success, true);
  // A world with no goals cannot be "solved" by default.
  assert.equal(sim.simulate(OPEN, forward, { duration: 1 }).success, false);
  // The controller sees the time before each step, and a fixed step.
  const seen = [];
  sim.simulate(OPEN, (robot, t, dt) => void seen.push([t, dt]), { duration: 0.1, dt: 0.02 });
  assert.equal(seen.length, 5);
  assert.equal(seen[0][0], 0);
  near(seen[4][0], 0.08, 1e-12);
  assert.ok(seen.every(([, dt]) => dt === 0.02));
  assert.equal(sim.simulate(OPEN, sit, { duration: 0 }).frames.length, 1);
});

test("runner: a fleet is repeatable for a seed and differs across seeds", () => {
  const options = { duration: 12.4, sampleEvery: 0, noise: { wheelSlip: 0.03 }, jitter: { wheelBias: 0.01 } };
  const a = sim.fleet(20, OPEN, squareByClock, { ...options, seed: 100 });
  const b = sim.fleet(20, OPEN, squareByClock, { ...options, seed: 100 });
  const c = sim.fleet(20, OPEN, squareByClock, { ...options, seed: 101 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.summary, c.summary);
  assert.equal(a.runs.length, 20);
  assert.equal(a.summary.count, 20);

  // Twenty rovers with slightly different motors do not close the square in the same place.
  const ends = a.runs.map((r) => `${r.pose.x.toFixed(4)},${r.pose.y.toFixed(4)}`);
  assert.equal(new Set(ends).size, 20);
  assert.ok(a.summary.spread > 0.02, `spread ${a.summary.spread} m`);
  let squares = 0;
  for (const r of a.runs) squares += dist(r.pose, a.summary.meanFinal) ** 2;
  near(a.summary.spread, Math.sqrt(squares / 20), 1e-12);
  near(a.summary.meanFinal.x, sim.mean(a.runs.map((r) => r.pose.x)), 1e-12);
  near(a.summary.meanTime, 12.4, 1e-6);
  assert.equal(a.summary.collided, 0);

  // Identical perfect rovers all end in the same place.
  const perfect = sim.fleet(8, OPEN, squareByClock, { duration: 12.4, sampleEvery: 0 });
  near(perfect.summary.spread, 0, 1e-12);
  // More mismatch, more scatter.
  const sloppy = sim.fleet(20, OPEN, squareByClock, { duration: 12.4, sampleEvery: 0, seed: 100, jitter: { wheelBias: 0.05 } });
  const tidy = sim.fleet(20, OPEN, squareByClock, { duration: 12.4, sampleEvery: 0, seed: 100, jitter: { wheelBias: 0.005 } });
  assert.ok(sloppy.summary.spread > 3 * tidy.summary.spread);
  assert.deepEqual(sim.fleet(0, OPEN, squareByClock, { duration: 1 }).summary, { count: 0, successes: 0, successRate: 0, meanFinal: { x: 0, y: 0 }, spread: 0, meanTime: 0, collided: 0 });
});

test("runner: copy i of a fleet is the single run with seed + i, and vary can change anything", () => {
  const options = { duration: 6, sampleEvery: 20, noise: { wheelSlip: 0.05 }, seed: 40 };
  const group = sim.fleet(5, OPEN, squareByClock, options);
  for (let i = 0; i < 5; i++) assert.deepEqual(group.runs[i], sim.simulate(OPEN, squareByClock, { ...options, seed: 40 + i }));

  const tops = [];
  const varied = sim.fleet(6, OPEN, (robot) => robot.setWheels(1, 1), {
    duration: 2,
    sampleEvery: 0,
    jitter: { maxWheelSpeed: 0.1 },
    vary: (i, rng) => {
      tops.push(rng.next());
      return i === 3 ? { controller: () => {}, noise: { wheelBias: 0.5 } } : i === 4 ? { params: { maxWheelSpeed: 0.1 } } : undefined;
    },
  });
  assert.equal(new Set(tops).size, 6, "each copy gets its own random source");
  assert.deepEqual(varied.runs[3].pose, OPEN.start, "copy 3 got a controller that does nothing");
  near(varied.runs[4].distance, 0.1 * 2, 0.02, "copy 4 had its top speed set outright");
  const distances = [0, 1, 2, 5].map((i) => varied.runs[i].distance);
  assert.equal(new Set(distances.map((d) => d.toFixed(4))).size, 4, "the others have slightly different top speeds");
  assert.ok(distances.every((d) => d > 0.6 && d < 1.4));
});

test("runner: every random room is solvable, and the same seed gives the same room", () => {
  const rng = sim.createRng(2026);
  const shapes = new Set();
  for (let i = 0; i < 120; i++) {
    const options = i % 3 === 0 ? { width: 4, height: 3, obstacles: 9 } : i % 3 === 1 ? { obstacles: 7 } : {};
    const world = sim.randomRoom(rng, options);
    assert.equal(world.obstacles.length, options.obstacles ?? 5, "it did not fall back to an empty room");
    assert.equal(world.goals.length, 1);
    assert.equal(world.goals[0].id, "goal");
    near(world.bounds.maxX - world.bounds.minX, options.width ?? 3, 1e-12);
    for (const o of world.obstacles) shapes.add(o.kind);

    // Checked from scratch here, with the planner's own defaults: start and goal stand clear, and a route joins them.
    const rw = sim.packWorld(sim.compileWorld(world));
    for (const spot of [world.start, world.goals[0]]) {
      assert.equal(sim.insideSolid(rw, spot.x, spot.y), false);
      assert.ok(sim.clearanceAt(rw, spot.x, spot.y) >= 0.13);
    }
    assert.ok(dist(world.start, world.goals[0]) >= 0.4 * Math.hypot(options.width ?? 3, options.height ?? 2) - 1e-9, "start and goal are well apart");
    const grid = sim.inflate(sim.gridFromWorld(world, 0.05), 0.13);
    const cells = sim.findPath(grid, sim.cellOf(grid, world.start), sim.cellOf(grid, world.goals[0]), { diagonal: true });
    assert.ok(cells, `room ${i} has no route`);
    // A coarser, independent check with a slimmer margin and no diagonals also finds a way.
    const other = sim.inflate(sim.gridFromWorld(world, 0.04), 0.1);
    assert.ok(sim.findPath(other, sim.nearestFree(other, sim.cellOf(other, world.start)), sim.nearestFree(other, sim.cellOf(other, world.goals[0])), { algorithm: "bfs" }));

    // And the rover can actually drive it.
    const route = sim.planPath(world, world.start, world.goals[0]);
    const run = sim.simulate(world, sim.pathFollower(route), { duration: 90, sampleEvery: 0 });
    assert.equal(run.success, true, `room ${i} was not driven`);
    assert.equal(run.collisions, 0, `room ${i}: the rover touched something`);
  }
  assert.deepEqual([...shapes].sort(), ["circle", "rect"]);

  assert.deepEqual(sim.randomRoom(sim.createRng(5)), sim.randomRoom(sim.createRng(5)));
  assert.notDeepEqual(sim.randomRoom(sim.createRng(5)), sim.randomRoom(sim.createRng(6)));
  const bare = sim.randomRoom(sim.createRng(5), { goal: false, obstacles: 3 });
  assert.deepEqual(bare.goals, []);
  assert.equal(bare.obstacles.length, 3);
  // A room packed so tight that nothing fits still returns something solvable.
  const packed = sim.randomRoom(sim.createRng(5), { width: 1, height: 1, obstacles: 40 });
  assert.equal(packed.goals.length, 1);
  assert.ok(sim.planPath(packed, packed.start, packed.goals[0]));
});

test("runner: a hundred random rooms at once give a success rate", () => {
  const makeRoom = (i, rng) => {
    const world = sim.randomRoom(rng, { obstacles: 6 });
    return { world, controller: sim.pathFollower(sim.planPath(world, world.start, world.goals[0])) };
  };
  const options = { duration: 60, sampleEvery: 0, seed: 7, vary: makeRoom };
  const planned = sim.fleet(100, OPEN, () => {}, options);
  assert.equal(planned.summary.successRate, 1);
  assert.equal(planned.summary.collided, 0);
  assert.ok(planned.summary.meanTime < 20);
  assert.deepEqual(sim.fleet(100, OPEN, () => {}, options).summary, planned.summary);

  // The same rooms with a robot that only drives at the goal: some work, most do not.
  const naive = sim.fleet(100, OPEN, () => {}, {
    ...options,
    duration: 30,
    vary: (i, rng) => {
      const world = sim.randomRoom(rng, { obstacles: 6 });
      return { world, controller: sim.pathFollower([world.start, world.goals[0]]) };
    },
  });
  assert.ok(naive.summary.successRate > 0.05 && naive.summary.successRate < 0.9, `straight-line success rate ${naive.summary.successRate}`);
  assert.equal(naive.summary.successes, naive.runs.filter((r) => r.success).length);
  assert.ok(naive.summary.collided > 0);
});

test("runner: searching a large grid is quick", (t) => {
  const rng = sim.createRng(31);
  const grid = randomGrid(rng, 200, 200, 0.25);
  sim.setBlocked(grid, 0, 0, false);
  sim.setBlocked(grid, 199, 199, false);
  const started = process.hrtime.bigint();
  const search = sim.createSearch(grid, { col: 0, row: 0 }, { col: 199, row: 199 }, { algorithm: "dijkstra", diagonal: true }).run();
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  t.diagnostic(`Dijkstra over a 200 × 200 grid: ${search.expanded} cells in ${ms.toFixed(1)} ms`);
  assert.ok(search.expanded > 10000);
  assert.ok(ms < 500, `took ${ms} ms`);
});
