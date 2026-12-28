"use client";

import { useState, type ReactNode } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls, machineFailed, useReading } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { type File, type Kind, type Layout, type Range, type Segment, TOP, blocks, layoutQuery, readLayout } from "./layout";

const looks: Record<Kind, { bar: string; ink: string; edge: string; soft: string }> = {
  superblock: { bar: "bg-orange", ink: "text-orange", edge: "border-orange", soft: "bg-orange-soft" },
  descriptors: { bar: "bg-pink", ink: "text-ink", edge: "border-pink", soft: "bg-pink-soft" },
  bitmaps: { bar: "bg-violet", ink: "text-violet", edge: "border-violet", soft: "bg-violet-soft" },
  inodes: { bar: "bg-cyan", ink: "text-cyan", edge: "border-cyan", soft: "bg-cyan-soft" },
  journal: { bar: "bg-green", ink: "text-green", edge: "border-green", soft: "bg-green-soft" },
  file: { bar: "bg-accent", ink: "text-accent", edge: "border-accent", soft: "bg-accent-soft" },
  other: { bar: "bg-ink-4", ink: "text-ink-2", edge: "border-ink-4", soft: "bg-sunken" },
  free: { bar: "bg-sunken", ink: "text-ink-2", edge: "border-line-strong", soft: "bg-sunken" },
};
type Part = Exclude<Kind, "file" | "other" | "free">;
const parts: [Part, string][] = [["superblock", "Superblock"], ["descriptors", "Descriptors"], ["bitmaps", "Bitmaps"], ["inodes", "Inode tables"], ["journal", "Journal"]];

/** A part by its name, or a file by its inode. */
type Choice = Part | number;

const count = (n: number) => n.toLocaleString("en-GB");
const span = ([from, to]: Range) => (from === to ? `${from}` : `${from} to ${to}`);
const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

function partNote(layout: Layout, part: Part): string {
  const places = layout.groups.flatMap((g) => g.segments).filter((s) => s.kind === part).map((s) => s.range);
  const many = places.length > 1;
  switch (part) {
    case "superblock":
      return `It describes the whole filesystem: how large it is, how large its blocks are, and which features it uses. \`mount\` reads it first.${many ? ` The first superblock is in block ${places[0][0]}. ${places.length > 2 ? "The blocks" : "Block"} ${list(places.slice(1).map(span))} ${places.length > 2 ? "contain copies" : "contains a copy"}.` : ""}`;
    case "descriptors":
      return `There is one entry for each group. It says where the bitmaps and the inode table of the group are.${many ? " Next to each superblock there is a copy." : ""} Most of these blocks are still empty. They are reserved, so that the filesystem can grow later.`;
    case "bitmaps":
      return `They contain one bit for each block and one bit for each inode. The bit says whether it is free or in use. \`mkfs\` has put the bitmaps of all ${layout.groups.length} groups next to each other, in the blocks ${list(places.map(span))}.`;
    case "inodes":
      return `They have space for ${count(layout.inodes)} inodes of ${layout.inodeSize} bytes each, in the blocks ${list(places.map(span))}. \`mkfs\` has chosen this number, and it does not change later. ${count(layout.free)} inodes are still free.`;
    case "journal":
      return places.length ? `Changes to the other parts are written here first. The journal is in the blocks ${list(places.map(span))}. It is a file too. It has the inode 8, but no name.` : "This filesystem has no journal.";
  }
}

function Row({ kind, label, children }: { kind: Kind; label: string; children: ReactNode }) {
  return (
    <>
      <dt className={cn("flex items-baseline gap-1.5 font-bold", looks[kind].ink)}><span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", looks[kind].bar)} />{label}</dt>
      <dd className="leading-snug">{children}</dd>
    </>
  );
}

const types: Record<string, string> = { regular: "regular file", directory: "directory", symlink: "symbolic link" };

function FileDetails({ file, files }: { file: File; files: File[] }) {
  const { extents, inode, names } = file;
  const inside = inode === TOP ? files.filter((f) => f.inode !== TOP).flatMap((f) => f.names.map((name) => `\`${name}\` (${f.inode})`)) : [];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
      <Row kind="file" label={names.length > 1 ? "Names" : "Name"}>
        <CodeText text={inode === TOP ? `None. This is the top directory of the filesystem, and it always has the inode ${TOP}.` : `${list(names.map((name) => `\`${name}\``))}. The name is in the list of the top directory, together with the number ${inode}.`} />
      </Row>
      <Row kind="inodes" label="Inode">
        {`Number ${inode}, stored in block ${file.at}. It says: ${types[file.type] ?? file.type}, ${count(file.size)} bytes, and the owner has the UID ${file.owner}. The name is not in the inode.`}
      </Row>
      <Row kind="file" label="Blocks">
        <CodeText text={extents.length === 0
          ? file.path !== undefined ? `None. The path \`${file.path}\` is so short that it is stored in the inode itself.` : "None, because the file is empty."
          : `${list(extents.map(span))}. ${extents.length === 1 ? "This is one extent" : `These are ${extents.length} extents`} with ${count(blocks(extents))} ${blocks(extents) === 1 ? "block" : "blocks"}.${inside.length ? ` It contains the list of names: ${list(inside)}.` : ""}`} />
      </Row>
    </dl>
  );
}

