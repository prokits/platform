#!/usr/bin/env node
/**
 * Test every lab: its checks must fail on the machine as the learner finds it, pass after its reference solution, and
 * fail at the named stage after each mistake.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/test.mjs                       every lab
 *   node --import ./scripts/ts-hooks.mjs lab/test.mjs command-line/first-commands
 *
 * A file in lab/mistakes/ starts with "# fails at: TITLE OF THE STAGE", and, when a lab has more than one check,
 * "# check: NAME".
 */
import { existsSync, globSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { readCheck } from "../src/lib/machine/checks.ts";
import { machineFor } from "../src/lib/machine/states.ts";
import { LAB, openLab, restore, runScript } from "./harness.mjs";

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

/** A machine as the learner finds it, with this lesson's files in place. */
async function fresh(id) {
  const m = await restore(machineFor(id));
  await openLab(m, id);
  return m;
}

async function check(m, id, name) {
  const answer = await m.engine.run(`. /usr/local/lib/course/lib.sh; . /usr/local/lib/course/items/${id}/checks.sh; check_${name}; printf '\\001E\\n'`, { seconds: 30 });
  return readCheck(answer.text, answer.code);
}

for (const id of labs) {
  console.log(id);
  const folder = join(content, id, "lab");
  const text = readFileSync(join(folder, "checks.sh"), "utf8");
  const checks = [...text.matchAll(/^check_(\w+)\(\)/gm)].map((match) => match[1]);
  const answers = [...text.matchAll(/^answer_(\w+)\(\)/gm)].map((match) => match[1]);

  let m = await fresh(id);
  for (const name of answers) {
    const { text: value, code } = await m.engine.run(`. /usr/local/lib/course/lib.sh; . /usr/local/lib/course/items/${id}/checks.sh; answer_${name}`);
    say(code === 0 && value.trim() !== "", `answer ${name}: ${value.trim().split("\n")[0].slice(0, 80)}`);
  }
  for (const name of checks) {
    const start = await check(m, id, name);
    const at = start.stages.find((s) => !s.ok);
    say(!start.ok && !start.error, `check ${name} fails on the starting state${at ? `: ${at.message}` : (start.error ?? "")}`);
  }
  if (checks.length > 0) {
    if (!existsSync(join(folder, "reference.sh"))) say(false, "there is no reference.sh");
    else {
      const { code, text: out } = await m.engine.run(". /usr/local/lib/course/lib.sh; cd /home/learner; cat > /run/reference.sh; . /run/reference.sh", { input: readFileSync(join(folder, "reference.sh"), "utf8"), seconds: 90 });
      say(code === 0, `the reference runs${code === 0 ? "" : ` (exit ${code}: ${out.trim().slice(-300)})`}`);
      for (const name of checks) {
        const end = await check(m, id, name);
        say(end.ok, `check ${name} passes after the reference${end.ok ? "" : `: ${end.error ?? end.stages.at(-1)?.message}`}`);
      }
    }
  }
  await m.stop();

  // What later lessons get in place of the learner's own work must be work that passes, and must be safe to run again.
  if (existsSync(join(folder, "leaves.sh"))) {
    m = await fresh(id);
    for (const time of ["once", "twice"]) {
      const begun = Date.now();
      const { code, text: out } = await m.engine.run(". /usr/local/lib/course/lib.sh; cat > /run/leaves.sh; . /run/leaves.sh", { input: readFileSync(join(folder, "leaves.sh"), "utf8"), seconds: 90 });
      say(code === 0, `leaves.sh runs ${time}, ${((Date.now() - begun) / 1000).toFixed(1)} s${code === 0 ? "" : ` (exit ${code}: ${out.trim().slice(-300)})`}`);
    }
    for (const name of checks) {
      const end = await check(m, id, name);
      say(end.ok, `check ${name} passes after leaves.sh${end.ok ? "" : `: ${end.error ?? end.stages.at(-1)?.message}`}`);
    }
    await m.stop();
  }

  const mistakes = existsSync(join(folder, "mistakes")) ? readdirSync(join(folder, "mistakes")).filter((f) => f.endsWith(".sh")) : [];
  for (const file of mistakes) {
    const script = readFileSync(join(folder, "mistakes", file), "utf8");
    const stage = /^# fails at: (.+)$/m.exec(script)?.[1];
    const name = /^# check: (.+)$/m.exec(script)?.[1] ?? checks[0];
    m = await fresh(id);
    await runScript(m, script);
    const result = await check(m, id, name.replace(/-/g, "_"));
    const at = result.stages.find((s) => !s.ok);
    say(at !== undefined && at.title.replace(/`/g, "") === stage?.replace(/`/g, ""), `${basename(file, ".sh")} fails at "${at?.title ?? result.error ?? "nothing: it passed"}": ${at?.message ?? ""}`);
    await m.stop();
  }
}
console.log(bad === 0 ? `\n${labs.length} labs pass` : `\n${bad} problems`);
process.exit(bad ? 1 : 0);
