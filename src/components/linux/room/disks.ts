// lsblk knows devices, filesystems and mounts, LVM alone knows which extents belong to whom, and /proc/mdstat how an array
// is doing. LVM is asked only if there is something of it. NUL separates the four answers.
export const diskQuery = String.raw`
export LC_ALL=C.UTF-8 LVM_SUPPRESS_FD_WARNINGS=1
list=$(lsblk --json -b -o NAME,PATH,TYPE,SIZE,START,FSTYPE,LABEL,UUID,MOUNTPOINTS,PARTLABEL,PTTYPE,FSUSED,FSAVAIL) || exit 1
printf '%s\0' "$list"
if [[ $list == *LVM2_member* ]]; then
  pvs --reportformat json --units b --nosuffix --segments -o pv_name,vg_name,pv_size,vg_extent_size,pvseg_start,pvseg_size,lv_name 2>/dev/null
  printf '\0'
  lvs --reportformat json --units b --nosuffix -o vg_name,lv_name,lv_size,lv_attr,origin,data_percent,lv_dm_path 2>/dev/null
else
  printf '\0'
fi
printf '\0'
cat /proc/mdstat 2>/dev/null
true
`;

type Block = {
  name: string; path: string; type: string; size: number; start: number | null; fstype: string | null; label: string | null;
  uuid: string | null; mountpoints: (string | null)[]; partlabel: string | null; pttype: string | null;
  fsused: number | null; fsavail: number | null; children?: Block[];
};

export type Kind = "disk" | "partition" | "free" | "volume" | "snapshot" | "spare" | "array" | "filesystem";
/** What a partition or a disk is used for. It decides the colour. */
export type Use = "filesystem" | "lvm" | "raid" | "nothing";

export type Node = {
  id: string; kind: Kind; name: string; size: number; use?: Use;
  /** The second line: what it is, in a few words. */
  note: string;
  /** Something is wrong or under way. */
  alert?: boolean;
  mounted?: boolean; used?: number; group?: string; device: string;
  facts: [string, string][];
  command: string;
};
/** Part of one node on which part of another stands. Offsets and lengths are shares of each node. */
export type Link = { from: string; to: string; at: number; length: number; into: number; share: number; broken?: boolean };
export type Disks = { nodes: Map<string, Node>; links: Link[] };

const MIB = 1024 ** 2;

export function size(bytes: number) {
  let power = 1;
  while (power < 4 && Math.round(bytes / 1024 ** power) >= 1024) power++;
  const n = bytes / 1024 ** power;
  return `${Number(n.toFixed(n < 10 ? 1 : 0))} ${["B", "KiB", "MiB", "GiB", "TiB"][power]}`;
}

function report(text: string, key: string): Record<string, string>[] {
  try {
    return JSON.parse(text).report[0][key] ?? [];
  } catch {
    return [];
  }
}

function readArrays(text: string) {
  const arrays = new Map<string, { want: number; have: number; failed: string[]; job?: string }>();
  for (const block of text.split(/\n(?=md)/)) {
    const [, name, members] = /^(md\S*) : \S+(?: \([^)]*\))? \S+ (.*)$/m.exec(block) ?? [];
    if (!name) continue;
    const [, want, have] = /\[(\d+)\/(\d+)\]/.exec(block) ?? [];
    const [, job, done] = /(resync|recovery|check)\s*=\s*([\d.]+)%/.exec(block) ?? [];
    arrays.set(name, {
      want: Number(want ?? 0), have: Number(have ?? 0),
      failed: members.split(" ").filter((m) => m.includes("(F)")).map((m) => m.replace(/\[.*/, "")),
      job: job && `${{ resync: "copying", recovery: "rebuilding", check: "checking" }[job]} ${Math.round(Number(done))} %`,
    });
  }
  return arrays;
}

