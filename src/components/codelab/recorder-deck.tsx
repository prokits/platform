"use client";

/**
 * A finished run to watch: the world replay in a stage, the recorder's lanes under it, and one bar that moves both.
 * `FlightRecorder` and `ClipQuiz` are this with their own questions underneath. The picture and the lanes are the
 * code lab's own (`ReplayViewport`, `RecorderStrip`), fed by a `Player` instead of a lab.
 */
import { Pause, Play, RotateCcw, StepBack, StepForward, TriangleAlert } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useRef, useSyncExternalStore } from "react";
import { Stage, type StageStatus, useConst, useFrame, useReducedMotion, useWorld } from "@/components/stage";
import { IconButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { type Recording, type Scene, isBench, roverView } from "@/lib/python";
import { hasMountedArm } from "@/lib/python/arm-rover";
import { handOf } from "@/lib/sim/bench-arm";
import { type Beside, JointBars, JointSpaceView } from "./bench";
import { useLabFrame } from "./controller";
import { armAspect } from "./mounted-arm";
import { type Mark, Player, STEP } from "./playback";
import { type Lane, RecorderStrip, type StateLook, type TimeFlag } from "./recorder";
import { useSeen } from "./replay-run";
import { Clock, Scrubber } from "./transport";
import { ReplayViewport } from "./viewports";

/**
 * A player for one finished recording. It shows the recording as soon as there is one, and with `autoplay` plays it
 * through once, the first time `frame` is well on screen. With reduced motion the run is shown finished instead,
 * and Play is there for whoever wants to watch.
 */
export function usePlayer(take: Recording | null, frame: RefObject<Element | null>, options: { autoplay?: boolean; at?: number; speed?: number } = {}): Player {
  const { autoplay = false, at = 0, speed = 1 } = options;
  const player = useConst(() => new Player(speed));
  const reduced = useReducedMotion();
  const seen = useSeen(frame, { threshold: 0.4 });
  const started = useRef<Recording | null>(null);
  useEffect(() => {
    player.load(take, at);
  }, [player, take, at]);

  useEffect(() => {
    if (!autoplay || !take || !seen || started.current === take) return;
    started.current = take;
    if (reduced) player.finish();
    else player.play();
  }, [autoplay, take, seen, reduced, player]);

  return player;
}

/** Moves the player's clock, one animation frame at a time, while it is playing and its stage is on screen. */
function Ticker({ player }: { player: Player }) {
  const playing = useSyncExternalStore(
    player.subscribe,
    () => player.playing,
    () => false,
  );
  useFrame((dt) => player.advance(dt), playing);
  return null;
}

/** Width over height of the picture: the scene's own shape, kept within what fits a column of text. */
function aspectOf(scene: Scene): number {
  if (scene.kind === "motor" || scene.kind === "python") return 2.4;
  const view = scene.kind === "rover" ? roverView(scene) : scene.view;
  return Math.min(2.6, Math.max(1.25, (view.x[1] - view.x[0]) / (view.y[1] - view.y[0])));
}

/** Play, step and scrub. `full` has the step buttons; `replay` is play and a timeline. */
function ReplayBar({ player, mode, flags, first, speeds }: { player: Player; mode: "full" | "replay"; flags?: readonly TimeFlag[]; first: boolean; speeds?: readonly number[] }) {
  useLabFrame(player);
  const usable = player.usable;
  const stepLabel = `${STEP.toFixed(2)} s`;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-1 bg-surface px-3 py-1.5", !first && "border-t border-line")} data-replay-bar>
      <div className="-ml-1.5 flex items-center">
        {mode === "full" && (
          <IconButton label={`Step back ${stepLabel}`} size="sm" disabled={!usable || player.t <= 0} onClick={() => player.step(-1)}>
            <StepBack strokeWidth={2.25} />
          </IconButton>
        )}
        <IconButton label={player.playing ? "Pause" : player.atEnd ? "Replay" : "Play"} size="sm" disabled={!usable} onClick={() => player.togglePlay()} data-replay-play>
          {player.playing ? <Pause strokeWidth={2.25} /> : player.atEnd ? <RotateCcw strokeWidth={2.25} /> : <Play strokeWidth={2.25} />}
        </IconButton>
        {mode === "full" && (
          <IconButton label={`Step forward ${stepLabel}`} size="sm" disabled={!usable || player.atEnd} onClick={() => player.step(1)}>
            <StepForward strokeWidth={2.25} />
          </IconButton>
        )}
      </div>
      {/* A row of its own on a phone, where the buttons leave it too little room. */}
      <div className="order-first basis-full px-0.5 sm:order-none sm:min-w-0 sm:flex-1 sm:basis-0 sm:px-2">
        <Scrubber lab={player} flags={flags} />
      </div>
      <span className="ml-auto sm:ml-0">
        <Clock lab={player} />
      </span>
      {speeds && speeds.length > 1 && (
        <Segmented size="sm" aria-label="Playback speed" className="ml-2" value={String(player.speed)} onChange={(value) => player.setSpeed(Number(value))} options={speeds.map((speed) => ({ value: String(speed), label: `${speed}×` }))} />
      )}
    </div>
  );
}

