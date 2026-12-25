/**
 * Types shared by the worker, the main-thread runtime and the code lab UI.
 * Everything here is plain data, so it can cross postMessage and be written by hand in MDX.
 */
import type { Vec2 } from "@/lib/math/vec";
import type { Behaviour, MotorParams, Pose, RoverNoise, RoverParams, World } from "@/lib/sim";
import type { ArmPart, ItemColour, ItemKind } from "@/lib/sim/bench-arm";
import type { Feed } from "@/lib/sim/bench-sim";
import type { RunFacts, SearchPlan, Settings } from "@/lib/sim/reward-search";
import type { Decor } from "@/lib/sim/buildings";
import type { Station } from "@/lib/sim/stations";
import type { ToolboxEntry } from "./toolbox";

/** The robots a lab can be about. */
export type LabKind = "rover" | "arm" | "motor";
/** What a code lab's program is about: one of the robots, or numbers alone (`kind="python"`: no robot, no stage). */
export type ProgramKind = LabKind | "python";

/**
 * A rover's imperfections: each by its number, or one of the course's three realistic rovers by name (`REALISTIC` in
 * the simulator), which is its tyres, its slip and its drifting gyro. Its slip on a run also comes from the seed.
 */
export type NoiseInput = RoverNoise | "realistic-1" | "realistic-2" | "realistic-3";

/**
 * A rover other than the scene's: changes to it, or one of the course's by name. "cargo" carries a full crate
 * (`CARGO`). "arm" carries chapter 9's arm, for a scene with stations.
 */
export type RoverInput = Partial<RoverParams> | "cargo" | "arm";

/** The region a viewport shows, in metres. */
export type SceneView = { x: [number, number]; y: [number, number] };

/* -------------------------------------------------------------------------- */
/*  Scenes                                                                    */
/* -------------------------------------------------------------------------- */

/** A box somebody puts down part-way through a run: when, s, and where its middle is and how big it is, m. */
export type AppearingBox = { at: number; x: number; y: number; w: number; h: number };

/** Something standing on a piece of furniture: drawn, and nothing the rover can run into or sense. `size` is its side, m. */
export type SceneItem = { id: string; x: number; y: number; size: number; label?: string };

export type RoverScene = {
  kind: "rover";
  title: string;
  world: World;
  /** Defaults to the world's bounds. */
  view?: SceneView;
  /** Grid spacing in metres. Defaults to 0.1. */
  grid?: number;
  /** Changes to the reference rover. */
  rover?: Partial<RoverParams>;
  /** Put the package on the rover: slower wheels, a slower response, and a box drawn on top. */
  payload?: boolean;
  /** Rays in the 360° scanner. 0 or missing means this rover has no scanner and robot.scan() raises. */
  scanner?: number;
  noise?: RoverNoise;
  /** The rover has its pen down: the path of its centre is drawn as a solid ink line. For labs that draw a shape. */
  pen?: boolean;
  /**
   * What the lab's picture shows of the rover's sensors. Left out, the distance sensor's beam and its Range readout
   * appear when the program reads `robot.range()`, and the Heading readout when it reads `robot.heading()`.
   * `true` shows one whatever the program does; `false` hides it. `coverage` tints the floor the rover has been
   * over and adds a "Covered" readout: on by itself in a lab with a `coverage` check, off otherwise.
   */
  show?: { range?: boolean; heading?: boolean; coverage?: boolean };
  /** A tape track's own numbers, on scenes that are one: where a lap starts, how far round it is, its par. Laps are counted on these. */
  track?: SceneTrack;
  /** A shove: at time `t` (s) the rover's heading jumps by `angle` (rad, positive to the left) without its centre moving. The gyro reads the change. */
  knock?: { t: number; angle: number };
  /**
   * The rover is set down at random (`start: "random"` in a lab's scene): `world.start` is where, drawn from the
   * run's seed on open floor. The program is not told, so `task.start` is an error.
   */
  randomStart?: true;
  /**
   * Somebody lifts the rover at `at` s and sets it down at `to`, or, left out, on open floor somewhere at random from
   * the run's seed (`random` marks one that was drawn). The encoders do not count the move and the gyro feels the turn.
   */
  pickup?: { at: number; to?: Pose; random?: true };
  /** The lesson gives the program a map of the room, in cells this many metres across: `task.map`, `task.cell` and `task.top_left`. */
  map?: { cell: number };
  /** Things on the furniture, such as the package on the flat's bookshelf (`shelf: true`). */
  items?: SceneItem[];
  /**
   * Where a rover's arm can work: the bookshelf with the package and the drop table, each with its dock. The program
   * reads them as `task.stations`. The furniture itself is in the world, as obstacles; the package is one of `items`.
   */
  stations?: Station[];
  /** Floors and rugs, for the picture of a building only. */
  decor?: Decor;
  /** Chapter 9's arm stands on the rover (`rover="arm"`), reaching out to its right. For a scene with stations. */
  arm?: boolean;
  /** The lesson drives: this built-in behaviour has the wheels, and the program's own drive commands are ignored. Set by the lab's `autopilot`. */
  autopilot?: Behaviour;
};

