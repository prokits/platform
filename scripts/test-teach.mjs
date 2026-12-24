/**
 * Tests for chapter 10's <TeachRecorder>: its corridors, the network and how it is taught, the drivers, the tests and
 * the report (src/lib/learn). The numbers are the ones the chapter's lessons quote (docs/authoring/learning-labs.md),
 * so a failure means a lesson is now wrong. The long study behind them is scripts/study-teach.mjs.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-teach.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CORRIDOR_ROUTES } from "@/lib/python/course-scenes";
import { Rover, clearanceAt, compileWorld, packWorld } from "@/lib/sim";
import { BEAMS, CorridorDrive, TIME_LIMIT } from "@/lib/learn/corridor";
import { corridorOf } from "@/lib/learn/corridors";
import { driveLink, packDrive, readDriveLink, startOf, unpackDrive } from "@/lib/learn/drive-link";
import { SAMPLE } from "@/lib/learn/driver";
import { LAP_PARTS, PRACTICE, driveLaps, finish, gather, networkOf, networkReady, refsFor, sendOff, strayedAt, teachFrom, tellingRun } from "@/lib/learn/jobs";
import { KNOBS, PASSES, Trainer, askNetwork, squash, teach } from "@/lib/learn/network";
import { EMPTY_NOTEBOOK, exampleCount, joined, lapsTake, learnedFrom, nearness, nextId, packNotebook, projectVersions, rowsOf, unpackNotebook, withDraft, withPart, withResult, withVersion } from "@/lib/learn/notebook";
import { PROJECT } from "@/lib/learn/project";
import { bestOf, judge, passMark, tested, whatChanged } from "@/lib/learn/report";
import { onRoute, reverseRoute, routeBend, routeLine, routePoint } from "@/lib/learn/route";
import { CALM, LapSession, TakeoverSession, runNetwork, sampleLaps } from "@/lib/learn/session";
import { TELLING, gotRound, practiceOf, runChip, runText, startsOf, testKey } from "@/lib/learn/tests";

const LOOP = "corridor-loop";
const ELL = "corridor-l";
const THIRTY = { label: "30 starts", starts: 30 };
const START = { label: "From the start" };
const CLOCKWISE = { label: "Clockwise", way: "clockwise" };

/** The sample driver's networks, as a lesson step makes them. Taught once. */
const taught = new Map();
const network = (name, scene = LOOP) => {
  const key = `${scene} ${name}`;
  if (!taught.has(key)) taught.set(key, finish(networkReady(EMPTY_NOTEBOOK, scene, name)));
  return taught.get(key);
};
const run = (knobs, asked, scene = LOOP) => finish(sendOff(knobs, startsOf(scene, asked)));
const round = (knobs, asked, scene = LOOP) => gotRound(run(knobs, asked, scene));

/* ---- the corridors -------------------------------------------------------------------------------------------- */

test("the corridors' middle lines: their lengths, and 0.4 m of floor all the way along", () => {
  assert.equal(CORRIDOR_ROUTES["corridor-loop"].length.toFixed(4), "4.8566");
  assert.equal(CORRIDOR_ROUTES["corridor-l"].length.toFixed(4), "6.2850");
  for (const name of [LOOP, ELL]) {
    for (const way of ["anticlockwise", "clockwise"]) {
      const { world, route } = corridorOf(name, way);
      assert.ok(Math.abs(route.length - CORRIDOR_ROUTES[name].length) < 1e-9, "both ways round are as long");
      const rays = packWorld(compileWorld(world));
      const clear = routeLine(route, 0.01).map((p) => clearanceAt(rays, p.x, p.y));
      // The middle of a straight has 20 cm on each side. A bend goes round the block's corner, 20 cm from it as well.
      assert.ok(Math.min(...clear) > 0.199 && Math.max(...clear) < 0.201, `${name}: from ${Math.min(...clear)} to ${Math.max(...clear)}`);
    }
  }
});

