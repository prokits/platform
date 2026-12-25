/**
 * Checks: the declarative pass/fail conditions a lesson author attaches to a code lab.
 *
 * `describeCheck` writes the label and hint shown before a run (used by the UI).
 * `evaluateCheck` decides one check from the facts of a finished run (used in the worker).
 * Both are pure, so they can run anywhere.
 */
import { type Pose } from "@/lib/sim";
import type { PackagePlace } from "@/lib/sim/rover-arm";
import type { StationId } from "@/lib/sim/stations";
import { angleDiff, deg, dist, fmt } from "@/lib/math/vec";
import { PAD_REACHED } from "./arm-bench";
import type { FirstReach } from "./arm-rover";
import { type Estimate, type EstimateGap, estimatesOf, gapsOf } from "./belief";
import { type ArmObject, type ArmTarget, type ArmZone, type CheckResult, type CheckSpec, type MotorShown, type ProgramKind, type Scene, isBench, motorShown } from "./types";

export type Trace = { t: ArrayLike<number>; v: ArrayLike<number> };

/** Everything known about a finished run. Built by the simulation host. */
export type Facts = {
  kind: ProgramKind;
  /** Simulated seconds at which the program ended. */
  programTime: number;
  status: "ok" | "time-limit";
  maxTime: number;
  console: string[];
  trace: (signal: string) => Trace | null;
  /**
   * What the program sent to `plot("state", text)`, as the stretches it spent in each state: the state and when it
   * began, in time order, over the program's own time. Null when it plotted no text under that name.
   */
  states?: { value: string; from: number }[] | null;
  rover?: {
    pose: Pose;
    /** The program itself had commanded both wheels to zero when it ended. */
    commandedStop: boolean;
    distance: number;
    hits: { t: number; x: number; y: number }[];
    reached: { id: string; t: number }[];
    goals: { id: string; x: number; y: number; r: number; label?: string; noun?: string; after?: number }[];
    /** A scene with a track: the laps driven during the program. */
    track?: {
      /** When each finished lap ended, s, and how long it took. */
      laps: { t: number; seconds: number }[];
      par?: number;
    };
    /** A scene with tape: each stretch the sensor bar spent off it. `to` is the program's end for one it never came back from. `bend` is which way the tape was turning where it left, on a track. */
    offTape?: { from: number; to: number; bend?: "left" | "right" | "straight" }[];
    /** When and where the rover's centre crossed onto floor that ends. Null if it never did. */
    fell?: { t: number; x: number; y: number; /** When the program last set the wheels before it, s. */ commandedAt?: number } | null;
    /** How many drops the scene has. */
    drops?: number;
    /** Floor coverage: how many 5 cm cells the rover could reach, and when each cell it covered was first covered, in time order. */
    coverage?: () => { reachable: number; times: ArrayLike<number> };
    /** The first span of `window` seconds in which the centre never got `minMove` m from where the span began: when it began and ended. */
    stuck?: (window: number, minMove: number) => { from: number; at: number } | null;
  };
  arm?: {
    q: number[];
    tip: { x: number; y: number };
    holding: string | null;
    objects: ArmObject[];
    zones: ArmZone[];
    targets: ArmTarget[];
    reached: { id: string; t: number }[];
    /** On the bench: each time the arm or what it holds came against something, and the lab's sentence for it. */
    touches?: { t: number; what: string }[];
    /** On the bench: items from the feeder in the bin of their colour, in another's, and anywhere else. */
    sorting?: { sorted: number; wrong: number; dropped: number };
  };
  /** A rover with an arm: the arm, and how the delivery went. */
  mounted?: {
    q: number[];
    tip: { x: number; y: number };
    holding: string | null;
    docked: boolean;
    /** Where the package is: "shelf", "held", "table", "floor", "rover". */
    place: PackagePlace;
    /** When the package came to rest on the drop table, s, if it is still there and let go of. */
    deliveredAt: number | null;
    /** What the arm, or the package in it, came against, and what the rover's body ran into. */
    armTouches: { t: number; what: string }[];
    roverTouches: { t: number; what: string }[];
    reaches: Partial<Record<StationId, FirstReach>>;
    /** How the rover stood when the arm refused, if it did: from the dock spot, m, and from its heading, rad. */
    refused: { off: number; turn: number } | null;
    /** When the package first hit the floor, and when the wheels were first told to turn with the arm out, s. */
    fellAt: number | null;
    lockedAt: number | null;
  };
  motor?: { angle: number; speed: number; input: number };
  /** A motor scene that says its angle another way (the lift: a height in centimetres). The checks' sentences say it that way too. */
  shown?: MotorShown;
  /** A list of (x, y) pairs the program left in a variable of this name, or why it could not be read. Asked of Python by the worker. */
  shape?: (variable: string) => { points: [number, number][] } | { error: string };
};

/* -------------------------------------------------------------------------- */
/*  Wording                                                                   */
/* -------------------------------------------------------------------------- */

const num = (value: number, decimals = 2): string => String(Number(value.toFixed(decimals)));

/** A place on the bench, "(0.20, −0.04)". */
const spot = (x: number, y: number, decimals = 2): string => `(${[x, y].map((v) => fmt(v, decimals).replace("-", "\u2212")).join(", ")})`;

/** "goal A" for single-character labels, “Finish” for words, the id when there is no label. */
function nameOf(thing: { id: string; label?: string } | undefined, noun: string, id: string): string {
  if (!thing) return `${noun} “${id}”`;
  const label = thing.label ?? thing.id;
  return /^[\p{L}\p{N}]$/u.test(label) ? `${noun} ${label}` : `“${label}”`;
}

/**
 * A rover's goal as the learner sees it: a round pad on the floor with its label on it. "pad A", "the “Dock” pad".
 * `short` is for a message under a check whose label has already named the pad: a pad with a word on it is then
 * just "the pad", which keeps the message on one line.
 */
function padName(goal: { id: string; label?: string; noun?: string } | undefined, id: string, short = false): string {
  const label = goal?.label ?? id;
  // A lesson that calls it a mark or a dock gets its own word.
  const noun = goal?.noun?.trim() || "pad";
  if (/^[\p{L}\p{N}]$/u.test(label)) return `${noun} ${label}`;
  return short || label.toLowerCase() === noun.toLowerCase() ? `the ${noun}` : `the “${label}” ${noun}`;
}

/** A small distance on the bench, where millimetres count: "0.4 mm", "2 mm", "6.4 cm", "21 cm". Never "0 mm". */
function small(metres: number): string {
  if (metres < 0.00995) return `${num(Math.max(0.1, metres * 1000), 1)} mm`;
  return metres < 0.0995 ? `${num(metres * 100, 1)} cm` : `${(metres * 100).toFixed(0)} cm`;
}

/** A distance in whole centimetres, or to a millimetre when whole centimetres would read the same as `beside`. */
function cm(metres: number, beside?: number): string {
  const whole = fmt(metres * 100, 0);
  return beside !== undefined && whole === fmt(beside * 100, 0) ? fmt(metres * 100, 1) : whole;
}

/** How far an estimate is from the truth, as a learner would say it: "0.3 cm", "37 cm", "1.2 m". Never "0.0 cm": nothing is that sure. */
function offBy(metres: number): string {
  if (metres < 0.0095) return `${Math.max(0.1, metres * 100).toFixed(1)} cm`;
  return metres < 0.995 ? `${(metres * 100).toFixed(0)} cm` : `${metres.toFixed(1)} m`;
}

const the = (thing: { id: string; label?: string } | undefined, id: string): string => `the ${(thing?.label ?? id).toLowerCase()}`;