/** What a scene with a closed loop of tape knows about it. Plain data, made from a `Track` in `src/lib/sim/tracks.ts`. */
export type SceneTrack = {
  /** The tape's centre line in driving order, starting at the start point. */
  centre: Vec2[];
  /** Distance along the centre line to each of its points, m; one more entry than `centre`. */
  along: number[];
  /** The designed length of a lap, m. */
  length: number;
  /** The lap time to beat, s, on tracks that have one. */
  par?: number;
  /** A generated track: the seed that made it. */
  seed?: number;
};

export type ArmObject = { id: string; x: number; y: number; r: number; label?: string; tone?: "blue" | "orange" | "violet" | "green" | "red" | "cyan" };
/** A round region of the table that objects are placed in. */
export type ArmZone = { id: string; x: number; y: number; r: number; label?: string };
/** A point the tool tip has to touch. Reached when the tip comes within `r`. */
export type ArmTarget = { id: string; x: number; y: number; r: number; label?: string };

/** The older arm, seen from above on a table top (`reach-targets`, `pick-and-place`). The course's own arm is `BenchScene`. */
export type ArmScene = {
  kind: "arm";
  title: string;
  /** Link lengths, m. */
  links: number[];
  /** Joint limits, rad. */
  limits: [number, number][];
  /** Joint angles at the start, rad. */
  start: number[];
  /** Fastest a joint can turn, rad/s. Defaults to 2. */
  jointSpeed?: number;
  /** How close the tip must be to an object's centre to pick it up, m. Defaults to the object's radius plus 1 cm. */
  gripRange?: number;
  objects: ArmObject[];
  zones: ArmZone[];
  targets: ArmTarget[];
  view: SceneView;
};

/**
 * Chapter 9's arm, in an upright plane beside a table and seen from the side (`arm-bench`, `sorting-bench`): the same
 * machine `<ArmExplorer>` and `<GripLab>` show, run by `BenchSim`. Metres from the shoulder, x to the right, y up.
 */
export type BenchScene = {
  kind: "arm";
  /** Which bench it is. A scene has this and an `ArmScene` does not: see `isBench`. */
  bench: "arm-bench" | "sorting-bench";
  title: string;
  /** Joint angles at the start, rad: the shoulder's from level, the elbow's from the line of the upper arm. Straight up, [π/2, 0], unless told otherwise. */
  start?: [number, number];
  /** A yellow target for the hand, in the air: [x, y]. The checks call it "pad". */
  pad?: [number, number];
  /** What stands on the table: each a kind, a colour (red unless told otherwise) and where its middle is along the table. */
  items?: { kind: ItemKind; colour?: ItemColour; x: number }[];
  /** An item in the fingers from the start, gripped 1 cm above its bottom. */
  holding?: ItemKind;
  /** `sorting-bench` only: what the feeder brings, one item at a time. `count` items (10) drawn from `seed`; the `bottle`-th, counting from 1, is a bottle lying on its side instead. */
  feed?: Feed;
  /** The part of the bench the picture shows. */
  view: SceneView;
};

export type MotorScene = {
  kind: "motor";
  title: string;
  /** What the lab is about: holding an angle or holding a speed. Decides what the plot shows. */
  mode: "position" | "speed";
  params?: Partial<MotorParams>;
  /** The value the learner is asked to reach (rad or rad/s). Drawn as the reference line. */
  target: number;
  /** What the reference line is called on the plot. Defaults to "Target". `false` leaves the line out, for a lab that asks the learner to read the value off the plot. */
  targetLabel?: string | false;
  /** Half-width of the band drawn around the target. */
  tolerance?: number;
  /** Seconds of plot to show before the run has any data. Defaults to 4. */
  duration?: number;
  /**
   * "weight" draws a mass hanging from the shaft, for scenes with a constant load. "spool" draws the package lift:
   * the motor winds a cord onto a 2 cm spool and a platform rises beside a ruler, with a package on it when the
   * scene has a load.
   */
  visual?: "dial" | "weight" | "spool";
  /**
   * Say the angle another way, wherever the lab speaks about it: the lift's `{ name: "height", unit: "cm", scale: 2 }`
   * turns 5 rad into "10 cm" on the plot, in the readout, in the checks' sentences and in what `measure` hands back.
   * The program still reads radians from `motor.angle()`. A scene in "position" mode only.
   */
  shown?: MotorShown;
  /**
   * Shade the gap between the line and the target on the plot, in the colour of an error: what is still missing,
   * for as long as it is missing. A scene in "position" mode only.
   */
  shade?: boolean;
};