test("the clockwise twin starts in the same place facing the other way, and turns the other way", () => {
  const { route } = corridorOf(LOOP);
  const back = corridorOf(LOOP, "clockwise").route;
  assert.deepEqual([back.start.x, back.start.y], [route.start.x, route.start.y]);
  assert.ok(Math.abs(Math.abs(back.start.theta - route.start.theta) - Math.PI) < 1e-12);
  assert.equal(routeBend(route, 0.7), 5);
  assert.equal(routeBend(back, 0.7), -5);
  const again = reverseRoute(reverseRoute(route));
  for (let s = 0; s < route.length; s += 0.25) assert.ok(Math.hypot(routePoint(again, s).x - routePoint(route, s).x, routePoint(again, s).y - routePoint(route, s).y) < 1e-9);
  const at = onRoute(route, { x: 0.3, y: -0.45 });
  assert.ok(Math.abs(at.s - 0.3) < 1e-9 && Math.abs(at.off - 0.05) < 1e-9);
});

test("a plain P controller on the middle line gets round every corridor, both ways, without a touch", () => {
  for (const name of [LOOP, ELL]) {
    for (const way of ["anticlockwise", "clockwise"]) {
      const corridor = corridorOf(name, way);
      const drive = new CorridorDrive(corridor);
      let nearest = Infinity;
      while (!drive.outcome()) {
        if (drive.due) drive.steer(0.25 * routeBend(corridor.route, onRoute(corridor.route, drive.rover.pose).s + 0.03) - 10 * drive.off - 4 * drive.heading);
        drive.step();
        nearest = Math.min(nearest, drive.nearest);
      }
      assert.equal(drive.outcome(), "round", `${name} ${way}`);
      assert.ok(nearest > 0.08, `${name} ${way}: nearest ${nearest}`);
    }
  }
});

test("the network's five readings are five of the rover's own 36-reading scan", () => {
  const corridor = { ...corridorOf(ELL), noise: 0 };
  for (const s of [0, 0.9, 2.2, 3.4, 5]) {
    const start = routePoint(corridor.route, s);
    const drive = new CorridorDrive(corridor, { start });
    const scan = new Rover({ ...corridor.world, start }).scan(36);
    const seen = drive.look();
    BEAMS.forEach((beam, i) => assert.ok(Math.abs(seen[i] - Math.min(1, scan[beam])) < 1e-4, `beam ${beam} at ${s}: ${seen[i]} and ${scan[beam]}`));
  }
});

/* ---- the network ---------------------------------------------------------------------------------------------- */

test("the network has 113 knobs, and its squashing is the hyperbolic tangent", () => {
  assert.equal(KNOBS, 113);
  for (let x = -25; x <= 25; x += 0.37) assert.ok(Math.abs(squash(x) - Math.tanh(x)) < 1e-14, String(x));
  assert.equal(squash(0), 0);
});

test("the same examples give the same knobs, however the passes are dealt out", () => {
  const rows = rowsOf([finish(driveLaps(LOOP, { id: "laps", way: "anticlockwise", laps: 1, seed: 5 }))]);
  const whole = teach(rows);
  const parts = new Trainer(rows);
  for (const some of [1, 2, 50, 4, 100, 300]) parts.run(some);
  assert.equal(parts.misses.length, PASSES);
  assert.deepEqual([...parts.knobs], [...whole.knobs]);
  assert.ok(whole.misses.at(-1) < whole.misses[0] / 3);
  assert.deepEqual([...network("laps").knobs], [...finish(networkReady(EMPTY_NOTEBOOK, LOOP, "laps")).knobs]);
});

/** A number that stands for all of a network's bits: the same in every browser (docs/authoring/learning-labs.md). */
const mark = (knobs) => new Uint32Array(knobs.buffer, knobs.byteOffset, knobs.length * 2).reduce((sum, word) => (Math.imul(sum, 31) + word) >>> 0, 7).toString(16);

test("the sample driver's network is the one the browsers were compared on, to the last bit", () => {
  assert.equal(mark(network("laps").knobs), MARK);
});
const MARK = "8843a8bc";

/* ---- what 10.2 quotes ------------------------------------------------------------------------------------------- */

test("10.2: three laps are 1,157 examples, never nearer a wall than 6.2 cm, and 19 times in 20 at least 7.4 cm", () => {
  const [laps] = finish(gather(EMPTY_NOTEBOOK, LOOP, "laps"));
  assert.deepEqual([exampleCount(laps), laps.count, laps.touches], [1157, 3, 0]);
  const { nearest, low } = nearness([laps]);
  assert.deepEqual([(nearest * 100).toFixed(1), (low * 100).toFixed(1)], ["6.2", "7.4"]);
  assert.equal(network("laps").examples, 1157);
  assert.equal(network("laps").label, "3 laps");
});

