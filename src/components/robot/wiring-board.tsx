"use client";

import { Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { RoverGlyph, Stage, type StageStatus, Trail, World } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { type Vec2 } from "@/lib/math/vec";
import { type Pose } from "@/lib/sim/diffdrive";
import { lightSensors } from "@/lib/sim/sensors";
import { usePredictionLock } from "./prediction";
import { roomView } from "./rover-room";
import { useOnScreen } from "./use-on-screen";
import { SIM_DT, useRoverSim } from "./use-rover-sim";
import { WiringDiagram } from "./wiring-board/diagram";
import { Eyes, FloorLayer, Lamp, type LampSpec } from "./wiring-board/floor";
import { Results, type RunResult, type VehicleName, wiringLabel } from "./wiring-board/results";
import {
  type Ending,
  type Floor,
  LAMP_INTENSITY,
  type RunRules,
  VEHICLE_PARAMS,
  type VehicleId,
  type VehicleState,
  afterStep,
  commandsFor,
  describeRun,
  floorWorld,
  freshState,
  senseAndAct,
  turnOf,
  vehicleOf,
  wiringOf,
} from "./wiring-board/vehicle";

export type WiringBoardLamp = { x: number; y: number; intensity?: number; draggable?: boolean };

export type WiringBoardGate =
  /** Each listed vehicle has run for 3 s (or to the end of its run, if that came sooner). */
  | { type: "ran-all"; vehicles: VehicleId[] }
  /** Vehicle 3a sits still for `seconds`, more than `farFrom` metres from every lamp, held there by two lamps together. */
  | { type: "stuck-between"; speedBelow: number; seconds: number; farFrom: number };

export type WiringBoardProps = {
  /** The vehicle shown first. "2" speeds a motor up in the light, "3" slows it down; "a" is straight wiring, "b" crossed. */
  vehicle: VehicleId;
  /** Vehicles the learner may switch between. Two that differ only in wiring give a "Straight / Crossed" control. */
  choices?: VehicleId[];
  /** "watch": the floor. "diagram": the vehicle drawn large with its wires. "both": side by side. Defaults to "watch". */
  view?: "watch" | "diagram" | "both";
  /** Lamps on the floor, in metres from its centre. `intensity` is the reading 1 m away (default 0.2). */
  lamps: WiringBoardLamp[];
  /** Where the vehicle starts: metres and radians. */
  start: { x: number; y: number; theta: number };
  /** The walled floor, m. Defaults to 3 by 2. */
  floor?: Floor;
  gate?: WiringBoardGate;
  /** Ask for a one-tap guess, "Toward" or "Away", before each wiring's first run. */
  predict?: boolean;
  /** List every choice with what it did, filled in as each is run. */
  table?: boolean;
  /** With the table: ask the learner to name each vehicle after its run, then show the usual names. */
  naming?: boolean;
  /** Names for the choices, when they are not a plain wiring or speed switch: { "3a": "Loves it" }. */
  labels?: Partial<Record<VehicleId, string>>;
  /** Start by itself, with no Run button to press first. Defaults to true when there is nothing to choose, drag or predict. */
  autoRun?: boolean;
  /** Simulated seconds per second. Defaults to 1. */
  speed?: number;
  /** A run ends after this long, s. Defaults to 20. */
  maxTime?: number;
  /** One line under the stage. */
  caption?: string;
  /** The name in the stage's strip. Defaults to "Lamp room". */
  title?: string;
};

const DEFAULT_FLOOR: Floor = { width: 3, height: 2 };
/** A vehicle counts as "run" once it has gone this long, s. */
const RAN_AFTER = 3;

type Phase = "idle" | "running" | "ended";
type Turn = "toward" | "away";
type Run = { state: VehicleState; before: Pose; ran: boolean; ended: boolean; finished: boolean; stuck: boolean };

const AT_REST = { touching: false, held: false };
const toSpecs = (lamps: WiringBoardLamp[]): LampSpec[] => lamps.map((l) => ({ x: l.x, y: l.y, intensity: l.intensity ?? LAMP_INTENSITY, draggable: l.draggable ?? false }));
const freshRun = (start: Pose): Run => ({ state: freshState(), before: { ...start }, ran: false, ended: false, finished: false, stuck: false });

const ENDINGS: Record<Ending, { text: string; tone: "ink" | "red" } | null> = {
  lamp: { text: "Hit the lamp", tone: "red" },
  wall: { text: "Reached the wall", tone: "ink" },
  stopped: { text: "Came to rest", tone: "ink" },
  dark: { text: "Lamp out of sight", tone: "ink" },
  time: null,
};

/** Passes the step's gate when `done` turns true. A component of its own, so a board with no gate registers none. */
function GatePass({ hint, done }: { hint: string; done: boolean }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}

/**
 * Braitenberg vehicles: two light sensors wired straight to two motors, and no program at all.
 *
 *   <WiringBoard vehicle="2a" choices={["2a", "2b"]} view="both" predict
 *     lamps={[{ x: 0.4, y: 0.5 }]} start={{ x: -1, y: -0.2, theta: 0 }}
 *     gate={{ type: "ran-all", vehicles: ["2a", "2b"] }} />
 *
 * The vehicle is the course's rover, stepped at 1/100 s. Each motor's command is 0.2 + 0.5 × its sensor's reading
 * ("faster in light") or 0.6 − 0.5 × the reading ("slower in light"); a command of 0.1 or less does not turn a wheel.
 */
export function WiringBoard({
  vehicle: initial,
  choices,
  view = "watch",
  lamps: lampProps,
  start,
  floor = DEFAULT_FLOOR,
  gate,
  predict = false,
  table = false,
  naming = false,
  labels,
  autoRun,
  speed = 1,
  maxTime = 20,
  caption,
  title = "Lamp room",
}: WiringBoardProps) {
  const lock = usePredictionLock();
  const inPanel = lock.reason !== "";
  const options = choices && choices.length > 1 ? choices : null;

  const [vehicle, setVehicle] = useState<VehicleId>(initial);
  const [phase, setPhase] = useState<Phase>("idle");
  const [ending, setEnding] = useState<Ending | null>(null);
  const [results, setResults] = useState<Partial<Record<VehicleId, RunResult>>>({});
  const [picks, setPicks] = useState<Partial<Record<VehicleId, Turn>>>({});
  const [names, setNames] = useState<Partial<Record<VehicleId, VehicleName>>>({});
  const [stuck, setStuck] = useState(false);

  // Lamps start where the lesson puts them and stay where the learner drags them.
  const lampKey = JSON.stringify(lampProps);
  const [placed, setPlaced] = useState(() => ({ key: lampKey, lamps: toSpecs(lampProps) }));
  let lamps = placed.lamps;
  if (placed.key !== lampKey) {
    lamps = toSpecs(lampProps);
    setPlaced({ key: lampKey, lamps });
  }
  // With lamps that can be dragged the vehicle stays alive: it never "ends", it reacts to wherever the lamps go.
  const alive = lamps.some((l) => l.draggable);

  const { width, height } = floor;
  const { x: sx, y: sy, theta: st } = start;
  const world = useMemo(() => floorWorld({ width, height }, { x: sx, y: sy, theta: st }), [width, height, sx, sy, st]);
  const run = useRef<Run>(freshRun(world.start));
  const [live, setLive] = useState(AT_REST);

  const stuckGate = gate?.type === "stuck-between" ? gate : null;
  const rules: RunRules = { vehicle, lamps, endings: !alive, maxTime, farFrom: stuckGate?.farFrom ?? 0.3, stillBelow: stuckGate?.speedBelow ?? 0.05 };

  const [frame, onScreen] = useOnScreen();
  const sim = useRoverSim({
    world,
    params: VEHICLE_PARAMS,
    running: phase === "running" && onScreen,
    speed,
    controller: (rover) => {
      run.current.before = { ...rover.pose };
      senseAndAct(rover, run.current.state, rules);
    },
    onStep: (rover) => {
      const r = run.current;
      afterStep(rover, r.state, rules, r.before, SIM_DT);
      // What the picture needs from the run, kept in state so that drawing never reads the run itself.
      const touchingNow = r.state.touching >= 0;
      const heldNow = r.state.stuckTime > 0;
      setLive((was) => (was.touching === touchingNow && was.held === heldNow ? was : { touching: touchingNow, held: heldNow }));
      const over = r.state.ending !== null;
      if (!r.ran && (rover.time >= RAN_AFTER || over)) {
        r.ran = true;
        setResults((all) => ({ ...all, [vehicle]: all[vehicle] ?? {} }));
      }
      if (over && !r.ended) {
        r.ended = true;
        const result: RunResult = { text: describeRun(vehicle, r.state), turn: turnOf(r.state) };
        setResults((all) => ({ ...all, [vehicle]: result }));
        setEnding(r.state.ending);
        setPhase("ended");
      }
      if (!r.finished && (over || (alive && r.ran))) {
        r.finished = true;
        lock.finish();
      }
      if (stuckGate && vehicle === "3a" && !r.stuck && r.state.stuckTime >= stuckGate.seconds) {
        r.stuck = true;
        setStuck(true);
      }
    },
  });
  const { reset } = sim;
  const { begin } = lock;

  const toStart = useCallback(
    (next: Phase) => {
      run.current = freshRun(world.start);
      setLive(AT_REST);
      setEnding(null);
      setPhase(next);
      reset();
    },
    [world, reset],
  );
  const startRun = useCallback(() => {
    toStart("running");
    begin();
  }, [toStart, begin]);

  // A board with nothing to choose plays by itself, unless the learner asked for less motion.
  const auto = autoRun ?? (!options && !alive && !predict && !inPanel);
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!auto || autoStarted.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = requestAnimationFrame(() => {
      autoStarted.current = true;
      startRun();
    });
    return () => cancelAnimationFrame(id);
  }, [auto, startRun]);

  const select = (next: VehicleId) => {
    if (next === vehicle) return;
    setVehicle(next);
    toStart("idle");
  };
  const moveLamp = (index: number, to: Vec2) => setPlaced((p) => ({ key: p.key, lamps: p.lamps.map((l, i) => (i === index ? { ...l, ...to } : l)) }));

  const { rover } = sim;
  const readings = lightSensors(rover.pose, lamps);
  const commands = commandsFor(vehicle, readings);
  const result = results[vehicle];
  const pick = picks[vehicle];
  const needsPick = predict && !pick && !result;
  const touching = phase !== "idle" && live.touching;
  const stuckNow = stuck && live.held;
  const badge = ending ? ENDINGS[ending] : null;

  const floorView = (
    <World view={roomView(world)} grid={false} scaleBar={false} label={describeFloor(vehicle, lamps.length, alive)}>
      <FloorLayer floor={floor} lamps={lamps} />
      <Trail points={sim.trail} tone="accent" width={3} />
      {lamps.map((lamp, i) => (
        <Lamp key={i} lamp={lamp} index={i} count={lamps.length} floor={floor} keepClear={rover.pose} onMove={moveLamp} />
      ))}
      <RoverGlyph pose={rover.pose} params={rover.params} bumper={rover.bumper || touching} wheelSpeeds={{ left: rover.left, right: rover.right }} />
      <Eyes pose={rover.pose} readings={readings} />
    </World>
  );
  const diagramView = <WiringDiagram vehicle={vehicle} readings={readings} commands={[commands.left, commands.right]} pose={rover.pose} lamps={lamps} />;
  // What the run has come to, shown in the stage's strip: nothing sits on top of the picture.
  const status: StageStatus | null = stuckNow ? { tone: "green", text: "Stuck between the lamps" } : touching && alive ? { tone: "red", text: "Touching the lamp" } : badge;

  const ratio = width / height;
  const aspect = view === "watch" ? ratio : view === "both" ? ratio / 0.6 : 1.6;
  const aspectMobile = view === "watch" ? ratio : view === "both" ? 1 / (1 / ratio + 0.62) : 1.25;

  return (
    <div ref={frame}>
    <Stage
      title={title}
      status={status}
      aspect={aspect}
      aspectMobile={aspectMobile}
      caption={caption}
      onReset={() => {
        setPlaced({ key: lampKey, lamps: toSpecs(lampProps) });
        toStart("idle");
      }}
      controlColumns={1}
      controls={
        <div className="flex flex-col gap-4">
          {gate?.type === "ran-all" && <GatePass hint={gate.vehicles.length > 2 ? "Run every combination to continue." : gate.vehicles.length === 2 ? "Run both wirings to continue." : "Run it to continue."} done={gate.vehicles.every((v) => results[v] !== undefined)} />}
          {stuckGate && <GatePass hint="Move the lamps until the vehicle stops between them, away from both." done={stuck} />}
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3.5">
            {options && <Choices options={options} vehicle={vehicle} labels={labels} onSelect={select} />}
            <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 sm:ml-auto sm:w-auto">
              <Button
                variant={phase === "running" ? "secondary" : "primary"}
                disabled={lock.locked || needsPick}
                onClick={startRun}
                className="w-full sm:w-auto"
                data-enter-passthrough
              >
                {lock.locked ? (
                  lock.reason
                ) : phase === "idle" ? (
                  <>
                    <Play aria-hidden className="size-4" strokeWidth={2.5} /> Run
                  </>
                ) : (
                  <>
                    <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> Run again
                  </>
                )}
              </Button>
            </div>
          </div>
          {predict && <Guess pick={pick} turn={result?.turn} locked={phase !== "idle" || result !== undefined} onPick={(turn) => setPicks((all) => ({ ...all, [vehicle]: turn }))} />}
          {table && options && <Results vehicles={options} current={vehicle} results={results} naming={naming} names={names} onName={(v, name) => setNames((all) => ({ ...all, [v]: name }))} onSelect={select} />}
        </div>
      }
    >
      {view === "both" ? (
        <div className="absolute inset-0 flex flex-col sm:flex-row">
          <div className="relative min-h-0 flex-[52] sm:flex-[3]">{floorView}</div>
          <div className="relative min-h-0 flex-[48] border-t-2 border-line sm:flex-[2] sm:border-l-2 sm:border-t-0">{diagramView}</div>
        </div>
      ) : (
        <>{view === "watch" ? floorView : diagramView}</>
      )}
    </Stage>
    </div>
  );
}

