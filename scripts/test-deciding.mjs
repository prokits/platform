/**
 * Chapter 6, "Deciding what to do", without a browser: text in `plot`, the state checks and notes, coverage, the
 * stuck and fall checks, floor that ends, the chapter's rooms and the room generator, and every number the chapter's
 * lessons quote. The programs are the ones the development page /dev/deciding shows (src/app/dev/deciding/programs.ts),
 * run by the code lab's real worker: the same Python, the same simulator and the same checks as in the browser.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-deciding.mjs
 *   node --import ./scripts/ts-hooks.mjs scripts/test-deciding.mjs --pool     also: the reference vacuum in every room of the pool
 *
 * The times and counts here are what this simulator gives. docs/authoring/codelab.md quotes the same ones.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";

const POOL = process.argv.includes("--pool");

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

const { coverGrid, Coverage, firstStuck, COVER_CELL, vacuumRoom, VACUUM_ROOM, stoolLegs, room, reflectanceAt, dropAt, dropDistance, boxOnLine } = await import("@/lib/sim");
const scenes = await import("@/lib/python/scenes");
const { ROOM_SEEDS, generatedRoom, resolveScene, resolveWorlds, withRover, SceneError } = scenes;
const { Recording } = await import("@/lib/python/recording");
const { COURSE_TOOLBOX } = await import("@/lib/python/course-toolbox");
const { resolveToolbox, toolboxImports } = await import("@/lib/python/toolbox");
const { describeCheck } = await import("@/lib/python/checks");
const P = await import("../src/app/dev/deciding/programs.ts");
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

/**
 * Run a program the way a lab would. One entry for each world: { label, outcome, recording, scene }.
 * props: code, scene, rover, variants, checks, maxTime, noise, lesson, notes.
 */
async function runLab(props) {
  const base = withRover(resolveScene("rover", props.scene), props.rover);
  const worlds = resolveWorlds("rover", base, props.variants, props.noise);
  const { entries } = resolveToolbox(toolboxImports(props.code), props.lesson ?? null, {}, COURSE_TOOLBOX);
  const runId = nextRun++;
  const takes = worlds.map(() => new Recording());
  const out = worlds.map((world) => ({ label: world.label, outcome: null, recording: null, scene: world.scene }));
  await new Promise((resolve) => {
    const on = (message) => {
      if (message.runId !== runId) return;
      if (message.type === "started") takes[message.world].start(message.layout);
      else if (message.type === "batch") takes[message.world].append(message);
      else if (message.type === "finished") {
        takes[message.world].finish(message.outcome, message.duration);
        out[message.world].outcome = message.outcome;
        out[message.world].recording = takes[message.world];
      } else if (message.type === "done") {
        listeners.delete(on);
        resolve();
      }
    };
    listeners.add(on);
    self.onmessage({ data: { type: "run", runId, code: props.code, scene: worlds[0].scene, worlds, checks: props.checks ?? [], maxTime: props.maxTime ?? 30, target: "sim", toolbox: entries, notes: props.notes } });
  });
  return out;
}
const one = async (props) => (await runLab(props))[0];

