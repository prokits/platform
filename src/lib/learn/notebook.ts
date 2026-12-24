import type { Way } from "./corridors";
import type { Outcome } from "./corridor";
import { type Network, INPUTS, KNOBS, WIDTH } from "./network";
import { type Examples, type LapSession, type Stretch, type TakeoverSession, quantile } from "./session";
import type { TestResult } from "./tests";

/**
 * What a learner has made with a `<TeachRecorder>`: the driving they recorded, the networks taught from it and what each
 * network did in its tests. Every recorder that opens the same notebook shows the same work. A notebook is a plain value
 * that is never changed in place, and it can be written out as text for the browser to keep. No React here.
 */

/* -------------------------------------------------------------------------- */
/*  Takes: recorded driving                                                   */
/* -------------------------------------------------------------------------- */

/** Numbers kept for each example: five readings and the distance to the nearest wall in 0.1 mm, and the turn in 0.001 rad/s. */
const KEPT = WIDTH + 1;

export type Take = {
  id: string;
  /** Another recording under the same id has another stamp. Two recordings of the sample driver doing the same thing have the same one. */
  stamp: string;
  kind: "laps" | "takeovers";
  /** Which way round. Null for takeovers. */
  way: Way | null;
  by: "hand" | "sample";
  /** Laps driven, or times the wheel was taken. */
  count: number;
  /** Walls touched while recording. */
  touches: number;
  /** Practice starts gone through, for takeovers. */
  starts?: number;
  /** `KEPT` numbers for each example. */
  data: Int16Array;
  /** Where the person drove, for drawing: x and y in turn, mm. */
  trail: Int16Array[];
};

export const exampleCount = (take: Pick<Take, "data">): number => take.data.length / KEPT;

function keep(examples: Examples): Int16Array {
  const data = new Int16Array(examples.count * KEPT);
  for (let n = 0; n < examples.count; n++) {
    for (let i = 0; i < INPUTS; i++) data[n * KEPT + i] = Math.round(examples.rows[n * WIDTH + i] * 1e4);
    data[n * KEPT + INPUTS] = Math.round(examples.rows[n * WIDTH + INPUTS] * 1e3);
    data[n * KEPT + WIDTH] = Math.round(Math.max(0, examples.near[n]) * 1e4);
  }
  return data;
}

/** The takes' examples one after another, as a `Trainer` reads them. */
export function rowsOf(takes: readonly Take[]): Float64Array {
  const rows = new Float64Array(takes.reduce((sum, take) => sum + exampleCount(take), 0) * WIDTH);
  let at = 0;
  for (const { data } of takes) {
    for (let n = 0; n < data.length; n += KEPT) {
      for (let i = 0; i < INPUTS; i++) rows[at++] = data[n + i] / 1e4;
      rows[at++] = data[n + INPUTS] / 1e3;
    }
  }
  return rows;
}

/** How far from the nearest wall the driving was: at its nearest, and the distance it was within one moment in twenty, m. */
export function nearness(takes: readonly Take[]): { nearest: number; low: number } {
  const near: number[] = [];
  for (const { data } of takes) for (let n = 0; n < data.length; n += KEPT) near.push(data[n + WIDTH] / 1e4);
  return { nearest: quantile(near, 0), low: quantile(near, 0.05) };
}

/** A trail thinned out to every other point: the rover covers 2.5 cm between two. */
function thinned(stretches: readonly Stretch[]): Int16Array[] {
  const out: Int16Array[] = [];
  for (const { by, points } of stretches) {
    if (by !== "person" || points.length < 4) continue;
    const kept: number[] = [];
    for (let i = 0; i < points.length; i += 4) kept.push(Math.round(points[i] * 1000), Math.round(points[i + 1] * 1000));
    if ((points.length / 2) % 2 === 0) kept.push(Math.round(points[points.length - 2] * 1000), Math.round(points[points.length - 1] * 1000));
    out.push(Int16Array.from(kept));
  }
  return out;
}

