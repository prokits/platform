import { type Rng, createRng } from "./rng";
import type { Rover } from "./rover";

/**
 * Ready-made rover programs, written as plain data so a lesson file can name one without any code.
 * They are what a learner's first loops look like: read the sensors a fixed number of times a second,
 * decide, and hold the last command until the next look.
 */
export type Behaviour =
  /** Wheel commands (-1..1) held for a time, one after another. The rover stops after the last step. */
  | { type: "timed"; steps: [left: number, right: number, seconds: number][] }
  /**
   * Drive forward at `speed` m/s. When the distance ahead drops under `near` m, spin until it is over `clear` m.
   * `turn: "random"` is lesson 6.3's wander: each turn goes left or right at random at 2 rad/s, for a random 0.8 to
   * 2.4 s, and then on until the way ahead is clear. `backOff`: after a bump, reverse at 0.2 m/s for this many
   * seconds, then turn.
   */
  | { type: "wander"; speed: number; near: number; clear: number; turn?: "left" | "right" | "random"; backOff?: number }
  /** Drive forward at `speed` m/s until the distance ahead is under `distance` m, then stop for good. */
  | { type: "stop-at"; speed: number; distance: number }
  /** Follow dark tape: drive at `speed` m/s and turn toward the darker of the two outer line sensors, `gain` rad/s per unit of difference. */
  | { type: "follow-line"; speed: number; gain: number }
  /**
   * Hold the distance ahead at `target` m by driving straight forward and back, never turning.
   * "on-off": `speed` m/s forward when the reading is over the target, the same in reverse when it is under.
   * "proportional": `gain` (1/s) times how far the reading is over the target, limited to `speed` m/s either way.
   */
  | { type: "hold-distance"; law: "on-off" | "proportional"; target: number; speed: number; gain?: number }
  /** A Python program, run by the code lab. It has no controller here. */
  | { type: "python"; code: string };

/** Wheel command used while a wandering rover spins on the spot. */
const SPIN = 0.5;
/** The random turn of lesson 6.3's wander: how fast, rad/s, and the least and most time it lasts, s. */
const RANDOM_TURN = { rate: 2, least: 0.8, most: 2.4 };
/** How fast a wandering rover backs away from what it bumped into, m/s. */
const BACK_OFF = 0.2;

export type BehaviourController = {
  /** Call before every simulation step. */
  step: (robot: Rover, t: number) => void;
  /** What the rule decided on its last look, in a few words: for a "think" readout. */
  note: () => string;
  /** How many times the rule has looked at its sensors. */
  looks: () => number;
  /** True once the behaviour has nothing more to do (a timed program that has ended, a stop-at that has stopped). */
  done: () => boolean;
};

/** How long a behaviour takes, s, when that is known before running it. */
export function behaviourDuration(behaviour: Behaviour): number | undefined {
  if (behaviour.type !== "timed") return undefined;
  return behaviour.steps.reduce((sum, step) => sum + step[2], 0);
}

/**
 * Turn a behaviour into something that drives a rover. It looks at the sensors `loopRate` times a second
 * and holds its last command in between, exactly as a learner's loop with `sleep(1 / loopRate)` would.
 * It keeps state, so make a new one for every run.
 *
 * The behaviour's numbers are read at every look, and `loopRate` may be a function, so a slider can change
 * either while the rover is running.
 *
 * `rng` is where a wander with `turn: "random"` gets its luck: the same stream gives the same drive.
 */
export function createBehaviour(behaviour: Behaviour, loopRate: number | (() => number) = 20, rng: Rng = createRng(1)): BehaviourController {
  const period = (): number => 1 / Math.max(0.01, typeof loopRate === "function" ? loopRate() : loopRate);
  let next = 0;
  let count = 0;
  let note = "";
  let finished = false;
  let turning = false;
  /** A random turn: which way, and when it may end. */
  let side = 1;
  let until = 0;
  /** Backing off from a bump until then. */
  let backing = -1;

  const look = (robot: Rover, t: number): void => {
    switch (behaviour.type) {
      case "wander": {
        const d = robot.range();
        const random = behaviour.turn === "random";
        const begin = (): void => {
          turning = true;
          if (!random) return;
          side = rng.next() < 0.5 ? -1 : 1;
          until = t + rng.range(RANDOM_TURN.least, RANDOM_TURN.most);
        };
        if (backing >= 0) {
          // Time up: turn away from whatever it was.
          if (t >= backing - 1e-9) {
            backing = -1;
            begin();
          }
        } else if (turning) {
          if (d > behaviour.clear && (!random || t > until)) turning = false;
        } else if ((behaviour.backOff ?? 0) > 0 && robot.bumper) {
          backing = t + (behaviour.backOff ?? 0);
        } else if (d < behaviour.near) begin();
        if (backing >= 0) {
          robot.setTwist(-BACK_OFF, 0);
          note = "bumped: back up";
        } else if (turning && random) {
          robot.setTwist(0, RANDOM_TURN.rate * side);
          note = `near: turn ${side > 0 ? "left" : "right"}`;
        } else if (turning) {
          const s = behaviour.turn === "right" ? -1 : 1;
          robot.setWheels(-SPIN * s, SPIN * s);
          note = `near: turn ${behaviour.turn ?? "left"}`;
        } else {
          robot.setTwist(behaviour.speed, 0);
          note = "far: drive";
        }
        return;
      }
      case "stop-at": {
        if (finished || robot.range() < behaviour.distance) {
          finished = true;
          robot.stop();
          note = "close: stop";
        } else {
          robot.setTwist(behaviour.speed, 0);
          note = "far: drive";
        }
        return;
      }
      case "hold-distance": {
        const error = robot.range() - behaviour.target;
        if (behaviour.law === "on-off") {
          const forward = error > 0;
          robot.setTwist(forward ? behaviour.speed : -behaviour.speed, 0);
          note = forward ? "too far: forward" : "too close: back";
        } else {
          const v = Math.min(behaviour.speed, Math.max(-behaviour.speed, (behaviour.gain ?? 1) * error));
          robot.setTwist(v, 0);
          note = Math.abs(v) < 0.005 ? "on target: stop" : `${v > 0 ? "forward" : "back"} at ${Math.abs(v).toFixed(2)} m/s`;
        }
        return;
      }
      case "follow-line": {
        const line = robot.line();
        const diff = line[line.length - 1] - line[0];
        robot.setTwist(behaviour.speed, behaviour.gain * diff);
        note = Math.abs(diff) < 0.05 ? "centred" : diff > 0 ? "steer left" : "steer right";
        return;
      }
      case "timed":
      case "python":
        return;
    }
  };

  return {
    step(robot, t) {
      if (behaviour.type === "python") return;
      if (behaviour.type === "timed") {
        // A timed program is not a loop: each command starts exactly when the one before it ends.
        let start = 0;
        for (const [left, right, seconds] of behaviour.steps) {
          if (t < start + seconds - 1e-9) {
            robot.setWheels(left, right);
            note = `wheels(${left}, ${right})`;
            return;
          }
          start += seconds;
        }
        robot.stop();
        note = "stop";
        finished = true;
        return;
      }
      if (t + 1e-9 < next) return;
      next = t + period();
      count += 1;
      look(robot, t);
    },
    note: () => note,
    looks: () => count,
    done: () => finished,
  };
}
