export type Person = { name: string; groups: readonly string[] };
export type FileMode = { name: string; owner: string; group: string; mode: number; directory?: boolean; type?: string };
export type Action = "read" | "write" | "execute";

export function decide(file: FileMode, person: Person, action: Action) {
  const { directory, mode, owner, group } = file;
  const { name, groups } = person;
  if (name === "root") {
    const run = !directory && action === "execute";
    const allowed = !run || !!(mode & 0o111);
    const why = !run
      ? "root is the administrator. The kernel does not check these permissions for root."
      : allowed
        ? "root can run a file if at least one x is switched on, and here this is the case."
        : "To run a file, even root needs at least one x. Here all three are switched off.";
    return { allowed, row: -1, why };
  }
  const row = name === owner ? 0 : groups.includes(group) ? 1 : 2;
  const reason = [
    `${name} is the owner, so only the row "Owner" counts.`,
    `${name} is not the owner, but belongs to the group ${group}, so only the row "Group" counts.`,
    `${name} is not the owner and does not belong to the group ${group}, so only the row "Others" counts.`,
  ][row];
  const bits = (mode >> (6 - row * 3)) & 7;
  const need = action === "read" ? 4 : action === "execute" ? 1 : directory ? 3 : 2;
  const state = (bit: number) => `${bit === 4 ? "r" : bit === 2 ? "w" : "x"} is switched ${bits & bit ? "on" : "off"}`;
  const check = need === 3 ? `To change the names in a directory, a user needs both w and x. Here ${state(2)}, and ${state(1)}.` : `In this row, ${state(need)}.`;
  return { allowed: (bits & need) === need, row, why: `${reason} ${check}` };
}

export function letters(mode: number, type = "-") {
  let text = type;
  for (const shift of [6, 3, 0]) {
    const bits = mode >> shift;
    text += bits & 4 ? "r" : "-";
    text += bits & 2 ? "w" : "-";
    const special = shift === 0 ? "t" : "s";
    text += mode & (1 << (9 + shift / 3)) ? (bits & 1 ? special : special.toUpperCase()) : bits & 1 ? "x" : "-";
  }
  return text;
}

export function parseLetters(value: string, type = "-") {
  const bits = value.length === 10 && value.startsWith(type) ? value.slice(1) : value;
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(bits)) return;
  let mode = 0;
  for (let i = 0; i < 9; i++) {
    if (/[rwxst]/.test(bits[i])) mode |= 1 << (8 - i);
    if (/[sStT]/.test(bits[i])) mode |= 1 << (11 - Math.floor(i / 3));
  }
  return mode;
}

// stat follows links, as chmod does. An empty field terminates each group list.
export const permissionQuery = String.raw`
IFS= read -r -d '' path || exit 1
cd /home/learner || exit 1
stat -L --printf='%a\0%A\0%U\0%G\0' -- "$path" 2>/dev/null || exit 0
while IFS= read -r -d '' name; do
  printf '%s\0' "$name"
  id -Gnz -- "$name" 2>/dev/null
  printf '\0'
done
`;

export function readPermissions(name: string, text: string) {
  const [number, flags, owner, group, ...fields] = text.split("\0");
  if (!number) return;
  const type = flags[0];
  const file = { name, owner, group, type, directory: type === "d", mode: parseInt(number, 8) };
  const people: Person[] = [];
  const missing: string[] = [];
  for (let i = 0; i < fields.length && fields[i]; ) {
    const user = fields[i++];
    const groups = [];
    while (fields[i]) groups.push(fields[i++]);
    i++;
    if (groups.length) people.push({ name: user, groups });
    else missing.push(user);
  }
  return { file, people, missing };
}
