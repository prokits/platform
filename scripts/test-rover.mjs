/**
 * Tests for the reference rover's motor model, payload and scripted obstacles (src/lib/sim/rover.ts, world.ts,
 * behaviours.ts). The numbers here are the ones the lessons quote, so a failure means a lesson is now wrong.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-rover.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { Rover, PAYLOAD, room, motionOffset, worldAt } = await import("@/lib/sim");
const { createBehaviour } = await import("@/lib/sim/behaviours");
const { COURSE_SCENES } = await import("@/lib/python/course-scenes");

const DT = 0.01;
const LAG = { motorTau: 0.03, brakeTau: 0.01 };
const near = (actual, expected, tolerance, message = "") =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected} ± ${tolerance}, got ${actual}`.trim());

const open = (w = 6, h = 2, start = { x: -2.5, y: 0, theta: 0 }) => ({ bounds: room(w, h), obstacles: [], start });

/** Run a list of [left, right, seconds] wheel commands, then let the rover coast to rest. */
function timed(rover, steps, settle = 1) {
  for (const [left, right, seconds] of steps) {
    rover.setWheels(left, right);
    for (let i = 0; i < Math.round(seconds / DT); i++) rover.step(DT);
  }
  rover.stop();
  for (let i = 0; i < Math.round(settle / DT); i++) rover.step(DT);
}

test("program A stops at 0.495 m empty and 0.40 m with the package", () => {
  const empty = new Rover(open(), LAG);
  timed(empty, [[0.5, 0.5, 2]]);
  near(empty.pose.x - -2.5, 0.495, 0.003, "empty:");
  const loaded = new Rover(open(), { ...LAG, ...PAYLOAD });
  timed(loaded, [[0.5, 0.5, 2]]);
  near(loaded.pose.x - -2.5, 0.4, 0.006, "loaded:");
});

test("the package takes 0.04 m/s off each wheel, and a wheel commanded slower than that does not turn", () => {
  const rover = new Rover(open(), { ...LAG, ...PAYLOAD });
  rover.setWheels(0.5, 0.5);
  for (let i = 0; i < 200; i++) rover.step(DT);
  near(rover.left, 0.21, 1e-6);
  rover.setWheels(1, 1);
  for (let i = 0; i < 200; i++) rover.step(DT);
  near(rover.left, 0.46, 1e-6);
  rover.setWheels(-0.5, -0.5);
  for (let i = 0; i < 200; i++) rover.step(DT);
  near(rover.left, -0.21, 1e-6);
  rover.setWheels(0.06, 0.06);
  for (let i = 0; i < 200; i++) rover.step(DT);
  near(rover.left, 0, 1e-6);
});

test("braking is quicker than speeding up", () => {
  const rover = new Rover(open(), LAG);
  rover.setWheels(1, 1);
  rover.step(DT);
  near(rover.left, 0.5 * (1 - Math.exp(-DT / 0.03)), 1e-9, "after one step up:");
  for (let i = 0; i < 100; i++) rover.step(DT);
  const before = rover.left;
  rover.stop();
  rover.step(DT);
  near(rover.left, before * Math.exp(-DT / 0.01), 1e-9, "after one step of braking:");
});

test("a timed spin of 0.44 s at wheels(-0.5, 0.5) turns about 86 degrees", () => {
  const rover = new Rover(open(), LAG);
  timed(rover, [[-0.5, 0.5, 0.44]]);
  near((rover.pose.theta * 180) / Math.PI, 86, 1.5);
});