function list(items: string[], last = "and"): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} ${last} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} ${last} ${items[items.length - 1]}`;
}

const SIGNAL_NAMES: Record<string, string> = {
  angle: "angle",
  speed: "speed",
  input: "motor input",
  x: "x position",
  y: "y position",
  heading: "heading",
  range: "range reading",
  "range-true": "distance ahead",
  left: "left wheel speed",
  right: "right wheel speed",
  "turn-rate": "turn rate",
  "tip-x": "tip x",
  "tip-y": "tip y",
  "speed-1": "shoulder speed",
  "speed-2": "elbow speed",
  "effort-1": "shoulder effort",
  "effort-2": "elbow effort",
};
/** On the bench the tip is the hand, x is across from the shoulder and y is up, and the two joints have names. */
const BENCH_SIGNALS: Record<string, string> = { q1: "shoulder angle", q2: "elbow angle", "tip-x": "hand x", "tip-y": "hand height" };

function signalName(signal: string, bench = false): string {
  if (signal.startsWith("plot:")) return `“${signal.slice(5)}”`;
  if (bench && BENCH_SIGNALS[signal]) return BENCH_SIGNALS[signal];
  if (/^q\d+$/.test(signal)) return `joint ${signal.slice(1)}`;
  return SIGNAL_NAMES[signal] ?? signal;
}

/** What each signal is measured in, where the lab knows. */
const SIGNAL_UNITS: Record<string, string> = {
  x: "m",
  y: "m",
  range: "m",
  "range-true": "m",
  left: "m/s",
  right: "m/s",
  speed: "m/s",
  heading: "rad",
  "turn-rate": "rad/s",
  q1: "rad",
  q2: "rad",
  "tip-x": "m",
  "tip-y": "m",
  "speed-1": "rad/s",
  "speed-2": "rad/s",
  "effort-1": "N·m",
  "effort-2": "N·m",
};

const unitOf = (signal: string, kind?: ProgramKind): string => (kind === "motor" ? "" : (SIGNAL_UNITS[signal] ?? ""));

/** A value of a signal with its unit: "0.30 m", or the bare number for a signal without one. */
function amount(value: number, signal: string, kind?: ProgramKind, decimals = 2): string {
  const unit = unitOf(signal, kind);
  return unit ? `${value.toFixed(decimals)} ${unit}` : fmt(value, decimals);
}

/** A small distance as a learner would say it: "2 cm" for a signal in metres, "0.02" otherwise. */
function margin(value: number, signal: string, kind?: ProgramKind): string {
  const unit = unitOf(signal, kind);
  if (unit === "m" && value < 0.1) return `${num(value * 100, 1)} cm`;
  return unit ? `${num(value, 3)} ${unit}` : num(value, 3);
}

/**
 * A motor scene's own way of saying its angle, for a check on that angle: the lift says a height in centimetres.
 * The check may be written on "angle", in radians (`scale` then turns its numbers into the scene's unit), or on the
 * scene's own name, already in that unit. Null for every other signal and every other scene.
 */
function shownAs(signal: string, shown: MotorShown | undefined): MotorShown | null {
  if (!shown) return null;
  if (signal === "angle") return shown;
  return signal === shown.name ? { ...shown, scale: 1 } : null;
}

const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** A state's name in a sentence, as the learner wrote it: 'turn around'. */
const quoted = (state: string): string => `'${state}'`;

/** "once", "twice", "5 times". */
const times = (n: number): string => (n === 1 ? "once" : n === 2 ? "twice" : `${num(n, 0)} times`);

/** A share as a whole percentage that never rounds up past what was needed: 79.6% of the floor is "79%", not "80%". */
const percent = (fraction: number): string => `${Math.floor(fraction * 100 + 1e-9)}%`;

const NO_STATES = 'The lab reads your states from `plot("state", state)`, and your program never gave it text.';

const STAT_WORDS: Record<string, string> = { final: "final", "abs-max": "largest", std: "spread of", max: "max", min: "min", mean: "mean" };

/** "17.2 s", "11.7 s and 11.4 s", "19.5, 19.2 and 19.2 s". */
function seconds(values: number[]): string {
  if (values.length === 2) return `${fmt(values[0], 1)} s and ${fmt(values[1], 1)} s`;
  return `${list(values.map((v) => fmt(v, 1)))} s`;
}

type Places = {
  goals: { id: string; label?: string }[];
  targets: { id: string; label?: string }[];
  objects: { id: string; label?: string }[];
  zones: { id: string; label?: string }[];
};

function placesOf(scene: Scene | undefined): Places {
  if (scene?.kind === "rover") return { goals: scene.world.goals ?? [], targets: [], objects: [], zones: [] };
  if (isBench(scene)) return { goals: [], targets: scene.pad ? [{ id: "pad", label: "pad" }] : [], objects: [], zones: [] };
  if (scene?.kind === "arm") return { goals: [], targets: scene.targets, objects: scene.objects, zones: scene.zones };
  return { goals: [], targets: [], objects: [], zones: [] };
}

const goalIds = (spec: { goal?: string; goals?: string[] }): string[] => spec.goals ?? (spec.goal !== undefined ? [spec.goal] : []);

/** The label and one-line hint shown in the checks list before the run. */
export function describeCheck(spec: CheckSpec, scene?: Scene): { label: string; hint: string } {
  const places = placesOf(scene);
  const arm = scene?.kind === "arm";
  const bench = isBench(scene);
  let label = "";
  let hint = "";
  switch (spec.type) {
    case "reach": {
      const ids = goalIds(spec);
      const names = ids.map((id) => (bench && id === "pad" ? "the pad" : arm ? nameOf(places.targets.find((g) => g.id === id), "target", id) : nameOf(places.goals.find((g) => g.id === id), "goal", id)));
      // "Touch" is what an arm should not do on the bench.
      label = `${arm && !bench ? "Touch" : "Reach"} ${list(names, spec.inOrder ? "then" : "and")}`;
      if (spec.by !== undefined) label += ` within ${num(spec.by)} s`;
      hint = bench ? "Bring the hand onto the yellow mark, at any time in the run." : arm ? "Bring the tip of the arm onto the marked point." : ids.length > 1 ? (spec.inOrder ? "Drive through each circle, in this order." : "Drive through each circle.") : "Drive the rover into the circle.";
      break;
    }
    case "stopped-in":
      label = `Stop on ${padName(places.goals.find((g) => g.id === spec.goal), spec.goal)}`;
      hint = "End the program with the rover at rest and its centre on the pad.";
      break;
    case "no-collisions":
      label = arm ? "Touch nothing on the way" : "Do not hit anything";
      hint = bench ? "The arm, its fingers and what it holds must stay clear of the table, the bins and everything on them. The item it grips does not count." : arm ? "" : "The rover must not press against a wall or an obstacle.";
      break;
    case "finish-within":
      label = `Finish within ${num(spec.seconds)} s`;
      hint = "The program has to reach its last line in time.";
      break;
    case "distance":
      label =
        spec.min !== undefined && spec.max !== undefined
          ? `Travel between ${num(spec.min)} and ${num(spec.max)} m`
          : spec.min !== undefined
            ? `Travel at least ${num(spec.min)} m`
            : `Travel no more than ${num(spec.max ?? 0)} m`;
      hint = "Measured along the path the rover drives.";
      break;
    case "final-heading":
      label = `End facing ${num(deg(spec.angle), 0)}°`;
      hint = `Within ${num(deg(spec.tolerance ?? 0.15), 0)}°. Angles are measured counter-clockwise from the x axis.`;
      break;
    case "console":
      label = spec.contains !== undefined ? `Print “${spec.contains}”` : `Print a line matching ${spec.matches ?? ""}`;
      hint = "Use print() to write to the console.";
      break;
    case "settles": {
      const as = shownAs(spec.signal, motorShown(scene));
      const say = (value: number, decimals = 2): string => (as ? `${num(value * as.scale, decimals)} ${as.unit}` : num(value, decimals));
      label = `${cap(as?.name ?? signalName(spec.signal, bench))} settles at ${say(spec.target)} by ${num(spec.by)} s`;
      hint = `It has to stay within ±${say(spec.tolerance, 3)} from then until the program ends.`;
      break;
    }
    case "overshoot": {
      const as = shownAs(spec.signal, motorShown(scene));
      label = `Overshoot under ${num(spec.maxPercent)}%`;
      hint = `How far the ${as?.name ?? signalName(spec.signal, bench)} goes past ${as ? `${num(spec.target * as.scale)} ${as.unit}` : num(spec.target)}, as a share of the step.`;
      break;
    }
    case "trace": {
      const as = shownAs(spec.signal, motorShown(scene));
      const say = (value: number, decimals = 2): string => (as ? `${num(value * as.scale, decimals)} ${as.unit}` : num(value, decimals));
      const what = `${cap(STAT_WORDS[spec.stat] ?? spec.stat)} ${as?.name ?? signalName(spec.signal, bench)}`;
      if (spec.near !== undefined) label = `${what} within ±${say(spec.tolerance ?? 0, 3)} of ${say(spec.near)}`;
      else if (spec.min !== undefined && spec.max !== undefined) label = `${what} between ${say(spec.min)} and ${say(spec.max)}`;
      else if (spec.min !== undefined) label = `${what} at least ${say(spec.min)}`;
      else label = `${what} at most ${say(spec.max ?? 0)}`;
      hint = "Measured from the recorded run.";
      break;
    }
    case "tip-at":
      if (bench) {
        label = spec.target !== undefined ? "End with the hand on the pad" : `End with the hand at ${spot(spec.x ?? 0, spec.y ?? 0)}`;
        hint = `Within ${small(spec.tolerance ?? (spec.target !== undefined ? PAD_REACHED : 0.02))} when the program ends. The hand is the wrist, which is what \`arm.tip()\` gives.`;
        break;
      }
      label = spec.target !== undefined ? `End with the tip on ${nameOf(places.targets.find((t) => t.id === spec.target), "target", spec.target)}` : `End with the tip at (${num(spec.x ?? 0)}, ${num(spec.y ?? 0)})`;
      hint = `Within ${num((spec.tolerance ?? 0.02) * 100, 1)} cm when the program ends.`;
      break;
    case "placed":
      label = `Put ${the(places.objects.find((o) => o.id === spec.object), spec.object)} in ${the(places.zones.find((z) => z.id === spec.zone), spec.zone)}`;
      hint = "It has to be released inside the zone when the program ends.";
      break;
    case "expr":
      label = spec.label;
      hint = "";
      break;
    case "laps": {
      const par = scene?.kind === "rover" ? scene.track?.par : undefined;
      const laps = `${num(spec.count, 0)} ${spec.count === 1 ? "lap" : "laps"}`;
      if (spec.maxLapTime === "par") label = `${cap(laps)}, ${spec.count === 1 ? "within" : "each within"} par${par !== undefined ? ` (${fmt(par, 1)} s)` : ""}`;
      else if (spec.maxLapTime !== undefined) label = `${cap(laps)}, ${spec.count === 1 ? "in under" : "each under"} ${num(spec.maxLapTime, 1)} s`;
      else label = `Drive ${laps} of the track`;
      hint = "A lap counts when the rover crosses the start line, having been all the way round.";
      break;
    }
    case "stays-on-line":
      label = `Never off the tape for more than ${num(spec.maxOff ?? DEFAULT_MAX_OFF, 2)} s`;
      hint = "Off the tape means the middle of the sensor bar is more than 6 cm from the middle of the tape.";
      break;
    case "trail-near": {
      const yours = !Array.isArray(spec.shape);
      label = `${spec.closed ? "Draw" : "Follow"} ${yours ? "your outline" : "the outline"}, within ${num(spec.tolerance * 100, 1)} cm`;
      hint = `${yours ? `The outline is the list called ${(spec.shape as { variable: string }).variable} in your program. ` : ""}The rover's line has to cover all of it${spec.closed ? " and end where it started" : ""}.`;
      break;
    }
    case "visited":
      label = `Be in every state: ${list((spec.states ?? []).map(quoted))}`;
      hint = 'The lab reads the state in charge from `plot("state", state)`.';
      break;
    case "state-changes": {
      const goal = spec.until === undefined ? "" : ` before reaching ${nameOf(places.goals.find((g) => g.id === spec.until), "goal", spec.until)}`;
      label = `No more than ${num(spec.max, 0)} ${spec.max === 1 ? "change" : "changes"} of state${goal}`;
      hint = 'A change is counted each time `plot("state", state)` is given a different state from the last.';
      break;
    }
    case "state-count":
      label = `Change into ${quoted(spec.state)} no more than ${spec.max === 1 ? "once" : `${num(spec.max, 0)} times`}`;
      hint = "Starting in a state is not a change into it.";
      break;
    case "coverage":
      label = `Cover ${num(spec.min * 100, 0)}% of the floor${spec.by !== undefined ? ` within ${num(spec.by)} s` : ""}`;
      hint = "The floor that counts is the floor the rover can reach. A patch is covered once the rover's body has been over it.";
      break;
    case "never-stuck":
      label = `Never stuck for ${num(spec.window)} s`;
      hint = `Stuck means the rover's centre stays within ${num(spec.minMove * 100, 1)} cm of one spot for ${num(spec.window)} s, whether or not its wheels are turning.`;
      break;
    case "estimate": {
      const near = `${num(spec.within * 100, 1)} cm${spec.heading === undefined ? "" : ` and ${num(deg(spec.heading), 0)}°`}`;
      label = spec.at === undefined ? `Your estimate stays within ${near} of the truth` : `Know where it is at ${num(spec.at)} s, within ${near}`;
      hint = `The lab reads your estimate from \`plot("est_x", x)\`${spec.heading === undefined ? ' and `plot("est_y", y)`' : ', `plot("est_y", y)` and `plot("est_theta", theta)`'}.`;
      break;
    }
    case "no-falls":
      label = "Do not fall down the stairs";
      hint = "The run ends when the rover's centre crosses the edge. Over the edge, a line sensor reads 0.";
      break;
  }
  return { label: spec.label ?? label, hint: spec.hint ?? hint };
}

