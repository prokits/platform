/* Where the parts of an ext4 filesystem and the blocks of its files lie, from what dumpe2fs and debugfs say about an image.
 * Tried on gull. While the image is mounted, this is what has reached it so far. */

/** The learner's image. In /var/tmp, not at home: the page keeps the home directory, and reads it whole for that. */
export const layoutQuery = `
f=/var/tmp/own.img
[ -f $f ] || { echo none; exit 0; }
parts=$(dumpe2fs $f 2>/dev/null) || { echo bare; exit 0; }
grep -E '^(Free inodes|Inodes per group|Inode size|Block size)|^Group [0-9]|superblock at|GDT blocks at|bitmap at|Inode table at|^  Free blocks' <<< "$parts"
names=$(debugfs -R 'ls -p /' $f 2>/dev/null | grep '^/[1-9]' | head -n 14)
echo "$names"
{ echo 8; cut -d / -f 2 <<< "$names"; } | sort -nu | sed 's/.*/stat <&>/' | debugfs -f /dev/stdin $f 2>/dev/null |
  grep -E '^(Inode:|User:|Links:|Fast link|[(])'
`;

/** The image of the lesson's transcripts, made on gull. */
const recorded = `
Free inodes:              8178
Block size:               1024
Inodes per group:         2048
Inode size:               256
Group 0: (Blocks 1-8192) csum 0x7400 [ITABLE_ZEROED]
  Primary superblock at 1, Group descriptors at 2-2
  Reserved GDT blocks at 3-257
  Block bitmap at 258 (+257), csum 0x6693b229
  Inode bitmap at 262 (+261), csum 0x659b73cf
  Inode table at 266-777 (+265)
  Free blocks: 2360-8192
Group 1: (Blocks 8193-16384) csum 0x24ab [INODE_UNINIT, ITABLE_ZEROED]
  Backup superblock at 8193, Group descriptors at 8194-8194
  Reserved GDT blocks at 8195-8449
  Block bitmap at 259 (bg #0 + 258), csum 0x36b03c0a
  Inode bitmap at 263 (bg #0 + 262), csum 0x00000000
  Inode table at 778-1289 (bg #0 + 777)
  Free blocks: 8898-16384
Group 2: (Blocks 16385-24576) csum 0x08e5 [INODE_UNINIT, ITABLE_ZEROED]
  Block bitmap at 260 (bg #0 + 259), csum 0xdda061fd
  Inode bitmap at 264 (bg #0 + 263), csum 0x00000000
  Inode table at 1290-1801 (bg #0 + 1289)
  Free blocks: 20481-24576
Group 3: (Blocks 24577-32767) csum 0x35d0 [INODE_UNINIT, ITABLE_ZEROED]
  Backup superblock at 24577, Group descriptors at 24578-24578
  Reserved GDT blocks at 24579-24833
  Block bitmap at 261 (bg #0 + 260), csum 0xa1627233
  Inode bitmap at 265 (bg #0 + 264), csum 0x00000000
  Inode table at 1802-2313 (bg #0 + 1801)
  Free blocks: 24834-32767
/2/040755/1000/0/.//
/2/040755/1000/0/..//
/11/040700/0/0/lost+found//
/13/100644/1000/1000/day.csv/457986/
/14/120777/1000/1000/latest/7/
Inode: 2   Type: directory    Mode:  0755   Flags: 0x80000
User:  1000   Group:     0   Project:     0   Size: 1024
Links: 3   Blockcount: 2
(0):2314
Inode: 8   Type: regular    Mode:  0600   Flags: 0x80000
User:     0   Group:     0   Project:     0   Size: 4194304
Links: 1   Blockcount: 8192
(0-4095):16385-20480
Inode: 11   Type: directory    Mode:  0700   Flags: 0x80000
User:     0   Group:     0   Project:     0   Size: 12288
Links: 2   Blockcount: 24
(0-11):2315-2326
Inode: 13   Type: regular    Mode:  0644   Flags: 0x80000
User:  1000   Group:  1000   Project:     0   Size: 457986
Links: 1   Blockcount: 896
(0-447):8450-8897
Inode: 14   Type: symlink    Mode:  0777   Flags: 0x0
User:  1000   Group:  1000   Project:     0   Size: 7
Links: 1   Blockcount: 0
Fast link dest: "day.csv"
`;

export type Kind = "superblock" | "descriptors" | "bitmaps" | "inodes" | "journal" | "file" | "other" | "free";
/** First and last block. */
export type Range = [number, number];
export type Segment = { range: Range; kind: Kind; inode?: number };
export type Group = { number: number; range: Range; segments: Segment[] };
export type File = {
  inode: number;
  names: string[];
  type: string;
  size: number;
  owner: number;
  links: number;
  extents: Range[];
  /** The path of a symbolic link that stands in the inode itself. */
  path?: string;
  /** The block of the inode table with this inode. */
  at: number;
};
export type Layout = { groups: Group[]; files: File[]; inodes: number; free: number; inodeSize: number; blockSize: number };

const JOURNAL = 8;
export const TOP = 2;

