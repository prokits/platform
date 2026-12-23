/**
 * Tests for the state machine view's model (chapter 6): colours for states, the record of a run, and the
 * built-in three-state line follower whose times lesson 6.1 quotes.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-machine.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { StateLog, stateTones, arrowIndex, boxFollower, BOX_FOLLOWER, BUILT_IN } = await import("@/components/robot/state-machine/model");
const { COURSE_SCENES } = await import("@/lib/python/course-scenes");
const { Rover } = await import("@/lib/sim");

const DT = 0.01;
const near = (actual, expected, within, what) => assert.ok(Math.abs(actual - expected) <= within, `${what}: ${actual} is not within ${within} of ${expected}`);

/** Run a built-in machine for `seconds` and return its record and the rover. */
function play(built, seconds, onStep) {
  const scene = COURSE_SCENES[built.scene];
  const rover = new Rover(scene.world, scene.rover, scene.noise, 1);
  const program = built.create();
  const log = new StateLog(built.arrows, built.initial);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const t = i * DT;
    log.feed(t, program.step(rover, t));
    onStep?.(rover, log, t);
    rover.step(DT);
  }
  return { log, rover };
}

test("states with no colour of their own take the unused ones in order", () => {
  assert.deepEqual(stateTones(["a", "b", "c"]), { a: "green", b: "red", c: "orange" });
  assert.deepEqual(stateTones(["a", "b", "c"], { a: "red" }), { a: "red", b: "green", c: "orange" });
  assert.deepEqual(stateTones(["explore", "escape"], { escape: "violet" }), { explore: "green", escape: "violet" });
  const many = stateTones(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  assert.equal(Object.values(many).every(Boolean), true, "more states than colours still get one each");
});

test("a record notes changes, not looks", () => {
  const arrows = [
    { from: "follow", to: "avoid", label: "near" },
    { from: "avoid", to: "follow", label: "clear" },
  ];
  const log = new StateLog(arrows, "follow");
  assert.equal(log.feed(0, "follow"), null);
  assert.equal(log.feed(0.05, "follow"), null);
  assert.deepEqual(log.feed(1, "avoid"), { t: 1, from: "follow", to: "avoid", arrow: 0 });
  log.feed(1.5, "avoid");
  assert.deepEqual(log.feed(2.5, "follow"), { t: 2.5, from: "avoid", to: "follow", arrow: 1 });
  log.tick(4);
  assert.deepEqual(log.bands, [
    { state: "follow", start: 0, end: 1 },
    { state: "avoid", start: 1, end: 2.5 },
    { state: "follow", start: 2.5, end: null },
  ]);
  assert.deepEqual(log.taken, [1, 1]);
  assert.deepEqual([...log.visited], ["follow", "avoid"]);
  assert.equal(log.current, "follow");
  near(log.since, 1.5, 1e-12, "time in the current state");
  assert.equal(log.took("follow", "avoid"), true);
  assert.equal(log.took("avoid", "avoid"), false);
  assert.deepEqual(log.last, { t: 2.5, from: "avoid", to: "follow", arrow: 1 });
});

test("a change the diagram has no arrow for is still recorded", () => {
  const log = new StateLog([{ from: "a", to: "b", label: "go" }], "a");
  log.feed(1, "b");
  const back = log.feed(2, "a");
  assert.equal(back.arrow, -1);
  assert.deepEqual(log.taken, [1]);
  assert.equal(log.changes.length, 2);
  assert.equal(arrowIndex(log.arrows, "a", "b"), 0);
});

test("the built-in follower is lesson 6.1's diagram", () => {
  const built = BUILT_IN["box-on-line"]();
  assert.deepEqual(built.states, ["follow", "back up", "turn around"]);
  assert.deepEqual(built.arrows, [
    { from: "follow", to: "back up", label: "bumper pressed" },
    { from: "back up", to: "turn around", label: "0.5 s passed" },
    { from: "turn around", to: "follow", label: "tape again, after 1 s" },
  ]);
  assert.deepEqual(built.tones, { follow: "green", "back up": "red", "turn around": "orange" });
  assert.equal(built.scene, "box-on-line");
  assert.equal(COURSE_SCENES["box-on-line"].rover.payload, "crate", "the cargo rover");
  assert.equal(BUILT_IN["box-on-line-no-guard"]().arrows[2].label, "tape again");
});

test("it meets the box from the east at 8.8 s and from the west at 29 s, and again at 49 s", () => {
  const { log, rover } = play(boxFollower(), 60);
  const times = log.changes.map((c) => c.t);
  const expected = [8.78, 9.28, 11.38, 29.02, 29.52, 31.6, 49.26, 49.76, 51.88];
  assert.equal(times.length, expected.length, `changes at ${times.map((t) => t.toFixed(2))}`);
  expected.forEach((t, i) => near(times[i], t, 0.06, `change ${i + 1}`));
  assert.deepEqual(log.changes.slice(0, 3).map((c) => `${c.from}>${c.to}`), ["follow>back up", "back up>turn around", "turn around>follow"]);
  assert.deepEqual(log.taken, [3, 3, 3]);
  assert.deepEqual([...rover.reached], ["east", "west"]);
  near(log.changes[1].t - log.changes[0].t, BOX_FOLLOWER.backFor, 0.021, "back up lasts half a second");
});

test("with the cargo rover, backing up for half a second stops the push but moves nothing", () => {
  let touched = null;
  let left = null;
  play(boxFollower(), 12, (rover, log) => {
    if (log.changes.length === 1 && !touched) touched = { ...rover.pose };
    if (log.changes.length === 2 && !left) left = { ...rover.pose };
  });
  near(Math.hypot(left.x - touched.x, left.y - touched.y), 0, 0.005, "distance backed");
});

test("with no guard on the turn it rattles against the box", () => {
  const { log } = play(boxFollower(0), 20);
  assert.ok(log.changes.length >= 30 && log.changes.length <= 45, `${log.changes.length} changes in 20 s`);
  assert.equal(log.changes[2].t - log.changes[1].t < 0.05, true, "the turn ends on the tape it started on");
});