/** How a motor scene says its angle: what it is called, in which unit, and how many of that unit one radian is. */
export type MotorShown = { name: string; unit: string; scale: number };

/** How a scene says its motor's angle, when it says it another way. Only a motor scene in "position" mode can. */
export function motorShown(scene: Scene | undefined): MotorShown | undefined {
  return scene?.kind === "motor" && scene.mode === "position" ? scene.shown : undefined;
}

/** Where a program with no robot runs: nowhere. It has a title so that whatever names a scene still can. */
export type PythonScene = { kind: "python"; title: string };

export type Scene = RoverScene | ArmScene | BenchScene | MotorScene | PythonScene;

/** True for an arm scene that is the bench seen from the side, not the older arm seen from above. */
export function isBench(scene: Scene | undefined): scene is BenchScene {
  return scene?.kind === "arm" && "bench" in scene;
}

/**
 * What a lesson author may pass as `scene`: the name of a preset, or an object.
 * An object starts from `base` (a preset name, or the plainest preset of that kind) and overrides parts of it.
 * For rover scenes the parts of the world (bounds, obstacles, tapes, goals, start, walled) may be given at the top level.
 */
export type SceneInput =
  | string
  | (Partial<Omit<RoverScene, "kind" | "world" | "rover" | "randomStart" | "noise" | "map" | "arm">> &
      Partial<Omit<World, "start">> & {
        start?: Pose | "random";
        noise?: NoiseInput;
        base?: string;
        world?: Partial<World>;
        rover?: RoverInput;
        /** Boxes put down while the program runs. They replace any the scene already had; `[]` takes those away. */
        appear?: AppearingBox | AppearingBox[];
        /** The flat only (`plan-flat`): the package on the bookshelf's bottom shelf, and the goal "shelf" beside it. */
        shelf?: boolean;
        /** Give the program a map of this room: `true` for cells of 0.10 m. */
        map?: boolean | { cell: number };
      })
  | (Partial<Omit<ArmScene, "kind">> & { base?: string })
  | (Partial<Omit<BenchScene, "kind" | "bench">> & { base?: string })
  | (Partial<Omit<MotorScene, "kind">> & { base?: string });

/**
 * One of several worlds the same program is run in (`variants` on a code lab).
 * Everything but the label is optional: what is left out is the lab's own.
 */
export type LabVariant = {
  /** Names the case on its chip: "Wall at 1.0 m". Start it with a capital. May be left out when the case has a `call`. */
  label?: string;
  /** A scene name, or an object. An object without `base` changes the lab's own scene, not the plainest preset. */
  scene?: SceneInput;
  /** Rover only: changes to the rover itself, on top of the scene's, or a rover by name. */
  rover?: RoverInput;
  /** Rover only: imperfections, on top of the scene's and the lab's: `{ wheelBias: 0.006 }`, or "realistic-1". */
  noise?: NoiseInput;
  /** Rover only: put the package on the rover (true) or take it off (false). */
  payload?: boolean;
  /** Seeds the simulator's noise and Python's `random` module for this case. */
  seed?: number;
  /**
   * One line of Python this case ends the program with, such as `approach(0.25)`: the same function, tried with
   * different arguments. It replaces whatever follows the program's `# Try it` comment line.
   */
  call?: string;
  /**
   * This case is judged by these checks instead of the lab's. `[]` plays the case and shows its chip but does not
   * judge it: it cannot fail, and it does not count toward `require`.
   */
  checks?: CheckSpec[];
  /** This case's own cap on simulated seconds, in place of the lab's `maxTime`. */
  maxTime?: number;
  /** Rover only: a shove part-way through. See `RoverScene.knock`. */
  knock?: { t: number; angle: number };
};

/** A variant with everything worked out: what the worker runs and the page draws. */
export type LabWorld = {
  /** Empty for a lab without variants. */
  label: string;
  scene: Scene;
  noise?: RoverNoise;
  seed?: number;
  /** See `LabVariant.call`. */
  call?: string;
  /** See `LabVariant.checks`. Left out, the lab's checks judge this world. */
  checks?: CheckSpec[];
  /** See `LabVariant.maxTime`. */
  maxTime?: number;
};

