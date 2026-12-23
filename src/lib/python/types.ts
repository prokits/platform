/**
 * Types shared by the worker, the main-thread runtime and the code lab UI.
 * Everything here is plain data, so it can cross postMessage and be written by hand in MDX.
 */
import type { Vec2 } from "@/lib/math/vec";
import type { MotorParams, Pose, RoverNoise, RoverParams, World } from "@/lib/sim";
import type { ToolboxEntry } from "./toolbox";

export type LabKind = "rover" | "arm" | "motor";

/** The region a viewport shows, in metres. */
export type SceneView = { x: [number, number]; y: [number, number] };

/* -------------------------------------------------------------------------- */
/*  Scenes                                                                    */
/* -------------------------------------------------------------------------- */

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
   * `true` shows one whatever the program does; `false` hides it.
   */
  show?: { range?: boolean; heading?: boolean };
};

export type ArmObject = { id: string; x: number; y: number; r: number; label?: string; tone?: "blue" | "orange" | "violet" | "green" | "red" | "cyan" };
/** A round region of the table that objects are placed in. */
export type ArmZone = { id: string; x: number; y: number; r: number; label?: string };
/** A point the tool tip has to touch. Reached when the tip comes within `r`. */
export type ArmTarget = { id: string; x: number; y: number; r: number; label?: string };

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
  /** "weight" draws a mass hanging from the shaft, for scenes with a constant load. */
  visual?: "dial" | "weight";
};

export type Scene = RoverScene | ArmScene | MotorScene;

/**
 * What a lesson author may pass as `scene`: the name of a preset, or an object.
 * An object starts from `base` (a preset name, or the plainest preset of that kind) and overrides parts of it.
 * For rover scenes the parts of the world (bounds, obstacles, tapes, goals, start, walled) may be given at the top level.
 */
export type SceneInput =
  | string
  | (Partial<Omit<RoverScene, "kind" | "world">> & Partial<World> & { base?: string; world?: Partial<World> })
  | (Partial<Omit<ArmScene, "kind">> & { base?: string })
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
  /** Rover only: changes to the rover itself, on top of the scene's. */
  rover?: Partial<RoverParams>;
  /** Rover only: imperfections, on top of the scene's and the lab's. */
  noise?: RoverNoise;
  /** Rover only: put the package on the rover (true) or take it off (false). */
  payload?: boolean;
  /** Seeds the simulator's noise and Python's `random` module for this case. */
  seed?: number;
  /**
   * One line of Python this case ends the program with, such as `approach(0.25)`: the same function, tried with
   * different arguments. It replaces whatever follows the program's `# Try it` comment line.
   */
  call?: string;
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
};

/* -------------------------------------------------------------------------- */
/*  Checks                                                                    */
/* -------------------------------------------------------------------------- */

type CheckBase = {
  /** Shown in the checks list. A sensible one is written for you when omitted. */
  label?: string;
  /** One line under the label before the run, saying what is wanted. Optional. */
  hint?: string;
  /** Said when the check does not pass, in place of the lab's own sentence. For when the lesson has a better word for it. */
  fail?: string;
};

export type CheckSpec =
  /** Rover: drive into a goal (or several). Arm: touch a target with the tip. */
  | (CheckBase & { type: "reach"; goal?: string; goals?: string[]; inOrder?: boolean; by?: number })
  /** Rover: finish at rest, with the wheels commanded to zero, inside a goal. */
  | (CheckBase & { type: "stopped-in"; goal: string })
  /** Rover: never press against a wall or obstacle. */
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
      stat: "final" | "max" | "min" | "mean" | "abs-max";
      min?: number;
      max?: number;
      near?: number;
      tolerance?: number;
      /** Only look at this time window, s. */
      after?: number;
      before?: number;
    })
  /** Arm: where the tip is at the end. Give a point, or the id of a target. */
  | (CheckBase & { type: "tip-at"; x?: number; y?: number; target?: string; tolerance?: number })
  /** Arm: an object lies inside a zone at the end and the gripper has let go of it. */
  | (CheckBase & { type: "placed"; object: string; zone: string })
  /** Escape hatch: a Python expression, evaluated in the learner's namespace with `sim` in scope. Truthy passes. */
  | (CheckBase & { type: "expr"; python: string; label: string })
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
    });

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
};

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
};

export type VariantResult = {
  label: string;
  /** No error, and every check passed, in this case. */
  passed: boolean;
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

/**
 * Frame layouts (Float32, one frame per simulation step, frame i is at t = i * SIM_DT).
 * rover: x, y, theta, left, right, range, bumper, left command, right command (-1..1), line[0..n)
 * arm:   q[0..n), gripper (0 closed .. 1 open), held object index or -1, then x, y per object
 * motor: angle, speed, input
 */
export type FrameLayout =
  | { kind: "rover"; stride: number; lineSensors: number }
  | { kind: "arm"; stride: number; joints: number; objects: number }
  | { kind: "motor"; stride: number };

export type RunEvent =
  | { t: number; k: "out"; stream: "stdout" | "stderr" | "system"; text: string }
  | { t: number; k: "goal"; id: string }
  | { t: number; k: "hit"; x: number; y: number }
  | { t: number; k: "led"; r: number; g: number; b: number }
  | { t: number; k: "beep"; hz: number; seconds: number }
  | { t: number; k: "scan"; x: number; y: number; theta: number; d: number[] };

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
  /** plot() samples as [t, value, t, value, ...] per series name. */
  plots: [string, Float32Array][];
  /** Latest clock() value. On hardware this is what drives the display. */
  time: number;
};

export type FromWorker =
  | { type: "ready"; loadMs: number; jspi: boolean; python: string }
  | { type: "init-error"; message: string }
  | { type: "started"; runId: number; world: number; layout: FrameLayout | null }
  | Batch
  | { type: "hw"; runId: number; command: HardwareCommand }
  /** The program has finished in one world. */
  | { type: "finished"; runId: number; world: number; outcome: RunOutcome; duration: number }
  /** Every world is done. `broken` means Python itself crashed and this worker must not be reused. */
  | { type: "done"; runId: number; broken?: boolean };
