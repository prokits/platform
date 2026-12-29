#!/usr/bin/env node
/**
 * Write the station's stored readings: 30 daily files and 12 monthly archives, into lab/out/data/readings/, and what is
 * in them (gales, gaps, retries, per-day figures) into lab/out/data/history.json for writers and tests.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/build-data.mjs
 */
import { mkdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { CORE_START, GAPS, HEADER, HISTORY_START, STEP_MS, line, linesByDay } from "../src/lib/machine/weather.ts";

const out = join(dirname(fileURLToPath(import.meta.url)), "out/data");
const dir = join(out, "readings");
rmSync(out, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const DAY = 86_400_000;
const days = linesByDay(HISTORY_START, CORE_START);
/** The collector keeps 30 daily files, today's included; older days are in their month's archive. */
const firstDaily = new Date(CORE_START - 29 * DAY).toISOString().slice(0, 10);

const months = new Map();
const perDay = {};
const put = (name, data, t) => {
  writeFileSync(join(dir, name), data);
  utimesSync(join(dir, name), t / 1000, t / 1000);
};

for (const [day, lines] of days) {
  const last = Date.parse(lines.at(-1).slice(0, 20));
  if (day >= firstDaily) {
    put(`${day}.csv`, `${HEADER}\n${lines.join("\n")}\n`, last);
    const rows = lines.map((l) => l.split(","));
    const count = (flag) => rows.filter((r) => r[7] === flag).length;
    perDay[day] = {
      lines: lines.length,
      maxWind: Math.max(...rows.map((r) => +r[1])),
      maxGust: Math.max(...rows.map((r) => +r[2])),
      gale: count("gale"),
      retry: count("retry"),
    };
  } else {
    const month = day.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(...lines);
  }
}
let packed = 0;
for (const [month, lines] of months) {
  const zipped = gzipSync(`${HEADER}\n${lines.join("\n")}\n`, { level: 9 });
  packed += zipped.length;
  // The archive job runs at 00:05 and moves the day that has just become 30 days old.
  const lastDay = Date.parse(`${lines.at(-1).slice(0, 10)}T00:00:00Z`);
  put(`${month}.csv.gz`, zipped, lastDay + 30 * DAY + 5 * 60_000);
}

/** Runs of gale readings, joined when less than half an hour apart. */
const gales = [];
for (let t = Date.parse(`${firstDaily}T00:00:00Z`); t < CORE_START; t += STEP_MS) {
  const text = line(t);
  if (!text?.endsWith("gale")) continue;
  const prev = gales.at(-1);
  if (prev && t - prev.to <= 30 * 60_000) Object.assign(prev, { to: t, lines: prev.lines + 1 });
  else gales.push({ from: t, to: t, lines: 1 });
}
const iso = (t) => new Date(t).toISOString().slice(0, 19) + "Z";
writeFileSync(
  join(out, "history.json"),
  `${JSON.stringify({ gales: gales.map((g) => ({ ...g, from: iso(g.from), to: iso(g.to) })), gaps: GAPS.map((g) => ({ ...g, from: iso(g.from), to: iso(g.to) })), days: perDay }, null, 1)}\n`,
);
console.log(`${Object.keys(perDay).length} daily files, ${months.size} archives (${(packed / 1e6).toFixed(1)} MB)`);
console.log("gales:", gales.map((g) => `${iso(g.from)} to ${iso(g.to)} (${g.lines})`).join("; "));
