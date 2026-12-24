/**
 * The package lift as a motor lab, for lessons 5.5 ("The D term") and 5.6 ("The I term"), without a browser: the two
 * scenes, heights said in centimetres, the notes, what two labs under one `storageKey` keep, and every number the
 * two lessons quote. The programs are the ones the development page /dev/tuning shows (src/app/dev/tuning/lift.ts),
 * run by the code lab's real worker: the same Python, the same simulator and the same checks as in the browser.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-lift.mjs
 *
 * The numbers here are what this simulator gives. docs/authoring/codelab.md ("The lift, as built") quotes the same ones.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";

/* ---- the worker, in this process ------------------------------------------------------------------------------ */

const listeners = new Set();
globalThis.self = {
  postMessage: (message) => {
    for (const listener of [...listeners]) listener(message);
  },
  importScripts: () => {},
  loadPyodide: (options) => loadPyodide({ ...options, indexURL: fileURLToPath(new URL("../node_modules/pyodide/", import.meta.url)) }),
  onmessage: null,
};

const { SCENES, SCENE_SUMMARIES, SceneError, resolveScene, resolveWorlds } = await import("@/lib/python/scenes");
const { Recording } = await import("@/lib/python/recording");
const { describeCheck } = await import("@/lib/python/checks");
const { motorShown } = await import("@/lib/python/types");
const { STORAGE_PREFIX, progressIn, readSaved, saveLab, watchSaved } = await import("../src/components/codelab/saved.ts");
const L = await import("../src/app/dev/tuning/lift.ts");
const { Run, measure, LIFT } = await import("../src/components/robot/gain-sweep/model.ts");
await import("@/lib/python/worker");

await new Promise((resolve, reject) => {
  const on = (message) => {
    if (message.type === "ready") {
      listeners.delete(on);
      resolve();
    } else if (message.type === "init-error") reject(new Error(message.message));
  };
  listeners.add(on);
  self.onmessage({ data: { type: "init", baseUrl: "" } });
});

let nextRun = 1;

/** Run a program the way a motor lab would: { outcome, recording, scene }. props: code, scene, checks, notes, maxTime. */
async function runLab(props) {
  const base = resolveScene("motor", props.scene);
  const worlds = resolveWorlds("motor", base, undefined, undefined);
  const runId = nextRun++;
  const recording = new Recording();
  let outcome = null;
  await new Promise((resolve) => {
    const on = (message) => {
      if (message.runId !== runId) return;
      if (message.type === "started") recording.start(message.layout);
      else if (message.type === "batch") recording.append(message);
      else if (message.type === "finished") {
        recording.finish(message.outcome, message.duration);
        outcome = message.outcome;
      } else if (message.type === "done") {
        listeners.delete(on);
        resolve();
      }
    };
    listeners.add(on);
    self.onmessage({ data: { type: "run", runId, code: props.code, scene: worlds[0].scene, worlds, checks: props.checks ?? [], maxTime: props.maxTime ?? 30, target: "sim", toolbox: [], notes: props.notes } });
  });
  return { outcome, recording, scene: worlds[0].scene };
}

