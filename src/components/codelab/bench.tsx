"use client";

/**
 * Chapter 9's arm bench in the code lab: the picture of a run, drawn with the parts `<ArmExplorer>` is drawn with, and
 * what can stand beside it (`beside`): the same motion in joint space, or a bar for each joint's speed or effort.
 */
import { type ReactNode, useMemo } from "react";
import { HandPath, PadTarget } from "@/components/robot/arm-explorer/art";
import { BenchLive } from "@/components/robot/arm-explorer/live";
import { poseGrid } from "@/components/robot/arm-explorer/model";
import { JointSquare, LimitBar } from "@/components/robot/arm-explorer/panels";
import { StageBadge, World } from "@/components/stage";
import { cn } from "@/lib/cn";
import type { Vec2 } from "@/lib/math/vec";
import { type BenchScene, type Recording, SIM_DT, type Scene, isBench } from "@/lib/python";
import { PAD_REACHED, benchOf, restingBench } from "@/lib/python/arm-bench";
import { type ArmPart, BENCH_ARM, handOf, solids } from "@/lib/sim/bench-arm";
import type { Ghost } from "./controller";
import { useLabFrame } from "./controller";
import { ghostTake } from "./ghosts";
import type { Playback } from "./playback";

/**
 * What can stand beside an arm lab's picture, in step with it:
 * - "joint-space": the square of shoulder angle against elbow angle, with the run's motion in it and the poses that touch something shaded.
 * - "speed": a bar for each joint's speed, with its limit.
 * - "effort": a bar for each joint's effort, with its limit.
 */
export type Beside = "joint-space" | "speed" | "effort";

/** How much of the hand's path stays in the picture, s of the run: a short lab's whole run, and the last move or two of a long one. */
const PATH_SECONDS = 4;
/** A part that touched something stays red this long, s of the run. */
const TOUCH_SECONDS = 0.6;
/** What the badge on the picture says stays this long, s of the run. */
const BADGE_SECONDS = 1.2;

const ghostPaths = new WeakMap<Recording, Vec2[]>();
/** Where the hand went in the whole of an earlier run, worked out once. */
function ghostPath(take: Recording): Vec2[] {
  let path = ghostPaths.get(take);
  if (!path) ghostPaths.set(take, (path = take.handPath(0, take.duration)));
  return path;
}

/** Which parts of the arm have touched something in the moment before `t`. */
function touchingAt(recording: Recording | null, t: number): ArmPart[] {
  if (!recording) return [];
  return recording.touches.filter((touch) => touch.t <= t + 1e-9 && touch.t > t - TOUCH_SECONDS).map((touch) => touch.part);
}

export function BenchView({ lab, scene, behind, over }: { lab: Playback; scene: BenchScene; behind?: { readonly ghosts: readonly Ghost[]; readonly shown: number; readonly emphasis: number | null }; over?: ReactNode }) {
  useLabFrame(lab);
  const bench = useMemo(() => benchOf(scene), [scene]);
  const rest = useMemo(() => restingBench(scene), [scene]);
  const recording = lab.recording?.layout?.kind === "bench" ? lab.recording : null;
  const t = lab.t;
  const now = recording?.bench(t) ?? rest;
  const hand = handOf(now.q);
  const onPad = bench.pad !== null && Math.hypot(hand.x - bench.pad.x, hand.y - bench.pad.y) <= PAD_REACHED;
  const path = recording?.handPath(Math.max(0, t - PATH_SECONDS), t) ?? [];
  const said = [`The arm bench${recording ? ` at ${t.toFixed(1)} seconds` : ""}, seen from the side.`, now.holding ? `The fingers hold the ${now.holding}.` : "The fingers hold nothing."];
  if (bench.bins.length > 0) said.push(`${now.sorted} sorted.`);

  return (
    <World view={scene.view} grid={false} scaleBar={false} padding={8} label={said.join(" ")}>
      {bench.pad && <PadTarget at={bench.pad} done={onPad} />}
      <BenchLive bench={bench} frame={now} touching={touchingAt(recording, t)} />
      {(behind?.ghosts ?? []).map((ghost) => {
        const take = ghostTake(ghost, behind?.shown ?? 0);
        if (take?.layout?.kind !== "bench") return null;
        return (
          <g key={ghost.run} opacity={ghost.run === behind?.emphasis ? 1 : 0.55} data-lab-ghost-path={ghost.run}>
            <HandPath points={ghostPath(take)} tone="ink" />
          </g>
        );
      })}
      <HandPath points={path} />
      {over}
    </World>
  );
}

