"use client";

import { MoveRight, Radar, RotateCcw } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, useFrame, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  type BeliefAction,
  type BeliefStep,
  type HiddenRobot,
  MOVE_TIMING,
  type MoveNoise,
  type Reading,
  type SenseStep,
  corridor,
  evenBelief,
  hiddenRobot,
  highest,
  move,
  moveSlices,
  replay,
  robotMoves,
  robotReads,
  sense,
  totalOf,
} from "./belief-bars/model";
import { Bars, CorridorStrip, PlaceNumbers, TotalTrack, trim, two } from "./belief-bars/picture";
import { GatePass } from "./motor-bench/gate-pass";
import { usePredictionLock } from "./prediction";
import { useOnScreen } from "./use-on-screen";

export type BeliefBarsGate = { type: "sensed" } | { type: "one-above"; value: number } | { type: "done" };

export type BeliefBarsProps = {
  /** How many places the corridor has, numbered from 0. Defaults to 10. */
  places?: number;
  /** The places with a doorway. Defaults to 1, 4, 5 and 8. */
  doorways?: number[];
  /** The corridor joins up, so moving on from the last place lands on place 0. Defaults to true. */
  loop?: boolean;
  /** How often the doorway sensor is right. Defaults to 0.9. */
  sensorRight?: number;
  /** A slider for how often the sensor is right, from 0.5 to 1. */
  sensorSlider?: boolean;
  /** The switch "Trust the sensor completely": every reading is taken as certain. */
  trustSwitch?: boolean;
  /** The chances that a move goes exactly one place, none, or two. Defaults to 0.8, 0.1 and 0.1. */
  moveNoise?: MoveNoise;
  /**
   * A script: the updates the learner makes, in order, one button at a time. Leave it out (and `robot` too) for
   * a corridor where the learner picks the reading and presses Sense and Move freely. `[]` is a still picture.
   */
  steps?: BeliefAction[];
  /** Updates already made when the widget appears. */
  after?: BeliefAction[];
  /**
   * A hidden robot: its sensor supplies the readings, and Sense and Move are pressed in turn. It starts at
   * `start`, moves exactly one place a time, and its sensor is wrong the first time it stands at a place in
   * `wrongAt`. It is shown once a bar reaches `reveal` (the gate's value, or 0.5).
   */
  robot?: { start: number; wrongAt?: number[]; reveal?: number };
  /** The reading the free corridor starts on. */
  reading?: Reading;
  /** Sense takes two presses, Multiply and then Rescale, so the bars can be read in between. */
  byHand?: boolean;
  gate?: BeliefBarsGate;
  title?: string;
  caption?: ReactNode;
};

type Pending = {
  step: BeliefStep;
  /** A sense is multiplied, held (or left waiting for the learner), then rescaled. A move is one piece. */
  stage: "multiply" | "wait" | "hold" | "rescale" | "move";
  k: number;
};

/** Readouts sit two to a row on a phone. */
const PAIR = "max-sm:min-w-[45%]";

/** Seconds each part of an update takes to play. */
const PLAY = { multiply: 0.5, hold: 0.55, rescale: 0.5, move: 1.1 };

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const blend = (from: readonly number[], to: readonly number[], k: number): number[] => from.map((v, i) => v + (to[i] - v) * k);
const most = (values: readonly number[]): number => values.reduce((top, v) => Math.max(top, v), 0);

/**
 * A corridor of places and a chance for each that the robot is there. Sense multiplies every chance by how well
 * the reading fits its place and rescales; Move carries the chances along and spreads them. The learner presses
 * the buttons, and the bars show what each press did.
 */
