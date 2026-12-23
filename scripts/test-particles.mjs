/**
 * Tests for the particle view's model (lesson 7.5): a hidden rover that wanders without touching anything, a
 * cloud of guesses moved, weighed and resampled one press at a time, and the numbers the authoring docs quote.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-particles.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { ParticleRun, fan, GATHERED, ON_ROVER, WOBBLE } = await import("@/components/robot/particle-view/model");
const { COURSE_SCENES } = await import("@/lib/python/course-scenes");
const { createParticles, createRng, compileWorld, resample } = await import("@/lib/sim");

const scene = COURSE_SCENES["particle-room"];
const EVERY_FOURTH = [0, 4, 8, 12, 16, 20, 24, 28, 32];
/** The widget's defaults. */
const setup = (over = {}) => ({
  world: scene.world,
  noise: scene.noise,
  scanner: scene.scanner,
  beams: EVERY_FOURTH,
  count: 300,
  spread: 0.2,
  fresh: 0,
  start: scene.world.start,
  step: 0.25,
  seed: 102,
  ...over,
});
const round = (run) => {
  run.move();
  run.weigh();
  run.resample();
};
const near = (actual, expected, within, what) => assert.ok(Math.abs(actual - expected) <= within, `${what}: ${actual} is not within ${within} of ${expected}`);

test("the living room has a scanner of 36 readings and three things in it", () => {
  assert.equal(scene.scanner, 36);
  assert.deepEqual(scene.world.obstacles.map((o) => o.label), ["Sofa", "Cabinet", "Post"]);
  near(scene.noise.range, 0.01, 1e-12, "range noise");
});

test("three presses make a round: move, weigh, resample", () => {
  const run = new ParticleRun(setup());
  assert.equal(run.count, 300);
  assert.equal(run.next, "move");
  assert.equal(run.scan, null);
  assert.deepEqual([run.press(), run.next, run.round], ["move", "weigh", 0]);
  assert.deepEqual([run.press(), run.next, run.round], ["weigh", "resample", 0]);
  assert.equal(run.scan.length, 36);
  assert.deepEqual([run.press(), run.next, run.round], ["resample", "move", 1]);
});

test("a move takes every guess as far as the wheels say, each with its own small wobble", () => {
  const run = new ParticleRun(setup());
  run.move();
  assert.ok(run.wheels.forward > 0.05 && run.wheels.forward < 0.0626, `a quarter of a second getting up to 0.25 m/s: ${run.wheels.forward}`);
  near(run.wheels.turn, 0, 0.01, "no turn on open floor");
  let sum = 0;
  let different = 0;
  for (let i = 0; i < run.count; i++) {
    const went = Math.hypot(run.particles.x[i] - run.from.x[i], run.particles.y[i] - run.from.y[i]);
    sum += went;
    assert.ok(Math.abs(went - run.wheels.forward) < 6 * WOBBLE.position, `guess ${i} went ${went}`);
    if (Math.abs(went - run.wheels.forward) > 1e-4) different += 1;
  }
  near(sum / run.count, run.wheels.forward, 0.003, "the average guess");
  assert.ok(different > run.count * 0.9, "the wobble differs from guess to guess");
});

test("weighing gives the guesses unequal shares of one whole", () => {
  const run = new ParticleRun(setup());
  assert.equal(run.heaviest, 1 / 300);
  run.move();
  run.weigh();
  const total = run.particles.weight.reduce((a, b) => a + b, 0);
  near(run.heaviest, Math.max(...run.particles.weight) / total, 1e-6, "the heaviest guess's share");
  assert.ok(run.heaviest > 0.1, `one guess in 300 stands out: ${run.heaviest}`);
});

test("a resample copies old guesses exactly, and counts the copies of each", () => {
  const run = new ParticleRun(setup());
  run.move();
  run.weigh();
  run.resample();
  const copies = new Map();
  for (let m = 0; m < run.count; m++) {
    const parent = run.parents[m];
    assert.ok(parent >= 0 && parent < run.count);
    assert.equal(run.particles.x[m], run.from.x[parent]);
    assert.equal(run.particles.y[m], run.from.y[parent]);
    assert.equal(run.particles.theta[m], run.from.theta[parent]);
    assert.equal(run.copy[m], copies.get(parent) ?? 0, "copies of one guess are numbered from 0 in order");
    copies.set(parent, (copies.get(parent) ?? 0) + 1);
  }
  assert.equal(run.kept(), copies.size);
  assert.equal(run.kept(), 6, "the default run keeps six of its 300 guesses at the first resample");
  assert.equal(run.heaviest, 1 / 300, "the weights are equal again");
});

test("fresh guesses are marked as copies of nothing", () => {
  const run = new ParticleRun(setup({ fresh: 15 }));
  round(run);
  assert.equal(Array.from(run.parents).filter((p) => p < 0).length, 15);
  assert.ok(run.kept() <= 285);
});

test("the default run gathers on the rover at round 5 and stays on it", () => {
  const run = new ParticleRun(setup());
  const reach = [];
  const miss = [];
  for (let r = 1; r <= 10; r++) {
    round(run);
    reach.push(run.reach());
    miss.push(run.miss());
  }
  assert.ok(reach.slice(0, 3).every((v) => v > 0.5), `three rounds in, still spread over the room: ${reach.slice(0, 3)}`);
  assert.equal(run.gatheredAt, 5);
  assert.equal(run.landedAt, 5);
  assert.ok(reach[4] < 0.06 && miss[4] < 0.03, `round 5: reach ${reach[4]}, miss ${miss[4]}`);
  assert.ok(miss.slice(5).every((v) => v < 0.03), `it follows the rover afterwards: ${miss.slice(5)}`);
  assert.ok(reach.slice(5).every((v) => v < GATHERED));
});

