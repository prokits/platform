"use client";

import { CopyPlus, MoveRight, Scale } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, useFrame, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { DEFAULT_ROVER } from "@/lib/sim";
import type { SceneInput } from "@/lib/python/types";
import { GatePass } from "./motor-bench/gate-pass";
import { ON_ROVER, ParticleRun, type ParticleSetup, type Press } from "./particle-view/model";
import { Room, ScanDial, type Showing } from "./particle-view/picture";
import { usePredictionLock } from "./prediction";
import { roverScene, sceneKey } from "./scene";
import { useOnScreen } from "./use-on-screen";

export type ParticleViewGate = { type: "rounds"; count: number } | { type: "ran" };

export type ParticleViewProps = {
  /** The room, by name or as an object. It needs a scanner. Defaults to "particle-room". */
  scene?: SceneInput;
  /** How many guesses. Defaults to 300; at most 1000. */
  count?: number;
  /** How far, m, a reading may be from what a guess expects and still score well. Defaults to 0.2. */
  spread?: number;
  /** Which of the scanner's readings a guess is scored against. Defaults to every fourth. */
  beams?: number[];
  /** Guesses replaced by fresh random ones at every resample. Defaults to 0. */
  fresh?: number;
  /** Where the hidden rover starts: metres, and radians as in a scene's `start`. Defaults to the scene's start. */
  rover?: { x: number; y: number; theta: number };
  /** Seconds the hidden rover wanders between rounds. Defaults to 0.25. */
  step?: number;
  /** The rover is shown once nine guesses in ten are within this far, m, of the cloud's middle. Defaults to 0.1. */
  reveal?: number;
  /** Which scatter of guesses to start from. The default is one that gathers on the rover in five rounds. */
  seed?: number;
  gate?: ParticleViewGate;
  title?: string;
  caption?: ReactNode;
};

/** Seconds each press takes to play by hand. Auto plays them `AUTO.speed` times as fast, `AUTO.pause` s apart. */
const PLAY: Record<Press, number> = { move: 0.6, weigh: 0.5, resample: 0.75 };
const AUTO = { speed: 2, pause: 0.15 };
/** Readouts sit two to a row on a phone. */
const PAIR = "max-sm:min-w-[45%]";

const cm = (value: number): string => `${Math.round(value * 100)} cm`;
/** A spread is never shown as nothing: copies of one guess still lie a few millimetres apart. */
const span = (value: number): string => cm(Math.max(value, 0.01));
const degrees = (rad: number): number => Math.round((Math.abs(rad) * 180) / Math.PI);
/** A share of all the weight: one decimal below 1%, so 300 equal guesses read 0.3%. */
const share = (value: number): string => `${value < 0.0095 ? (value * 100).toFixed(1) : Math.round(value * 100)}%`;

/**
 * A particle filter the learner works by hand: Move every guess as the wheels say, Weigh each against the scan,
 * Resample so the heavy ones are copied. The rover is hidden until the cloud has gathered.
 */
