/**
 * Chapter 11's buildings, measured: which of them are fair, and how the chapter's programs do in them.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/study-buildings.mjs            how each program does in the pool
 *   node --import ./scripts/ts-hooks.mjs scripts/study-buildings.mjs --pool     choose the pool again and write it
 *   node --import ./scripts/ts-hooks.mjs scripts/study-buildings.mjs --saved    the same programs with other learners' functions
 *
 * --pool also picks the twenty buildings lesson 11.1 shows: of all the runs of twenty numbers in the pool, the one whose
 * counts are nearest to the pool's own, so that what the lesson says of twenty buildings is true of the rest.
 *
 * Run it with --pool after any change to the generator (src/lib/sim/buildings.ts), the rover, the arm or the reference
 * program (src/app/dev/delivery/programs.ts); then pnpm test:delivery says which numbers of the lessons have moved.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { runLab } from "./lab-worker.mjs";

const P = await import("@/app/dev/delivery/programs");
const { BUILDING_SEEDS, LESSON_TWENTY } = await import("@/lib/python/building-pool");

/** What every building asks of a program, as the lessons ask it. */
export const CHECKS = [{ type: "expr", python: "sim.delivered", label: "The package is on the table", fail: "The package isn't on the table." }, { type: "no-collisions" }];
export const MAX_TIME = 120;
export const PROGRAMS = {
  "first-delivery": P.FIRST_DELIVERY,
  "first-delivery-face": P.FIRST_DELIVERY_FACE,
  "11.2, picking blind": P.deliver("held = pick(0.21, SURFACE)", "0.25"),
  "11.2, gaps filled": P.DELIVER_FIRST,
  "11.2, reference": P.DELIVER_REFERENCE,
};
/** The pool is chosen from the buildings with these numbers. */
const FROM = 150;

const building = (seed, noise = seed) => ({ label: `${seed}${noise === seed ? "" : ` (${noise})`}`, scene: `building-${seed}`, seed: noise });
const passed = (take) => take.outcome.status !== "error" && take.outcome.checks.every((check) => check.pass);

/** How a program does in some buildings: which it delivers in, and why it does not in the others. */
export async function survey(code, seeds, more = {}) {
  const takes = await runLab({ code, lesson: "11.2", variants: seeds.map((seed) => building(seed)), scene: "delivery-practice", checks: CHECKS, maxTime: MAX_TIME, causes: [], ...more });
  const causes = new Map();
  const ok = [];
  for (const [i, take] of takes.entries()) {
    if (passed(take)) ok.push(seeds[i]);
    else causes.set(take.outcome.cause.text, [...(causes.get(take.outcome.cause.text) ?? []), seeds[i]]);
  }
  return { takes, ok, causes: [...causes].sort((a, b) => b[1].length - a[1].length), ms: takes.reduce((sum, take) => sum + take.ms, 0), time: takes.reduce((most, take) => Math.max(most, take.outcome.programTime), 0) };
}

/** The chance that a draw of `n` buildings from `total`, `good` of which a program delivers in, holds at least `need` of those. */
export function chanceOfPassing(good, total, n, need) {
  const logs = [0];
  for (let i = 1; i <= total; i++) logs.push(logs[i - 1] + Math.log(i));
  const choose = (a, b) => (b < 0 || b > a ? -Infinity : logs[a] - logs[b] - logs[a - b]);
  let sum = 0;
  for (let k = need; k <= n; k++) sum += Math.exp(choose(good, k) + choose(total - good, n - k) - choose(total, n));
  return sum;
}

const percent = (value) => `${(100 * value).toFixed(value < 0.1 || value > 0.9 ? 1 : 0)}%`;

/** One program's line, and a line for each of its causes. */
function report(name, seeds, { ok, causes, time, ms }) {
  const chances = [14, 15, 16].map((need) => `${need}: ${percent(chanceOfPassing(ok.length, seeds.length, 20, need))}`).join("  ");
  const first = LESSON_TWENTY.filter((seed) => ok.includes(seed)).length;
  console.log(`\n${name}: ${ok.length} of ${seeds.length} (${percent(ok.length / seeds.length)}), ${first} of the lesson's twenty; longest ${time.toFixed(0)} s; ${ms.toFixed(0)} ms. A draw of 20 passes at  ${chances}`);
  for (const [text, where] of causes) console.log(`  ${String(where.length).padStart(3)}  ${text}  [${where.slice(0, 16).join(" ")}${where.length > 16 ? " …" : ""}]`);
}

