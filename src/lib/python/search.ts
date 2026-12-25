/**
 * A settings search with the learner's own `reward(s)`: lesson 10.4, run in the Python worker, and the drive at the end
 * of it, which the page can also make by itself.
 *
 * The runs are made here, in TypeScript (`LoopDriver`). Python is asked once per run, for the sum of `reward(s)` over
 * the run's 1,500 moments: two hundred crossings between the two languages in a search instead of three hundred thousand.
 */
import { lineError } from "@/lib/sim";
import { LoopDriver, SettingsSearch, TICK, type RunFacts, type SearchPlan, type Settings, better, emptyStates } from "@/lib/sim/reward-search";
import { evaluateCheck } from "./checks";
import { NumbersSession, type Post, SimSession } from "./session";
import type { CheckResult, CheckSpec, LabError, RewardShape, RoverScene, RunRequest, SearchFound } from "./types";

/** The Python side (`_reward_open` and its neighbours in setpoint-py.ts). JSON in and out, but for the block of numbers. */
export type RewardCalls = {
  open: (code: string, config: string) => string;
  score: (block: Float64Array, room: number, count: number) => number | string;
  climb: (every: number) => string;
  close: () => string;
};

type Said = { stream: "stdout" | "stderr" | "system"; text: string };
type Opened = { status: "ok" } | { status: "error"; error: LabError };

/** The score so far is kept this often: every 25 moments, half a second. */
export const CLIMB_EVERY = 25;
/** Real seconds a whole search may take. An ordinary reward takes one; this is for one with a long loop in it. */
const PATIENCE = 30;

const TOO_SLOW: LabError = {
  type: "Watchdog",
  title: "Stopped: this reward takes too long",
  message: `The search was not finished after ${PATIENCE} s. It calls \`reward(s)\` three hundred thousand times, so what the function does has to be short: a few sums, and no long loop.`,
};

/** What a program prints during a search is shown when it is over, at the start of the drive. */
class SearchSession extends NumbersSession {
  readonly said: Said[] = [];
  override out(stream: Said["stream"], text: string): void {
    this.said.push({ stream, text });
  }
}

/**
 * The drive with one set of settings, as a run of the code lab's own simulator: the line follower of lesson 5.5, for as
 * long as the run lasted in the search. Everything the picture needs goes to `post`, and the checks are judged as they
 * are for a learner's program.
 */
export function driveSettings(options: { runId: number; scene: RoverScene; settings: Settings; seconds: number; checks: CheckSpec[]; said?: Said[]; post: Post }): { duration: number; checks: CheckResult[]; programTime: number } {
  const { settings, scene } = options;
  const sim = new SimSession(options.runId, scene, options.seconds, undefined, options.post);
  options.post({ type: "started", runId: options.runId, world: 0, layout: sim.layout });
  for (const { stream, text } of options.said ?? []) sim.out(stream, text);
  let before = lineError(sim.line());
  while (sim.clock() < options.seconds - 1e-9) {
    const error = lineError(sim.line());
    sim.twist(settings.speed, settings.kp * error + settings.kd * ((error - before) / TICK));
    before = error;
    sim.sleep(Math.min(TICK, options.seconds - sim.clock()));
  }
  sim.finish();
  const facts = sim.facts("ok");
  const checks = options.checks.map((spec, index) => {
    const check = evaluateCheck(spec, index, facts, scene);
    // The checks speak to someone whose program drove. Here a run ended, and the program is the reward.
    return { ...check, message: check.message.replace("before the program ended", "before the run ended") };
  });
  return { duration: sim.duration(), checks, programTime: facts.programTime };
}

const factsOf = ({ time, left, distance, moved, turned }: RunFacts): RunFacts => ({ time, left, distance, moved, turned });

let driver: LoopDriver | null = null;

/** Where the rovers of a round went: for a page that has only kept the scores. */
export function driveRound(settings: readonly Settings[], plan: SearchPlan): { facts: RunFacts[]; ways: Float32Array[] } {
  driver ??= new LoopDriver();
  const into = emptyStates(plan.runTime);
  const runs = settings.map((one) => {
    const run = (driver as LoopDriver).run(one, plan.runTime, into);
    return { facts: factsOf(run), way: run.way };
  });
  return { facts: runs.map((run) => run.facts), ways: runs.map((run) => run.way) };
}

/** Search, tell the page about each round as it is done, then drive the best settings. Ends with one `finished`. */
export function runSearch(request: RunRequest & { search: SearchPlan }, python: RewardCalls, post: Post, during: (session: SearchSession) => void): void {
  const { runId, search: plan, scene } = request;
  if (scene.kind !== "rover") throw new Error("A search drives a rover.");
  const session = new SearchSession(runId, PATIENCE, post, plan.seed);
  during(session);
  const began = performance.now();

  const stop = (error: LabError): void => {
    python.close();
    post({ type: "started", runId, world: 0, layout: null });
    // Nothing was driven, so what the program printed goes out by itself.
    const console = new NumbersSession(runId, PATIENCE, post, plan.seed);
    for (const { stream, text } of session.said) console.out(stream, text);
    console.finish();
    post({ type: "finished", runId, world: 0, duration: 0, outcome: { status: "error", error, checks: [], programTime: 0 } });
  };

  const opened = JSON.parse(python.open(request.code, JSON.stringify({ ...session.config(), patience: 4, searching: true }))) as Opened;
  if (opened.status === "error") return stop(opened.error);

  driver ??= new LoopDriver();
  const states = emptyStates(plan.runTime);
  const search = new SettingsSearch(plan);
  let best: (Omit<SearchFound, "shape"> & { moved: number }) | null = null;
  while (!search.done) {
    const round = search.rounds.length;
    const settings = search.ask();
    const scores: number[] = [];
    const facts: RunFacts[] = [];
    const ways: Float32Array[] = [];
    for (const [index, one] of settings.entries()) {
      const run = driver.run(one, plan.runTime, states);
      const earned = python.score(states.block, states.room, states.count);
      if (typeof earned === "string") return stop((JSON.parse(earned) as Extract<Opened, { status: "error" }>).error);
      // -abs(s.error) of a rover that never moved adds up to -0, which is 0.
      const score = earned + 0;
      scores.push(score);
      facts.push(factsOf(run));
      ways.push(run.way);
      if (best === null || better({ score, moved: run.moved }, best)) {
        best = { settings: one, score, moved: run.moved, round, index, facts: factsOf(run), climb: JSON.parse(python.climb(CLIMB_EVERY)) as number[] };
      }
      if (performance.now() - began > PATIENCE * 1000) return stop(TOO_SLOW);
    }
    search.tell(scores, facts.map((run) => run.moved));
    post({ type: "round", runId, round, settings, scores, facts, ways }, ways.map((way) => way.buffer as ArrayBuffer));
  }

  const shape = JSON.parse(python.close()) as RewardShape | null;
  if (best === null) throw new Error("A search without a round found nothing.");
  const { settings, score, round, index, facts, climb } = best;
  const drive = driveSettings({ runId, scene, settings, seconds: facts.time, checks: request.checks, said: session.said, post });
  post({
    type: "finished",
    runId,
    world: 0,
    duration: drive.duration,
    outcome: { status: "ok", checks: drive.checks, programTime: drive.programTime, used: ["line"], found: { settings, score, round, index, facts, climb, shape } },
  });
}
