"use client";

import { Check, Flag, LoaderCircle, Lock, Play, Square, TriangleAlert, Wrench } from "lucide-react";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePredictionLock } from "@/components/robot/prediction";
import { StageBadge, useConst, useFrame } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { copyWhenReady } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import {
  BUILDING_SEEDS,
  type CheckSpec,
  DEFAULT_MAX_TIME,
  type LabNote,
  type LabResult,
  type LabVariant,
  type LabWorld,
  type NoiseInput,
  NUMBERS_MAX_TIME,
  type ProgramKind,
  RACE_SEEDS,
  REPLAY_LIMIT,
  ROOM_SEEDS,
  type ReplaySpec,
  type ReportCause,
  type RobotAdapter,
  type RoverInput,
  type RoverScene,
  type RunTarget,
  type RunNote,
  SIM_VERSION,
  type Scene,
  SceneError,
  type SceneInput,
  checkNumbers,
  findBlanks,
  isBench,
  keepReport,
  mixNoise,
  motorShown,
  readReport,
  replayLink,
  resolveScene,
  resolveWorlds,
  runNote,
  runtime,
  sameProgram,
  shareLink,
  toolboxNeeds,
  toolboxStore,
  withAutopilot,
  withRover,
} from "@/lib/python";
import { hasMountedArm } from "@/lib/python/arm-rover";
import type { Behaviour } from "@/lib/sim";
import { ChecksPanel } from "./checks-panel";
import { Cell, LabController, type ProjectRun, useLab } from "./controller";
import { CodeEditor, type EditorError, type EditorHandle } from "./editor";
import { FileTab, type Notice, NoticeIcon, RestoreButton, RunKeys, SolutionButton, StatusLine, UNLOCK_AFTER } from "./frame";
import { Hints } from "./hints";
import { CodeText } from "./inline";
import { type LogRow, addRow, restoreValues, rowOf, valuesIn } from "./log";
import { heightToRead, tidyCode, useProgram } from "./program";
import { keepPassing } from "./saved";
import { BenchBadge, type Beside, JointBars, JointSpacePanel, besideHeight, checkBeside } from "./bench";
import { type LabMachine, MachinePanel, machineHeight } from "./machine";
import { ARM_PANEL_HEIGHT, BUILDING_ROOM } from "./mounted-arm";
import { LOG_HEIGHT, RunLog } from "./run-log";
import { useAwake, useDelayed, useLessonLabel, usePassing, useRuntimeStatus, useStable } from "./hooks";
import { ConsolePanel, OutputPanel } from "./output";
import { LaptopStrip, PhoneCode, type PhoneCodeHandle, useNarrowScreen } from "./phone";
import { type Lane, RecorderStrip, lanesFor, recorderHeight } from "./recorder";
import { type LabSetup, type SharedRun, registerLab } from "./registry";
import { ProjectReport } from "./project-report";
import { useStored, writeStored } from "./replay-run";
import { REPORT_STORE } from "./report";
import { ToolboxPane, useToolbox } from "./toolbox-pane";
import { Transport } from "./transport";
import { VariantChips } from "./variants";
import { brokenLine, casesMissed, casesPassed } from "./verdict";
import { GhostChips } from "./ghosts";
import { LabViewport, ViewportValues, sensorsRead } from "./viewports";

/**
 * A number a run can be summed up by, for a prediction to be compared with: how things stood when it was over.
 * "time" is the program's own seconds. A rover lab also has "distance" (metres driven), "x", "y", "heading" and
 * "range"; a motor lab "angle" and "speed"; an arm on its bench "tip-x" and "tip-y" (m), "q1" and "q2" (rad), "sorted",
 * and two moments, in seconds: "contact", when it first touched something, and "gave-way", when a joint first gave way
 * (no number when it never did). "plot:<name>" is the last value the program sent to plot() under that name.
 * In a motor scene that says its angle another way (`shown`: the lift's height in cm), "angle" is handed back that way.
 */
export type Measure = "time" | "distance" | "x" | "y" | "heading" | "range" | "angle" | "speed" | "tip-x" | "tip-y" | "q1" | "q2" | "sorted" | "contact" | "gave-way" | `plot:${string}`;

/**
 * A lab's project run: its button runs the program in worlds of the project's own, and only that run passes the
 * lab. Ordinary runs are then practice. For a race on tracks nobody has seen, or a final test in ten rooms.
 */
export type LabProject = {
  /** What the button says: "Race". */
  label: string;
  /** What one world is called: "Track" names the chips "Track 1", "Track 2" and gives the progress line "Track 2 of 3". Defaults to "Case". */
  noun?: string;
  /** The worlds, written out as a lab's `variants` are: ten rooms, twenty seeds. */
  variants?: LabVariant[];
  /** Instead of `variants`: draw this many generated tape tracks afresh each time the button is pressed (cargo rover, par worked out for each). */
  tracks?: number;
  /**
   * Instead of `variants`: draw this many generated rooms afresh each time the button is pressed: furniture, stools
   * and the top of a staircase, from `vacuumRoom(seed)`, with chapter 6's rover. Each is the scene "vacuum-room-<seed>".
   */
  rooms?: number;
  /**
   * Instead of `variants`: draw this many generated buildings (two rooms or more, a bookshelf with a package, a drop
   * table), from `building(seed)`, with the arm on the rover. Each is the scene "building-<seed>". Unlike tracks and
   * rooms the draw stays the same from press to press, until the learner asks for new buildings, so that a change to the
   * program is measured on the same ones. The lab shows a report in place of the chips: the rate and its give-or-take,
   * a tile for each building, the failures by cause, and the rate before the last change.
   */
  buildings?: number;
  /** With `buildings`: causes of failure to tell apart, tried in order before the lab's own. Written as `notes` are, on `sim`. */
  causes?: ReportCause[];
  /**
   * The seeds `tracks`, `rooms` or `buildings` draws from. Defaults to the course's pools: `RACE_SEEDS`, the checked
   * tracks a follower without D cannot pass, `ROOM_SEEDS`, the rooms the reference vacuum passes whatever its luck, and
   * `BUILDING_SEEDS`, the buildings the reference delivery passes whatever its luck.
   */
  seeds?: number[];
  /** What a world of the project has to do. Defaults to the lab's `checks`. */
  checks?: CheckSpec[];
  /** Cap on simulated seconds in each world. Defaults to the lab's `maxTime`. */
  maxTime?: number;
  /**
   * How many of the worlds have to pass. Defaults to all of them. A check marked `always: true` is not part of this
   * bargain: it has to hold in every world, so "8 of 10 rooms, and no fall in any" is `require: 8` with
   * `{ type: "no-falls", always: true }`.
   */
  require?: number;
};

