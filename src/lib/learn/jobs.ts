import { type CorridorName, type Way, corridorOf } from "./corridors";
import type { Outcome } from "./corridor";
import { SAMPLE } from "./driver";
import { type Network, PASSES, Trainer } from "./network";
import { type NetworkName, type Notebook, PARTS, type PartName, type Take, type TakeRef, type Version, exampleCount, lapsTake, learnedFrom, refOf, rowsOf, sameTakes, takeoversTake } from "./notebook";
import { LapSession, TakeoverSession, type TestStart, runNetwork } from "./session";
import { type StartList, type TestResult, practiceOf } from "./tests";

/**
 * The page's longer pieces of work, each cut into slices of a few milliseconds: a generator that yields wherever the page
 * may draw. Run one to its end with `finish`, or a slice at a time from an animation frame. No React here.
 */
export type Job<T> = Generator<void, T, void>;

/** Run a job to its end without a pause. */
export function finish<T>(job: Job<T>): T {
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
  }
}

/* -------------------------------------------------------------------------- */
/*  The sample driver's part                                                  */
/* -------------------------------------------------------------------------- */

/** Which way round each part is driven, how many laps it asks for, and the sample driver's seed for it. */
export const LAP_PARTS: Record<Exclude<PartName, "takeovers">, { way: Way; laps: number; seed: number }> = {
  laps: { way: "anticlockwise", laps: 3, seed: 1 },
  "more-laps": { way: "anticlockwise", laps: 3, seed: 101 },
  "other-way": { way: "clockwise", laps: 1, seed: 51 },
};

/** The practice starts a takeover round uses unless the lesson says otherwise. */
export const PRACTICE: StartList = { starts: 10, seed: 7000 };

/** The mark of a recording by the sample driver: the same seed gives the same recording, so the same mark. */
export const sampleStamp = (seed: number, laps: number): string => `sample ${seed} ${laps}`;
/** The sample driver's takeovers depend on the network that was driving, and so on what that network learned from. */
export const takeoverStamp = (driving: readonly TakeRef[], practice: StartList): string => `sample on ${driving.map((ref) => ref.stamp).join(" + ")} ${JSON.stringify(practice)}`;

/** Simulator steps between two breaths. */
const SLICE = 400;

/** The sample driver drives some laps. */
export function* driveLaps(scene: CorridorName, options: { id: string; way: Way; laps: number; seed: number }): Job<Take> {
  const { id, way, laps, seed } = options;
  const session = new LapSession(corridorOf(scene, way), { laps, seed, sample: SAMPLE });
  while (!session.done) {
    for (let k = 0; k < SLICE && !session.done; k++) session.step();
    yield;
  }
  return lapsTake(session, way, { id, stamp: sampleStamp(seed, laps), by: "sample" });
}

/** The sample driver takes the wheel from a network, from every practice start. */
export function* driveTakeovers(knobs: Network, starts: readonly TestStart[], made: { id: string; stamp: string }): Job<Take> {
  const sessions: TakeoverSession[] = [];
  for (const { corridor, start, seed } of starts) {
    const session = new TakeoverSession(corridor, knobs, { start, seed, sample: SAMPLE });
    session.finish();
    sessions.push(session);
    yield;
  }
  return takeoversTake(sessions, { ...made, by: "sample" });
}

/* -------------------------------------------------------------------------- */
/*  Teaching                                                                  */
/* -------------------------------------------------------------------------- */

/** Every third pass's miss is kept for the plot. */
const KEEP_EVERY = 3;
const now = (): number => (typeof performance === "undefined" ? 0 : performance.now());

/** Teach a network from recordings. `watch` is told after every pass or two how it is going. */
export function* teachFrom(takes: readonly Take[], made: { id: string; quiet: boolean; base?: string }, watch?: (trainer: Trainer) => void): Job<Version> {
  let ms = 0;
  let began = now();
  const trainer = new Trainer(rowsOf(takes));
  ms += now() - began;
  while (!trainer.done) {
    began = now();
    trainer.run(1);
    ms += now() - began;
    watch?.(trainer);
    yield;
  }
  const { misses } = trainer;
  return {
    ...made,
    takes: takes.map(refOf),
    label: learnedFrom(takes),
    examples: takes.reduce((sum, take) => sum + exampleCount(take), 0),
    knobs: trainer.knobs,
    misses: misses.filter((_, i) => i % KEEP_EVERY === 0 || i === PASSES - 1).map((miss) => Number(miss.toPrecision(4))),
    ms,
    results: {},
  };
}

/** The pass each kept miss belongs to, counted from 1. */
export const missPass = (index: number): number => Math.min(PASSES, index * KEEP_EVERY + 1);

