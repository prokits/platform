/**
 * Chapter 11's deliveries without a browser: docking, the arm on the rover, the buildings, the three programs with the
 * numbers the lessons quote, the programs a learner is likely to write, the report, and the MDX of
 * docs/authoring/delivery-labs.md.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-delivery.mjs
 *
 * When a number here moves after a change to the generator, the rover, the arm or a program, run
 * scripts/study-buildings.mjs (with --pool if buildings changed), then bring docs/authoring/delivery-labs.md, the labs in
 * src/app/dev/delivery/labs.ts and the lessons in line with what it prints.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import * as jsxRuntime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import { noted, printed, runLab } from "./lab-worker.mjs";
import { PROGRAMS, SAVED, chanceOfPassing, survey, toolboxWith } from "./study-buildings.mjs";

const { DOCKING, dockProblem, nearestDock, packageSpot, parkedAt, placeAcross } = await import("@/lib/sim/stations");
const { BUILDING, building, joined, planned } = await import("@/lib/sim/buildings");
const { gridFromWorld, inflate } = await import("@/lib/sim/grid");
const { BUILDING_SEEDS, LESSON_TWENTY } = await import("@/lib/python/building-pool");
const { resolveScene, withRover } = await import("@/lib/python/scenes");
const { resolveToolbox, toolboxImports, toolboxNeeds } = await import("@/lib/python/toolbox");
const { COURSE_TOOLBOX } = await import("@/lib/python/course-toolbox");
const { SIM_VERSION, packReplay, replayWorld, unpackReplay } = await import("@/lib/python/replay");
const { keepReport, rateText, readReport, reportOf, runNote, sameProgram, changesOf, changesText } = await import("@/lib/python/report");
const P = await import("@/app/dev/delivery/programs");
const L = await import("@/app/dev/delivery/labs");

const close = (value, wanted, within, what) => assert.ok(Math.abs(value - wanted) <= within, `${what}: ${value}, wanted ${wanted} within ${within}`);
const stationsOf = (scene) => Object.fromEntries(scene.stations.map((one) => [one.id, one]));
const inBuildings = (seeds) => seeds.map((seed) => ({ label: `Building ${seed}`, scene: `building-${seed}`, seed }));
const practice = { label: "Practice", scene: "delivery-practice" };
/** Run a program in the 11.2 lab, or another one, in some worlds. */
const deliver = (code, variants = [practice], lab = L.deliverLab) => runLab({ ...lab, code, variants, causes: [] });
const noteOf = (take) => runNote({ outcome: take.outcome });

const TURNED = "Not docked: facing the wrong way";
const FINGER = "A finger landed on the package";
const SHELF = "The rover touched the bookshelf";

/* ---- docking ------------------------------------------------------------------------------------------------------ */

const dock = { id: "table", dock: { x: 1, y: 0.5, theta: Math.PI } };

test("a rover is docked within 5 cm of the spot and 0.2 rad of the dock's heading, and not beyond", () => {
  const at = (dx, turn) => parkedAt(dock, { x: 1 + dx, y: 0.5, theta: Math.PI + turn }).docked;
  assert.deepEqual([at(0, 0), at(0.049, 0.19), at(0.051, 0), at(0, 0.21), at(0, -0.21)], [true, true, false, false, false]);
  // −π and π are the same heading.
  assert.equal(parkedAt(dock, { x: 1, y: 0.5, theta: -Math.PI + 0.1 }).docked, true);
});

test("the station is on the rover's right, 0.175 m across, and nearer when the rover is", () => {
  close(parkedAt(dock, dock.dock).edge, DOCKING.edge, 1e-9, "docked exactly");
  // Facing left (π), the right-hand side is up the page.
  const spot = placeAcross(dock.dock, DOCKING.package, 0);
  close(spot.x, 1, 1e-9, "x of the package's place");
  close(spot.y, 0.71, 1e-9, "y of the package's place");
  close(parkedAt(dock, { x: 1, y: 0.53, theta: Math.PI }).edge, 0.145, 1e-9, "3 cm nearer");
  assert.equal(nearestDock([dock, { id: "shelf", dock: { x: 0, y: 0, theta: 0 } }], { x: 0.2, y: 0, theta: 0 }).station.id, "shelf");
});

