/**
 * Running a lesson's lab scripts, for the page (machine.ts) and for the tests (lab/test.mjs) alike.
 *
 * A script belongs to gull unless it says otherwise. From chapter 11 on a script can have parts for both computers:
 *
 *   # on: desk
 *   as "$L" ssh-keygen -q -t ed25519 -N '' -f "$HOME_L/.ssh/id_ed25519"
 *   tell KEY "$(cat "$HOME_L/.ssh/id_ed25519.pub")"
 *   # on: gull
 *   echo "$KEY" >> "$HOME_L/.ssh/authorized_keys"
 *
 * The parts run one after the other, each on its machine. What one part `tell`s, the later ones have as a variable. A
 * lesson with a part for desk in any of its scripts has both machines switched on.
 *
 * A line `# restart` in a reference or a mistake restarts gull there, for work that only shows after a start (chapter 19).
 */
import type { AgentAnswer } from "./agent";
import { type CheckResult, functionName, readCheck } from "./checks";
import type { Probe, ProbeResult } from "./network";
import type { Host } from "./states";

/** The scripts of one lesson, read from its lab/ folder, and the helpers they share (lab/agent/lib.sh). */
export type LabFiles = { id: string; lib: string; setup?: string; checks?: string; reference?: string };
export type Run = (on: Host, script: string, options?: { input?: string; seconds?: number }) => Promise<AgentAnswer>;
export type Part = { on: Host; text: string; restart?: true };

export const ADDRESS: Record<Host, string> = { gull: "10.20.0.2", desk: "10.20.0.3" };
const FOLDER = "/usr/local/lib/course";
const HELPERS = `. ${FOLDER}/lib.sh`;
const HOME = "/home/learner";

export function parts(script: string): Part[] {
  const found: Part[] = [];
  let on: Host = "gull";
  let lines: string[] = [];
  const end = () => {
    // Comments alone do nothing, and need no machine.
    if (lines.some((line) => line.trim() && !line.trim().startsWith("#"))) found.push({ on, text: `${lines.join("\n")}\n` });
    lines = [];
  };
  for (const line of script.split("\n")) {
    const mark = /^# (?:on: (gull|desk)|restart)\s*$/.exec(line);
    if (!mark) {
      lines.push(line);
      continue;
    }
    end();
    if (mark[1]) on = mark[1] as Host;
    else found.push({ on: "gull", text: "", restart: true });
  }
  end();
  return found;
}