/* ---- helpers --------------------------------------------------------------------------------------------------- */

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${Number(a).toFixed(4)} is not within ${tol} of ${b}`);
const between = (a, lo, hi, what) => assert.ok(a >= lo && a <= hi, `${what}: ${a} is not between ${lo} and ${hi}`);
const seeds = (n, from = 1) => Array.from({ length: n }, (_, i) => ({ label: `Seed ${from + i}`, seed: from + i }));
const states = (run) => run.recording.texts.get("state") ?? [];
const changes = (run) => Math.max(0, states(run).length - 1);
const reachedAt = (run, id, nth = 0) => run.recording.goals.filter((goal) => goal.id === id)[nth]?.t;
const verdict = (run, index = 0) => run.outcome.checks[index];
const failed = (runs, index = 0) => runs.filter((run) => !verdict(run, index).pass);
/** The first number after `word` in a check's sentence. */
const numberAfter = (text, word) => Number(new RegExp(`${word} ([\\d.]+)`).exec(text)?.[1]);
/** The number a check's sentence begins with: "22 changes of state." */
const leading = (text) => Number(/^(\d+)/.exec(text)?.[1]);
/** The end-of-run share of floor in a coverage check's sentence, in percent. */
const coveredAtEnd = (run, index) => Number(/and (\d+)% by the end/.exec(verdict(run, index).message)?.[1] ?? /Covered (\d+)%/.exec(verdict(run, index).message)?.[1]);
/** Frame columns of a rover recording. */
const X = 0;
const Y = 1;
const RANGE = 5;
const BUMPER = 6;
const LINE = 9;

const STUCK = { type: "never-stuck", window: 20, minMove: 0.05 };
const LAP = { type: "reach", goals: ["right", "top", "left", "home"], inOrder: true };
const CLEAN = [{ type: "coverage", min: 0.8, by: 600 }, STUCK, { type: "no-falls" }];
const BOX = { scene: "box-on-line", rover: "cargo", lesson: "6.1" };

/* ---- the simulator: coverage, stuck, drops --------------------------------------------------------------------- */

test("coverage grid: 5 cm cells, and the reachable floor stops a body's radius short of every wall", () => {
  assert.equal(COVER_CELL, 0.05);
  const grid = coverGrid({ bounds: room(1, 1), obstacles: [], start: { x: 0, y: 0, theta: 0 } });
  assert.deepEqual([grid.cols, grid.rows, grid.cell, grid.radius], [20, 20, 0.05, 0.09]);
  // Cell centres are 2.5, 7.5, 12.5 cm ... from a wall, and the rover's centre cannot be nearer than 9 cm.
  assert.equal(grid.count, 16 * 16);
  assert.equal(grid.free, 16 * 16);
  assert.equal(grid.floor.reduce((sum, cell) => sum + cell, 0), 400, "every cell of an empty room is floor");
});

test("coverage grid: floor behind a gap the rover does not fit through is not reachable", () => {
  const wall = (gap) => ({
    bounds: room(2, 1),
    obstacles: [
      { kind: "rect", x: 0, y: 0.25 + gap / 4, w: 0.05, h: 0.5 - gap / 2 },
      { kind: "rect", x: 0, y: -0.25 - gap / 4, w: 0.05, h: 0.5 - gap / 2 },
    ],
    start: { x: -0.5, y: 0, theta: 0 },
  });
  // The rover is 18 cm wide.
  const shut = coverGrid(wall(0.15));
  assert.ok(shut.count < shut.free, "the far side should be floor the rover could stand on but cannot get to");
  for (let i = 0; i < shut.reachable.length; i++) if (shut.reachable[i]) assert.ok(shut.minX + ((i % shut.cols) + 0.5) * shut.cell < 0, "a reachable cell is on the far side of the wall");
  near(shut.count / shut.free, 0.5, 0.02, "share reachable");
  const open = coverGrid(wall(0.3));
  assert.equal(open.count, open.free, "through a 30 cm gap the rover reaches every cell it could stand on");
});

test("coverage grid: a drop and the inside of a box are neither floor nor reachable", () => {
  const world = { bounds: room(2, 1), obstacles: [{ kind: "rect", x: 0.5, y: 0, w: 0.4, h: 0.4 }], drops: [{ x: -0.85, y: 0, w: 0.3, h: 0.6 }], start: { x: 0, y: 0, theta: 0 } };
  const grid = coverGrid(world);
  const at = (x, y) => Math.floor((y - grid.minY) / grid.cell) * grid.cols + Math.floor((x - grid.minX) / grid.cell);
  assert.equal(grid.floor[at(-0.85, 0)], 0, "the drop");
  assert.equal(grid.reachable[at(-0.85, 0)], 0, "the drop");
  assert.equal(grid.floor[at(0.5, 0)], 0, "inside the box");
  assert.equal(grid.floor[at(0.72, 0)], 1, "beside the box");
  assert.equal(grid.reachable[at(0.72, 0)], 0, "floor within a body's radius of the box");
  // Nothing stops the rover's centre at the edge of a drop, so floor right up to it is reachable.
  assert.equal(grid.reachable[at(-0.67, 0)], 1, "the floor beside the drop");
  assert.equal(grid.floor.reduce((sum, cell) => sum + cell, 0), 800 - 12 * 6 - 8 * 8);
});

test("coverage: a cell is covered once its centre has been within the body's radius, and remembers when", () => {
  const grid = coverGrid({ bounds: room(1, 1), obstacles: [], start: { x: 0, y: 0, theta: 0 } });
  const cover = new Coverage(grid);
  assert.equal(cover.visit(0, 0, 1.5), true);
  // Centres at (±2.5, ±7.5 cm) and so on: the ones within 9 cm of the middle.
  assert.equal(cover.count, 12);
  assert.equal(cover.visit(0.001, 0, 9), false, "a millimetre on covers nothing new");
  const middle = 10 * grid.cols + 10;
  assert.equal(cover.covered[middle], 1);
  assert.equal(cover.when[middle], 1.5);
  near(cover.fraction, 12 / 256, 1e-9, "share covered");
  // A sweep along the middle of the room: 18 cm wide.
  for (let x = -0.41; x <= 0.41; x += 0.01) cover.visit(x, 0, 2);
  assert.equal(cover.count, 16 * 4, "four rows of cells, from one end of the reachable floor to the other");
});

test("stuck: the furthest the rover got in the window is what counts", () => {
  const dt = 0.01;
  const still = Array.from({ length: 3000 }, () => 0);
  assert.deepEqual(firstStuck(still, still, dt, 20, 0.05), { from: 0, at: 20 });
  assert.equal(firstStuck(still.slice(0, 1500), still.slice(0, 1500), dt, 20, 0.05), null, "a run shorter than the window");
  // Drives for 5 s, then shuffles back and forth over 3 cm with its wheels turning.
  const x = Array.from({ length: 4000 }, (_, i) => (i < 500 ? i * 0.002 : 1 + 0.015 * Math.sin(i / 20)));
  const y = x.map(() => 0);
  const stuck = firstStuck(x, y, dt, 20, 0.05);
  near(stuck.from, 4.83, 0.011, "stuck from: the first moment from which 20 s took it less than 5 cm");
  near(stuck.at, 24.83, 0.011, "stuck at");
  // A lap of a 20 cm circle every 10 s comes back to the same spot and is never stuck.
  const cx = Array.from({ length: 4000 }, (_, i) => 0.2 * Math.cos((i / 1000) * 2 * Math.PI));
  const cy = Array.from({ length: 4000 }, (_, i) => 0.2 * Math.sin((i / 1000) * 2 * Math.PI));
  assert.equal(firstStuck(cx, cy, dt, 20, 0.05), null);
});

test("drops: a sensor that looks down reads 0 over one, with an edge as soft as the sensor's spot", () => {
  const world = { bounds: room(2, 2), obstacles: [], drops: [{ x: -0.85, y: 0, w: 0.3, h: 0.6, label: "Stairs" }], start: { x: 0, y: 0, theta: 0 } };
  assert.equal(reflectanceAt(world, { x: 0, y: 0 }), 1);
  assert.equal(reflectanceAt(world, { x: -0.85, y: 0 }), 0);
  near(reflectanceAt(world, { x: -0.7, y: 0 }), 0.5, 1e-9, "on the edge");
  assert.equal(reflectanceAt(world, { x: -0.69, y: 0 }), 1, "a centimetre before the edge");
  assert.equal(dropAt(world, { x: -0.71, y: 0.29 })?.label, "Stairs");
  assert.equal(dropAt(world, { x: -0.69, y: 0 }), null);
  near(dropDistance(world.drops[0], { x: -0.6, y: 0 }), 0.1, 1e-9, "distance to the edge");
  near(dropDistance(world.drops[0], { x: -0.85, y: 0 }), -0.15, 1e-9, "distance inside");
});

/* ---- rooms ----------------------------------------------------------------------------------------------------- */

test("rooms: the six rooms of chapter 6 and the box on the line are scenes, as the docs describe them", () => {
  const size = (name) => {
    const b = resolveScene("rover", name).world.bounds;
    return [Math.round((b.maxX - b.minX) * 100) / 100, Math.round((b.maxY - b.minY) * 100) / 100];
  };
  const start = (name) => resolveScene("rover", name).world.start;
  assert.deepEqual(size("edge-room"), [2.0, 1.4]);
  assert.deepEqual(start("edge-room"), { x: -0.5, y: -0.5, theta: 0 });
  assert.deepEqual(
    resolveScene("rover", "edge-room").world.goals.map((g) => [g.id, g.x, g.y, g.r, g.faint]),
    [
      ["right", 0.8, 0, 0.15, true],
      ["top", 0, 0.5, 0.15, true],
      ["left", -0.8, 0, 0.15, true],
      ["home", -0.5, -0.5, 0.15, true],
    ],
  );
  assert.deepEqual(size("stool-room"), [2.0, 1.6]);
  assert.deepEqual(start("stool-room"), { x: -0.5, y: 0, theta: 0 });
  assert.deepEqual(
    resolveScene("rover", "stool-room").world.obstacles.map((o) => [o.kind, Math.round(o.x * 1000) / 1000, Math.round(o.y * 1000) / 1000, o.r, o.label]),
    [
      ["circle", 0.205, -0.095, 0.02, "Stool"],
      ["circle", 0.205, 0.095, 0.02, "Stool"],
      ["circle", 0.395, -0.095, 0.02, "Stool"],
      ["circle", 0.395, 0.095, 0.02, "Stool"],
    ],
  );
  assert.deepEqual(size("pocket-room"), [2.0, 1.6]);
  // The plan's start is (-0.62, 0.63). It was moved so that the trap holds in this simulator: see the pocket-room test.
  assert.deepEqual(start("pocket-room"), { x: -0.58, y: 0.58, theta: 2.5 });
  assert.deepEqual(resolveScene("rover", "pocket-room").world.obstacles, [{ kind: "rect", x: -0.57, y: 0.14, w: 0.26, h: 0.66, label: "Box" }]);
  assert.deepEqual(size("open-room"), [2.4, 2.0]);
  assert.deepEqual(start("open-room"), { x: -0.85, y: -0.65, theta: 0.5 });
  assert.equal(resolveScene("rover", "open-room").world.obstacles.length, 0);
  assert.deepEqual(size("vacuum-practice"), [2.6, 2.0]);
  assert.deepEqual(start("vacuum-practice"), { x: -0.95, y: -0.65, theta: 0.5 });
  assert.deepEqual(resolveScene("rover", "vacuum-practice").world.drops, [{ x: -1.15, y: 0.48, w: 0.3, h: 0.6, label: "Stairs" }]);
  assert.deepEqual(resolveScene("rover", "vacuum-practice").world.goals.map((g) => [g.id, g.x, g.y, g.r]), [["dock", -0.95, -0.65, 0.06]]);
  assert.equal(resolveScene("rover", "vacuum-practice").world.obstacles.length, 9, "a box and two stools");
  assert.deepEqual(size("dock-room"), [2.4, 2.0]);
  assert.deepEqual(resolveScene("rover", "dock-room").world.goals.map((g) => [g.id, g.x, g.y, g.r]), [["dock", -0.85, -0.65, 0.06]]);
  assert.deepEqual(start("dock-room"), start("open-room"));
  // Every one has chapter 6's rover: a 12 degree cone read 20 times a second, 1 cm of noise, 36 scanner readings.
  for (const name of ["edge-room", "stool-room", "pocket-room", "open-room", "vacuum-practice", "dock-room", "vacuum-room-3"]) {
    const scene = resolveScene("rover", name);
    assert.deepEqual([scene.rover.rangeBeam, scene.rover.rangeRate, scene.scanner, scene.noise.range], [0.21, 20, 36, 0.01], name);
  }
  assert.deepEqual(boxOnLine().world.goals.map((g) => g.id).sort(), ["east", "west"]);
});

test("rooms: the reachable floor of each, which is what a coverage check counts", () => {
  const cells = (name) => {
    const grid = coverGrid(resolveScene("rover", name).world);
    return [grid.count, grid.free];
  };
  assert.deepEqual(cells("edge-room"), [36 * 24, 36 * 24]);
  assert.deepEqual(cells("open-room"), [44 * 36, 44 * 36]);
  // 1,280 cells, less the border and the ring of cells within a body's radius of a stool leg.
  assert.deepEqual(cells("stool-room"), [948, 948]);
  assert.deepEqual(cells("pocket-room"), [858, 858]);
  // Two cells the rover could stand on and cannot get to: 99.9% of the practice room is reachable.
  assert.deepEqual(cells("vacuum-practice"), [1391, 1393]);
});

test("stool legs: four posts 19 cm apart, so there is 15 cm between two of them and the rover is 18 cm wide", () => {
  const legs = stoolLegs(1, 2);
  assert.equal(legs.length, 4);
  for (const leg of legs) {
    assert.deepEqual([leg.kind, leg.r, leg.label], ["circle", 0.02, "Stool"]);
    near(Math.abs(leg.x - 1), 0.095, 1e-9, "leg x");
    near(Math.abs(leg.y - 2), 0.095, 1e-9, "leg y");
  }
});

test("room generator: the same seed makes the same room, every seed from 1 to 300 makes one, and each keeps the rules", () => {
  assert.deepEqual(vacuumRoom(12), vacuumRoom(12));
  assert.notDeepEqual(vacuumRoom(12), vacuumRoom(13));
  const G = VACUUM_ROOM;
  const counts = { islands: 0, twoStools: 0 };
  for (let seed = 1; seed <= 300; seed++) {
    const world = vacuumRoom(seed);
    assert.ok(world, `seed ${seed} makes no room`);
    const W = world.bounds.maxX - world.bounds.minX;
    const H = world.bounds.maxY - world.bounds.minY;
    assert.ok(G.widths.some((w) => Math.abs(w - W) < 1e-9) && G.heights.some((h) => Math.abs(h - H) < 1e-9), `seed ${seed}: ${W} x ${H}`);
    // The dock is the start, 35 cm from the left and bottom walls.
    near(world.start.x, world.bounds.minX + 0.35, 1e-9, `seed ${seed}: start x`);
    near(world.start.y, world.bounds.minY + 0.35, 1e-9, `seed ${seed}: start y`);
    assert.equal(world.start.theta, 0.5);
    assert.deepEqual(world.goals.map((g) => [g.id, g.x, g.y, g.r]), [["dock", world.start.x, world.start.y, 0.06]]);
    // One staircase, 30 cm deep, against a wall, at least 60 cm from the dock.
    assert.equal(world.drops.length, 1);
    const stairs = world.drops[0];
    assert.equal(stairs.label, "Stairs");
    assert.equal(Math.min(stairs.w, stairs.h), 0.3);
    between(Math.max(stairs.w, stairs.h), 0.6, 0.9, `seed ${seed}: the stairs' length`);
    const touches = [stairs.x - stairs.w / 2 - world.bounds.minX, world.bounds.maxX - stairs.x - stairs.w / 2, stairs.y - stairs.h / 2 - world.bounds.minY, world.bounds.maxY - stairs.y - stairs.h / 2];
    assert.ok(touches.some((gap) => Math.abs(gap) < 1e-9), `seed ${seed}: the stairs are not against a wall`);
    assert.ok(dropDistance(stairs, world.start) >= 0.6 - 1e-9, `seed ${seed}: the stairs are too near the dock`);
    // One or two boxes, and one or two stools of four legs.
    const boxes = world.obstacles.filter((o) => o.kind === "rect");
    const legs = world.obstacles.filter((o) => o.kind === "circle");
    assert.ok(boxes.length === 1 || boxes.length === 2, `seed ${seed}: ${boxes.length} boxes`);
    assert.ok(legs.length === 4 || legs.length === 8, `seed ${seed}: ${legs.length} stool legs`);
    if (boxes.length === 2) counts.islands += 1;
    if (legs.length === 8) counts.twoStools += 1;
    // Nearly all the floor the rover could stand on is floor it can get to.
    const grid = coverGrid(world);
    assert.ok(grid.count / grid.free >= 0.97, `seed ${seed}: only ${((100 * grid.count) / grid.free).toFixed(1)}% reachable`);
    // To the millimetre, so a room can be written down.
    for (const o of world.obstacles) for (const value of [o.x, o.y]) near(value * 1000, Math.round(value * 1000), 1e-6, `seed ${seed}: a coordinate`);
  }
  between(counts.islands, 110, 190, "rooms with a second box, of 300");
  between(counts.twoStools, 110, 190, "rooms with two stools, of 300");
});

