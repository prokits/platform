/**
 * The reward lab's state, outside React: a code lab's, with ten rounds of runs in front of the drive.
 *
 * A search is computed in under a second, and shown over several: each round's twenty runs drive at once, sped up, and
 * the best five of them stand out before the next round comes. Then the best settings of all drive the loop, as a run
 * of a code lab does, and the results are out when that drive has played to its end.
 */
import { Recording, type RoverScene, type SearchFound, type SearchRound } from "@/lib/python";
import { driveRound, driveSettings } from "@/lib/python/search";
import { type SearchPlan, better } from "@/lib/sim/reward-search";
import { type LabConfig, LabController } from "../controller";
import { type KeptSearch, openSearch } from "./searches";

/** How long a round is on screen, s: the first long enough to see what it shows, the rest as fast as the eye follows. */
const FIRST_ROUND = 3;
const ROUND = 0.5;
/** The share of that time its rovers drive. In the rest they stand where they ended, and the kept ones stand out. */
const DRIVEN = { first: 0.65, rest: 0.7 };
/** A round looked at again, s. */
const LOOKED_AT = 1.6;
/** How fast the best settings' drive plays until the learner says otherwise. */
const DRIVE_SPEED = 4;

/** The round in the picture. `drive` goes from 0 to 1 while its rovers go, and `settled` says that its best are known. */
export type RoundShown = { round: SearchRound; drive: number; settled: boolean };

export class SearchController extends LabController {
  /** Every round the search has sent so far. */
  rounds: SearchRound[] = [];
  /** How many of them have been shown to their end: what the chart draws. */
  seen = 0;
  /** A round the learner has gone back to, or null. */
  look: number | null = null;
  /** Rounds are shown at a pace. Off for someone who prefers reduced motion. */
  private pace = true;
  private readonly plan: SearchPlan;
  private clock = 0;
  private lookClock = 0;
  private hurry = false;

  constructor(config: LabConfig & { search: SearchPlan }) {
    super(config);
    this.plan = config.search;
    this.speed = DRIVE_SPEED;
  }

  /** The rounds are on: the search is still sending them, or the picture has not caught up. */
  get searching(): boolean {
    return this.phase === "live" && this.seen < this.plan.rounds;
  }

  /** What the search found, once all its rounds have been shown. */
  get found(): SearchFound | null {
    return this.seen >= this.plan.rounds ? (this.recording?.outcome?.found ?? null) : null;
  }

  /** The best score of the rounds shown so far. */
  get bestSoFar(): number | null {
    return this.seen > 0 ? bestLine(this.rounds.slice(0, this.seen))[this.seen - 1] : null;
  }

  /** The round in the picture, or null while the best settings are in it. */
  get inView(): RoundShown | null {
    if (this.look !== null) {
      const round = this.rounds[this.look];
      return round ? stage(round, this.lookClock, DRIVEN.first) : null;
    }
    if (!this.searching) return null;
    const now = this.rounds[this.seen];
    if (now) return stage(now, this.clock, this.seen === 0 ? DRIVEN.first : DRIVEN.rest);
    // The next one is not in yet: leave the last where it ended.
    const last = this.rounds[this.seen - 1];
    return last ? stage(last, 1, 1) : null;
  }

  override get animating(): boolean {
    return super.animating || (this.look !== null && this.lookClock < 1);
  }

  setPace(pace: boolean): void {
    this.pace = pace;
  }

  private forget(): void {
    this.rounds = [];
    this.seen = 0;
    this.look = null;
    this.clock = 0;
    this.lookClock = 0;
    this.hurry = false;
  }

  protected override clear(): void {
    super.clear();
    this.forget();
  }

  override run(code: string, usedSolution = false): void {
    this.forget();
    super.run(code, usedSolution);
  }

  protected override searched(round: SearchRound): void {
    this.rounds = [...this.rounds, round];
    // Ten pictures in a third of a second would be a flicker: without a pace they are all shown as over, at once.
    if (!this.pace && this.rounds.length >= this.plan.rounds) {
      this.seen = this.rounds.length;
      this.emit();
    }
  }

