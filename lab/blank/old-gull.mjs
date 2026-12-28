#!/usr/bin/env node
/**
 * The last evening of the old gull, for the project 16.4: everything that chapters 11 to 15 have the learner do is done on
 * the machine of the afternoon, and what last night's backup holds of its settings and programs is written to
 * lab/out/blank/old-gull.tar.gz (/etc, /srv/team and /usr/local, with owners and ACLs). repository.mjs makes the backups of
 * four nights from it.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/blank/old-gull.mjs [--shell='…']
 *
 * With --shell it is a trial: nothing is written, and it shows what the command prints on gull at the end.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterOthers } from "../../src/lib/course/lab-setup.ts";
import { placeLab } from "../../src/lib/machine/scripts.ts";
import { LAB, OUT, openLesson } from "../harness.mjs";

const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.match(/^--([^=]+)=?(.*)$/s).slice(1)));
/** The project 14.6 is done with its own scripts: it brings the program disk-report, and what it leaves is chapters 11 to 14. */
const PROJECT = "security/hardening-project";
const DONE = [
  "backups/tar-and-rsync",
  "backups/restic",
  "backups/scheduled-backups",
];

const machines = await openLesson(PROJECT, { reference: true });
const { gull } = machines;
const lib = readFileSync(join(LAB, "agent/lib.sh"), "utf8");
for (const item of DONE) {
  const began = performance.now();
  const setup = afterOthers(join(LAB, "../content"), "config-management", `# after: ${item}\n# on: desk\ntrue\n`);
  const { code, text } = await placeLab({ id: "config-management/old-gull", lib, setup }, (on, script, options) => machines[on].engine.run(script, { ...options, seconds: 600 }));
  if (code !== 0) throw new Error(`${item}: exit ${code}\n${text.slice(-2000)}`);
  console.log(item, `${((performance.now() - began) / 1000).toFixed(1)} s`);
}

if ("shell" in flags) {
  console.log(await gull.ask(flags.shell, { ok: false, seconds: 300 }));
  process.exit(0);
}

await gull.ask("cd / && tar --acls --exclude=usr/local/lib/course -czf /tmp/old-gull.tar.gz etc srv/team usr/local", { seconds: 120 });
const size = Number(await gull.ask("stat -c %s /tmp/old-gull.tar.gz"));
const PIECE = 384 * 1024;
const pieces = [];
for (let at = 0; at < size; at += PIECE) {
  pieces.push(Buffer.from(await gull.ask(`tail -c +${at + 1} /tmp/old-gull.tar.gz 2> /dev/null | head -c ${PIECE} | base64 -w 0`, { seconds: 120 }), "base64"));
}
const all = Buffer.concat(pieces);
if (all.length !== size) throw new Error(`${all.length} of ${size} bytes arrived`);
mkdirSync(join(OUT, "blank"), { recursive: true });
writeFileSync(join(OUT, "blank/old-gull.tar.gz"), all);
console.log(`old-gull.tar.gz: ${(size / 1e6).toFixed(2)} MB`);
process.exit(0);