export function readDisks(text: string): Disks {
  const [blocks, segments, volumes, mdstat] = text.split("\0");
  const nodes = new Map<string, Node>();
  const links: Link[] = [];
  const devices = new Map<string, { block: Block; parents: string[] }>();
  (function walk(list: Block[], parent?: string) {
    for (const block of list) {
      const known = devices.get(block.path) ?? { block, parents: [] };
      if (parent && !known.parents.includes(parent)) known.parents.push(parent);
      devices.set(block.path, known);
      walk(block.children ?? [], block.path);
    }
  })(JSON.parse(blocks).blockdevices);
  const pvs = report(segments ?? "", "pvseg");
  const lvs = report(volumes ?? "", "lv");
  const arrays = readArrays(mdstat ?? "");

  const purpose = (b: Block): Use =>
    b.fstype === "LVM2_member" ? "lvm" : b.fstype === "linux_raid_member" ? "raid" : b.fstype ? "filesystem" : "nothing";

  function filesystem(b: Block, on: string) {
    if (purpose(b) !== "filesystem") return;
    const mounts = b.mountpoints.filter((m): m is string => Boolean(m));
    const id = `fs:${b.path}`;
    // As df counts: the share of what users may fill, rounded up.
    const room = Number(b.fsused) + Number(b.fsavail);
    const used = b.fsused !== null && room ? Math.ceil((100 * Number(b.fsused)) / room) : undefined;
    nodes.set(id, {
      id, kind: "filesystem", name: mounts[0] ?? "Not mounted", size: b.size, mounted: mounts.length > 0, used, device: b.path,
      note: used === undefined ? b.fstype! : `${b.fstype}, ${used} % full`,
      facts: [
        ["Filesystem", b.fstype!],
        ...(mounts.length > 1 ? [["Also mounted at", mounts.slice(1).join(", ")] as [string, string]] : []),
        ...(b.label ? [["Label", b.label] as [string, string]] : []),
        ["UUID", b.uuid ?? "None"],
      ],
      command: mounts[0]?.startsWith("/") ? `findmnt ${mounts[0]}` : `lsblk -f ${b.path}`,
    });
    links.push({ from: on, to: id, at: 0, length: 1, into: 0, share: 1 });
  }

  for (const { block: b, parents } of devices.values()) {
    if (b.type === "rom" || b.type === "lvm") continue;
    if (b.type === "disk" || (b.type === "loop" && !parents.length)) {
      const whole = purpose(b);
      nodes.set(b.path, {
        id: b.path, kind: "disk", name: b.name, size: b.size, device: b.path, use: whole,
        note: b.type === "loop" ? "image file" : "",
        facts: [["Device", b.path], ["Partition table", b.pttype ? { gpt: "GPT", dos: "MBR" }[b.pttype] ?? b.pttype : "None"]],
        command: `sudo fdisk -l ${b.path}`,
      });
      filesystem(b, b.path);
      const parts = (b.children ?? []).filter((c) => c.type === "part").sort((x, y) => (x.start ?? Infinity) - (y.start ?? Infinity));
      if (whole !== "nothing" && !parts.length) continue;
      const gaps: [number, number][] = [];
      let end = b.pttype ? MIB : 0;
      for (const p of parts) {
        // A partition made this very moment may not have its start yet: it is likely to be the last.
        p.start ??= end / 512;
        const start = p.start * 512;
        gaps.push([end, start - end]);
        end = Math.max(end, start + p.size);
      }
      gaps.push([end, b.size - end]);
      for (const [start, length] of gaps) {
        if (length < 2 * MIB) continue;
        const id = `free:${b.path}:${start}`;
        nodes.set(id, {
          id, kind: "free", name: "Free", size: length, note: "", use: "nothing", device: b.path,
          facts: [["Begins at", size(start)]], command: `sudo sgdisk -p ${b.path}`,
        });
        links.push({ from: b.path, to: id, at: start / b.size, length: length / b.size, into: 0, share: 1 });
      }
      continue;
    }
    if (b.type === "part") {
      const state = purpose(b);
      const spare = state === "lvm" && !pvs.some((s) => s.pv_name === b.path && s.vg_name);
      nodes.set(b.path, {
        id: b.path, kind: "partition", name: b.name, size: b.size, use: state, device: b.path,
        note: { filesystem: "", lvm: spare ? "LVM, no group" : "LVM", raid: b.children?.length ? "RAID" : "RAID, not in use", nothing: "Empty" }[state],
        facts: [
          ["Device", b.path],
          ...(b.partlabel ? [["Name", b.partlabel] as [string, string]] : []),
          ["First sector", String(b.start)],
        ],
        command: `lsblk -f ${b.path}`,
      });
      const disk = devices.get(parents[0])?.block;
      if (disk) links.push({ from: disk.path, to: b.path, at: Number(b.start) * 512 / disk.size, length: b.size / disk.size, into: 0, share: 1 });
      filesystem(b, b.path);
      continue;
    }
    if (b.type.startsWith("raid") || b.type === "linear") {
      const state = arrays.get(b.name);
      const short = state && state.have < state.want;
      nodes.set(b.path, {
        id: b.path, kind: "array", name: b.name, size: b.size, device: b.path, use: purpose(b), alert: short || Boolean(state?.job),
        note: b.type.replace("raid", "RAID ") + (state?.job ? `, ${state.job}` : short ? `, ${state.have} of ${state.want}` : ""),
        facts: [
          ["Level", b.type.replace("raid", "RAID ")],
          ...(state ? [["Members", `${state.have} of ${state.want} in use${state.failed.length ? `, ${state.failed.join(" and ")} failed` : ""}`] as [string, string]] : []),
        ],
        command: "cat /proc/mdstat",
      });
      parents.forEach((p) => links.push({ from: p, to: b.path, at: 0, length: 1, into: 0, share: 1, broken: state?.failed.includes(p.replace("/dev/", "")) }));
      filesystem(b, b.path);
    }
  }

  // A volume is made of runs of extents, each on one physical volume. What no volume has taken is the group's to give.
  const taken = new Map<string, number>();
  for (const lv of lvs) {
    const id = lv.lv_dm_path;
    const snapshot = Boolean(lv.origin);
    const dead = snapshot && /^.{4}[SI]/.test(lv.lv_attr);
    nodes.set(id, {
      id, kind: snapshot ? "snapshot" : "volume", name: lv.lv_name, size: Number(lv.lv_size), group: lv.vg_name, device: `/dev/${lv.vg_name}/${lv.lv_name}`,
      alert: dead,
      note: snapshot ? (dead ? "snapshot, lost" : "snapshot") : "",
      facts: [
        ["Device", `/dev/${lv.vg_name}/${lv.lv_name}`],
        ["Volume group", lv.vg_name],
        ...(snapshot ? [["Snapshot of", lv.origin], ["Space used", `${Math.round(Number(lv.data_percent))} %`]] as [string, string][] : []),
      ],
      command: `sudo lvs -o +devices ${lv.vg_name}/${lv.lv_name}`,
    });
    const block = devices.get(id)?.block;
    if (block && !snapshot) filesystem(block, id);
  }
  for (const s of pvs) {
    if (!s.vg_name || !nodes.has(s.pv_name)) continue;
    const extent = Number(s.vg_extent_size);
    const bytes = Number(s.pvseg_size) * extent;
    if (!bytes) continue;
    let to = lvs.find((lv) => lv.vg_name === s.vg_name && lv.lv_name === s.lv_name)?.lv_dm_path;
    if (!to) {
      to = `spare:${s.vg_name}`;
      const known = nodes.get(to);
      if (known) known.size += bytes;
      else nodes.set(to, {
        id: to, kind: "spare", name: "Free", size: bytes, note: "", group: s.vg_name, device: s.vg_name,
        facts: [["Volume group", s.vg_name], ["Extent", size(extent)]], command: `sudo vgs ${s.vg_name}`,
      });
    }
    links.push({
      from: s.pv_name, to, at: Number(s.pvseg_start) * extent / Number(s.pv_size), length: bytes / Number(s.pv_size),
      into: taken.get(to) ?? 0, share: bytes,
    });
    taken.set(to, (taken.get(to) ?? 0) + bytes);
  }
  for (const link of links) {
    const total = taken.get(link.to);
    if (total) {
      link.into /= total;
      link.share /= total;
    }
  }
  return { nodes, links };
}

