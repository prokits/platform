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
  const one = `Inode ${file.inode}, ${size(file.blocks * 512)} on the disk. `;
  if (file.links > 1) return one + `It has ${file.links} names: ${names}.${file.written ? " Somebody has written to it since it was made, and every one of them shows it." : ""}`;
  return one + `Its only name is ${names}.${file.written ? " Somebody has written to it since it was made." : ""}`;
}

function summary(days: Day[], dirs: string[]) {
  if (dirs.length === 1) return `One directory is left, and it has all ${days.length} days.`;
  const written = days.filter(inPlace).map((day) => `\`${day.name}\``);
  const fresh = days.find(replaced);
  const place = `${list(written)} ${written.length > 1 ? "were" : "was"} written in place.`;
  if (written.length && fresh) return `${place} \`${fresh.name}\` got a new file, and the old one kept its other name.`;
  if (written.length > 1) return `${place} Each is one file, so it is changed wherever it has a name.`;
  if (written.length) return `${place} It is one file, so it is changed wherever it has a name.`;
  if (fresh) return `In one directory \`${fresh.name}\` leads to a new file now. The other still has the old one.`;
  return "Each bar is one file. Where it lies across two directories, it has a name in both. Select one.";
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
      <Gate done={live && days.some(inPlace) && days.some(replaced)} hint="Change one old day in place, and let another get a new file." />
      <Stage
        title="Directories and their files"
        aspect="auto"
        status={live ? { tone: "accent", text: "Live" } : { tone: "ink", text: "Recorded example" }}
        caption={
          phase === "failed" ? machineFailed
          : found && !live ? <>In <code className="font-mono">/tmp/snap</code> there are no snapshots. The two lines with <code className="font-mono">rsync</code> above make them again.</>
          : <>What lies in <code className="font-mono">/tmp/snap</code>. The bottom line is what the disk gets back if you delete that directory.</>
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
                aria-label={`${day.name}, inode ${file.inode}, in ${list(dirs.slice(from, to))}${file.written ? ", written in place" : ""}`}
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
                {dirs.length === 1 ? `${rest.length} files` : once === rest.length ? `${rest.length} files, each in ${dirs.length === 2 ? "both" : `all ${dirs.length}`}` : `${once} of them one file for all`}
              </p>
            </>
          )}
          <span className="self-center font-mono font-semibold text-ink-2" style={{ gridRow: rows.length + (rest.length ? 3 : 2), gridColumn: 1 }}>rm -r</span>
          {dirs.map((dir, i) => (
            <p key={dir} className="tabular px-2 pb-2 text-center leading-tight font-semibold sm:px-3" style={{ ...cell(i, i + 1), gridRow: rows.length + (rest.length ? 3 : 2), color: "var(--visor)" }}>
              gives back <strong className="whitespace-nowrap">{size(room(days, i).alone)}</strong>
            </p>
          ))}
        </div>
      </Stage>
    </div>
  );
}
