"use client";

import { Fragment, useState } from "react";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { recordedPlain, recordedStack } from "./room/disk-recording";
import { arrange, below, diskQuery, family, readDisks, roots, size, type Box, type Disks, type Node } from "./room/disks";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

type Goal = "partition" | "mounted" | "grown" | "degraded";
export type DiskMapProps = {
  /** Show one disk only, "sdb". */
  disk?: string;
  /** Hold the step until the machine is in this state. */
  gate?: Goal;
  /** Without the machine, show volumes and a mirror in place of an empty second disk. */
  stack?: boolean;
};

const hints: Record<Goal, string> = {
  partition: "Create a partition. It then appears in this picture.",
  mounted: "Mount the filesystem on the second disk.",
  grown: "Extend a logical volume so that it uses both partitions.",
  degraded: "Remove one of the two halves from the mirror.",
};

function reached(goal: Goal, disks: Disks) {
  const nodes = [...disks.nodes.values()];
  const second = (n: Node) => roots(disks, n.id).some((id) => id !== "/dev/sda");
  if (goal === "partition") return nodes.some((n) => n.kind === "partition" && second(n));
  if (goal === "mounted") return nodes.some((n) => n.kind === "filesystem" && n.mounted && second(n));
  if (goal === "grown") return nodes.some((n) => n.kind === "volume" && below(disks, n.id).length > 1);
  return nodes.some((n) => n.kind === "array" && n.alert && !n.note.includes("copying") && !n.note.includes("checking"));
}

/** Where each column begins and how wide it is, in percent, by how many there are. */
const columns: Record<number, [number, number][]> = {
  1: [[0, 100]],
  2: [[0, 24], [36, 64]],
  3: [[0, 18], [26, 26], [60, 40]],
  4: [[0, 15], [20, 20], [45, 23], [73, 27]],
  5: [[0, 13], [17, 16], [37, 18], [59, 17], [80, 20]],
};
function heading(kinds: Set<Node["kind"]>) {
  if (kinds.has("disk")) return "Disk";
  if (kinds.has("filesystem")) return "Filesystem";
  if (kinds.has("partition") || kinds.has("free")) return "Partition";
  if (!kinds.size) return "";
  return kinds.has("array") ? (kinds.size > 1 ? "LVM, RAID" : "Array") : "Volume";
}

const looks: Record<string, string> = {
  disk: "bg-panel text-panel-ink border-panel-line",
  nothing: "bg-raised border-line-strong",
  free: "border-dashed border-ink-4 text-ink-2",
  filesystem: "bg-raised border-accent",
  lvm: "bg-raised border-violet",
  raid: "bg-raised border-orange",
  mounted: "bg-raised border-green",
};
const ribbons: Record<string, string> = {
  nothing: "fill-ink-4/25", free: "fill-ink-4/15", filesystem: "fill-accent/20", lvm: "fill-violet/25", raid: "fill-orange/25", mounted: "fill-green/25",
};

function look(node: Node) {
  if (node.kind === "disk") return "disk";
  if (node.kind === "free" || node.kind === "spare") return "free";
  if (node.kind === "volume" || node.kind === "snapshot") return "lvm";
  if (node.kind === "array") return "raid";
  if (node.kind === "filesystem") return node.mounted ? "mounted" : "nothing";
  return node.use ?? "nothing";
}

/** A path may break after a slash. */
function Path({ text }: { text: string }) {
  return text.split(/(?<=\/)/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);
}

function Block({ box, at, state, select }: { box: Box; at: [number, number]; state: "plain" | "chosen" | "near" | "far"; select: () => void }) {
  const { node, y, height } = box;
  const free = node.kind === "free" || node.kind === "spare";
  return (
    <button type="button" aria-pressed={state === "chosen"} onClick={select}
      style={{ left: `${at[0]}%`, width: `${at[1]}%`, top: y, height }}
      className={cn(
        "absolute flex flex-col justify-center overflow-hidden rounded-sm border-2 px-1.5 text-left text-xs leading-tight sm:px-2.5 sm:text-[13px]",
        "transition-[top,height,opacity] duration-300 motion-reduce:transition-none",
        looks[look(node)],
        state === "chosen" && "outline-3 outline-offset-1 outline-accent",
        state === "far" && "opacity-35",
      )}>
      <strong className={cn("max-w-full", free ? "font-semibold" : "font-mono", node.kind === "filesystem" && !node.mounted && "font-sans font-semibold")}>
        <Path text={node.name} />
      </strong>
      {node.kind !== "filesystem" && <span className={node.kind === "disk" ? "text-panel-ink-2" : "text-ink-2"}>{size(node.size)}</span>}
      {node.note && <span className={cn(node.kind === "disk" ? "text-panel-ink-2" : node.alert ? "font-bold text-red" : "text-ink-2")}>{node.note}</span>}
    </button>
  );
}

function Ribbons({ disks, boxes, places, height, chosen }: {
  disks: Disks; boxes: Map<string, Box>; places: [number, number][]; height: number; chosen?: Set<string>;
}) {
  return (
    <svg aria-hidden viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
      {disks.links.map((link) => {
        const a = boxes.get(link.from);
        const b = boxes.get(link.to);
        if (!a || !b) return null;
        // A disk's partitions are drawn beside their place on it, so their ribbons run straight.
        const straight = a.node.kind === "disk";
        const y0 = straight ? b.y : a.y + link.at * a.height;
        const y1 = straight ? b.y + b.height : y0 + link.length * a.height;
        const z0 = b.y + link.into * b.height;
        const z1 = z0 + link.share * b.height;
        const x0 = places[a.column][0] + places[a.column][1];
        const x1 = places[b.column][0];
        const m = (x0 + x1) / 2;
        const far = chosen && !(chosen.has(link.from) && chosen.has(link.to));
        return (
          <path key={`${link.from} ${link.to} ${link.at}`} className={cn(link.broken ? "fill-red/30" : ribbons[look(b.node)], far && "opacity-30")}
            d={`M${x0} ${y0}C${m} ${y0} ${m} ${z0} ${x1} ${z0}V${z1}C${m} ${z1} ${m} ${y1} ${x0} ${y1}Z`} />
        );
      })}
    </svg>
  );
}

