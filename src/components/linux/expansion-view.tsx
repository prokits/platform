"use client";

import { Asterisk, Braces, Check, FileText, LockKeyhole, Quote, Scissors, TextCursorInput, Variable } from "lucide-react";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { useMachine } from "@/lib/machine/machine";
import { expansion, namesOf, sampleFiles, sampleVars, spelling, type Files, type Step, type Variables, type Word } from "./room/expansion";
import { quotingQuery, readDirectory } from "./room/quoting";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

type Props = {
  line?: string;
  examples?: readonly string[];
  vars?: Variables;
  files?: Files;
  gate?: boolean;
};

const samples = ["wc -l $f", 'wc -l "$f"', "rm *", "rm ./*", "echo {1..$n}", "echo {1..3}", 'echo $v "$v" \'$v\'', 'echo "$empty" $empty'];
const icons = [TextCursorInput, Braces, Variable, Scissors, Asterisk, Quote];
// What bash does in each stage, for the stages in which something happens.
const about: Record<Step["stage"], string> = {
  "Split the line": "Bash cuts the line into words, at the spaces that are not inside quotes.",
  Braces: "Bash writes out what the braces stand for.",
  "Insert values": "Bash puts the value in the place of the variable or the command.",
  "Split values": "The new values are cut at their spaces, because they are not inside quotes.",
  "File names": "Bash replaces the pattern with the names of the files that match it.",
  "Remove quotes": "The quotes are not needed any more, so bash removes them.",
};
const visible = (s: string) => s.replaceAll(" ", "\u2423").replaceAll("\t", "\\t").replaceAll("\n", "\\n");
const spoken = (s: string) => s ? s.replaceAll(" ", " space ").replaceAll("\n", " newline ").replaceAll("\t", " tab ") : "empty string";

function Tile({ word, stage }: { word: Word; stage: Step["stage"] }) {
  // Keep adjacent letters together, but mark only the changed part of a
  // compound word. A quoted prefix need not protect the suffix.
  const runs: { locked: boolean; lit: boolean; text: string }[] = [];
  for (const p of word) {
    const last = runs.at(-1);
    const lit = p.changed === stage;
    if (last && last.locked === p.protected && last.lit === lit) last.text += p.text;
    else runs.push({ locked: p.protected, lit, text: p.text });
  }
  const lit = runs.every((r) => r.lit);
  return (
    <span className={`max-w-full rounded-sm px-1.5 py-1 font-mono text-[13px] shadow-[0_2px_0_var(--scene-shadow)] @md:px-2 @md:text-sm ${
      lit ? "bg-[var(--lamp-light)] font-bold text-panel" : "bg-raised text-ink"
    }`}>
      {!spelling(word) ? <em className="font-sans">Empty</em> : runs.map((r, i) => (
        <span key={i} className={r.locked ? "rounded-xs bg-panel-cyan/30" : ""}>
          {r.locked && !runs[i - 1]?.locked && <LockKeyhole size={13} strokeWidth={2.6} className="mr-1 inline align-[-1px]" />}
          <span className={r.lit && !lit ? "rounded-[3px] bg-[var(--lamp-light)] font-bold text-panel" : ""}>{visible(r.text)}</span>
        </span>
      ))}
    </span>
  );
}

