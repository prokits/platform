export type Syntax = "extended" | "basic";
// Six rows of 2026-12-08.csv on gull. A time containing 34, a near miss,
// the first gale, a gust of 41 and the strongest gust of the day.
export const readings = [
  "2026-12-08T00:00:00Z,18.8,25.0,221,6.7,1014.2,2.1,ok",
  "2026-12-08T00:34:00Z,17.8,24.3,217,6.5,1014.1,2.0,ok",
  "2026-12-08T12:52:40Z,25.1,33.9,184,9.1,1007.3,2.8,ok",
  "2026-12-08T12:58:50Z,24.9,34.1,184,9.0,1006.9,2.8,gale",
  "2026-12-08T14:24:00Z,30.4,41.0,210,9.1,1000.6,3.6,gale",
  "2026-12-08T16:54:00Z,42.6,59.4,223,8.9,993.1,4.8,gale",
];

export function grepInput(pattern: string, syntax: Syntax, goal = "", file = "", lines = readings) {
  // A terminating newline distinguishes one blank line from no lines.
  const sample = lines.map((line) => line + "\n").join("");
  return [pattern, syntax === "extended" ? "-E" : "-G", goal, file, sample, ""].join("\0");
}

// GNU grep -o omits empty matches. A second pass with -n tells us which
// lines matched even for ^, $, a* etc. No shell expansion of pattern or file.
export const grepQuery = String.raw`
runuser -u learner -- timeout -k 1 10 bash -c '
  for field in pattern syntax goal file sample; do
    IFS= read -r -d "" "$field" || exit 1
  done
  cd /var/lib/station/readings || exit 1
  if [[ -n $file ]]; then
    [[ -f $file && -r $file ]] || { printf "Cannot read %s." "$file"; exit 0; }
    IFS= read -r -d "" sample < <(head -n 8 -- "$file")
    [[ -n $sample ]] || { printf "This file is empty."; exit 0; }
  fi
  [[ -n $sample ]] || { printf "There are no lines to search."; exit 0; }
  rows() { printf "%s" "$sample"; }
  hits=$(rows | grep -an "$syntax" -- "$pattern")
  (( $? <= 1 )) || exit 0
  marks=$(rows | grep -anbo "$syntax" -- "$pattern")
  (( $? <= 1 )) || exit 0
  if [[ -n $goal ]]; then
    wanted=$(rows | awk -F, "NR == 1 && /^(time,wind_kn,gust_kn,)/ {next} ($goal) {print NR}") || exit 0
  fi
  counts=$(grep -ahc "$syntax" -- "$pattern" *.csv)
  (( $? <= 1 )) || exit 0
  total=0
  for n in $counts; do ((total+=n)); done
  printf "%s\0" "$total" "$sample" "$hits" "$marks" "$wanted"
'
`;

const encoder = new TextEncoder();
const decoder = new TextDecoder();
export function readMatches(text: string) {
  const [count, sample, hits, marks, wanted] = text.split("\0");
  if (!/^\d+$/.test(count) || wanted === undefined) throw new Error(text.trim() || "The machine could not search these lines.");
  const selected = new Set(hits.split("\n").map((line) => Number(line.split(":", 1)[0])));
  const expected = new Set(wanted.split("\n").map(Number));
  const ranges = new Map<number, [number, number][]>();
  for (const mark of marks.split("\n")) {
    if (!mark) continue;
    const a = mark.indexOf(":"),
      b = mark.indexOf(":", a + 1);
    const row = Number(mark.slice(0, a)),
      offset = Number(mark.slice(a + 1, b));
    const list = ranges.get(row) ?? [];
    list.push([offset, offset + encoder.encode(mark.slice(b + 1)).length]);
    ranges.set(row, list);
  }
  let start = 0;
  const rows = sample.replace(/\n$/, "").split("\n").map((line, index) => {
    const bytes = encoder.encode(line);
    const parts: string[] = [];
    let cursor = 0;
    for (const [a, b] of ranges.get(index + 1) ?? []) {
      parts.push(decoder.decode(bytes.slice(cursor, a - start)), decoder.decode(bytes.slice(a - start, b - start)));
      cursor = b - start;
    }
    parts.push(decoder.decode(bytes.slice(cursor)));
    start += bytes.length + 1;
    return { parts, matched: selected.has(index + 1), wanted: expected.has(index + 1) };
  });
  return { count: Number(count), rows };
}

// A small vocabulary for the lesson, independent of the match results.
// Stop at an unfamiliar construct instead of guessing at its meaning.
export function explain(pattern: string, syntax: Syntax) {
  const pieces: { token: string; meaning: string }[] = [];
  const extended = syntax === "extended";
  const operators: Record<string, string> = {
    "+": "one or more times",
    "?": "zero times or once",
    "(": "beginning of a group",
    ")": "end of a group",
    "|": "or",
  };
  let i = 0;
  while (i < pattern.length) {
    const rest = pattern.slice(i);
    let token = pattern[i],
      meaning = "";
    if (rest.startsWith("[^,]*,")) {
      token = "[^,]*,";
      meaning = "one column and its comma";
    } else if (rest.startsWith("[^,]")) {
      token = "[^,]";
      meaning = "any character except a comma";
    } else if (/^\[\d-\d\]/.test(rest) && rest[1] <= rest[3]) {
      token = rest.slice(0, 5);
      meaning = `one digit from ${token[1]} to ${token[3]}`;
    } else if (rest.startsWith("\\.")) {
      token = "\\.";
      meaning = "a real full stop";
    } else if (token === "^" && i === 0) meaning = "beginning of the line";
    else if (token === "$" && i === pattern.length - 1) meaning = "end of the line";
    else if (token === ".") meaning = "any single character";
    else if (token === "*" && i > 0) meaning = "any number of times";
    else if (extended && operators[token]) meaning = operators[token];
    else if (!extended && token === "\\" && operators[rest[1]]) {
      token = rest.slice(0, 2);
      meaning = operators[rest[1]];
    } else if ((extended ? /^\{\d+\}/ : /^\\\{\d+\\\}/).test(rest)) {
      token = rest.slice(0, rest.indexOf("}") + 1);
      meaning = "exactly " + token.replace(/\D/g, "") + " times";
    } else if (!extended && operators[token]) meaning = "an ordinary character";
    else {
      const literal = /^[a-zA-Z0-9_, :/-]+/.exec(rest);
      if (!literal) break;
      token = literal[0];
      meaning = "this text";
    }
    pieces.push({ token, meaning });
    i += token.length;
  }
  return pieces;
}