test("room pool: 55 seeds, each a scene by the name vacuum-room-<seed>", () => {
  assert.equal(ROOM_SEEDS.length, 55);
  assert.equal(new Set(ROOM_SEEDS).size, 55);
  assert.ok(ROOM_SEEDS.every((seed) => seed >= 1 && seed <= 80));
  for (const seed of ROOM_SEEDS) {
    const scene = generatedRoom(`vacuum-room-${seed}`);
    assert.equal(scene.kind, "rover");
    assert.equal(scene.title, `Generated room ${seed}`);
    assert.deepEqual(scene.world, vacuumRoom(seed));
  }
  assert.equal(generatedRoom("vacuum-room"), null);
  assert.equal(generatedRoom("track-12"), null);
  assert.equal(resolveScene("rover", "vacuum-room-7").title, "Generated room 7", "a seed outside the pool is still a room");
});

test("a scene the rover cannot start in says so in plain words", () => {
  const says = (scene, pattern) => assert.throws(() => resolveScene("rover", scene), (error) => error instanceof SceneError && pattern.test(error.message), JSON.stringify(scene));
  says({ base: "vacuum-practice", start: { x: -1.15, y: 0.48, theta: 0 } }, /^The rover starts at \(-1\.15, 0\.48\), which is over the drop "Stairs": it would fall before the program ran\. Move the start or the drop\.$/);
  says({ base: "open-room", start: { x: 2, y: 0, theta: 0 } }, /^The rover starts at \(2, 0\), which is outside the room \(x from -1\.2 to 1\.2, y from -1 to 1\)\.$/);
  says({ base: "pocket-room", start: { x: -0.57, y: 0.5, theta: 0 } }, /^The rover starts at \(-0\.57, 0\.5\), where its body \(radius 0\.09 m\) overlaps a wall or an obstacle\. Move the start, or what is in its way\.$/);
  says({ base: "open-room", start: { x: -1.15, y: 0, theta: 0 } }, /overlaps a wall or an obstacle/);
  says({ base: "open-room", drops: [{ x: 0.5, y: 0.5, w: 0.3 }] }, /^A drop needs a width and a height above zero: \{ x, y, w, h \}, with x and y its centre\.$/);
  // Parked against a wall is a start: half a centimetre of overlap is allowed.
  assert.doesNotThrow(() => resolveScene("rover", { base: "open-room", start: { x: -1.107, y: 0, theta: 0 } }));
  // A named scene is not checked again, and every named rover scene passes the check when it is the base of another.
  for (const name of scenes.sceneNamesFor("rover")) assert.doesNotThrow(() => resolveScene("rover", { base: name, title: "Same again" }), name);
});

test("checks describe themselves", () => {
  const scene = resolveScene("rover", "edge-room");
  const label = (spec) => describeCheck(spec, scene).label;
  assert.equal(label({ type: "visited", states: ["follow", "back up", "turn around"] }), "Be in every state: 'follow', 'back up' and 'turn around'");
  assert.equal(label({ type: "state-changes", max: 30, until: "home" }), "No more than 30 changes of state before reaching “Home”");
  assert.equal(label({ type: "state-changes", max: 1 }), "No more than 1 change of state");
  assert.equal(label({ type: "state-count", state: "escape", max: 1 }), "Change into 'escape' no more than once");
  assert.equal(label({ type: "state-count", state: "escape", max: 3 }), "Change into 'escape' no more than 3 times");
  assert.equal(label({ type: "coverage", min: 0.8, by: 600 }), "Cover 80% of the floor within 600 s");
  assert.equal(label({ type: "coverage", min: 0.5 }), "Cover 50% of the floor");
  assert.equal(label({ type: "never-stuck", window: 20, minMove: 0.05 }), "Never stuck for 20 s");
  assert.equal(label({ type: "no-falls" }), "Do not fall down the stairs");
});

/* ---- text in plot (A3, C10) ------------------------------------------------------------------------------------ */

const TEXT_PLOT = `state = "wait"
for i in range(40):
    if i == 10:
        state = "go"
    if i == 30:
        state = "wait"
    plot("state", state)
    plot("mood", "calm")
    plot("count", i)
    plot("moving", state == "go")
    robot.drive(0.2 if state == "go" else 0, 0)
    sleep(0.05)
`;

