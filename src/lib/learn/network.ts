import { type Rng, createRng } from "@/lib/sim";

/**
 * The small network of chapter 10 and how it is taught (widgets.md S30): five scanner readings in, 16 units, one turn out.
 *
 * Everything here is worked out with +, −, ×, ÷ and square roots, which every browser rounds the same way, and never
 * with `Math.tanh` or `Math.exp`, which each browser works out in its own fashion. So the same examples give the same
 * 113 knobs, to the last bit, in Chromium, Firefox, WebKit and Node. No React here.
 */

export const INPUTS = 5;
export const HIDDEN = 16;
/** 16 × (5 + 1) + (16 + 1). */
export const KNOBS = HIDDEN * (INPUTS + 1) + (HIDDEN + 1);
/** Where the output's own knobs begin: a weight for each unit, then an offset. */
const OUT = HIDDEN * (INPUTS + 1);

/** The hardest turn a driver or a network can ask for, rad/s. */
export const MAX_TURN = 3;

/** The network sees no further than this, m. */
export const SIGHT = 1;

/** The knobs in order: for each unit its five weights and its offset, then the output's 16 weights and offset. */
export type Network = Float64Array;

/** Examples to learn from: the five readings, m, and the turn the driver was asking for, rad/s, one after the other. */
export const WIDTH = INPUTS + 1;

/* -------------------------------------------------------------------------- */
/*  Squashing                                                                 */
/* -------------------------------------------------------------------------- */

const LN2 = 0.6931471805599453;
/** 2 to the k, for k from 0 to 63. Exact. */
const POWER = Array.from({ length: 64 }, (_, k) => 2 ** k);

/** e to the y for y from 0 to 40: y is split into k halvings and a remainder within ±0.35, where a short series is exact to the last digit or two. */
function exp(y: number): number {
  const k = Math.floor(y / LN2 + 0.5);
  const r = y - k * LN2;
  let sum = 1 + r / 12;
  sum = 1 + (r / 11) * sum;
  sum = 1 + (r / 10) * sum;
  sum = 1 + (r / 9) * sum;
  sum = 1 + (r / 8) * sum;
  sum = 1 + (r / 7) * sum;
  sum = 1 + (r / 6) * sum;
  sum = 1 + (r / 5) * sum;
  sum = 1 + (r / 4) * sum;
  sum = 1 + (r / 3) * sum;
  sum = 1 + (r / 2) * sum;
  sum = 1 + r * sum;
  return sum * POWER[k];
}

/** The hyperbolic tangent, the same in every browser: squashes any number to between −1 and 1. */
export function squash(x: number): number {
  if (x > 19) return 1;
  if (x < -19) return -1;
  return x >= 0 ? 1 - 2 / (exp(2 * x) + 1) : 2 / (exp(-2 * x) + 1) - 1;
}

/** A reading as the network takes it: capped at 1 m, and about −1 to 1 for the distances in a corridor. */
export const scaled = (metres: number): number => ((metres < SIGHT ? metres : SIGHT) - 0.6) / 0.4;

/* -------------------------------------------------------------------------- */
/*  Asking it                                                                 */
/* -------------------------------------------------------------------------- */

/** The turn the network asks for, rad/s, from five readings in metres. */
export function askNetwork(knobs: Network, readings: ArrayLike<number>): number {
  let turn = knobs[OUT + HIDDEN];
  for (let j = 0; j < HIDDEN; j++) {
    const at = j * (INPUTS + 1);
    let sum = knobs[at + INPUTS];
    for (let i = 0; i < INPUTS; i++) sum += knobs[at + i] * scaled(readings[i]);
    turn += knobs[OUT + j] * squash(sum);
  }
  return turn > MAX_TURN ? MAX_TURN : turn < -MAX_TURN ? -MAX_TURN : turn;
}

/* -------------------------------------------------------------------------- */
/*  Teaching it                                                               */
/* -------------------------------------------------------------------------- */

export const PASSES = 300;
const BATCH = 32;
/** How far a nudge moves a knob to begin with. It shrinks steadily to nothing over the passes, so the network settles instead of ending wherever the last batch threw it. */
const STEP = 0.005;
/** The network always begins from the same knobs, and the examples are always dealt out in the same order. */
const SEED = 10;

function firstKnobs(rng: Rng): Network {
  const knobs = new Float64Array(KNOBS);
  const inner = Math.sqrt(6 / (INPUTS + HIDDEN));
  const outer = Math.sqrt(6 / (HIDDEN + 1));
  for (let j = 0; j < HIDDEN; j++) {
    for (let i = 0; i < INPUTS; i++) knobs[j * (INPUTS + 1) + i] = rng.range(-inner, inner);
    knobs[OUT + j] = rng.range(-outer, outer);
  }
  return knobs;
}

