"use client";

import { Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { type Gate, useGate } from "@/components/lesson";
import type { StateTone } from "@/components/robot/state-machine/model";
import type { StageStatus } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type ClipSpec, DEFAULT_MAX_TIME, type Recording, type ReplaySpec, type Scene, SceneError, clipToolbox, clipWorld, isBench, readReplayLink, replayName, replayWorld, unpackReplay } from "@/lib/python";
import type { Beside } from "./bench";
import { useDelayed, useStable } from "./hooks";
import { CodeText } from "./inline";
import { type Mark, type PickMoment, type Player, judgePick, numberMarks } from "./playback";
import { type Lane, type StateLook, type TimeFlag, lanesFor, usualLanes } from "./recorder";
import { tidyCode } from "./program";
import { DeckRow, RecorderDeck, SetupProblem, WorldNotes, usePlayer } from "./recorder-deck";
import { useLabRun, useSharedLab } from "./registry";
import { type RunJob, useComputedRun, useSeen } from "./replay-run";
import { stateColours } from "./verdict";

export type FlightRecorderProps = {
  /**
   * The run to show: the last finished run of a code lab (or an `<OrderAndRun>`) on the same page, by its id, or
   * a replay link (the whole address, or just what follows `#run=`), which is simulated again out of sight; or a clip
   * written out as a `<ClipQuiz>`'s `replay` is: a scene, a program and how many seconds of it to keep.
   */
  source: { lab: string } | { replay: string } | { clip: ClipSpec };
  /**
   * `full` (default): the world replay, the lanes, one timeline for both, and buttons to step by 0.05 s.
   * `replay`: the world and a timeline only, played once by itself when it comes on screen.
   */
  mode?: "full" | "replay";
  /**
   * The lanes under the picture, top to bottom. A rover run shows `["wheels"]` unless told otherwise, with the
   * state lane above it when the program plotted its state, and a run of the arm on its bench `["joints", "grip"]`.
   */
  lanes?: Lane[];
  /** A run of the arm on its bench: what a code lab's `beside` puts in step with the picture. "joint-space" shows the run in both views. */
  beside?: Beside;
  /**
   * The states in the order of the lab's `machine`, so that the state lane gives each the colour it has in the lab.
   * A recorder of a lab on the page (`source: { lab }`) takes them from that lab, and a replay link carries its lab's:
   * say them for a link that was made before links did, or for a run with no machine.
   */
  states?: string[];
  /** Colours for states that should have a particular one, as in the lab's `machine`: `{ "back up": "red" }`. */
  colours?: Record<string, StateTone>;
  /** Notes on the run: a time and a few words, and a place in the world (`x`, `y`, metres) when there is one to point at. */
  marks?: Mark[];
  /** Ask the learner to find a moment. Holds the step until the time they pick falls inside `window`. */
  pickMoment?: PickMoment;
  /** The name in the strip above the picture. The scene's own unless given. */
  title?: string;
  /** One line under the widget. */
  caption?: string;
  /** With `pickMoment`: the line on the lesson bar while the step is held. */
  hint?: string;
};

/** How long a named lab may take to turn up before the widget says it is not there. */
const LAB_WAIT_MS = 1500;

/**
 * A timeline of what the robot sensed and was told, in step with a replay of the world.
 *
 *   <FlightRecorder source={{ lab: "escape-open-floor" }} lanes={["wheels", "range"]}
 *     pickMoment={{ prompt: "Find the moment the rover first sees the box.", window: [2.1, 2.6], feedback: { inside: "...", outside: "..." } }} />
 */
export function FlightRecorder(props: FlightRecorderProps) {
  return props.pickMoment ? <Held {...props} /> : <Source {...props} />;
}

/** `gate` is the step's, for a recorder that asks for a moment. */
type Rest = Omit<FlightRecorderProps, "source" | "hint"> & { gate?: Gate; /** Buttons for how fast it plays: the replay page has them, where a run can be a minute long. */ speeds?: readonly number[] };

/**
 * A recorder that asks for a moment holds the step from the start, before there is a run to look in: the lesson bar
 * then says what to do first, and a question under the recorder comes after it.
 */
function Held({ hint, ...rest }: FlightRecorderProps) {
  const gate = useGate({ hint: hint ?? "Find the moment in the recording to continue." });
  return <Source {...rest} gate={gate} />;
}

