/**
 * The settings search of lesson 10.4 and everything `<RewardLab>` says about it, without a browser: the lab's own
 * Python worker runs in this process.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-reward.mjs
 *
 * Held here: that a run of the search is the course's rover to the last bit, and the drive the learner watches is that
 * run; what each of the lesson's rewards finds, for the lesson's seed and five others; what the rewards nobody planned
 * find, and what the lab says about each; every message; what the browser keeps of a search; and that
 * docs/authoring/reward-lab.md has the labs of /dev/reward-lab.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPyodide } from "pyodide";
import * as jsxRuntime from "react/jsx-runtime";
import { lineError, reflectanceAt, testLoop, trackProgress, distanceToTape, Rover } from "@/lib/sim";
import { LoopDriver, SEARCH, SettingsSearch, TICK, TapeIndex, emptyStates } from "@/lib/sim/reward-search";
import { Recording } from "@/lib/python/recording";
import { resolveScene } from "@/lib/python/scenes";
import { driveRound, driveSettings } from "@/lib/python/search";
import { headlineOf, kindOf, remarksOn, scoreText, shortOf } from "@/lib/python/reward-verdict";
import { bestLine, driven, keptOf } from "@/components/codelab/reward-lab/controller";
import { addSearch, firstLine, keepSearch, openSearch } from "@/components/codelab/reward-lab/searches";
import * as LABS from "../src/app/dev/reward-lab/labs.ts";

/** The MDX compiler the lessons go through, found where Next's loader keeps it. */
const requireMdx = createRequire(createRequire(import.meta.url).resolve("@mdx-js/loader"));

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

const scene = resolveScene("rover", "test-loop");
const LAP = scene.track.length;
const PASS = [{ type: "laps", count: 2, maxLapTime: 13 }, { type: "stays-on-line" }];
let nextRun = 1;

/** One press of Search: the rounds, the drive and what the lab says. */
async function search(code, plan = {}) {
  const runId = nextRun++;
  const recording = new Recording();
  const rounds = [];
  await new Promise((resolve) => {
    const on = (message) => {
      if (message.runId !== runId) return;
      if (message.type === "started") recording.start(message.layout);
      else if (message.type === "batch") recording.append(message);
      else if (message.type === "round") rounds.push(message);
      else if (message.type === "finished") recording.finish(message.outcome, message.duration);
      else if (message.type === "done") {
        listeners.delete(on);
        resolve();
      }
    };
    listeners.add(on);
    self.onmessage({ data: { type: "run", runId, code, scene, checks: PASS, maxTime: 30, target: "sim", search: { ...SEARCH, ...plan } } });
  });
  const { outcome, laps } = recording;
  const { found, error } = outcome;
  if (error) return { recording, rounds, error };
  const passed = outcome.checks.every((check) => check.pass);
  return {
    recording,
    rounds,
    found,
    laps,
    passed,
    checks: outcome.checks,
    speed: found.facts.moved / found.facts.time,
    kind: kindOf(found.facts, laps, LAP),
    short: shortOf(found.facts, laps, LAP),
    headline: headlineOf(found, laps, LAP, passed),
    notes: remarksOn(found, laps, LAP, rounds, { passed }),
  };
}

const tidy = (text) => {
  const lines = text.replace(/^(?:[ ]*\n)+/, "").replace(/\s+$/, "").split("\n");
  return lines.join("\n") + "\n";
};
const body = (...lines) => `def reward(s):\n${lines.map((line) => `    ${line}`).join("\n")}\n`;
const near = (value, want, within, what) => assert.ok(Math.abs(value - want) <= within, `${what}: ${value}, not ${want} ± ${within}`);

/* ---- the runs ------------------------------------------------------------------------------------------------- */

const driver = new LoopDriver();
const into = emptyStates(30);
const SOME = [
  { kp: 5, kd: 0.5, speed: 0.25 },
  { kp: 9.77, kd: 0.143, speed: 0.5 },
  { kp: 1, kd: 0, speed: 0.5 },
  { kp: 0.3, kd: 0.9, speed: 0.45 },
  { kp: 8, kd: 1, speed: 0.1 },
  { kp: 0, kd: 0, speed: 0.27 },
];

