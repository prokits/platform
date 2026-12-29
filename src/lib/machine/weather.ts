/**
 * The weather at the station: a pure function of time.
 *
 * The same code writes the server's year of stored readings (lab/build-data.mjs), answers the sensor while a learner
 * works, and fills in the readings for the time a machine was switched off. All three agree because nothing here
 * depends on what was asked before. Changing any number changes every reading the lessons quote.
 */

export const STEP_MS = 10_000;
/** A gust of this many knots or more makes a reading a gale. */
export const GALE_KN = 34;
export const HEADER = "time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag";

/** When the stored readings begin, and the lab's clock when a learner first meets the server, and at chapter 8. */
export const HISTORY_START = Date.UTC(2025, 11, 1);
export const CORE_START = Date.UTC(2026, 11, 29, 9);
export const ADMIN_START = Date.UTC(2027, 0, 5, 9);
export const NET_START = Date.UTC(2027, 0, 5, 14);
export const BLANK_START = Date.UTC(2027, 0, 6, 9);
export const INTERNALS_START = Date.UTC(2027, 0, 12, 9);

export type Weather = { wind: number; gust: number; dir: number; temp: number; pressure: number; wave: number };

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** A repeatable random number from 0 to 1 for a whole number (a small integer hash). */
function hash(seed: number, n: number): number {
  let h = (Math.imul(n | 0, 0x9e3779b1) ^ Math.imul(seed | 0, 0x85ebca6b) ^ Math.imul(Math.floor(n / 4294967296) | 0, 0xc2b2ae35)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Smooth noise from -1 to 1 that wanders over about one `period`. */
function noise(seed: number, t: number, period: number): number {
  const x = t / period;
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  return (hash(seed, i) * (1 - s) + hash(seed, i + 1) * s) * 2 - 1;
}

/** Storms: when they start, peak and end, and how much wind they add at the peak. */
const STORMS: { from: number; peak: number; to: number; add: number }[] = [
  { from: Date.UTC(2025, 11, 9, 2), peak: Date.UTC(2025, 11, 9, 11), to: Date.UTC(2025, 11, 10, 1), add: 22 },
  { from: Date.UTC(2026, 0, 14, 16), peak: Date.UTC(2026, 0, 15, 3), to: Date.UTC(2026, 0, 15, 17), add: 27 },
  { from: Date.UTC(2026, 1, 6, 5), peak: Date.UTC(2026, 1, 6, 13), to: Date.UTC(2026, 1, 6, 23), add: 19 },
  { from: Date.UTC(2026, 2, 19, 20), peak: Date.UTC(2026, 2, 20, 2), to: Date.UTC(2026, 2, 20, 9), add: 17 },
  { from: Date.UTC(2026, 9, 23, 9), peak: Date.UTC(2026, 9, 23, 18), to: Date.UTC(2026, 9, 24, 6), add: 20 },
  { from: Date.UTC(2026, 10, 14, 1), peak: Date.UTC(2026, 10, 14, 9), to: Date.UTC(2026, 10, 14, 20), add: 23 },
  { from: Date.UTC(2026, 11, 8, 10), peak: Date.UTC(2026, 11, 8, 17, 20), to: Date.UTC(2026, 11, 9, 1), add: 24 },
  { from: Date.UTC(2026, 11, 19, 21), peak: Date.UTC(2026, 11, 20, 1, 40), to: Date.UTC(2026, 11, 20, 6), add: 18 },
  // The one that is expected in 23.3.
  { from: Date.UTC(2027, 0, 12, 13), peak: Date.UTC(2027, 0, 12, 21), to: Date.UTC(2027, 0, 13, 7), add: 28 },
];

/** 0 outside storms, up to 1 at the peak of one, times the wind it adds. */
function storm(t: number): number {
  for (const s of STORMS) {
    if (t <= s.from || t >= s.to) continue;
    const x = t < s.peak ? (t - s.from) / (s.peak - s.from) : (s.to - t) / (s.to - s.peak);
    return s.add * x * x * (3 - 2 * x);
  }
  return 0;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function weather(t: number): Weather {
  const season = Math.cos((2 * Math.PI * (t - Date.UTC(2026, 0, 20))) / (365.25 * DAY));
  const gale = storm(t);

  let slow = 11 + 3 * season + 6.5 * noise(1, t, 2.4 * DAY) + 3.5 * noise(2, t, 9 * HOUR);
  // Without a storm the wind levels off below gale force, whatever the noise adds up to.
  if (slow > 16) slow = 16 + 4 * (1 - Math.exp(-(slow - 16) / 4));
  slow = Math.max(slow, 1.2) + gale;
  const quick = 1.1 * noise(3, t, HOUR / 2) + 0.6 * noise(4, t, HOUR / 15) + 0.5 * (hash(5, t / STEP_MS) - 0.5);
  const wind = Math.max(0.2, slow + quick * (0.5 + slow / 22));
  const gust = wind * (1.27 + 0.06 * noise(6, t, HOUR / 3) + 0.12 * hash(7, t / STEP_MS)) + 0.3;

  const dir = 228 + 70 * noise(8, t, 1.7 * DAY) + 16 * noise(9, t, 3 * HOUR) + 5 * (hash(10, t / STEP_MS) - 0.5) + gale * 1.6;
  const daylight = Math.cos((2 * Math.PI * (t - 14.5 * HOUR)) / DAY);
  const temp = 9.6 - 4.4 * season + 1.1 * daylight + 2.4 * noise(11, t, 2.1 * DAY) + 0.5 * noise(12, t, 2 * HOUR) + 0.1 * (hash(13, t / STEP_MS) - 0.5);
  const pressure = 1013 - 3 * season + 12 * noise(14, t, 2.8 * DAY) + 4 * noise(15, t, 14 * HOUR) - gale * 0.95;
  const wave = 0.3 + 0.045 * Math.pow(slow, 1.25) + 0.12 * noise(16, t, HOUR / 6);

  return {
    wind: round1(wind),
    gust: round1(gust),
    dir: ((Math.round(dir) % 360) + 360) % 360,
    temp: round1(temp),
    pressure: round1(pressure),
    wave: round1(Math.max(0.1, wave)),
  };
}

/** About one reading in 300 needs a second try before the sensor answers. */
export const needsRetry = (t: number): boolean => hash(17, t / STEP_MS) < 1 / 300;

/** Times with no readings: from, and up to but not including, to. */
export const GAPS: { from: number; to: number; why: string }[] = [
  { from: Date.UTC(2026, 11, 12, 13), to: Date.UTC(2026, 11, 12, 16), why: "the sensor did not answer" },
  { from: Date.UTC(2026, 11, 26, 3, 0, 40), to: Date.UTC(2026, 11, 26, 3, 20, 30), why: "the backup job filled the disk" },
  { from: Date.UTC(2026, 11, 27, 3, 0, 40), to: Date.UTC(2026, 11, 27, 3, 20, 50), why: "the backup job filled the disk" },
  { from: Date.UTC(2026, 11, 28, 3, 0, 30), to: Date.UTC(2026, 11, 28, 3, 20, 40), why: "the backup job filled the disk" },
  { from: Date.UTC(2026, 11, 29, 3, 0, 30), to: Date.UTC(2026, 11, 29, 3, 21, 0), why: "the backup job filled the disk" },
];

export const isMissing = (t: number): boolean => GAPS.some((g) => t >= g.from && t < g.to);

/** The six numbers as the sensor and the files write them. */
export function numbers(w: Weather): string {
  return [w.wind.toFixed(1), w.gust.toFixed(1), w.dir, w.temp.toFixed(1), w.pressure.toFixed(1), w.wave.toFixed(1)].join(",");
}

/** One line of a readings file, or null where the file has a gap. `t` must be a multiple of ten seconds. */
export function line(t: number): string | null {
  if (isMissing(t)) return null;
  const w = weather(t);
  const flag = w.gust >= GALE_KN ? "gale" : needsRetry(t) ? "retry" : "ok";
  return `${new Date(t).toISOString().slice(0, 19)}Z,${numbers(w)},${flag}`;
}

/** The day a time falls on, as the files are named: 2026-12-29. */
export const dayOf = (t: number): string => new Date(t).toISOString().slice(0, 10);

/** Every line from `from` up to but not including `to`, by day. */
export function linesByDay(from: number, to: number): Map<string, string[]> {
  const days = new Map<string, string[]>();
  for (let t = Math.ceil(from / STEP_MS) * STEP_MS; t < to; t += STEP_MS) {
    const text = line(t);
    if (!text) continue;
    const day = dayOf(t);
    const list = days.get(day);
    if (list) list.push(text);
    else days.set(day, [text]);
  }
  return days;
}