type Made = { id: string; stamp: string; by: Take["by"] };

/** The laps driven so far in a session, as a take. */
export function lapsTake(session: LapSession, way: Way, made: Made): Take {
  return { ...made, kind: "laps", way, count: session.lapsDone, touches: session.touches.length, data: keep(session.examples), trail: thinned(session.trail.stretches) };
}

/** All the wheel-taking of a round of practice starts, as a take. */
export function takeoversTake(sessions: readonly TakeoverSession[], made: Made): Take {
  const parts = sessions.map((session) => keep(session.examples));
  const data = new Int16Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    data.set(part, at);
    at += part.length;
  }
  return {
    ...made,
    kind: "takeovers",
    way: null,
    count: sessions.reduce((sum, session) => sum + session.takeovers, 0),
    touches: sessions.filter((session) => session.outcome === "touched").length,
    starts: sessions.length,
    data,
    trail: sessions.flatMap((session) => thinned(session.trail.stretches)),
  };
}

/** One take made of two: what was recorded before the page was reloaded, and what came after. */
export function joined(first: Take, second: Take): Take {
  const data = new Int16Array(first.data.length + second.data.length);
  data.set(first.data);
  data.set(second.data, first.data.length);
  const starts = first.starts === undefined ? undefined : first.starts + (second.starts ?? 0);
  return { ...second, starts, count: first.count + second.count, touches: first.touches + second.touches, data, trail: [...first.trail, ...second.trail] };
}

const plural = (count: number, one: string): string => `${count.toLocaleString("en-GB")} ${count === 1 ? one : `${one}s`}`;

/** What a network learned from, in words: "3 laps", "6 laps", "3 laps, 7 takeovers and 1 lap clockwise". Takeovers still to be made have no `count`. */
export function learnedFrom(takes: readonly (Pick<Take, "kind" | "way"> & { count?: number })[]): string {
  const sum = (kind: Take["kind"], way: Way | null): number => takes.reduce((total, take) => total + (take.kind === kind && take.way === way ? (take.count ?? 0) : 0), 0);
  const parts: string[] = [];
  const same = sum("laps", "anticlockwise");
  const taken = sum("takeovers", null);
  const other = sum("laps", "clockwise");
  if (same) parts.push(plural(same, "lap"));
  if (taken) parts.push(plural(taken, "takeover"));
  else if (takes.some((take) => take.kind === "takeovers" && take.count === undefined)) parts.push("takeovers");
  if (other) parts.push(`${plural(other, "lap")} clockwise`);
  if (parts.length === 0) return "nothing yet";
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/* -------------------------------------------------------------------------- */
/*  Networks                                                                  */
/* -------------------------------------------------------------------------- */

/** The networks a lesson step can be about, each named after what it learned from. */
export type NetworkName = "laps" | "more-laps" | "takeovers" | "other-way" | "everything";
export type PartName = Exclude<NetworkName, "everything">;

/** What each network learns from, in the order it is learned. */
export const PARTS: Record<NetworkName, readonly PartName[]> = {
  laps: ["laps"],
  "more-laps": ["laps", "more-laps"],
  takeovers: ["laps", "takeovers"],
  "other-way": ["laps", "other-way"],
  everything: ["laps", "takeovers", "other-way"],
};

/** The part that is new in a network: what a step about it asks the learner to record. */
export const newPart = (network: NetworkName): PartName => (network === "everything" ? "other-way" : network);

export type TakeRef = { id: string; stamp: string };

/** A network once it has been taught. */
export type Version = {
  id: string;
  /** The recordings it learned from. */
  takes: TakeRef[];
  /** "3 laps and 7 takeovers". */
  label: string;
  examples: number;
  knobs: Network;
  /** The average squared miss after every third pass, and after the last. */
  misses: number[];
  /** What this machine took to teach it, ms. */
  ms: number;
  /** Taught by the page because a test needed it, and not by the learner pressing Train. */
  quiet: boolean;
  /** In a project: the network it was made from by adding to what that one learned from. */
  base?: string;
  /** By `testKey`. */
  results: Record<string, TestResult>;
};

export const sameTakes = (a: readonly TakeRef[], b: readonly TakeRef[]): boolean => a.length === b.length && a.every((ref, i) => ref.id === b[i].id && ref.stamp === b[i].stamp);
export const refOf = ({ id, stamp }: TakeRef): TakeRef => ({ id, stamp });

/* -------------------------------------------------------------------------- */
/*  The notebook                                                              */
/* -------------------------------------------------------------------------- */

/** One failed run and what the learner says went wrong in it. */
export type FailureNote = { version: string; test: string; run: number; text: string };

export type Notebook = {
  /** Recordings by id: the four parts, and "t1", "t2" and so on for what was added in a project. */
  takes: Readonly<Record<string, Take>>;
  /** Laps by hand that are not finished yet, by the part they are for. */
  drafts: Readonly<Record<string, Take>>;
  /** Networks by id: the five names, and "v2", "v3" and so on in a project, in the order they were taught. */
  versions: Readonly<Record<string, Version>>;
  /** A project: the network that is being improved, and the recordings it has not learned from yet. */
  current: string | null;
  waiting: readonly string[];
  note: FailureNote | null;
  /** The report that passed. */
  report: { version: string } | null;
  /** Hints opened in a project. */
  hints: number;
};

export const EMPTY_NOTEBOOK: Notebook = { takes: {}, drafts: {}, versions: {}, current: null, waiting: [], note: null, report: null, hints: 0 };

const without = <T>(record: Readonly<Record<string, T>>, id: string): Record<string, T> => Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));

