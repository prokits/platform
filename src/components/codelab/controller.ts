/**
 * The state of one code lab, outside React: the current run, its recording and where playback is.
 *
 * Python computes a run far faster than real time, so a run has two clocks: the worker fills the
 * recording as fast as it can, and `t` walks through it in real time (or 2x, 4x). Results are
 * shown, and `onResult` / `onPass` called, when `t` reaches the end. That keeps the picture, the
 * console and the checks telling one story.
 */
import { useSyncExternalStore } from "react";
import {
  type CheckSpec,
  type LabNote,
  type LabResult,
  type LabWorld,
  type ProgramKind,
  type ReportCause,
  type RobotAdapter,
  type RunHandle,
  type RunOutcome,
  type RunTarget,
  type SearchRound,
  type ToolboxEntry,
  COURSE_TOOLBOX,
  Recording,
  courseVersions,
  resolveToolbox,
  runtime,
  startRun,
  toolboxStore,
} from "@/lib/python";
import type { SearchPlan } from "@/lib/sim/reward-search";
import type { Playback } from "./playback";

/**
 * - idle: nothing has run yet.
 * - starting: waiting for Python to load.
 * - live: a run is being shown for the first time. The program may still be computing.
 * - ended: playback reached the end and the results are out. The recording can be replayed.
 */
export type Phase = "idle" | "starting" | "live" | "ended";

export type LabConfig = {
  id: string;
  kind: ProgramKind;
  /**
   * The worlds the program runs in: one for an ordinary lab, one per variant otherwise.
   * A lab without variants has a single world with an empty label.
   */
  worlds: LabWorld[];
  /** How many worlds have to pass. Defaults to all of them. */
  require?: number;
  checks: CheckSpec[];
  maxTime: number;
  /** Hints the learner has open, for the result. */
  hints?: number;
  /** How many earlier runs to keep, faint, behind the one on screen. */
  ghosts?: number;
  /** The functions this lab's programs may import from `toolbox`: names, or "name@3.2" for one lesson's version. */
  toolbox?: string[];
  /** Give the program the course's version of each, whatever the learner has saved. */
  courseToolbox?: boolean;
  /** Top-level functions whose text comes back in the result, for the toolbox. */
  saves?: string[];
  /** The lesson the lab is in ("3.4"). It decides which version of a toolbox function the lab gets. */
  lesson?: string | null;
  hardware?: RobotAdapter | null;
  /** Top-level variables whose values come back with each run, for the run log. */
  log?: string[];
  /** What the lab says about a run beyond its checks. */
  notes?: LabNote[];
  /** The program is a `reward(s)`: a run searches with it, then drives the best settings it found. The reward lab's. */
  search?: SearchPlan;
  /** "project": only a project run passes this lab. An ordinary run is practice: judged and shown, never a pass. */
  passBy?: "project";
  onResult?: (result: LabResult) => void;
  onPass?: (result: LabResult) => void;
  /** A run from an earlier visit is on screen again. Nobody is told how it did a second time. */
  onAgain?: (result: LabResult) => void;
};

/**
 * A run in worlds other than the lab's own: a race on tracks drawn when it starts, a project's ten rooms.
 * What it leaves out is the lab's: its checks, its time limit, every world having to pass.
 */
export type ProjectRun = {
  worlds: LabWorld[];
  checks?: CheckSpec[];
  maxTime?: number;
  require?: number;
  /** What one world is called while the run is worked out: "Track" gives "Track 2 of 3". */
  noun: string;
  /**
   * The run is one to count, not to watch: its results are out as soon as Python has worked out every world, and nothing
   * plays until the learner chooses a world. For twenty buildings, where a learner would sit through the first for
   * half a minute before hearing about any.
   */
  counted?: boolean;
  /** Say why each world that failed did (`outcome.cause`): these causes first, then the lab's own. */
  causes?: ReportCause[];
};

/** A project run from an earlier visit, made again so that its worlds can be watched. */
export type RunAgain = { toolbox?: ToolboxEntry[]; /** The world to put in the picture and play. */ show: number };

/** How fast a counted run's worlds play unless the learner has chosen a speed: each is half a minute long. */
const COUNTED_SPEED: Speed = 4;

/** Playback speeds. 16× is for runs a minute long: a three-lap race plays in a few seconds. */
export const SPEEDS = [1, 2, 4, 16] as const;
export type Speed = (typeof SPEEDS)[number];

