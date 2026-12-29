// Call chains from a file of `perf record`, folded into one line for each different chain. perf script takes a second
// or two on gull, so its answer is kept until the file changes. Kinds
// of frames, by their address on this 32-bit machine: k kernel, l library, p program; u belongs to nothing.
export const flameQuery = String.raw`
file=$(cat)
case $file in
  '~/'*) file=/home/learner/"$(printf %s "$file" | cut -c 3-)" ;;
  /*) ;;
  *) file=/home/learner/$file ;;
esac
[ -f "$file" ] && [ -s "$file" ] || exit 0
kept=/run/course-flame-$(printf %s "$file" | cksum | cut -d ' ' -f 1)
stamp=$(stat -c '%Y %s %i' "$file")
if [ "$(head -n 1 "$kept" 2> /dev/null)" != "$stamp" ]; then
  {
    echo "$stamp"
    perf script -f -i "$file" -F comm,ip,sym,dso 2> /dev/null | awk '
      function finish(  i, path) {
        if (n) {
          path = "p " name
          for (i = n; i > 0; i--) path = path ";" frame[i]
          count[path]++
        }
        n = 0
      }
      /^[^ \t]/ {finish(); name = $0; sub(/ +$/, "", name); next}
      NF > 2 {
        at = $1; where = $NF; $NF = ""; $1 = ""; gsub(/^ +| +$/, ""); gsub(/;/, ":")
        gsub(/^\(\[?|\]?\)$|^.*\//, "", where)
        kind = where == "unknown" ? "u" : at ~ /^[c-f].......$/ ? "k" : at ~ /^b.......$/ ? "l" : "p"
        frame[++n] = kind " " ($0 != "[unknown]" ? $0 : where == "unknown" ? "unknown" : "no name, " where)
      }
      END {finish(); for (path in count) print count[path] "\t" path}'
  } > "$kept.new" && mv "$kept.new" "$kept"
fi
cat "$kept"
`;

export type Kind = "k" | "l" | "p" | "u";
export type Frame = { id: string; name: string; kind: Kind; total: number; self: number; depth: number; from: number; parent: Frame | null; children: Frame[] };

/** Every chain as a path of frames. Beside each other they stand in the order of their names, as in every flame graph. */
export function readFlame(text: string): Frame | null {
  const root: Frame = { id: "", name: "all samples", kind: "p", total: 0, self: 0, depth: 0, from: 0, parent: null, children: [] };
  for (const line of text.split("\n")) {
    const match = /^(\d+)\t(.+)$/.exec(line);
    if (!match) continue;
    const n = Number(match[1]);
    let at = root;
    at.total += n;
    for (const part of match[2].split(";")) {
      const kind = part[0] as Kind, name = part.slice(2);
      let next = at.children.find((child) => child.name === name && child.kind === kind);
      if (!next) at.children.push((next = { id: `${at.id};${part}`, name, kind, total: 0, self: 0, depth: at.depth + 1, from: 0, parent: at, children: [] }));
      next.total += n;
      at = next;
    }
    at.self += n;
  }
  if (!root.total) return null;
  const place = (frame: Frame) => {
    let from = frame.from;
    for (const child of frame.children.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      child.from = from;
      from += child.total;
      place(child);
    }
  };
  place(root);
  // One program alone needs no row that says "all".
  if (root.children.length === 1) {
    root.children[0].parent = null;
    return root.children[0];
  }
  return root;
}

export function allFrames(root: Frame): Frame[] {
  return [root, ...root.children.flatMap(allFrames)];
}