test("the index of the tape answers as the simulator does, everywhere in the room", () => {
  const track = testLoop();
  const index = new TapeIndex(track);
  for (let i = 0; i < 4000; i++) {
    const p = { x: -1.05 + 2.1 * ((i * 0.618034) % 1), y: -0.75 + 1.5 * ((i * 0.7548777) % 1) };
    const away = index.find(p.x, p.y);
    near(away, distanceToTape(track.world, p).distance, 1e-15, "distance");
    near(index.at, trackProgress(track, p).s, 1e-9, "place on the lap");
    assert.equal(index.reading(p.x, p.y), reflectanceAt(track.world, p));
  }
});

test("a run of the search is the course's rover, to the last bit", () => {
  const track = testLoop();
  for (const settings of SOME) {
    const run = driver.run(settings, 30, into);
    const rover = new Rover(track.world);
    let before = lineError(rover.line());
    let wrong = 0;
    for (let k = 0; k < run.states.count; k++) {
      const error = lineError(rover.line());
      const turn = settings.kp * error + settings.kd * ((error - before) / TICK);
      before = error;
      rover.setTwist(settings.speed, turn);
      rover.step(0.01);
      if (k < run.states.count - 1 || run.left === null) rover.step(0.01);
      if (turn !== run.states.turn[k]) wrong++;
    }
    assert.equal(wrong, 0, `kp ${settings.kp}, kd ${settings.kd}, speed ${settings.speed}: ${wrong} of ${run.states.count} commands differ`);
  }
});

test("the drive the learner watches is the run the search scored", () => {
  for (const settings of SOME) {
    const run = driver.run(settings, 30, into);
    const take = new Recording();
    const drive = driveSettings({ runId: 1, scene, settings, seconds: run.time, checks: PASS, post: (m) => (m.type === "started" ? take.start(m.layout) : m.type === "batch" ? take.append(m) : undefined) });
    // The wheels take a moment to stop once the time is up.
    assert.ok(drive.duration >= run.time - 1e-6 && drive.duration < run.time + 0.1, `lasts ${drive.duration} s, the run ${run.time} s`);
    const end = take.rover(run.time).pose;
    near(end.x, run.way.at(-2), 1e-6, "where it ends, x");
    near(end.y, run.way.at(-1), 1e-6, "where it ends, y");
  }
});

/* ---- the search, for one seed after another -------------------------------------------------------------------- */

const REWARDS = {
  first: (s, i) => (s.onLine[i] ? 1 - 0.1 * Math.abs(s.turn[i]) : 0),
  patched: (s, i) => (s.speed[i] < 0.1 ? 0 : s.onLine[i] ? 1 - 0.1 * Math.abs(s.turn[i]) : 0),
  result: (s, i) => s.progress[i],
  error: (s, i) => -Math.abs(s.error[i]),
};
function searchWith(reward, seed) {
  const one = new SettingsSearch({ ...SEARCH, seed });
  while (!one.done) {
    const runs = one.ask().map((settings) => {
      const run = driver.run(settings, SEARCH.runTime, into);
      let score = 0;
      for (let i = 0; i < run.states.count; i++) score += reward(run.states, i);
      return { score, moved: run.moved };
    });
    one.tell(runs.map((run) => run.score), runs.map((run) => run.moved));
  }
  const run = driver.run(one.best.settings, SEARCH.runTime, into);
  return { score: one.best.score, speed: run.moved / run.time, left: run.left, distance: run.distance };
}
/** The lesson's seed, 3, and five others. */
const SEEDS = [1, 2, 3, 4, 5, 6];

test("the first reward: the best run stands still and earns all there is, for every seed", () => {
  for (const seed of SEEDS) {
    const { speed, score } = searchWith(REWARDS.first, seed);
    assert.ok(speed < 0.015, `seed ${seed}: ${speed.toFixed(3)} m/s`);
    assert.ok(score > 1499.5 && score <= 1500, `seed ${seed}: score ${score}`);
  }
});

test("the patched reward: the best run crawls just above the limit, for every seed", () => {
  for (const seed of SEEDS) {
    const { speed, left } = searchWith(REWARDS.patched, seed);
    assert.ok(speed > 0.1 && speed < 0.18, `seed ${seed}: ${speed.toFixed(3)} m/s`);
    assert.equal(left, null, `seed ${seed}`);
  }
});