export function BeliefBars({
  places = 10,
  doorways = [1, 4, 5, 8],
  loop = true,
  sensorRight = 0.9,
  sensorSlider = false,
  trustSwitch = false,
  moveNoise,
  steps: script,
  after = [],
  robot: hidden,
  reading: firstReading = "doorway",
  byHand = false,
  gate,
  title = "Corridor",
  caption,
}: BeliefBarsProps) {
  const reduced = useReducedMotion();
  const lock = usePredictionLock();
  const [frame, onScreen] = useOnScreen();
  const c = corridor(places, doorways, loop, moveNoise);
  const mode = hidden ? "play" : script ? "script" : "free";

  const [done, setDone] = useState<BeliefStep[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [robot, setRobot] = useState<HiddenRobot | null>(() => (hidden ? hiddenRobot(c, hidden.start) : null));
  const [dial, setDial] = useState(sensorRight);
  const [trust, setTrust] = useState(false);
  const [choice, setChoice] = useState<Reading>(firstReading);

  const right = trust ? 1 : dial;
  const base = mode === "play" ? [] : replay(c, after, sensorRight);
  const last = done[done.length - 1] ?? base[base.length - 1];
  const belief = last ? last.after : evenBelief(c);
  const lastSense = [...base, ...done].reverse().find((s): s is SenseStep => s.kind === "sense");
  const impossible = last?.kind === "sense" && last.impossible;

  // What comes next: the script's next line, the other button in play mode, anything in a free corridor.
  const lastMade = done[done.length - 1];
  const next: BeliefAction | "sense" | "any" | null =
    mode === "script" ? (script?.[done.length] ?? null) : mode === "play" ? (!lastMade || lastMade.kind === "move" ? "sense" : "move") : "any";
  const waiting = pending?.stage === "wait";
  const busy = pending !== null && !waiting;
  const finished = mode === "script" && next === null && !pending;

  const finish = (made: BeliefStep[]) => {
    const scripted = mode === "script" ? (script?.length ?? 0) : 1;
    if (made.length >= scripted) {
      lock.report(highest(made[made.length - 1].after).value);
      lock.finish();
    }
  };

  useFrame((dt) => {
    if (!pending) return;
    const length = pending.stage === "wait" ? 0 : PLAY[pending.stage];
    const k = reduced && pending.stage !== "hold" ? 1 : pending.k + dt / length;
    if (k < 1) {
      setPending({ ...pending, k });
      return;
    }
    if (pending.stage === "multiply") setPending({ ...pending, stage: byHand ? "wait" : "hold", k: 0 });
    else if (pending.stage === "hold") setPending({ ...pending, stage: "rescale", k: 0 });
    else {
      const made = [...done, pending.step];
      setDone(made);
      setPending(null);
      if (pending.stage === "move" && robot) setRobot(robotMoves(c, robot));
      finish(made);
    }
  }, busy && onScreen);

  const startSense = () => {
    if (busy || impossible) return;
    if (waiting && pending) {
      setPending({ ...pending, stage: "rescale", k: 0 });
      return;
    }
    let reading: Reading = next === "doorway" || next === "wall" ? next : choice;
    if (robot && hidden) {
      const read = robotReads(c, robot, hidden.wrongAt);
      reading = read.reading;
      setRobot(read.robot);
    }
    lock.begin();
    setPending({ step: sense(c, belief, reading, right), stage: "multiply", k: 0 });
  };
  const startMove = () => {
    if (pending || impossible) return;
    lock.begin();
    setPending({ step: move(c, belief), stage: "move", k: 0 });
  };
  const reset = () => {
    setDone([]);
    setPending(null);
    setRobot(hidden ? hiddenRobot(c, hidden.start) : null);
  };

  // What the picture shows this frame.
  let values = belief;
  let slices: ReturnType<typeof moveSlices> | null = null;
  let numbers = 1;
  let factors: { values: number[]; fits: boolean[] } | null = null;
  let travelled = 0;
  if (pending) {
    const s = pending.step;
    if (s.kind === "sense") {
      if (pending.stage === "multiply") values = blend(s.before, s.multiplied, smooth(pending.k));
      else if (pending.stage === "rescale") values = blend(s.multiplied, s.after, smooth(pending.k));
      else values = s.multiplied;
      if (pending.stage !== "rescale") factors = { values: s.factors, fits: s.fits };
    } else {
      const k = pending.k;
      slices = moveSlices(s, k);
      travelled = smooth((k - MOVE_TIMING.apart) / (MOVE_TIMING.landed - MOVE_TIMING.apart));
      values = blend(s.before, s.after, travelled);
      numbers = k < MOVE_TIMING.apart ? 1 - k / MOVE_TIMING.apart : k > MOVE_TIMING.landed ? (k - MOVE_TIMING.landed) / (1 - MOVE_TIMING.landed) : 0;
    }
  }
  const total = totalOf(values);
  const sensing = pending?.step.kind === "sense" ? pending.step : null;
  const shownSense = sensing ?? (last?.kind === "sense" && !pending ? last : null);
  const peak = highest(values);
  const flat = values.every((v) => Math.abs(v - peak.value) < 0.005);
  const stands = values.filter((v) => v > peak.value - 0.005).length === 1;

  // The hidden robot shows itself once some bar has reached the mark.
  const mark = hidden?.reveal ?? (gate?.type === "one-above" ? gate.value : 0.5);
  const found = robot !== null && done.some((s) => most(s.after) >= mark);
  const robotAt = found && robot ? robot.place + (pending?.stage === "move" ? travelled : 0) : null;

  const upcoming: Reading | null = mode === "script" && (next === "doorway" || next === "wall") ? next : mode === "free" ? choice : null;
  const said: Reading | null = sensing?.reading ?? upcoming ?? lastSense?.reading ?? null;

  const sensedOnce = done.some((s) => s.kind === "sense");
  const passed = gate?.type === "sensed" ? sensedOnce : gate?.type === "one-above" ? done.some((s) => most(s.after) >= gate.value) : gate?.type === "done" ? finished : false;
  const hint =
    gate?.type === "sensed" ? "Press Sense to continue." : gate?.type === "one-above" ? `Keep sensing and moving until one bar reaches ${two(gate.value)}.` : "Make every update to continue.";

  const status: StageStatus | null = impossible
    ? { tone: "red", text: "Every place is now impossible" }
    : found && robot && !pending
      ? { tone: "accent", text: `The robot is at place ${robot.place}` }
      : null;

  const n = c.moveNoise;
  const working: ReactNode = impossible ? (
    <>Every bar is 0. There is nothing left to rescale, and no reading can bring a place back.</>
  ) : sensing && pending?.stage !== "rescale" ? (
    <>
      The sensor says <b className="font-bold text-ink">{sensing.reading}</b>. Each bar where that fits is multiplied by {trim(sensing.right)}, every other bar by {trim(1 - sensing.right)}. Together they now add to{" "}
      <b className="tabular font-bold text-ink">{two(sensing.total)}</b>.
    </>
  ) : sensing ? (
    <>
      Every bar is divided by <b className="tabular font-bold text-ink">{two(sensing.total)}</b>, so together they add to 1 again.
    </>
  ) : pending?.step.kind === "move" || (last?.kind === "move" && !pending) ? (
    <>
      Every bar moves one place on with the robot: {trim(n.exact)} of it arrives, {trim(n.short)} stays behind and {trim(n.long)} goes a place too far.
    </>
  ) : last?.kind === "sense" ? (
    <>
      The sensor said <b className="font-bold text-ink">{last.reading}</b>. The bars were multiplied, which left them adding to <b className="tabular font-bold text-ink">{two(last.total)}</b>, then each was divided by that.
    </>
  ) : mode === "play" ? (
    <>The robot is somewhere in the corridor, and every place is as likely as any other. Press Sense to read its sensor.</>
  ) : null;

  const describe = `A corridor of ${c.places} places seen from above${c.loop ? ", joined in a loop" : ""}, with a doorway at ${listOf(c.doors)}. ${
    found && robot ? `The robot is at place ${robot.place}.` : robot ? "The robot is hidden." : ""
  }`;
  const lockedText = lock.locked ? lock.reason : null;
  const senseLabel = waiting ? "Rescale" : byHand ? "Multiply" : "Sense";
  const showSense = mode !== "script" || next === "doorway" || next === "wall" || pending?.step.kind === "sense";
  const showMove = mode !== "script" || next === "move" || pending?.step.kind === "move";
  const senseOff = lock.locked || busy || impossible || (mode === "play" && next !== "sense" && !waiting) || (mode === "script" && !waiting && next !== "doorway" && next !== "wall");
  const moveOff = lock.locked || pending !== null || impossible || (mode === "play" && next !== "move");
  const still = mode === "script" && (script?.length ?? 0) === 0;

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={status}
        aspect="auto"
        caption={caption}
        onReset={done.length > 0 || pending ? reset : undefined}
        readouts={
          <>
            {gate && <GatePass hint={hint} done={passed} />}
            <TotalTrack values={values} total={total} />
            <Readouts>
              <Readout className={PAIR} label="Sensor says" value={said ?? "nothing yet"} tone="cyan" />
              <Readout className={PAIR} label="Highest bar" value={peak.value <= 0 ? "none" : flat ? `${two(peak.value)} everywhere` : stands ? `${two(peak.value)} at place ${peak.place}` : `${two(peak.value)}, shared`} tone="violet" />
              {robot && <Readout className={PAIR} label="Robot" value={found ? `place ${robot.place}` : "hidden"} tone="accent" />}
            </Readouts>
          </>
        }
        controls={
          still ? undefined : (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 sm:col-span-full">
                {mode === "free" && (
                  <Segmented
                    aria-label="What the sensor says"
                    value={choice}
                    onChange={setChoice}
                    options={[
                      { value: "doorway", label: "Doorway", disabled: pending !== null },
                      { value: "wall", label: "Wall", disabled: pending !== null },
                    ]}
                  />
                )}
                {showSense && (
                  <Button variant={mode === "play" && next !== "sense" && !waiting ? "secondary" : "primary"} onClick={startSense} disabled={senseOff} data-belief-sense>
                    <Radar aria-hidden className="size-4" strokeWidth={2.5} />
                    {lockedText ?? senseLabel}
                  </Button>
                )}
                {showMove && (
                  <Button variant={mode === "script" || (mode === "play" && next === "move") ? "primary" : "secondary"} onClick={startMove} disabled={moveOff} data-belief-move>
                    <MoveRight aria-hidden className="size-4" strokeWidth={2.5} />
                    {lockedText && !showSense ? lockedText : "Move one place"}
                  </Button>
                )}
                {(finished || impossible) && (
                  <Button variant="secondary" onClick={reset} data-belief-again>
                    <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} />
                    Start again
                  </Button>
                )}
              </div>
              {sensorSlider && (
                <Slider
                  label="Sensor is right"
                  aria-label="How often the sensor is right"
                  value={right}
                  onChange={(v) => setDial(Math.round(v * 100) / 100)}
                  min={0.5}
                  max={1}
                  step={0.05}
                  tone="cyan"
                  format={(v) => `${Math.round(v * 100)} times in 100`}
                  disabled={trust || pending !== null}
                />
              )}
              {trustSwitch && (
                <Switch
                  checked={trust}
                  onChange={(on) => {
                    setTrust(on);
                    reset();
                  }}
                  label="Trust the sensor completely"
                  disabled={busy}
                />
              )}
              {working && (
                <p className="rounded-xl border-2 border-line px-3.5 py-2.5 text-sm font-medium leading-relaxed text-ink-2 sm:col-span-full" aria-live="polite" data-belief-work>
                  {working}
                </p>
              )}
            </>
          )
        }
      >
        <div className="w-full pt-1" data-belief={mode} data-belief-busy={busy ? "" : undefined}>
          <Bars places={c.places} values={values} slices={slices} numbers={numbers} factors={factors} fits={shownSense?.fits ?? null} top={stands && !flat ? peak.place : null} />
          <CorridorStrip corridor={c} fits={shownSense?.fits ?? null} robot={robotAt} sensing={sensing !== null && found} label={describe} />
          <PlaceNumbers places={c.places} loop={c.loop} />
        </div>
      </Stage>
    </div>
  );
}

function listOf(doors: boolean[]): string {
  const at = doors.flatMap((door, i) => (door ? [i] : []));
  if (at.length === 0) return "no place";
  if (at.length === 1) return `place ${at[0]}`;
  return `places ${at.slice(0, -1).join(", ")} and ${at[at.length - 1]}`;
}
