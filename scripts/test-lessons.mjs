/**
 * Every code lab, ordering puzzle and clip that stands in a lesson, run without a browser. The labs are read out of the
 * lesson files themselves, so this holds what a learner gets, not a copy of it: a lab's solution passes each of its cases
 * and its project, a puzzle's lines pass in the order the lesson gives them, and a clip runs to its end.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-lessons.mjs [part of a lesson's route]
 *
 * Chapter 9's labs are also run as docs/authoring/arm-labs.md writes them out, and 11.1's and 11.2's as
 * docs/authoring/delivery-labs.md does, so that what a lesson is pasted from works before the lesson is there ("arm-labs"
 * or "delivery-labs" as the part of a route runs only those).
 *
 * A reward lab's solution is searched with, and has to pass when the lab has a `pass`. One with no solution is searched
 * with as it stands.
 *
 * A lab with no solution, such as a read-only one that shows a failure, only has to run: what it does is up to the lesson.
 * Not looked at: labs inside a lesson's own components (3.6's shape labs), and batches, which run the
 * programs of the labs above them.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPyodide } from "pyodide";
import * as jsxRuntime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const only = process.argv[2] ?? "";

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

const courses = [(await import("../content/course.ts")).course, (await import("../content/linux-course.ts")).course];
const { resolveScene, resolveWorlds, withAutopilot, withRover, RACE_SEEDS, ROOM_SEEDS } = await import("@/lib/python/scenes");
const { clipWorld } = await import("@/lib/python/replay");
const { BUILDING_SEEDS } = await import("@/lib/python/building-pool");
const { COURSE_TOOLBOX } = await import("@/lib/python/course-toolbox");
const { resolveToolbox, toolboxImports } = await import("@/lib/python/toolbox");
const { SEARCH } = await import("@/lib/sim/reward-search");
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

/** Run a program in some worlds: one `{ label, outcome }` for each. */
async function runIn(worlds, { code, checks = [], maxTime = 60, lesson, saves, notes, search }) {
  const { entries } = resolveToolbox(toolboxImports(code), lesson, {}, COURSE_TOOLBOX);
  const runId = nextRun++;
  const out = worlds.map((world) => ({ label: world.label, outcome: null }));
  await new Promise((resolve) => {
    const on = (message) => {
      if (message.runId !== runId) return;
      if (message.type === "finished") out[message.world].outcome = message.outcome;
      else if (message.type === "done") {
        listeners.delete(on);
        resolve();
      }
    };
    listeners.add(on);
    self.onmessage({ data: { type: "run", runId, code, scene: worlds[0].scene, worlds, checks, maxTime, target: "sim", toolbox: entries, notes, saves, search } });
  });
  return out;
}

/* ---- the lessons ---------------------------------------------------------------------------------------------- */

const requireMdx = createRequire(createRequire(import.meta.url).resolve("@mdx-js/loader"));
const { evaluate } = await import(pathToFileURL(requireMdx.resolve("@mdx-js/mdx")).href);

/** Lesson files only import components, and here a component is its name: leave the import lines out. */
const withoutImports = () => (tree) => {
  tree.children = tree.children.filter((node) => node.type !== "mdxjsEsm");
};

/** Every element of a lesson with one of these names, in reading order, those inside another's props included. */
function collect(element, names, found = []) {
  if (Array.isArray(element)) for (const one of element) collect(one, names, found);
  else if (element && typeof element === "object" && element.props) {
    const name = typeof element.type === "function" ? element.type.standsFor : null;
    if (names.includes(name)) found.push({ name, props: element.props });
    for (const value of Object.values(element.props)) if (value && typeof value === "object") collect(value, names, found);
  }
  return found;
}

const stub = (name) => Object.assign(() => null, { standsFor: name });
const labsOf = (file) => labsIn(readFileSync(file, "utf8"), file);
async function labsIn(source, file) {
  const components = Object.fromEntries([...source.matchAll(/<([A-Z]\w*)/g)].map(([, name]) => [name, stub(name)]));
  const { default: Content } = await evaluate(source, { ...jsxRuntime, baseUrl: pathToFileURL(file).href, remarkPlugins: [remarkGfm, remarkMath, withoutImports] });
  return collect(Content({ components }), ["CodeLab", "RewardLab", "OrderAndRun", "ClipQuiz", "FlightRecorder"])
    // A recorder plays a lab's last run, a link, or a clip: only the clip is a program of the lesson's own.
    .filter(({ name, props }) => name !== "FlightRecorder" || props.source?.clip);
}