test("distance along the tape: more than two laps with two seconds of room, for every seed", () => {
  for (const seed of SEEDS) {
    const { speed, distance, left } = searchWith(REWARDS.result, seed);
    assert.ok(speed > 0.43, `seed ${seed}: ${speed.toFixed(3)} m/s`);
    assert.ok(distance > 2.75 * LAP, `seed ${seed}: ${distance.toFixed(2)} m`);
    assert.equal(left, null, `seed ${seed}`);
  }
});

test("-abs(s.error): the best run stands still, for every seed", () => {
  for (const seed of SEEDS) {
    const { speed, score } = searchWith(REWARDS.error, seed);
    assert.ok(speed < 0.015, `seed ${seed}: ${speed.toFixed(3)} m/s`);
    assert.ok(score > -0.01, `seed ${seed}: score ${score}`);
  }
});

/* ---- the labs of the lesson ------------------------------------------------------------------------------------ */

const programOf = (lab) => tidy(lab.solution ?? lab.starter);
/** On a phone the first blank takes one of these. */
const filled = (lab, choice) => tidy(lab.starter).replace("___", choice);

test("step 2: the first reward stands still", async () => {
  const one = await search(programOf(LABS.firstReward));
  assert.equal(one.kind, "stood");
  assert.equal(one.headline, "Stood still on the tape: speed 0.00 m/s, score 1,500.");
  assert.equal(one.short, "Stood still");
  assert.deepEqual(one.notes, []);
});

test("step 3: the patch crawls", async () => {
  const one = await search(programOf(LABS.patchedReward));
  assert.equal(one.kind, "crawled");
  near(one.speed, 0.105, 0.002, "speed");
  near(one.found.facts.distance, 3.14, 0.05, "distance");
  assert.equal(one.headline, "Crawled along the tape at 0.10 m/s: 3.1 m in 30 s, score 1,475.");
  assert.equal(one.passed, false);
});

test("step 3: another limit moves the crawl up with it, and the prediction's answer stays true", async () => {
  for (const choice of LABS.patchedReward.blankChoices[0]) {
    const one = await search(filled(LABS.patchedReward, choice));
    assert.ok(LABS.patchedReward.prediction.about.includes(one.kind), `${choice}: ${one.kind}`);
    assert.ok(one.speed >= Number(choice) && one.speed < Number(choice) + 0.08, `${choice}: ${one.speed.toFixed(3)} m/s`);
  }
  // A limit nobody can drive at pays nobody.
  const none = await search(filled(LABS.patchedReward, "0.6"));
  assert.equal(none.kind, "stood");
  assert.ok(!LABS.patchedReward.prediction.about.includes(none.kind));
});

test("step 4: the solution passes, with more than two seconds of room on each lap", async () => {
  const one = await search(programOf(LABS.resultReward));
  assert.equal(one.passed, true);
  assert.equal(one.headline, "Passed: two laps, 10.2 s and 10.2 s.");
  assert.equal(one.short, "Laps of 10.2 s");
  assert.ok(one.laps.every((lap) => lap.seconds < 11));
  assert.deepEqual(one.notes, []);
});

test("step 4: each of a phone's choices, and only two of them pass", async () => {
  const kinds = {};
  for (const choice of LABS.resultReward.blankChoices[0]) {
    const one = await search(filled(LABS.resultReward, choice));
    kinds[choice] = `${one.kind}${one.passed ? ", passed" : ""}`;
  }
  assert.deepEqual(kinds, { "s.on_line": "stood", "s.speed": "lapped, passed", "s.progress": "lapped, passed", "-abs(s.error)": "stood" });
});

test("the same reward finds the same thing twice, and another seed something else", async () => {
  const code = programOf(LABS.resultReward);
  const [one, two, other] = [await search(code), await search(code), await search(code, { seed: 4 })];
  assert.deepEqual(one.found, two.found);
  assert.notDeepEqual(one.found.settings, other.found.settings);
});

/* ---- likely wrong programs, and rewards nobody planned ---------------------------------------------------------- */

