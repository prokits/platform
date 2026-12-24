"use client";

import { CircleCheck, CircleX, Flag, TriangleAlert, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { CodeText } from "./inline";
import { CHURN_NOTE, type LogRow, churning, rowKey, shownValue } from "./log";

/** How tall the log is under the code, px: its bar and three rows, with the rest a scroll away. */
export const LOG_HEIGHT = 156;

/**
 * The run log under the code: one row per run, newest first, with the values the learner is tuning and how the run
 * did. Tapping a row puts its values back into the program. A fixed height, so a new row moves nothing.
 */
export function RunLog({
  rows,
  names,
  onRestore,
  current,
  className,
}: {
  rows: readonly LogRow[];
  /** The logged variables, in the order the lab names them. */
  names: readonly string[];
  /** Put a row's values back into the program. Left out where the code cannot be changed. */
  onRestore?: (row: LogRow) => void;
  /** The values the program has now, as text: the row that matches them is marked. */
  current?: string;
  className?: string;
}) {
  const churn = churning(rows, names);
  return (
    <div className={cn("flex min-h-0 flex-col border-t border-line bg-surface", className)} data-lab-log={rows.length}>
      <div className="flex h-9 shrink-0 items-center gap-3 border-b border-line px-3">
        <span className="whitespace-nowrap text-[0.8125rem] font-bold text-ink">Run log</span>
        {churn ? (
          <span className="fade-enter flex min-w-0 items-center gap-1.5 text-[0.8125rem] font-semibold text-ink" role="status" data-lab-log-note>
            <TriangleAlert className="size-3.5 shrink-0 text-orange" strokeWidth={2.5} />
            <span className="truncate">{CHURN_NOTE}</span>
          </span>
        ) : (
          rows.length > 0 && onRestore && <span className="truncate text-xs font-medium text-ink-3">Tap a row to put its numbers back in the code.</span>
        )}
      </div>
      <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto py-1" role={rows.length > 0 ? "list" : undefined} aria-label={rows.length > 0 ? "Earlier runs, newest first" : undefined} tabIndex={rows.length > 3 ? 0 : undefined}>
        {rows.length === 0 && (
          <div className="px-3 py-1.5 text-[0.8125rem] leading-snug text-ink-3">
            Each run adds a row here: <CodeText text={names.map((name) => `\`${name}\``).join(", ")} /> and how the run did.
          </div>
        )}
        {rows.map((row, i) => {
          const values = names.filter((name) => row.values[name] !== undefined).map((name) => `${name} ${shownValue(row.values[name])}`);
          const key = rowKey(row, names);
          const now = current !== undefined && key === current;
          const body = (
            <>
              <span className="flex shrink-0 items-center gap-1.5">
                {names.map((name) =>
                  row.values[name] === undefined ? null : (
                    <span key={name} className={cn("tabular whitespace-nowrap rounded-xs px-1.5 py-0.5 font-mono text-xs font-medium", now ? "bg-accent-soft text-ink" : "bg-sunken text-ink-2")}>
                      {name} <span className="font-bold text-ink">{shownValue(row.values[name])}</span>
                    </span>
                  ),
                )}
              </span>
              <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
                {row.results.length === 0 && <span className="text-xs font-semibold text-red">Stopped by an error</span>}
                {row.results.map((result, k) => (
                  <span key={k} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-ink-2" data-log-result={result.pass ? "pass" : "fail"}>
                    {result.pass ? <CircleCheck className="size-3.5 shrink-0 text-green" strokeWidth={2.5} aria-label="Passed:" /> : <CircleX className="size-3.5 shrink-0 text-red" strokeWidth={2.5} aria-label="Not passed:" />}
                    {result.text}
                  </span>
                ))}
                {(row.world || row.run === "project") && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-ink-3">
                    {row.run === "project" && <Flag className="size-3 shrink-0" strokeWidth={2.5} aria-hidden />}
                    {row.world}
                  </span>
                )}
              </span>
              {onRestore && <Undo2 className="ml-auto size-3.5 shrink-0 text-ink-4 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100" strokeWidth={2.5} aria-hidden />}
            </>
          );
          const rowClass = "group flex w-full items-start gap-2.5 px-3 py-1.5 text-left";
          return (
            <div key={`${rows.length - i}:${key}`} role="listitem" className={cn(i === 0 && "fade-enter")} data-log-row data-log-passed={row.passed ? "true" : "false"} data-log-current={now ? "true" : undefined}>
              {onRestore ? (
                <button type="button" onClick={() => onRestore(row)} aria-label={`Put ${values.join(", ")} back in the code`} className={cn(rowClass, "transition-colors duration-150 hover:bg-sunken active:bg-line")}>
                  {body}
                </button>
              ) : (
                <div className={rowClass}>{body}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
