/**
 * Checks: the declarative pass/fail conditions a lesson author attaches to a code lab.
 *
 * `describeCheck` writes the label and hint shown before a run (used by the UI).
 * `evaluateCheck` decides one check from the facts of a finished run (used in the worker).
 * Both are pure, so they can run anywhere.
 */
import { type Pose } from "@/lib/sim";
import { angleDiff, deg, dist, fmt } from "@/lib/math/vec";
import type { ArmObject, ArmTarget, ArmZone, CheckResult, CheckSpec, LabKind, Scene } from "./types";

export type Trace = { t: ArrayLike<number>; v: ArrayLike<number> };

/** Everything known about a finished run. Built by the simulation host. */
export type Facts = {
  kind: LabKind;
  /** Simulated seconds at which the program ended. */
  programTime: number;
  status: "ok" | "time-limit";
  maxTime: number;
  console: string[];
  trace: (signal: string) => Trace | null;
  rover?: {
    pose: Pose;
    /** The program itself had commanded both wheels to zero when it ended. */
    commandedStop: boolean;
    distance: number;
    hits: { t: number; x: number; y: number }[];
    reached: { id: string; t: number }[];
    goals: { id: string; x: number; y: number; r: number; label?: string }[];
  };
  arm?: {
    q: number[];
    tip: { x: number; y: number };
    holding: string | null;
    objects: ArmObject[];
    zones: ArmZone[];
    targets: ArmTarget[];
    reached: { id: string; t: number }[];
  };
  motor?: { angle: number; speed: number; input: number };
};

/* -------------------------------------------------------------------------- */
/*  Wording                                                                   */
/* -------------------------------------------------------------------------- */

const num = (value: number, decimals = 2): string => String(Number(value.toFixed(decimals)));

/** "goal A" for single-character labels, “Finish” for words, the id when there is no label. */
function nameOf(thing: { id: string; label?: string } | undefined, noun: string, id: string): string {
  if (!thing) return `${noun} “${id}”`;
  const label = thing.label ?? thing.id;
  return /^[\p{L}\p{N}]$/u.test(label) ? `${noun} ${label}` : `“${label}”`;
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
  left: "left wheel speed",
  right: "right wheel speed",
  "turn-rate": "turn rate",
  "tip-x": "tip x",
  "tip-y": "tip y",
};

function signalName(signal: string): string {
  if (signal.startsWith("plot:")) return `“${signal.slice(5)}”`;
  if (/^q\d+$/.test(signal)) return `joint ${signal.slice(1)}`;
  return SIGNAL_NAMES[signal] ?? signal;
}

const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

type Places = {
  goals: { id: string; label?: string }[];
  targets: { id: string; label?: string }[];
  objects: { id: string; label?: string }[];
  zones: { id: string; label?: string }[];
};

function placesOf(scene: Scene | undefined): Places {
  if (scene?.kind === "rover") return { goals: scene.world.goals ?? [], targets: [], objects: [], zones: [] };
  if (scene?.kind === "arm") return { goals: [], targets: scene.targets, objects: scene.objects, zones: scene.zones };
  return { goals: [], targets: [], objects: [], zones: [] };
}

const goalIds = (spec: { goal?: string; goals?: string[] }): string[] => spec.goals ?? (spec.goal !== undefined ? [spec.goal] : []);

/** The label and one-line hint shown in the checks list before the run. */
export function describeCheck(spec: CheckSpec, scene?: Scene): { label: string; hint: string } {
  const places = placesOf(scene);
  const arm = scene?.kind === "arm";
  let label = "";
  let hint = "";
  switch (spec.type) {
    case "reach": {
      const ids = goalIds(spec);
      const names = ids.map((id) => (arm ? nameOf(places.targets.find((g) => g.id === id), "target", id) : nameOf(places.goals.find((g) => g.id === id), "goal", id)));
      label = `${arm ? "Touch" : "Reach"} ${list(names, spec.inOrder ? "then" : "and")}`;
      if (spec.by !== undefined) label += ` within ${num(spec.by)} s`;
      hint = arm ? "Bring the tip of the arm onto the marked point." : ids.length > 1 ? (spec.inOrder ? "Drive through each circle, in this order." : "Drive through each circle.") : "Drive the rover into the circle.";
      break;
    }
    case "stopped-in":
      label = `Stop inside ${nameOf(places.goals.find((g) => g.id === spec.goal), "goal", spec.goal)}`;
      hint = "End the program with the rover at rest inside the circle.";
      break;
    case "no-collisions":
      label = "Do not hit anything";
      hint = "The rover must not press against a wall or an obstacle.";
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
    case "settles":
      label = `${cap(signalName(spec.signal))} settles at ${num(spec.target)} by ${num(spec.by)} s`;
      hint = `It has to stay within ±${num(spec.tolerance, 3)} from then until the program ends.`;
      break;
    case "overshoot":
      label = `Overshoot under ${num(spec.maxPercent)}%`;
      hint = `How far the ${signalName(spec.signal)} goes past ${num(spec.target)}, as a share of the step.`;
      break;
    case "trace": {
      const what = `${spec.stat === "final" ? "Final" : spec.stat === "abs-max" ? "Largest" : cap(spec.stat)} ${signalName(spec.signal)}`;
      if (spec.near !== undefined) label = `${what} within ±${num(spec.tolerance ?? 0, 3)} of ${num(spec.near)}`;
      else if (spec.min !== undefined && spec.max !== undefined) label = `${what} between ${num(spec.min)} and ${num(spec.max)}`;
      else if (spec.min !== undefined) label = `${what} at least ${num(spec.min)}`;
      else label = `${what} at most ${num(spec.max ?? 0)}`;
      hint = "Measured from the recorded run.";
      break;
    }
    case "tip-at":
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
  }
  return { label: spec.label ?? label, hint: spec.hint ?? hint };
}

