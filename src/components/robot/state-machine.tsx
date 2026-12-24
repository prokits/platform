"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { useLabFrame } from "@/components/codelab/controller";
import { useStable } from "@/components/codelab/hooks";
import { stateLogAt } from "@/components/codelab/machine";
import type { Playback } from "@/components/codelab/playback";
import { textTones } from "@/components/codelab/recorder";
import { useSharedLab } from "@/components/codelab/registry";
import { Disc, Readout, Readouts, Stage, useConst } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import type { Rover } from "@/lib/sim";
import { GatePass } from "./motor-bench/gate-pass";
import { usePredictionLock } from "./prediction";
import { RoverRoom, roomView } from "./rover-room";
import { roverScene } from "./scene";
import { DIAGRAM_WIDTH, StateDiagram, StateLane } from "./state-machine/diagram";
import { type Arrow, BUILT_IN, type BuiltIn, type BuiltInName, StateLog, type StateTone, stateTones } from "./state-machine/model";
import { useOnScreen } from "./use-on-screen";
import { useRoverSim } from "./use-rover-sim";

export type StateMachineGate = { type: "visited"; states: string[] } | { type: "took"; from: string; to: string };

export type StateMachineViewProps = {
  /** The states, in the order the diagram stacks them. Defaults to the built-in machine's. */
  states?: string[];
  /** The rules, each an arrow from one state to another with a few words on it. Defaults to the built-in machine's. */
  arrows?: Arrow[];
  /** A colour for a state: green, red, orange, violet, cyan, accent or yellow. States without one are given the next unused. */
  colours?: Record<string, StateTone>;
  /**
   * What lights the diagram. `{ behaviour }` runs a built-in machine on its track beside it. `{ lab }` follows a code
   * lab on the same page, by its `id`: the diagram and the lane show that lab's last run, from what its program sent
   * to `plot("state", ...)`, at the moment the lab's own playback stands at. Without a source the diagram is a still picture.
   */
  source?: { behaviour: BuiltInName } | { lab: string };
  /** A still picture: the state to light. */
  current?: string;
  /** Seconds a run lasts. Defaults to 40. */
  maxTime?: number;
  gate?: StateMachineGate;
  title?: string;
  caption?: ReactNode;
};

/** An arrow's flash lasts this long, s, at 1× speed. */
const FLASH = 0.5;
const SPEEDS = [1, 2, 4] as const;

type Run = { program: ReturnType<BuiltIn["create"]>; log: StateLog; told: boolean };

/**
 * A robot's states as boxes and its rules as arrows. With `source` a built-in machine runs on its track beside
 * the diagram: the box of the state in charge is filled, each arrow flashes as it is taken, and a lane under
 * both shows which state was in charge when.
 */
export function StateMachineView(props: StateMachineViewProps) {
  const behaviour = props.source && "behaviour" in props.source ? props.source.behaviour : null;
  const built = useMemo(() => (behaviour ? BUILT_IN[behaviour]() : null), [behaviour]);
  if (built) return <Running {...props} built={built} />;
  if (props.source && "lab" in props.source) return <FromLab {...props} lab={props.source.lab} />;
  const states = props.states ?? [];
  return (
    <Stage title={props.title ?? "State machine"} aspect="auto" backdrop="plain" caption={props.caption}>
      <div className="flex w-full justify-center overflow-x-auto px-4 py-6">
        <StateDiagram states={states} arrows={props.arrows ?? []} tones={stateTones(states, props.colours)} current={props.current ?? null} />
      </div>
    </Stage>
  );
}

/** The diagram of a code lab on the same page: nothing lit until that lab has a run to show. */
function FromLab({ lab: id, states: givenStates, arrows: givenArrows, colours, title, caption }: StateMachineViewProps & { lab: string }) {
  const shared = useSharedLab(id);
  const states = useStable(givenStates ?? []);
  const arrows = useStable(givenArrows ?? []);
  const look = useStable({ states, colours });
  if (shared?.player) return <Following player={shared.player} states={states} arrows={arrows} look={look} title={title} caption={caption} />;
  return (
    <Stage title={title ?? "State machine"} aspect="auto" backdrop="plain" caption={caption}>
      <div className="flex w-full justify-center overflow-x-auto px-4 py-6" data-machine-lab={id}>
        <StateDiagram states={states} arrows={arrows} tones={stateTones(states, colours)} />
      </div>
    </Stage>
  );
}

