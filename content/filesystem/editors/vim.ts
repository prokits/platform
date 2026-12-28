/** Vim on short, unindented ASCII settings files. Offsets include the newlines between lines. */
type Snapshot = { text: string; at: number };
type Substitute = { matches: number[]; old: string; replacement: string; savedLine?: number };
export type Vim = Snapshot & {
  mode: "Normal" | "Insert" | "Search" | "Command" | "Confirm";
  pending: string;
  command: string;
  search: string;
  goal?: number;
  register?: { text: string; lines: boolean };
  undo: Snapshot[];
  redo: Snapshot[];
  repeat: string[];
  inserting: string[];
  substitution?: Substitute;
  message: string;
};

export function vim(text: string): Vim {
  return {
    text, at: 0, mode: "Normal", pending: "", command: "", search: "",
    undo: [], redo: [], repeat: [], inserting: [], message: "",
  };
}

export const DRILLS = [
  {
    task: "Delete the first line.",
    from: "units = imperial\nunits = metric",
    to: "units = metric",
    keys: [..."dd"],
    hint: "The letter d stands for delete. Typed twice, dd deletes the whole line.",
  },
  {
    task: "The interval should be 10 and not 100. Delete the last zero.",
    from: "interval_s = 100\nkeep_days = 30",
    to: "interval_s = 10\nkeep_days = 30",
    keys: [..."$x"],
    hint: "The $ key moves the cursor to the end of the line. Then x deletes the character under the cursor.",
  },
  {
    task: "Swap the two lines.",
    from: "gale_kn = 34\nkeep_days = 30",
    to: "keep_days = 30\ngale_kn = 34",
    keys: [..."ddp"],
    hint: "dd deletes the first line and remembers it. Then p inserts it below the line that the cursor is on.",
  },
  {
    task: "Switch on both settings by deleting the # signs.",
    from: "# sensor_baud = 9600\n# interval_s = 10",
    to: "sensor_baud = 9600\ninterval_s = 10",
    keys: [..."dwj."],
    hint: "dw deletes everything up to the next word. Then j moves down one line, and the dot repeats the last change.",
  },
  {
    task: "Change the word imperial to metric.",
    from: "units = imperial\napi_listen = 127.0.0.1:8080",
    to: "units = metric\napi_listen = 127.0.0.1:8080",
    keys: [..."wwcemetric", "Esc"],
    hint: "Press w twice to move to the word imperial. Then ce deletes the word, and you can type the new one. Press Esc when you are finished.",
  },
];

const start = (text: string, at: number) => at ? text.lastIndexOf("\n", at - 1) + 1 : 0;
function end(text: string, at: number) {
  const i = text.indexOf("\n", at);
  return i < 0 ? text.length : i;
}
const last = (text: string, at: number) => Math.max(start(text, at), end(text, at) - 1);
function first(text: string, at: number) {
  let i = start(text, at);
  while (text[i] === " ") i++;
  return Math.min(i, last(text, at));
}

export function cursor({ text, at }: Snapshot) {
  return { line: text.slice(0, at).split("\n").length, column: at - start(text, at) + 1 };
}

function save(s: Vim, at = s.at) {
  s.undo = [...s.undo, { text: s.text, at }];
  s.redo = [];
}

function history(s: Vim, undo: boolean) {
  const stack = undo ? "undo" : "redo";
  const other = undo ? "redo" : "undo";
  const entry = s[stack].at(-1);
  if (!entry) return;
  s[stack] = s[stack].slice(0, -1);
  s[other] = [...s[other], { text: s.text, at: entry.at }];
  s.text = entry.text;
  const at = Math.min(s.text.length, entry.at);
  s.at = entry.at > at ? first(s.text, at) : Math.min(at, last(s.text, at));
}

// Vim treats punctuation as a word of its own. An empty line also stops w and b.
const kind = (c: string) => /\s/.test(c) ? 0 : /\w/.test(c) ? 1 : 2;
function word(text: string, i: number, key: string) {
  if (key === "b") {
    if (!i) return 0;
    i--;
    while (i && !kind(text[i]) && !(text[i] === "\n" && text[i - 1] === "\n")) i--;
    while (i && kind(text[i]) && kind(text[i - 1]) === kind(text[i])) i--;
    return i;
  }
  if (key === "w") {
    if (text[i] === "\n") i++;
    else if (kind(text[i])) {
      const group = kind(text[i]);
      while (i < text.length && kind(text[i]) === group) i++;
    }
    while (i < text.length && !kind(text[i]) && !(text[i] === "\n" && text[i - 1] === "\n")) i++;
    return i;
  }
  if (key === "e") i++;
  while (i < text.length && !kind(text[i])) i++;
  while (i + 1 < text.length && kind(text[i]) === kind(text[i + 1])) i++;
  return Math.min(i, text.length);
}