test("plot: text is kept as the stretches it held each value, and numbers and booleans are charted as before", async () => {
  const run = await one({ code: TEXT_PLOT, scene: "open-room", maxTime: 5 });
  assert.equal(run.outcome.status, "ok");
  const stretches = states(run);
  assert.deepEqual(stretches.map((s) => s.value), ["wait", "go", "wait"]);
  near(stretches[0].t, 0, 1e-6, "first");
  near(stretches[1].t, 0.5, 1e-6, "second");
  near(stretches[2].t, 1.5, 1e-6, "third");
  assert.deepEqual(run.recording.texts.get("mood").map((s) => s.value), ["calm"]);
  assert.equal(run.recording.textAt("state", 0.2), "wait");
  assert.equal(run.recording.textAt("state", 0.5), "go");
  assert.equal(run.recording.textAt("state", 1.49), "go");
  assert.equal(run.recording.textAt("state", 4), "wait");
  assert.equal(run.recording.textAt("count", 1), null, "a series of numbers has no text");
  assert.equal(run.recording.textAt("nothing", 1), null);
  // Two series of numbers to chart (a boolean counts as 1 or 0), two of text.
  assert.equal(run.recording.charted, 2);
  assert.equal(run.recording.plots.get("count").length, 40);
  assert.deepEqual([...new Set(run.recording.plots.get("moving").map((p) => p.y))], [0, 1]);
});

test("plot: one kind per series, said both ways round (A3)", async () => {
  const text = await one({ code: `plot("state", 1)\nsleep(0.1)\nplot("state", "follow")\n`, scene: "open-room", maxTime: 5 });
  assert.equal(text.outcome.status, "error");
  assert.equal(text.outcome.error.message, 'plot("state", ...) was given a number earlier and text now. Use one kind per series.');
  assert.equal(text.outcome.error.line, 3);
  const number = await one({ code: `plot("gap", "wide")\nsleep(0.1)\nplot("gap", 0.3)\n`, scene: "open-room", maxTime: 5 });
  assert.equal(number.outcome.status, "error");
  assert.equal(number.outcome.error.message, 'plot("gap", ...) was given text earlier and a number now. Use one kind per series.');
  assert.equal(number.outcome.error.line, 3);
});

test("plot: a lane of bands is for a few names", async () => {
  const many = await one({ code: `for i in range(40):\n    plot("state", "s" + str(i))\n    sleep(0.05)\n`, scene: "open-room", maxTime: 5 });
  assert.equal(many.outcome.status, "error");
  assert.match(many.outcome.error.message, /^plot\("state", \.\.\.\) has been given \d+ different pieces of text, and "s\d+" would be one more\. A lane of bands is for a few names, such as the states of a state machine\.$/);
  // A long piece of text is cut, not refused.
  const long = await one({ code: `plot("state", "x" * 200)\nsleep(0.1)\n`, scene: "open-room", maxTime: 5 });
  assert.equal(long.outcome.status, "ok");
  assert.ok(states(long)[0].value.length < 60 && states(long)[0].value.endsWith("…"), states(long)[0].value);
});

test("the facts a lesson's own check can read: sim.states, sim.state_changes, sim.state_times, sim.fell", async () => {
  const run = await one({
    code: TEXT_PLOT,
    scene: "vacuum-practice",
    maxTime: 5,
    checks: [
      { type: "expr", label: "states", python: 'sim.states == ["wait", "go", "wait"]' },
      { type: "expr", label: "changes", python: "sim.state_changes == 2" },
      { type: "expr", label: "times", python: "[round(t, 2) for t in sim.state_times] == [0, 0.5, 1.5]" },
      { type: "expr", label: "fell", python: "sim.fell is None" },
      { type: "expr", label: "series", python: 'sim.series("state")[-1][1] == "wait" and sim.series("state")[15][1] == "go"' },
    ],
  });
  assert.deepEqual(run.outcome.checks.map((c) => c.pass), [true, true, true, true, true], JSON.stringify(run.outcome.checks));
});

/* ---- the state checks and notes (C18) -------------------------------------------------------------------------- */

test("state checks: visited, state-changes and state-count on a short program", async () => {
  const run = await one({
    code: TEXT_PLOT,
    scene: "edge-room",
    maxTime: 5,
    checks: [
      { type: "visited", states: ["wait", "go"] },
      { type: "visited", states: ["wait", "go", "stop"] },
      { type: "visited", states: ["go"] },
      { type: "state-changes", max: 2 },
      { type: "state-changes", max: 1 },
      { type: "state-count", state: "wait", max: 1 },
      { type: "state-count", state: "go", max: 0 },
      { type: "state-count", state: "stop", max: 0 },
    ],
  });
  const got = run.outcome.checks.map((c) => [c.pass, c.message]);
  assert.deepEqual(got, [
    [true, "Each had a turn, the last from 0.5 s."],
    [false, "'stop' never had a turn."],
    [true, "In 'go' from 0.5 s."],
    [true, "2 changes of state."],
    [false, "2 changes of state. The limit is 1."],
    // The program starts in 'wait': that is not a change into it. It comes back to it once.
    [true, "Changed into 'wait' once, at 1.5 s."],
    [false, "Changed into 'go' once: at 0.5 s. The limit is never."],
    [true, "Never changed into 'stop'."],
  ]);
  assert.equal(run.outcome.checks[4].at, 1.5, "the check is decided at the change that broke the limit");
});

test("state checks: a check set up wrong, or a program that plots no state, says so", async () => {
  const run = await one({
    code: `robot.drive(0.1, 0)\nsleep(1)\n`,
    scene: "edge-room",
    maxTime: 5,
    checks: [
      { type: "visited", states: ["go"] },
      { type: "state-changes", max: 3, until: "kitchen" },
      { type: "state-count", state: "", max: 1 },
      { type: "visited", states: [] },
      { type: "no-falls" },
      { type: "coverage", min: 80 },
      { type: "never-stuck", window: 20 },
    ],
  });
  assert.deepEqual(
    run.outcome.checks.map((c) => c.message),
    [
      'The lab reads your states from `plot("state", state)`, and your program never gave it text.',
      "This scene has no goal called “kitchen”.",
      "This check needs `state`: the name of the state to count.",
      "This check names no states.",
      "This scene has no drops, so there is nowhere to fall. Give the scene `drops`.",
      "This check needs `min`: the share of the floor to cover, from 0 to 1, such as 0.8.",
      'This check needs `window`, in seconds, and `minMove`, in metres: { type: "never-stuck", window: 20, minMove: 0.05 }.',
    ],
  );
  assert.ok(run.outcome.checks.every((c) => !c.pass));
});

test("state-changes with `until` stops counting when the goal is reached", async () => {
  // Once round the edge room with one threshold: the changes after 'home' are not counted.
  const run = await one({ code: P.EDGE_PRIORITY, scene: "edge-room", maxTime: 30, checks: [{ type: "state-changes", max: 1000, until: "home" }, { type: "state-changes", max: 1000 }] });
  const home = reachedAt(run, "home", 1) ?? reachedAt(run, "home");
  const untilHome = leading(verdict(run, 0).message);
  const whole = leading(verdict(run, 1).message);
  assert.ok(untilHome < whole, `${untilHome} changes before home, ${whole} in the whole run`);
  assert.equal(untilHome, states(run).slice(1).filter((s) => s.t <= home + 1e-9).length);
  assert.equal(whole, changes(run));
});

/* ---- the rover's parts ----------------------------------------------------------------------------------------- */