test("what keeps a rover from being docked is said with its number", () => {
  const says = (pose) => dockProblem(parkedAt(dock, pose));
  assert.equal(says({ x: 1, y: 0.5, theta: Math.PI }), null);
  assert.equal(says({ x: 1, y: 0.48, theta: Math.PI / 2 }), "The rover is on the table's dock, but turned 90° from the dock's heading.");
  assert.equal(says({ x: 1.42, y: 0.5, theta: 0 }), "The rover is 0.42 m from the table's dock.");
  assert.equal(says({ x: 1.08, y: 0.5, theta: Math.PI / 2 }), "The rover is 8 cm from the table's dock, and turned 90° from the dock's heading.");
});

/* ---- the arm on the rover, from Python ------------------------------------------------------------------------------ */

test("the arm's rules on the rover: refused away from a dock, straight up allowed anywhere, wheels locked while it is out", async () => {
  const [away] = await deliver("arm.move_joints([1.571, 0])\nprint('up is fine')\narm.look()\n");
  assert.deepEqual(printed(away), ["up is fine"]);
  assert.equal(away.outcome.error.type, "NotDocked");
  assert.match(away.outcome.error.message, /^The arm can only reach a station when the rover is docked at it\. The rover is \d\.\d\d m from the (shelf|table)'s dock\.$/);

  const out = `from toolbox import go_to\nx, y, theta = task.stations["shelf"]\ngo_to((x, y), task.start)\narm.move_joints([1.0, 0.5])\nbefore = robot.encoders()\nrobot.wheels(0.5, 0.5)\nsleep(1)\nprint(robot.encoders() == before)\narm.move_joints([1.571, 0])\nrobot.wheels(0.5, 0.5)\nsleep(1)\nprint(robot.encoders() == before)\n`;
  const [locked] = await deliver(out, [{ ...practice }]);
  assert.equal(locked.outcome.error, undefined, locked.outcome.error?.message);
  assert.deepEqual(printed(locked), ["True", "False"], "wheels locked with the arm out, free with it up");
  assert.equal(noted(locked).filter((line) => line.includes("The arm is out: move it back to straight up, [1.571, 0], before driving.")).length, 1, "said once");
});

test("task.stations names both docks, and the camera at the shelf sees the package where it stands", async () => {
  const code = `from toolbox import go_to\nprint(sorted(task.stations))\nx, y, theta = task.stations["shelf"]\npose = go_to((x, y), task.start)\nprint(arm.look())\n`;
  const [take] = await deliver(code);
  const [names, seen] = printed(take);
  assert.equal(names, "['shelf', 'table']");
  const x = Number(/^\(None, 'package', ([\d.]+)\)$/.exec(seen)?.[1]);
  close(x, DOCKING.package, 0.05, `the package across, from ${seen}`);
});

/* ---- the buildings ------------------------------------------------------------------------------------------------- */

const ALL = Array.from({ length: 150 }, (_, i) => i + 1);

test("the same number makes the same building, and every number from 1 to 150 makes one", () => {
  for (const seed of ALL) {
    const made = building(seed);
    assert.ok(made, `building ${seed}`);
    assert.deepEqual(made, building(seed), `building ${seed} twice`);
  }
});

test("every building is fair: the docks and the way between them are open with the planner's own margin, box or no box", () => {
  for (const seed of ALL) {
    const { world, stations, surprise } = building(seed);
    const { shelf, table } = Object.fromEntries(stations.map((one) => [one.id, one]));
    const stops = [world.start, shelf.dock, table.dock];
    const onMap = { ...world, obstacles: world.obstacles.filter((o) => o.appears === undefined) };
    // As `go_to` plans: 10 cm squares, everything grown by one of them.
    const known = inflate(gridFromWorld(onMap, BUILDING.cell), BUILDING.cell);
    const real = inflate(gridFromWorld({ ...world, obstacles: world.obstacles.map((o) => ({ ...o, appears: undefined })) }, BUILDING.cell), BUILDING.cell);
    assert.ok(planned(known, stops[0], stops[1]) && planned(known, stops[1], stops[2]), `building ${seed}: a route on the map`);
    assert.ok(joined(real, stops), `building ${seed}: a route with everything that really stands there`);
    assert.equal(world.obstacles.filter((o) => o.appears !== undefined).length, surprise ? 1 : 0, `building ${seed}: only the box is missing from the map`);
    // The package stands on the shelf's front, and the docks have room to turn on the spot (the rover's corner is 0.13 m out).
    const spot = packageSpot(shelf);
    const rect = world.obstacles.find((o) => o.label === "Bookshelf");
    assert.ok(Math.abs(spot.x - rect.x) <= rect.w / 2 && Math.abs(spot.y - rect.y) <= rect.h / 2, `building ${seed}: the package is on the shelf`);
    for (const { id, dock: at } of stations) {
      for (const o of world.obstacles) {
        const own = o.label === (id === "shelf" ? "Bookshelf" : "Drop table");
        const gap = o.kind === "circle" ? Math.hypot(o.x - at.x, o.y - at.y) - o.r : Math.hypot(Math.max(0, Math.abs(o.x - at.x) - o.w / 2), Math.max(0, Math.abs(o.y - at.y) - o.h / 2));
        assert.ok(gap >= (own ? DOCKING.edge : BUILDING.open) - 1e-3, `building ${seed}: ${o.label ?? "a wall"} is ${gap.toFixed(3)} m from the ${id}'s dock`);
      }
    }
  }
});

test("the buildings vary: two to four rooms, a box in half of them, sizes of their own", () => {
  const made = ALL.map((seed) => building(seed));
  const share = (test) => made.filter(test).length / made.length;
  assert.deepEqual([...new Set(made.map((one) => one.decor.rooms.length))].sort(), [2, 3, 4]);
  close(share((one) => one.surprise), 0.5, 0.12, "with a box");
  assert.ok(new Set(made.map((one) => `${one.world.bounds.maxX}x${one.world.bounds.maxY}`)).size > 20, "sizes");
});

test("the pool: 136 of the first 150, and the lesson's twenty follow each other in it", () => {
  assert.equal(BUILDING_SEEDS.length, 136);
  assert.equal(new Set(BUILDING_SEEDS).size, 136);
  assert.equal(LESSON_TWENTY.length, 20);
  const from = BUILDING_SEEDS.indexOf(LESSON_TWENTY[0]);
  assert.deepEqual(BUILDING_SEEDS.slice(from, from + 20), LESSON_TWENTY);
});

test("a building is a scene by its number, and what is no building is refused", () => {
  const scene = withRover(resolveScene("rover", "building-93"), "arm");
  assert.equal(scene.arm, true);
  assert.deepEqual(Object.keys(stationsOf(scene)), ["shelf", "table"]);
  assert.throws(() => resolveScene("rover", "building-x"));
});

/* ---- the three programs ---------------------------------------------------------------------------------------------- */

test("practice flat: all three programs deliver in under a minute", async () => {
  const seconds = {};
  for (const [name, code] of Object.entries({ "first-delivery": P.FIRST_DELIVERY, "first-delivery-face": P.FIRST_DELIVERY_FACE, "gaps filled": P.DELIVER_FIRST, reference: P.DELIVER_REFERENCE })) {
    const [take] = await deliver(code);
    assert.equal(noteOf(take).passed, true, `${name}: ${noteOf(take).cause}`);
    assert.equal(printed(take).at(-1), `Done at ${take.outcome.programTime.toFixed(1)} s`, "the last line");
    seconds[name] = take.outcome.programTime;
  }
  for (const [name, wanted] of Object.entries({ "first-delivery": 26.9, "first-delivery-face": 26.9, "gaps filled": 26.5, reference: 28.1 })) close(seconds[name], wanted, 0.2, name);
});

/** Each program in every building of the pool: how many it delivers in, what the others fail of, and which of the lesson's twenty. */
const POOL = {
  "first-delivery": { good: 76, causes: { [TURNED]: 35, [FINGER]: 17, [SHELF]: 8 }, twenty: { [TURNED]: [76, 84, 88, 89, 90], [FINGER]: [80, 82, 95], [SHELF]: [93] } },
  "first-delivery-face": { good: 111, causes: { [FINGER]: 18, [SHELF]: 7 }, twenty: { [FINGER]: [80, 82, 95], [SHELF]: [93] } },
  "11.2, gaps filled": { good: 127, causes: { [SHELF]: 9 }, twenty: { [SHELF]: [93] } },
  "11.2, reference": { good: 136, causes: {}, twenty: {} },
};
const surveys = {};

for (const [name, wanted] of Object.entries(POOL)) {
  test(`${name}: ${wanted.good} of the pool's 136, and ${20 - Object.values(wanted.twenty).flat().length} of the lesson's twenty`, async () => {
    const got = (surveys[name] = await survey(PROGRAMS[name], BUILDING_SEEDS));
    assert.deepEqual(Object.fromEntries(got.causes.map(([cause, where]) => [cause, where.length])), wanted.causes);
    assert.equal(got.ok.length, wanted.good);
    assert.deepEqual(Object.fromEntries(got.causes.map(([cause, where]) => [cause, where.filter((seed) => LESSON_TWENTY.includes(seed))]).filter(([, where]) => where.length)), wanted.twenty);
    assert.ok(got.time < 60, `the slowest takes ${got.time.toFixed(0)} s of the ${L.DELIVERY_TIME} allowed`);
  });
}

test("lesson 11.1's picture of draws knows which buildings first-delivery fails in", async () => {
  const { NOT_DELIVERED, LESSON_BUILDINGS } = await import("../content/fetch-and-deliver/many-rooms/runs.ts");
  const failed = surveys["first-delivery"].causes.flatMap(([, where]) => where).sort((a, b) => a - b);
  assert.deepEqual([...NOT_DELIVERED].sort((a, b) => a - b), failed);
  assert.deepEqual(LESSON_BUILDINGS, [...LESSON_TWENTY]);
});

test("the pass line: a sound program passes nearly every draw of twenty, a weak one hardly any", () => {
  const chance = (name, need) => chanceOfPassing(surveys[name].ok.length, BUILDING_SEEDS.length, L.DRAW, need);
  assert.equal(L.PASS_LINE, 16);
  assert.ok(1 - chance("11.2, gaps filled", L.PASS_LINE) < 1 / 50, "the gaps filled fail less than one draw in fifty");
  assert.ok(chance("first-delivery", L.PASS_LINE) < 1 / 20, "a program that never turns to the dock passes less than one draw in twenty");
  // The plan's 14 would let it through one time in eight.
  close(chance("first-delivery", 14), 0.13, 0.01, "at 14 of 20");
});

test("a lab that means the course's functions for everybody does not call the learner's unfinished", async () => {
  const lines = (take) => take.recording.console.filter((line) => line.stream === "system").map((line) => line.text.trim());
  const [shown] = await deliver(P.FIRST_DELIVERY, [practice], L.firstDelivery);
  assert.deepEqual(lines(shown), []);
  const [own] = await deliver(P.DELIVER_FIRST);
  assert.deepEqual(lines(own), ["Using the course's `go_to()`, `pick()` and `place()`. Yours from 8.5, 9.5 and 9.6 aren't finished yet."]);
});

test("one change wins back every building lost to it, and costs none", async () => {
  const before = (await deliver(P.FIRST_DELIVERY, L.twenty, L.firstDelivery)).map(noteOf);
  const after = (await deliver(P.FIRST_DELIVERY_FACE, L.twenty, L.firstDeliveryFace)).map(noteOf);
  assert.equal(rateText(reportOf(before), "building"), "55%, give or take 11 points");
  assert.equal(rateText(reportOf(after), "building"), "80%, give or take 9 points");
  assert.equal(changesText(changesOf(before, after)), "5 won back, none lost.");
});

test("the clip: Building 76 stops at the table, on the dock spot and a quarter turn off", async () => {
  const { replay, cause } = L.theTurn.quiz;
  assert.equal(replay.scene, "building-76");
  const [take] = await deliver(replay.code, inBuildings([76]), L.firstDelivery);
  const note = noteOf(take);
  assert.equal(note.cause, TURNED);
  close(note.at, cause.t, 0.06, "when");
  const { off, turn } = parkedAt(stationsOf(take.scene).table, take.recording.rover(take.recording.duration).pose);
  close(off, 0.028, 0.002, "from the dock spot, m");
  close(Math.abs((turn * 180) / Math.PI), 88, 1, "from the dock's heading, degrees");
  const states = take.recording.texts?.get?.("state");
  for (const mark of L.theTurn.record.marks) assert.ok(states.some((one) => Math.abs(one.t - mark.t) < 0.1), `a change of state at ${mark.t} s, among ${states.map((one) => one.t)}`);
});

/* ---- what a learner is likely to write ------------------------------------------------------------------------------- */

const LOOK = "seen = arm.look()\ncolour, kind, x = seen\nheld = pick(x, SURFACE)";
/** [program, does it deliver in the practice flat, how many of the lesson's twenty, the commonest cause, the note that goes with it]. */
const LIKELY = {
  "the phone's right choice": [P.deliver("pick(arm.look()[2], SURFACE)", "0.25"), true, 19, SHELF, null],
  "the phone's arm.tip()": [P.deliver("pick(arm.tip()[0], SURFACE)", "0.25"), false, 0, "The program stopped: TypeError", /^If it was `pick` that stopped/],
  "picks at 0.21 without looking": [P.deliver("held = pick(0.21, SURFACE)", "0.25"), true, 16, FINGER, /^The rover never parks exactly on its dock, so the package was 0\.199 m across this time\./],
  "picks at 0.15": [P.deliver("held = pick(0.15, SURFACE)", "0.25"), false, 0, "The package stayed on the shelf", /^The rover left without the package\./],
  "lets go at 0.15": [P.deliver(LOOK, "0.15"), false, 0, "The package fell to the floor", /^The package fell beside the table\. The table began 0\.194 m across this time/],
  "lets go at 0.35": [P.deliver(LOOK, "0.35"), false, 0, "The program stopped: TypeError", /^`place` was sent further than the arm can reach/],
  "drives with the arm out": [P.deliver(LOOK, "0.25").replace("held = pick(x, SURFACE)\narm.move_joints(UP)", "held = pick(x, SURFACE)"), false, 0, "The wheels were locked: the arm was out", /^The wheels stay locked while the arm is out/],
  "looks before it drives": [P.deliver("held = pick(x, SURFACE)", "0.25").replace('pose = dock("shelf", pose)', 'colour, kind, x = arm.look()\npose = dock("shelf", pose)'), false, 0, "Not docked: too far from the dock", /^Drive first/],
  "does not turn to the dock": [P.deliver(LOOK, "0.25").replace("    face(theta)\n    return", "    return"), true, 12, TURNED, null],
};

for (const [name, [code, inPractice, good, cause, says]] of Object.entries(LIKELY)) {
  test(`likely program: ${name}`, async () => {
    const [first, ...takes] = await deliver(code, [practice, ...L.twenty]);
    assert.equal(noteOf(first).passed, inPractice, `in the practice flat: ${noteOf(first).cause ?? "delivered"}`);
    const report = reportOf(takes.map(noteOf));
    assert.equal(report.good, good);
    assert.equal(report.groups[0].cause, cause);
    const notes = takes[report.groups[0].runs[0]].outcome.notes ?? [];
    if (says) assert.match(notes[0] ?? "no note", says);
    else assert.deepEqual(notes, []);
  });
}

test("the reference mends what the gaps filled still fail of", async () => {
  const [touched] = await deliver(P.DELIVER_FIRST, inBuildings([93]));
  close(noteOf(touched).at, 11.84, 0.06, "when the rover touches the shelf in Building 93, as the page's example says");
  const [clear] = await deliver(P.DELIVER_REFERENCE, inBuildings([93]));
  assert.equal(noteOf(clear).passed, true);
});

/* ---- the learner's own functions ---------------------------------------------------------------------------------------- */

/** Every fourth building of the pool: enough to tell a program that works from one that does not. */
const OWN = BUILDING_SEEDS.filter((_, i) => i % 4 === 0);

for (const [name, passesLesson, practiceFlat, atLeast] of [
  ["the lessons' own solutions", true, true, 0.9],
  ["lookahead 0.10 m", true, true, 0.85],
  ["speed 0.20 m/s", true, true, 0.95],
  ["pick: fingers wait 1.0 s", true, true, 0.9],
]) {
  test(`a learner's toolbox with ${name} delivers here as it is`, async () => {
    const { saved, passes } = await toolboxWith(SAVED[name]);
    assert.equal(passes, passesLesson, "passes the lesson it was written in");
    const { ok } = await survey(P.DELIVER_FIRST, [0, ...OWN], { saved, variants: [practice, ...inBuildings(OWN)] });
    assert.equal(ok.includes(0), practiceFlat, "in the practice flat");
    assert.ok((ok.length - 1) / OWN.length >= atLeast, `${ok.length - 1} of ${OWN.length} buildings`);
  });
}

test("a go_to that stops 5 cm short passes its own lesson, and here the lab says which line to change", async () => {
  const { saved, passes } = await toolboxWith(SAVED["stops 5 cm short"]);
  assert.equal(passes, true);
  const [take] = await runLab({ ...L.deliverLab, code: P.DELIVER_FIRST, saved, variants: [practice], causes: [] });
  assert.equal(noteOf(take).cause, "Not docked: too far from the dock");
  assert.match(take.outcome.notes[0], /^Your `go_to` stopped \d cm from the dock spot, and the arm needs 5 cm or less\. .*`to_go < 0\.03`\.$/);
});

/* ---- the report ------------------------------------------------------------------------------------------------------------ */

const yes = { passed: true };
const no = (cause) => ({ passed: false, cause, at: 1 });

test("a report: the rate, how far it wanders, and causes in order with letters of their own", () => {
  const notes = [no("B"), yes, no("A"), no("A"), yes, yes, yes, yes, yes, yes];
  const report = reportOf(notes);
  assert.deepEqual([report.total, report.done, report.good, report.percent, report.give], [10, 10, 7, 70, 14]);
  assert.deepEqual(report.groups.map((group) => [group.cause, group.letter, group.runs]), [["A", "A", [2, 3]], ["B", "B", [0]]]);
  assert.equal(rateText(report), "70%, give or take 14 points");
  // Half way through: what has ended counts, the rest does not.
  assert.deepEqual([reportOf([yes, no("A"), null, null]).percent, reportOf([yes, no("A"), null, null]).done], [50, 2]);
  assert.equal(rateText(reportOf([null, null])), "");
  assert.equal(rateText(reportOf([yes, yes]), "building"), "no failures in 2 buildings");
  assert.equal(rateText(reportOf([no("A")]), "building"), "none in 1 building");
});

test("the causes keep their letters after a change, and new ones come behind them", () => {
  const known = ["Turned", "Finger"];
  const groups = reportOf([no("Finger"), no("Shelf"), no("Shelf")], known).groups;
  assert.deepEqual(groups.map((group) => `${group.letter} ${group.cause}`), ["C Shelf", "B Finger"]);
  assert.equal(new Set(groups.map((group) => group.tone)).size, 2);
});

test("a report kept in the browser: the last program's results are the ones to compare with", () => {
  const labels = ["Building 1", "Building 2"];
  const first = keepReport(null, { labels, notes: [no("Turned"), yes], code: "one" });
  assert.deepEqual([first.before, first.known], [undefined, ["Turned"]]);
  const again = keepReport(first, { labels, notes: [no("Turned"), yes], code: "one" });
  assert.equal(again.before, undefined, "the same program again is no change");
  const changed = keepReport(again, { labels, notes: [yes, no("Finger")], code: "two" });
  assert.deepEqual([changed.before, changed.known], [first.notes, ["Turned", "Finger"]]);
  assert.equal(changesText(changesOf(changed.before, changed.notes)), "1 won back, 1 lost.");
  assert.deepEqual(keepReport(changed, { labels, notes: [yes, yes], code: "two" }).before, first.notes, "run again: still against the program before the change");
  assert.equal(keepReport(changed, { labels: ["Building 3", "Building 4"], notes: [yes, yes], code: "three" }).before, undefined, "other buildings are not compared");
  // A toolbox function that was changed makes it another program.
  const tool = (source) => [{ name: "go_to", lesson: "8.5", source }];
  assert.equal(sameProgram({ ...first, toolbox: tool("a") }, { code: "one", toolbox: tool("a") }), true);
  assert.equal(sameProgram({ ...first, toolbox: tool("a") }, { code: "one", toolbox: tool("b") }), false);
  assert.deepEqual(readReport(JSON.stringify(changed)), changed);
  for (const bad of [null, "", "{", "[]", '{"code":"x"}', JSON.stringify({ ...changed, notes: [yes] })]) assert.equal(readReport(bad), null, String(bad));
});

test("a moment in a building is given with the building's number, once", async () => {
  const { momentText } = await import("@/components/codelab/playback");
  assert.equal(momentText({ t: 11.8, label: "Building 93", seed: 93 }), "11.80 s in Building 93");
  assert.equal(momentText({ t: 2.35, label: "Wall at 1.0 m", seed: 12 }), "2.35 s in Wall at 1.0 m, seed 12");
});

/* ---- a run in a link ------------------------------------------------------------------------------------------------------- */

test("a link to one building carries the functions the program needs, and plays the same run", async () => {
  const { entries } = resolveToolbox(["go_to", "pick", "place"], "11.2", {}, COURSE_TOOLBOX);
  const needs = toolboxNeeds(P.DELIVER_FIRST, entries);
  // Whatever those three bring in from the toolbox themselves is there too.
  const names = needs.map((one) => one.name);
  for (const name of ["go_to", "pick", "place", ...needs.flatMap(({ source }) => toolboxImports(source))]) assert.ok(names.includes(name), `${name}() is in the link, which has ${names.join(", ")}`);
  assert.ok(names.length > 3, "go_to is built out of other functions");
  assert.deepEqual(toolboxNeeds("print(1)\n", entries), []);

  const spec = { sim: SIM_VERSION, kind: "rover", code: P.DELIVER_FIRST, scene: "delivery-practice", rover: "arm", variant: { label: "Building 93", scene: "building-93", seed: 93 }, maxTime: 120, toolbox: needs.map(({ name, lesson, source }) => ({ name, lesson, source })) };
  const back = await unpackReplay(await packReplay(spec));
  assert.deepEqual(back, spec);
  const [here] = await deliver(P.DELIVER_FIRST, inBuildings([93]));
  const [there] = await runLab({ ...L.deliverLab, code: back.code, worlds: [replayWorld(back)], causes: [] });
  assert.equal(there.outcome.programTime, here.outcome.programTime);
  assert.deepEqual(noteOf(there), noteOf(here));
});

/* ---- the guide -------------------------------------------------------------------------------------------------------------- */

const requireMdx = createRequire(createRequire(import.meta.url).resolve("@mdx-js/loader"));
const { evaluate } = await import(pathToFileURL(requireMdx.resolve("@mdx-js/mdx")).href);

/** A program or a prompt as a widget reads it: no blank ends, no common indent. */
const tidy = (value) => {
  if (Array.isArray(value)) return value.map(tidy);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([, one]) => one !== undefined).map(([key, one]) => [key, tidy(one)]));
  if (typeof value !== "string" || !value.includes("\n")) return value;
  const lines = value.replace(/^\s*\n/, "").trimEnd().split("\n");
  const cut = Math.min(...lines.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length));
  return lines.map((line) => line.slice(cut).trimEnd()).join("\n");
};

