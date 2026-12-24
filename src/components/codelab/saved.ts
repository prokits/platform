import type { LogRow } from "./log";

/**
 * What a code lab keeps in the browser, under `setpoint:codelab:<storageKey or id>`.
 *
 * The program and the run log belong to the key: two labs with the same `storageKey` are two views of one program,
 * and share its log. How far the learner has got belongs to the lab: runs that failed, hints opened, whether it has
 * been passed. The lab the record is named after (its `id` is the key) keeps those at the top, where a lab with no
 * `storageKey` has always kept them; every other lab under the key keeps its own in `others`, by its `id`. So passing
 * the first of two tasks never passes the second, and the second task's hints stay shut.
 */
export type Progress = { failed?: number; passed?: boolean; hints?: number };
export type Saved = Progress & { code?: string; log?: LogRow[]; others?: Record<string, Progress> };

export const STORAGE_PREFIX = "setpoint:codelab:";

export function readSaved(key: string): Saved | null {
  try {
    const raw = window.localStorage.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === "object" ? (value as Saved) : null;
  } catch {
    return null;
  }
}

const empty = (progress: Progress | undefined): boolean => !progress || (!progress.failed && !progress.passed && !progress.hints);

function writeSaved(key: string, saved: Saved): void {
  try {
    if (saved.code === undefined && empty(saved) && !saved.log?.length && !saved.others) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(saved));
  } catch {
    // Storage is full or blocked: the lab still works, it just will not remember.
  }
}

/** The progress of the lab called `id` in the record under `key`. */
export function progressIn(saved: Saved | null, key: string, id: string): Progress {
  if (!saved) return {};
  if (key === STORAGE_PREFIX + id) return { failed: saved.failed, passed: saved.passed, hints: saved.hints };
  const mine = saved.others?.[id];
  return mine && typeof mine === "object" ? mine : {};
}

/* ---- labs on one page that share a key ------------------------------------------------------------------------ */

const watchers = new Map<string, Set<() => void>>();

/** Be told when another lab on the page saves under this key. Returns how to stop. */
export function watchSaved(key: string, changed: () => void): () => void {
  let set = watchers.get(key);
  if (!set) watchers.set(key, (set = new Set()));
  set.add(changed);
  return () => {
    set.delete(changed);
    if (set.size === 0) watchers.delete(key);
  };
}

/**
 * Save one lab's part of the record: the program and the log as they stand, and this lab's own progress. What the
 * other labs under the key have kept is left as it was, and they are told the record has changed.
 *
 * A program that is this lab's own starter is not kept: the record then holds none, and each lab shows its own
 * starter. The exception is a program another lab put there that happens to read the same as this lab's starter
 * (the second task's starter is often the first task, solved): that one stays, or the first lab would lose it.
 */
export function saveLab(key: string, id: string, shared: { code: string; starter: string; log?: LogRow[] | "keep" }, progress: Progress, self: () => void): void {
  const before = readSaved(key) ?? {};
  const code = shared.code !== shared.starter || before.code === shared.code ? shared.code : undefined;
  // A lab with no run log of its own ("keep") leaves alone the one another lab under the key keeps.
  const next: Saved = { ...before, code, log: shared.log === "keep" ? before.log : shared.log };
  if (key === STORAGE_PREFIX + id) {
    next.failed = progress.failed;
    next.passed = progress.passed;
    next.hints = progress.hints;
  } else {
    const others = { ...(before.others ?? {}) };
    if (empty(progress)) delete others[id];
    else others[id] = progress;
    next.others = Object.keys(others).length > 0 ? others : undefined;
  }
  writeSaved(key, next);
  // Only a change to what is shared is news to the others.
  if (before.code === next.code && JSON.stringify(before.log ?? null) === JSON.stringify(next.log ?? null)) return;
  for (const changed of [...(watchers.get(key) ?? [])]) if (changed !== self) changed();
}

/* ---- the program that passed, for another lab to open with ------------------------------------------------------ */

/**
 * The last program of the learner's own that passed a lab, under `setpoint:passed:<lab id>`. It is kept apart from the
 * program in the editor, so what they try afterwards does not change it. `<CodeLab program={{ lab: "that-id" }}>` opens
 * with it.
 */
export const PASSED_PREFIX = "setpoint:passed:";

export function readPassing(id: string): string | null {
  try {
    const code = window.localStorage.getItem(PASSED_PREFIX + id);
    return code?.trim() ? code : null;
  } catch {
    return null;
  }
}

/** Keep the program that has just passed the lab called `id`, and tell the labs on this page that open with it. */
export function keepPassing(id: string, code: string): void {
  if (readPassing(id) === code) return;
  try {
    window.localStorage.setItem(PASSED_PREFIX + id, code);
  } catch {
    return;
  }
  for (const changed of [...(watchers.get(PASSED_PREFIX + id) ?? [])]) changed();
}
