/**
 * State machines for lesson 6.1 onward, with no React: what a diagram needs to know (states, arrows, a colour for
 * each state), a record of a run (which state was in charge when, which arrows were taken), and the built-in
 * machines a lesson can show running before the learner writes one.
 */
import { type Machine, type MachineDef, type Rover, createMachine } from "@/lib/sim";

/** One arrow of a diagram: a rule for leaving `from` for `to`, in the lesson's words. */
export type Arrow = { from: string; to: string; label: string };

/** The colours a state can take. They are the status light's colours too, so the rover, its bubble and its band match. */
export type StateTone = "green" | "red" | "orange" | "violet" | "cyan" | "accent" | "yellow";

/** Given in this order to states that name no colour of their own. */
export const STATE_TONES: readonly StateTone[] = ["green", "red", "orange", "violet", "cyan", "accent", "yellow"];

/** A colour for every state: its own if the lesson gave one, otherwise the next unused one in `STATE_TONES`. */
export function stateTones(states: readonly string[], given: Readonly<Record<string, StateTone>> = {}): Record<string, StateTone> {
  const out: Record<string, StateTone> = {};
  const used = new Set<StateTone>(states.flatMap((s) => (given[s] ? [given[s]] : [])));
  const spare = STATE_TONES.filter((tone) => !used.has(tone));
  let next = 0;
  for (const state of states) {
    out[state] = given[state] ?? spare[next++ % Math.max(1, spare.length)] ?? STATE_TONES[0];
  }
  return out;
}

/** The arrow from one state to another, as an index into `arrows`, or -1. */
export function arrowIndex(arrows: readonly Arrow[], from: string, to: string): number {
  return arrows.findIndex((a) => a.from === from && a.to === to);
}

/** One stretch of a run spent in one state. `end` is null while it is still the state in charge. */
export type Band = { state: string; start: number; end: number | null };

/** A change of state: when, and between which states. `arrow` is its index in the diagram's arrows, or -1 if the diagram has no such arrow. */
export type Change = { t: number; from: string; to: string; arrow: number };

/** What a diagram and its lane draw from: the state in charge now, and everything that led to it. */
export type StateRecord = {
  current: string;
  /** Seconds the current state has been in charge. */
  since: number;
  bands: Band[];
  changes: Change[];
  /** How many times each arrow has been taken, by index. */
  taken: number[];
  visited: Set<string>;
};

/** Builds a `StateRecord` from a stream of "the state at time t". Feed it every look; it only notes the changes. */
export class StateLog {
  readonly arrows: readonly Arrow[];
  current: string;
  bands: Band[];
  changes: Change[] = [];
  taken: number[];
  visited: Set<string>;
  private now = 0;

  constructor(arrows: readonly Arrow[], initial: string) {
    this.arrows = arrows;
    this.current = initial;
    this.bands = [{ state: initial, start: 0, end: null }];
    this.taken = arrows.map(() => 0);
    this.visited = new Set([initial]);
  }

  /** The state in charge at time `t`, s. Returns the change if this is one. */
  feed(t: number, state: string): Change | null {
    this.now = t;
    if (state === this.current) return null;
    const arrow = arrowIndex(this.arrows, this.current, state);
    const change: Change = { t, from: this.current, to: state, arrow };
    this.bands[this.bands.length - 1].end = t;
    this.bands.push({ state, start: t, end: null });
    this.changes.push(change);
    if (arrow >= 0) this.taken[arrow] += 1;
    this.visited.add(state);
    this.current = state;
    return change;
  }

  /** Move the clock on without a look, so `since` keeps counting. */
  tick(t: number): void {
    this.now = t;
  }

  get time(): number {
    return this.now;
  }

  /** Seconds the current state has been in charge. */
  get since(): number {
    return this.now - this.bands[this.bands.length - 1].start;
  }