/* -------------------------------------------------------------------------- */
/*  Evaluation                                                                */
/* -------------------------------------------------------------------------- */

/** How long the sensor bar may be off the tape at a stretch, s, when a `stays-on-line` check does not say. */
const DEFAULT_MAX_OFF = 0.5;

type Verdict = {
  pass: boolean;
  message: string;
  at?: number;
  /** The number the check measured, for `{value}` in the lesson's own `fail` text. */
  value?: number;
  /** The moment `{time}` quotes, where that is not the moment the check was decided (`at`), which is when its result shows. */
  when?: number;
  /** The result in a few words, for the run log. */
  short?: string;
  gauge?: string;
  /** The check itself is set up wrong, or the message is already the lesson's own: `fail` does not replace it. */
  final?: boolean;
  outline?: CheckResult["outline"];
};

const ok = (message: string, at?: number, more?: Partial<Verdict>): Verdict => ({ pass: true, message, at, ...more });
const no = (message: string, at?: number, more?: Partial<Verdict>): Verdict => ({ pass: false, message, at, ...more });

/** A small distance for a sentence: "3 cm", "4 mm", or null when it is nothing worth a number. */
function gapText(metres: number): string | null {
  if (metres >= 0.005) return `${fmt(metres * 100, 0)} cm`;
  if (metres >= 0.0005) return `${fmt(metres * 1000, 0)} mm`;
  return null;
}
/** The lab is set up wrong: a sentence for its author, which the lesson's own `fail` text must not hide. */
const wrong = (message: string): Verdict => ({ pass: false, message, final: true });

/** Squared distance from a point to the stretch of line from a to b. */
function toSegment2(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length2 = dx * dx + dy * dy;
  const u = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length2));
  const ex = px - (ax + u * dx);
  const ey = py - (ay + u * dy);
  return ex * ex + ey * ey;
}

