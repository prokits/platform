// Lesson 10.5, step 5: does it help to drive the three laps in varied worlds? The sample driver at 25 seeds, one lap in
// each of three varied worlds, with and without skids; each network tested in the clean corridor, in the 20 varied worlds
// of the lesson, and from 30 starts. About 25 s. The counts in the lesson's chart
// (content/learning/beyond-the-demo/varied-laps.tsx) are the second line of "clean laps", "without skids" and "all of it":
// run this again when the engine, the sample driver or the varied worlds change.
//
//   node --import ./scripts/ts-hooks.mjs scripts/study-varied-laps.mjs
import { corridorOf } from "@/lib/learn/corridors";
import { VARIED, varied, CorridorDrive } from "@/lib/learn/corridor";
import { SAMPLE } from "@/lib/learn/driver";
import { LapSession, sampleLaps } from "@/lib/learn/session";
import { fit, got, CLEAN_20, VARIED_20, STARTS_30 } from "./study-teach.mjs";
const loop = corridorOf("corridor-loop");
// LapSession, with the drive swapped for one in a varied world; one lap in each of `worlds`.
function variedLaps(corridor, seed, worlds, habits = SAMPLE) {
  const rows = []; let count = 0, touches = 0;
  for (const [k, world] of worlds.entries()) {
    const s = new LapSession(corridor, { laps: 3 / worlds.length, seed: seed + 1000 * k, sample: habits });
    s.drive = new CorridorDrive(corridor, { seed: seed + 1000 * k, variation: varied(corridor, world) });
    s.finish();
    if (!s.done) throw new Error("not done");
    rows.push(...s.examples.rows); count += s.examples.count; touches += s.touches.length;
  }
  return { rows, count, touches };
}

const full = { ...VARIED };
const nothing = { shift: 0, noise: loop.noise, lost: 0, scale: 0, slip: 0, lag: [0.03, 0.03], late: 0, skid: 0 };
const kinds = { "all of it": {}, "without skids": { skid: 0 }, "only skids": { ...nothing, skid: full.skid }, "nothing (check)": nothing };
const med = (a) => [...a].sort((x, y) => x - y);
const show = (a) => { const m = med(a); return `${m[0]}..${m.at(-1)} median ${(m[(m.length - 1) >> 1] + m[m.length >> 1]) / 2}`; };
const N = 25, base = [], res = {};
for (let seed = 1; seed <= N; seed++) base.push([CLEAN_20, VARIED_20, STARTS_30].map((s) => got(fit(sampleLaps(loop, 3, seed).examples), s)));
console.log("clean laps", [0, 1, 2].map((k) => show(base.map((r) => r[k]))).join(" | "));
console.log(base.map((r) => r[1]).join(" "));
for (const [name, change] of Object.entries(kinds)) {
  const out = [], near = [];
  for (let seed = 1; seed <= N; seed++) {
    Object.assign(VARIED, full, change);
    const v = variedLaps(loop, seed, [9000, 9001, 9002].map((w) => w + 10 * seed));
    Object.assign(VARIED, full);
    const n = fit(v);
    out.push([CLEAN_20, VARIED_20, STARTS_30].map((s) => got(n, s)));
  }
  console.log(name, "|", [0, 1, 2].map((k) => show(out.map((r) => r[k]))).join(" | "), "| better on varied at", out.filter((r, i) => r[1] > base[i][1]).length, "worse", out.filter((r, i) => r[1] < base[i][1]).length);
  console.log("   ", out.map((r) => r[1]).join(" "));
}
