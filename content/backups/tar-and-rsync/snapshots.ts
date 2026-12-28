/** What the picture of two snapshots is drawn from: every day below /tmp/snap, with the inode that its name leads to. */

/** One line for each name: path, inode, links, bytes, blocks of 512, written to, made. */
export const snapshotQuery = `
cd /tmp/snap 2> /dev/null || { printf 'missing'; exit 0; }
find . -mindepth 2 -maxdepth 6 -type f -name '20*.csv' -printf '%P\\0' | sort -z | head -z -n 200 |
  xargs -0r stat --printf '%n\\t%i\\t%h\\t%s\\t%b\\t%Y\\t%W\\n'
exit 0`;

export type File = { inode: string; links: number; bytes: number; blocks: number; written: boolean; names: string[] };
/** One name in one or more directories: which file it leads to in each, or none. */
export type Day = { name: string; files: (File | undefined)[]; growing: boolean };
export type Snapshots = { dirs: string[]; days: Day[] };

export function readSnapshots(text: string): Snapshots {
  const files = new Map<string, File>();
  const at = new Map<string, Map<string, File>>();
  const dirs = new Set<string>();
  for (const line of text.split("\n")) {
    const [path, inode, links, bytes, blocks, changed, made] = line.split("\t");
    if (!made) continue;
    const [dir, ...rest] = path.split("/");
    const name = rest[rest.length - 1].replace(/\.csv$/, "");
    // rsync gives a copy the time of its original. If it is later than the copy itself, somebody has written to the copy.
    // `sed -i` needs a moment to fill its new file, hence the two seconds.
    const file = files.get(inode) ?? { inode, links: Number(links), bytes: Number(bytes), blocks: Number(blocks), written: Number(changed) > Number(made) + 2, names: [] };
    file.names.push(path);
    files.set(inode, file);
    dirs.add(dir);
    if (!at.has(name)) at.set(name, new Map());
    at.get(name)!.set(dir, file);
  }
  // Three fit beside each other.
  const shown = [...dirs].sort().slice(-3);
  const names = [...at.keys()].filter((name) => shown.some((dir) => at.get(name)!.has(dir))).sort();
  return {
    dirs: shown,
    days: names.map((name, i) => ({ name, files: shown.map((dir) => at.get(name)!.get(dir)), growing: i === names.length - 1 })),
  };
}

/** Is it one file in all the directories that are shown? */
export const shared = ({ files }: Day) => files.length > 1 && files.every((file) => file === files[0]);
/** A day that was written to in place, and one that got a new file in one directory. Today's always has a new one. */
export const inPlace = ({ files, growing }: Day) => !growing && files.some((file) => file?.written);
export const replaced = ({ files, growing }: Day) => !growing && new Set(files.filter(Boolean)).size > 1;

/** What `du -sh` says of a directory, and what goes when it is deleted: the files that have no name elsewhere. */
export function room(days: Day[], column: number) {
  let all = 0;
  let alone = 0;
  for (const { files } of days) {
    const file = files[column];
    if (!file) continue;
    all += file.blocks * 512;
    if (file.links === 1) alone += file.blocks * 512;
  }
  return { all, alone };
}

export const size = (bytes: number) => (bytes >= 10 * 1048576 ? `${Math.round(bytes / 1048576)} MB` : bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} kB`);

// Recorded on gull on 5 January: two runs of rsync, eleven seconds apart. Bytes of each day from 7 December on.
const BYTES = [
  458038, 462396, 458071, 452696, 450372, 389300, 453439, 451677, 447835, 454691, 458071, 458086, 457796, 457033, 456473, 450236, 455076, 456327, 457986,
  448978, 449103, 447681, 445711, 447153, 438981, 528821, 443092, 451899, 451914, 259824,
];
const line = (dir: string, i: number, inode: number, links: number, bytes: number) =>
  [`${dir}/readings/${new Date(Date.UTC(2026, 11, 7 + i)).toISOString().slice(0, 10)}.csv`, inode, links, bytes, Math.ceil(bytes / 4096) * 8, 0, 1].join("\t");
export const recorded = ["mon", "tue"]
  .flatMap((dir) => BYTES.map((bytes, i) => (i < BYTES.length - 1 ? line(dir, i, 32 + i, 2, bytes) : dir === "mon" ? line(dir, i, 61, 1, bytes) : line(dir, i, 64, 1, 259877))))
  .join("\n");