/** Does the line the rover drew follow the outline? See the "trail-near" check in types.ts. */
function trailNear(spec: Extract<CheckSpec, { type: "trail-near" }>, facts: Facts): Verdict {
  const tx = facts.trace("x");
  const ty = facts.trace("y");
  if (!facts.rover || !tx || !ty || tx.v.length === 0) return wrong("This check only works in a rover lab.");
  if (!(spec.tolerance > 0)) return wrong("This check needs a tolerance in metres, more than 0.");

  const yours = !Array.isArray(spec.shape);
  let corners: [number, number][];
  if (Array.isArray(spec.shape)) corners = spec.shape;
  else {
    const read = facts.shape?.(spec.shape.variable);
    if (!read) return wrong("The outline could not be read from the program.");
    // The learner's list is missing or is not a list of points: that is theirs to put right.
    if ("error" in read) return { pass: false, message: read.error, final: true };
    corners = read.points;
  }
  if (corners.length < 2) return yours ? { pass: false, message: "An outline needs at least two corners.", final: true } : wrong("An outline needs at least two corners.");
  if ((spec.frame ?? (yours ? "start" : "world")) === "start") {
    // Measured from where the rover began: x along the way it faced, y to its left.
    const x0 = tx.v[0];
    const y0 = ty.v[0];
    const a = facts.trace("heading")?.v[0] ?? 0;
    corners = corners.map(([x, y]) => [x0 + x * Math.cos(a) - y * Math.sin(a), y0 + x * Math.sin(a) + y * Math.cos(a)]);
  }
  const closed = spec.closed ?? false;
  const outline = { points: corners, closed };
  const loop = closed ? [...corners, corners[0]] : corners;
  const whose = yours ? "your outline" : "the outline";
  const limit = spec.tolerance;

  // The path, with points closer together than 4 mm left out. The last point is always kept.
  const path: { x: number; y: number; t: number }[] = [];
  for (let i = 0; i < tx.v.length; i++) {
    const last = path[path.length - 1];
    if (!last || i === tx.v.length - 1 || Math.hypot(tx.v[i] - last.x, ty.v[i] - last.y) >= 0.004) path.push({ x: tx.v[i], y: ty.v[i], t: tx.t[i] });
  }

  // (a) How far the line strays from the outline, and when.
  let off = 0;
  let offAt = 0;
  let firstOff: number | null = null;
  for (const p of path) {
    let best = Infinity;
    for (let i = 1; i < loop.length; i++) best = Math.min(best, toSegment2(p.x, p.y, loop[i - 1][0], loop[i - 1][1], loop[i][0], loop[i][1]));
    const d = Math.sqrt(best);
    if (d > off) {
      off = d;
      offAt = p.t;
    }
    if (d > limit + 1e-9 && firstOff === null) firstOff = p.t;
  }

  // (b) How far the outline is from the line where the line never went: the outline, a point every centimetre.
  let missed = 0;
  for (let i = 1; i < loop.length; i++) {
    const [ax, ay] = loop[i - 1];
    const [bx, by] = loop[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.01));
    for (let k = 0; k <= steps; k++) {
      const x = ax + ((bx - ax) * k) / steps;
      const y = ay + ((by - ay) * k) / steps;
      let best = Infinity;
      if (path.length === 1) best = (x - path[0].x) ** 2 + (y - path[0].y) ** 2;
      for (let j = 1; j < path.length && best > 1e-8; j++) best = Math.min(best, toSegment2(x, y, path[j - 1].x, path[j - 1].y, path[j].x, path[j].y));
      missed = Math.max(missed, Math.sqrt(best));
    }
  }

  // (c) How far the end is from the start.
  const gap = Math.hypot(path[path.length - 1].x - path[0].x, path[path.length - 1].y - path[0].y);

  const say = (own: string | undefined, usual: string, distance: number, time?: number): Verdict => {
    const text = own ?? spec.fail;
    const message = text === undefined ? usual : text.replaceAll("{distance}", `${fmt(distance, 2)} m`).replaceAll("{time}", time === undefined ? "" : `${fmt(time, 1)} s`);
    return { pass: false, message, final: true, outline };
  };
  const strays = off > limit + 1e-9;
  const misses = missed > limit + 1e-9;
  // When both are true the bigger miss is the one worth reading about.
  if (strays && (!misses || off >= missed)) return { ...say(spec.messages?.off, `Your line is ${fmt(off, 2)} m from ${whose} at ${fmt(offAt, 1)} s.`, off, offAt), at: firstOff ?? offAt };
  if (misses) return say(spec.messages?.missed, `Part of ${whose} was never drawn. Your line stayed ${fmt(missed, 2)} m away from it.`, missed);
  if (closed && gap > limit + 1e-9) return say(spec.messages?.open, `It ended ${fmt(gap, 2)} m from where it started.`, gap);
  // A line that is on the outline to the millimetre is "on" it: "Within 0 cm" says nothing.
  const far = gapText(Math.max(off, missed));
  const within = far ? `Within ${far} of ${whose} all the way` : `On ${whose} all the way`;
  const ended = gapText(gap);
  return { pass: true, message: closed ? `${within}, and it ended ${ended ? `${ended} from where it started` : "where it started"}.` : `${within}.`, outline, short: far ? `within ${far}` : "on the outline" };
}

function closestApproach(facts: Facts, x: number, y: number): number | null {
  const tx = facts.trace(facts.kind === "arm" ? "tip-x" : "x");
  const ty = facts.trace(facts.kind === "arm" ? "tip-y" : "y");
  if (!tx || !ty) return null;
  let best = Infinity;
  for (let i = 0; i < tx.v.length; i++) best = Math.min(best, Math.hypot(tx.v[i] - x, ty.v[i] - y));
  return best;
}

function windowed(trace: Trace, after?: number, before?: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < trace.v.length; i++) {
    const t = trace.t[i];
    if (after !== undefined && t < after) continue;
    if (before !== undefined && t > before) continue;
    out.push(trace.v[i]);
  }
  return out;
}

function missingSignal(signal: string): Verdict {
  if (signal.startsWith("plot:")) {
    const name = signal.slice(5);
    return no(`Nothing was plotted under the name “${name}”. Call plot("${name}", value) inside your loop.`);
  }
  return wrong(`This lab does not record a signal called “${signal}”.`);
}

