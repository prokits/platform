/**
 * The toolbox: functions a learner wrote in one lab and imports in later ones with `from toolbox import forward`.
 *
 * A lab with `saves` stores each named function when it passes, under the function's name and the lesson it was
 * written in. A lab with `toolbox` gets a Python module called `toolbox` built for each run from those functions.
 * Where the learner has not written one yet, the course's own version stands in (course-toolbox.ts).
 *
 * The same name is written more than once as the course goes on: `forward()` is timed in 3.2 and counts encoder
 * ticks in 3.4. So versions are kept per lesson, and a lab gets the newest one from before its own lesson: lesson
 * 3.4 opens with the timed `forward()` failing, whether or not the learner has already finished 3.4.
 */

/** A function the course supplies when the learner has not written their own. */
export type CourseFunction = {
  name: string;
  /** The lesson whose lab writes it: "3.4". */
  lesson: string;
  source: string;
};

/** One of the learner's own functions, as the browser keeps it. */
export type SavedFunction = {
  source: string;
  /** The `id` of the lab that saved it. Missing when the learner made it by editing the course's version. */
  lab?: string;
  /** The text the lab saved, kept from the first time the learner edits it in the drawer, so the edits can be undone. */
  original?: string;
  /** Changed by hand in the toolbox drawer since it was saved. */
  edited?: boolean;
};

/** Everything saved: by function name, then by the lesson it was written in. */
export type SavedToolbox = { readonly [name: string]: { readonly [lesson: string]: SavedFunction } };

/** A function as one run gets it. */
export type ToolboxEntry = {
  name: string;
  /** The lesson this version comes from. Empty when it was saved outside a lesson. */
  lesson: string;
  source: string;
  /** True for the learner's own, false when the course's version stands in for one they have not finished. */
  own: boolean;
  /** The learner changed it in the drawer. */
  edited?: boolean;
  /** The lab asks for the course's version whatever the learner has (`courseToolbox`), so the console has nothing to say about it. */
  meant?: boolean;
};