/**
 * Something the lab says about a run beyond its checks: a hint at a likely mistake, or a remark on a run that passed.
 * `when` is a Python expression, evaluated as an `expr` check is (the learner's names, `sim`, and the program's text
 * as `sim.source`). When it is true the `text` is shown under the checks. In `text`, `{...}` is filled in as in an
 * f-string: "You divided by {len(readings)}".
 */
export type LabNote = {
  when: string;
  text: string;
  /**
   * Show it only on a run that did not pass ("fail"), only on one that did ("pass"), or on either (the default). A
   * program that stopped with an error is none of these, because its checks are not run: "error" is for that, and
   * there `when` and `text` can read `sim.error`, the kind of error ("IndexError", "Stuck").
   */
  on?: "fail" | "pass" | "error";
};

/* -------------------------------------------------------------------------- */
/*  Checks                                                                    */
/* -------------------------------------------------------------------------- */

type CheckBase = {
  /** Shown in the checks list. A sensible one is written for you when omitted. */
  label?: string;
  /** One line under the label before the run, saying what is wanted. Optional. */
  hint?: string;
  /**
   * Said when the check does not pass, in place of the lab's own sentence. For when the lesson has a better word for it.
   * `{value}` stands for the number the check measured ("0.31"; `{value:1}` for one decimal), `{cm}` for the same
   * number as centimetres ("3.5"; `{cm:0}` for none after the point) and `{time}` for when it
   * was decided ("3.2 s"), on checks that have them. In an `expr` check, `{...}` is filled in by Python as in an
   * f-string, so it can quote the learner's own values: "Your average was {round(average, 3)}".
   */
  fail?: string;
  /**
   * In a lab that lets some of its cases fail (`require`), this check has to hold in every case all the same.
   * "Pass 8 of the 10 rooms and fall in none" is `require: 8` with `{ type: "no-falls", always: true }`.
   * Where every case has to pass anyway it changes nothing.
   */
  always?: boolean;
};