function evaluate(spec: CheckSpec, facts: Facts): Verdict {
  const end = facts.programTime;
  switch (spec.type) {
    case "reach": {
      const ids = goalIds(spec);
      const arm = facts.kind === "arm";
      const noun = arm ? "target" : "goal";
      const places: { id: string; x: number; y: number; r: number; label?: string; after?: number }[] = arm ? (facts.arm?.targets ?? []) : (facts.rover?.goals ?? []);
      const reached = (arm ? facts.arm?.reached : facts.rover?.reached) ?? [];
      if (ids.length === 0) return wrong(`This check names no ${noun}.`);
      const times: number[] = [];
      for (const id of ids) {
        const place = places.find((p) => p.id === id);
        if (!place) return wrong(`This scene has no ${noun} called “${id}”.`);
        const hit = reached.find((r) => r.id === id);
        if (!hit) {
          const gap = closestApproach(facts, place.x, place.y);
          const who = facts.arm?.touches ? "The hand" : arm ? "The tip" : "The rover";
          if (facts.arm?.touches) return no(`The hand never reached the pad.${gap === null ? "" : ` It came within ${small(gap)} of it.`}`, undefined, { short: "not reached" });
          // The nearest it came, in whole centimetres. A miss by millimetres is "1 cm", never 0: it did not get there.
          // Inside the ring and still not counted: the scene only counts it later (`after`).
          const near = gap === null ? "" : gap <= place.r && place.after !== undefined ? ` It was there before ${num(place.after)} s, which does not count.` : ` It came within ${Math.max(1, Math.round((gap - place.r) * 100))} cm of it.`;
          return no(`${who} never reached ${nameOf(place, noun, id)}.${near}`, undefined, { short: "not reached" });
        }
        times.push(hit.t);
      }
      if (spec.inOrder) {
        for (let i = 1; i < times.length; i++) {
          if (times[i] < times[i - 1]) {
            const a = nameOf(places.find((p) => p.id === ids[i]), noun, ids[i]);
            const b = nameOf(places.find((p) => p.id === ids[i - 1]), noun, ids[i - 1]);
            return no(`${cap(a)} was reached before ${b}. Visit them in the order listed.`, times[i]);
          }
        }
      }
      const last = Math.max(...times);
      if (spec.by !== undefined && last > spec.by) return no(`Reached at ${fmt(last, 1)} s. The limit is ${num(spec.by)} s.`, last, { value: last, short: `reached at ${fmt(last, 1)} s` });
      return ok(ids.length > 1 ? `All reached, the last at ${fmt(last, 1)} s.` : `Reached at ${fmt(last, 1)} s.`, last, { value: last, short: `reached at ${fmt(last, 1)} s` });
    }
    case "stopped-in": {
      const rover = facts.rover;
      if (!rover) return wrong("This check only works in a rover lab.");
      const goal = rover.goals.find((g) => g.id === spec.goal);
      if (!goal) return wrong(`This scene has no goal called “${spec.goal}”.`);
      // Centre to centre: the number the learner can check against the picture and against the pad's size.
      const d = dist(rover.pose, goal);
      const pad = padName(goal, spec.goal, true);
      if (d > goal.r) {
        const everInside = rover.reached.some((r) => r.id === spec.goal);
        const need = `It has to end within ${cm(goal.r)} cm.`;
        return no(
          everInside
            ? `The rover drove over ${pad} and ended ${cm(d, goal.r)} cm from its centre. The limit is ${cm(goal.r)} cm.`
            : `The rover ended ${cm(d, goal.r)} cm from the centre of ${pad}. ${need}`,
        );
      }
      if (!rover.commandedStop) return no(`The rover was on ${pad} but still driving when the program ended. Finish with robot.stop().`);
      return ok(`Stopped ${d < 0.005 ? "less than 1" : cm(d)} cm from the centre of ${pad}.`);
    }
    case "no-collisions": {
      const touches = facts.mounted ? [...facts.mounted.armTouches, ...facts.mounted.roverTouches.map(({ t, what }) => ({ t, what: `The rover touched ${what}` }))].sort((a, b) => a.t - b.t) : facts.arm?.touches;
      if (touches) {
        if (touches.length === 0) return ok(facts.mounted ? "Nothing was touched." : "The arm touched nothing.", undefined, { short: "no contact" });
        const [first] = touches;
        const others = touches.length > 1 ? `, and there ${touches.length === 2 ? "was 1 more touch" : `were ${touches.length - 1} more touches`} after that` : "";
        const when = `${fmt(first.t, first.t < 10 ? 2 : 1)} s`;
        return no(`${first.what} at ${when}${others}.`, first.t, { value: first.t, when: first.t, short: `touched at ${when}` });
      }
      if (facts.arm) return wrong("The arm seen from above has nothing to hit. This check needs a rover, or the arm on its bench.");
      const hits = facts.rover?.hits ?? [];
      if (hits.length === 0) return ok("Nothing was hit.", undefined, { short: "no contact" });
      const more = hits.length > 1 ? `, and ${hits.length - 1} more ${hits.length === 2 ? "time" : "times"} after that` : "";
      return no(`The rover hit something at ${fmt(hits[0].t, 1)} s${more}.`, hits[0].t, { value: hits[0].t, short: `contact at ${fmt(hits[0].t, 1)} s` });
    }
    case "finish-within": {
      if (facts.status === "time-limit") return no(`The program was still running at the ${num(facts.maxTime)} s time limit.`);
      return end <= spec.seconds + 1e-6 ? ok(`Finished in ${fmt(end, 1)} s.`) : no(`Took ${fmt(end, 1)} s. The limit is ${num(spec.seconds)} s.`);
    }
    case "distance": {
      const d = facts.rover?.distance;
      if (d === undefined) return wrong("This check only works in a rover lab.");
      if (spec.min !== undefined && d < spec.min) return no(`Travelled ${fmt(d, 2)} m. It needs at least ${num(spec.min)} m.`);
      if (spec.max !== undefined && d > spec.max) return no(`Travelled ${fmt(d, 2)} m. The most allowed is ${num(spec.max)} m.`);
      return ok(`Travelled ${fmt(d, 2)} m.`);
    }
    case "final-heading": {
      const rover = facts.rover;
      if (!rover) return wrong("This check only works in a rover lab.");
      const off = Math.abs(angleDiff(rover.pose.theta, spec.angle));
      const facing = fmt(deg(angleDiff(rover.pose.theta, 0)), 0);
      return off <= (spec.tolerance ?? 0.15) ? ok(`Facing ${facing}°.`) : no(`Facing ${facing}°, which is ${fmt(deg(off), 0)}° away from ${num(deg(spec.angle), 0)}°.`);
    }
    case "console": {
      if (spec.contains !== undefined) {
        const hit = facts.console.find((l) => l.includes(spec.contains as string));
        return hit !== undefined ? ok(`Printed “${hit.length > 60 ? `${hit.slice(0, 60)}…` : hit}”.`) : no(facts.console.length === 0 ? "Nothing was printed." : `No printed line contains “${spec.contains}”.`);
      }
      if (spec.matches !== undefined) {
        let re: RegExp;
        try {
          re = new RegExp(spec.matches);
        } catch {
          return no(`“${spec.matches}” is not a valid regular expression.`);
        }
        const hit = facts.console.find((l) => re.test(l));
        return hit !== undefined ? ok(`Printed “${hit.length > 60 ? `${hit.slice(0, 60)}…` : hit}”.`) : no(facts.console.length === 0 ? "Nothing was printed." : "No printed line has the expected form.");
      }
      return wrong("This check needs `contains` or `matches`.");
    }
    case "settles": {
      const trace = facts.trace(spec.signal);
      if (!trace || trace.v.length === 0) return missingSignal(spec.signal);
      // The lift says its angle as a height in centimetres: so do these sentences, and the number a `fail` text quotes.
      const as = shownAs(spec.signal, facts.shown);
      const k = as?.scale ?? 1;
      const name = as?.name ?? signalName(spec.signal, facts.arm?.touches !== undefined);
      const measured = (value: number): string => (as ? `${fmt(value * k, 2)} ${as.unit}` : fmt(value, 2));
      const asked = (value: number, decimals = 2): string => (as ? `${num(value * k, decimals)} ${as.unit}` : num(value, decimals));
      if (end < spec.by - 1e-6) return no(`The program ended at ${fmt(end, 1)} s, before the ${num(spec.by)} s mark. Let it run longer.`);
      let lastOutside = -1;
      let closest = Infinity;
      let closestAt = 0;
      for (let i = 0; i < trace.v.length; i++) {
        const off = Math.abs(trace.v[i] - spec.target);
        if (off > spec.tolerance) lastOutside = i;
        if (off < closest) {
          closest = off;
          closestAt = i;
        }
      }
      if (closest > spec.tolerance) {
        // It never came inside the band at all: say how close it got, which is the number to work on.
        const band = as ? asked(spec.tolerance, 3) : margin(spec.tolerance, spec.signal, facts.kind);
        const target = as ? asked(spec.target) : amount(spec.target, spec.signal, facts.kind);
        const closestWas = as ? measured(trace.v[closestAt]) : amount(trace.v[closestAt], spec.signal, facts.kind);
        return no(`Never got within ${band} of ${target}. The closest was ${closestWas}.`, undefined, { value: trace.v[closestAt] * k, short: "never settled" });
      }
      if (lastOutside === trace.v.length - 1) {
        const final = trace.v[lastOutside];
        return no(`The ${name} ended at ${measured(final)}, which is ${measured(Math.abs(final - spec.target))} away from ${asked(spec.target)}.`, undefined, { value: final * k, short: "not settled" });
      }
      const settledAt = lastOutside < 0 ? 0 : trace.t[lastOutside + 1];
      if (settledAt > spec.by + 1e-6) {
        // Late. In a `fail` text `{value}` is where the signal was when it should have been settled, as in the two
        // cases above it is where the signal was, and `{time}` is when it did settle.
        let due = 0;
        while (due < trace.t.length - 1 && trace.t[due] < spec.by - 1e-9) due++;
        return no(`The ${name} only stayed within ±${asked(spec.tolerance, 3)} of ${asked(spec.target)} from ${fmt(settledAt, 2)} s on. It has to get there by ${num(spec.by)} s.`, undefined, {
          value: trace.v[due] * k,
          when: settledAt,
          short: `settled by ${fmt(settledAt, 1)} s`,
        });
      }
      return ok(`Within ±${asked(spec.tolerance, 3)} from ${fmt(settledAt, 2)} s on.`, undefined, { value: settledAt, short: `settled by ${fmt(settledAt, 1)} s` });
    }
    case "overshoot": {
      const trace = facts.trace(spec.signal);
      if (!trace || trace.v.length === 0) return missingSignal(spec.signal);
      const from = spec.from ?? trace.v[0];
      const step = spec.target - from;
      if (Math.abs(step) < 1e-9) return no("The target equals the starting value, so there is no step to overshoot.");
      let peak = -Infinity;
      let peakAt = 0;
      for (let i = 0; i < trace.v.length; i++) {
        const past = (trace.v[i] - spec.target) / step;
        if (past > peak) {
          peak = past;
          peakAt = i;
        }
      }
      const percent = Math.max(0, peak) * 100;
      const as = shownAs(spec.signal, facts.shown);
      // The furthest it went, for a `fail` text to quote, and when: in the scene's own unit where it has one.
      const reached = (spec.target + peak * step) * (as?.scale ?? 1);
      const more = { value: reached, when: trace.t[peakAt] };
      if (percent <= spec.maxPercent + 1e-9) return ok(`Peak overshoot ${fmt(percent, 1)}%.`, undefined, more);
      // A scene with a unit of its own says how far past in that unit, and the limit too: numbers a learner can find on the ruler.
      if (as) {
        const past = Math.abs(peak * step) * as.scale;
        const allowed = (spec.maxPercent / 100) * Math.abs(step) * as.scale;
        return no(`Reached ${fmt(reached, 2)} ${as.unit}, which is ${fmt(past, 2)} ${as.unit} past ${num(spec.target * as.scale)} ${as.unit}. The limit is ${num(allowed)} ${as.unit} past (${num(spec.maxPercent)}% of the step).`, undefined, more);
      }
      return no(`Overshot by ${fmt(percent, 0)}%, reaching ${fmt(reached, 2)}. The limit is ${num(spec.maxPercent)}%.`, undefined, more);
    }
    case "trace": {
      const trace = facts.trace(spec.signal);
      if (!trace || trace.v.length === 0) return missingSignal(spec.signal);
      const values = windowed(trace, spec.after, spec.before);
      if (values.length === 0) return no("The run has no data in that time window.");
      let value: number;
      if (spec.stat === "final") value = values[values.length - 1];
      else if (spec.stat === "max") value = Math.max(...values);
      else if (spec.stat === "min") value = Math.min(...values);
      else if (spec.stat === "abs-max") value = Math.max(...values.map(Math.abs));
      else {
        const mean = values.reduce((s, v) => s + v, 0) / values.length;
        // The spread is the standard deviation: how far a typical sample is from the mean of the window.
        value = spec.stat === "std" ? Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length) : mean;
      }
      // The lift says its angle as a height in centimetres: so do these sentences, and the number a `fail` text quotes.
      const as = shownAs(spec.signal, facts.shown);
      const what = `${STAT_WORDS[spec.stat] ?? spec.stat} ${as?.name ?? signalName(spec.signal, facts.arm?.touches !== undefined)}`;
      // A distance held to a few centimetres is said in centimetres: "3.5 cm" against "3 cm", where metres to two places would say 0.03 against 0.03.
      const fine = unitOf(spec.signal, facts.kind) === "m" && Math.abs(spec.near !== undefined ? (spec.tolerance ?? 0) : (spec.max ?? spec.min ?? 1)) < 0.1 && (spec.near === undefined || (spec.tolerance ?? 0) > 0);
      const shown = (v: number): string => (as ? `${fmt(v * as.scale, 2)} ${as.unit}` : fine ? `${fmt(v * 100, 1)} cm` : fmt(v, 2));
      const bound = (v: number): string => (as ? `${num(v * as.scale)} ${as.unit}` : fine ? `${num(v * 100, 1)} cm` : num(v));
      const more = { value: value * (as?.scale ?? 1), short: `${STAT_WORDS[spec.stat] === "spread of" ? "spread" : (STAT_WORDS[spec.stat] ?? spec.stat)} ${shown(value)}` };
      if (spec.near !== undefined) {
        const off = Math.abs(value - spec.near);
        return off <= (spec.tolerance ?? 0)
          ? ok(`${cap(what)} is ${shown(value)}.`, undefined, more)
          : no(`${cap(what)} is ${shown(value)}, which is ${shown(off)} away from ${bound(spec.near)}.${fine ? ` It has to be within ${bound(spec.tolerance ?? 0)}.` : ""}`, undefined, more);
      }
      if (spec.min !== undefined && value < spec.min) return no(`${cap(what)} is ${shown(value)}. It should be at least ${bound(spec.min)}.`, undefined, more);
      if (spec.max !== undefined && value > spec.max) return no(`${cap(what)} is ${shown(value)}. It should be at most ${bound(spec.max)}.`, undefined, more);
      return ok(`${cap(what)} is ${shown(value)}.`, undefined, more);
    }
    case "tip-at": {
      const arm = facts.arm;
      if (!arm) return wrong("This check only works in an arm lab.");
      // The bench has touches to report, the arm seen from above has not.
      const bench = arm.touches !== undefined;
      let point = { x: spec.x ?? 0, y: spec.y ?? 0 };
      let tolerance = spec.tolerance ?? 0.02;
      if (spec.target !== undefined) {
        const target = arm.targets.find((t) => t.id === spec.target);
        if (!target) return wrong(`This scene has no target called “${spec.target}”.`);
        point = target;
        tolerance = spec.tolerance ?? target.r;
      }
      const d = dist(arm.tip, point);
      if (bench) {
        const where = spec.target !== undefined ? "the pad" : spot(point.x, point.y);
        // A miss by less than the text shows gets the digit that tells the two apart.
        const off = d > tolerance && small(d) === small(tolerance) ? `${(d * 1000).toFixed(2)} mm` : small(d);
        const more = { value: d, short: `${off} from ${where}` };
        return d <= tolerance + 1e-9
          ? ok(d < 0.0005 ? `The hand is on ${where}.` : `The hand is ${small(d)} from ${where}.`, undefined, more)
          : no(`The hand ended at ${spot(arm.tip.x, arm.tip.y, 3)}, ${off} from ${where}. It has to be within ${small(tolerance)}.`, undefined, more);
      }
      return d <= tolerance ? ok(`The tip is ${fmt(d * 100, 1)} cm from the point.`) : no(`The tip ended ${fmt(d * 100, 1)} cm away. It has to be within ${num(tolerance * 100, 1)} cm.`);
    }
    case "placed": {
      const arm = facts.arm;
      if (!arm) return wrong("This check only works in an arm lab.");
      const object = arm.objects.find((o) => o.id === spec.object);
      const zone = arm.zones.find((z) => z.id === spec.zone);
      if (!object) return wrong(`This scene has no object called “${spec.object}”.`);
      if (!zone) return wrong(`This scene has no zone called “${spec.zone}”.`);
      const thing = cap(the(object, spec.object));
      const d = dist(object, zone);
      if (arm.holding === spec.object) return no(`${thing} is still in the gripper. Let go of it with arm.grip(False).`);
      if (d > zone.r) return no(`${thing} ended ${fmt((d - zone.r) * 100, 0)} cm outside ${the(zone, spec.zone)}.`);
      return ok(`${thing} is in ${the(zone, spec.zone)}.`);
    }
    case "expr":
      // Decided in Python by the worker; it never reaches here.
      return no("Not evaluated.");
    case "trail-near":
      return trailNear(spec, facts);
    case "laps": {
      const track = facts.rover?.track;
      if (!track) return wrong("This check needs a track scene, such as “test-loop”.");
      if (!(spec.count >= 1)) return wrong("This check needs a count of 1 or more laps.");
      const par = spec.maxLapTime === "par";
      if (par && track.par === undefined) return wrong("This track has no par. Give `maxLapTime` as a number of seconds.");
      const limit: number | undefined = spec.maxLapTime === "par" ? track.par : spec.maxLapTime;
      const laps = track.laps.slice(0, spec.count);
      const times = laps.map((lap) => lap.seconds);
      if (limit !== undefined) {
        const slow = laps.findIndex((lap) => lap.seconds > limit + 1e-9);
        if (slow >= 0) {
          // A lap that misses by less than the tenth both numbers are written to gets one more digit: "11.94 s; the limit is 11.9 s".
          const close = fmt(laps[slow].seconds, 1) === fmt(limit, 1);
          const which = `Lap ${slow + 1} took ${fmt(laps[slow].seconds, close ? 2 : 1)} s`;
          return no(par ? `${which}; par is ${fmt(limit, 1)} s.` : `${which}; the limit is ${num(limit, 1)} s.`, laps[slow].t, { value: laps[slow].seconds, short: `${laps.length === 1 ? "lap" : "laps"} ${seconds(times)}` });
        }
      }
      if (laps.length < spec.count) {
        const done = laps.length === 0 ? "No lap was finished" : `Finished ${laps.length} of ${num(spec.count, 0)} laps`;
        const when = facts.status === "time-limit" ? ` before the ${num(facts.maxTime)} s time limit` : " before the program ended";
        return no(`${done}${when}.`, undefined, { value: laps.length, short: laps.length === 0 ? "no lap" : `${laps.length} of ${num(spec.count, 0)} laps, ${seconds(times)}` });
      }
      return ok(`${laps.length === 1 ? "A lap" : "Laps"} of ${seconds(times)}.`, laps[laps.length - 1].t, { value: Math.max(...times), short: `${laps.length === 1 ? "lap" : "laps"} ${seconds(times)}` });
    }
    case "stays-on-line": {
      const stretches = facts.rover?.offTape;
      if (!stretches) return wrong("This check needs a rover scene with tape on the floor.");
      const maxOff = spec.maxOff ?? DEFAULT_MAX_OFF;
      const lost = stretches.find((stretch) => stretch.to - stretch.from > maxOff + 1e-9);
      if (lost) {
        const where = lost.bend === undefined ? "" : lost.bend === "straight" ? ", on a straight" : `, on a ${lost.bend}-hand curve`;
        return no(`Left the tape at ${fmt(lost.from, 1)} s${where}.`, lost.from, { value: lost.from, short: `left the tape at ${fmt(lost.from, 1)} s` });
      }
      const longest = stretches.reduce((most, stretch) => Math.max(most, stretch.to - stretch.from), 0);
      return ok(longest > 0 ? `Off the tape for ${fmt(longest, 1)} s at most.` : "On the tape all the way.", undefined, { value: longest, short: "on the tape" });
    }
    case "visited": {
      const wanted = spec.states ?? [];
      if (wanted.length === 0) return wrong("This check names no states.");
      const runs = facts.states;
      if (!runs) return no(NO_STATES, undefined, { short: "no states plotted" });
      const first = new Map<string, number>();
      for (const run of runs) if (!first.has(run.value)) first.set(run.value, run.from);
      const missing = wanted.filter((state) => !first.has(state));
      if (missing.length > 0) {
        return no(`${cap(list(missing.map(quoted)))} never had a turn.`, undefined, { value: wanted.length - missing.length, short: `never in ${quoted(missing[0])}` });
      }
      const last = Math.max(...wanted.map((state) => first.get(state) ?? 0));
      return ok(wanted.length === 1 ? `In ${quoted(wanted[0])} from ${fmt(last, 1)} s.` : `Each had a turn, the last from ${fmt(last, 1)} s.`, last, { value: wanted.length, short: "every state visited" });
    }
    case "state-changes": {
      if (!(spec.max >= 0)) return wrong("This check needs `max`: the most changes of state allowed, 0 or more.");
      let until = end;
      if (spec.until !== undefined) {
        if (!(facts.rover?.goals ?? []).some((g) => g.id === spec.until)) return wrong(`This scene has no goal called “${spec.until}”.`);
        until = facts.rover?.reached.find((r) => r.id === spec.until)?.t ?? end;
      }
      const runs = facts.states;
      if (!runs) return no(NO_STATES, undefined, { short: "no states plotted" });
      // The first stretch is the state the program started in; every one after it began with a change.
      const changes = runs.slice(1).filter((run) => run.from <= until + 1e-9);
      const count = changes.length;
      const short = `${count} ${count === 1 ? "change" : "changes"} of state`;
      if (count > spec.max) {
        const rate = until > 0 ? count / until : 0;
        const fast = rate > 2 ? `, about ${num(rate, 0)} a second` : "";
        return no(`${cap(short)}${fast}. The limit is ${num(spec.max, 0)}.`, changes[spec.max].from, { value: count, short });
      }
      return ok(`${cap(short)}.`, until, { value: count, short });
    }
    case "state-count": {
      if (typeof spec.state !== "string" || spec.state === "") return wrong("This check needs `state`: the name of the state to count.");
      if (!(spec.max >= 0)) return wrong("This check needs `max`: the most times allowed, 0 or more.");
      const runs = facts.states;
      if (!runs) return no(NO_STATES, undefined, { short: "no states plotted" });
      const entries = runs.slice(1).filter((run) => run.value === spec.state);
      const count = entries.length;
      const name = quoted(spec.state);
      const short = count === 0 ? `never changed into ${name}` : `into ${name} ${times(count)}`;
      if (count > spec.max) {
        const when = count <= 6 ? ` at ${list(entries.map((run) => fmt(run.from, 1)))} s` : `, first at ${fmt(entries[0].from, 1)} s`;
        return no(`Changed into ${name} ${times(count)}:${when.replace(/^,/, "")}. The limit is ${spec.max === 0 ? "never" : times(spec.max)}.`, entries[spec.max].from, { value: count, short });
      }
      return ok(count === 0 ? `Never changed into ${name}.` : `Changed into ${name} ${times(count)}, at ${list(entries.map((run) => fmt(run.from, 1)))} s.`, undefined, { value: count, short });
    }
    case "coverage": {
      const rover = facts.rover;
      if (!rover?.coverage) return wrong("This check only works in a rover lab.");
      if (!(spec.min > 0 && spec.min <= 1)) return wrong("This check needs `min`: the share of the floor to cover, from 0 to 1, such as 0.8.");
      const { reachable, times: when } = rover.coverage();
      if (reachable === 0) return wrong("This scene has no floor the rover can reach from where it starts.");
      const limit = Math.min(spec.by ?? end, end);
      let inTime = 0;
      while (inTime < when.length && when[inTime] <= limit + 1e-9) inTime += 1;
      const needed = Math.ceil(spec.min * reachable - 1e-9);
      const share = inTime / reachable;
      const all = when.length / reachable;
      if (inTime >= needed) {
        const at = when[needed - 1];
        const more = all > spec.min + 0.005 ? `, and ${percent(all)} by the end` : "";
        return ok(`Covered ${num(spec.min * 100, 0)}% by ${fmt(at, 0)} s${more}.`, at, { value: all, short: `${percent(all)} covered` });
      }
      const late = spec.by !== undefined && when.length >= needed ? ` It reached ${num(spec.min * 100, 0)}% at ${fmt(when[needed - 1], 0)} s.` : "";
      const fell = rover.fell ? " The run ended when the rover fell." : "";
      return no(`Covered ${percent(share)} of the floor${spec.by !== undefined && limit < end ? ` by ${num(spec.by)} s` : ""}. It needs ${num(spec.min * 100, 0)}%.${late}${fell}`, undefined, { value: share, short: `${percent(share)} covered` });
    }
    case "never-stuck": {
      const rover = facts.rover;
      if (!rover?.stuck) return wrong("This check only works in a rover lab.");
      if (!(spec.window > 0) || !(spec.minMove > 0)) return wrong("This check needs `window`, in seconds, and `minMove`, in metres: { type: \"never-stuck\", window: 20, minMove: 0.05 }.");
      const stuck = rover.stuck(spec.window, spec.minMove);
      if (!stuck) return ok("Never stuck.", undefined, { short: "never stuck" });
      const state = stateAt(facts, stuck.from);
      return no(
        `Stuck at ${fmt(stuck.at, 1)} s: the rover's centre had not moved ${num(spec.minMove * 100, 1)} cm since ${fmt(stuck.from, 1)} s${state ? `, when it was in ${quoted(state)}` : ""}.`,
        stuck.at,
        { value: stuck.at, short: `stuck at ${fmt(stuck.at, 1)} s` },
      );
    }
    case "estimate":
      return estimate(spec, facts);
    case "no-falls": {
      const rover = facts.rover;
      if (!rover) return wrong("This check only works in a rover lab.");
      if (!rover.drops) return wrong("This scene has no drops, so there is nowhere to fall. Give the scene `drops`.");
      if (!rover.fell) return ok("Stayed on the floor.", undefined, { short: "no fall" });
      // The state that drove it over the edge is the one that gave the last wheel command. A program that changes
      // state, plots the new one and then sleeps is still moving on the old state's command until its next pass.
      const state = stateAt(facts, (rover.fell.commandedAt ?? rover.fell.t) - 1e-6);
      return no(`Fell down the stairs at ${fmt(rover.fell.t, 1)} s${state ? `, in ${quoted(state)}` : ""}.`, rover.fell.t, { value: rover.fell.t, short: `fell at ${fmt(rover.fell.t, 1)} s` });
    }
  }
}