/** The computers of a lesson. A line "# on: desk" with nothing under it is enough to have desk on. */
export const hostsOf = (files: Pick<LabFiles, "setup" | "checks" | "reference"> | null): Host[] =>
  files && [files.setup, files.checks, files.reference].some((text) => text && /^# on: desk\s*$/m.test(text)) ? ["gull", "desk"] : ["gull"];

const quote = (text: string) => `'${text.replace(/'/g, `'\\''`)}'`;

/** What the parts have told so far, as assignments for the next one. */
class Told {
  private readonly values = new Map<string, string>();
  read(text: string): void {
    for (const [, name, value] of text.matchAll(/^\u0001V(\w+) ([\w+/=]*)$/gm)) {
      this.values.set(name, new TextDecoder().decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0))));
    }
  }
  get script(): string {
    return [...this.values].map(([name, value]) => `${name}=${quote(value)}\n`).join("");
  }
}

/** Restart gull in good order, and wait until it answers again. */
async function restart(run: Run): Promise<void> {
  const boot = async () => (await run("gull", "cat /proc/sys/kernel/random/boot_id")).text;
  const before = await boot();
  const end = Date.now() + 240_000;
  // The reply may be lost with the machine.
  await run("gull", "systemctl reboot").catch(() => {});
  while ((await boot().catch(() => before)) === before) {
    if (Date.now() > end) throw new Error("gull did not come back from its restart.");
    await new Promise((ok) => setTimeout(ok, 300));
  }
}

/** Run a script with its parts in order. It stops at the first part that fails. */
export async function runScript(script: string, run: Run, seconds = 90): Promise<{ code: number; text: string }> {
  const told = new Told();
  let text = "";
  for (const part of parts(script)) {
    if (part.restart) {
      await restart(run);
      continue;
    }
    const answer = await run(part.on, `${HELPERS}; cd ${HOME}\n${told.script}cat > /run/part.sh; . /run/part.sh`, { input: part.text, seconds });
    text += answer.text;
    if (answer.code !== 0) return { code: answer.code, text };
    told.read(answer.text);
  }
  return { code: 0, text };
}

/** Put a lesson's helpers and checks on its machines, and do what has to be done before the learner starts. */
export async function placeLab(files: LabFiles, run: Run): Promise<{ code: number; text: string }> {
  const folder = `${FOLDER}/items/${files.id}`;
  for (const on of hostsOf(files)) {
    await run(on, `cat > ${FOLDER}/lib.sh; mkdir -p ${folder}`, { input: files.lib });
    const checks = checksFor(files, on);
    if (checks) await run(on, `cat > ${folder}/checks.sh`, { input: checks });
  }
  return files.setup ? runScript(files.setup, run, 60) : { code: 0, text: "" };
}

const checksFor = (files: LabFiles, on: Host) =>
  parts(files.checks ?? "")
    .filter((part) => part.on === on)
    .map((part) => part.text)
    .join("");

/** The machines whose part of checks.sh has this function, in the order of the file. */
function having(files: LabFiles, call: string): Host[] {
  const found = parts(files.checks ?? "").filter((part) => new RegExp(`^${call}\\(\\)`, "m").test(part.text));
  return [...new Set(found.map((part) => part.on))];
}

const load = (files: LabFiles) => `${HELPERS}; . ${FOLDER}/items/${files.id}/checks.sh || exit 127`;

/**
 * Run a check. One that has a part on both machines runs on one after the other, as long as nothing fails. Packets from
 * the stranger on the network (`probe` in lib.sh) are sent after the part that asks for them.
 */
export async function runCheck(files: LabFiles, name: string, run: Run, probe: (what: Probe) => Promise<ProbeResult>): Promise<CheckResult> {
  const call = functionName("check", name);
  const hosts = having(files, call);
  const all: CheckResult = { ok: true, stages: [], notes: [] };
  if (hosts.length === 0) return { ...all, ok: false, error: "This check is not available on this machine." };
  const told = new Told();
  for (const on of hosts) {
    const answer = await run(on, `${load(files)}\n${told.script}${call}; printf '\\001E\\n'`, { seconds: 30 });
    told.read(answer.text);
    const { probes = [], ...part } = readCheck(answer.text, answer.code);
    const before = all.stages.length;
    all.stages.push(...part.stages);
    all.notes.push(...part.notes);
    if (!part.ok) return { ...all, ok: false, error: part.error };
    for (const { protocol, port, want, message, stage } of probes) {
      const got = await probe({ from: "10.20.0.66", to: ADDRESS[on], protocol, port });
      if (got === want) continue;
      const stages = all.stages.slice(0, before + stage + 1);
      stages[stages.length - 1] = { ...stages[stages.length - 1], ok: false, message };
      return { ok: false, stages, notes: [] };
    }
  }
  return all;
}

/** The right answer to a question about the machine, worked out on it, and the function that did. */
export async function runAnswer(files: LabFiles, name: string, run: Run): Promise<{ value: string; code: string }> {
  const call = functionName("answer", name);
  const [on] = having(files, call);
  const answer = on && (await run(on, `${load(files)}; ${call}; printf '\\n\\001'; declare -f ${call}`));
  if (!answer || answer.code !== 0) throw new Error("This question is not available on this machine.");
  const [value, code = ""] = answer.text.split("\n\u0001");
  return { value: value.trim(), code: code.trim() };
}