/** The diagram and the lane, lit from a lab's playback: they move as its run plays and as the learner scrubs it. */
function Following({ player, states, arrows, look, title, caption }: { player: Playback & { readonly speed?: number }; states: readonly string[]; arrows: readonly Arrow[]; look: { states: readonly string[]; colours?: Record<string, StateTone> }; title?: string; caption?: ReactNode }) {
  useLabFrame(player);
  const recording = player.recording?.layout ? player.recording : null;
  const { tones } = textTones(recording?.texts.get("state"), look);
  const time = player.t;
  const log = stateLogAt(recording, arrows, time);
  const last = log?.last ?? null;
  const age = last ? (time - last.t) / (FLASH * (player.speed ?? 1)) : Infinity;
  const flash = last && last.arrow >= 0 && age < 1 ? { arrow: last.arrow, k: Math.max(0, age) } : null;
  const tone = log ? (tones[log.current] ?? "accent") : undefined;
  return (
    <Stage
      title={title ?? "State machine"}
      aspect="auto"
      backdrop="plain"
      caption={caption}
      readouts={
        <Readouts>
          <Readout className="max-sm:min-w-[45%]" label="State in charge" value={log?.current ?? "none yet"} tone={tone === "accent" ? "accent" : tone} />
          <Readout className="max-sm:min-w-[45%]" label="For" value={(log?.since ?? 0).toFixed(1)} unit="s" />
          <Readout className="max-sm:min-w-[45%]" label="Changes of state" value={String(log?.changes.length ?? 0)} />
          <Readout className="max-sm:min-w-[45%]" label="Time" value={time.toFixed(1)} unit="s" />
        </Readouts>
      }
    >
      <div className="flex w-full flex-col" data-machine={log?.current ?? ""} data-machine-time={time.toFixed(2)} data-machine-changes={log?.changes.length ?? 0}>
        <div className="flex w-full justify-center overflow-x-auto px-4 py-6">
          <StateDiagram states={states} arrows={arrows} tones={tones} current={log?.current ?? null} visited={log?.visited} taken={log?.taken} flash={flash} />
        </div>
        <div className="border-t-2 border-line bg-surface px-3.5 pb-2 pt-3">
          <div className="mb-1.5 text-xs font-bold text-ink-2">{log ? "Which state was in charge" : "Run the lab to see which state is in charge"}</div>
          <StateLane bands={log?.bands ?? []} tones={tones} time={time} span={Math.max(recording?.duration ?? 0, 1)} />
        </div>
      </div>
    </Stage>
  );
}