/** An estimate older than this, s, when an `estimate` check looks is held against where the rover is by then, not where it was. */
const STALE = 1;

/** The pose the program believed in against the true one: at every moment it said, or by `at` (widgets.md C19). */
function estimate(spec: Extract<CheckSpec, { type: "estimate" }>, facts: Facts): Verdict {
  if (!facts.rover) return wrong("This check only works in a rover lab.");
  if (!(spec.within > 0)) return wrong("This check needs `within`: how far the estimate may be from the truth, in metres, such as 0.05.");
  const tx = facts.trace("x");
  const ty = facts.trace("y");
  const th = facts.trace("heading");
  const all = estimatesOf(facts.trace("plot:est_x"), facts.trace("plot:est_y"), facts.trace("plot:est_theta"));
  if (!tx || !ty || !th || all.length === 0) return no("No estimate was plotted. Plot est_x and est_y in the loop.", undefined, { short: "no estimate" });
  if (spec.heading !== undefined && all.every((one) => one.theta === null)) return no("Your estimate has no heading. Plot est_theta in the loop too.", undefined, { short: "no heading" });
  const step = tx.t.length > 1 ? tx.t[1] - tx.t[0] : 1;
  const truth = (t: number): Pose => {
    const i = Math.min(tx.t.length - 1, Math.max(0, t / step));
    const a = Math.floor(i);
    const b = Math.min(a + 1, tx.t.length - 1);
    const mix = (v: ArrayLike<number>): number => v[a] + (v[b] - v[a]) * (i - a);
    return { x: mix(tx.v), y: mix(ty.v), theta: mix(th.v) };
  };
  const turned = (one: EstimateGap): boolean => spec.heading !== undefined && (one.heading === null || one.heading > spec.heading + 1e-9);
  const degrees = (radians: number | null): string => `${fmt(deg(radians ?? 0), 0)}°`;

  if (spec.at !== undefined) {
    const by = Math.min(spec.at, facts.programTime);
    const when = `At ${num(by, 1)} s`;
    let last: Estimate | null = null;
    for (const one of all) if (one.t <= spec.at + 1e-6) last = one;
    if (!last) return no(`${when} your program had not plotted an estimate yet.`, by, { short: "no estimate" });
    // Judged against where the rover was when the program said so. A program that has gone quiet is judged by now.
    const [found] = gapsOf([by - last.t > STALE ? { ...last, t: by } : last], truth);
    const more = { value: found.gap, gauge: offBy(found.gap), short: `${offBy(found.gap)} out at ${num(by, 1)} s` };
    if (found.gap > spec.within + 1e-9) return no(`${when} your estimate was ${offBy(found.gap)} from the rover.`, by, more);
    if (turned(found)) return no(`${when} your estimate was in the right place, ${offBy(found.gap)} from the rover, but facing ${degrees(found.heading)} the wrong way.`, by, more);
    return ok(`Found at ${num(by, 1)} s: ${offBy(found.gap)}${found.heading === null ? "" : ` and ${degrees(found.heading)}`} from the truth.`, by, more);
  }

  const gaps = gapsOf(all, truth);
  let worst = gaps[0];
  for (const one of gaps) if (one.gap > worst.gap) worst = one;
  const more = { value: worst.gap, gauge: offBy(worst.gap), short: `estimate ${offBy(worst.gap)} out at most` };
  const outside = gaps.find((one) => one.gap > spec.within + 1e-9 || turned(one));
  if (!outside) return ok(`Your estimate stayed within ${offBy(worst.gap)} of the truth.`, undefined, more);
  const at = `at ${fmt(outside.t, 1)} s`;
  if (outside.gap <= spec.within + 1e-9) return no(`Your estimate faced ${degrees(outside.heading)} away from the truth ${at}. The limit is ${num(deg(spec.heading ?? 0), 0)}°.`, outside.t, more);
  // The first moment it was outside is where to look for the mistake; the worst says how bad it got.
  const first = offBy(outside.gap) === offBy(spec.within) ? `more than ${offBy(spec.within)}` : offBy(outside.gap);
  const grew = worst.gap > outside.gap * 1.5 && worst.t > outside.t ? ` At worst, at ${fmt(worst.t, 1)} s, it was ${offBy(worst.gap)} out.` : "";
  return no(`Your estimate was ${first} from the truth ${at}.${grew}`, outside.t, more);
}