/* -------------------------------------------------------------------------- */
/*  Evaluation                                                                */
/* -------------------------------------------------------------------------- */

type Verdict = { pass: boolean; message: string; at?: number };

const ok = (message: string, at?: number): Verdict => ({ pass: true, message, at });
const no = (message: string, at?: number): Verdict => ({ pass: false, message, at });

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
  return no(`This lab does not record a signal called “${signal}”.`);
}

function evaluate(spec: CheckSpec, facts: Facts): Verdict {
  const end = facts.programTime;
  switch (spec.type) {
    case "reach": {
      const ids = goalIds(spec);
      const arm = facts.kind === "arm";
      const noun = arm ? "target" : "goal";
      const places: { id: string; x: number; y: number; r: number; label?: string }[] = arm ? (facts.arm?.targets ?? []) : (facts.rover?.goals ?? []);
      const reached = (arm ? facts.arm?.reached : facts.rover?.reached) ?? [];
      if (ids.length === 0) return no(`This check names no ${noun}.`);
      const times: number[] = [];
      for (const id of ids) {
        const place = places.find((p) => p.id === id);
        if (!place) return no(`This scene has no ${noun} called “${id}”.`);
        const hit = reached.find((r) => r.id === id);
        if (!hit) {
          const gap = closestApproach(facts, place.x, place.y);
          const who = arm ? "The tip" : "The rover";
          const near = gap === null ? "" : ` It came within ${fmt(Math.max(0, gap - place.r) * 100, 0)} cm of it.`;
          return no(`${who} never reached ${nameOf(place, noun, id)}.${near}`);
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
      if (spec.by !== undefined && last > spec.by) return no(`Reached at ${fmt(last, 1)} s. The limit is ${num(spec.by)} s.`, last);
      return ok(ids.length > 1 ? `All reached, the last at ${fmt(last, 1)} s.` : `Reached at ${fmt(last, 1)} s.`, last);
    }
    case "stopped-in": {
      const rover = facts.rover;
      if (!rover) return no("This check only works in a rover lab.");
      const goal = rover.goals.find((g) => g.id === spec.goal);
      if (!goal) return no(`This scene has no goal called “${spec.goal}”.`);
      const d = dist(rover.pose, goal);
      if (d > goal.r) {
        const everInside = rover.reached.some((r) => r.id === spec.goal);
        return no(
          everInside
            ? `The rover passed through the zone but ended ${fmt((d - goal.r) * 100, 0)} cm outside it.`
            : `The rover ended ${fmt((d - goal.r) * 100, 0)} cm outside the zone.`,
        );
      }
      if (!rover.commandedStop) return no("The rover was inside the zone but still driving when the program ended. Finish with robot.stop().");
      return ok(`Stopped ${fmt(d * 100, 0)} cm from the centre.`);
    }
    case "no-collisions": {
      const hits = facts.rover?.hits ?? [];
      if (hits.length === 0) return ok("Nothing was hit.");
      const more = hits.length > 1 ? `, and ${hits.length - 1} more ${hits.length === 2 ? "time" : "times"} after that` : "";
      return no(`The rover hit something at ${fmt(hits[0].t, 1)} s${more}.`, hits[0].t);
    }
    case "finish-within": {
      if (facts.status === "time-limit") return no(`The program was still running at the ${num(facts.maxTime)} s time limit.`);
      return end <= spec.seconds + 1e-6 ? ok(`Finished in ${fmt(end, 1)} s.`) : no(`Took ${fmt(end, 1)} s. The limit is ${num(spec.seconds)} s.`);
    }
    case "distance": {
      const d = facts.rover?.distance;
      if (d === undefined) return no("This check only works in a rover lab.");
      if (spec.min !== undefined && d < spec.min) return no(`Travelled ${fmt(d, 2)} m. It needs at least ${num(spec.min)} m.`);
      if (spec.max !== undefined && d > spec.max) return no(`Travelled ${fmt(d, 2)} m. The most allowed is ${num(spec.max)} m.`);
      return ok(`Travelled ${fmt(d, 2)} m.`);
    }
    case "final-heading": {
      const rover = facts.rover;
      if (!rover) return no("This check only works in a rover lab.");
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
      return no("This check needs `contains` or `matches`.");
    }
    case "settles": {
      const trace = facts.trace(spec.signal);
      if (!trace || trace.v.length === 0) return missingSignal(spec.signal);
      const name = signalName(spec.signal);
      if (end < spec.by - 1e-6) return no(`The program ended at ${fmt(end, 1)} s, before the ${num(spec.by)} s mark. Let it run longer.`);
      let lastOutside = -1;
      for (let i = 0; i < trace.v.length; i++) if (Math.abs(trace.v[i] - spec.target) > spec.tolerance) lastOutside = i;
      if (lastOutside === trace.v.length - 1) {
        const final = trace.v[lastOutside];
        return no(`The ${name} ended at ${fmt(final, 2)}, which is ${fmt(Math.abs(final - spec.target), 2)} away from ${num(spec.target)}.`);
      }
      const settledAt = lastOutside < 0 ? 0 : trace.t[lastOutside + 1];
      if (settledAt > spec.by + 1e-6) {
        return no(`The ${name} only stayed within ±${num(spec.tolerance, 3)} of ${num(spec.target)} from ${fmt(settledAt, 2)} s on. It has to get there by ${num(spec.by)} s.`);
      }
      return ok(`Within ±${num(spec.tolerance, 3)} from ${fmt(settledAt, 2)} s on.`);
    }
    case "overshoot": {
      const trace = facts.trace(spec.signal);
      if (!trace || trace.v.length === 0) return missingSignal(spec.signal);
      const from = spec.from ?? trace.v[0];
      const step = spec.target - from;
      if (Math.abs(step) < 1e-9) return no("The target equals the starting value, so there is no step to overshoot.");
      let peak = -Infinity;
      for (let i = 0; i < trace.v.length; i++) peak = Math.max(peak, (trace.v[i] - spec.target) / step);
      const percent = Math.max(0, peak) * 100;
      return percent <= spec.maxPercent + 1e-9
        ? ok(`Peak overshoot ${fmt(percent, 1)}%.`)
        : no(`Overshot by ${fmt(percent, 0)}%, reaching ${fmt(spec.target + peak * step, 2)}. The limit is ${num(spec.maxPercent)}%.`);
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
      else value = values.reduce((s, v) => s + v, 0) / values.length;
      const what = `${spec.stat === "final" ? "final" : spec.stat === "abs-max" ? "largest" : spec.stat} ${signalName(spec.signal)}`;
      if (spec.near !== undefined) {
        const off = Math.abs(value - spec.near);
        return off <= (spec.tolerance ?? 0) ? ok(`${cap(what)} is ${fmt(value, 2)}.`) : no(`${cap(what)} is ${fmt(value, 2)}, which is ${fmt(off, 2)} away from ${num(spec.near)}.`);
      }
      if (spec.min !== undefined && value < spec.min) return no(`${cap(what)} is ${fmt(value, 2)}. It should be at least ${num(spec.min)}.`);
      if (spec.max !== undefined && value > spec.max) return no(`${cap(what)} is ${fmt(value, 2)}. It should be at most ${num(spec.max)}.`);
      return ok(`${cap(what)} is ${fmt(value, 2)}.`);
    }
    case "tip-at": {
      const arm = facts.arm;
      if (!arm) return no("This check only works in an arm lab.");
      let point = { x: spec.x ?? 0, y: spec.y ?? 0 };
      let tolerance = spec.tolerance ?? 0.02;
      if (spec.target !== undefined) {
        const target = arm.targets.find((t) => t.id === spec.target);
        if (!target) return no(`This scene has no target called “${spec.target}”.`);
        point = target;
        tolerance = spec.tolerance ?? target.r;
      }
      const d = dist(arm.tip, point);
      return d <= tolerance ? ok(`The tip is ${fmt(d * 100, 1)} cm from the point.`) : no(`The tip ended ${fmt(d * 100, 1)} cm away. It has to be within ${num(tolerance * 100, 1)} cm.`);
    }
    case "placed": {
      const arm = facts.arm;
      if (!arm) return no("This check only works in an arm lab.");
      const object = arm.objects.find((o) => o.id === spec.object);
      const zone = arm.zones.find((z) => z.id === spec.zone);
      if (!object) return no(`This scene has no object called “${spec.object}”.`);
      if (!zone) return no(`This scene has no zone called “${spec.zone}”.`);
      const thing = cap(the(object, spec.object));
      const d = dist(object, zone);
      if (arm.holding === spec.object) return no(`${thing} is still in the gripper. Let go of it with arm.grip(False).`);
      if (d > zone.r) return no(`${thing} ended ${fmt((d - zone.r) * 100, 0)} cm outside ${the(zone, spec.zone)}.`);
      return ok(`${thing} is in ${the(zone, spec.zone)}.`);
    }
    case "expr":
      // Decided in Python by the worker; it never reaches here.
      return no("Not evaluated.");
  }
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
    message: verdict.message,
    at: Math.min(verdict.at ?? facts.programTime, facts.programTime),
  };
}
