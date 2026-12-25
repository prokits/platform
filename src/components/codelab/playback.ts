/**
 * Playing a recording back, for everything that shows one: the code lab's own picture and recorder strip, and the
 * widgets that sit on a finished run (FlightRecorder, ClipQuiz, ExplainMoment).
 *
 * `Playback` is the little a view needs to draw a run at a time and to move that time. A lab's controller is one;
 * `Player` is the other, for a run that is already over. Nothing here touches React or the page, so the rules
 * (where a step lands, whether a picked moment counts, what a saved answer copies) are tested without a browser.
 */
import type { Recording } from "@/lib/python";

export interface Playback {
  subscribe: (listener: () => void) => () => void;
  /** Goes up on every change, each playback frame included. */
  readonly tick: number;
  /** The run being shown. Null before there is one. */
  readonly recording: Recording | null;
  /** Playback time, seconds into the recording. */
  readonly t: number;
  readonly playing: boolean;
  readonly duration: number;
  /** The whole run is known, so what comes after `t` can be drawn and scrubbed to. */
  readonly complete: boolean;
  seek(t: number): void;
  togglePlay(): void;
}

/** One press of a step button, seconds. */
export const STEP = 0.05;

const clamp = (value: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, value));

/** Plays one finished recording: play, pause, scrub, step, and "play this stretch and stop there". */
export class Player implements Playback {
  recording: Recording | null = null;
  t = 0;
  playing = false;
  speed = 1;
  tick = 0;
  /** Times playback has run to the end of the recording by itself. */
  plays = 0;
  /** Where playback pauses by itself before the end: the moment asked for with `playTo`. */
  private stopAt: number | null = null;
  private listeners = new Set<() => void>();

  constructor(speed = 1) {
    if (speed > 0) this.speed = speed;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    this.tick += 1;
    for (const listener of [...this.listeners]) listener();
  }

  get duration(): number {
    return this.recording?.duration ?? 0;
  }

  get complete(): boolean {
    return Boolean(this.recording?.done);
  }

  /** True when there are frames to show. */
  get usable(): boolean {
    return Boolean(this.recording?.layout) && this.duration > 0;
  }

  get atEnd(): boolean {
    return this.usable && this.t >= this.duration - 1e-6;
  }

  /** Show a recording, from its start unless told where. Loading the one already shown changes nothing. */
  load(recording: Recording | null, at = 0): void {
    if (recording === this.recording) return;
    this.recording = recording;
    this.playing = false;
    this.stopAt = null;
    this.plays = 0;
    this.t = clamp(at, 0, this.duration);
    this.emit();
  }

  setSpeed(speed: number): void {
    if (!(speed > 0) || speed === this.speed) return;
    this.speed = speed;
    this.emit();
  }

  /** Called once per animation frame while `playing`. */
  advance(dt: number): void {
    if (!this.playing) return;
    if (!this.usable) {
      this.playing = false;
      this.emit();
      return;
    }
    const end = this.stopAt ?? this.duration;
    this.t = Math.min(end, this.t + dt * this.speed);
    if (this.t >= end - 1e-6) {
      this.t = end;
      this.playing = false;
      if (this.stopAt === null) this.plays += 1;
      this.stopAt = null;
    }
    this.emit();
  }

  seek(t: number): void {
    if (!this.usable) return;
    this.t = clamp(t, 0, this.duration);
    this.playing = false;
    this.stopAt = null;
    this.emit();
  }

  /** Start from the beginning when at the end, otherwise from here. */
  play(): void {
    if (!this.usable || this.playing) return;
    if (this.atEnd) this.t = 0;
    this.stopAt = null;
    this.playing = true;
    this.emit();
  }

  togglePlay(): void {
    if (!this.usable) return;
    if (!this.playing) return this.play();
    this.playing = false;
    this.stopAt = null;
    this.emit();
  }

  /** One step forward or back, landing on a whole step so the clock reads 1.05, 1.10, 1.15. */
  step(direction: 1 | -1): void {
    if (!this.usable) return;
    const steps = this.t / STEP;
    // From between two steps, the first press goes to the nearer one in that direction.
    const whole = direction > 0 ? Math.floor(steps + 1e-6) + 1 : Math.ceil(steps - 1e-6) - 1;
    this.seek(Math.round(whole * STEP * 1000) / 1000);
  }

  /**
   * Play a stretch and pause at its end: "watch what led to this". `instant` goes straight to the end of the
   * stretch, for someone who asked for less motion.
   */
  playTo(from: number, to: number, instant = false): void {
    if (!this.usable) return;
    const end = clamp(to, 0, this.duration);
    const start = clamp(Math.min(from, end), 0, this.duration);
    const moves = !instant && end > start;
    this.t = moves ? start : end;
    this.stopAt = moves ? end : null;
    this.playing = moves;
    this.emit();
  }