function Running({ built, states: givenStates, arrows: givenArrows, colours, maxTime = 40, gate, title, caption }: StateMachineViewProps & { built: BuiltIn }) {
  const scene = useMemo(() => roverScene(built.scene), [built.scene]);
  // The goals are for the lab's checks; here they would only be two more marks beside the box.
  const world = useMemo(() => ({ ...scene.world, goals: [] }), [scene]);
  const view = roomView(world);
  const states = givenStates ?? [...built.states];
  const arrows = givenArrows ?? [...built.arrows];
  const tones = stateTones(states, { ...built.tones, ...colours });

  const lock = usePredictionLock();
  const [frame, onScreen] = useOnScreen();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);

  // One program and one record for each rover: a reset makes a new rover, and with it a new run.
  const runs = useConst(() => new WeakMap<Rover, Run>());
  const runOf = (rover: Rover): Run => {
    let run = runs.get(rover);
    if (!run) {
      run = { program: built.create(), log: new StateLog(arrows, built.initial), told: false };
      runs.set(rover, run);
    }
    return run;
  };
  const met = (log: StateLog): boolean => (gate?.type === "took" ? log.took(gate.from, gate.to) : gate?.type === "visited" ? gate.states.every((s) => log.visited.has(s)) : log.taken.every((n) => n > 0));

  const sim = useRoverSim({
    world,
    params: scene.rover,
    noise: scene.noise,
    seed: 1,
    running: playing && onScreen,
    speed,
    controller: (robot, t) => {
      // A frame can carry a few steps past the end of the run: they are not part of it.
      if (t >= maxTime - 1e-9) {
        robot.stop();
        return;
      }
      const run = runOf(robot);
      run.log.feed(t, run.program.step(robot, t));
    },
    onStep: (robot) => {
      const run = runOf(robot);
      run.log.tick(Math.min(robot.time, maxTime));
      const over = robot.time >= maxTime - 1e-9;
      if (!run.told && (met(run.log) || over)) {
        run.told = true;
        lock.report(run.log.changes.length);
        lock.finish();
      }
      if (over) setPlaying(false);
    },
  });

  const { log } = runOf(sim.rover);
  const time = Math.min(sim.rover.time, maxTime);
  const over = time >= maxTime - 1e-9;
  const started = time > 0;
  const last = log.last;
  const age = last ? (time - last.t) / (FLASH * speed) : Infinity;
  const flash = last && last.arrow >= 0 && age < 1 ? { arrow: last.arrow, k: Math.max(0, age) } : null;
  const tone = tones[log.current] ?? "accent";

  const reset = () => {
    sim.reset();
    setPlaying(false);
  };
  const toggle = () => {
    if (over) {
      sim.reset();
      setPlaying(true);
      return;
    }
    lock.begin();
    setPlaying(!playing);
  };

  const passed = gate ? met(log) : false;
  const hint = gate?.type === "took" ? `Run it until the rover goes from "${gate.from}" to "${gate.to}".` : gate?.type === "visited" ? "Run it until every state has had a turn." : "";
  const rule = last && last.arrow >= 0 ? arrows[last.arrow].label : null;

  return (
    <div ref={frame}>
      <Stage
        title={title ?? scene.title}
        aspect="auto"
        caption={caption}
        onReset={started ? reset : undefined}
        readouts={
          <>
            {gate && <GatePass hint={hint} done={passed} />}
            <Readouts>
              <Readout className="max-sm:min-w-[45%]" label="State in charge" value={log.current} tone={tone === "accent" ? "accent" : tone} />
              <Readout className="max-sm:min-w-[45%]" label="For" value={log.since.toFixed(1)} unit="s" />
              <Readout className="max-sm:min-w-[45%]" label="Changes of state" value={String(log.changes.length)} />
              <Readout className="max-sm:min-w-[45%]" label="Time" value={time.toFixed(1)} unit="s" />
            </Readouts>
          </>
        }
        controls={
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 sm:col-span-full">
              <Button variant="primary" onClick={toggle} disabled={lock.locked} data-machine-run>
                {over ? <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> : playing ? <Pause aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4" strokeWidth={2.5} />}
                {lock.locked ? lock.reason : over ? "Run again" : playing ? "Pause" : started ? "Carry on" : "Run"}
              </Button>
              <Segmented aria-label="Speed" value={String(speed)} onChange={(v) => setSpeed(Number(v))} options={SPEEDS.map((s) => ({ value: String(s), label: `${s}×` }))} />
            </div>
            <p className="rounded-xl border-2 border-line px-3.5 py-2.5 text-sm font-medium leading-relaxed text-ink-2 sm:col-span-full" aria-live="polite" data-machine-work>
              {last ? (
                <>
                  At <b className="tabular font-bold text-ink">{last.t.toFixed(1)} s</b>
                  {rule ? (
                    <>
                      {" "}
                      the rule &ldquo;{rule}&rdquo; came true, and
                    </>
                  ) : null}{" "}
                  <b className="font-bold text-ink">{last.from}</b> handed over to <b className="font-bold text-ink">{last.to}</b>.
                </>
              ) : (
                <>
                  <b className="font-bold text-ink">{log.current}</b> is in charge from the start. Nothing has changed yet.
                </>
              )}
            </p>
          </>
        }
      >
        <div className="flex w-full flex-col" data-machine={log.current} data-machine-time={time.toFixed(2)} data-machine-changes={log.changes.length}>
          <div className="flex w-full flex-col md:flex-row">
            <div className="relative min-w-0 flex-1" style={{ aspectRatio: `${view.x[1] - view.x[0]} / ${view.y[1] - view.y[0]}` }}>
              <RoverRoom
                sim={sim}
                markReached={false}
                label={`${scene.title}, seen from above: a loop of tape with a box across it, and a rover that follows the tape. The rover is in the state "${log.current}".`}
                overlay={<Disc at={sim.rover.pose} radius={sim.rover.params.bodyRadius + 0.022} tone={tone} width={3.5} />}
              />
            </div>
            <div className="flex items-center justify-center overflow-x-auto border-t-2 border-line bg-surface px-3 py-5 md:border-l-2 md:border-t-0" style={{ minWidth: Math.min(DIAGRAM_WIDTH + 24, 320) }}>
              <StateDiagram states={states} arrows={arrows} tones={tones} current={log.current} visited={log.visited} taken={log.taken} flash={flash} />
            </div>
          </div>
          <div className="border-t-2 border-line bg-surface px-3.5 pb-2 pt-3">
            <div className="mb-1.5 text-xs font-bold text-ink-2">Which state was in charge</div>
            <StateLane bands={log.bands} tones={tones} time={time} span={maxTime} />
          </div>
        </div>
      </Stage>
    </div>
  );
}
