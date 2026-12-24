/**
 * Chapter 7, "Where am I?", without a browser: `task`, the believed pose, dots and clouds on the stage, the estimate
 * check, labs with no robot, the rover a lesson drives, random starts and pickups, the drifting gyro, the tiles, the
 * chapter's rooms, and the numbers its lessons quote. The programs are the ones the development page /dev/where-am-i
 * shows (src/app/dev/where-am-i/programs.ts), run by the code lab's real worker: the same Python, the same simulator
 * and the same checks as in the browser.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-where-am-i.mjs
 *
 * The numbers here are what this simulator gives. docs/authoring/where-am-i-labs.md quotes the same ones, and writes
 * out the same labs: the last tests hold the two together.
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

const sim = await import("@/lib/sim");
const { createRng, Rover, MapScanner, OpenFloor } = sim;
const scenes = await import("@/lib/python/scenes");
const { resolveScene, resolveWorlds, withRover, checkNumbers } = scenes;
const { Recording } = await import("@/lib/python/recording");
const { COURSE_TOOLBOX } = await import("@/lib/python/course-toolbox");
const { resolveToolbox, toolboxImports } = await import("@/lib/python/toolbox");
const programs = await import("@/app/dev/where-am-i/programs");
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

/** Run a program the way a lab would. One entry for each world: { label, outcome, recording, scene, ms }. */
async function runLab(props) {
  const kind = props.kind ?? "rover";
  const worlds = props.worlds ?? resolveWorlds(kind, withRover(resolveScene(kind, props.scene), props.rover), props.variants, props.noise);
  const { entries } = resolveToolbox(toolboxImports(props.code), props.lesson ?? null, {}, COURSE_TOOLBOX);
  const runId = nextRun++;
  const takes = worlds.map(() => new Recording());
  const out = worlds.map((world) => ({ label: world.label, outcome: null, recording: null, scene: world.scene, ms: 0 }));
  let since = performance.now();
  await new Promise((resolve) => {
    const on = (message) => {
      if (message.runId !== runId) return;
      if (message.type === "started") takes[message.world].start(message.layout);
      else if (message.type === "batch") takes[message.world].append(message);
      else if (message.type === "finished") {
        takes[message.world].finish(message.outcome, message.duration);
        const now = performance.now();
        Object.assign(out[message.world], { outcome: message.outcome, recording: takes[message.world], ms: now - since });
        since = now;
      } else if (message.type === "done") {
        listeners.delete(on);
        resolve();
      }
    };
    listeners.add(on);
    self.onmessage({
      data: { type: "run", runId, code: props.code, scene: worlds[0].scene, worlds, checks: props.checks ?? [], maxTime: props.maxTime ?? 60, target: props.target ?? "sim", toolbox: entries, notes: props.notes, saves: props.saves },
    });
  });
  return out;
}

const run = async (props) => (await runLab(props))[0];
/** What a run printed, as lines. */
const printed = (take) => take.recording.console.filter((line) => line.stream === "stdout").map((line) => line.text.replace(/\n$/, "")).join("\n").split("\n");
const near = (value, want, room, what) => assert.ok(Math.abs(value - want) <= room, `${what}: ${value}, not ${want} ± ${room}`);

/* ---- task ----------------------------------------------------------------------------------------------------- */

test("task.start is where the rover starts, in the room's frame", async () => {
  const take = await run({ scene: "dock-room", code: "print(task.start)\nfrom setpoint import task as t\nprint(t.start == robot.pose())" });
  assert.deepEqual(printed(take), ["(-0.85, -0.65, 0.5)", "True"]);
});

test("task.scan_at gives what robot.scan gives without noise, from anywhere", async () => {
  const code = `
pose = robot.pose()
seen = robot.scan()
told = task.scan_at(pose)
print(len(seen), len(told))
print(max(abs(a - b) for a, b in zip(seen, told)) < 1e-9)
print(set(task.scan_at((9.0, 9.0, 0.0))))
print(set(task.scan_at((0.50, 0.70, 0.0))))
`;
  const take = await run({ scene: { base: "particle-room", noise: { range: 0 } }, code });
  assert.deepEqual(printed(take), ["36 36", "True", "{0.0}", "{0.0}"], "outside the walls and inside the sofa every reading is 0");
});

test("a MapScanner agrees with the rover's own scanner in every room of the chapter", () => {
  for (const name of ["dock-room", "station-loop", "particle-room"]) {
    const { world, params, scanner } = resolveScene("rover", name);
    const beams = scanner || 36;
    const floor = new OpenFloor(world);
    const map = new MapScanner(world, beams, 2);
    const rng = createRng(3);
    const out = new Float64Array(beams);
    for (let i = 0; i < 200; i++) {
      const pose = floor.pose(rng);
      map.scanAt(pose.x, pose.y, pose.theta, out);
      const seen = new Rover({ ...world, start: pose }, { ...params, rangeMax: 2 }).scan(beams);
      for (let k = 0; k < beams; k++) near(out[k], seen[k], 1e-9, `${name} beam ${k}`);
    }
  }
});

test("task.random_pose is on open floor, 0.15 m from anything, and the same every run", async () => {
  const code = "for i in range(300):\n    print(*task.random_pose())";
  const [a, b] = [await run({ scene: "particle-room", code }), await run({ scene: "particle-room", code })];
  assert.deepEqual(printed(a), printed(b));
  const poses = printed(a).map((line) => line.split(" ").map(Number));
  assert.equal(poses.length, 300);
  const floor = new OpenFloor(a.scene.world);
  for (const [x, y, theta] of poses) {
    assert.ok(floor.isOpen(x, y), `(${x}, ${y}) is not on open floor`);
    assert.ok(Math.abs(theta) <= Math.PI);
  }
  const seeded = await run({ scene: "particle-room", code, variants: [{ label: "Seed 2", seed: 2 }] });
  assert.notDeepEqual(printed(seeded), printed(a), "another seed, other poses");
});

test("asking for random poses and scans changes nothing else about a run", async () => {
  const drive = (extra) => `import random\nfor i in range(50):\n${extra}    robot.drive(0.2, 0.4)\n    sleep(0.1)\n    print(robot.scan()[0], random.random())`;
  const plain = await run({ scene: "particle-room", code: drive("") });
  const asked = await run({ scene: "particle-room", code: drive("    task.scan_at(task.random_pose())\n") });
  assert.deepEqual(printed(asked), printed(plain));
});

test("what task says when it is used wrongly", async () => {
  const say = async (code, props = {}) => (await run({ scene: "particle-room", code, ...props })).outcome.error?.message;
  assert.equal(await say("task.start = (0, 0, 0)"), "task values are given by the lesson and cannot be changed.");
  assert.equal(await say("del task.start"), "task values are given by the lesson and cannot be changed.");
  for (const wrong of ["(0, 0)", "0.5", "None", '("a", 1, 2)', '"abc"', "(1, 2, 3, 4)", '(float("nan"), 0, 0)', "([1], 0, 0)"]) {
    assert.equal(await say(`task.scan_at(${wrong})`), "scan_at needs a pose: (x, y, theta).", wrong);
  }
  assert.match(await say("task.scan_at()"), /task\.scan_at\(pose\)/);
  assert.match(await say("task.scan(1)"), /task has no|scan_at/);
  assert.match(await say("task.start", { kind: "motor", scene: "position-step" }), /This lab has no rover/);
});

/* ---- the believed pose ---------------------------------------------------------------------------------------- */

const { beliefOf, estimatesOf, gapsOf, ghostAt } = await import("@/lib/python/belief");
const series = (...pairs) => ({ t: pairs.map((p) => p[0]), v: pairs.map((p) => p[1]) });

test("est_x, est_y and est_theta make one estimate for each moment they were plotted", () => {
  const x = series([0.05, 1], [0.1, 2], [0.1, 3]);
  const y = series([0.05, 10], [0.1, 20]);
  assert.deepEqual(estimatesOf(x, y, null), [{ t: 0.05, x: 1, y: 10, theta: null }, { t: 0.1, x: 3, y: 20, theta: null }]);
  assert.equal(estimatesOf(x, y, series([0.1, 0.5]))[1].theta, 0.5);
  assert.deepEqual(estimatesOf(x, null, null), []);
  const gaps = gapsOf([{ t: 0, x: 0.03, y: 0.04, theta: Math.PI * 2 + 0.1 }], () => ({ x: 0, y: 0, theta: 0 }));
  near(gaps[0].gap, 0.05, 1e-9, "the gap");
  near(gaps[0].heading, 0.1, 1e-9, "a heading a whole turn round is the same heading");
});