/** Everything a node stands on, down to the disk, and everything that stands on it. */
export function family({ links }: Disks, id: string) {
  const all = new Set([id]);
  const follow = (at: string, a: "from" | "to", b: "from" | "to") => {
    for (const link of links) if (link[a] === at) { all.add(link[b]); follow(link[b], a, b); }
  };
  follow(id, "to", "from");
  follow(id, "from", "to");
  return all;
}

export const below = ({ nodes, links }: Disks, id: string) =>
  [...new Set(links.filter((l) => l.to === id).map((l) => l.from))].map((from) => nodes.get(from)!).filter(Boolean);

/** The disks at the bottom of it. */
export function roots(disks: Disks, id: string): string[] {
  const down = below(disks, id);
  return down.length ? down.flatMap((n) => roots(disks, n.id)) : [id];
}

export type Box = { node: Node; column: number; y: number; height: number };
const GAP = 8;
const HEAD = 24;
/** Room for the lines a node has on a phone, where they wrap. */
const least = (n: Node) =>
  n.kind === "free" || n.kind === "spare" ? 38 : n.kind === "array" && n.alert ? 90 : n.alert ? 76 : n.kind === "filesystem" || n.use === "filesystem" ? 68
    : n.note.length > 6 ? 76 : 58;

/** Columns from left to right: disks, partitions, what is made of them, filesystems. Heights follow the sizes, down to a
 * height that a name fits in. */
