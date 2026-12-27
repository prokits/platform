export const pipe = "| wc -l";
export const choices = ["> out.txt", "2> err.txt", ">> out.txt", "2>&1", "1>&2", "< in.txt", pipe] as const;
export type Piece = (typeof choices)[number];
export const exampleCommand = "ls /etc/station /etc/staton";
export const screen = "Terminal";
export type Target = typeof screen | "out.txt" | "err.txt" | "in.txt" | typeof pipe;
type Snapshot = {
  fds: [Target, Target, Target];
  note: string;
  emptied: boolean;
  piece?: Piece;
};

// The builder always edits the command on the left of a single pipe.
// Its pipe is written last, but Bash connects it before any redirection.
export function commandOrder(pieces: readonly Piece[]): Piece[] {
  const order: Piece[] = pieces.filter((p) => p !== pipe);
  if (pieces.includes(pipe)) order.push(pipe);
  return order;
}

export function redirects(pieces: readonly Piece[]): Snapshot[] {
  const steps: Snapshot[] = [
    {
      fds: [screen, screen, screen],
      note: "All three descriptors start at the terminal. The shell sets them up before the command starts.",
      emptied: false,
    },
  ];
  const order = commandOrder(pieces);
  if (order.at(-1) === pipe) order.unshift(order.pop()!);
  for (const piece of order) {
    const last = steps[steps.length - 1];
    const fds: Snapshot["fds"] = [...last.fds];
    let note: string;
    switch (piece) {
      case pipe:
        fds[1] = pipe;
        note = "The shell connects 1 to the pipe first. Then it applies the redirections from left to right.";
        break;
      case "> out.txt":
        fds[1] = "out.txt";
        note = "The shell opens out.txt and empties it now, before the command runs. It connects 1 to the file.";
        break;
      case ">> out.txt":
        fds[1] = "out.txt";
        note = "The shell opens out.txt for appending. Writes on 1 go at the end of the file.";
        break;
      case "2> err.txt":
        fds[2] = "err.txt";
        note = "The shell creates or empties err.txt and connects 2 to it.";
        break;
      case "< in.txt":
        fds[0] = "in.txt";
        note = "The shell opens in.txt for reading. The program can read it through 0.";
        break;
      case "2>&1":
      case "1>&2": {
        const [to, from] = piece === "2>&1" ? [2, 1] : [1, 2];
        fds[to] = fds[from];
        const where = fds[to] === screen ? "the terminal" : fds[to] === pipe ? "the pipe" : fds[to];
        note = `The shell copies ${from} to ${to}. Both now point to ${where}. Redirecting ${from} later does not change ${to}.`;
        break;
      }
    }
    steps.push({ fds, piece, note, emptied: last.emptied || piece === "> out.txt" });
  }
  return steps;
}

// Pass both scripts as data. Only the inner, unprivileged bash interprets
// the authored command. tee records what wc receives, including any errors
// explicitly routed into the pipe. No files survive this run.
export function runInput(command: string, pieces: readonly Piece[]) {
  const order = commandOrder(pieces);
  const plan = ['bash -c -- "$1"', ...order.map((p) => (p === pipe ? "| tee pipe.txt | wc -l" : p))].join(" ");
  return [command, plan, ""].join("\0");
}

export const runQuery = String.raw`
runuser -u learner -- bash -c '
  IFS= read -r -d "" cmd || exit 1
  IFS= read -r -d "" plan || exit 1
  dir=$(mktemp -d) || exit 1
  trap "rm -rf -- $dir" EXIT
  cd -- "$dir" || exit 1
  printf "Input from in.txt\n" > in.txt
  printf "Earlier output\n" > out.txt
  ulimit -f 256
  env --default-signal=PIPE timeout -k 1 10 bash -c -- "$plan" bash "$cmd" </dev/null > screen 2>&1
  printf "%s\0" "$?"
  for file in screen out.txt err.txt in.txt pipe.txt; do
    [[ -f $file ]] || continue
    printf "%s\0" "$file"
    head -c 65536 -- "$file" | tr -d "\000"
    printf "\0"
  done
  exit 0
'
`;

export function readRun(text: string) {
  const [status, ...fields] = text.split("\0");
  if (!/^\d+$/.test(status)) throw new Error("The machine could not run this command.");
  const files: Record<string, string> = {};
  for (let i = 0; i + 1 < fields.length; i += 2) files[fields[i]] = fields[i + 1];
  return { status: Number(status), files };
}

export const liveQuery = String.raw`
IFS= read -r -d '' name || exit 1
if [[ $name == shell ]]; then
  pid=$(pgrep -o -u learner -t ttyS0 -x bash)
elif [[ $name =~ ^[0-9]+$ ]]; then
  pid=$name
else
  pid=$(pgrep -o -- "$name" 2>/dev/null)
fi
[[ -n $pid && -d /proc/$pid/fd ]] || exit 0
IFS= read -r comm < "/proc/$pid/comm" || exit 0
printf '%s\0%s\0' "$comm" "$pid"
find /proc/"$pid"/fd -maxdepth 1 -type l -printf '%f\0%l\0' 2>/dev/null |
while IFS= read -r -d '' fd && IFS= read -r -d '' target; do
  { read -r _ pos && read -r _ flags; } 2>/dev/null < "/proc/$pid/fdinfo/$fd" || continue
  printf '%s\0%s\0%s\0%s\0' "$fd" "$target" "$pos" "$flags"
done
exit 0
`;

export function table(text: string) {
  const [name, pid, ...fields] = text.split("\0");
  const rows = [];
  for (let i = 0; i + 3 < fields.length; i += 4) {
    const [fd, target, offset, flags] = fields.slice(i, i + 4);
    const bits = parseInt(flags, 8);
    const mode = bits & 0o10000000 ? "Path only" : ["Read", "Write", "Read and write", "Other"][bits & 3];
    rows.push({ fd: Number(fd), target, offset, mode });
  }
  return { name, pid, rows: rows.sort((a, b) => a.fd - b.fd) };
}
