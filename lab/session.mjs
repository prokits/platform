#!/usr/bin/env node
/**
 * Type commands on the course machine and print the session as a `console` block, ready to paste into a lesson.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/session.mjs 'hostname' 'ls -lh /etc/station'
 *   node --import ./scripts/ts-hooks.mjs lab/session.mjs --lab=text-processing/pipes < commands.txt
 *
 * --lab=CHAPTER/LESSON   run that lesson's lab/setup.sh first
 * --after=CHAPTER/LESSON run its setup.sh and then its reference.sh first
 * --admin                use the later machine (chapters 8 to 10) without a lesson; with --lab it is chosen by the chapter
 * --net                  the machine of the afternoon (chapters 11 to 16)
 * --blank                gull installed anew (the project 16.4)
 * --late                 the machine of the last level (chapters 17 to 23)
 * --cols=80              the terminal's width (some commands lay their output out to fit it)
 * --time                 say how long each command took
 * --desk                 switch desk on as well (a lesson that uses it has it anyway)
 *
 * A command that starts with "desk:" is typed on desk instead of gull; the two below can follow it ("desk:root:ss -tln").
 * A command that starts with "root:" is run as root by the agent, unseen, for looking around while writing.
 * A command that starts with "keys:" is sent as it is, with \\n, \\t, \\e and ^C understood, and the screen after a second is
 * printed: for programs that do not come back to a prompt.
 */
import { readFileSync } from "node:fs";
import { openLesson, restore, restorePair } from "./harness.mjs";

const flags = Object.fromEntries(process.argv.slice(2).filter((a) => /^--[a-z]+/.test(a)).map((a) => a.slice(2).split("=")));
let commands = process.argv.slice(2).filter((a) => !/^--[a-z]+/.test(a));
if (commands.length === 0) commands = readFileSync(0, "utf8").split("\n").filter((line) => line.trim() && !line.startsWith("# "));

const lab = flags.after ?? flags.lab;
const chosen = "late" in flags ? "internals-start" : "blank" in flags ? "blank-start" : "net" in flags ? "net-start" : "admin" in flags ? "admin-start" : null;
const alone = async () => ("desk" in flags ? restorePair(chosen ?? undefined) : { gull: await restore(chosen ?? "core-start") });
const computers = lab ? await openLesson(lab, { reference: Boolean(flags.after) }) : await alone();
for (const m of [computers.gull, computers.desk]) {
  if (!m) continue;
  await m.engine.resize(Number(flags.cols ?? 80), 40);
  await m.type("clear");
}

for (const line of commands) {
  const m = line.startsWith("desk:") ? computers.desk : computers.gull;
  if (!m) throw new Error("desk is off: add --desk");
  const command = line.replace(/^desk:\s*/, "");
  const last = () => /[^\n]*$/.exec(m.screen())[0];
  if (command.startsWith("root:")) {
    console.log(`(root) ${command.slice(5).trim()}\n${(await m.ask(command.slice(5), { ok: false, seconds: 60 })).trimEnd()}`);
    continue;
  }
  if (command.startsWith("keys:")) {
    const from = m.screen().length;
    const keys = command.slice(5).trimStart().replace(/\\n/g, "\r").replace(/\\t/g, "\t").replace(/\\e/g, "\x1b").replace(/\^([A-Z])/g, (_, c) => String.fromCharCode(c.charCodeAt(0) - 64));
    m.engine.send(keys);
    await new Promise((ok) => setTimeout(ok, 1200));
    console.log(`(keys) ${command.slice(5).trim()}\n${m.screen().slice(from)}`);
    continue;
  }
  const prompt = last();
  const began = performance.now();
  const out = await m.type(command, 180_000);
  const ms = performance.now() - began;
  // The echo of the command comes first, and the next prompt last.
  const lines = out.split("\n");
  console.log(`${prompt}${command}`);
  const body = lines.slice(1, -1).join("\n");
  if (body) console.log(body);
  if ("time" in flags) console.log(`(${Math.round(ms)} ms)`);
}
process.exit(0);