/* ---- running one ---------------------------------------------------------------------------------------------- */

/** As `tidyCode` in src/components/codelab/code-lab.tsx, which Node cannot import: no blank ends, no common indent. */
function tidyCode(text) {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/^(?:[ ]*\n)+/, "").replace(/\s+$/, "").split("\n");
  const indents = lines.filter((line) => line.trim() !== "").map((line) => line.length - line.trimStart().length);
  const cut = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(Math.min(cut, line.length - line.trimStart().length)).trimEnd()).join("\n") + "\n";
}

const dressed = (worlds, autopilot) => (autopilot === undefined ? worlds : worlds.map((world) => ({ ...world, scene: withAutopilot(world.scene, autopilot) })));

/** What went wrong in a run, in a line for each world, or an empty list. */
const misses = (takes) =>
  takes.flatMap(({ label, outcome }) => {
    const said = outcome.error ? [`${outcome.error.title}: ${outcome.error.message}`] : (outcome.checks ?? []).filter((check) => !check.pass).map((check) => check.message ?? check.label);
    return said.length ? [`${label || "the run"}: ${said.join(" / ")}`] : [];
  });

const programs = new Map();

async function checkLab(props, lesson) {
  const { kind = "rover", scene, rover, variants, noise, autopilot, checks = [], maxTime = kind === "python" ? 5 : 60, saves, notes, project, require } = props;
  const base = withRover(resolveScene(kind, scene), rover);
  const solution = props.solution === undefined ? undefined : tidyCode(props.solution);
  const code = solution ?? (props.program && programs.get(props.program.lab)) ?? tidyCode(props.starter ?? "");
  if (props.id && solution !== undefined) programs.set(props.id, code);
  // A short challenge can leave a gap and give no solution (2.1, 3.2 and 5.3 each have one): there is nothing to run.
  if (solution === undefined && /(^|\W)___(\W|$)/m.test(code)) return null;

  const takes = await runIn(dressed(resolveWorlds(kind, base, variants, noise), autopilot), { code, checks, maxTime, lesson, saves, notes });
  const missed = misses(takes);
  if (solution === undefined) return null;
  if (missed.length > takes.length - (require ?? takes.length)) return `its solution misses in ${missed.length} of ${takes.length}:\n  ${missed.join("\n  ")}`;

  if (project) {
    const drawn = (pool, count) => (project.seeds ?? pool).slice(0, count);
    const generated = () => {
      if (project.tracks) return drawn(RACE_SEEDS, project.tracks).map((seed) => ({ label: `Track ${seed}`, scene: `track-${seed}` }));
      if (project.buildings) return drawn(BUILDING_SEEDS, project.buildings).map((seed) => ({ label: `Building ${seed}`, scene: `building-${seed}`, seed }));
      return drawn(ROOM_SEEDS, project.rooms).map((seed) => ({ label: `Room ${seed}`, scene: `vacuum-room-${seed}` }));
    };
    const cases = project.variants ?? generated();
    const runs = await runIn(dressed(resolveWorlds(kind, base, cases, noise), autopilot), { code, checks: project.checks ?? checks, maxTime: project.maxTime ?? maxTime, lesson, saves, notes });
    const bad = misses(runs);
    if (bad.length > runs.length - (project.require ?? runs.length)) return `its project misses in ${bad.length} of ${runs.length}, and needs ${project.require ?? runs.length}:\n  ${bad.join("\n  ")}`;
  }
  return null;
}

/** The search of src/components/codelab/reward-lab.tsx, with its solution or, where it has none, its starter. */
async function checkReward(props, lesson) {
  const code = tidyCode(props.solution ?? props.starter ?? "");
  if (/(^|\W)___(\W|$)/m.test(code)) return null;
  const search = { ...SEARCH, ...props.search, runTime: props.runTime ?? SEARCH.runTime };
  const checks = props.pass ? [{ type: "laps", count: props.pass.laps, maxLapTime: props.pass.maxLapTime }, { type: "stays-on-line" }] : [];
  const missed = misses(await runIn(resolveWorlds("rover", resolveScene("rover", props.scene ?? "test-loop"), undefined, undefined), { code, checks, maxTime: search.runTime, lesson, search }));
  return missed.length ? `its ${props.solution === undefined ? "starter" : "solution"} misses:\n  ${missed.join("\n  ")}` : null;
}

