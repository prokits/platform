/**
 * Chapter 9, "Arms and hands", without a browser: the arm on its bench driven from Python, its scenes, contacts, efforts
 * and console lines, the sorting bench and its project, and the numbers the chapter's lessons quote. The programs are the
 * ones the development page /dev/arm-lab shows (src/app/dev/arm-lab/programs.ts), run by the code lab's real worker: the
 * same Python, the same simulator and the same checks as in the browser.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-arm-lab.mjs
 *
 * The numbers here are what this simulator gives. docs/authoring/arm-labs.md quotes the same ones, and writes out the
 * same labs: the last test holds the two together.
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

const scenes = await import("@/lib/python/scenes");
const { resolveScene, resolveWorlds, withRover } = scenes;
const { Recording } = await import("@/lib/python/recording");
const { COURSE_TOOLBOX } = await import("@/lib/python/course-toolbox");
const { resolveToolbox, toolboxImports } = await import("@/lib/python/toolbox");
const P = await import("@/app/dev/arm-lab/programs");
const labs = await import("@/app/dev/arm-lab/labs");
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

/** Run a program the way a lab would. One entry for each world: { label, outcome, recording, scene, ms }. `saved` is what the learner's own toolbox holds. */
async function runLab(props) {
  const kind = props.kind ?? "arm";
  const worlds = props.worlds ?? resolveWorlds(kind, withRover(resolveScene(kind, props.scene), props.rover), props.variants, props.noise);
  const { entries } = resolveToolbox(toolboxImports(props.code), props.lesson ?? null, props.saved ?? {}, COURSE_TOOLBOX);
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
/** What the lab itself wrote in the console: "0.11 The arm touched the tall box.", without its lines about the toolbox. */
const noted = (take) => take.recording.console.filter((line) => line.stream === "system" && !line.text.startsWith("Using the course's")).map((line) => `${line.t.toFixed(2)} ${line.text.trim()}`);
const near = (value, want, room, what) => assert.ok(Math.abs(value - want) <= room, `${what}: ${value}, not ${want} ± ${room}`);

const { BENCH_ARM } = await import("@/lib/sim/bench-arm");
const { BenchSim } = await import("@/lib/sim/bench-sim");
const { armIk, armRun, sortItems } = await import("@/lib/sim/bench-programs");
const { benchOf } = await import("@/lib/python/arm-bench");
const { withCall } = await import("@/lib/python/call");

/** A lab of the page with one of the chapter's programs in it. */
const runLesson = (lab, code, more = {}) => runLab({ ...lab, code, ...more });
const passed = (take) => take.outcome.status === "ok" && take.outcome.checks.every((check) => check.pass);
const said = (take) => (take.outcome.notes ?? []).map((note) => note.text ?? note);
/** The labels of the checks a run missed. */
const missed = (take) => take.outcome.checks.filter((check) => !check.pass).map((check) => check.label);
const saidOf = (take, label) => take.outcome.checks.find((check) => check.label.startsWith(label)).message;
/** The bench as it was when the run was over. */
const end = (take) => take.recording.bench(take.recording.duration);
const hand = (take) => [take.recording.measure("tip-x"), take.recording.measure("tip-y")];
const handAt = (take, x, y, room, what) => near(Math.hypot(hand(take)[0] - x, hand(take)[1] - y), 0, room, `${what}: the hand is at ${hand(take).map((v) => v.toFixed(3))}, and how far that is from (${x}, ${y})`);
const seconds = (take) => take.outcome.programTime;
/** The kind of error a program stopped with, and what the lab says about it. */
const stopped = (take) => ({ title: take.outcome.error?.title, message: take.outcome.error?.message ?? "" });
const TABLE = BENCH_ARM.table.y;
const FEEDS = labs.sortingArm.project.variants;
const [BOTTLE] = labs.newObject.variants;

/* ---- the bench ---------------------------------------------------------------------------------------------------- */

test("the benches: where the arm starts, what stands on them, and what a lesson can change", async () => {
  const bare = await run({ code: "print(arm.LINKS, arm.joints(), arm.tip(), arm.holding())" });
  assert.equal(bare.scene.bench, "arm-bench", "an arm lab without a scene gets the arm on its bench");
  assert.deepEqual(printed(bare), ["[0.15, 0.2] [1.5707963267948966, 0.0] (2.1431318985078683e-17, 0.35) None"]);
  const set = await run({ scene: { base: "arm-bench", start: [1.571, -1.571], holding: "package", items: [{ kind: "can", colour: "blue", x: 0.1 }] }, code: "x, y = arm.tip()\nprint(round(x, 2), round(y, 2), arm.holding())" });
  assert.deepEqual(printed(set), ["0.2 0.15 package"]);
  assert.deepEqual(end(set).items.map(({ kind, colour, state }) => [kind, colour, state]).sort(), [["can", "blue", "standing"], ["package", "red", "held"]]);
  const sorting = await run({ scene: "sorting-bench", code: "print(arm.look())\nsleep(1)\nprint(arm.look())\nprint(task.bins)" });
  assert.deepEqual(printed(sorting), ["('red', 'can', 0.232)", "('red', 'can', 0.232)", "{'red': (-0.12, -0.04), 'blue': (-0.21, -0.04), 'yellow': (-0.3, -0.04)}"]);
});

test("a variant changes the bench by name, and leaves the rest of the scene", () => {
  const worlds = resolveWorlds("arm", resolveScene("arm", { base: "arm-bench", start: [1.4, -1.9] }), [{ label: "A", scene: { pad: [0.2, 0.15] } }, { label: "B", scene: { items: [{ kind: "box", x: 0.2 }] } }]);
  assert.deepEqual(worlds.map(({ scene }) => [scene.start, scene.pad, scene.items]), [[[1.4, -1.9], [0.2, 0.15], undefined], [[1.4, -1.9], undefined, [{ kind: "box", x: 0.2 }]]]);
  assert.equal(resolveScene("arm", { base: "sorting-bench", feed: { seed: 3 } }).feed.seed, 3);
});

test("a bench that is set up wrong says what is wrong where the lab would be", () => {
  const why = (scene) => {
    try {
      resolveScene("arm", scene);
    } catch (error) {
      return error.message;
    }
    return "nothing";
  };
  for (const [scene, says] of [
    [{ base: "arm-bench", links: [0.1, 0.1] }, /^The arm bench has no "links"\. .* base: "reach-targets"\.$/],
    [{ base: "arm-bench", start: [4, 0] }, /^The arm cannot start with its shoulder at 4: it turns from -0\.35 to 3\.49 rad\.$/],
    [{ base: "arm-bench", start: [0, -1.571] }, /^The arm starts with its (forearm|gripper|fingers) touching the table\. Move its start, or what is in its way\.$/],
    [{ base: "arm-bench", pad: 0.2 }, /^The bench's pad is where the hand should go/],
    [{ base: "arm-bench", items: [{ kind: "crate", x: 0.2 }] }, /^There is no item called "crate"\. The items are box, can, /],
    [{ base: "arm-bench", items: [{ kind: "box", x: 0.6 }] }, /^The box needs an x on the table/],
    [{ base: "arm-bench", items: [{ kind: "box", colour: "green", x: 0.2 }] }, /^An item is red, blue or yellow, not "green"\.$/],
    [{ base: "arm-bench", holding: "tall box" }, /^The tall box is fixed to the table/],
    [{ base: "arm-bench", feed: { seed: 1 } }, /^Only "sorting-bench" has a feeder/],
    [{ base: "sorting-bench", feed: { seed: 1, bottle: 11 } }, /^bottle says which of the 10 items is the bottle/],
  ])
    assert.match(why(scene), says, JSON.stringify(scene));
});

test("the arm seen from above still works", async () => {
  const take = await run({ scene: "reach-targets", code: "arm.move_joints([0.5, 0.5])\nprint(len(arm.LINKS), arm.holding())" });
  assert.equal(take.outcome.status, "ok", take.outcome.error?.message);
  assert.deepEqual(printed(take), ["2 None"]);
});

/* ---- the calls ------------------------------------------------------------------------------------------------------ */

test("arm.move_joints waits until the arm arrives, and arm.set_joints does not", async () => {
  const waits = await run({ code: "arm.move_joints([0.5708, 0])\nprint(round(clock(), 2), round(arm.joints()[0], 3))" });
  assert.deepEqual(printed(waits), ["0.5 0.571"], "1 rad at 2 rad/s");
  const goes = await run({ code: "arm.set_joints([0.5708, 0])\nprint(clock())\nsleep(0.25)\nprint(round(arm.joints()[0], 2))" });
  assert.deepEqual(printed(goes), ["0", "1.07"]);
  const again = await run({ code: "arm.move_joints(arm.joints())\nprint(clock())" });
  assert.deepEqual(printed(again), ["0"], "a move to where the arm already is takes no time");
});

test("arm.grip takes 0.2 s and does not wait, and arm.holding() names what is held", async () => {
  const take = await run({ scene: { base: "arm-bench", items: [{ kind: "can", colour: "yellow", x: 0.2 }], start: armIk(0.2, -0.04, -1) }, code: "arm.grip(True)\nprint(clock(), arm.holding())\nsleep(0.2)\nprint(arm.holding())\narm.grip(False)\nsleep(0.2)\nprint(arm.holding())" });
  assert.deepEqual(printed(take), ["0 None", "yellow can", "None"]);
});

test("what the console says when a joint stops at its limit, something is touched, and the shoulder gives way", async () => {
  const limit = await run({ code: "import math\narm.move_joints([math.radians(-40), math.radians(-160)])\nprint([round(math.degrees(a)) for a in arm.joints()])", maxTime: 5 });
  assert.deepEqual(noted(limit).map((line) => line.slice(5)), ["The shoulder can turn from −20° to 200°; it stopped at −20°.", "The elbow can turn from −149° to 149°; it stopped at −149°."].concat(noted(limit).slice(2).map((line) => line.slice(5))));
  const [carry] = await runLesson(labs.carryOut, P.CARRY_OUT);
  assert.deepEqual(noted(carry), ["1.02 The shoulder gave way: holding 2 N 0.30 m out needs more than its 0.6 N·m."]);
  const [touch] = await runLesson(labs.straightDown, P.JOINT_MOVE);
  assert.deepEqual(noted(touch), ["0.11 The arm touched the tall box."], "stamped with the moment of the touch, as the check says it");
});

test("mistakes with the arm are said in words", async () => {
  const why = async (code, more = {}) => stopped(await run({ code, ...more }));
  assert.match((await why("arm.move_joints([0.5])")).message, /^This arm has 2 joints: give 2 angles, in radians\. arm\.move_joints\(q\) got 1\.$/);
  assert.match((await why("arm.move_joints(None)")).message, /^arm\.move_joints\(q\) needs a list of joint angles, such as \[0\.5, -1\.0\], and got None\./);
  assert.match((await why("arm.look()")).message, /There is no camera/);
  assert.match((await why("print(task.bins)")).message, /There are no bins in this scene\./);
  assert.match((await why('print(task.bins["green"])', { scene: "sorting-bench" })).message, /^There is no bin called 'green'\. `task\.bins` is looked up by colour: 'red', 'blue' or 'yellow'\.$/);
  assert.match((await why('task.bins["red"] = (0, 0)', { scene: "sorting-bench" })).message, /cannot be changed/);
  assert.match((await why("robot.stop()")).message, /^This lab has no rover\. It has an arm: use arm here\.$/);
  assert.match((await why("print(arm.tip())", { kind: "rover", scene: "open-floor" })).message, /^This lab has no arm\. It has a rover/);
});

/* ---- Python and TypeScript ------------------------------------------------------------------------------------------- */

/** The same program from src/lib/sim/bench-programs.ts, as a list of poses, one for each step. */
function inTypeScript(scene, program) {
  const resolved = resolveScene("arm", scene);
  const sim = new BenchSim(benchOf(resolved), { feed: resolved.feed });
  const poses = [[...sim.q]];
  program(armRun(sim, { onStep: (one) => poses.push([...one.q]) }), sim);
  return poses;
}

test("a program in Python and the same one in TypeScript take the same steps", async () => {
  const same = async (what, props, program) => {
    const take = await run(props);
    assert.equal(take.outcome.status, "ok", `${what}: ${take.outcome.error?.message}`);
    const poses = inTypeScript(props.scene, program);
    assert.equal(take.recording.count, poses.length, `${what}: how many steps`);
    poses.forEach((q, i) => take.recording.joints(i).forEach((angle, j) => near(angle, q[j], 1e-6, `${what}, step ${i}, joint ${j}`)));
  };
  for (const { label, scene: change } of labs.twoViews.variants) {
    const scene = { ...labs.twoViews.scene, ...change };
    await same(`9.3 ${label}, a joint move`, { scene, code: P.JOINT_MOVE }, (arm) => arm.moveJoints(armIk(0.2, -0.04, -1)));
    await same(`9.3 ${label}, a line`, { scene, code: P.STRAIGHT }, (arm) => arm.moveStraight(0.2, -0.04, -1, 0.1));
  }
  await same("9.4, out to full stretch", { scene: labs.reachOut.scene, code: P.REACH_OUT }, (arm) => {
    arm.moveStraight(0.348, 0, -1, 0.1);
    arm.sleep(0.1);
  });
  await same("9.4, the package", { scene: labs.carryOut.scene, code: P.CARRY_OUT }, (arm) => {
    arm.moveStraight(0.34, 0.05, -1, 0.1);
    arm.sleep(1);
  });
  for (const { label, scene, call } of labs.holdingOn.variants) {
    await same(`9.5 ${label}`, { scene: { base: "arm-bench", ...scene }, code: withCall(P.PICK, call) }, (arm) => {
      arm.pick(scene.items[0].x, TABLE);
      arm.sleep(1);
    });
  }
  for (const { label, scene } of [...FEEDS, BOTTLE]) await same(`9.6 ${label}`, { scene: { base: "sorting-bench", ...scene }, code: P.SORT, maxTime: 180 }, (arm, sim) => sortItems(sim, arm));
});

/* ---- the toolbox ------------------------------------------------------------------------------------------------------ */

/** What each of the chapter's labs puts in the toolbox, saved by running its reference as a learner would. */
async function savedByLearner(changed = {}) {
  const saved = {};
  for (const lab of labs.LABS.filter((one) => one.saves)) {
    const [take] = await runLesson(lab, changed[lab.id] ?? lab.solution);
    for (const [name, source] of Object.entries(take.outcome.saved)) (saved[name] ??= {})[lab.lesson] = { source, lab: lab.id };
  }
  return saved;
}

test("each lab saves its function, and the course's versions are the references' own", async () => {
  const saved = await savedByLearner();
  assert.deepEqual(Object.fromEntries(Object.entries(saved).map(([name, by]) => [name, Object.keys(by)])), { hand_at: ["9.1"], ik: ["9.2"], move_straight: ["9.3"], pick: ["9.5"], place: ["9.6"] });
  for (const [name, by] of Object.entries(saved)) {
    const [lesson] = Object.keys(by);
    assert.equal(COURSE_TOOLBOX.find((one) => one.name === name && one.lesson === lesson).source.trim(), by[lesson].source.trim(), `the course's ${name}`);
  }
});

test("a sort drives the learner's own pick, which brings its own move_straight and ik along", async () => {
  const saved = await savedByLearner();
  const code = "from toolbox import pick, place\ncolour, kind, x = arm.look()\nprint(pick(x, -0.10))\nplace(*task.bins[colour])\nprint(round(clock(), 2))";
  const { entries } = resolveToolbox(toolboxImports(code), "11.4", saved, COURSE_TOOLBOX);
  assert.deepEqual(entries.filter((entry) => entry.own).map((entry) => entry.name).sort(), ["ik", "move_straight", "pick", "place"], "the program asks for two functions and gets the ones they stand on");
  const [own, course] = [await run({ scene: "sorting-bench", lesson: "11.4", saved, code }), await run({ scene: "sorting-bench", lesson: "11.4", code })];
  assert.deepEqual(printed(own), printed(course));
  assert.equal(end(own).sorted, 1);
});

test("a lab names whose function it runs, and an unfinished one is the course's", async () => {
  const [first] = await runLesson(labs.twoViews, P.STRAIGHT);
  assert.match(first.recording.console[0].text, /^Using the course's `ik\(\)`\. Yours from 9\.2 isn't finished yet\./);
  const [own] = await runLesson(labs.twoViews, P.STRAIGHT, { saved: await savedByLearner() });
  assert.doesNotMatch(own.recording.console.map((line) => line.text).join(""), /course's/);
});

/* ---- the labs ---------------------------------------------------------------------------------------------------------- */

test("every lab passes with its solution, says nothing about it, and does not pass as it starts", async () => {
  for (const lab of labs.LABS.filter((one) => one.solution)) {
    const cases = lab.project ? [lab, { ...lab, variants: lab.project.variants }] : [lab];
    for (const one of cases)
      for (const take of await runLesson(one, lab.solution)) {
        assert.ok(passed(take), `${lab.id}, ${take.label}: ${take.outcome.error?.message ?? missed(take)}`);
        assert.deepEqual(said(take), [], `${lab.id} says nothing about its solution`);
      }
    if (lab.id !== "sorting-arm-bottle") assert.ok((await runLesson(lab, lab.starter)).some((take) => !passed(take)), `${lab.id} needs the learner`);
  }
  for (const lab of labs.LABS.filter((one) => !one.solution)) for (const take of await runLesson(lab, lab.starter)) assert.equal(take.outcome.status, "ok", `${lab.id}: ${take.outcome.error?.message}`);
});

test("the programs fit a phone, and the lists for their gaps hold the right answers", async () => {
  const { fillBlanks, findBlanks } = await import("@/lib/python/blanks");
  for (const lab of labs.LABS) {
    // 37 characters show at once on a phone. The longest line the chapter has is one of 9.1's with its gap filled.
    for (const line of lab.starter.split("\n")) assert.ok(line.length <= (lab.readOnly || lab.program ? 40 : 38), `${lab.id}: “${line}” is ${line.length} characters`);
    const blanks = findBlanks(lab.starter);
    if (!lab.blankChoices) {
      assert.equal(blanks.length, 0, `${lab.id} has gaps and no lists for them`);
      continue;
    }
    assert.equal(lab.blankChoices.length, blanks.length, `${lab.id}: a list for each gap`);
    for (const choice of lab.blankChoices.flat()) assert.ok(choice.length <= 32, `${lab.id}: “${choice}” is long for a list on a phone`);
    // One way of filling the gaps from the lists is the solution.
    const ways = lab.blankChoices.reduce((all, list) => all.flatMap((way) => list.map((choice) => [...way, choice])), [[]]);
    assert.equal(ways.filter((way) => fillBlanks(lab.starter, way) === lab.solution).length, 1, `${lab.id}: the lists hold the solution`);
    assert.notEqual(fillBlanks(lab.starter, lab.blankChoices.map((list) => list[0])), lab.solution, `${lab.id}: the right answer is not always the first`);
  }
});

/* ---- 9.1 and 9.2 ------------------------------------------------------------------------------------------------------- */

test("9.1: the hand at the plan's poses, and what each mistake prints", async () => {
  const variants = [...labs.twoJoints.variants, ...labs.otherArm.variants];
  const at = async (code) => (await runLesson(labs.twoJoints, code, { variants })).map((take) => ({ take, lines: printed(take) }));
  const right = await at(P.JOINTS);
  assert.deepEqual(right.map(({ lines }) => lines), [["hand_at:   0.275 0.13", "arm.tip(): 0.275 0.13"], ["hand_at:   0.2 0.15", "arm.tip(): 0.2 0.15"], ["hand_at:   0.2 0.15", "arm.tip(): 0.2 0.15"]]);
  right.forEach(({ take }, i) => near(seconds(take), [0.53, 0.79, 0.93][i], 0.005, "how long the move takes"));
  for (const [code, says, first] of [
    [P.JOINTS_NOT_ADDED, /the forearm points at `q1 \+ q2`/, ["0.175 -0.043", "0.0 -0.05", "0.144 0.158"]],
    [P.JOINTS_SWAPPED, /^Across is cos, up is sin\.$/, ["0.075 0.33"]],
    [P.JOINTS_L1, /^The forearm is the second link, `L2`: 0\.20 m\.$/, ["0.225 0.13"]],
  ]) {
    const wrong = await at(code);
    first.forEach((text, i) => assert.equal(wrong[i].lines[0], `hand_at:   ${text}`));
    for (const { take } of wrong) {
      assert.equal(missed(take).length, 2, "both checks miss");
      assert.equal(said(take).length, 1);
      assert.match(said(take)[0], says);
    }
  }
});

test("9.2: the reference's three pads and the point out of reach", async () => {
  const takes = await runLesson(labs.workingBackwards, P.IK);
  assert.deepEqual(takes.map((take) => printed(take)), [["shoulder 90.0 elbow -90.0", "hand_at says 0.2 0.15"], ["shoulder 36.3 elbow -62.7", "hand_at says 0.3 -0.0"], ["shoulder 126.9 elbow 90.0", "hand_at says -0.25 0.0"], ["(0.4, 0.0) is out of reach"]]);
  takes.forEach((take, i) => near(seconds(take), [0.79, 0.55, 0.79, 0][i], 0.005, take.label));
});

test("9.2: what each mistake looks like, and the one note beside it", async () => {
  for (const [what, code, says, ends] of [
    ["the lengths not squared", P.IK_NOT_SQUARED, /uses the squares of the lengths/, [[0, 0.35], [0, 0.35], [0, 0.35], [0, 0.35]]],
    ["atan2's two parts swapped", P.IK_ATAN_SWAPPED, /takes up first, then across/, [[0.15, 0.2], [0, 0.3], [0.209, 0.136], [0, 0.35]]],
    ["a plus for the minus", P.IK_PLUS, /minus the opening\.$/, [[0.307, -0.045], [0.324, -0.045], [-0.309, -0.045], [0, 0.35]]],
    ["elbow left out", P.IK_ONE_ELBOW, /^Multiply by `elbow`/, [[0.2, 0.15], [0.288, 0.084], [-0.25, 0], [0, 0.35]]],
    ["the opening's parts swapped", P.IK_OPENING_SWAPPED, /two parts are the wrong way round/, [[0.309, -0.045], [0.324, -0.045], [-0.257, -0.045], [0, 0.35]]],
  ]) {
    const takes = await runLesson(labs.workingBackwards, code);
    takes.forEach((take, i) => {
      handAt(take, ...ends[i], 0.002, `${what}, ${take.label}`);
      const wrong = missed(take);
      if (wrong.length > 0) assert.deepEqual(said(take).map((text) => says.test(text)), [true], `${what}, ${take.label}: ${said(take)}`);
    });
    assert.ok(takes.filter((take) => !passed(take)).length >= 3, what);
  }
  const [low] = await runLesson(labs.workingBackwards, P.IK_PLUS);
  assert.deepEqual(noted(low), ["0.58 The arm touched the table."]);
  assert.equal(saidOf(low, "End with the hand on the pad"), "The hand ended at (0.307, −0.045), 22 cm from the pad. It has to be within 2 mm.");
});

/* ---- 9.3 ----------------------------------------------------------------------------------------------------------------- */

test("9.3: the joint move touches the tall box, and the line passes it", async () => {
  const [low, high] = await runLesson(labs.twoViews, P.JOINT_MOVE);
  assert.deepEqual([noted(low), noted(high)], [["0.11 The arm touched the tall box."], ["0.16 The arm touched the tall box."]]);
  handAt(low, 0.221, 0.075, 0.001, "from the lower start");
  handAt(high, 0.235, 0.075, 0.001, "from the higher one");
  const [near15, near20] = await runLesson(labs.twoViews, P.STRAIGHT);
  near(seconds(near15), 1.9, 0.005, "19 cm at 10 cm/s");
  near(seconds(near20), 2.4, 0.005, "24 cm at 10 cm/s");
  for (const take of [near15, near20]) assert.deepEqual([...new Set(take.recording.handPath(0, 3).map(({ x }) => x.toFixed(3)))], ["0.200"], "straight down, to the millimetre");
  assert.equal(saidOf(near15, "End with the hand at (0.20, −0.04)"), "The hand is on (0.20, −0.04).");
});

test("9.3: what each mistake looks like", async () => {
  for (const [what, code, says, times, [x, y]] of [
    ["every step asks for the end", P.STRAIGHT_TO_THE_END, /^Every step asked for the end/, ["0.11", "0.16"], [0.221, 0.075]],
    ["from the end to the start", P.STRAIGHT_BACKWARDS, /runs from the end back to the start/, ["0.11", "0.17"], [0.2, 0.15]],
    ["no sleep", P.STRAIGHT_NO_SLEEP, /ran without `sleep\(\)`/, null, [0.2, 0.15]],
  ]) {
    const takes = await runLesson(labs.twoViews, code);
    takes.forEach((take, i) => {
      assert.deepEqual(said(take).map((text) => says.test(text)), [true], `${what}: ${said(take)}`);
      if (times) assert.equal(noted(take)[0], `${times[i]} The arm touched the tall box.`);
      else assert.match(noted(take)[0], /^0\.00 No time passed after `arm\.set_joints\(\)`/);
    });
    handAt(takes[0], x, y, 0.001, what);
  }
});

/* ---- 9.4 ----------------------------------------------------------------------------------------------------------------- */

test("9.4: out to 2 mm short of full stretch the elbow reaches 2 rad/s, and the hand falls behind on its line", async () => {
  const [take] = await runLesson(labs.reachOut, P.REACH_OUT);
  assert.deepEqual(printed(take), ["1.48 s, hand at 0.345 m", "1.58 s, hand at 0.348 m"]);
  const { recording } = take;
  const elbow = (i) => Math.abs(recording.jointSpeeds(i)[1]);
  const frames = [...Array(recording.count).keys()];
  assert.ok(frames.every((i) => elbow(i) < 2.0001), "never past the limit");
  const full = frames.find((i) => elbow(i) > 1.99);
  near(recording.handPath(full / 100, full / 100)[0].x, 0.338, 0.001, "where the elbow's bar is full");
  const off = Math.max(...recording.handPath(0, 2).map(({ y }) => Math.abs(y)));
  assert.ok(off < 1e-4, `${off} m off the line`);
  near(frames.find((i) => Math.abs(recording.handPath(i / 100, i / 100)[0].x - 0.348) < 1e-4) / 100, 1.54, 0.011, "the hand arrives");
});

test("9.4: 2 N is more than the shoulder holds from 0.30 m on: the arm sinks, and the package rests on the table", async () => {
  const [take] = await runLesson(labs.carryOut, P.CARRY_OUT);
  const { recording } = take;
  near(recording.measure("gave-way"), 1.02, 0.001, "the shoulder gives way");
  near(recording.handPath(1, 1)[0].x, 0.3, 0.001, "with the hand");
  near(recording.bench(1).efforts[0], 0.6, 0.002, "asking the shoulder for");
  assert.ok(recording.bench(1.02).efforts[1] < 0.5, "the elbow holds");
  const rest = [...Array(recording.count).keys()].find((i) => i > 100 && recording.bench(i / 100).efforts[0] === 0) / 100;
  near(rest, 1.67, 0.011, "the package reaches the table");
  near(end(take).items[0].bottom, TABLE, 0.0005, "its bottom");
  near(hand(take)[0], 0.341, 0.001, "how far out");
  assert.deepEqual(printed(take), ["holding package"]);
  assert.equal(recording.touches.length, 0, "coming to rest is not a touch");
});

test("9.4: the joint speeds, and what each mistake prints", async () => {
  const [right] = await runLesson(labs.awkwardPoses, P.SPEEDS);
  const lines = printed(right);
  assert.deepEqual([lines.length, lines[0], lines[10], lines[14]], [15, "x 0.2 shoulder 0.52 elbow 0.72 rad/s", "x 0.3 shoulder 0.67 elbow 1.13 rad/s", "x 0.34 shoulder 1.4 elbow 2.44 rad/s"]);
  for (const [code, first, says] of [
    [P.SPEEDS_NO_DT, "x 0.2 shoulder 0.0 elbow 0.0 rad/s", /Divide by `DT`/],
    [P.SPEEDS_SAME_JOINT, "x 0.2 shoulder 0.52 elbow 0.52 rad/s", /The elbow is `\[1\]`/],
    [P.SPEEDS_NO_ABS, "x 0.2 shoulder -0.52 elbow 0.72 rad/s", /its size: `abs\(\)`/],
  ]) {
    const [take] = await runLesson(labs.awkwardPoses, code);
    assert.equal(printed(take)[0], first);
    assert.deepEqual(said(take).map((text) => says.test(text)), [true], `${said(take)}`);
  }
});

/* ---- 9.5 ----------------------------------------------------------------------------------------------------------------- */

const inOrder = (lines) => runLab({ ...labs.pickOrder, code: labs.pickOrder.before + lines.join("\n") });

test("9.5: the pick in order holds the box, and the fingers have to be given their 0.2 s", async () => {
  const [take] = await inOrder(labs.pickOrder.lines);
  assert.ok(passed(take), `${missed(take)}`);
  near(seconds(take), 2.76, 0.005, "the whole pick");
  assert.deepEqual(printed(take), ["red box"]);
  // Waiting before closing, or after the lift, leaves the fingers closing on the way up.
  const { lines } = labs.pickOrder;
  const [grip, wait, up] = [4, 5, 6].map((i) => lines[i]);
  const [late] = await inOrder([...lines.slice(0, 4), grip, up, wait, lines[7]]);
  assert.deepEqual(printed(late), ["None"]);
});

test("9.5: pick holds a box, a can and a box further out, and what each mistake does", async () => {
  const names = ["red box", "blue can", "yellow box"];
  const right = await runLesson(labs.holdingOn, P.PICK);
  right.forEach((take, i) => {
    assert.deepEqual(printed(take), [`Holding: ${names[i]}`, `Still holding: ${names[i]}`]);
    near(seconds(take), [3.76, 3.83, 3.63][i], 0.005, take.label);
  });
  const low = await runLesson(labs.holdingOn, P.PICK_LOW);
  assert.deepEqual(low.map((take) => noted(take)[0]), ["1.71 The arm touched the table.", "1.78 The arm touched the table.", "1.58 The arm touched the table."]);
  assert.deepEqual(low.map(missed), Array(3).fill(["Touch nothing on the way"]), "the fingers still hold: only the touch counts against it");
  for (const [code, says, holds] of [
    [P.PICK_LOW, /^The fingertips touched the table/, names],
    [P.PICK_HIGH, /^The fingers closed above the item/, [null, null, null]],
    // The can is 4 cm tall, so the fingers, closing 2 cm higher than they should, still meet on it.
    [P.PICK_NO_WAIT, /^The fingers take 0\.2 s to close/, [null, "blue can", null]],
    [P.PICK_NO_BRACKETS, /Call it: `arm\.holding\(\)`/, names],
  ]) {
    const takes = await runLesson(labs.holdingOn, code);
    takes.forEach((take, i) => {
      assert.equal(end(take).holding, holds[i], `${take.label}`);
      if (!passed(take)) assert.deepEqual(said(take).map((text) => says.test(text)), [true], `${take.label}: ${said(take)}`);
    });
  }
  const [bare] = await runLesson(labs.holdingOn, P.PICK_NO_BRACKETS);
  assert.match(printed(bare)[0], /^Holding: <bound method _Arm\.holding of /);
});

/* ---- 9.6 ----------------------------------------------------------------------------------------------------------------- */

const sort = (code, more = {}) => runLesson(labs.sortingArm, code, { variants: [...FEEDS, BOTTLE], ...more });
const counts = (take) => [end(take).sorted, end(take).wrong, end(take).dropped];

test("9.6: the reference sorts ten of ten on each feed, and a feed takes a fraction of a second to run", async () => {
  const takes = await sort(P.SORT);
  assert.deepEqual(takes.map(counts), [[10, 0, 0], [10, 0, 0], [10, 0, 0], [9, 0, 1]]);
  takes.forEach((take, i) => {
    near(seconds(take), [62.74, 61.63, 65.47, 59.26][i], 0.005, take.label);
    assert.equal(take.recording.touches.length, 0);
    assert.ok(take.ms < 3000, `${take.label} took ${take.ms} ms`);
  });
  assert.deepEqual(takes[0].recording.landings.map(({ where, right }) => [where, right]), Array(10).fill(["bin", true]));
  const bottle = takes[3].recording;
  assert.deepEqual(printed(takes[3]), ["Missed the blue bottle", "Done at 59.3 s"]);
  near(bottle.console.find((line) => line.text.startsWith("Missed")).t, 21.63, 0.005, "when the bottle is missed");
  assert.deepEqual([...new Set(bottle.texts.get("state").map((one) => one.value))], ["wait", "pick", "carry", "missed"]);
});

test("9.6: straight moves at 0.20 m/s, and a joint move down", async () => {
  const saved = async (from, to) => savedByLearner({ "holding-on": P.swap(P.PICK, from, to) });
  const fast = P.PICK.replaceAll("elbow, 0.10)", "elbow, 0.20)");
  for (const [what, own, times] of [
    ["0.20 m/s", await savedByLearner({ "holding-on": fast }), [54.34, 53.23, 57.07]],
    ["a joint move down", await saved("    move_straight(x, y + 0.06,\n                  elbow, 0.10)", "    q = ik(x, y + 0.06, elbow)\n    arm.move_joints([q[0], q[1]])"), [56.6, 55.4, 59.3]],
  ]) {
    const takes = await runLesson(labs.sortingArm, P.SORT, { variants: FEEDS, saved: own });
    takes.forEach((take, i) => {
      assert.ok(passed(take), `${what}, ${take.label}: ${missed(take)}`);
      near(seconds(take), times[i], 0.15, `${what}, ${take.label}`);
    });
  }
});

test("9.6: what each mistake does", async () => {
  const set = await sort(P.SORT_SET_JOINTS);
  assert.deepEqual(set.map(counts), Array(4).fill([0, 0, 1]), "one can, dropped ten times");
  set.slice(0, 3).forEach((take, i) => {
    near(seconds(take), [23.74, 23.8, 23.76][i], 0.005, take.label);
    assert.equal(take.recording.landings.length, 10);
    assert.deepEqual(said(take).map((text) => /fell back onto the pad/.test(text)), [true]);
  });
  const down = await sort(P.SORT_ELBOW_DOWN);
  assert.deepEqual(down.map(counts), [[4, 4, 2], [6, 1, 3], [2, 3, 5], [4, 3, 3]]);
  assert.deepEqual(down.map((take) => take.recording.touches.length), [10, 10, 10, 9]);
  assert.match(noted(down[0])[0], /The shoulder can turn from −20° to 200°; it stopped at 200°\.$/);
  assert.match(noted(down[0])[1], /^3\.82 The arm touched the red bin\.$/);
  for (const take of down.slice(0, 3)) assert.deepEqual(said(take), ["On the left, elbow up is 1."]);
  for (const [code, title, says, message] of [
    [P.SORT_LOOK_ONCE, "TypeError", /Wait for the next item/, /None/],
    [P.SORT_BY_NAME, "KeyError", /Use `colour`/, /There is no bin called 'red can'/],
  ]) {
    const [take] = await sort(code, { variants: [FEEDS[0]] });
    assert.ok(stopped(take).title.startsWith(title), `${stopped(take).title}: ${stopped(take).message}`);
    assert.match(stopped(take).message, message);
    assert.deepEqual(said(take).map((text) => says.test(text)), [true], `${title}: ${said(take)}`);
  }
  const [waiting] = await sort(P.SORT_NOT_KEPT, { variants: [FEEDS[0]] });
  assert.deepEqual([waiting.outcome.status, counts(waiting)], ["time-limit", [1, 0, 0]], "the first can was on the pad already; it waits for the second until the time is up");
  assert.deepEqual(said(waiting), ["Your arm spent the last 175 s in 'wait' and never left it. Every state needs a way out.", "The loop never gets a new answer. Look again inside it and keep what you get: `seen = arm.look()`."]);
});

test("9.6: a pick made for bottles gets all ten", async () => {
  const takes = await sort(P.SORT_WITH_BOTTLES);
  assert.deepEqual(takes.map(counts), Array(4).fill([10, 0, 0]));
  near(seconds(takes[3]), 62.64, 0.005, "with the bottle in it");
});

test("9.6: the clip shows a can let go before the swing, and its cause is where the marker stands", async () => {
  const { clipWorld } = await import("@/lib/python/replay");
  const { replay, cause } = labs.dropClip;
  const [{ recording }] = await runLab({ worlds: [clipWorld(replay)], code: replay.code, maxTime: replay.duration, lesson: "9.6" });
  const opens = [...Array(recording.count).keys()].find((i) => i > 0 && recording.bench(i / 100).holding === null && recording.bench((i - 1) / 100).holding !== null) / 100;
  near(opens, cause.t, 0.011, "the fingers open");
  assert.deepEqual(recording.landings.slice(0, 2).map(({ item, where }) => [item, where]), [["red can", "table"], ["red can", "table"]]);
  near(recording.landings[0].t, 2.89, 0.011, "the can is back on the pad");
});

/* ---- links ----------------------------------------------------------------------------------------------------------------- */

test("a link to a feed's run gives the same run", async () => {
  const { packReplay, unpackReplay, replayWorld, REPLAY_LIMIT, SIM_VERSION } = await import("@/lib/python/replay");
  const spec = { sim: SIM_VERSION, kind: "arm", scene: labs.sortingArm.scene, variant: FEEDS[1], code: P.SORT, maxTime: 180 };
  const packed = await packReplay(spec);
  assert.ok(packed.length < REPLAY_LIMIT, `${packed.length} characters`);
  const back = await unpackReplay(packed);
  const [first] = await runLab({ ...spec, variants: [FEEDS[1]], lesson: "9.6" });
  const [again] = await runLab({ worlds: [replayWorld(back)], code: back.code, maxTime: back.maxTime, lesson: "9.6" });
  assert.deepEqual([again.recording.count, counts(again)], [first.recording.count, counts(first)]);
  assert.deepEqual(again.recording.joints(3000), first.recording.joints(3000));
});

/* ---- the lessons' page ----------------------------------------------------------------------------------------------------- */

test("the docs' labs are the page's labs", async () => {
  // docs/authoring/arm-labs.md, read as the lesson pages read MDX: a lesson pasted from it has to be the lab that was measured.
  const { evaluate } = await import("@mdx-js/mdx");
  const { readFileSync } = await import("node:fs");
  const page = readFileSync(new URL("../docs/authoring/arm-labs.md", import.meta.url), "utf8");
  const found = { CodeLab: [], OrderAndRun: [], ClipQuiz: [], PredictPanel: [], FlightRecorder: [], ExplainMoment: [] };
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
  const programs = new Set(["starter", "solution", "before", "after", "code"]);
  /** Props as the widget reads them: programs straightened, and `lesson` left to the page. */
  const plain = (props) => Object.fromEntries(Object.entries(props).filter(([key, value]) => value !== undefined && key !== "children" && key !== "lesson").map(([key, value]) => [key, programs.has(key) ? tidy(value) : key === "replay" ? plain(value) : value]));
  assert.deepEqual(found.CodeLab.map((lab) => lab.id), labs.LABS.map((lab) => lab.id), "every lab, in the chapter's order");
  found.CodeLab.forEach((lab, i) => assert.deepEqual(plain(lab), plain(labs.LABS[i]), lab.id));
  assert.ok([...found.CodeLab.filter((lab) => lab.solution && lab.id !== "sorting-arm-bottle"), ...found.OrderAndRun].every((lab) => lab.children), "each says what to do");
  assert.deepEqual(found.OrderAndRun.map(plain), [plain(labs.pickOrder)]);
  assert.deepEqual(found.ClipQuiz.map(plain), labs.CLIPS.map(plain));
  assert.deepEqual(found.FlightRecorder.map(plain), [plain(labs.bothViews)]);
  assert.equal(found.PredictPanel.length, 6);
  assert.ok(found.PredictPanel.every(({ options }) => options.filter((option) => option.correct).length === 1 && options.every((option) => option.correct || option.feedback)));
  assert.deepEqual(found.ExplainMoment.map(({ lab }) => lab), ["sorting-arm"]);
});