export type CodeLabProps = {
  /** A unique name for this lab. It comes back in results and names the learner's saved code. */
  id: string;
  /**
   * What the program controls: the rover, the arm on its bench or the single motor. "python" is a lab with no robot: a
   * program about numbers, with its console where the picture would be, judged by `console` and `expr` checks.
   */
  kind: ProgramKind;
  /** The name of a scene, or an object describing one. Defaults to the plainest scene of this kind. */
  scene?: SceneInput;
  /** The code the learner starts from. A leading blank line and shared indentation are removed. */
  starter: string;
  /**
   * Open with the learner's own program from another lab, on this page or an earlier one: the last that passed the lab
   * with this `id`. `starter` is what the lab opens with when there is none, so write it as that lab solved. A lab that
   * can be edited starts from a copy and keeps its own changes; the other lab's program is never touched.
   */
  program?: { lab: string };
  /** A working answer. "Show solution" unlocks after three runs that do not pass. */
  solution?: string;
  /** What a passing run looks like. Without any, every run that finishes counts as a pass. */
  checks?: CheckSpec[];
  /** Cap on simulated seconds. Defaults to 60. With `kind="python"`, real seconds the program may take to finish: 5. */
  maxTime?: number;
  /** Rover only: sensor and wheel imperfections, by number (`{ range: 0.02 }`) or by the name of one of the course's three realistic rovers ("realistic-1"). */
  noise?: NoiseInput;
  /**
   * Run the program once in each of these cases instead of once in `scene`: the same room with the wall somewhere
   * else, a heavier rover, another seed. Each gets a chip under the picture; choosing one shows that run.
   */
  variants?: LabVariant[];
  /** How many of the `variants` have to pass. Defaults to all of them. A variant with `checks: []` is not counted. */
  require?: number;
  /**
   * Rover labs: the rover itself, in every case: changes to the reference rover on top of the scene's, or "cargo"
   * for the rover carrying a full crate, or "arm" for the one with chapter 9's arm on it (a scene with stations). A variant that names a scene of its own gets that scene's rover instead.
   */
  rover?: RoverInput;
  /**
   * Rover labs: the lesson drives. A built-in behaviour has the wheels in every case while the program runs beside
   * it, reading sensors and plotting: `{ type: "wander", speed: 0.3, near: 0.3, clear: 0.45, turn: "random", backOff: 0.3 }`.
   * The program's own drive commands are ignored, and the console says so once.
   */
  autopilot?: Behaviour;
  /**
   * Top-level variables of the learner's program to log: `log={["KP", "KD"]}`. After each run a row is added under
   * the code with their values and how each check went. Rows are kept with the code; tapping one puts its values back.
   */
  log?: string[];
  /**
   * Things to say about a run beyond its checks: a hint at a likely mistake, or a remark on a run that passed.
   * Each has a Python condition (`when`) and the sentence to show under the checks when it holds.
   */
  notes?: LabNote[];
  /** A second button that runs the program in the project's own worlds. Only that run passes the lab. */
  project?: LabProject;
  /** Rover labs: a switch that adds these imperfections to every world while it is on, named by `label` ("Realistic sensors"). */
  realism?: { label: string; noise: NoiseInput };
  /** Lines of text the console shows before it scrolls. Defaults to 5. The lab grows by the difference. */
  consoleLines?: number;
  /** Up to three hints, from a nudge to nearly the answer. The learner opens them one at a time; they cost nothing. Write code between backticks. */
  hints?: string[];
  /** On a phone a blank (`___` in the starter) is a field to type in. Give a list for a blank, in the order the blanks appear, to offer choices instead. */
  blankChoices?: string[][];
  /** The lanes of the recorder strip under the picture. Rover labs show `["wheels"]` unless told otherwise; `[]` hides the strip. */
  recorder?: Lane[];
  /**
   * The program's state machine, drawn beside the picture: `{ states, arrows, colours? }`. The box of the state in
   * charge lights up as the run plays and as the learner scrubs, from what the program sends to
   * `plot("state", state)`, and the state lane takes its colours from here. The names are the program's own strings.
   */
  machine?: LabMachine;
  /**
   * Arm labs on the bench: something in step with the picture. "joint-space" is the square of shoulder angle against
   * elbow angle, with the run's motion in it, at the picture's side. "speed" and "effort" are a bar for each joint
   * under the picture, with the joint's limit marked.
   */
  beside?: Beside;
  /** Inside a `<PredictPanel>` whose answer is measured: the number of the run to hand back to it. */
  measure?: Measure;
  /**
   * Keep this many earlier runs in the picture, faint, behind the newest: their trails and their plot lines. A row
   * under the picture names them by the number that changed ("KP 3", "KP 30"). For labs where the learner tries values.
   */
  ghosts?: number;
  /** Rover labs: put the rover's pen down, so its path stays as a solid ink line. For labs that draw a shape. A scene can also say `pen: true`. */
  pen?: boolean;
  /**
   * Rover labs: what the picture shows of the sensors. Left out, the distance sensor's beam and the Range readout
   * appear when the program reads `robot.range()`, and the Heading readout when it reads `robot.heading()`.
   * `show={{ range: true }}` draws the beam whatever the program does; `false` hides it. A scene can say `show` too.
   * `coverage` is the green tint over the floor the rover has been across and the "Covered" readout: a lab with a
   * `coverage` check shows them by itself.
   */
  show?: { range?: boolean; heading?: boolean; coverage?: boolean };
  /**
   * Functions to keep when this lab passes: the names of top-level functions in the learner's program. Each is
   * stored in the learner's toolbox with the helpers it calls and the module-level values it reads, under this lesson.
   */
  saves?: string[];
  /**
   * Functions from earlier labs this lab's programs may import: `toolbox={["forward", "turn"]}` makes
   * `from toolbox import forward, turn` work, and adds a Toolbox tab beside main.py. A lab gets the newest version
   * written before its own lesson; "forward@3.2" asks for one lesson's version.
   */
  toolbox?: string[];
  /**
   * Run with the course's version of every toolbox function, whatever the learner has saved: for a read-only lab whose
   * numbers the lesson quotes. A batch or a recorder of this lab's program does the same.
   */
  courseToolbox?: boolean;
  /** The lesson this lab belongs to, as "3.4". Read from the page inside a lesson; give it only where there is none. */
  lesson?: string;
  /**
   * Height of the editor and the simulation, in pixels, when they sit side by side. Defaults to 500, plus the
   * height of the recorder strip and the row of variant chips when the lab has them, so the picture keeps its size.
   */
  height?: number;
  /** The code can be run but not changed, and nothing is saved. */
  readOnly?: boolean;
  /** The lab is there to be watched, whatever its checks say: a run that misses them is not followed by advice to change the code. `gate="ran"` sets it. */
  watched?: boolean;
  /** Run once, by itself, the first time the lab scrolls into view. */
  autoRun?: boolean;
  /** Save the learner's code under this name instead of `id`. */
  storageKey?: string;
  /** Called when a run passes: it finished without an error and every check passed. */
  onPass?: (result: LabResult) => void;
  /** Called once the page has loaded, when the learner passed this lab in an earlier visit. */
  onPassedBefore?: () => void;
  /** Called at the end of every run, once playback has reached the end. */
  onResult?: (result: LabResult) => void;
  /** A real robot to run on. When given, a Simulator / Robot switch appears. Rover labs only. */
  hardware?: RobotAdapter | null;
  /** Instructions, shown above the editor. */
  children?: ReactNode;
  className?: string;
};

const DEFAULT_HEIGHT = 500;
/** A lab with no picture is as tall as its program, between these, px. */
const NUMBERS_HEIGHT = [320, 500] as const;

/** The row of variant chips, px. */
const CHIPS_HEIGHT = 44;
/**
 * How tall the picture is in a lab of the default height with its code beside it, px: the 500 less the console (156),
 * the bar over the picture (40) and the playback bar under it (45). A state diagram taller than this makes the lab
 * taller by the difference.
 */
const PICTURE_ROOM = 259;

