"use client";

import { Check, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { useGate } from "@/components/lesson";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { DRILLS, type Key, line, press, weight } from "./line";

const BUTTONS: { label: string; name: string; type: Exclude<Key["type"], "text"> }[] = [
  { label: "Ctrl+A", name: "go to the start", type: "home" },
  { label: "Ctrl+E", name: "go to the end", type: "end" },
  { label: "Alt+B", name: "go one word back", type: "wordLeft" },
  { label: "Alt+F", name: "go one word forward", type: "wordRight" },
  { label: "Left", name: "go one letter back", type: "left" },
  { label: "Right", name: "go one letter forward", type: "right" },
  { label: "Ctrl+W", name: "cut back to the last space", type: "cutArgument" },
  { label: "Ctrl+U", name: "cut back to the start", type: "cutStart" },
  { label: "Ctrl+K", name: "cut to the end", type: "cutEnd" },
  { label: "Ctrl+Y", name: "paste what you cut", type: "paste" },
  { label: "Delete", name: "delete the letter under the cursor", type: "delete" },
  { label: "Backspace", name: "delete the letter before it", type: "backspace" },
];

/** The key a keyboard event stands for in bash, or null for one to leave alone. */
function read(event: React.KeyboardEvent): Key | null {
  const code = event.code;
  if (event.metaKey) return null;
  if (event.ctrlKey && !event.altKey) {
    const type = ({ KeyA: "home", KeyE: "end", KeyB: "left", KeyF: "right", KeyW: "cutArgument", KeyU: "cutStart", KeyK: "cutEnd", KeyY: "paste", KeyD: "delete", KeyH: "backspace" } as const)[code as "KeyA"];
    return type ? { type } : null;
  }
  if (event.altKey && !event.ctrlKey) {
    const type = ({ KeyB: "wordLeft", KeyF: "wordRight", ArrowLeft: "wordLeft", ArrowRight: "wordRight", Backspace: "cutWord" } as const)[code as "KeyB"];
    return type ? { type } : null;
  }
  const type = ({ ArrowLeft: "left", ArrowRight: "right", Home: "home", End: "end", Backspace: "backspace", Delete: "delete" } as const)[event.key as "Home"];
  return type ? { type } : null;
}

/** Four command lines to correct, with the number of keys it takes somebody who knows the line editor. */
export function LineDrill() {
  const [round, setRound] = useState(0);
  const [now, setNow] = useState(() => line(DRILLS[0].from));
  const [keys, setKeys] = useState(0);
  const [counts, setCounts] = useState<number[]>([]);
  const field = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const gate = useGate({ hint: "Correct all four lines to continue." });

  const drill = DRILLS[round];
  const par = drill.best.keys.reduce((sum, key) => sum + weight(key), 0);
  const solved = now.text === drill.to;
  const finished = solved && round === DRILLS.length - 1;

  const go = (key: Key) => {
    if (solved) return;
    const next = press(now, key);
    const count = keys + weight(key);
    setNow(next);
    setKeys(count);
    if (next.text === drill.to) {
      setCounts([...counts.slice(0, round), count]);
      if (round === DRILLS.length - 1) gate.pass();
    }
  };
  const load = (index: number) => {
    setRound(index);
    setNow(line(DRILLS[index].from));
    setKeys(0);
    field.current?.focus();
  };

  const before = now.text.slice(0, now.at);
  const under = now.text[now.at] ?? " ";
  const after = now.text.slice(now.at + 1);

  return (
    <section aria-label="Line editing drill" className="not-prose overflow-hidden rounded-xl border-2 border-line bg-surface">
      <div className="flex items-center gap-3 px-5 pt-4 sm:px-6">
        <p className="font-bold">
          <CodeText text={drill.why} />
        </p>
        <ol className="ml-auto flex gap-1.5" aria-label={`Line ${round + 1} of ${DRILLS.length}`}>
          {DRILLS.map((_, i) => (
            <li key={i} className={cn("size-2.5 rounded-full", counts[i] !== undefined ? "bg-green" : i === round ? "bg-accent" : "bg-line-strong")} />
          ))}
        </ol>
      </div>

      <div
        onPointerDown={(event) => {
          event.preventDefault();
          field.current?.focus();
        }}
        className={cn("relative mx-5 mt-3 cursor-text rounded-lg bg-panel px-4 py-3.5 font-mono text-[0.8125rem] leading-relaxed text-panel-ink outline-offset-2 sm:mx-6 sm:text-sm", focused && "outline-3 outline-accent")}
      >
        <p className="break-all whitespace-pre-wrap" aria-hidden>
          <span className="text-panel-cyan">$ </span>
          {before}
          <span className={cn(focused && !solved ? "bg-panel-cyan text-panel" : "outline-1 -outline-offset-1 outline-panel-ink-2")}>{under}</span>
          {after}
        </p>
        <input
          ref={field}
          aria-label={`The command line. It should say: ${drill.to || "nothing"}. It says: ${now.text || "nothing"}`}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value=""
          className="absolute bottom-0 left-0 h-px w-px opacity-0"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (solved && !finished) load(round + 1);
              return;
            }
            const key = read(event);
            if (!key) return;
            event.preventDefault();
            event.stopPropagation();
            go(key);
          }}
          onChange={(event) => event.target.value && go({ type: "text", text: event.target.value })}
        />
      </div>

      <dl className="mx-5 mt-3 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-[0.9375rem] sm:mx-6">
        <dt className="font-bold text-ink-2">It should be</dt>
        <dd className="font-mono text-[0.875rem] leading-relaxed break-all">{drill.to || <span className="font-sans text-ink-2">an empty line</span>}</dd>
        <dt className="font-bold text-ink-2">Keys you pressed</dt>
        <dd className="tabular" aria-live="polite">
          <span className={cn("font-bold", solved && (keys <= par ? "text-green" : "text-ink"))}>{keys}</span>
          <span className="text-ink-3">. It can be done with {par}.</span>
        </dd>
      </dl>

      {solved ? (
        <div className="rise-enter mt-4 border-t-2 border-line bg-green-soft px-5 py-4 sm:px-6">
          <p className="flex items-start gap-2.5 leading-relaxed">
            <Check className="mt-1 size-5 shrink-0 text-green" strokeWidth={3} aria-hidden />
            <span>
              {keys <= par ? "Well done, it does not get any shorter. " : "The line is correct now. There is a shorter way: "}
              <CodeText text={drill.best.say} />
            </span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2 pl-[1.875rem]">
            {!finished && (
              <Button variant="ink" size="sm" onClick={() => load(round + 1)}>
                Next line
              </Button>
            )}
            {keys > par && (
              <Button size="sm" onClick={() => load(round)}>
                <RotateCcw className="size-4" /> Try the shorter way
              </Button>
            )}
            {finished && (
              <Button size="sm" onClick={() => load(0)}>
                Start again
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 border-t-2 border-line px-5 py-4 sm:px-6">
          <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {BUTTONS.map((button) => (
              <li key={button.label}>
                <button
                  type="button"
                  // Keep the cursor, and a phone's keyboard, where they are.
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => {
                    go({ type: button.type });
                    field.current?.focus();
                  }}
                  className="flex w-full flex-col items-start rounded-lg bg-sunken px-3 py-2 text-left transition-colors duration-150 hover:bg-line"
                >
                  <span className="font-mono text-[0.8125rem] font-semibold">{button.label}</span>
                  <span className="text-sm leading-tight text-ink-2">{button.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => load(round)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-ink-2 hover:text-ink">
            <RotateCcw className="size-4" aria-hidden /> Start this line again
          </button>
        </div>
      )}
    </section>
  );
}