/* ---- helpers --------------------------------------------------------------------------------------------------- */

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${Number(a).toFixed(4)} is not within ${tol} of ${b}`);

/**
 * A run's height in cm, read off the recording 100 times a second as the checks read it: the highest point and when,
 * when it came inside 2 mm of 10 cm for good (null if it ended outside), where it ended, and the height at a time.
 */
function shape(run) {
  const points = run.recording.motorSeries(0, run.recording.duration);
  let peak = -Infinity;
  let peakAt = 0;
  let lastOut = -1;
  points.forEach((p, i) => {
    const h = p.y * 2;
    if (h > peak) {
      peak = h;
      peakAt = p.t;
    }
    if (Math.abs(h - 10) > 0.2) lastOut = i;
  });
  const at = (t) => points.reduce((best, p) => (Math.abs(p.t - t) < Math.abs(best.t - t) ? p : best), points[0]).y * 2;
  return { peak, peakAt, settle: lastOut === points.length - 1 ? null : lastOut < 0 ? 0 : points[lastOut + 1].t, final: points[points.length - 1].y * 2, at };
}

const verdicts = (run) => run.outcome.checks.map((check) => check.pass);
const said = (run) => run.outcome.checks.map((check) => check.message);
const printed = (run) => run.recording.console.map((line) => line.text);
/** The notes a run showed. A run with none carries no list at all. */
const noted = (run) => run.outcome.notes ?? [];

const empty = (code, extra = {}) => runLab({ scene: "lift-empty", code, maxTime: 3, checks: L.D_CHECKS, notes: L.D_NOTES, ...extra });
const loaded = (code, extra = {}) => runLab({ scene: "lift-package", code, maxTime: 5, ...extra });

/* ---- the scenes ------------------------------------------------------------------------------------------------ */

test("the two scenes: a 2 cm spool, 6 V at most, the mark at 10 cm, and the package as a load worth 1.5 V", () => {
  const bare = SCENES["lift-empty"];
  const full = SCENES["lift-package"];
  assert.deepEqual(bare.params, { gain: 2.2, tau: 0.25, maxInput: 6, deadband: 0, load: 0 });
  assert.deepEqual(full.params, { gain: 2.2, tau: 0.25, maxInput: 6, deadband: 0, load: 1.5 });
  for (const scene of [bare, full]) {
    assert.equal(scene.kind, "motor");
    assert.equal(scene.mode, "position");
    assert.equal(scene.target, 5);
    assert.equal(scene.tolerance, 0.1);
    assert.equal(scene.visual, "spool");
    assert.deepEqual(scene.shown, { name: "height", unit: "cm", scale: 2 });
    assert.deepEqual(motorShown(scene), scene.shown);
  }
  assert.ok(SCENE_SUMMARIES["lift-empty"].includes("10 cm") && SCENE_SUMMARIES["lift-package"].includes("1.5 V"));
  // An object scene starts from one of them and changes a part: the shaded gap of 5.6's first step.
  const shaded = resolveScene("motor", { base: "lift-package", shade: true });
  assert.equal(shaded.shade, true);
  assert.equal(shaded.params.load, 1.5);
  assert.equal(shaded.title, "The lift, with the package");
  // The scenes that were there before say nothing another way.
  for (const name of ["position-step", "speed-step", "arm-with-gravity"]) assert.equal(motorShown(SCENES[name]), undefined, name);
});

test("a scene's `shown` has to be whole, in position mode, and not the name of a signal the motor already has", () => {
  const bad = (scene, words) => assert.throws(() => resolveScene("motor", scene), (error) => error instanceof SceneError && error.message.includes(words), JSON.stringify(scene));
  bad({ base: "lift-empty", shown: { name: "height", unit: "cm" } }, "needs all three parts");
  bad({ base: "lift-empty", shown: { name: "how high", unit: "cm", scale: 2 } }, "needs all three parts");
  bad({ base: "lift-empty", shown: { name: "angle", unit: "deg", scale: 57.3 } }, "already has a signal of that name");
  bad({ base: "speed-step", shown: { name: "rpm", unit: "rpm", scale: 9.55 } }, 'mode: "position"');
  assert.equal(resolveScene("motor", { base: "position-step", shown: { name: "turn", unit: "deg", scale: 57.2958 } }).shown.unit, "deg");
});

test("motor.MAX_INPUT is the scene's own limit: 6 on the lift, 12 on the bench motor", async () => {
  assert.deepEqual(printed(await runLab({ scene: "lift-empty", code: "print(motor.MAX_INPUT)" })), ["6.0"]);
  assert.deepEqual(printed(await runLab({ scene: "lift-package", code: "print(motor.MAX_INPUT)" })), ["6.0"]);
  assert.deepEqual(printed(await runLab({ scene: "position-step", code: "print(motor.MAX_INPUT)" })), ["12.0"]);
  // A command past the limit is cut to it: the recording holds what the motor was given.
  const run = await runLab({ scene: "lift-empty", code: "motor.set(50)\nsleep(0.5)\nmotor.set(-50)\nsleep(0.5)" });
  const input = run.recording.motorSeries(2, run.recording.duration).map((p) => p.y);
  assert.equal(Math.max(...input), 6);
  assert.equal(Math.min(...input), -6);
});

/* ---- lesson 5.5 ------------------------------------------------------------------------------------------------ */

test("5.5, P only: 1.5 V/cm goes to 12.0 cm and settles at 1.83 s; 0.5 still goes to 10.6 cm and takes 2.03 s", async () => {
  const strong = shape(await empty(L.P_ONLY, { checks: [] }));
  near(strong.peak, 12.02, 0.01, "peak at 1.5");
  near(strong.peakAt, 0.88, 0.011, "when it peaks");
  near(strong.settle, 1.83, 0.011, "settling at 1.5");
  // The D lab with a gain of 0 is the same run.
  const zero = shape(await empty(L.withKd(0)));
  near(zero.peak, strong.peak, 1e-6, "KD = 0");
  near(zero.settle, strong.settle, 1e-6, "KD = 0");
  const gentle = shape(await empty(L.P_ONLY.replace("KP = 1.5", "KP = 0.5"), { checks: [] }));
  near(gentle.peak, 10.64, 0.01, "peak at 0.5");
  near(gentle.settle, 2.03, 0.011, "settling at 0.5");
  const slow = shape(await empty(L.P_ONLY.replace("KP = 1.5", "KP = 0.25"), { checks: [] }));
  assert.ok(slow.peak < 10, "0.25 does not go past");
  near(slow.settle, 2.47, 0.011, "settling at 0.25");
});

test("5.5, the D term: 0.25 peaks at 10.08 cm and settles at 0.88 s; 0.5 crawls in at 1.71 s; 1 and 2 never arrive", async () => {
  const reference = await empty(L.D_SOLUTION);
  const r = shape(reference);
  near(r.peak, 10.08, 0.005, "peak at 0.25");
  near(r.settle, 0.88, 0.011, "settling at 0.25");
  assert.deepEqual(verdicts(reference), [true, true]);
  // The loop ends on the lab's time limit to the hundredth of a second, and ends by itself: the run is over, not cut off.
  assert.deepEqual([reference.outcome.status, reference.recording.duration], ["ok", 3]);
  assert.deepEqual(said(reference), ["Peak overshoot 0.8%.", "Within ±0.2 cm from 0.88 s on."]);
  assert.deepEqual(noted(reference), []);

  const half = await empty(L.withKd(0.5));
  near(shape(half).settle, 1.71, 0.011, "settling at 0.5");
  assert.ok(shape(half).peak < 10, "0.5 does not go past");
  assert.deepEqual(verdicts(half), [true, false]);
  assert.equal(said(half)[1], "The height only stayed within ±0.2 cm of 10 cm from 1.71 s on. It has to get there by 1.3 s.");

  const one = shape(await empty(L.withKd(1)));
  assert.equal(one.settle, null);
  near(one.final, 9.77, 0.01, "where 1.0 is at 3 s");
  const two = await empty(L.withKd(2));
  near(shape(two).final, 8.68, 0.01, "where 2.0 is at 3 s");
  near(10 - shape(two).final, 1.32, 0.01, "how far short 2.0 is at 3 s");
  assert.equal(said(two)[1], "Never got within 0.2 cm of 10 cm. The closest was 8.68 cm.");
  assert.deepEqual(noted(two), ["Too much braking: it was 1.3 cm short at 3 s and still creeping up."]);
});

test("5.5: every gain from 0.20 to 0.37 passes, 0.19 goes over and 0.38 is late", async () => {
  const passes = async (kd) => verdicts(await empty(L.withKd(kd)));
  assert.deepEqual(await passes(0.19), [false, true]);
  for (const kd of [0.2, 0.22, 0.25, 0.3, 0.35, 0.37]) assert.deepEqual(await passes(kd), [true, true], `KD ${kd}`);
  assert.deepEqual(await passes(0.38), [true, false]);
  near(shape(await empty(L.withKd(0.38))).settle, 1.33, 0.011, "settling at 0.38");
  assert.deepEqual(await passes(0.1), [false, true]);
  // Too little: the sentence gives the height and the limit in centimetres.
  assert.equal(said(await empty(L.withKd(0.19)))[0], "Reached 10.34 cm, which is 0.34 cm past 10 cm. The limit is 0.3 cm past (3% of the step).");
  assert.equal(said(await empty(L.withKd(0)))[0], "Reached 12.02 cm, which is 2.02 cm past 10 cm. The limit is 0.3 cm past (3% of the step).");
});

test("5.5, the likely wrong programs: the sign swapped goes to 15.4 cm, and `prev` updated first is P alone", async () => {
  const swapped = await empty(L.D_SIGN_SWAPPED);
  near(shape(swapped).peak, 15.39, 0.01, "peak with the sign swapped");
  assert.deepEqual(verdicts(swapped), [false, false]);
  assert.equal(said(swapped)[0], "Reached 15.39 cm, which is 5.39 cm past 10 cm. The limit is 0.3 cm past (3% of the step).");
  assert.equal(said(swapped)[1], "The height ended at 5.86 cm, which is 4.14 cm away from 10 cm.");
  assert.deepEqual(noted(swapped), ["Peaked at 15.4 cm. While the error shrinks, the D term should pull back, not push."]);
  // A negative gain is the same mistake made another way, and gets the same note.
  assert.deepEqual(noted(await empty(L.withKd(-0.25))), ["Peaked at 15.4 cm. While the error shrinks, the D term should pull back, not push."]);

  const early = await empty(L.D_PREV_EARLY);
  near(shape(early).peak, 12.02, 0.01, "peak with prev updated first");
  near(shape(early).settle, 1.83, 0.011, "settling with prev updated first");
  assert.deepEqual(noted(early), ["Peaked at 12.0 cm: your rate was 0 on every pass. Use `prev` before you update it."]);
  // No note for a gain of 0 (there is no D term to have gone wrong), nor for the gains that only miss.
  for (const kd of [0, 0.1, 0.5]) assert.deepEqual(noted(await empty(L.withKd(kd))), [], `KD ${kd}`);
  assert.deepEqual(noted(await empty(L.withKd(1))), ["Too much braking: it was 0.2 cm short at 3 s and still creeping up."]);
});

test("checks written in centimetres on the scene's own signal decide the same and say the same", async () => {
  for (const code of [L.D_SOLUTION, L.withKd(0), L.withKd(0.5), L.withKd(2), L.D_SIGN_SWAPPED]) {
    const rad = await empty(code);
    const cm = await empty(code, { checks: L.D_CHECKS_CM });
    assert.deepEqual(verdicts(cm), verdicts(rad));
    assert.deepEqual(said(cm), said(rad));
  }
  // Without a label of the lesson's own, the lab writes the label and the hint in centimetres as well.
  const scene = SCENES["lift-empty"];
  const bare = (check) => describeCheck({ ...check, label: undefined }, scene);
  for (const checks of [L.D_CHECKS, L.D_CHECKS_CM]) {
    assert.deepEqual(bare(checks[0]), { label: "Overshoot under 3%", hint: "How far the height goes past 10 cm, as a share of the step." });
    assert.deepEqual(bare(checks[1]), { label: "Height settles at 10 cm by 1.3 s", hint: "It has to stay within ±0.2 cm from then until the program ends." });
  }
  assert.equal(describeCheck({ type: "trace", signal: "angle", stat: "final", near: 5, tolerance: 0.1 }, scene).label, "Final height within ±0.2 cm of 10 cm");
  assert.equal(describeCheck({ type: "trace", signal: "height", stat: "max", max: 10.5 }, scene).label, "Max height at most 10.5 cm");
  // The speed and the input are not the angle: they keep their plain numbers.
  assert.equal(describeCheck({ type: "trace", signal: "input", stat: "abs-max", max: 6 }, scene).label, "Largest motor input at most 6");
});

test("the motor labs that are not the lift read as they did: bare numbers, the same sentences", async () => {
  const code = "KP = 4\nwhile clock() < 3:\n    motor.set(KP * (2 - motor.angle()))\n    sleep(0.02)\n";
  const checks = [
    { type: "overshoot", signal: "angle", target: 2, maxPercent: 5 },
    { type: "settles", signal: "angle", target: 2, tolerance: 0.05, by: 1 },
    { type: "settles", signal: "angle", target: 2, tolerance: 0.05, by: 2.5 },
    { type: "settles", signal: "angle", target: 3, tolerance: 0.05, by: 1 },
    { type: "trace", signal: "angle", stat: "final", near: 2.5, tolerance: 0.05 },
    { type: "trace", signal: "angle", stat: "max", max: 2 },
  ];
  const run = await runLab({ scene: "position-step", code, checks, maxTime: 3 });
  assert.deepEqual(said(run), [
    "Overshot by 36%, reaching 2.73. The limit is 5%.",
    "The angle only stayed within ±0.05 of 2 from 1.87 s on. It has to get there by 1 s.",
    "Within ±0.05 from 1.87 s on.",
    "Never got within 0.05 of 3.00. The closest was 2.73.",
    "Final angle is 2.01, which is 0.49 away from 2.5.",
    "Max angle is 2.73. It should be at most 2.",
  ]);
  const scene = SCENES["position-step"];
  assert.deepEqual(describeCheck(checks[0], scene), { label: "Overshoot under 5%", hint: "How far the angle goes past 2, as a share of the step." });
  assert.deepEqual(describeCheck(checks[1], scene), { label: "Angle settles at 2 by 1 s", hint: "It has to stay within ±0.05 from then until the program ends." });
  assert.equal(describeCheck(checks[4], scene).label, "Final angle within ±0.05 of 2.5");
  // Neither does a run there know a height.
  const note = await runLab({ scene: "position-step", code, notes: [{ when: "hasattr(sim, 'height')", text: "no" }, { when: "True", text: "{sim.angle:.2f}" }] });
  assert.deepEqual(noted(note), ["2.01"]);
  assert.ok(Number.isNaN(run.recording.measure("height")));
  near(run.recording.measure("angle"), 2.01, 0.005, "measure in radians");
});

/* ---- lesson 5.6 ------------------------------------------------------------------------------------------------ */

test("5.6, the package: P 1.5 with D 0.25 stops at 9.0 cm, and P 5 at 9.7 cm after going to 10.4 cm", async () => {
  const sag = shape(await loaded(L.SAG, { maxTime: 4 }));
  near(sag.final, 9.0, 0.005, "where it rests");
  near(sag.peak, 9.07, 0.01, "its highest point");
  assert.equal(sag.settle, null);
  const stiff = shape(await loaded(L.SAG.replace("KP = 1.5", "KP = 5"), { maxTime: 4 }));
  near(stiff.final, 9.7, 0.005, "where P 5 rests");
  near(stiff.peak, 10.44, 0.01, "P 5's peak");
});

test("5.6, task 1: the total closes the gap, after flying to 12.0 cm on a total worth 4.6 V", async () => {
  const run = await loaded(L.I_SOLUTION + '    plot("total", total)\n', { checks: L.I_CHECKS, notes: L.I_NOTES });
  const r = shape(run);
  near(r.peak, 11.97, 0.01, "the peak");
  near(r.peakAt, 1.25, 0.011, "when it peaks");
  near(r.final, 10.08, 0.01, "where it is at 5 s");
  near(r.settle, 3.95, 0.011, "when it is within 2 mm for good");
  assert.deepEqual(verdicts(run), [true]);
  assert.deepEqual(said(run), ["Final height is 10.08 cm."]);
  assert.deepEqual(noted(run), []);
  // The motor is flat out for the first half second.
  const input = run.recording.motorSeries(2, run.recording.duration);
  const full = input.filter((p) => p.y >= 6 - 1e-6);
  near(full[full.length - 1].t, 0.52, 0.011, "the last moment at 6 V");
  assert.ok(input.filter((p) => p.t > 0.011 && p.t <= 0.52).every((p) => p.y >= 6 - 1e-6), "at 6 V all the way to 0.52 s");
  // When the platform first reaches 10 cm the total is worth 4.6 V: three times what the package needs.
  const reached = run.recording.motorSeries(0, run.recording.duration).find((p) => p.y * 2 >= 10).t;
  near(reached, 0.79, 0.011, "when it first reaches 10 cm");
  const totals = run.recording.plots.get("total").filter((p) => p.t <= reached + 1e-9);
  near(totals[totals.length - 1].y, 4.61, 0.01, "the total at that moment, cm x s (KI is 1, so volts too)");
  // Task 2's checks, on task 1's program: it fails both, which is what the prediction in step 9 is about.
  const again = await loaded(L.I_SOLUTION, { checks: L.WINDUP_CHECKS });
  assert.deepEqual(verdicts(again), [false, false]);
  assert.deepEqual(said(again), [
    "Reached 11.97 cm, which is 1.97 cm past 10 cm. The limit is 0.5 cm past (5% of the step).",
    "The height only stayed within ±0.2 cm of 10 cm from 3.95 s on. It has to get there by 2 s.",
  ]);
});

test("5.6, task 1's likely wrong programs: no adding up stays at 9.0 cm, no time step flies to 23.7 cm", async () => {
  const task = (code) => loaded(code, { checks: L.I_CHECKS, notes: L.I_NOTES });
  const flat = await task(L.I_NO_SUM);
  near(shape(flat).final, 9.01, 0.01, "no adding up");
  near(shape(flat).peak, 9.09, 0.01, "its highest point");
  assert.deepEqual(said(flat), ["Final height is 9.01 cm, which is 0.99 cm away from 10 cm."]);
  assert.deepEqual(noted(flat), ["Ended at 9.0 cm: is the total adding up? It was only 0.02 when the run ended."]);
  const reset = await task(L.I_RESET);
  near(shape(reset).final, 9.01, 0.01, "the total set to zero every pass");
  near(shape(reset).peak, 9.09, 0.01, "its highest point");
  assert.deepEqual(noted(reset), ["Ended at 9.0 cm: is the total adding up? It was only 0.02 when the run ended."]);
  const wild = await task(L.I_NO_DT);
  near(shape(wild).peak, 23.73, 0.01, "no time step");
  near(shape(wild).final, 21.94, 0.02, "where it is at 5 s");
  assert.deepEqual(said(wild), ["Final height is 21.94 cm, which is 11.94 cm away from 10 cm."]);
  assert.deepEqual(noted(wild), ["Peaked at 23.7 cm. Each pass should add the error times the 0.02 s the pass lasts."]);
});

test("5.6, task 2: with the condition it peaks at 10.14 cm and settles at 1.05 s", async () => {
  const task = (code) => loaded(code, { checks: L.WINDUP_CHECKS, notes: L.WINDUP_NOTES });
  const run = await task(L.WINDUP_SOLUTION);
  near(shape(run).peak, 10.14, 0.005, "the peak");
  near(shape(run).settle, 1.05, 0.011, "settling");
  assert.deepEqual(verdicts(run), [true, true]);
  assert.deepEqual(said(run), ["Peak overshoot 1.4%.", "Within ±0.2 cm from 1.05 s on."]);
  assert.deepEqual(noted(run), []);
  // It passes task 1's check too: the two labs are one program.
  assert.deepEqual(verdicts(await loaded(L.WINDUP_SOLUTION, { checks: L.I_CHECKS })), [true]);

  // Without abs() it runs the same here, and the lab says what the abs() is for.
  const bare = await task(L.WINDUP_NO_ABS);
  near(shape(bare).peak, shape(run).peak, 1e-9, "no abs()");
  assert.deepEqual(verdicts(bare), [true, true]);
  assert.deepEqual(noted(bare), ["This works here because the command is never at −6 V. Write `abs(command)`, so the total also stops adding up when the motor is flat out the other way."]);
  // A limit tested from both sides needs no abs().
  const both = await task(L.WINDUP_SOLUTION.replace("if abs(command) < motor.MAX_INPUT:", "if -motor.MAX_INPUT < command < motor.MAX_INPUT:"));
  assert.deepEqual([verdicts(both), noted(both)], [[true, true], []]);

  // The old line left in as well.
  const twice = await task(L.WINDUP_BOTH);
  near(shape(twice).peak, 12.17, 0.01, "both lines");
  assert.deepEqual(verdicts(twice), [false, false]);
  assert.deepEqual(noted(twice), ["Your total is updated on two lines. Keep only the one under the `if`."]);
});

test("5.6, task 2: KI from 0.65 to 1.25 passes; 0.5 only arrives at 3.34 s and 1.5 goes to 10.56 cm", async () => {
  const task = (ki) => loaded(L.withKi(ki), { checks: L.WINDUP_CHECKS });
  for (const ki of [0.65, 0.75, 1, 1.2, 1.25]) assert.deepEqual(verdicts(await task(ki)), [true, true], `KI ${ki}`);
  assert.deepEqual(verdicts(await task(0.6)), [true, false]);
  assert.deepEqual(verdicts(await task(1.3)), [true, false]);
  near(shape(await task(0.6)).settle, 2.31, 0.011, "settling at 0.6");
  near(shape(await task(1.3)).settle, 2.06, 0.011, "settling at 1.3");
  near(shape(await task(1.3)).peak, 10.37, 0.05, "the peak at 1.3");
  const slow = await task(0.5);
  near(shape(slow).settle, 3.34, 0.011, "when 0.5 gets within 2 mm");
  assert.equal(said(slow)[1], "The height only stayed within ±0.2 cm of 10 cm from 3.34 s on. It has to get there by 2 s.");
  const strong = await task(1.5);
  near(shape(strong).peak, 10.56, 0.01, "the peak at 1.5");
  assert.deepEqual(verdicts(strong), [false, false]);
});

/* ---- what a lesson's own words can quote ------------------------------------------------------------------------ */

test("in a note or an expr check the height is a number in cm: sim.height, sim.values('height') and the plain angle beside them", async () => {
  const run = await loaded(L.SAG, {
    maxTime: 4,
    checks: [{ type: "expr", python: "abs(sim.height - 9.0) < 0.01 and abs(sim.angle - 4.5) < 0.005 and abs(max(sim.values('height')) - 2 * max(sim.values('angle'))) < 1e-6", label: "one number, two ways" }],
    notes: [{ when: "True", text: "{sim.height:.2f} cm, {sim.angle:.2f} rad, peak {max(sim.values('height')):.2f} cm, {len(sim.trace('height'))} samples, input {sim.input:.2f} V" }],
  });
  assert.deepEqual(verdicts(run), [true]);
  assert.deepEqual(noted(run), ["9.00 cm, 4.50 rad, peak 9.07 cm, 401 samples, input 1.50 V"]);
});

test("a note can ask which checks passed: sim.checks, in the order the lab lists them", async () => {
  const notes = [
    { when: "not sim.checks[0]", text: "went over" },
    { when: "sim.checks[0] and not sim.checks[1] and abs(sim.height - 10) <= 0.2", text: "settled, but late" },
    { when: "sim.checks[0] and not sim.checks[1] and abs(sim.height - 10) > 0.2", text: "never settled" },
    { when: "all(sim.checks)", text: "{len(sim.checks)} of {len(sim.checks)}" },
  ];
  const note = async (kd) => noted(await empty(L.withKd(kd), { notes }));
  assert.deepEqual(await note(0), ["went over"]);
  assert.deepEqual(await note(0.5), ["settled, but late"]);
  assert.deepEqual(await note(2), ["never settled"]);
  assert.deepEqual(await note(0.25), ["2 of 2"]);
});

test("a `fail` text quotes the height in cm: {value} is always a height, and {time} is when", async () => {
  const fail = async (code, check) => said(await empty(code, { checks: [check] }))[0];
  const settles = { type: "settles", signal: "angle", target: 5, tolerance: 0.1, by: 1.3, fail: "[{value}] [{value:1}] [{time}]" };
  // Never inside the band: the closest it came. No moment to name.
  assert.equal(await fail(L.withKd(2), settles), "[8.68] [8.7] []");
  // Ended outside it: where it ended.
  assert.equal(await fail(L.D_SIGN_SWAPPED, settles), "[5.86] [5.9] []");
  // Settled late: where it was when it should have been settled, and when it did settle.
  assert.equal(await fail(L.withKd(0.5), settles), "[9.44] [9.4] [1.7 s]");
  assert.equal(await fail(L.withKd(0.5), { ...settles, signal: "height", target: 10, tolerance: 0.2 }), "[9.44] [9.4] [1.7 s]");
  // Overshoot: the furthest it went, and when.
  const over = { type: "overshoot", signal: "angle", target: 5, maxPercent: 3, fail: "Peaked at {value:1} cm, {time} in." };
  assert.equal(await fail(L.withKd(0), over), "Peaked at 12.0 cm, 0.9 s in.");
  // A trace check: the number it measured.
  assert.equal(await fail(L.withKd(2), { type: "trace", signal: "angle", stat: "final", near: 5, tolerance: 0.1, fail: "Ended at {value:1} cm." }), "Ended at 8.7 cm.");
  // On a motor with no unit of its own the numbers are the signal's own, as before.
  const bench = await runLab({ scene: "position-step", code: "motor.set(3)\nsleep(1)\n", checks: [{ type: "overshoot", signal: "angle", target: 2, maxPercent: 5, fail: "{value}" }] });
  assert.equal(said(bench)[0], "4.98");
});

test("measure hands the height back in cm, by either name", async () => {
  const run = await loaded(L.SAG, { maxTime: 4 });
  const shown = motorShown(run.scene);
  near(run.recording.measure("angle", shown), 9.0, 0.005, "measure angle, in the lift");
  near(run.recording.measure("height", shown), 9.0, 0.005, "measure height");
  near(run.recording.measure("angle"), 4.5, 0.003, "without the scene's unit it is radians");
  near(run.recording.measure("plot:height", shown), 9.0, 0.005, "the program's own plot");
  near(run.recording.measure("time", shown), 4, 1e-6, "seconds");
});

/* ---- the lab and <GainSweep plant="lift"> ----------------------------------------------------------------------- */

test("the lab and GainSweep's lift are one motor: the same gains give the same run, pass for pass", async () => {
  // The lab's own program, written as GainSweep's controller is: the sum is used in the pass that adds to it.
  const pid = ({ kp, kd = 0, ki = 0, until }) =>
    `KP = ${kp}\nKD = ${kd}\nKI = ${ki}\nprev = 10 - motor.angle() * 2\ntotal = 0\nwhile clock() < ${until}:\n    error = 10 - motor.angle() * 2\n    rate = (error - prev) / 0.02\n    command = KP * error + KD * rate + KI * total\n    if abs(command) < motor.MAX_INPUT:\n        total = total + error * 0.02\n    command = KP * error + KD * rate + KI * total\n    motor.set(command)\n    prev = error\n    sleep(0.02)\n`;
  for (const [gains, payload] of [
    [{ kp: 1.5 }, false],
    [{ kp: 0.5 }, false],
    [{ kp: 1.5, kd: 0.25 }, false],
    [{ kp: 1.5, kd: 0.5 }, false],
    [{ kp: 1.5, kd: 1 }, false],
    [{ kp: 1.5, kd: 0.25 }, true],
    [{ kp: 5, kd: 0.25 }, true],
    [{ kp: 1.5, kd: 0.25, ki: 1 }, true],
    [{ kp: 1.5, kd: 0.25, ki: 0.5 }, true],
    [{ kp: 1.5, kd: 0.25, ki: 2 }, true],
  ]) {
    const until = payload ? 4 : 3;
    const lab = await runLab({ scene: payload ? "lift-package" : "lift-empty", code: pid({ ...gains, until }), maxTime: until });
    const sweep = new Run("lift", { kp: 0, ki: 0, kd: 0, ...gains }, { payload }).finish();
    const what = JSON.stringify(gains) + (payload ? " with the package" : "");
    // GainSweep notes the height down once a pass, every 0.02 s; the lab records 100 frames a second. Compare where both have one.
    let worst = 0;
    for (const sample of sweep.samples) worst = Math.max(worst, Math.abs(sample.y - lab.recording.at(Math.round(sample.t * 100), 0) * LIFT.cmPerRad));
    assert.ok(worst < 2e-3, `${what}: the two runs differ by ${worst.toFixed(5)} cm somewhere`);
    // So the numbers the guide quotes for GainSweep are the lab's, to within one pass of the loop.
    const m = measure(sweep);
    const s = shape(lab);
    near(m.peak, s.peak, 0.005, `${what}: peak`);
    if (m.settle === null) assert.equal(s.settle, null, `${what}: settles in one and not the other`);
    else near(m.settle, s.settle, 0.0101, `${what}: settling time`);
  }
});

test("where the lessons' own program differs from GainSweep's: it uses last pass's total, which is 0.01 cm and 0.01 s", async () => {
  const lab = shape(await loaded(L.WINDUP_SOLUTION.replace("clock() < 5", "clock() < 4"), { maxTime: 4 }));
  const m = measure(new Run("lift", { kp: 1.5, ki: 1, kd: 0.25 }, { payload: true }).finish());
  near(lab.peak, 10.138, 0.002, "the lab's peak");
  near(m.peak, 10.13, 0.002, "GainSweep's peak");
  near(lab.settle, 1.05, 0.0101, "the lab's settling time");
  near(m.settle, 1.04, 0.0101, "GainSweep's settling time");
});

/* ---- two labs, one program -------------------------------------------------------------------------------------- */

test("two labs under one storageKey share the program and the log, and each keeps its own runs, hints and pass", () => {
  const store = new Map();
  globalThis.window = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  const key = STORAGE_PREFIX + "the-i-term-lift";
  const heard = { one: 0, two: 0 };
  const one = () => (heard.one += 1);
  const two = () => (heard.two += 1);
  const stop = [watchSaved(key, one), watchSaved(key, two)];
  const record = () => JSON.parse(store.get(key));

  // Task 1 is edited, fails twice, opens a hint, then passes. Task 2 is told each time the program changes.
  saveLab(key, "task-1", { code: "total = total + error", starter: "total = ___" }, { failed: 2, hints: 1 }, one);
  assert.deepEqual(heard, { one: 0, two: 1 });
  saveLab(key, "task-1", { code: "total = total + error * 0.02", starter: "total = ___" }, { failed: 2, hints: 1, passed: true }, one);
  assert.deepEqual(heard, { one: 0, two: 2 });
  assert.deepEqual(record(), { code: "total = total + error * 0.02", others: { "task-1": { failed: 2, hints: 1, passed: true } } });
  // Task 2 opens with that program, and with nothing of task 1's progress.
  assert.equal(readSaved(key).code, "total = total + error * 0.02");
  assert.deepEqual(progressIn(readSaved(key), key, "task-2"), {});
  assert.deepEqual(progressIn(readSaved(key), key, "task-1"), { failed: 2, hints: 1, passed: true });

  // Task 2's starter is task 1 solved, which is what the learner wrote: saving from task 2 keeps the program in the record.
  saveLab(key, "task-2", { code: "total = total + error * 0.02", starter: "total = total + error * 0.02" }, { failed: 1 }, two);
  assert.equal(record().code, "total = total + error * 0.02");
  // Nothing shared changed, so task 1 is not told.
  assert.deepEqual(heard, { one: 0, two: 2 });
  assert.deepEqual(record().others, { "task-1": { failed: 2, hints: 1, passed: true }, "task-2": { failed: 1 } });

  // An edit in task 2 is task 1's program too.
  saveLab(key, "task-2", { code: "if abs(command) < 6: total = total + error * 0.02", starter: "total = total + error * 0.02" }, { failed: 1, passed: true }, two);
  assert.deepEqual(heard, { one: 1, two: 2 });
  assert.equal(readSaved(key).code, "if abs(command) < 6: total = total + error * 0.02");
  assert.deepEqual(progressIn(readSaved(key), key, "task-1"), { failed: 2, hints: 1, passed: true });
  assert.deepEqual(progressIn(readSaved(key), key, "task-2"), { failed: 1, passed: true });

  // Back to its own starter in task 1: the record holds no program, and each lab shows its own starter. The progress stays.
  saveLab(key, "task-1", { code: "total = ___", starter: "total = ___" }, { failed: 2, hints: 1, passed: true }, one);
  assert.equal(readSaved(key).code, undefined);
  assert.deepEqual(heard, { one: 1, two: 3 });
  assert.deepEqual(Object.keys(record().others).sort(), ["task-1", "task-2"]);

  // A lab the record is named after (lesson 5.3's first lab) keeps its progress at the top, as a lab alone always has.
  const hold = STORAGE_PREFIX + "drive-straight-hold";
  saveLab(hold, "drive-straight-hold", { code: "KP = 5", starter: "KP = ___", log: [{ n: 1 }] }, { failed: 1, passed: true }, one);
  assert.deepEqual(JSON.parse(store.get(hold)), { code: "KP = 5", log: [{ n: 1 }], failed: 1, passed: true });
  saveLab(hold, "drive-straight-knock", { code: "KP = 5", starter: "KP = ___", log: [{ n: 1 }, { n: 2 }] }, { hints: 2 }, two);
  assert.deepEqual(JSON.parse(store.get(hold)), { code: "KP = 5", log: [{ n: 1 }, { n: 2 }], failed: 1, passed: true, others: { "drive-straight-knock": { hints: 2 } } });
  assert.deepEqual(progressIn(readSaved(hold), hold, "drive-straight-hold"), { failed: 1, passed: true, hints: undefined });
  assert.deepEqual(progressIn(readSaved(hold), hold, "drive-straight-knock"), { hints: 2 });

  // A lab under the key that keeps no log of its own leaves the log alone.
  saveLab(hold, "no-log", { code: "KP = 6", starter: "KP = ___", log: "keep" }, {}, two);
  assert.deepEqual([JSON.parse(store.get(hold)).code, JSON.parse(store.get(hold)).log], ["KP = 6", [{ n: 1 }, { n: 2 }]]);

  // A lab alone, untouched, with nothing to remember, leaves nothing behind.
  const alone = STORAGE_PREFIX + "alone";
  saveLab(alone, "alone", { code: "x = 1", starter: "x = 1" }, {}, one);
  assert.equal(store.has(alone), false);
  saveLab(alone, "alone", { code: "x = 2", starter: "x = 1" }, { failed: 1 }, one);
  assert.deepEqual(JSON.parse(store.get(alone)), { code: "x = 2", failed: 1 });
  saveLab(alone, "alone", { code: "x = 1", starter: "x = 1" }, {}, one);
  assert.equal(store.has(alone), false);

  for (const off of stop) off();
  delete globalThis.window;
});