test("docs/authoring/delivery-labs.md writes out the labs of the page /dev/delivery, word for word", async () => {
  const file = new URL("../docs/authoring/delivery-labs.md", import.meta.url);
  const source = [...readFileSync(file, "utf8").matchAll(/^```mdx\n([\s\S]*?)\n```$/gm)].map(([, block]) => block).join("\n\n");
  const stub = (name) => Object.assign(() => null, { standsFor: name });
  const components = Object.fromEntries([...source.matchAll(/<([A-Z]\w*)/g)].map(([, name]) => [name, stub(name)]));
  const { default: Content } = await evaluate(source, { ...jsxRuntime, baseUrl: file.href, remarkPlugins: [remarkGfm] });
  const found = [];
  (function collect(element) {
    if (Array.isArray(element)) return element.forEach(collect);
    if (!element || typeof element !== "object" || !element.props) return;
    if (element.type?.standsFor) found.push({ name: element.type.standsFor, props: element.props });
    for (const value of Object.values(element.props)) if (value && typeof value === "object") collect(value);
  })(Content({ components }));
  const only = (name, test = () => true) => {
    const all = found.filter((one) => one.name === name && test(one.props));
    assert.equal(all.length, 1, `one <${name}> like that in the guide, not ${all.length}`);
    return all[0].props;
  };
  const same = (props, wanted, what) => assert.deepEqual(tidy(props), tidy(JSON.parse(JSON.stringify(wanted))), what);
  // Inside a lesson a lab reads its number from the page, so the MDX leaves `lesson` out.
  for (const lab of [L.firstDelivery, L.firstDeliveryFace, L.deliverLab]) same(only("CodeLab", (p) => p.id === lab.id), { ...lab, lesson: undefined }, lab.id);
  same(only("FlightRecorder"), L.theTurn.record, "the record");
  same(only("ClipQuiz"), L.theTurn.quiz, "the clip");
  same(only("ExplainMoment"), L.explainFailure, "the explanation");
  for (const { props } of found.filter((one) => one.name === "BatchRunner")) same(props.variants, L.twenty, "the twenty buildings");
});
