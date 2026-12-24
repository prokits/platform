/**
 * Chapter 9's programs, written against the arm bench simulator the way a learner's Python drives it: `ik` from
 * lesson 9.2, `move_straight` from 9.3, `pick` from 9.5, `place` and the sorter from 9.6. The tests run them to pin
 * the chapter's numbers, and a page can play one back without a code lab. No React and no Python.
 */
import { BENCH_ARM, type Joints } from "./bench-arm";
import type { BenchSim } from "./bench-sim";

/** Lesson 9.2's `ik`: the shoulder and elbow angles that put the hand at (x, y), or null out of reach. */
export function armIk(x: number, y: number, elbow: -1 | 1): Joints | null {
  const [l1, l2] = BENCH_ARM.links;
  const c = (x * x + y * y - l1 * l1 - l2 * l2) / (2 * l1 * l2);
  if (c < -1 || c > 1) return null;
  const q2 = elbow * Math.acos(c);
  return [Math.atan2(y, x) - Math.atan2(l2 * Math.sin(q2), l1 + l2 * Math.cos(q2)), q2];
}

export type PickOptions = {
  /** How far above the surface the wrist goes down to, m. The reference is 0.06: fingertips meeting 1 cm up. */
  down?: number;
  /** Wait the 0.2 s the fingers take before lifting. */
  wait?: boolean;
  /** How fast the straight moves go, m/s. */
  speed?: number;
  /** How the hand goes down: on a straight line, as the reference does, or with a joint move. */
  descend?: "straight" | "joint";
};

export type ArmRun = {
  sleep(seconds: number): void;
  /** Start a move and return at once, as `arm.set_joints` does. */
  setJoints(q: Joints): void;
  /** Move and wait until the arm has arrived or stopped, as `arm.move_joints` does. */
  moveJoints(q: Joints): void;
  moveStraight(x: number, y: number, elbow: -1 | 1, speed: number): void;
  /** Lesson 9.5's `pick`: what the fingers hold afterwards, or null. */
  pick(x: number, y: number, options?: PickOptions): string | null;
  /** Lesson 9.6's `place`. `how` is the call that swings the arm there. */
  place(x: number, y: number, how?: "move" | "set"): void;
};

/**
 * The calls a program makes, stepping `sim` as time passes. `onStep` runs after every step, for a recording.
 * Nothing steps past `limit` seconds, so a program that would wait for ever comes back.
 */
export function armRun(sim: BenchSim, options: { dt?: number; limit?: number; onStep?: (sim: BenchSim) => void } = {}): ArmRun {
  const { dt = 0.01, limit = 600, onStep } = options;
  const step = () => {
    if (sim.t >= limit - 1e-9) return false;
    sim.step(dt);
    onStep?.(sim);
    return true;
  };
  const sleep = (seconds: number) => {
    for (let i = 0, n = Math.round(seconds / dt); i < n; i++) if (!step()) return;
  };
  const setJoints = (q: Joints) => sim.setJoints(q);
  const moveJoints = (q: Joints) => {
    sim.setJoints(q);
    while (step() && !sim.arrived());
  };
  const moveStraight = (x: number, y: number, elbow: -1 | 1, speed: number) => {
    const from = sim.tip();
    const steps = Math.max(1, Math.round(Math.hypot(x - from.x, y - from.y) / (speed * 0.02)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const q = armIk(from.x + (x - from.x) * t, from.y + (y - from.y) * t, elbow);
      if (q) sim.setJoints(q);
      sleep(0.02);
    }
  };
  const side = (x: number): -1 | 1 => (x > 0 ? -1 : 1);
  const pick = (x: number, y: number, { down = 0.06, wait = true, speed = 0.1, descend = "straight" }: PickOptions = {}) => {
    const elbow = side(x);
    sim.grip(false);
    const above = armIk(x, y + 0.14, elbow);
    if (above) moveJoints(above);
    const low = armIk(x, y + down, elbow);
    if (descend === "joint" && low) moveJoints(low);
    else moveStraight(x, y + down, elbow, speed);
    sim.grip(true);
    if (wait) sleep(0.2);
    moveStraight(x, y + 0.15, elbow, speed);
    return sim.holding();
  };
  const place = (x: number, y: number, how: "move" | "set" = "move") => {
    const q = armIk(x, y + 0.09, side(x));
    if (q) (how === "set" ? setJoints : moveJoints)(q);
    sim.grip(false);
    sleep(0.2);
  };
  return { sleep, setJoints, moveJoints, moveStraight, pick, place };
}

/** Lesson 9.6's sorter: wait for an item, pick it, and place it over the bin of its colour. Returns how many picks came up empty. */
export function sortItems(sim: BenchSim, run: ArmRun, options: { count?: number; pick?: PickOptions; place?: "move" | "set"; limit?: number } = {}): number {
  const { count = 10, limit = 600 } = options;
  const bins = sim.bins();
  let missed = 0;
  for (let k = 0; k < count; k++) {
    let seen = sim.look();
    while (seen === null && sim.t < limit - 0.05) {
      run.sleep(0.05);
      seen = sim.look();
    }
    if (seen === null) break;
    const [colour, , x] = seen;
    if (run.pick(x, BENCH_ARM.table.y, options.pick) === null) {
      missed += 1;
      continue;
    }
    const [binX, lipY] = bins[colour];
    run.place(binX, lipY, options.place);
  }
  return missed;
}
