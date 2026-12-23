"use client";

import { useEffect, useMemo, useState } from "react";
import { useDelayed, useLessonLabel } from "@/components/codelab/hooks";
import { useLabCode } from "@/components/codelab/registry";
import { computeRuns } from "@/lib/python/headless";
import type { Recording } from "@/lib/python/recording";
import type { RunHandle } from "@/lib/python/runtime";
import { type RoverScene, SIM_DT } from "@/lib/python/types";
import { type Behaviour, behaviourDuration, createBehaviour } from "@/lib/sim/behaviours";
import { type RecordedRun, atRest, recordRun } from "./run";

/** What decides the real path: a ready-made behaviour, or the code of a code lab on the same page. */
export type PathProgram = Behaviour | { lab: string };

/**
 * Where the real path comes from. Anything that can produce a RecordedRun can be a source: a behaviour run
 * headless (below), or a Python program run without a picture in the code lab's worker.
 */
export type PathSource =
  | {
      status: "ready";
      run: RecordedRun;
      /** True while the real path is still being worked out. Until it is, `run` is the rover standing at its start. */
      pending?: boolean;
    }
  | { status: "unavailable"; title: string; detail: string };

/** A behaviour with no fixed length runs for this long, s, unless the author says otherwise. */
const OPEN_ENDED_SECONDS = 10;
/** A Python program is cut off after this long, s, unless the author says otherwise. */
const PYTHON_SECONDS = 30;
/** How long to wait for a code lab to turn up on the page before saying it is missing, ms. */
const LAB_WAIT_MS = 1500;
/** A learner who is typing gets a moment to finish before their program is run again, ms. */
const SETTLE_MS = 300;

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

/** Trace points are this far apart, m: the same spacing as `recordRun`. */
const TRACE_SPACING = 0.01;

/** A run recorded by the code lab's worker, in the form the drawn prediction plays back. Null when it holds no rover. */
export function recordingRun(recording: Recording): RecordedRun | null {
  if (recording.layout?.kind !== "rover" || recording.count === 0) return null;
  const run: RecordedRun = { dt: SIM_DT, poses: [], left: [], right: [], odometer: [], bumper: [], reachedAt: {}, duration: (recording.count - 1) * SIM_DT, trace: [], traceStep: [] };
  let driven = 0;
  for (let i = 0; i < recording.count; i++) {
    const pose = { x: recording.at(i, 0), y: recording.at(i, 1), theta: recording.at(i, 2) };
    if (i > 0) driven += Math.hypot(pose.x - run.poses[i - 1].x, pose.y - run.poses[i - 1].y);
    run.poses.push(pose);
    run.left.push(recording.at(i, 3));
    run.right.push(recording.at(i, 4));
    run.odometer.push(driven);
    run.bumper.push(recording.at(i, 6) > 0.5);
    const last = run.trace[run.trace.length - 1];
    if (!last || Math.hypot(last.x - pose.x, last.y - pose.y) >= TRACE_SPACING || i === recording.count - 1) {
      run.trace.push({ x: pose.x, y: pose.y });
      run.traceStep.push(i);
    }
  }
  for (const goal of recording.goals) run.reachedAt[goal.id] ??= Math.min(recording.count - 1, Math.round(goal.t / SIM_DT));
  return run;
}

type Worked = { scene: RoverScene; key: string; run: RecordedRun | null; problem: string };

/** Run a Python program in `scene` without a picture and hand back its path. Null while it is being worked out. */
function usePythonRun(scene: RoverScene, code: string | null, seconds: number | undefined, seed: number | undefined, settle: number): Worked | null {
  const key = code === null ? null : JSON.stringify([code, seconds ?? null, seed ?? null]);
  // A program that imports from the toolbox gets the versions this lesson should have, as it would in the lab itself.
  const lesson = useLessonLabel();
  const [worked, setWorked] = useState<Worked | null>(null);
  useEffect(() => {
    if (key === null || code === null) return;
    let handle: RunHandle | null = null;
    const timer = setTimeout(() => {
      handle = computeRuns({ code, worlds: [{ label: "", scene, seed }], maxTime: seconds ?? PYTHON_SECONDS, lesson }, ({ takes }) => {
        const outcome = takes[0].outcome;
        // A program that stops with an error still drove the path it drove. Only Python itself failing leaves nothing to show.
        const run = outcome?.status === "unavailable" ? null : recordingRun(takes[0]);
        setWorked({ scene, key, run, problem: outcome?.error?.message ?? "The program could not be run." });
      });
    }, settle);
    return () => {
      clearTimeout(timer);
      handle?.stop();
    };
  }, [scene, key, code, seconds, seed, settle, lesson]);
  return worked !== null && worked.scene === scene && worked.key === key ? worked : null;
}

/**
 * The real path for a program. A behaviour's path is known at once. A Python program (a `python` behaviour, or
 * the program of a code lab on the page as it stands right now) is run in the code lab's worker first: until
 * that is done the source is `pending`, and it is worked out again whenever the lab's program changes.
 */
export function usePathSource(scene: RoverScene, program: PathProgram, seconds?: number, seed?: number): PathSource {
  const key = JSON.stringify(program);
  const parsed = useMemo(() => JSON.parse(key) as PathProgram, [key]);
  const labId = "lab" in parsed ? parsed.lab : undefined;
  const labCode = useLabCode(labId);
  const code = "lab" in parsed ? labCode : parsed.type === "python" ? parsed.code : null;
  const worked = usePythonRun(scene, code, seconds, seed, labId === undefined ? 0 : SETTLE_MS);
  const missing = labId !== undefined && labCode === null;
  const waited = useDelayed(missing, LAB_WAIT_MS);

  const behaviour = useMemo(() => ("lab" in parsed || parsed.type === "python" ? null : behaviourRun(scene, parsed, seconds, seed)), [scene, parsed, seconds, seed]);
  // The rover standing at its start, to draw while the real path is on its way.
  const idle = useMemo(() => recordRun(scene.world, () => {}, { duration: 0, params: scene.rover }), [scene]);

  if (behaviour) return { status: "ready", run: behaviour };
  if (missing && waited) {
    return {
      status: "unavailable",
      title: `There is no code lab called "${labId}" on this page`,
      detail: `This step takes its path from the code lab with id="${labId}", which has to be on the same page. Check the id, or give a behaviour instead, for example program={{ type: "timed", steps: [[0.5, 0.25, 4]] }}.`,
    };
  }
  if (missing || !worked) return { status: "ready", run: idle, pending: true };
  if (!worked.run) return { status: "unavailable", title: "The real path could not be worked out", detail: worked.problem };
  return { status: "ready", run: worked.run };
}
