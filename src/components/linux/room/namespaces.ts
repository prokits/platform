// Which tables of the kernel each process of gull uses, and what stands in those that are not process 1's own.
// Everything is read from /proc; only a host name and the cards of an empty network need a visit to the namespace.
export const namespaceQuery = String.raw`
exec perl <<'PERL'
use strict;
sub contents {
  open my $fh, '<', $_[0] or return '';
  local $/;
  return scalar <$fh> // '';
}
sub row { print join("\t", map { my $one = $_ // ''; $one =~ tr/\t\n\0/ /; $one } @_), "\n" }
my @kinds = qw(net pid mnt uts user ipc cgroup time);
my (%users, %first, %home);
my $kernel = 0;
for my $dir (sort { substr($a, 6) <=> substr($b, 6) } glob '/proc/[0-9]*') {
  my ($pid, $name, $rest) = contents("$dir/stat") =~ /^(\d+) \((.*)\) (.*)/s or next;
  my ($parent, $flags) = (split ' ', $rest)[1, 6];
  if ($flags & 0x200000) { ++$kernel; next }
  next if $pid == $$;
  my @tables = map { (readlink("$dir/ns/$_") // '') =~ /\[(\d+)\]/ ? $1 : '' } @kinds;
  next unless $tables[0];
  my $status = contents("$dir/status");
  my ($uid) = $status =~ /^Uid:\s+\d+\s+(\d+)/m;
  my ($inside) = $status =~ /^NSpid:.*?(\d+)$/m;
  my $command = contents("$dir/cmdline");
  $command =~ s/\0+$//;
  row 'P', $pid, $parent, $users{$uid} //= (getpwuid($uid) // $uid), $name, $inside, substr($command, 0, 120), @tables;
  @home{map { "$kinds[$_] $tables[$_]" } 0 .. $#kinds} = () if $pid == 1;
  $first{"$kinds[$_] $tables[$_]"} //= $pid for 0 .. $#kinds;
}
row 'K', $kernel;
sub cards { join ' ', grep { $_ } map { /^\s*(\S+):/ && $1 } split /\n/, $_[0] }
my %files;
for my $file (glob '/run/netns/*') {
  my ($dev, $table) = stat $file;
  $files{$table} = $file if $table;
}
for my $key (sort keys %first) {
  my ($kind, $table) = split ' ', $key;
  my $dir = "/proc/$first{$key}";
  my $says = $kind eq 'net' ? cards(contents("$dir/net/dev"))
    : $kind eq 'mnt' ? scalar(() = contents("$dir/mountinfo") =~ /\n/g)
    : $kind eq 'user' ? join(' ', split ' ', (split /\n/, contents("$dir/uid_map"))[0])
    : '';
  if ($kind eq 'uts' && open my $door, '<', "$dir/ns/uts") {
    syscall(346, fileno $door, 0x04000000) == 0 and $says = contents('/proc/sys/kernel/hostname');
    $says =~ s/\n//;
  }
  row 'T', $kind, $table, exists $home{$key} ? 1 : 0, $kind eq 'net' ? $files{$table} : '', $says;
}
for my $table (keys %files) {
  next if $first{"net $table"} or !open my $door, '<', $files{$table};
  syscall(346, fileno $door, 0x40000000) == 0 and row 'T', 'net', $table, 0, $files{$table}, cards(contents('/proc/self/net/dev'));
}
PERL
`;

export const kinds = ["net", "pid", "mnt", "uts", "user", "ipc", "cgroup", "time"] as const;
export type Kind = (typeof kinds)[number];
export type Member = { pid: number; parent: number; user: string; name: string; inside: number; command: string; tables: Record<Kind, string>; own: Kind[] };
export type Table = { kind: Kind; id: string; home: boolean; file: string; says: string; members: Member[] };

export function readNamespaces(text: string) {
  const members: Member[] = [];
  const tables: Table[] = [];
  let threads = 0;
  for (const line of text.split("\n")) {
    const [tag, ...f] = line.split("\t");
    if (tag === "K") threads = Number(f[0]);
    if (tag === "P")
      members.push({ pid: Number(f[0]), parent: Number(f[1]), user: f[2], name: f[3], inside: Number(f[4]), command: f[5], tables: Object.fromEntries(kinds.map((kind, i) => [kind, f[6 + i] ?? ""])) as Record<Kind, string>, own: [] });
    if (tag === "T") tables.push({ kind: f[0] as Kind, id: f[1], home: f[2] === "1", file: f[3], says: f[4] ?? "", members: [] });
  }
  const first = members.find(({ pid }) => pid === 1);
  if (!first) return null;
  // The program that asks for the page is not part of the lesson, and neither are its children.
  const asking = new Set(members.filter(({ name }) => name === "course-agent").map(({ pid }) => pid));
  for (const pid of asking) for (const child of members) if (child.parent === pid) asking.add(child.pid);
  const seen = members.filter(({ pid }) => !asking.has(pid));
  for (const member of members) member.own = kinds.filter((kind) => member.tables[kind] && member.tables[kind] !== first.tables[kind]);
  for (const table of tables) table.members = seen.filter((member) => member.tables[table.kind] === table.id);
  return { members: seen, tables: tables.filter(({ home, file, members }) => home || file || members.length > 0), threads };
}
export type Reading = NonNullable<ReturnType<typeof readNamespaces>>;
