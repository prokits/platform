/** A small state machine described as data: a list of states and a list of arrows between them. Time is in seconds. */

/** One arrow of a state machine. */
export type Transition<S extends string = string, C = unknown> = {
  /** The state this arrow leaves: one name, a list of names, or "*" for every state. */
  from: S | readonly S[] | "*";
  /** The state it leads to. */
  to: S;
  /** The arrow is taken when this returns true. `timeInState` is how long the machine has been in its current state, s. */
  when: (ctx: C, timeInState: number) => boolean;
  /** Short name for the arrow, shown in the log. Defaults to "from → to". */
  label?: string;
};

/** A whole machine: its states, and its arrows in priority order. */
export type MachineDef<S extends string = string, C = unknown> = {
  /** Every state, in the order a diagram should list them. */
  states: readonly S[];
  /** Arrows in priority order: on each step the first one that leaves the current state and whose `when` is true is taken. */
  transitions: readonly Transition<S, C>[];
};

/** One line of a machine's log. */
export type TransitionRecord<S extends string = string> = {
  /** Time the arrow was taken, s since the machine started. */
  t: number;
  from: S;
  to: S;
  label: string;
  /** Position of the arrow in `def.transitions`, for lighting it up in a diagram. */
  index: number;
};

/** A running state machine. */
export type Machine<S extends string = string, C = unknown> = {
  readonly def: MachineDef<S, C>;
  /** The active state. */
  state: S;
  /** Seconds spent in the active state. */
  timeInState: number;
  /** Seconds since the machine started. */
  time: number;
  /** Every arrow taken so far, oldest first (the oldest are dropped past `maxHistory`). */
  history: TransitionRecord<S>[];
  /**
   * Advance by dt seconds, then take at most one arrow. Returns the arrow taken, or null if the machine stayed where it was.
   * `ctx` is whatever the `when` tests need to look at: sensor readings, the rover itself.
   */
  step(ctx: C, dt?: number): Transition<S, C> | null;
  /** Go back to the initial state (or the one given) and clear the clock and the log. */
  reset(state?: S): void;
};

const leaves = <S extends string>(from: S | readonly S[] | "*", state: S): boolean =>
  from === "*" || from === state || (typeof from !== "string" && from.includes(state));

/** The arrows that leave a state, in priority order. A state with none is a dead end: once in, the robot is stuck. */
export function transitionsFrom<S extends string, C>(def: MachineDef<S, C>, state: S): Transition<S, C>[] {
  return def.transitions.filter((t) => leaves(t.from, state));
}

/** Start a machine in the `initial` state. Throws if the definition names a state that is not in `states`. */
export function createMachine<S extends string, C = unknown>(def: MachineDef<S, C>, initial: S, options: { maxHistory?: number } = {}): Machine<S, C> {
  const maxHistory = options.maxHistory ?? 500;
  const known = new Set<string>(def.states);
  const check = (name: string, where: string): void => {
    if (!known.has(name)) throw new Error(`State machine: ${where} "${name}" is not one of the states (${def.states.join(", ")}).`);
  };
  check(initial, "initial state");
  def.transitions.forEach((t, i) => {
    check(t.to, `transition ${i} goes to`);
    if (t.from !== "*") for (const name of typeof t.from === "string" ? [t.from] : t.from) check(name, `transition ${i} leaves`);
  });

  const machine: Machine<S, C> = {
    def,
    state: initial,
    timeInState: 0,
    time: 0,
    history: [],
    step(ctx, dt = 0) {
      machine.time += dt;
      machine.timeInState += dt;
      for (let index = 0; index < def.transitions.length; index++) {
        const t = def.transitions[index];
        if (!leaves(t.from, machine.state) || !t.when(ctx, machine.timeInState)) continue;
        machine.history.push({ t: machine.time, from: machine.state, to: t.to, label: t.label ?? `${machine.state} → ${t.to}`, index });
        if (machine.history.length > maxHistory) machine.history.shift();
        machine.state = t.to;
        machine.timeInState = 0;
        return t;
      }
      return null;
    },
    reset(state = initial) {
      check(state, "reset state");
      machine.state = state;
      machine.timeInState = 0;
      machine.time = 0;
      machine.history.length = 0;
    },
  };
  return machine;
}
