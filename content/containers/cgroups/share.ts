export type Group = { name: string; busy: boolean; weight: number; limit: number };

/**
 * How the kernel divides one processor, in percent of its time. Every group that wants to run gets a part in proportion
 * to its weight, but never more than its limit. What a group with a limit leaves over goes to the others.
 */
export function divide(groups: Group[]): number[] {
  const got = groups.map(() => 0);
  let open = groups.map((_, i) => i).filter((i) => groups[i].busy);
  let left = 100;
  while (open.length) {
    const total = open.reduce((sum, i) => sum + groups[i].weight, 0);
    const full = open.filter((i) => (left * groups[i].weight) / total >= groups[i].limit);
    if (!full.length) {
      for (const i of open) got[i] = (left * groups[i].weight) / total;
      break;
    }
    for (const i of full) got[i] = groups[i].limit;
    left -= full.reduce((sum, i) => sum + groups[i].limit, 0);
    open = open.filter((i) => !full.includes(i));
  }
  return got;
}
