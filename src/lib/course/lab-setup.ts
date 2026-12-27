import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The script that makes the machine ready for a lesson: its lab/setup.sh, with what earlier lessons left behind put in
 * front. A reload of the page brings back the saved machine and the home directory and nothing else, so a lesson that
 * builds on earlier work names it in a line of its setup.sh:
 *
 *   # after: systemd/writing-a-service systemd/the-journal
 *
 * Each of those has a lab/leaves.sh, which does that work if it is not there already. They run in the order named.
 */
export function setupScript(content: string, id: string): string | undefined {
  const read = (item: string, name: string): string | undefined => {
    const path = join(content, item, "lab", name);
    return existsSync(path) ? readFileSync(path, "utf8") : undefined;
  };
  const own = read(id, "setup.sh");
  if (own === undefined) return undefined;
  const earlier = (/^# after: (.+)$/m.exec(own)?.[1] ?? "").split(/\s+/).filter(Boolean);
  const left = earlier.map((item) => {
    const text = read(item, "leaves.sh");
    if (text === undefined) throw new Error(`${id} comes after ${item}, which has no lab/leaves.sh`);
    return `(\n# What ${item} leaves behind\n${text}\n)\n`;
  });
  return left.join("") + own;
}
