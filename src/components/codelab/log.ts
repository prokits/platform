/**
 * The run log: one row per run of a lab with `log`, holding the values the learner is tuning and how the run did.
 * Everything here is plain data and pure functions, so the rules can be tested without a page.
 */
import type { LabResult, LoggedValue } from "@/lib/python";

/** One check of the run, in a few words: "settled by 2.0 s", "laps 11.7 s and 11.4 s". */
export type LogResult = { pass: boolean; text: string };

export type LogRow = {
  /** The logged variables as the program left them. */
  values: Record<string, LoggedValue>;
  /** One entry per check of the case the row describes. Empty when the run ended in an error. */
  results: LogResult[];
  /** The whole run passed: every case, not only the one described. */
  passed: boolean;
  /** The case the results are from, in a lab with several. */
  world?: string;
  /** A project run (a race), or practice in a lab that has one. */
  run?: "project" | "practice";
};

/** Rows kept, newest first. */
export const LOG_LIMIT = 20;

/** Said under the log when the learner has stopped changing one thing at a time. */
export const CHURN_NOTE = "Your last 3 runs each changed more than one number.";

/** A logged value as Python would write it, for putting back into the program. */
export function pythonValue(value: LoggedValue): string {
  if (typeof value === "boolean") return value ? "True" : "False";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "0";
  return JSON.stringify(value);
}

/** A logged value as the row shows it: a number without a tail of digits. */
export function shownValue(value: LoggedValue): string {
  if (typeof value === "boolean") return value ? "True" : "False";
  if (typeof value === "number") return String(Number(value.toPrecision(6)));
  return value.length > 14 ? `${value.slice(0, 13)}…` : value;
}

/**
 * The row a finished run adds, or null for a run that has nothing to log: stopped by hand, never started, or with
 * none of the logged names set. A check without a short form of its own is named by its label.
 */
export function rowOf(result: LabResult, names: readonly string[]): LogRow | null {
  if (result.status === "stopped" || result.status === "unavailable" || result.status === "killed") return null;
  const logged = result.logged ?? {};
  const values: Record<string, LoggedValue> = {};
  for (const name of names) if (logged[name] !== undefined) values[name] = logged[name];
  if (Object.keys(values).length === 0) return null;
  const results = result.status === "error" ? [] : result.checks.map((check) => ({ pass: check.pass, text: check.short ?? check.label }));
  return {
    values,
    results,
    passed: result.passed,
    ...(result.world ? { world: result.world } : {}),
    ...(result.run ? { run: result.run } : {}),
  };
}

const sameRow = (a: LogRow, b: LogRow): boolean => JSON.stringify([a.values, a.results, a.world ?? "", a.run ?? ""]) === JSON.stringify([b.values, b.results, b.world ?? "", b.run ?? ""]);

/** The log with a new row on top. Running the same program again adds nothing; the oldest rows fall off the end. */
export function addRow(rows: readonly LogRow[], row: LogRow): LogRow[] {
  if (rows.length > 0 && sameRow(rows[0], row)) return [...rows];
  return [row, ...rows].slice(0, LOG_LIMIT);
}

/** How many logged values differ between two rows. A value one row lacks counts as changed. */
export function changes(a: LogRow, b: LogRow, names: readonly string[]): number {
  return names.filter((name) => a.values[name] !== b.values[name]).length;
}

/** True when each of the last three runs changed more than one logged value from the run before it. */
export function churning(rows: readonly LogRow[], names: readonly string[]): boolean {
  if (names.length < 2 || rows.length < 4) return false;
  for (let i = 0; i < 3; i++) if (changes(rows[i], rows[i + 1], names) < 2) return false;
  return true;
}

/**
 * The program with a row's values put back: each logged name's top-level assignment gets the row's value.
 * A comment after the value stays. A name the program no longer sets at the top level is left alone.
 */
export function restoreValues(code: string, values: Record<string, LoggedValue>): string {
  return code
    .split("\n")
    .map((line) => {
      const match = /^([A-Za-z_]\w*)(\s*=\s*)(?!=)([^#\n]*?)(\s*(?:#.*)?)$/.exec(line);
      if (!match || values[match[1]] === undefined) return line;
      return `${match[1]}${match[2]}${pythonValue(values[match[1]])}${match[4]}`;
    })
    .join("\n");
}

/** One name's top-level value as the program text gives it, when it is a plain number, True, False or a quoted word. */
function literal(text: string): LoggedValue | null {
  const trimmed = text.trim();
  if (trimmed === "True") return true;
  if (trimmed === "False") return false;
  if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(trimmed)) return Number(trimmed);
  const quoted = /^(["'])(.*)\1$/.exec(trimmed);
  return quoted ? quoted[2] : null;
}

/**
 * The logged names' values as the program text has them now, as a key to compare with a row's (`rowKey`).
 * A name set to anything but a plain value counts as unknown, so no row matches it.
 */
export function valuesIn(code: string, names: readonly string[]): string {
  const found = new Map<string, LoggedValue | null>();
  for (const line of code.split("\n")) {
    const match = /^([A-Za-z_]\w*)\s*=(?!=)([^#\n]*)/.exec(line);
    if (match && names.includes(match[1])) found.set(match[1], literal(match[2]));
  }
  return JSON.stringify(names.map((name) => found.get(name) ?? null));
}

/** A row's values as a key, in the order the lab names them. */
export function rowKey(row: LogRow, names: readonly string[]): string {
  return JSON.stringify(names.map((name) => row.values[name] ?? null));
}

/** Rows read back from the browser's storage: anything that is not a row is dropped. */
export function readRows(value: unknown): LogRow[] {
  if (!Array.isArray(value)) return [];
  const rows: LogRow[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Partial<LogRow>;
    if (!row.values || typeof row.values !== "object" || !Array.isArray(row.results)) continue;
    rows.push({
      values: row.values,
      results: row.results.filter((one): one is LogResult => Boolean(one) && typeof one.text === "string").map((one) => ({ pass: one.pass === true, text: one.text })),
      passed: row.passed === true,
      ...(typeof row.world === "string" && row.world ? { world: row.world } : {}),
      ...(row.run === "project" || row.run === "practice" ? { run: row.run } : {}),
    });
  }
  return rows.slice(0, LOG_LIMIT);
}