test("a stopped wheel is at rest, so a spin after a stop starts both wheels together", () => {
  const rover = new Rover(open(), LAG);
  const drive = (left, right, seconds) => {
    rover.setWheels(left, right);
    for (let k = 0; k < Math.round(seconds / DT); k++) rover.step(DT);
  };
  drive(0.5, 0.5, 1);
  drive(0, 0, 0.5);
  assert.equal(rover.left, 0, "left wheel at rest");
  assert.equal(rover.right, 0, "right wheel at rest");
  const before = { ...rover.pose };
  // The left wheel now turns the other way. It must not lose a step to "braking" from a speed of nothing.
  rover.setWheels(-0.5, 0.5);
  rover.step(DT);
  near(rover.left, -rover.right, 1e-12, "both wheels start at once:");
  drive(-0.5, 0.5, 0.43);
  drive(0, 0, 0.5);
  near(Math.hypot(rover.pose.x - before.x, rover.pose.y - before.y), 0, 1e-9, "a spin on the spot stays on the spot:");
});

test("with brakeTau switched off a rover has one lag for everything, as it always did", () => {
  const rover = new Rover(open(), { motorTau: 0.08, brakeTau: undefined });
  rover.setWheels(1, 1);
  for (let i = 0; i < 50; i++) rover.step(DT);
  rover.stop();
  const before = rover.left;
  rover.step(DT);
  near(rover.left, before * Math.exp(-DT / 0.08), 1e-9);
});

test("a scripted obstacle moves in straight lines between its keys and holds at the end", () => {
  const motion = { keys: [[0, 0, 0], [7, -1.05, 0]] };
  assert.deepEqual(motionOffset(motion, 0), { x: 0, y: 0 });
  near(motionOffset(motion, 3.5).x, -0.525, 1e-12);
  near(motionOffset(motion, 9).x, -1.05, 1e-12);
  const loop = { keys: [[0, 0, 0], [2, 1, 0], [4, 0, 0]], loop: true };
  near(motionOffset(loop, 5).x, 0.5, 1e-12);
  const world = { ...open(), obstacles: [{ kind: "rect", x: 1, y: 0, w: 0.3, h: 0.6, motion }] };
  near(worldAt(world, 7).obstacles[0].x, -0.05, 1e-12);
  const still = open();
  assert.equal(worldAt(still, 3), still, "a world with nothing moving is returned as it is");
});

test("the range sensor sees a sliding box where it is, and the box pushes a parked rover without passing through it", () => {
  // 1.5's sliding box: near face 1.16 m ahead of the rover's front, sliding toward it at 0.15 m/s for 7 s.
  const start = { x: -0.8, y: 0, theta: 0 };
  const front = start.x + 0.09;
  const box = { kind: "rect", x: front + 1.16 + 0.15, y: 0, w: 0.3, h: 0.6, motion: { keys: [[0, 0, 0], [7, -0.15 * 7, 0]] } };
  const world = { bounds: room(3, 1.2), obstacles: [box], start };
  const rover = new Rover(world, LAG);
  near(rover.range(), 1.16, 1e-9, "at the start:");
  for (let i = 0; i < 200; i++) rover.step(DT);
  near(rover.range(), 1.16 - 0.3, 0.002, "after 2 s:");
  for (let i = 0; i < 500; i++) rover.step(DT);
  // After 7 s the box has moved 1.05 m, so its near face is 0.11 m from where the rover's front started: no contact yet.
  assert.equal(rover.collisions, 0);
  near(rover.pose.x, start.x, 1e-9);

  const fast = { ...box, motion: { keys: [[0, 0, 0], [7, -0.2 * 7, 0]] } };
  const pushedWorld = { bounds: room(3, 1.2), obstacles: [fast], start };
  const pushed = new Rover(pushedWorld, LAG);
  for (let i = 0; i < 700; i++) pushed.step(DT);
  assert.ok(pushed.collisions > 0, "the box reached the rover");
  assert.ok(pushed.bumper, "the bumper is pressed while it is pushed");
  const face = pushed.scene.obstacles[0].x - 0.15;
  assert.ok(pushed.pose.x + 0.09 <= face + 1e-6, `the rover is in front of the box face (front ${pushed.pose.x + 0.09}, face ${face})`);
  near(pushed.pose.x + 0.09, face, 0.006, "touching the face:");
  assert.ok(pushed.pose.x < start.x - 0.2, "it was pushed back");
});