/** Compare two lesson labels by their numbers: "3.4" comes before "3.10". No label sorts first. */
export function compareLessons(a: string, b: string): number {
  const one = a.split(".").map(Number);
  const two = b.split(".").map(Number);
  for (let i = 0; i < Math.max(one.length, two.length); i++) {
    const d = (one[i] || 0) - (two[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** The names a piece of code takes from the toolbox: `from toolbox import forward, turn as spin` gives forward and turn. */
export function toolboxImports(code: string): string[] {
  const names = new Set<string>();
  // One import can run over several lines inside brackets.
  for (const found of code.matchAll(/^[ \t]*from[ \t]+toolbox[ \t]+import[ \t]+(\([^)]*\)|[^\n#]*)/gm)) {
    for (const part of found[1].replace(/[()]/g, " ").split(",")) {
      const name = /^\s*([A-Za-z_]\w*)/.exec(part)?.[1];
      if (name) names.add(name);
    }
  }
  return [...names];
}

/** What a lab with `courseToolbox` gives its programs: the course's version of each function, for everybody. */
export function courseVersions(names: readonly string[], lesson: string | null, course: readonly CourseFunction[]): { entries: ToolboxEntry[]; missing: string[] } {
  const { entries, missing } = resolveToolbox(names, lesson, {}, course);
  return { entries: entries.map((entry) => ({ ...entry, meant: true })), missing };
}

/** Of `entries`, those a program needs to run: the functions it imports, the ones those import, and so on. */
export function toolboxNeeds<T extends { name: string; source: string }>(code: string, entries: readonly T[]): T[] {
  const needed = new Set<string>();
  const queue = toolboxImports(code);
  while (queue.length > 0) {
    const name = queue.shift()!;
    const entry = needed.has(name) ? undefined : entries.find((one) => one.name === name);
    if (!entry) continue;
    needed.add(name);
    queue.push(...toolboxImports(entry.source));
  }
  return entries.filter((entry) => needed.has(entry.name));
}

/** True when the code mentions the toolbox module at all. */
export function usesToolbox(code: string): boolean {
  return /^[ \t]*(?:from[ \t]+toolbox[ \t]+import|import[ \t]+toolbox)\b/m.test(code);
}

/**
 * Choose the version of each function a lab gets.
 *
 * `names` is the lab's `toolbox` list. A plain name means the newest version from a lesson before `lesson`; when
 * there is none that early, the one from `lesson` itself, then the oldest later one. "forward@3.2" asks for the
 * version of one lesson. Without a lesson (the playground) it is the learner's newest, or the course's newest.
 *
 * For the lesson chosen, the learner's own function is used when they have saved one, the course's otherwise.
 * A function that imports others from the toolbox brings them along. Names nobody has written come back in `missing`.
 */
export function resolveToolbox(names: readonly string[], lesson: string | null, saved: SavedToolbox, course: readonly CourseFunction[]): { entries: ToolboxEntry[]; missing: string[] } {
  const entries: ToolboxEntry[] = [];
  const missing: string[] = [];
  const done = new Set<string>();
  const queue = [...names];

  while (queue.length > 0) {
    const [name, pin] = queue.shift()!.trim().split("@");
    if (!name || done.has(name)) continue;
    done.add(name);

    const mine = saved[name] ?? {};
    const theirs = course.filter((one) => one.name === name);
    const lessons = [...new Set([...Object.keys(mine), ...theirs.map((one) => one.lesson)])].sort(compareLessons);
    let chosen: string | undefined;
    if (pin !== undefined) chosen = lessons.find((one) => compareLessons(one, pin) === 0);
    else if (lesson === null) chosen = Object.keys(mine).sort(compareLessons).pop() ?? lessons[lessons.length - 1];
    else {
      const earlier = lessons.filter((one) => compareLessons(one, lesson) < 0);
      chosen = earlier.pop() ?? lessons[0];
    }
    if (chosen === undefined) {
      missing.push(name);
      continue;
    }

    const own = mine[chosen];
    const fallback = theirs.find((one) => one.lesson === chosen);
    const entry: ToolboxEntry | null = own ? { name, lesson: chosen, source: own.source, own: true, ...(own.edited ? { edited: true } : {}) } : fallback ? { name, lesson: chosen, source: fallback.source, own: false } : null;
    if (!entry) {
      missing.push(name);
      continue;
    }
    entries.push(entry);
    queue.push(...toolboxImports(entry.source));
  }
  return { entries, missing };
}

/* -------------------------------------------------------------------------- */
/*  What the browser keeps                                                    */
/* -------------------------------------------------------------------------- */

const KEY = "setpoint:toolbox";
const EMPTY: SavedToolbox = {};

function parse(raw: string | null): SavedToolbox {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return EMPTY;
    const out: Record<string, Record<string, SavedFunction>> = {};
    for (const [name, versions] of Object.entries(value as Record<string, unknown>)) {
      if (!versions || typeof versions !== "object") continue;
      for (const [lesson, one] of Object.entries(versions as Record<string, unknown>)) {
        if (!one || typeof one !== "object" || typeof (one as SavedFunction).source !== "string") continue;
        (out[name] ??= {})[lesson] = one as SavedFunction;
      }
    }
    return out;
  } catch {
    return EMPTY;
  }
}

/** The learner's saved functions, for this browser. A store for `useSyncExternalStore`: `get` returns the same object until something changes. */
class ToolboxStore {
  private listeners = new Set<() => void>();
  private raw: string | null | undefined;
  private value: SavedToolbox = EMPTY;
  private listening = false;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (!this.listening && typeof window !== "undefined") {
      this.listening = true;
      // Another tab saved a function.
      window.addEventListener("storage", (event) => {
        if (event.key !== null && event.key !== KEY) return;
        this.raw = undefined;
        this.emit();
      });
    }
    return () => {
      this.listeners.delete(listener);
    };
  };

  get = (): SavedToolbox => {
    if (typeof window === "undefined") return EMPTY;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(KEY);
    } catch {
      // Storage is blocked: what was saved in this visit is still in memory.
      return this.value;
    }
    if (raw !== this.raw) {
      this.raw = raw;
      this.value = parse(raw);
    }
    return this.value;
  };

  /** What a page rendered on the server starts with. */
  empty = (): SavedToolbox => EMPTY;

  private write(next: Record<string, Record<string, SavedFunction>>): void {
    for (const name of Object.keys(next)) if (Object.keys(next[name]).length === 0) delete next[name];
    this.value = next;
    try {
      const raw = Object.keys(next).length === 0 ? null : JSON.stringify(next);
      if (raw === null) window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, raw);
      this.raw = raw;
    } catch {
      // Storage is full or blocked: the toolbox lasts until the page is closed.
      this.raw = undefined;
    }
    this.emit();
  }

  private copy(): Record<string, Record<string, SavedFunction>> {
    const out: Record<string, Record<string, SavedFunction>> = {};
    for (const [name, versions] of Object.entries(this.get())) out[name] = { ...versions };
    return out;
  }

  /** A lab passed: keep its function as the learner's version for that lesson. */
  save(name: string, lesson: string, source: string, lab?: string): void {
    const now = this.get()[name]?.[lesson];
    if (now && now.source === source && !now.edited) return;
    const next = this.copy();
    (next[name] ??= {})[lesson] = lab === undefined ? { source } : { source, lab };
    this.write(next);
  }

  /** The learner changed a function in the drawer. Editing the course's version makes it theirs. */
  edit(name: string, lesson: string, source: string): void {
    const now = this.get()[name]?.[lesson];
    if (now && now.source === source) return;
    const next = this.copy();
    const original = now ? (now.original ?? now.source) : undefined;
    if (original !== undefined && original === source) (next[name] ??= {})[lesson] = { source, ...(now?.lab !== undefined ? { lab: now.lab } : {}) };
    else (next[name] ??= {})[lesson] = { source, edited: true, ...(now?.lab !== undefined ? { lab: now.lab } : {}), ...(original !== undefined ? { original } : {}) };
    this.write(next);
  }

  /** Take the learner's edits back: the function as the lab saved it, or the course's version if they never passed that lab. */
  undoEdits(name: string, lesson: string): void {
    const now = this.get()[name]?.[lesson];
    if (!now?.edited) return;
    const next = this.copy();
    if (now.original !== undefined) next[name][lesson] = { source: now.original, ...(now.lab !== undefined ? { lab: now.lab } : {}) };
    else delete next[name][lesson];
    this.write(next);
  }

  /** Forget everything. For tests and for a "start the course again" button. */
  clear(): void {
    this.write({});
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

export const toolboxStore = new ToolboxStore();
