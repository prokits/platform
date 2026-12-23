"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useLessonLabel } from "@/components/codelab/hooks";
import { useGate, useStepStatus } from "@/components/lesson";
import { Dot, Line, Readout, Readouts, Stage, type StageStatus, useConst, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { type Vec2, fmt } from "@/lib/math/vec";
import type { RoverScene, SceneInput } from "@/lib/python/types";
import { type Rover, PAYLOAD, insideGoal, turningCentre, wheelsToTwist } from "@/lib/sim";
import { type Behaviour, type BehaviourController, createBehaviour } from "@/lib/sim/behaviours";
import { DrivePad, useDriveInput } from "./drive-pad";
import { type TraceSpec, TraceLog, keepRun, loopSpan, traceSpan, traceWindow } from "./drive-trace";
import { HeldRing, TraceStrip } from "./drive-trace-view";
import { type DriveWatch, createDriveWatch, motionEnd, observe } from "./drive-watch";
import { usePrediction } from "./prediction";
import { FloorSensors, headingDegrees } from "./readings";
import { RoverRoom } from "./rover-room";
import { THROTTLE_FULL, Throttle, useThrottle } from "./throttle";
import { roverScene, sceneKey } from "./scene";
import { useOnScreen } from "./use-on-screen";
import { SIM_DT, useRoverSim } from "./use-rover-sim";

export type DriveGate =
  /** The rover's centre has been inside the goal. */
  | { type: "reach"; goal: string }
  /** The rover is standing still inside the goal. */
  | { type: "stopped-in"; goal: string }
  /** The rover has covered this much ground. */
  | { type: "drove"; metres: number }
  /** The rover has touched something. */
  | { type: "contact" }
  /** The rover has run this long since it last touched anything. */
  | { type: "no-contact"; seconds: number }
  /** The distance reading has spent this many seconds, in total, within `within` of `target`. */
  | { type: "held"; target: number; within: number; seconds: number }
  /** The learner has moved every slider on offer. */
  | { type: "moved" };

export type DriveReadout = "range" | "bumper" | "line" | "encoders" | "speed" | "heading" | "contacts" | "rule" | "reversals";

type SliderName = "loopRate" | "near" | "speed";

export type DriveRoomProps = {
  /** The room: a scene name ("first-room") or a scene object, the same as a code lab takes. */
  scene: SceneInput;
  /** "jog" (default): the learner drives. "auto": a built-in behaviour drives. "none": nothing does. */
  control?: "jog" | "auto" | "none";
  /**
   * Wheel commands for the keys, and the most the stick can ask for. Defaults: 0.6 forward, 0.5 each way when spinning.
   * "throttle" swaps the pad for one vertical slider that drives straight forward and back and stays where it is left.
   */
  jog?: { forward?: number; spin?: number } | "throttle";
  /** What drives the rover when control is "auto". */
  behaviour?: Behaviour;
  /** How many times a second the behaviour looks at its sensors. Defaults to 20. */
  loopRate?: number;
  /** Numbers of the behaviour the learner may change while it runs, each with its [min, max]. */
  sliders?: { loopRate?: [number, number]; near?: [number, number]; speed?: [number, number] };
  /** Seconds a run with control "auto" lasts. The room then stops where it is. */
  duration?: number;
  /** A strip chart of the distance reading under the room, with the value to hold and the band that counts as holding it. */
  trace?: TraceSpec;
  /** Keep the best round of this run under a name, for a `<TraceCompare>` in a later step of the lesson. */
  record?: string;
  /** Put the package on the rover: slower wheels, slower to respond. */
  payload?: boolean;
  show?: { range?: boolean; line?: boolean; trail?: boolean; turningCentre?: boolean };
  /** Live values under the room, in this order. */
  readouts?: DriveReadout[];
  /** Under each sensor readout, show the call that reads it in a program: `robot.range()`. For lessons that are about to hand over to code. */
  codeNames?: boolean;
  /** Hide the walls, obstacles, tape and goals. */
  hideWorld?: boolean;
  /** Hold the lesson's Continue button until this has happened. */
  gate?: DriveGate;
  /** Shown on the stage once the gate has been met, for example "On the pad". */
  badge?: string;
  /** Shown on the lesson bar while the gate is closed. A sensible one is written for you. */
  hint?: string;
  /** What the picture shows, for people who cannot see it. */
  label?: string;
  /** Short name shown in the strip above the picture. Defaults to the room's name. */
  title?: ReactNode;
  caption?: ReactNode;
  /** Width / height of the picture. Defaults to the shape of the room. */
  aspect?: number;
};

type Run = {
  watch: DriveWatch;
  log: TraceLog;
  brain: BehaviourController | null;
  passed: boolean;
  finished: boolean;
  /** Rounds of the room's loop that have been looked at for keeping, and the seconds held in the one that was kept. */
  rounds: number;
  keptHeld: number;
};
/** The numbers the sliders change, where the running behaviour can read them between renders. */
class Tuning {
  constructor(
    public near: number,
    public rate: number,
    public speed: number,
  ) {}
  set(near: number, rate: number, speed: number): void {
    this.near = near;
    this.rate = rate;
    this.speed = speed;
  }
}

function nearOf(behaviour: Behaviour | undefined): number {
  if (behaviour?.type === "wander") return behaviour.near;
  if (behaviour?.type === "stop-at") return behaviour.distance;
  return 0;
}

function speedOf(behaviour: Behaviour | undefined): number {
  return behaviour && "speed" in behaviour ? behaviour.speed : 0;
}

/** The behaviour with its tunable numbers read from the sliders every time the rule looks. */
function tunable(base: Behaviour, tuning: Tuning): Behaviour {
  if (base.type === "wander") {
    // The rover keeps turning until the way ahead is this much clearer than the point where it started to turn.
    const gap = Math.max(0.05, base.clear - base.near);
    return {
      type: "wander",
      speed: base.speed,
      turn: base.turn,
      get near() {
        return tuning.near;
      },
      get clear() {
        return tuning.near + gap;
      },
    };
  }
  if (base.type === "stop-at") {
    return {
      type: "stop-at",
      speed: base.speed,
      get distance() {
        return tuning.near;
      },
    };
  }
  if (base.type === "hold-distance") {
    return {
      type: "hold-distance",
      law: base.law,
      target: base.target,
      gain: base.gain,
      get speed() {
        return tuning.speed;
      },
    };
  }
  return base;
}

function gateHolds(gate: DriveGate, rover: Rover, watch: DriveWatch, log: TraceLog): boolean {
  switch (gate.type) {
    case "reach":
      return rover.reached.has(gate.goal);
    case "stopped-in": {
      const goal = rover.world.goals?.find((g) => g.id === gate.goal);
      return Boolean(goal) && insideGoal(goal!, rover.pose) && watch.still >= 0.5;
    }
    case "drove":
      return rover.odometer >= gate.metres;
    case "contact":
      return watch.touches > 0;
    case "no-contact":
      return rover.time - watch.lastContact >= gate.seconds;
    case "held":
      return log.held >= gate.seconds;
    case "moved":
      // Decided where the sliders live, not by watching the rover.
      return false;
  }
}

function defaultHint(gate: DriveGate, scene: RoverScene, auto: boolean): string {
  const goal = "goal" in gate ? scene.world.goals?.find((g) => g.id === gate.goal) : undefined;
  const name = goal?.label ? goal.label.toLowerCase() : "goal";
  switch (gate.type) {
    case "reach":
      return auto ? `Run it until the rover reaches the ${name}.` : `Drive the rover onto the ${name}.`;
    case "stopped-in":
      return auto ? `Run it until the rover stops on the ${name}.` : `Stop the rover on the ${name}.`;
    case "drove":
      return `Drive the rover at least ${gate.metres} m.`;
    case "contact":
      return auto ? "Run it until the rover touches something." : "Drive the rover into something.";
    case "no-contact":
      return `Keep the rover running for ${gate.seconds} seconds without a touch.`;
    case "held":
      return `Hold the distance between ${fmt(gate.target - gate.within, 2)} and ${fmt(gate.target + gate.within, 2)} m for ${gate.seconds} seconds in total.`;
    case "moved":
      return "Move every slider and watch what changes.";
  }
}

function LessonGate({ passed, hint }: { passed: boolean; hint: string }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (passed) gate.pass();
  }, [passed, gate]);
  return null;
}

