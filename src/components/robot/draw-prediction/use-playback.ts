"use client";

import { useCallback, useState } from "react";
import { useConst, useFrame, useReducedMotion, useRedraw } from "@/components/stage";
import { type RecordedRun, stepAt } from "./run";

export type PlaybackStatus = "idle" | "playing" | "done";

export type Playback = {
  /** "idle": at the start, nothing shown. "playing": the run is being drawn. "done": all of it has been shown. */
  status: PlaybackStatus;
  /** Where the playback is, s, and the matching step of the run. */
  time: number;
  step: number;
  /** Counts finished playbacks, so an effect can react to each one. */
  finished: number;
  /** True when the learner asked for less motion: play() then shows the whole run at once, with `seek` to look through it. */
  instant: boolean;
  play: () => void;
  reset: () => void;
  seek: (time: number) => void;
};

class Clock {
  time = 0;
  set(time: number): void {
    this.time = time;
  }
}

/**
 * Play a recorded run back in real time. Whenever a different run is handed in, playback returns to the start.
 * `speed` is simulated seconds per real second.
 */
export function usePlayback(run: RecordedRun, speed = 1): Playback {
  const instant = useReducedMotion();
  const redraw = useRedraw();
  const [state, setState] = useState<{ run: RecordedRun; status: PlaybackStatus; finished: number }>({ run, status: "idle", finished: 0 });
  // The clock is mutable, like a simulation object: it changes every frame and a redraw shows it.
  const clock = useConst(() => new Clock());

  // A new run (other wheel speeds, another room) starts from the beginning. Deriving it here keeps the first paint right.
  let live = state;
  if (state.run !== run) {
    live = { run, status: "idle", finished: state.finished };
    setState(live);
    clock.set(0);
  }

  useFrame((dt) => {
    clock.set(Math.min(run.duration, clock.time + dt * speed));
    if (clock.time >= run.duration) setState((s) => (s.status === "playing" ? { ...s, status: "done", finished: s.finished + 1 } : s));
    else redraw();
  }, live.status === "playing");

  const play = useCallback(() => {
    clock.set(instant ? run.duration : 0);
    setState((s) => (instant || run.duration === 0 ? { ...s, status: "done", finished: s.finished + 1 } : { ...s, status: "playing" }));
    redraw();
  }, [instant, run, redraw, clock]);

  const reset = useCallback(() => {
    clock.set(0);
    setState((s) => ({ ...s, status: "idle" }));
    redraw();
  }, [redraw, clock]);

  const seek = useCallback(
    (t: number) => {
      clock.set(Math.max(0, Math.min(run.duration, t)));
      redraw();
    },
    [run, redraw, clock],
  );

  const now = live.status === "idle" ? 0 : clock.time;
  return { status: live.status, time: now, step: stepAt(run, now), finished: live.finished, instant, play, reset, seek };
}