async function checkPuzzle(props, lesson) {
  const { kind = "rover", scene, rover, variants, noise, autopilot, checks = [], maxTime = 60, notes } = props;
  const lines = props.lines.map((line) => (typeof line === "string" ? line : line.code)).join("\n");
  const code = [props.before && tidyCode(props.before).trimEnd(), lines, props.after && tidyCode(props.after).trimEnd()].filter(Boolean).join("\n");
  const missed = misses(await runIn(dressed(resolveWorlds(kind, withRover(resolveScene(kind, scene), rover), variants, noise), autopilot), { code, checks, maxTime, lesson, notes }));
  return missed.length ? `in the right order it misses:\n  ${missed.join("\n  ")}` : null;
}

async function checkClip({ replay, source }) {
  replay ??= source.clip;
  // A clip can also be a pasted link: that one is packed, and scripts/test-replay.mjs is about those.
  if (typeof replay === "string") return null;
  const [take] = await runIn([clipWorld(replay)], { code: tidyCode(replay.code), maxTime: replay.duration, lesson: null });
  // An arm that refuses because the rover isn't docked is what such a clip is there to show (11.1), not a slip in it.
  const { error } = take.outcome;
  return error && error.type !== "NotDocked" ? `stops with an error: ${error.title}: ${error.message}` : null;
}

/* ---- the tests ------------------------------------------------------------------------------------------------ */

/** One test for everything that runs in a lesson, or in what a document writes out for it. */
function testAll(title, labs, number) {
  test(`${title}: ${labs.length} program${labs.length === 1 ? "" : "s"}`, async () => {
    const wrong = [];
    for (const { name, props } of labs) {
      const check = name === "CodeLab" ? checkLab : name === "RewardLab" ? checkReward : name === "OrderAndRun" ? checkPuzzle : checkClip;
      let said;
      try {
        said = await check(props, number);
      } catch (error) {
        said = `throws: ${error.message}`;
      }
      if (said) wrong.push(`<${name} id="${props.id ?? ""}"> ${said}`);
    }
    assert.equal(wrong.length, 0, `\n${wrong.join("\n")}`);
  });
}

// The courses share their folder, not their numbers. An article is a file like the others, and has nothing to run.
for (const [c, chapter] of courses.flatMap((course) => [...course.chapters.entries()])) {
  for (const [l, lesson] of chapter.lessons.entries()) {
    const number = `${c + 1}.${l + 1}`;
    const route = `${chapter.slug}/${lesson.slug}`;
    if (!route.includes(only)) continue;
    const file = path.join(root, "content", route, "lesson.mdx");
    let labs;
    try {
      labs = await labsOf(file);
    } catch (error) {
      if (error.code === "ENOENT") continue;
      test(`${route} can be read`, () => assert.fail(error.message));
      continue;
    }
    if (labs.length === 0) continue;
    testAll(`${number} ${route}`, labs, number);
  }
}

// The labs a document writes out, a section for each lesson: "## Lesson 9.1's labs".
for (const [written, lessons] of [["docs/authoring/arm-labs.md", 6], ["docs/authoring/delivery-labs.md", 2]]) {
  if (!written.includes(only)) continue;
  const file = path.join(root, written);
  const sections = readFileSync(file, "utf8").split(/^## /m).filter((section) => /^Lesson \d+\.\d+/.test(section));
  test(`${written} has a section for each of its lessons`, () => assert.equal(sections.length, lessons));
  for (const section of sections) {
    const [, number] = section.match(/^Lesson (\d+\.\d+)/);
    const blocks = [...section.matchAll(/^```mdx\n([\s\S]*?)\n```$/gm)].map(([, block]) => block);
    testAll(`${number} as ${written} has it`, await labsIn(blocks.join("\n\n"), file), number);
  }
}