/** A small red burst where the rover touched something. */
function Bump({ at }: { at: Vec2 }) {
  const w = useWorld();
  const x = w.x(at.x);
  const y = w.y(at.y);
  let d = "";
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 8.5 : 4.2;
    d += `${i === 0 ? "M" : "L"}${(x + r * Math.sin(a)).toFixed(1)} ${(y - r * Math.cos(a)).toFixed(1)}`;
  }
  return (
    <g strokeLinejoin="round">
      <path d={`${d}Z`} fill="var(--red)" stroke="var(--mat)" strokeWidth={2} />
      <circle cx={x} cy={y} r={2} fill="var(--mat)" />
    </g>
  );
}

function roundRate(rate: number): number {
  if (rate < 2) return Math.round(rate * 10) / 10;
  if (rate < 10) return Math.round(rate * 2) / 2;
  return Math.round(rate);
}

/**
 * Loop rates matter by ratio (2 to 4 is as big a change as 10 to 20), so the slider is logarithmic.
 * It keeps its own position: the rate is rounded, and a position worked back from a rounded rate would
 * undo every small step an arrow key takes.
 */
function RateSlider({ value, range, onChange }: { value: number; range: [number, number]; onChange: (rate: number) => void }) {
  const [low, high] = range;
  const span = Math.log(high / low);
  const [position, setPosition] = useState(() => Math.min(1, Math.max(0, Math.log(value / low) / span)));
  return (
    <Slider
      label="Checks per second"
      value={position}
      min={0}
      max={1}
      step={0.01}
      onChange={(s) => {
        setPosition(s);
        onChange(Math.min(high, Math.max(low, roundRate(low * Math.exp(s * span)))));
      }}
      format={() => String(value)}
    />
  );
}