/** The state the program said was in charge at time `t`, if it plots its state. */
function stateAt(facts: Facts, t: number): string | null {
  let state: string | null = null;
  for (const run of facts.states ?? []) {
    if (run.from > t + 1e-9) break;
    state = run.value;
  }
  return state;
}

/** A state held this long at the end of a failed run is one the program cannot get out of, s. */
const HELD = 20;
/** More changes of state than this each second, from the first change to the end of the run, is a rattle. */
const RATTLE = 2;
/** Fewer changes than this are not a rattle however close together they came. */
const RATTLE_LEAST = 10;

/**
 * What the lab says about a program's states under a run that failed a check (widgets.md C18), in the learner's
 * own names for them: a state it went into and never left, the one state it was in from start to end, and states
 * that change many times a second.
 */
export function stateNotes(facts: Facts, checks: readonly { pass: boolean }[]): string[] {
  const runs = facts.states;
  if (!runs || runs.length === 0 || checks.length === 0 || checks.every((check) => check.pass)) return [];
  // The wheels were locked because the arm was out: that is why it never left the state, and the console says so.
  if (typeof facts.mounted?.lockedAt === "number") return [];
  const end = facts.programTime;
  const notes: string[] = [];
  const mine = facts.arm && !facts.rover ? "Your arm" : "Your rover";
  const last = runs[runs.length - 1];
  const held = end - last.from;
  if (held >= HELD - 1e-9) {
    // A state it changed into and stayed in has no way out. One it started in and never left may have a
    // way out that was never taken, so that note only says what happened.
    notes.push(
      runs.length > 1
        ? `${mine} spent the last ${fmt(held, 0)} s in ${quoted(last.value)} and never left it. Every state needs a way out.`
        : `${mine} never left ${quoted(last.value)}: it was in that state from start to end.`,
    );
  }
  // The rate is taken from the first change on: a rover that drives for 9 s and then rattles for 30 is rattling.
  const changes = runs.length - 1;
  const span = changes > 0 ? end - runs[1].from : 0;
  const rate = span > 0 ? changes / span : 0;
  if (changes >= RATTLE_LEAST && rate > RATTLE) notes.push(`${mine} changed state ${num(rate, 0)} times a second.`);
  return notes;
}