  /** Go to the end and count the run as watched: for someone who asked for less motion. */
  finish(): void {
    if (!this.usable) return;
    this.t = this.duration;
    this.playing = false;
    this.stopAt = null;
    this.plays += 1;
    this.emit();
  }
}

/* -------------------------------------------------------------------------- */
/*  Marks and picked moments                                                  */
/* -------------------------------------------------------------------------- */

/** An author's note on a run: a time, what to say about it, and optionally a place in the world. */
export type Mark = { t: number; label: string; x?: number; y?: number };

/** Marks in time order, each with the number it is shown under (1, 2, 3 in time order), inside the run. */
export function numberMarks(marks: readonly Mark[] | undefined, duration: number): (Mark & { n: number })[] {
  return [...(marks ?? [])]
    .filter((mark) => Number.isFinite(mark.t) && typeof mark.label === "string")
    .sort((a, b) => a.t - b.t)
    .map((mark, i) => ({ ...mark, t: duration > 0 ? clamp(mark.t, 0, duration) : Math.max(0, mark.t), n: i + 1 }));
}

export type PickMoment = {
  /** What to look for: "Find the moment the rover first sees the box." */
  prompt: string;
  /** The stretch of the run that counts, in seconds. */
  window: [number, number];
  feedback: { inside: string; outside: string };
};

/** After this many misses the window is drawn on the timeline. */
export const PICK_REVEAL_AFTER = 2;

/** Whether a picked time counts, how many misses that makes, and whether the window is to be shown now. */
export function judgePick(t: number, window: readonly [number, number], missesBefore: number): { inside: boolean; misses: number; reveal: boolean } {
  const lo = Math.min(window[0], window[1]);
  const hi = Math.max(window[0], window[1]);
  // The clock shows hundredths, so a time that reads as the edge of the window is in it.
  const inside = t >= lo - 0.005 && t <= hi + 0.005;
  const misses = missesBefore + (inside ? 0 : 1);
  return { inside, misses, reveal: !inside && misses >= PICK_REVEAL_AFTER };
}

/* -------------------------------------------------------------------------- */
/*  A written explanation of a moment                                         */
/* -------------------------------------------------------------------------- */

export const EXPLAIN_PROMPT = "Pick one moment in one run, give its time, and explain why your robot did what it did.";
export const EXPLAIN_MIN_WORDS = 15;

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** The moment an explanation is about. */
export type Moment = {
  /** Seconds into the run. */
  t: number;
  /** The run's seed, when its world names one. */
  seed?: number;
  /** The case the run was in, when the lab has several. */
  label?: string;
};

export type SavedExplanation = { moment: Moment; text: string; link?: string };

/** "2.35 s", "2.35 s in Wall at 1.0 m", "2.35 s, seed 12". A building is called by its seed already: "11.80 s in Building 93". */
export function momentText({ t, label, seed }: Moment): string {
  const said = seed === undefined || label?.endsWith(` ${seed}`);
  return `${t.toFixed(2)} s${label ? ` in ${label}` : ""}${said ? "" : `, seed ${seed}`}`;
}

/** True when the answer is ready to save: a moment chosen and enough words about it. */
export function explanationReady(moment: Moment | null, text: string, minWords: number): boolean {
  return moment !== null && countWords(text) >= Math.max(1, minWords);
}

/** What "Copy" puts on the clipboard: the moment, the answer and the link that replays the run. */
export function explanationCopy(saved: SavedExplanation): string {
  return [`Moment: ${momentText(saved.moment)}`, saved.text.trim(), ...(saved.link ? [`Replay: ${saved.link}`] : [])].join("\n\n");
}

/** A saved explanation read back from storage. Null when the text is not one. */
export function readExplanation(raw: string | null): SavedExplanation | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SavedExplanation> | null;
    if (!value || typeof value.text !== "string" || !value.moment || typeof value.moment.t !== "number" || !Number.isFinite(value.moment.t)) return null;
    const moment: Moment = { t: value.moment.t };
    if (typeof value.moment.seed === "number") moment.seed = value.moment.seed;
    if (typeof value.moment.label === "string" && value.moment.label) moment.label = value.moment.label;
    return { moment, text: value.text, ...(typeof value.link === "string" ? { link: value.link } : {}) };
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/*  A clip's answer                                                           */
/* -------------------------------------------------------------------------- */

export type ClipOption = { label: string; correct?: boolean; feedback: string; lesson?: string };

/** The index of the one right option. -1 when the options do not have exactly one. */
export function rightOption(options: readonly ClipOption[]): number {
  const right = options.flatMap((option, i) => (option.correct ? [i] : []));
  return right.length === 1 ? right[0] : -1;
}

/** Where the replay starts once the question is answered: a second before the cause, never before the run. */
export const CAUSE_LEAD = 1;
export function causeStretch(causeT: number, duration: number): [number, number] {
  const end = clamp(causeT, 0, Math.max(0, duration));
  return [Math.max(0, end - CAUSE_LEAD), end];
}
