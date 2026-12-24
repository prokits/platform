/**
 * Chapter 8, "Finding a way", without a browser: the map a lesson gives its program, lines and grids on the stage,
 * boxes that turn up part-way through, the package on the shelf, loops that never end, the chapter's toolbox functions,
 * and the numbers its lessons quote. The programs are the ones the development page /dev/finding-a-way shows
 * (src/app/dev/finding-a-way/programs.ts), run by the code lab's real worker: the same Python, the same simulator and
 * the same checks as in the browser.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-finding-a-way.mjs
 *
 * The numbers here are what this simulator gives. docs/authoring/finding-a-way-labs.md quotes the same ones, and writes
 * out the same labs: the last test holds the two together.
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
const { Rover, compileWorld, raycast, standing, worldAt } = sim;
const scenes = await import("@/lib/python/scenes");
const { resolveScene, resolveWorlds, withRover } = scenes;
const { Recording } = await import("@/lib/python/recording");
const { COURSE_TOOLBOX } = await import("@/lib/python/course-toolbox");
const { resolveToolbox, toolboxImports } = await import("@/lib/python/toolbox");
const P = await import("@/app/dev/finding-a-way/programs");
const labs = await import("@/app/dev/finding-a-way/labs");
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
const { beliefOf } = await import("@/lib/python/belief");
const { lessonMap, shadeRows } = await import("@/lib/python/lesson-map");
const model = await import("@/components/robot/grid-search/model");

/** A lab of the page with one of the chapter's programs in it. */
const runLesson = (lab, code, more = {}) => runLab({ ...lab, code, ...more });
const passed = (take) => take.outcome.status === "ok" && take.outcome.checks.every((check) => check.pass);
const said = (take) => (take.outcome.notes ?? []).map((note) => note.text ?? note);
/** Where the rover ended, and how far that is from one of the room's goals, m. */
const offFrom = (take, id = "dock") => {
  const goal = take.scene.world.goals.find((one) => one.id === id);
  const { x, y } = take.recording.rover(take.recording.duration).pose;
  return Math.hypot(x - goal.x, y - goal.y);
};
const gapBy = (take, t) => beliefOf(take.recording).gaps.filter((one) => one.t <= t + 1e-6).at(-1).gap;
const worstGap = (take) => Math.max(...beliefOf(take.recording).gaps.map((one) => one.gap));
const hit = (take) => take.recording.hits[0]?.t ?? null;
/** The kind of error a program stopped with, and what the lab says about it. */
const stopped = (take) => ({ title: take.outcome.error?.title, message: take.outcome.error?.message ?? "" });
const flat = resolveScene("rover", "plan-flat");

/* ---- the map ---------------------------------------------------------------------------------------------------- */

test("task.map is the flat of <GridSearch>, cell for cell", async () => {
  const take = await run({ scene: "plan-flat", code: 'print("\\n".join(task.map))\nprint(type(task.map).__name__, len(task.map), len(task.map[0]), sum(row.count("#") for row in task.map))\nprint(task.cell, task.top_left, task.goal)' });
  const lines = printed(take);
  const widget = model.mapFromWorld(flat.world, 0.1);
  assert.deepEqual(lines.slice(0, 22), widget.rows, "the same rows");
  assert.deepEqual(lessonMap(flat).rows, widget.rows, "and the page's own");
  assert.equal(lines[22], "tuple 22 26 80");
  assert.equal(lines[23], "0.1 (-1.3, 1.1) (1.0, -0.75)");
});

test("the learner's searches check exactly the cells <GridSearch> says, but for its “hint only”", async () => {
  const widget = model.mapFromWorld(flat.world, 0.1);
  const [start, dock, spot] = [[3, 2], [22, 18], [15, 20]];
  const small = model.mapFromRows(model.SMALL_ROOM);
  const [room, whole] = await runLesson(labs.search, P.SEARCH);
  const say = (map, from, to, options) => {
    const { steps, checked } = model.search(map, from, to, options);
    return [steps, checked];
  };
  const read = (line) => line.match(/\d+/g).map(Number);
  assert.deepEqual(read(printed(room)[0]), say(small, [0, 5], [4, 3], { algorithm: "bfs" }));
  assert.deepEqual(read(printed(whole)[0]), say(widget, start, dock, { algorithm: "bfs" }));
  assert.deepEqual(read(printed((await runLesson(labs.search, P.SEARCH_NEWEST))[1])[0]), say(widget, start, dock, { algorithm: "bfs", newestFirst: true }));
  const [open, far] = await runLesson(labs.aStar, P.ASTAR);
  assert.deepEqual(read(printed(open)[0]), say(widget, start, spot, { algorithm: "bfs" }));
  assert.deepEqual(read(printed(open)[1]), say(widget, start, spot, { algorithm: "astar" }));
  assert.deepEqual(read(printed(far)[1]), say(widget, start, dock, { algorithm: "astar" }));
  // The one that differs, as the plan says: the widget never looks again at a cell it has found, the program does.
  const [, greedy] = await runLesson(labs.aStar, P.ASTAR_GREEDY);
  assert.deepEqual([read(printed(greedy)[1]), say(widget, start, dock, { algorithm: "greedy" })], [[57, 297], [61, 169]]);
  for (const [i, grown] of [1, 2, 3].entries()) {
    const line = printed((await runLesson(labs.robotSize, P.INFLATE))[i])[0];
    const { steps } = model.search(model.grow(widget, grown), start, dock, { algorithm: "astar" });
    assert.equal(line, `Growth of ${grown} cell(s): ${steps === null ? "no route" : `${steps} steps`}`);
  }
});

