/** Seeded random numbers, so every simulation run is repeatable. */

export type Rng = {
  /** Uniform in [0, 1). */
  next: () => number;
  /** Uniform in [min, max). */
  range: (min: number, max: number) => number;
  /** Normally distributed with the given standard deviation. */
  gauss: (sigma?: number, mean?: number) => number;
};

export function createRng(seed = 1): Rng {
  // mulberry32
  let a = seed >>> 0 || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare: number | null = null;
  const gauss = (sigma = 1, mean = 0) => {
    if (sigma === 0) return mean;
    if (spare !== null) {
      const s = spare;
      spare = null;
      return mean + sigma * s;
    }
    // Box–Muller
    let u = 0;
    let v = 0;
    while (u === 0) u = next();
    while (v === 0) v = next();
    const mag = Math.sqrt(-2 * Math.log(u));
    spare = mag * Math.sin(2 * Math.PI * v);
    return mean + sigma * mag * Math.cos(2 * Math.PI * v);
  };
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    gauss,
  };
}
