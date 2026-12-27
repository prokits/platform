/**
 * A model of the worm's question, with invented numbers. In every round each copy goes to a machine chosen at random and
 * asks whether a copy is there already. If the answer is no, it copies itself there. If it is yes, it copies itself all
 * the same once in `every` times (0: never). Some machines answer yes from the start, because somebody has taught them to.
 */
export const MACHINES = 60;
export const ROUNDS = 40;
/** With this many copies a machine has no time left for anything, and its copies do not ask any more. */
export const FULL = 20;
/** Every sixth machine is one that can be taught to say yes. */
export const pretends = (machine: number) => machine % 6 === 4;

/** How many copies each machine has after each round. The same choices give the same run. */
export function outbreak(every: number, taught: boolean): number[][] {
  let seed = 19881102;
  const random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) >>> 8) / 0x800000;
  let copies: number[] = Array.from({ length: MACHINES }, (_, machine) => (machine === 0 ? 1 : 0));
  const rounds = [copies];
  for (let round = 0; round < ROUNDS; round++) {
    const next = [...copies];
    for (const count of copies) {
      if (count >= FULL) continue;
      for (let copy = 0; copy < count; copy++) {
        const there = Math.floor(random() * MACHINES);
        const yes = next[there] > 0 || (taught && pretends(there));
        if (!yes || (every > 0 && random() < 1 / every)) next[there] = Math.min(FULL, next[there] + 1);
      }
    }
    copies = next;
    rounds.push(copies);
  }
  return rounds;
}

export const count = (copies: number[]) => ({
  infected: copies.filter((n) => n > 0).length,
  full: copies.filter((n) => n >= FULL).length,
  copies: copies.reduce((sum, n) => sum + n, 0),
});