/**
 * The run of twenty numbers in the pool in which 11.1's two programs do most nearly as they do in the whole pool: the
 * same share delivered, and the same share lost to each cause. Every cause of the first program is in it at least once.
 */
async function typicalTwenty(pool) {
  const surveys = [await survey(P.FIRST_DELIVERY, pool), await survey(P.FIRST_DELIVERY_FACE, pool)];
  const groups = surveys.flatMap(({ ok, causes }) => [ok, ...causes.map(([, where]) => where)]).map((where) => new Set(where));
  const needed = surveys[0].causes.map(([, where]) => new Set(where));
  let best = null;
  for (let from = 0; from + 20 <= pool.length; from++) {
    const twenty = pool.slice(from, from + 20);
    const count = (group) => twenty.filter((seed) => group.has(seed)).length;
    if (needed.some((group) => count(group) === 0)) continue;
    const off = groups.reduce((sum, group) => sum + (count(group) - (20 * group.size) / pool.length) ** 2, 0);
    if (!best || off < best.off - 1e-9) best = { off, twenty };
  }
  if (!best) throw new Error("No twenty buildings in a row show every cause.");
  return best.twenty;
}

async function choosePool() {
  const seeds = Array.from({ length: FROM }, (_, i) => i + 1);
  // With the building's own number, as every lab runs it, and with four others.
  const runs = [seeds.map((seed) => building(seed))];
  for (const noise of [10001, 10002, 10003, 10004]) runs.push(seeds.map((seed) => building(seed, noise)));
  const always = new Set(seeds);
  let slowest = 0;
  for (const variants of runs) {
    const { takes } = await survey(P.DELIVER_REFERENCE, seeds, { variants });
    for (const [i, take] of takes.entries()) {
      if (!passed(take)) always.delete(seeds[i]);
      else slowest = Math.max(slowest, take.outcome.programTime);
    }
  }
  const pool = [...always];
  const twenty = await typicalTwenty(pool);
  const file = new URL("../src/lib/python/building-pool.ts", import.meta.url);
  const source = readFileSync(file, "utf8");
  const lines = [];
  for (let i = 0; i < pool.length; i += 25) lines.push(`  ${pool.slice(i, i + 25).join(", ")},`);
  writeFileSync(file, source.replace(/(BUILDING_SEEDS: readonly number\[\] = \[)[^\]]*(\])/, `$1\n${lines.join("\n")}\n$2`).replace(/(LESSON_TWENTY: readonly number\[\] = \[)[^\]]*(\])/, `$1${twenty.join(", ")}$2`));
  console.log(`${pool.length} of ${FROM} buildings are in the pool. The reference takes ${slowest.toFixed(0)} s at most.`);
  console.log(`Left out: ${seeds.filter((seed) => !always.has(seed)).join(", ")}`);
}

/* ---- what a learner has really saved -------------------------------------------------------------------------- */

/** The solution of a lab in a lesson file, as the page tidies it: no blank ends, no common indent. */
function solutionOf(file, id) {
  const source = readFileSync(new URL(`../content/${file}/lesson.mdx`, import.meta.url), "utf8");
  const from = source.indexOf(`id="${id}"`);
  const start = source.indexOf("solution={`", from) + "solution={`".length;
  const lines = source.slice(start, source.indexOf("`}", start)).replace(/^\s*\n/, "").trimEnd().split("\n");
  const cut = Math.min(...lines.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length));
  return `${lines.map((line) => line.slice(cut)).join("\n")}\n`;
}

/** The lab a function is saved in, as far as passing it goes. */
const LESSON_LABS = {
  go_to: {
    lesson: "8.5",
    code: solutionOf("finding-a-way/follow-the-plan", "replan"),
    scene: "plan-flat",
    maxTime: 30,
    variants: [
      { label: "Box 1", noise: "realistic-1", seed: 1, scene: { appear: { at: 3, x: -0.25, y: 0.25, w: 0.2, h: 0.2 } } },
      { label: "Box 2", noise: "realistic-1", seed: 1, scene: { appear: { at: 3, x: 0, y: 0.25, w: 0.2, h: 0.2 } } },
      { label: "No box", noise: "realistic-2", seed: 2 },
    ],
    checks: [{ type: "stopped-in", goal: "dock" }, { type: "no-collisions" }, { type: "finish-within", seconds: 30 }],
  },
  pick: {
    lesson: "9.5",
    kind: "arm",
    code: solutionOf("arms/holding-on", "holding-on"),
    scene: "arm-bench",
    maxTime: 10,
    variants: [["Box", "box", "red", 0.23], ["Can", "can", "blue", 0.21], ["Box further out", "box", "yellow", 0.26]].map(([label, kind, colour, x]) => ({
      label,
      scene: { items: [{ kind, colour, x }] },
      call: `test(${x})`,
      checks: [{ type: "console", contains: `Holding: ${colour} ${kind}` }, { type: "console", contains: `Still holding: ${colour} ${kind}` }, { type: "no-collisions" }],
    })),
  },
  place: { lesson: "9.6", kind: "arm", code: solutionOf("arms/sorting-arm", "sorting-arm"), scene: "sorting-bench", maxTime: 180, checks: [{ type: "expr", python: "sim.sorted == 10", label: "Sorted" }, { type: "no-collisions" }] },
};

