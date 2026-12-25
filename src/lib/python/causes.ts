/**
 * Why a run failed, in a few words that other runs can share: what a report sorts its failed runs by
 * (docs/curriculum/widgets.md, W7). Pure, so the worker can work it out and tests can hold it.
 *
 * A failed run often has more than one thing wrong with it: a rover that catches a corner stops short of the dock, and
 * then the arm refuses. What counts is the first thing that went wrong, because that is the one to mend.
 */
import { DOCKING } from "@/lib/sim/stations";
import type { Facts } from "./checks";
import type { CheckResult, CheckSpec, LabError, RunCause } from "./types";

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The first thing that went wrong in a delivery. Null when nothing the lab knows of did. */
function deliveryTrouble(facts: Facts, error: LabError | undefined): RunCause | null {
  const m = facts.mounted;
  if (!m) return null;
  const found: RunCause[] = [];
  for (const { t, what } of m.roverTouches.slice(0, 1)) found.push({ t, text: `The rover touched ${what}` });
  for (const { t, what } of m.armTouches.slice(0, 1)) found.push({ t, text: what === "The arm touched the package" ? "A finger landed on the package" : what });
  if (m.fellAt !== null) found.push({ t: m.fellAt, text: "The package fell to the floor" });
  if (m.lockedAt !== null) found.push({ t: m.lockedAt, text: "The wheels were locked: the arm was out" });
  if (error?.type === "NotDocked") {
    const last = m.refused;
    const turned = last && last.off <= DOCKING.within && Math.abs(last.turn) > DOCKING.turn;
    found.push({ t: facts.programTime, text: turned ? "Not docked: facing the wrong way" : "Not docked: too far from the dock" });
  }
  // `sort` keeps the order above for things that happened at the same moment.
  return found.sort((a, b) => a.t - b.t)[0] ?? null;
}

/** Whether a sentence is about one run only, because it has that run's numbers in it. */
const numbered = (text: string): boolean => /\d|\{/.test(text);

/**
 * Why this run failed. Null for one that passed. `error` is what the program stopped on, `specs` and `checks` what the
 * lab asked of the run and how it did, in the same order.
 */
export function causeOf(facts: Facts, specs: readonly CheckSpec[], checks: readonly CheckResult[], error: LabError | undefined): RunCause | null {
  const missed = checks.findIndex((check) => !check.pass);
  if (!error && missed < 0) return null;
  const trouble = deliveryTrouble(facts, error);
  if (trouble) return trouble;
  // Nothing was touched and nothing fell: the fingers closed on nothing, and the rover went on without it.
  if (!error && facts.mounted?.place === "shelf" && facts.mounted.reaches.table) return { t: facts.mounted.reaches.table.t, text: "The package stayed on the shelf" };
  const t = facts.programTime;
  if (error) {
    // "NameError on line 7" is one run's, "The program stopped: NameError" is every run's that made the same mistake.
    const first = error.message.split(/(?<=[.!?])\s/)[0].replace(/[.]$/, "");
    return { t, text: numbered(first) ? `The program stopped: ${error.type}` : first };
  }
  const check = checks[missed];
  if (facts.mounted && facts.status === "time-limit") return { t, text: "Out of time" };
  const spec = specs[check.index] ?? specs[missed];
  const fail = spec?.type === "expr" ? spec.fail : undefined;
  if (fail !== undefined && !numbered(fail)) return { t: check.at ?? t, text: fail.replace(/[.]$/, "") };
  return { t: check.at ?? t, text: `Missed: ${capital(check.label)}` };
}
