"use client";

import { pythonLanguage } from "@codemirror/lang-python";
import { highlightCode, tagHighlighter } from "@lezer/highlight";
import { type CSSProperties, type ReactNode, type Ref, useImperativeHandle, useMemo, useRef } from "react";
import { cn } from "@/lib/cn";
import { findBlanks } from "@/lib/python";
import { HIGHLIGHT_RULES } from "./editor";

/** The editor's colours, by rule number, for code that is drawn without an editor. */
const highlighter = tagHighlighter(HIGHLIGHT_RULES.map((rule, i) => ({ tag: rule.tag, class: `r${i}` })));
const styleOf = (classes: string): CSSProperties | undefined => {
  const rule = HIGHLIGHT_RULES[Number(/r(\d+)/.exec(classes)?.[1] ?? -1)];
  return rule ? { color: rule.color, fontStyle: rule.fontStyle } : undefined;
};

type Piece = { text: string; style?: CSSProperties } | { blank: number };

/** The program as lines of coloured pieces, with each blank as a piece of its own. */
function layOut(code: string): Piece[][] {
  const blanks = findBlanks(code);
  const lines: Piece[][] = [[]];
  let at = 0;
  let next = 0;
  const put = (text: string, classes: string) => {
    let from = at;
    const to = at + text.length;
    at = to;
    const style = styleOf(classes);
    while (from < to) {
      const blank = blanks[next];
      if (!blank || blank.from >= to) {
        lines[lines.length - 1].push({ text: code.slice(from, to), style });
        return;
      }
      if (blank.from > from) lines[lines.length - 1].push({ text: code.slice(from, blank.from), style });
      lines[lines.length - 1].push({ blank: blank.index });
      from = Math.max(from, blank.to);
      next += 1;
    }
  };
  highlightCode(code, pythonLanguage.parser.parse(code), highlighter, put, () => {
    at += 1;
    lines.push([]);
  });
  // A program ends with a newline; the empty line after it is not a line of code.
  if (lines.length > 1 && lines[lines.length - 1].length === 0) lines.pop();
  return lines;
}

export type StaticCodeHandle = {
  /** Put the cursor in a blank's field and bring it into view. */
  focusBlank: (index: number) => void;
};

export type StaticCodeProps = {
  code: string;
  /** What has been written into each blank so far, by blank number. */
  fills: readonly string[];
  /** Things to pick from for each blank, by blank number. A blank without any gets a field to type in. */
  choices?: readonly (readonly string[])[];
  onFill: (index: number, value: string) => void;
  /** 1-based line to mark as the place the last run stopped. */
  errorLine?: number;
  label: string;
  ref?: Ref<StaticCodeHandle>;
  className?: string;
};

const fieldClass =
  "mx-0.5 h-11 rounded-md border-2 border-accent bg-accent-soft px-2 font-mono text-[0.9375rem] font-medium text-ink outline-none " +
  "focus-visible:shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent)]";

/**
 * A program to read, not to edit: the phone's view of a lab. Coloured like the editor, with line numbers.
 * The one thing that can change is a blank: each `___` is a field, or a list to pick from when the lab gives choices.
 */
export function StaticCode({ code, fills, choices, onFill, errorLine, label, ref, className }: StaticCodeProps) {
  const lines = useMemo(() => layOut(code), [code]);
  const root = useRef<HTMLDivElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      focusBlank: (index) => {
        const field = root.current?.querySelector<HTMLElement>(`[data-blank="${index}"]`);
        field?.scrollIntoView({ block: "nearest", inline: "nearest" });
        field?.focus();
      },
    }),
    [],
  );

  const field = (index: number): ReactNode => {
    const value = fills[index] ?? "";
    const options = choices?.[index];
    const name = `Blank ${index + 1}`;
    if (options && options.length > 0) {
      return (
        <select key={`blank-${index}`} data-blank={index} aria-label={name} value={value} onChange={(event) => onFill(index, event.target.value)} className={cn(fieldClass, "min-w-[3.25rem] appearance-none px-1.5 text-center")}>
          <option value="">___</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        key={`blank-${index}`}
        data-blank={index}
        aria-label={name}
        value={value}
        onChange={(event) => onFill(index, event.target.value)}
        placeholder="___"
        size={Math.max(4, value.length + 1)}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        className={cn(fieldClass, "text-center placeholder:text-ink-3")}
      />
    );
  };

  return (
    <div ref={root} className={cn("relative min-h-0 min-w-0", className)}>
      <div className="scroll-quiet absolute inset-0 overflow-auto py-3 font-mono text-[0.84375rem] leading-[1.7] text-ink" role="group" aria-label={label} tabIndex={0} data-lab-static-code>
        <div className="min-w-max">
          {lines.map((pieces, i) => {
            const hasField = pieces.some((piece) => "blank" in piece);
            return (
              <div key={i} className={cn("flex items-center", i + 1 === errorLine && "bg-red-soft", hasField && "py-1")}>
                <span className={cn("tabular w-[3.1em] shrink-0 select-none pr-2.5 text-right", i + 1 === errorLine ? "font-semibold text-red" : "text-ink-3")} aria-hidden>
                  {i + 1}
                </span>
                <span className="whitespace-pre pl-1.5 pr-4">
                  {pieces.length === 0
                    ? " "
                    : pieces.map((piece, k) =>
                        "blank" in piece ? (
                          field(piece.blank)
                        ) : (
                          <span key={k} style={piece.style}>
                            {piece.text}
                          </span>
                        ),
                      )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Code to read, in the flow of the page: coloured like the editor, with line numbers, as tall as its lines. */
export function CodeLines({ code, label, errorLine, className }: { code: string; label: string; errorLine?: number; className?: string }) {
  const lines = useMemo(() => layOut(code), [code]);
  return (
    <div className={cn("scroll-quiet overflow-x-auto py-2 font-mono text-[0.84375rem] leading-[1.7] text-ink", className)} role="group" aria-label={label} tabIndex={0} data-code-lines>
      <div className="min-w-max">
        {lines.map((pieces, i) => (
          <div key={i} className={cn("flex", i + 1 === errorLine && "bg-red-soft")}>
            <span className={cn("tabular w-[3.1em] shrink-0 select-none pr-2.5 text-right", i + 1 === errorLine ? "font-semibold text-red" : "text-ink-3")} aria-hidden>
              {i + 1}
            </span>
            <span className="whitespace-pre pl-1.5 pr-4">
              {pieces.length === 0
                ? " "
                : pieces.map((piece, k) =>
                    "blank" in piece ? (
                      "___"
                    ) : (
                      <span key={k} style={piece.style}>
                        {piece.text}
                      </span>
                    ),
                  )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
