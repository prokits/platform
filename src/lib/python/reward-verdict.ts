/**
 * What the reward lab says about a search: what the best run did, in words that are true of it whatever reward found
 * it, and a remark where the way the reward is written explains the result. No React, so that the words are tested
 * without a browser.
 */
import type { RunFacts } from "@/lib/sim/reward-search";
import type { RewardShape, SearchFound } from "./types";

/**
 * - stood: hardly moved, or not at all.
 * - wriggled: turned left and right far more than the tape does, on the spot or on its way.
 * - crawled: stayed on the tape, and did not get round it in the time it had.
 * - lapped: at least one whole lap.
 * - drove: got along the tape at an ordinary speed without finishing a lap. Only a lab with short runs has one.
 * - left: lost the tape.
 */
export type RunKind = "stood" | "wriggled" | "crawled" | "lapped" | "drove" | "left";

export type Lap = { seconds: number };

/** Slower than this on average is standing still, or as good as, m/s. The lesson's own line is 0.03. */
const STILL = 0.03;
/** Below this it did not move at all as far as anybody can see, m/s: 15 cm in a run of 30 s. */
const PARKED = 0.005;
/** Slower than this is a crawl, m/s. */
const CRAWL = 0.2;
/** Turning this much more than the tape asks for is wriggling, rad/s on average. */
const WRIGGLE = 0.35;

const MINUS = "\u2212";
const signed = (text: string): string => text.replace(/^-(?=.*[1-9])/, MINUS).replace(/^-/, "");

/** A score as the lab writes it: 1,500, 683, 13.7, −0.19. */
export function scoreText(score: number): string {
  const size = Math.abs(score);
  if (size >= 100) return signed(Math.round(score).toLocaleString("en-US"));
  return signed(score.toFixed(size >= 10 || size === 0 ? (size === 0 ? 0 : 1) : 2));
}

const COUNT = ["no", "one", "two", "three", "four", "five", "six"];
const count = (n: number): string => COUNT[n] ?? String(n);
const speedOf = (facts: RunFacts): number => (facts.time > 0 ? facts.moved / facts.time : 0);

export function kindOf(facts: RunFacts, laps: readonly Lap[], lapLength: number): RunKind {
  if (facts.left !== null) return "left";
  const speed = speedOf(facts);
  // Going round the loop once is a whole turn. What is left over is steering one way and back again.
  const asked = (2 * Math.PI * Math.abs(facts.distance)) / lapLength;
  if ((facts.turned - asked) / Math.max(facts.time, 0.1) > WRIGGLE) return "wriggled";
  if (speed < STILL) return "stood";
  if (laps.length > 0) return "lapped";
  return speed < CRAWL ? "crawled" : "drove";
}

/** "10.3 s and 10.2 s", "10.3 s, 10.2 s and 10.2 s". */
function lapTimes(laps: readonly Lap[]): string {
  const times = laps.map((lap) => `${lap.seconds.toFixed(1)} s`);
  return times.length < 2 ? times.join("") : `${times.slice(0, -1).join(", ")} and ${times[times.length - 1]}`;
}

/** What the run did, in a few words, for the list of searches: "Crawled at 0.10 m/s". */
export function shortOf(facts: RunFacts, laps: readonly Lap[], lapLength: number): string {
  const speed = speedOf(facts);
  switch (kindOf(facts, laps, lapLength)) {
    case "left":
      return `Left the tape after ${(facts.left ?? 0).toFixed(1)} s`;
    case "wriggled":
      return speed < STILL ? "Wriggled on the spot" : `Wriggled along at ${speed.toFixed(2)} m/s`;
    case "stood":
      return speed < PARKED ? "Stood still" : `Hardly moved: ${facts.moved.toFixed(2)} m`;
    case "lapped": {
      const slowest = Math.max(...laps.map((lap) => lap.seconds));
      return laps.length === 1 ? `One lap, ${slowest.toFixed(1)} s` : `Laps of ${slowest.toFixed(1)} s`;
    }
    case "crawled":
      return `Crawled at ${speed.toFixed(2)} m/s`;
    default:
      return `Drove at ${speed.toFixed(2)} m/s`;
  }
}

