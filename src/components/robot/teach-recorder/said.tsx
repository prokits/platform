import type { ReactNode } from "react";
import { missing } from "@/lib/learn/jobs";
import { type NetworkName, type Notebook, type PartName, PARTS } from "@/lib/learn/notebook";
import { gotRound, runText } from "@/lib/learn/tests";
import { plural } from "./bits";
import type { Tested } from "./test-view";

/** What the widget says about a network in words, worked out from what the learner has made. */

const PART_SAID: Record<PartName, string> = { laps: "the first three laps", "more-laps": "the three laps after those", takeovers: "the takeovers", "other-way": "the lap clockwise" };

const listed = (names: readonly string[]): string => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** Whose driving a network learns from, when it is not all the learner's own. Null when it is. */
export function standIn(book: Notebook, network: NetworkName): string | null {
  const gone = missing(book, network);
  if (gone.length === 0) return null;
  if (gone.length === PARTS[network].length) return "Nothing of yours is recorded here, so this is the sample driver's network.";
  return `You have not recorded ${listed(gone.map((part) => PART_SAID[part]))}, so ${gone.length === 1 && gone[0] === "other-way" ? "that is" : "those are"} the sample driver's.`;
}

/** More of the same can help a driver who was still learning to steer. Beyond this many starts it is worth a word. */
const MUCH = 4;

/**
 * The line under a result: how it compares with the network before, and, where the learner drove, with the sample
 * driver's network in the same test. The lesson's text quotes the sample driver, and a learner's own driving can come out otherwise.
 */
export function compared(tested: Tested, book: Notebook): ReactNode {
  const { test, subject, result, sample, first } = tested;
  const network = subject.id as NetworkName;
  if (test.starts === undefined) {
    if (!sample || sample.outcomes[0] === result.outcomes[0]) return null;
    const [outcome] = result.outcomes;
    const its = lower(runText(sample.outcomes[0], sample.times[0]));
    if (outcome === "round") return <>The sample driver&rsquo;s network {its} here. Yours did better: your laps wandered more, so they showed it more of the corridor.</>;
    return <>The sample driver&rsquo;s network {its} here. Yours learned from your driving, and copies what was in it.</>;
  }
  const said: string[] = [];
  const now = gotRound(result);
  if (first && network === "more-laps") {
    const was = gotRound(first);
    const gap = now - was;
    if (Math.abs(gap) <= MUCH) said.push(`With three laps it was ${was}. `);
    else if (gap > 0) {
      const [early, late] = [book.takes.laps, book.takes["more-laps"]];
      said.push(early && late && late.touches < early.touches ? `With three laps it was ${was}. Your later laps touched walls less often (${late.touches} against ${early.touches}), so there was more good driving to copy. ` : `With three laps it was ${was}. `);
    } else said.push(`With three laps it was ${was}. Your later laps taught it something worse: ${plural(book.takes["more-laps"]?.touches ?? 0, "touch", "touches")} in them. `);
  }
  if (sample && gotRound(sample) !== now) said.push(`The sample driver's network gets round from ${gotRound(sample)}. `);
  return said.length > 0 ? said.join("") : null;
}

const lower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);
