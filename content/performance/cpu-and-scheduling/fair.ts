/** A step of the nice value changes the share by this factor: sched(7). */
const STEP = 1.25;
/** One turn on the processor, in milliseconds. On gull, a program that wants to run all the time gets about four in a row. */
export const TURN = 4;

/** How fast the counted time of a process grows, compared with the real time. */
export const speed = (nice: number) => STEP ** nice;

/** What `turns` turns look like: the counted time of each process in the end, and who had each turn. */
export function play(nice: number[], turns: number) {
  const counted = nice.map(() => 0);
  const order: number[] = [];
  for (let i = 0; i < turns; i++) {
    const next = counted.indexOf(Math.min(...counted));
    counted[next] += TURN * speed(nice[next]);
    order.push(next);
  }
  return { counted, order, next: counted.indexOf(Math.min(...counted)) };
}

export type Group = { name: string; weight: number; processes: { name: string; nice: number }[] };

/** The processor in percent, divided twice: first between the groups by weight, then inside each group by nice value. */
export function divideTwice(groups: Group[]) {
  const all = groups.reduce((sum, group) => sum + group.weight, 0);
  return groups.map((group) => {
    const share = (100 * group.weight) / all;
    const inside = group.processes.map(({ nice }) => 1 / speed(nice));
    const total = inside.reduce((sum, part) => sum + part, 0);
    return { share, processes: inside.map((part) => (share * part) / total) };
  });
}
