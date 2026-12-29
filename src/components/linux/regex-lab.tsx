"use client";

import { type ReactNode, useState } from "react";
import { Stage } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { useMachine } from "@/lib/machine/machine";
import { explain, grepInput, grepQuery, readMatches, readings, type Syntax } from "./room/grep";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

type Props = { pattern?: string; syntax?: Syntax; file?: string; lines?: string[]; goal?: string; goalText?: string; gate?: boolean };
type Matches = ReturnType<typeof readMatches>;

// Captured on gull with grep -Enbo 34, awk -F, '$3 >= 34' and grep -hc 34 *.csv.
const recorded = ["6154", readings.join("\n"), "2:" + readings[1] + "\n4:" + readings[3], "2:67:34\n4:185:34", "4\n5\n6", ""].join("\0");

// A match can start inside a field and end several fields later. Keep each
// field and its comma together, independently of the match boundaries.
function fields(parts: string[]) {
  const cells: ReactNode[][] = [[]];
  parts.forEach((part, i) => {
    const chunks = part.split(/(?<=,)/);
    chunks.forEach((chunk, j) => {
      const cell = cells[cells.length - 1];
      if (i % 2) {
        cell.push(
          <mark className="bg-[var(--lamp-light)] font-bold text-panel selection:bg-panel selection:text-panel-ink" key={i}>
            {j === 0 && <span className="sr-only select-none">Start of match. </span>}
            {chunk}
            {j === chunks.length - 1 && <span className="sr-only select-none"> End of match.</span>}
          </mark>,
        );
      } else cell.push(chunk);
      if (chunk.endsWith(",")) cells.push([]);
    });
  });
  return cells.map((cell, i) => (
    <span key={i} className="inline-block whitespace-pre">
      {cell}
    </span>
  ));
}

function Sample({ row, goal, index }: { row: Matches["rows"][number]; goal: boolean; index: number }) {
  const { matched, wanted, parts } = row;
  const wrong = goal && matched !== wanted;
  const label = wrong ? (matched ? "Extra" : "Missed") : matched ? "Match" : "No match";
  return (
    <li className="flex gap-2.5 border-t border-line py-2.5 first:border-t-0">
      <span
        className={`mt-0.5 w-[4.25rem] shrink-0 self-start rounded-sm py-1 text-center text-xs font-bold ${wrong ? "bg-red-soft text-red" : matched ? "bg-green-soft text-green" : "bg-sunken text-ink-2"}`}
      >
        <span className="sr-only">Line {index + 1}. </span>
        {label}
      </span>
      <code className="min-w-0 overflow-x-auto font-mono text-xs leading-5">
        {fields(parts)}
        {matched && parts.length === 1 && <span className="ml-1 font-sans text-xs font-semibold text-ink-2">Empty match</span>}
      </code>
    </li>
  );
}

function decode(text: string) {
  try {
    return { value: readMatches(text) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "The search failed." };
  }
}