function describeFloor(vehicle: VehicleId, lampCount: number, draggable: boolean): string {
  const { crossed, slower } = wiringOf(vehicle);
  const lamps = lampCount === 1 ? "one lamp" : `${lampCount} lamps`;
  return `A dim floor seen from above with ${lamps}${draggable ? " that you can move" : ""}, and a two-wheeled vehicle with two light sensors. Its wires are ${crossed ? "crossed" : "straight"}, and more light makes its motors ${slower ? "slower" : "faster"}.`;
}

const TOUCH = "max-sm:w-full max-sm:[&>button]:h-11 max-sm:[&>button]:flex-1";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 max-sm:w-full">
      <span className="text-sm font-semibold text-ink-2">{label}</span>
      {children}
    </div>
  );
}

/** The controls that pick a vehicle: one switch per thing that differs between the choices. */
function Choices({ options, vehicle, labels, onSelect }: { options: VehicleId[]; vehicle: VehicleId; labels?: Partial<Record<VehicleId, string>>; onSelect: (vehicle: VehicleId) => void }) {
  const current = wiringOf(vehicle);
  const has = (id: VehicleId) => options.includes(id);
  const wirings = new Set(options.map((v) => wiringOf(v).crossed)).size;
  const speeds = new Set(options.map((v) => wiringOf(v).slower)).size;
  const grid = !labels && wirings * speeds === new Set(options).size;
  if (!grid) {
    return (
      <Field label="Vehicle">
        <Segmented aria-label="Vehicle" className={TOUCH} value={vehicle} onChange={onSelect} options={options.map((v) => ({ value: v, label: labels?.[v] ?? wiringLabel(v) }))} />
      </Field>
    );
  }
  return (
    <>
      {wirings > 1 && (
        <Field label="Wiring">
          <Segmented
            aria-label="Wiring"
            className={TOUCH}
            value={current.crossed ? "crossed" : "straight"}
            onChange={(value) => onSelect(vehicleOf({ ...current, crossed: value === "crossed" }))}
            options={[
              { value: "straight", label: "Straight", disabled: !has(vehicleOf({ ...current, crossed: false })) },
              { value: "crossed", label: "Crossed", disabled: !has(vehicleOf({ ...current, crossed: true })) },
            ]}
          />
        </Field>
      )}
      {speeds > 1 && (
        <Field label="More light makes the motor">
          <Segmented
            aria-label="More light makes the motor"
            className={TOUCH}
            value={current.slower ? "slower" : "faster"}
            onChange={(value) => onSelect(vehicleOf({ ...current, slower: value === "slower" }))}
            options={[
              { value: "faster", label: "Faster", disabled: !has(vehicleOf({ ...current, slower: false })) },
              { value: "slower", label: "Slower", disabled: !has(vehicleOf({ ...current, slower: true })) },
            ]}
          />
        </Field>
      )}
    </>
  );
}

