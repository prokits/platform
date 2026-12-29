// The address space of one process of gull, from /proc/PID/smaps, and the processes that one may choose from: the
// learner's own at the terminal, and three services. The input is a name or a number; an unknown one gives the shell.
export const memoryQuery = String.raw`
wanted=$(cat) exec perl <<'PERL'
use strict;
sub contents {
  open my $fh, '<', $_[0] or return '';
  local $/;
  return scalar <$fh> // '';
}
my $wanted = $ENV{wanted};
my (@offered, $shell, $named, $numbered);
for my $dir (sort { substr($a, 6) <=> substr($b, 6) } glob '/proc/[0-9]*') {
  my ($pid, $name, $rest) = contents("$dir/stat") =~ /^(\d+) \((.*)\) (.*)/s or next;
  my ($state, $tty, $flags) = (split ' ', $rest)[0, 4, 6];
  next if $flags & 0x200000 or $state eq 'Z' or $pid == $$ or $name eq 'course-agent';
  my $mine = $tty == 1088 && (stat $dir)[4] == 1000;
  $shell //= $pid if $mine && $name eq 'bash';
  $named = $pid if $name eq $wanted && ($mine || !defined $named);
  $numbered = $pid if $pid eq $wanted;
  push @offered, [$pid, $name, $mine] if $mine || $pid == 1 || $name eq 'station-api' || $name eq 'station-collect';
}
my $pid = $numbered // $named // $shell // 1;
$_->[1] =~ tr/\t\n/ /, print "C\t$_->[0]\t$_->[1]\t", $_->[2] ? 1 : 0, "\n" for @offered;
my ($name) = contents("/proc/$pid/stat") =~ /\((.*)\)/s;
$name =~ tr/\t\n/ /;
print "P\t$pid\t$name\t", readlink("/proc/$pid/exe") // '', "\n";
my @area;
sub finish { print join("\t", 'M', @area), "\n" if @area; @area = () }
for (split /\n/, contents("/proc/$pid/smaps")) {
  if (/^([0-9a-f]+)-([0-9a-f]+) (\S+) \S+ \S+ \S+\s*(.*)$/) { finish(); @area = ($1, $2, $3, $4, 0, 0, 0, 0) }
  elsif (/^Rss:\s+(\d+)/) { $area[4] = $1 }
  elsif (/^Pss:\s+(\d+)/) { $area[5] = $1 }
  elsif (/^Shared_\w+:\s+(\d+)/) { $area[6] += $1 }
  elsif (/^Swap:\s+(\d+)/) { $area[7] = $1 }
}
finish();
PERL
`;

export type Kind = "stack" | "kernel" | "library" | "file" | "fresh" | "heap" | "program";
export type Mapping = { from: number; to: number; rights: string; path: string; size: number; rss: number; pss: number; shared: number; swap: number; kind: Kind };
export type Area = { kind: Kind; mappings: Mapping[]; size: number; rss: number; shared: number; swap: number };
export type Offer = { pid: number; name: string; mine: boolean };

const sum = (all: Mapping[], of: "size" | "rss" | "pss" | "shared" | "swap") => all.reduce((total, one) => total + one[of], 0);

/** All sizes are in kB. */
export function readMemory(text: string) {
  const offers: Offer[] = [];
  const mappings: Mapping[] = [];
  let process = { pid: 0, name: "", exe: "" };
  for (const line of text.split("\n")) {
    const [tag, ...f] = line.split("\t");
    if (tag === "C") offers.push({ pid: Number(f[0]), name: f[1], mine: f[2] === "1" });
    if (tag === "P") process = { pid: Number(f[0]), name: f[1], exe: f[2].replace(/ \(deleted\)$/, "") };
    if (tag !== "M") continue;
    const [from, to] = [parseInt(f[0], 16), parseInt(f[1], 16)];
    const path = f[3].replace(/ \(deleted\)$/, "");
    const before = mappings.at(-1);
    // What a file's variables need beyond the file comes right behind it, without a name.
    const behind = path === "" && before?.to === from && /^rw/.test(f[2]) && (before.kind === "program" || before.kind === "library") ? before : null;
    const kind: Kind = behind ? behind.kind
      : path === "[stack]" ? "stack" : path === "[heap]" ? "heap" : /^\[v/.test(path) ? "kernel"
        : path === process.exe ? "program" : /\.so(\.|$)/.test(path) ? "library" : path && !path.startsWith("[anon") && !path.startsWith("/dev/zero") ? "file" : "fresh";
    mappings.push({ from, to, rights: f[2], path: behind ? behind.path : path, size: (to - from) / 1024, rss: Number(f[4]), pss: Number(f[5]), shared: Number(f[6]), swap: Number(f[7]), kind });
  }
  if (mappings.length === 0) return null;
  const areas: Area[] = [];
  for (const mapping of mappings) {
    const area = areas.find(({ kind }) => kind === mapping.kind);
    if (area) area.mappings.push(mapping);
    else areas.push({ kind: mapping.kind, mappings: [mapping], size: 0, rss: 0, shared: 0, swap: 0 });
  }
  for (const area of areas) Object.assign(area, { size: sum(area.mappings, "size"), rss: sum(area.mappings, "rss"), shared: sum(area.mappings, "shared"), swap: sum(area.mappings, "swap") });
  // From the top of the address space down, by where each area ends.
  areas.sort((a, b) => b.mappings.at(-1)!.to - a.mappings.at(-1)!.to);
  return { offers, process, areas, size: sum(mappings, "size"), rss: sum(mappings, "rss"), pss: sum(mappings, "pss"), shared: sum(mappings, "shared") };
}
export type Reading = NonNullable<ReturnType<typeof readMemory>>;
