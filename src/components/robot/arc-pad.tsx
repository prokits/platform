"use client";

import { Check, Play, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Dot, Line, Path, Readout, Readouts, RoverGlyph, Stage, StageBadge, type View, World, WorldScene } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { type Vec2, deg } from "@/lib/math/vec";
import { roverView } from "@/lib/python/scenes";
import type { RoverScene, SceneInput } from "@/lib/python/types";
import { type Pose, turningCentre, wheelsToTwist } from "@/lib/sim/diffdrive";
import { DEFAULT_ROVER, type RoverNoise } from "@/lib/sim/rover";
import { type World as SimWorld } from "@/lib/sim/world";
import { CentreMark, type MoveKind, RulerMark, driftAt, kindLabel, moveKind, plain, tidy } from "./arc-pad/parts";
import { AuthorNotice, GapMark, GapReadouts, GateWhen, Scrub, StrokePath, num, useRoverScene, useStable, useStroke } from "./draw-prediction/parts";
import { atRest, comparePaths, reachedBy, recordRun, traceUpTo } from "./draw-prediction/run";
import { usePlayback } from "./draw-prediction/use-playback";
import { usePrediction, usePredictionLock } from "./prediction";

export type ArcPadGate =
  /** The rover's centre passes inside this target (or scene goal) during one run. */
  | { type: "reach"; goal: string }
  /** The learner has run every kind of move listed. */
  | { type: "tried"; kinds: Exclude<MoveKind, "still">[] }
  /** A run ends having turned between `min` and `max` degrees (left is positive). */
  | { type: "turned"; min: number; max: number };

export type ArcPadProps = {
  /** The room, as a code lab takes it: a scene name or an override object. Defaults to the open floor, 3.2 m by 2 m. */
  scene?: SceneInput;
  /** Where the rover starts, m and rad. Defaults to the scene's start. */
  start?: { x: number; y: number; theta: number };
  /** Wheel speeds to begin with, m/s. Defaults to 0.25 on both. */
  initial?: [left: number, right: number];
  /** Show the path the speeds will give before running. Defaults to true. */
  ghost?: boolean;
  /** How long a run lasts, and so how long the ghost is, s. Defaults to 4. */
  ghostSeconds?: number;
  /** Mark the turning centre and the radius. Defaults to true. */
  showCentre?: boolean;
  /** Pads to reach with one pair of speeds. */
  targets?: { id: string; x: number; y: number; r: number; label?: string }[];
  /** "draw": the learner draws the path they expect first. The speeds stay fixed and the ghost stays hidden until they have run it. */
  predict?: "draw";
  gate?: ArcPadGate;
  /** Buttons that set both speeds at once, for values the sliders cannot land on (0.2525 m/s). */
  presets?: { label: string; left: number; right: number }[];
  /** Adds a "Run for" slider with this range, s. */
  runFor?: [min: number, max: number];
  /** Draws a straight ruler this long ahead of the start, m. Runs then last until the rover has driven that far, and the sideways drift is measured. */
  ruler?: number;
  /** Playback speed, in simulated seconds per real second. Defaults to 1. */
  speed?: number;
  /** Name the readouts with their symbols (v, ω, R) and label the turning centre. */
  symbols?: boolean;
  /** Seed for the rover's random numbers, for scenes with noise. Defaults to 1. */
  seed?: number;
};

const viewAspect = (view: View): number => Math.min(2.4, Math.max(1, (view.x[1] - view.x[0]) / (view.y[1] - view.y[0])));

/**
 * Two wheel speeds and the arc they give: as a ghost before running, as a trail while the rover drives it.
 *
 *   <ArcPad gate={{ type: "tried", kinds: ["straight", "spin", "arc"] }} />
 *   <ArcPad targets={[{ id: "pad", x: 0.6, y: 0.4, r: 0.15 }]} gate={{ type: "reach", goal: "pad" }} />
 */
export function ArcPad({ scene: input, ...rest }: ArcPadProps) {
  const resolved = useRoverScene(input);
  if (!resolved.scene) return <AuthorNotice title="This scene cannot be shown">{resolved.error}</AuthorNotice>;
  return <Pad scene={resolved.scene} {...rest} />;
}

