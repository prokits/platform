"use client";

/**
 * The nine places of this lesson, and the learner's steering at each of them. The answers are kept in the browser, so
 * that a reload, the plot in the next step and the code lab all find the same ones.
 */
import { useMemo, useSyncExternalStore } from "react";
import { poseAt, readings, steering, tapeWorld } from "@/components/robot/line-zoom/model";

/** Width of the course's tape, m. */
export const TAPE = 0.04;
export const FLOOR = tapeWorld(TAPE);
/** The slider's ends and its step, rad/s. */
export const MAX_TURN = 3;
export const TURN_STEP = 0.1;

export type Place = {
  /** How far right of the tape's middle the rover's nose is, mm. Negative is left. */
  mm: number;
  /** What `line_error()` gives there, from the simulator's own floor sensors, to two decimals as the page shows it. */
  error: number;
};

/** One answer: what the rover saw, and how hard to turn, rad/s. Positive is left. */
export type Example = { mm: number; error: number; turn: number };

const cents = (value: number) => Math.round(value * 100) / 100 + 0;

/** From the furthest left to the furthest right. */
export const PLACES: readonly Place[] = [-40, -25, -12, -6, 0, 6, 12, 25, 40].map((mm) => ({ mm, error: cents(steering(readings(FLOOR, poseAt(mm / 1000, 0)))) }));

/** The order they are asked in, as positions in PLACES: shuffled, and the same for everybody. */
export const ORDER: readonly number[] = [7, 2, 5, 0, 4, 6, 1, 8, 3];

/** The sample answers, one for each of PLACES, rad/s. */
const SAMPLE: readonly number[] = [-2.5, -2, -1.2, -0.3, 0, 0.3, 1.2, 2, 2.5];

type Saved = { /** The learner's own, null where there is none yet. */ mine: readonly (number | null)[]; /** The sample answers stand in for them. */ sample: boolean };

const KEY = "setpoint:policies:answers";
const EMPTY: Saved = { mine: PLACES.map(() => null), sample: false };

const listeners = new Set<() => void>();
let known: { raw: string | null; saved: Saved } = { raw: null, saved: EMPTY };
/** Where the answers live when the browser will not let the page store anything. */
let memory: string | null = null;
let blocked = false;

function read(): string | null {
  if (blocked) return memory;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

const isTurn = (value: unknown): value is number => typeof value === "number" && Math.abs(value) <= MAX_TURN;

/** Whatever was stored, as answers. Anything that does not look like nine of them counts as none. */
function parse(raw: string | null): Saved {
  if (!raw) return EMPTY;
  try {
    const value = JSON.parse(raw) as { mine?: unknown; sample?: unknown } | null;
    if (!value || !Array.isArray(value.mine) || value.mine.length !== PLACES.length) return EMPTY;
    return { mine: value.mine.map((turn) => (isTurn(turn) ? turn : null)), sample: value.sample === true };
  } catch {
    return EMPTY;
  }
}

function snapshot(): Saved {
  const raw = read();
  if (raw !== known.raw) known = { raw, saved: parse(raw) };
  return known.saved;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function save(saved: Saved): void {
  const raw = JSON.stringify(saved);
  memory = raw;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    blocked = true;
  }
  known = { raw, saved };
  for (const listener of [...listeners]) listener();
}

export function keepAnswer(place: number, turn: number): void {
  const { mine } = snapshot();
  save({ mine: mine.map((old, i) => (i === place ? turn : old)), sample: false });
}

/** Put the sample answers in, or take them out again. The learner's own are kept either way. */
export function chooseSample(on: boolean): void {
  save({ ...snapshot(), sample: on });
}

export function clearAnswers(): void {
  save(EMPTY);
}

export type Answers = {
  /** One for each of PLACES, null where there is none yet. */
  turns: readonly (number | null)[];
  count: number;
  sample: boolean;
  /** The learner has given at least one of their own. */
  own: boolean;
  /** All nine as examples, or null until there are nine. */
  examples: Example[] | null;
};

export function useAnswers(): Answers {
  const saved = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  return useMemo(() => {
    const turns = saved.sample ? SAMPLE : saved.mine;
    const given = turns.filter((turn) => turn !== null);
    return {
      turns,
      count: given.length,
      sample: saved.sample,
      own: saved.mine.some((turn) => turn !== null),
      examples: given.length === PLACES.length ? PLACES.map((place, i) => ({ ...place, turn: turns[i] ?? 0 })) : null,
    };
  }, [saved]);
}

/* ---- fitting -------------------------------------------------------------------------------------------------- */

/** The k with the least total squared miss, rad/s: Σ(error × turn) ÷ Σ(error²). The nine places always have errors, so it is never a division by 0. */
export function bestGain(examples: readonly Example[]): number {
  const sxy = examples.reduce((sum, { error, turn }) => sum + error * turn, 0);
  const sxx = examples.reduce((sum, { error }) => sum + error * error, 0);
  return sxy / sxx;
}

export const totalMiss = (examples: readonly Example[], k: number): number => examples.reduce((sum, { error, turn }) => sum + (turn - k * error) ** 2, 0);

/** "+1.2", "−0.3", "0.0": a number that says which side it is on. */
export const signed = (value: number, decimals = 1): string => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(decimals)}`;

/** The examples as Python: "[(-1, -2.4), (-0.67, 1.1)]". */
export const asPython = (examples: readonly Example[]): string => `[${examples.map(({ error, turn }) => `(${error}, ${turn})`).join(", ")}]`;