const list = (names: string[]) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** "data/archive, on sdb2 and sdb1, on sdb" */
function Ground({ disks, node }: { disks: Disks; node: Node }) {
  const steps: Node[][] = [];
  for (let at = below(disks, node.id); at.length; at = [...new Map(at.flatMap((n) => below(disks, n.id)).map((n) => [n.id, n])).values()]) steps.push(at);
  if (!steps.length) return null;
  const name = (n: Node) => (n.group ? `${n.group}/${n.name}` : n.name);
  return <><dt>Is stored on</dt><dd className="font-mono">{steps.map((s) => list(s.map(name))).join(", on ")}</dd></>;
}

const kinds: Record<Node["kind"], string> = {
  disk: "Disk", partition: "Partition", free: "Space that belongs to no partition", volume: "Logical volume", snapshot: "Snapshot of a volume",
  spare: "Space that belongs to no volume", array: "RAID array", filesystem: "Filesystem",
};

function Details({ disks, node }: { disks: Disks; node: Node }) {
  return (
    <div role="region" aria-label={`About ${node.name}`} className="grid gap-2 border-t-2 border-line bg-surface p-3 text-sm sm:px-4">
      <p className="font-bold"><span className={cn(node.kind === "filesystem" && !node.mounted ? "" : "font-mono")}>{node.name}</span>
        <span className="font-semibold text-ink-2"> {kinds[node.kind]}, {size(node.size)}</span></p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px] [overflow-wrap:anywhere] [&_dt]:font-semibold [&_dt]:text-ink-2">
        <Ground disks={disks} node={node} />
        {node.facts.map(([key, value]) => <Fragment key={key}><dt>{key}</dt><dd>{value}</dd></Fragment>)}
        <dt>Command</dt><dd><code className="font-bold">{node.command}</code></dd>
      </dl>
    </div>
  );
}

function only(disks: Disks, name: string): Disks {
  const nodes = new Map([...disks.nodes].filter(([id]) => roots(disks, id).some((root) => root === `/dev/${name}`)));
  return { nodes, links: disks.links.filter((l) => nodes.has(l.from) && nodes.has(l.to)) };
}

export function DiskMap({ disk, gate, stack = false }: DiskMapProps) {
  const { phase } = useMachine();
  const { ref, text } = useReading(diskQuery, "", "poll", 2000);
  const live = text !== undefined;
  const later = stack || gate === "grown" || gate === "degraded" || phase === "failed";
  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <DiskPicture text={text ?? (later ? recordedStack : recordedPlain)} live={live} failed={phase === "failed"} disk={disk} gate={gate} />
    </div>
  );
}

/** The drawing itself, from one answer to diskQuery. */
export function DiskPicture({ text, live = false, failed = false, disk, gate }: DiskMapProps & { text: string; live?: boolean; failed?: boolean }) {
  const all = readDisks(text);
  const disks = disk ? only(all, disk) : all;
  const { boxes, heads, columns: count, height } = arrange(disks);
  const places = columns[Math.min(5, Math.max(1, count))];
  const [picked, setPicked] = useState<string>();
  const node = picked === undefined ? undefined : disks.nodes.get(picked);
  const chosen = node && family(disks, node.id);
  const order = [...boxes.values()].sort((a, b) => a.column - b.column || a.y - b.y);
  const titles = places.map((_, column) => heading(new Set(order.filter((b) => b.column === column).map((b) => b.node.kind))));

  return (
    <>
      {gate && <Gate done={live && reached(gate, all)} hint={hints[gate]} />}
      <Stage title="Disk map" aspect="auto" className={labControls}
        status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Recorded example" }}
        caption={<>
          {failed && `${machineFailed} `}
          Each box is stored on the box to its left. Select a box to see its details. Small parts are drawn larger than they really are.
        </>}>
        <div className="p-3 sm:p-4">
          <div aria-hidden className="relative mb-1 h-5 text-xs font-bold text-ink-2 sm:text-[13px]">
            {titles.map((title, i) => <span key={i} className="absolute whitespace-nowrap" style={{ left: `${places[i][0]}%` }}>{title}</span>)}
          </div>
          <div className="relative transition-[height] duration-300 motion-reduce:transition-none" style={{ height }}>
            <Ribbons disks={disks} boxes={boxes} places={places} height={height} chosen={chosen} />
            {heads.map(({ group, column, y }) => (
              <span key={group} className="absolute text-xs font-bold whitespace-nowrap text-violet sm:text-[13px]" style={{ left: `${places[column][0]}%`, top: y + 4 }}>
                Group {group}
              </span>
            ))}
            {order.map((box) => (
              <Block key={box.node.id} box={box} at={places[box.column]}
                state={!chosen ? "plain" : box.node.id === picked ? "chosen" : chosen.has(box.node.id) ? "near" : "far"}
                select={() => setPicked(box.node.id === picked ? undefined : box.node.id)} />
            ))}
          </div>
        </div>
        {node && <Details disks={disks} node={node} />}
      </Stage>
    </>
  );
}