test("10.2: the network laps from the start in 19.3 s, and clockwise it touches in the first corner at 3.7 s", () => {
  const { knobs } = network("laps");
  const one = run(knobs, START);
  assert.equal(runText(one.outcomes[0], one.times[0]), "Got round in 19.3 s");
  const back = run(knobs, CLOCKWISE);
  assert.equal(runText(back.outcomes[0], back.times[0]), "Touched a wall at 3.7 s");
  assert.equal(runChip(back.outcomes[0], back.times[0]), "Touched at 3.7 s");
});

test("10.2: from 30 starts it gets round from 25, and every failure is within a second", () => {
  const result = run(network("laps").knobs, THIRTY);
  assert.equal(gotRound(result), 25);
  result.outcomes.forEach((outcome, i) => outcome !== "round" && assert.ok(outcome === "touched" && result.times[i] < 1));
});

/* ---- what 10.3 quotes ------------------------------------------------------------------------------------------- */

test("10.3: the replay finds a run that begins where the driving was and leaves it slowly", () => {
  const version = network("laps");
  const { low } = nearness(finish(gather(EMPTY_NOTEBOOK, LOOP, "laps")));
  const starts = startsOf(LOOP, TELLING);
  const index = finish(tellingRun(version.knobs, starts, run(version.knobs, TELLING), low));
  const { outcome, time, frames } = runNetwork(version.knobs, starts[index], true);
  assert.equal(outcome, "touched");
  assert.ok(frames.near[0] > low && strayedAt(frames, low) > 1 && time > 1.5 && time < 3, `start ${index + 1}: ${time} s, strayed at ${strayedAt(frames, low)} s`);
});

test("10.3: six laps give 24 of 30, takeovers 30, one lap clockwise 30, and both of these lap clockwise", () => {
  assert.equal(round(network("more-laps").knobs, THIRTY), 24);
  const taken = network("takeovers");
  assert.equal(taken.label, "3 laps and 7 takeovers");
  assert.equal(taken.examples - 1157, 162);
  assert.equal(round(taken.knobs, THIRTY), 30);
  assert.equal(network("other-way").examples - 1157, 387);
  assert.equal(round(network("other-way").knobs, THIRTY), 30);
  const [a, b] = [run(taken.knobs, CLOCKWISE), run(network("other-way").knobs, CLOCKWISE)];
  assert.deepEqual([a.outcomes[0], b.outcomes[0]], ["round", "round"]);
});

test("a practice start is over once the network has driven well by itself for five seconds", () => {
  const { corridor, start, seed } = practiceOf(LOOP, PRACTICE)[0];
  const session = new TakeoverSession(corridor, network("everything").knobs, { start, seed, sample: SAMPLE });
  session.finish();
  assert.equal(session.outcome, "calm");
  assert.ok(session.drive.time >= CALM && session.drive.time < 3 * CALM);
});

test("a learner who steers has the wheel, and the network has it back when they let go", () => {
  const { corridor, start, seed } = practiceOf(LOOP, PRACTICE)[0];
  const session = new TakeoverSession(corridor, network("everything").knobs, { start, seed, calm: Infinity });
  for (let k = 0; k < 50; k++) session.step(null);
  assert.deepEqual([session.hand, session.takeovers, session.examples.count], ["network", 0, 0]);
  for (let k = 0; k < 40; k++) session.step(0.4);
  assert.deepEqual([session.hand, session.takeovers], ["person", 1]);
  assert.equal(session.examples.count, 8);
  for (let k = 0; k < 40; k++) session.step(null);
  assert.equal(session.hand, "network");
  assert.equal(session.examples.count, 8, "what was written after letting go is not kept");
});

/* ---- what 10.5 and 10.6 quote ----------------------------------------------------------------------------------- */

test("10.5: varied worlds take the three-lap network from 16 of 20 to 8, and leave the recovered one at 20", () => {
  const clean = { label: "20 starts", starts: 20 };
  const varied = { ...clean, varied: 5000 };
  assert.deepEqual([round(network("laps").knobs, clean), round(network("laps").knobs, varied)], [16, 8]);
  assert.deepEqual([round(network("everything").knobs, clean), round(network("everything").knobs, varied)], [20, 20]);
});