export function ParticleView({
  scene = "particle-room",
  count = 300,
  spread = 0.2,
  beams,
  fresh = 0,
  rover: startAt,
  step = 0.25,
  reveal = 0.1,
  seed = 102,
  gate,
  title,
  caption,
}: ParticleViewProps) {
  const reduced = useReducedMotion();
  const lock = usePredictionLock();
  const [frame, onScreen] = useOnScreen();
  const key = sceneKey(scene);
  // The lesson file passes the scene as a literal: resolve it once per distinct value.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const resolved = useMemo(() => roverScene(scene), [key]);
  const scanner = resolved.scanner && resolved.scanner > 0 ? resolved.scanner : 36;

  const setup = (): ParticleSetup => ({
    world: resolved.world,
    params: resolved.rover,
    noise: resolved.noise,
    scanner,
    beams: (beams ?? Array.from({ length: Math.ceil(scanner / 4) }, (_, i) => i * 4)).filter((i) => Number.isInteger(i) && i >= 0 && i < scanner),
    count: Math.max(10, Math.min(1000, Math.round(count))),
    spread: Math.max(0.005, spread),
    fresh: Math.max(0, Math.round(fresh)),
    start: startAt ?? resolved.world.start,
    step: Math.max(0.05, Math.min(2, step)),
    seed,
    gathered: reveal,
  });

  const [run, setRun] = useState(() => new ParticleRun(setup()));
  const [showing, setShowing] = useState<Showing & { rest: number }>({ did: "nothing", k: 1, rest: 0 });
  const [auto, setAuto] = useState(false);

  const busy = showing.k < 1;
  const press = () => {
    lock.begin();
    const did = run.press();
    setShowing({ did, k: reduced ? 1 : 0, rest: 0 });
    if (reduced) settle(did);
  };
  /** A press has finished playing. */
  const settle = (did: Press) => {
    if (did !== "resample") return;
    if (run.round === 1) {
      lock.report(run.reach());
      lock.finish();
    }
    // Auto stops the first time the cloud gathers, and the first time it is on the rover, so neither is missed.
    if (run.gatheredAt === run.round || run.landedAt === run.round) setAuto(false);
  };

  useFrame((dt) => {
    if (showing.k < 1 && showing.did !== "nothing") {
      const k = Math.min(1, showing.k + (dt * (auto ? AUTO.speed : 1)) / PLAY[showing.did]);
      setShowing({ ...showing, k });
      if (k >= 1) settle(showing.did);
      return;
    }
    if (!auto) return;
    if (showing.rest + dt < AUTO.pause) setShowing({ ...showing, rest: showing.rest + dt });
    else press();
  }, (busy || (auto && !lock.locked)) && onScreen);

  const reset = () => {
    setRun(new ParticleRun(setup()));
    setShowing({ did: "nothing", k: 1, rest: 0 });
    setAuto(false);
  };

  const n = run.count;
  const reach = run.reach();
  const tight = reach < reveal;
  const gathering = showing.did === "resample" && busy && run.gatheredAt === run.round;
  const found = run.gatheredAt > 0 && !gathering;
  const miss = run.miss();
  const onRover = miss < ON_ROVER;
  const heaviest = run.next === "resample" ? run.heaviest : 1 / n;
  const scored = run.setup.beams.length;
  const maxRange = run.setup.params?.rangeMax ?? DEFAULT_ROVER.rangeMax;

  const passed = gate?.type === "rounds" ? run.round >= gate.count && !busy : gate?.type === "ran" ? found : false;
  const hint = gate?.type === "rounds" ? `Do ${gate.count === 1 ? "one full round" : `${gate.count} full rounds`}: Move, Weigh, Resample.` : "Keep going until the guesses gather in one place.";

  const status: StageStatus | null = !found
    ? null
    : !tight
      ? { tone: "ink", text: "Spread out again" }
      : onRover
        ? { tone: "green", text: "Gathered on the rover" }
        : { tone: "red", text: "Gathered in the wrong place" };

  const last = showing.did;
  const working: ReactNode =
    last === "nothing" ? (
      <>
        {n} guesses of where the rover is and which way it faces, spread over the open floor. The rover itself is hidden: it could be at any of them.
      </>
    ) : last === "move" ? (
      <>
        The rover drove on{found ? "" : ", unseen"}. Its wheels say <b className="tabular font-bold text-ink">{cm(Math.abs(run.wheels.forward))}</b> {run.wheels.forward < -0.0005 ? "back" : "forward"}
        {degrees(run.wheels.turn) === 0 ? (
          " and no turn"
        ) : (
          <>
            {" "}
            and <b className="tabular font-bold text-ink">{degrees(run.wheels.turn)}°</b> to the {run.wheels.turn < 0 ? "right" : "left"}
          </>
        )}
        . Every guess moved the same way, each with its own small wobble.
      </>
    ) : last === "weigh" ? (
      <>
        The rover scanned. Each guess is scored on how well {scored} of the readings match what it would see from there, and its disc shows its weight. The heaviest holds{" "}
        <b className="tabular font-bold text-ink">{share(run.heaviest)}</b> of all the weight.
      </>
    ) : (
      <>
        {n} new guesses, picked by weight: copies of <b className="tabular font-bold text-ink">{run.kept()}</b> of the old ones{run.setup.fresh > 0 ? `, and ${Math.min(n, run.setup.fresh)} fresh ones` : ""}. The rest are gone.
        {found && (
          <>
            {" "}
            Nine guesses in ten are within {span(reach)} of the cloud&apos;s middle, which is <b className="tabular font-bold text-ink">{cm(miss)}</b> from the rover.
          </>
        )}
      </>
    );

  const describe = `${resolved.title} seen from above, with ${n} small arrows, each a guess of where the rover is. ${
    found ? `The rover is shown: the middle of the guesses is ${cm(miss)} from it.` : "The rover is hidden."
  } Nine guesses in ten lie within ${span(reach)} of their middle.`;

  const button = (what: Press, label: string, icon: ReactNode) => (
    <Button
      variant={run.next === what ? "primary" : "secondary"}
      onClick={press}
      disabled={lock.locked || busy || auto || run.next !== what}
      className={cn("max-sm:gap-1.5 max-sm:px-1.5 max-sm:text-sm", lock.locked && what === "move" && "max-sm:col-span-3")}
      data-particle-press={what}
    >
      {icon}
      {lock.locked && what === "move" ? lock.reason : label}
    </Button>
  );

  return (
    <div ref={frame}>
      <Stage
        title={title ?? resolved.title}
        status={status}
        aspect="auto"
        caption={caption}
        onReset={run.round > 0 || run.next !== "move" ? reset : undefined}
        readouts={
          <>
            {gate && <GatePass hint={hint} done={passed} />}
            <Readouts>
              <Readout className={PAIR} label="Rounds done" value={String(run.round)} />
              <Readout className={PAIR} label="Spread of guesses" value={span(reach)} tone="violet" />
              <Readout className={PAIR} label="Heaviest guess" value={share(heaviest)} tone="violet" />
              <Readout className={PAIR} label="Middle to rover" value={found ? cm(miss) : "rover hidden"} tone="accent" />
            </Readouts>
          </>
        }
        controls={
          <>
            {/* Three across on a phone too, so the round reads left to right. */}
            <div className="grid grid-cols-3 items-center gap-x-2 gap-y-3 sm:col-span-full sm:flex sm:flex-wrap sm:gap-x-3">
              {button("move", "Move", <MoveRight aria-hidden className="size-4 max-sm:hidden" strokeWidth={2.5} />)}
              {button("weigh", "Weigh", <Scale aria-hidden className="size-4 max-sm:hidden" strokeWidth={2.5} />)}
              {button("resample", "Resample", <CopyPlus aria-hidden className="size-4 max-sm:hidden" strokeWidth={2.5} />)}
              <Switch checked={auto} onChange={setAuto} label="Auto" disabled={lock.locked} className="max-sm:col-span-3 sm:ml-1" />
            </div>
            <p className="rounded-xl border-2 border-line px-3.5 py-2.5 text-sm font-medium leading-relaxed text-ink-2 sm:col-span-full" aria-live={auto ? "off" : "polite"} data-particle-work>
              {working}
            </p>
          </>
        }
      >
        <div className="flex w-full flex-col sm:flex-row" data-particle={run.next} data-particle-busy={busy ? "" : undefined} data-particle-round={run.round}>
          <div className="relative aspect-[1.19] min-w-0 flex-1">
            <Room world={run.cw.world} run={run} showing={showing} found={found} label={describe} />
          </div>
          <div className="flex items-center gap-3.5 border-t-2 border-line bg-surface px-3.5 py-3 sm:w-48 sm:flex-col sm:justify-center sm:gap-2.5 sm:border-l-2 sm:border-t-0 sm:px-4" data-particle-scan>
            <div className="size-24 shrink-0 sm:size-36">
              <ScanDial scan={run.scan} scored={run.setup.beams} maxRange={maxRange} grow={showing.did === "weigh" && busy ? showing.k : 1} />
            </div>
            <div className="min-w-0 sm:text-center">
              <div className="text-sm font-bold text-ink-2">What the scanner sees</div>
              <p className="mt-0.5 text-xs font-medium leading-snug text-ink-3 sm:min-h-[3.2rem]">
                {run.scan ? `${run.setup.scanner} distances all round the rover. The ${scored} bold ones weigh the guesses.` : "Nothing yet. The rover scans when you press Weigh."}
              </p>
            </div>
          </div>
        </div>
      </Stage>
    </div>
  );
}