test("behaviours look at their sensors at the loop rate and hold the command in between", () => {
  // The first room of the course: 2 m wide, one crate in the middle. Its rover has a distance sensor with a
  // beam 12 degrees either side, so it sees the crate's corner.
  const { world } = COURSE_SCENES["first-room"];
  const BEAM = { ...LAG, rangeBeam: 0.21 };
  const rover = new Rover(world, BEAM);
  const wander = createBehaviour({ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }, 20);
  for (let i = 0; i < 60000; i++) {
    wander.step(rover, rover.time);
    rover.step(DT);
  }
  assert.equal(rover.collisions, 0, "the 20 Hz autopilot never touches anything in 10 minutes");
  near(wander.looks(), 12000, 2, "looks in 10 minutes:");

  const ray = new Rover(world, LAG);
  const single = createBehaviour({ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }, 20);
  for (let i = 0; i < 60000; i++) {
    single.step(ray, ray.time);
    ray.step(DT);
  }
  assert.ok(ray.collisions > 0, "with a single ray it clips a corner sooner or later");

  const slow = new Rover(world, BEAM);
  const blind = createBehaviour({ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }, 1);
  for (let i = 0; i < 6000; i++) {
    blind.step(slow, slow.time);
    slow.step(DT);
  }
  assert.ok(slow.collisions > 0, "at one look a second it drives into things");

  const stopper = new Rover({ bounds: room(4, 1), obstacles: [], start: { x: -1.5, y: 0, theta: 0 } }, LAG);
  const stopAt = createBehaviour({ type: "stop-at", speed: 0.25, distance: 0.3 }, 20);
  for (let i = 0; i < 2000; i++) {
    stopAt.step(stopper, stopper.time);
    stopper.step(DT);
  }
  assert.ok(stopAt.done());
  near(stopper.range(), 0.29, 0.012, "stops about 0.29 m from the wall:");

  const timedRun = new Rover(open(), LAG);
  const program = createBehaviour({ type: "timed", steps: [[0.5, 0.5, 2]] });
  for (let i = 0; i < 400; i++) {
    program.step(timedRun, timedRun.time);
    timedRun.step(DT);
  }
  near(timedRun.pose.x - -2.5, 0.495, 0.003, "timed program A:");
  assert.ok(program.done());
});

test("a rover that touches something scrapes along it instead of sticking", () => {
  // Head-on into the wall: it goes nowhere, and the bumper stays pressed.
  const head = new Rover({ bounds: room(2, 2), obstacles: [], start: { x: 0.8, y: 0, theta: 0 } }, LAG);
  head.setWheels(0.5, 0.5);
  for (let i = 0; i < 200; i++) head.step(DT);
  assert.ok(head.bumper);
  near(head.pose.x, 0.91, 0.002, "stopped at the wall:");
  near(head.pose.y, 0, 1e-9);

  // At 30 degrees to the wall: it keeps its heading, stays against the wall and slides along it at about half speed.
  const glance = new Rover({ bounds: room(4, 2), obstacles: [], start: { x: 0, y: 0.9, theta: Math.PI / 6 } }, LAG);
  glance.setWheels(0.5, 0.5);
  for (let i = 0; i < 200; i++) glance.step(DT);
  assert.ok(glance.bumper);
  near(glance.pose.y, 0.91, 0.002, "against the wall:");
  // wheels(0.5) is 0.25 m/s; along the wall that is 0.25 cos 30, halved by the rubbing, for 2 s.
  near(glance.pose.x, 0.25 * Math.cos(Math.PI / 6) * 0.5 * 2, 0.02, "slid along the wall:");
  near(glance.pose.theta, Math.PI / 6, 1e-9);

  // Clipping a crate's corner on the way past: it rubs round the corner and carries on, bumper released.
  const crate = { kind: "rect", x: 0, y: 0.2, w: 0.3, h: 0.3 };
  const clip = new Rover({ bounds: room(4, 2), obstacles: [crate], start: { x: -0.6, y: -0.02, theta: 0 } }, LAG);
  clip.setWheels(0.5, 0.5);
  let touched = false;
  for (let i = 0; i < 400; i++) {
    clip.step(DT);
    touched ||= clip.bumper;
  }
  assert.ok(touched, "it touched the corner");
  assert.ok(!clip.bumper, "and is clear of it again");
  assert.ok(clip.pose.x > 0.15 + 0.09, `it got past the crate (x ${clip.pose.x})`);
});