test("a map can be given for any room, at any cell size, and only when the scene says so", async () => {
  const count = 'print(len(task.map), len(task.map[0]), task.cell, sum(row.count("#") for row in task.map))';
  assert.deepEqual(printed(await run({ scene: { base: "plan-flat", map: { cell: 0.05 } }, code: count })), ["44 52 0.05 280"]);
  assert.deepEqual(printed(await run({ scene: { base: "plan-flat", map: { cell: 0.2 } }, code: count })), ["11 13 0.2 28"]);
  assert.match(printed(await run({ scene: { base: "dock-room", map: true }, code: count }))[0], /^\d+ \d+ 0\.1 \d+$/);
  const none = await run({ scene: "dock-room", code: "print(task.map)" });
  assert.match(stopped(none).message, /^This lesson gives no map of its room, so there is no task\.map\./);
  assert.match(stopped(await run({ scene: { base: "plan-flat", map: false }, code: "task.cell" })).message, /no task\.cell/);
  assert.match(stopped(await run({ scene: "scan-room", code: "task.goal" })).message, /no goal/);
  assert.throws(() => resolveScene("rover", { base: "plan-flat", map: { cell: 0 } }), /from 0\.02 to 1/);
  assert.throws(() => resolveScene("motor", { map: true }), /about a rover's room/);
});

test("lost-flat has the same map and hides only where the rover starts", async () => {
  const code = "print(task.goal, len(task.map))\ntask.start";
  const [a, b] = await runLab({ scene: "lost-flat", code, variants: [{ label: "A", seed: 1 }, { label: "B", seed: 2 }] });
  assert.deepEqual(printed(a), ["(1.0, -0.75) 22"]);
  assert.match(stopped(a).message, /set down at random/);
  assert.deepEqual(lessonMap(a.scene).rows, lessonMap(flat).rows);
  assert.notDeepEqual(a.scene.world.start, b.scene.world.start);
});

test("the map cannot be changed, and saying so points at a copy", async () => {
  const take = await run({ scene: "plan-flat", code: 'task.map[3] = "#"' });
  assert.match(stopped(take).message, /make a copy first with `list\(task\.map\)`/);
});

/* ---- lines and grids on the stage ------------------------------------------------------------------------------- */

test("a line and a grid are kept as they stood at each moment, and an empty list takes them away", async () => {
  const code = `
plot("route", [(0, 0), (0.5, 0)])
plot("grown", task.map)
sleep(1)
plot("route", [(0, 0), (0.5, 0), (0.5, 0.5)])
new = list(task.map)
new[0] = "#" * 26
plot("grown", new)
sleep(1)
plot("route", [])
plot("grown", [])
sleep(1)
`;
  const { recording } = await run({ scene: "plan-flat", code });
  const near2 = (t) => Math.round(t * 100) / 100;
  assert.deepEqual(recording.routes.get("route").map(({ t, points }) => [near2(t), points.length]), [[0, 2], [1, 3], [2, 0]]);
  assert.deepEqual(recording.routes.get("route")[1].points.map(({ x, y }) => [x, y]), [[0, 0], [0.5, 0], [0.5, 0.5]]);
  assert.deepEqual(recording.grids.get("grown").map(({ t, rows }) => [near2(t), rows.length]), [[0, 22], [1, 22], [2, 0]]);
  assert.equal(recording.grids.get("grown")[1].rows[0], "#".repeat(26));
  assert.equal(recording.drew, true);
  assert.equal((await run({ scene: "plan-flat", code: 'plot("speed", 1)' })).recording.drew, false);
});

test("the same line or grid drawn again on every pass is kept once", async () => {
  const code = 'for i in range(50):\n    plot("route", [(0, 0), (1, 1)])\n    plot("grown", task.map)\n    sleep(0.05)';
  const { recording } = await run({ scene: "plan-flat", code });
  assert.deepEqual([recording.routes.get("route").length, recording.grids.get("grown").length], [1, 1]);
});

test("plot tells its four drawings apart by their shape, and says so when it cannot", async () => {
  const kinds = await run({ scene: "plan-flat", code: 'plot("a", (0.1, 0.2))\nplot("b", [(0.1, 0.2, 0.3)])\nplot("c", [(0.1, 0.2)])\nplot("d", task.map)\nplot("e", ((0.1, 0.2), (0.3, 0.4), (0.5, 0.6)))' });
  assert.equal(kinds.outcome.status, "ok");
  assert.deepEqual([[...kinds.recording.dots.keys()], [...kinds.recording.clouds.keys()], [...kinds.recording.routes.keys()], [...kinds.recording.grids.keys()]], [["a"], ["b"], ["c", "e"], ["d"]]);
  const why = async (code, scene = "plan-flat") => stopped(await run({ scene, code })).message;
  const shapes = /plot draws a dot from \(x, y\), a cloud from a list of \(x, y, theta\), a line from a list of \(x, y\) and a grid from a list of strings\./;
  for (const odd of ["[(1, 2), (1, 2, 3)]", '[(1, 2), "#"]', "{1, 2}", "()", "[1, 2, 3]", "range(3)"]) assert.match(await why(`plot("x", ${odd})`), shapes, odd);
  assert.match(await why('plot("g", ["..", ".#"])'), /^This grid is not the size of the map: 22 rows of 26\. Yours has 2 rows\./);
  assert.match(await why('new = list(task.map)\nnew[4] = "..."\nplot("g", new)'), /22 rows of 26\. Row 4 of yours has 3\./);
  assert.match(await why('plot("g", ["..", ".#"])', "dock-room"), /this lesson gives no map/);
  assert.match(await why('plot("x", (0, 0))\nplot("x", [(0, 0), (1, 1)])'), /was given a dot earlier and a line now/);
  assert.match(await why('plot("x", 1)\nplot("x", task.map)'), /was given a number earlier and a grid now/);
});

test("a program's grid is shaded in two greys: the map's own blocked cells, and what the program added", async () => {
  const take = await run({ scene: "plan-flat", lesson: "8.5", code: 'from toolbox import inflate\nplot("grown", inflate(task.map, 1))' });
  const shades = shadeRows(lessonMap(take.scene), take.recording.grids.get("grown")[0].rows).join("");
  assert.deepEqual([[...shades].filter((mark) => mark === "#").length, [...shades].filter((mark) => mark === "+").length], [80, 182]);
});

/* ---- a box that turns up ---------------------------------------------------------------------------------------- */

const boxAt = (at, x, y) => ({ base: "plan-flat", appear: { at, x, y, w: 0.2, h: 0.2 } });

test("a box that appears is solid from its time on: the range sensor and the bumper meet it, the map does not", async () => {
  // Straight ahead of the rover, 0.3 m from its middle.
  const { x, y, theta } = flat.world.start;
  const ahead = [x + 0.4 * Math.cos(theta), y + 0.4 * Math.sin(theta)];
  const code = 'before = robot.range()\nsleep(1.99)\nprint(before == robot.range())\nsleep(0.02)\nprint(round(before - robot.range(), 1) > 0)\nprint(sum(row.count("#") for row in task.map))\nrobot.drive(0.2, 0)\nwhile not robot.bumper(): sleep(0.01)\nprint(round(clock(), 1))';
  const take = await run({ scene: { ...boxAt(2, ...ahead), noise: { range: 0 } }, code, maxTime: 10 });
  const lines = printed(take);
  assert.deepEqual(lines.slice(0, 3), ["True", "True", "80"]);
  near(Number(lines[3]), 3.1, 0.3, "touched");
  assert.deepEqual(take.recording.appeared.map(({ t, w, h }) => [Math.round(t * 100) / 100, w, h]), [[2, 0.2, 0.2]]);
});

test("appear in a variant, as a list, and taken away again", async () => {
  const box = { at: 1, x: 0, y: 0.25, w: 0.2, h: 0.2 };
  const takes = await runLab({ scene: { base: "plan-flat", appear: box }, code: "sleep(2)", variants: [{ label: "One" }, { label: "Two", scene: { appear: [box, { ...box, at: 1.5, x: -0.5 }] } }, { label: "None", scene: { appear: [] } }] });
  assert.deepEqual(takes.map((take) => take.recording.appeared.length), [1, 2, 0]);
  assert.throws(() => resolveScene("rover", { base: "plan-flat", appear: { at: 1, x: 1.3, y: 0, w: 0.2, h: 0.2 } }), /does not fit inside the room/);
  assert.throws(() => resolveScene("rover", { base: "plan-flat", appear: { x: 0, y: 0, w: 0.2, h: 0.2 } }), /needs a time in seconds/);
});

test("a box that comes down on the rover moves it aside, and nothing freezes", () => {
  const scene = resolveScene("rover", { base: "plan-flat", appear: { at: 0.5, x: flat.world.start.x, y: flat.world.start.y, w: 0.2, h: 0.2 } });
  const rover = new Rover(scene.world);
  for (let i = 0; i < 100; i++) rover.step(0.01);
  const away = Math.hypot(rover.pose.x - flat.world.start.x, rover.pose.y - flat.world.start.y);
  assert.ok(away > 0.15 && away < 0.4, `it stands ${away} m away`);
  assert.equal(standing(scene.world).obstacles.length, flat.world.obstacles.length, "and no map shows the box");
  const [before, after] = [0.4, 0.6].map((t) => raycast(compileWorld(worldAt(scene.world, t)), { x: flat.world.start.x, y: flat.world.start.y + 0.2 }, -Math.PI / 2, 2));
  assert.ok(before > after, "a ray meets it only once it is there");
});

/* ---- the package on the shelf ------------------------------------------------------------------------------------ */

test("shelf: true puts a 4 cm package on the bookshelf and a second goal beside it", async () => {
  const scene = resolveScene("rover", { base: "plan-flat", shelf: true });
  assert.deepEqual(scene.items.map(({ size }) => size), [0.04]);
  assert.deepEqual(scene.world.goals.map(({ id, x, y, r }) => [id, x, y, r]), [["dock", 1.0, -0.75, 0.08], ["shelf", 0.85, -0.3, 0.08]]);
  assert.equal(resolveScene("rover", { shelf: false }, scene).items, undefined);
  assert.deepEqual(printed(await run({ scene: { base: "plan-flat", shelf: true }, code: "print(task.goal)" })), ["(1.0, -0.75)"], "task.goal stays the dock");
  assert.throws(() => resolveScene("rover", { base: "dock-room", shelf: true }), /has no bookshelf/);
});

/* ---- mistakes a beginner makes with grids and searches ------------------------------------------------------------ */

test("a search that never ends is stopped, and the message names the loop and what it waits for", async () => {
  const [room, whole] = await runLesson(labs.search, P.SEARCH_NEVER_EMPTY);
  assert.equal(stopped(room).title, "Stopped on line 30");
  assert.match(stopped(room).message, /^Your program was still running after 4 s, going round the loop on line 30\. It repeats while there is something in `frontier`, which holds 3 things by now\. Does the loop take something out of it each time round\?$/);
  assert.match(stopped(whole).message, /still running after 1 s/, "a case after one that got stuck is given less time");
  assert.ok(whole.ms < 3000, `${Math.round(whole.ms)} ms`);
  const [walk] = await runLesson(labs.search, P.SEARCH_STANDS_STILL);
  assert.equal(stopped(walk).title, "Stopped on line 45");
  assert.match(stopped(walk).message, /It repeats while `cell is not None`\. Does `cell` change each time round the loop\?$/);
  const [, wide] = await runLesson(labs.search, P.SEARCH_NO_MEMORY);
  assert.match(stopped(wide).message, /`frontier`, which holds [\d,]+ things by now\. Does the loop put the same things in again and again\?$/);
  // After all three the worker still runs a program.
  assert.equal((await run({ scene: "plan-flat", code: "print(1)" })).outcome.status, "ok");
});

test("a program that takes 3 s of thinking between two sleeps is left alone", async () => {
  const take = await run({ scene: "plan-flat", code: "import time\nend = time.perf_counter() + 2.5\nwhile time.perf_counter() < end:\n    pass\nprint('done')" });
  assert.deepEqual(printed(take), ["done"]);
});

test("what the lab says about a row and a column the wrong way round, a list as a key, and no route", async () => {
  const swapped = stopped(await run({ ...labs.gridMaps, code: P.MAPS_SWAPPED }));
  assert.match(swapped.message, /^`MAP\[row\]\[col\]`: the row comes first, because `MAP` is a list of rows\. There is no row 22 in `MAP`: its rows run from 0 to 21\.$/);
  assert.match(stopped((await runLesson(labs.robotSize, P.INFLATE_NO_EDGE))[0]).message, /^There is no column 26 in `grid`: its columns run from 0 to 25\. Check that a cell is on the grid before you look it up\.$/);
  assert.match(stopped((await runLesson(labs.search, P.SEARCH_LIST_KEY))[0]).message, /^`path` is a list, and a dictionary cannot be asked for a list\. Look up one thing from it, such as a cell `\(col, row\)`\.$/);
  const why = async (code) => stopped(await run({ scene: "plan-flat", lesson: "8.5", code })).message;
  assert.match(await why("path = None\nprint(len(path))"), /uses None as if it held something/);
  assert.match(await why("cell = (3, 2)\nprint(task.map[cell])"), /`grid\[row\]\[col\]`: the row first/);
  assert.match(await why("import random\nrandom.choices([1, 2], weights=[0, 0])"), /^Every weight is 0, so there is nothing to choose from/);
});

/* ---- the toolbox ------------------------------------------------------------------------------------------------- */

/** What each of the chapter's labs puts in the toolbox, saved by running its reference as a learner would. */
async function savedByLearner() {
  const saved = {};
  for (const [lab, code] of [[labs.gridMaps, P.MAPS], [labs.search, P.SEARCH], [labs.aStar, P.ASTAR], [labs.robotSize, P.INFLATE], [labs.replan, P.REPLAN]]) {
    const [take] = await runLesson(lab, code);
    for (const [name, source] of Object.entries(take.outcome.saved)) (saved[name] ??= {})[lab.lesson] = { source, lab: lab.id };
  }
  return saved;
}

test("each lab saves the functions the next ones import, and the course's versions are the references' own", async () => {
  const saved = await savedByLearner();
  assert.deepEqual(Object.fromEntries(Object.entries(saved).map(([name, by]) => [name, Object.keys(by)])), { to_cell: ["8.1"], to_xy: ["8.1"], bfs: ["8.2"], neighbours: ["8.2"], is_free: ["8.2"], draw: ["8.2"], astar: ["8.3"], inflate: ["8.4"], go_to: ["8.5"] });
  for (const [name, by] of Object.entries(saved)) {
    const [lesson] = Object.keys(by);
    const course = COURSE_TOOLBOX.find((one) => one.name === name && one.lesson === lesson);
    assert.equal(course.source.trim(), by[lesson].source.trim(), `the course's ${name}`);
  }
});

test("a chain of the learner's own functions drives the same run as the course's", async () => {
  const saved = await savedByLearner();
  const code = "from toolbox import go_to\npose = go_to(task.goal, task.start)\nprint(round(pose[0], 2), round(pose[1], 2))";
  const { entries } = resolveToolbox(toolboxImports(code), "11.4", saved, COURSE_TOOLBOX);
  assert.deepEqual(entries.filter((entry) => entry.own).map((entry) => entry.name).sort(), ["astar", "draw", "go_to", "inflate", "is_free", "neighbours", "to_cell", "to_xy"], "the program asks for one function and gets the ones it stands on");
  const at = async (lesson) => {
    const take = await run({ scene: boxAt(3, -0.25, 0.25), noise: "realistic-1", code, lesson, maxTime: 30 });
    assert.ok(offFrom(take) < 0.05 && hit(take) === null, `${offFrom(take)} m off`);
    return take.recording.duration;
  };
  near(await at("11.4"), 17.8, 0.3, "the course's go_to, in a later chapter");
});

test("go_to can be called again from the pose it gave back: the shelf, the dock and home", async () => {
  const code = "from toolbox import go_to\npose = task.start\nfor place in [(0.85, -0.30), task.goal, task.start[:2]]:\n    pose = go_to(place, pose)\n    print(round(clock(), 1))";
  for (const take of await runLab({ scene: { base: "plan-flat", shelf: true }, lesson: "11.4", code, variants: labs.REAL_ROVERS, maxTime: 60 })) {
    assert.equal(take.outcome.status, "ok", take.outcome.error?.message);
    [14.3, 16.9, 33.5].forEach((t, i) => near(Number(printed(take)[i]), t, 0.4, `${take.label}, errand ${i + 1}`));
    const { pose } = take.recording.rover(take.recording.duration);
    near(Math.hypot(pose.x + 0.95, pose.y - 0.85), 0, 0.04, "back at the start");
    assert.equal(hit(take), null);
  }
});

test("a toolbox function that reads the map says so in a lab without one", async () => {
  const take = await run({ scene: "dock-room", lesson: "8.5", code: "from toolbox import to_cell\nprint(to_cell(0, 0))" });
  assert.match(stopped(take).message, /no map/);
});

/* ---- 8.1 to 8.4: the numbers ------------------------------------------------------------------------------------- */

test("every lab passes with its solution, says nothing about it, and does not pass as it starts", async () => {
  for (const lab of labs.LABS.filter((one) => one.solution)) {
    const takes = await runLesson(lab, lab.solution);
    for (const take of takes) {
      assert.ok(passed(take), `${lab.id}, ${take.label}: ${take.outcome.error?.message ?? take.outcome.checks.filter((check) => !check.pass).map((check) => check.message)}`);
      assert.deepEqual(said(take), [], `${lab.id} says nothing about its solution`);
    }
    assert.ok((await runLesson(lab, lab.starter)).some((take) => !passed(take)), `${lab.id} needs the learner`);
  }
});

test("8.1: what each wrong conversion prints, and the note beside it", async () => {
  const first = async (code) => {
    const [take] = await runLesson(labs.gridMaps, code);
    assert.equal(passed(take), false);
    return [printed(take)[0], ...said(take)];
  };
  assert.equal(printed((await runLesson(labs.gridMaps, P.MAPS))[0])[0], "Rover in (3, 2) and dock in (22, 18)");
  const upside = await first(P.MAPS_UPSIDE_DOWN);
  assert.equal(upside[0], "Rover in (3, -2) and dock in (22, -18)");
  assert.match(upside[1], /^Your rover is in row -2\. Rows count down from the top/);
  const left = await first(P.MAPS_NO_LEFT);
  assert.equal(left[0], "Rover in (-9, 2) and dock in (10, 18)");
  assert.match(left[1], /in column -9/);
  const rounded = await first(P.MAPS_ROUNDED);
  assert.equal(rounded[0], "Rover in (4, 3) and dock in (23, 18)");
  assert.match(rounded[1], /drop the fraction instead of rounding/);
});

test("8.2: the search, its mistakes, and the puzzle of its loop", async () => {
  const lines = async (code) => (await runLesson(labs.search, code)).map((take) => [printed(take)[0], ...said(take).map((text) => text.slice(0, 40))]);
  assert.deepEqual(await lines(P.SEARCH), [["Route of 6 steps; checked 20 cells"], ["Route of 35 steps; checked 469 cells"]]);
  assert.deepEqual(await lines(P.SEARCH_NEWEST), [["Route of 6 steps; checked 46 cells"], ["Route of 209 steps; checked 298 cells"]]);
  const short = "Your route has 6 cells; it should have 7";
  assert.deepEqual(await lines(P.SEARCH_NO_START), [["Route of 5 steps; checked 20 cells", short], ["Route of 34 steps; checked 469 cells", short]]);
  const [backwards] = await runLesson(labs.search, P.SEARCH_BACKWARDS);
  assert.match(said(backwards)[0], /runs from the goal back to the start/);
  assert.equal(backwards.outcome.checks[1].message, "Yours runs from (4, 3) to (0, 5). S is (0, 5) and G is (4, 3).");

  const puzzle = async (order) => {
    const { before, lines: right, after } = labs.searchOrder;
    const code = [before, ...(order ? order(right) : right), after].join("\n");
    return run({ ...labs.searchOrder, code, lesson: "8.2" });
  };
  const right = await puzzle();
  assert.ok(passed(right));
  assert.equal(right.recording.dots.get("found").length, 474, "a dot on every cell found: the 469 checked and 5 still waiting");
  // Finding a cell before the rest is looked at: `cell` is not there yet.
  assert.equal(passed(await puzzle(([a, b, ...rest]) => [b, a, ...rest])), true, "counting before or after the cell is taken is the same search");
  const broken = await puzzle(([a, b, c, ...rest]) => [b, c, a, ...rest]);
  assert.equal(broken.outcome.status, "error");
  assert.equal(passed(await puzzle((tiles) => [...tiles].reverse())), false);
});

test("8.3: how many cells each guess checks", async () => {
  const table = async (code) => (await runLesson(labs.aStar, code)).map((take) => printed(take)[1]);
  assert.deepEqual(await table(P.ASTAR), ["A* 30 steps, 31 cells checked", "A* 35 steps, 206 cells checked"]);
  assert.deepEqual(await table(P.ASTAR_STRAIGHT), ["A* 30 steps, 256 cells checked", "A* 35 steps, 323 cells checked"]);
  assert.deepEqual(await table(P.ASTAR_GREEDY), ["A* 30 steps, 31 cells checked", "A* 57 steps, 297 cells checked"]);
  assert.deepEqual(await table(P.ASTAR_STEPS), ["A* 30 steps, 430 cells checked", "A* 35 steps, 466 cells checked"]);
  assert.deepEqual(await table(P.ASTAR_NO_ABS), ["A* 30 steps, 44 cells checked", "A* 35 steps, 263 cells checked"]);
  assert.deepEqual(await table(P.ASTAR_DOUBLE), ["A* 30 steps, 31 cells checked", "A* 43 steps, 410 cells checked"]);
});

test("8.3 and 8.4: one note names each mistake", async () => {
  const only = async (lab, code, words) => {
    const notes = new Set((await runLesson(lab, code)).flatMap(said));
    assert.equal(notes.size, 1, `${lab.id}: ${[...notes].join(" / ") || "nothing said"}`);
    assert.match([...notes][0], words);
  };
  await only(labs.aStar, P.ASTAR_STRAIGHT, /on the open floor you checked 256 cells/);
  await only(labs.aStar, P.ASTAR_GREEDY, /Your route to the dock is 57 steps; breadth-first search found 35/);
  await only(labs.aStar, P.ASTAR_STEPS, /spreads in rings/);
  await only(labs.aStar, P.ASTAR_NO_ABS, /use `abs\(\)`/);
  await only(labs.aStar, P.ASTAR_DOUBLE, /your guess is 70, and the shortest route is 35/);
  await only(labs.robotSize, P.INFLATE_ALL_BLOCKED, /Every cell came out blocked/);
  await only(labs.robotSize, P.INFLATE_ONE_SIDED, /grew on one side only/);
  await only(labs.robotSize, P.INFLATE_NO_EDGE, /Off the map counts as blocked/);
});

test("8.4: growth of 1, 2 and 3 cells, and walls grown on one side", async () => {
  const table = async (code) => (await runLesson(labs.robotSize, code)).map((take) => printed(take)[0].replace(/^.*: /, ""));
  assert.deepEqual(await table(P.INFLATE), ["43 steps", "47 steps", "no route"]);
  assert.deepEqual(await table(P.INFLATE_ONE_SIDED), ["35 steps", "45 steps", "no route"]);
  assert.deepEqual(await table(P.INFLATE_ALL_BLOCKED), ["no route", "no route", "no route"]);
});

test("the searches take milliseconds: a lab of 8.1 to 8.4 is finished before a second is up", async () => {
  await runLesson(labs.aStar, P.ASTAR);
  for (const lab of [labs.gridMaps, labs.search, labs.aStar, labs.robotSize]) for (const take of await runLesson(lab, lab.solution)) {
    assert.equal(take.recording.duration, 0, "no simulated time passes");
    assert.ok(take.ms < 1000, `${lab.id}, ${take.label}: ${Math.round(take.ms)} ms`);
  }
});

/* ---- 8.4 and 8.5: driving ---------------------------------------------------------------------------------------- */

test("8.4: a route planned for a point runs into the table's leg; planned on the grown map it docks", async () => {
  const [point] = await runLesson(labs.planForAPoint, P.DRIVE_PLAIN);
  near(hit(point), 1.89, 0.1, "touched at");
  near(offFrom(point), 1.38, 0.1, "ends");
  for (const take of await runLesson(labs.planForABody, P.DRIVE_GROWN)) assert.ok(passed(take) && offFrom(take) < 0.05, `${take.label}: ${offFrom(take)} m off`);
});

test("8.5: how far ahead to aim", async () => {
  const [near5, near15, far40] = await runLesson(labs.howFarAhead, P.LOOKAHEADS);
  near(near5.recording.duration, 18.2, 0.4, "0.05 m");
  near(near15.recording.duration, 16.5, 0.3, "0.15 m");
  assert.ok(passed(near5) && passed(near15) && !passed(far40));
  near(hit(far40), 2.23, 0.2, "0.40 m cuts the corner at");
  near(offFrom(far40), 1.38, 0.1, "and ends");
});

test("8.5 task 1: three rovers dock, and each mistake shows as itself", async () => {
  for (const take of await runLesson(labs.followThePlan, P.FOLLOW)) {
    near(take.recording.duration, 16.5, 0.3, take.label);
    assert.ok(offFrom(take) < 0.05 && worstGap(take) < 0.025, `${take.label}: ${offFrom(take)} m off, estimate ${worstGap(take)} m out`);
  }
  for (const take of await runLesson(labs.followThePlan, P.FOLLOW_BACKWARDS)) {
    assert.equal(take.outcome.status, "time-limit");
    near(offFrom(take), 2.5, 0.1, "still where it started");
    assert.match(said(take)[0], /circled its start/);
  }
  const wheels = await runLesson(labs.followThePlan, P.FOLLOW_WHEELS);
  [0.2, 0.09, 0.3].forEach((off, i) => near(offFrom(wheels[i]), off, 0.05, `${wheels[i].label} with the wheels' heading`));
  assert.ok(wheels.every((take) => /take the heading from the gyro/.test(said(take)[0])));
  for (const take of await runLesson(labs.followThePlan, P.FOLLOW_GENTLE)) {
    near(hit(take), 7.8, 0.4, "a gain of 1 swings wide at");
    assert.ok(!passed(take));
  }
  for (const take of await runLesson(labs.followThePlan, P.FOLLOW_PLAIN)) {
    near(hit(take), 1.9, 0.1, "the map as it is");
    assert.match(said(take)[0], /Plan on the grown map/);
  }
});

test("8.5: a box on the route stops the program that does not look, and the one that plans again goes round it", async () => {
  const [blind] = await runLesson(labs.boxOnTheRoute, P.FOLLOW);
  near(hit(blind), 4.22, 0.1, "touches the box at");
  near(offFrom(blind), 0.73, 0.15, "ends");
  const takes = await runLesson(labs.replan, P.REPLAN);
  [[17.8, 3.4], [18.15, 4.4], [16.5, null]].forEach(([docks, sees], i) => {
    const take = takes[i];
    near(take.recording.duration, docks, 0.3, `${take.label} docks`);
    assert.ok(offFrom(take) < 0.05 && hit(take) === null);
    const again = take.recording.routes.get("route")[1]?.t ?? null;
    if (sees === null) assert.equal(again, null, "nothing new, so one plan");
    else near(again, sees, 0.15, `${take.label} is seen and planned round at`);
  });
  assert.match(printed(takes[0])[0], /^Something new at -0\.3\d 0\.2\d$/);
});

test("8.5: what each way of getting the second plan wrong does", async () => {
  const of = async (code) => runLesson(labs.replan, code);
  const [not1, not2, not3] = await of(P.REPLAN_NOT);
  near(hit(not1), 4.22, 0.1, "Box 1, looking for the wrong thing");
  near(hit(not2), 5.22, 0.1, "Box 2");
  assert.ok(passed(not3) && !passed(not1) && !passed(not2));
  assert.match(said(not1)[0], /plan again when `is_free` is true/);
  const [forgets] = await of(P.REPLAN_FORGETS);
  assert.match(stopped(forgets).title, /^Stopped on line \d+$/);
  assert.match(said(forgets)[0], /Grow the map you marked/);
  const [known] = await of(P.REPLAN_KNOWN);
  assert.match(stopped(known).message, /does not know the name 'known'/);
  assert.match(said(known)[0], /check against that/);
  // Two that dock all the same here. The plan expects the first to plan round things that are on the map: a note says so.
  for (const [code, words] of [[P.REPLAN_PLAIN, /Check against the grown map/], [P.REPLAN_ONE_MARK, /Mark `known`/]]) {
    const takes = await of(code);
    assert.ok(takes.every(passed), "docks");
    assert.match(said(takes[0])[0], words);
  }
});

test("8.5 task 3: the shelf, facing it, and what the lab says to a program that still goes to the dock", async () => {
  for (const variant of labs.REAL_ROVERS) {
    const [take] = await runLesson(labs.toTheShelf, P.SHELF, { variants: [variant] });
    assert.ok(passed(take));
    near(take.recording.duration, 14.35, 0.3, `${variant.label} parks`);
    near((take.recording.rover(take.recording.duration).pose.theta * 180) / Math.PI, -90, 5, "facing down the aisle, the shelf on its right");
    near(gapBy(take, 99), 0, 0.03, "and it knows where it is");
  }
  const [dock] = await runLesson(labs.toTheShelf, P.REPLAN);
  near(offFrom(dock, "shelf"), 0.47, 0.05, "at the dock instead");
  assert.match(said(dock)[0], /`GOAL` is still the dock/);
});

/* ---- 8.6: the clips ---------------------------------------------------------------------------------------------- */

const { clipWorld, clipToolbox, replayName } = await import("@/lib/python/replay");
const clipRun = async (clip) => (await runLab({ worlds: [clipWorld(clip.replay)], code: clip.replay.code, maxTime: clip.replay.duration }))[0];

test("8.6: each clip shows what its answer says, and its cause is where the marker stands", async () => {
  assert.equal(labs.CLIPS.length, 8);
  const takes = [];
  for (const clip of labs.CLIPS) takes.push(await clipRun(clip));
  const [park, home, leg, corner, line, lost, loop, box] = takes;
  const at = Object.fromEntries(labs.CLIPS.map((clip) => [clip.id.replace("checkpoint8-", ""), clip.cause.t]));
  // 1: parked and buzzing.
  const speeds = [];
  for (let t = 2; t < 6; t += 0.01) speeds.push(park.recording.rover(t).left);
  const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  near(Math.sqrt(speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / speeds.length), 0.15, 0.04, "the wheel speed shakes by");
  // 2: home by its own count, and nowhere near.
  near(gapBy(home, at["dead-reckoning"]), 0.57, 0.05, "out at 30 s");
  near(offFrom(home), 0.69, 0.06, "from the dock at the end");
  // 3, 4: the touch.
  near(hit(leg), at["robot-size"], 0.05, "the table's leg");
  near(hit(corner), at.priorities, 0.05, "the corner");
  // 5: the signal is at its limit, and then the tape is lost.
  const signal = (t) => line.recording.rover(t).line.at(-1) - line.recording.rover(t).line[0];
  near(signal(at["follow-the-line"]), 1, 0.05, "the steering signal");
  near(signal(1.6), 0, 0.05, "no tape under it");
  // 6: on the rover until the pickup, and never again.
  assert.ok(gapBy(lost, 29.9) < 0.03);
  assert.ok(beliefOf(lost.recording).gaps.filter((one) => one.t > 30.3).every((one) => one.gap > 0.6), "never found again");
  // 7: the same corner, about every 3.6 s.
  const touches = loop.recording.hits.map((one) => one.t).filter((t, i, all) => i === 0 || t - all[i - 1] > 0.5);
  assert.equal(touches.length, 6);
  touches.slice(1).forEach((t, i) => near(t - touches[i], 3.6, 0.4, "from one touch to the next"));
  // 8: seen from 3 s on, touched at 4.2 s.
  near(hit(box), 4.22, 0.1, "the box");
  assert.ok(box.recording.rover(at["follow-the-plan"]).range < 0.05);
});

test("a clip's toolbox is the course's, whatever the learner has saved", () => {
  const { replay } = labs.clipFollowThePlan;
  const tools = clipToolbox(replay);
  assert.ok(tools.length >= 7 && tools.every((entry) => !entry.own));
  assert.equal(clipToolbox({ ...replay, code: "robot.stop()" }), undefined);
});

test("a clip can carry the lesson's driver", () => {
  const scene = clipWorld(labs.clipParticles.replay).scene;
  assert.equal(scene.autopilot?.type ?? scene.world.autopilot?.type, "wander");
});

/* ---- the small things -------------------------------------------------------------------------------------------- */

test("a run that failed only on a check no case may fail says which and how often", async () => {
  const { brokenLine, casesPassed, casesMissed, stateColours } = await import("@/components/codelab/verdict");
  const one = (type, label) => ({ world: "Room 1", type, check: { label, pass: false, message: "" } });
  assert.equal(brokenLine([one("no-falls", ""), one("never-stuck", ""), one("never-stuck", "")], "Room"), "1 room ended in a fall. 2 rooms got stuck.");
  assert.equal(brokenLine([one("estimate", "Never lost")], undefined), "1 case did not pass “Never lost”.");
  assert.equal(brokenLine(undefined, "Room"), "");
  assert.deepEqual([casesPassed(1, 1), casesPassed(2, 2), casesPassed(3, 3, "Track"), casesPassed(7, 10, "Room"), casesMissed(1, 3, "Track")], ["Passed", "Passed in both cases", "Passed on all 3 tracks", "Passed on 7 of 10 rooms", "1 of 3 tracks passed."]);
  assert.deepEqual(stateColours({ avoid: "orange", other: "beige" }), { avoid: "orange" });
  assert.equal(stateColours({ other: "beige" }), undefined);
});

test("a replay link keeps the name its lab gave the room", () => {
  assert.equal(replayName({ rooms: [18], variant: { label: "Room 3" } }), "Room 3");
  assert.equal(replayName({ variant: { label: "Box 1" } }), undefined);
});

test("the estimate stays off the Plot tab and other series stay on it", async () => {
  const { recording } = await run({ scene: "plan-flat", code: 'plot("est_x", 0)\nplot("est_y", 0)\nplot("est_theta", 0)\nplot("error", 1)\nplot("state", "go")' });
  assert.deepEqual(recording.chartedNames, ["error"]);
});

test("the program that passed a lab is kept apart from the one in its editor", async () => {
  const store = new Map();
  globalThis.window = { localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: (key) => store.delete(key) } };
  const { keepPassing, readPassing, watchSaved, PASSED_PREFIX } = await import("@/components/codelab/saved");
  assert.equal(readPassing("follow-the-plan"), null);
  let told = 0;
  const stop = watchSaved(PASSED_PREFIX + "follow-the-plan", () => (told += 1));
  keepPassing("follow-the-plan", "print(1)");
  keepPassing("follow-the-plan", "print(1)");
  assert.deepEqual([readPassing("follow-the-plan"), told, [...store.keys()]], ["print(1)", 1, ["setpoint:passed:follow-the-plan"]]);
  stop();
  delete globalThis.window;
});

/* ---- the lessons' page -------------------------------------------------------------------------------------------- */

test("the docs' labs are the page's labs", async () => {
  // docs/authoring/finding-a-way-labs.md, read as the lesson pages read MDX: a lesson pasted from it has to be the lab that was measured.
  const { evaluate } = await import("@mdx-js/mdx");
  const { readFileSync } = await import("node:fs");
  const page = readFileSync(new URL("../docs/authoring/finding-a-way-labs.md", import.meta.url), "utf8");
  const found = { CodeLab: [], OrderAndRun: [], ClipQuiz: [], PredictPanel: [] };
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
  assert.ok([...found.CodeLab, ...found.OrderAndRun].every((lab) => lab.children), "each says what to do");
  assert.deepEqual(found.OrderAndRun.map(plain), [plain(labs.searchOrder)]);
  assert.deepEqual(found.ClipQuiz.map((clip) => clip.id), labs.CLIPS.map((clip) => clip.id));
  found.ClipQuiz.forEach((clip, i) => assert.deepEqual(plain(clip), plain(labs.CLIPS[i]), clip.id));
  assert.equal(found.PredictPanel.length, 3);
});