/** What a real robot was last told, for the robot view. */
export type RobotCommands = { left: number; right: number; led: [number, number, number] | null; beepUntil: number };

/** A run that came before the one on screen, kept to compare with it. */
export type Ghost = {
  /** Which run of this lab it was, counted from 1. */
  run: number;
  code: string;
  /** One recording per world, as the run had them. */
  takes: Recording[];
};

export class LabController implements Playback {
  config: LabConfig;
  phase: Phase = "idle";
  target: RunTarget = "sim";
  /** One recording per world of the run on screen. Empty before the first run. */
  takes: Recording[] = [];
  /** Set while the run on screen is a project run: its worlds are in the picture, not the lab's own. */
  project: ProjectRun | null = null;
  /** Earlier runs that finished, oldest first. Only kept when the lab asks for ghosts. */
  ghosts: Ghost[] = [];
  /** The ghost drawn boldly, by its run number, so it can be told from the others. */
  emphasis: number | null = null;
  /** Which world the picture shows: before a run its scene, afterwards its recording. */
  shown = 0;
  /** Playback time, seconds into the recording on screen. */
  t = 0;
  playing = false;
  speed: Speed = 1;
  /** Set once playback has reached the end of a run. */
  result: LabResult | null = null;
  /** One character per world, once the results are out: "p" passed, "f" did not, "-" not judged (stopped, never started). */
  verdicts = "";
  /** Runs started in this lab since the page loaded. */
  runs = 0;
  /** Runs that finished without passing. */
  failedRuns = 0;
  /** True once any run of this lab has passed, in this visit or an earlier one. */
  passedBefore = false;
  /** True when the run on screen is of the provided solution. */
  usedSolution = false;
  /** The code of the run on screen. */
  code = "";
  robotName: string | undefined;
  commands: RobotCommands = { left: 0, right: 0, led: null, beepUntil: 0 };
  /** Milliseconds Python took for the last run. */
  computeMs = 0;
  /** How many of the lab's hints the learner has opened. */
  hintsOpen = 0;
  /** Bumped on every change, including each playback frame. */
  tick = 0;

  protected handle: RunHandle | null = null;
  protected skipping = false;
  /** Set while the speed is the one a counted run chose: what to go back to for an ordinary run. */
  private usual: Speed | null = null;
  /** Set while the run on screen is one from an earlier visit, made again. */
  again = false;
  private listeners = new Set<() => void>();