function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol aria-hidden className="relative mx-3 my-2 before:absolute before:inset-y-4 before:left-[13px] before:w-0.5 before:bg-line-strong">
      {steps.map(({ stage, words, changed, note }, i) => {
        const Icon = icons[i];
        return (
          <li key={stage} className={`relative grid grid-cols-[28px_5.125rem_1fr] items-center gap-x-1.5 text-xs @md:grid-cols-[28px_6rem_1fr] @md:gap-x-2 @md:text-[13px] ${
            changed ? "py-2 font-bold" : "py-1 font-semibold text-ink-2"
          }`}>
            {changed ? (
              <span className="grid size-7 place-items-center rounded-full bg-panel text-panel-cyan">
                <Icon size={17} strokeWidth={2.5} />
              </span>
            ) : <span className="mx-auto size-2 rounded-full bg-ink-3 ring-4 ring-stage" />}
            <span>{stage}</span>
            {changed ? (
              <div className="grid min-w-0 gap-1.5 font-medium">
                <span className="text-ink-2">{about[stage]}</span>
                <div className="flex min-w-0 flex-wrap gap-x-1 gap-y-2 @md:gap-x-1.5">
                  {words.map((word, j) => <Tile key={j} word={word} stage={stage} />)}
                  {!words.length && "No words are left."}
                </div>
              </div>
            ) : <span>{note ?? "Nothing changes here."}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Arguments({ args, hasSpace }: { args: string[]; hasSpace: boolean }) {
  return (
    <div className="bg-surface px-3 pt-3 pb-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
        <span className="display-sm text-lg">What the program gets</span>
        {hasSpace && <span className="text-[13px] font-semibold text-ink-2">{"\u2423"} marks a space</span>}
      </div>
      <ol aria-label="Arguments" start={0} className="flex flex-wrap gap-x-2 gap-y-3">
        {args.map((arg, i) => (
          <li key={i} className={`flex max-w-full items-center gap-1.5 rounded-md py-2 pr-2 pl-1.5 @md:pr-2.5 @md:pl-2 ${
            i === 0 ? "bg-panel text-panel-ink shadow-[0_3px_0_var(--panel-line),0_6px_0_var(--scene-shadow)]" :
              "bg-accent text-on-accent shadow-[0_3px_0_var(--accent-edge),0_6px_0_var(--scene-shadow)]"
          }`}>
            <span className="tabular grid min-w-5 shrink-0 place-items-center rounded-full bg-panel-ink px-1 text-xs leading-5 font-bold text-panel">{i}</span>
            {arg ? <code className="min-w-0 text-sm font-bold">{visible(arg)}</code> : <em className="text-sm font-semibold">Empty string</em>}
          </li>
        ))}
      </ol>
      {!args.length && <p className="text-sm font-semibold">There is no command to run.</p>}
    </div>
  );
}

function describe(steps: Step[], args: string[]) {
  return [
    ...steps.map(({ stage, words, changed, note }) => {
      const text = words.map((w) => `${w.some((p) => p.protected) ? "protected text in " : ""}${spoken(spelling(w))}`);
      return `${stage}: ${changed ? `${about[stage]} ${text.join(", ") || "No words are left"}.` : note ?? "Nothing changes here."}`;
    }),
    ...args.map((s, i) => `Argument ${i}: ${spoken(s)}.`),
  ].join(" ");
}

const hint = "Change the line, so that the program gets the file name with the space as one argument.";

export function ExpansionView({ line = samples[0], examples = samples, vars = sampleVars, files, gate = false }: Props) {
  const [input, setInput] = useState(line);
  const [edited, setEdited] = useState(false);
  const { phase } = useMachine();
  const { ref, text } = useReading(quotingQuery);
  const live = files ? null : readDirectory(text);
  const directory = files ?? (live || sampleFiles);
  const { result, error } = expansion(input, vars, directory);
  const tooMany = live === false && result?.usesFiles;
  const done = !tooMany && edited && !!result?.keptSpace;
  function choose(value: string) {
    setEdited(false);
    setInput(value);
  }
  return (
    <div ref={files ? undefined : ref} className="min-w-0 [overflow-wrap:anywhere]" data-enter-passthrough>
      {gate && <Gate done={done} hint={hint} />}
      <Stage
        title="How bash reads a line"
        aspect="auto"
        className={`@container ${labControls}`}
        onReset={() => choose(line)}
        toolbar={examples.length > 0 && (
          <select
            className="h-10 w-28 rounded-sm bg-sunken px-2 text-sm font-bold"
            aria-label="Choose an example"
            value=""
            onChange={(e) => choose(e.target.value)}
          >
            <option value="" disabled>Examples</option>
            {[...new Set([line, ...examples])].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
        caption={
          <>
            This tool shows what bash does before it starts a program. Nothing that you type here is run.{" "}
            {result?.usesDate && "The date in this tool is always 29 December 2026. "}
            {!files && phase === "failed" && machineFailed}
          </>
        }
      >
        <div className="grid grid-cols-1 gap-2 bg-surface px-3 pt-3 pb-2.5">
          <label className="flex items-start gap-2 rounded-md bg-panel px-3 py-2.5 font-mono text-base focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
            <span aria-hidden className="font-bold text-panel-cyan">$</span>
            <textarea
              aria-label="Command line"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              rows={1}
              className="max-h-44 min-w-0 flex-1 resize-none bg-panel text-panel-ink [field-sizing:content] focus-visible:outline-none"
              value={input}
              onChange={(e) => { setEdited(true); setInput(e.target.value); }}
              onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
            />
          </label>
          {result && result.bindings.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {result.bindings.map(({ name, text }) => (
                <span key={name}>
                  <code className="font-bold text-accent">{name}</code>
                  {text === undefined ? " has no value" : text === "" ? " is an empty text" : <> = <code className="whitespace-pre-wrap">{text}</code></>}
                </span>
              ))}
            </div>
          )}
          {result?.usesFiles && !tooMany && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
              <span className="font-bold">{files ? "Files" : live ? "~/quoting" : "Example files"}</span>
              {namesOf(directory).map((name) => (
                <code key={name}><FileText size={14} className="mr-1 inline align-[-2px] text-cyan" aria-hidden />{name}</code>
              ))}
              {!namesOf(directory).length && "There are no files here."}
            </div>
          )}
        </div>
        {result && !tooMany ? (
          <>
            <Steps steps={result.steps} />
            <Arguments args={result.args} hasSpace={result.steps.some((s) => s.words.some((w) => spelling(w).includes(" ")))} />
            <p role="status" className="sr-only">{describe(result.steps, result.args)}</p>
          </>
        ) : <p className="p-4 text-sm font-semibold" role="status">{tooMany ? "This directory has more than 64 files, and this tool cannot show so many." : error}</p>}
        {gate && (
          <p className={`flex items-center gap-2 px-3 py-2.5 text-sm font-semibold ${done ? "bg-green-soft text-green" : "bg-surface text-ink-2"}`} role="status">
            {done && <Check size={18} strokeWidth={3} aria-hidden />}
            {done ? "The program gets the whole file name as one argument now." : hint}
          </p>
        )}
      </Stage>
    </div>
  );
}