test("bumper, light and beeper: what chapter 6's programs lean on", async () => {
  const run = await one({
    code: `robot.led(0, 1, 0)
print(robot.bumper())
robot.drive(0.4, 0)
while not robot.bumper():
    sleep(0.01)
print("pressed at", round(clock(), 2))
robot.led(1, 0, 0)
robot.beep(440, 0.2)
before = robot.encoders()
sleep(1)
after = robot.encoders()
print("counted", after[0] - before[0] > 0)
robot.drive(-0.2, 0)
sleep(0.5)
print(robot.bumper())
`,
    scene: { base: "open-room", start: { x: 0.6, y: 0, theta: 0 }, noise: { range: 0 } },
    maxTime: 10,
  });
  assert.equal(run.outcome.status, "ok", JSON.stringify(run.outcome.error));
  const lines = run.recording.console.filter((line) => line.stream === "stdout").map((line) => line.text.trim());
  assert.equal(lines[0], "False");
  // 0.6 m to the wall less the body's 9 cm, at 0.4 m/s, after the wheels have spun up.
  const pressed = Number(lines[1].split(" ").at(-1));
  between(pressed, 1.3, 1.5, "bumper pressed at");
  // S17: the wheels keep turning against the wall, and the encoders keep counting.
  assert.equal(lines[2], "counted True");
  assert.equal(lines[3], "False", "backed off, the bumper lets go");
  // The bumper is a column of every frame, which is what the `bumper` lane draws.
  const frame = Math.round(pressed / 0.01);
  assert.equal(run.recording.at(frame - 10, BUMPER), 0);
  assert.equal(run.recording.at(frame + 20, BUMPER), 1);
  assert.equal(run.recording.rover(pressed + 0.5).bumper, true);
  // The light and the beep are events with their time, which the picture shows.
  assert.deepEqual(run.recording.leds.map((led) => [led.r, led.g, led.b]), [[0, 1, 0], [1, 0, 0]]);
  near(run.recording.leds[1].t, pressed, 0.02, "the light turns red when the bumper is pressed");
  assert.deepEqual(run.recording.beeps.map((beep) => [beep.hz, beep.seconds]), [[440, 0.2]]);
  near(run.recording.beeps[0].t, pressed, 0.02, "the beep");
});

/* ---- 6.1: three states on the line ----------------------------------------------------------------------------- */

test("6.1: the racer of 5.8 reaches the box at 5.4 s and pushes it for the rest of the run", async () => {
  const run = await one({ code: P.RACER, ...BOX, maxTime: 20, checks: [{ type: "reach", goals: ["east"] }] });
  assert.equal(run.outcome.status, "time-limit");
  near(reachedAt(run, "east"), 5.43, 0.02, "at the east mark");
  // A record can run a few frames past its time limit: the run is judged up to 20 s.
  const frames = 2001;
  let pressed = 0;
  while (pressed < frames && run.recording.at(pressed, BUMPER) < 0.5) pressed += 1;
  near(pressed * 0.01, 5.51, 0.02, "bumper pressed");
  for (let i = pressed; i < frames; i++) assert.equal(run.recording.at(i, BUMPER), 1, `bumper at ${i * 0.01} s`);
  const moved = Math.hypot(run.recording.at(frames - 1, X) - run.recording.at(pressed + 50, X), run.recording.at(frames - 1, Y) - run.recording.at(pressed + 50, Y));
  assert.ok(moved < 0.001, `the rover moved ${moved} m while pushing`);
});

test("6.1: three states shuttle between the two sides of the box", async () => {
  const run = await one({ code: P.FOLLOWER, ...BOX, maxTime: 60, checks: [{ type: "reach", goals: ["east", "west"], inOrder: true }, { type: "visited", states: ["follow", "back up", "turn around"] }] });
  assert.deepEqual(run.outcome.checks.map((c) => c.pass), [true, true]);
  assert.equal(verdict(run, 0).message, "All reached, the last at 28.9 s.");
  near(reachedAt(run, "east"), 8.62, 0.02, "east");
  near(reachedAt(run, "west"), 28.91, 0.02, "west");
  const first = states(run).slice(0, 4);
  assert.deepEqual(first.map((s) => s.value), ["follow", "back up", "turn around", "follow"]);
  near(first[1].t, 8.78, 0.02, "back up");
  near(first[2].t, 9.3, 0.02, "turn around");
  near(first[3].t, 11.4, 0.02, "follow again");
  // "Back up" moves the cargo rover a millimetre: its wheels take the half second to stop and reverse.
  const from = run.recording.rover(first[1].t).pose;
  const to = run.recording.rover(first[2].t).pose;
  near(Math.hypot(to.x - from.x, to.y - from.y), 0.0011, 0.0005, "distance backed up, m");
  // And back: it meets the east side a second time 20 s after the west.
  const again = states(run).filter((s) => s.value === "back up").map((s) => s.t);
  assert.equal(again.length, 3);
  near(again[1], 29.07, 0.05, "second back up");
  near(again[2], 49.36, 0.05, "third back up");
  assert.equal(changes(run), 9);
});

test("6.1: the starter never leaves 'turn around', and the lab says so", async () => {
  const run = await one({ code: P.FOLLOWER_STARTER, ...BOX, maxTime: 40, checks: [{ type: "reach", goals: ["east", "west"], inOrder: true }, { type: "visited", states: ["follow", "back up", "turn around"] }] });
  assert.deepEqual(run.outcome.checks.map((c) => c.pass), [false, true]);
  assert.deepEqual(run.outcome.notes, ["Your rover spent the last 31 s in 'turn around' and never left it. Every state needs a way out."]);
  assert.deepEqual(states(run).map((s) => s.value), ["follow", "back up", "turn around"]);
});

test("6.1: with no guard on the turn, the rover rattles against the box three times a second", async () => {
  const checks = [{ type: "reach", goals: ["east", "west"], inOrder: true }, { type: "state-changes", max: 20 }];
  for (const [name, code] of [["no guard", P.FOLLOWER_NO_GUARD], ["or", P.FOLLOWER_OR]]) {
    const run = await one({ code, ...BOX, maxTime: 40, checks });
    assert.deepEqual(run.outcome.checks.map((c) => c.pass), [false, false], name);
    assert.equal(changes(run), 94, name);
    assert.equal(verdict(run, 1).message, "94 changes of state, about 2 a second. The limit is 20.", name);
    // The note takes the rate from the first change on: 94 changes in the 31 s after the rover met the box.
    assert.deepEqual(run.outcome.notes, ["Your rover changed state 3 times a second."], name);
    assert.equal(reachedAt(run, "west"), undefined, name);
  }
});

test("6.1: a transition on line_error() == 0 rattles too, and never gets round", async () => {
  const run = await one({ code: P.FOLLOWER_LINE_ERROR, ...BOX, maxTime: 40, checks: [{ type: "reach", goals: ["east", "west"], inOrder: true }, { type: "no-collisions" }] });
  assert.deepEqual(run.outcome.checks.map((c) => c.pass), [false, false]);
  assert.equal(changes(run), 32);
  assert.equal(run.recording.hits.length, 29);
  assert.equal(reachedAt(run, "west"), undefined);
});

/* ---- 6.2: priority and hysteresis ------------------------------------------------------------------------------ */

test("6.2: following the wall alone, the rover touches the end wall at 5.7 s", async () => {
  const run = await one({ code: P.WALL_ONLY, scene: "edge-room", maxTime: 15, checks: [{ type: "no-collisions" }, LAP] });
  assert.deepEqual(run.outcome.checks.map((c) => c.pass), [false, false]);
  near(run.recording.hits[0].t, 5.68, 0.02, "first touch");
  let pressed = 0;
  for (let i = 600; i <= 1500; i++) pressed += run.recording.at(i, BUMPER);
  assert.equal(pressed, 901, "pressed against the wall from then on");
});

test("6.2: avoid checked first goes round in 22 s, and one threshold flickers 62 to 80 times a lap", async () => {
  const checks = [{ type: "no-collisions" }, LAP, { type: "state-changes", max: 30, until: "home" }];
  const runs = await runLab({ code: P.EDGE_PRIORITY, scene: "edge-room", maxTime: 30, checks, variants: [{ label: "The lab's own" }, ...seeds(10)] });
  for (const run of runs) {
    assert.deepEqual(run.outcome.checks.map((c) => c.pass), [true, true, false], run.label);
    between(numberAfter(verdict(run, 1).message, "the last at"), 22.1, 22.3, `${run.label}: home at`);
    between(leading(verdict(run, 2).message), 62, 80, `${run.label}: changes of state`);
  }
  assert.equal(verdict(runs[0], 2).message, "80 changes of state, about 4 a second. The limit is 30.");
  assert.deepEqual(runs[0].outcome.notes, ["Your rover changed state 4 times a second."]);
  // Left to run for 40 s it goes on flickering at every corner.
  const longer = await runLab({ code: P.EDGE_PRIORITY, scene: "edge-room", maxTime: 40, checks: [{ type: "state-changes", max: 1000 }], variants: [{ label: "The lab's own" }, ...seeds(10)] });
  for (const run of longer) between(leading(verdict(run).message), 122, 136, `${run.label}: changes of state in 40 s`);
  // The range sensor's noise is not the cause: with it off the flicker is the same in every run, and a little worse.
  const quiet = await runLab({ code: P.EDGE_PRIORITY, scene: { base: "edge-room", noise: { range: 0 } }, maxTime: 40, checks: [{ type: "state-changes", max: 1000 }, { type: "state-changes", max: 30, until: "home" }], variants: [{ label: "The lab's own" }, ...seeds(3)] });
  for (const run of quiet) assert.deepEqual([leading(verdict(run).message), leading(verdict(run, 1).message)], [148, 90], `${run.label}: changes of state with the noise off, in 40 s and in the lap`);
  // The starter checks "follow" first, so "avoid" never has a turn: it drives into the end wall like the wall follower.
  const starter = await one({ code: P.EDGE_STARTER, scene: "edge-room", maxTime: 30, checks: [{ type: "no-collisions" }, LAP] });
  assert.deepEqual(starter.outcome.checks.map((c) => c.pass), [false, false]);
  near(starter.recording.hits[0].t, 5.68, 0.02, "starter: first touch");
  assert.deepEqual(starter.outcome.notes, ["Your rover never left 'follow': it was in that state from start to end."]);
});

