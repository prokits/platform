#!/usr/bin/env node
/**
 * Record what passes on the lab's network while commands run, for <WireView> and for looking at while writing.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/record-wire.mjs OUT.json 'desk:ping -c 1 gull' 'root:rm -f /tmp/x' 'desk:curl -s http://gull/latest'
 *
 * The commands are written as for lab/session.mjs ("desk:", "root:"). Both computers are on, without a lesson's files;
 * --lab=CHAPTER/LESSON puts them in place first. A command that starts with "quiet:" is not recorded. OUT.json gets
 * [milliseconds, frame in base64] for every frame, and the labels WireView gives them are printed.
 */
import { writeFileSync } from "node:fs";
import { Wire } from "../src/components/linux/room/frames.ts";
import { openLesson, restorePair } from "./harness.mjs";

const args = process.argv.slice(2);
const lab = args.find((a) => a.startsWith("--lab="))?.slice(6);
const [out, ...commands] = args.filter((a) => !a.startsWith("--lab="));
const computers = lab ? await openLesson(lab) : await restorePair();
const frames = [];
let began = 0;
let quiet = true;
computers.gull.engine.network.tap((frame) => {
  if (quiet) return;
  began ||= performance.now();
  frames.push([Math.round(performance.now() - began), Buffer.from(frame).toString("base64")]);
});

for (const line of commands) {
  quiet = line.startsWith("quiet:");
  const words = line.replace(/^quiet:/, "");
  const m = words.startsWith("desk:") ? computers.desk : computers.gull;
  const command = words.replace(/^desk:/, "");
  if (command.startsWith("root:")) await m.ask(command.slice(5), { ok: false, seconds: 60 });
  else console.log(`$ ${command}\n${(await m.type(command, 180_000)).split("\n").slice(1, -1).join("\n")}`);
  await new Promise((ok) => setTimeout(ok, 300));
}
writeFileSync(out, `[\n${frames.map((f) => JSON.stringify(f)).join(",\n")}\n]\n`);

const wire = new Wire();
for (const [at, text] of frames) wire.add(Buffer.from(text, "base64"), at);
for (const row of wire.rows) console.log(`${String(Math.round(row.at)).padStart(6)}  ${row.from} -> ${[row.to].flat().join("+")}  ${row.label}`);
console.log("seen:", [...wire.seen].join(" "));
process.exit(0);
