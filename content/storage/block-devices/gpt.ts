/* What stands in the first sectors of a disk with a GUID partition table (GPT), field by field. Tried on gull with sfdisk,
 * xxd and gdisk. */

/** The learner's image. In /var/tmp, not at home: the page keeps the home directory, and reads it whole for that. */
const IMAGE = "/var/tmp/disk.img";

// The sector in which the list of partitions begins, sectors 0 and 1, and the first sector of the list. sfdisk puts the list into
// sector 2. After a repair with gdisk it is in 2016, so the header is asked.
export const tableQuery = `
f=${IMAGE}
[ -f $f ] || { echo none; exit 0; }
list=$(od -A n -t u8 -j 584 -N 8 $f | tr -d ' ')
((list >= 2 && list < 2048)) || list=2
echo $list
head -c 1024 $f | base64 -w 0
echo
dd if=$f skip=$list count=1 status=none | base64 -w 0
`;

type Image = { list: number; start: Uint8Array; entries: Uint8Array };

/** Bytes given in hexadecimal at their places, and zeros everywhere else. */
function sparse(size: number, pieces: Record<number, string>): Uint8Array {
  const bytes = new Uint8Array(size);
  for (const [at, text] of Object.entries(pieces)) bytes.set(text.replace(/ /g, "").match(/../g)!.map((b) => parseInt(b, 16)), Number(at));
  return bytes;
}

/** The image of the lesson's transcripts, made with sfdisk on gull. */
const recorded: Image = {
  list: 2,
  start: sparse(1024, {
    446: "00000200 eeffffff 01000000 ffff0100",
    510: "55aa",
    512: "45464920 50415254 00000100 5c000000 7782cc79 00000000 01000000 00000000 ffff0100 00000000 00080000 00000000",
    560: "deff0100 00000000 c38dc9f0 addc2c4d af32d2ce 694baf15 02000000 00000000 80000000 80000000 3e1199f6",
  }),
  entries: sparse(512, {
    0: "af3dc60f 83847247 8e793d69 d8477de4 aa0da096 0a1f644c a6766bec 5175ce2d 00080000 00000000 ffc70000 00000000",
    56: "6f006e00 6500",
    128: "af3dc60f 83847247 8e793d69 d8477de4 71efdaa8 073a4a41 b63b1d75 d07dd06e 00c80000 00000000 fff70100 00000000",
    184: "74007700 6f00",
  }),
};

export type Tone = "accent" | "orange" | "violet" | "green" | "cyan" | "pink";
export type Field = {
  id: string;
  name: string;
  tone: Tone;
  /** Where it begins in the sector, and how many bytes it has. */
  at: number;
  length: number;
  kind: "number" | "guid" | "letters" | "wide letters" | "bytes";
  /** What it says and what it is for. Code between backticks. */
  note: string;
};
export type Row = { at: number; bytes: Uint8Array } | { at: number; zerosTo: number };
export type Sector = { number: number; name: string; rows: Row[]; bytes: Uint8Array; groups: { name?: string; fields: Field[] }[]; command: string };
export type Partition = { name: string; first: bigint; last: bigint };
export type Table = { sectors: Sector[]; partitions: Partition[]; copy?: bigint; kind: "gpt" | "old" | "none" };

const unpack = (text = "") => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const hex = (n: number) => n.toString(16).padStart(2, "0");

/** The smallest byte stands first. */
export function number(bytes: Uint8Array): bigint {
  return bytes.reduceRight((sum, byte) => sum * 256n + BigInt(byte), 0n);
}

export const hexBytes = (bytes: Uint8Array, between = " ") => Array.from(bytes, hex).join(between);

/** The first three groups stand back to front, the last two as they are written. */
function guid(bytes: Uint8Array): string {
  const group = (from: number, to: number, turn: boolean) => {
    const part = bytes.slice(from, to);
    return hexBytes(turn ? part.reverse() : part, "");
  };
  return [group(0, 4, true), group(4, 6, true), group(6, 8, true), group(8, 10, false), group(10, 16, false)].join("-").toUpperCase();
}

const letters = (bytes: Uint8Array) => new TextDecoder("ascii").decode(bytes);
const wide = (bytes: Uint8Array) => new TextDecoder("utf-16le").decode(bytes).replace(/\0.*$/s, "");

export function value(sector: Sector, field: Field): string {
  const bytes = sector.bytes.subarray(field.at, field.at + field.length);
  if (field.kind === "number") return String(number(bytes));
  if (field.kind === "guid") return guid(bytes);
  if (field.kind === "letters") return letters(bytes);
  if (field.kind === "wide letters") return wide(bytes) || "No name";
  return hexBytes(bytes);
}

const LINUX = "0FC63DAF-8483-4772-8E79-3D69D8477DE4";

function entry(list: Uint8Array, n: number): { fields: Field[]; partition: Partition } | undefined {
  const from = (n - 1) * 128;
  const at = (offset: number, length: number) => list.subarray(from + offset, from + offset + length);
  if (at(0, 16).every((byte) => byte === 0)) return undefined;
  const first = number(at(32, 8));
  const last = number(at(40, 8));
  const size = last - first + 1n;
  const type = guid(at(0, 16));
  const add = (id: string, name: string, tone: Tone, offset: number, length: number, kind: Field["kind"], note: string): Field =>
    ({ id: `${n} ${id}`, name, tone, at: from + offset, length, kind, note });
  return {
    partition: { name: wide(at(56, 72)) || `${n}`, first, last },
    fields: [
      add("first", "First sector", "accent", 32, 8, "number", "`sfdisk -l` shows this number in the column `Start`."),
      add("last", "Last sector", "orange", 40, 8, "number", `\`sfdisk -l\` shows this number in the column \`End\`. You can calculate the size with it: ${last} - ${first} + 1 = ${size} sectors, and ${size} x 512 bytes are ${Number(((Number(size) * 512) / 1024 ** 2).toFixed(1))} MiB.`),
      add("type", "Type", "violet", 0, 16, "guid", `${type === LINUX ? "This number stands for `Linux filesystem`." : "`sfdisk -l` shows a name for this number."} It says what the partition is meant for, and not what is really in it.`),
      add("own", "Own GUID", "pink", 16, 16, "guid", "A random number that only this partition has. `sfdisk --dump` shows it as `uuid`."),
      add("name", "Name", "green", 56, 72, "wide letters", "The name that you have given to the partition. Each letter takes two bytes, and there is space for 36 letters."),
    ],
  };
}

