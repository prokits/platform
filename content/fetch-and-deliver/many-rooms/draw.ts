import type { Rng } from "@/lib/sim";

/** `n` different items out of `pool`, as a test draws its places. */
export function sample<T>(rng: Rng, pool: readonly T[], n: number): T[] {
  const left = [...pool];
  return Array.from({ length: n }, () => left.splice(Math.min(left.length - 1, Math.floor(rng.next() * left.length)), 1)[0]);
}