test("the ghost glides between estimates and jumps when the program changes its mind", () => {
  const steady = [{ t: 0, x: 0, y: 0, theta: 3.1 }, { t: 0.25, x: 0.06, y: 0, theta: -3.1 }];
  assert.equal(ghostAt(steady, -0.1), null);
  near(ghostAt(steady, 0.125).x, 0.03, 1e-9, "half way");
  near(ghostAt(steady, 0.125).theta, Math.PI, 0.01, "the short way round");
  assert.equal(ghostAt(steady, 9).x, 0.06, "the last one stays");
  const jumped = [{ t: 0, x: 0, y: 0, theta: 0 }, { t: 0.25, x: 1, y: 0, theta: 0 }];
  assert.equal(ghostAt(jumped, 0.2).x, 0);
});

test("a recording knows its program's belief, and how far it was from the truth", async () => {
  const code = `
for i in range(40):
    robot.drive(0.2, 0.3)
    sleep(0.05)
    x, y, theta = robot.pose()
    plot("est_x", x + 0.03)
    plot("est_y", y - 0.04)
    plot("est_theta", theta + 2 * 3.141592653589793)
`;
  const take = await run({ scene: "dock-room", code });
  const { estimates, gaps } = beliefOf(take.recording);
  assert.equal(estimates.length, 40);
  for (const { gap, heading } of gaps) {
    near(gap, 0.05, 1e-4, "the gap");
    near(heading, 0, 1e-4, "the heading");
  }
});

/* ---- dots and clouds on the stage ------------------------------------------------------------------------------ */

test("plot puts dots and clouds on the stage, each at its moment", async () => {
  const code = `
for i in range(5):
    plot("seen", (0.1 * i, 0.5))
    plot("particles", [(0.1 * i, 0.2, 0.3), (0, 0, 0)])
    sleep(0.1)
plot("particles", [])
plot("many", [(i, 0, 0) for i in range(2500)])
plot("pair", [0.25, 0.75])
`;
  const take = await run({ scene: "dock-room", code });
  assert.equal(take.outcome.status, "ok", take.outcome.error?.message);
  const { dots, clouds } = take.recording;
  assert.equal(dots.get("seen").length, 5);
  near(dots.get("seen")[3].t, 0.3, 1e-6, "the fourth dot's time");
  near(dots.get("seen")[3].x, 0.3, 1e-6, "the fourth dot");
  assert.equal(dots.get("pair").length, 1, "a list of two numbers is a place too");
  assert.equal(clouds.get("particles").length, 6);
  assert.equal(clouds.get("particles")[2].poses.length, 6);
  near(clouds.get("particles")[2].poses[0], 0.2, 1e-6, "the third cloud");
  assert.equal(clouds.get("particles")[5].poses.length, 0, "an empty list clears the cloud");
  const many = clouds.get("many")[0].poses;
  assert.equal(many.length, 3000, "a big cloud is thinned to a thousand");
  assert.ok(many[2997] > 2490, "evenly, to its end");
  assert.equal(take.recording.charted, 0, "none of them is a line on the chart");
});

test("Stop cuts dots and clouds with the rest", async () => {
  const take = await run({ scene: "dock-room", code: 'for i in range(20):\n    plot("a", (0, i / 100))\n    plot("b", [(0, 0, i)])\n    sleep(0.1)' });
  take.recording.truncate(1);
  assert.equal(take.recording.dots.get("a").length, 11);
  assert.equal(take.recording.clouds.get("b").length, 11);
});

test("what plot says about anything else", async () => {
  const say = async (code, props = {}) => (await run({ scene: "dock-room", code, ...props })).outcome.error?.message;
  const draws = "plot draws a dot from (x, y), a cloud from a list of (x, y, theta), a line from a list of (x, y) and a grid from a list of strings.";
  for (const wrong of ["(1, 2, 3)", "(1,)", "()", "[1, 2, 3]", '[(1, 2, "a")]', "[(1, 2, 3), (1, 2)]", "{1: 2}", "{1, 2}", '("a", 1)', "(i for i in range(3))", "[1]", "[None]"]) {
    assert.equal(await say(`plot("x", ${wrong})`), draws, wrong);
  }
  assert.match(await say('plot("x", [(1, 2), (3, 4)])'), /^plot cannot draw a line from a list of \(x, y\) in this lab\./);
  assert.match(await say('plot("x", ["#.", ".."])'), /^plot cannot draw a grid from a list of strings in this lab\./);
  assert.match(await say('plot("x", None)'), /value must be a number or text/);
  assert.match(await say('plot("x", (float("nan"), 1))'), /ordinary number/);
  assert.match(await say('plot("x", 1)\nplot("x", (1, 2))'), /was given a number earlier and a dot now/);
  assert.match(await say('plot("x", (1, 2))\nplot("x", "far")'), /was given a dot earlier and text now/);
  assert.match(await say('plot("x", (1, 2))\nplot("x", [(1, 2, 3)])'), /was given a dot earlier and a cloud now/);
  assert.match(await say('plot("x", (1, 2))', { kind: "motor", scene: "position-step" }), /this lab has no room/);
});

/* ---- the estimate check ---------------------------------------------------------------------------------------- */

const { describeCheck } = await import("@/lib/python/checks");

/** Drives a curve for 4 s, and plots the true pose with something added to it. */
const believing = (x = "0", y = "0", theta = "0") => `
for i in range(80):
    robot.drive(0.2, 0.3)
    sleep(0.05)
    t = clock()
    x, y, theta = robot.pose()
    plot("est_x", x + (${x}))
    plot("est_y", y + (${y}))
    plot("est_theta", theta + (${theta}))
robot.stop()
`;

test("the estimate check: every moment, in place and in heading", async () => {
  const judge = async (code, check) => (await run({ scene: "dock-room", code, checks: [{ type: "estimate", ...check }] })).outcome.checks[0];
  const good = await judge(believing("0.003"), { within: 0.02 });
  assert.deepEqual([good.pass, good.message, good.gauge], [true, "Your estimate stayed within 0.3 cm of the truth.", "0.3 cm"]);
  const far = await judge(believing("0.1 * t"), { within: 0.02 });
  assert.equal(far.pass, false);
  assert.equal(far.message, "Your estimate was more than 2 cm from the truth at 0.2 s. At worst, at 4.0 s, it was 40 cm out.");
  near(far.at, 0.2, 0.011, "shown when it first went outside");
  assert.equal(far.gauge, "40 cm");
  const jump = await judge(believing("1.234 if t > 3 else 0"), { within: 0.05 });
  assert.match(jump.message, /^Your estimate was 1\.2 m from the truth at 3\.1 s\.$|^Your estimate was 1\.2 m from the truth at 3\.0 s\.$/);
  const turned = await judge(believing("0", "0", "0.4"), { within: 0.05, heading: 0.26 });
  assert.match(turned.message, /^Your estimate faced 23° away from the truth at 0\.1 s\. The limit is 15°\.$/);
  assert.equal((await judge(believing("0", "0", "8 * 3.141592653589793"), { within: 0.05, heading: 0.01 })).pass, true, "whole turns do not count");
  assert.equal((await judge("robot.drive(0.1, 0)\nsleep(1)", { within: 0.05 })).message, "No estimate was plotted. Plot est_x and est_y in the loop.");
  assert.match((await judge('plot("est_x", 0)\nplot("est_y", 0)\nsleep(1)', { within: 3, heading: 0.1 })).message, /has no heading/);
});