export type CheckSpec =
  /** Rover: drive into a goal (or several). Arm: touch a target with the tip. */
  | (CheckBase & { type: "reach"; goal?: string; goals?: string[]; inOrder?: boolean; by?: number })
  /** Rover: finish at rest, with the wheels commanded to zero, inside a goal. */
  | (CheckBase & { type: "stopped-in"; goal: string })
  /** Rover: never press against a wall or obstacle. Arm on the bench: never touch the table, a bin or an item it is not gripping. */
  | (CheckBase & { type: "no-collisions" })
  /** The program ends by itself within this many seconds of simulated time. */
  | (CheckBase & { type: "finish-within"; seconds: number })
  /** Rover: distance travelled along the path, m. */
  | (CheckBase & { type: "distance"; min?: number; max?: number })
  /** Rover: heading at the end, rad, counter-clockwise from +x. Tolerance defaults to 0.15 rad. */
  | (CheckBase & { type: "final-heading"; angle: number; tolerance?: number })
  /** Something was printed. `matches` is a regular expression tested against each line. */
  | (CheckBase & { type: "console"; contains?: string; matches?: string })
  /** A signal gets within ±tolerance of the target by time `by` and stays there until the program ends. */
  | (CheckBase & { type: "settles"; signal: string; target: number; tolerance: number; by: number })
  /** A signal does not go past the target by more than `maxPercent` of the step it was asked to make. */
  | (CheckBase & { type: "overshoot"; signal: string; target: number; maxPercent: number; from?: number })
  /** A statistic of a signal lies in a range. */
  | (CheckBase & {
      type: "trace";
      signal: string;
      /** "std" is the spread: the standard deviation of the signal over the window. */
      stat: "final" | "max" | "min" | "mean" | "abs-max" | "std";
      min?: number;
      max?: number;
      near?: number;
      tolerance?: number;
      /** Only look at this time window, s. */
      after?: number;
      before?: number;
    })
  /** Arm: where the tip is at the end. Give a point, or the id of a target: "pad" is the bench's yellow one. */
  | (CheckBase & { type: "tip-at"; x?: number; y?: number; target?: string; tolerance?: number })
  /** Arm: an object lies inside a zone at the end and the gripper has let go of it. */
  | (CheckBase & { type: "placed"; object: string; zone: string })
  /** Escape hatch: a Python expression, evaluated in the learner's namespace with `sim` in scope. Truthy passes. */
  | (CheckBase & { type: "expr"; python: string; label: string; /** Said when it passes, in place of "Yes.", filled in as `fail` is: "Delivered at {sim.delivered_at:.1f} s." */ pass?: string })
  /**
   * Rover, on a track scene: drive `count` laps. A lap counts when the rover's centre crosses the start line in the
   * track's direction after going round the far half. With `maxLapTime`, each of those laps takes no longer than
   * that many seconds, or than the track's par ("par").
   */
  | (CheckBase & { type: "laps"; count: number; maxLapTime?: number | "par" })
  /**
   * Rover, in a scene with tape: the middle of the sensor bar is never more than 6 cm from the tape's centre line for
   * longer than `maxOff` seconds at a stretch (0.5 when left out).
   */
  | (CheckBase & { type: "stays-on-line"; maxOff?: number })
  /**
   * Rover: the line it draws follows an outline. Every point of its path lies within `tolerance` (m) of the outline,
   * every point of the outline within `tolerance` of the path (so sitting still or drawing half of it fails), and
   * with `closed` the outline's last corner joins its first and the run has to end within `tolerance` of its start.
   *
   * `shape` is the outline's corners in metres, or `{ variable: "corners" }`: a list of (x, y) pairs the learner's
   * own program defines. `frame` says where the numbers are measured from: "world", or "start" (the rover's first
   * position, x along its first heading, y to its left). Left out, corners written here are in the world and the
   * learner's are from the start. `messages` replaces the lab's sentence for one way of failing: the line strays
   * (`off`), part of the outline is never drawn (`missed`), the shape is not closed (`open`). In them `{distance}`
   * and `{time}` stand for "0.62 m" and "6.1 s".
   */
  | (CheckBase & {
      type: "trail-near";
      shape: [number, number][] | { variable: string };
      closed?: boolean;
      tolerance: number;
      frame?: "world" | "start";
      messages?: { off?: string; missed?: string; open?: string };
    })
  /** The program's `plot("state", text)`: each of these states was in charge at some time. */
  | (CheckBase & { type: "visited"; states: string[] })
  /**
   * The program's `plot("state", text)`: no more than `max` changes of state, counted from the start until the rover
   * reaches the goal named in `until`, or to the end of the run when there is no `until` or the goal is never reached.
   */
  | (CheckBase & { type: "state-changes"; max: number; until?: string })
  /** The program's `plot("state", text)`: it changed into `state` from another state no more than `max` times. */
  | (CheckBase & { type: "state-count"; state: string; max: number })
  /**
   * Rover: the share of the floor it can reach that its body has been over is at least `min` (0 to 1), by `by`
   * seconds or by the end of the run. The floor is a 5 cm grid; a cell counts once its centre has been under the body.
   */
  | (CheckBase & { type: "coverage"; min: number; by?: number })
  /** Rover: in every span of `window` seconds its centre gets at least `minMove` metres from where the span began. */
  | (CheckBase & { type: "never-stuck"; window: number; minMove: number })
  /** Rover, in a scene with `drops`: its centre never crosses onto floor that ends. */
  | (CheckBase & { type: "no-falls" })
  /**
   * Rover: the pose the program believes in (what it plots as `est_x`, `est_y` and `est_theta`) against the true one.
   * Every estimate it plotted has to be within `within` metres of the rover and, with `heading`, face within that
   * many radians of the way the rover faces. With `at`, only the last estimate plotted by that second is judged.
   */
  | (CheckBase & { type: "estimate"; within: number; heading?: number; at?: number });

export type CheckResult = {
  /** Index into the lab's `checks`. */
  index: number;
  label: string;
  pass: boolean;
  message: string;
  /** Simulated time at which the outcome was decided, for revealing it in step with playback. */
  at: number;
  /** A `trail-near` check: the outline the line was compared with, in world coordinates, for the picture. */
  outline?: { points: [number, number][]; closed: boolean };
  /** The check's result in a few words, for the run log: "settled by 2.0 s", "laps 11.7 s and 11.4 s". */
  short?: string;
  /** A number worth showing on a case's chip, pass or fail: an `estimate` check's gap, "3 cm". */
  gauge?: string;
};

/* -------------------------------------------------------------------------- */
/*  Run results                                                               */
/* -------------------------------------------------------------------------- */

export type TraceLine = { line: number; fn: string; source: string };

export type LabError = {
  /** The Python exception class, or a Setpoint-specific kind such as "NoSleep" or "Watchdog". */
  type: string;
  /** One short line: "NameError on line 7". */
  title: string;
  /** What happened and what to do, in plain language. */
  message: string;
  /** Python's own wording, when it adds something. */
  detail?: string;
  /** Line in the learner's program to mark, 1-based. */
  line?: number;
  /** 1-based column range on that line, when Python reports one. */
  column?: number;
  endColumn?: number;
  /** The call stack, learner's lines only, outermost first. */
  trace?: TraceLine[];
  /** The error is inside a toolbox function: its name, and the line of its own text. `line` is then where the program called it. */
  toolbox?: { name: string; line: number };
};

