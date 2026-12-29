// No helper process per file. Directories and PIDs can disappear mid-read.
// A NUL separates fields, including paths and commands with embedded newlines.
export const cgroupQuery = String.raw`
exec perl <<'PERL'
use strict;
sub contents {
  open my $fh, '<', $_[0] or return '';
  local $/;
  return scalar <$fh> // '';
}
my ($time) = split ' ', contents('/proc/uptime');
print "$time\0";
sub visit {
  my ($path) = @_;
  my $dir = "/sys/fs/cgroup$path";
  opendir my $dh, $dir or return;
  my @children;
  if ((stat $dir)[3] > 2) {
    @children = grep { $_ ne '.' && $_ ne '..' && -d "$dir/$_" } readdir $dh;
  }
  closedir $dh;
  my ($usage) = contents("$dir/cpu.stat") =~ /^usage_usec (\d+)/m;
  my @fields = map { contents("$dir/$_") } qw(memory.current memory.max pids.current pids.max cpu.max cpu.weight memory.events);
  my @processes;
  for my $pid (split ' ', contents("$dir/cgroup.procs")) {
    next if $pid == $$;
    my $cmd = contents("/proc/$pid/cmdline");
    $cmd =~ s/\0+$//;
    $cmd =~ tr/\0/ /;
    $cmd ||= contents("/proc/$pid/comm");
    push @processes, $pid, $cmd if length $cmd;
  }
  my $inode = (stat $dir)[1] or return;
  print join("\0", $path || '/', $inode, $usage, @fields, scalar(@processes)/2, @processes, '');
  visit("$path/$_") for sort @children;
}
visit('');
PERL
`;

export type Group = {
  path: string;
  inode: string;
  usage?: number;
  cpu?: number;
  files: Record<string, string>;
  processes: { pid: number; command: string }[];
};
export type Sample = { time: number; groups: Map<string, Group> };
const files = ["memory.current", "memory.max", "pids.current", "pids.max", "cpu.max", "cpu.weight", "memory.events"];

export function readGroups(text: string, previous?: Sample): Sample {
  const fields = text.split("\0");
  const time = Number(fields[0]);
  const groups = new Map<string, Group>();
  for (let i = 1; i + 10 < fields.length; ) {
    const path = fields[i++];
    const inode = fields[i++];
    const usage = fields[i] ? Number(fields[i]) : undefined;
    i++;
    const group: Group = { path, inode, usage, files: {}, processes: [] };
    const old = previous?.groups.get(path);
    if (old?.inode === inode && previous && time > previous.time && old.usage !== undefined && usage !== undefined && usage >= old.usage) {
      group.cpu = (usage - old.usage) / ((time - previous.time) * 10000);
    }
    for (const file of files) {
      let value = fields[i++].trim();
      if (file === "memory.events") value = value.split("\n").filter((line) => / [1-9]\d*$/.test(line)).join("\n");
      if (value) group.files[file] = value;
    }
    const count = Number(fields[i++]);
    for (let n = 0; n < count; n++) group.processes.push({ pid: Number(fields[i++]), command: fields[i++].trimEnd() });
    groups.set(path, group);
  }
  return { time, groups };
}

export const basename = (path: string) => path.slice(path.lastIndexOf("/") + 1) || "/";
const parent = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";

export function groupTree(sample: Sample, root: string, expanded: Record<string, boolean>) {
  const paths = [...sample.groups.keys()];
  const target = root.startsWith("/") ? root.replace(/\/+$/, "") || "/" : paths.find((p) => basename(p) === root);
  const rows: { group: Group; depth: number; count: number; open: boolean }[] = [];
  if (!target || !sample.groups.has(target)) return rows;
  const children = new Map<string, string[]>();
  for (const path of paths) {
    if (path === "/" || !(target === "/" || path === target || target.startsWith(path + "/") || path.startsWith(target + "/"))) continue;
    const key = parent(path);
    if (!children.has(key)) children.set(key, []);
    children.get(key)!.push(path);
  }
  function visit(path: string, depth: number) {
    const branch = children.get(path) ?? [];
    const open = expanded[path] ?? (path === "/" || path === target || branch.length <= 5);
    rows.push({ group: sample.groups.get(path)!, depth, count: branch.length, open });
    if (open) for (const child of branch) visit(child, depth + 1);
  }
  visit("/", 0);
  return rows;
}

export function limit(group: Group, file: string) {
  const [quota, period] = group.files[file]?.split(" ") ?? [];
  if (!quota || quota === "max") return;
  return file === "cpu.max" ? 100 * Number(quota) / Number(period) : Number(quota);
}

export function newLimit(group: Group, first: Sample) {
  const old = first.groups.get(group.path);
  return ["memory.max", "pids.max", "cpu.max"].some((file) => limit(group, file) !== undefined && (!old || limit(old, file) === undefined));
}
