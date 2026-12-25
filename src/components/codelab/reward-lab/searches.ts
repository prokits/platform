/**
 * What the reward lab keeps in the browser: the last search of each lab, so that a reload brings it back, and the list
 * of the searches made so far, which the labs of one lesson share. Plain data and pure functions, but for the reading
 * and writing itself.
 */
import { type RewardShape, SIM_VERSION, type SearchFound, type SearchRound } from "@/lib/python";
import type { RunKind } from "@/lib/python/reward-verdict";
import { type RunFacts, type SearchPlan, SettingsSearch } from "@/lib/sim/reward-search";

/* ---- one lab's last search -------------------------------------------------------------------------------------- */

export const SEARCH_PREFIX = "setpoint:search:";

/** What it takes to show a search again: what each run was worth and did. The settings are drawn again from the plan. */
export type KeptSearch = {
  /** The plan and the simulator it was made with. A search made with others is not shown again. */
  plan: string;
  code: string;
  /** One list per round. In full: the search is replayed from them. */
  scores: number[][];
  moved: number[][];
  /** Time, when it left the tape (-1: never), distance and turning of each run, rounded. */
  did: [number, number, number, number][][];
  climb: number[];
  shape: RewardShape | null;
  /** The solution was in the editor. */
  solution?: boolean;
};

const nameOf = (plan: SearchPlan): string => `${SIM_VERSION}:${JSON.stringify(plan)}`;
const short = (value: number): number => Math.round(value * 1000) / 1000;

export function keepSearch(plan: SearchPlan, code: string, rounds: readonly SearchRound[], found: SearchFound, solution: boolean): KeptSearch {
  return {
    plan: nameOf(plan),
    code,
    scores: rounds.map((round) => round.scores),
    moved: rounds.map((round) => round.facts.map((run) => run.moved)),
    did: rounds.map((round) => round.facts.map((run) => [short(run.time), run.left === null ? -1 : short(run.left), short(run.distance), short(run.turned)])),
    climb: found.climb,
    shape: found.shape,
    ...(solution ? { solution: true } : {}),
  };
}

/** The rounds of a kept search and what it found, or null when it was made with another plan or cannot be read. The ways are not in it: see `driveRound`. */
export function openSearch(kept: KeptSearch | null, plan: SearchPlan): { rounds: SearchRound[]; found: SearchFound } | null {
  if (!kept || kept.plan !== nameOf(plan) || kept.scores?.length !== plan.rounds || kept.did?.length !== plan.rounds || kept.moved?.length !== plan.rounds) return null;
  const search = new SettingsSearch(plan);
  const rounds: SearchRound[] = [];
  for (let round = 0; round < plan.rounds; round++) {
    const scores = kept.scores[round];
    if (scores?.length !== plan.pop || kept.did[round]?.length !== plan.pop || kept.moved[round]?.length !== plan.pop) return null;
    const settings = search.ask();
    const facts = kept.did[round].map(([time, left, distance, turned], i): RunFacts => ({ time, left: left < 0 ? null : left, distance, moved: kept.moved[round][i], turned }));
    rounds.push({ type: "round", runId: 0, round, settings, scores, facts, ways: [] });
    search.tell(scores, kept.moved[round]);
  }
  const { best } = search;
  if (!best) return null;
  return { rounds, found: { settings: best.settings, score: best.score, round: best.round, index: best.index, facts: rounds[best.round].facts[best.index], climb: kept.climb ?? [], shape: kept.shape ?? null } };
}

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === "object" ? (value as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: the lab still works, it just will not remember.
  }
}

export const readSearch = (id: string): KeptSearch | null => read<KeptSearch>(SEARCH_PREFIX + id);
export const writeSearch = (id: string, kept: KeptSearch): void => write(SEARCH_PREFIX + id, kept);

/* ---- the list --------------------------------------------------------------------------------------------------- */

export const LIST_PREFIX = "setpoint:searches:";
/** Searches listed, newest first. */
export const LIST_LIMIT = 6;

/** One search in the list: the reward's first line, and what the best run did. */
export type SearchRow = {
  /** The lab it was made in. */
  lab: string;
  /** The whole program, to tell the same search made again. */
  code: string;
  /** The first line of the reward's body. */
  line: string;
  kind: RunKind;
  /** "Crawled at 0.10 m/s". */
  did: string;
  score: number;
  passed: boolean;
  /** Where the best rover went, in whole centimetres: x, y, x, y ... */
  way: number[];
};

/** The first line `reward` runs: not its name, a comment, an empty line, or one that only prints. */
export function firstLine(code: string): string {
  const lines = code.split("\n");
  const start = lines.findIndex((line) => /^\s*def\s+reward\b/.test(line));
  if (start < 0) return "";
  const same = lines[start].slice(lines[start].indexOf(":") + 1).replace(/#.*$/, "").trim();
  if (same && lines[start].includes(":")) return same;
  for (const line of lines.slice(start + 1)) {
    const text = line.replace(/\s+#.*$/, "").trim();
    if (text !== "" && !text.startsWith("#") && !text.startsWith("print(")) return text;
  }
  return "";
}

/** The list with a new search on top. The same program searched again takes the place of its older row. */
export function addSearch(rows: readonly SearchRow[], row: SearchRow): SearchRow[] {
  const same = (other: SearchRow): boolean => other.code.trim() === row.code.trim();
  return [row, ...rows.filter((other) => !same(other))].slice(0, LIST_LIMIT);
}

const listeners = new Map<string, Set<() => void>>();
const lists = new Map<string, SearchRow[]>();
const NONE: SearchRow[] = [];

/** The list kept under this name. The same array until it changes. */
export function readList(name: string): SearchRow[] {
  let rows = lists.get(name);
  if (!rows) {
    const stored = read<SearchRow[]>(LIST_PREFIX + name);
    rows = Array.isArray(stored) ? stored.filter((row) => typeof row?.code === "string" && Array.isArray(row.way)) : NONE;
    lists.set(name, rows);
  }
  return rows;
}

export function writeList(name: string, rows: SearchRow[]): void {
  lists.set(name, rows);
  write(LIST_PREFIX + name, rows);
  for (const listener of [...(listeners.get(name) ?? [])]) listener();
}

export function watchList(name: string, listener: () => void): () => void {
  let set = listeners.get(name);
  if (!set) listeners.set(name, (set = new Set()));
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}
