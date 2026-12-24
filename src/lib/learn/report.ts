import { type Notebook, type Version, projectVersions, sameTakes } from "./notebook";
import { type TestResult, gotRound } from "./tests";

/** How chapter 10's project is judged: a second network against the first, on the same starts. No React here. */

export type PassRule = {
  /** This many of the starts is enough... */
  atLeast: number;
  /** ...and so is this many more than the first network got round from, when that is less. */
  orMore: number;
};

/** Fewest words that count as an account of a failed run: as `<ExplainMoment>`. */
export const NOTE_WORDS = 15;

/** The count that passes, given the first network's. Never fewer than the first network got. */
export const passMark = (first: number, { atLeast, orMore }: PassRule): number => Math.max(first, Math.min(atLeast, first + orMore));

export type Verdict = {
  passed: boolean;
  /** What is still missing, or why it passes, a sentence or two. */
  said: string;
};

/** Judge a report. `first` and `now` are what the two networks did in the project's test, or null when they have not been through it. */
export function judge(first: TestResult | null, now: TestResult | null, same: boolean, words: number, rule: PassRule): Verdict {
  if (!first) return { passed: false, said: "Test your first network. Its count is your before." };
  const total = first.outcomes.length;
  const before = gotRound(first);
  if (before === total) return { passed: true, said: `Your first network got round from all ${total}. There is nothing left to fix, so this report passes as it stands.` };
  if (words < NOTE_WORDS) return { passed: false, said: `Pick a failed run of your first network and say what went wrong in it, in at least ${NOTE_WORDS} words.` };
  const mark = passMark(before, rule);
  if (same || !now) return { passed: false, said: `Your first network got ${before} of ${total}, so ${mark} passes. Teach it something more, and test the new network on the same ${total} starts.` };
  const after = gotRound(now);
  if (after < mark) return { passed: false, said: `Your first network got ${before} of ${total}, so ${mark} passes. This one got ${after}.` };
  return { passed: true, said: after === before ? `${after} of ${total} is over the pass mark.` : `From ${before} to ${after} of the same ${total} starts.` };
}

/** Every network of the project that has been through the test, the first one first. */
export const tested = (book: Notebook, first: Version | null, key: string): Version[] => [...(first ? [first] : []), ...projectVersions(book)].filter((version) => version.results[key]);

/** The network that did best in the test. Between equals, the earlier one: it needed less. */
export function bestOf(versions: readonly Version[], key: string): Version | null {
  let best: Version | null = null;
  for (const version of versions) if (!best || gotRound(version.results[key]) > gotRound(best.results[key])) best = version;
  return best;
}

/**
 * A line on what a change did, for a new network just tested against the one it was made from. Null when there is
 * nothing to add to the count.
 */
export function whatChanged(now: Version, before: Version, key: string, counts: { takeoverExamples: number; lapExamples: number; onlySameLaps: boolean }): string | null {
  const a = now.results[key];
  const b = before.results[key];
  if (!a || !b || sameTakes(now.takes, before.takes)) return null;
  const [after, was] = [gotRound(a), gotRound(b)];
  if (after < was) {
    return counts.takeoverExamples > counts.lapExamples / 2
      ? `${after}, against ${was} before. This one learned from ${counts.takeoverExamples.toLocaleString("en-GB")} takeover examples. Short takeovers teach recovering; long ones teach your driving over again.`
      : `${after}, against ${was} before: this change made it worse. Go back to the network before and try a different one.`;
  }
  if (counts.onlySameLaps && after - was <= 3) return `${after}, against ${was} before: more of the same.`;
  return null;
}
