import { type CorridorName, type Way, corridorOf } from "./corridors";
import type { Outcome } from "./corridor";
import { type TestStart, START_OFF, START_TURN, testStarts } from "./session";

/** The tests a lesson asks for, as data (widgets.md W27), and the starts each one means. No React here. */

/** Starts along a corridor: how many, which way round, and how they are scattered. */
export type StartList = {
  /** Which way round the rover is sent. "both" sends the first half anticlockwise and the second half clockwise. Defaults to "anticlockwise". */
  way?: Way | "both";
  /** How many starts. Left out: one run, from the corridor's own start. */
  starts?: number;
  /** Start i is drawn from seed + i. For "both", a pair: one for each half. Defaults to 2024. */
  seed?: number | [number, number];
  /** Up to this far to either side of the middle, m. Defaults to 0.06. */
  off?: number;
  /** Turned up to this far from the corridor's direction, degrees. Defaults to 45. */
  turn?: number;
};

export type TeachTest = StartList & {
  /** What the test is called in the list of results: "30 starts". */
  label: string;
  /** Start i runs in the varied world number varied + i. For "both", a pair. Left out: the clean corridor. */
  varied?: number | [number, number];
};

export const DEFAULT_SEED = 2024;

/**
 * Where a replay looks for a failed run worth watching. The thirty starts of 10.2 fail within a second of a start turned
 * toward a wall; among a hundred more there is one, for every driver tried, that begins where the driving was and leaves it slowly.
 */
export const TELLING: TeachTest = { label: "100 more starts", starts: 100, seed: 3000 };

const pair = (value: number | [number, number]): [number, number] => (Array.isArray(value) ? value : [value, value]);

/** The runs of a test, in order. */
export function startsOf(scene: CorridorName, test: StartList & { varied?: TeachTest["varied"] }): TestStart[] {
  const { way = "anticlockwise", starts, seed = DEFAULT_SEED, off = START_OFF, turn = START_TURN, varied } = test;
  if (starts === undefined) {
    const corridor = corridorOf(scene, way === "both" ? "anticlockwise" : way);
    return [{ corridor, start: corridor.route.start, seed: pair(seed)[0], world: varied === undefined ? null : pair(varied)[0] }];
  }
  const list = (which: Way, count: number, k: 0 | 1): TestStart[] => testStarts(corridorOf(scene, which), count, pair(seed)[k], { off, turn, world: varied === undefined ? null : pair(varied)[k] });
  if (way !== "both") return list(way, starts, 0);
  const half = Math.ceil(starts / 2);
  return [...list("anticlockwise", half, 0), ...list("clockwise", starts - half, 1)];
}

/** Practice starts, for taking over: as a test's, but the two ways round take turns, so that stopping early still leaves some of each. */
export function practiceOf(scene: CorridorName, list: StartList): TestStart[] {
  const all = startsOf(scene, list);
  if (list.way !== "both") return all;
  const half = Math.ceil(all.length / 2);
  return all.map((_, i) => all[i % 2 === 0 ? i / 2 : half + (i - 1) / 2]);
}

/** Two tests with the same runs have the same key, whatever they are called. */
export function testKey(test: TeachTest): string {
  const { way = "anticlockwise", starts, seed = DEFAULT_SEED, off = START_OFF, turn = START_TURN, varied } = test;
  if (starts === undefined) return `one ${way} ${pair(seed)[0]} ${varied === undefined ? "-" : pair(varied)[0]}`;
  const both = way === "both";
  const said = (value: number | [number, number]): string => (both ? pair(value).join("/") : String(pair(value)[0]));
  return `${starts} ${way} ${said(seed)} ${off} ${turn} ${varied === undefined ? "-" : said(varied)}`;
}

export type TestResult = {
  outcomes: Outcome[];
  /** Seconds each run took, to its lap, its touch or the time limit. */
  times: number[];
};

export const gotRound = (result: TestResult): number => result.outcomes.filter((outcome) => outcome === "round").length;

/** Seconds to a tenth. A run's time is a whole number of hundredths, so 19.15 always reads 19.2, however it was added up. */
export const tenths = (time: number): string => (Math.round(Math.round(time * 100) / 10) / 10).toFixed(1);

/** The same in few words, for the small label beside a title: "Touched at 3.7 s". */
export const runChip = (outcome: Outcome, time: number): string => (outcome === "touched" ? `Touched at ${tenths(time)} s` : runText(outcome, time));

/** What became of one run: "Got round in 19.3 s". */
export function runText(outcome: Outcome, time: number): string {
  if (outcome === "round") return `Got round in ${tenths(time)} s`;
  if (outcome === "touched") return `Touched a wall at ${tenths(time)} s`;
  return `Not round after ${Math.round(time)} s`;
}
