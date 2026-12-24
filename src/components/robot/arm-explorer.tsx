"use client";

import { Pause, Play, Radar, TriangleAlert } from "lucide-react";
import { type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { Handle, Readout, Readouts, Stage, type StageStatus, type View, World, useFrame, useReducedMotion, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import type { Vec2 } from "@/lib/math/vec";
import {
  BENCH_ARM,
  REACH,
  type Bench,
  type BenchInput,
  type Contact,
  type Elbow,
  type Grip,
  type HandSolution,
  type Joints,
  bench,
  clampToLimits,
  contacts,
  effortsFor,
  handOf,
  nearestInRing,
  solids,
  solveHand,
} from "@/lib/sim/bench-arm";
import { BenchArm, BenchScene, HandPath, JointAngles, PadTarget, degrees } from "./arm-explorer/art";
import { type PlaySpec, STRETCH, SWEEP_ROWS, type StretchSpec, type SweepRow, playMove, poseAt, poseGrid, rowElbow, stretchAt, stretchLimit, sweepRow } from "./arm-explorer/model";
import { JointSquare, LimitBar } from "./arm-explorer/panels";
import { GatePass } from "./motor-bench/gate-pass";
import { PredictionContext } from "./prediction";
import { useOnScreen } from "./use-on-screen";

export type ArmExplorerReadout = "angles" | "hand" | "distance" | "speeds" | "efforts";

export type ArmExplorerGate =
  /** Both sliders have been moved, or the dot in the joint-space square. */
  | { type: "moved" }
  /** The workspace has been swept. */
  | { type: "swept" }
  /** The hand has been put within 1 cm of `to` (the pad, when left out); with `bothElbows`, once with each answer. */
  | { type: "dragged"; to?: [number, number]; bothElbows?: boolean }
  /** A play or a stretch has run to its end. */
  | { type: "ran" };

export type ArmExplorerProps = {
  /** "sliders": set the two angles. "drag": move the hand and the angles follow. "stretch": the hand reaches straight out at a steady speed. */
  mode: "sliders" | "drag" | "stretch";
  /** The bench: "arm-bench" (the default), "sorting-bench", or either with a start pose, a pad, items or something held. */
  scene?: BenchInput;
  /** Drag mode: which of the two answers the arm takes. Defaults to -1, elbow up when reaching right. */
  elbow?: Elbow;
  /** Drag mode: draw the other answer as a pale ghost, with a switch to change to it. */
  showOther?: boolean;
  /** Drag mode: where the hand starts, m. Defaults to where the bench's start pose puts it. */
  hand?: [number, number];
  /** A "Sweep" button that paints every place the hand can be. */
  workspace?: boolean;
  /** The joint-space square beside the side view. */
  jointSpace?: boolean;
  /** Shade the poses in the square where the arm would touch something. */
  obstacles?: boolean;
  /** A move to play in both views. */
  play?: PlaySpec;
  /** Stretch mode: the line the hand runs along and how fast. Defaults to shoulder height, 0.20 m to 0.349 m, at 0.10 m/s. */
  stretch?: Partial<StretchSpec>;
  /** A weight in the fingers, N: effort bars for both joints against what each can hold. */
  load?: number;
  /** A yellow target for the hand. */
  pad?: [number, number];
  readouts?: ArmExplorerReadout[];
  /** The part of the bench to show, m. Defaults to all the arm can reach. */
  view?: { x: [number, number]; y: [number, number] };
  gate?: ArmExplorerGate;
  title?: string;
  caption?: ReactNode;
};

const rad = (degreesValue: number) => (degreesValue * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;
const metres = (value: number) => value.toFixed(2).replace("-", "−");
const point = (p: Vec2) => `(${metres(p.x)}, ${metres(p.y)})`;
const B = ({ children }: { children: ReactNode }) => <b className="tabular font-bold text-ink">{children}</b>;

const FULL_VIEW: View = { x: [-0.4, 0.4], y: [-0.16, 0.38] };
/** A stretch runs along one line to the right, so its picture stays close to it. */
const STRETCH_VIEW: View = { x: [-0.09, 0.41], y: [-0.15, 0.2] };
/** How long a sweep takes, s, and how many times the shoulder goes across in it. */
const SWEEP = { seconds: 3, passes: 5 };
/** The hand counts as on a target within this far, m, and is pulled onto one from twice as far. */
const ON_TARGET = 0.01;
const JOINT_NAMES = ["shoulder", "elbow"] as const;

type Live = {
  key: string;
  /** The pose the arm is in. */
  q: Joints;
  elbow: Elbow;
  /** Drag mode: a point the learner asked for that the chosen answer cannot use. */
  aim: Vec2 | null;
  /** The pointer is outside the ring the hand can reach. */
  out: boolean;
  touched: { shoulder: boolean; elbow: boolean; dot: boolean; hand: boolean };
  /** The answers with which the hand has been on the target. */
  onPad: Elbow[];
  rows: SweepRow[];
  sweeping: boolean;
  /** How far through a sweep, 0 to 1. */
  sweep: number;
  swept: boolean;
  /** Where a play or a stretch has got to, s. */
  time: number;
  playing: boolean;
  ran: boolean;
  /** The learner has taken the arm over from a play, with the dot in the square. */
  free: boolean;
};

/** Why the arm cannot take an answer, or null when it can. */
function whyNot(answer: HandSolution, touching: Contact[]): string | null {
  if (!answer.reachable) return "out of reach";
  if (answer.limit !== null) return `the ${JOINT_NAMES[answer.limit]} would be past its limit`;
  if (touching.length > 0) return `the ${touching[0].part} would be in ${touching[0].with}`;
  return null;
}

/**
 * The two-joint arm of chapter 9, seen from the side, to pose by hand: set the angles and see where the hand goes,
 * drag the hand and see the angles, paint every place it can reach, see a pose as a point in joint space, and read
 * the joint speeds and efforts a motion asks for.
 *
 *   <ArmExplorer mode="sliders" readouts={["angles", "hand"]} gate={{ type: "moved" }} />
 *   <ArmExplorer mode="drag" showOther pad={[0.2, 0.15]} gate={{ type: "dragged", bothElbows: true }} />
 */
export function ArmExplorer(props: ArmExplorerProps) {
  const benchKey = JSON.stringify(props.scene ?? "arm-bench");
  const checkKey = JSON.stringify([props.play ?? null, props.hand ?? null, props.elbow ?? -1]);
  const made = useMemo<{ scene: Bench } | { problem: string }>(() => {
    try {
      const [play, hand, elbow] = JSON.parse(checkKey) as [PlaySpec | null, [number, number] | null, Elbow];
      const reachable = (at: [number, number], bend: Elbow) => {
        const answer = solveHand({ x: at[0], y: at[1] }, bend);
        return answer.reachable && answer.limit === null;
      };
      if (play && !reachable(play.from, play.elbowFrom ?? -1)) return { problem: `The move starts at (${play.from.join(", ")}), where the arm cannot put its hand with that elbow.` };
      if (play && !reachable(play.to, play.elbowTo ?? play.elbowFrom ?? -1)) return { problem: `The move ends at (${play.to.join(", ")}), where the arm cannot put its hand with that elbow.` };
      if (hand && !reachable(hand, elbow)) return { problem: `The hand cannot start at (${hand.join(", ")}) with that elbow.` };
      return { scene: bench(JSON.parse(benchKey) as BenchInput) };
    } catch (error) {
      return { problem: error instanceof Error ? error.message : String(error) };
    }
  }, [benchKey, checkKey]);
  if ("problem" in made) {
    return (
      <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-4" data-arm-problem>
        <div className="flex items-center gap-2 text-sm font-bold text-red">
          <TriangleAlert aria-hidden className="size-4" strokeWidth={2.5} />
          This arm bench is set up wrong
        </div>
        <div className="mt-1 text-sm leading-snug text-ink-2">{made.problem}</div>
      </div>
    );
  }
  return <Explorer {...props} bench={made.scene} benchKey={benchKey} />;
}

function Explorer({
  mode,
  bench: scene,
  benchKey,
  elbow: elbowInput = -1,
  showOther = false,
  hand: handInput,
  workspace = false,
  jointSpace = false,
  obstacles = false,
  play,
  stretch,
  load,
  pad: padInput,
  readouts: readoutsInput,
  view: viewInput,
  gate,
  title,
  caption,
}: Omit<ArmExplorerProps, "scene"> & { bench: Bench; benchKey: string }) {
  const prediction = useContext(PredictionContext);
  const reduced = useReducedMotion();
  const [frame, onScreen] = useOnScreen();

  const playKey = JSON.stringify(play ?? null);
  const stretchKey = JSON.stringify(stretch ?? null);
  const handKey = JSON.stringify(handInput ?? null);
  const padKey = JSON.stringify(padInput ?? null);
  const around = useMemo(() => solids(scene), [scene]);
  const grip: Grip = scene.holding ?? "open";
  const reach = useMemo(() => (mode === "stretch" ? { ...STRETCH, ...(JSON.parse(stretchKey) as Partial<StretchSpec> | null) } : null), [mode, stretchKey]);
  const played = useMemo(() => (mode !== "stretch" && playKey !== "null" ? playMove(scene, around, grip, JSON.parse(playKey) as PlaySpec) : null), [mode, scene, around, grip, playKey]);
  const grid = useMemo(() => (jointSpace && obstacles ? poseGrid(scene, around, grip) : null), [jointSpace, obstacles, scene, around, grip]);
  const pad = useMemo(() => {
    const own = JSON.parse(padKey) as [number, number] | null;
    return own ? { x: own[0], y: own[1] } : scene.pad;
  }, [padKey, scene]);

  // A widget with a Play button of its own keeps the panel's question open until that button has been pressed;
  // one without shows what it was holding back the moment the learner commits.
  const hasRun = played !== null || reach !== null;
  const claim = prediction?.claim;
  useEffect(() => (hasRun ? claim?.() : undefined), [claim, hasRun]);
  const asking = prediction?.phase === "predict";
  const phase = prediction?.phase;
  const finishPrediction = prediction?.finish;
  useEffect(() => {
    if (!hasRun && phase === "running") finishPrediction?.();
  }, [hasRun, phase, finishPrediction]);

  const first = useMemo((): Joints => {
    if (reach) return stretchAt(reach, reach.from).q;
    if (played) return played.samples[0].q;
    const own = JSON.parse(handKey) as [number, number] | null;
    if (mode === "drag" && own) return solveHand({ x: own[0], y: own[1] }, elbowInput).q;
    return clampToLimits(scene.start);
  }, [reach, played, handKey, mode, elbowInput, scene]);
  const liveKey = [benchKey, mode, playKey, stretchKey, handKey, elbowInput].join("|");
  const fresh = (): Live => ({
    key: liveKey,
    q: first,
    elbow: elbowInput,
    aim: null,
    out: false,
    touched: { shoulder: false, elbow: false, dot: false, hand: false },
    onPad: [],
    rows: [],
    sweeping: false,
    sweep: 0,
    swept: false,
    time: 0,
    playing: false,
    ran: false,
    free: false,
  });
  const [kept, setKept] = useState(fresh);
  let live = kept;
  if (kept.key !== liveKey) {
    live = fresh();
    setKept(live);
  }
  const change = (next: Partial<Live> | ((now: Live) => Partial<Live>)) => setKept((now) => ({ ...now, ...(typeof next === "function" ? next(now) : next) }));

  const target = gate?.type === "dragged" && gate.to ? { x: gate.to[0], y: gate.to[1] } : pad;
  const near = (at: Vec2, to: Vec2 | null, within: number) => to !== null && Math.hypot(at.x - to.x, at.y - to.y) <= within;

  // The clock: a sweep, a play or a stretch.
  const length = reach ? (reach.to - reach.from) / reach.speed : (played?.duration ?? 0);
  useFrame((dt) => {
    const step = Math.min(dt, 0.1);
    if (live.sweeping) {
      setKept((now) => {
        const sweep = Math.min(1, now.sweep + step / SWEEP.seconds);
        const want = Math.min(SWEEP_ROWS, Math.ceil(sweep * SWEEP_ROWS));
        const rows = now.rows.length >= want ? now.rows : [...now.rows, ...Array.from({ length: want - now.rows.length }, (_, i) => sweepRow(scene, around, grip, now.rows.length + i))];
        return { ...now, sweep, rows, sweeping: sweep < 1, swept: now.swept || sweep >= 1 };
      });
      return;
    }
    setKept((now) => {
      const time = Math.min(length, now.time + step);
      const done = time >= length - 1e-9;
      return { ...now, time, playing: !done, ran: now.ran || done };
    });
  }, (live.sweeping || live.playing) && onScreen);
  // The panel hears that the run is over once the picture has shown it.
  const ended = hasRun && live.ran && !live.playing;
  useEffect(() => {
    if (ended) finishPrediction?.();
  }, [ended, finishPrediction]);

  // Where the arm is drawn.
  const following = played !== null && !live.free;
  const moment = played && following ? poseAt(played, live.time) : null;
  const out = reach ? Math.min(reach.to, reach.from + reach.speed * live.time) : 0;
  const reaching = reach ? stretchAt(reach, out) : null;
  let q: Joints = reaching ? reaching.q : moment ? moment.q : live.q;
  const row = live.sweeping && live.rows.length > 0 ? live.rows[live.rows.length - 1] : null;
  if (row?.widest) {
    // During a sweep the elbow is where the paint has got to, and the shoulder goes back and forth over the clear stretch.
    const beat = (live.sweep * SWEEP.passes) % 1;
    const across = beat < 0.5 ? beat * 2 : 2 - beat * 2;
    q = [row.widest[0] + (row.widest[1] - row.widest[0]) * across, row.elbow];
  } else if (live.sweeping) q = [live.q[0], rowElbow(0)];
  const hand = handOf(q);
  const touching = contacts(scene, q, grip, around);

  // Drag mode: the answer the learner chose for where they are pointing, and the other one.
  const dragging = mode === "drag" && !played;
  const wanted = live.aim ?? hand;
  const chosen = dragging ? solveHand(wanted, live.elbow) : null;
  const chosenTrouble = chosen && live.aim ? whyNot(chosen, contacts(scene, chosen.q, grip, around)) : null;
  const other = dragging && showOther && !asking ? solveHand(hand, live.elbow === 1 ? -1 : 1) : null;
  const otherTrouble = other ? whyNot(other, contacts(scene, other.q, grip, around)) : null;

  const dragTo = (pointer: Vec2) => {
    if (asking) return;
    let to = nearestInRing(pointer, 0.0005);
    const outside = Math.hypot(pointer.x - to.x, pointer.y - to.y) > 0.004;
    if (target && near(to, target, ON_TARGET * 2)) to = target;
    const answer = solveHand(to, live.elbow);
    const usable = answer.limit === null && contacts(scene, answer.q, grip, around).length === 0;
    change((now) => ({
      q: usable ? answer.q : now.q,
      aim: usable ? null : to,
      out: outside,
      touched: { ...now.touched, hand: true },
      onPad: usable && near(to, target, ON_TARGET) && !now.onPad.includes(now.elbow) ? [...now.onPad, now.elbow] : now.onPad,
    }));
  };
  const flip = (next: Elbow) => {
    const answer = solveHand(hand, next);
    const usable = answer.limit === null && contacts(scene, answer.q, grip, around).length === 0;
    change((now) => ({
      elbow: next,
      q: usable ? answer.q : now.q,
      aim: usable ? null : hand,
      out: false,
      onPad: usable && near(hand, target, ON_TARGET) && !now.onPad.includes(next) ? [...now.onPad, next] : now.onPad,
    }));
  };
  const setJoint = (joint: 0 | 1, value: number) =>
    change((now) => {
      const next: Joints = [now.q[0], now.q[1]];
      next[joint] = Math.min(BENCH_ARM.limits[joint][1], Math.max(BENCH_ARM.limits[joint][0], rad(value)));
      return { q: next, touched: { ...now.touched, [JOINT_NAMES[joint]]: true } };
    });

  const sweepNow = () => {
    if (reduced) {
      change({ rows: Array.from({ length: SWEEP_ROWS }, (_, i) => sweepRow(scene, around, grip, i)), sweep: 1, sweeping: false, swept: true });
      return;
    }
    change({ rows: [], sweep: 0, sweeping: true });
  };
  const press = () => {
    prediction?.begin();
    if (reduced) {
      change({ time: length, playing: false, ran: true, free: false });
      return;
    }
    change((now) => (now.playing ? { playing: false } : { playing: true, free: false, time: now.free || now.time >= length - 1e-9 ? 0 : now.time }));
  };
  const reset = () => setKept(fresh());

  // What to show and say.
  // In a stretch the bars carry the numbers, so it asks for no readouts of its own.
  const shown: ArmExplorerReadout[] = readoutsInput ?? (mode === "stretch" ? [] : mode === "drag" ? ["angles"] : ["angles", "hand"]);
  const efforts = load !== undefined ? effortsFor(q, load) : null;
  const started = live.time > 0 || live.swept || live.sweeping || live.touched.shoulder || live.touched.elbow || live.touched.dot || live.touched.hand || live.elbow !== elbowInput;
  const atEnd = (reach !== null || following) && live.time >= length - 1e-9 && length > 0;
  const stopped = played?.stopped && atEnd ? played.stopped : null;
  const stretchOver = reach ? stretchLimit(reach, 1) : null;

  let passed = false;
  let hint = "";
  if (gate?.type === "moved") {
    passed = live.touched.dot || (live.touched.shoulder && live.touched.elbow);
    hint = jointSpace && (mode !== "sliders" || played) ? "Drag the dot in the square to continue." : jointSpace ? "Move both sliders, or the dot in the square, to continue." : "Move both sliders to continue.";
  } else if (gate?.type === "swept") {
    passed = live.swept;
    hint = "Press Sweep to continue.";
  } else if (gate?.type === "dragged") {
    passed = gate.bothElbows ? live.onPad.includes(-1) && live.onPad.includes(1) : live.onPad.length > 0;
    hint = gate.bothElbows ? (live.onPad.length === 1 ? "Now put the hand on the pad with the other answer." : "Put the hand on the pad with each of the two answers to continue.") : "Drag the hand onto the pad to continue.";
  } else if (gate?.type === "ran") {
    passed = live.ran;
    hint = "Play it to the end to continue.";
  }

  const status: StageStatus | null = live.sweeping
    ? { tone: "accent", text: "Sweeping" }
    : stopped
      ? { tone: "red", text: `Touched ${stopped.contact.with}` }
      : touching.length > 0
        ? { tone: "red", text: `${touching[0].part.charAt(0).toUpperCase()}${touching[0].part.slice(1)} in ${touching[0].with}` }
        : dragging && live.out
          ? { tone: "ink", text: "Out of reach" }
          : chosenTrouble
            ? { tone: "ink", text: chosenTrouble.charAt(0).toUpperCase() + chosenTrouble.slice(1).replace(" would be ", " ") }
            : atEnd && !reach
              ? { tone: "green", text: "Move finished" }
              : target && near(hand, target, ON_TARGET) && dragging
                ? { tone: "green", text: "On the pad" }
                : null;

  let working: ReactNode;
  if (reach && reaching) {
    working = (
      <>
        The hand is <B>{out.toFixed(3)} m</B> out, moving at {reach.speed.toFixed(2)} m/s. To keep that up the shoulder turns at <B>{reaching.speeds[0].toFixed(2)}</B> rad/s and the elbow at <B>{reaching.speeds[1].toFixed(2)}</B>.
        {stretchOver !== null && out >= stretchOver ? ` The elbow passed its ${BENCH_ARM.jointSpeed} rad/s at ${stretchOver.toFixed(3)} m.` : ""}
      </>
    );
  } else if (played && following) {
    working = stopped ? (
      <>
        After <B>{stopped.t.toFixed(2)} s</B> the {stopped.contact.part} met {stopped.contact.with}, with the hand at <B>{point(hand)}</B>. The arm stops there.
      </>
    ) : atEnd ? (
      <>
        The move took <B>{played.duration.toFixed(1)} s</B>. The hand is at <B>{point(hand)}</B>.
      </>
    ) : (
      <>
        {play?.how === "straight" ? "A straight move: the hand keeps to a line in the room." : "A joint move: both joints turn together and arrive together."} Shoulder <B>{degrees(q[0])}</B>, elbow <B>{degrees(q[1])}</B>.
      </>
    );
  } else if (live.sweeping) {
    working = <>Painting every place the hand can be with nothing touching.</>;
  } else if (dragging && chosen && chosenTrouble) {
    working = (
      <>
        To put the hand at <B>{point(wanted)}</B> this way, {chosenTrouble}
        {chosen.reachable ? (
          <>
            : shoulder <B>{degrees(chosen.q[0])}</B>, elbow <B>{degrees(chosen.q[1])}</B>
          </>
        ) : null}
        . The arm stays where it was.
      </>
    );
  } else if (efforts && load !== undefined && touching.length === 0) {
    const side = Math.abs(hand.x);
    working = (
      <>
        A load of <B>{load} N</B> with the hand <B>{metres(side)} m</B> to the side of the shoulder: the shoulder has to hold {load} × {metres(side)} = <B>{efforts[0].toFixed(2)} N·m</B>
        {efforts[0] > BENCH_ARM.effort[0] + 1e-9 ? `, more than the ${BENCH_ARM.effort[0]} N·m it has` : ""}. The elbow holds <B>{efforts[1].toFixed(2)} N·m</B>
        {efforts[1] > BENCH_ARM.effort[1] + 1e-9 ? `, more than its ${BENCH_ARM.effort[1]} N·m` : ""}.
      </>
    );
  } else if (dragging) {
    working = (
      <>
        Hand at <B>{point(hand)}</B>: shoulder <B>{degrees(q[0])}</B>, elbow <B>{degrees(q[1])}</B>.
        {other ? (
          <>
            {" "}
            The other answer is shoulder <B>{degrees(other.q[0])}</B>, elbow <B>{degrees(other.q[1])}</B>
            {otherTrouble ? `, but ${otherTrouble}` : ""}.
          </>
        ) : null}
      </>
    );
  } else if (touching.length > 0) {
    working = (
      <>
        In this pose the {touching[0].part} {touching[0].part === "fingers" ? "are" : "is"} in {touching[0].with}. The real arm would stop where they touch.
      </>
    );
  } else if (live.swept) {
    working = (
      <>
        Every painted point is somewhere the hand can be: from <B>{REACH.inner.toFixed(3)} m</B> to <B>{REACH.outer.toFixed(2)} m</B> from the shoulder, and no lower than the fingers allow above the table.
      </>
    );
  } else {
    working = (
      <>
        Shoulder <B>{degrees(q[0])}</B> from level, elbow <B>{degrees(q[1])}</B> from the line of the upper arm. The hand is at <B>{point(hand)}</B>.
      </>
    );
  }

  const view: View = viewInput ?? (reach ? STRETCH_VIEW : FULL_VIEW);
  const ratio = (view.x[1] - view.x[0]) / (view.y[1] - view.y[0]);
  const describe = `${scene.title} seen from the side. The arm's shoulder is at ${Math.round(deg(q[0]))} degrees and its elbow at ${Math.round(deg(q[1]))} degrees, which puts the hand ${metres(hand.x)} metres across and ${metres(hand.y)} metres up from the shoulder.${
    touching.length > 0 ? ` The ${touching[0].part} would be in ${touching[0].with}.` : ""
  }`;
  const path = moment && played ? played.samples.filter((sample) => sample.t <= live.time + 1e-9) : null;
  const busy = live.sweeping || live.playing;

  const sideView = (
    <World view={view} grid={false} scaleBar={false} padding={10} label={describe}>
      {workspace && live.rows.length > 0 && <Paint rows={live.rows} />}
      <BenchScene bench={scene} />
      {pad && <PadTarget at={pad} done={near(hand, pad, ON_TARGET)} />}
      {reach && <HandPath points={[{ x: reach.from, y: reach.y }, { x: reach.to, y: reach.y }]} tone="ink" dashed />}
      {played && <HandPath points={played.route.map((sample) => sample.hand)} tone="ink" dashed />}
      {path && <HandPath points={[...path.map((sample) => sample.hand), hand]} />}
      {reach && <HandPath points={[{ x: reach.from, y: reach.y }, hand]} />}
      {other && <BenchArm q={other.q} grip={grip} ghost={otherTrouble ? "bad" : "other"} />}
      {chosen && chosenTrouble && chosen.reachable && <BenchArm q={chosen.q} grip={grip} ghost="bad" />}
      <BenchArm q={q} grip={grip} touching={touching.map((contact) => contact.part)} />
      {shown.includes("angles") && !busy && <JointAngles q={q} />}
      {dragging && (
        <Handle
          at={wanted}
          label="The hand. Drag it, or use the arrow keys."
          tone="accent"
          r={7}
          step={0.005}
          hint={!live.touched.hand && !asking}
          disabled={asking}
          onDrag={dragTo}
          onDragEnd={() => change({ aim: null, out: false })}
        />
      )}
    </World>
  );

  return (
    <div ref={frame}>
      <Stage
        title={title ?? scene.title}
        status={status}
        aspect={jointSpace ? Math.min(2.3, ratio * 1.45) : Math.min(2.2, Math.max(1.1, ratio))}
        aspectMobile={jointSpace ? 0.68 : Math.min(1.5, Math.max(1, ratio))}
        caption={caption}
        onReset={started ? reset : undefined}
        controlColumns={1}
        readouts={
          <>
            {gate && <GatePass hint={hint} done={passed} />}
            {shown.length > 0 && (
              <Readouts>
                {shown.includes("angles") && <Readout label="Shoulder" value={degrees(q[0])} />}
                {shown.includes("angles") && <Readout label="Elbow" value={degrees(q[1])} />}
                {shown.includes("hand") && <Readout label="Hand" value={point(hand)} unit="m" tone="accent" />}
                {shown.includes("distance") && <Readout label="Hand to shoulder" value={Math.hypot(hand.x, hand.y).toFixed(3)} unit="m" tone="accent" />}
                {shown.includes("speeds") && reaching && <Readout label="Shoulder speed" value={reaching.speeds[0].toFixed(2)} unit="rad/s" tone="orange" />}
                {shown.includes("speeds") && reaching && <Readout label="Elbow speed" value={reaching.speeds[1].toFixed(2)} unit="rad/s" tone="orange" />}
                {shown.includes("efforts") && efforts && <Readout label="Shoulder effort" value={efforts[0].toFixed(2)} unit="N·m" tone="orange" />}
                {shown.includes("efforts") && efforts && <Readout label="Elbow effort" value={efforts[1].toFixed(2)} unit="N·m" tone="orange" />}
              </Readouts>
            )}
          </>
        }
        controls={
          <>
            {mode === "sliders" && !played && (
              <div className="grid gap-x-6 gap-y-3 sm:col-span-full sm:grid-cols-2">
                <Slider label="Shoulder" value={Math.round(deg(live.q[0]))} onChange={(value) => setJoint(0, value)} min={-20} max={200} step={1} format={(value) => `${value}°`.replace("-", "−")} tone="accent" disabled={asking || busy} />
                <Slider label="Elbow" value={Math.round(deg(live.q[1]))} onChange={(value) => setJoint(1, value)} min={-149} max={149} step={1} origin={0} format={(value) => `${value}°`.replace("-", "−")} tone="accent" disabled={asking || busy} />
              </div>
            )}
            {(workspace || hasRun || (dragging && showOther)) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-3 sm:col-span-full">
                {hasRun && (
                  <Button variant={live.playing ? "secondary" : "primary"} onClick={press} disabled={asking} data-arm-play>
                    {live.playing ? <Pause aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4" strokeWidth={2.5} />}
                    {asking ? "Make your prediction first" : live.playing ? "Pause" : atEnd ? "Play again" : live.time > 0 && !live.free ? "Carry on" : "Play"}
                  </Button>
                )}
                {workspace && (
                  <Button variant={live.swept || hasRun ? "secondary" : "primary"} onClick={sweepNow} disabled={asking || busy} data-arm-sweep>
                    <Radar aria-hidden className="size-4" strokeWidth={2.5} />
                    {live.swept ? "Sweep again" : "Sweep"}
                  </Button>
                )}
                {dragging && showOther && (
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-ink-2">Elbow</span>
                    <Segmented
                      aria-label="Which answer: the sign of the elbow's angle"
                      value={String(live.elbow)}
                      onChange={(value) => flip(value === "1" ? 1 : -1)}
                      options={[
                        { value: "-1", label: "−1", disabled: asking },
                        { value: "1", label: "1", disabled: asking },
                      ]}
                    />
                  </div>
                )}
                {dragging && showOther && <span className="text-sm font-medium text-ink-3 max-sm:basis-full">On this side, {hand.x >= 0 ? "−1" : "1"} is elbow up.</span>}
              </div>
            )}
            {grid && (
              <p className="flex items-center gap-2.5 text-sm font-medium text-ink-2 sm:col-span-full" data-arm-key>
                <span aria-hidden className="size-4 shrink-0 rounded-[5px] border-2 border-line" style={{ background: "linear-gradient(var(--cell-blocked), var(--cell-blocked)), var(--mat)" }} />
                Shaded in the square: poses where the arm would touch something.
              </p>
            )}
            {reach && (
              <Slider
                className="sm:col-span-full"
                label="Hand out"
                value={Number(out.toFixed(3))}
                onChange={(value) => change({ time: (Math.min(reach.to, Math.max(reach.from, value)) - reach.from) / reach.speed, playing: false, ran: live.ran || value >= reach.to - 1e-9 })}
                min={reach.from}
                max={reach.to}
                step={0.001}
                format={(value) => `${value.toFixed(3)} m`}
                tone="accent"
                disabled={asking}
              />
            )}
            {reach && reaching && (
              <div className="grid gap-x-8 gap-y-2 sm:col-span-full sm:grid-cols-2" data-arm-speeds>
                <LimitBar label="Shoulder speed" value={reaching.speeds[0]} limit={BENCH_ARM.jointSpeed} unit="rad/s" />
                <LimitBar label="Elbow speed" value={reaching.speeds[1]} limit={BENCH_ARM.jointSpeed} unit="rad/s" />
              </div>
            )}
            {efforts && (
              <div className="grid gap-x-8 gap-y-2 sm:col-span-full sm:grid-cols-2" data-arm-efforts>
                <LimitBar label="Shoulder effort" value={efforts[0]} limit={BENCH_ARM.effort[0]} unit="N·m" />
                <LimitBar label="Elbow effort" value={efforts[1]} limit={BENCH_ARM.effort[1]} unit="N·m" />
              </div>
            )}
            <p className="rounded-xl border-2 border-line px-3.5 py-2.5 text-sm font-medium leading-relaxed text-ink-2 sm:col-span-full" aria-live={busy ? "off" : "polite"} data-arm-work>
              {working}
            </p>
          </>
        }
      >
        <div
          className="absolute inset-0 flex max-sm:flex-col"
          data-arm-explorer={mode}
          data-arm-shoulder={deg(q[0]).toFixed(1)}
          data-arm-elbow={deg(q[1]).toFixed(1)}
          data-arm-hand={`${hand.x.toFixed(3)},${hand.y.toFixed(3)}`}
          data-arm-swept={live.swept ? "" : undefined}
          data-arm-ran={live.ran ? "" : undefined}
          data-arm-busy={busy ? "" : undefined}
        >
          <div className="relative min-h-0 min-w-0 basis-0" style={{ flexGrow: jointSpace ? 62 : 1 }}>
            {sideView}
          </div>
          {jointSpace && (
            <div className="relative min-h-0 min-w-0 basis-0 border-line max-sm:border-t-2 sm:border-l-2" style={{ flexGrow: 38 }}>
              <JointSquare
                q={q}
                other={other && !otherTrouble ? other.q : null}
                grid={grid}
                path={path ? [...path.map((sample) => sample.q), q] : undefined}
                ahead={played ? played.route.map((sample) => sample.q) : undefined}
                chord={played && play?.how === "straight" ? [played.samples[0].q, played.goal] : null}
                touching={touching.length > 0}
                onDrag={reach || asking || busy ? undefined : (next) => change((now) => ({ q: clampToLimits(next), aim: null, free: true, touched: { ...now.touched, dot: true } }))}
                hint={!live.touched.dot}
                label={`Joint space: the shoulder's angle across, from minus 20 to 200 degrees, and the elbow's up, from minus 149 to 149. The dot for this pose is at ${Math.round(deg(q[0]))} across and ${Math.round(deg(q[1]))} up.${grid ? " Poses where the arm would touch something are shaded." : ""}`}
              />
            </div>
          )}
        </div>
      </Stage>
    </div>
  );
}

/** The workspace so far: each row of the sweep is an arc round the shoulder, drawn wide enough to meet the next. */
function Paint({ rows }: { rows: SweepRow[] }) {
  const w = useWorld();
  const centre = w.p({ x: 0, y: 0 });
  let d = "";
  for (const row of rows) {
    for (const arc of row.arcs) {
      const r = w.s(arc.radius);
      const x0 = centre.x + r * Math.cos(arc.from);
      const y0 = centre.y - r * Math.sin(arc.from);
      const x1 = centre.x + r * Math.cos(arc.to);
      const y1 = centre.y - r * Math.sin(arc.to);
      d += `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 ${arc.to - arc.from > Math.PI ? 1 : 0} 0 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    }
  }
  return (
    <g opacity={0.2} data-arm-paint>
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={Math.max(3, w.s(0.005))} strokeLinecap="round" />
    </g>
  );
}