/**
 * How a run ended.
 * - ok: the program reached its last line.
 * - time-limit: it was still going when the simulated-time cap was reached. Not an error; checks still run.
 * - error: Python raised.
 * - killed: the watchdog ended it because it stopped calling sleep().
 * - stopped: the learner pressed Stop.
 * - unavailable: it could not start (Python failed to load, or the browser lacks a needed feature).
 */
export type RunStatus = "ok" | "time-limit" | "error" | "killed" | "stopped" | "unavailable";

export type RunOutcome = {
  status: RunStatus;
  error?: LabError;
  /** Empty when the run ended in a way that makes checking meaningless (error, killed, stopped). */
  checks: CheckResult[];
  /** Simulated seconds from the start to the program's last line. */
  programTime: number;
  /** A lab with `saves`: the text of each of those functions the program defines, ready for the toolbox. */
  saved?: Record<string, string>;
  /** The rover's sensors the program read at least once, by method name: "range", "heading", "encoders", "line", "scan". */
  used?: string[];
  /** The lab's notes whose `when` was true of this run. */
  notes?: string[];
  /** A lab with `log`: the value each of those top-level names had when the program ended. A name it never set is left out. */
  logged?: Record<string, LoggedValue>;
  /** True when this world was not judged: it had `checks: []`. */
  unjudged?: boolean;
  /** A run sorted by a report (`causes` in the request) that did not pass: the first thing that went wrong. */
  cause?: RunCause;
  /** A settings search: what it found. Missing when the reward could not be worked out. */
  found?: SearchFound;
};

/** A cause of failure the author names: Python on `sim`, as in a lab's notes (`sim.error` is the kind of error the program stopped on). */
export type ReportCause = { when: string; text: string };

/** What went wrong first in a failed run, in words other runs can share, and when, s. */
export type RunCause = { text: string; t: number };

/* -------------------------------------------------------------------------- */
/*  Settings searches (lesson 10.4)                                           */
/* -------------------------------------------------------------------------- */

/** How a program's `reward(s)` is written, as far as the lab's remarks on a search need to know. */
export type RewardShape = {
  /** A line that can never run, because the `return` on line `after` ends the function before it. */
  dead: number | null;
  after: number | null;
  /** How many `return` lines there are. */
  returns: number;
  /** The fields of `s` it reads. */
  uses: ("on_line" | "speed" | "turn" | "progress" | "error")[];
  /** The last `return` in it is one with the progress in it. */
  progress: boolean;
};

/** The best run of a search. */
export type SearchFound = {
  settings: Settings;
  score: number;
  /** Which round it came from and which run of it, counting from 0. */
  round: number;
  index: number;
  facts: RunFacts;
  /** The score as it grew during the run: what it had come to after each half second. */
  climb: number[];
  shape: RewardShape | null;
};

/** One round of a search, as soon as its runs are scored. */
export type SearchRound = {
  type: "round";
  runId: number;
  round: number;
  settings: Settings[];
  scores: number[];
  facts: RunFacts[];
  /** Where each rover went: x, y every 0.2 s, and where it ended. */
  ways: Float32Array[];
};

/** A logged variable's value: a number, a truth value or text. Anything else is logged as the text Python shows for it. */
export type LoggedValue = number | boolean | string;

export type LabResult = {
  /** The lab's `id`. */
  id: string;
  /** True when the program ran without an error and every check passed. With `variants`: in as many cases as `require` asks for. */
  passed: boolean;
  status: RunStatus;
  checks: CheckResult[];
  error?: LabError;
  /** Simulated seconds the program ran for. */
  time: number;
  /** The code that was run. */
  code: string;
  /** Runs of this lab that did not pass, including this one. */
  failedRuns: number;
  /** True when the code that ran was the provided solution, not the learner's own. */
  usedSolution: boolean;
  /** "sim" or "hardware". */
  target: RunTarget;
  /** How many hints the learner had open when this run ended. */
  hints: number;
  /**
   * Labs with `variants` only: how the program did in each case, in the order they were given.
   * `status`, `checks`, `error` and `time` above then describe the first case that did not pass (the first case, if all did).
   */
  variants?: VariantResult[];
  /** A lab with `saves`: the text of each of those functions as this program defines them. Kept in the toolbox when the run passed. */
  saved?: Record<string, string>;
  /** A lab with `log`: the logged variables as the program left them, in the case `checks` describes. */
  logged?: Record<string, LoggedValue>;
  /** What the lab's notes had to say about the case `checks` describes. */
  notes?: string[];
  /** The label of the case `checks` describes, in a lab with several. */
  world?: string;
  /** "project": a run of the lab's project (a race, ten rooms). "practice": an ordinary run of a lab that is passed by its project, which never passes the lab. */
  run?: "project" | "practice";
  /**
   * The checks marked `always` that did not hold, each with the case it failed in and the kind of check it is.
   * Set for a run that did not pass and had any.
   */
  broken?: { world: string; type: CheckSpec["type"]; check: CheckResult }[];
  /** With `broken`: as many cases passed as the lab asks for, so the broken checks are all that failed the run. */
  enough?: boolean;
};