const GUESSES: { value: Turn; label: string }[] = [
  { value: "toward", label: "Toward the lamp" },
  { value: "away", label: "Away from the lamp" },
];

/** The one-tap prediction before a run, and how it turned out after. */
function Guess({ pick, turn, locked, onPick }: { pick?: Turn; turn?: Turn | null; locked: boolean; onPick: (turn: Turn) => void }) {
  const known = turn === "toward" || turn === "away";
  const right = known && pick === turn;
  return (
    <div className="flex flex-col gap-2.5 rounded-lg bg-violet-soft px-4 py-3.5">
      <p className="text-sm font-bold text-ink">Which way will it turn?</p>
      <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Your prediction">
        {GUESSES.map((guess) => {
          const chosen = pick === guess.value;
          return (
            <button
              key={guess.value}
              type="button"
              role="radio"
              aria-checked={chosen}
              disabled={locked}
              data-enter-passthrough
              onClick={() => onPick(guess.value)}
              className={cn(
                "pressable h-11 flex-1 rounded-md border-2 px-4 text-sm font-bold [--edge-depth:2px] sm:flex-none",
                chosen ? "border-violet bg-violet text-bg [--edge:var(--violet)]" : "border-line-strong bg-surface text-ink [--edge:var(--line-strong)] hover:bg-sunken",
                locked && !chosen && "text-ink-3",
                locked && "cursor-default",
              )}
            >
              {guess.label}
            </button>
          );
        })}
      </div>
      {known ? (
        <p className={cn("rise-enter text-sm font-bold", right ? "text-green" : "text-violet")}>
          It turned {turn === "toward" ? "toward the lamp" : "away from the lamp"}. {pick ? (right ? "You predicted it." : "Not what you predicted.") : ""}
        </p>
      ) : (
        !pick && <p className="text-sm text-ink-2">Tap one, then run it.</p>
      )}
    </div>
  );
}