  /** The last change, if any. */
  get last(): Change | null {
    return this.changes[this.changes.length - 1] ?? null;
  }

  took(from: string, to: string): boolean {
    return this.changes.some((c) => c.from === from && c.to === to);
  }
}

/* -------------------------------------------------------------------------- */
/*  Built-in machines                                                         */
/* -------------------------------------------------------------------------- */

/** A machine a lesson can show running: its diagram, the room it runs in, and the program itself. */
export type BuiltIn = {
  scene: string;
  states: readonly string[];
  arrows: readonly Arrow[];
  tones: Readonly<Record<string, StateTone>>;
  initial: string;
  /** Looks a second: the program reads its sensors and sets its wheels this often, and holds its command between. */
  rate: number;
  /** A fresh program for one run. `step` is called before every simulation step with the time, s. */
  create: () => { step: (robot: Rover, t: number) => string };
};

/** Lesson 6.1's reference program, in numbers. */
export const BOX_FOLLOWER = {
  /** Follow: forward at `speed` m/s, turning `gain` rad/s for each unit of difference between the outer line sensors. */
  speed: 0.3,
  gain: 3,
  /** Back up: this long, s, at this speed, m/s. */
  backFor: 0.5,
  backSpeed: 0.2,
  /** Turn around: at this rate, rad/s, until a line sensor reads under `dark`, and for at least `guard` s. */
  turnRate: 2,
  dark: 0.5,
  guard: 1,
};

type FollowerState = "follow" | "back up" | "turn around";

const followerDef = (guard: number): MachineDef<FollowerState, Rover> => ({
  states: ["follow", "back up", "turn around"],
  transitions: [
    { from: "follow", to: "back up", when: (robot) => robot.bumper, label: "bumper pressed" },
    { from: "back up", to: "turn around", when: (_, held) => held >= BOX_FOLLOWER.backFor - 1e-9, label: "0.5 s passed" },
    { from: "turn around", to: "follow", when: (robot, held) => held >= guard - 1e-9 && Math.min(...robot.line()) < BOX_FOLLOWER.dark, label: "tape again, after 1 s" },
  ],
});

/**
 * The line follower with three states: follow the tape, back off when the bumper is pressed, turn round until the
 * tape is under a sensor again. `guard` is how long the turn must last before tape counts; with 0 the turn ends on
 * the tape the rover has just backed along, and it rattles against the box.
 */
export function boxFollower(guard: number = BOX_FOLLOWER.guard, rate = 50): BuiltIn {
  const def = followerDef(guard);
  return {
    scene: "box-on-line",
    states: def.states,
    arrows: def.transitions.map((t) => ({ from: t.from as string, to: t.to, label: guard === BOX_FOLLOWER.guard ? (t.label ?? "") : t.to === "follow" ? "tape again" : (t.label ?? "") })),
    tones: { follow: "green", "back up": "red", "turn around": "orange" },
    initial: "follow",
    rate,
    create: () => {
      const machine: Machine<FollowerState, Rover> = createMachine(def, "follow");
      const period = 1 / rate;
      let next = 0;
      let last = 0;
      return {
        step(robot, t) {
          if (t + 1e-9 < next) return machine.state;
          machine.step(robot, t - last);
          last = t;
          next += period;
          if (machine.state === "follow") {
            const line = robot.line();
            robot.setTwist(BOX_FOLLOWER.speed, BOX_FOLLOWER.gain * (line[line.length - 1] - line[0]));
          } else if (machine.state === "back up") robot.setTwist(-BOX_FOLLOWER.backSpeed, 0);
          else robot.setTwist(0, BOX_FOLLOWER.turnRate);
          return machine.state;
        },
      };
    },
  };
}

export const BUILT_IN = {
  "box-on-line": () => boxFollower(),
  "box-on-line-no-guard": () => boxFollower(0),
} satisfies Record<string, () => BuiltIn>;

export type BuiltInName = keyof typeof BUILT_IN;
