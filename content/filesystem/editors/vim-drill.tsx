"use client";

import { Check, RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { cursor, DRILLS, press, vim } from "./vim";

const normal = [..."hjkl0$wbegG/dcypPxiaou.:"];
const label = (key: string) => key === " " ? "Space" : key.replace("Arrow", "");
const show = (keys: string[]) => keys.map(label).join(" ");

export function VimDrill() {
  const [round, setRound] = useState(0);
  const [state, setState] = useState(() => vim(DRILLS[0].from));
  const [keys, setKeys] = useState<string[]>([]);
  const [hint, setHint] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const help = useId();
  const gate = useGate({ hint: "Finish the five Vim edits." });
  const drill = DRILLS[round];
  const final = round === DRILLS.length - 1;
  const solved = state.text === drill.to && state.mode === "Normal" && !state.pending;
  const { line, column } = cursor(state);
  const { text, at, mode, command, pending, substitution } = state;
  const status = substitution ? `Replace ${substitution.old} with ${substitution.replacement}? (y/n/q)` : command || pending || state.message;
  const pad = mode === "Normal" ? normal : mode === "Insert" && final ? [..."metric"] : [];
  const buttons = mode === "Confirm" ? ["y", "n", "q", "Esc"] : [...pad, "Esc", mode === "Normal" ? "Ctrl+R" : "Backspace", "Enter"];

  function load(index: number, event?: React.MouseEvent) {
    setRound(index);
    setKeys([]);
    setHint(false);
    setState(vim(DRILLS[index].from));
    // Do not bring up a phone's software keyboard between rounds played on the pad.
    if (!event?.detail || window.matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
  }

  function type(pressed: string[]) {
    if (solved) {
      if (!final && pressed[0] === "Enter") load(round + 1);
      return;
    }
    const next = pressed.reduce(press, state);
    setState(next);
    setKeys([...keys, ...pressed]);
    if (final && next.text === drill.to && next.mode === "Normal" && !next.pending) gate.pass();
  }

  return (
    <section aria-label="Vim drill" className="not-prose space-y-3 rounded-xl border-2 border-line bg-surface p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3 font-bold">
        <p>{drill.task}</p>
        <span className="tabular shrink-0 text-sm text-ink-2">{round + 1} of {DRILLS.length}</span>
      </div>
      <p id={help} className="text-sm text-ink-2">Focus the buffer to type, or tap the keys. Esc belongs to Vim. Tab leaves the buffer.</p>
      <div className="relative rounded-lg bg-panel text-panel-ink outline-offset-2 focus-within:outline-3 focus-within:outline-accent">
        <div aria-hidden className="min-h-18 p-3 font-mono text-sm leading-6 break-all whitespace-pre-wrap">
          {text.slice(0, at)}
          <span className="bg-panel-cyan text-panel">{text[at] && text[at] !== "\n" ? text[at] : " "}</span>
          {text.slice(at + (text[at] === "\n" ? 0 : 1))}
        </div>
        <div className="tabular flex flex-wrap items-center gap-x-3 rounded-b-lg bg-panel-raised px-3 py-2 text-sm">
          <span className="font-bold text-panel-cyan">{mode}</span>
          <span className="min-w-0 font-mono break-all">{status}</span>
          <span className="ml-auto text-panel-ink-2">{line},{column}</span>
        </div>
        <input
          ref={input}
          aria-label={`Vim buffer. ${drill.task} Target: ${drill.to}. Buffer: ${text}`}
          aria-describedby={help}
          value=""
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
          className="absolute inset-0 h-full w-full cursor-text opacity-0"
          onKeyDown={(event) => {
            if (event.metaKey || event.altKey || event.nativeEvent.isComposing) return;
            let key = event.key;
            if (event.ctrlKey) {
              if (key.toLowerCase() !== "r" || event.shiftKey) return;
              key = "Ctrl+R";
            } else if (key === "Escape") key = "Esc";
            else if (!["Enter", "Backspace", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key) && !/^[ -~]$/.test(key)) return;
            event.preventDefault();
            event.stopPropagation();
            type([key]);
          }}
          onChange={(event) => {
            const chars = [...event.target.value].filter((c) => /^[ -~]$/.test(c));
            if (chars.length) type(chars);
          }}
        />
      </div>
      <div className="sr-only" role="status" aria-atomic="true">
        {drill.task} {mode}. {status} Line {line}, column {column}, {text[at] === " " ? "space" : text[at] === "\n" || !text[at] ? "end of line" : text[at]}.
        Buffer: {text || "empty"}. {solved && "Target reached."}
      </div>
      <div>
        <p className="text-sm font-bold text-ink-2">Target</p>
        <p className="font-mono text-sm leading-6 break-all whitespace-pre-wrap">{drill.to}</p>
      </div>
      <div className="tabular flex flex-wrap items-baseline justify-between gap-x-3 border-t border-line pt-2 text-sm">
        <span className="font-bold">Keys: {keys.length} <span className="font-normal text-ink-2">(aim for {drill.keys.length})</span></span>
        <span className="min-w-0 font-mono break-words">{keys.length > 18 && "... "}{show(keys.slice(-18))}</span>
      </div>
      {solved ? (
        <div className="space-y-3 rounded-md bg-green-soft p-3">
          <p className="flex gap-2 text-sm font-semibold" role="status">
            <Check className="size-5 shrink-0 text-green" aria-hidden />
            {keys.length > drill.keys.length ? `A shorter way: ${show(drill.keys)}.` : final ? "All five edits match." : "Target reached within the key count."}
          </p>
          <div className="flex flex-wrap gap-2">
            {!final && <Button size="sm" variant="ink" onClick={(e) => load(round + 1, e)}>Next edit</Button>}
            {keys.length > drill.keys.length && <Button size="sm" onClick={(e) => load(round, e)}>Try again</Button>}
            {final && <Button size="sm" onClick={(e) => load(0, e)}>Start again</Button>}
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <Button size="sm" variant="ghost" onClick={(e) => load(round, e)}><RotateCcw className="size-4" aria-hidden />Reset edit</Button>
            <Button size="sm" variant="ghost" aria-expanded={hint} onClick={() => setHint(!hint)}>{hint ? "Hide hint" : "Show hint"}</Button>
          </div>
          {hint && <p className="text-sm text-ink-2">{drill.hint}</p>}
          {!pad.length && mode !== "Confirm" && <p className="text-sm text-ink-2">Tap the buffer to type on your keyboard.</p>}
          <div className="grid grid-cols-6 gap-1.5">
            {buttons.map((key) => (
              <Button
                key={key}
                size="sm"
                variant={key === "Esc" ? "ink" : "secondary"}
                className={cn("h-10 px-0 font-mono motion-reduce:transform-none", key.length > 1 && "col-span-2 font-sans", mode === "Confirm" && key === "Esc" && "col-span-3")}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => type([key])}
              >
                {label(key)}
              </Button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
