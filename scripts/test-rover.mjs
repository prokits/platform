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
