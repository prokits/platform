import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parts } from "../machine/scripts";

/**
 * The script that makes the machine ready for a lesson: its lab/setup.sh, with what earlier lessons left behind put in
 * front. A reload of the page brings back the saved machine and the home directory and nothing else, so a lesson that
 * builds on earlier work names it in a line of its setup.sh:
 *
 *   # after: systemd/writing-a-service systemd/the-journal
 *
 * Each of those has a lab/leaves.sh, which does that work if it is not there already. They run in the order named. A
 * script can have parts for both machines (scripts.ts); the result has them too.
 *
 * A lesson that breaks some of that work on purpose (15.4) writes a file on gull when it has done so, and names it:
 *
 *   # once: /var/lib/course/restore/begun
 *
 * As long as this file is there, the scripts of the earlier lessons stay away. Otherwise they would repair, at the next
 * opening, what the learner is meant to repair.
 */
export function setupScript(content: string, id: string): string | undefined {
  const path = join(content, id, "lab/setup.sh");
  return existsSync(path) ? afterOthers(content, id, readFileSync(path, "utf8")) : undefined;
}

export function afterOthers(content: string, id: string, own: string): string {
  const earlier = (/^# after: (.+)$/m.exec(own)?.[1] ?? "").split(/\s+/).filter(Boolean);
  const once = /^# once: (\S+)$/m.exec(own)?.[1];
  const left = earlier.map((item) => {
    const path = join(content, item, "lab/leaves.sh");
    if (!existsSync(path)) throw new Error(`${id} comes after ${item}, which has no lab/leaves.sh`);
    const text = readFileSync(path, "utf8");
    return parts(text).map((part) => ({ ...part, text: `${once ? "[[ -n $BEGUN ]] || " : ""}(\n# What ${item} leaves behind\n${part.text}\n)\n` }));
  });
  if (left.length === 0) return own;
  if (once) left.unshift([{ on: "gull", text: `BEGUN=$([[ ! -e ${once} ]] || echo yes)\ntell BEGUN "$BEGUN"\n` }]);
  // Parts for the same machine that follow each other run in one go.
  let on = "gull";
  const script = left.flat().map((part) => {
    const mark = part.on === on ? "" : `# on: ${part.on}\n`;
    on = part.on;
    return mark + part.text;
  });
  return `${script.join("")}${on === "gull" ? "" : "# on: gull\n"}${own}`;
}