/**
 * What a learner's toolbox holds after passing those labs with the lesson's solution, but for one change to one of them:
 * [function, what to replace, with what]. Also says whether the changed program still passes its own lesson's lab.
 */
export async function toolboxWith(change) {
  const saved = {};
  let passes = true;
  for (const [name, { lesson, code, ...lab }] of Object.entries(LESSON_LABS)) {
    let text = code;
    if (change && change[0] === name) {
      text = code.replaceAll(change[1], change[2]);
      if (text === code) throw new Error(`Nothing in ${name} reads ${change[1]}.`);
    }
    const takes = await runLab({ ...lab, code: text, lesson, saves: [name] });
    if (!takes.every(passed)) passes = false;
    saved[name] = { [lesson]: { source: takes[0].outcome.saved?.[name] } };
    if (!saved[name][lesson].source) throw new Error(`${name} was not saved: ${takes[0].outcome.error?.message}`);
  }
  return { saved, passes };
}

export const SAVED = {
  "the lessons' own solutions": null,
  "lookahead 0.10 m": ["go_to", "LOOKAHEAD = 0.15", "LOOKAHEAD = 0.10"],
  "lookahead 0.20 m": ["go_to", "LOOKAHEAD = 0.15", "LOOKAHEAD = 0.20"],
  "lookahead 0.25 m": ["go_to", "LOOKAHEAD = 0.15", "LOOKAHEAD = 0.25"],
  "lookahead 0.30 m": ["go_to", "LOOKAHEAD = 0.15", "LOOKAHEAD = 0.30"],
  "speed 0.15 m/s": ["go_to", "SPEED = 0.25", "SPEED = 0.15"],
  "speed 0.20 m/s": ["go_to", "SPEED = 0.25", "SPEED = 0.20"],
  "speed 0.35 m/s": ["go_to", "SPEED = 0.25", "SPEED = 0.35"],
  "turns harder, 5 × err": ["go_to", "turn = 3 *", "turn = 5 *"],
  "draws its grid": ["go_to", "        draw(path)\n", '        draw(path)\n        plot("grid", grid)\n'],
  "stops 5 cm short": ["go_to", "to_go < 0.03", "to_go < 0.05"],
  "stops 2 cm short": ["go_to", "to_go < 0.03", "to_go < 0.02"],
  "pick: fingers wait 1.0 s": ["pick", "sleep(0.2)", "sleep(1.0)"],
  "pick: down and up at 0.20 m/s": ["pick", "elbow, 0.10)", "elbow, 0.20)"],
  "pick: down and up at 1.0 m/s": ["pick", "elbow, 0.10)", "elbow, 1.0)"],
  "pick: grips 2 cm up": ["pick", "y + 0.06", "y + 0.07"],
};

if (process.argv[1].endsWith("study-buildings.mjs")) {
  if (process.argv.includes("--pool")) await choosePool();
  else if (process.argv.includes("--saved")) {
    for (const [name, change] of Object.entries(SAVED)) {
      const { saved, passes } = await toolboxWith(change);
      console.log(`\n=== ${name}${passes ? "" : " (does not pass its own lesson's lab)"}`);
      const practice = await survey(P.DELIVER_FIRST, [0], { saved, variants: [{ label: "practice", scene: "delivery-practice" }] });
      console.log(practice.ok.length ? `delivers in the practice flat, in ${practice.time.toFixed(0)} s` : `fails in the practice flat: ${practice.causes[0][0]}`);
      for (const program of ["11.2, gaps filled", "11.2, reference"]) report(program, BUILDING_SEEDS, await survey(PROGRAMS[program], BUILDING_SEEDS, { saved }));
    }
  }
  else for (const [name, code] of Object.entries(PROGRAMS)) report(name, BUILDING_SEEDS, await survey(code, BUILDING_SEEDS));
}