export type WorldRing = { t: number; x?: number; y?: number; r?: number };

/**
 * What a widget points at inside the world: a red ring round the place something went wrong, and numbered pins for
 * an author's notes. Drawn inside the replay's `<World>`.
 */
export function WorldNotes({ player, pins, ring }: { player: Player; pins?: readonly (Mark & { n: number })[]; ring?: WorldRing | null }) {
  const w = useWorld();
  const recording = useSyncExternalStore(
    player.subscribe,
    () => player.recording,
    () => null,
  );
  // A ring with no place of its own goes round the rover, or the arm's hand, where it was at that moment.
  const arm = ring ? recording?.bench(ring.t) : null;
  const place = !ring ? null : ring.x !== undefined && ring.y !== undefined ? { x: ring.x, y: ring.y } : arm ? handOf(arm.q) : (recording?.rover(ring.t)?.pose ?? null);
  // The arm's bench is a metre across where a rover's room is several.
  const radius = Math.max(20, w.s(ring?.r ?? (arm ? 0.045 : 0.17)));
  return (
    <g aria-hidden>
      {place && (
        <g className="fade-enter" data-world-ring>
          {/* A mat-coloured edge keeps the ring readable over tape, walls and the rover itself. */}
          <circle cx={w.x(place.x)} cy={w.y(place.y)} r={radius} fill="none" stroke="var(--mat)" strokeWidth={7} opacity={0.85} />
          <circle cx={w.x(place.x)} cy={w.y(place.y)} r={radius} fill="none" stroke="var(--red)" strokeWidth={3.5} />
        </g>
      )}
      {(pins ?? []).map((pin) =>
        pin.x === undefined || pin.y === undefined ? null : (
          <g key={pin.n} data-world-pin={pin.n}>
            <circle cx={w.x(pin.x)} cy={w.y(pin.y)} r={10} fill="var(--ink)" stroke="var(--mat)" strokeWidth={2.5} />
            <text x={w.x(pin.x)} y={w.y(pin.y)} textAnchor="middle" dominantBaseline="central" fill="var(--bg)" className="tabular pointer-events-none text-[0.6875rem] font-bold">
              {pin.n}
            </text>
          </g>
        ),
      )}
    </g>
  );
}

