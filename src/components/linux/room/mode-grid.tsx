"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { letters, parseLetters, type FileMode } from "./permissions";

type Props = {
  file: FileMode;
  mode: number;
  octal: string;
  verbs: string[];
  deciding: number;
  rootRun: boolean;
  change: (mode: number) => void;
};

function FileGlyph({ directory }: { directory?: boolean }) {
  return (
    <svg width="52" height="56" viewBox="0 0 52 56" className="shrink-0" aria-hidden>
      {directory ? (
        <>
          <path fill="var(--crate-edge)" d="M2 44V12q0-5 5-5h12l6 6h20q5 0 5 5v26q0 6-6 6H8q-6 0-6-6" />
          <rect x="7" y="17" width="38" height="23" rx="3" className="fill-raised" />
          <rect x="2" y="22" width="48" height="24" rx="5" fill="var(--crate)" />
          <rect x="8" y="28" width="16" height="5" rx="2" fill="var(--crate-tape)" />
        </>
      ) : (
        <>
          <path d="M6 13q0-6 6-6h19l14 14v26q0 6-6 6H12q-6 0-6-6Z" fill="var(--mat-edge)" />
          <path d="M6 9q0-6 6-6h19l14 14v26q0 6-6 6H12q-6 0-6-6Z" className="fill-raised" />
          <path d="M31 3v10q0 4 4 4h10Z" className="fill-cyan" />
          <path d="M15 24h20M15 31h20M15 38h11" stroke="var(--accent)" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function ModeField({ label, value, parse, change, hint }: {
  label: string;
  value: string;
  parse: (text: string) => number | undefined;
  change: (mode: number) => void;
  hint: string;
}) {
  // A terminal chmod replaces an unfinished edit without moving keyboard focus.
  const [draft, setDraft] = useState<{ text: string; source: string }>();
  if (draft && draft.source !== value) setDraft(undefined);
  const invalid = draft !== undefined && parse(draft.text) === undefined;
  return (
    <label className="grid content-start gap-1 text-[13px] font-bold">
      {label}
      <input
        className="min-h-11 w-full rounded-md border-2 border-line-strong bg-bg text-center font-mono text-base font-bold aria-invalid:border-red"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        inputMode={label === "Number" ? "numeric" : "text"}
        aria-invalid={invalid}
        value={draft?.text ?? value}
        onChange={(e) => {
          const text = e.target.value;
          const next = parse(text);
          // Nine dashes may be a complete mode or the start of a ten-character one.
          const prefix = label === "Letters" && text.length === 9;
          setDraft(next === undefined ? { text, source: value } : prefix ? { text, source: value[0] + text } : undefined);
          if (next !== undefined) change(next);
        }}
        onBlur={() => setDraft(undefined)}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => { if (e.key === "Escape" || e.key === "Enter") setDraft(undefined); }}
      />
      {invalid && <span role="status" className="font-semibold">{hint}</span>}
    </label>
  );
}

export function ModeGrid({ file, mode, octal, verbs, deciding, rootRun, change }: Props) {
  const type = file.type ?? (file.directory ? "d" : "-");
  const flags = letters(mode, type);
  const extra = octal.length === 4;
  return (
    <div className="mx-auto grid max-w-[490px] gap-3 px-3 pt-3 pb-5">
      <div className="flex items-center gap-3 px-1">
        <FileGlyph directory={file.directory} />
        <strong className="min-w-0 font-mono text-[15px] [overflow-wrap:anywhere]">{file.name}</strong>
      </div>
      <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-3 px-1">
        <ModeField
          label="Letters" value={flags} change={change} hint={`Write nine letters or hyphens, for example ${flags.slice(1)}.`}
          parse={(text) => {
            const next = parseLetters(text, type);
            if (next !== undefined && (extra || next <= 0o777)) return next;
          }}
        />
        <ModeField
          label="Number" value={octal} change={change} hint={`Write ${extra ? "four" : "three"} digits from 0 to 7, for example ${octal}.`}
          parse={(text) => (extra ? /^[0-7]{4}$/ : /^[0-7]{3}$/).test(text) ? parseInt(text, 8) : undefined}
        />
      </div>
      <div className="grid gap-1">
        {["Owner", "Group", "Others"].map((label, row) => {
          const active = deciding === row;
          const shift = 6 - 3 * row;
          const bits = (mode >> shift) & 7;
          return (
            <div
              key={label}
              className={cn(
                "grid grid-cols-[minmax(4rem,1fr)_repeat(3,minmax(2.5rem,0.58fr))_1.6rem] items-center gap-2 rounded-lg px-2.5 py-2",
                active ? "bg-raised shadow-[0_4px_0_var(--mat-edge)]" : "text-ink-2",
              )}
            >
              <div className="text-sm leading-tight font-bold">
                <span className="flex items-center gap-1">{label}{active && <Check className="text-accent" size={15} strokeWidth={3} />}</span>
                <code className="text-xs font-medium [overflow-wrap:anywhere]">{[file.owner, file.group][row]}</code>
              </div>
              {[4, 2, 1].map((bit, i) => {
                const on = !!(bits & bit);
                const lit = active || (rootRun && bit === 1);
                return (
                  <button
                    key={bit}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${label}: ${verbs[i]}, ${bit}`}
                    onClick={() => change(mode ^ (bit << shift))}
                    className={cn(
                      "pressable grid h-12 place-content-center justify-items-center gap-1 rounded-md font-bold motion-reduce:transition-none",
                      on && (lit ? "bg-accent text-on-accent [--edge:var(--accent-edge)]" : "bg-panel-raised/80 text-panel-ink [--edge:var(--panel)]"),
                      !on && "bg-surface text-ink-2 ring-2 ring-inset ring-line-strong",
                      !lit && !on && "opacity-80",
                    )}
                  >
                    <span className="flex items-baseline gap-1 leading-none">
                      <code className="text-[17px]">{"rwx"[i]}</code>
                      <span className="tabular text-xs">{bit}</span>
                    </span>
                    <span aria-hidden className={`flex h-3 w-7 rounded-full p-0.5 ${on ? "justify-end bg-panel-cyan" : "bg-line-strong"}`}>
                      <span className={`size-2 rounded-full ${on ? "bg-panel" : "bg-bg"}`} />
                    </span>
                  </button>
                );
              })}
              <span className={`tabular display-sm text-center text-xl ${active ? "text-accent" : ""}`}>{bits}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
