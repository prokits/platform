/** What a lab's scripts say back. They mark their own lines with a leading 0x01 (lab/agent/lib.sh). */

import type { Probe, ProbeResult } from "./network";

export type Stage = { title: string; ok: boolean; message?: string };
export type CheckResult = { ok: boolean; stages: Stage[]; notes: string[]; error?: string };
/** A packet the page has to send for a check, what should come of it, and what to say if it does not. */
export type WantedProbe = { protocol: Probe["protocol"]; port: number; want: ProbeResult; message: string; stage: number };

export const functionName = (kind: "check" | "answer", name: string) => `${kind}_${name.replace(/-/g, "_")}`;

export function readCheck(text: string, code: number): CheckResult & { probes?: WantedProbe[] } {
  const stages: Stage[] = [];
  const probes: WantedProbe[] = [];
  const notes: string[] = [];
  const other: string[] = [];
  let failed = false;
  let finished = false;
  for (const line of text.split("\n")) {
    if (line[0] !== "\u0001") {
      if (line.trim()) other.push(line);
      continue;
    }
    const rest = line.slice(2);
    if (line[1] === "S") stages.push({ title: rest, ok: true });
    else if (line[1] === "N") notes.push(rest);
    else if (line[1] === "E") finished = true;
    else if (line[1] === "P") {
      const [, protocol, port, want, message] = /^(\w+) (\d+) (\w+) (.*)$/.exec(rest) ?? [];
      if (protocol) probes.push({ protocol, port: Number(port), want, message, stage: Math.max(0, stages.length - 1) } as WantedProbe);
    }
    else if (line[1] === "F") {
      failed = true;
      if (stages.length === 0) stages.push({ title: "", ok: true });
      Object.assign(stages[stages.length - 1], { ok: false, message: rest });
    }
  }
  if (failed) return { ok: false, stages, notes };
  if (finished) return { ok: true, stages, notes, ...(probes.length > 0 && { probes }) };
  const error =
    code === 124 ? "The machine took too long to answer. Try again." : code === 127 ? "This check is not available on this machine." : `The check stopped before its end. ${other.slice(-2).join(" ")}`.trim();
  return { ok: false, stages: stages.slice(0, -1), notes, error };
}