test("the estimate check: found by a moment", async () => {
  const judge = async (code, check, more = {}) => (await run({ scene: "dock-room", code, checks: [{ type: "estimate", ...check }], ...more })).outcome.checks[0];
  const found = await judge(believing("1 if t < 2 else 0.03", "0", "0.02"), { at: 3, within: 0.15, heading: 0.26 });
  assert.deepEqual([found.pass, found.message, found.at, found.gauge], [true, "Found at 3 s: 3 cm and 1° from the truth.", 3, "3 cm"]);
  assert.equal((await judge(believing("1 if t < 2 else 0.03"), { at: 1.5, within: 0.15 })).message, "At 1.5 s your estimate was 1.0 m from the rover.");
  assert.match((await judge(believing("0.03", "0", "3"), { at: 3, within: 0.15, heading: 0.26 })).message, /^At 3 s your estimate was in the right place, 3 cm from the rover, but facing 172° the wrong way\.$/);
  // The run is over before the moment: judged at its end.
  assert.match((await judge(believing("0.03"), { at: 60, within: 0.15 })).message, /^Found at 4 s/);
  // Right once, and then nothing more: an old guess is held against where the rover is now.
  const quiet = 'x, y, theta = robot.pose()\nplot("est_x", x)\nplot("est_y", y)\nrobot.drive(0.3, 0)\nsleep(3)\nrobot.stop()';
  assert.match((await judge(quiet, { at: 3, within: 0.15 })).message, /^At 3 s your estimate was 8\d cm from the rover\.$/);
  assert.match((await judge("sleep(2)\n" + quiet, { at: 1, within: 0.15 })).message, /had not plotted an estimate yet/);
  // A lesson's own words quote the gap.
  assert.equal((await judge(believing("0.4"), { at: 3, within: 0.1, fail: "Still {cm:0} cm out at {time}." })).message, "Still 40 cm out at 3.0 s.");
});

test("what the estimate check is called before the run", () => {
  assert.equal(describeCheck({ type: "estimate", within: 0.02 }).label, "Your estimate stays within 2 cm of the truth");
  assert.equal(describeCheck({ type: "estimate", at: 60, within: 0.15, heading: 0.26 }).label, "Know where it is at 60 s, within 15 cm and 15°");
});

/* ---- labs with no robot ---------------------------------------------------------------------------------------- */

const SENSE_CHECKS = [
  { type: "expr", python: "abs(sense([0.1] * 10, True)[1] - 0.214) < 0.001", label: "One doorway reading: each doorway place goes from 0.10 to 0.21", fail: "It gave {sense([0.1] * 10, True)[1]:.2f}, not 0.21." },
  { type: "expr", python: "abs(sum(sense([0.1] * 10, False)) - 1) < 0.000001", label: "The bars still add to 1", fail: "The bars add to {sum(sense([0.1] * 10, False)):.2f}. Divide each by the total." },
  { type: "console", contains: "at place 8", label: "Five readings find the robot at place 8" },
];
const numbers = (code, more = {}) => run({ kind: "python", code, maxTime: 5, ...more });

test("7.4: the reference finds place 8, and each wrong program says what it did", async () => {
  const take = await numbers(programs.BELIEF, { checks: SENSE_CHECKS });
  assert.equal(take.outcome.status, "ok");
  assert.deepEqual(take.outcome.checks.map((check) => check.pass), [true, true, true]);
  assert.deepEqual(printed(take).map((line) => line.replace(/^\S+\s+/, "")), ["highest 0.21 at place 1", "highest 0.49 at place 5", "highest 0.5 at place 6", "highest 0.55 at place 7", "highest 0.63 at place 8"]);
  const said = async (code) => (await numbers(code, { checks: SENSE_CHECKS })).outcome.checks.map((check) => (check.pass ? "" : check.message));
  assert.deepEqual(await said(programs.BELIEF_NO_RESCALE), ["It gave 0.09, not 0.21.", "The bars add to 0.58. Divide each by the total.", ""]);
  assert.deepEqual(await said(programs.BELIEF_ZERO), ["It gave 0.25, not 0.21.", "", ""]);
  assert.deepEqual(await said(programs.BELIEF_BOTH), ["It gave 0.10, not 0.21.", "", "No printed line contains “at place 8”."]);
  assert.deepEqual((await said(programs.BELIEF_BY_COUNT)).slice(0, 2), ["It gave 0.01, not 0.21.", "The bars add to 0.06. Divide each by the total."]);
});

test("a lab with no robot has no robot, no task, no plot and no waiting", async () => {
  const error = async (code) => (await numbers(code)).outcome.error?.message;
  for (const code of ["robot.drive(0.3, 0)", "robot.range()", "print(robot.pose())", "arm.home()", "motor.angle()", "task.start", "task.scan_at((0, 0, 0))"]) assert.equal(await error(code), "This lab has no robot: it is about the numbers.", code);
  assert.match(await error('plot("x", 1)'), /^This lab has no robot and no chart: it is about the numbers\. Show one with `print\(\)`\.$/);
  const slept = await numbers("sleep(0.5)\nsleep(0.5)\nprint(clock() == 1)");
  assert.equal(slept.outcome.status, "ok");
  assert.deepEqual(printed(slept), ["True"], "clock() counts what the program asked to sleep");
  assert.equal(slept.recording.console.filter((line) => line.stream === "system").length, 1, "said once");
  // A long sum with no sleep in it is what these labs are for.
  assert.deepEqual(printed(await numbers("n = 0\nfor i in range(400000):\n    n += i % 3\nprint(n)")), ["399999"]);
});

test("a lab with no robot runs in variants, each with its call and its seed", async () => {
  const code = "import random\ndef double(n):\n    return 2 * n\nprint(round(random.random(), 6))";
  const takes = await runLab({
    kind: "python",
    code,
    maxTime: 5,
    variants: [
      { call: "print(double(3))", checks: [{ type: "console", contains: "6" }] },
      { call: "print(double(5))", seed: 2, checks: [{ type: "expr", python: "double(5) == 10 and sim.output[-1] == '10'", label: "Doubles 5" }] },
    ],
  });
  assert.deepEqual(takes.map((take) => take.outcome.checks[0].pass), [true, true]);
  assert.notEqual(printed(takes[0])[0], printed(takes[1])[0], "each case draws its own numbers");
  assert.equal(takes[0].recording.layout, null, "nothing to play back");
});

test("what a lab with no robot cannot be given", () => {
  assert.throws(() => resolveScene("python", "open-floor"), /kind="python" has no robot, so it has no `scene`/);
  assert.throws(() => checkNumbers([{ type: "no-collisions" }]), /This lab has a check of type "no-collisions"/);
  assert.throws(() => resolveWorlds("python", resolveScene("python", undefined), [{ label: "One", checks: [{ type: "reach", goal: "a" }] }]), /The variant "One" has a check of type "reach"/);
  assert.throws(() => resolveWorlds("python", resolveScene("python", undefined), [{ label: "One", noise: { range: 0.1 } }]), /Only rover labs have those/);
});

/* ---- a rover the lesson drives --------------------------------------------------------------------------------- */

const PILOT = programs.WANDER_PILOT;
const piloted = { base: "particle-room", autopilot: PILOT };
const REAL = sim.REALISTIC.map((one) => ({ label: one.name, seed: one.seed, noise: one.noise }));
const lastPose = (take) => [0, 1, 2].map((column) => take.recording.at(take.recording.count - 1, column));

test("autopilot: the lesson drives, whatever the program does, and says so once", async () => {
  const watch = "while True:\n    sleep(0.05)";
  const busy = "robot.drive(0.5, 1)\nwhile True:\n    robot.scan()\n    robot.range()\n    robot.line()\n    robot.wheels(1, 1)\n    sleep(0.02)";
  const [a, b] = [await run({ scene: piloted, code: watch, maxTime: 40, variants: [REAL[0]] }), await run({ scene: piloted, code: busy, maxTime: 40, variants: [REAL[0]] })];
  assert.deepEqual(lastPose(a), lastPose(b), "how often a program looks changes nothing about the drive, slip and all");
  const said = b.recording.console.filter((line) => line.stream === "system").map((line) => line.text);
  assert.deepEqual(said, ["The lesson is driving in this lab. Your drive commands are ignored.", "The run reached its 40 s time limit and was stopped."]);
  // The run ends with the program, and the drive with the run.
  const short = await run({ scene: piloted, code: "sleep(3)", maxTime: 40 });
  assert.equal(short.outcome.status, "ok");
  assert.ok(short.recording.duration < 3.3);
});

