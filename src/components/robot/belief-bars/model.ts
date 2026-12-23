/**
 * The corridor of lesson 7.4, with no React: ten places in a loop, some with a doorway, and a chance for each place
 * that the robot is there. Sensing multiplies every chance by how likely the reading would be at that place and
 * then rescales; moving carries every chance along and spreads a little of it to the places either side.
 *
 * Each update is kept as a step with its parts (the factors, the total before rescaling, where each share of a
 * bar went), so the widget can draw the working and not only the result.
 */

export type Reading = "doorway" | "wall";
/** What a learner can do to a belief: sense one of the two readings, or move one place on. */
export type BeliefAction = Reading | "move";

export type MoveNoise = {
  /** The chance the robot moves exactly one place. */
  exact: number;
  /** The chance it does not move at all. */
  short: number;
  /** The chance it moves two places. */
  long: number;
};

export type Corridor = {
  places: number;
  /** `doors[i]` is true when place i has a doorway. */
  doors: boolean[];
  /** The corridor joins up: moving on from the last place lands on place 0. */
  loop: boolean;
  moveNoise: MoveNoise;
};

export const DEFAULT_NOISE: MoveNoise = { exact: 0.8, short: 0.1, long: 0.1 };

export function corridor(places = 10, doorways: readonly number[] = [1, 4, 5, 8], loop = true, moveNoise: MoveNoise = DEFAULT_NOISE): Corridor {
  const n = Math.max(2, Math.floor(places));
  const doors = new Array<boolean>(n).fill(false);
  for (const d of doorways) if (Number.isInteger(d) && d >= 0 && d < n) doors[d] = true;
  const sum = moveNoise.exact + moveNoise.short + moveNoise.long;
  const noise = sum > 0 ? { exact: moveNoise.exact / sum, short: moveNoise.short / sum, long: moveNoise.long / sum } : DEFAULT_NOISE;
  return { places: n, doors, loop, moveNoise: noise };
}

export type SenseStep = {
  kind: "sense";
  reading: Reading;
  /** How often the sensor is right, as used for this update. */
  right: number;
  before: number[];
  /** Whether the reading fits each place: a doorway reading fits a doorway, a wall reading fits a wall. */
  fits: boolean[];
  /** What each bar is multiplied by: `right` where the reading fits, `1 - right` where it does not. */
  factors: number[];
  multiplied: number[];
  /** What the multiplied bars add to. */
  total: number;
  /** The bars after rescaling. All zeros when the total was zero: there is nothing left to rescale. */
  after: number[];
  /** True when every place has been ruled out. */
  impossible: boolean;
};

export type Flow = {
  from: number;
  to: number;
  amount: number;
  part: keyof MoveNoise;
  /** True when this share went round the join, from the end of the corridor to its start. */
  wrapped: boolean;
};

export type MoveStep = {
  kind: "move";
  before: number[];
  /** Three shares of every bar: the one that moved a place, the one that stayed, the one that moved two. */
  flows: Flow[];
  after: number[];
};

export type BeliefStep = SenseStep | MoveStep;

export function evenBelief(c: Corridor): number[] {
  return new Array<number>(c.places).fill(1 / c.places);
}

/** Sense: multiply, then rescale. `right` is how often the sensor tells a doorway from a wall correctly. */
export function sense(c: Corridor, belief: readonly number[], reading: Reading, right = 0.9): SenseStep {
  const sawDoor = reading === "doorway";
  const fits = c.doors.map((door) => door === sawDoor);
  const factors = fits.map((fit) => (fit ? right : 1 - right));
  const multiplied = belief.map((b, i) => b * factors[i]);
  const total = multiplied.reduce((sum, v) => sum + v, 0);
  const impossible = !(total > 1e-12);
  const after = multiplied.map((v) => (impossible ? 0 : v / total));
  return { kind: "sense", reading, right, before: [...belief], fits, factors, multiplied, total, after, impossible };
}

/** Move one place on. Each bar is split three ways and the shares are added up where they land. */
export function move(c: Corridor, belief: readonly number[]): MoveStep {
  const n = c.places;
  const after = new Array<number>(n).fill(0);
  const flows: Flow[] = [];
  const parts: [keyof MoveNoise, number][] = [
    ["exact", 1],
    ["short", 0],
    ["long", 2],
  ];
  for (let from = 0; from < n; from++) {
    for (const [part, shift] of parts) {
      const amount = belief[from] * c.moveNoise[part];
      const raw = from + shift;
      const to = c.loop ? raw % n : Math.min(n - 1, raw);
      after[to] += amount;
      flows.push({ from, to, amount, part, wrapped: c.loop && raw >= n });
    }
  }
  return { kind: "move", before: [...belief], flows, after };
}

/** The highest bar, and the first place that holds it. */
export function highest(belief: readonly number[]): { place: number; value: number } {
  let place = 0;
  for (let i = 1; i < belief.length; i++) if (belief[i] > belief[place] + 1e-12) place = i;
  return { place, value: belief[place] ?? 0 };
}