const length = ([from, to]: Range) => to - from + 1;
export const blocks = (ranges: Range[]) => ranges.reduce((sum, range) => sum + length(range), 0);
const ranges = (text: string): Range[] => Array.from(text.matchAll(/(\d+)(?:-(\d+))?/g), (m) => [Number(m[1]), Number(m[2] ?? m[1])]);

/** Neighbours of the same kind become one piece, and what nobody has named is "other". */
function segments(group: Range, known: Segment[]): Segment[] {
  const out: Segment[] = [];
  const add = (next: Segment) => {
    const last = out[out.length - 1];
    if (last && last.kind === next.kind && last.inode === next.inode) last.range = [last.range[0], next.range[1]];
    else out.push(next);
  };
  let at = group[0];
  for (const { range: [from, to], ...rest } of known.sort((a, b) => a.range[0] - b.range[0])) {
    if (to < at || from > group[1]) continue;
    if (from > at) add({ range: [at, from - 1], kind: "other" });
    add({ range: [Math.max(at, from), Math.min(to, group[1])], ...rest });
    at = to + 1;
  }
  if (at <= group[1]) add({ range: [at, group[1]], kind: "other" });
  return out;
}

/** "none": there is no image. "bare": it has no filesystem. Without a text, the recorded one. */
export function readLayout(text: string = recorded): Layout | "none" | "bare" {
  if (/^(none|bare)$/.test(text.trim())) return text.trim() as "none" | "bare";
  const value = (name: string) => Number(new RegExp(`^${name}:\\s+(\\d+)`, "m").exec(text)?.[1] ?? 0);
  const perGroup = value("Inodes per group");
  const inodeSize = value("Inode size");
  const blockSize = value("Block size");
  const groups: { number: number; range: Range; table: number }[] = [];
  const known: Segment[] = [];
  const names = new Map<number, string[]>();
  const files: File[] = [];

  for (const line of text.split("\n")) {
    let m: RegExpExecArray | null;
    if ((m = /^Group (\d+): \(Blocks (\d+)-(\d+)\)/.exec(line))) groups.push({ number: Number(m[1]), range: [Number(m[2]), Number(m[3])], table: 0 });
    else if ((m = /superblock at (\d+), Group descriptors at ([\d-]+)/.exec(line))) {
      known.push({ range: ranges(m[1])[0], kind: "superblock" }, { range: ranges(m[2])[0], kind: "descriptors" });
    } else if ((m = /Reserved GDT blocks at ([\d-]+)/.exec(line))) known.push({ range: ranges(m[1])[0], kind: "descriptors" });
    else if ((m = /bitmap at (\d+)/.exec(line))) known.push({ range: ranges(m[1])[0], kind: "bitmaps" });
    else if ((m = /Inode table at ([\d-]+)/.exec(line))) {
      known.push({ range: ranges(m[1])[0], kind: "inodes" });
      groups[groups.length - 1].table = ranges(m[1])[0][0];
    } else if ((m = /^ {2}Free blocks: (.+)/.exec(line))) known.push(...ranges(m[1]).map((range): Segment => ({ range, kind: "free" })));
    else if ((m = /^\/(\d+)\/\d+\/\d+\/\d+\/([^/]+)\//.exec(line))) {
      const inode = Number(m[1]);
      if (m[2] === ".") names.set(inode, ["/"]);
      else if (m[2] !== "..") names.set(inode, [...(names.get(inode) ?? []), m[2]]);
    } else if ((m = /^Inode: (\d+)\s+Type: ([\w ]+?)\s+Mode:/.exec(line))) {
      const inode = Number(m[1]);
      const table = groups[Math.floor((inode - 1) / perGroup)]?.table ?? 0;
      const at = table + Math.floor((((inode - 1) % perGroup) * inodeSize) / blockSize);
      files.push({ inode, names: names.get(inode) ?? [], type: m[2], size: 0, owner: 0, links: 0, extents: [], at });
    } else if (files.length) {
      const file = files[files.length - 1];
      if ((m = /^User:\s+(\d+).*Size: (\d+)/.exec(line))) [file.owner, file.size] = [Number(m[1]), Number(m[2])];
      else if ((m = /^Links: (\d+)/.exec(line))) file.links = Number(m[1]);
      else if ((m = /^Fast link dest: "(.*)"/.exec(line))) file.path = m[1];
      // "(0-447):8450-8897, (448-500):9000-9052". Blocks of the tree itself, in very scattered files, are marked (ETB0).
      else if (line.startsWith("(")) file.extents = Array.from(line.matchAll(/\([\d-]+(?:\[u\])?\):([\d-]+)/g), (piece) => ranges(piece[1])[0]);
    }
  }
  for (const { inode, extents } of files) known.push(...extents.map((range): Segment => (inode === JOURNAL ? { range, kind: "journal" } : { range, kind: "file", inode })));

  if (!groups.length) return "bare";
  return {
    groups: groups.map(({ number, range }) => ({ number, range, segments: segments(range, [...known]) })),
    files: files.filter((file) => file.names.length > 0),
    inodes: perGroup * groups.length,
    free: value("Free inodes"),
    inodeSize,
    blockSize,
  };
}