test("6.2: switching back only above 0.45 m cuts the changes to 22", async () => {
  const checks = [{ type: "no-collisions" }, LAP, { type: "state-changes", max: 30, until: "home" }];
  const runs = await runLab({ code: P.EDGE_HYSTERESIS, scene: "edge-room", maxTime: 30, checks, variants: [{ label: "The lab's own" }, ...seeds(10)] });
  for (const run of runs) {
    assert.deepEqual(run.outcome.checks.map((c) => c.pass), [true, true, true], run.label);
    assert.equal(verdict(run, 2).message, "22 changes of state.", run.label);
    between(numberAfter(verdict(run, 1).message, "the last at"), 22.2, 22.5, `${run.label}: home at`);
  }
  // Leaving the state out of the test changes nothing here; switching the two thresholds round is far worse than one.
  const plain = await one({ code: P.EDGE_NO_STATE_TEST, scene: "edge-room", maxTime: 30, checks });
  assert.equal(verdict(plain, 2).message, "22 changes of state.");
  const wrong = await one({ code: P.EDGE_WRONG_WAY, scene: "edge-room", maxTime: 30, checks });
  assert.equal(leading(verdict(wrong, 2).message), 228);
  // Two ifs in place of if and elif still go round; turning right in "avoid" never finds the top wall.
  const twoIfs = await one({ code: P.EDGE_TWO_IFS, scene: "edge-room", maxTime: 30, checks });
  assert.deepEqual(twoIfs.outcome.checks.map((c) => c.pass), [true, true, false]);
  const right = await one({ code: P.EDGE_TURNS_RIGHT, scene: "edge-room", maxTime: 30, checks });
  assert.equal(verdict(right, 1).pass, false);
  near(reachedAt(right, "right"), 9.3, 0.1, "turning right: the first checkpoint");
  assert.equal(reachedAt(right, "top"), undefined);
});

test("6.2: how far the switch-back can go before the rover loses the wall", async () => {
  const checks = [{ type: "no-collisions" }, LAP, { type: "state-changes", max: 1000, until: "home" }];
  const counts = {};
  const round = {};
  for (const back of [0.35, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.2]) {
    const run = await one({ code: P.edgeHysteresis(back), scene: "edge-room", maxTime: 30, checks });
    round[back] = verdict(run, 0).pass && verdict(run, 1).pass;
    counts[back] = leading(verdict(run, 2).message);
  }
  assert.deepEqual(round, { 0.35: true, 0.4: true, 0.5: true, 0.6: true, 0.7: true, 0.8: true, 0.9: false, 1: false, 1.2: false });
  assert.deepEqual([counts[0.35], counts[0.4], counts[0.5], counts[0.6], counts[0.7], counts[0.8]], [30, 24, 22, 18, 17, 14]);
});

/* ---- 6.3: getting unstuck -------------------------------------------------------------------------------------- */

test("6.3: the starter wedges between two legs of the stool at 1.65 s with its wheels still turning", async () => {
  const run = await one({ code: P.WANDER_STARTER, scene: "stool-room", maxTime: 30, checks: [STUCK] });
  assert.equal(verdict(run).pass, false);
  assert.equal(verdict(run).message, "Stuck at 21.5 s: the rover's centre had not moved 5 cm since 1.5 s, when it was in 'explore'.");
  assert.deepEqual(run.outcome.notes, ["Your rover never left 'explore': it was in that state from start to end."]);
  near(run.recording.hits[0].t, 1.65, 0.02, "first touch");
  const end = run.recording.rover(29.9);
  near(end.pose.x, 0.149, 0.002, "wedged at x");
  near(end.pose.y, 0, 0.002, "wedged at y");
  // The cone looks between the legs at the far wall: 0.72 to 0.79 m with 1 cm of noise.
  for (let i = 300; i < run.recording.count; i += 50) between(run.recording.at(i, RANGE), 0.7, 0.81, `range at ${i * 0.01} s`);
  // S17: 0.4 m/s for 30 s is 12 m of wheel travel, counted although the rover went 65 cm.
  const travel = await one({ code: P.WANDER_STARTER.replace("    sleep(0.05)\n", "    sleep(0.05)\n    if clock() > 29.9:\n        print(robot.encoders())\n        break\n"), scene: "stool-room", maxTime: 31 });
  const counted = JSON.parse(travel.recording.console.find((line) => line.stream === "stdout").text.replace(/[()]/g, (c) => (c === "(" ? "[" : "]")));
  // 360 ticks a turn of a wheel 3.3 cm in radius.
  const metres = (ticks) => (ticks / 360) * 2 * Math.PI * 0.033;
  near(metres(counted[0]), 11.95, 0.03, "left wheel travel, m");
  near(metres(counted[1]), 11.95, 0.03, "right wheel travel, m");
});

test("6.3: with the bumper rule the rover backs off the stool and wanders on", async () => {
  for (const [name, code] of [["task 1", P.WANDER_BUMPER], ["task 2", P.WANDER_TIMEOUT]]) {
    const runs = await runLab({ code, scene: "stool-room", maxTime: 90, checks: [STUCK, { type: "coverage", min: 0.01 }], variants: [{ label: "The lab's own" }, ...seeds(10)] });
    assert.equal(failed(runs).length, 0, `${name}: stuck in ${failed(runs).map((run) => run.label).join(", ")}`);
    for (const run of runs) between(coveredAtEnd(run, 1), 52, 74, `${name}, ${run.label}: floor covered in 90 s, %`);
  }
});

test("6.3: in the pocket room the bumper rule alone repeats itself, and a timeout on progress frees it", async () => {
  const pocket = (code, extra = {}) => runLab({ code, scene: "pocket-room", maxTime: 90, checks: [STUCK, { type: "coverage", min: 0.01 }], variants: seeds(20), ...extra });
  const stuckAt = (run) => numberAfter(verdict(run).message, "Stuck at");

  const one_ = await pocket(P.WANDER_BUMPER);
  assert.equal(failed(one_).length, 17, "task 1: stuck in 17 seeds of 20");
  // The lesson's three cases are seeds 1 to 3: task 1 is stuck in all three.
  assert.deepEqual(one_.slice(0, 3).map(stuckAt), [22.2, 40.0, 39.5]);
  for (const run of failed(one_)) between(stuckAt(run), 22.2, 56.4, `task 1, ${run.label}: stuck at`);
  assert.ok(failed(one_).filter((run) => stuckAt(run) === 22.2).length >= 9, "most are stuck by 22.2 s");

  const two = await pocket(P.WANDER_TIMEOUT);
  assert.equal(failed(two).length, 0, "task 2 is never stuck");
  for (const run of two) between(coveredAtEnd(run, 1), 42, 71, `task 2, ${run.label}: floor covered in 90 s, %`);

  // The lab's own random numbers (no seed), which the unjudged "Pocket" case of task 1 plays.
  const own = await one({ code: P.WANDER_BUMPER, scene: "pocket-room", maxTime: 90, checks: [STUCK] });
  assert.equal(verdict(own).message, "Stuck at 22.2 s: the rover's centre had not moved 5 cm since 2.1 s, when it was in 'explore'.");

  // The wrong answers of task 2.
  const noReset = await pocket(P.WANDER_NO_RESET);
  assert.equal(failed(noReset).length, 17, "no reset of the timer: escapes once, then never again");
  for (const run of failed(noReset)) between(stuckAt(run), 32.0, 56.5, `no reset, ${run.label}: stuck at`);
  const left = await pocket(P.WANDER_ESCAPE_LEFT);
  assert.equal(failed(left).length, 2, "an escape that always turns left");
  const forever = await pocket(P.WANDER_BACK_FOREVER);
  assert.equal(failed(forever).length, 18, "a back up with no timer");
  for (const run of failed(forever).slice(0, 3)) {
    assert.match(run.outcome.notes[0], /^Your rover spent the last 8[5-8] s in 'back up' and never left it\. Every state needs a way out\.$/, run.label);
  }
});

