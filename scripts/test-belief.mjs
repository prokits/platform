/**
 * Tests for the belief bars' model (lesson 7.4): a chance for every place in a corridor, a sense update in its
 * two parts, a move that spreads, and the hidden robot whose readings the lesson's numbers come from.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-belief.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { corridor, evenBelief, sense, move, highest, totalOf, hiddenRobot, robotReads, robotMoves, replay, play, moveSlices } = await import("@/components/robot/belief-bars/model");
const { senseUpdate, moveUpdate } = await import("@/lib/sim");

const near = (actual, expected, within, what) => assert.ok(Math.abs(actual - expected) <= within, `${what}: ${actual} is not within ${within} of ${expected}`);
const same = (a, b, what) => a.forEach((v, i) => near(v, b[i], 1e-12, `${what}, place ${i}`));
const two = (v) => (Math.round(v * 100) / 100).toFixed(2);

test("the lesson's corridor: ten places in a loop, doorways at 1, 4, 5 and 8", () => {
  const c = corridor();
  assert.equal(c.places, 10);
  assert.deepEqual(c.doors.flatMap((door, i) => (door ? [i] : [])), [1, 4, 5, 8]);
  assert.equal(c.loop, true);
  same(evenBelief(c), new Array(10).fill(0.1), "even belief");
  near(totalOf(evenBelief(c)), 1, 1e-12, "it adds to 1");
});

test("a doorway reading: multiply to 0.09 and 0.01, a total of 0.42, rescale to 0.21 and 0.02", () => {
  const c = corridor();
  const step = sense(c, evenBelief(c), "doorway");
  assert.deepEqual(step.fits, c.doors);
  near(step.multiplied[1], 0.09, 1e-12, "a doorway place, multiplied");
  near(step.multiplied[0], 0.01, 1e-12, "a wall place, multiplied");
  near(step.total, 0.42, 1e-12, "the total before rescaling");
  near(step.after[1], 0.214, 0.001, "a doorway place");
  near(step.after[0], 0.024, 0.001, "a wall place");
  near(totalOf(step.after), 1, 1e-12, "the bars add to 1 again");
  same(step.after, senseUpdate(evenBelief(c), c.doors, true, 0.9, 0.1), "the same as the simulator's sense update");
  const wall = sense(c, evenBelief(c), "wall");
  near(wall.total, 0.58, 1e-12, "a wall reading's total");
  same(wall.after, senseUpdate(evenBelief(c), c.doors, false, 0.9, 0.1), "a wall reading");
});

test("a move carries every bar one place on and spreads a tenth each way", () => {
  const c = corridor();
  const sensed = sense(c, evenBelief(c), "doorway").after;
  const step = move(c, sensed);
  same(step.after, moveUpdate(sensed, 1, 0.8, 0.1, 0.1, true), "the same as the simulator's move update");
  near(totalOf(step.after), 1, 1e-12, "moving keeps the total");
  assert.equal(step.flows.length, 30);
  for (let i = 0; i < c.places; i++) {
    const out = step.flows.filter((f) => f.from === i).reduce((sum, f) => sum + f.amount, 0);
    near(out, sensed[i], 1e-12, `everything in bar ${i} goes somewhere`);
  }
  assert.deepEqual(step.flows.filter((f) => f.wrapped).map((f) => `${f.from}>${f.to} ${f.part}`), ["8>0 long", "9>0 exact", "9>1 long"]);
  near(step.after[5], 0.195, 0.001, "place 5 after the move");
  near(step.after[2], 0.176, 0.001, "place 2 after the move");
});

test("a corridor with ends: nothing goes round, and chances pile up at the last place", () => {
  const c = corridor(8, [2, 3, 6], false);
  const start = sense(c, evenBelief(c), "doorway").after;
  const step = move(c, start);
  same(step.after, moveUpdate(start, 1, 0.8, 0.1, 0.1, false), "the same as the simulator's move update");
  assert.equal(step.flows.some((f) => f.wrapped), false);
  let belief = start;
  for (let i = 0; i < 40; i++) belief = move(c, belief).after;
  near(belief[7], 1, 1e-6, "everything ends at the far wall");
});

test("lesson 7.4's hidden robot: five readings from place 4 find it at place 8", () => {
  const c = corridor();
  const run = play(c, 4, [], 5);
  const senses = run.steps.filter((s) => s.kind === "sense");
  assert.deepEqual(senses.map((s) => s.reading), ["doorway", "doorway", "wall", "wall", "doorway"]);
  assert.deepEqual(senses.map((s) => `${two(highest(s.after).value)} at ${highest(s.after).place}`), ["0.21 at 1", "0.49 at 5", "0.50 at 6", "0.55 at 7", "0.63 at 8"]);
  assert.equal(run.robot.place, 8);
  // The bar first passes 0.5 on the third reading (0.502) and 0.6 on the fifth: a gate of 0.6 asks for all five.
  assert.equal(senses.findIndex((s) => highest(s.after).value >= 0.5), 2);
  assert.equal(senses.findIndex((s) => highest(s.after).value >= 0.6), 4);
  same(replay(c, ["doorway", "move", "doorway"]).at(-1).after, senses[1].after, "the scripted steps of the lesson give the same bars");
});

test("one wrong reading costs certainty, not the answer", () => {
  const c = corridor();
  const run = play(c, 4, [6], 5);
  const senses = run.steps.filter((s) => s.kind === "sense");
  assert.deepEqual(senses.map((s) => s.reading), ["doorway", "doorway", "doorway", "wall", "doorway"]);
  near(highest(senses[2].after).value, 0.454, 0.001, "the highest bar sags after the wrong reading");
  assert.equal(highest(senses[2].after).place, 5);
  const end = highest(run.belief);
  assert.equal(end.place, 8);
  near(end.value, 0.549, 0.001, "place 8 after five readings");
  assert.equal(senses.every((s) => highest(s.after).value < 0.5) || senses.findIndex((s) => highest(s.after).value >= 0.5) === 4, true);
});

test("the sensor lies only the first time the robot stands at a listed place", () => {
  const c = corridor();
  let robot = hiddenRobot(c, 6);
  const first = robotReads(c, robot, [6]);
  assert.deepEqual([first.reading, first.wrong], ["doorway", true]);
  robot = first.robot;
  const again = robotReads(c, robot, [6]);
  assert.deepEqual([again.reading, again.wrong], ["wall", false]);
  for (let i = 0; i < 4; i++) robot = robotMoves(c, robot);
  assert.equal(robot.place, 0, "four places on from 6 is place 0: the corridor is a loop");
  const ended = corridor(10, [1], false);
  let walker = hiddenRobot(ended, 8);
  for (let i = 0; i < 4; i++) walker = robotMoves(ended, walker);
  assert.equal(walker.place, 9, "a corridor with ends stops the robot at the last place");
});

test("trusting the sensor completely: a wall place drops to 0, and the true place with it", () => {
  const c = corridor();
  const first = sense(c, evenBelief(c), "doorway", 1);
  assert.deepEqual(first.after.map(two), ["0.00", "0.25", "0.00", "0.00", "0.25", "0.25", "0.00", "0.00", "0.25", "0.00"]);
  // With the lesson's wheels the wrong reading at place 6 puts 0 on the true place and 0.85 on place 5.
  const run = play(c, 4, [6], 3, 1);
  assert.equal(run.robot.place, 6);
  assert.equal(run.belief[6], 0);
  near(run.belief[5], 0.85, 0.001, "sure of the wrong place");
  assert.equal(run.steps.some((s) => s.kind === "sense" && s.impossible), false, "a move's spread keeps some place possible");
  // It finds the robot again, because a move spreads chance into the places next door.
  const later = play(c, 4, [6], 5, 1);
  assert.equal(highest(later.belief).place, 8);
});

test("perfect wheels and a trusted sensor: one wrong reading rules out every place", () => {
  const c = corridor(10, [1, 4, 5, 8], true, { exact: 1, short: 0, long: 0 });
  const run = play(c, 4, [6], 3, 1);
  const senses = run.steps.filter((s) => s.kind === "sense");
  assert.deepEqual(senses[1].after.map(two), ["0.00", "0.00", "0.00", "0.00", "0.00", "1.00", "0.00", "0.00", "0.00", "0.00"]);
  assert.equal(senses[2].impossible, true);
  assert.equal(senses[2].total, 0);
  assert.deepEqual(senses[2].after, new Array(10).fill(0), "nothing is left to rescale");
  // And nothing brings a place back: more readings leave every bar at 0.
  const more = sense(c, move(c, senses[2].after).after, "wall", 1);
  assert.equal(more.impossible, true);
});

test("a move drawn part-way: shares start stacked on their own bar and end stacked where they land", () => {
  const c = corridor();
  const before = sense(c, evenBelief(c), "doorway").after;
  const step = move(c, before);
  const stacked = (slices, column, heights, what) => {
    const here = slices.filter((s) => Math.round(column(s)) === s.at).sort((a, b) => a.y - b.y);
    void here;
    for (let i = 0; i < c.places; i++) {
      const pile = slices.filter((s) => column(s) === i).sort((a, b) => a.y - b.y);
      let top = 0;
      for (const s of pile) {
        near(s.y, top, 1e-12, `${what}: a share in column ${i} sits on the one below`);
        top += s.height;
      }
      near(top, heights[i], 1e-12, `${what}: column ${i} is as tall as its bar`);
    }
  };
  const start = moveSlices(step, 0);
  assert.equal(start.length, 30);
  stacked(start, (s) => s.x, before, "at the start");
  assert.equal(start.every((s) => s.apart === 0 && s.trip === 0), true);
  const end = moveSlices(step, 1);
  stacked(end, (s) => s.x % c.places, step.after, "at the end");
  assert.equal(end.every((s) => s.apart === 0 && s.trip === 1), true);
  const middle = moveSlices(step, 0.5);
  assert.equal(middle.every((s) => s.apart === 1), true);
  const exact = middle.find((s) => s.key === "1-exact");
  near(exact.x, 1.5, 1e-9, "half-way through, the share that moves one place is half a place on");
  assert.equal(middle.find((s) => s.key === "1-short").x, 1, "the share that stays does not move");
  near(middle.find((s) => s.key === "1-long").x, 2, 1e-9, "the share that goes two places is a whole place on");
  assert.equal(end.filter((s) => s.wrapped).every((s) => s.x >= c.places), true, "a share going round the join runs off the far end");
});

test("the highest bar is the first place that holds the most", () => {
  assert.deepEqual(highest([0.1, 0.3, 0.3, 0.2]), { place: 1, value: 0.3 });
  assert.deepEqual(highest([0, 0, 0]), { place: 0, value: 0 });
});
