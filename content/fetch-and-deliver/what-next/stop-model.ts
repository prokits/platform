/** The corridor drive behind StopButton: when the person steps out, what a press means, and how far the rover went. No React here. */
import { Rover, createRng, room } from "@/lib/sim";

/** Three tries at each speed, m/s. */
export const SPEEDS: readonly number[] = [0.25, 0.25, 0.25, 0.5, 0.5, 0.5];
/** Lesson 4.5's braking time, s, for the sum the page sets beside each try. */
export const BRAKING = 0.01;
/** From the rover's front to the middle of the person who has stepped out, and half the room that person takes up, m. */
export const AHEAD = 1.16;
const HALF_PERSON = 0.22;
/** The rover's own rule keeps this far from anything ahead of it, m. */
export const KEEP = 0.3;
/** How far the rover goes after the person steps out if nobody presses, m. */
export const RULE_STOPS_AT = AHEAD - HALF_PERSON - KEEP;
/** Nobody reacts faster than this, s. Athletics counts a start as false below the same 0.1 s. */
const FASTEST = 0.1;
/** The person steps out at a random moment between these, s after the start. */
const WAIT = [2, 6] as const;
/** A longer gap than this between two frames means the page was hidden or stuck, s. */
const STALL = 0.4;
const DT = 0.01;

export type Try = {
  speed: number;
  /** From the frame the person was drawn in to the press, s. */
  reaction: number;
  /** After the person appeared, m: all of it, and the last part, after the press. */
  distance: number;
  braking: number;
};

/** Lesson 4.5's sum. */
export const planned = (t: Pick<Try, "speed" | "reaction">): number => t.speed * (t.reaction + BRAKING);

/** Drive the simulator's own rover: at a steady speed for the reaction time, then with its motors cut until it stands still. */
export function measure(speed: number, reaction: number): Try {
  const rover = new Rover({ bounds: room(8, 2), obstacles: [], start: { x: -3, y: 0, theta: 0 } });
  const command = speed / rover.params.maxWheelSpeed;
  rover.setWheels(command, command);
  for (let i = 0; i < 100; i++) rover.step(DT);
  const from = rover.odometer;
  const steps = Math.floor(reaction / DT);
  for (let i = 0; i < steps; i++) rover.step(DT);
  // The press falls between two steps.
  rover.step(reaction - steps * DT);
  const pressed = rover.odometer;
  rover.stop();
  for (let i = 0; i < 50; i++) rover.step(DT);
  return { speed, reaction, distance: rover.odometer - from, braking: rover.odometer - pressed };
}

/** Somebody's six times, for a learner who would rather not race, s. */
export const EXAMPLE: readonly Try[] = [0.34, 0.27, 0.31, 0.26, 0.33, 0.29].map((reaction, i) => measure(SPEEDS[i], reaction));

export type Outcome =
  | { kind: "try"; made: Try }
  /** Pressed with nobody there. */
  | { kind: "early" }
  /** Pressed as they appeared: it can only have been a guess. */
  | { kind: "guess" }
  /** Never pressed: the rover's own rule stopped it. */
  | { kind: "rule" }
  /** The page was hidden or stuck. */
  | { kind: "hidden" };

export type Phase = "ready" | "driving" | "out" | "stopped";

/** One drive down the corridor. All its times are the page's own clock, ms, the one key presses are stamped with. */
export class Drive {
  phase: Phase = "ready";
  /** Which corridor, and who lives in it. */
  seed = 5;
  speed = SPEEDS[0];
  /** Where along the corridor the person's door is, m from where the rover's front starts. */
  door = 2.2;
  /** How far the front has come, and where it was when the person was drawn, m. */
  front = 0;
  line: number | null = null;
  /** Since the person was drawn, s. Runs on after the rover has stopped, so that they can finish their step. */
  since = 0;
  private wait = 2;
  private startedAt = 0;
  private last = 0;
  private seenAt: number | null = null;
  endedAt = -Infinity;

  start(speed: number, now: number): void {
    // The moment somebody presses Start is as good a random number as any.
    this.seed = Math.floor(now * 1000) % 1_000_003;
    this.wait = createRng(this.seed).range(...WAIT);
    this.speed = speed;
    this.door = speed * this.wait + AHEAD;
    this.front = 0;
    this.line = null;
    this.since = 0;
    this.seenAt = null;
    this.startedAt = now;
    this.last = now;
    this.phase = "driving";
  }

  /** Move on to `now`. Gives what ended the drive, if something did. */
  tick(now: number): Outcome | null {
    const gap = (now - this.last) / 1000;
    this.last = Math.max(now, this.last);
    if (this.seenAt !== null) this.since = Math.max(0, now - this.seenAt) / 1000;
    if (this.phase === "driving") {
      if (gap > STALL) return this.end({ kind: "hidden" }, now);
      const t = Math.max(0, now - this.startedAt) / 1000;
      this.front = this.speed * t;
      if (t >= this.wait) {
        this.line = this.front;
        this.phase = "out";
      }
    } else if (this.phase === "out" && this.line !== null) {
      if (gap > STALL) return this.end({ kind: "hidden" }, now);
      const gone = this.speed * this.since;
      this.front = this.line + Math.min(gone, RULE_STOPS_AT);
      if (gone >= RULE_STOPS_AT) return this.end({ kind: "rule" }, now);
    }
    return null;
  }

  /** The frame that shows the person for the first time. */
  drawn(now: number): void {
    if (this.seenAt === null && this.line !== null) this.seenAt = now;
  }

  /** Stop, pressed at `at`. Null when there is nothing to stop. */
  press(at: number): Outcome | null {
    if (this.phase === "driving") return this.end({ kind: "early" }, at);
    if (this.phase !== "out" || this.line === null) return null;
    const reaction = this.seenAt === null ? 0 : (at - this.seenAt) / 1000;
    if (reaction < FASTEST) return this.end({ kind: "guess" }, at);
    const made = measure(this.speed, reaction);
    this.front = this.line + made.distance;
    return this.end({ kind: "try", made }, at);
  }

  reset(): void {
    this.phase = "ready";
    this.seed = 5;
    this.door = 2.2;
    this.front = 0;
    this.line = null;
    this.since = 0;
    this.seenAt = null;
  }

  private end(outcome: Outcome, now: number): Outcome {
    this.phase = "stopped";
    this.endedAt = now;
    return outcome;
  }
}