export type VariantResult = {
  label: string;
  /** No error, and every check passed, in this case. */
  passed: boolean;
  /** This case had `checks: []`: it was played, not judged, and is not part of the lab's pass. */
  unjudged?: boolean;
  status: RunStatus;
  checks: CheckResult[];
  error?: LabError;
  time: number;
};

export type RunTarget = "sim" | "hardware";

/* -------------------------------------------------------------------------- */
/*  Recording: what the worker streams back                                   */
/* -------------------------------------------------------------------------- */

/** Fixed simulation step: 100 Hz. */
export const SIM_DT = 0.01;
/** The seed of a run that names none. */
export const DEFAULT_SEED = 7;

/**
 * Frame layouts (Float32, one frame per simulation step, frame i is at t = i * SIM_DT).
 * rover: x, y, theta, left, right, range, bumper, left command, right command (-1..1), line[0..n)
 * arm:   q[0..n), gripper (0 closed .. 1 open), held object index or -1, then x, y per object
 * bench: see `arm-bench.ts`, which writes and reads it. `items` is everything that can come onto the bench in the run, in the order it comes
 * motor: angle, speed, input
 */
export type FrameLayout =
  | { kind: "rover"; stride: number; lineSensors: number; /** A rover with an arm: where the arm's columns start (`arm-rover.ts` writes and reads them). */ arm?: number }
  | { kind: "arm"; stride: number; joints: number; objects: number }
  | { kind: "bench"; stride: number; items: { kind: ItemKind; colour: ItemColour; /** It comes from the feeder, so it is one to sort. */ fed: boolean }[] }
  | { kind: "motor"; stride: number };

export type RunEvent =
  | { t: number; k: "out"; stream: "stdout" | "stderr" | "system"; text: string }
  | { t: number; k: "goal"; id: string }
  | { t: number; k: "hit"; x: number; y: number }
  | { t: number; k: "led"; r: number; g: number; b: number }
  | { t: number; k: "beep"; hz: number; seconds: number }
  | { t: number; k: "scan"; x: number; y: number; theta: number; d: number[] }
  /** A lap of a track was finished at `t`: its number (1 for the first) and how long it took, s. */
  | { t: number; k: "lap"; lap: number; seconds: number }
  /** Something shoved the rover round by `angle` rad. */
  | { t: number; k: "knock"; angle: number }
  /** The rover's centre crossed onto floor that ends, here. The run stops. */
  | { t: number; k: "fall"; x: number; y: number }
  /** Somebody lifted the rover and set it down here. */
  | { t: number; k: "pickup"; x: number; y: number }
  /** Somebody put a box down here. */
  | { t: number; k: "appear"; x: number; y: number; w: number; h: number }
  /** The arm, or what it holds, came against something on the bench. `what` is the lab's sentence for it, without the stop. */
  | { t: number; k: "touch"; part: ArmPart; with: string; what: string }
  /** A joint of the arm was asked for more effort than it has: 0 the shoulder, 1 the elbow. */
  | { t: number; k: "gave-way"; joint: 0 | 1 }
  /** An item from the feeder came to rest. `right` when that is the bin of its own colour. */
  | { t: number; k: "landed"; item: string; where: "bin" | "table" | "off"; right: boolean };

export type RoverSample = {
  t: number;
  pose: Pose;
  /** Actual wheel rim speeds, m/s. */
  left: number;
  right: number;
  /** What the program last told each wheel, -1..1. */
  cmdLeft: number;
  cmdRight: number;
  range: number;
  bumper: boolean;
  line: number[];
};

export type ArmSample = {
  t: number;
  q: number[];
  gripper: number;
  held: number;
  objects: Vec2[];
};

export type MotorSample = { t: number; angle: number; speed: number; input: number };

/* -------------------------------------------------------------------------- */
/*  Hardware                                                                  */
/* -------------------------------------------------------------------------- */

/** The robot's own spec sheet, under the names the learner API uses. */
export type RobotConstants = {
  WHEEL_BASE: number;
  WHEEL_RADIUS: number;
  TICKS_PER_REV: number;
  MAX_SPEED: number;
  RANGE_MAX: number;
};

