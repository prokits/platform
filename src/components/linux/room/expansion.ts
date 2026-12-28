// A word keeps its source offsets and quote marks until the last pass. In
// particular, characters produced by an expansion are data, never new syntax.
export type Variables = Readonly<Record<string, string>>;
export type Files = readonly string[] | Readonly<Record<string, string | null>>;
type Directory = Files | Map<string, string | null>;
export const sampleVars = { f: "gust log.csv", n: "3", v: "*" };
export const sampleFiles = ["a.csv", "gust log.csv", "-rf"];
export const stages = ["Split the line", "Braces", "Insert values", "Split values", "File names", "Remove quotes"] as const;
type Stage = (typeof stages)[number];
type Piece = {
  text: string;
  from: number;
  kind: "literal" | "quote" | "expression" | "value" | "file";
  protected: boolean;
  changed?: Stage;
  variable?: string;
};
export type Word = Piece[];
export type Step = { stage: Stage; words: Word[]; changed: boolean; note?: string };
export const spelling = (word: Word) => word.map((p) => p.text).join("");
const plain = (p: Piece) => !p.protected && p.kind === "literal";
const syntax = (p: Piece) => plain(p) ? p.text : "";
const limit = 128;

function outside(what: string): never {
  throw new Error(`This tool cannot show ${what}. You can try the line in the terminal.`);
}

function checkSize(words: Word[]) {
  if (words.length > limit || words.reduce((n, w) => n + w.length + spelling(w).length, 0) > 12000)
    outside("a line that becomes this long");
  return words;
}