export function arrange({ nodes, links }: Disks) {
  const boxes = new Map<string, Box>();
  const sources = (id: string) => links.filter((l) => l.to === id);
  const list = [...nodes.values()];
  const level = new Map<string, number>();
  const depth = (n: Node): number => {
    const known = level.get(n.id);
    if (known !== undefined) return known;
    const d = n.kind === "disk" ? 0 : n.kind === "partition" || n.kind === "free" ? 1
      : Math.max(...sources(n.id).map((l) => depth(nodes.get(l.from)!)), 1) + 1;
    level.set(n.id, d);
    return d;
  };
  const middle = Math.max(0, ...list.filter((n) => n.kind !== "filesystem").map(depth));
  const last = list.some((n) => n.kind === "filesystem") ? middle + 1 : middle;

  let y = 0;
  const real = (n: Node) => Number(n.name.startsWith("loop"));
  for (const disk of list.filter((n) => n.kind === "disk").sort((a, b) => real(a) - real(b))) {
    const parts = links.filter((l) => l.from === disk.id && nodes.get(l.to)!.kind !== "filesystem").sort((a, b) => a.at - b.at);
    const top = y;
    if (parts.length) {
      for (const { to, length } of parts) {
        const node = nodes.get(to)!;
        const height = Math.max(least(node), Math.round(length * (parts.length > 1 ? 260 : 56)));
        boxes.set(to, { node, column: 1, y, height });
        y += height + GAP;
      }
      y -= GAP;
    } else y += 68;
    boxes.set(disk.id, { node: disk, column: 0, y: top, height: y - top });
    y += 20;
  }

  const heads: { group: string; column: number; y: number }[] = [];
  for (let column = 1; column <= last; column++) {
    const here = list.filter((n) => !["disk", "partition", "free"].includes(n.kind) && (n.kind === "filesystem" ? column === last : depth(n) === column));
    const seen = here.map((node) => {
      const from = sources(node.id).map((l) => ({ box: boxes.get(l.from)!, link: l })).filter((s) => s.box);
      const pieces = from.map(({ box, link }) => ({ y: box.y + link.at * box.height, height: link.length * box.height }));
      const total = node.kind === "array" ? Math.max(...pieces.map((p) => p.height)) : pieces.reduce((sum, p) => sum + p.height, 0);
      const height = Math.max(least(node), Math.round(Math.min(total, 220)));
      const centre = pieces.reduce((sum, p) => sum + p.y + p.height / 2, 0) / (pieces.length || 1);
      return { node, height, centre: node.kind === "filesystem" && from.length === 1 && from[0].link.length === 1 ? from[0].box.y + from[0].box.height / 2 : centre };
    });
    // A group's volumes stay together, its free room last.
    const rank = (n: Node) => ["volume", "snapshot", "spare"].indexOf(n.kind);
    const place = (s: (typeof seen)[number]) => s.node.group ? Math.min(...seen.filter((o) => o.node.group === s.node.group).map((o) => o.centre)) : s.centre;
    seen.sort((a, b) => place(a) - place(b) || rank(a.node) - rank(b.node) || a.centre - b.centre);
    let floor = 0;
    let group: string | undefined;
    for (const { node, height, centre } of seen) {
      const headed = node.group && node.group !== group;
      const at = Math.max(floor + (headed ? HEAD : 0), Math.round(centre - height / 2));
      if (headed) heads.push({ group: node.group!, column, y: at - HEAD });
      group = node.group;
      boxes.set(node.id, { node, column, y: at, height });
      floor = at + height + GAP;
    }
  }
  const height = Math.max(0, ...[...boxes.values()].map((b) => b.y + b.height));
  return { boxes, heads, columns: last + 1, height };
}
