/**
 * The gain map's model: which gains a cell stands for, the lap each pair drives, and the map lesson 5.7 uses.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-gain-map.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { axisValues, gainsAt, scoreCell, isScored, replayOf, bestOf, slowestOf, within, strength, tidy } = await import("@/components/robot/gain-map/model");

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${Number(a).toFixed(4)} is not within ${tol} of ${b}`);
const KP = [1, 2, 3, 4, 6, 8, 12, 16];
const KD = [0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1.2];
const cargo = { rover: "cargo", speed: 0.5, seed: 1 };
const empty = { rover: "standard", speed: 0.5, seed: 1 };

test("an axis is a list of values, or a range cut into even steps", () => {
  assert.deepEqual(axisValues({ gain: "kp", values: KP }), KP);
  assert.deepEqual(axisValues({ gain: "kd", range: [0, 0.4], steps: 5 }), [0, 0.1, 0.2, 0.3, 0.4]);
  assert.deepEqual(gainsAt({ gain: "kp", values: KP }, { gain: "kd", values: KD }, 2, 4), { kp: 3, kd: 0.4 });
  // Either gain may run across.
  assert.deepEqual(gainsAt({ gain: "kd", values: KD }, { gain: "kp", values: KP }, 4, 2), { kp: 3, kd: 0.4 });
  assert.equal(tidy(0.30000000000000004), "0.3");
});

test("a pair is scored by its second lap, once", () => {
  assert.equal(isScored(cargo, 3, 0.4), false);
  const cell = scoreCell(cargo, 3, 0.4);
  near(cell.score, 11.38, 0.03, "kp 3, kd 0.4, second lap");
  near(cell.laps[0], 11.67, 0.03, "first lap");
  assert.equal(cell.left, null);
  assert.equal(isScored(cargo, 3, 0.4), true);
  assert.equal(scoreCell(cargo, 3, 0.4), cell, "the same object the second time");
  // The empty rover is a different rover: its score is kept apart.
  near(scoreCell(empty, 3, 0.4).score, 10.29, 0.03, "the empty rover with the same gains");
});

test("a pair that leaves the tape has no score, and says when it left", () => {
  const cell = scoreCell(cargo, 1, 0);
  assert.equal(cell.score, null);
  assert.ok(cell.left > 1 && cell.left < 3, `left at ${cell.left}`);
});

test("lesson 5.7's map: a broad valley, with every failure at the weak edge", () => {
  const cells = KD.flatMap((kd) => KP.map((kp) => scoreCell(cargo, kp, kd)));
  const best = bestOf(cells);
  near(best.score, 11.26, 0.02, "best lap");
  assert.deepEqual([best.kp, best.kd], [6, 0.8]);
  near(slowestOf(cells), 15.35, 0.05, "slowest lap that still lapped");
  const good = cells.filter((c) => within(c, best, 2));
  assert.equal(good.length, 34, "pairs within 2% of the best");
  assert.ok(good.every((c) => c.kd >= 0.3), "every one of them has a D gain of 0.3 or more");
  const failed = cells.filter((c) => c.score === null).map((c) => `${c.kp}/${c.kd}`);
  assert.deepEqual(failed.sort(), ["1/0", "1/0.1", "1/0.2", "1/0.3", "1/0.4", "2/0"].sort());
  // With no D the best the rover does is weave round in about 12.6 s.
  const noD = bestOf(cells.filter((c) => c.kd === 0));
  near(noD.score, 12.59, 0.05, "best lap with no D");
  assert.equal(noD.kp, 4);
  // The method of the lesson reaches the valley in five tests: kp 1, 2, 3 with no D, then kd 0.2 and 0.4.
  assert.ok(within(scoreCell(cargo, 3, 0.4), best, 2));
  assert.ok(!within(scoreCell(cargo, 3, 0.2), best, 2));
});

test("the replay is the second lap, or the whole run when the rover never got that far", () => {
  const lap = replayOf(cargo, 3, 0.4);
  assert.equal(lap.lost, false);
  near(lap.to - lap.from, 11.38, 0.03, "span");
  near(lap.samples[0].t, lap.from, 0.021, "first sample");
  near(lap.samples.at(-1).t, lap.to, 0.021, "last sample");
  // It starts and ends on the start line, heading along the tape.
  near(lap.samples[0].y, -0.5, 0.03, "starts on the bottom straight");
  near(lap.samples.at(-1).x, 0, 0.02, "ends at the start line");
  const lost = replayOf(cargo, 1, 0);
  assert.equal(lost.lost, true);
  assert.equal(lost.from, 0);
  assert.ok(lost.samples.length > 50);
  // The weave shows in the error: with no D it swings from side to side all lap, with D it does not.
  // Counted as swings from more than half strength one way to more than half the other.
  const swings = (samples) => {
    let count = 0;
    let last = 0;
    for (const p of samples) {
      const side = p.error > 0.5 ? 1 : p.error < -0.5 ? -1 : 0;
      if (side !== 0 && side !== last) {
        if (last !== 0) count++;
        last = side;
      }
    }
    return count;
  };
  assert.ok(swings(replayOf(cargo, 3, 0).samples) >= 20, "kp 3 with no D weaves");
  assert.equal(swings(lap.samples), 0, "kp 3 with kd 0.4 does not");
});

test("colour strength: 1 for the best, 0 for the slowest, and spread out at the fast end", () => {
  assert.equal(strength(11.26, 11.26, 15.35), 1);
  assert.equal(strength(15.35, 11.26, 15.35), 0);
  assert.equal(strength(20, 11.26, 15.35), 0);
  const twoPercent = strength(11.26 * 1.02, 11.26, 15.35);
  assert.ok(twoPercent < 0.8 && twoPercent > 0.7, `a lap 2% off the best is visibly paler (${twoPercent.toFixed(2)})`);
  assert.ok(strength(12, 11.26, 15.35) > strength(13, 11.26, 15.35));
});
