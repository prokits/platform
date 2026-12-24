/**
 * Where the time goes between a wall crossing the stop line and the rover standing still, for the lesson's stop
 * loop: read the sensor, append the reading, test the median of the last few, sleep 0.05 s, and stop when it is
 * under the line. No React in here, so the arithmetic can be checked against real runs of that loop.
 */

/** How far from the wall the loop's test says to stop, m. */
export const LINE = 0.3;
/** The loop's own sleep, s: it checks 20 times a second and takes one reading for its list each time. */
export const LOOP_PERIOD = 0.05;
/** How long the wheels take to stop once told to, s: the rover's braking lag, empty and with the package on. */
export const BRAKING = { empty: 0.01, loaded: 0.02 };
/** The fastest the rover drives with the package on, m/s. The load takes 0.04 m/s off its top speed. */
export const LOADED_TOP_SPEED = 0.46;

export type StopSettings = {
  /** How fast the rover is really driving, m/s. */
  speed: number;
  /** New readings the sensor makes each second. */
  rate: number;
  /** How many of the latest readings the median is taken over. Odd. */
  window: number;
  /** The package is on board. */
  loaded: boolean;
};

export type StopPartId = "reading" | "median" | "loop" | "braking";

export type StopPart = {
  id: StopPartId;
  /** How long this part lasts, s. The two waits are averages: each is anything from nothing to a full gap. */
  seconds: number;
  /** When it begins, s after the wall crosses the line. */
  from: number;
};

export type StopTimeline = {
  /** The four parts, in the order they happen. */
  parts: StopPart[];
  /** The first three parts, s: from the wall crossing the line to the stop command. */
  reaction: number;
  /** All four, s. */
  total: number;
  /** How far the rover travels in that time, m. */
  distance: number;
  /** Where its front ends up, m from the wall. */
  gap: number;
  /** The least and the most the total can be in one run, s: both waits nothing, and both a full gap. */
  range: [number, number];
};

/**
 * The delay, part by part.
 *
 * - The sensor's next reading is on average half a reading gap away.
 * - The median of N readings goes under the line once more than half of them are under it: (N - 1) / 2 more
 *   passes of the loop after the first low reading, since every pass adds one reading to the list.
 * - The loop's next check is on average half a pass away.
 * - The wheels then take their braking lag to stop, and the rover covers speed x lag while they do.
 */
export function stopTimeline({ speed, rate, window, loaded }: StopSettings): StopTimeline {
  const lengths: [StopPartId, number][] = [
    ["reading", 0.5 / rate],
    ["median", ((window - 1) / 2) * LOOP_PERIOD],
    ["loop", LOOP_PERIOD / 2],
    ["braking", loaded ? BRAKING.loaded : BRAKING.empty],
  ];
  let from = 0;
  const parts = lengths.map(([id, seconds]) => {
    const part = { id, seconds, from };
    from += seconds;
    return part;
  });
  const total = from;
  const braking = lengths[3][1];
  const median = lengths[1][1];
  const distance = speed * total;
  return { parts, reaction: total - braking, total, distance, gap: LINE - distance, range: [median + braking, 1 / rate + median + LOOP_PERIOD + braking] };
}