// ---------- The distance sensor's models, clock and mistakes (chapter 4) ----------

const steps = (rover, seconds, each) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    rover.step(DT);
    each?.(i);
  }
};

test("a sonar-model sensor agrees with a ray square-on to a wall, and hears nothing from a wall it meets at a slant", () => {
  // A room 6 m by 2 m. Facing along it from 1.5 m short of the end wall, both models read 1.5 m less the body.
  const square = { bounds: room(6, 2), obstacles: [], start: { x: 1.5, y: 0, theta: 0 } };
  near(new Rover(square).range(), 1.41, 0.001, "ray, square-on:");
  near(new Rover(square, { rangeModel: "sonar" }).range(), 1.41, 0.001, "sonar, square-on:");
  // Turned 12 degrees off the long wall, as the rover that drifted in the corridor was: the wall is 78 degrees from square-on.
  const slant = { bounds: room(6, 2), obstacles: [], start: { x: 0, y: 0.7, theta: (12 * Math.PI) / 180 } };
  const ray = new Rover(slant).range();
  // 0.3 m to the side wall along a line 12 degrees off it is 1.44 m from the rover's centre, 1.35 m from its front.
  near(ray, 1.353, 0.002, "the ray sensor reads the wall ahead:");
  assert.equal(new Rover(slant, { rangeModel: "sonar" }).range(), 2, "the sonar reads its maximum: no echo");
  // The sonar keeps a wall to 20 degrees and loses it at 21, the numbers lesson 4.1 quotes.
  const turned = (degrees) => new Rover({ bounds: room(6, 6), obstacles: [], start: { x: 2, y: 0, theta: (degrees * Math.PI) / 180 } }, { rangeModel: "sonar" }).range();
  assert.ok(turned(20) < 2, "heard at 20 degrees");
  assert.equal(turned(21), 2, "lost at 21 degrees");
});

test("something soft swallows the sonar's sound and hides what is behind it, but is still solid and still seen by a ray", () => {
  const cushion = { kind: "rect", x: 0.6, y: 0, w: 0.2, h: 0.4, soft: true };
  const world = { bounds: room(4, 2), obstacles: [cushion], start: { x: 0, y: 0, theta: 0 } };
  near(new Rover(world).range(), 0.41, 0.001, "a ray sensor reads the cushion's face:");
  assert.equal(new Rover(world, { rangeModel: "sonar" }).range(), 2, "the sonar hears nothing, not even the wall 2 m away behind the cushion");
  // Without the cushion the same sonar hears the end wall.
  near(new Rover({ ...world, obstacles: [] }, { rangeModel: "sonar" }).range(), 1.91, 0.001, "no cushion:");
  // Driving into it presses the bumper.
  const rover = new Rover(world, LAG);
  rover.setWheels(1, 1);
  steps(rover, 2);
  assert.ok(rover.bumper, "the rover is pressed against the cushion");
  assert.ok(rover.pose.x < 0.42, `it did not pass through, x = ${rover.pose.x}`);
});

test("glass is invisible to the scanner and plain to the distance sensor", () => {
  const pane = { kind: "wall", a: { x: 0.6, y: -0.5 }, b: { x: 0.6, y: 0.5 }, glass: true };
  const world = { bounds: room(4, 2), obstacles: [pane], start: { x: 0, y: 0, theta: 0 } };
  const rover = new Rover(world);
  near(rover.range(), 0.51, 0.001, "the distance sensor reads the pane:");
  near(new Rover(world, { rangeModel: "sonar" }).range(), 0.51, 0.001, "and so does the sonar:");
  const scan = rover.scan(36);
  near(scan[0], 2, 1e-9, "the scanner looks through it to the end wall, 2 m from the rover's centre:");
  near(scan[9], 1, 1e-9, "and reads the side wall as before:");
  // With no glass about, the scanner reads what the rover collides with.
  near(new Rover({ ...world, obstacles: [{ ...pane, glass: false }] }).scan(36)[0], 0.6, 1e-9, "a plain wall:");
});

