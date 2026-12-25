"use client";

import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { type Call, type CallOption, type Course, type Race, STALL_TORQUE, fastest, race, ratioName } from "./gear-race-model";

type Cell = { text: string; tone?: "red" | "green" };
type Row = { label: string; unit: string; cell: (run: Race, best: boolean) => Cell };

const seconds = (value: number | null): string => (value === null ? "–" : fmt(value, 1));
/** The stretch the lesson is about: the ramp if the course has one. */
const climb = (run: Race) => run.ramp ?? run.flat;

const TOTAL: Row = { label: "Total", unit: "s", cell: (run, best) => ({ text: seconds(run.total), tone: best ? "green" : undefined }) };
const LOAD: Row = { label: "Load", unit: "N·m", cell: (run) => ({ text: fmt(climb(run).motorTorque, 3), tone: climb(run).motorTorque >= STALL_TORQUE ? "red" : undefined }) };

function rowsFor(course: Course, power: boolean): Row[] {
  if (power) {
    return [
      TOTAL,
      { label: "Motor", unit: "W", cell: (run) => ({ text: fmt(climb(run).motorPower, 3) }) },
      { label: "Wheel", unit: "W", cell: (run) => ({ text: fmt(climb(run).wheelPower, 3) }) },
    ];
  }
  if (course.ramp === 0) return [TOTAL, LOAD];
  return [
    { label: "Flat", unit: "s", cell: (run) => ({ text: seconds(run.flatTime) }) },
    { label: "Ramp", unit: "s", cell: (run) => (run.stalled ? { text: "Stalled", tone: "red" } : { text: seconds(run.rampTime) }) },
    TOTAL,
    LOAD,
  ];
}

export type ScoreboardProps = {
  course: Course;
  ratios: number[];
  selected: number;
  onSelect: (ratio: number) => void;
  /** Ratios that have been raced on this course. */
  raced: number[];
  /** A race is running: the ratio cannot be changed. */
  busy: boolean;
  /** Show power in place of the times for each stretch. */
  power: boolean;
};

/**
 * The gear picker and the results in one table: each column is a ratio, its heading the button that picks it,
 * and its cells fill in once that ratio has been raced. So every result stays in view beside the others.
 */
export function Scoreboard({ course, ratios, selected, onSelect, raced, busy, power }: ScoreboardProps) {
  const best = fastest(raced, course);
  const rows = rowsFor(course, power);
  return (
    <div role="table" aria-label={`Results on the course "${course.name}". Each column is a gear ratio.`} className="grid gap-x-1 text-center" style={{ gridTemplateColumns: `minmax(4.5rem, 0.9fr) repeat(${ratios.length}, minmax(0, 1fr))` }}>
      <div role="row" className="contents">
        <span role="columnheader" className="sr-only">
          Gear ratio
        </span>
        <span aria-hidden />
        {ratios.map((ratio) => {
          const on = ratio === selected;
          return (
            <div key={ratio} role="columnheader" className="pb-2">
              <button
                type="button"
                aria-pressed={on}
                disabled={busy}
                data-enter-passthrough
                onClick={() => onSelect(ratio)}
                className={cn(
                  "pressable tabular h-10 w-full rounded-md border-2 text-sm font-bold [--edge-depth:2px] disabled:pointer-events-none",
                  on ? "border-accent bg-accent-soft text-accent [--edge:var(--accent)]" : "border-line-strong bg-surface text-ink [--edge:var(--line-strong)] hover:bg-sunken",
                  busy && !on && "text-ink-4",
                )}
              >
                {ratioName(ratio)}
              </button>
            </div>
          );
        })}
      </div>
      {rows.map((row, r) => (
        <div key={row.label} role="row" className="contents">
          <div role="rowheader" className="whitespace-nowrap py-0.5 text-left text-xs font-semibold leading-5 text-ink-2">
            {row.label} <span className="font-medium text-ink-3">({row.unit})</span>
          </div>
          {ratios.map((ratio) => {
            const cell = raced.includes(ratio) ? row.cell(race(ratio, course), ratio === best) : null;
            return (
              <div
                key={ratio}
                role="cell"
                className={cn(
                  "tabular py-0.5 text-[0.8125rem] font-semibold leading-5",
                  ratio === selected && "bg-accent-soft",
                  ratio === selected && r === 0 && "rounded-t-md",
                  ratio === selected && r === rows.length - 1 && "rounded-b-md",
                  !cell && "text-ink-3",
                  cell?.tone === "red" && "font-bold text-red",
                  cell?.tone === "green" && "font-bold text-green",
                  cell && !cell.tone && "text-ink",
                  cell?.text === "Stalled" && "text-xs",
                )}
              >
                {cell ? cell.text : "·"}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export type CallRowProps = {
  /** The line above the buttons: a prompt before a race, the verdict after one. */
  line: string;
  /** How the learner's call turned out, once the race is over. */
  right: boolean | null;
  options: CallOption[];
  /** The call made for the race that is running or has just run. */
  chosen: Call | null;
  busy: boolean;
  /** Not yet: a prediction further up the step has to be locked in first. */
  locked: boolean;
  onCall: (call: Call | null) => void;
};

/** The prompt, and one button for each thing the learner can say will happen. Pressing one starts the race. */
export function CallRow({ line, right, options, chosen, busy, locked, onCall }: CallRowProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <p role="status" className="min-h-10 flex-1 content-center text-pretty text-sm leading-5 text-ink-2 sm:min-h-11">
        {right !== null && <span className={cn("font-bold", right ? "text-green" : "text-ink")}>{right ? "You called it. " : "Not this time. "}</span>}
        {line}
      </p>
      <div className="flex shrink-0 gap-2">
        {options.map((option) => (
          <Button
            key={option.label}
            variant={options.length === 1 ? "primary" : "secondary"}
            disabled={busy || locked}
            data-enter-passthrough
            className={cn("flex-1 px-3 text-sm sm:flex-none sm:px-4", options.length === 1 && "sm:min-w-32", busy && option.call !== null && option.call === chosen && "border-accent bg-accent-soft !text-accent")}
            onClick={() => onCall(option.call)}
          >
            {options.length === 1 && <Play aria-hidden className="size-4" strokeWidth={2.5} />}
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