/** The recordings a network is taught from, by their marks: the learner's own, and the sample driver's where they have none. */
export function refsFor(book: Notebook, network: NetworkName, practice: StartList = PRACTICE): TakeRef[] {
  return PARTS[network].map((part) => {
    const own = book.takes[part];
    if (own) return refOf(own);
    if (part === "takeovers") return { id: part, stamp: takeoverStamp(refsFor(book, "laps"), practice) };
    return { id: part, stamp: sampleStamp(LAP_PARTS[part].seed, LAP_PARTS[part].laps) };
  });
}

/** The parts of a network the learner has not recorded: the sample driver stands in for them. */
export const missing = (book: Notebook, network: NetworkName): PartName[] => PARTS[network].filter((part) => !book.takes[part]);

/** The network as it was last taught, or null when it has not been, or when the driving has changed since. */
export function networkOf(book: Notebook, network: NetworkName, practice: StartList = PRACTICE): Version | null {
  const version = book.versions[network];
  return version && sameTakes(version.takes, refsFor(book, network, practice)) ? version : null;
}

/** The recordings a network is taught from, with the sample driver's where the learner has none. */
export function* gather(book: Notebook, scene: CorridorName, network: NetworkName, practice: StartList = PRACTICE): Job<Take[]> {
  const takes: Take[] = [];
  for (const part of PARTS[network]) {
    const own = book.takes[part];
    if (own) takes.push(own);
    else if (part === "takeovers") {
      const laps = yield* networkReady(book, scene, "laps", practice);
      takes.push(yield* driveTakeovers(laps.knobs, practiceOf(scene, practice), { id: part, stamp: takeoverStamp(laps.takes, practice) }));
    } else takes.push(yield* driveLaps(scene, { id: part, ...LAP_PARTS[part] }));
  }
  return takes;
}

/** A network, taught now if it has not been: what a test needs before it can start. */
export function* networkReady(book: Notebook, scene: CorridorName, network: NetworkName, practice: StartList = PRACTICE): Job<Version> {
  const ready = networkOf(book, network, practice);
  if (ready) return ready;
  return yield* teachFrom(yield* gather(book, scene, network, practice), { id: network, quiet: true });
}

/* -------------------------------------------------------------------------- */
/*  Testing                                                                   */
/* -------------------------------------------------------------------------- */

/** Where one run of a test went, thinned out for drawing over the others: x and y in turn, m. */
export type RunPath = { outcome: Outcome; time: number; points: number[] };

/** A frame every 0.15 s is enough for a faint line. */
const PATH_EVERY = 3;

/** Send a network off from every start. `each` is told as every run ends. */
export function* sendOff(knobs: Network, starts: readonly TestStart[], each?: (index: number, path: RunPath) => void): Job<TestResult> {
  const outcomes: Outcome[] = [];
  const times: number[] = [];
  for (let i = 0; i < starts.length; i++) {
    const { outcome, time, frames } = runNetwork(knobs, starts[i], true);
    const last = frames.x.length - 1;
    const points: number[] = [];
    for (let n = 0; n < last; n += PATH_EVERY) points.push(frames.x[n], frames.y[n]);
    points.push(frames.x[last], frames.y[last]);
    outcomes.push(outcome);
    times.push(Math.round(time * 100) / 100);
    each?.(i, { outcome, time, points });
    yield;
  }
  return { outcomes, times };
}

/* -------------------------------------------------------------------------- */
/*  Looking into a failure                                                    */
/* -------------------------------------------------------------------------- */

/** When a run left the distances its teacher kept to, for good, s. 0 when it never was among them; null when it ended among them. */
export function strayedAt(frames: { t: readonly number[]; near: readonly number[] }, low: number): number | null {
  let last = -1;
  frames.near.forEach((near, i) => {
    if (near >= low) last = i;
  });
  if (last === -1) return 0;
  return last === frames.near.length - 1 ? null : frames.t[last + 1];
}

/**
 * The failed run that shows best how a small mistake grows: one that touched a wall, began where the teacher's driving
 * was, and took its time over leaving it. Null when nothing touched.
 */
export function* tellingRun(knobs: Network, starts: readonly TestStart[], result: TestResult, low: number): Job<number | null> {
  let best: number | null = null;
  let most = -Infinity;
  for (let i = 0; i < starts.length; i++) {
    if (result.outcomes[i] !== "touched") continue;
    const { time, frames } = runNetwork(knobs, starts[i], true);
    const strayed = strayedAt(frames, low) ?? time;
    // A second or two is long enough to follow and short enough to watch at half speed.
    const score = Math.min(strayed, 1.5) - Math.abs(time - 2) * 0.2;
    if (score > most) {
      most = score;
      best = i;
    }
    yield;
  }
  return best;
}