/** The project's own networks: everything taught after the first. */
export const projectVersions = (book: Notebook): Version[] => Object.values(book.versions).filter((version) => /^v\d+$/.test(version.id));

/** Keep a finished recording of one of the parts. New laps make the project that was built on the old ones start again. */
export function withPart(book: Notebook, take: Take): Notebook {
  const next = { ...book, takes: { ...book.takes, [take.id]: take }, drafts: without(book.drafts, take.id) };
  if (take.id !== "laps" || book.takes.laps?.stamp === take.stamp) return next;
  // Half a round of takeovers was from another network's driving.
  next.drafts = without(next.drafts, "takeovers");
  const own = new Set(projectVersions(book).map((version) => version.id));
  const takes = Object.fromEntries(Object.entries(next.takes).filter(([id]) => !/^t\d+$/.test(id)));
  const versions = Object.fromEntries(Object.entries(next.versions).filter(([id]) => !own.has(id)));
  return { ...next, takes, versions, current: null, waiting: [], note: null, report: null, hints: 0 };
}

export const withDraft = (book: Notebook, take: Take): Notebook => ({ ...book, drafts: { ...book.drafts, [take.id]: take } });
export const withoutDraft = (book: Notebook, id: string): Notebook => ({ ...book, drafts: without(book.drafts, id) });

/** Keep a network. One taught again from the same recordings keeps the results it had: the network is the same. */
export function withVersion(book: Notebook, version: Version): Notebook {
  const before = book.versions[version.id];
  const results = before && sameTakes(before.takes, version.takes) ? { ...before.results, ...version.results } : version.results;
  return { ...book, versions: { ...book.versions, [version.id]: { ...version, results } } };
}

export function withResult(book: Notebook, id: string, key: string, result: TestResult): Notebook {
  const version = book.versions[id];
  if (!version) return book;
  return { ...book, versions: { ...book.versions, [id]: { ...version, results: { ...version.results, [key]: result } } } };
}

/** The next free id of a project: "t1", "t2", ... for a recording and "v2", "v3", ... for a network. */
export function nextId(book: Notebook, letter: "t" | "v"): string {
  const taken = Object.keys(letter === "t" ? book.takes : book.versions).filter((id) => new RegExp(`^${letter}\\d+$`).test(id)).map((id) => Number(id.slice(1)));
  return `${letter}${Math.max(letter === "t" ? 0 : 1, ...taken) + 1}`;
}