function Pad({
  scene,
  start: startInput,
  initial,
  ghost = true,
  ghostSeconds = 4,
  showCentre = true,
  targets: targetsInput,
  predict,
  gate,
  presets,
  runFor,
  ruler,
  speed = 1,
  symbols = false,
  seed = 1,
}: Omit<ArcPadProps, "scene"> & { scene: RoverScene }) {
  const startAt = useStable(startInput);
  const targets = useStable(targetsInput);
  const world = useMemo<SimWorld>(
    () => ({ ...scene.world, start: startAt ?? scene.world.start, goals: [...(scene.world.goals ?? []), ...(targets ?? [])] }),
    [scene, startAt, targets],
  );
  const params = useMemo(() => ({ ...DEFAULT_ROVER, ...scene.rover }), [scene]);
  const top = params.maxWheelSpeed;
  const view = roverView(scene);
  const origin: Pose = world.start;

  const [wheels, setWheels] = useState<[number, number]>(() => [initial?.[0] ?? 0.25, initial?.[1] ?? 0.25]);
  const [seconds, setSeconds] = useState(ghostSeconds);
  const [left, right] = wheels;
  const kind = moveKind(left, right);
  const { v, w } = wheelsToTwist(left, right, params.wheelBase);
  const centre = turningCentre(origin, left, right, params.wheelBase);
  const radius = centre ? Math.abs(v / w) : Infinity;
  // A ruler measures drift over a distance, so those runs end at a distance. A rover that is not going anywhere runs for a time.
  const byDistance = ruler !== undefined && Math.abs(v) > 0.005;

  // The whole run, worked out ahead: `ideal` is what the numbers predict, `real` what this rover in this room does.
  const plan = useMemo(() => {
    const drive = (noise?: RoverNoise) =>
      recordRun(
        world,
        (rover, t) => {
          const going = byDistance ? rover.odometer < (ruler ?? 0) : t < seconds - 1e-9;
          if (going) rover.setWheels(left / top, right / top);
          else rover.stop();
        },
        {
          duration: (byDistance ? Math.min(120, ((ruler ?? 0) / Math.abs(v)) * 1.5) : seconds) + 2,
          params: scene.rover,
          noise,
          seed,
          until: (rover, t) => (byDistance ? rover.odometer >= (ruler ?? 0) : t >= seconds - 1e-9) && atRest(rover),
        },
      );
    const ideal = drive();
    const noisy = scene.noise && Object.values(scene.noise).some((n) => n);
    return { ideal, real: noisy ? drive(scene.noise) : ideal };
  }, [world, scene, seed, left, right, seconds, top, byDistance, ruler, v]);

  const prediction = usePrediction();
  const lock = usePredictionLock();
  const inPanel = prediction.managed;
  const drawMode = predict === "draw" || prediction.drawing;
  // True from the first Run on. Until then a prediction is still being made, so nothing gives the answer away.
  const [revealed, setRevealed] = useState(false);
  const playback = usePlayback(plan.real, speed);
  const stroke = useStroke(origin, view);
  const playing = playback.status === "playing";
  const awaitingDrawing = drawMode && !revealed;
  const canDraw = awaitingDrawing && playback.status === "idle" && (!inPanel || prediction.phase === "predict");
  const fixed = playing || lock.locked || awaitingDrawing;
  // While a prediction is being made, the ghost and the numbers that describe the path stay hidden.
  const secret = !revealed && (inPanel || drawMode);
  const ghostShown = ghost && kind !== "still" && stroke.points.length === 0 && !secret;

  const { setDrawn } = prediction;
  useEffect(() => setDrawn(stroke.valid), [setDrawn, stroke.valid]);
  // What a readout says while its number would give a prediction away.
  const unseen = (
    <>
      {"?"}
      <Sub>run it to see</Sub>
    </>
  );

  // What the learner has done so far, for the gate and for the trails of earlier runs.
  const [tried, setTried] = useState<MoveKind[]>([]);
  const [passed, setPassed] = useState(false);
  const [past, setPast] = useState<Vec2[][]>([]);
  const { begin, finish } = lock;
  const finished = playback.finished;
  const done = plan.real;
  const turned = deg(done.poses[done.poses.length - 1].theta - origin.theta);
  // Only a finished run counts: each time the count goes up, note what that run was and what it did.
  const [counted, setCounted] = useState(0);
  if (finished !== counted) {
    setCounted(finished);
    setTried((kinds) => (kinds.includes(kind) ? kinds : [...kinds, kind]));
    setPast((trails) => (trails[trails.length - 1] === done.trace ? trails : [...trails, done.trace].slice(-4)));
    if (gate?.type === "reach" && done.reachedAt[gate.goal] !== undefined) setPassed(true);
    if (gate?.type === "turned" && turned >= gate.min && turned <= gate.max) setPassed(true);
  }
  useEffect(() => {
    if (finished > 0) finish();
  }, [finished, finish]);
  const triedAll = gate?.type === "tried" && gate.kinds.every((k) => tried.includes(k));

  const change = (next: [number, number]) => {
    if (revealed) stroke.clear();
    setWheels(next);
  };
  const run = () => {
    begin();
    setRevealed(true);
    playback.play();
  };
  const reset = () => {
    playback.reset();
    setPast([]);
    if (canDraw || revealed) stroke.clear();
  };

  const step = playback.step;
  const pose = done.poses[step];
  const reached = playback.status === "idle" ? undefined : reachedBy(done, step);
  const over = playback.status === "done";
  const gap = useMemo(() => (over && stroke.valid ? comparePaths(stroke.points, done.trace) : null), [over, stroke.valid, stroke.points, done]);
  const shownPath = over ? done : ghostShown ? plan.ideal : null;
  const drift = ruler !== undefined && shownPath ? driftAt(shownPath, origin, ruler) : null;
  const goalIds = gate?.type === "reach" ? [gate.goal] : (targets ?? []).map((t) => t.id);
  const hit = goalIds.some((id) => done.reachedAt[id] !== undefined);

  const side = w > 0 ? "left" : "right";
  const runLabel = lock.locked ? lock.reason : awaitingDrawing && !stroke.valid ? "Draw your prediction first" : playing ? "Running" : null;
  const note =
    kind === "still"
      ? "Both wheels are stopped. Set a speed to see a path."
      : playing
        ? speed !== 1
          ? `Playing at ${plain(speed)} times real speed.`
          : ""
        : awaitingDrawing && !lock.locked
          ? stroke.tooShort
            ? "That was too short to count. Draw at least 20 cm."
            : stroke.valid
              ? "Now run it and compare."
              : "Draw the path you expect on the picture, starting at the rover."
          : "";
  const wheelText = (value: number) => `${tidy(value)} m/s, command ${tidy(value / top)}`;
  const picture =
    kind === "still"
      ? "It is not moving."
      : kind === "straight"
        ? `Both wheels turn at ${tidy(left)} m/s, so it drives straight ${v > 0 ? "ahead" : "backwards"}.`
        : kind === "spin"
          ? `The wheels turn at the same speed in opposite directions, so it spins on the spot to its ${side}.`
          : `Its left wheel turns at ${tidy(left)} m/s and its right wheel at ${tidy(right)} m/s, so it drives ${v < 0 ? "backwards " : ""}round a point ${num(radius)} m away on its ${side}.`;

  return (
    <>
      {gate && (
        <GateWhen
          hint={
            gate.type === "reach"
              ? "Set the wheel speeds so the rover reaches the pad, then run it."
              : gate.type === "turned"
                ? `Find a run that turns the rover between ${num(gate.min, 0)}° and ${num(gate.max, 0)}°.`
                : `Run each kind of move: ${gate.kinds.map((k) => kindLabel[k].toLowerCase()).join(", ")}.`
          }
          passed={gate.type === "tried" ? triedAll : passed}
        />
      )}
      <Stage
        title={scene.title}
        aspect={viewAspect(view)}
        aspectMobile={viewAspect(view)}
        onReset={reset}
        readouts={
          <>
            <Readouts>
              <Readout
                label={symbols ? "Forward speed, v" : "Forward speed"}
                value={
                  <>
                    {num(v)}
                    <Unit>m/s</Unit>
                    <Sub>{Math.abs(v) < 0.005 ? "not going anywhere" : v > 0 ? "forwards" : "backwards"}</Sub>
                  </>
                }
              />
              <Readout
                label={symbols ? "Turn rate, ω" : "Turn rate"}
                value={
                  secret ? (
                    unseen
                  ) : (
                    <>
                      {num(w, Math.abs(w) > 0 && Math.abs(w) < 0.1 ? 3 : 2)}
                      <Unit>rad/s</Unit>
                      <Sub>{centre ? `${num(Math.abs(deg(w)), Math.abs(deg(w)) < 10 ? 1 : 0)} °/s to the ${side}` : "not turning"}</Sub>
                    </>
                  )
                }
              />
              <Readout
                label={symbols ? "Radius, R" : "Turn radius"}
                tone="violet"
                value={
                  secret ? (
                    unseen
                  ) : kind === "arc" || kind === "backwards-arc" ? (
                    <>
                      {num(radius)}
                      <Unit>m</Unit>
                      <Sub>{`centre on the ${side}`}</Sub>
                    </>
                  ) : (
                    <>
                      {kind === "straight" ? "Straight" : kind === "spin" ? "On the spot" : "Stopped"}
                      <Sub>{kind === "straight" ? "no turning centre" : kind === "spin" ? "centre between the wheels" : "no path"}</Sub>
                    </>
                  )
                }
              />
              {(runFor || gate?.type === "turned") && (
                <Readout
                  label="Turned"
                  value={
                    <>
                      {num(deg(pose.theta - origin.theta), 1)}
                      <Unit>°</Unit>
                      <Sub>{playback.status === "idle" ? "since the start" : pose.theta - origin.theta < 0 ? "to the right" : "to the left"}</Sub>
                    </>
                  }
                />
              )}
              {ruler !== undefined && (
                <Readout
                  label={`Drift after ${plain(ruler)} m`}
                  value={
                    drift ? (
                      <>
                        {num(Math.abs(drift.sideways))}
                        <Unit>m</Unit>
                        <Sub>{Math.abs(drift.sideways) < 0.005 ? "none" : drift.sideways > 0 ? "to the left" : "to the right"}</Sub>
                      </>
                    ) : (
                      <>
                        {"?"}
                        <Sub>run it to see</Sub>
                      </>
                    )
                  }
                />
              )}
            </Readouts>
            {gap && (
              <div className="border-t-2 border-line">
                <GapReadouts gap={gap} close={false} />
              </div>
            )}
          </>
        }
        controls={
          <>
            {presets && presets.length > 0 && (
              <div className="flex flex-wrap gap-2.5 sm:col-span-full" role="group" aria-label="Ready-made wheel speeds">
                {presets.map((preset) => {
                  const on = preset.left === left && preset.right === right;
                  return (
                    <Button key={preset.label} aria-pressed={on} disabled={fixed} onClick={() => change([preset.left, preset.right])} className={cn(on && "border-accent bg-accent-soft text-accent [--edge:var(--accent)] hover:bg-accent-soft")}>
                      {preset.label}
                    </Button>
                  );
                })}
              </div>
            )}
            <Slider label="Left wheel" value={left} onChange={(x) => change([x, right])} min={-top} max={top} step={0.01} origin={0} tone="orange" disabled={fixed} format={wheelText} />
            <Slider label="Right wheel" value={right} onChange={(x) => change([left, x])} min={-top} max={top} step={0.01} origin={0} tone="orange" disabled={fixed} format={wheelText} />
            {runFor && <Slider label="Run for" value={seconds} onChange={setSeconds} min={runFor[0]} max={runFor[1]} step={0.01} unit="s" disabled={fixed} className="sm:col-span-full" />}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 sm:col-span-full">
              <Button variant="primary" disabled={runLabel !== null || kind === "still"} onClick={run}>
                {runLabel ?? (
                  <>
                    {over ? <RotateCcw className="size-4" strokeWidth={2.5} /> : <Play className="size-4" strokeWidth={2.5} />} {over ? "Run again" : "Run"}
                  </>
                )}
              </Button>
              <p className="min-w-0 flex-1 basis-48 text-[0.9375rem] font-medium leading-snug text-ink-2" aria-live="polite">
                {note}
              </p>
            </div>
            {gate?.type === "tried" && (
              <div role="list" className="flex flex-wrap gap-2 sm:col-span-full" aria-label="Kinds of move to try">
                {gate.kinds.map((k) => {
                  const ok = tried.includes(k);
                  return (
                    <span role="listitem" key={k} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold", ok ? "bg-green-soft text-green" : "bg-sunken text-ink-3")}>
                      {ok && <Check aria-hidden className="size-3.5" strokeWidth={3.25} />}
                      {kindLabel[k]}
                      <span className="sr-only">{ok ? ", done" : ", not tried yet"}</span>
                    </span>
                  );
                })}
              </div>
            )}
            {playback.instant && over && <Scrub time={playback.time} duration={done.duration} onSeek={playback.seek} />}
          </>
        }
      >
        <World
          view={view}
          grid={false}
          scaleBar={false}
          cursor={canDraw ? "crosshair" : "default"}
          onPointer={canDraw ? stroke.onPointer : undefined}
          label={`A rover on a floor, seen from above. ${awaitingDrawing ? "Draw the path you expect it to take." : picture}`}
        >
          <WorldScene world={world} reached={reached} grid={scene.grid ?? 0.1} />
          {ruler !== undefined && <RulerMark origin={origin} length={ruler} drift={drift} />}
          {past.map((trail, i) => (over && trail === done.trace ? null : <Path key={i} points={trail} tone="accent" width={2} opacity={0.22} />))}
          {ghostShown && <Path points={plan.ideal.trace} tone="violet" width={2.5} dashed="6 5" />}
          {ghostShown && playback.status === "idle" && <RoverGlyph pose={plan.ideal.poses[plan.ideal.poses.length - 1]} params={params} tone="violet" ghost />}
          <StrokePath stroke={stroke} around={params.bodyRadius} />
          {playback.status !== "idle" && <Path points={traceUpTo(done, step)} tone="accent" width={3} />}
          {gap && <GapMark gap={gap} />}
          {showCentre && centre && ghostShown && <CentreMark centre={centre} rover={pose} radius={radius} bodyRadius={params.bodyRadius} symbols={symbols} under />}
          <RoverGlyph pose={pose} params={params} bumper={done.bumper[step]} wheelSpeeds={playback.status === "idle" ? { left, right } : { left: done.left[step], right: done.right[step] }} />
          {showCentre && centre && ghostShown && <CentreMark centre={centre} rover={pose} radius={radius} bodyRadius={params.bodyRadius} symbols={symbols} />}
          {ruler !== undefined && drift && <Line a={drift.foot} b={drift.point} tone="ink-2" width={1.5} />}
          {ruler !== undefined && drift && <Dot at={drift.point} r={3.5} tone="ink-2" />}
        </World>
        {over && goalIds.length > 0 && (
          <StageBadge tone={hit ? "green" : "ink"}>
            {hit ? (
              <>
                <Check className="size-4" strokeWidth={2.5} /> On the pad
              </>
            ) : (
              "Missed the pad. Change the speeds and run again."
            )}
          </StageBadge>
        )}
      </Stage>
    </>
  );
}

/** The unit after a readout's number, and the line of plain words under it. */
function Unit({ children }: { children: string }) {
  return <span className={cn("font-medium text-ink-3", children === "°" ? "ml-px" : "ml-1")}>{children}</span>;
}

function Sub({ children }: { children: string }) {
  return <span className="mt-0.5 block text-xs font-medium leading-snug text-ink-3">{children}</span>;
}