export function totalOf(belief: readonly number[]): number {
  return belief.reduce((sum, v) => sum + v, 0);
}

/** The hidden robot of play mode: where it is, and the places where its sensor has already lied. */
export type HiddenRobot = { place: number; lied: number[] };

export function hiddenRobot(c: Corridor, start: number): HiddenRobot {
  return { place: ((Math.floor(start) % c.places) + c.places) % c.places, lied: [] };
}

/**
 * What the robot's sensor says where it stands. It tells the truth, except the first time the robot is at a
 * place listed in `wrongAt`. Returns the robot too, because a lie is used up.
 */
export function robotReads(c: Corridor, robot: HiddenRobot, wrongAt: readonly number[] = []): { reading: Reading; wrong: boolean; robot: HiddenRobot } {
  const door = c.doors[robot.place];
  const wrong = wrongAt.includes(robot.place) && !robot.lied.includes(robot.place);
  const sawDoor = wrong ? !door : door;
  return { reading: sawDoor ? "doorway" : "wall", wrong, robot: wrong ? { place: robot.place, lied: [...robot.lied, robot.place] } : robot };
}

/** The robot's wheels are better than its belief allows for: it moves exactly one place every time. */
export function robotMoves(c: Corridor, robot: HiddenRobot): HiddenRobot {
  const next = robot.place + 1;
  return { place: c.loop ? next % c.places : Math.min(c.places - 1, next), lied: robot.lied };
}

/** Apply a list of actions to an even belief and return every step: what a lesson's `after` prop starts from. */
export function replay(c: Corridor, actions: readonly BeliefAction[], right = 0.9): BeliefStep[] {
  const steps: BeliefStep[] = [];
  let belief = evenBelief(c);
  for (const action of actions) {
    const step = action === "move" ? move(c, belief) : sense(c, belief, action, right);
    steps.push(step);
    belief = step.after;
  }
  return steps;
}

/** A hidden robot's whole run: sense, then move and sense again, until it has taken `readings` readings. */
export function play(c: Corridor, start: number, wrongAt: readonly number[], readings: number, right = 0.9): { steps: BeliefStep[]; belief: number[]; robot: HiddenRobot } {
  const steps: BeliefStep[] = [];
  let belief = evenBelief(c);
  let robot = hiddenRobot(c, start);
  for (let k = 0; k < readings; k++) {
    if (k > 0) {
      robot = robotMoves(c, robot);
      const moved = move(c, belief);
      steps.push(moved);
      belief = moved.after;
    }
    const read = robotReads(c, robot, wrongAt);
    robot = read.robot;
    const sensed = sense(c, belief, read.reading, right);
    steps.push(sensed);
    belief = sensed.after;
  }
  return { steps, belief, robot };
}

/** One share of a bar on its way from the place it was to the place it lands, for drawing a move. */
export type Slice = {
  key: string;
  part: keyof MoveNoise;
  /** The column it is over. Past the last column for a share going round the join. */
  x: number;
  /** Where its foot is, and how tall it is, as chances. */
  y: number;
  height: number;
  /** 0 when the share looks like the rest of its bar, 1 when it is picked out as a share. */
  apart: number;
  wrapped: boolean;
  /** How far along its trip it is, 0 to 1. */
  trip: number;
};

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** The shares come apart in the first fifth of a move, travel for three fifths, and join up in the last fifth. */
export const MOVE_TIMING = { apart: 0.2, landed: 0.8 };

/**
 * A move part-way through, `k` from 0 to 1. At 0 the shares are stacked on the bars they came from; at 1 they
 * are stacked on the bars they make.
 */
export function moveSlices(step: MoveStep, k: number): Slice[] {
  const n = step.before.length;
  const order: (keyof MoveNoise)[] = ["exact", "short", "long"];
  const foot = new Array<number>(n).fill(0);
  const from = new Map<Flow, number>();
  for (const flow of step.flows) {
    from.set(flow, foot[flow.from]);
    foot[flow.from] += flow.amount;
  }
  const landed = new Array<number>(n).fill(0);
  const to = new Map<Flow, number>();
  for (const part of order) {
    for (const flow of step.flows) {
      if (flow.part !== part) continue;
      to.set(flow, landed[flow.to]);
      landed[flow.to] += flow.amount;
    }
  }
  const trip = smooth((k - MOVE_TIMING.apart) / (MOVE_TIMING.landed - MOVE_TIMING.apart));
  const apart = k < MOVE_TIMING.apart ? smooth(k / MOVE_TIMING.apart) : k > MOVE_TIMING.landed ? 1 - smooth((k - MOVE_TIMING.landed) / (1 - MOVE_TIMING.landed)) : 1;
  return step.flows.map((flow) => {
    const reach = flow.wrapped ? flow.to + n - flow.from : flow.to - flow.from;
    const y0 = from.get(flow) ?? 0;
    const y1 = to.get(flow) ?? 0;
    return { key: `${flow.from}-${flow.part}`, part: flow.part, x: flow.from + reach * trip, y: y0 + (y1 - y0) * trip, height: flow.amount, apart, wrapped: flow.wrapped, trip };
  });
}
