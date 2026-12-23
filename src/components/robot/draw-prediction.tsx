"use client";

import { Check, Play, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Path, RoverGlyph, Stage, StageBadge, type View, World, WorldScene } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { roverView } from "@/lib/python/scenes";
import type { RoverScene, SceneInput } from "@/lib/python/types";
import { DEFAULT_ROVER } from "@/lib/sim/rover";
import { AuthorNotice, GapMark, GapReadouts, GateWhen, Scrub, ShapePicker, StrokePath, useRoverScene, useStroke } from "./draw-prediction/parts";
import { type RecordedRun, comparePaths, pathLength, reachedBy, traceUpTo } from "./draw-prediction/run";
import { type ShapeKind, shapePoints } from "./draw-prediction/shapes";
import { type PathProgram, usePathSource } from "./draw-prediction/source";
import { usePlayback } from "./draw-prediction/use-playback";
import { usePrediction, usePredictionLock } from "./prediction";

export type DrawPredictionProps = {
  /** The room, exactly as a code lab takes it: a scene name or an override object. */
  scene: SceneInput;
  /** What the rover does: a behaviour, or `{ lab: "id" }` for the program of a code lab on the page, as it stands when this is run. */
  program: PathProgram;
  /** The drawing counts as close when it is, on average, nearer than this to the real path, m. Defaults to 0.1. */
  closeWithin?: number;
  /** "ran" (default): the step opens once the real path has been shown. "drawn": as soon as the drawing is locked in. */
  gate?: "drawn" | "ran";
  /** Longest the run lasts, s. A timed behaviour runs to its end by default; the others run for 10 s. */
  seconds?: number;
  /** Seed for the rover's random numbers, for scenes with noise. Defaults to 1. */
  seed?: number;
};

/** A drawn path must be at least this long to count, m. */
const MIN_LENGTH = 0.2;

const viewAspect = (view: View): number => Math.min(2.4, Math.max(1, (view.x[1] - view.x[0]) / (view.y[1] - view.y[0])));

/**
 * Draw the path you expect, lock it in, then watch the real path drawn over it.
 * Works alone, and inside <PredictPanel draw>, where the panel does the locking in.
 *
 *   <DrawPrediction scene="open-floor" program={{ type: "timed", steps: [[0.4, 0.8, 4]] }} />
 */
export function DrawPrediction({ scene: input, program, closeWithin = 0.1, gate = "ran", seconds, seed }: DrawPredictionProps) {
  const resolved = useRoverScene(input);
  if (!resolved.scene) return <AuthorNotice title="This scene cannot be shown">{resolved.error}</AuthorNotice>;
  return <Sourced scene={resolved.scene} program={program} closeWithin={closeWithin} gate={gate} seconds={seconds} seed={seed} />;
}

function Sourced({ scene, program, seconds, seed, ...rest }: Omit<DrawPredictionProps, "scene"> & { scene: RoverScene; closeWithin: number; gate: "drawn" | "ran" }) {
  const source = usePathSource(scene, program, seconds, seed);
  if (source.status !== "ready") return <AuthorNotice title={source.title}>{source.detail}</AuthorNotice>;
  return <DrawStage scene={scene} run={source.run} pending={source.pending ?? false} {...rest} />;
}

