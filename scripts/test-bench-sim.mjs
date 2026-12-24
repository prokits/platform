/**
 * The arm bench running in time (chapter 9, S27 and S28): chapter 9's reference programs, and its likely wrong ones,
 * written here as a learner's Python would drive the simulator, with the numbers the lessons will quote.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-bench-sim.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { BenchSim, BENCH_SIM, feedItems } = await import("@/lib/sim/bench-sim");
const { BENCH_ARM } = await import("@/lib/sim/bench-arm");

const DT = 0.01;
const [L1, L2] = BENCH_ARM.links;
const rad = (degrees) => (degrees * Math.PI) / 180;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${Number(a).toFixed(4)} is not within ${tol} of ${b}`);

/** Lesson 9.2's `ik`. */
const ik = (x, y, elbow) => {
  const d2 = x * x + y * y;
  const c = (d2 - L1 * L1 - L2 * L2) / (2 * L1 * L2);
  if (c < -1 || c > 1) return null;
  const q2 = elbow * Math.acos(c);
  return [Math.atan2(y, x) - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2)), q2];
};

/** What a program has: `sleep`, the arm's calls, and the chapter's `move_straight`, `pick` and `place`. */
const program = (sim) => {
  const sleep = (seconds) => {
    for (let i = 0, n = Math.round(seconds / DT); i < n; i++) sim.step(DT);
  };
  const move_joints = (q) => {
    sim.setJoints(q);
    let steps = 0;
    do {
      sim.step(DT);
      steps += 1;
    } while (!sim.arrived() && steps < 100000);
  };
  const move_straight = (x, y, elbow, speed) => {
    const from = sim.tip();
    const steps = Math.max(1, Math.round(Math.hypot(x - from.x, y - from.y) / (speed * 0.02)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      sim.setJoints(ik(from.x + (x - from.x) * t, from.y + (y - from.y) * t, elbow));
      sleep(0.02);
    }
  };
  const pick = (x, y, { down = 0.06, wait = true, speed = 0.1, descend = "straight" } = {}) => {
    const elbow = x > 0 ? -1 : 1;
    sim.grip(false);
    move_joints(ik(x, y + 0.14, elbow));
    if (descend === "joint") move_joints(ik(x, y + down, elbow));
    else move_straight(x, y + down, elbow, speed);
    sim.grip(true);
    if (wait) sleep(0.2);
    move_straight(x, y + 0.15, elbow, speed);
    return sim.holding();
  };
  const place = (x, y, go = move_joints) => {
    go(ik(x, y + 0.09, x > 0 ? -1 : 1));
    sim.grip(false);
    sleep(0.2);
  };
  return { sleep, move_joints, move_straight, pick, place };
};

const notes = (sim) => sim.events.filter((event) => event.type === "note").map((event) => event.text);
const first = (sim, type) => sim.events.find((event) => event.type === type);
const TABLE = BENCH_ARM.table.y;

test("a joint move turns both joints at once, the further one at 2 rad/s, and arrives together", () => {
  const sim = new BenchSim();
  sim.setJoints([rad(30), rad(-30)]);
  assert.equal(sim.arrived(), false);
  for (let i = 0; i < 26; i++) sim.step(DT);
  // The shoulder has 60° to go and the elbow 30°: halfway through, each has done half.
  near(sim.q[0], rad(60.2), 0.01, "shoulder halfway");
  near(sim.q[1], rad(-14.9), 0.01, "elbow halfway");
  while (!sim.arrived()) sim.step(DT);
  near(sim.t, rad(60) / 2, 0.011, "time");
  near(sim.q[0], rad(30), 1e-9, "shoulder");
  near(sim.q[1], rad(-30), 1e-9, "elbow");
  near(sim.tip().x, 0.15 * Math.cos(rad(30)) + 0.2, 1e-9, "hand");
});

test("a joint sent past its limit stops there, and the console says so once", () => {
  const sim = new BenchSim();
  const { move_joints } = program(sim);
  move_joints([4, -1.5]);
  near(sim.q[0], Math.PI + 0.35, 1e-9, "shoulder");
  near(sim.t, (Math.PI + 0.35 - Math.PI / 2) / 2, 0.011, "it takes as long as the turn to the limit");
  move_joints([Math.PI / 2, 3]);
  near(sim.q[1], 2.6, 1e-9, "elbow");
  move_joints([4, -1.5]);
  move_joints([Math.PI / 2, -3]);
  assert.deepEqual(notes(sim), ["The shoulder can turn from −20° to 200°; it stopped at 200°.", "The elbow can turn from −149° to 149°; it stopped at 149°."]);
  assert.equal(sim.collisions, 0);
});

test("an angle a full turn outside a joint's range is the same pose inside it", () => {
  // The chapter's ik for a point low on the left: atan2 is −170°, and the shoulder comes out near −220°.
  const q = ik(-0.24, -0.04, 1);
  assert.ok(q[0] < BENCH_ARM.limits[0][0], "outside the shoulder's range as a number");
  const sim = new BenchSim();
  program(sim).move_joints(q);
  near(sim.q[0], q[0] + 2 * Math.PI, 1e-9, "the same angle a turn on");
  near(sim.tip().x, -0.24, 1e-6, "hand x");
  near(sim.tip().y, -0.04, 1e-6, "hand y");
  assert.deepEqual(notes(sim), []);
});

test("9.3: the joint move touches the tall box and stops there; the straight line gets down", () => {
  const items = [
    { kind: "box", x: 0.2 },
    { kind: "tall box", x: 0.265 },
  ];
  for (const [start, touch, straight] of [
    [[0.2, 0.15], 0.11, 1.9],
    [[0.2, 0.2], 0.16, 2.4],
  ]) {
    const joint = new BenchSim({ start: ik(...start, -1), items });
    program(joint).move_joints(ik(0.2, -0.04, -1));
    const contact = first(joint, "contact");
    near(contact.t, touch, 0.006, `touch from ${start}`);
    assert.equal(contact.part, "fingers");
    assert.equal(contact.with, "the tall box");
    assert.deepEqual(notes(joint), ["The arm touched the tall box."]);
    assert.equal(joint.collisions, 1);
    assert.equal(joint.arrived(), true, "stopped against the box, the move is over");
    assert.ok(joint.t < touch + 0.03, "it stops at once");
    assert.ok(joint.tip().y > 0.07, "well short of the box on the table");

    const line = new BenchSim({ start: ik(...start, -1), items });
    program(line).move_straight(0.2, -0.04, -1, 0.1);
    near(line.t, straight, 1e-6, `straight from ${start}`);
    near(line.tip().x, 0.2, 1e-4, "x at the end");
    near(line.tip().y, -0.04, 1e-4, "y at the end");
    assert.equal(line.collisions, 0);

    // Asking for the end at every step is the joint move again.
    const wrong = new BenchSim({ start: ik(...start, -1), items });
    const end = ik(0.2, -0.04, -1);
    for (let i = 0; i < 95; i++) {
      wrong.setJoints(end);
      for (let k = 0; k < 2; k++) wrong.step(DT);
    }
    near(first(wrong, "contact").t, touch, 0.006, "touch");
    assert.equal(wrong.collisions, 1, "pressing on counts once");
  }
  // Where it stops from the lower start: the wrist 2 cm right of its line.
  const sim = new BenchSim({ start: ik(0.2, 0.15, -1), items });
  program(sim).move_joints(ik(0.2, -0.04, -1));
  near(sim.tip().x, 0.221, 0.001, "wrist x");
  near(sim.tip().y, 0.075, 0.002, "wrist y");
});

test("9.4: 2 N carried out past 0.30 m is more than the shoulder holds, and it gives way", () => {
  const sim = new BenchSim({ start: ik(0.2, 0.05, -1), holding: "package" });
  const { move_straight, sleep } = program(sim);
  assert.equal(sim.holding(), "red package");
  near(sim.held.bottom, 0.05 - 0.05 - 0.01, 1e-9, "gripped 1 cm above its bottom");
  move_straight(0.34, 0.05, -1, 0.1);
  const gave = first(sim, "gave-way");
  assert.equal(gave.joint, 0);
  near(gave.t, 1.02, 0.011, "when");
  assert.deepEqual(notes(sim), ["The shoulder gave way: holding 2 N 0.30 m out needs more than its 0.6 N·m."]);
  // While the program still pushes the hand out, the shoulder gives a little and recovers: 7 mm low by the move's end.
  near(sim.t, 1.4, 1e-6, "the move's end");
  near(sim.tip().y, 0.043, 0.003, "hand height at the end of the move");
  sleep(1.5);
  near(sim.held.bottom, TABLE, 0.001, "the package is on the table");
  near(sim.tip().x, 0.34, 0.003, "0.34 m out");
  assert.equal(sim.holding(), "red package", "still in the fingers");
  assert.equal(sim.collisions, 0, "an item coming to rest on the table is not a collision");
  assert.equal(sim.arrived(), true);
  // When it came to rest.
  const again = new BenchSim({ start: ik(0.2, 0.05, -1), holding: "package" });
  let landed = null;
  const from = again.tip().x;
  for (let step = 0; step < 300 && landed === null; step++) {
    if (step % 2 === 0 && step < 140) again.setJoints(ik(from + (0.14 * (step / 2 + 1)) / 70, 0.05, -1));
    again.step(DT);
    if (again.held.bottom <= TABLE + 0.0005) landed = again.t;
  }
  near(landed, 1.67, 0.02, "on the table at about 1.7 s");
  // Half the weight is within both limits all the way.
  const can = new BenchSim({ start: ik(0.2, 0.05, -1), holding: "can" });
  program(can).move_straight(0.34, 0.05, -1, 0.1);
  near(can.tip().y, 0.05, 0.001, "a 1 N can is carried level");
  assert.deepEqual(notes(can), []);
});

test("9.5: pick closes 1 cm above the table and lifts what it holds", () => {
  for (const [item, name, seconds] of [
    [{ kind: "box", colour: "red", x: 0.23 }, "red box", 2.76],
    [{ kind: "can", colour: "blue", x: 0.2 }, "blue can", 2.87],
    [{ kind: "box", colour: "yellow", x: 0.26 }, "yellow box", 2.63],
  ]) {
    const sim = new BenchSim({ items: [item] });
    const { pick, sleep } = program(sim);
    assert.equal(pick(item.x, TABLE), name);
    near(sim.t, seconds, 0.011, `${name} picked by`);
    sleep(1);
    assert.equal(sim.holding(), name, "still holding a second later");
    assert.equal(sim.collisions, 0);
    near(sim.held.bottom, TABLE + 0.15 - 0.06, 1e-4, "its bottom 3 cm above the lips' tops");
    assert.deepEqual(notes(sim), []);
  }
});

test("9.5: the likely wrong picks", () => {
  const box = { kind: "box", colour: "red", x: 0.23 };
  const can = { kind: "can", colour: "blue", x: 0.2 };
  // y + 0.05: the rounded fingertips reach the table.
  let sim = new BenchSim({ items: [box] });
  program(sim).pick(0.23, TABLE, { down: 0.05 });
  assert.deepEqual(notes(sim), ["The arm touched the table."]);
  near(first(sim, "contact").t, 1.71, 0.011, "touch");
  assert.equal(sim.collisions, 1);
  // y + 0.10: the fingers close above the box.
  sim = new BenchSim({ items: [box] });
  assert.equal(program(sim).pick(0.23, TABLE, { down: 0.1 }), null);
  assert.equal(first(sim, "closed-on-nothing") !== undefined, true);
  assert.equal(sim.items[0].state, "standing");
  // No wait for the fingers: they finish 2 cm higher, above a box and still on a can.
  sim = new BenchSim({ items: [box] });
  assert.equal(program(sim).pick(0.23, TABLE, { wait: false }), null);
  sim = new BenchSim({ items: [can] });
  assert.equal(program(sim).pick(0.2, TABLE, { wait: false }), "blue can");
  near(sim.held.bottom, sim.tip().y - 0.05 - 0.03, 1e-6, "gripped 3 cm up, 1 cm under its top");
});

test("9.5: a lying bottle squirts out of a low grip, rolls off the table, and holds near its middle", () => {
  const bottle = { kind: "bottle", colour: "blue", x: 0.24 };
  let sim = new BenchSim({ items: [bottle] });
  let run = program(sim);
  assert.equal(run.pick(0.24, TABLE), null);
  near(first(sim, "squirted").t, 1.82, 0.011, "squirts as the fingers finish closing");
  run.sleep(1);
  assert.equal(sim.items[0].state, "off");
  assert.equal(sim.items[0].dropped, true);
  assert.ok(sim.items[0].spin > 5, "it rolled");
  assert.equal(sim.half, 0, "the fingers shut on nothing");
  assert.equal(sim.collisions, 0);
  // 2 cm up, at its middle, the fingers push straight in.
  sim = new BenchSim({ items: [bottle] });
  run = program(sim);
  assert.equal(run.pick(0.24, TABLE, { down: 0.07 }), "blue bottle");
  near(sim.half, 0.02, 1e-9, "fingers on its widest part");
  // On the left of the arm it rolls off the other end.
  sim = new BenchSim({ items: [{ ...bottle, x: -0.24 }] });
  run = program(sim);
  run.pick(-0.24, TABLE);
  run.sleep(1.5);
  assert.equal(sim.items[0].state, "off");
  assert.ok(sim.items[0].x < BENCH_ARM.table.minX);
});

test("closing fingers centre the item, and may touch it", () => {
  const sim = new BenchSim({ items: [{ kind: "box", colour: "red", x: 0.236 }] });
  const { pick, move_straight } = program(sim);
  // The program thinks the box is 6 mm to the left of where it is.
  assert.equal(pick(0.23, TABLE), "red box");
  near(sim.held.x, 0.23, 1e-4, "centred under the wrist");
  move_straight(0.2, 0.05, -1, 0.1);
  assert.equal(sim.collisions, 0);
  assert.deepEqual(notes(sim), []);
  // 2 cm off, a finger comes down on the box instead.
  const off = new BenchSim({ items: [{ kind: "box", colour: "red", x: 0.25 }] });
  assert.equal(program(off).pick(0.23, TABLE), null);
  assert.deepEqual(notes(off), ["The arm touched the box."]);
});

test("a held item touching something is named, and stops the arm", () => {
  const sim = new BenchSim({
    items: [
      { kind: "can", colour: "blue", x: 0.2 },
      { kind: "tall box", x: 0.3 },
    ],
  });
  const { pick, move_straight } = program(sim);
  pick(0.2, TABLE);
  move_straight(0.2, 0.08, -1, 0.1);
  // The can hangs 6 cm under the wrist: at this height its bottom is level with the tall box's top.
  move_straight(0.34, 0.075, -1, 0.1);
  assert.equal(sim.collisions, 1);
  assert.ok(sim.tip().x < 0.3, "stopped short");
  assert.equal(sim.holding(), "blue can");
  assert.match(notes(sim)[0], /touched the tall box\.$/);
});

const drop = (x, y = 0.05, item = { kind: "can", colour: "red", x: 0.23 }, base = "sorting-bench") => {
  const sim = new BenchSim({ base, items: [item] });
  const { pick, move_joints, sleep } = program(sim);
  pick(item.x, TABLE);
  move_joints(ik(x, y, x > 0 ? -1 : 1));
  sim.grip(false);
  sleep(1);
  return sim;
};

test("let go, an item falls straight down: through an opening, off a lip to the side its middle is on, or onto the table", () => {
  const where = (x) => {
    const sim = drop(x);
    const item = sim.items[0];
    assert.equal(sim.collisions, 0, `no touch on the way to ${x}`);
    return item.state === "binned" ? item.bin : `${item.state} ${item.x.toFixed(3)}${item.dropped ? " dropped" : ""}`;
  };
  assert.equal(where(-0.12), "red", "the middle of the red bin");
  assert.equal(where(-0.15), "red", "clipping the red bin's far lip, its middle over the opening");
  assert.equal(where(-0.162), "red", "on the lip the red and blue bins share, nearer the red");
  assert.equal(where(-0.168), "blue", "on the shared lip, nearer the blue");
  assert.equal(where(-0.21), "blue");
  assert.equal(where(-0.3), "yellow");
  // Past the last lip there is table: it lands beside the lip.
  assert.equal(where(-0.343), "standing -0.360 dropped");
  // Over the pad it lands where it is let go.
  assert.equal(where(0.2), "standing 0.200 dropped");
  // A binned item ends under the table top, in the middle third of its bin.
  const sim = drop(-0.15);
  near(sim.items[0].x, -0.14, 1e-9, "pushed inside the lip");
  near(sim.items[0].bottom, TABLE - BENCH_SIM.binDepth, 1e-9, "under the table top");
  assert.equal(first(sim, "landed").where, "bin");
});

test("let go over the pedestal, another item or the table's end", () => {
  // The pedestal is 6 cm wide: an item let go over its edge lands on the table beside it.
  const beside = drop(0.04, 0.12, { kind: "box", colour: "red", x: 0.23 }, "arm-bench");
  assert.equal(beside.items[0].state, "standing");
  near(beside.items[0].x, 0.045, 1e-9, "beside the pedestal");
  assert.equal(beside.items[0].dropped, true);

  const sim = new BenchSim({
    items: [
      { kind: "box", colour: "red", x: 0.25 },
      { kind: "can", colour: "blue", x: 0.15 },
    ],
  });
  const run = program(sim);
  run.pick(0.25, TABLE);
  run.move_straight(0.16, 0.05, -1, 0.1);
  sim.grip(false);
  run.sleep(1);
  near(sim.items[0].x, 0.18, 1e-9, "on the table beside the can, on the side its middle was");
  assert.equal(sim.items[0].bottom, TABLE);

  // A bottle that squirts next to a can stops against it instead of rolling through.
  const blocked = new BenchSim({
    items: [
      { kind: "bottle", colour: "blue", x: 0.2 },
      { kind: "can", colour: "red", x: 0.3 },
    ],
  });
  const push = program(blocked);
  push.pick(0.2, TABLE);
  push.sleep(1);
  assert.equal(blocked.items[0].state, "standing");
  near(blocked.items[0].x, 0.3 - 0.015 - 0.02, 0.003, "against the can");
});

test("the feeder draws its items from the seed", () => {
  const one = feedItems({ seed: 1 });
  assert.equal(one.length, 10);
  assert.deepEqual(feedItems({ seed: 1 }), one, "the same seed, the same items");
  assert.notDeepEqual(feedItems({ seed: 2 }), one);
  for (const seed of [1, 2, 3]) {
    for (const item of feedItems({ seed })) {
      assert.ok(item.kind === "box" || item.kind === "can");
      assert.ok(["red", "blue", "yellow"].includes(item.colour));
      assert.ok(item.x >= 0.2 && item.x <= 0.26, `x ${item.x}`);
      assert.equal(item.x, Number(item.x.toFixed(3)), "whole millimetres");
    }
  }
  assert.equal(feedItems({ seed: 1, count: 4 }).length, 4);
  // The bottle takes one item's place and changes none of the others.
  const withBottle = feedItems({ seed: 1, bottle: 4 });
  assert.deepEqual(withBottle[3], { kind: "bottle", colour: "blue", x: 0.24 });
  assert.deepEqual(
    withBottle.filter((_, i) => i !== 3),
    one.filter((_, i) => i !== 3),
  );
  // The three feeds the project uses.
  const short = (items) => items.map((item) => `${item.colour[0]}${item.kind[0]}${Math.round(item.x * 1000)}`).join(" ");
  assert.equal(short(one), "rc232 yc217 yc226 bc229 bb215 bb204 yb217 rb226 yc218 bb233");
  assert.equal(short(feedItems({ seed: 2 })), "rc217 yc238 bb247 yb212 yb235 yb222 rc255 rb212 yb227 yc214");
  assert.equal(short(feedItems({ seed: 3 })), "rc227 yb229 rb216 rc205 bc248 rc241 yb232 bc201 rc256 bc243");
});

/** Lesson 9.6's sorter. */
const sort = (feed, { options = {}, go } = {}) => {
  const sim = new BenchSim("sorting-bench", { feed });
  const run = program(sim);
  const bins = sim.bins();
  let missed = 0;
  for (let k = 0; k < 10; k++) {
    let seen = sim.look();
    for (let waits = 0; seen === null && waits < 400; waits++) {
      run.sleep(0.05);
      seen = sim.look();
    }
    if (seen === null) break;
    const [colour, , x] = seen;
    if (run.pick(x, TABLE, options) === null) {
      missed += 1;
      continue;
    }
    run.place(...bins[colour], go === "set" ? (q) => sim.setJoints(q) : run.move_joints);
  }
  return { sim, missed, seconds: Number(sim.t.toFixed(1)) };
};

test("the sorting bench: a camera over the pad, three bins, and the next item a second after the last has landed", () => {
  const sim = new BenchSim("sorting-bench", { feed: { seed: 1, count: 2 } });
  const run = program(sim);
  assert.deepEqual(sim.bins(), { red: [-0.12, -0.04], blue: [-0.21, -0.04], yellow: [-0.3, -0.04] });
  assert.deepEqual(sim.look(), ["red", "can", 0.232]);
  assert.equal(sim.waiting, 1);
  assert.equal(run.pick(0.232, TABLE), "red can");
  assert.equal(sim.look(), null, "the pad is empty while the item is in the fingers");
  run.sleep(2);
  assert.equal(sim.look(), null, "and nothing new comes until it has landed");
  run.place(-0.12, -0.04);
  const landed = first(sim, "landed");
  assert.equal(landed.where, "bin");
  assert.equal(landed.bin, "red");
  assert.equal(sim.sorted, 1);
  while (sim.look() === null && sim.t < 20) run.sleep(0.05);
  near(sim.t - landed.t, BENCH_SIM.feedAfter, 0.06, "the next item comes 1 s after the landing");
  assert.deepEqual(sim.look(), ["yellow", "can", 0.217]);
  // Into the wrong bin.
  run.pick(0.217, TABLE);
  run.place(-0.21, -0.04);
  run.sleep(0.5);
  assert.equal(sim.wrong, 1);
  assert.equal(sim.sorted, 1);
  assert.equal(sim.dropped, 0);
  assert.equal(sim.waiting, 0);
  // The arm bench has no camera.
  assert.throws(() => new BenchSim().look(), /There is no camera over a pad in this scene\./);
  assert.equal(new BenchSim().holding(), null);
});

test("9.6: the reference sorts ten of ten on each feed, touching nothing", () => {
  for (const [seed, reference, fast, jointDown] of [
    [1, 62.7, 54.3, 56.6],
    [2, 61.6, 53.2, 55.4],
    [3, 65.5, 57.0, 59.3],
  ]) {
    for (const [what, options, seconds] of [
      ["the reference", {}, reference],
      ["straight moves at 0.20 m/s", { speed: 0.2 }, fast],
      ["a joint move down", { descend: "joint" }, jointDown],
    ]) {
      const { sim, missed, seconds: took } = sort({ seed }, { options });
      assert.equal(sim.sorted, 10, `feed ${seed}, ${what}: sorted`);
      assert.equal(sim.wrong + sim.dropped + missed + sim.collisions, 0, `feed ${seed}, ${what}: nothing wrong, dropped, missed or touched`);
      near(took, seconds, 0.15, `feed ${seed}, ${what}: time`);
    }
  }
});

test("9.6: the bottle squirts out, and the sorter carries on with nine", () => {
  const { sim, missed, seconds } = sort({ seed: 1, bottle: 4 });
  assert.equal(sim.sorted, 9);
  assert.equal(sim.dropped, 1);
  assert.equal(missed, 1);
  assert.equal(sim.collisions, 0);
  near(seconds, 59.3, 0.15, "time");
  assert.equal(sim.items[3].kind, "bottle");
  assert.equal(sim.items[3].state, "off");
});

test("9.6: set_joints in place lets go over the pad, and the same item falls back every time", () => {
  const { sim, missed } = sort({ seed: 1 }, { go: "set" });
  assert.equal(sim.sorted, 0);
  assert.equal(sim.dropped, 1);
  assert.equal(missed, 0);
  assert.equal(sim.items.length, 1, "the feeder waits for an item that is still on the pad");
  assert.equal(sim.items[0].state, "standing");
  assert.ok(sim.events.filter((event) => event.type === "landed").length === 10);
  assert.equal(sim.collisions, 0);
});

test("9.6: elbow −1 over the bins sends the shoulder past its limit", () => {
  const sim = new BenchSim("sorting-bench", { feed: { seed: 1, count: 1 } });
  const run = program(sim);
  run.pick(0.232, TABLE);
  run.move_joints(ik(-0.12, 0.05, -1));
  sim.grip(false);
  run.sleep(1);
  assert.equal(notes(sim)[0], "The shoulder can turn from −20° to 200°; it stopped at 200°.");
  assert.equal(sim.sorted, 0);
  assert.equal(sim.dropped, 1);
  assert.ok(sim.collisions >= 1, "and the upper arm comes down on a bin's lip");
});

test("the same program gives the same run", () => {
  const a = sort({ seed: 2, bottle: 4 });
  const b = sort({ seed: 2, bottle: 4 });
  assert.deepEqual(a.sim.events, b.sim.events);
  assert.deepEqual(a.sim.q, b.sim.q);
  assert.equal(a.seconds, b.seconds);
});