/** Optional parts. A learner call that needs a missing part raises a Python error naming it. */
export type RobotCapabilities = {
  encoders: boolean;
  /** Number of line sensors, 0 when there are none. */
  line: number;
  bumper: boolean;
  /** A gyro that reports heading. */
  heading: boolean;
  led: boolean;
  beep: boolean;
  /** Readings per revolution of a 360° scanner, 0 when there is none. */
  scan: number;
};

/** The latest sensor readings. A part the robot lacks, or that has not reported yet, is null or missing. */
export type RobotTelemetry = {
  range: number | null;
  line?: number[] | null;
  encoders?: [number, number] | null;
  bumper?: boolean | null;
  heading?: number | null;
  scan?: number[] | null;
};

/* -------------------------------------------------------------------------- */
/*  Worker protocol                                                           */
/* -------------------------------------------------------------------------- */

export type RunRequest = {
  type: "run";
  runId: number;
  code: string;
  scene: Scene;
  checks: CheckSpec[];
  /** Cap on simulated (or, on hardware, real) seconds. */
  maxTime: number;
  noise?: RoverNoise;
  /** Simulated runs of a lab with variants: the worlds to run the program in, one after another. `scene` and `noise` are then ignored. */
  worlds?: LabWorld[];
  target: RunTarget;
  /** The functions `from toolbox import ...` can reach in this run. Without the list there is no toolbox module. */
  toolbox?: ToolboxEntry[];
  /** Names of top-level functions whose text comes back in the outcome's `saved`. */
  saves?: string[];
  /** Names of top-level variables whose final values come back in the outcome's `logged`. */
  log?: string[];
  /** Remarks to make about a run when their condition holds. */
  notes?: LabNote[];
  /** A report: say why each failed run failed (`outcome.cause`). The author's own causes come first, the lab's after them. */
  causes?: ReportCause[];
  /**
   * The program is a `reward(s)`: search for the settings of a line follower that earn the most by it, then drive the
   * best ones in `scene`. The laps and the tape are judged by `checks`.
   */
  search?: SearchPlan;
  /** Hardware runs only. */
  robot?: { constants: RobotConstants; capabilities: RobotCapabilities; telemetry: RobotTelemetry | null };
};

export type ToWorker =
  | { type: "init"; baseUrl: string }
  | RunRequest
  | { type: "telemetry"; runId: number; telemetry: RobotTelemetry | null };

export type HardwareCommand =
  | { op: "wheels"; left: number; right: number }
  | { op: "led"; r: number; g: number; b: number }
  | { op: "beep"; hz: number; seconds: number };

export type Batch = {
  type: "batch";
  runId: number;
  /** Which of the request's worlds this belongs to. 0 for a run without variants. */
  world: number;
  /** New frames, `count` of them, back to back. */
  frames: Float32Array | null;
  count: number;
  events: RunEvent[];
  /** plot() samples as [t, value, t, value, ...] per series name. For a series of text, each value is an index into its `labels`. */
  plots: [string, Float32Array][];
  /** Series of text: every different value each has had so far, in the order they first came. Sent whenever one gains a value. */
  labels?: [string, string[]][];
  /** Dots the program put on the stage with plot(name, (x, y)): [t, x, y, t, x, y, ...] per name. */
  dots?: [string, Float32Array][];
  /** Clouds of poses it drew with plot(name, [(x, y, theta), ...]): each replaces the last of its name from `t` on. */
  clouds?: { name: string; t: number; /** x, y, theta of each, back to back. */ poses: Float32Array }[];
  /** Lines it drew with plot(name, [(x, y), ...]): each replaces the last of its name from `t` on. */
  routes?: { name: string; t: number; /** x, y of each point, back to back. */ points: Float32Array }[];
  /** Grids it laid over the room with plot(name, ["..#", ...]): the rows, the top one first, with a line break between. */
  grids?: { name: string; t: number; rows: string }[];
  /** Latest clock() value. On hardware this is what drives the display. */
  time: number;
};

export type FromWorker =
  | { type: "ready"; loadMs: number; jspi: boolean; python: string }
  | { type: "init-error"; message: string }
  | { type: "started"; runId: number; world: number; layout: FrameLayout | null }
  | Batch
  | { type: "hw"; runId: number; command: HardwareCommand }
  | SearchRound
  /** The program has finished in one world. */
  | { type: "finished"; runId: number; world: number; outcome: RunOutcome; duration: number }
  /** Every world is done. `broken` means Python itself crashed and this worker must not be reused. */
  | { type: "done"; runId: number; broken?: boolean };
