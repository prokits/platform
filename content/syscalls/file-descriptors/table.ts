/** What the kernel keeps for a shell with the file `names`: up to three numbers (3, 4, 5) and the open files behind them. */
export const LINES = ["amara", "tomas", "learner", "station"];

export type OpenFile = { id: number; at: number };
export type Table = { numbers: (number | null)[]; open: OpenFile[] };
export type Act = { kind: "open" } | { kind: "copy"; from: number } | { kind: "read"; from: number } | { kind: "close"; from: number };

export const START: Table = { numbers: [null, null, null], open: [] };

const name = (id: number) => `open file ${"ABC"[id]}`;
const users = (table: Table, id: number) => table.numbers.flatMap((one, n) => (one === id ? [n + 3] : []));
export const shared = (table: Table, id: number) => users(table, id).length > 1;

/** The buttons: always the same ones in the same places, so that nothing jumps. */
export function possible(table: Table): { act: Act; label: string; off: boolean }[] {
  const free = table.numbers.indexOf(null);
  const first = table.numbers.findIndex((one) => one !== null);
  return [
    { act: { kind: "open" }, label: `exec ${free < 0 ? "N" : free + 3}< names`, off: free < 0 },
    { act: { kind: "copy", from: Math.max(first, 0) }, label: `exec ${free < 0 ? "N" : free + 3}<&${first < 0 ? 3 : first + 3}`, off: free < 0 || first < 0 },
    ...[0, 1, 2].map((from) => ({ act: { kind: "read" as const, from }, label: `read -u ${from + 3} name`, off: table.numbers[from] === null })),
    ...[0, 1, 2].map((from) => ({ act: { kind: "close" as const, from }, label: `exec ${from + 3}<&-`, off: table.numbers[from] === null })),
  ];
}

export function act(table: Table, what: Act): { table: Table; command: string; says: string; moved: number | null } {
  const numbers = [...table.numbers];
  const free = numbers.indexOf(null);
  if (what.kind === "open") {
    const id = [0, 1, 2].find((one) => !table.open.some((file) => file.id === one))!;
    numbers[free] = id;
    return {
      table: { numbers, open: [...table.open, { id, at: 0 }] },
      command: `exec ${free + 3}< names`,
      says: `The kernel creates a new open file, ${name(id)}. Its position is 0, the beginning of the file. The shell gets the number ${free + 3} for it.`,
      moved: null,
    };
  }
  const id = numbers[what.from]!;
  if (what.kind === "copy") {
    numbers[free] = id;
    return {
      table: { ...table, numbers },
      command: `exec ${free + 3}<&${what.from + 3}`,
      says: `The shell gets a second number for the same open file. The kernel does not open the file again, so ${free + 3} and ${what.from + 3} have one position in common.`,
      moved: null,
    };
  }
  if (what.kind === "read") {
    const at = table.open.find((file) => file.id === id)!.at;
    const others = users(table, id).filter((n) => n !== what.from + 3);
    const line = LINES[at];
    const together = others.length > 0 ? ` This is also the next line for the number ${others.join(" and ")}, because they share this position.` : "";
    return {
      table: { numbers, open: table.open.map((file) => (file.id === id && line ? { id, at: at + 1 } : file)) },
      command: `read -u ${what.from + 3} name`,
      says: line ? `The variable \`name\` is now \`${line}\`. The position of ${name(id)} moves to the next line.${together}` : `The position of ${name(id)} is at the end of the file, so there is nothing left to read.`,
      moved: line ? id : null,
    };
  }
  numbers[what.from] = null;
  const left = users({ numbers, open: table.open }, id);
  return {
    table: { numbers, open: left.length > 0 ? table.open : table.open.filter((file) => file.id !== id) },
    command: `exec ${what.from + 3}<&-`,
    says: left.length > 0 ? `The number ${what.from + 3} is gone. ${name(id).replace("o", "O")} stays, because the number ${left.join(" and ")} still uses it.` : `The number ${what.from + 3} is gone. It was the last one for ${name(id)}, so the kernel removes this open file too.`,
    moved: null,
  };
}
