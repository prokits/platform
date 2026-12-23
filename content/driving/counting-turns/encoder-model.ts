/**
 * One of the rover's wheels with its encoder: a disc with 360 slots on the axle, and a lamp that shines through
 * the disc at a light sensor. Every slot that passes the beam is one tick. No React in here.
 *
 * The wheel's turning is kept in slots (one slot is one degree of turn), so a tick is a whole number of them.
 */

/** The reference rover's wheel radius, m. */
export const WHEEL_RADIUS = 0.033;
/** Slots in the disc: ticks per turn of the wheel. */
export const SLOTS = 360;
/** How far the wheel rolls in one turn, m. */
export const CIRCUMFERENCE = 2 * Math.PI * WHEEL_RADIUS;
/** How far the rim moves per tick, m. */
export const TICK = CIRCUMFERENCE / SLOTS;
/** Length of the ruler the wheel rolls along, m. A full turn fits on it. */
export const RULER = 0.25;
/** The beam gets through from this far into each slot's turn until 0.5 later, so the wheel starts with it blocked. */
const PHASE = 0.25;
/** After a drag, the slots are drawn as a blur for this long, s. */
const RUSH = 0.16;

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export class WheelEncoder {
  /** Where the wheel's axle is along the ruler, m. */
  x = 0;
  /** How far the wheel has turned since the start, in slots. Negative is backwards. */
  turned = 0;
  /** The furthest the wheel has rolled with grip, m. */
  farthest = 0;
  /** Slots turned on ice, in either direction. */
  slipped = 0;
  /** Slots still to play from single steps. */
  private queued = 0;
  /** Seconds of blur left after a fast move. */
  private rush = 0;

  /** Ticks counted: one each time a slot lets the beam through. */
  get ticks(): number {
    return Math.floor(this.turned + 1 - PHASE);
  }

  /** Turns of the wheel since the start. */
  get turns(): number {
    return this.turned / SLOTS;
  }

  /** True while a slot is in front of the lamp, so its light reaches the sensor. */
  get lit(): boolean {
    const phase = this.turned - PHASE;
    return phase - Math.floor(phase) < 0.5;
  }

  /** True while the slots are passing too fast to see one by one. */
  get blurred(): boolean {
    return this.rush > 0;
  }

  /** True while something is still moving, so the picture needs another frame. */
  get busy(): boolean {
    return this.rush > 0 || this.queued !== 0;
  }

  /** Turn the wheel by this many slots. With grip it rolls along the ruler, and stops at either end. On ice it stays where it is. */
  private turn(slots: number, ice: boolean): number {
    if (ice) {
      this.turned += slots;
      this.slipped += Math.abs(slots);
      return slots;
    }
    const to = clamp(this.x + slots * TICK, 0, RULER);
    const done = (to - this.x) / TICK;
    this.x = to;
    this.turned += done;
    this.farthest = Math.max(this.farthest, this.x);
    return done;
  }

  /** A drag with grip: the axle follows the pointer to this place on the ruler. */
  rollTo(x: number): void {
    if (this.turn((x - this.x) / TICK, false) !== 0) this.rush = RUSH;
  }

  /** A drag on ice: the rim moves this far, m, and the wheel goes nowhere. */
  spin(distance: number): void {
    if (this.turn(distance / TICK, true) !== 0) this.rush = RUSH;
  }

  /** Ask for a slow turn of this many slots, played by `advance`. */
  step(slots: number): void {
    this.queued += slots;
  }

  /** Let `dt` seconds pass: play queued steps slowly enough to watch, and let the blur fade. */
  advance(dt: number, ice: boolean): void {
    this.rush = Math.max(0, this.rush - dt);
    if (this.queued === 0) return;
    const rate = Math.max(2, Math.abs(this.queued) * 2.5);
    const want = Math.sign(this.queued) * Math.min(Math.abs(this.queued), rate * dt);
    const done = this.turn(want, ice);
    this.queued -= want;
    // Against the end of the ruler nothing more will come of it.
    if (Math.abs(done - want) > 1e-6 || Math.abs(this.queued) < 1e-9) this.queued = 0;
  }

  restart(): void {
    this.x = 0;
    this.turned = 0;
    this.farthest = 0;
    this.slipped = 0;
    this.queued = 0;
    this.rush = 0;
  }
}
