/**
 * Names for runs that are kept to compare: when two programs differ by one number, the runs are called by that
 * number ("KP 3", "KP 30"). No React and no Python in here: it reads the programs as text.
 */

type Token = { text: string; number: boolean; line: number };

/** Whitespace and comments are skipped; strings are one token each, so a number inside one is not a number. */
const PIECE = /(\s+|#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([A-Za-z_]\w*)|([\s\S])/y;

function tokens(code: string): Token[] {
  const out: Token[] = [];
  let line = 0;
  PIECE.lastIndex = 0;
  for (let match = PIECE.exec(code); match !== null; match = PIECE.exec(code)) {
    const text = match[0];
    if (match[1] === undefined) out.push({ text, number: match[3] !== undefined, line });
    for (const ch of text) if (ch === "\n") line += 1;
    if (PIECE.lastIndex >= code.length) break;
  }
  return out;
}

/** The index of the one number that differs between two programs, or -1 when they differ in any other way (or not at all). */
function changedNumber(a: Token[], b: Token[]): number {
  if (a.length !== b.length) return -1;
  let at = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i].text === b[i].text) continue;
    if (at >= 0 || !a[i].number || !b[i].number) return -1;
    at = i;
  }
  return at;
}

/**
 * What the number at `at` is called: the name it is given to (`KP = 3`, `speed=0.5`), or the call it sits
 * alone in (`sleep(2)`), or nothing.
 */
function nameOf(all: Token[], at: number): { name: string; call: boolean } | null {
  let before = at - 1;
  if (before >= 0 && all[before].text === "-") before -= 1;
  if (before >= 1 && all[before].text === "=" && all[before].line === all[at].line && /^[A-Za-z_]\w*$/.test(all[before - 1].text)) return { name: all[before - 1].text, call: false };
  if (at >= 2 && at + 1 < all.length && all[at - 1].text === "(" && all[at + 1].text === ")" && /^[A-Za-z_]\w*$/.test(all[at - 2].text)) return { name: all[at - 2].text, call: true };
  return null;
}

/** The longest line of code that is shown whole as a name. */
const LINE_LIMIT = 28;

function labelAt(code: string, all: Token[], at: number): string {
  const named = nameOf(all, at);
  const sign = at >= 1 && all[at - 1].text === "-" && (named?.call === false || !named) && (at < 2 || !all[at - 2].number) ? "-" : "";
  const value = sign + all[at].text;
  if (named) return named.call ? `${named.name}(${value})` : `${named.name} ${value}`;
  // A number with no name of its own, as in robot.wheels(0.5, 0.3): the line it is on says most, when it is short.
  const line = (code.split("\n")[all[at].line] ?? "").trim();
  const bare = /["']/.test(line) ? line : line.replace(/\s*#.*$/, "");
  return bare.length > 0 && bare.length <= LINE_LIMIT ? bare : value;
}

export type RunLabels = {
  /** One for each earlier program, in the order given. Null when it differs from the current one by more than a number. */
  earlier: (string | null)[];
  /** The current run, named the same way, when every named earlier run changed the same number. */
  current: string | null;
};

/**
 * What to call each earlier run next to the current one. An earlier program that differs from the current one
 * in exactly one number is called by that number as it was then: "KP 3". The others get no name here.
 */
export function runLabels(earlier: string[], current: string): RunLabels {
  const direct = against(earlier, current);
  if (earlier.length < 2 || direct.earlier.some((label) => label !== null)) return direct;
  // The current program is far from all of them (a typo, a rewrite). The earlier runs keep the names they have
  // among themselves: each by how it differs from the newest of them.
  const among = against(earlier.slice(0, -1), earlier[earlier.length - 1]);
  return { earlier: [...among.earlier, among.current], current: null };
}

function against(earlier: string[], current: string): RunLabels {
  const now = tokens(current);
  const places = new Set<number>();
  const labels = earlier.map((code) => {
    const then = tokens(code);
    const at = changedNumber(then, now);
    if (at < 0) return null;
    places.add(at);
    return labelAt(code, then, at);
  });
  const [only] = places;
  return { earlier: labels, current: places.size === 1 ? labelAt(current, now, only) : null };
}
