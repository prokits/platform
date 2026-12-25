/**
 * What many runs of one program add up to (docs/curriculum/widgets.md, W7, "Report"): how many went well, how far such a
 * rate can wander, and the failures sorted by cause. Pure: the widgets draw it, the tests hold it.
 */
import type { Recording } from "./recording";
import type { ToolboxEntry } from "./toolbox";

/** How one run came out, in as much as a report keeps of it. */
export type RunNote = {
  passed: boolean;
  /** Why it failed, in words that other runs share. */
  cause?: string;
  /** When that went wrong, s. */
  at?: number;
};

/** How a finished run came out. Null for one that was stopped, or that Python never started. */
export function runNote(take: Recording | null | undefined): RunNote | null {
  const outcome = take?.outcome;
  if (!outcome || outcome.status === "stopped" || outcome.status === "unavailable") return null;
  const passed = (outcome.status === "ok" || outcome.status === "time-limit") && outcome.checks.every((check) => check.pass);
  if (passed) return { passed };
  // Without a cause from the worker, the first check that failed says it.
  const cause = outcome.cause?.text ?? outcome.error?.title ?? outcome.checks.find((check) => !check.pass)?.label ?? "Did not pass";
  return { passed, cause, at: outcome.cause?.t };
}

/** The colours causes are told apart by. Green and red say how a run went, so they are not among them. */
export const CAUSE_TONES = ["orange", "violet", "cyan", "pink", "blue", "yellow"] as const;
export type CauseTone = (typeof CAUSE_TONES)[number];

export type CauseGroup = {
  cause: string;
  /** "A", "B" and so on: what its tiles carry beside the colour. */
  letter: string;
  tone: CauseTone;
  /** The runs that failed of it, by their place in the batch. */
  runs: number[];
};

export type RunReport = {
  /** Runs asked for, runs that have ended, and runs that went well. */
  total: number;
  done: number;
  good: number;
  /** good ÷ done, in whole points. 0 while none have ended. */
  percent: number;
  /** √(p(1 − p) ÷ n) in whole points. Null when every run went well, or none did: the rule says nothing there. */
  give: number | null;
  /** The causes of failure, the commonest first. */
  groups: CauseGroup[];
};

/**
 * `known` are the causes that already have a letter and a colour, in order: a report that is compared with an earlier one
 * keeps the earlier one's, so that "A" is the same trouble in both.
 */
export function reportOf(notes: readonly (RunNote | null)[], known: readonly string[] = []): RunReport {
  const runs = new Map<string, number[]>();
  notes.forEach((note, i) => {
    if (!note || note.passed) return;
    const cause = note.cause ?? "Did not pass";
    runs.set(cause, [...(runs.get(cause) ?? []), i]);
  });
  const sorted = [...runs].sort((a, b) => b[1].length - a[1].length || a[1][0] - b[1][0]);
  const names = causeOrder(sorted.map(([cause]) => cause), known);
  const ended = notes.filter((note) => note !== null);
  const good = ended.filter((note) => note.passed).length;
  const p = ended.length > 0 ? good / ended.length : 0;
  return {
    total: notes.length,
    done: ended.length,
    good,
    percent: Math.round(p * 100),
    give: good === 0 || good === ended.length ? null : Math.round(Math.sqrt((p * (1 - p)) / ended.length) * 100),
    groups: sorted.map(([cause, list]) => ({ cause, ...badgeOf(names.indexOf(cause)), runs: list })),
  };
}

/** The causes that have a letter already, and after them the new ones. */
export function causeOrder(causes: readonly string[], known: readonly string[] = []): string[] {
  return [...known, ...causes.filter((cause) => !known.includes(cause))];
}

export function badgeOf(index: number): { letter: string; tone: CauseTone } {
  return { letter: String.fromCharCode(65 + (index % 26)), tone: CAUSE_TONES[index % CAUSE_TONES.length] };
}

/** "55%, give or take 11 points", "no failures in 20 runs". Empty before any run has ended. */
export function rateText(report: RunReport, noun = "run"): string {
  if (report.done === 0) return "";
  if (report.give !== null) return `${report.percent}%, give or take ${report.give} ${report.give === 1 ? "point" : "points"}`;
  const runs = `${report.done} ${report.done === 1 ? noun : `${noun}s`}`;
  return report.good > 0 ? `no failures in ${runs}` : `none in ${runs}`;
}

/* ---- before and after ------------------------------------------------------------------------------------------- */

/** The same runs before a change to the program and after it: which came good, and which went bad. Null when they are not the same runs. */
export function changesOf(before: readonly (RunNote | null)[], after: readonly (RunNote | null)[]): { won: number[]; lost: number[] } | null {
  if (before.length !== after.length || before.some((note) => !note) || after.some((note) => !note)) return null;
  const won: number[] = [];
  const lost: number[] = [];
  after.forEach((note, i) => {
    if (note!.passed === before[i]!.passed) return;
    (note!.passed ? won : lost).push(i);
  });
  return { won, lost };
}

/** "5 won back, none lost." */
export function changesText({ won, lost }: { won: number[]; lost: number[] }): string {
  if (won.length === 0 && lost.length === 0) return "The same ones failed.";
  return `${won.length === 0 ? "None" : won.length} won back, ${lost.length === 0 ? "none" : lost.length} lost.`;
}

/* ---- what the browser keeps of a report --------------------------------------------------------------------------- */

/**
 * Enough to put a report back on the page after a reload, and to run any one of its runs again: the program as it was,
 * the toolbox functions it ran with, and how each run came out.
 */
export type KeptReport = {
  /** The runs, by name. A report is only shown again over the same ones. */
  labels: string[];
  /** The numbers the runs were drawn by, when they were drawn. */
  seeds?: number[];
  /** Empty for a new draw that has not been run. */
  notes: RunNote[];
  code: string;
  toolbox?: ToolboxEntry[];
  usedSolution?: boolean;
  /** Causes in the order they were given their letters. */
  known: string[];
  /** The same runs with the program before its last change. */
  before?: RunNote[];
};

/** What decides how a program runs: its own text and the toolbox functions it brings in. */
const programOf = (one: Pick<KeptReport, "code" | "toolbox">): string => JSON.stringify([one.code, (one.toolbox ?? []).map((entry) => [entry.name, entry.source])]);

/** Whether a report is about this program, toolbox functions included, or about one that has been changed since. */
export const sameProgram = (kept: KeptReport, now: Pick<KeptReport, "code" | "toolbox">): boolean => programOf(kept) === programOf(now);

/**
 * The record after a batch has run: `last` is what was kept before. The same runs with another program make the last
 * report the "before" of this one; the same program again changes nothing.
 */
export function keepReport(last: KeptReport | null, now: Omit<KeptReport, "known" | "before">): KeptReport {
  const same = last !== null && last.notes.length > 0 && last.labels.join("\n") === now.labels.join("\n");
  const before = !same ? undefined : programOf(last) === programOf(now) ? last.before : last.notes;
  const known = same ? last.known : [];
  return { ...now, known: causeOrder(reportOf(now.notes, known).groups.map((group) => group.cause), known), ...(before ? { before } : {}) };
}

/** A record read back from the browser. Null when it is not one. */
export function readReport(raw: string | null): KeptReport | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<KeptReport> | null;
    if (!value || typeof value.code !== "string" || !Array.isArray(value.labels) || !Array.isArray(value.notes) || !Array.isArray(value.known)) return null;
    if (value.notes.length !== 0 && value.notes.length !== value.labels.length) return null;
    return value as KeptReport;
  } catch {
    return null;
  }
}
