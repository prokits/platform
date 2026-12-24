/** How a run in several cases says how it did. Plain text, so that the words are tested without a browser. */
import { type StateTone, STATE_TONES } from "@/components/robot/state-machine/model";
import type { CheckSpec, LabResult } from "@/lib/python";

/** "Passed in both cases", "Passed on all 3 tracks": how a run that passed says how many. */
export function casesPassed(good: number, total: number, noun?: string): string {
  const many = noun ? `${noun.toLowerCase()}s` : "cases";
  const where = noun ? "on" : "in";
  if (good < total) return `Passed ${where} ${good} of ${total} ${many}`;
  return total === 1 ? "Passed" : total === 2 ? `Passed ${where} both ${many}` : `Passed ${where} all ${total} ${many}`;
}

/** "1 of 3 tracks passed.": how a run that did not pass says how many did. */
export function casesMissed(good: number, total: number, noun?: string): string {
  const one = noun ? noun.toLowerCase() : "case";
  return `${good} of ${total} ${total === 1 ? one : `${one}s`} passed.`;
}

/** What a case did when a check of this kind did not hold, for "1 room ...". The rest are named by their labels. */
const DID: Partial<Record<CheckSpec["type"], string>> = {
  "no-falls": "ended in a fall",
  "never-stuck": "got stuck",
  "no-collisions": "hit something",
  "stays-on-line": "left the tape",
};

/**
 * "1 room ended in a fall. 2 rooms got stuck.": the checks no case may fail that did not hold, each with the number
 * of cases it did not hold in. Empty when there were none.
 */
export function brokenLine(broken: LabResult["broken"], noun?: string): string {
  const one = noun ? noun.toLowerCase() : "case";
  const counts = new Map<string, number>();
  for (const { check, type } of broken ?? []) {
    const did = DID[type] ?? `did not pass “${check.label}”`;
    counts.set(did, (counts.get(did) ?? 0) + 1);
  }
  return [...counts].map(([did, n]) => `${n} ${n === 1 ? one : `${one}s`} ${did}.`).join(" ");
}

/** The colours a replay link carries for a lab's states: only names of colours the lanes have. */
export function stateColours(given: Readonly<Record<string, string>> | undefined): Record<string, StateTone> | undefined {
  if (!given) return undefined;
  const known = Object.entries(given).filter((entry): entry is [string, StateTone] => (STATE_TONES as readonly string[]).includes(entry[1]));
  return known.length > 0 ? Object.fromEntries(known) : undefined;
}