test("with a rate, the reading changes that many times a second and holds in between", () => {
  const world = { bounds: room(6, 2), obstacles: [], start: { x: -2.5, y: 0, theta: 0 } };
  const rover = new Rover(world, { ...LAG, rangeMax: 6, rangeRate: 20 });
  rover.setWheels(1, 1);
  const seen = new Set();
  let changes = 0;
  let last = rover.range();
  steps(rover, 1, () => {
    const a = rover.range();
    assert.equal(rover.range(), a, "two calls in the same step agree");
    if (a !== last) changes += 1;
    last = a;
    seen.add(a);
  });
  assert.equal(changes, 20, "twenty new readings in one second");
  // Each reading was true when it was made: the last one is at most one period (2.5 cm at 0.5 m/s) behind.
  const truth = new Rover({ ...world, start: rover.pose }, { rangeMax: 6 }).range();
  assert.ok(last - truth >= -1e-9 && last - truth <= 0.026, `the held reading is ${(last - truth).toFixed(4)} m behind`);
});

test("a late reading describes where the rover was", () => {
  const world = { bounds: room(6, 2), obstacles: [], start: { x: -2.5, y: 0, theta: 0 } };
  const rover = new Rover(world, { ...LAG, rangeMax: 6, rangeLatency: 0.2 });
  rover.setWheels(1, 1);
  steps(rover, 2);
  const truth = new Rover({ ...world, start: rover.pose }, { rangeMax: 6 }).range();
  // At 0.5 m/s, 0.2 s ago the wall was 10 cm further off.
  near(rover.range() - truth, 0.1, 0.002, "the reading is behind by");
});

test("outliers come as often as asked, the rest are true, and a seed repeats them exactly", () => {
  const world = { bounds: room(4, 2), obstacles: [], start: { x: 0.91, y: 0, theta: 0 } };
  const run = (seed) => {
    const rover = new Rover(world, { rangeRate: 20, rangeOutliers: { short: 0.1, dropout: 0.05 } }, {}, seed);
    const readings = [];
    steps(rover, 100, (i) => {
      if (i % 5 === 4) readings.push(rover.range());
      // Read between two readings too: it hears the same one again, and nothing else moves on.
      rover.range();
    });
    return readings;
  };
  const readings = run(3);
  assert.equal(readings.length, 2000);
  const short = readings.filter((r) => r < 0.31).length;
  const dropped = readings.filter((r) => r === 2).length;
  const good = readings.filter((r) => Math.abs(r - 1) < 1e-9).length;
  assert.equal(short + dropped + good, 2000, "every reading is the truth, a false short one, or a missed echo");
  assert.ok(readings.every((r) => r >= 0.03), "a false short reading is never under 3 cm");
  near(short / 2000, 0.1, 0.02, "share of false short readings:");
  near(dropped / 2000, 0.05, 0.015, "share of missed echoes:");
  assert.deepEqual(run(3), readings, "the same seed gives the same readings");
  assert.notDeepEqual(run(4), readings, "another seed gives others");
});

test("a rover with none of this set reads as it always did: fresh, exact, every call", () => {
  const world = { bounds: room(6, 2), obstacles: [], start: { x: -2.5, y: 0, theta: 0 } };
  const rover = new Rover(world, { ...LAG, rangeMax: 6 });
  rover.setWheels(1, 1);
  steps(rover, 1, () => near(rover.range(), 3 - rover.pose.x - 0.09, 1e-9, "range is the true gap:"));
});