/** The sentence under a search that is over: "Stood still on the tape: speed 0.00 m/s, score 1,500." */
export function headlineOf(found: Pick<SearchFound, "facts" | "score">, laps: readonly Lap[], lapLength: number, passed = false): string {
  const { facts } = found;
  const speed = speedOf(facts);
  const score = `score ${scoreText(found.score)}`;
  const way = `${Math.abs(facts.distance).toFixed(1)} m in ${Math.round(facts.time)} s`;
  if (passed) return `Passed: ${count(laps.length)} ${laps.length === 1 ? "lap" : "laps"}, ${lapTimes(laps)}.`;
  switch (kindOf(facts, laps, lapLength)) {
    case "left":
      return `Left the tape after ${(facts.left ?? 0).toFixed(1)} s: ${score}.`;
    case "wriggled":
      return speed < STILL ? `Wriggled on the spot, left and right: ${score}.` : `Wriggled along the tape at ${speed.toFixed(2)} m/s: ${way}, ${score}.`;
    case "stood":
      return speed < PARKED ? `Stood still on the tape: speed ${speed.toFixed(2)} m/s, ${score}.` : `Hardly moved: ${facts.moved.toFixed(2)} m in ${Math.round(facts.time)} s, ${score}.`;
    case "lapped":
      return `Drove ${count(laps.length)} ${laps.length === 1 ? "lap" : "laps"}, ${lapTimes(laps)}: ${score}.`;
    case "crawled":
      return `Crawled along the tape at ${speed.toFixed(2)} m/s: ${way}, ${score}.`;
    default:
      return `Drove along the tape at ${speed.toFixed(2)} m/s: ${way}, ${score}.`;
  }
}

/** How the scores of the first round go with the distance its rovers covered: 1 for a straight line up, −1 for one down. */
function trend(rounds: readonly { scores: readonly number[]; facts: readonly RunFacts[] }[]): number {
  const [first] = rounds;
  if (!first) return 0;
  const n = first.scores.length;
  const x = first.facts.map((run) => run.distance);
  const y = first.scores;
  const mx = x.reduce((sum, v) => sum + v, 0) / n;
  const my = y.reduce((sum, v) => sum + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
}

/** A rover that got further than this has driven, m. */
const DROVE = 0.15;

/**
 * What the lab has to say about why the search ended where it did, most telling first and two at most. Each holds for
 * the search it is said about: it is worked out from the scores and the program, not guessed from the result.
 */
export function remarksOn(
  found: SearchFound,
  laps: readonly Lap[],
  lapLength: number,
  rounds: readonly { scores: readonly number[]; facts: readonly RunFacts[] }[],
  options: { passed?: boolean; /** The search before this one stood still too. */ again?: boolean } = {},
): string[] {
  const { facts, shape } = found;
  const kind = kindOf(facts, laps, lapLength);
  const runs = rounds.flatMap((round) => round.scores.map((score, i) => ({ score, facts: round.facts[i] })));
  const said: string[] = [];
  const passed = options.passed ?? false;

  if (shape?.dead && shape.after) {
    said.push(`Line ${shape.dead} never runs: the \`return\` on line ${shape.after} ends the function before it.`);
  } else if (!passed && shape && shape.progress && shape.returns > 1 && (kind === "stood" || kind === "crawled")) {
    const what = kind === "stood" ? `Your search stood still${options.again ? " again" : ""}.` : "Your search still found a crawl.";
    said.push(`${what} The first \`return\` that runs ends the function: is the old one still above the new one?`);
  }

  const same = runs.length > 1 && runs.every((run) => run.score === runs[0].score);
  if (same) {
    said.push("Every run scored the same, so the search had nothing to choose by. It kept the run that drove least.");
  } else if (kind === "stood" && trend(rounds) < -0.999) {
    said.push("A reward that falls as the rover goes along the tape makes standing still the best score.");
  } else if (kind === "stood" && found.score === 0) {
    // The best score is 0, so no run was paid anything. Most of those that drove lost points.
    const lost = runs.every((run) => run.facts.moved < DROVE || run.score < 0);
    said.push(`${lost ? "Standing still scored 0, and every rover that drove lost points." : "No run scored more than 0, and standing still scores 0."} Nothing in this reward pays for getting anywhere.`);
  } else if (kind === "left" && found.score < 0) {
    said.push("This reward takes points away for as long as a run goes on. A run is over soon after the rover leaves the tape, so leaving early lost the least.");
  }

  if (passed && paysForSpeedAlone(shape)) {
    said.push("Speed works here because a run ends soon after the rover leaves the tape. In a world where it didn't, driving fast anywhere would pay.");
  }
  return said.slice(0, 2);
}

/** The reward reads the speed, and nothing that knows where the tape is. */
function paysForSpeedAlone(shape: RewardShape | null): boolean {
  return shape !== null && shape.uses.includes("speed") && !shape.uses.some((field) => field === "progress" || field === "on_line" || field === "error");
}
