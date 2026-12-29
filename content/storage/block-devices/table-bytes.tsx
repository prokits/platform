"use client";

import { Fragment, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls, machineFailed, useReading } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { type Field, type Row, type Sector, type Table, type Tone, hexBytes, number, readTable, tableQuery, value } from "./gpt";

const tones: Record<Tone, { soft: string; ink: string; edge: string; dot: string }> = {
  accent: { soft: "bg-accent-soft", ink: "text-accent", edge: "border-accent", dot: "bg-accent" },
  orange: { soft: "bg-orange-soft", ink: "text-orange", edge: "border-orange", dot: "bg-orange" },
  violet: { soft: "bg-violet-soft", ink: "text-violet", edge: "border-violet", dot: "bg-violet" },
  green: { soft: "bg-green-soft", ink: "text-green", edge: "border-green", dot: "bg-green" },
  cyan: { soft: "bg-cyan-soft", ink: "text-cyan", edge: "border-cyan", dot: "bg-cyan" },
  pink: { soft: "bg-pink-soft", ink: "text-pink", edge: "border-pink", dot: "bg-pink" },
};

/** The image from its first sector to its last, not to scale. The first three parts can be opened. */
function Strip({ table, open, choose }: { table: Table; open: number; choose: (index: number) => void }) {
  return (
    <div className="flex items-stretch gap-1 text-xs leading-tight sm:text-[13px]">
      {table.sectors.map((sector, i) => (
        <button key={i} type="button" aria-pressed={i === open} onClick={() => choose(i)}
          className={cn("flex w-[3.4rem] shrink-0 flex-col items-start rounded-md border-2 px-1 py-1.5 text-left sm:w-[4.6rem] sm:px-2", i === open ? "border-accent bg-accent-soft" : "border-line-strong bg-raised")}>
          <span className="tabular block font-mono text-ink-2">{sector.number}</span>
          <strong>{sector.name}</strong>
        </button>
      ))}
      {table.partitions.map((p, i) => (
        <div key={i} className="min-w-0 flex-1 rounded-md bg-sunken px-1.5 py-2 sm:px-2">
          <span className="tabular block font-mono text-ink-2">{String(p.first)}</span>
          <strong className="block truncate">{p.name}</strong>
        </div>
      ))}
      {table.copy !== undefined && (
        <div className="shrink-0 rounded-md bg-sunken px-1.5 py-2 sm:px-2">
          <span className="tabular block font-mono text-ink-2">{String(table.copy)}</span>
          <strong>Copy</strong>
        </div>
      )}
      {!table.partitions.length && <div className="flex-1 rounded-md border-2 border-dashed border-line-strong px-2 py-1.5 text-ink-2">No partitions</div>}
    </div>
  );
}