  constructor(config: LabConfig) {
    this.config = config;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  protected emit(): void {
    this.tick += 1;
    for (const listener of [...this.listeners]) listener();
  }

  /** The recording on screen. */
  get recording(): Recording | null {
    return this.takes[this.target === "sim" ? this.shown : 0] ?? null;
  }

  /** How the run on screen ended, once playback has reached the end. With variants: in the world on screen. */
  get outcome(): RunOutcome | null {
    return this.phase === "ended" ? (this.recording?.outcome ?? null) : null;
  }

  /** The worlds in the picture: those of the project run on screen, otherwise the lab's own. */
  get worlds(): LabWorld[] {
    return this.project?.worlds ?? this.config.worlds;
  }

  /** The checks a world is judged by: its own, else the project's, else the lab's. An empty list of its own means it is not judged. */
  checksOf(index: number): CheckSpec[] {
    return this.worlds[index]?.checks ?? this.project?.checks ?? this.config.checks;
  }

  /** True when the lab runs its program in several named worlds. */
  get hasVariants(): boolean {
    return this.worlds.length > 1 || this.worlds[0]?.label !== "";
  }

  /** How many worlds have reported how they ended, of how many: the progress of a run still being worked out. */
  get progress(): { done: number; total: number } {
    return { done: this.takes.filter((take) => take.done).length, total: this.takes.length };
  }

  /** True while there is something for Stop to stop. */
  get busy(): boolean {
    return this.phase === "starting" || this.phase === "live";
  }

  /** True when the frame loop has work to do. */
  get animating(): boolean {
    return this.phase === "live" || this.playing;
  }

  get duration(): number {
    return this.recording?.duration ?? 0;
  }

  /** The run on screen has played to its end, so all of it is known and can be scrubbed. */
  get complete(): boolean {
    return this.phase === "ended";
  }

  /** The settings for the next run. Read when a run starts and when it ends. */
  configure(config: LabConfig): void {
    this.config = config;
    if (this.shown >= this.worlds.length) this.shown = 0;
  }

  /** Carry the count of failed runs over from an earlier visit. */
  restoreFailedRuns(count: number): void {
    if (count <= this.failedRuns) return;
    this.failedRuns = count;
    this.emit();
  }

  /** Carry over from an earlier visit that this lab has been passed. */
  restorePassed(): void {
    if (this.passedBefore) return;
    this.passedBefore = true;
    this.emit();
  }

  /** Open hints, or carry the count over from an earlier visit. Hints never close again. */
  showHints(count: number): void {
    if (!(count > this.hintsOpen)) return;
    this.hintsOpen = Math.floor(count);
    this.emit();
  }

  setTarget(target: RunTarget): void {
    if (this.busy || target === this.target) return;
    this.target = target;
    this.clear();
    this.emit();
  }

  /** Forget the run on screen. */
  protected clear(): void {
    this.takes = [];
    this.project = null;
    this.again = false;
    this.ghosts = [];
    this.emphasis = null;
    this.phase = "idle";
    this.result = null;
    this.verdicts = "";
    this.t = 0;
    this.playing = false;
    this.skipping = false;
  }

  /**
   * Show another world: its scene before a run, its recording (from the start) during and after one.
   * Choosing the one already on screen plays it again.
   */
  select(index: number): void {
    if (index < 0 || index >= this.worlds.length || this.target !== "sim") return;
    if (index === this.shown && this.phase !== "ended" && !this.project?.counted) return;
    this.shown = index;
    if (this.takes.length > 0) {
      this.t = 0;
      this.skipping = false;
      this.playing = Boolean(this.recording?.layout);
    }
    this.emit();
  }

  /**
   * The run on screen is about to be replaced: keep it as a ghost if the program ran to its end, whether or not
   * playback had got there. A run that was stopped, or that ended in an error, is half a picture and is not kept.
   * No program is kept twice, and none that is the same as the program about to run, which would only hide under it.
   */
  private keepGhost(next: string): void {
    const keep = this.config.ghosts ?? 0;
    const status = this.settled ? this.recording?.outcome?.status : undefined;
    let ghosts = this.ghosts;
    // A project run is in other worlds: its trails would lie over the wrong rooms.
    if (keep > 0 && this.target === "sim" && !this.project && (status === "ok" || status === "time-limit")) {
      ghosts = [...ghosts.filter((ghost) => ghost.code !== this.code), { run: this.runs, code: this.code, takes: this.takes }];
    }
    ghosts = ghosts.filter((ghost) => ghost.code !== next).slice(-Math.max(0, keep));
    if (ghosts.length !== this.ghosts.length || ghosts.some((ghost, i) => ghost !== this.ghosts[i])) this.ghosts = ghosts;
    if (this.emphasis !== null && !this.ghosts.some((ghost) => ghost.run === this.emphasis)) this.emphasis = null;
  }

  /** Draw one ghost boldly (by its run number), or none. */
  emphasise(run: number | null): void {
    if (this.emphasis === run) return;
    this.emphasis = run;
    this.emit();
  }

  forgetGhosts(): void {
    if (this.ghosts.length === 0) return;
    this.ghosts = [];
    this.emphasis = null;
    this.emit();
  }

  /** The toolbox as the next run will get it: the learner's functions, or the course's where they have none. Null for a lab without one. */
  toolbox(): { entries: ToolboxEntry[]; missing: string[] } | null {
    const names = this.config.toolbox;
    if (!names) return null;
    const lesson = this.config.lesson ?? null;
    return this.config.courseToolbox ? courseVersions(names, lesson, COURSE_TOOLBOX) : resolveToolbox(names, lesson, toolboxStore.get(), COURSE_TOOLBOX);
  }

  /**
   * Run a program: in the lab's own worlds, or with `project` in that run's (a race, a project's rooms).
   * A project run only happens in the simulator. `again` makes a run of an earlier visit again, to be watched and not
   * counted: with the toolbox it had, and straight to the world the learner chose.
   */
  run(code: string, usedSolution = false, project: ProjectRun | null = null, again: RunAgain | null = null): void {
    this.handle?.stop();
    this.handle = null;

    const target = this.target;
    if (target !== "sim" || !project?.worlds.length) project = null;
    // A real robot is one world, whatever the lab's variants say.
    const worlds = project ? project.worlds : target === "sim" ? this.config.worlds : this.config.worlds.slice(0, 1);
    const takes = worlds.map(() => new Recording());
    this.keepGhost(code);
    if (project) this.ghosts = [];
    if (project !== this.project) this.shown = again && project ? again.show : 0;
    this.project = project;
    this.again = again !== null;
    this.takes = takes;
    this.code = code;
    this.usedSolution = usedSolution;
    this.t = 0;
    // A counted run plays nothing by itself, but a world the learner has asked to see again does.
    this.playing = !project?.counted || again !== null;
    if (project?.counted && this.speed === 1) {
      this.usual = this.speed;
      this.speed = COUNTED_SPEED;
    } else if (!project && this.usual !== null) {
      this.speed = this.usual;
      this.usual = null;
    }
    this.skipping = false;
    this.result = null;
    this.verdicts = "";
    this.robotName = undefined;
    this.commands = { left: 0, right: 0, led: null, beepUntil: 0 };
    this.runs += 1;
    this.phase = runtime.hasIdle() ? "live" : "starting";
    const current = () => this.takes === takes;

    const { hardware, saves, log, notes, search } = this.config;
    const checks = project?.checks ?? this.config.checks;
    const maxTime = project?.maxTime ?? this.config.maxTime;
    const toolbox = again?.toolbox ?? this.toolbox()?.entries;
    this.handle = startRun(
      { code, scene: worlds[0].scene, noise: worlds[0].noise, worlds, checks, maxTime, target, hardware: target === "hardware" ? this.observe(hardware ?? null) : null, toolbox, saves, log, notes, causes: project?.causes, search },
      {
        onRound: (round) => {
          if (current()) this.searched(round);
        },
        onPhase: (phase) => {
          if (!current()) return;
          this.phase = phase === "starting" ? "starting" : "live";
          this.emit();
        },
        onStarted: (world, layout, robotName) => {
          if (!current()) return;
          takes[world]?.start(layout);
          this.robotName = robotName;
          this.phase = "live";
          this.emit();
        },
        onBatch: (batch) => {
          if (!current()) return;
          const take = takes[batch.world];
          if (!take) return;
          take.append(batch);
          // Simulated runs are redrawn by the frame loop; a real robot's clock moves only when it reports in.
          if (!take.layout && take === this.recording) {
            this.t = take.duration;
            this.emit();
          }
        },
        onFinished: (world, outcome, duration) => {
          if (!current()) return;
          takes[world]?.finish(outcome, duration);
          // One more world is in: the progress line of a long run moves on.
          if (takes.length > 1) this.emit();
        },
        onDone: (computeMs) => {
          if (!current()) return;
          this.handle = null;
          this.computeMs = computeMs;
          // Every world may have reported, and the run been played to its end, a frame before this arrives: an ended run stays ended.
          if (this.phase !== "ended") this.phase = "live";
          // A run with no frames (a real robot, or one that never started) has nothing to play back.
          const recording = this.recording;
          if (recording && !recording.layout) {
            this.t = recording.duration;
            this.end(this.again);
          } else if (project?.counted) this.end(this.again);
          this.emit();
        },
      },
    );
    this.emit();
  }

  /** One round of a settings search is in. Only a lab that searches hears of any. */
  protected searched(round: SearchRound): void {
    void round;
  }

  /** Watch what the program tells the robot, so the page can show it. */
  private observe(adapter: RobotAdapter | null): RobotAdapter | null {
    if (!adapter) return null;
    const commands = this.commands;
    return {
      begin: () => adapter.begin(),
      end: () => adapter.end(),
      telemetry: () => adapter.telemetry(),
      onAbort: adapter.onAbort ? (listener) => adapter.onAbort!(listener) : undefined,
      wheels: (left, right) => {
        commands.left = left;
        commands.right = right;
        adapter.wheels(left, right);
      },
      stop: () => {
        commands.left = 0;
        commands.right = 0;
        adapter.stop();
      },
      led: (r, g, b) => {
        commands.led = [r, g, b];
        return adapter.led(r, g, b);
      },
      beep: (hz, seconds) => {
        commands.beepUntil = performance.now() + seconds * 1000;
        return adapter.beep(hz, seconds);
      },
    };
  }

  /** Stop the run on screen where it is. Always works: a busy worker is terminated and replaced. */
  stop(): void {
    if (!this.busy) return;
    this.handle?.stop();
    this.handle = null;
    const recording = this.recording;
    if (!recording || this.phase === "starting") {
      // Nothing had happened yet: go back to how things were.
      this.clear();
      this.runs = Math.max(0, this.runs - 1);
      this.emit();
      return;
    }
    recording.truncate(this.t);
    this.t = recording.duration;
    // A program with no robot has no clock to have stopped it at.
    recording.note(this.config.kind === "python" ? "Stopped." : `Stopped at ${this.t.toFixed(2)} s.`);
    // Stopping ends the whole run: no world is judged, though what was recorded in each can still be watched.
    for (const take of this.takes) take.finish({ status: "stopped", checks: [], programTime: take === recording ? this.t : take.duration });
    this.end();
    this.emit();
  }

  /** Called once per animation frame while `animating`. */
  advance(dt: number): void {
    const recording = this.recording;
    if (!recording) return;
    if (!recording.layout) {
      // A real robot: the clock on screen is the program's own.
      if (this.phase === "live" && this.t !== recording.duration) {
        this.t = recording.duration;
        this.emit();
      }
      return;
    }
    const before = this.t;
    if (this.skipping && recording.done) {
      this.t = recording.duration;
      this.skipping = false;
    } else if (this.playing) {
      this.t = Math.min(recording.duration, this.t + dt * this.speed);
    }
    if (this.phase === "live" && this.settled && this.t >= recording.duration - 1e-6) {
      this.end(this.again);
    } else if (this.phase === "ended" && this.playing && this.t >= recording.duration - 1e-6) {
      this.playing = false;
    } else if (this.t === before) {
      return;
    }
    this.emit();
  }

  /** True once every world of the run has reported how it ended. */
  protected get settled(): boolean {
    return this.takes.length > 0 && this.takes.every((take) => take.done);
  }

  /** Playback has reached the end: judge the run and tell whoever asked. `again` is a run from an earlier visit put back on screen, which nobody is told about twice. */
  protected end(again = false): void {
    const recording = this.recording;
    if (!recording || !this.settled || this.phase === "ended") return;
    this.phase = "ended";
    // A counted run is over when it has been worked out. A world the learner is watching by then goes on playing.
    const watched = Boolean(this.project?.counted) && this.playing;
    if (!watched) {
      this.playing = false;
      this.skipping = false;
      this.t = recording.duration;
    }

    const sim = this.target === "sim";
    const worlds = this.worlds;
    const outcomes = this.takes.map((take) => take.outcome as RunOutcome);
    const ran = (outcome: RunOutcome) => outcome.status === "ok" || outcome.status === "time-limit";
    const specsOf = (i: number): CheckSpec[] => worlds[i]?.checks ?? this.project?.checks ?? this.config.checks;
    // A world with nothing to judge it by, its own empty list or a lab without checks, is played and not judged: it is no part of the pass.
    const open = outcomes.map((outcome, i) => outcome.unjudged === true || specsOf(i).length === 0);
    const passes = outcomes.map((outcome, i) => sim && !open[i] && ran(outcome) && outcome.checks.every((check) => check.pass));
    // Stopping a run by hand, or failing to start one, says nothing about the code.
    const judged = sim && !outcomes.some((outcome) => outcome.status === "stopped" || outcome.status === "unavailable");
    const counted = open.filter((skip) => !skip).length;
    const needed = Math.max(1, Math.min(counted, Math.round((this.project ? this.project.require : this.config.require) ?? counted)));
    // A check marked `always` is outside the "enough of them" bargain: one case that fails it fails the run.
    const broken = outcomes.flatMap((outcome, i) => (!sim || open[i] ? [] : outcome.checks.filter((check) => !check.pass && specsOf(i)[check.index]?.always === true).map((check) => ({ index: i, world: worlds[i]?.label ?? "", type: specsOf(i)[check.index].type, check }))));
    // With nothing to judge, a run passes as a lab without checks does: by finishing.
    const passed = judged && (counted === 0 ? outcomes.every(ran) : passes.filter(Boolean).length >= needed && broken.length === 0);
    this.verdicts = passes.map((pass, i) => (!judged || open[i] ? "-" : pass ? "p" : "f")).join("");
    // In a lab that is passed by its project, an ordinary run is practice: it can go well, and it never passes the lab.
    const practice = this.config.passBy === "project" && !this.project;
    if (!passed && judged && !again) this.failedRuns += 1;
    if (passed && !practice) this.passedBefore = true;

    // The world that explains the result: the first that passed when the run passed, otherwise the first that did not.
    // When enough passed and a check no case may fail did not hold, it is the case that broke it.
    let tells = !passed && broken.length > 0 && passes.filter(Boolean).length >= needed ? broken[0].index : passes.findIndex((pass, i) => !open[i] && pass === passed);
    if (tells < 0) tells = Math.max(0, open.indexOf(false));
    const telling = outcomes[tells];
    const result: LabResult = {
      id: this.config.id,
      passed,
      status: telling.status,
      checks: telling.checks,
      error: telling.error,
      time: telling.programTime,
      code: this.code,
      failedRuns: this.failedRuns,
      usedSolution: this.usedSolution,
      target: this.target,
      hints: this.config.hints ?? 0,
    };
    if (sim && this.hasVariants) {
      result.variants = outcomes.map((outcome, i) => ({
        label: worlds[i]?.label ?? "",
        passed: passes[i],
        ...(open[i] ? { unjudged: true } : {}),
        status: outcome.status,
        checks: outcome.checks,
        error: outcome.error,
        time: outcome.programTime,
      }));
      result.world = worlds[tells]?.label ?? "";
    }
    const saved = outcomes.find((outcome) => outcome.saved)?.saved;
    if (saved) result.saved = saved;
    if (telling.logged) result.logged = telling.logged;
    if (telling.notes?.length) result.notes = telling.notes;
    if (this.project) result.run = "project";
    else if (practice) result.run = "practice";
    // The checks no case may fail, and the cases that failed them. They may be all that stands between this run and a pass.
    if (judged && !passed && broken.length > 0) {
      result.broken = broken.map(({ world, type, check }) => ({ world, type, check }));
      if (passes.filter(Boolean).length >= needed) result.enough = true;
    }
    this.result = result;
    // Of a counted run, the picture shows the world the checks under it speak of, as it ended.
    if (this.project?.counted && !watched) {
      this.shown = tells;
      this.t = this.duration;
    }
    if (again) {
      this.config.onAgain?.(result);
      return;
    }
    this.config.onResult?.(result);
    if (passed && !practice) this.config.onPass?.(result);
  }

  seek(t: number): void {
    const recording = this.recording;
    if (!recording?.layout) return;
    this.t = Math.max(0, Math.min(recording.duration, t));
    this.playing = false;
    this.emit();
  }

  togglePlay(): void {
    const recording = this.recording;
    if (!recording?.layout) return;
    if (this.playing) {
      this.playing = false;
    } else {
      if (this.phase === "ended" && this.t >= recording.duration - 1e-6) this.t = 0;
      this.playing = true;
    }
    this.emit();
  }

  setSpeed(speed: Speed): void {
    if (speed === this.speed) return;
    this.speed = speed;
    this.usual = null;
    this.emit();
  }

  skipToEnd(): void {
    const recording = this.recording;
    if (!recording?.layout) return;
    if (recording.done) {
      this.t = recording.duration;
      if (this.phase === "live") this.end();
      else this.playing = false;
    } else {
      this.skipping = true;
    }
    this.emit();
  }

  /** Forget the run on screen (the scene changed under it). */
  reset(): void {
    this.handle?.stop();
    this.handle = null;
    this.clear();
    this.emit();
  }

  dispose(): void {
    this.handle?.stop();
    this.handle = null;
  }
}

/** One value outside React, for `useSyncExternalStore`: something an effect may set without a second render pass of its own. */
export class Cell<T> {
  value: T;
  private listeners = new Set<() => void>();

  constructor(value: T) {
    this.value = value;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  get = (): T => this.value;

  set(value: T): void {
    if (Object.is(value, this.value)) return;
    this.value = value;
    this.emit();
  }

  protected emit(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

/**
 * The program text. It changes on every keystroke, and only what shows the text needs to know.
 * `version` goes up when the whole program is put in place from outside the code view (the saved one, the
 * starter, the one a link brought), so a view that keeps its own picture of the text knows to start again.
 */
export class TextStore extends Cell<string> {
  version = 0;

  getVersion = (): number => this.version;

  replace(value: string): void {
    this.value = value;
    this.version += 1;
    this.emit();
  }
}

/** Read something from a lab's state and re-render when it changes. Keep `select` cheap and return a primitive. */
export function useLab<T, L extends LabController>(lab: L, select: (lab: L) => T): T {
  return useSyncExternalStore(
    lab.subscribe,
    () => select(lab),
    () => select(lab),
  );
}

/** Re-render on every change, including each playback frame. For the things that move. A lab, or anything else that plays a recording. */
export function useLabFrame(lab: Playback): number {
  return useSyncExternalStore(
    lab.subscribe,
    () => lab.tick,
    () => lab.tick,
  );
}