export type RecorderDeckProps = {
  /** The element `usePlayer` watches to start playing: the deck puts it round itself. */
  frame: RefObject<HTMLDivElement | null>;
  player: Player;
  scene: Scene;
  /** `full`: lanes, and buttons to step by 0.05 s. `replay`: the picture and a timeline only. */
  mode: "full" | "replay";
  lanes: Lane[];
  /** The arm on its bench: its joint-space square beside the picture, or a bar for each joint under it. */
  beside?: Beside;
  /** The states in a machine's order, and their colours: the state lane is coloured by them. In order of first appearance without. */
  states?: StateLook;
  /** How far an estimate was allowed to be from the truth, m: the dashed line across the `est` lane. */
  within?: number;
  /** The name in the strip above the picture. The scene's own unless given. */
  title?: string;
  status?: StageStatus | null;
  /** Moments and stretches to point at on the lanes and the timeline. */
  flags?: readonly TimeFlag[];
  /** Speeds to choose from, for runs too long to watch as they happened. */
  speeds?: readonly number[];
  /** Drawn inside the world, over everything: see `WorldNotes`. */
  over?: ReactNode;
  /** Rows under the timeline, inside the same frame: an author's notes, a question about a moment. */
  children?: ReactNode;
  caption?: ReactNode;
};

export function RecorderDeck({ frame, player, scene, mode, lanes, beside, states, within, title, status, flags, speeds, over, children, caption }: RecorderDeckProps) {
  const square = beside === "joint-space" && isBench(scene);
  const bars = beside === "speed" || beside === "effort" ? beside : null;
  // The square stands at the picture's side, and under it on a phone, where it needs the more height of the two.
  // So does a rover's arm, seen from the side, stand beside the building it is in.
  const mounted = scene.kind === "rover" && hasMountedArm(scene) ? armAspect(aspectOf(scene)) : null;
  const aspect = square ? Math.min(2.3, aspectOf(scene) * 1.45) : (mounted?.wide ?? aspectOf(scene));
  const strip = mode === "full" && lanes.length > 0;
  return (
    <div ref={frame} data-recorder-deck={mode} data-scene-kind={scene.kind}>
      <Stage
        title={title ?? scene.title}
        status={status}
        aspect={aspect}
        aspectMobile={square ? 0.68 : mounted ? mounted.phone : Math.max(1.25, Math.min(aspect, 1.7))}
        backdrop={scene.kind === "motor" ? "plain" : "scene"}
        caption={caption}
        readouts={
          <>
            {bars && <JointBars lab={player} what={bars} />}
            {strip && <RecorderStrip lab={player} lanes={lanes} scene={scene} flags={flags} states={states} within={within} first={!bars} />}
            <ReplayBar player={player} mode={mode} flags={flags} first={!strip && !bars} speeds={speeds} />
            {children}
          </>
        }
      >
        <Ticker player={player} />
        {/* The beam is drawn for a run that read the sensor: the recording says whether it did. */}
        {square ? (
          <div className="absolute inset-0 flex max-sm:flex-col">
            <div className="relative min-h-0 min-w-0 grow-[41] basis-0 sm:grow-[62]">
              <ReplayViewport play={player} scene={scene} reads="" over={over} />
            </div>
            <div className="relative min-h-0 min-w-0 grow-[59] basis-0 border-line max-sm:border-t-2 sm:grow-[38] sm:border-l-2" data-lab-beside="joint-space">
              <JointSpaceView lab={player} scene={scene} />
            </div>
          </div>
        ) : (
          <ReplayViewport play={player} scene={scene} reads="" over={over} />
        )}
      </Stage>
    </div>
  );
}

/** A row under the timeline, in the deck's own frame. */
export function DeckRow({ children, className, ...rest }: { children: ReactNode; className?: string } & Record<`data-${string}`, string | number | undefined>) {
  return (
    <div className={cn("border-t border-line bg-surface px-3.5 py-3", className)} {...rest}>
      {children}
    </div>
  );
}

/** In place of a widget that was set up wrong: says what is wrong, for whoever is writing the lesson. */
export function SetupProblem({ what, children }: { what: string; children: ReactNode }) {
  return (
    <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-4" data-replay-problem>
      <div className="flex items-center gap-2 text-sm font-bold text-red">
        <TriangleAlert className="size-4" strokeWidth={2.5} />
        {what}
      </div>
      <div className="mt-1 text-sm leading-snug text-ink-2">{children}</div>
    </div>
  );
}