export function RegexLab({ pattern = "34", syntax = "extended", file, lines, goal, goalText, gate = false }: Props) {
  const [expression, setExpression] = useState(pattern);
  const [kind, setKind] = useState(syntax);
  const { phase } = useMachine();
  const offline = phase !== "ready";
  const input = grepInput(expression, kind, goal, file, lines);
  const { ref, text } = useReading(grepQuery, input, "search");
  const patternShown = offline ? "34" : expression;
  const syntaxShown = offline ? "extended" : kind;
  // A pasted pattern can otherwise create thousands of explanation nodes.
  const help = patternShown.length <= 256 ? explain(patternShown, syntaxShown) : [];
  const waiting = !offline && text === undefined;
  const { value, error } = waiting ? {} : decode(offline ? recorded : text!);
  const goalShown = offline ? "$3 >= 34" : goal;
  const rows = value?.rows ?? [];
  const matched = rows.filter((r) => r.matched).length;
  const missed = rows.filter((r) => r.wanted && !r.matched).length;
  const extra = rows.filter((r) => !r.wanted && r.matched).length;
  const changed = expression !== pattern || kind !== syntax;
  const done = Boolean(!offline && value && changed && (goal ? !missed && !extra : matched > 0));

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      {gate && (
        <Gate done={done} hint={goal ? "Change the pattern until there is no missed line and no extra line." : "Change the pattern so that it matches at least one of the lines."} />
      )}
      <Stage
        title="Try a pattern"
        className={labControls}
        aspect="auto"
        onReset={() => {
          setKind(syntax);
          setExpression(pattern);
        }}
        status={
          offline
            ? { tone: "ink", text: "Recorded example" }
            : waiting
              ? { tone: "ink", text: "Searching" }
              : done && goal
                ? { tone: "green", text: "Exactly right" }
                : null
        }
        caption={
          <>
            {phase === "failed" && `${machineFailed} `}
            The number at the top counts the lines in all daily files.{" "}
            {offline || (!file && !lines) ? (
              "The lines below it are from 8 December 2026."
            ) : file ? (
              <>
                The lines below it are the first ones of <code className="break-all">{file}</code>.
              </>
            ) : (
              "The lines below it are examples."
            )}
          </>
        }
      >
        <div className="grid grid-cols-1 gap-2.5 border-b-2 border-line bg-surface px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code className="font-mono text-sm font-bold">{syntaxShown === "extended" ? "grep -E" : "grep"}</code>
            <Segmented<Syntax>
              size="sm"
              aria-label="Pattern syntax"
              value={syntaxShown}
              onChange={setKind}
              options={[
                { value: "extended", label: "Extended", disabled: offline },
                { value: "basic", label: "Basic", disabled: offline },
              ]}
            />
          </div>
          <input
            className="min-w-0 w-full rounded-md border-2 border-line-strong bg-bg px-3 py-2.5 font-mono text-base font-semibold"
            aria-label="Pattern"
            aria-invalid={error?.startsWith("grep:") || undefined}
            value={patternShown}
            onChange={(e) => setExpression(e.target.value)}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            disabled={offline}
          />
          {!patternShown && <p className="text-sm font-semibold">The pattern is empty. An empty pattern matches every line.</p>}
          {help.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] font-semibold text-ink-2">
              {help.slice(0, 4).map(({ token, meaning }, i) => (
                <span className="min-w-0 [overflow-wrap:anywhere]" key={i}>
                  <code className="rounded-xs bg-accent-soft px-1 py-0.5 font-mono font-bold text-accent">{token}</code> {meaning}
                </span>
              ))}
              {help.length > 4 && (
                <details className="w-full">
                  <summary className="min-h-10 cursor-pointer py-2.5 font-bold text-accent">Show the other parts of the pattern</summary>
                  {help.slice(4).map(({ token, meaning }, i) => (
                    <div className="mt-1 [overflow-wrap:anywhere]" key={i}>
                      <code className="font-mono">{token}</code> {meaning}
                    </div>
                  ))}
                </details>
              )}
            </div>
          )}
        </div>
        {waiting ? (
          <p className="min-h-56 px-4 py-6 text-sm font-semibold" role="status">
            Searching the daily files.
          </p>
        ) : error ? (
          <div className="px-4 py-5 text-sm font-semibold" role="alert">
            <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] text-red">{error}</pre>
            {error.startsWith("grep:") && <p className="mt-1"><code>grep</code> cannot understand this pattern. Check that every bracket is closed, and that you have chosen the right form, Extended or Basic.</p>}
          </div>
        ) : (
          value && (
            <div className="pb-5">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pt-4 text-sm font-bold" role="status">
                <span className="tabular">
                  <span className="display-sm text-xl">{value.count.toLocaleString("en-GB")}</span> {value.count === 1 ? "line" : "lines"} in the daily
                  files
                </span>
                <span className="tabular">
                  {matched} of the {rows.length} lines below
                </span>
              </div>
              <div className="mx-3 mt-3 rounded-lg bg-raised px-3 py-1 shadow-[0_5px_0_var(--mat-edge),0_9px_0_var(--scene-shadow)]">
                {goalShown && (
                  <div className="flex flex-wrap justify-between gap-1 border-b border-line py-2 text-[13px] font-bold">
                    <span>
                      Goal: {goalText ?? <code className="break-all font-mono">{goalShown}</code>}
                    </span>
                    <span className={missed + extra ? "text-red" : "text-green"}>
                      {missed} missed, {extra} extra
                    </span>
                  </div>
                )}
                <ol>
                  {rows.map((row, i) => (
                    <Sample row={row} goal={!!goalShown} index={i} key={i} />
                  ))}
                </ol>
              </div>
            </div>
          )
        )}
      </Stage>
    </div>
  );
}