test("autopilot: another seed is another drive, and the same seed the same", async () => {
  const at = async (seed) => lastPose(await run({ scene: piloted, code: "sleep(20)", maxTime: 40, variants: [{ label: "One", seed }] }));
  assert.deepEqual(await at(3), await at(3));
  assert.notDeepEqual(await at(3), await at(4));
});

test("the random wander is lesson 6.3's: a turn of 0.8 to 2.4 s at 2 rad/s either way, and a back-off after a bump", () => {
  const { room } = sim;
  const world = { bounds: room(2.4, 2.0), walled: true, obstacles: [], tapes: [], start: { x: 0, y: 0, theta: 0.3 } };
  const left = [];
  const right = [];
  for (let seed = 1; seed <= 12; seed++) {
    const rover = new Rover(world, {}, {}, seed);
    const brain = sim.createBehaviour(PILOT, 20, sim.streamFor(seed, "autopilot"));
    let from = null;
    for (let i = 0; i < 4000; i++) {
      brain.step(rover, rover.time);
      const w = (rover.cmdRight - rover.cmdLeft) / rover.params.wheelBase;
      if (Math.abs(w) > 0.1) {
        near(Math.abs(w), 2, 1e-9, "turn rate");
        from ??= { t: rover.time, w };
      } else if (from) {
        (from.w > 0 ? left : right).push(rover.time - from.t);
        from = null;
      }
      rover.step(0.01);
    }
  }
  assert.ok(left.length > 20 && right.length > 20, `${left.length} left and ${right.length} right`);
  assert.ok(Math.min(...left, ...right) >= 0.8, "never shorter than 0.8 s");
  const wedge = new Rover({ ...world, start: { x: 1.1, y: 0, theta: 0 } }, {}, {}, 1);
  const brain = sim.createBehaviour({ ...PILOT, near: 0.001 }, 20);
  const speeds = [];
  for (let i = 0; i < 120; i++) {
    brain.step(wedge, wedge.time);
    speeds.push((wedge.cmdLeft + wedge.cmdRight) / 2);
    wedge.step(0.01);
  }
  assert.equal(speeds.filter((v) => Math.abs(v + 0.2) < 1e-9).length, 30, "0.3 s of backing up at 0.2 m/s");
});