/* ---- 6.4: finding a bug ---------------------------------------------------------------------------------------- */

test("6.4: with the progress line gone the rover escapes every 10 s on open floor; the reference does not", async () => {
  const checks = [{ type: "state-count", state: "escape", max: 1 }];
  const starter = await runLab({ code: P.BUG_STARTER, scene: "open-room", maxTime: 60, checks, variants: [{ label: "The lab's own" }, ...seeds(8)] });
  for (const run of starter) {
    assert.equal(verdict(run).message, "Changed into 'escape' 5 times: at 10.1, 20.1, 30.2, 40.2 and 50.3 s. The limit is once.", run.label);
    assert.equal(run.recording.beeps.length, 5, `${run.label}: a beep at each escape`);
  }
  const fixed = await runLab({ code: P.BUG_FIXED, scene: "open-room", maxTime: 60, checks, variants: [{ label: "The lab's own" }, ...seeds(8)] });
  assert.equal(failed(fixed).length, 0);
  assert.deepEqual(fixed.map((run) => verdict(run).message).filter((message) => message !== "Never changed into 'escape'."), ["Changed into 'escape' once, at 43.1 s."]);
  assert.equal(verdict(fixed[5]).message, "Changed into 'escape' once, at 43.1 s.", "seed 5");
  for (const code of [P.BUG_HIDDEN, P.BUG_EVERY_PASS]) {
    const run = await one({ code, scene: "open-room", maxTime: 60, checks });
    assert.equal(verdict(run).pass, true);
  }
});

/* ---- 6.5: the robot vacuum ------------------------------------------------------------------------------------- */

test("6.5: the reference vacuum covers 80% of the practice room by 291 s and never falls", async () => {
  const run = await one({ code: P.VACUUM, scene: "vacuum-practice", maxTime: 600, checks: CLEAN });
  assert.deepEqual(run.outcome.checks.map((c) => c.message), ["Covered 80% by 291 s, and 92% by the end.", "Never stuck.", "Stayed on the floor."]);
  assert.equal(run.outcome.status, "time-limit");
  assert.ok(run.recording.count >= 60001, "600 s of frames");
  assert.equal(run.recording.falls.length, 0);
  // Ten seeds: never a fall, six of the ten pass.
  const runs = await runLab({ code: P.VACUUM, scene: "vacuum-practice", maxTime: 600, checks: CLEAN, variants: seeds(10) });
  assert.equal(failed(runs, 2).length, 0, "falls");
  assert.equal(runs.filter((run) => run.outcome.checks.every((c) => c.pass)).length, 6, "passes of 10");
  assert.deepEqual(failed(runs, 0).map((run) => [run.label, verdict(run, 0).message]), [
    ["Seed 2", "Covered 77% of the floor. It needs 80%."],
    ["Seed 4", "Covered 69% of the floor. It needs 80%."],
    ["Seed 7", "Covered 79% of the floor. It needs 80%."],
  ]);
  assert.deepEqual(failed(runs, 1).map((run) => [run.label, verdict(run, 1).message]), [["Seed 10", "Stuck at 360.4 s: the rover's centre had not moved 5 cm since 340.4 s, when it was in 'explore'."]]);
  const when = runs.filter((run) => verdict(run, 0).pass).map((run) => numberAfter(verdict(run, 0).message, "by"));
  assert.deepEqual([Math.min(...when), Math.max(...when)], [237, 375], "80% covered, soonest and latest of the seeds that pass");
  // With a time to do it by, a miss says when it did get there.
  const early = await one({ code: P.VACUUM, scene: "vacuum-practice", maxTime: 600, checks: [{ type: "coverage", min: 0.8, by: 240 }, { type: "coverage", min: 0.95 }] });
  assert.deepEqual(early.outcome.checks.map((c) => c.message), ["Covered 74% of the floor by 240 s. It needs 80%. It reached 80% at 291 s.", "Covered 92% of the floor. It needs 95%."]);
});

test("6.5: without a floor check the rover falls down the stairs, and the run ends there", async () => {
  const run = await one({ code: P.VACUUM_NO_FLOOR, scene: "vacuum-practice", maxTime: 600, checks: CLEAN });
  assert.deepEqual(run.outcome.checks.map((c) => c.pass), [false, true, false]);
  assert.equal(verdict(run, 2).message, "Fell down the stairs at 78.5 s, in 'explore'.");
  assert.equal(verdict(run, 0).message, "Covered 34% of the floor. It needs 80%. The run ended when the rover fell.");
  // It ends as a run that finished, not one that ran out of time, and the record stops at the fall.
  assert.equal(run.outcome.status, "ok");
  near(run.outcome.programTime, 78.5, 0.06, "program time");
  assert.equal(run.recording.falls.length, 1);
  near(run.recording.falls[0].t, 78.5, 0.06, "the fall");
  near(run.recording.duration, run.recording.falls[0].t, 0.02, "the record ends at the fall");
  assert.ok(run.recording.console.some((line) => line.stream === "system" && /^The rover fell down the stairs at 78\.\d s, so the run ends here\.$/.test(line.text)), "the console says so");
  // The last frames are kept, so the fall can be played again: the centre is just over the edge, and before it was not.
  const stairs = run.scene.world.drops[0];
  const last = run.recording.count - 1;
  const centre = (frame) => ({ x: run.recording.at(frame, X), y: run.recording.at(frame, Y) });
  assert.ok(dropDistance(stairs, centre(last)) < 0, "the last frame is over the edge");
  assert.ok(dropDistance(stairs, centre(last - 1)) >= 0, "the frame before it is on the floor");
  near(run.recording.falls[0].x, centre(last).x, 0.005, "where it fell, x");
  // The line sensors are ahead of the centre, so they read 0 before the fall; the range sensor never saw the edge.
  const line = [0, 1, 2, 3].map((i) => run.recording.at(last, LINE + i));
  assert.ok(Math.min(...line) === 0, `line sensors at the fall: ${line}`);
  assert.ok(run.recording.at(last, RANGE) > 0.2, `range at the fall: ${run.recording.at(last, RANGE)}`);
  // Ten seeds: all ten fall.
  const runs = await runLab({ code: P.VACUUM_NO_FLOOR, scene: "vacuum-practice", maxTime: 600, checks: [{ type: "no-falls" }], variants: seeds(10) });
  assert.equal(failed(runs).length, 10);
  for (const run of runs) between(numberAfter(verdict(run).message, "at"), 11.5, 209.8, `${run.label}: fell at`);
});

test("6.5: a floor check with the old escape backs over the edge: seed 27 at 55.6 s", async () => {
  const runs = await runLab({ code: P.VACUUM_OLD_ESCAPE, scene: "vacuum-practice", maxTime: 600, checks: [{ type: "no-falls" }], variants: [{ label: "The lab's own" }, ...seeds(40)] });
  const falls = failed(runs);
  assert.equal(falls.length, 29, "falls of 41");
  const by = {};
  for (const run of falls) {
    const state = /in '([^']+)'/.exec(verdict(run).message)?.[1];
    by[state] = (by[state] ?? 0) + 1;
  }
  assert.deepEqual(by, { escape: 27, turn: 1, explore: 1 });
  assert.equal(verdict(runs[27]).message, "Fell down the stairs at 55.6 s, in 'escape'.");
  assert.equal(verdict(runs[12]).message, "Fell down the stairs at 50.5 s, in 'escape'.");
  // The plan's clip was seed 4 at 30.6 s. Here seed 4 falls much later.
  assert.equal(verdict(runs[4]).message, "Fell down the stairs at 570.4 s, in 'escape'.");
  // Seeds 1 to 10: nine fall, all in 'escape'.
  assert.equal(failed(runs.slice(1, 11)).length, 9);
  assert.equal(verdict(runs[9]).pass, true, "seed 9");
});