/** Rows of 16 bytes, as xxd has them. Zeros in which no field begins are left out. */
function rows(bytes: Uint8Array, from: number, to: number, base: number, fields: Field[]): Row[] {
  const out: Row[] = [];
  for (let at = from; at < to; at += 16) {
    const row = bytes.subarray(at, at + 16);
    const empty = row.every((byte) => byte === 0) && !fields.some((f) => f.at >= at && f.at < at + 16);
    const before = out[out.length - 1];
    if (!empty) out.push({ at: base + at, bytes: row });
    else if (before && "zerosTo" in before) before.zerosTo += 16;
    else out.push({ at: base + at, zerosTo: base + at + 15 });
  }
  return out;
}

function readImage(text: string): Image | undefined {
  const [list, start, entries] = text.split("\n");
  return /^\d+$/.test(list) ? { list: Number(list), start: unpack(start), entries: unpack(entries) } : undefined;
}

/** undefined: there is no image. Without a text, the recorded one. */
export function readTable(text?: string): Table | undefined {
  const image = text === undefined ? recorded : readImage(text);
  if (!image) return undefined;
  const { list, start: front, entries } = image;
  const old = front.subarray(0, 512);
  const header = front.subarray(512, 1024);
  const hasOld = old[510] === 0x55 && old[511] === 0xaa;
  const hasNew = letters(header.subarray(0, 8)) === "EFI PART";

  const oldFields: Field[] = hasOld ? [
    { id: "ee", name: "Type", tone: "violet", at: 450, length: 1, kind: "bytes", note: old[450] === 0xee ? "`ee` means that this disk has a table of the new kind. A program that knows only the old kind thinks that the whole disk is in use, so it does not change anything." : "What the first partition is meant for. `83` stands for Linux." },
    { id: "from", name: "First sector", tone: "accent", at: 454, length: 4, kind: "number", note: "In the old table, this number has 4 bytes. In the new one it has 8." },
    { id: "count", name: "Number of sectors", tone: "orange", at: 458, length: 4, kind: "number", note: "How many sectors belong to this entry. This number has 4 bytes too." },
    { id: "end", name: "End mark", tone: "green", at: 510, length: 2, kind: "bytes", note: "Every table of the old kind ends with these two bytes." },
  ] : [];
  const headerFields: Field[] = hasNew ? [
    { id: "efi", name: "Signature", tone: "green", at: 0, length: 8, kind: "letters", note: "Every header of a GPT begins with these eight characters." },
    { id: "list", name: "Start of the list", tone: "accent", at: 72, length: 8, kind: "number", note: "The list of partitions begins in this sector." },
    { id: "entries", name: "Entries", tone: "cyan", at: 80, length: 4, kind: "number", note: "The list has space for this many partitions." },
    { id: "each", name: "Size of an entry", tone: "violet", at: 84, length: 4, kind: "number", note: `Each entry has this many bytes. So ${number(header.subarray(80, 84))} entries need 32 sectors.` },
    { id: "copy", name: "Second header", tone: "orange", at: 32, length: 8, kind: "number", note: "There is a second header in this sector, which is the last one of the disk." },
    { id: "disk", name: "GUID of the disk", tone: "pink", at: 56, length: 16, kind: "guid", note: "A random number for this disk. `sfdisk -l` shows it as `Disk identifier`." },
    { id: "sum", name: "Checksum", tone: "cyan", at: 88, length: 4, kind: "bytes", note: "This value was calculated from the list. If somebody changes the list but not the checksum, programs notice that something is wrong." },
  ] : [];
  const both = hasNew ? [entry(entries, 1), entry(entries, 2)].filter((e) => e !== undefined) : [];
  const partitions = hasNew ? [1, 2, 3, 4].flatMap((n) => entry(entries, n)?.partition ?? []) : [];
  const base = list * 512;
  const all = both.flatMap((e) => e.fields);

  return {
    kind: hasNew ? "gpt" : hasOld ? "old" : "none",
    partitions,
    copy: hasNew ? number(header.subarray(32, 40)) : undefined,
    sectors: [
      { number: 0, name: "Old table", bytes: old, rows: rows(old, 432, 512, 0, oldFields), groups: [{ fields: oldFields }], command: "xxd -s 432 -l 80 disk.img" },
      { number: 1, name: "Header", bytes: header, rows: rows(header, 0, 96, 512, headerFields), groups: [{ fields: headerFields }], command: "xxd -s 512 -l 96 disk.img" },
      { number: list, name: "List", bytes: entries, rows: rows(entries, 0, Math.max(1, both.length) * 128, base, all), groups: both.map((e) => ({ name: e.partition.name, fields: e.fields })), command: `xxd -s ${base} -l ${Math.max(1, both.length) * 128} disk.img` },
    ],
  };
}