function Source({ source, ...rest }: Rest & { source: FlightRecorderProps["source"] }) {
  if ("clip" in source) return <FromClip clip={source.clip} {...rest} />;
  return "lab" in source ? <FromLab id={source.lab} {...rest} /> : <FromLink link={source.replay} {...rest} />;
}

/** Holds the place of the widget until it knows what it is showing, so the page does not jump when it does. */
function Placeholder() {
  return <div className="aspect-[16/11] rounded-xl border-2 border-line bg-surface" aria-hidden data-recorder-waiting />;
}

function FromLab({ id, ...rest }: Rest & { id: string }) {
  const lab = useSharedLab(id);
  const run = useLabRun(id);
  const missing = useDelayed(lab === null, LAB_WAIT_MS);
  if (!lab) return missing ? <SetupProblem what="This recorder has nothing to show">There is no code lab called “{id}” on this page.</SetupProblem> : <Placeholder />;
  // A run on a real robot has no frames to replay.
  const take = run?.takes[run.shown]?.layout ? run.takes[run.shown] : null;
  const world = take && run ? run.worlds[run.shown] : lab.worlds()[0];
  if (!world) return <Placeholder />;
  // The limit the lab's own "Off by" lane has a line at: the check of the case on screen, or the lab's.
  const within = (world.checks ?? lab.setup?.checks)?.find((check) => check.type === "estimate")?.within;
  // A project's worlds are known by the names on its chips.
  const name = take && run?.result.run === "project" ? world.label : undefined;
  return <Recorder {...rest} title={rest.title ?? (name || undefined)} take={take} scene={world.scene} look={lab.states} within={within} idle="Run the program in the code lab first. Its run shows up here." />;
}

function FromLink({ link, ...rest }: Rest & { link: string }) {
  const packed = useMemo(() => readReplayLink(link), [link]);
  const [read, setRead] = useState<{ packed: string; spec: ReplaySpec | null } | null>(null);
  useEffect(() => {
    if (!packed) return;
    let live = true;
    void unpackReplay(packed).then((spec) => {
      if (live) setRead({ packed, spec });
    });
    return () => {
      live = false;
    };
  }, [packed]);
  if (!packed) return <SetupProblem what="This is not a replay link">A replay link ends in #run= and a long run of letters. Copy it again from the code lab it was made in.</SetupProblem>;
  if (read?.packed !== packed) return <Placeholder />;
  if (!read.spec) return <SetupProblem what="This replay link is damaged">Part of the link is missing, so the run cannot be made again. Copy the whole link and open it again.</SetupProblem>;
  return <FromSpec spec={read.spec} {...rest} />;
}

/** The run a widget has to work out, or why it cannot: `make` throws a SceneError for a scene the course does not have. */
function jobOf(make: () => RunJob): { job: RunJob } | { problem: string } {
  try {
    return { job: make() };
  } catch (error) {
    if (error instanceof SceneError) return { problem: error.message };
    throw error;
  }
}

/** A run described by a replay link. */
export function FromSpec({ spec, ...rest }: Rest & { spec: ReplaySpec }) {
  const made = useMemo(() => jobOf(() => ({ code: spec.code, world: replayWorld(spec), maxTime: spec.maxTime ?? DEFAULT_MAX_TIME, toolbox: spec.toolbox?.map((entry) => ({ ...entry, own: true })) })), [spec]);
  const look = useMemo<StateLook | undefined>(() => (spec.states?.length ? { states: spec.states, colours: stateColours(spec.colours) } : undefined), [spec]);
  if ("problem" in made) return <SetupProblem what="This replay cannot be run here">{made.problem}</SetupProblem>;
  return <Computed {...rest} title={rest.title ?? replayName(spec)} job={made.job} look={look} within={spec.within} at={spec.t} />;
}

/** A run the lesson writes out, with the course's toolbox: the same for every learner, like a clip's. */
function FromClip({ clip: rawClip, ...rest }: Rest & { clip: ClipSpec }) {
  const clip = useStable(rawClip);
  const made = useMemo(() => jobOf(() => ({ code: tidyCode(clip.code), world: clipWorld(clip), maxTime: clip.duration, toolbox: clipToolbox(clip) })), [clip]);
  if ("problem" in made) return <SetupProblem what="This recorder is set up wrong">{made.problem}</SetupProblem>;
  return <Computed {...rest} job={made.job} />;
}

