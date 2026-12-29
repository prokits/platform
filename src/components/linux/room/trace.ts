import { explain, type Table } from "./trace-calls";

// A file of `strace -o`. Of a long one, only the beginning and the end are sent.
export const traceQuery = String.raw`
file=$(cat)
case $file in
  '~/'*) file=/home/learner/"$(printf %s "$file" | cut -c 3-)" ;;
  /*) ;;
  *) file=/home/learner/$file ;;
esac
[ -s "$file" ] || exit 0
stat -c '%Y %s %i' "$file"
awk -v total="$(wc -l < "$file")" '
  total <= 700 || NR <= 250 || NR > total - 450 {print substr($0, 1, 900); next}
  NR == 251 {print "@skipped " total - 700}' "$file"
`;

export type Class = "file" | "data" | "memory" | "process" | "network" | "self";
export type Line = {
  /** The line as strace wrote it, or both halves of one that was interrupted. */
  text: string;
  pid: string;
  /** Seconds the call took, or until the next line of this process. */
  took: number | null;
} & (
  | { kind: "call"; name: string; args: string[]; result: string; error: string | null; class: Class; target: string; says: string; answer: string; harmless: boolean }
  | { kind: "signal" | "exit"; name: string; says: string; bad: boolean }
  | { kind: "gap"; skipped: number }
);
export type Trace = { lines: Line[]; timed: "call" | "gap" | null; suspect: number | null; slowest: number | null; processes: number };

/** Splits at commas that are not inside brackets or a string. `end` is where the closing bracket stands. */
function split(text: string, from: number) {
  const parts: string[] = [];
  let depth = 0;
  let start = from;
  let i = from;
  for (; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      for (i++; i < text.length && text[i] !== '"'; i++) if (text[i] === "\\") i++;
    } else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) {
      if (depth === 0) break;
      depth--;
    } else if (c === "," && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  const last = text.slice(start, i).trim();
  if (last) parts.push(last);
  return { parts, end: i };
}

const clock = (text: string) => text.split(":").reduce((sum, part) => 60 * sum + Number(part), 0);