/** The lesson's own `fail` text, with the check's number and time put in where it asks for them. */
function failText(text: string, verdict: Verdict): string {
  return text
    .replace(/\{value(?::(\d))?\}/g, (_, decimals: string | undefined) => (verdict.value === undefined ? "" : decimals !== undefined ? verdict.value.toFixed(Number(decimals)) : fmt(verdict.value, 2)))
    .replace(/\{cm(?::(\d))?\}/g, (_, decimals: string | undefined) => (verdict.value === undefined ? "" : (verdict.value * 100).toFixed(Number(decimals ?? 1))))
    .replace(/\{time\}/g, (verdict.when ?? verdict.at) === undefined ? "" : `${fmt(verdict.when ?? verdict.at ?? 0, 1)} s`);
}

/** Decide one built-in check. `expr` checks are decided separately, in Python. */
export function evaluateCheck(spec: CheckSpec, index: number, facts: Facts, scene: Scene): CheckResult {
  let verdict: Verdict;
  try {
    verdict = evaluate(spec, facts);
  } catch (error) {
    verdict = no(`This check could not be evaluated: ${error instanceof Error ? error.message : String(error)}`);
  }
  return {
    index,
    label: describeCheck(spec, scene).label,
    pass: verdict.pass,
    // A lesson can say it its own way, unless the check itself is set up wrong.
    message: verdict.pass || verdict.final || spec.fail === undefined ? verdict.message : failText(spec.fail, verdict),
    at: Math.min(verdict.at ?? facts.programTime, facts.programTime),
    ...(verdict.outline ? { outline: verdict.outline } : {}),
    ...(verdict.short ? { short: verdict.short } : {}),
    ...(verdict.gauge ? { gauge: verdict.gauge } : {}),
  };
}