const arrows: Record<string, string> = { ArrowLeft: "h", ArrowRight: "l", ArrowUp: "k", ArrowDown: "j" };
function destination(s: Vim, motion: string, op: string) {
  const { text, at } = s;
  const lo = start(text, at), hi = end(text, at);
  const goal = s.goal ?? at - lo;
  s.goal = undefined;
  switch (motion) {
    case "h": return Math.max(lo, at - 1);
    case "l": return Math.min(op || s.mode === "Insert" ? hi : last(text, at), at + 1);
    case "j":
    case "k": {
      s.goal = goal;
      if (motion === "j" ? hi === text.length : !lo) return at;
      const row = motion === "j" ? hi + 1 : start(text, lo - 1);
      return Math.min(row + goal, s.mode === "Insert" ? end(text, row) : last(text, row));
    }
    case "0": return lo;
    case "$": s.goal = Infinity; return last(text, at);
    case "gg": return first(text, 0);
    case "G": return first(text, text.length);
    case "w":
      // cw on a non-blank changes through this word's end, without the following spaces.
      if (op === "c" && at < hi && kind(text[at])) return word(text, at, "cw");
      return Math.min(word(text, at, "w"), op && at < hi ? hi : text.length);
    case "e":
    case "b": return word(text, at, motion);
    case "n":
    case "/": {
      if (!s.search) return;
      const i = text.indexOf(s.search, at + 1);
      const match = i < 0 ? text.indexOf(s.search) : i;
      if (match >= 0) return match;
      s.message = `No match for ${s.search}`;
    }
  }
}

function operate(s: Vim, op: string, motion: string, keys: string[]) {
  const { text, at } = s;
  const target = op && motion === op ? at : destination(s, motion, op);
  if (target === undefined) return;
  if (!op) {
    s.at = Math.min(target, last(text, target));
    return;
  }
  if ((motion === "j" || motion === "k") && at === target) return;
  if (motion === "b" && !at) return;
  s.goal = undefined;
  let a = Math.min(at, target), b = Math.max(at, target);
  let linewise = motion === op || ["j", "k", "gg", "G"].includes(motion);
  if (linewise) {
    a = start(text, a);
    b = end(text, b);
  } else if (motion === "$" || motion === "e" || (motion === "w" && op === "c" && kind(text[at]))) {
    if (b < text.length && text[b] !== "\n") b++;
  } else if (b > a && text[b - 1] === "\n") {
    // An exclusive motion ending at column one stops on the preceding line.
    b--;
    if (a <= first(text, a)) {
      a = start(text, a);
      linewise = true;
    }
  }
  if (!linewise && a === b && op !== "c") return;
  if (linewise || a !== b) s.register = { text: text.slice(a, b), lines: linewise };
  if (op === "y") {
    if (target < at) s.at = target;
    return;
  }
  save(s, linewise && motion !== op ? Math.min(at, target) : a);
  if (linewise && op === "d") {
    if (b < text.length) b++;
    else if (a) a--;
  }
  s.text = text.slice(0, a) + text.slice(b);
  if (op === "c") {
    s.mode = "Insert";
    s.at = a;
    s.inserting = keys;
  } else {
    s.at = linewise ? first(s.text, a) : Math.min(a, last(s.text, a));
    s.repeat = keys;
  }
}

function put(s: Vim, key: string) {
  const { text, at, register } = s;
  if (!register) return;
  save(s);
  const before = key === "P";
  if (register.lines) {
    const i = before ? start(text, at) : end(text, at);
    const piece = before ? register.text + "\n" : "\n" + register.text;
    s.text = text.slice(0, i) + piece + text.slice(i);
    s.at = first(s.text, before ? i : i + 1);
  } else {
    const i = before ? at : Math.min(at + 1, end(text, at));
    s.text = text.slice(0, i) + register.text + text.slice(i);
    s.at = register.text.includes("\n") ? i : i + register.text.length - 1;
  }
  s.repeat = [key];
}

function insert(s: Vim, key: string) {
  const { text, at } = s;
  if (key === "Esc") {
    s.at = Math.max(start(text, at), at - 1);
    s.mode = "Normal";
    if (s.inserting.length) s.repeat = [...s.inserting, key];
    s.inserting = [];
    return;
  }
  if (arrows[key]) {
    s.at = destination(s, arrows[key], "") ?? at;
    s.inserting = [];
    return;
  }
  if (key !== "Enter" && key !== "Backspace" && key.length !== 1) return;
  if (!s.inserting.length || (s.inserting.length === 1 && ["i", "a"].includes(s.inserting[0]))) save(s);
  s.inserting = [...(s.inserting.length ? s.inserting : ["i"]), key];
  s.goal = undefined;
  if (key === "Backspace") {
    if (at) s.text = text.slice(0, --s.at) + text.slice(at);
  } else {
    s.text = text.slice(0, at) + (key === "Enter" ? "\n" : key) + text.slice(at);
    s.at++;
  }
}