/** What just went wrong on the bench, on the picture itself: a part against something, or a joint that gave way. */
export function BenchBadge({ lab }: { lab: Playback }) {
  useLabFrame(lab);
  const recording = lab.recording?.layout?.kind === "bench" ? lab.recording : null;
  if (!recording) return null;
  const recent = <T extends { t: number }>(events: readonly T[]): T | undefined => events.findLast((event) => event.t <= lab.t + 1e-9 && event.t > lab.t - BADGE_SECONDS);
  const touch = recent(recording.touches);
  const gave = recent(recording.gaveWay);
  // At the top, where the arm seldom is: along the bottom are the table and the bins.
  const place = "bottom-auto top-3 max-w-[calc(100%-1.5rem)]";
  if (gave) return <StageBadge tone="red" className={place}>{gave.joint === 0 ? "The shoulder gave way" : "The elbow gave way"}</StageBadge>;
  if (touch) return <StageBadge tone="red" className={place}>Touched {touch.with}</StageBadge>;
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Beside the picture                                                        */
/* -------------------------------------------------------------------------- */

/** The square with its axes, px: as tall as the picture's own room, so that beside it the lab grows no taller. */
const SQUARE = { width: 226, height: 259 };
/** Two bars in a row, px. */
const BARS_HEIGHT = 92;

/** What `beside` adds to the lab's height, px: under the picture, and where the lab is wide enough to put it at the picture's side. */
export function besideHeight(beside: Beside | undefined): { under: number; wide: number } {
  if (beside === undefined) return { under: 0, wide: 0 };
  return beside === "joint-space" ? { under: SQUARE.height, wide: 0 } : { under: BARS_HEIGHT, wide: BARS_HEIGHT };
}

/** `beside` for a lab on this scene, or what is wrong with asking for it. */
export function checkBeside(beside: Beside | undefined, scene: Scene): string | null {
  if (beside === undefined) return null;
  if (!["joint-space", "speed", "effort"].includes(beside)) return `There is no "${String(beside)}" to put beside the picture. It is "joint-space", "speed" or "effort".`;
  if (!isBench(scene)) return `beside="${beside}" is for the arm bench: kind="arm" on "arm-bench" or "sorting-bench".`;
  return null;
}

const deg = (radians: number): number => Math.round((radians * 180) / Math.PI);

/**
 * The run in joint space: a dot for the pose at the playback time, the route it took to get there, the rest of it
 * once the run is over, and then the joint move between the run's two ends to compare it with. Grey is where the
 * arm, or what it starts out holding, would touch the bench as it stands before the run.
 */
export function JointSpaceView({ lab, scene }: { lab: Playback; scene: BenchScene }) {
  useLabFrame(lab);
  const bench = useMemo(() => benchOf(scene), [scene]);
  const grid = useMemo(() => poseGrid(bench, solids(bench), bench.holding ?? "open"), [bench]);
  const recording = lab.recording?.layout?.kind === "bench" ? lab.recording : null;
  const t = lab.t;
  const q = recording?.bench(t)?.q ?? bench.start;
  const over = recording !== null && lab.complete && recording.count > 1;
  const path = recording ? [...recording.poses(0, t), q] : undefined;
  const ahead = over ? [q, ...recording.poses(t, recording.duration)] : undefined;
  const chord = over ? ([recording.joints(0), recording.joints(recording.count - 1)] as [typeof q, typeof q]) : null;
  return (
    <JointSquare
      q={q}
      grid={grid}
      path={path}
      ahead={ahead}
      chord={chord}
      touching={touchingAt(recording, t).length > 0}
      label={`Joint space: the shoulder's angle across, from minus 20 to 200 degrees, and the elbow's up, from minus 149 to 149. The dot for this pose is at ${deg(q[0])} across and ${deg(q[1])} up. Poses where the arm would touch something are shaded.`}
    />
  );
}

/** A bar for each joint: how fast it is turning, or how hard its motor has to hold, against the most it can do. */
export function JointBars({ lab, what, className }: { lab: Playback; what: "speed" | "effort"; className?: string }) {
  useLabFrame(lab);
  const recording = lab.recording?.layout?.kind === "bench" ? lab.recording : null;
  const frame = recording ? Math.min(recording.count - 1, Math.round(lab.t / SIM_DT)) : 0;
  const speeds = recording?.jointSpeeds(frame) ?? [0, 0];
  const values = what === "speed" ? speeds.map(Math.abs) : (recording?.bench(lab.t)?.efforts ?? [0, 0]);
  const unit = what === "speed" ? "rad/s" : "N·m";
  return (
    <div className={cn("grid grid-cols-2 gap-x-6 bg-surface px-4 pb-1.5 pt-3 sm:gap-x-8", className)} role="group" aria-label={what === "speed" ? "Joint speeds" : "Joint efforts"} data-lab-beside={what}>
      {(["Shoulder", "Elbow"] as const).map((name, i) => (
        <LimitBar key={name} label={name} value={Math.abs(values[i]) < 0.005 ? 0 : values[i]} limit={what === "speed" ? BENCH_ARM.jointSpeed : BENCH_ARM.effort[i]} unit={unit} />
      ))}
    </div>
  );
}

/** The square in the lab: at the picture's side where the lab is wide, under it where it is not. */
export function JointSpacePanel({ lab, scene }: { lab: Playback; scene: BenchScene }) {
  return (
    <div
      className="relative h-(--square-height) shrink-0 border-t border-line bg-stage @5xl/lab:h-auto @5xl/lab:w-(--square-width) @5xl/lab:border-l @5xl/lab:border-t-0"
      style={{ "--square-height": `${SQUARE.height}px`, "--square-width": `${SQUARE.width}px` } as React.CSSProperties}
      data-lab-beside="joint-space"
    >
      <JointSpaceView lab={lab} scene={scene} />
    </div>
  );
}