/** One row of xxd's: 16 bytes, or two times 8 where there is less room. */
function Bytes({ row, from, fields, picked, pick }: { row: Extract<Row, { bytes: Uint8Array }>; from: number; fields: Field[]; picked?: Field; pick: (field: Field) => void }) {
  return (
    <span className="flex flex-wrap gap-x-1.5">
      {[0, 8].map((half) => (
        <span key={half} className="flex">
          {Array.from(row.bytes.subarray(half, half + 8), (byte, i) => {
            const at = row.at - from + half + i;
            const field = fields.find((f) => at >= f.at && at < f.at + f.length);
            const look = field && tones[field.tone];
            const chosen = field !== undefined && field === picked;
            return (
              <span key={i} onClick={field && (() => pick(field))}
                className={cn(
                  "w-[1.17rem] border-y-2 border-transparent py-0.5 text-center sm:w-[1.4rem]",
                  look ? cn("cursor-pointer", look.soft, look.ink) : "text-ink-3",
                  look && at === field.at && "rounded-l-sm",
                  look && at === field.at + field.length - 1 && "rounded-r-sm",
                  chosen && cn("font-bold", look!.edge),
                )}>
                {byte.toString(16).padStart(2, "0")}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

function Details({ sector, field }: { sector: Sector; field: Field }) {
  const bytes = sector.bytes.subarray(field.at, field.at + field.length);
  const shown = field.kind === "wide letters" ? bytes.subarray(0, 16) : bytes;
  const digits = number(bytes).toString(16);
  const even = digits.padStart(digits.length + (digits.length % 2), "0");
  return (
    <>
      <p className="flex items-baseline justify-between gap-3">
        <span className={cn("text-sm font-bold", tones[field.tone].ink)}>{field.name}</span>
        <strong className={cn("tabular text-right font-mono [overflow-wrap:anywhere]", field.kind === "guid" ? "text-[13px]" : "text-lg leading-none")}>{value(sector, field)}</strong>
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px] [&_dd]:font-mono [&_dt]:text-ink-2">
        <dt>Bytes</dt>
        <dd>{hexBytes(shown)}{shown.length < bytes.length && " ..."}</dd>
        {field.kind === "number" && <><dt>Read backwards</dt><dd><span className="text-ink-3">{"0".repeat(Math.max(0, bytes.length * 2 - even.length))}</span>{even}</dd></>}
      </dl>
      <p className="text-sm leading-snug">
        <CodeText text={field.note + (field.kind === "guid" ? " In the first three groups of a GUID, the bytes are stored in reverse order." : "")} />
      </p>
    </>
  );
}

const missing: Record<Table["kind"], string> = {
  gpt: "Select a field, either in the bytes above or by its name below.",
  old: "This file has a partition table of the old kind. There is no GPT in the sectors 1 and 2.",
  none: "There are only zeros here. The beginning of this file contains no partition table.",
};

/** The first sectors of the learner's disk.img, with the fields of its partition table marked in the bytes. */
export function TableBytes() {
  const { phase } = useMachine();
  const { ref, text } = useReading(tableQuery, "", "poll", 1500);
  const own = text === undefined ? undefined : readTable(text);
  const table = own ?? readTable()!;
  const [open, setOpen] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const sector = table.sectors[open];
  const fields = sector.groups.flatMap((g) => g.fields);
  const field = fields.find((f) => f.id === picked);
  const from = sector.rows[0].at - (open === 0 ? 432 : 0);
  const pick = ({ id }: Field) => {
    setPicked(id);
    if (own) setSeen(new Set([...seen, id]));
  };

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <Gate done={[1, 2].some((n) => seen.has(`${n} first`) && seen.has(`${n} last`))} hint="Open the list, and select the first and the last sector of a partition in your own file." />
      <Stage title="The first sectors of the disk" aspect="auto" backdrop="plain" className={labControls}
        status={own ? { tone: "accent", text: "Your disk.img" } : { tone: "ink", text: "Recorded example" }}
        caption={<>
          {phase === "failed" && `${machineFailed} `}
          {!own && phase === "ready" && text !== undefined && <>There is no file <code className="font-mono">/var/tmp/disk.img</code> yet, so you see an example that was recorded earlier. </>}
          To see the same bytes in the terminal: <code className="font-mono font-semibold text-ink-2">{sector.command}</code>
        </>}>
        <div className="grid gap-3 p-3 sm:p-4">
          <Strip table={table} open={open} choose={(i) => { setOpen(i); setPicked(undefined); }} />
          <div className="grid grid-cols-[auto_1fr] items-start gap-x-2 font-mono text-xs sm:gap-x-3 sm:text-[13px]">
            {sector.rows.map((row) => (
              <Fragment key={row.at}>
                <span className="py-1 text-right text-ink-3">{row.at.toString(16)}</span>
                {"bytes" in row
                  ? <Bytes row={row} from={from} fields={fields} picked={field} pick={pick} />
                  : <span className="py-1 font-sans text-ink-3">only zeros up to {row.zerosTo.toString(16)}</span>}
              </Fragment>
            ))}
          </div>
        </div>
        <div role="status" className="grid min-h-[13rem] content-start gap-2 border-y-2 border-line p-3 sm:min-h-[9.25rem] sm:px-4">
          {field ? <Details sector={sector} field={field} /> : <p className="text-sm text-ink-2">{fields.length ? missing.gpt : missing[table.kind]}</p>}
        </div>
        <div className="grid gap-3 p-3 empty:hidden sm:p-4">
          {sector.groups.map(({ name, fields: named }, i) => named.length > 0 && (
            <div key={i} role="group" aria-label={name ? `Fields of ${name}` : "Fields"} className="flex flex-wrap items-center gap-1.5">
              {name && <span className="w-full text-[13px] font-bold sm:w-10 sm:truncate">{name}</span>}
              {named.map((f) => (
                <button key={f.id} type="button" aria-pressed={f === field} onClick={() => pick(f)}
                  className={cn("flex items-center gap-1.5 rounded-full border-2 px-2.5 text-[13px] font-bold", f === field ? cn(tones[f.tone].edge, tones[f.tone].soft) : "border-line-strong")}>
                  <span aria-hidden className={cn("size-2.5 rounded-full", tones[f.tone].dot)} />
                  {f.name}
                </button>
              ))}
            </div>
          ))}
        </div>
      </Stage>
    </div>
  );
}
