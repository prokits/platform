/**
 * The long study behind chapter 10's numbers: the corridors of <TeachRecorder>, driven, taught and tested by the sample
 * driver at several seeds and by other modelled drivers. Not part of `pnpm test`; it takes about half a minute.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/study-teach.mjs            every driver, seeds 1 to 6
 *   node --import ./scripts/ts-hooks.mjs scripts/study-teach.mjs sample 12  one driver, seeds 1 to 12
 */
import { execFile } from "node:child_process";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { corridorOf } from "@/lib/learn/corridors";
import { SAMPLE } from "@/lib/learn/driver";
import { teach } from "@/lib/learn/network";
import { PROJECT } from "@/lib/learn/project";
import { TakeoverSession, quantile, runNetwork, sampleLaps } from "@/lib/learn/session";
import { practiceOf, startsOf } from "@/lib/learn/tests";

/** People, as the sample driver with other habits. The last five steer with keys. All but the sample driver drive a rover that pulls (`PULL`), as a learner does. */
export const DRIVERS = {
  sample: SAMPLE,
  careful: { ...SAMPLE, wobble: 0.05 },
  relaxed: { ...SAMPLE, delay: 0.25, firmness: 5, straighten: 2, wobble: 0.3 },
  sloppy: { ...SAMPLE, delay: 0.35, firmness: 6, straighten: 2, wobble: 0.7 },
  "hugs the block": { ...SAMPLE, hug: 0.05 },
  "hugs the wall": { ...SAMPLE, hug: -0.04 },
  "cuts corners": { ...SAMPLE, ahead: 0.2 },
  "turns late": { ...SAMPLE, ahead: -0.03 },
  "taps keys": { ...SAMPLE, wobble: 0.3, keys: "taps" },
  "holds keys": { ...SAMPLE, wobble: 0.3, keys: "holds" },
  "aims with keys": { ...SAMPLE, delay: 0.2, wobble: 0.1, keys: "aims" },
  "quick with keys": { ...SAMPLE, delay: 0.1, wobble: 0, keys: "aims" },
  "slow on keys": { ...SAMPLE, delay: 0.35, firmness: 6, wobble: 0.3, keys: "holds" },
};

const loop = corridorOf("corridor-loop");
const loopBack = corridorOf("corridor-loop", "clockwise");
const ell = corridorOf("corridor-l");
const ellBack = corridorOf("corridor-l", "clockwise");

export const fit = (...sets) => teach(sets.flatMap((set) => set.rows));
export const got = (network, starts) => starts.filter((start) => runNetwork(network.knobs, start).outcome === "round").length;

/** The examples somebody adds by taking the wheel from a list of practice starts. */
export function takeovers(network, starts, habits) {
  const rows = [];
  let count = 0;
  let touched = 0;
  for (const { corridor, start, seed } of starts) {
    const session = new TakeoverSession(corridor, network.knobs, { start, seed, sample: habits });
    session.finish();
    rows.push(...session.examples.rows);
    count += session.takeovers;
    if (session.outcome !== "round") touched += 1;
  }
  return { rows, count, touched, examples: rows.length / 6 };
}

/** The tests of 10.2, 10.3, 10.5 and 10.6, and their practice starts. */
export const TESTS = {
  thirty: { label: "30 starts", starts: 30, seed: 2024 },
  clean: { label: "20 starts", starts: 20, seed: 2024 },
  varied: { label: "20 starts, varied worlds", starts: 20, seed: 2024, varied: 5000 },
  project: { label: "50 starts", starts: 50, way: "both", seed: [4100, 4200], varied: [5000, 6000] },
  practice: { starts: 10, seed: 7000 },
  projectPractice: { starts: 20, way: "both", seed: [7000, 7100] },
};
export const STARTS_30 = startsOf("corridor-loop", TESTS.thirty);
export const CLEAN_20 = startsOf("corridor-loop", TESTS.clean);
export const VARIED_20 = startsOf("corridor-loop", TESTS.varied);
export const PRACTICE = practiceOf("corridor-loop", TESTS.practice);
export const PROJECT_50 = startsOf("corridor-l", TESTS.project);
export const PRACTICE_L = practiceOf("corridor-l", TESTS.projectPractice);