test("10.6: 38 of 50 from three laps, 47 with a lap clockwise, which passes", () => {
  const first = network("laps", ELL);
  assert.equal(first.examples, 1489);
  const before = run(first.knobs, PROJECT.test, ELL);
  const after = run(network("other-way", ELL).knobs, PROJECT.test, ELL);
  assert.deepEqual([gotRound(before), gotRound(after)], [38, 47]);
  assert.equal(passMark(38, PROJECT), 45);
  assert.equal(judge(before, after, false, 20, PROJECT).passed, true);
  // The practice starts take turns, so that stopping early leaves some of each way round.
  assert.deepEqual(practiceOf(ELL, PROJECT.practice).slice(0, 4).map((start) => start.corridor.name), [ELL, `${ELL}-clockwise`, ELL, `${ELL}-clockwise`]);
});

test("a touch ends a run at once, and one that never gets round is stopped at 40 s", () => {
  const spin = new Float64Array(KNOBS);
  spin[KNOBS - 1] = 3;
  assert.equal(askNetwork(spin, [0.2, 0.3, 1, 0.3, 0.2]), 3);
  const { corridor, start, seed } = startsOf(LOOP, START)[0];
  const turned = runNetwork(spin, { corridor, start, seed, world: null });
  assert.deepEqual([turned.outcome, turned.time < 2], ["touched", true]);
  const drive = new CorridorDrive(corridor);
  while (!drive.outcome()) {
    if (drive.steps % 100 === 0) drive.setDown(start);
    drive.step();
  }
  assert.deepEqual([drive.outcome(), Math.round(drive.time)], ["late", TIME_LIMIT]);
});

/* ---- driving by hand -------------------------------------------------------------------------------------------- */

test("a touch sets the rover back 30 cm, and the second before it is forgotten", () => {
  const session = new LapSession(corridorOf(LOOP), { laps: 3, pull: 0 });
  while (session.touches.length === 0) session.step(1.2);
  // 20 examples a second; the one second before the touch is gone.
  assert.equal(session.examples.count, Math.max(0, Math.ceil(session.touches[0].at * 20 - 1e-9) - 20));
  assert.ok(Math.abs(session.drive.off) < 1e-9 && Math.abs(session.drive.heading) < 1e-9);
  assert.equal(session.trail.stretches.length, 2);
});

test("laps by hand need steering on the straights too: the rover pulls, and no example says so", () => {
  const straight = (pull) => {
    const session = new LapSession(corridorOf(LOOP), { laps: 1, pull });
    for (let k = 0; k < 200; k++) session.step(0);
    return session;
  };
  assert.equal(straight(0).drive.heading, 0);
  const pulled = straight(undefined);
  assert.ok(Math.abs(pulled.drive.heading) > 0.005);
  assert.ok(rowsOf([lapsTake(pulled, "anticlockwise", { id: "laps", stamp: "x", by: "hand" })]).every((value, i) => i % 6 !== 5 || value === 0));
});

test("networks taught by other drivers get round from the start, and from most of the 30", () => {
  const people = {
    careful: { ...SAMPLE, wobble: 0.05 },
    "aims with keys": { ...SAMPLE, keys: "aims" },
    "quick with keys": { ...SAMPLE, delay: 0.1, wobble: 0, keys: "aims" },
    "taps keys": { ...SAMPLE, wobble: 0.3, keys: "taps" },
  };
  for (const [name, habits] of Object.entries(people)) {
    const { knobs } = teach(sampleLaps(corridorOf(LOOP), 3, 1, habits).examples.rows);
    assert.equal(run(knobs, START).outcomes[0], "round", name);
    assert.ok(round(knobs, THIRTY) > 20, name);
  }
});

/* ---- the notebook ----------------------------------------------------------------------------------------------- */