test("what autopilot cannot be", () => {
  const { withAutopilot } = scenes;
  assert.throws(() => withAutopilot(resolveScene("motor", undefined), PILOT), /only means something in a rover lab/);
  assert.throws(() => withAutopilot(resolveScene("rover", undefined), { type: "python", code: "" }), /one of the built-in behaviours \(wander, follow-line/);
  assert.throws(() => withAutopilot(resolveScene("rover", undefined), { type: "wander", speed: 0.3, near: 0.5, clear: 0.3 }), /clear no smaller than near/);
  assert.throws(() => withAutopilot(resolveScene("rover", undefined), { ...PILOT, turn: "about" }), /"left", "right" or "random"/);
});

/* ---- random starts and pickups --------------------------------------------------------------------------------- */

const { trailPieces } = await import("@/lib/python/recording");
const { batchCopies } = await import("@/lib/python/batch");
const seeded = (seed, more = {}) => ({ label: `Seed ${seed}`, seed, ...more });
const count = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

test('start: "random" is open floor drawn from the seed: the same seed, the same place, everywhere a run starts', async () => {
  const scene = resolveScene("rover", { base: "particle-room", start: "random" });
  const worlds = resolveWorlds("rover", scene, count(1, 40).map((seed) => seeded(seed)));
  const floor = new OpenFloor(scene.world);
  const starts = worlds.map((world) => world.scene.world.start);
  for (const { x, y } of starts) assert.ok(floor.isOpen(x, y), `(${x}, ${y}) is 0.15 m clear`);
  assert.equal(new Set(starts.map((s) => `${s.x},${s.y}`)).size, 40, "forty seeds, forty places");
  assert.ok(starts.some((s) => s.theta > 1) && starts.some((s) => s.theta < -1), "facing anywhere");
  assert.deepEqual(resolveWorlds("rover", scene, [seeded(7), seeded(3)]).map((w) => w.scene.world.start), [starts[6], starts[2]]);
  // A batch of the same scene sets its rovers down in the same places, also when it varies how they are built.
  assert.deepEqual(batchCopies(scene, { variants: [seeded(3)] })[0].scene.world.start, starts[2]);
  assert.deepEqual(batchCopies(scene, { count: 3, seed: 2, vary: { wheelBias: 0.005 } }).map((w) => w.scene.world.start), starts.slice(1, 4));
  // And so does the run itself.
  const [first] = await runLab({ scene: { base: "particle-room", start: "random" }, code: "print(robot.pose())", variants: [seeded(3)] });
  near(first.recording.at(0, 0), starts[2].x, 1e-6, "x of the first frame");
  near(first.recording.at(0, 1), starts[2].y, 1e-6, "y of the first frame");
});

test("a program on a random start is not told where it is", async () => {
  const take = await run({ scene: { base: "particle-room", start: "random" }, code: "pose = task.start" });
  assert.equal(take.outcome.error.message, "This rover is set down at random, so the lesson cannot say where it starts. Working that out is the program's job.");
  // Naming a start again takes the chance out of it.
  const told = resolveScene("rover", { base: "lost-flat", start: { x: -0.95, y: 0.2, theta: 0 } });
  assert.equal(told.randomStart, undefined);
  assert.equal((await run({ scene: { base: "lost-flat", start: { x: -0.95, y: 0.2, theta: 0 } }, code: "print(task.start[1])" })).recording.console[0].text.trim(), "0.2");
});

test("a pickup: set down elsewhere at that moment, the wheels' counts unmoved, the gyro turned", async () => {
  const code = "while True:\n    left, right = robot.encoders()\n    print(clock(), left, right, robot.heading())\n    sleep(0.1)";
  const take = await run({ scene: { base: "particle-room", start: { x: -0.6, y: 0.2, theta: 0 }, pickup: { at: 1 } }, code, maxTime: 2, variants: [seeded(4)] });
  const { recording, scene } = take;
  const { to } = scene.pickup;
  assert.ok(new OpenFloor(scene.world).isOpen(to.x, to.y));
  assert.deepEqual(recording.pickups, [{ t: 1, x: to.x, y: to.y }]);
  near(recording.at(99, 0), -0.6, 1e-6, "where it stood until then");
  near(recording.at(100, 0), to.x, 1e-6, "where it stands from then on");
  near(recording.at(100, 1), to.y, 1e-6, "where it stands from then on");
  const lines = printed(take).map((line) => line.split(" ").map(Number));
  assert.ok(lines.every(([, left, right]) => left === 0 && right === 0), "the encoders do not count it");
  const heading = lines[lines.length - 1][3];
  near(Math.atan2(Math.sin(heading - to.theta), Math.cos(heading - to.theta)), 0, 1e-6, "the gyro felt the turn");
  assert.equal(recording.measure("distance", undefined) ?? 0, 0, "being carried is not driving");
  // Scrubbed back to before it, the recording has not seen it.
  recording.truncate(0.5);
  assert.equal(recording.pickups.length, 0);
});

test("a pickup's trail is drawn in the pieces the rover drove", async () => {
  const take = await run({ scene: { base: "particle-room", start: "random", autopilot: PILOT, pickup: { at: 5 } }, code: "sleep(10)", maxTime: 10, variants: [seeded(2)] });
  assert.equal(trailPieces(take.recording.trail).length, 2);
  const whole = await run({ scene: { base: "particle-room", start: "random", autopilot: PILOT }, code: "sleep(10)", maxTime: 10, variants: [seeded(2)] });
  assert.equal(trailPieces(whole.recording.trail).length, 1);
  // Until it is picked up, a run is the run it would have been.
  for (const column of [0, 1, 2]) assert.equal(take.recording.at(499, column), whole.recording.at(499, column));
});

test("a pickup can say where, and what random starts and pickups cannot be", () => {
  const to = { x: 0, y: 0, theta: 1 };
  assert.deepEqual(resolveScene("rover", { base: "particle-room", pickup: { at: 30, to } }).pickup, { at: 30, to });
  assert.throws(() => resolveScene("rover", { base: "particle-room", pickup: { at: 30, to: { x: 0.5, y: 0.7, theta: 0 } } }), /sets the rover down at \(0\.5, 0\.7\), where its body overlaps/);
  assert.throws(() => resolveScene("rover", { base: "particle-room", pickup: {} }), /needs a time in seconds/);
  assert.throws(() => resolveScene("rover", { base: "particle-room", start: "anywhere" }), /a pose, \{ x, y, theta \}, or "random"/);
  assert.throws(() => resolveScene("rover", { bounds: sim.room(0.28, 0.28), walled: true, start: "random" }), /0\.15 m from anything, and this room has none/);
  assert.throws(() => resolveScene("motor", { pickup: { at: 1 } }), /This lab has none/);
});

/* ---- the realistic rovers, and a gyro that drifts ---------------------------------------------------------------- */

const { noiseOf, mixNoise } = scenes;
const { REALISTIC } = sim;
/** The chapter's three rovers as a lesson writes them. */
const THREE = [1, 2, 3].map((n) => ({ label: `Realistic ${n}`, noise: `realistic-${n}`, seed: n }));

test("a realistic rover can be named, wherever a lab takes imperfections", () => {
  for (const [i, one] of REALISTIC.entries()) assert.deepEqual(noiseOf(`realistic-${i + 1}`), one.noise);
  const base = resolveScene("rover", "particle-room");
  const [world] = resolveWorlds("rover", base, [THREE[2]]);
  assert.deepEqual(world.noise, REALISTIC[2].noise, "a case's");
  assert.deepEqual(resolveWorlds("rover", base, undefined, "realistic-1")[0].noise, REALISTIC[0].noise, "a lab's");
  assert.deepEqual(resolveWorlds("rover", base, [{ label: "One", noise: { gyro: 0 } }], "realistic-1")[0].noise, { ...REALISTIC[0].noise, gyro: 0 }, "a case's on top of its lab's");
  assert.deepEqual(resolveScene("rover", { base: "dock-room", noise: "realistic-2" }).noise, REALISTIC[1].noise, "a scene's");
  assert.deepEqual(batchCopies(base, { variants: [THREE[0]] })[0].noise, REALISTIC[0].noise, "a batch's");
  assert.throws(() => noiseOf("realistic-4"), /There is no rover called "realistic-4"\. .*"realistic-1", "realistic-2", "realistic-3"\./);
  assert.deepEqual(mixNoise("realistic-1", { line: 0.03 }), { ...REALISTIC[0].noise, line: 0.03 });
});

test("gyroDrift: about a degree a minute, on a rover that stands still", async () => {
  const takes = await runLab({ scene: "dock-room", code: "import math\nsleep(60)\nprint(math.degrees(robot.heading()))", maxTime: 61, variants: THREE });
  for (const take of takes) near(Number(printed(take)[0]), 1.03, 0.6, `${take.label}: 1.03° and a little wobble`);
  const [still] = await runLab({ scene: "dock-room", code: "import math\nsleep(60)\nprint(round(math.degrees(robot.heading()), 2))", maxTime: 61, noise: { gyroDrift: 0.0003 } });
  assert.equal(printed(still)[0], "1.03");
});

test("vary.gyroDrift: each copy's own, either way, and nothing else moves", () => {
  const base = resolveScene("rover", "dock-room");
  const vary = { wheelBias: 0.005, wheelSlip: 0.02 };
  const plain = batchCopies(base, { count: 20, vary });
  const drifting = batchCopies(base, { count: 20, vary: { ...vary, gyroDrift: 0.0003 } });
  const drifts = drifting.map((copy) => copy.noise.gyroDrift);
  assert.equal(new Set(drifts).size, 20);
  assert.ok(drifts.every((d) => Math.abs(d) <= 0.0006), "never more than two standard deviations");
  assert.ok(drifts.filter((d) => d > 0).length >= 5 && drifts.filter((d) => d < 0).length >= 5, "some each way");
  drifting.forEach((copy, i) => assert.deepEqual({ ...copy.noise, gyroDrift: undefined }, { ...plain[i].noise, gyroDrift: undefined }));
});

/* ---- the numbers lessons 7.1 to 7.3 quote ------------------------------------------------------------------------ */

const gapsIn = (take) => beliefOf(take.recording)?.gaps ?? [];
const worstGap = (take) => gapsIn(take).reduce((worst, one) => Math.max(worst, one.gap), 0);
const gapBy = (take, t) => gapsIn(take).findLast((one) => one.t <= t + 1e-6);
const DOCK = { x: -0.85, y: -0.65 };
const fromDock = (take) => Math.hypot(lastPose(take)[0] - DOCK.x, lastPose(take)[1] - DOCK.y);

test("7.1: the clean rover's estimate stays within 3 mm, and each wrong program says so", async () => {
  const judge = async (code) => (await run({ scene: "dock-room", code, checks: [{ type: "estimate", within: 0.02 }] })).outcome.checks[0];
  const plain = (text) => text.replace(/ /g, " ");
  assert.equal(plain((await judge(programs.RECKONING)).message), "Your estimate stayed within 0.3 cm of the truth.");
  assert.equal((await judge(programs.RECKONING_NEW_HEADING)).pass, true, "using the heading after the turn is as good");
  assert.match(plain((await judge(programs.RECKONING_ALL_COUNTS)).message), /^Your estimate was 4 cm from the truth at 0\.1 s\. At worst, at 23\.7 s, it was 138\.5 m out\.$/);
  assert.match(plain((await judge(programs.RECKONING_MIRRORED)).message), /at 6\.0 s\. At worst, at 15\.1 s, it was 2\.5 m out/);
  assert.match(plain((await judge(programs.RECKONING_DOUBLE)).message), /at 0\.1 s\. At worst, at 5\.2 s, it was 2\.0 m out/);
  assert.equal((await judge(programs.RECKONING_NO_TICK)).pass, false);
});

test("7.1: the clean rover parks on its dock; the realistic ones stop 49, 22 and 69 cm from it", async () => {
  const checks = [{ type: "stopped-in", goal: "dock" }];
  const clean = await run({ scene: "dock-room", code: programs.HOME, checks });
  assert.equal(clean.outcome.checks[0].pass, true);
  near(clean.recording.duration, 32.7, 0.5, "home at");
  near(fromDock(clean), 0.005, 0.01, "from the dock");
  const real = await runLab({ scene: "dock-room", code: programs.HOME, checks, variants: THREE });
  [0.495, 0.218, 0.687].forEach((want, i) => near(fromDock(real[i]), want, 0.02, `${real[i].label} stops`));
  [0.344, 0.011, 0.573].forEach((want, i) => near(gapBy(real[i], 30).gap, want, 0.02, `${real[i].label} at 30 s`));
  assert.ok(real.every((take) => !take.outcome.checks[0].pass));
  assert.equal((await run({ scene: "dock-room", code: programs.HOME_AWAY, checks })).outcome.checks[0].pass, false);
  assert.equal((await run({ scene: "dock-room", code: programs.HOME_ITSELF, checks })).outcome.checks[0].pass, false);
});

/** 7.2's checks, as the lab has them. */
const PARKED = "math.hypot(sim.x - task.start[0], sim.y - task.start[1]) < 0.15 and sim.stopped";
const DRIFT_CHECKS = [{ type: "expr", python: "WANDER >= 180" }, { type: "estimate", within: 0.15 }, { type: "expr", python: PARKED }];

test("7.2: with the gyro's heading three minutes end 8, 6 and 13 cm from the dock, ten about 20", async () => {
  const passes = async (code, more) => (await runLab({ scene: "dock-room", maxTime: 240, code, checks: DRIFT_CHECKS, variants: THREE, ...more })).map((take) => ({ take, checks: take.outcome.checks.map((check) => check.pass) }));
  const gyro = await passes(programs.DRIFT);
  [0.079, 0.062, 0.132].forEach((want, i) => near(fromDock(gyro[i].take), want, 0.012, `${gyro[i].take.label}`));
  assert.deepEqual(gyro.map((one) => one.checks), [[true, true, true], [true, true, true], [true, true, true]]);
  const wheels = await passes(programs.DRIFT_WHEELS);
  assert.ok(wheels.every(({ take, checks }) => fromDock(take) > 1 && !checks[1] && !checks[2]), "the wheels' heading misses by more than a metre");
  const early = await passes(programs.DRIFT_SHORT);
  assert.ok(early.every(({ take, checks }) => fromDock(take) < 0.03 && !checks[0] && checks[1] && checks[2]));
  // Without task.start[2] the whole estimate is turned about the dock, so home is where it always was: only the estimate gives it away.
  const unset = await passes(programs.DRIFT_NO_START);
  assert.ok(unset.every(({ take, checks }, i) => Math.abs(fromDock(take) - fromDock(gyro[i].take)) < 0.01 && !checks[1] && checks[2]));
  const ten = await passes(programs.DRIFT_TEN, { maxTime: 700 });
  [0.18, 0.204, 0.202].forEach((want, i) => near(fromDock(ten[i].take), want, 0.03, `${ten[i].take.label} after ten minutes`));
});

test("7.2: twenty rovers, by the wheels for 30 s and by the gyro for three minutes", async () => {
  const vary = { wheelBias: 0.005, wheelSlip: 0.02, gyroDrift: 0.0003 };
  const worlds = batchCopies(resolveScene("rover", "dock-room"), { count: 20, vary });
  const misses = async (code, maxTime) => (await runLab({ worlds, code, maxTime })).map(fromDock).sort((a, b) => a - b);
  const wheels = await misses(programs.HOME, 60);
  near(wheels[0], 0.025, 0.02, "the best by the wheels");
  near((wheels[9] + wheels[10]) / 2, 0.3, 0.03, "the middle by the wheels");
  near(wheels[19], 0.698, 0.05, "the worst by the wheels");
  const gyro = await misses(programs.DRIFT, 240);
  near(gyro[0], 0.013, 0.01, "the best by the gyro");
  near((gyro[9] + gyro[10]) / 2, 0.054, 0.015, "the middle by the gyro");
  near(gyro[19], 0.174, 0.04, "the worst by the gyro");
});

/** How far a dot is from the nearest surface of a room of boxes and posts. */
function offSurface({ bounds: b, obstacles }, { x, y }) {
  const walls = Math.min(Math.abs(x - b.minX), Math.abs(x - b.maxX), Math.abs(y - b.minY), Math.abs(y - b.maxY));
  return obstacles.reduce((best, o) => {
    if (o.kind === "circle") return Math.min(best, Math.abs(Math.hypot(x - o.x, y - o.y) - o.r));
    const dx = Math.abs(x - o.x) - o.w / 2;
    const dy = Math.abs(y - o.y) - o.h / 2;
    return Math.min(best, dx > 0 || dy > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.min(-dx, -dy));
  }, walls);
}
const medianOff = (take) => {
  const off = take.recording.dots.get("seen").map((dot) => offSurface(take.scene.world, dot)).sort((a, b) => a - b);
  return off[off.length >> 1];
};

test("7.3: the dots draw the room, and a wrong rule smears them", async () => {
  const lab = { scene: piloted, maxTime: 40, lesson: "7.3" };
  const right = await run({ ...lab, code: programs.POINTS });
  near(right.recording.dots.get("seen").length, 361, 5, "dots in 40 s");
  near(medianOff(right), 0.006, 0.002, "the middle dot is off a surface by");
  assert.ok(medianOff(await run({ ...lab, code: programs.POINTS_NO_HEADING })) > 0.1);
  assert.ok(medianOff(await run({ ...lab, code: programs.POINTS_MIRRORED })) > 0.1);
  const own = { ...lab, variants: [THREE[0]], checks: [{ type: "estimate", within: 0.05 }] };
  const gyro = await run({ ...own, code: programs.SEEN });
  near(worstGap(gyro), 0.007, 0.004, "the gyro's estimate over 40 s");
  near(medianOff(gyro), 0.006, 0.002, "the dots from the estimate");
  const wheels = await run({ ...own, code: programs.SEEN_WHEELS });
  assert.equal(wheels.outcome.checks[0].pass, false);
  near(gapBy(wheels, 30).gap, 0.142, 0.03, "the wheels' estimate at 30 s");
  near(worstGap(wheels), 0.23, 0.04, "the wheels' estimate at its worst");
  near(medianOff(wheels), 0.051, 0.02, "their dots");
});

test("7.3: the rover turns to face the post", async () => {
  const checks = [{ type: "final-heading", angle: 0.142, tolerance: 0.05 }, { type: "expr", python: "abs(turn_to_face((0, 0, math.radians(170)), -0.985, -0.174) - math.radians(20)) < 0.01" }];
  const turn = async (code) => {
    const take = await run({ scene: "particle-room", maxTime: 10, code, checks, lesson: "7.3" });
    return [Math.round((lastPose(take)[2] * 180) / Math.PI), ...take.outcome.checks.map((check) => check.pass)];
  };
  assert.deepEqual(await turn(programs.FACE), [9, true, true]);
  assert.deepEqual(await turn(programs.FACE_ACROSS_FIRST), [81, false, false]);
  assert.deepEqual(await turn(programs.FACE_FROM_CENTRE), [-44, false, true]);
  assert.deepEqual(await turn(programs.FACE_LONG_WAY), [9, true, false], "the long way round only shows on the second check");
});

/* ---- the particle filter, one run and in tiles ------------------------------------------------------------------- */

const { tileVariants, tileRows, tileResult } = await import("@/lib/python/batch");
/** 7.5's lab: a random start, Realistic 1, the lesson drives. */
const FILTER_LAB = { scene: { base: "particle-room", start: "random", autopilot: PILOT }, noise: "realistic-1", maxTime: 60, checks: [{ type: "estimate", at: 60, within: 0.15, heading: 0.26 }] };
/** A tile's run, exactly as `<BatchRunner layout="tiles">` makes it from its variants and the lab it names. */
const tiles = async (code, variants, lab = FILTER_LAB) => {
  const worlds = batchCopies(resolveScene("rover", lab.scene), { variants: tileVariants(variants), noise: lab.noise });
  const takes = await runLab({ ...lab, worlds, code });
  return tileRows(worlds).map((row) => ({ name: row.name, results: row.runs.map((i) => tileResult(takes[i].recording)) }));
};
const passedIn = (row) => row.results.filter((one) => one.passed).length;

test("tiles: a name for every run, a row for every call", () => {
  const base = resolveScene("rover", { base: "particle-room", start: "random" });
  const variants = ["localise(0.10, 0)", "localise(0.10, 15)"].flatMap((call) => [1, 2, 3].map((seed) => ({ call, seed, scene: { pickup: { at: 30 } } })));
  const named = tileVariants(variants);
  assert.equal(named[4].label, "localise(0.10, 15), Seed 2");
  const copies = batchCopies(base, { variants: named, noise: "realistic-1" });
  assert.deepEqual(tileRows(copies), [
    { name: "localise(0.10, 0)", call: true, runs: [0, 1, 2] },
    { name: "localise(0.10, 15)", call: true, runs: [3, 4, 5] },
  ]);
  // Seed, call and scene all count at once: the same seed starts and is set down in the same places in both rows.
  assert.deepEqual(copies[1].scene.world.start, copies[4].scene.world.start);
  assert.deepEqual(copies[1].scene.pickup, copies[4].scene.pickup);
  assert.equal(copies[1].scene.pickup.at, 30);
  assert.deepEqual(copies[1].noise, REALISTIC[0].noise);
  // Without calls, ten to a row, and a label of its own is kept.
  const plain = batchCopies(base, { variants: tileVariants([{ label: "Lost 1", seed: 1 }, ...count(2, 24).map((seed) => ({ seed }))]) });
  assert.deepEqual(plain.slice(0, 2).map((copy) => copy.label), ["Lost 1", "Seed 2"]);
  assert.deepEqual(tileRows(plain).map((row) => [row.name, row.runs.length]), [["Runs 1 to 10", 10], ["Runs 11 to 20", 10], ["Runs 21 to 24", 4]]);
});

test("7.5: the reference finds the rover from the lesson's seeds, and each wrong likelihood does not", async () => {
  const seeds = [2, 3, 4].map((seed) => seeded(seed));
  const [right] = await tiles(programs.PARTICLES, seeds.concat(seeded(1)));
  assert.deepEqual(right.results.map((one) => one.passed), [true, true, true, false], "seeds 2, 3 and 4 are found, seed 1 is not");
  assert.ok(right.results.every((one) => /cm$|m$/.test(one.value)), `each tile has a number: ${right.results.map((one) => one.value)}`);
  for (const wrong of ["PARTICLES_NO_SQUARE", "PARTICLES_ABS", "PARTICLES_TIMES"]) assert.equal(passedIn((await tiles(programs[wrong], seeds))[0]), 0, wrong);
  assert.equal(passedIn((await tiles(programs.PARTICLES_NO_HALF, seeds))[0]), 3, "without the half it works as well");
  assert.equal(passedIn((await tiles(programs.PARTICLES_ALL_FRESH, seeds))[0]), 0, "all guesses fresh, nothing kept");
  assert.equal(passedIn((await tiles(programs.PARTICLES_FRESH, seeds.concat(seeded(1))))[0]), 4, "with 15 fresh guesses seed 1 is found too");
});

test("7.5 step 7: the spread, in thirty tiles", async () => {
  const rows = await tiles(programs.PARTICLES, ["localise(0.01, 0)", "localise(0.10, 0)", "localise(4.0, 0)"].flatMap((call) => count(1, 10).map((seed) => ({ call, seed }))));
  const found = rows.map(passedIn);
  near(found[0], 4, 1, "with a spread of 0.01 m");
  near(found[1], 8, 1, "with 0.10 m");
  near(found[2], 2, 1, "with 4 m");
});

test("7.5 step 10: picked up at 30 s, with and without fresh guesses", async () => {
  const rows = await tiles(programs.PARTICLES_FRESH, ["localise(0.10, 0)", "localise(0.10, 15)"].flatMap((call) => count(1, 10).map((seed) => ({ call, seed, scene: { pickup: { at: 30 } } }))));
  near(passedIn(rows[0]), 2, 1, "without fresh guesses");
  near(passedIn(rows[1]), 10, 1, "with 15 on every update");
});

test("a tile of a run that stopped with an error says so", async () => {
  const [row] = await tiles("print(1 / 0)", [{ seed: 1 }]);
  assert.equal(row.results[0].passed, false);
  assert.equal(row.results[0].value, "Error");
  assert.match(row.results[0].said, /^Division by zero|ZeroDivisionError/i);
});

/* ---- the chapter's rooms ----------------------------------------------------------------------------------------- */

test("the chapter's rooms are the plan's", () => {
  const boxes = ({ world }) => (world.obstacles ?? []).map((o) => (o.kind === "circle" ? ["post", o.x, o.y, o.r] : [o.x, o.y, o.w, o.h]));
  const size = ({ world: { bounds: b } }) => [b.maxX - b.minX, b.maxY - b.minY].map((n) => Math.round(n * 1000) / 1000);
  const dock = resolveScene("rover", "dock-room");
  assert.deepEqual([size(dock), boxes(dock), dock.world.start], [[2.4, 2], [], { x: -0.85, y: -0.65, theta: 0.5 }]);
  assert.deepEqual(dock.world.goals.map(({ id, x, y, r }) => ({ id, x, y, r })), [{ id: "dock", x: -0.85, y: -0.65, r: 0.06 }]);
  assert.deepEqual([dock.rover.rangeBeam, dock.rover.rangeRate, dock.scanner, dock.noise.range], [0.21, 20, 36, 0.01]);
  const living = resolveScene("rover", "particle-room");
  assert.deepEqual([size(living), living.scanner, living.noise.range, living.world.start], [[2.4, 2], 36, 0.01, { x: -0.6, y: -0.6, theta: 0.524 }]);
  assert.deepEqual(boxes(living), [[0.5, 0.7, 0.8, 0.3], [-0.95, -0.3, 0.3, 0.5], ["post", 0.45, -0.45, 0.06]]);
  const flat = resolveScene("rover", "lost-flat");
  assert.deepEqual([size(flat), flat.scanner, flat.noise.range, flat.randomStart], [[2.6, 2.2], 36, 0.01, true]);
  assert.deepEqual(boxes(flat), [
    [0.55, -0.3, 0.25, 1.6],
    [-1.1, -0.65, 0.3, 0.5],
    ...[[-0.65, 0.45], [-0.25, 0.45], [-0.65, 0.8], [-0.25, 0.8]].map(([x, y]) => ["post", x, y, 0.025]),
    ["post", -0.2, -0.55, 0.07],
  ]);
  assert.deepEqual(flat.world.goals.map(({ id, x, y, r }) => ({ id, x, y, r })), [{ id: "dock", x: 1, y: -0.75, r: 0.08 }]);
  // station-loop's stripes: scripts/test-odometry.mjs.
});

/* ---- 7.6: the lost robot ------------------------------------------------------------------------------------------- */

const labs = await import("@/app/dev/where-am-i/labs");
/** Run a lab of the chapter as its page would, with its own checks, cases, noise and driver. */
const runLesson = (lab, code, more = {}) =>
  runLab({ kind: lab.kind, scene: lab.kind === "rover" ? scenes.withAutopilot(resolveScene("rover", lab.scene), lab.autopilot) : undefined, noise: lab.noise, lesson: lab.lesson, maxTime: lab.maxTime ?? 5, checks: lab.checks, notes: lab.notes, variants: lab.variants, code, ...more });
const passes = (take) => take.outcome.checks.every((check) => check.pass);

test("7.6: the reference finds the rover in 19 of the 20 starts, and without fresh guesses in 7", async () => {
  const all = { variants: labs.TWENTY_STARTS };
  const right = await runLesson(labs.lostRobot, programs.LOST, all);
  near(right.filter(passes).length, 19, 1, "the reference");
  assert.equal(right.slice(0, 10).filter(passes).length, 10, "every start that is left alone");
  for (const take of right.filter(passes)) assert.ok(gapBy(take, 60).gap < 0.03, `${take.label}: ${gapBy(take, 60).gap}`);
  near((await runLesson(labs.lostRobot, programs.LOST_NO_FRESH, all)).filter(passes).length, 7, 2, "no fresh guesses");
  const some = { variants: labs.TWENTY_STARTS.slice(8, 13) };
  assert.ok((await runLesson(labs.lostRobot, programs.LOST_PLAIN, some)).filter(passes).length >= 4, "7.5's settings, with the average, do nearly as well");
  const counts = await runLesson(labs.lostRobot, programs.LOST_ALL_COUNTS, some);
  assert.equal(counts.filter(passes).length, 0, "all the counts on every update");
  assert.match(counts[0].outcome.notes[0], /never changed/);
  assert.ok((await runLesson(labs.lostRobot, programs.LOST_ONE_PASS, some)).filter(passes).length <= 2, "one pass's counts");
});

test("7.6: a rover that stands still or spins on the spot has not explored, however well it knows its place", async () => {
  const alone = programs.LOST.split("    # Twenty times a second: the wander from 6.3\n")[0];
  const spin = await runLesson(labs.lostRobot, `${alone}    robot.drive(0, 1)\n    sleep(0.05)\n`, { variants: labs.TWENTY_STARTS.slice(0, 6) });
  assert.ok(spin.filter((take) => take.outcome.checks[0].pass).length >= 5, "on the estimate alone it would pass");
  assert.equal(spin.filter(passes).length, 0, "and the second check says no");
});

test("7.6 step 9: it knows where it is, and ends pressed against the bookshelf", async () => {
  const [take] = await runLesson(labs.toTheDock, programs.LOST_DOCK);
  const [x, y] = lastPose(take);
  near(x, 0.33, 0.03, "x: the bookshelf's side");
  near(y, -0.75, 0.1, "y: level with the dock");
  assert.ok(gapBy(take, 60).gap < 0.05 && gapBy(take, 120).gap < 0.12, "and it knows it");
});

/* ---- what a lab saves for the next ------------------------------------------------------------------------------- */

test("a saved function brings what it reads, and nothing that only shares a word with it", async () => {
  const saved = async (code, saves, scene = "dock-room") => (await run({ scene, code, saves, maxTime: 60, lesson: "7.1" })).outcome.saved;
  const { update_pose: text } = await saved(programs.HOME, ["update_pose"]);
  assert.match(text, /^import math\n\n# metres per count: 0\.000576\nTICK = /);
  assert.ok(text.includes("def update_pose(pose, left_ticks, right_ticks):") && text.trimEnd().endsWith("return (x, y, theta + turn)"), text);
  // The program has a `pose` of its own, and so has the function: with `pose = task.start` along, no lab with a random start could import it.
  assert.ok(!text.includes("task.start"), text);
  assert.deepEqual(Object.keys(await saved(programs.FACE, ["turn_to_face"], "particle-room")), ["turn_to_face"]);
  const tricky = "import math\nGAIN = 2\nk = 5\nn = 0\nlist_of = [1]\ndef helper(k):\n    return k * GAIN\ndef count():\n    global n\n    n += 1\ndef work(x, scale=k):\n    n = [helper(k) for k in list_of]\n    def inner():\n        return math.pi\n    count()\n    return inner()\nx = 1\n";
  const { work } = await saved(tricky, ["work"]);
  for (const kept of ["import math", "GAIN = 2", "k = 5", "n = 0", "list_of = [1]", "def helper(k):", "def count():"]) assert.ok(work.includes(kept), `${kept} is needed:\n${work}`);
  assert.ok(!work.includes("x = 1"), work);
});

/* ---- two messages that could say 0 cm ------------------------------------------------------------------------------ */

test("a miss is never 0 cm, and neither is a stop on the pad", async () => {
  const said = async (check, more) => (await run({ scene: { base: "dock-room", ...more }, code: "sleep(1)\nrobot.stop()", maxTime: 2, checks: [check] })).outcome.checks[0].message;
  assert.equal(await said({ type: "stopped-in", goal: "dock" }), "Stopped less than 1 cm from the centre of the dock.");
  const ring = (r, more) => ({ goals: [{ id: "ring", x: -0.35, y: -0.65, r, label: "Ring", ...more }] });
  assert.equal(await said({ type: "reach", goal: "ring" }, ring(0.497)), "The rover never reached “Ring”. It came within 1 cm of it.");
  assert.equal(await said({ type: "reach", goal: "ring" }, ring(0.35)), "The rover never reached “Ring”. It came within 15 cm of it.");
  assert.equal(await said({ type: "reach", goal: "ring" }, ring(0.6, { after: 30 })), "The rover never reached “Ring”. It was there before 30 s, which does not count.");
});

/* ---- every lab on the page, and in the docs ------------------------------------------------------------------------ */

test("every lab passes with its solution, and not as it starts", async () => {
  for (const lab of labs.LABS) {
    if (!lab.solution) continue;
    for (const take of await runLesson(lab, lab.solution)) assert.ok(passes(take), `${lab.id}, ${take.label}: ${take.outcome.error?.message ?? take.outcome.checks.map((check) => check.message).join(" ")}`);
    if (!lab.starter.includes("___")) assert.ok(!(await runLesson(lab, lab.starter)).every(passes), `${lab.id} passes before anything is done`);
  }
});

test("the notes name the mistake", async () => {
  const said = async (lab, code) => (await runLesson(lab, code)).flatMap((take) => take.outcome.notes ?? []);
  const only = async (lab, code, words) => {
    const notes = new Set(await said(lab, code));
    assert.equal(notes.size, 1, `${lab.id}: ${[...notes].join(" / ") || "nothing said"}`);
    assert.match([...notes][0], words);
  };
  await only(labs.deadReckoning, programs.RECKONING_MIRRORED, /left is positive/);
  await only(labs.deadReckoning, programs.RECKONING_DOUBLE, /Both wheels rolled 5\.8 cm, and your `update_pose` moved the rover 11\.5 cm/);
  await only(labs.deadReckoning, programs.RECKONING_ALL_COUNTS, /Pass the change since the last pass/);
  await only(labs.drift, programs.DRIFT_NO_START, /Add the two/);
  const unkept = programs.DRIFT.replace("    pose = (x, y, theta)\n    last_left, last_right = left, right\n", "    pose = (x, y, pose[2] + (right - last_right - left + last_left) * TICK / robot.WHEEL_BASE)\n    last_left, last_right = left, right\n");
  assert.notEqual(unkept, programs.DRIFT);
  await only(labs.drift, unkept, /Put it back/);
  await only(labs.fromEstimate, programs.SEEN_TRUTH, /simulator's truth/);
  await only(labs.fromEstimate, programs.SEEN_START, /never left its start/);
  await only(labs.belief, programs.BELIEF_ZERO, /can never come back/);
  await only(labs.particles, programs.PARTICLES_NO_SQUARE, /scores 7\.4 when the scanner reads 1\.00 m/);
  await only(labs.particles, programs.PARTICLES_ABS, /It should score 1/);
  await only(labs.particles, programs.PARTICLES_TIMES, /still scores 1\.00/);
  await only(labs.particlesFresh, programs.PARTICLES_FRESH_UNASKED, /How many fresh guesses/);
  for (const lab of labs.LABS.filter((one) => one.solution)) assert.deepEqual(await said(lab, lab.solution), [], `${lab.id} says nothing about its solution`);
});

test("the docs' labs are the page's labs", async () => {
  // docs/authoring/where-am-i-labs.md, read as the lesson pages read MDX: a lesson pasted from it has to be the lab that was measured.
  const { evaluate } = await import("@mdx-js/mdx");
  const { readFileSync } = await import("node:fs");
  const page = readFileSync(new URL("../docs/authoring/where-am-i-labs.md", import.meta.url), "utf8");
  const found = { CodeLab: [], ClipQuiz: [], BatchRunner: [], PredictPanel: [] };
  const element = (type, props) => {
    if (type in found) found[type].push(props);
    return { type, props };
  };
  const components = Object.fromEntries(Object.keys(found).map((name) => [name, name]));
  for (const [, block] of page.matchAll(/^```mdx\n([\s\S]*?)\n```$/gm)) (await evaluate(block, { Fragment: "fragment", jsx: element, jsxs: element })).default({ components });

  /** As code-lab.tsx's tidyCode straightens a program written inside an attribute. */
  const tidy = (text) => {
    const lines = text.replace(/^(?: *\n)+/, "").trimEnd().split("\n");
    const cut = Math.min(...lines.filter((line) => line.trim()).map((line) => line.search(/\S/)));
    return `${lines.map((line) => line.slice(cut)).join("\n")}\n`;
  };
  const straight = (props) => Object.fromEntries(Object.entries(props).filter(([key]) => key !== "children").map(([key, value]) => [key, key === "starter" || key === "solution" ? tidy(value) : value]));
  const given = (props) => Object.fromEntries(Object.entries(props).filter(([key, value]) => value !== undefined && key !== "lesson"));
  assert.deepEqual(found.CodeLab.map((lab) => lab.id), labs.LABS.map((lab) => lab.id), "every lab, in the chapter's order");
  found.CodeLab.forEach((lab, i) => assert.deepEqual(straight(lab), given(labs.LABS[i]), lab.id));
  assert.ok(found.CodeLab.every((lab) => lab.children), "each says what to do");
  const [clip] = found.ClipQuiz;
  assert.deepEqual({ ...clip, replay: { ...clip.replay, code: tidy(clip.replay.code) } }, labs.pickupClip);
  assert.equal(found.PredictPanel.length, 5);

  const [wheels, gyro, spreads, pickups] = found.BatchRunner;
  assert.deepEqual([wheels.vary, gyro.vary], [labs.TWENTY_ROVERS, labs.TWENTY_ROVERS]);
  assert.deepEqual([spreads.variants, pickups.variants], [labs.SPREAD_TILES, labs.PICKUP_TILES]);
});

test("7.6 step 6: the clip's rover is set down 1.6 m away and never found again", async () => {
  const { replay } = labs.pickupClip;
  const [take] = await runLab({ scene: replay.scene, noise: replay.noise, maxTime: replay.duration, code: replay.code, variants: [{ label: "clip", seed: replay.seed }], checks: labs.lostRobot.checks });
  assert.ok(gapBy(take, 29.9).gap < 0.03, "found before the pickup");
  assert.ok([31, 45, 60].every((t) => gapBy(take, t).gap > 1), "and lost after it");
  // Its own copies of the two functions are the course's, so it is the run the lab gives.
  const [lab] = await runLesson(labs.lostRobot, programs.LOST_NO_FRESH, { variants: [{ label: "lab", seed: 25, scene: { pickup: { at: 30 } } }] });
  near(gapBy(take, 60).gap, gapBy(lab, 60).gap, 1e-9, "the same run");
});