/**
 * Fits a network to examples by nudging its knobs: Adam, batches of 32, 300 passes over the examples, the nudges
 * smaller with every pass. Call `run` with a few passes at a time, so that a page can draw between them; how the passes
 * are split up changes nothing.
 */
export class Trainer {
  readonly count: number;
  /** The average squared miss of each finished pass, (rad/s)². */
  readonly misses: number[] = [];
  readonly knobs: Network;
  private readonly inputs: Float64Array;
  private readonly turns: Float64Array;
  private readonly order: Uint32Array;
  private readonly rng: Rng;
  private readonly slope = new Float64Array(KNOBS);
  private readonly mean = new Float64Array(KNOBS);
  private readonly square = new Float64Array(KNOBS);
  private readonly units = new Float64Array(HIDDEN);
  /** 0.9 and 0.999 to the power of the number of nudges so far. */
  private fade1 = 1;
  private fade2 = 1;

  constructor(examples: ArrayLike<number>, seed = SEED) {
    this.count = Math.floor(examples.length / WIDTH);
    this.inputs = new Float64Array(this.count * INPUTS);
    this.turns = new Float64Array(this.count);
    this.order = Uint32Array.from({ length: this.count }, (_, i) => i);
    for (let n = 0; n < this.count; n++) {
      for (let i = 0; i < INPUTS; i++) this.inputs[n * INPUTS + i] = scaled(examples[n * WIDTH + i]);
      this.turns[n] = examples[n * WIDTH + INPUTS];
    }
    this.rng = createRng(seed);
    this.knobs = firstKnobs(this.rng);
  }

  get done(): boolean {
    return this.misses.length >= PASSES;
  }

  /** Go over the examples this many times more, or until the 300 passes are done. */
  run(passes = 1): void {
    for (let k = 0; k < passes && !this.done; k++) this.pass();
  }

  private pass(): void {
    const { order, count, rng } = this;
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      const kept = order[i];
      order[i] = order[j];
      order[j] = kept;
    }
    let total = 0;
    for (let from = 0; from < count; from += BATCH) total += this.batch(from, Math.min(count, from + BATCH));
    this.misses.push(count > 0 ? total / count : 0);
  }

  /** One nudge of every knob, from the examples dealt to this batch. Returns the sum of their squared misses. */
  private batch(from: number, to: number): number {
    const { knobs, inputs, turns, order, slope, mean, square, units } = this;
    slope.fill(0);
    let total = 0;
    for (let n = from; n < to; n++) {
      const x = order[n] * INPUTS;
      const x0 = inputs[x];
      const x1 = inputs[x + 1];
      const x2 = inputs[x + 2];
      const x3 = inputs[x + 3];
      const x4 = inputs[x + 4];
      let turn = knobs[OUT + HIDDEN];
      for (let j = 0, at = 0; j < HIDDEN; j++, at += INPUTS + 1) {
        const unit = squash(knobs[at] * x0 + knobs[at + 1] * x1 + knobs[at + 2] * x2 + knobs[at + 3] * x3 + knobs[at + 4] * x4 + knobs[at + 5]);
        units[j] = unit;
        turn += knobs[OUT + j] * unit;
      }
      const miss = turn - turns[order[n]];
      total += miss * miss;
      slope[OUT + HIDDEN] += miss;
      for (let j = 0, at = 0; j < HIDDEN; j++, at += INPUTS + 1) {
        const unit = units[j];
        slope[OUT + j] += miss * unit;
        const back = miss * knobs[OUT + j] * (1 - unit * unit);
        slope[at] += back * x0;
        slope[at + 1] += back * x1;
        slope[at + 2] += back * x2;
        slope[at + 3] += back * x3;
        slope[at + 4] += back * x4;
        slope[at + 5] += back;
      }
    }
    this.fade1 *= 0.9;
    this.fade2 *= 0.999;
    const share = 2 / (to - from);
    const warm1 = 1 / (1 - this.fade1);
    const warm2 = 1 / (1 - this.fade2);
    const step = STEP * (1 - this.misses.length / PASSES);
    for (let i = 0; i < KNOBS; i++) {
      const g = slope[i] * share;
      mean[i] = 0.9 * mean[i] + 0.1 * g;
      square[i] = 0.999 * square[i] + 0.001 * g * g;
      knobs[i] -= (step * mean[i] * warm1) / (Math.sqrt(square[i] * warm2) + 1e-8);
    }
    return total;
  }
}

/** Train to the end in one go. */
export function teach(examples: ArrayLike<number>, seed = SEED): Trainer {
  const trainer = new Trainer(examples, seed);
  trainer.run(PASSES);
  return trainer;
}