test("a notebook comes back from its text as it was", () => {
  const [laps] = finish(gather(EMPTY_NOTEBOOK, LOOP, "laps"));
  const version = finish(teachFrom([laps], { id: "laps", quiet: false }));
  let book = withDraft(withVersion(withPart(EMPTY_NOTEBOOK, laps), version), { ...laps, id: "more-laps", stamp: "draft" });
  book = withResult(book, "laps", testKey(THIRTY), run(version.knobs, THIRTY));
  const text = packNotebook(book);
  assert.ok(text.length < 80_000, `${text.length} letters`);
  const back = unpackNotebook(text);
  assert.deepEqual(back, { ...book, versions: { laps: { ...book.versions.laps } } });
  assert.deepEqual([...back.versions.laps.knobs], [...version.knobs]);
  assert.deepEqual([...teach(rowsOf([back.takes.laps])).knobs], [...version.knobs], "taught again from what was kept, the network is the same");
  for (const bad of [null, "", "{", "[]", '{"v":2}', '{"v":1}']) assert.equal(unpackNotebook(bad), EMPTY_NOTEBOOK);
});

test("a network is out of date once the driving it learned from has changed", () => {
  const [laps] = finish(gather(EMPTY_NOTEBOOK, LOOP, "laps"));
  const book = withVersion(withPart(EMPTY_NOTEBOOK, laps), network("laps"));
  assert.equal(networkOf(book, "laps")?.id, "laps");
  assert.equal(networkOf(withPart(book, { ...laps, stamp: "hand 1", by: "hand" }), "laps"), null);
  assert.equal(networkOf(book, "takeovers"), null);
  assert.deepEqual(refsFor(book, "everything").map((ref) => ref.id), ["laps", "takeovers", "other-way"]);
});

test("new first laps start the project again, and any other recording leaves it alone", () => {
  const [laps] = finish(gather(EMPTY_NOTEBOOK, ELL, "laps"));
  let book = withVersion(withPart(EMPTY_NOTEBOOK, laps), network("laps", ELL));
  assert.deepEqual([nextId(book, "t"), nextId(book, "v")], ["t1", "v2"]);
  book = { ...withVersion(book, { ...network("laps", ELL), id: "v2" }), takes: { ...book.takes, t1: { ...laps, id: "t1" } }, note: { version: "laps", test: "x", run: 1, text: "…" }, current: "v2" };
  assert.deepEqual([nextId(book, "t"), nextId(book, "v"), projectVersions(book).length], ["t2", "v3", 1]);
  assert.equal(projectVersions(withPart(book, laps)).length, 1, "the same laps again change nothing");
  const anew = withPart(book, { ...laps, stamp: "hand 2" });
  assert.deepEqual([projectVersions(anew).length, anew.current, anew.note, Object.keys(anew.takes)], [0, null, null, ["laps"]]);
});

test("laps kept from before a reload and the ones after it make one recording", () => {
  const { way } = LAP_PARTS.laps;
  const [one, two] = [1, 2].map((laps) => finish(driveLaps(LOOP, { id: "laps", way, laps, seed: laps })));
  const whole = joined(one, two);
  assert.deepEqual([whole.count, exampleCount(whole)], [3, exampleCount(one) + exampleCount(two)]);
  assert.deepEqual([...rowsOf([whole])], [...rowsOf([one, two])]);
});

test("what a network learned from, in words", () => {
  const laps = (count, way = "anticlockwise") => ({ kind: "laps", way, count });
  assert.equal(learnedFrom([laps(3)]), "3 laps");
  assert.equal(learnedFrom([laps(3), laps(3)]), "6 laps");
  assert.equal(learnedFrom([laps(3), { kind: "takeovers", way: null, count: 7 }, laps(1, "clockwise")]), "3 laps, 7 takeovers and 1 lap clockwise");
  assert.equal(learnedFrom([laps(3), { kind: "takeovers", way: null }]), "3 laps and takeovers");
  assert.equal(learnedFrom([]), "nothing yet");
});

/* ---- the report ------------------------------------------------------------------------------------------------- */

const result = (good, total = 50) => ({ outcomes: Array.from({ length: total }, (_, i) => (i < good ? "round" : "touched")), times: Array(total).fill(1) });
const version = (id, good, takes = [{ id, stamp: id }]) => ({ id, takes, label: id, examples: 1, knobs: new Float64Array(KNOBS), misses: [], ms: 1, quiet: false, results: { key: result(good) } });

