export type Process = {
  pid: number;
  parent: number;
  start: number;
  state: string;
  user: string;
  name: string;
  command: string;
  threads: number;
  cwd: string;
  exe: string;
  fds: [number, string][];
  terminal: boolean;
};

// A single reader on gull, with no ps/grep helpers to catch in the picture.
// /proc/PID/stat wraps comm in parentheses, but comm itself may contain
// parentheses, spaces and newlines. Fields after the last ')' are unambiguous.
export const processQuery = String.raw`
exec perl <<'PERL'
use strict;
sub contents {
  open my $fh, '<', $_[0] or return '';
  local $/;
  return scalar <$fh> // '';
}
my ($boot) = contents('/proc/stat') =~ /^btime (\d+)/m;
my $kernel = 0;
my %users;
my @rows;
for my $dir (glob '/proc/[0-9]*') {
  my ($pid, $name, $rest) = contents("$dir/stat") =~ /^(\d+) \((.*)\) (.*)/s or next;
  my ($state, $parent, $tty, $flags, $threads, $start) = (split ' ', $rest)[0,1,4,6,17,19];
  if ($flags & 0x200000) { ++$kernel; next } # PF_KTHREAD
  next if $pid == $$;
  my ($uid) = contents("$dir/status") =~ /^Uid:\s+\d+\s+(\d+)/m;
  next unless defined $uid;
  my $user = $users{$uid} //= (getpwuid($uid) // $uid);
  my $cmd = contents("$dir/cmdline");
  $cmd =~ s/\0+$//;
  $cmd =~ tr/\0/ /;
  my @fds;
  for my $fd (sort { $a <=> $b } map { m|/(\d+)$| } glob "$dir/fd/*") {
    my $target = readlink "$dir/fd/$fd";
    push @fds, $fd, $target if defined $target;
    last if @fds == 16;
  }
  push @rows, $pid, $parent, $start, $state, $user, $name, $cmd, $threads,
    scalar(readlink "$dir/cwd"), scalar(readlink "$dir/exe"), $tty, scalar(@fds)/2, @fds;
}
print join("\0", $boot, $kernel, @rows, '');
PERL
`;

const printable = (value: string) => JSON.stringify(value).slice(1, -1).replaceAll('\\"', '"');
export const identity = (p: Process) => `${p.pid}:${p.start}`;

export function readProcesses(text: string) {
  const [boot, kernel, ...fields] = text.split("\0");
  const all: Process[] = [];
  for (let i = 0; i + 11 < fields.length; ) {
    const [pid, parent, start, state, user, name, command, threads, cwd, exe, tty, count] = fields.slice(i, i + 12);
    i += 12;
    const fds: Process["fds"] = [];
    for (let j = 0; j < Number(count); j++) fds.push([Number(fields[i++]), printable(fields[i++])]);
    all.push({
      pid: Number(pid), parent: Number(parent), start: Number(start), state, user: printable(user), name: printable(name),
      command: printable(command || `[${name}]`), threads: Number(threads), cwd: printable(cwd), exe: printable(exe), fds,
      terminal: tty === "1088", // ttyS0, major 4 minor 64
    });
  }
  const hidden = descendants(all, all.filter((p) => p.name === "course-agent"));
  const processes = all.filter((p) => !hidden.has(p.pid)).sort((a, b) => a.start - b.start || a.pid - b.pid);
  return { boot: Number(boot), kernel: Number(kernel), processes };
}

export function changes(previous: Process[], current: Process[]) {
  const before = new Map(previous.map((p) => [identity(p), p]));
  const after = new Set(current.map(identity));
  return {
    appeared: current.filter((p) => !before.has(identity(p))),
    left: previous.filter((p) => !after.has(identity(p))),
    moved: current.filter((p) => {
      const old = before.get(identity(p));
      return old && old.parent !== p.parent;
    }),
  };
}

function descendants(all: Process[], roots: Process[]) {
  const ids = new Set(roots.map((p) => p.pid));
  for (const pid of ids) for (const child of all) if (child.parent === pid) ids.add(child.pid);
  return ids;
}

function commandPattern(source: string) {
  try {
    return new RegExp(source);
  } catch {
    return undefined;
  }
}

export function tree(all: Process[], root?: string | number) {
  const shell = all.find((p) => p.terminal && p.user === "learner" && p.name === "bash");
  const family = descendants(all, shell ? [shell] : []);
  const lineage = new Set<number>();
  for (let p = shell; p && !lineage.has(p.pid); p = all.find((a) => a.pid === p?.parent)) lineage.add(p.pid);
  let shown = all;
  if (root === "shell") shown = all.filter((p) => family.has(p.pid) || lineage.has(p.pid));
  else if (root !== undefined) {
    const numeric = /^\d+$/.test(String(root));
    const user = all.some((p) => p.user === root);
    const pattern = !numeric && !user ? commandPattern(String(root)) : undefined;
    const matches = all.filter((p) => numeric ? p.pid === Number(root) : user ? p.user === root : pattern?.test(p.command));
    const ids = descendants(all, matches);
    shown = all.filter((p) => ids.has(p.pid));
  }
  const children = new Map<number, Process[]>();
  const roots = [];
  const ids = new Set(shown.map((p) => p.pid));
  for (const p of shown) {
    if (!ids.has(p.parent)) roots.push(p);
    else {
      if (!children.has(p.parent)) children.set(p.parent, []);
      children.get(p.parent)!.push(p);
    }
  }
  const folded = new Set<number>();
  const hidden = new Set<number>();
  if (root === undefined) {
    for (const p of shown) {
      if (shown.length - hidden.size <= 14) break;
      if (!children.has(p.pid) || lineage.has(p.pid) || family.has(p.pid) || hidden.has(p.pid)) continue;
      folded.add(p.pid);
      for (const id of descendants(shown, children.get(p.pid)!)) hidden.add(id);
    }
  }
  return { shell, family, roots, children, folded };
}