test("6.5: the other wrong vacuums", async () => {
  const waits = await one({ code: P.VACUUM_WAITS, scene: "vacuum-practice", maxTime: 600, checks: CLEAN });
  assert.equal(verdict(waits, 1).pass, false);
  near(numberAfter(verdict(waits, 1).message, "Stuck at"), 97.9, 0.11, "waits at the edge: stuck at");
  assert.equal(coveredAtEnd(waits, 0), 33);
  const dash = await one({ code: P.VACUUM_BLIND_DASH, scene: "vacuum-practice", maxTime: 600, checks: CLEAN });
  assert.equal(verdict(dash, 2).message, "Fell down the stairs at 146.8 s, in 'dash'.");
  const same = await one({ code: P.VACUUM_NO_RANDOM_TURN, scene: "vacuum-practice", maxTime: 600, checks: CLEAN });
  assert.equal(verdict(same, 0).pass, false);
  assert.equal(coveredAtEnd(same, 0), 48);
});

test("6.5: going home after 300 s finds the dock in 19 seeds of 20, from at once to 281 s later", async () => {
  const dock = (r) => ({ base: "vacuum-practice", goals: [{ id: "dock", x: -0.95, y: -0.65, r, label: "Dock", noun: "dock", after: 300 }] });
  const after = (run) => (verdict(run).pass ? numberAfter(verdict(run).message, "Reached at") - 300 : null);
  const runs = await runLab({ code: P.VACUUM_GO_HOME, scene: dock(0.06), maxTime: 600, checks: [{ type: "reach", goal: "dock" }, { type: "no-falls" }], variants: seeds(20) });
  assert.equal(failed(runs, 1).length, 0, "falls");
  assert.deepEqual(failed(runs).map((run) => run.label), ["Seed 19"]);
  const times = runs.map(after).filter((t) => t !== null).sort((a, b) => a - b);
  near(times[0], 0, 0.11, "soonest");
  near(times[Math.floor(times.length / 2)], 51.6, 0.11, "median");
  near(times.at(-1), 280.6, 0.11, "latest");
  // A goal with `after` does not count before that time, though the rover starts on it.
  near(after(runs[0]) + 300, 464, 0.11, "seed 1");
  assert.ok(runs[0].recording.goals.every((goal) => goal.t >= 300), "nothing is reached before 300 s");
  // A pad 15 cm in radius is found by all twenty.
  const wide = await runLab({ code: P.VACUUM_GO_HOME, scene: dock(0.15), maxTime: 600, checks: [{ type: "reach", goal: "dock" }], variants: seeds(20) });
  assert.equal(failed(wide).length, 0);
});

test("6.5: a project of ten rooms from the pool, judged like the lab's Run all", async () => {
  // The lab draws ten seeds from ROOM_SEEDS when Run all is pressed. Any ten will do: here, every fifth.
  const drawn = ROOM_SEEDS.filter((_, i) => i % 5 === 0).slice(0, 10);
  const variants = drawn.map((seed, i) => ({ label: `Room ${i + 1}`, scene: `vacuum-room-${seed}` }));
  const good = await runLab({ code: P.VACUUM, scene: "vacuum-practice", maxTime: 600, checks: CLEAN, variants });
  assert.equal(good.filter((run) => run.outcome.checks.every((c) => c.pass)).length, 10, good.map((run) => `${run.label}: ${run.outcome.checks.map((c) => c.message).join(" ")}`).join("\n"));
  assert.deepEqual(good.map((run) => run.scene.title), drawn.map((seed) => `Generated room ${seed}`));
  const bad = await runLab({ code: P.VACUUM_NO_FLOOR, scene: "vacuum-practice", maxTime: 600, checks: CLEAN, variants });
  assert.equal(failed(bad, 2).length, 10, "without a floor check it falls in every one of these rooms");
});

/* ---- the same run twice ---------------------------------------------------------------------------------------- */

test("the same code, scene and seed give the same run, Python's random numbers included", async () => {
  const props = { code: P.VACUUM, scene: "vacuum-practice", maxTime: 120, checks: [{ type: "coverage", min: 0.3 }] };
  const frames = (run) => {
    const out = [];
    for (let i = 0; i < run.recording.count; i += 37) out.push(run.recording.at(i, X), run.recording.at(i, Y), run.recording.at(i, 2), run.recording.at(i, RANGE));
    return out;
  };
  const same = (a, b, what) => {
    assert.deepEqual(frames(a), frames(b), `${what}: the rover's path`);
    assert.deepEqual(states(a), states(b), `${what}: the states`);
    assert.deepEqual(a.outcome.checks, b.outcome.checks, `${what}: the checks`);
  };
  // No seed: the lab's own stream, the same on every run.
  same(await one(props), await one(props), "no seed");
  // A seed: the same again, and different from another seed.
  const [a, b] = await runLab({ ...props, variants: [{ label: "A", seed: 7 }, { label: "B", seed: 8 }] });
  const [c] = await runLab({ ...props, variants: [{ label: "A", seed: 7 }] });
  same(a, c, "seed 7");
  assert.notDeepEqual(states(a), states(b), "seeds 7 and 8 should differ");
  // random.random() itself, with no rover in it.
  const dice = `import random\nprint([random.randint(1, 6) for _ in range(12)], round(random.uniform(0.8, 2.4), 6))\nsleep(0.1)\n`;
  const said = async (variants) => (await runLab({ code: dice, scene: "open-room", maxTime: 2, variants })).map((run) => run.recording.console.find((line) => line.stream === "stdout").text);
  const first = await said([{ label: "A", seed: 3 }, { label: "B", seed: 4 }]);
  const second = await said([{ label: "A", seed: 3 }, { label: "B", seed: 4 }]);
  assert.deepEqual(first, second);
  assert.notEqual(first[0], first[1]);
  assert.deepEqual(await said(undefined), await said(undefined));
});

test("vacuum: the reversing escape falls in 10 of the pool's 55 rooms and passes in 43, as lesson 11.1 draws them", async () => {
  const { FALLS } = await import("../content/fetch-and-deliver/many-rooms/runs.ts");
  const variants = ROOM_SEEDS.map((room) => ({ label: `Room ${room}`, scene: `vacuum-room-${room}` }));
  const runs = await runLab({ code: P.VACUUM_OLD_ESCAPE, scene: "vacuum-practice", maxTime: 600, checks: CLEAN, variants });
  const fell = runs.flatMap((run, i) => (run.outcome.status === "fell" || run.outcome.checks.some((c) => !c.pass && /edge|fell|stairs/i.test(c.message)) ? [ROOM_SEEDS[i]] : []));
  assert.deepEqual(fell.sort((x, y) => x - y), [...FALLS.keys()].sort((x, y) => x - y));
  assert.equal(runs.filter((run) => run.outcome.checks.every((c) => c.pass)).length, 43);
});

/* ---- the whole pool (slow: about a minute) --------------------------------------------------------------------- */

test("room pool: the reference vacuum passes in every room, with the lab's own random numbers and with seeds 1 to 4", { skip: POOL ? false : "run with --pool" }, async () => {
  for (const seed of [undefined, 1, 2, 3, 4]) {
    const variants = ROOM_SEEDS.map((room) => ({ label: `Room ${room}`, scene: `vacuum-room-${room}`, ...(seed === undefined ? {} : { seed }) }));
    const runs = await runLab({ code: P.VACUUM, scene: "vacuum-practice", maxTime: 600, checks: CLEAN, variants });
    const lost = runs.filter((run) => !run.outcome.checks.every((c) => c.pass));
    assert.equal(lost.length, 0, `seed ${seed ?? "none"}: ${lost.map((run) => `${run.label}: ${run.outcome.checks.filter((c) => !c.pass).map((c) => c.message).join(" ")}`).join("\n")}`);
    const at = runs.map((run) => numberAfter(verdict(run, 0).message, "by")).sort((x, y) => x - y);
    console.log(`  seed ${seed ?? "none"}: 80% covered at ${at[0]} to ${at.at(-1)} s, median ${at[Math.floor(at.length / 2)]} s`);
  }
});