test("the pass mark is 45, or eight more than the first network, and never less than the first got", () => {
  assert.deepEqual([33, 37, 38, 44, 46, 50].map((first) => passMark(first, PROJECT)), [41, 45, 45, 45, 46, 50]);
});

test("a report says what is missing, in the order it has to be done", () => {
  const says = (...args) => judge(...args, PROJECT);
  assert.match(says(null, null, true, 0).said, /Test your first network/);
  assert.match(says(result(33), null, true, 3).said, /at least 15 words/);
  assert.match(says(result(33), null, true, 15).said, /so 41 passes\. Teach it something more/);
  assert.equal(says(result(33), result(39), false, 15).said, "Your first network got 33 of 50, so 41 passes. This one got 39.");
  assert.deepEqual(says(result(33), result(41), false, 15), { passed: true, said: "From 33 to 41 of the same 50 starts." });
  assert.equal(says(result(50), null, true, 0).passed, true, "a first network with no failures leaves nothing to fix");
});

test("the best network is the one with the highest count, and the earlier of two equals", () => {
  const book = { ...EMPTY_NOTEBOOK, versions: { v2: version("v2", 47), v3: version("v3", 47), v4: version("v4", 42) } };
  const all = tested(book, version("laps", 40), "key");
  assert.deepEqual(all.map(({ id }) => id), ["laps", "v2", "v3", "v4"]);
  assert.equal(bestOf(all, "key").id, "v2");
  assert.equal(bestOf([], "key"), null);
});

test("a line on what a change did: more of the same, long takeovers, or worse", () => {
  const counts = { takeoverExamples: 0, lapExamples: 1489, onlySameLaps: false };
  const base = version("laps", 44);
  assert.equal(whatChanged(version("v2", 45), base, "key", { ...counts, onlySameLaps: true }), "45, against 44 before: more of the same.");
  assert.match(whatChanged(version("v2", 42), base, "key", { ...counts, takeoverExamples: 1200 }), /learned from 1,200 takeover examples\. Short takeovers/);
  assert.match(whatChanged(version("v2", 42), base, "key", counts), /made it worse\. Go back/);
  assert.equal(whatChanged(version("v2", 48), base, "key", counts), null);
});

/* ---- a link to one run ------------------------------------------------------------------------------------------ */

test("a link carries a whole run: the network, the start and the world", () => {
  const { knobs } = network("laps", ELL);
  const starts = startsOf(ELL, PROJECT.test);
  const at = 30;
  const { start, seed, world } = starts[at];
  const drive = { sim: 1, scene: ELL, way: "clockwise", knobs, start, seed, world };
  const link = driveLink("https://example.org/learn/x?y=1", drive);
  assert.ok(link.startsWith("https://example.org/replay#drive=") && link.length < 1400, `${link.length} letters`);
  const back = unpackDrive(readDriveLink(new URL(link).hash));
  assert.deepEqual({ ...back, knobs: [...back.knobs] }, { ...drive, knobs: [...knobs] });
  const [a, b] = [runNetwork(knobs, starts[at]), runNetwork(back.knobs, startOf(back))];
  assert.deepEqual([a.outcome, a.time], [b.outcome, b.time]);
  for (const bad of ["", "AAAA", packDrive(drive).slice(0, -8), "!!"]) assert.equal(unpackDrive(bad), null);
  assert.equal(readDriveLink("#run=abc"), null);
});

/* ---- the documents ---------------------------------------------------------------------------------------------- */

test("the recorders to paste into the lessons are the ones /dev/teach shows, in the same order", () => {
  const ids = { "teach-by-driving": "dev-teach", "errors-that-grow": "dev-errors", "beyond-the-demo": "dev-beyond", "teach-test-fix": "dev-project" };
  const recorders = (path) =>
    [...readFileSync(new URL(path, import.meta.url), "utf8").matchAll(/<TeachRecorder\s[^>]*\/>/g)].map(([tag]) => tag.replace(/"([\w-]+)"/g, (whole, id) => (ids[id] ? `"${ids[id]}"` : whole)).replace(/\s+/g, " ").replace(/,? ([\]}])/g, "$1").replace(/([[{]) /g, "$1"));
  const shown = recorders("../src/app/dev/teach/page.tsx");
  assert.equal(shown.length, 16);
  assert.deepEqual(recorders("../docs/authoring/learning-labs.md"), shown);
});