export function readTrace(text: string): Trace {
  const lines: Line[] = [];
  const at: (number | null)[] = [];
  const open = new Map<string, { index: number; begun: string }>();
  const tables = new Map<string, Table>();
  const table = (pid: string) => {
    if (!tables.has(pid)) tables.set(pid, new Map([["0", "standard input"], ["1", "standard output"], ["2", "standard error"]]));
    return tables.get(pid)!;
  };
  let now = 0;
  let relative = false;
  let measured = false;

  function call(index: number, pid: string, whole: string, text: string, took: number | null) {
    const name = /^\w+/.exec(text)![0];
    const { parts, end } = split(text, name.length + 1);
    let result = text.slice(end + 1).replace(/^\s*=\s*/, "").trim();
    const time = / <(\d+\.\d+)>$/.exec(result);
    if (time) {
      took = Number(time[1]);
      measured = true;
      result = result.slice(0, time.index);
    }
    const error = /^(?:-1|\?) (E[A-Z0-9_]+)/.exec(result)?.[1] ?? null;
    lines[index] = { kind: "call", text: whole, pid, took, name, args: parts, result, ...explain(name, parts, result, error, table(pid), (child) => tables.set(child, new Map(table(pid)))) };
  }

  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    const skipped = /^@skipped (\d+)$/.exec(raw);
    if (skipped) {
      lines.push({ kind: "gap", text: "", pid: "", took: null, skipped: Number(skipped[1]) });
      at.push(null);
      relative = false;
      continue;
    }
    const head = /^(?:\[pid\s+(\d+)\] |(\d+)\s+(?=\S))?\s*(?:(\d+:\d+:\d+(?:\.\d+)?|\d+\.\d{6}) )?(.*)$/.exec(raw)!;
    const pid = head[1] ?? head[2] ?? "";
    const rest = head[4];
    let time: number | null = null;
    if (head[3]) {
      const value = head[3].includes(":") ? clock(head[3]) : Number(head[3]);
      // Below a year of seconds it is the time since the line before (-r), otherwise that of day (-t, -tt, -ttt).
      relative = !head[3].includes(":") && value < 3e7;
      now = relative ? now + value : value;
      time = now;
    }
    const add = (line: Line) => {
      lines.push(line);
      at.push(time);
    };

    const resumed = /^<\.\.\. (\w+) resumed>(.*)$/.exec(rest);
    const begun = /^(\w+\(.*?),?\s*<(?:unfinished|detached) \.\.\.>?$/.exec(rest);
    const signal = /^--- (SIG\w+|stopped by \w+) (.*?)\s*---$/.exec(rest);
    const end = /^\+\+\+ (?:exited with (\d+)|killed by (\w+)(?: \(core dumped\))?|(superseded by .*)) \+\+\+$/.exec(rest);
    if (resumed) {
      const half = open.get(pid);
      open.delete(pid);
      if (!half) continue;
      const args = half.begun + (resumed[2].startsWith(")") || half.begun.endsWith("(") ? "" : ", ") + resumed[2];
      call(half.index, pid, args.replace(/\s+=/, " ="), args, lines[half.index].took);
    } else if (begun) {
      add({ kind: "exit", name: "", text: rest, pid, took: null, says: "", bad: false });
      call(lines.length - 1, pid, rest, `${begun[1]}) = ?`, null);
      open.set(pid, { index: lines.length - 1, begun: begun[1] });
    } else if (signal) {
      const from = /si_pid=(\d+)/.exec(signal[2])?.[1];
      add({
        kind: "signal", name: signal[1], text: rest, pid, took: null, bad: signal[1] !== "SIGCHLD",
        says: signal[1] === "SIGCHLD" ? `The kernel tells the program that its child${from ? `, process ${from},` : ""} has changed: it has usually ended.`
          : signal[1] === "SIGSEGV" ? "The program used an address that is not its own, and the kernel sends it SIGSEGV."
            : `A signal arrives${from && !signal[2].includes("SI_KERNEL") ? `. Process ${from} sent it` : ""}.`,
      });
    } else if (end) {
      add({
        kind: "exit", name: end[1] ? `exit ${end[1]}` : end[2] ?? "ended", text: rest, pid, took: null, bad: end[1] ? end[1] !== "0" : Boolean(end[2]),
        says: end[1] === "0" ? "The process has ended with status 0: all went well." : end[1] ? `The process has ended with status ${end[1]}. Anything but 0 is a failure.`
          : end[2] ? `The signal ${end[2]} ended the process.` : "Another thread of the program took its place.",
      });
    } else if (/^\w+\(/.test(rest)) {
      add({ kind: "exit", name: "", text: rest, pid, took: null, says: "", bad: false });
      call(lines.length - 1, pid, rest, rest, null);
    }
  }

  // Without -T the time of a call is that until the next line of the same process.
  if (!measured) {
    const next = new Map<string, number>();
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].kind === "gap") next.clear();
      const time = at[i];
      if (time === null) continue;
      const after = next.get(lines[i].pid);
      if (after !== undefined) lines[i].took = Math.max(0, after - time);
      next.set(lines[i].pid, time);
    }
  }

  // The last call that failed before a process gave up: before its last words, if it had any.
  let suspect: number | null = null;
  const end = lines.findLastIndex((line) => line.kind === "exit" && line.bad);
  if (end >= 0) {
    const own = (line: Line) => line.pid === lines[end].pid;
    const words = lines.findLastIndex((line, i) => i < end && own(line) && line.kind === "call" && /^(write|writev)$/.test(line.name) && line.args[0].startsWith("2"));
    const found = lines.findLastIndex((line, i) => i < (words < 0 ? end : words) && own(line) && line.kind === "call" && line.error !== null && !line.harmless);
    if (found >= 0) suspect = found;
  }
  const timed = measured ? "call" : lines.some(({ took }) => took !== null) ? "gap" : null;
  let slowest: number | null = null;
  lines.forEach(({ took }, i) => {
    if (took !== null && took >= 0.3 && (slowest === null || took > lines[slowest].took!)) slowest = i;
  });
  return { lines, timed, suspect, slowest, processes: new Set(lines.filter((line) => line.kind !== "gap").map(({ pid }) => pid)).size };
}
