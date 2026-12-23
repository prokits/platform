/**
 * Function labs: the learner writes a function and ends the program with a marked block that tries it.
 *
 *   def approach(speed):
 *       ...
 *
 *   # Try it (each check run replaces the lines below with its own test):
 *   approach(0.5)
 *
 * A variant with a `call` runs the program up to that comment and then its own call, so the case "0.25 m/s"
 * really runs `approach(0.25)`. Line numbers above the comment do not change, so errors still point at the right line.
 */

/** An unindented comment that starts "# Try it", in any letter case. */
const TRY_MARK = /^#\s*try it\b/i;

/** The 1-based line of the program's "# Try it" comment (the last one, if there are several), or null. */
export function findTryLine(code: string): number | null {
  const lines = code.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    if (TRY_MARK.test(lines[i])) return i + 1;
  }
  return null;
}

/**
 * The program a case with this call runs: everything up to the "# Try it" comment, then the call.
 * Without the comment the whole program runs and then the call. Without a call the program is unchanged.
 */
export function withCall(code: string, call: string | undefined): string {
  const line = call?.trim();
  if (!line) return code;
  const marked = findTryLine(code);
  const kept = marked === null ? code.replace(/\s+$/, "") : code.split("\n").slice(0, marked).join("\n");
  return `${kept}\n${line}\n`;
}