// Find the end of a substitution without treating its spaces as word breaks.
function endOf(line: string, start: number): number {
  let quote = "";
  const close = line[start + 1] === "{" ? "}" : ")";
  let depth = 1;
  for (let i = start + 2; i < line.length; i++) {
    const c = line[i];
    if (c === "\\" && quote !== "'") i++;
    else if (c === quote) quote = "";
    else if (quote !== "'" && c === "$" && /[({]/.test(line[i + 1])) i = endOf(line, i) - 1;
    else if (!quote) {
      if (c === "'" || c === '"') quote = c;
      else if (close === ")" && c === "(") depth++;
      else if (c === close && !--depth) return i + 1;
    }
  }
  throw new Error(`The closing ${close} is missing.`);
}

function readWords(line: string, fallback = false) {
  const words: Word[] = [];
  let word: Word = [], quote = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    const part: Piece = { from: i, text: c, kind: "literal", protected: !!quote };
    if (c === quote || (!quote && (c === "'" || c === '"'))) {
      quote = quote ? "" : c;
      word.push({ ...part, kind: "quote", protected: true });
    } else if (quote === "'") word.push(part);
    else if (c === "\\" && (!quote || /[$"`\\]/.test(line[i + 1]))) {
      if (i + 1 === line.length) throw new Error("There is no character after the backslash.");
      word.push({ ...part, kind: "quote", protected: true }, { ...part, from: ++i, text: line[i], protected: true });
    } else if (!quote && !fallback && /[ \t]/.test(c)) {
      if (word.length) words.push(word);
      word = [];
    } else if (c === "$" && /[({]/.test(line[i + 1])) {
      const end = endOf(line, i);
      word.push({ ...part, kind: "expression", text: line.slice(i, end) });
      i = end - 1;
    } else if (c === "$" && /[a-zA-Z_]/.test(line[i + 1] ?? "")) {
      const text = line.slice(i).match(/^\$\w+/)![0];
      word.push({ ...part, kind: "expression", text });
      i += text.length - 1;
    } else {
      if (c === "`" || c === "!" || (!quote && /[;|<>&()]/.test(c))) outside(`lines with the character ${c}`);
      if (!quote && !word.length && c === "#" && !fallback) outside("comments");
      if (c === "$" && /[0-9@*#?$!_['"-]/.test(line[i + 1] ?? "")) outside("this form of the dollar sign");
      word.push(part);
    }
  }
  if (quote) throw new Error(`The closing ${quote === "'" ? "single" : "double"} quote is missing.`);
  if (word.length) words.push(word);
  return checkSize(words);
}

function choicesFor(body: Word[]): Word[] | undefined {
  const parts = body[0];
  if (body.length > 1) return body;
  if (!parts.every(plain)) return;
  const match = /^(-?\d+|[a-zA-Z])\.\.(-?\d+|[a-zA-Z])(?:\.\.(-?\d+))?$/.exec(spelling(parts));
  if (!match) return;
  const [, a, b, stride] = match;
  const letters = /[a-zA-Z]/.test(a);
  if (letters !== /[a-zA-Z]/.test(b)) return;
  const start = letters ? a.charCodeAt(0) : Number(a);
  const end = letters ? b.charCodeAt(0) : Number(b);
  const step = (Math.abs(Number(stride)) || 1) * (start > end ? -1 : 1);
  if (![start, end, step].every(Number.isSafeInteger) || Math.abs((end - start) / step) >= limit)
    outside("such a large range");
  if (letters && (start < 97) !== (end < 97)) outside("a range from a small to a capital letter");
  const width = /^-?0\d/.test(a) || /^-?0\d/.test(b) ? Math.max(a.length, b.length) : 0;
  return Array.from({ length: Math.floor((end - start) / step) + 1 }, (_, i) => {
    const n = start + step * i;
    const text = letters ? String.fromCharCode(n) : (n < 0 ? "-" : "") + String(Math.abs(n)).padStart(width - Number(n < 0), "0");
    return [{ ...parts[0], text }];
  });
}

function braces(words: Word[]): Word[] {
  const queue = [...words], result: Word[] = [];
  while (queue.length) {
    const w = queue.shift()!;
    const stack: number[][] = [];
    let group: { start: number; end: number; choices: Word[] } | undefined;
    for (let i = 0; i < w.length; i++) {
      const c = syntax(w[i]);
      if (c === "{") stack.push([i]);
      if (c === ",") stack.at(-1)?.push(i);
      if (c !== "}" || !stack.length) continue;
      const cuts = stack.pop()!;
      if (group && group.start < cuts[0]) continue;
      const choices = choicesFor(cuts.map((k, j) => w.slice(k + 1, cuts[j + 1] ?? i)));
      if (choices) group = { start: cuts[0], end: i, choices };
    }
    if (!group) result.push(w);
    else {
      const { start, end, choices } = group;
      const before = w.slice(0, start), after = w.slice(end + 1);
      const expanded = choices.map((choice) => {
        const next = [...before, ...choice.map((p): Piece => ({ ...p, changed: "Braces" })), ...after];
        // Joining text can extend a variable name, e.g. $x{a,b}.
        if (next.some((p, i) => p.kind === "expression" && /^\$\w+$/.test(p.text) && /^\w/.test(next[i + 1]?.text)))
          return readWords(spelling(next))[0].map((p): Piece => ({ ...p, changed: "Braces" }));
        return next;
      });
      queue.unshift(...expanded.filter((w) => w.length));
      checkSize([...queue, ...result]);
    }
  }
  return result;
}

// Integer arithmetic only. Never evaluate a JavaScript or shell expression.
function arithmetic(expr: string, get: (name: string) => string) {
  const tokens = expr.replace(/\$\{([A-Za-z_]\w*)\}/g, "$$$1").match(/\d+|\$?[A-Za-z_]\w*|\*\*|[^\s]/g) ?? [];
  let i = 0;
  const invalid = () => outside("this calculation");
  if (/\+\+|--/.test(expr)) invalid();
  function atom(): bigint {
    const t = tokens[i++];
    if (t === "+") return atom();
    if (t === "-") return -atom();
    if (t === "(") {
      const n = sum();
      if (tokens[i++] !== ")") invalid();
      return n;
    }
    if (!t) return invalid();
    const value = /^[A-Za-z_$]/.test(t) ? get(t.replace(/^\$/, "")) || (t.startsWith("$") ? invalid() : "0") : t;
    if (!/^-?(?:0|[1-9]\d*)$/.test(value)) invalid();
    return BigInt.asIntN(64, BigInt(value));
  }
  function power(): bigint {
    const n = atom();
    if (tokens[i] !== "**") return n;
    i++;
    const exponent = power();
    if (exponent < 0 || exponent > 128) invalid();
    return BigInt.asIntN(64, n ** exponent);
  }
  function product() {
    let n = power();
    while (["*", "/", "%"].includes(tokens[i])) {
      const op = tokens[i++], m = power();
      if (op !== "*" && !m) throw new Error("You cannot divide by zero.");
      n = BigInt.asIntN(64, op === "*" ? n * m : op === "/" ? n / m : n % m);
    }
    return n;
  }
  function sum() {
    let n = product();
    while (tokens[i] === "+" || tokens[i] === "-") n = BigInt.asIntN(64, n + (tokens[i++] === "+" ? product() : -product()));
    return n;
  }
  const result = sum();
  if (i !== tokens.length) invalid();
  return String(result);
}

// Match prefixes in one pass per pattern character. No backtracking regexp
// built from input, even for patterns like *a*a*a*a*b.
function pattern(word: Word) {
  const chars = word.filter((p) => p.kind !== "quote").flatMap((p) =>
    Array.from(p.text, (c) => ({ c, active: !p.protected })));
  const tests: ("*" | ((c: string) => boolean))[] = [];
  let wild = false;
  for (let i = 0; i < chars.length; i++) {
    const { c, active } = chars[i];
    if (active && c === "*") tests.push("*");
    else if (active && c === "?") tests.push(() => true);
    else if (active && c === "[") {
      const end = chars.findIndex((p, j) => j > i + 1 && p.active && p.c === "]");
      if (end < 0) outside("a pattern in which the closing bracket is missing");
      const set = chars.slice(i + 1, end);
      if (set.some((p) => !p.active || p.c === "[" || p.c === "\\" || p.c === "]"))
        outside("this pattern in brackets");
      const negate = ["^", "!"].includes(set[0].c);
      if (negate) set.shift();
      if (!set.length) outside("an empty pattern in brackets");
      const ranges: [string, string][] = [];
      for (let j = 0; j < set.length; j++) {
        const first = set[j].c;
        if (set[j + 1]?.c === "-" && set[j + 2]) j += 2;
        ranges.push([first, set[j].c]);
      }
      tests.push((ch) => ranges.some(([lo, hi]) => lo <= ch && ch <= hi) !== negate);
      i = end;
    } else {
      tests.push((ch) => ch === c);
      continue;
    }
    wild = true;
  }
  function matches(value: string[], reverse = false) {
    const hits = [true, ...value.map(() => false)];
    for (const test of reverse ? tests.slice().reverse() : tests) {
      if (test === "*") {
        for (let j = 1; j < hits.length; j++) hits[j] ||= hits[j - 1];
      } else {
        for (let j = value.length; j; j--) hits[j] = hits[j - 1] && test(value[j - 1]);
        hits[0] = false;
      }
    }
    return hits;
  }
  return { wild, matches };
}

function split(word: Word) {
  const fields: Word[] = [[]];
  for (const p of word) {
    if (p.protected || p.kind !== "value") fields.at(-1)!.push(p);
    else {
      for (const text of p.text.split(/([ \t\n]+)/)) {
        if (!text) continue;
        if (/^[ \t\n]/.test(text)) fields.push([]);
        else fields.at(-1)!.push({ ...p, text });
      }
    }
  }
  const kept = fields.filter((w) => w.length);
  if (fields.length === 1 && kept[0]?.length === word.length) return [word];
  return kept.map((w) => w.map((p): Piece => ({ ...p, changed: "Split values" })));
}

const order = new Intl.Collator("en-US", { ignorePunctuation: true });
const isList = (files: Files): files is readonly string[] => Array.isArray(files);
export function namesOf(files: Directory) {
  // The live directory is already in gull's exact LC_COLLATE order.
  if (files instanceof Map) return [...files.keys()];
  return (isList(files) ? [...files] : Object.keys(files)).sort(order.compare);
}

function expand(line: string, vars: Variables, files: Directory) {
  if (line.length > 768) outside("lines with more than 768 characters");
  if (/[\r\n\0]/.test(line)) outside("more than one line");
  const names = namesOf(files);
  const variables = { HOME: "/home/learner", ...vars } as Variables;
  const used = new Set<string>();
  const get = (name: string) => {
    used.add(name);
    return Object.hasOwn(variables, name) ? variables[name] : "";
  };
  let budget = 16000, usesFiles = false, usesDate = false, unmatched = false;
  function filenames(word: Word) {
    const path = spelling(word.filter((p) => p.kind !== "quote"));
    const glob = pattern(word);
    if (!glob.wild) return [word];
    usesFiles = true;
    const prefix = path.startsWith("./") ? "./" : "";
    const base = path.slice(prefix.length);
    if (base.includes("/") || word.some((p) => !p.protected && p.text.includes("\\"))) outside("a pattern with a directory in it");
    const matches = names.filter((name) => (!name.startsWith(".") || base.startsWith(".")) &&
      glob.matches(Array.from(prefix + name)).at(-1));
    if (!matches.length) unmatched = true;
    return matches.length ? matches.map((name): Word => [
      { from: word[0].from, kind: "file", text: prefix + name, protected: false, changed: "File names" },
    ]) : [word];
  }

  function command(source: string) {
    const args = checkSize(braces(readWords(source)).map(substitute).flatMap(split).flatMap(filenames))
      .map((w) => spelling(w.filter((p) => p.kind !== "quote")));
    const [cmd, ...rest] = args;
    if (cmd === "echo") {
      while (/^-[neE]+$/.test(rest[0])) {
        if (rest.shift()!.includes("e")) outside("the option -e of echo");
      }
      return rest.join(" ");
    }
    if (cmd === "date" && rest.length === 1 && rest[0] === "+%F") {
      usesDate = true;
      return "2026-12-29";
    }
    usesFiles = true;
    if (cmd === "ls" && !rest.length) return names.filter((n) => !n.startsWith(".")).join("\n");
    if (cmd === "cat" && rest.length === 1 && !rest[0].startsWith("-")) {
      const name = rest[0].replace(/^\.\//, "");
      if (names.includes(name)) {
        const content = files instanceof Map ? files.get(name) : isList(files) ? "" : files[name];
        if (typeof content === "string") return content;
      }
      outside("what is in this file");
    }
    outside("the result of this command");
  }

  function substitute(word: Word): Word {
    if ((budget -= word.length) < 0) outside("a line that becomes this long");
    const out: Word = [];
    for (const [i, p] of word.entries()) {
      const value = (text: string, variable?: string): Piece => ({ ...p, kind: "value", text, variable, changed: "Insert values" });
      if (syntax(p) === "~" && (!i || ["=", ":"].includes(word[i - 1].text))) {
        const prefix = word.slice(0, i).map(syntax).join("");
        const assignment = /^[a-zA-Z_]\w*=/.test(prefix);
        if (i && !assignment) out.push(p);
        else if (word[i + 1]?.protected) out.push(p);
        else if (word[i + 1] && syntax(word[i + 1]) !== "/" && !(assignment && syntax(word[i + 1]) === ":"))
          outside("this use of the tilde");
        else out.push({ ...value(get("HOME")), protected: true });
      } else if (p.kind !== "expression") out.push(p);
      else if (p.text.startsWith("$((") && p.text.endsWith("))")) {
        out.push(value(arithmetic(p.text.slice(3, -2), get)));
      } else if (p.text.startsWith("$(")) {
        out.push(value(command(p.text.slice(2, -1)).replace(/\n+$/, "")));
      } else {
        const param = p.text.startsWith("${") ? p.text.slice(2, -1) : p.text.slice(1);
        const match = /^(#?)([a-zA-Z_]\w*)(?:(:-|##|%)(.*))?$/.exec(param);
        if (!match || (match[1] && match[3]) || (match[4]?.startsWith("%") && match[3] === "%"))
          outside("this form of a variable");
        const [, length, name, op, arg] = match;
        const text = get(name);
        if (length) out.push(value(String(Array.from(text).length)));
        else if (op === ":-" && !text) {
          // Inside double quotes, the fallback shares the outer quoting.
          const raw = readWords(p.protected ? `"${arg}"` : arg, true)[0] ?? [];
          const parts = substitute(p.protected ? raw.slice(1, -1) : raw);
          if (!parts.length) out.push(value(""));
          for (const part of parts) {
            if (part.kind !== "quote" || !p.protected)
              out.push({ ...value(part.kind === "quote" ? "" : part.text, part.variable), protected: p.protected || part.protected });
          }
        } else if (op === "%" || op === "##") {
          const glob = pattern(substitute(readWords(arg, true)[0] ?? []));
          const chars = Array.from(text);
          const prefix = op === "##";
          const hits = glob.matches(prefix ? chars : [...chars].reverse(), !prefix);
          const count = prefix ? hits.lastIndexOf(true) : hits.indexOf(true);
          out.push(value(count <= 0 ? text : (prefix ? chars.slice(count) : chars.slice(0, -count)).join(""), name));
        } else out.push(value(text, name));
      }
    }
    return out;
  }

  const steps: Step[] = [];
  let words = readWords(line);
  if (!words.length) throw new Error("Type a command or choose an example.");
  if (/^([a-zA-Z_]\w*\+?=|(?:if|then|else|elif|fi|for|do|done|case|esac|while|until|select|function|in|time|coproc|declare|export|local|readonly|typeset|let|\{|\})$)/.test(spelling(words[0])))
    outside("lines that set a variable or belong to a script");
  function record(stage: Stage, next: Word[], note?: string) {
    const changed = stage === "Split the line" || words.length !== next.length || next.some((w) => w.some((p) => p.changed === stage));
    words = checkSize(next);
    steps.push({ stage, words, changed, note: changed ? undefined : note });
  }
  record("Split the line", words);
  const bound = words.find((w) => /^\{-?\d+\.\.\$\w+\}$/.test(spelling(w)) && w.every((p) => !p.protected));
  record("Braces", braces(words), bound ? `${spelling(bound).split("..")[1].slice(0, -1)} is not a number yet, so bash leaves the braces as they are.` : undefined);
  record("Insert values", words.map(substitute));
  const kept = words.some((w) => w.some((p) => p.protected && p.text.includes(" ")));
  record("Split values", words.flatMap(split), kept ? "The quotes protect the space, so the value stays in one piece." : undefined);
  unmatched = false;
  record("File names", words.flatMap(filenames), unmatched ? "No file matches, so the pattern stays as it is." : undefined);
  record("Remove quotes", words.map((word) => {
    if (!word.some((p) => p.kind === "quote")) return word;
    const kept = word.filter((p) => p.kind !== "quote");
    return (kept.length ? kept : [{ ...word[0], text: "" }]).map((p): Piece => ({ ...p, changed: "Remove quotes", protected: false }));
  }));
  return {
    steps, args: words.map(spelling), usesFiles, usesDate,
    bindings: Array.from(used, (name) => ({ name, text: Object.hasOwn(variables, name) ? variables[name] : undefined })),
    keptSpace: words.slice(1).some((w) => w.some((p) => p.variable && p.text.includes(" "))),
  };
}

export function expansion(line: string, vars: Variables = sampleVars, files: Directory = sampleFiles) {
  try {
    return { result: expand(line, vars, files) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "This tool cannot show this line. You can try it in the terminal." };
  }
}
