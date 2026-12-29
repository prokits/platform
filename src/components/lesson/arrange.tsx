"use client";

import { Check, ChevronDown, ChevronUp, GripVertical, X } from "lucide-react";
import { Reorder, useDragControls, useReducedMotion } from "motion/react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { useGate, useStepAction, useStepFeedback, useStepStatus } from "./context";
import { Explanation } from "./quiz";
import { shake } from "./shake";

/** A small deterministic hash, so a shuffle is the same on the server and in the browser. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Shuffle indexes 0..n-1 from a seed, never returning them already in order (when n > 1). */
export function shuffled(n: number, seed: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  let s = seed || 1;
  const next = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (n > 1 && order.every((v, i) => v === i)) order.push(order.shift() as number);
  return order;
}

const questionClass = "text-[1.1875rem] font-bold leading-snug text-pretty [&>p]:inline";

// ---------------------------------------------------------------------------------------------------------------------
// Order

export type OrderProps = {
  /** The question. */
  children: ReactNode;
  /** The lines in their correct order. They are shown shuffled. Lines with the same text are interchangeable. */
  lines: string[];
  /** Show the lines as code: monospaced, keeping leading spaces as indentation. */
  code?: boolean;
  /** Shown once the question is settled. */
  explain?: ReactNode;
  /** Shown on the lesson bar after a wrong attempt, instead of the count of misplaced lines. */
  hint?: string;
};

/**
 * Put lines in order: the steps of a loop, or the lines of a short program.
 * Drag a line, or focus its handle and use the arrow keys. After three misses the order is shown.
 *
 *   <Order code lines={["while robot.range() > 0.2:", "    robot.drive(0.25, 0)", "robot.stop()"]} explain="...">
 *     Put the lines in order so the rover stops 20 cm from the wall.
 *   </Order>
 */
export function Order({ children, lines, code = false, explain, hint }: OrderProps) {
  const initial = useMemo(() => shuffled(lines.length, hash(lines.join("\n"))), [lines]);
  const [order, setOrder] = useState<number[]>(initial);
  const [state, setState] = useState<"answering" | "wrong" | "solved">("answering");
  const [marks, setMarks] = useState(false);
  const [misses, setMisses] = useState(0);
  const shaken = useRef<HTMLDivElement>(null);
  const status = useStepStatus();
  const gate = useGate({ hint: "Put the lines in order to continue." });
  const setFeedback = useStepFeedback();
  const onBar = status?.current ?? false;
  const solved = state === "solved";

  const inPlace = (position: number) => lines[order[position]] === lines[position];

  const change = (next: number[]) => {
    if (solved) return;
    setOrder(next);
    setMarks(false);
    if (state === "wrong") {
      setState("answering");
      setFeedback(null);
    }
  };

  const move = (position: number, by: number) => {
    const to = position + by;
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    [next[position], next[to]] = [next[to], next[position]];
    change(next);
  };

  const check = () => {
    if (solved) return;
    const wrong = order.filter((_, i) => !inPlace(i)).length;
    if (wrong === 0) {
      setState("solved");
      setMarks(true);
      setFeedback({ tone: "correct", text: misses === 0 ? "Correct" : "That's it" });
      gate.pass();
      return;
    }
    const n = misses + 1;
    setMisses(n);
    if (n >= 3) {
      setOrder(lines.map((_, i) => i));
      setState("solved");
      setMarks(true);
      setFeedback({ tone: "wrong", text: "Not quite. Here is the order." });
      gate.pass();
      return;
    }
    setState("wrong");
    setMarks(true);
    shake(shaken.current);
    setFeedback({ tone: "wrong", text: hint ?? `${wrong} ${wrong === 1 ? "line is" : "lines are"} in the wrong place. Try again.` });
  };

  useStepAction(onBar && !solved ? { label: "Check answer", disabled: false, onRun: check } : null);

  return (
    <div className="flex flex-col gap-3">
      <div className={questionClass}>{children}</div>
      <div ref={shaken}>
        <Reorder.Group
          axis="y"
          values={order}
          onReorder={change}
          as="div"
          role="list"
          className={cn("flex flex-col gap-2", code && "rounded-lg bg-sunken p-2.5")}
          aria-label="Lines to put in order"
        >
          {order.map((line, position) => (
            <OrderLine
              key={line}
              value={line}
              text={lines[line]}
              code={code}
              locked={solved}
              mark={marks ? (inPlace(position) ? "right" : "wrong") : null}
              position={position}
              count={order.length}
              onMove={(by) => move(position, by)}
            />
          ))}
        </Reorder.Group>
      </div>
      {!onBar && !solved && (
        <div>
          <Button variant="ink" onClick={check}>
            Check answer
          </Button>
        </div>
      )}
      {solved && explain && <Explanation>{typeof explain === "string" ? <CodeText text={explain} /> : explain}</Explanation>}
    </div>
  );
}