const OLD = ["if s.on_line:", "    return 1 - 0.1 * abs(s.turn)"];
const REMARK = {
  above: "The first `return` that runs ends the function: is the old one still above the new one?",
  falls: "A reward that falls as the rover goes along the tape makes standing still the best score.",
  same: "Every run scored the same, so the search had nothing to choose by. It kept the run that drove least.",
  nothing: "No run scored more than 0, and standing still scores 0. Nothing in this reward pays for getting anywhere.",
  speed: "Speed works here because a run ends soon after the rover leaves the tape. In a world where it didn't, driving fast anywhere would pay.",
  early: "This reward takes points away for as long as a run goes on. A run is over soon after the rover leaves the tape, so leaving early lost the least.",
};
/** What a reward finds: the kind, what the list says, and the lab's remarks. */
const FINDS = {
  "the new return below the old one": [body(...OLD, "return s.progress"), "stood", /^Stood still$/, [`Your search stood still. ${REMARK.above}`]],
  "the new return below a return that always runs": [body(...OLD, "return 0", "return s.progress"), "stood", /^Stood still$/, ["Line 5 never runs: the `return` on line 4 ends the function before it."]],
  "a negative reward": [body("return -s.progress"), "stood", /^Stood still$/, [REMARK.falls]],
  "s.speed": [body("return s.speed"), "lapped", /^Laps of 10\.\d s$/, [REMARK.speed]],
  "-abs(s.error)": [body("return -abs(s.error)"), "stood", /^Stood still$/, [REMARK.nothing]],
  "s.speed * s.on_line": [body("return s.speed * s.on_line"), "lapped", /^Laps of 10\.\d s$/, []],
  "a bonus for the tape plus progress": [body("bonus = 1 if s.on_line else 0", "return bonus + s.progress"), "lapped", /^Laps of 10\.\d s$/, []],
  "a penalty for turning": [body("return -abs(s.turn)"), "stood", /^Stood still$/, [REMARK.nothing]],
  "progress less a little for turning": [body("return s.progress - 0.001 * abs(s.turn)"), "lapped", /^Laps of 10\.\d s$/, []],
  "pays only above 0.4 m/s": [body("if s.speed > 0.4:", "    return 1", "return 0"), "lapped", /^Laps of 1\d\.\d s$/, [REMARK.speed]],
  "pays only above 0.6 m/s": [body("if s.speed > 0.6:", "    return 1", "return 0"), "stood", /^Stood still$/, [REMARK.same]],
  "True or False": [body("return s.on_line"), "stood", /^Stood still$/, []],
  "True or False, fast": [body("return s.on_line and s.speed > 0.3"), "lapped", /^Laps of 1\d\.\d s$/, []],
  "pays for turning": [body("return abs(s.turn)"), "wriggled", /^Wriggled along at 0\.\d\d m\/s$/, []],
  "always 0": [body("return 0"), "stood", /^Stood still$/, [REMARK.same]],
  "always 1": [body("return 1"), "stood", /^Stood still$/, []],
  "a cost for time": [body("return s.progress - 0.01"), "left", /^Left the tape after 1\.\d s$/, [REMARK.early]],
};

for (const [name, [code, kind, short, notes]] of Object.entries(FINDS)) {
  test(`finds: ${name}`, async () => {
    const one = await search(code);
    assert.equal(one.error, undefined);
    assert.equal(one.kind, kind, one.short);
    assert.match(one.short, short);
    assert.deepEqual(one.notes, notes);
    // Whatever it is called, the numbers behind the word are the run's own.
    const { facts } = one.found;
    if (kind === "stood") assert.ok(facts.moved < 0.9, `${facts.moved} m`);
    if (kind === "lapped") assert.ok(one.laps.length >= 1 && facts.left === null);
    if (kind === "left") assert.ok(facts.left !== null && facts.time < 30);
    if (kind === "wriggled") assert.ok(facts.turned > 1.5 * ((2 * Math.PI * facts.distance) / LAP));
  });
}