test("the same seed plays the same run; another seed plays another", () => {
  const play = (seed) => {
    const run = new ParticleRun(setup({ seed }));
    for (let r = 0; r < 3; r++) round(run);
    return [run.reach(), run.miss(), run.kept(), run.rover.pose.x];
  };
  assert.deepEqual(play(102), play(102));
  assert.notDeepEqual(play(102), play(103));
});

test("the hidden rover never touches anything, so its wheels never lie", () => {
  for (const seed of [1, 102]) {
    const run = new ParticleRun(setup({ seed, count: 10, beams: [0] }));
    let turned = 0;
    const cells = new Set();
    for (let r = 0; r < 1200; r++) {
      const before = { ...run.rover.pose };
      run.move();
      const went = Math.hypot(run.rover.pose.x - before.x, run.rover.pose.y - before.y);
      assert.ok(Math.abs(went - Math.abs(run.wheels.forward)) < 0.002, `seed ${seed}, move ${r}: wheels ${run.wheels.forward}, floor ${went}`);
      if (Math.abs(run.wheels.turn) > 0.1) turned += 1;
      cells.add(`${Math.round(run.rover.pose.x * 5)},${Math.round(run.rover.pose.y * 5)}`);
    }
    assert.ok(turned > 100 && turned < 600, `it turns away from things and drives on: ${turned} turning moves`);
    assert.ok(cells.size > 40, `it gets about the room: ${cells.size} patches of floor`);
  }
});

test("with the lesson's own score, 0.10 m, most clouds are sure after one round, and most of those are wrong", () => {
  let atOnce = 0;
  let onRover = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const run = new ParticleRun(setup({ seed, spread: 0.1 }));
    for (let r = 0; r < 5; r++) round(run);
    if (run.gatheredAt === 1) atOnce += 1;
    if (run.reach() < GATHERED && run.miss() < ON_ROVER) onRover += 1;
  }
  assert.ok(atOnce >= 45, `gathered after one round in ${atOnce} of 60`);
  assert.ok(onRover <= 20, `on the rover after five rounds in ${onRover} of 60`);
});

test("fresh guesses rescue a cloud that is sure and wrong", () => {
  const stuck = new ParticleRun(setup({ seed: 2, spread: 0.1 }));
  const rescued = new ParticleRun(setup({ seed: 2, spread: 0.1, fresh: 15 }));
  for (let r = 0; r < 30; r++) {
    round(stuck);
    round(rescued);
  }
  assert.equal(stuck.gatheredAt, 1);
  assert.equal(stuck.landedAt, 0, "without fresh guesses it never reaches the rover");
  assert.ok(stuck.miss() > 0.5, `still ${stuck.miss()} m away`);
  assert.ok(rescued.landedAt >= 10 && rescued.landedAt <= 30, `on the rover at round ${rescued.landedAt}`);
  assert.ok(rescued.miss() < ON_ROVER);
});

test("the reach is the distance from the middle that holds nine guesses in ten", () => {
  const run = new ParticleRun(setup({ count: 100 }));
  run.particles.x.fill(0);
  run.particles.y.fill(0);
  for (let i = 0; i < 5; i++) run.particles.x[i] = 1;
  near(run.reach(), 0.05, 1e-6, "five strays in a hundred do not count");
  for (let i = 5; i < 20; i++) run.particles.x[i] = 1;
  near(run.reach(), 0.8, 1e-6, "twenty do");
});

test("copies of one guess fan out round it, the first on the spot", () => {
  assert.deepEqual(fan(0), { x: 0, y: 0 });
  const spots = Array.from({ length: 50 }, (_, rank) => fan(rank));
  near(Math.hypot(spots[4].x, spots[4].y), 0.008, 1e-9, "the fifth copy is two spacings out");
  near(Math.hypot(spots[49].x, spots[49].y), 0.028, 1e-9, "the fiftieth is seven");
  const apart = [];
  for (let a = 0; a < 50; a++) for (let b = a + 1; b < 50; b++) apart.push(Math.hypot(spots[a].x - spots[b].x, spots[a].y - spots[b].y));
  assert.ok(Math.min(...apart) > 0.003, `no two copies sit on each other: ${Math.min(...apart)}`);
});

test("resample reports where each new particle came from", () => {
  const cw = compileWorld(scene.world);
  const rng = createRng(7);
  const cloud = createParticles(50, cw, rng);
  cloud.weight.fill(0);
  cloud.weight[17] = 1;
  const picked = new Int32Array(50);
  resample(cloud, rng, undefined, picked);
  assert.ok(picked.every((i) => i === 17), "all the weight on one particle: every pick is that one");
  cloud.weight.fill(1 / 50);
  resample(cloud, rng, { fraction: 0.2, world: cw }, picked);
  assert.equal(Array.from(picked).filter((i) => i === -1).length, 10);
  assert.ok(Array.from(picked.slice(0, 40)).every((v, m, all) => m === 0 || v >= all[m - 1]), "low-variance picks never go backwards");
});