/** The recordings a kept network learned from. A recording that has gone is left out. */
export const takesOf = (book: Notebook, version: Pick<Version, "takes">): Take[] => version.takes.map(({ id }) => book.takes[id]).filter((take) => take !== undefined);

/* -------------------------------------------------------------------------- */
/*  As text                                                                   */
/* -------------------------------------------------------------------------- */

function toText(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 4096) binary += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(binary);
}
const toBytes = (text: string): Uint8Array => Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));

const packInts = (data: Int16Array): string => toText(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
const unpackInts = (text: string): Int16Array => new Int16Array(toBytes(text).buffer);
const packKnobs = (knobs: Network): string => toText(new Uint8Array(knobs.buffer, knobs.byteOffset, knobs.byteLength));
const unpackKnobs = (text: string): Network => new Float64Array(toBytes(text).buffer);

const LETTER: Record<Outcome, string> = { round: "r", touched: "t", late: "l" };
const OUTCOME: Record<string, Outcome> = { r: "round", t: "touched", l: "late" };

type KeptTake = Omit<Take, "data" | "trail"> & { data: string; trail: string[] };
type KeptVersion = Omit<Version, "knobs" | "results"> & { knobs: string; results: Record<string, { o: string; t: number[] }> };
type KeptNotebook = { v: 1; takes: KeptTake[]; drafts: KeptTake[]; versions: KeptVersion[] } & Pick<Notebook, "current" | "waiting" | "note" | "report" | "hints">;

const packTake = (take: Take): KeptTake => ({ ...take, data: packInts(take.data), trail: take.trail.map(packInts) });
const unpackTake = (kept: KeptTake): Take => ({ ...kept, data: unpackInts(kept.data), trail: kept.trail.map(unpackInts) });

/** A notebook as text. Three laps and a network are about 30 kB. */
export function packNotebook(book: Notebook): string {
  const versions = Object.values(book.versions).map((version): KeptVersion => ({
    ...version,
    knobs: packKnobs(version.knobs),
    results: Object.fromEntries(Object.entries(version.results).map(([key, { outcomes, times }]) => [key, { o: outcomes.map((outcome) => LETTER[outcome]).join(""), t: times.map((time) => Math.round(time * 100)) }])),
  }));
  const kept: KeptNotebook = {
    v: 1,
    takes: Object.values(book.takes).map(packTake),
    drafts: Object.values(book.drafts).map(packTake),
    versions,
    current: book.current,
    waiting: book.waiting,
    note: book.note,
    report: book.report,
    hints: book.hints,
  };
  return JSON.stringify(kept);
}

/** What `packNotebook` wrote, read back. An empty notebook when the text is not one. */
export function unpackNotebook(text: string | null): Notebook {
  if (!text) return EMPTY_NOTEBOOK;
  try {
    const kept = JSON.parse(text) as KeptNotebook;
    if (kept?.v !== 1) return EMPTY_NOTEBOOK;
    const byId = <T extends { id: string }>(list: T[]): Record<string, T> => Object.fromEntries(list.map((one) => [one.id, one]));
    const versions = kept.versions.map((version): Version => ({
      ...version,
      knobs: unpackKnobs(version.knobs),
      results: Object.fromEntries(Object.entries(version.results).map(([key, { o, t }]) => [key, { outcomes: [...o].map((letter) => OUTCOME[letter]), times: t.map((time) => time / 100) }])),
    }));
    if (versions.some((version) => version.knobs.length !== KNOBS)) return EMPTY_NOTEBOOK;
    return {
      takes: byId(kept.takes.map(unpackTake)),
      drafts: byId(kept.drafts.map(unpackTake)),
      versions: byId(versions),
      current: kept.current,
      waiting: kept.waiting,
      note: kept.note,
      report: kept.report,
      hints: kept.hints,
    };
  } catch {
    return EMPTY_NOTEBOOK;
  }
}