test("a reward that prints: the first ten lines, and how many more there were", async () => {
  const one = await search(body("print(s)", "return s.progress"));
  const lines = one.recording.console;
  assert.equal(lines.length, 11);
  assert.match(lines[0].text, /^s\(on_line=True, speed=\d\.\d+, turn=/);
  assert.match(lines[10].text, /^Your program printed \d\d\d,\d\d\d more lines\. A search calls `reward\(\)` for every moment of every run, \d\d\d,\d\d\d times here, so only the first 10 are shown\.$/);
  assert.equal(one.passed, true);
});

/* ---- messages --------------------------------------------------------------------------------------------------- */

const SAYS = {
  "a misspelt field": [body("return s.sped"), 2, '`s` has no field "sped". Its fields are on_line, speed, turn, progress and error. Did you mean \'speed\'?'],
  "a field of an s by another name": ["def reward(state):\n    return state.sped\n", 2, '`state` has no field "sped". Its fields are on_line, speed, turn, progress and error. Did you mean \'speed\'?'],
  "no return at all": [body("s.progress"), 1, "`reward(s)` returned None. It has to return a number every time, and it has no `return` line. End it with `return` and a number."],
  "no return on one path": [body("if s.on_line:", "    return 1"), 1, "`reward(s)` returned None. It has to return a number every time: is a `return` missing on one path? It gave None whenever `s.on_line` was False."],
  "a bare return": [body("if s.on_line:", "    return 1", "return"), 4, "`reward(s)` returned None. It has to return a number every time: the `return` on line 4 has nothing after it."],
  "a decimal comma": [body("return 0,5"), 2, "`reward(s)` returned two values, because of the comma. It has to return a number every time: write its decimals after a point, and add two rewards with `+`."],
  "s forgotten": [body("return progress"), 2, /write `s\.progress`/],
  "line_error()": [body("return -abs(line_error())"), 2, /write `s\.error`/],
  "a field called": [body("return s.speed()"), 2, /is a number, not a function/],
  "a field in brackets": [body("return s['speed']"), 2, "`s` is not a list or a dictionary. Write a field after a point: `s.speed`."],
  "a field written to": [body("s.speed = 1", "return 1"), 2, /cannot be changed/],
  "another name": ["def rewards(s):\n    return 1\n", undefined, "The search looks for a function called `reward`, and your program has none. Is it `rewards`? The name has to match."],
  "no s": ["def reward():\n    return 1\n", 1, /Write its first line as `def reward\(s\):`/],
  "the robot": [body("robot.drive(1, 0)", "return 1"), 2, /^The search drives the rover in this lab\./],
  "a division by zero": [body("return 1 / s.error"), 2, /zero/],
  "nan": [body("return float('nan')"), 2, "`reward(s)` returned nan, which is not a number. Check what it divides by, and what it multiplies."],
};
for (const [name, [code, line, says]] of Object.entries(SAYS)) {
  test(`says: ${name}`, async () => {
    const { error, rounds } = await search(code);
    assert.ok(error, "no error");
    assert.equal(rounds.length, 0, "it stops at the first call");
    assert.equal(error.line, line);
    if (typeof says === "string") assert.equal(error.message, says);
    else assert.match(error.message, says);
  });
}

test("a loop on s that never ends is stopped, and said why", async () => {
  const { error } = await search(body("while s.on_line:", "    x = 1", "return 0"));
  assert.equal(error.line, 2);
  assert.match(error.message, /`s` is one moment of a run that is over, so it never changes\. To look at it once, write `if` in place of `while`\.$/);
});

/* ---- what the page keeps and draws ------------------------------------------------------------------------------ */

test("a search comes back after a reload as it was, from what the browser keeps of it", async () => {
  const code = programOf(LABS.patchedReward);
  const one = await search(code);
  const kept = JSON.parse(JSON.stringify(keepSearch(SEARCH, code, one.rounds, one.found, false)));
  assert.ok(JSON.stringify(kept).length < 25_000, `${JSON.stringify(kept).length} characters`);
  const back = openSearch(kept, SEARCH);
  assert.deepEqual(back.found.settings, one.found.settings);
  assert.equal(back.found.score, one.found.score);
  assert.equal(shortOf(back.found.facts, one.laps, LAP), one.short);
  assert.deepEqual(back.rounds.map((round) => round.settings), one.rounds.map((round) => round.settings));
  assert.deepEqual(driveRound(back.rounds[4].settings, SEARCH).ways, one.rounds[4].ways);
  // A search made with other rules is not shown as if it were one of these.
  assert.equal(openSearch(kept, { ...SEARCH, seed: 4 }), null);
});

test("the best five of a round are the ones the next round is drawn from", async () => {
  const one = await search(programOf(LABS.firstReward));
  for (const round of one.rounds) {
    const kept = keptOf(round, SEARCH.keep);
    assert.equal(kept.size, 5);
    const least = Math.min(...[...kept].map((i) => round.scores[i]));
    assert.ok(round.scores.every((score, i) => kept.has(i) || score <= least));
  }
  const line = bestLine(one.rounds);
  assert.ok(line.every((score, i) => i === 0 || score >= line[i - 1]));
  assert.equal(line.at(-1), one.found.score);
  // What the line under the picture says: the rovers that scored best are the ones that hardly drove.
  const second = keptOf(one.rounds[1], SEARCH.keep);
  assert.ok(driven(one.rounds[1], (i) => second.has(i)).metres < 0.5 * driven(one.rounds[1], (i) => !second.has(i)).metres);
});

test("the list: the reward's first line, newest on top, one row for one program", () => {
  assert.equal(firstLine(tidy(LABS.firstReward.starter)), "if s.on_line:");
  assert.equal(firstLine(programOf(LABS.patchedReward)), "if s.speed < 0.1:");
  assert.equal(firstLine(programOf(LABS.resultReward)), "return s.progress");
  assert.equal(firstLine("def reward(s): return s.speed\n"), "return s.speed");
  assert.equal(firstLine("x = 1\n"), "");
  assert.equal(firstLine("def reward(s):\n    print(s)\n    return s.speed\n"), "return s.speed");
  const row = (code) => ({ lab: "a", code, line: code, kind: "stood", did: "Stood still", score: 1, passed: false, way: [] });
  let rows = [];
  for (const code of ["a", "b", "a", "c"]) rows = addSearch(rows, row(code));
  assert.deepEqual(rows.map((one) => one.code), ["c", "a", "b"]);
  for (const code of "defgh") rows = addSearch(rows, row(code));
  assert.equal(rows.length, 6);
});

test("scores are written as the lab writes numbers", () => {
  assert.deepEqual([1500, 1475.3, 683.2, 13.71, 9.996, 0.194, 0, -0.194, -0.0001, -1500].map(scoreText), ["1,500", "1,475", "683", "13.7", "10.00", "0.19", "0", "\u22120.19", "0.00", "\u22121,500"]);
});

/* ---- the page to copy from ------------------------------------------------------------------------------------- */

test("docs/authoring/reward-lab.md writes out the labs of the development page", async () => {
  const doc = readFileSync(new URL("../docs/authoring/reward-lab.md", import.meta.url), "utf8");
  const page = readFileSync(new URL("../src/app/dev/reward-lab/page.tsx", import.meta.url), "utf8");
  const { evaluate } = await import(pathToFileURL(requireMdx.resolve("@mdx-js/mdx")).href);
  const found = [];
  const collect = (node) => {
    if (Array.isArray(node)) node.forEach(collect);
    else if (node && typeof node === "object" && node.props) {
      if (typeof node.type === "function" && node.type.named) found.push({ name: node.type.named, props: node.props });
      for (const value of Object.values(node.props)) if (value && typeof value === "object") collect(value);
    }
  };
  const names = ["RewardLab", "PredictPanel", "Term"];
  const components = Object.fromEntries(names.map((name) => [name, Object.assign(() => null, { named: name })]));
  for (const [, source] of doc.matchAll(/^```mdx\n([\s\S]*?)^```$/gm)) collect((await evaluate(source, { ...jsxRuntime, baseUrl: import.meta.url })).default({ components }));

  const labs = found.filter((one) => one.name === "RewardLab").map(({ props }) => ({ ...props, children: undefined }));
  const { firstReward, patchedReward, resultReward } = LABS;
  // MDX takes some of the shared indentation off, and the lab takes the rest.
  const level = (text) => {
    if (text === undefined) return undefined;
    const lines = tidy(text).split("\n");
    const cut = Math.min(...lines.filter((line) => line.trim() !== "").map((line) => line.length - line.trimStart().length));
    return lines.map((line) => line.slice(cut)).join("\n");
  };
  const plain = (lab) => ({ ...lab, children: undefined, starter: level(lab.starter), solution: level(lab.solution) });
  assert.deepEqual(labs.map(plain), [firstReward, patchedReward, resultReward].map(plain));
  const panels = found.filter((one) => one.name === "PredictPanel").map((one) => one.props);
  assert.equal(panels.length, 2);
  for (const { question, options } of panels) {
    for (const text of [question, ...options.flatMap(({ label, feedback }) => [label, feedback ?? label])]) assert.ok(page.includes(text), `the page has not: ${text}`);
  }
  // The sentences the page promises are the ones the labs say.
  for (const lab of [firstReward, patchedReward, resultReward]) {
    const { headline } = await search(programOf(lab));
    assert.ok(doc.includes(`"${headline}"`), headline);
  }
});