  override advance(dt: number): void {
    if (this.look !== null && this.lookClock < 1) {
      this.lookClock = this.pace ? Math.min(1, this.lookClock + dt / LOOKED_AT) : 1;
      this.emit();
      return;
    }
    if (!this.searching) {
      super.advance(dt);
      return;
    }
    if (this.hurry) this.seen = this.rounds.length;
    else if (!this.pace) return;
    if (this.seen < this.rounds.length) {
      this.clock += dt / (this.seen === 0 ? FIRST_ROUND : ROUND);
      if (this.clock >= 1) {
        this.seen += 1;
        this.clock = 0;
      }
    }
    this.emit();
  }

  /** During the rounds: on to the best settings. During their drive: on to the result. */
  override skipToEnd(): void {
    if (!this.searching) {
      super.skipToEnd();
      return;
    }
    this.hurry = true;
    this.seen = this.rounds.length;
    this.emit();
  }

  override stop(): void {
    const recording = this.recording;
    if (!this.searching || !recording) {
      // The search is over and its result stands: what is left to stop is the drive, so go to the end of it.
      if (this.found && this.phase === "live") super.skipToEnd();
      else super.stop();
      return;
    }
    this.handle?.stop();
    this.handle = null;
    recording.truncate(0);
    recording.note(`Stopped in round ${Math.min(this.plan.rounds, this.seen + 1)} of ${this.plan.rounds}.`);
    recording.finish({ status: "stopped", checks: [], programTime: 0 });
    this.end();
    this.emit();
  }

  /** Show the runs of one round again, or with null go back to the best settings. Only once the search is over. */
  lookAt(round: number | null): void {
    if (this.phase !== "ended" || (round !== null && !this.rounds[round])) return;
    if (round !== null) {
      const one = this.rounds[round];
      // A search that a reload brought back has kept what its runs did, and not where they went.
      if (one.ways.length === 0) this.rounds = this.rounds.map((other) => (other === one ? { ...one, ways: driveRound(one.settings, this.plan).ways } : other));
    }
    this.look = round;
    this.lookClock = this.pace ? 0 : 1;
    if (round !== null) this.playing = false;
    this.emit();
  }

  /** Put a search from an earlier visit back on screen, with its result. False when it was made with other rules. */
  bringBack(kept: KeptSearch | null): boolean {
    const opened = openSearch(kept, this.plan);
    const scene = this.config.worlds[0]?.scene as RoverScene;
    if (!kept || !opened || this.phase !== "idle") return false;
    const take = new Recording();
    const drive = driveSettings({
      runId: 0,
      scene,
      settings: opened.found.settings,
      seconds: opened.found.facts.time,
      checks: this.config.checks,
      post: (message) => {
        if (message.type === "started") take.start(message.layout);
        else if (message.type === "batch") take.append(message);
      },
    });
    take.finish({ status: "ok", checks: drive.checks, programTime: drive.programTime, used: ["line"], found: opened.found }, drive.duration);
    this.rounds = opened.rounds;
    this.seen = opened.rounds.length;
    this.takes = [take];
    this.code = kept.code;
    this.usedSolution = kept.solution === true;
    this.phase = "live";
    this.end(true);
    this.emit();
    return true;
  }
}

function stage(round: SearchRound, clock: number, driven: number): RoundShown {
  return { round, drive: Math.min(1, clock / driven), settled: clock >= driven };
}

/** The best score after each round. */
export function bestLine(rounds: readonly SearchRound[]): number[] {
  let best = -Infinity;
  return rounds.map((round) => (best = Math.max(best, ...round.scores)));
}

/** Which runs of a round the next one is drawn from: the best `keep` of them, as the search orders them. */
export function keptOf(round: SearchRound, keep: number): Set<number> {
  const order = round.scores.map((score, i) => ({ i, score, moved: round.facts[i].moved }));
  order.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
  return new Set(order.slice(0, keep).map((run) => run.i));
}

/** What the picked runs of a round did, for the line under the picture. */
export function driven(round: SearchRound, which: (i: number) => boolean): { runs: number; metres: number; left: number } {
  const facts = round.facts.filter((_, i) => which(i));
  return { runs: facts.length, metres: facts.length > 0 ? facts.reduce((sum, run) => sum + run.moved, 0) / facts.length : 0, left: facts.filter((run) => run.left !== null).length };
}
