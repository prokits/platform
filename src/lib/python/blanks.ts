/**
 * Blanks: `___` in a starter program marks a place where the learner has to write something.
 * Pure text handling, shared by the editor (which highlights them), the lab (which will not run a program that
 * still has one) and the phone view (which turns each into a field).
 */

export type Blank = {
  /** 0 for the first blank in the program, 1 for the next. */
  index: number;
  /** 1-based. */
  line: number;
  /** 1-based column of the first underscore. */
  column: number;
  /** Offsets into the program text. */
  from: number;
  to: number;
};

const WORD = /[A-Za-z0-9_]/;

/**
 * Every blank in a program: a run of three or more underscores standing by itself.
 * Underscores inside a comment, a string or a longer name (`__init__`, `a___b`) are only text.
 */
export function findBlanks(code: string): Blank[] {
  const blanks: Blank[] = [];
  let line = 1;
  let lineStart = 0;
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    if (ch === "\n") {
      line += 1;
      lineStart = i + 1;
      i += 1;
    } else if (ch === "#") {
      while (i < n && code[i] !== "\n") i += 1;
    } else if (ch === '"' || ch === "'") {
      const triple = code.startsWith(ch.repeat(3), i);
      const close = triple ? ch.repeat(3) : ch;
      i += close.length;
      while (i < n && !code.startsWith(close, i)) {
        // An ordinary string ends with its line, closed or not.
        if (code[i] === "\n") {
          if (!triple) break;
          line += 1;
          lineStart = i + 1;
        }
        i += code[i] === "\\" ? 2 : 1;
      }
      if (code.startsWith(close, i)) i += close.length;
    } else if (WORD.test(ch)) {
      const from = i;
      while (i < n && WORD.test(code[i])) i += 1;
      if (i - from >= 3 && /^_+$/.test(code.slice(from, i))) blanks.push({ index: blanks.length, line, column: from - lineStart + 1, from, to: i });
    } else {
      i += 1;
    }
  }
  return blanks;
}

/** The program with each blank replaced by what was written for it. A blank with nothing written stays a blank. */
export function fillBlanks(code: string, fills: readonly (string | undefined)[]): string {
  let out = "";
  let at = 0;
  for (const blank of findBlanks(code)) {
    const fill = fills[blank.index]?.trim();
    out += code.slice(at, blank.from) + (fill ? fill : code.slice(blank.from, blank.to));
    at = blank.to;
  }
  return out + code.slice(at);
}

/**
 * What was written into each blank of `template` to turn it into `code`, or null when `code` is something else.
 * A blank that is still a blank reads as "". This is how a filled-in starter gets its fields back after a reload.
 */
export function readFills(template: string, code: string): string[] | null {
  const blanks = findBlanks(template);
  if (blanks.length === 0) return template === code ? [] : null;
  const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let pattern = "^";
  let at = 0;
  for (const blank of blanks) {
    pattern += `${literal(template.slice(at, blank.from))}([^\\n]*?)`;
    at = blank.to;
  }
  const match = new RegExp(`${pattern}${literal(template.slice(at))}$`).exec(code);
  return match ? match.slice(1).map((fill) => (/^_{3,}$/.test(fill) ? "" : fill)) : null;
}
