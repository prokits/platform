#!/usr/bin/env node
/**
 * Test every lab: its checks must fail on the machine as the learner finds it, pass after its reference solution, and
 * fail at the named stage after each mistake.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/test.mjs                       every lab
 *   node --import ./scripts/ts-hooks.mjs lab/test.mjs command-line/first-commands
 *
 * A file in lab/mistakes/ starts with "# fails at: TITLE OF THE STAGE", and, when a lab has more than one check,
 * "# check: NAME". A script can have parts for gull and for desk (src/lib/machine/scripts.ts).
 */
import { existsSync, globSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { runAnswer, runCheck, runScript } from "../src/lib/machine/scripts.ts";
import { LAB, openLesson } from "./harness.mjs";

const content = join(LAB, "../content");
const wanted = process.argv.slice(2);
const labs = globSync("*/*/lab/checks.sh", { cwd: content })
  .map((path) => path.split("/").slice(0, 2).join("/"))
  .filter((id) => wanted.length === 0 || wanted.some((w) => id.startsWith(w)))
  .sort();

let bad = 0;
const say = (ok, text) => {
  if (!ok) bad++;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${text}`);
};

const check = (m, name) => runCheck(m.files, name, m.run, m.probe);
const listed = (text, kind) => [...new Set([...text.matchAll(new RegExp(`^${kind}_(\\w+)\\(\\)`, "gm"))].map((match) => match[1]))];

for (const id of labs) {
  console.log(id);
  const folder = join(content, id, "lab");
  const text = readFileSync(join(folder, "checks.sh"), "utf8");
  const checks = listed(text, "check");
  const answers = listed(text, "answer");

  let m = await openLesson(id);
  for (const name of answers) {
    const { value } = await runAnswer(m.files, name, m.run).catch((error) => ({ value: "", error }));
    say(value !== "", `answer ${name}: ${value.split("\n")[0].slice(0, 80)}`);
  }
  for (const name of checks) {
    const start = await check(m, name);
    const at = start.stages.find((s) => !s.ok);
    say(!start.ok && !start.error, `check ${name} fails on the starting state${at ? `: ${at.message}` : (start.error ?? "")}`);
  }
  if (checks.length > 0) {
    if (!m.files.reference) say(false, "there is no reference.sh");
    else {
      const { code, text: out } = await runScript(m.files.reference, m.run);
      say(code === 0, `the reference runs${code === 0 ? "" : ` (exit ${code}: ${out.trim().slice(-300)})`}`);
      for (const name of checks) {
        const end = await check(m, name);
        say(end.ok, `check ${name} passes after the reference${end.ok ? "" : `: ${end.error ?? end.stages.at(-1)?.message}`}`);
      }
    }
  }
  await m.stop();

  // What later lessons get in place of the learner's own work must be work that passes, and must be safe to run again.
  if (existsSync(join(folder, "leaves.sh"))) {
    m = await openLesson(id);
    const leaves = readFileSync(join(folder, "leaves.sh"), "utf8");
    // Some do only a part of the lesson's work, and say so.
    const part = /^# only a part: (.+)$/m.exec(leaves)?.[1];
    for (const time of ["once", "twice"]) {
      const begun = Date.now();
      const { code, text: out } = await runScript(leaves, m.run);
      say(code === 0, `leaves.sh runs ${time}, ${((Date.now() - begun) / 1000).toFixed(1)} s${code === 0 ? "" : ` (exit ${code}: ${out.trim().slice(-300)})`}`);
    }
    if (part) console.log(`       leaves.sh does only a part (${part}), so the check is not asked`);
    for (const name of part ? [] : checks) {
      const end = await check(m, name);
      say(end.ok, `check ${name} passes after leaves.sh${end.ok ? "" : `: ${end.error ?? end.stages.at(-1)?.message}`}`);
    }
    await m.stop();
  }

  const mistakes = existsSync(join(folder, "mistakes")) ? readdirSync(join(folder, "mistakes")).filter((f) => f.endsWith(".sh")) : [];
  for (const file of mistakes) {
    const script = readFileSync(join(folder, "mistakes", file), "utf8");
    const stage = /^# fails at: (.+)$/m.exec(script)?.[1];
    const name = /^# check: (.+)$/m.exec(script)?.[1] ?? checks[0];
    m = await openLesson(id);
    // A mistake that a busy host did not let finish is no mistake of the check.
    const { code } = await runScript(script, m.run);
    if (code === 124) console.log(`       ${basename(file, ".sh")} ran out of time before it was done, so ask again when the host is idle`);
    const result = await check(m, name.replace(/-/g, "_"));
    const at = result.stages.find((s) => !s.ok);
    say(at !== undefined && at.title.replace(/`/g, "") === stage?.replace(/`/g, ""), `${basename(file, ".sh")} fails at "${at?.title ?? result.error ?? "nothing: it passed"}": ${at?.message ?? ""}`);
    await m.stop();
  }
}
console.log(bad === 0 ? `\n${labs.length} labs pass` : `\n${bad} problems`);
process.exit(bad ? 1 : 0);