export const single = (network, corridor) => runNetwork(network.knobs, { corridor, start: corridor.route.start, seed: 1, world: null });
const told = (run) => `${run.outcome === "round" ? "" : run.outcome === "touched" ? "x" : "late "}${run.time.toFixed(1)}`;
const cm = (metres) => (metres * 100).toFixed(1);

function study(habits, seeds) {
  const columns = {};
  const put = (name, value) => (columns[name] ??= []).push(value);
  for (let seed = 1; seed <= seeds; seed++) {
    const laps = sampleLaps(loop, 3, seed, habits);
    const more = sampleLaps(loop, 3, seed + 100, habits).examples;
    const back = sampleLaps(loopBack, 1, seed + 50, habits).examples;
    const three = fit(laps.examples);
    const taken = takeovers(three, PRACTICE, habits);
    const taught = fit(laps.examples, taken);
    const everything = fit(laps.examples, taken, back);
    put("examples", laps.examples.count);
    put("touches", laps.touches.length);
    put("nearest", cm(quantile(laps.examples.near, 0)));
    put("5th", cm(quantile(laps.examples.near, 0.05)));
    put("middle", cm(quantile(laps.examples.near, 0.5)));
    put("miss", three.misses.at(-1).toFixed(2));
    put("start", told(single(three, loop)));
    put("clockwise", told(single(three, loopBack)));
    put("30:three", got(three, STARTS_30));
    put("30:six", got(fit(laps.examples, more), STARTS_30));
    put("30:+back", got(fit(laps.examples, back), STARTS_30));
    put("takeovers", `${taken.count}/${taken.examples}`);
    put("30:+take", got(taught, STARTS_30));
    put("cw:+take", told(single(taught, loopBack)));
    put("30:all", got(everything, STARTS_30));
    put("cw:all", told(single(everything, loopBack)));
    put("20:three", `${got(three, CLEAN_20)}>${got(three, VARIED_20)}`);
    put("20:all", `${got(everything, CLEAN_20)}>${got(everything, VARIED_20)}`);
    const lapsL = sampleLaps(ell, 3, seed, habits);
    const backL = sampleLaps(ellBack, 1, seed + 50, habits).examples;
    const threeL = fit(lapsL.examples);
    const bothL = fit(lapsL.examples, backL);
    const takenL = takeovers(bothL, PRACTICE_L, habits);
    put("L touches", lapsL.touches.length);
    put("L examples", lapsL.examples.count);
    put("L nearest", cm(quantile(lapsL.examples.near, 0)));
    put("L:three", got(threeL, PROJECT_50));
    put("L:+back", got(bothL, PROJECT_50));
    put("L takeovers", `${takenL.count}/${takenL.examples}`);
    put("L:all", got(fit(lapsL.examples, backL, takenL), PROJECT_50));
    put("L:+take", got(fit(lapsL.examples, takeovers(threeL, PRACTICE_L, habits)), PROJECT_50));
    // Lesson 10.6 tells somebody whose own driving falls short to let the sample driver take over: does that pass? An x
    // marks a count that does not. The lesson's "68 of the 72" counts these over the other twelve drivers.
    const helped = got(fit(lapsL.examples, takeovers(threeL, PRACTICE_L, SAMPLE)), PROJECT_50);
    put("L:+sample's", `${helped >= Math.min(PROJECT.atLeast, got(threeL, PROJECT_50) + PROJECT.orMore) ? "" : "x"}${helped}`);
  }
  return Object.entries(columns).map(([name, values]) => `  ${name.padEnd(12)} ${values.map((v) => String(v).padStart(8)).join("")}`).join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [who, seeds = "6", alone] = process.argv.slice(2);
  if (alone) console.log(study(DRIVERS[who], Number(seeds)));
  else {
    const names = who ? [who] : Object.keys(DRIVERS);
    const out = new Map();
    let next = 0;
    const worker = async () => {
      while (next < names.length) {
        const name = names[next++];
        out.set(name, await new Promise((done) => execFile("node", ["--import", "./scripts/ts-hooks.mjs", fileURLToPath(import.meta.url), name, seeds, "alone"], (_, stdout, stderr) => done(stdout || stderr))));
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism() - 2) }, worker));
    for (const name of names) console.log(`${name}\n${out.get(name)}`);
  }
}