function DrawStage({ scene, run, pending, closeWithin, gate }: { scene: RoverScene; run: RecordedRun; pending: boolean; closeWithin: number; gate: "drawn" | "ran" }) {
  const prediction = usePrediction();
  const lock = usePredictionLock();
  // Inside a <PredictPanel> the panel locks the prediction in; alone, this widget does.
  const inPanel = prediction.managed;
  const [lockedIn, setLockedIn] = useState(false);
  const [baseline, setBaseline] = useState(0);
  const committed = inPanel ? prediction.phase !== "predict" : lockedIn;

  const world = scene.world;
  const view = roverView(scene);
  const params = useMemo(() => ({ ...DEFAULT_ROVER, ...scene.rover }), [scene]);
  const playback = usePlayback(run);
  const stroke = useStroke(world.start, view, MIN_LENGTH);
  const ran = playback.finished > baseline;

  const { setDrawn } = prediction;
  useEffect(() => setDrawn(stroke.valid), [setDrawn, stroke.valid]);
  const { begin, finish } = lock;
  useEffect(() => {
    if (playback.finished > 0) finish();
  }, [playback.finished, finish]);

  const gap = useMemo(() => (ran && stroke.valid ? comparePaths(stroke.points, run.trace) : null), [ran, stroke.valid, stroke.points, run]);
  const close = gap !== null && gap.mean <= closeWithin;
  const shown = playback.status === "done" && gap !== null;

  const pickShape = (kind: ShapeKind) => stroke.pick(kind, shapePoints(kind, world.start, Math.max(0.6, pathLength(run.trace))));
  const start = () => {
    begin();
    playback.play();
  };
  const reset = () => {
    playback.reset();
    if (!inPanel) {
      setLockedIn(false);
      setBaseline(playback.finished);
    }
    if (!inPanel || !committed) stroke.clear();
  };

  const step = playback.step;
  const pose = run.poses[step];
  const playing = playback.status === "playing";
  const message = !committed
    ? stroke.tooShort
      ? "That was too short to count. Draw at least 20 cm."
      : stroke.valid
        ? inPanel
          ? "Draw again to change it."
          : "Draw again to change it, or lock it in."
        : "Draw on the picture, starting at the rover."
    : pending
      ? "Working out the real path."
      : playing
        ? "Watch the real path."
        : ran
          ? close
            ? "Close. Your path stayed near the real one."
            : "The real path is drawn over yours."
          : inPanel
            ? ""
            : "Locked in. Run it and watch.";

  return (
    <>
      {!inPanel && <GateWhen hint={gate === "drawn" ? "Draw the path you expect and lock it in." : "Draw the path you expect, lock it in, then run it."} passed={gate === "drawn" ? committed : ran} />}
      <Stage
        title={scene.title}
        aspect={viewAspect(view)}
        aspectMobile={viewAspect(view)}
        onReset={reset}
        controlColumns={1}
        readouts={shown && gap ? <GapReadouts gap={gap} close={close} /> : undefined}
        controls={
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              {!committed && !inPanel ? (
                <Button variant="primary" disabled={!stroke.valid} onClick={() => setLockedIn(true)}>
                  <Check className="size-4" strokeWidth={3} /> Lock it in
                </Button>
              ) : (
                <Button variant="primary" disabled={!committed || playing || pending} onClick={start}>
                  {!committed ? (
                    lock.reason
                  ) : playing ? (
                    "Running"
                  ) : ran ? (
                    <>
                      <RotateCcw className="size-4" strokeWidth={2.5} /> Run again
                    </>
                  ) : (
                    <>
                      <Play className="size-4" strokeWidth={2.5} /> Run
                    </>
                  )}
                </Button>
              )}
              <p className="min-w-0 flex-1 basis-48 text-[0.9375rem] font-medium leading-snug text-ink-2" aria-live="polite">
                {message}
              </p>
            </div>
            {ran && (
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-ink-2">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-1 w-5 rounded-full bg-violet" /> Your path
                </span>
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-1 w-5 rounded-full bg-accent" /> The real path
                </span>
              </div>
            )}
            {!committed && <ShapePicker value={stroke.shape} onPick={pickShape} />}
            {playback.instant && playback.status === "done" && <Scrub time={playback.time} duration={run.duration} onSeek={playback.seek} />}
          </>
        }
      >
        <World
          view={view}
          grid={false}
          scaleBar={false}
          cursor={committed ? "default" : "crosshair"}
          onPointer={committed ? undefined : stroke.onPointer}
          label={
            committed
              ? `${scene.title}. Your predicted path is drawn in violet${ran ? ", and the path the rover really took is drawn over it in blue" : ""}.`
              : `${scene.title}. A rover waits at its start. Draw the path you expect it to take, or pick a shape from the list below the picture.`
          }
        >
          <WorldScene world={world} reached={reachedBy(run, step)} grid={scene.grid ?? 0.1} />
          <StrokePath stroke={stroke} around={params.bodyRadius} />
          {playback.status !== "idle" && <Path points={traceUpTo(run, step)} tone="accent" width={3} />}
          {shown && gap && <GapMark gap={gap} />}
          <RoverGlyph pose={pose} params={params} bumper={run.bumper[step]} wheelSpeeds={playing ? { left: run.left[step], right: run.right[step] } : undefined} />
        </World>
        {shown && close && (
          <StageBadge tone="green">
            <Check className="size-4" strokeWidth={2.5} /> Close
          </StageBadge>
        )}
      </Stage>
    </>
  );
}