export function OrderLine({
  value,
  text,
  code,
  locked,
  mark,
  position,
  count,
  onMove,
  hang,
}: {
  value: number;
  text: string;
  code: boolean;
  locked: boolean;
  mark: "right" | "wrong" | null;
  position: number;
  count: number;
  onMove: (by: number) => void;
  /** Where the later rows of a line that wraps start, in characters from the left. */
  hang?: number;
}) {
  const controls = useDragControls();
  const reduced = useReducedMotion();

  return (
    <Reorder.Item
      value={value}
      as="div"
      role="listitem"
      dragListener={false}
      dragControls={controls}
      drag={locked ? false : "y"}
      layout={reduced ? undefined : "position"}
      transition={{ layout: { duration: 0.18, ease: [0.23, 1, 0.32, 1] } }}
      whileDrag={{ scale: 1.02, zIndex: 2 }}
      // A mouse can drag the whole line. Touch drags by the handle only, so the page can still be scrolled.
      onPointerDown={(event) => {
        if (!locked && event.pointerType === "mouse" && !(event.target as HTMLElement).closest("button")) controls.start(event);
      }}
      className={cn(
        "relative flex min-h-12 items-stretch rounded-md border-2 bg-surface",
        !mark && "border-line-strong",
        mark === "right" && "border-green bg-green-soft",
        mark === "wrong" && "border-red",
        !locked && "cursor-grab active:cursor-grabbing",
        "select-none shadow-[0_2px_0_var(--line-strong)]",
        mark === "right" && "shadow-[0_2px_0_var(--green)]",
        mark === "wrong" && "shadow-[0_2px_0_var(--red)]",
      )}
    >
      <button
        type="button"
        disabled={locked}
        data-enter-passthrough
        aria-label={`Line ${position + 1} of ${count}: ${text.trim()}. Use the arrow keys to move it.`}
        onPointerDown={(event) => {
          if (!locked) controls.start(event);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp") {
            event.preventDefault();
            onMove(-1);
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            onMove(1);
          }
        }}
        className="flex w-11 shrink-0 touch-none items-center justify-center rounded-l-md text-ink-4 transition-colors duration-150 hover:text-ink-2 disabled:text-ink-4"
      >
        {mark === "right" ? (
          <Check className="size-[1.125rem] text-green" strokeWidth={3} />
        ) : mark === "wrong" ? (
          <X className="size-[1.125rem] text-red" strokeWidth={2.75} />
        ) : (
          <GripVertical className="size-[1.125rem]" strokeWidth={2.25} />
        )}
      </button>
      <span
        className={cn(
          "flex min-w-0 flex-1 items-center py-2.5 pr-2",
          code ? "overflow-x-auto font-mono text-[0.9375rem] whitespace-pre" : "text-[1.0625rem] font-medium leading-snug",
        )}
        style={hang === undefined ? undefined : { paddingLeft: `${hang}ch`, textIndent: `-${hang}ch` }}
      >
        {text}
      </span>
      {!locked && (
        <span className="flex shrink-0 items-center pr-1.5">
          <MoveButton label="Move up" disabled={position === 0} onClick={() => onMove(-1)}>
            <ChevronUp className="size-4" strokeWidth={2.5} />
          </MoveButton>
          <MoveButton label="Move down" disabled={position === count - 1} onClick={() => onMove(1)}>
            <ChevronDown className="size-4" strokeWidth={2.5} />
          </MoveButton>
        </span>
      )}
    </Reorder.Item>
  );
}

function MoveButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      data-enter-passthrough
      tabIndex={-1}
      onClick={onClick}
      className="inline-flex size-8 items-center justify-center rounded-sm text-ink-3 transition-[background-color,color,transform] duration-150 ease-out hover:bg-sunken hover:text-ink active:scale-[0.92] disabled:pointer-events-none disabled:text-line-strong"
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Sort

export type SortItem = { text: string; bucket: string };

export type SortProps = {
  /** The question. */
  children: ReactNode;
  /** The groups to sort into, in display order. Two to four work well. */
  buckets: string[];
  /** The things to sort, each with the name of the bucket it belongs in. */
  items: SortItem[];
  /** Shown once the question is settled. */
  explain?: ReactNode;
};

/**
 * Sort things into groups. The learner picks an item, then picks the group it belongs in.
 * Wrong items go back to the tray. After three misses the answer is shown.
 *
 *   <Sort buckets={["Senses", "Acts"]} items={[{ text: "Bump switch", bucket: "Senses" }, { text: "Motor", bucket: "Acts" }]}>
 *     Sort each part by its job.
 *   </Sort>
 */
export function Sort({ children, buckets, items, explain }: SortProps) {
  const display = useMemo(() => shuffled(items.length, hash(items.map((i) => i.text).join("\n"))), [items]);
  const [placed, setPlaced] = useState<Record<number, string>>({});
  const [picked, setPicked] = useState<number | null>(null);
  const [rejected, setRejected] = useState<ReadonlySet<number>>(new Set());
  const [state, setState] = useState<"answering" | "wrong" | "solved">("answering");
  const [misses, setMisses] = useState(0);
  const shaken = useRef<HTMLDivElement>(null);
  const status = useStepStatus();
  const gate = useGate({ hint: "Sort every item to continue." });
  const setFeedback = useStepFeedback();
  const onBar = status?.current ?? false;
  const solved = state === "solved";

  const tray = display.filter((i) => placed[i] === undefined);
  const allPlaced = tray.length === 0;

  const clearWrong = () => {
    if (state === "wrong") {
      setState("answering");
      setFeedback(null);
    }
  };

  const pick = (index: number) => {
    if (solved) return;
    clearWrong();
    setPicked((current) => (current === index ? null : index));
  };

  const place = (bucket: string) => {
    if (solved || picked === null) return;
    clearWrong();
    setPlaced((current) => ({ ...current, [picked]: bucket }));
    setRejected((current) => {
      if (!current.has(picked)) return current;
      const next = new Set(current);
      next.delete(picked);
      return next;
    });
    // Move on to the next thing in the tray, so sorting is one tap per item after the first.
    const rest = tray.filter((i) => i !== picked);
    setPicked(rest.length > 0 ? rest[0] : null);
  };

  const takeBack = (index: number) => {
    if (solved) return;
    clearWrong();
    setPlaced((current) => {
      const next = { ...current };
      delete next[index];
      return next;
    });
    setPicked(index);
  };

  const check = () => {
    if (solved || !allPlaced) return;
    const wrong = items.map((_, i) => i).filter((i) => placed[i] !== items[i].bucket);
    if (wrong.length === 0) {
      setState("solved");
      setFeedback({ tone: "correct", text: misses === 0 ? "Correct" : "That's it" });
      gate.pass();
      return;
    }
    const n = misses + 1;
    setMisses(n);
    if (n >= 3) {
      setPlaced(Object.fromEntries(items.map((item, i) => [i, item.bucket])));
      setPicked(null);
      setState("solved");
      setFeedback({ tone: "wrong", text: "Not quite. Here is the answer." });
      gate.pass();
      return;
    }
    // Send the wrong ones back to the tray and keep the right ones where they are.
    setPlaced((current) => {
      const next = { ...current };
      for (const i of wrong) delete next[i];
      return next;
    });
    setRejected(new Set(wrong));
    setPicked(wrong[0]);
    setState("wrong");
    shake(shaken.current);
    setFeedback({ tone: "wrong", text: `${wrong.length} ${wrong.length === 1 ? "is" : "are"} in the wrong group. Try ${wrong.length === 1 ? "it" : "them"} again.` });
  };

  useStepAction(onBar && !solved ? { label: "Check answer", disabled: !allPlaced, onRun: check } : null);

  return (
    <div className="flex flex-col gap-3">
      <div className={questionClass}>{children}</div>

      <div
        ref={shaken}
        className={cn("flex min-h-[4.25rem] flex-wrap items-center gap-2 rounded-lg border-2 border-dashed border-line-strong p-2.5", tray.length === 0 && "justify-center")}
        role="group"
        aria-label="Items to sort"
      >
        {tray.length === 0 ? (
          <p className="text-[0.9375rem] font-medium text-ink-3">{solved ? "All sorted." : "All placed. Tap an item to move it again."}</p>
        ) : (
          tray.map((i) => (
            <Chip key={i} selected={picked === i} flagged={rejected.has(i)} onClick={() => pick(i)}>
              {items[i].text}
            </Chip>
          ))
        )}
      </div>

      <div className={cn("grid gap-2.5", buckets.length === 2 ? "sm:grid-cols-2" : buckets.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {buckets.map((bucket) => {
          const inside = display.filter((i) => placed[i] === bucket);
          const armed = picked !== null && !solved;
          return (
            <div
              key={bucket}
              className={cn(
                "flex min-h-28 flex-col rounded-lg border-2 bg-sunken transition-colors duration-150",
                armed ? "border-accent" : "border-transparent",
              )}
            >
              <button
                type="button"
                disabled={!armed}
                data-enter-passthrough
                onClick={() => place(bucket)}
                aria-label={armed ? `Put "${items[picked as number].text}" in ${bucket}` : bucket}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-t-[calc(var(--radius-lg)-2px)] px-3.5 pt-3 pb-2 text-left text-[0.9375rem] font-bold",
                  armed ? "cursor-pointer text-accent" : "cursor-default text-ink-2",
                )}
              >
                <span>{bucket}</span>
                {armed && <span className="shrink-0 text-xs font-semibold whitespace-nowrap">Place here</span>}
              </button>
              <div
                className="flex flex-1 flex-wrap content-start gap-2 px-2.5 pb-2.5"
                // The whole bucket is a target, not only its heading.
                onClick={(event) => {
                  if (event.target === event.currentTarget) place(bucket);
                }}
              >
                {inside.map((i) => (
                  <Chip key={i} placed solved={solved} onClick={() => takeBack(i)}>
                    {items[i].text}
                  </Chip>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {!onBar && !solved && (
        <div>
          <Button variant="ink" disabled={!allPlaced} onClick={check}>
            Check answer
          </Button>
        </div>
      )}
      {solved && explain && <Explanation>{typeof explain === "string" ? <CodeText text={explain} /> : explain}</Explanation>}
    </div>
  );
}

function Chip({
  children,
  selected,
  flagged,
  placed,
  solved,
  onClick,
}: {
  children: ReactNode;
  selected?: boolean;
  /** Was in the wrong group on the last check. */
  flagged?: boolean;
  placed?: boolean;
  solved?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-enter-passthrough
      disabled={solved}
      aria-pressed={placed ? undefined : selected}
      onClick={onClick}
      className={cn(
        "pressable inline-flex min-h-10 items-center gap-1.5 rounded-md border-2 bg-surface px-3 py-1.5 text-left text-[0.9375rem] font-semibold leading-snug [--edge-depth:2px]",
        !selected && !flagged && !solved && "border-line-strong",
        selected && "border-accent bg-accent-soft [--edge:var(--accent)]",
        flagged && !selected && "border-red [--edge:var(--red)]",
        solved && "cursor-default border-green bg-green-soft !shadow-[0_2px_0_var(--green)]",
      )}
    >
      {solved && <Check className="size-3.5 shrink-0 text-green" strokeWidth={3.25} />}
      {children}
    </button>
  );
}
