"use client";

import { PencilLine } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, machineFailed, useReading } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { type Day, type File, inPlace, readSnapshots, recorded, replaced, room, shared, size, snapshotQuery } from "./snapshots";

const ROWS = 5;

/** The days worth a row: those in which something has happened, today's, and then the newest of the others. */
function choose(days: Day[]) {
  const first = days.filter((day) => inPlace(day) || replaced(day)).slice(-ROWS + 1);
  const rows = new Set([...first, ...days.slice(-1)]);
  for (const day of days.toReversed()) if (rows.size < ROWS) rows.add(day);
  return { rows: days.filter((day) => rows.has(day)), rest: days.filter((day) => !rows.has(day)) };
}

/** One bar for each file. Neighbouring directories in which a name leads to the same file get one bar together. */
function bars(files: Day["files"]) {
  const out: { file: File; from: number; to: number }[] = [];
  files.forEach((file, i) => {
    const last = out[out.length - 1];
    if (file && last?.file === file && last.to === i) last.to = i + 1;
    else if (file) out.push({ file, from: i, to: i + 1 });
  });
  return out;
}

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

function about(file: File) {
  const names = list(file.names.map((name) => `\`${name}\``));
  const one = `The file with the inode number ${file.inode} needs ${size(file.blocks * 512)} on the disk. `;
  if (file.links > 1) return one + `It has ${file.links} names: ${names}.${file.written ? " Somebody has changed this file in place, so you see the change under each of these names." : ""}`;
  return one + `It has only one name: ${names}.${file.written ? " Somebody has changed this file in place." : ""}`;
}

function summary(days: Day[], dirs: string[]) {
  if (dirs.length === 1) return `Only one directory is left. It still contains all ${days.length} days.`;
  const names = days.filter(inPlace).map((day) => `\`${day.name}\``);
  const fresh = days.find(replaced);
  const written = `${list(names)} ${names.length > 1 ? "were changed in place, so you see the change under all names of these files" : "was changed in place, so you see the change under all names of this file"}.`;
  const renewed = fresh && `For \`${fresh.name}\`, one directory now has a new file. The other directory still has the old file.`;
  if (names.length) return renewed ? `${written} ${renewed}` : written;
  return renewed ?? "Each bar is one file. If a bar lies across two directories, the file has a name in both. Click on a bar to learn more.";
}

const cell = (from: number, to: number): CSSProperties => ({ gridColumn: `${from + 2} / ${to + 2}` });