/**
 * A room seen from above with the rover in it, driven by hand or by a ready-made behaviour.
 *
 *   <DriveRoom scene="first-room" gate={{ type: "reach", goal: "pad" }} badge="On the pad" />
 *
 *   <DriveRoom
 *     scene="first-room"
 *     control="auto"
 *     behaviour={{ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }}
 *     sliders={{ near: [0.1, 0.8] }}
 *     show={{ range: true }}
 *     readouts={["range", "rule", "contacts"]}
 *   />
 *
 * Inside a <PredictPanel> it waits for the prediction and runs when the learner locks it in.
 */
export function DriveRoom(props: DriveRoomProps) {
  // A different room, behaviour or way of driving is a different widget: start it from scratch.
  const key = `${sceneKey(props.scene)}|${props.control ?? "jog"}|${props.jog === "throttle" ? "throttle" : "pad"}|${JSON.stringify(props.behaviour ?? null)}|${props.payload ? 1 : 0}`;
  return <DriveRoomInner key={key} {...props} />;
}

function DriveRoomInner({
  scene: sceneInput,
  control = "jog",
  jog,
  behaviour,
  loopRate = 20,
  sliders,
  duration,
  trace,
  record,
  payload = false,
  show,
  readouts,
  codeNames = false,
  hideWorld = false,
  gate,
  badge,
  hint,
  label,
  title,
  caption,
  aspect,
}: DriveRoomProps) {
  const sceneId = sceneKey(sceneInput);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the key stands for the scene's value
  const scene = useMemo(() => roverScene(sceneInput), [sceneId]);
  const params = useMemo(() => ({ ...scene.rover, ...(payload ? PAYLOAD : {}) }), [scene, payload]);
  const auto = control === "auto";
  // Anything in the room that moves on a script keeps the run going until it has stopped.
  const settled = useMemo(() => motionEnd(scene.world), [scene]);

  const byThrottle = control === "jog" && jog === "throttle";
  // One round of whatever moves in the room: a kept run is one of these.
  const round = useMemo(() => loopSpan(scene.world) || duration || 14, [scene, duration]);
  // The stretch that counts as holding the distance: the gate's, or else the one the trace draws.
  const bandTarget = gate?.type === "held" ? gate.target : trace?.setpoint;
  const bandWithin = gate?.type === "held" ? gate.within : trace?.band;
  const band = bandTarget !== undefined && bandWithin !== undefined ? { target: bandTarget, within: bandWithin } : undefined;

  const prediction = usePrediction();
  const lesson = useLessonLabel();
  const step = useStepStatus();
  const current = step ? step.current : true;
  const [frame, onScreen] = useOnScreen();
  const drive = useDriveInput(typeof jog === "object" ? jog : undefined);
  const throttle = useThrottle();

  const [near, setNear] = useState(() => nearOf(behaviour));
  const [rate, setRate] = useState(loopRate);
  const [speed, setSpeed] = useState(() => speedOf(behaviour));
  const tuning = useConst(() => new Tuning(near, rate, speed));
  useEffect(() => tuning.set(near, rate, speed), [tuning, near, rate, speed]);
  // Which sliders the learner has moved, for the "moved" gate.
  const [moved, setMoved] = useState<SliderName[]>([]);
  const touch = (name: SliderName) => setMoved((have) => (have.includes(name) ? have : [...have, name]));

  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [passed, setPassed] = useState(false);

  // One record per rover: a reset makes a new rover, and with it a new record and a fresh copy of the behaviour.
  const runs = useConst(() => new WeakMap<Rover, Run>());
  const runOf = (rover: Rover): Run => {
    let run = runs.get(rover);
    if (!run) {
      const brain = auto && behaviour ? createBehaviour(tunable(behaviour, tuning), () => tuning.rate) : null;
      run = { watch: createDriveWatch(rover), log: new TraceLog(), brain, passed: false, finished: false, rounds: 0, keptHeld: -1 };
      runs.set(rover, run);
    }
    return run;
  };

  // Inside a <PredictPanel>, every run the panel starts begins from the start position.
  const panelRun = prediction.managed ? prediction.run : 0;
  const [seenRun, setSeenRun] = useState(panelRun);
  if (seenRun !== panelRun) {
    setSeenRun(panelRun);
    setEnded(false);
  }

  const waiting = prediction.phase === "predict";
  // A run with a set length stops the whole room at its end, box and all, so the last moment stays on show.
  const frozen = ended && duration !== undefined;
  const running = onScreen && !waiting && !frozen && (auto && !prediction.managed ? playing : true);

  const sim = useRoverSim({
    world: scene.world,
    params,
    noise: scene.noise,
    running,
    controller: (robot, t) => {
      if (byThrottle) {
        const push = throttle.value() * THROTTLE_FULL;
        robot.setWheels(push, push);
      } else if (control === "jog") {
        const c = drive.wheels();
        robot.setWheels(c.left, c.right);
      } else if (auto) {
        const run = runOf(robot);
        if (!run.finished) run.brain?.step(robot, t);
      }
    },
    onStep: (robot) => {
      const run = runOf(robot);
      observe(run.watch, robot, SIM_DT);
      run.log.observe(robot, run.watch.range, SIM_DT, band);
      if (gate && !run.passed && gateHolds(gate, robot, run.watch, run.log)) {
        run.passed = true;
        setPassed(true);
        // Passed before the room's first round was over: keep what there is, until a whole round replaces it.
        if (record && run.keptHeld < 0) keepRun(lesson, record, { round: 0, held: run.log.held, samples: run.log.slice(0, robot.time + SIM_DT) });
      }
      // At the end of each round of the room, keep it if it held the distance for longer than the one kept so far.
      if (record && current && robot.time + 1e-6 >= (run.rounds + 1) * round) {
        const from = run.rounds * round;
        const held = band ? run.log.heldBetween(from, from + round, band.target, band.within) : 0;
        if (held >= run.keptHeld) {
          run.keptHeld = held;
          keepRun(lesson, record, { round: run.rounds, held, samples: run.log.slice(from, from + round) });
        }
        run.rounds += 1;
      }
      if (!run.finished && duration !== undefined && auto && robot.time + 1e-6 >= duration) {
        run.finished = true;
        robot.stop();
        prediction.finish();
        setPlaying(false);
        setEnded(true);
      }
      // A behaviour with nothing left to do, a rover at rest and a room that has stopped moving: the run is over.
      if (!run.finished && run.brain?.done() && run.watch.still > 0.3 && robot.time >= settled) {
        run.finished = true;
        prediction.finish();
        setPlaying(false);
        setEnded(true);
      }
    },
  });
  const { rover, reset } = sim;
  const run = runOf(rover);
  const { watch } = run;

  useEffect(() => {
    if (panelRun > 0) reset();
  }, [panelRun, reset]);

  const restart = () => {
    reset();
    throttle.set(0);
    setPlaying(false);
    setEnded(false);
  };
  const toggle = () => {
    if (ended) {
      reset();
      setEnded(false);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  };

  const view = scene.view ?? { x: [scene.world.bounds.minX, scene.world.bounds.maxX] as [number, number], y: [scene.world.bounds.minY, scene.world.bounds.maxY] as [number, number] };
  const shape = (view.x[1] - view.x[0]) / (view.y[1] - view.y[0]);
  // The picture takes the room's own shape, within reason, so no screen space goes to bare floor outside the walls.
  const fitted = aspect ?? Math.min(2.4, Math.max(1.2, shape));

  const centre = show?.turningCentre ? turningCentre(rover.pose, rover.left, rover.right, rover.params.wheelBase) : null;
  const centreInView = centre && centre.x > view.x[0] && centre.x < view.x[1] && centre.y > view.y[0] && centre.y < view.y[1];
  const turning = Math.abs(rover.left - rover.right) > 0.01;

  const offered = (["loopRate", "near", "speed"] as const).filter((name) => sliders?.[name]);
  const allMoved = gate?.type === "moved" && offered.length > 0 && offered.every((name) => moved.includes(name));
  const met = run.passed || allMoved;

  const justTouched = watch.touches > 0 && (rover.bumper || rover.time - watch.lastContact < 0.8);
  // One message at a time in the strip: a touch while it lasts, otherwise the goal once it is met, otherwise how far along it is.
  const status: StageStatus | null = justTouched
    ? { tone: "red", text: "Contact" }
    : met && badge
      ? { tone: "green", text: badge }
      : gate?.type === "held" && !run.passed
        ? { tone: "ink", text: <HeldRing seconds={run.log.held} of={gate.seconds} /> }
        : null;

  const readoutNodes = (readouts ?? []).flatMap((name): ReactNode[] => {
    switch (name) {
      case "range":
        return [<Readout key={name} label="Distance ahead" value={fmt(watch.range, 2)} unit="m" tone="cyan" code={codeNames ? "robot.range()" : undefined} />];
      case "bumper":
        return [<Readout key={name} label="Bumper" value={rover.bumper ? "Pressed" : "Not pressed"} tone={rover.bumper ? "red" : undefined} code={codeNames ? "robot.bumper()" : undefined} />];
      case "line":
        return [<Readout key={name} label="Floor brightness" value={<FloorSensors values={watch.line} />} code={codeNames ? "robot.line()" : undefined} />];
      case "encoders": {
        const [left, right] = rover.encoders();
        return [<Readout key="ticks-left" label="Left wheel ticks" value={String(left)} code={codeNames ? "robot.encoders()" : undefined} />, <Readout key="ticks-right" label="Right wheel ticks" value={String(right)} code={codeNames ? "robot.encoders()" : undefined} />];
      }
      case "speed":
        return [<Readout key={name} label="Speed" value={fmt(wheelsToTwist(rover.left, rover.right, rover.params.wheelBase).v, 2)} unit="m/s" />];
      case "heading":
        return [<Readout key={name} label="Heading" value={headingDegrees(rover.heading())} unit="°" code={codeNames ? "robot.heading()" : undefined} />];
      case "contacts":
        return [<Readout key={name} label="Touches" value={String(watch.touches)} tone={watch.touches > 0 ? "red" : undefined} />];
      case "rule":
        return [<Readout key={name} label="The rule says" value={run.brain?.note() || "–"} tone="violet" />];
      case "reversals":
        return [<Readout key={name} label="Reversals" value={fmt(run.log.reversals(rover.time), 1)} unit="a second" tone="orange" />];
    }
  });

  const window = trace ? traceWindow(trace, scene.world, auto ? duration : undefined) : 0;
  // A run with a set length is laid out whole, left to right. Any other strip scrolls once it is full.
  const fixed = auto && duration !== undefined;
  // A scrolling strip keeps its newest reading just inside the right edge, so the dot on it is not cut in half.
  const from = fixed ? 0 : Math.max(0, rover.time - window * 0.975);
  const strip = trace ? (
    <TraceStrip
      className="flex-1"
      spec={trace}
      lines={[{ samples: run.log.samples, colour: "var(--cyan)", live: true }]}
      from={from}
      window={window}
      span={traceSpan(trace, rover.params.rangeMax)}
      full={rover.params.maxWheelSpeed}
      ends={from > 0 ? [`${fmt(window, 0)} s ago`, "now"] : ["0 s", `${fmt(window, 0)} s`]}
      label={`The distance ahead over the last ${fmt(window, 0)} seconds${trace.setpoint !== undefined ? `, against the ${fmt(trace.setpoint, 2)} m to hold` : ""}.`}
    />
  ) : null;

  const showRun = auto && !prediction.managed;
  const throttleHint = (
    <p className="text-center text-sm text-ink-3 sm:col-span-full">
      <span className="[@media(hover:hover)_and_(pointer:fine)]:hidden">Drag the throttle. It stays where you leave it, and drops into a notch at zero.</span>
      <span className="hidden flex-wrap items-center justify-center gap-x-1.5 gap-y-1 [@media(hover:hover)_and_(pointer:fine)]:flex">
        Press <Kbd>↑</Kbd> and <Kbd>↓</Kbd> or drag the throttle. It stays where you leave it.
      </span>
    </p>
  );
  const controls = byThrottle ? (
    strip ? (
      throttleHint
    ) : (
      <>
        <div className="flex justify-center sm:col-span-full">
          <Throttle input={throttle} disabled={waiting} />
        </div>
        {throttleHint}
      </>
    )
  ) : control === "jog" ? (
      <DrivePad input={drive} disabled={waiting} />
    ) : auto && (showRun || sliders) ? (
      <>
        {showRun && (
          <div className="flex items-center gap-3 sm:col-span-full">
            <Button variant="primary" onClick={toggle} disabled={!behaviour} className="min-w-[8.5rem]">
              {ended ? <RotateCcw className="size-4" strokeWidth={2.5} /> : playing ? <Pause className="size-4" strokeWidth={2.5} /> : <Play className="size-4" strokeWidth={2.5} />}
              {ended ? "Run again" : playing ? "Pause" : rover.time > 0 ? "Carry on" : "Run"}
            </Button>
            <span className="tabular text-sm font-semibold text-ink-3">{fmt(rover.time, 1)} s</span>
          </div>
        )}
        {sliders?.near && behaviour && (behaviour.type === "wander" || behaviour.type === "stop-at") && (
          <Slider
            label={behaviour.type === "wander" ? "Turn when closer than" : "Stop when closer than"}
            value={near}
            min={sliders.near[0]}
            max={sliders.near[1]}
            step={0.01}
            unit="m"
            tone="cyan"
            onChange={(value) => {
              setNear(value);
              touch("near");
            }}
          />
        )}
        {sliders?.loopRate && (
          <RateSlider
            value={rate}
            range={sliders.loopRate}
            onChange={(value) => {
              setRate(value);
              touch("loopRate");
            }}
          />
        )}
        {sliders?.speed && behaviour && "speed" in behaviour && (
          <Slider
            label="Speed"
            value={speed}
            min={sliders.speed[0]}
            max={sliders.speed[1]}
            step={0.01}
            unit="m/s"
            tone="orange"
            onChange={(value) => {
              setSpeed(value);
              touch("speed");
            }}
          />
        )}
      </>
    ) : undefined;

  return (
    <div ref={frame}>
      {gate && <LessonGate passed={passed || allMoved} hint={hint ?? defaultHint(gate, scene, auto)} />}
      <Stage
        title={title ?? scene.title}
        status={status}
        caption={caption}
        aspect={fitted}
        aspectMobile={Math.min(fitted, 1.7)}
        onReset={prediction.managed ? undefined : auto || byThrottle ? restart : reset}
        readouts={
          readoutNodes.length > 0 || strip ? (
            <>
              {readoutNodes.length > 0 && <Readouts>{readoutNodes}</Readouts>}
              {strip && (
                <div className={cn("flex items-stretch gap-4 px-4 py-3.5 sm:px-5", readoutNodes.length > 0 && "border-t-2 border-line")}>
                  {strip}
                  {byThrottle && <Throttle input={throttle} disabled={waiting} />}
                </div>
              )}
            </>
          ) : undefined
        }
        controls={controls}
        controlColumns={control === "jog" ? 1 : 2}
      >
        <RoverRoom
          sim={sim}
          view={view}
          grid={scene.grid ?? 0.1}
          beam={show?.range ?? false}
          range={watch.range}
          trail={show?.trail ?? true}
          lineSensors={show?.line ?? false}
          blind={hideWorld}
          // A rover that drives itself with no pad to get to may still wander across one; that is not a result.
          markReached={!auto || (gate !== undefined && "goal" in gate)}
          label={label ?? `${scene.title}: a room seen from above, with a round rover in it.`}
          overlay={
            <>
              {centre && centreInView && turning && (
                <g>
                  <Line a={rover.pose} b={centre} tone="ink-3" width={1.5} dashed />
                  <Dot at={centre} r={4} tone="ink" />
                </g>
              )}
              {watch.contacts.map((at, i) => (
                <Bump key={i} at={at} />
              ))}
            </>
          }
        />
      </Stage>
    </div>
  );
}
