import { type Pose, type Rng, streamFor } from "@/lib/sim";
import { DECISION, SPEED } from "./corridor";
import { MAX_TURN } from "./network";
import { type Route, onRoute, routeBend, routePoint } from "./route";

/**
 * The sample driver (widgets.md S30): a modelled person who sees where the rover was a moment ago, steers toward the
 * corridor's middle a little way ahead, and never holds the wheel quite still. Other people are the same model with
 * other habits. No React here.
 */
export type Habits = {
  /** Seconds between seeing and steering. */
  delay: number;
  /** How far ahead they look for the bend, m. */
  ahead: number;
  /** Turn for each metre off the line they mean to hold, rad/s per m. */
  firmness: number;
  /** Turn for each radian the rover points away from it, 1/s. */
  straighten: number;
  /** How unsteady the hand is: the wobble's standard deviation, rad/s, and how long a wobble lasts, s. */
  wobble: number;
  wobbleTime: number;
  /** How far from the middle they keep, m, toward the block the corridor goes round (negative: toward the outer wall). */
  hug?: number;
  /**
   * They steer with keys, which turn at `KEY_TURN` or not at all. "taps": short presses, so that the turning comes out
   * right on average. "holds": a key goes down once the rover needs turning by a good deal, and up when it no longer does.
   * "aims": they look at a spot on the middle line `AIM` ahead, and hold a key while the rover points away from it.
   */
  keys?: "taps" | "holds" | "aims";
};

/** The driver behind "Use the sample driving". */
export const SAMPLE: Habits = { delay: 0.2, ahead: 0.08, firmness: 8, straighten: 2.5, wobble: 0.1, wobbleTime: 0.4 };

/**
 * How hard a steering key turns the rover, rad/s. The corners need 1.25. At the full 3 rad/s a key held a tenth of a
 * second too long points the rover at the wall: modelled drivers who react in 0.3 to 0.4 s touch far less at 2.
 */
export const KEY_TURN = 2;

/** For `keys: "aims"`: how far ahead the spot is, m, and how far off it the rover may point, rad. */
const AIM = { ahead: 0.14, slack: 0.14 };

const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

export class Driver {
  private readonly route: Route;
  private readonly habits: Habits;
  private readonly rng: Rng;
  /** Where the rover was at each decision, the oldest first: as many as the delay is long. */
  private readonly seen: Pose[] = [];
  private shake: number;
  private readonly lasts: number;
  private readonly stir: number;
  private readonly memory: number;
  /** +1 when the block is on the left, −1 when it is on the right. */
  private readonly block: number;
  /** The key that is down (−1, 0 or 1), for how many decisions it still stays so, and the turning still owed, rad. */
  private key = 0;
  private stay = 0;
  private owed = 0;

  constructor(route: Route, seed: number, habits: Habits = SAMPLE) {
    this.route = route;
    this.habits = habits;
    this.rng = streamFor(seed, "driver");
    this.memory = Math.round(habits.delay / DECISION);
    this.lasts = Math.exp(-DECISION / habits.wobbleTime);
    this.stir = habits.wobble * Math.sqrt(1 - this.lasts * this.lasts);
    this.shake = this.rng.gauss(habits.wobble);
    this.block = Math.sign(route.laid.reduce((sum, piece) => sum + piece.bend * piece.length, 0));
  }

  /** The rover was picked up and set down: what was seen before no longer holds. */
  forget(): void {
    this.seen.length = 0;
    this.key = 0;
    this.owed = 0;
  }

  /** Look at the rover, once per decision, and say how hard to turn, rad/s. */
  decide(pose: Pose): number {
    const { route, habits } = this;
    this.seen.push({ ...pose });
    if (this.seen.length > this.memory + 1) this.seen.shift();
    const then = this.seen[0];
    const at = onRoute(route, then);
    const { delay, ahead, firmness, straighten, hug = 0 } = habits;
    const bend = routeBend(route, at.s + ahead + SPEED * delay);
    const heading = wrap(then.theta - routePoint(route, at.s).theta);
    this.shake = this.shake * this.lasts + this.rng.gauss(this.stir);
    const wish = bend * SPEED - firmness * (at.off - hug * this.block) - straighten * heading + this.shake;
    const turn = Math.max(-MAX_TURN, Math.min(MAX_TURN, wish));
    if (habits.keys === undefined) return turn;
    if (habits.keys !== "aims") return this.press(turn, habits.keys) * KEY_TURN;
    const spot = routePoint(route, at.s + AIM.ahead + SPEED * delay);
    const away = wrap(Math.atan2(spot.y - then.y, spot.x - then.x) - then.theta) + this.shake * delay;
    return Math.abs(away) > AIM.slack ? Math.sign(away) * KEY_TURN : 0;
  }

  /** Which key is down, given the turn they would like. */
  private press(wish: number, how: "taps" | "holds"): number {
    if (how === "holds") {
      if (this.key !== 0 && wish * this.key < 0.4) this.key = 0;
      else if (Math.abs(wish) > 1.1) this.key = Math.sign(wish);
      return this.key;
    }
    this.owed = Math.max(-0.5, Math.min(0.5, this.owed + (wish - this.key * KEY_TURN) * DECISION));
    if (this.stay > 0) {
      this.stay -= 1;
      return this.key;
    }
    // A tap lasts at least a tenth of a second, and is worth 0.2 rad.
    this.key = Math.abs(this.owed) > KEY_TURN * 0.05 ? Math.sign(this.owed) : 0;
    this.stay = this.key === 0 ? 0 : 1;
    return this.key;
  }
}