/** Simulated out of sight, a little before it comes on screen. */
function Computed({ job, ...rest }: Rest & { job: RunJob; look?: StateLook; within?: number; at?: number }) {
  const root = useRef<HTMLDivElement>(null);
  const near = useSeen(root, { rootMargin: "500px" });
  const run = useComputedRun(job, near);
  return (
    <div ref={root}>
      <Recorder {...rest} take={run.take} scene={job.world.scene} busy={run.status === "starting" || run.status === "running" ? run.status : null} problem={run.problem} />
    </div>
  );
}

type Pick = { misses: number; said: "inside" | "outside" | null; reveal: boolean; at: number | null };
const NO_PICK: Pick = { misses: 0, said: null, reveal: false, at: null };

function Recorder({
  take,
  scene,
  mode = "full",
  lanes: asked,
  beside,
  states: rawStates,
  colours: rawColours,
  look,
  within,
  marks: rawMarks,
  pickMoment: rawPick,
  title,
  caption,
  gate,
  at,
  speeds,
  idle,
  busy = null,
  problem = null,
}: Rest & {
  take: Recording | null;
  scene: Scene;
  /** The machine of the lab the run came from. `states` and `colours` go first when both are given. */
  look?: StateLook;
  /** What the lab's `estimate` check allows, m. */
  within?: number;
  /** Where to open the run, s. */
  at?: number;
  /** What to say while there is no run and none is on its way. */
  idle?: string;
  busy?: "starting" | "running" | null;
  problem?: string | null;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const player = usePlayer(take, frame, { autoplay: mode === "replay", at });
  const askedLanes = useStable(asked);
  // With no lanes asked for, a run that plotted its state shows it: the wheels alone say little about a state machine.
  const hasStates = Boolean(take?.texts.has("state"));
  const lanes = useMemo(() => lanesFor(scene.kind, askedLanes ?? (isBench(scene) ? [...(hasStates ? (["state"] as const) : []), ...usualLanes(scene)] : hasStates ? ["state", "wheels"] : undefined)), [scene, askedLanes, hasStates]);
  const ownStates = useStable(rawStates);
  const ownColours = useStable(rawColours);
  const states = useMemo<StateLook | undefined>(() => (ownStates || ownColours ? { states: ownStates ?? look?.states ?? [], colours: ownColours ?? look?.colours } : look), [ownStates, ownColours, look]);
  const marks = useStable(rawMarks);
  const pickMoment = useStable(rawPick);
  const numbered = useMemo(() => numberMarks(marks, take?.duration ?? 0), [marks, take]);
  const slow = useDelayed(busy === "running", 250);

  // A new run is a new question: what was picked in the last one says nothing about this one.
  const [pick, setPick] = useState<Pick>(NO_PICK);
  const [pickedIn, setPickedIn] = useState(take);
  if (pickedIn !== take) {
    setPickedIn(take);
    setPick(NO_PICK);
  }

  const flags = useMemo<TimeFlag[]>(() => {
    const out: TimeFlag[] = numbered.map((mark) => ({ t: mark.t, tone: "ink" }));
    if (pickMoment && (pick.reveal || pick.said === "inside")) out.push({ t: Math.min(...pickMoment.window), to: Math.max(...pickMoment.window), tone: "green" });
    return out;
  }, [numbered, pickMoment, pick.reveal, pick.said]);

  let status: StageStatus | null = null;
  if (busy === "starting") status = { tone: "ink", text: "Starting Python" };
  else if (busy === "running" && slow) status = { tone: "ink", text: "Working out the run" };
  else if (!take && problem) status = { tone: "red", text: "Could not run" };

  return (
    <RecorderDeck frame={frame} player={player} scene={scene} mode={mode} lanes={lanes} beside={isBench(scene) ? beside : undefined} states={states} within={within} title={title} status={status} flags={flags} speeds={speeds} caption={caption} over={<WorldNotes player={player} pins={numbered} />}>
      {!take && !busy && (problem || idle) && (
        <DeckRow className={cn("text-sm font-semibold leading-snug", problem ? "text-red" : "text-ink-2")} data-recorder-idle>
          {problem ?? idle}
        </DeckRow>
      )}
      {take && problem && (
        <DeckRow className="text-sm font-semibold leading-snug text-ink-2" data-recorder-error>
          <CodeText text={`The program stopped with an error. ${problem}`} />
        </DeckRow>
      )}
      {numbered.length > 0 && <MarkList player={player} marks={numbered} />}
      {pickMoment && <PickRow player={player} ask={pickMoment} pick={pick} gate={gate} onPick={setPick} />}
    </RecorderDeck>
  );
}

/** The author's notes, as a list under the timeline. Pressing one goes to its moment. */
function MarkList({ player, marks }: { player: Player; marks: readonly (Mark & { n: number })[] }) {
  // Which note playback is standing on, if any: a string, so it only changes when the answer does.
  const here = useSyncExternalStore(
    player.subscribe,
    () => String(marks.find((mark) => Math.abs(mark.t - player.t) < 0.026)?.n ?? ""),
    () => "",
  );
  return (
    <DeckRow className="flex flex-col gap-1 !px-2 !py-2" data-recorder-marks>
      {marks.map((mark) => (
        <button
          key={mark.n}
          type="button"
          onClick={() => player.seek(mark.t)}
          aria-current={here === String(mark.n) ? "true" : undefined}
          data-mark={mark.n}
          className={cn(
            "flex w-full items-baseline gap-2.5 rounded-md px-1.5 py-1.5 text-left text-sm leading-snug transition-[transform,background-color] duration-150 ease-out hover:bg-sunken active:scale-[0.99]",
            here === String(mark.n) && "bg-sunken",
          )}
        >
          <span className="tabular inline-flex size-5 shrink-0 translate-y-[0.1em] items-center justify-center self-start rounded-full bg-ink text-[0.6875rem] font-bold text-bg" aria-hidden>
            {mark.n}
          </span>
          <span className="tabular min-w-[3.25rem] shrink-0 whitespace-nowrap font-bold text-ink">{mark.t.toFixed(2)} s</span>
          <span className="min-w-0 flex-1 font-medium text-ink-2">
            <CodeText text={mark.label} />
          </span>
        </button>
      ))}
    </DeckRow>
  );
}

/** The question about a moment: the prompt, one button, and what the lesson has to say about the pick. */
function PickRow({ player, ask, pick, gate, onPick }: { player: Player; ask: PickMoment; pick: Pick; gate?: Gate; onPick: (pick: Pick) => void }) {
  const usable = useSyncExternalStore(
    player.subscribe,
    () => player.usable,
    () => false,
  );
  const found = pick.said === "inside";
  const choose = () => {
    const verdict = judgePick(player.t, ask.window, pick.misses);
    onPick({ misses: verdict.misses, said: verdict.inside ? "inside" : "outside", reveal: pick.reveal || verdict.reveal, at: player.t });
    if (verdict.inside) gate?.pass();
  };
  return (
    <DeckRow className="flex flex-col gap-2.5" data-recorder-pick={pick.said ?? ""} data-pick-misses={pick.misses} data-pick-reveal={pick.reveal ? "true" : "false"}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <p className="min-w-[12rem] flex-1 text-[0.9375rem] font-bold leading-snug text-ink">
          <CodeText text={ask.prompt} boxed />
        </p>
        {found ? (
          <span className="inline-flex animate-pop-in items-center gap-1.5 rounded-full bg-green px-3 py-1 text-[0.8125rem] font-bold leading-5 text-bg motion-reduce:animate-none">
            <Check className="size-3.5" strokeWidth={3} />
            Found at {(pick.at ?? 0).toFixed(2)} s
          </span>
        ) : (
          <Button variant="primary" size="sm" disabled={!usable} onClick={choose} data-pick-button>
            This is the moment
          </Button>
        )}
      </div>
      {pick.said && (
        <p key={`${pick.said}${pick.misses}`} className={cn("rise-enter text-sm font-medium leading-snug", found ? "text-ink" : "text-ink-2")} role="status" data-pick-feedback>
          {!found && <span className="tabular font-bold text-ink">{(pick.at ?? 0).toFixed(2)} s is not it. </span>}
          <CodeText text={found ? ask.feedback.inside : ask.feedback.outside} boxed />
          {!found && pick.reveal && <span> The stretch to look in is marked in green on the timeline now.</span>}
        </p>
      )}
    </DeckRow>
  );
}
