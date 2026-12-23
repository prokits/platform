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
  type LabKind,
  type LabResult,
  type RobotAdapter,
  type RunHandle,
  type RunOutcome,
  type RunTarget,
  Recording,
  type Scene,
  runtime,
  startRun,
} from "@/lib/python";
import type { RoverNoise } from "@/lib/sim";

/**
 * - idle: nothing has run yet.
 * - starting: waiting for Python to load.
 * - live: a run is being shown for the first time. The program may still be computing.
 * - ended: playback reached the end and the results are out. The recording can be replayed.
 */
export type Phase = "idle" | "starting" | "live" | "ended";

export type LabConfig = {
  id: string;
  kind: LabKind;
  scene: Scene;
  checks: CheckSpec[];
  maxTime: number;
  noise?: RoverNoise;
  hardware?: RobotAdapter | null;
  onResult?: (result: LabResult) => void;
  onPass?: (result: LabResult) => void;
};

export const SPEEDS = [1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/** What a real robot was last told, for the robot view. */
export type RobotCommands = { left: number; right: number; led: [number, number, number] | null; beepUntil: number };

export class LabController {
  config: LabConfig;
  phase: Phase = "idle";
  target: RunTarget = "sim";
  recording: Recording | null = null;
  /** Playback time, seconds into the recording. */
  t = 0;
  playing = false;
  speed: Speed = 1;
  /** Set once playback has reached the end of a run. */
  outcome: RunOutcome | null = null;
  result: LabResult | null = null;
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
  /** Bumped on every change, including each playback frame. */
  tick = 0;

  private handle: RunHandle | null = null;
  private skipping = false;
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

  private emit(): void {
    this.tick += 1;
    for (const listener of [...this.listeners]) listener();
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

  /** The settings for the next run. Read when a run starts and when it ends. */
  configure(config: LabConfig): void {
    this.config = config;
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

  setTarget(target: RunTarget): void {
    if (this.busy || target === this.target) return;
    this.target = target;
    this.recording = null;
    this.phase = "idle";
    this.outcome = null;
    this.result = null;
    this.t = 0;
    this.playing = false;
    this.emit();
  }

  run(code: string, usedSolution = false): void {
    this.handle?.stop();
    this.handle = null;

    const recording = new Recording();
    const target = this.target;
    this.recording = recording;
    this.code = code;
    this.usedSolution = usedSolution;
    this.t = 0;
    this.playing = true;
    this.skipping = false;
    this.outcome = null;
    this.result = null;
    this.robotName = undefined;
    this.commands = { left: 0, right: 0, led: null, beepUntil: 0 };
    this.runs += 1;
    this.phase = runtime.hasIdle() ? "live" : "starting";
    const current = () => this.recording === recording;

    const { scene, checks, maxTime, noise, hardware } = this.config;
    this.handle = startRun(
      { code, scene, checks, maxTime, noise, target, hardware: target === "hardware" ? this.observe(hardware ?? null) : null },
      {
        onPhase: (phase) => {
          if (!current()) return;
          this.phase = phase === "starting" ? "starting" : "live";
          this.emit();
        },
        onStarted: (layout, robotName) => {
          if (!current()) return;
          recording.start(layout);
          this.robotName = robotName;
          this.phase = "live";
          this.emit();
        },
        onBatch: (batch) => {
          if (!current()) return;
          recording.append(batch);
          // Simulated runs are redrawn by the frame loop; a real robot's clock moves only when it reports in.
          if (!recording.layout) {
            this.t = recording.duration;
            this.emit();
          }
        },
        onDone: (outcome, duration, computeMs) => {
          if (!current()) return;
          this.handle = null;
          this.computeMs = computeMs;
          recording.finish(outcome, duration);
          this.phase = "live";
          // A run with no frames (a real robot, or one that never started) has nothing to play back.
          if (!recording.layout) {
            this.t = recording.duration;
            this.end();
          }
          this.emit();
        },
      },
    );
    this.emit();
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
      this.recording = null;
      this.phase = "idle";
      this.playing = false;
      this.runs = Math.max(0, this.runs - 1);
      this.emit();
      return;
    }
    recording.truncate(this.t);
    this.t = recording.duration;
    recording.note(`Stopped at ${this.t.toFixed(2)} s.`);
    recording.finish({ status: "stopped", checks: [], programTime: this.t });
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
    if (this.phase === "live" && recording.done && this.t >= recording.duration - 1e-6) {
      this.end();
    } else if (this.phase === "ended" && this.playing && this.t >= recording.duration - 1e-6) {
      this.playing = false;
    } else if (this.t === before) {
      return;
    }
    this.emit();
  }

  private end(): void {
    const recording = this.recording;
    const outcome = recording?.outcome;
    if (!recording || !outcome || this.phase === "ended") return;
    this.phase = "ended";
    this.playing = false;
    this.skipping = false;
    this.t = recording.duration;
    this.outcome = outcome;

    const completed = outcome.status === "ok" || outcome.status === "time-limit";
    const passed = this.target === "sim" && completed && outcome.checks.every((check) => check.pass);
    // Stopping a run by hand, or failing to start one, says nothing about the code.
    const counts = this.target === "sim" && outcome.status !== "stopped" && outcome.status !== "unavailable";
    if (!passed && counts) this.failedRuns += 1;
    if (passed) this.passedBefore = true;
    const result: LabResult = {
      id: this.config.id,
      passed,
      status: outcome.status,
      checks: outcome.checks,
      error: outcome.error,
      time: outcome.programTime,
      code: this.code,
      failedRuns: this.failedRuns,
      usedSolution: this.usedSolution,
      target: this.target,
    };
    this.result = result;
    this.config.onResult?.(result);
    if (passed) this.config.onPass?.(result);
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
    this.recording = null;
    this.phase = "idle";
    this.outcome = null;
    this.result = null;
    this.t = 0;
    this.playing = false;
    this.emit();
  }

  dispose(): void {
    this.handle?.stop();
    this.handle = null;
  }
}

/** Read something from a lab's state and re-render when it changes. Keep `select` cheap and return a primitive. */
export function useLab<T>(lab: LabController, select: (lab: LabController) => T): T {
  return useSyncExternalStore(
    lab.subscribe,
    () => select(lab),
    () => select(lab),
  );
}

/** Re-render on every change, including each playback frame. For the things that move. */
export function useLabFrame(lab: LabController): number {
  return useLab(lab, (l) => l.tick);
}