/** One group from its first block to its last. To scale, but no piece is narrower than it takes to see it. */
function Band({ segments, inodeAt, lit, choose }: { segments: Segment[]; inodeAt?: number; lit: (s: Segment) => boolean; choose: (s: Segment) => void }) {
  return (
    <div className="flex h-9 gap-px overflow-hidden rounded-md">
      {segments.map((segment) => {
        const { range: [from, to], kind } = segment;
        const mark = inodeAt !== undefined && kind === "inodes" && inodeAt >= from && inodeAt <= to;
        const passive = kind === "free" || kind === "other";
        return (
          <span key={from} onClick={passive ? undefined : () => choose(segment)} style={{ flexGrow: to - from + 1 }}
            className={cn("relative min-w-2 basis-0 transition-opacity duration-200 motion-reduce:transition-none", looks[kind].bar, !passive && "cursor-pointer", !lit(segment) && "opacity-25")}>
            {mark && <span className="absolute inset-y-0 w-1.5 border-x border-surface bg-ink" style={{ left: `min(${(100 * (inodeAt - from)) / (to - from + 1)}%, 100% - 6px)` }} />}
          </span>
        );
      })}
    </div>
  );
}

function Chip({ kind, pressed, children, onClick }: { kind: Kind; pressed: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick}
      className={cn("flex items-center gap-1.5 rounded-full border-2 px-2.5 text-[13px] font-bold", pressed ? cn(looks[kind].edge, looks[kind].soft) : "border-line-strong")}>
      <span aria-hidden className={cn("size-2.5 rounded-full", looks[kind].bar)} />
      {children}
    </button>
  );
}

/** The learner's own.img: its block groups, the parts that mkfs has made, and where a file's inode and its blocks lie. */
export function ImageMap() {
  const { phase } = useMachine();
  const { ref, text } = useReading(layoutQuery, "", "poll", 2500);
  const answer = text === undefined ? undefined : readLayout(text);
  const own = typeof answer === "object" ? answer : undefined;
  const layout = own ?? (readLayout() as Layout);
  const [choice, setChoice] = useState<Choice>("superblock");
  const [found, setFound] = useState(false);
  const file = typeof choice === "number" ? layout.files.find((f) => f.inode === choice) : undefined;
  const part = typeof choice === "string" ? choice : undefined;

  const choose = (next: Choice) => {
    setChoice(next);
    if (own?.files.some((f) => f.inode === next && f.type === "regular" && f.extents.length > 0)) setFound(true);
  };
  const lit = ({ kind, inode }: Segment) =>
    file ? kind === "inodes" || inode === file.inode || inode === TOP || kind === "free" : part ? kind === part || kind === "free" : true;

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <Gate done={found} hint="Copy a file to your image, and then choose it here." />
      <Stage title="The parts of a filesystem" aspect="auto" backdrop="plain" className={labControls}
        status={own ? { tone: "accent", text: "Your own.img" } : { tone: "ink", text: "Recorded example" }}
        caption={<>
          {phase === "failed" && `${machineFailed} `}
          {phase === "ready" && answer === "none" && <>There is no <code className="font-mono">/var/tmp/own.img</code> yet, so you see an example that was recorded before. </>}
          {phase === "ready" && answer === "bare" && <>Your <code className="font-mono">own.img</code> has no filesystem yet, so you see an example that was recorded before. </>}
          You can see the same facts in the terminal with <code className="font-mono font-semibold text-ink-2">{file ? `debugfs -R 'stat <${file.inode}>' own.img` : "dumpe2fs own.img"}</code>
        </>}>
        <div className="grid gap-2.5 p-3 sm:p-4" aria-hidden>
          {layout.groups.map((group) => (
            <div key={group.number} className="grid gap-1">
              <p className="flex justify-between gap-3 text-[13px]"><strong>Group {group.number}</strong><span className="tabular text-ink-2">blocks {span(group.range)}</span></p>
              <Band segments={group.segments} inodeAt={file?.at} lit={lit} choose={(s) => choose(s.inode ?? (s.kind as Part))} />
            </div>
          ))}
        </div>
        <div className="grid gap-3 border-t-2 border-line p-3 sm:px-4">
          <div role="group" aria-label="Parts of the filesystem" className="flex flex-wrap gap-1.5">
            {parts.map(([id, name]) => <Chip key={id} kind={id} pressed={part === id} onClick={() => choose(id)}>{name}</Chip>)}
          </div>
          <div role="group" aria-label="Files" className="flex flex-wrap gap-1.5">
            {layout.files.map((f) => (
              <Chip key={f.inode} kind="file" pressed={file === f} onClick={() => choose(f.inode)}><span className="font-mono">{f.names.join(", ")}</span></Chip>
            ))}
          </div>
        </div>
        <div role="status" className="min-h-[13.5rem] border-t-2 border-line p-3 sm:min-h-[8.5rem] sm:px-4">
          {file ? <FileDetails file={file} files={layout.files} /> : part
            ? <div className="grid gap-1.5 text-sm"><p className={cn("font-bold", looks[part].ink)}>{parts.find(([id]) => id === part)![1]}</p><p className="leading-snug"><CodeText text={partNote(layout, part)} /></p></div>
            : <p className="text-sm text-ink-2">Choose a part or a file.</p>}
        </div>
      </Stage>
    </div>
  );
}