function confirm(s: Vim, key: string) {
  const sub = s.substitution;
  if (!sub || !["y", "n", "q", "Esc"].includes(key)) return;
  const [i, ...remaining] = sub.matches;
  const { old, replacement } = sub;
  const row = start(s.text, i);
  if (key === "y") {
    // With confirmation Vim commits the replacements on each line together.
    if (sub.savedLine !== row) save(s, row);
    s.text = s.text.slice(0, i) + replacement + s.text.slice(i + old.length);
    s.at = first(s.text, i);
  }
  if (remaining.length && (key === "y" || key === "n")) {
    const matches = key === "y" ? remaining.map((j) => j + replacement.length - old.length) : remaining;
    s.substitution = { ...sub, matches, savedLine: key === "y" ? row : sub.savedLine };
    s.at = matches[0];
  } else {
    s.substitution = undefined;
    s.mode = "Normal";
  }
}

function substitute(s: Vim, command: string) {
  const parts = /^:(%?)s\/([^/]+)\/([^/]*)\/([gc]*)$/.exec(command);
  if (!parts) {
    s.message = "Try :s/old/new/ or :%s/old/new/gc";
    return;
  }
  const [, all, old, replacement, flags] = parts;
  s.search = old;
  const matches: number[] = [];
  const limit = all ? s.text.length : end(s.text, s.at);
  let i = all ? 0 : start(s.text, s.at);
  while (i < limit) {
    i = s.text.indexOf(old, i);
    if (i < 0 || i >= limit) break;
    matches.push(i);
    i = flags.includes("g") ? i + old.length : end(s.text, i) + 1;
  }
  if (!matches.length) {
    s.message = `No match for ${old}`;
    return;
  }
  if (flags.includes("c")) {
    s.substitution = { matches, old, replacement };
    s.mode = "Confirm";
    s.at = matches[0];
    return;
  }
  save(s, start(s.text, matches[0]));
  let result = "", from = 0;
  for (const match of matches) {
    result += s.text.slice(from, match) + replacement;
    from = match + old.length;
  }
  s.text = result + s.text.slice(from);
  s.at = first(s.text, result.length);
}

/** One physical key. Repeat replays the change, not the motion used to reach it. */
export function press(now: Vim, key: string): Vim {
  const s = { ...now, message: "" };
  if (s.mode === "Insert") insert(s, key);
  else if (s.mode === "Confirm") confirm(s, key);
  else if (key === "Esc") {
    s.mode = "Normal";
    s.command = s.pending = "";
  } else if (s.command) {
    if (key === "Enter") {
      const { command, pending } = s;
      s.command = s.pending = "";
      s.mode = "Normal";
      if (command.startsWith(":")) substitute(s, command);
      else {
        s.search = command.slice(1) || s.search;
        operate(s, pending, "/", [...pending, ...command, key]);
      }
    } else if (key === "Backspace") {
      s.command = s.command.slice(0, -1);
      if (!s.command) return press(s, "Esc");
    } else if (key.length === 1) s.command += key;
  } else if (key === "/" || key === ":") {
    s.mode = key === "/" ? "Search" : "Command";
    s.command = key;
  } else if (key === "g" && !s.pending.endsWith("g")) {
    s.pending += key;
  } else if (!s.pending && ["c", "d", "y"].includes(key)) {
    s.pending = key;
  } else if (s.pending || arrows[key] || ["h", "j", "k", "l", "0", "$", "G", "w", "b", "e", "n"].includes(key)) {
    const op = s.pending.replace("g", "");
    const motion = s.pending.slice(op.length) + (arrows[key] ?? key);
    const keys = [...s.pending, key];
    s.pending = "";
    operate(s, op, motion, keys);
  } else {
    s.goal = undefined;
    switch (key) {
      case "i":
      case "a":
      case "o":
        s.mode = "Insert";
        s.inserting = [key];
        if (key === "a") s.at = Math.min(s.at + 1, end(s.text, s.at));
        if (key === "o") {
          save(s);
          const i = end(s.text, s.at);
          s.text = s.text.slice(0, i) + "\n" + s.text.slice(i);
          s.at = i + 1;
        }
        break;
      case "x": operate(s, "d", "l", [key]); break;
      case "u":
      case "Ctrl+R": history(s, key === "u"); break;
      case "p":
      case "P": put(s, key); break;
      case ".": return s.repeat.reduce(press, s);
      default: s.message = "That key is outside this drill.";
    }
  }
  return s;
}