/** Snapshots as they lie on gull: directories side by side, and the files that their names lead to. */
export function SnapshotMap() {
  const { phase } = useMachine();
  const { ref, text } = useReading(snapshotQuery, "", "poll", 1200);
  const found = text === undefined ? undefined : readSnapshots(text);
  const live = found !== undefined && found.days.length > 0;
  const { dirs, days } = live ? found : readSnapshots(recorded);
  const { rows, rest } = choose(days);
  const [picked, setPicked] = useState<string>();
  const chosen = days.flatMap((day) => day.files).find((file) => file && file.inode === picked);
  const once = rest.filter(shared).length;

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <Gate done={live && days.some(inPlace) && days.some(replaced)} hint="Run the two commands above: change one old day with >> and another one with sed -i." />
      <Stage
        title="Your snapshots"
        aspect="auto"
        status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Example" }}
        caption={
          phase === "failed" ? machineFailed
          : found && !live ? <>There are no snapshots in the directory <code className="font-mono">/tmp/snap</code>. You can make them again with the two <code className="font-mono">rsync</code> commands from the last step.</>
          : <>This picture shows the directory <code className="font-mono">/tmp/snap</code>. The first line shows the size of each directory. The last line shows how much space becomes free if you delete it.</>
        }
        readouts={
          <p role="status" className="min-h-[5.5em] px-4 py-3 text-[0.9375rem] leading-normal [overflow-wrap:anywhere] sm:min-h-[4em] sm:px-5">
            <CodeText text={chosen ? about(chosen) : summary(days, dirs)} />
          </p>
        }
      >
        <div className="grid gap-x-3 gap-y-2.5 px-3 py-4 text-[13px] sm:gap-x-5 sm:px-5 sm:text-sm" style={{ gridTemplateColumns: `auto repeat(${dirs.length}, minmax(0, 1fr))` }}>
          {/* The directories: cardboard, behind everything that lies in them. */}
          {dirs.map((dir, i) => (
            <div key={dir} aria-hidden className="rounded-lg" style={{ ...cell(i, i + 1), gridRow: `1 / span ${rows.length + (rest.length ? 3 : 2)}`, background: "var(--crate)", boxShadow: "0 6px 0 var(--crate-edge)" }} />
          ))}
          <span className="self-center font-mono font-semibold text-ink-2" style={{ gridRow: 1, gridColumn: 1 }}>du -sh</span>
          {dirs.map((dir, i) => (
            <p key={dir} className="px-2 pt-2 text-center leading-tight sm:px-3" style={{ ...cell(i, i + 1), gridRow: 1, color: "var(--visor)" }}>
              <strong className="block truncate font-mono text-[15px]">{dir}/</strong>
              <span className="tabular font-semibold">{size(room(days, i).all)}</span>
            </p>
          ))}
          {rows.map((day, r) => [
            <span key={day.name} className="self-center font-mono text-xs font-semibold text-ink sm:text-[13px]" style={{ gridRow: r + 2, gridColumn: 1 }}>{day.name}</span>,
            ...bars(day.files).map(({ file, from, to }) => (
              <button
                key={`${day.name} ${file.inode} ${from}`}
                type="button"
                aria-pressed={file.inode === picked}
                aria-label={`${day.name}, inode ${file.inode}, in ${list(dirs.slice(from, to))}${file.written ? ", changed in place" : ""}`}
                onClick={() => setPicked(file.inode === picked ? undefined : file.inode)}
                style={{ ...cell(from, to), gridRow: r + 2 }}
                className={cn(
                  "pressable mx-2 min-h-10 rounded-md px-1 font-bold tabular [--edge-depth:3px] sm:mx-3",
                  file.written ? "bg-orange text-bg [--edge:var(--crate-edge)]" : to - from > 1 ? "bg-accent text-on-accent [--edge:var(--accent-edge)]" : "bg-raised text-ink [--edge:var(--line-strong)]",
                  file.inode === picked && "outline-3 outline-offset-2 outline-ink",
                )}
              >
                {file.written && <PencilLine aria-hidden className="mr-1.5 inline size-3.5 -translate-y-px" strokeWidth={2.75} />}
                {to - from > 1 ? "one file, " : ""}inode {file.inode}
              </button>
            )),
          ])}
          {rest.length > 0 && (
            <>
              <span className="self-center font-semibold text-ink-2" style={{ gridRow: rows.length + 2, gridColumn: 1 }}>{rest.length} more</span>
              <p className={cn("mx-2 flex min-h-10 items-center justify-center rounded-md px-1 text-center font-bold sm:mx-3", once === rest.length ? "bg-accent text-on-accent" : "bg-raised text-ink")}
                style={{ ...cell(0, dirs.length), gridRow: rows.length + 2, boxShadow: `0 3px 0 var(${once === rest.length ? "--accent-edge" : "--line-strong"})` }}>
                {dirs.length === 1 ? `${rest.length} files` : once === rest.length ? `${rest.length} shared files` : `${once} of these files are shared`}
              </p>
            </>
          )}
          <span className="self-center font-mono font-semibold text-ink-2" style={{ gridRow: rows.length + (rest.length ? 3 : 2), gridColumn: 1 }}>rm -r</span>
          {dirs.map((dir, i) => (
            <p key={dir} className="tabular px-2 pb-2 text-center leading-tight font-semibold sm:px-3" style={{ ...cell(i, i + 1), gridRow: rows.length + (rest.length ? 3 : 2), color: "var(--visor)" }}>
              frees <strong className="whitespace-nowrap">{size(room(days, i).alone)}</strong>
            </p>
          ))}
        </div>
      </Stage>
    </div>
  );
}
