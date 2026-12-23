"use client";

import { useMemo } from "react";
import type { RoverScene } from "@/lib/python/types";
import { type Behaviour, behaviourDuration, createBehaviour } from "@/lib/sim/behaviours";
import { type RecordedRun, atRest, recordRun } from "./run";

/** What decides the real path: a ready-made behaviour, or the code of a code lab on the same page. */
export type PathProgram = Behaviour | { lab: string };

/**
 * Where the real path comes from. Anything that can produce a RecordedRun can be a source: a behaviour run
 * headless (below), or, later, the recording of a code lab's last run.
 */
export type PathSource = { status: "ready"; run: RecordedRun } | { status: "unavailable"; title: string; detail: string };

/** A behaviour with no fixed length runs for this long, s, unless the author says otherwise. */
const OPEN_ENDED_SECONDS = 10;

/** Run a behaviour from start to finish without a screen, at the simulator's fixed step. */
export function behaviourRun(scene: RoverScene, behaviour: Exclude<Behaviour, { type: "python" }>, seconds?: number, seed = 1): RecordedRun {
  const brain = createBehaviour(behaviour);
  const known = behaviourDuration(behaviour);
  // A timed program runs to its end, plus the moment the wheels take to stop.
  const limit = seconds ?? (known !== undefined ? known + 2 : OPEN_ENDED_SECONDS);
  return recordRun(scene.world, (rover, t) => brain.step(rover, t), {
    duration: limit,
    params: scene.rover,
    noise: scene.noise,
    seed,
    until: (rover) => brain.done() && atRest(rover),
  });
}

/**
 * The real path for a program. A hook, so that a source which arrives later (a code lab's run) can plug in
 * here without the stage changing.
 */
export function usePathSource(scene: RoverScene, program: PathProgram, seconds?: number, seed?: number): PathSource {
  const key = JSON.stringify(program);
  return useMemo<PathSource>(() => {
    const p = JSON.parse(key) as PathProgram;
    if ("lab" in p) {
      return {
        status: "unavailable",
        title: "A code lab cannot feed a drawn prediction yet",
        detail: `This step asks for the path of the code lab "${p.lab}". The code lab does not share its runs with other widgets yet, so there is no real path to draw. Use a behaviour for now, for example program={{ type: "timed", steps: [[0.5, 0.25, 4]] }}.`,
      };
    }
    if (p.type === "python") {
      return {
        status: "unavailable",
        title: "Python behaviours cannot run here yet",
        detail: "A python behaviour runs in the code lab's worker, which this widget cannot reach yet. Use a timed, wander, stop-at or follow-line behaviour.",
      };
    }
    return { status: "ready", run: behaviourRun(scene, p, seconds, seed) };
  }, [scene, key, seconds, seed]);
}