/** Scroll no further than it takes to see `el`; one that does not fit on the screen (a phone's) shows its top. */
const bringIntoView = (el: HTMLElement | null): void => {
  if (!el) return;
  const fits = el.offsetHeight < window.innerHeight - 160;
  el.scrollIntoView({ block: fits ? "nearest" : "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};

/** The lab's own pen, sensor settings and driver go for every world it runs in. */
function dressed(plain: LabWorld[], pen: boolean | undefined, show: CodeLabProps["show"], autopilot: Behaviour | undefined): LabWorld[] {
  const worlds = autopilot === undefined ? plain : plain.map((world) => ({ ...world, scene: withAutopilot(world.scene, autopilot) }));
  if (pen === undefined && show === undefined) return worlds;
  return worlds.map((world) => (world.scene.kind === "rover" ? { ...world, scene: { ...world.scene, ...(pen === undefined ? {} : { pen }), ...(show === undefined ? {} : { show: { ...world.scene.show, ...show } }) } } : world));
}

/** `count` different seeds from the pool, in a random order. */
function drawSeeds(count: number, pool: readonly number[]): number[] {
  const left = [...new Set(pool)];
  const out: number[] = [];
  while (out.length < count && left.length > 0) out.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
  return out;
}

/** The worlds of a project in generated buildings, by their numbers. The building's number is its seed everywhere: on its tile, over the picture, in a replay link. */
const buildingCases = (seeds: readonly number[], noun: string): LabVariant[] => seeds.map((seed) => ({ label: `${noun} ${seed}`, scene: `building-${seed}`, seed }));

/** The console's bar and padding, and one line of its text, px. Five lines make the 156 px the panel has always had. */
const CONSOLE_FRAME = 52;
const CONSOLE_LINE = 20.8;

/** "`forward()`", "`forward()` and `turn()`", "`a()`, `b()` and `c()`". */
function callList(names: readonly string[]): string {
  const calls = names.map((name) => `\`${name}()\``);
  return calls.length < 2 ? calls.join("") : `${calls.slice(0, -1).join(", ")} and ${calls[calls.length - 1]}`;
}

/**
 * A place to write Python and watch it drive a simulated robot.
 *
 *   <CodeLab id="first-drive" kind="rover" scene="open-floor" starter={`robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()`}>
 *     Drive forward for two seconds.
 *   </CodeLab>
 */
export function CodeLab(props: CodeLabProps) {
  const { kind, scene, variants, noise: plainNoise, require, pen, show, rover, realism, autopilot, checks, project, beside } = props;
  // "Realistic sensors": while the switch is on, its imperfections are added to every world, the project's too.
  const [real, setReal] = useState(false);
  const noise = useStable(real && realism ? mixNoise(plainNoise, realism.noise) : plainNoise);
  const worldsKey = JSON.stringify([scene ?? null, variants ?? null, noise ?? null, require ?? null, pen ?? null, show ?? null, rover ?? null, autopilot ?? null]);
  // Which checks a lab with no robot can have is a question for it alone.
  const checksKey = kind === "python" ? JSON.stringify([checks ?? null, project?.checks ?? null, project?.variants ?? null]) : "";
  const resolved = useMemo<{ worlds: LabWorld[]; base: Scene } | { problem: string }>(() => {
    try {
      const base = withRover(resolveScene(kind, scene), rover);
      if (kind === "python") {
        checkNumbers(checks);
        checkNumbers(project?.checks, "This lab's project");
      }
      const odd = checkBeside(beside, base);
      if (odd) return { problem: odd };
      const worlds = dressed(resolveWorlds(kind, base, variants, noise), pen, show, autopilot);
      // A case with an empty list of checks is played, not judged: it is no part of what `require` counts.
      const judged = worlds.filter((world) => world.checks?.length !== 0).length;
      if (require !== undefined && (!variants?.length || !Number.isInteger(require) || require < 1 || require > judged)) {
        return { problem: variants?.length ? `require is ${require}, but this lab has ${judged} variants to pass. Give a whole number from 1 to ${judged}, or leave it out to ask for all of them.` : "require only means something with variants." };
      }
      return { worlds, base };
    } catch (error) {
      if (error instanceof SceneError) return { problem: error.message };
      throw error;
    }
    // Inline scene and variant objects are new on every render; their JSON says whether they really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, worldsKey, checksKey, beside]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const origin = useMemo<LabOrigin>(() => ({ scene, variants, noise, pen, show, rover, autopilot }), [worldsKey]);
  const realLabel = realism?.label;
  const switchOf = useMemo(() => (realLabel ? { label: realLabel, on: real, set: setReal } : undefined), [realLabel, real]);
  // The program another lab was passed with, which this one opens with in place of its starter.
  const carried = usePassing(props.program?.lab);

  if ("problem" in resolved) {
    return (
      <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-4" data-codelab-problem>
        <div className="text-sm font-bold text-red">This code lab is set up wrong</div>
        <div className="mt-1 text-sm leading-snug text-ink-2">{resolved.problem}</div>
      </div>
    );
  }
  // A different lab (or a different save slot) starts from scratch.
  return <Lab key={`${props.storageKey ?? props.id}:${kind}`} {...props} starter={carried ?? props.starter} own={carried !== null} worlds={resolved.worlds} base={resolved.base} origin={origin} realism={switchOf} />;
}

/** What the lesson wrote to say where a lab runs: the stuff a replay link carries, since the worlds made from it are far too big to. */
type LabOrigin = Pick<CodeLabProps, "scene" | "variants" | "noise" | "pen" | "show" | "rover" | "autopilot">;

/** The "Realistic sensors" switch as the lab's frame sees it. */
type RealismSwitch = { label: string; on: boolean; set: (on: boolean) => void };

function Lab({
  id,
  kind,
  worlds,
  base,
  origin,
  realism,
  log: rawLog,
  notes: rawNotes,
  project: rawProject,
  consoleLines,
  starter: rawStarter,
  program,
  own,
  solution: rawSolution,
  checks: rawChecks,
  maxTime: givenTime,
  require,
  hints: rawHints,
  blankChoices,
  recorder,
  machine: rawMachine,
  beside,
  measure,
  ghosts: rawGhosts = 0,
  saves: rawSaves,
  toolbox: rawToolbox,
  courseToolbox,
  lesson: givenLesson,
  height,
  readOnly = false,
  watched = false,
  autoRun = false,
  storageKey,
  onPass,
  onPassedBefore,
  onResult,
  hardware,
  children,
  className,
}: Omit<CodeLabProps, "scene" | "variants" | "noise" | "pen" | "show" | "rover" | "autopilot" | "realism"> & { /** The starter is the learner's own program, from the lab `program` names. */ own: boolean; worlds: LabWorld[]; base: Scene; origin: LabOrigin; realism?: RealismSwitch }) {
  /** A program with no robot: no picture, no playback, no recorder. The console takes their place. */
  const numbers = kind === "python";
  const maxTime = givenTime ?? (numbers ? NUMBERS_MAX_TIME : DEFAULT_MAX_TIME);
  const starter = useMemo(() => tidyCode(rawStarter), [rawStarter]);
  const solution = useMemo(() => (rawSolution === undefined ? undefined : tidyCode(rawSolution)), [rawSolution]);
  // More than a handful of grey lines cannot be told apart.
  const ghosts = numbers ? 0 : Math.max(0, Math.min(8, Math.floor(rawGhosts)));
  const checksKey = JSON.stringify(rawChecks ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const checks = useMemo<CheckSpec[]>(() => rawChecks ?? [], [checksKey]);
  const hintsKey = JSON.stringify(rawHints ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hints = useMemo<string[]>(() => (rawHints ?? []).filter((hint) => typeof hint === "string" && hint.trim() !== ""), [hintsKey]);
  const lanesKey = JSON.stringify(recorder ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lanes = useMemo<Lane[]>(() => lanesFor(kind, recorder), [kind, lanesKey]);
  // A real rover has nobody but the program to drive it.
  const robot = kind === "rover" && !origin.autopilot ? (hardware ?? null) : null;
  const saves = useStable(rawSaves);
  const toolboxNames = useStable(rawToolbox);
  const logKey = JSON.stringify(rawLog ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const log = useMemo<string[]>(() => (rawLog ?? []).filter((name) => typeof name === "string" && /^[A-Za-z_]\w*$/.test(name)), [logKey]);
  const logged = log.length > 0 && !readOnly;
  const notes = useStable(rawNotes);
  const project = useStable(rawProject);
  const machine = useStable(numbers ? undefined : rawMachine);
  /** The rows of the run log, outside React so the effect that reads them back from storage can set them. */
  const rows = useConst(() => new Cell<LogRow[]>([]));
  /** The variants of the project run on screen and, for generated tracks or rooms, their seeds: what its replay links carry. */
  const projectOrigin = useRef<{ variants: LabVariant[]; seeds?: number[]; rooms?: number[] } | null>(null);
  const pageLesson = useLessonLabel();
  const lesson = givenLesson ?? pageLesson;
  const toolbox = useToolbox(toolboxNames, lesson, courseToolbox);

  const lab = useConst(() => new LabController({ id, kind, worlds, require, checks, maxTime }));
  /** What the lab has to say about the last thing the learner did, on the status line until they do something else. */
  const notice = useConst(() => new Cell<Notice | null>(null));
  const root = useRef<HTMLElement>(null);
  const codePane = useRef<HTMLDivElement>(null);
  const simPane = useRef<HTMLDivElement>(null);
  const reportPane = useRef<HTMLDivElement>(null);
  const mainEditor = useRef<EditorHandle>(null);
  const phoneCode = useRef<PhoneCodeHandle>(null);
  /** What the lab shares with the other widgets on the page: see registry.ts. */
  const lastRun = useRef<SharedRun | null>(null);
  const shared = useRef<{ changed: () => void } | null>(null);

  const [file, setFile] = useState<"main" | "solution" | "toolbox">("main");
  const [solutionOpen, setSolutionOpen] = useState(false);
  /** Which program the run on screen is of. "earlier": the one a report from before was made with, which the editor may no longer hold. */
  const [ranFile, setRanFile] = useState<"main" | "solution" | "earlier">("main");
  const [pane, setPane] = useState<"code" | "sim">("code");
  const [editHere, setEditHere] = useState(false);
  // A screen too narrow for a keyboard gets the program to read and run, not an editor.
  const narrow = useNarrowScreen();
  const phone = narrow && !readOnly && !editHere;

  const kept = useProgram({ id, storageKey, starter, readOnly, lab, notice, rootRef: root, editorRef: mainEditor, phone, rows: logged ? rows : null, onPassedBefore });
  const { doc, persist, changed, replace: replaceDoc } = kept;

  // A project in buildings: the draw and its report stay in the browser until the learner asks for new buildings.
  const buildings = project?.buildings === undefined ? 0 : Math.max(1, Math.floor(project.buildings));
  const reportKey = buildings > 0 ? REPORT_STORE + id : null;
  const storedReport = useStored(reportKey);
  const keptReport = useMemo(() => {
    const one = readReport(storedReport);
    return one?.seeds?.length === buildings ? one : null;
  }, [storedReport, buildings]);
  const reportStale = useSyncExternalStore(
    doc.subscribe,
    () => keptReport !== null && keptReport.notes.length > 0 && !sameProgram(keptReport, { code: doc.value, toolbox: toolbox?.entries }),
    () => false,
  );

  const phase = useLab(lab, (l) => l.phase);
  const busy = useLab(lab, (l) => l.busy);
  const animating = useLab(lab, (l) => l.animating);
  const outcome = useLab(lab, (l) => l.outcome);
  const failedRuns = useLab(lab, (l) => l.failedRuns);
  const target = useLab(lab, (l) => l.target);
  const shown = useLab(lab, (l) => l.shown);
  const projectRun = useLab(lab, (l) => l.project);
  const practice = useLab(lab, (l) => l.result?.run === "practice");
  const passed = useLab(lab, (l) => (l.result?.passed ?? false) && l.result?.run !== "practice");
  const logRows = useSyncExternalStore(rows.subscribe, rows.get, rows.get);
  const valuesNow = useSyncExternalStore(
    doc.subscribe,
    () => (logged ? valuesIn(doc.value, log) : ""),
    () => "",
  );
  const passedBefore = useLab(lab, (l) => l.passedBefore);
  // Something to look at: time passing, or, from a program that is over at once, what it drew on the floor (a route, a grid, a cloud).
  const watching = useLab(lab, (l) => (l.phase === "live" && l.duration > 0.05) || (l.phase === "ended" && l.duration <= 0.05 && !l.outcome?.error && l.takes.some((take) => take.drew)));
  const computeMs = useLab(lab, (l) => l.computeMs);
  const ranCode = useLab(lab, (l) => l.code);
  const hintsOpen = useLab(lab, (l) => l.hintsOpen);
  const said = useSyncExternalStore(notice.subscribe, notice.get, notice.get);
  const docVersion = useSyncExternalStore(doc.subscribe, doc.getVersion, doc.getVersion);
  const starting = useDelayed(phase === "starting", 160);
  const awake = useAwake();
  const dirty = useSyncExternalStore(
    doc.subscribe,
    () => doc.value !== starter,
    () => false,
  );
  const blanksLeft = useSyncExternalStore(
    doc.subscribe,
    () => findBlanks(doc.value).length > 0,
    () => false,
  );
  // Which sensors the program reads, toolbox functions included: the picture draws a sensor only for a program that looks.
  const toolText = useMemo(() => (toolbox?.entries ?? []).map((entry) => entry.source).join("\n"), [toolbox]);
  const reads = useSyncExternalStore(
    doc.subscribe,
    () => sensorsRead(doc.value, toolText),
    () => sensorsRead(starter, toolText),
  );
  // A starter with blanks keeps its fields on a phone after they are filled in, so it stays something to fill in.
  const hasBlanks = useMemo(() => findBlanks(starter).length > 0, [starter]) || blanksLeft;

  const lock = usePredictionLock();

  // The world in the picture: the case the learner chose, or the lab's own scene. A real robot has just the one.
  const onSim = target === "sim";
  // While a project run is on screen its worlds are in the picture, not the lab's own.
  const inView = onSim && projectRun ? projectRun.worlds : worlds;
  const cases = inView.length > 1 || inView[0].label !== "";
  const world = inView[onSim ? Math.min(shown, inView.length - 1) : 0];
  const scene = world.scene;
  // What the case in the picture is judged by: its own checks, the project's, or the lab's.
  const shownChecks = world.checks ?? (onSim && projectRun ? projectRun.checks : undefined) ?? checks;
  // A lab that judges how much floor is covered shows it: the tint on the floor and the number above the picture.
  const cover = shownChecks.some((check) => check.type === "coverage") || Boolean(project?.checks?.some((check) => check.type === "coverage"));
  // How far an estimate may be from the truth: the line across the recorder's `est` lane.
  const allowed = shownChecks.find((check) => check.type === "estimate")?.within;
  const open = Math.min(hintsOpen, hints.length);

  useFrame((dt) => lab.advance(dt), animating);

  /* ---- what is kept, and what is shared --------------------------------- */

  /** What it takes to make the run on screen again, in one of its worlds: what a replay link carries. */
  const replayOf = useCallback(
    (code: string, index: number): ReplaySpec => {
      const tools = toolboxNeeds(code, lab.toolbox()?.entries ?? []).map(({ name, source, lesson }) => ({ name, source, lesson }));
      // A project run is in the project's worlds: its variants, and for a race the seeds its tracks were drawn from.
      const inProject = lab.project ? projectOrigin.current : null;
      const variant = inProject ? inProject.variants[index] : origin.variants?.[index];
      const limit = lab.worlds[index]?.maxTime ?? lab.project?.maxTime ?? maxTime;
      const within = (lab.worlds[index]?.checks ?? lab.project?.checks ?? checks).find((check) => check.type === "estimate")?.within;
      return {
        sim: SIM_VERSION,
        kind,
        code,
        lab: id,
        ...(origin.scene === undefined ? {} : { scene: origin.scene }),
        ...(variant ? { variant } : {}),
        ...(origin.noise === undefined ? {} : { noise: origin.noise }),
        ...(origin.rover === undefined ? {} : { rover: origin.rover }),
        ...(origin.autopilot === undefined ? {} : { autopilot: origin.autopilot }),
        ...(inProject?.seeds ? { tracks: inProject.seeds } : {}),
        ...(inProject?.rooms ? { rooms: inProject.rooms } : {}),
        ...(lab.worlds[index]?.seed === undefined ? {} : { seed: lab.worlds[index].seed }),
        ...(origin.pen === undefined ? {} : { pen: origin.pen }),
        // A replay has no checks to say the floor should be tinted, so the link says it.
        ...(origin.show === undefined && !cover ? {} : { show: { ...origin.show, ...(cover ? { coverage: true } : {}) } }),
        ...(limit === DEFAULT_MAX_TIME ? {} : { maxTime: limit }),
        // How the lab's recorder looked: the machine's states in order, their colours, and the limit on the estimate.
        ...(machine ? { states: machine.states, ...(machine.colours ? { colours: machine.colours } : {}) } : {}),
        ...(within === undefined ? {} : { within }),
        ...(tools.length > 0 ? { toolbox: tools } : {}),
      };
    },
    [lab, kind, id, origin, maxTime, cover, machine, checks],
  );

  /** "Copy a link to this run": the address that plays the run on screen again, on the clipboard. False when it could not be put there. */
  const copyReplayLink = useCallback(async () => {
    const link = replayLink(window.location.href, replayOf(lab.code, lab.shown));
    try {
      await copyWhenReady(link.then((made) => made ?? Promise.reject(new Error("The program is too long for a link."))));
      return true;
    } catch {
      // Say why nothing was copied: a silent button reads as a broken one.
      const tooLong = (await link.catch(() => "")) === null;
      notice.set({
        kind: "link",
        text: tooLong
          ? `This program is too long for a link (a link holds about ${Math.round(REPLAY_LIMIT / 1000)},000 characters once packed). Shorten it, or share the code itself.`
          : "The link could not be copied. Your browser did not allow this page to use the clipboard.",
      });
      return false;
    }
  }, [lab, replayOf, notice]);

  // The controller reads these when a run starts and when it ends, so they only need to be current by then.
  useEffect(() => {
    /** What the other widgets on the page can ask for: the run on screen, and what it takes to make it again. */
    const share = (result: LabResult) => {
      lastRun.current = {
        code: result.code,
        worlds: lab.worlds,
        takes: lab.takes,
        shown: lab.shown,
        result,
        replays: result.target === "sim" ? lab.worlds.map((_, index) => replayOf(result.code, index)) : undefined,
      };
      shared.current?.changed();
    };
    lab.configure({
      id,
      kind,
      worlds,
      require,
      checks,
      maxTime,
      hints: open,
      ghosts,
      toolbox: toolboxNames,
      courseToolbox,
      saves,
      lesson,
      hardware: robot,
      log: logged ? log : undefined,
      notes,
      passBy: project ? "project" : undefined,
      onPass,
      onAgain: share,
      onResult: (result) => {
        // A project in buildings: what this run came to is kept, and the run before it to compare with.
        if (reportKey !== null && result.run === "project") {
          const notes = lab.takes.map(runNote);
          if (notes.every((note) => note !== null)) {
            const labels = lab.worlds.map((one) => one.label);
            const seeds = lab.worlds.map((one) => one.seed ?? 0);
            writeStored(reportKey, JSON.stringify(keepReport(readReport(storedReport), { labels, seeds, notes: notes as RunNote[], code: result.code, toolbox: lab.toolbox()?.entries, ...(result.usedSolution ? { usedSolution: true } : {}) })));
          }
        }
        // In a lab with a project, an ordinary run is practice: it can go well without passing the lab.
        if (result.passed && result.run !== "practice") {
          kept.markPassed();
          // For the labs that open with this one's program.
          if (!result.usedSolution && !readOnly) keepPassing(id, result.code);
        }
        // The run log: a row for every run of the learner's own program that got as far as its variables.
        if (logged && !result.usedSolution) {
          const row = rowOf(result, log);
          if (row) rows.set(addRow(rows.value, row));
        }
        persist();
        // A lab that saves functions: a passing run of the learner's own code puts them in the toolbox.
        if (saves?.length && result.passed && !result.usedSolution && !readOnly) {
          const gone = saves.filter((name) => !result.saved?.[name]);
          for (const name of saves) if (result.saved?.[name]) toolboxStore.save(name, lesson ?? "", result.saved[name], id);
          if (gone.length > 0) notice.set({ kind: "toolbox", text: `Passed, but your program has no function called ${gone.map((name) => `\`${name}\``).join(" or ")} to save to your toolbox.` });
        }
        // Inside a <PredictPanel>: the outcome is out, so the panel can say how the prediction did. A run stopped by
        // hand shows no outcome. Nor does one of the learner's own edits that died with an error: they fix it and
        // run again. The lesson's own program ending in an error is an outcome like any other.
        const ran = result.status === "ok" || result.status === "time-limit";
        const given = readOnly || result.usedSolution || result.code.trim() === starter.trim();
        if (ran || (given && result.status !== "stopped" && result.status !== "unavailable")) {
          const value = measure ? (lab.recording?.measure(measure, motorShown(scene)) ?? NaN) : NaN;
          if (Number.isFinite(value)) lock.report(value);
          lock.finish();
        }
        share(result);
        onResult?.(result);
      },
    });
  });

  useEffect(() => () => lab.dispose(), [lab]);

  // Where the lab runs its program, for a batch that runs it in the same room with other seeds.
  const setup = useMemo<LabSetup | undefined>(() => {
    const [plain] = dressed([{ label: "", scene: base }], origin.pen, origin.show, origin.autopilot);
    if (plain.scene.kind !== "rover") return undefined;
    return { scene: plain.scene, noise: origin.noise, autopilot: origin.autopilot, checks, maxTime, courseToolbox };
  }, [base, origin, checks, maxTime, courseToolbox]);

  // Other widgets on the page can ask for this lab by its id: the program as it stands, and the last run.
  useEffect(() => {
    const entry = registerLab({ id, kind, code: () => doc.value, worlds: () => lab.config.worlds, lastRun: () => lastRun.current, player: lab, states: machine, setup });
    shared.current = entry;
    const off = doc.subscribe(entry.changed);
    return () => {
      off();
      shared.current = null;
      entry.remove();
    };
  }, [id, kind, doc, lab, machine, setup]);

  // New worlds make the recording on screen a picture of somewhere else.
  const shownWorlds = useRef(worlds);
  useEffect(() => {
    if (shownWorlds.current === worlds) return;
    shownWorlds.current = worlds;
    lab.reset();
  }, [worlds, lab]);

  const openHint = useCallback(() => {
    const next = Math.min(hints.length, open + 1);
    lab.showHints(next);
    kept.markHints(next);
    persist();
  }, [hints, open, lab, persist, kept]);

  /** Put a logged run's values back into the program, as an edit that can be undone. */
  const restoreRow = useCallback(
    (row: LogRow) => {
      const next = restoreValues(doc.value, row.values);
      setFile("main");
      if (next === doc.value) return;
      replaceDoc(next, true);
      notice.set(null);
    },
    [doc, replaceDoc, notice],
  );

  /* ---- running --------------------------------------------------------- */

  /**
   * The worlds of a project run, made when its button is pressed: written out by the lesson, or tracks drawn now. Buildings
   * are those of the last press, unless the learner asks for new ones.
   */
  const projectWorlds = useCallback((fresh = false): ProjectRun | string => {
    if (!project) return "This lab has no project.";
    const noun = project.noun?.trim() || "Case";
    let variants = project.variants ?? [];
    let seeds: number[] | undefined;
    let rooms: number[] | undefined;
    if (project.tracks !== undefined) {
      seeds = drawSeeds(Math.max(1, Math.floor(project.tracks)), project.seeds ?? RACE_SEEDS);
      variants = seeds.map((seed, i) => ({ label: `${noun} ${i + 1}`, scene: `track-${seed}` }));
    } else if (project.rooms !== undefined) {
      rooms = drawSeeds(Math.max(1, Math.floor(project.rooms)), project.seeds ?? ROOM_SEEDS);
      variants = rooms.map((seed, i) => ({ label: `${noun} ${i + 1}`, scene: `vacuum-room-${seed}` }));
    } else if (buildings > 0) {
      const pool = project.seeds ?? BUILDING_SEEDS;
      const last = keptReport?.seeds;
      // New buildings are new ones: none of the last draw, as long as the pool has enough others.
      const others = last && pool.length >= 2 * buildings ? pool.filter((seed) => !last.includes(seed)) : pool;
      variants = buildingCases(last && !fresh ? last : drawSeeds(buildings, others).sort((a, b) => a - b), noun);
    }
    if (variants.length === 0) return "This lab's project names no worlds: give it `variants`, `tracks`, `rooms` or `buildings`.";
    try {
      const made = dressed(resolveWorlds(kind, base, variants, origin.noise), origin.pen, origin.show, origin.autopilot);
      projectOrigin.current = { variants, seeds, rooms };
      return { worlds: made, checks: project.checks, maxTime: project.maxTime, require: project.require, noun, ...(buildings > 0 ? { counted: true, causes: project.causes ?? [] } : {}) };
    } catch (error) {
      if (error instanceof SceneError) return error.message;
      throw error;
    }
  }, [project, kind, base, origin, buildings, keptReport]);

  const run = useCallback(
    (asProject = false, fresh = false) => {
      // Inside a <PredictPanel>, the prediction comes first.
      if (lock.locked) return;
      const fromSolution = file === "solution" && solution !== undefined;
      const source = fromSolution ? solution : doc.value;
      const blank = fromSolution ? undefined : findBlanks(source)[0];
      if (blank) {
        // A program with a gap in it is not finished: say where the gap is and put the cursor in it.
        notice.set({ kind: "blank", text: `Fill in the blank on line ${blank.line} first.` });
        setFile("main");
        setPane("code");
        // Wait for the code to be on screen before moving to the blank.
        requestAnimationFrame(() => {
          if (phoneCode.current) phoneCode.current.focusEmptyBlank();
          else mainEditor.current?.select(blank.from, blank.to);
        });
        return;
      }
      const made = asProject ? projectWorlds(fresh) : null;
      if (typeof made === "string") {
        notice.set({ kind: "problem", text: made });
        return;
      }
      kept.flush();
      notice.set(null);
      setRanFile(fromSolution ? "solution" : "main");
      lock.begin();
      // Only a run of solution.py is a run of the solution. A learner who types the same program into main.py wrote it.
      lab.run(source, fromSolution, made);
      // The tiles are under the lab: bring them into sight, to be seen filling in.
      if (made?.counted) requestAnimationFrame(() => bringIntoView(reportPane.current));
    },
    [lock, file, solution, doc, notice, kept, lab, projectWorlds],
  );
  const runCode = useCallback(() => run(false), [run]);

  /**
   * Watch one building of the report. The run on screen has it, or, after a reload or a practice run, it is worked out
   * again: the program and the toolbox as they were then, in the same buildings.
   */
  const watchBuilding = useCallback(
    (index: number) => {
      if (lab.project?.counted && lab.takes[index]?.done && lab.takes[index].layout) lab.select(index);
      else {
        const made = keptReport && keptReport.notes.length > 0 && !lab.busy ? projectWorlds() : null;
        if (!keptReport || !made || typeof made === "string") return;
        notice.set(null);
        setRanFile(keptReport.usedSolution ? "solution" : keptReport.code === doc.value ? "main" : "earlier");
        lab.run(keptReport.code, keptReport.usedSolution, made, { toolbox: keptReport.toolbox, show: index });
      }
      setPane("sim");
      requestAnimationFrame(() => bringIntoView(simPane.current));
    },
    [lab, keptReport, projectWorlds, notice, doc],
  );

  const runRef = useRef(runCode);
  useEffect(() => {
    runRef.current = runCode;
  });

  // Start loading Python a little before the lab is on screen, and run by itself if asked to.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      runtime.warm();
      return;
    }
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        runtime.warm();
        near.disconnect();
      },
      { rootMargin: "400px" },
    );
    near.observe(el);
    let seen: IntersectionObserver | null = null;
    if (autoRun) {
      seen = new IntersectionObserver(
        (entries) => {
          // In view: about a third of the lab is on screen, or, for a lab taller than a small screen, it fills half of it.
          const there = entries.some((entry) => entry.isIntersecting && (entry.intersectionRatio >= 0.3 || entry.intersectionRect.height >= 0.5 * (entry.rootBounds?.height ?? window.innerHeight)));
          if (!there) return;
          seen?.disconnect();
          // Code that arrived in a link is the learner's to look at before it runs.
          if (lab.runs === 0 && !kept.fromLink()) runRef.current();
        },
        { threshold: [0.02, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3] },
      );
      seen.observe(el);
    }
    return () => {
      near.disconnect();
      seen?.disconnect();
    };
  }, [autoRun, lab, kept]);

  // On a narrow screen the code and the picture share one space: show the picture once there is something to watch.
  const [wasWatching, setWasWatching] = useState(false);
  if (watching !== wasWatching) {
    setWasWatching(watching);
    if (watching) setPane("sim");
  }

  const editorError = useMemo<EditorError | null>(() => {
    const error = outcome?.error;
    if (!error || error.line === undefined || ranFile !== "main") return null;
    return { line: error.line, column: error.column, endColumn: error.endColumn, title: error.title, message: error.message };
  }, [outcome, ranFile]);

  const backToCode = useCallback(() => {
    setPane("code");
    // The button is at the foot of the lab and the code at its head: bring the code into sight once it is there.
    requestAnimationFrame(() => bringIntoView(codePane.current));
  }, []);

  const goToLine = useCallback(
    (line: number) => {
      if (ranFile !== "main") return;
      setFile("main");
      setPane("code");
      // Wait for the editor to be visible again before moving its cursor.
      requestAnimationFrame(() => mainEditor.current?.goToLine(line));
    },
    [ranFile],
  );

  const restore = useCallback(() => {
    replaceDoc(starter, true);
    setFile("main");
    mainEditor.current?.focus();
  }, [starter, replaceDoc]);

  const unlocked = solution !== undefined && (failedRuns >= UNLOCK_AFTER || passedBefore || passed || solutionOpen);
  // The strips under the picture get room of their own, whichever target is chosen, so the lab never changes height.
  // A lab with a project keeps room for the chips of its tracks from the start, so the first race moves nothing.
  const chipRow = worlds.length > 1 || worlds[0].label !== "" || Boolean(project && buildings === 0);
  // The console: five lines unless the lesson asks for more, and the lab grows by the difference.
  const outHeight = Math.round(CONSOLE_FRAME + CONSOLE_LINE * Math.max(3, Math.min(30, consoleLines ?? (numbers ? 8 : 5))));
  const strips = (chipRow ? CHIPS_HEIGHT : 0) + (ghosts > 0 ? CHIPS_HEIGHT : 0) + recorderHeight(lanes, kind);
  // A state diagram sits beside the picture where the lab is wide, and under it where it is not. Under it, the lab
  // grows by the diagram's height; beside it, only by what the diagram is taller than the picture's own room.
  const diagram = machine ? machineHeight(machine) : 0;
  // An arm's joint-space square goes where a diagram would, and is no taller than the picture's own room; the bars of its joints are a row under the picture.
  const square = beside === "joint-space" && !machine;
  // A rover with the arm has the arm's side view beside its building, or under it: there the lab grows by its height, and by a little more for the building.
  const carriesArm = kind === "rover" && hasMountedArm(base as RoverScene);
  const more = carriesArm ? { under: ARM_PANEL_HEIGHT + 60, wide: BUILDING_ROOM - PICTURE_ROOM } : besideHeight(square || beside !== "joint-space" ? beside : undefined);
  const wider = Math.max(0, diagram - PICTURE_ROOM) + more.wide;
  const extras = strips + (outHeight - 156);
  const paneHeight = Math.min(height ?? DEFAULT_HEIGHT, 340) + strips + diagram + more.under;
  // One column wide, a program that is only there to be read gets a pane as tall as its code: three lines do not sit in
  // a tall empty box. Never taller than the usual pane, where a long program scrolls, and never shorter than three lines.
  // The run log sits under the code and brings its own height with it.
  const codeHeight = readOnly && file === "main" ? `min(${paneHeight}px, ${heightToRead(starter)})` : `${paneHeight + (logged ? LOG_HEIGHT : 0)}px`;
  const vars = {
    // With no picture beside it, the code decides: short programs do not sit in a tall empty box.
    "--lab-height": numbers && height === undefined ? `clamp(${Math.max(NUMBERS_HEIGHT[0], outHeight + strips)}px, ${heightToRead(starter)}, ${Math.max(NUMBERS_HEIGHT[1], outHeight + strips)}px)` : `${height ?? DEFAULT_HEIGHT + extras + wider}px`,
    "--lab-tall": `${(height ?? DEFAULT_HEIGHT + extras) + diagram + more.under}px`,
    "--pane-height": `${paneHeight}px`,
    "--code-height": codeHeight,
    "--out-height": `${outHeight}px`,
    "--log-height": `${LOG_HEIGHT}px`,
    "--bars-height": `${more.under}px`,
  } as CSSProperties;
  const hasText = children != null && children !== false;
  // Beside the file's name: that it cannot be changed here, and in a lab that opens with another lab's program, whose it is.
  const whose = program && awake && file === "main" && (readOnly || !dirty) ? (own ? "Your program" : "The course's program") : "";
  const fixed = phone && file === "main" && hasBlanks ? "Fill in the blanks" : readOnly || file === "solution" || phone ? "Read only" : "";
  const tag = file === "toolbox" ? "" : whose && readOnly ? `${whose}, read only` : whose || fixed;
  // Three tabs fill the row over the code, beside a wide picture most of all: the words after them give way.
  const crowded = solutionOpen && solution !== undefined && Boolean(toolbox);

  return (
    <section
      ref={root}
      // A page has several labs, and a list of landmarks that all say the same is no use: the lab's own id says which.
      aria-label={`Code lab: ${id.replace(/[-_]+/g, " ")}`}
      className={cn("@container/lab not-prose w-full min-w-0 text-base text-ink", className)}
      style={vars}
      data-codelab={id}
      data-kind={kind}
      data-phase={phase}
      data-status={outcome?.status ?? ""}
      data-passed={passed ? "true" : "false"}
      data-target={target}
      data-failed-runs={failedRuns}
      data-compute-ms={computeMs}
      data-hints={open}
      data-phone={phone ? "true" : "false"}
    >
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        {(hasText || hints.length > 0) && (
          <div className="flex flex-col gap-3 border-b-2 border-line px-4 py-3.5 @3xl/lab:px-5">
            {hasText && (
              // The lesson's own prose styles, a size down: these are instructions, not the main text.
              <div className="prose" style={{ fontSize: "0.9375rem", lineHeight: 1.55 }}>
                {children}
              </div>
            )}
            {hints.length > 0 && <Hints hints={hints} open={open} onOpen={openHint} />}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b-2 border-line px-3 pb-3 pt-2.5">
          {lock.locked ? (
            // The whole sentence where there is room for it; the lab's status line says it in full either way.
            <Button variant="primary" size="sm" disabled data-lab-run data-locked>
              <Lock className="size-3.5" strokeWidth={2.5} />
              <span className="@max-3xl/lab:hidden">{lock.reason}</span>
              <span className="@3xl/lab:hidden">Predict first</span>
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={runCode} data-lab-run>
              <Play className="size-3.5 fill-current" strokeWidth={2.5} />
              Run code
            </Button>
          )}
          {project && onSim && (
            // The project's own run: new worlds, and the only run that passes the lab.
            <Button variant="secondary" size="sm" onClick={() => run(true)} disabled={lock.locked} data-lab-project>
              <Flag className="size-3.5" strokeWidth={2.5} />
              {project.label}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => lab.stop()} disabled={!busy} aria-label="Stop" data-lab-stop>
            <Square className="size-3 fill-current" strokeWidth={2.5} />
            <span className="@max-sm/lab:hidden">Stop</span>
          </Button>
          <Status
            lab={lab}
            timed={!numbers}
            maxTime={world.maxTime ?? (onSim && projectRun ? projectRun.maxTime : undefined) ?? maxTime}
            checks={shownChecks.length}
            project={project?.label}
            starting={starting}
            ranFile={ranFile}
            saves={readOnly ? undefined : saves}
            notice={said}
            locked={lock.locked}
            className="order-last basis-full @3xl/lab:order-none @3xl/lab:ml-1.5 @3xl/lab:flex-1 @3xl/lab:basis-0"
          />
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {realism && onSim && (
              <span data-lab-realism={realism.on ? "on" : "off"}>
                <Switch checked={realism.on} onChange={realism.set} disabled={busy} className="min-h-8 gap-2 pr-0 text-[0.8125rem] font-bold" label={<span className="whitespace-nowrap">{realism.label}</span>} />
              </span>
            )}
            {robot && (
              <Segmented<RunTarget>
                size="sm"
                aria-label="Where the code runs"
                value={target}
                onChange={(next) => lab.setTarget(next)}
                options={[
                  { value: "sim", label: "Simulator", disabled: busy },
                  { value: "hardware", label: "Robot", disabled: busy },
                ]}
              />
            )}
            {!numbers && (
              <Segmented
                size="sm"
                aria-label="Show the code or the simulation"
                className="@3xl/lab:hidden"
                value={pane}
                onChange={setPane}
                options={[
                  { value: "code", label: "Code" },
                  { value: "sim", label: target === "hardware" ? "Robot" : "Simulation" },
                ]}
              />
            )}
          </div>
        </div>

        <div
          className={cn(
            "@3xl/lab:grid @3xl/lab:grid-cols-2",
            // With a diagram the picture's side takes more of the width, since it holds two things; and between the two
            // widths, where the diagram goes under the picture, the lab is taller by the diagram.
            machine || square || carriesArm ? "@3xl/lab:h-(--lab-tall) @5xl/lab:h-(--lab-height) @5xl/lab:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "@3xl/lab:h-(--lab-height) @5xl/lab:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]",
          )}
        >
          <div ref={codePane} className={cn("flex h-(--code-height) min-w-0 scroll-mt-24 flex-col @3xl/lab:h-auto @3xl/lab:min-h-0 @3xl/lab:border-r-2 @3xl/lab:border-line", pane !== "code" && !numbers && "@max-3xl/lab:hidden")} data-lab-code-pane>
            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line pl-3 pr-1.5">
              {(solutionOpen && solution !== undefined) || toolbox ? (
                <div role="tablist" aria-label="Files" className="-ml-1.5 flex items-center gap-0.5">
                  <FileTab active={file === "main"} onSelect={() => setFile("main")}>
                    main.py
                  </FileTab>
                  {solutionOpen && solution !== undefined && (
                    <FileTab active={file === "solution"} onSelect={() => setFile("solution")}>
                      solution.py
                    </FileTab>
                  )}
                  {toolbox && (
                    <FileTab active={file === "toolbox"} onSelect={() => setFile("toolbox")} name="toolbox">
                      <Wrench className="mr-1 inline size-3.5 align-[-0.15em] @max-md/lab:hidden" strokeWidth={2.25} />
                      Toolbox
                    </FileTab>
                  )}
                </div>
              ) : (
                <span className="font-mono text-xs font-medium text-ink-2">main.py</span>
              )}
              {tag && !crowded && (
                // A phone has no room for this beside two tabs and the solution's button. The blanks are plain to see.
                <span className={cn("truncate rounded-xs bg-sunken px-1.5 py-0.5 text-2xs font-bold text-ink-3", toolbox && solution !== undefined && "@max-md/lab:hidden")} data-lab-tag>
                  {tag}
                </span>
              )}
              <div className="ml-auto flex items-center gap-0.5">
                {solution !== undefined && (
                  <SolutionButton
                    unlocked={unlocked}
                    open={solutionOpen}
                    short={crowded}
                    failedRuns={failedRuns}
                    onToggle={() => {
                      setSolutionOpen(!solutionOpen);
                      setFile(solutionOpen ? (file === "toolbox" ? "toolbox" : "main") : "solution");
                    }}
                  />
                )}
                {!readOnly && <RestoreButton disabled={!dirty} onRestore={restore} />}
              </div>
            </div>
            {phone ? (
              <PhoneCode
                key={docVersion}
                ref={phoneCode}
                className={cn("flex-1", file !== "main" && "hidden")}
                doc={doc}
                starter={starter}
                choices={blankChoices}
                ranCode={ranCode}
                errorLine={editorError?.line}
                onChange={changed}
                label="main.py, Python code"
              />
            ) : (
              <CodeEditor
                ref={mainEditor}
                className={cn("flex-1", file !== "main" && "hidden")}
                initialDoc={starter}
                kind={kind}
                label="main.py, Python code"
                readOnly={readOnly}
                onChange={changed}
                onRun={runCode}
                error={editorError}
              />
            )}
            {solutionOpen && solution !== undefined && (
              <CodeEditor key={solution} className={cn("flex-1", file !== "solution" && "hidden")} initialDoc={solution} kind={kind} label="solution.py, Python code" readOnly onRun={runCode} />
            )}
            {toolbox && file === "toolbox" && <ToolboxPane className="flex-1" toolbox={toolbox} course={courseToolbox} kind={kind} canEdit={!narrow && !readOnly} errorAt={ranFile === "main" ? outcome?.error?.toolbox : undefined} />}
            {logged && <RunLog rows={logRows} names={log} onRestore={restoreRow} current={valuesNow} className="h-(--log-height) shrink-0" />}
          </div>

          {numbers ? (
            // No robot, so no picture: the console has this side to itself, and on a phone the place under the code.
            <div className="flex min-w-0 flex-col @max-3xl/lab:border-t-2 @max-3xl/lab:border-line @3xl/lab:min-h-0">
              <ConsolePanel lab={lab} onGoToLine={goToLine} className="h-(--out-height) shrink-0 @3xl/lab:h-auto @3xl/lab:min-h-0 @3xl/lab:flex-1" />
              {cases && <VariantChips lab={lab} worlds={inView} />}
            </div>
          ) : (
            <div className="flex min-w-0 flex-col @3xl/lab:min-h-0">
              <div ref={simPane} className={cn("flex h-(--pane-height) min-h-0 scroll-mb-32 scroll-mt-20 flex-col @3xl/lab:h-auto @3xl/lab:flex-1", pane !== "sim" && "@max-3xl/lab:hidden")}>
                <div className="flex h-10 shrink-0 items-center gap-3 border-b border-line px-3">
                  <span className="truncate text-[0.8125rem] font-bold text-ink @max-md/lab:[&:has(+*_[data-lab-crowded])]:hidden">{target === "hardware" ? "Robot" : scene.title}</span>
                  <div className="ml-auto flex items-center gap-4" data-lab-values>
                    <ViewportValues lab={lab} scene={scene} reads={reads} cover={cover} />
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 flex-col @5xl/lab:flex-row">
                  <div className={cn("relative min-h-0 min-w-0 flex-1", scene.kind === "motor" || target === "hardware" ? "bg-sunken" : "bg-stage")} data-lab-viewport>
                    <LabViewport lab={lab} scene={scene} reads={reads} cover={cover} />
                    {starting && (
                      <div className="fade-enter pointer-events-none absolute inset-x-0 top-3 flex justify-center">
                        <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-[0.8125rem] font-bold text-ink ring-[1.5px] ring-line">
                          <LoaderCircle className="size-4 animate-spin text-accent motion-reduce:animate-none" strokeWidth={2.5} />
                          Starting Python
                        </span>
                      </div>
                    )}
                    <Badges lab={lab} checks={shownChecks} high={carriesArm} />
                    {onSim && kind === "arm" && <BenchBadge lab={lab} />}
                  </div>
                  {square && isBench(scene) && <JointSpacePanel lab={lab} scene={scene} />}
                  {machine && onSim && <MachinePanel lab={lab} machine={machine} className="shrink-0 overflow-auto border-t border-line @5xl/lab:justify-center @5xl/lab:border-l @5xl/lab:border-t-0" />}
                </div>
                {(beside === "speed" || beside === "effort") && <JointBars lab={lab} what={beside} className="h-(--bars-height) shrink-0 border-t border-line" />}
                {onSim && cases && !projectRun?.counted && <VariantChips lab={lab} worlds={inView} />}
                {onSim && ghosts > 0 && <GhostChips lab={lab} kind={kind} />}
                {onSim && <RecorderStrip lab={lab} lanes={lanes} scene={scene} states={machine} within={allowed} />}
                <Transport lab={lab} onCopyLink={onSim ? copyReplayLink : undefined} />
              </div>
              <OutputPanel lab={lab} onGoToLine={goToLine} className="h-(--out-height) shrink-0" />
            </div>
          )}
        </div>

        {project && buildings > 0 && onSim && (
          <ProjectReport
            ref={reportPane}
            lab={lab}
            project={project}
            count={buildings}
            kept={keptReport}
            stale={reportStale}
            scene={base}
            locked={lock.locked}
            onPlay={watchBuilding}
            onNew={() => run(true, true)}
          />
        )}
        {(checks.length > 0 || shownChecks.length > 0 || Boolean(project?.checks?.length) || worlds.some((one) => one.checks?.length)) && (
          <ChecksPanel
            lab={lab}
            checks={shownChecks}
            scene={scene}
            caseLabel={onSim && cases ? world.label : ""}
            noun={onSim && projectRun ? projectRun.noun : undefined}
            practiceFor={practice ? project?.label : undefined}
            readOnly={readOnly || watched}
            // One column wide and showing the picture: after a miss, the checks are where the learner is reading, so the way back to the code goes there.
            toCode={pane === "sim" && !numbers && !readOnly ? { label: phone && !hasBlanks ? "See the code" : "Edit the code", go: backToCode } : undefined}
          />
        )}
        {/* In the page from the start and hidden by the screen's width, not the lab's, so nothing moves when the page wakes up. */}
        {!readOnly && <LaptopStrip className="min-[640px]:hidden" makeLink={() => shareLink(window.location.href, id, doc.value)} onEditHere={editHere ? undefined : () => setEditHere(true)} />}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Pieces of the frame                                                       */
/* -------------------------------------------------------------------------- */

/** One line that says what the lab is doing right now. */
function Status({
  lab,
  timed,
  maxTime,
  checks,
  project,
  starting,
  ranFile,
  saves,
  notice,
  locked,
  className,
}: {
  lab: LabController;
  /** The run has a clock worth quoting. A program with no robot does not. */
  timed: boolean;
  maxTime: number;
  checks: number;
  /** A lab with a project: what its button says, for the line after practice goes well. */
  project?: string;
  starting: boolean;
  ranFile: "main" | "solution" | "earlier";
  /** Functions a passing run puts in the toolbox, for the line that says so. */
  saves?: string[];
  notice: Notice | null;
  locked: boolean;
  className?: string;
}) {
  const phase = useLab(lab, (l) => l.phase);
  const outcome = useLab(lab, (l) => l.outcome);
  const result = useLab(lab, (l) => l.result);
  const practice = result?.run === "practice";
  const passed = (result?.passed ?? false) && !practice;
  const robot = useLab(lab, (l) => l.target === "hardware");
  // A run in many worlds is worked out one world at a time: say which one Python has got to.
  const working = useLab(lab, (l) => (l.phase === "live" && l.takes.length > 1 && (l.project !== null || l.takes.length > 3) && l.progress.done < l.takes.length ? l.progress.done + 1 : 0));
  const noun = useLab(lab, (l) => l.project?.noun ?? "Case");
  const total = useLab(lab, (l) => l.takes.length);
  const python = useRuntimeStatus();
  const kept = passed && result && !result.usedSolution ? (saves ?? []).filter((name) => result.saved?.[name]) : [];

  let tone = "text-ink-3";
  let icon: ReactNode = null;
  let text: ReactNode = null;

  if (notice && phase !== "starting" && phase !== "live") {
    // Something the lab has to say about the last thing the learner did.
    icon = <NoticeIcon kind={notice.kind} />;
    text = <CodeText text={notice.text} />;
    tone = "text-ink";
  } else if (phase === "starting") {
    if (starting) {
      icon = <LoaderCircle className="size-4 animate-spin text-accent motion-reduce:animate-none" strokeWidth={2.5} />;
      text = "Starting Python. The first run takes a few seconds.";
      tone = "text-ink-2";
    }
  } else if (phase === "live") {
    icon = <span className="mx-0.5 block size-2 rounded-full bg-accent" />;
    text = robot ? "Running on the robot" : ranFile === "solution" ? "Running solution.py" : ranFile === "earlier" ? "Running the program these were made with" : "Running";
    if (working > 0) text = `${text}. ${noun} ${working} of ${total}`;
    tone = "text-ink-2";
  } else if (phase === "ended" && kept.length > 0) {
    // A lab that saves functions: the pass is the moment they go into the toolbox.
    icon = <Check className="size-4" strokeWidth={3} />;
    // One line on a phone holds one name.
    text = (
      <>
        <span className={kept.length > 1 ? "@max-md/lab:hidden" : undefined}>
          <CodeText text={`Passed. ${callList(kept)} ${kept.length === 1 ? "is" : "are"} in your toolbox now.`} />
        </span>
        {kept.length > 1 && <span className="@md/lab:hidden">Passed. {kept.length} functions are in your toolbox now.</span>}
      </>
    );
    tone = "text-green";
  } else if (phase === "ended" && outcome) {
    if (outcome.error && outcome.status !== "stopped") {
      icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
      text = outcome.error.title;
      tone = "text-red";
    } else if (outcome.status === "stopped") {
      text = timed ? `Stopped at ${lab.duration.toFixed(2)} s` : "Stopped";
      tone = "text-ink-2";
    } else if (result?.variants && result.variants.some((one) => !one.unjudged)) {
      // Several cases: the line counts them. What happened in each is on its chip and in the checks below.
      // A case that is only there to watch is not one of them.
      const counted = result.variants.filter((one) => !one.unjudged);
      const good = counted.filter((one) => one.passed).length;
      if (passed) {
        icon = <Check className="size-4" strokeWidth={3} />;
        text = casesPassed(good, counted.length, result.run === "project" ? noun : undefined);
        tone = "text-green";
      } else if (practice && result.passed) {
        // Practice went well. The lab itself is passed by its project.
        icon = <Check className="size-4 text-green" strokeWidth={3} />;
        text = `${casesPassed(good, counted.length)}. Now press ${project ?? "the project button"}.`;
        tone = "text-ink";
      } else {
        text = casesMissed(good, counted.length, result.run === "project" ? noun : undefined);
        // A check no case may fail did not hold: say in how many cases, since the count alone can read as a pass. When it
        // was one case, and all that stood in the way, name the case and what happened in it.
        const broke = result.broken?.[0];
        if (broke && result.enough && result.broken?.length === 1) text = `${text} ${broke.world === "" ? "" : `${broke.world}: `}${broke.check.short ?? broke.check.message}.`.replace(/\.\.$/, ".");
        else if (broke) text = `${text} ${brokenLine(result.broken, result.run === "project" ? noun : undefined)}`;
        tone = "text-ink-2";
      }
    } else {
      // With checks the tick means "passed"; without any, finishing is all there is to do.
      const limit = outcome.status === "time-limit";
      const held = outcome.checks.filter((check) => check.pass).length;
      // A run that ended at the bottom of the stairs did not finish: say what ended it.
      const fall = lab.recording?.falls[0];
      // A program that never sleeps takes no time: there is no number to quote.
      const took = timed && outcome.programTime >= 0.005 ? ` in ${outcome.programTime.toFixed(2)} s` : "";
      const time = fall ? `Fell down the stairs at ${fall.t.toFixed(1)} s` : limit ? `Stopped at the ${maxTime} s time limit` : `Finished${took}`;
      if (passed && checks > 0) {
        icon = <Check className="size-4" strokeWidth={3} />;
        text = limit ? `Passed. ${time}.` : `Passed${took}`;
        tone = "text-green";
      } else if (practice && result?.passed && checks > 0) {
        icon = <Check className="size-4 text-green" strokeWidth={3} />;
        text = `Every check passed. Now press ${project ?? "the project button"}.`;
        tone = "text-ink";
      } else if (checks > 0 && !robot) {
        text = `${time}. ${held} of ${checks} ${checks === 1 ? "check" : "checks"} passed.`;
        tone = "text-ink-2";
      } else {
        icon = limit || fall ? null : <Check className="size-4 text-green" strokeWidth={3} />;
        text = time;
        tone = "text-ink-2";
      }
    }
  } else if (python === "failed") {
    icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
    text = "Python could not load. Check your connection and reload the page.";
    tone = "text-red";
  } else if (locked) {
    // Said before anything about Python loading: it is what the learner is waiting on, not the lab.
    text = "The code runs once you have made your prediction.";
  } else if (python === "loading") {
    icon = <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={2.5} />;
    text = "Getting Python ready";
  } else {
    text = <RunKeys does="runs the code" ready="Ready to run" />;
  }

  return (
    <StatusLine icon={icon} tone={tone} notice={notice?.kind} saved={kept.length > 0 ? kept.join(" ") : undefined} className={className}>
      {text}
    </StatusLine>
  );
}

/** How long the picture says that the rover was picked up, s of the run. */
const PICKED_UP_SECONDS = 2.5;

/**
 * The verdicts that belong on the picture itself, at the moment they become true: the rover has gone over the edge
 * of the floor, it has been stuck for as long as a `never-stuck` check allows, or it is pressed against something
 * right now. One at a time, the gravest first.
 */
function Badges({ lab, checks, high }: { lab: LabController; checks: readonly CheckSpec[]; /** At the top of the picture, where something else has the bottom of it. */ high?: boolean }) {
  const place = high ? "bottom-auto top-3" : undefined;
  const rover = useLab(lab, (l) => l.target === "sim" && l.recording?.layout?.kind === "rover");
  const fell = useLab(lab, (l) => {
    const fall = l.recording?.falls[0];
    return fall !== undefined && l.t >= fall.t - 1e-6 ? fall.t : -1;
  });
  // The moment a `never-stuck` check gave up on the run in the picture, once the results are out.
  const stuck = useLab(lab, (l) => {
    if (l.phase !== "ended") return false;
    const failed = l.recording?.outcome?.checks.find((check) => !check.pass && checks[check.index]?.type === "never-stuck");
    return failed !== undefined && l.t >= failed.at - 1e-6;
  });
  const bumper = useLab(lab, (l) => (l.target === "sim" && l.recording?.layout?.kind === "rover" ? (l.recording.rover(l.t)?.bumper ?? false) : false));
  // Set down somewhere else: said for a moment, since the picture has just jumped.
  const carried = useLab(lab, (l) => l.target === "sim" && (l.recording?.pickups.some((one) => l.t >= one.t - 1e-6 && l.t < one.t + PICKED_UP_SECONDS) ?? false));
  if (!rover) return null;
  if (fell >= 0) return <StageBadge tone="red" className={place}>Fell down the stairs at {fell.toFixed(1)} s</StageBadge>;
  if (stuck) return <StageBadge tone="red" className={place}>Stuck</StageBadge>;
  if (carried) return <StageBadge className={place}>Picked up and set down</StageBadge>;
  return bumper ? <StageBadge tone="red" className={place}>Collision</StageBadge> : null;
}
