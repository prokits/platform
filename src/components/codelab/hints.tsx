"use client";

import { Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeText } from "./inline";

/**
 * The lab's hints, opened one at a time. Asking for one is free: it does not count against the learner and it
 * never closes again, so the first hint is still there to read beside the third.
 */
export function Hints({ hints, open, onOpen }: { hints: string[]; open: number; onOpen: () => void }) {
  const shown = hints.slice(0, Math.min(open, hints.length));
  const left = hints.length - shown.length;
  return (
    <div className="flex flex-col gap-2" data-lab-hints={shown.length}>
      {shown.length > 0 && (
        <div className="flex flex-col gap-2" aria-live="polite">
          {shown.map((hint, i) => (
            <div key={i} className="fade-enter flex gap-3 rounded-lg bg-sunken px-3.5 py-2.5 text-[0.9375rem] leading-normal text-ink" data-lab-hint>
              <span className="tabular shrink-0 whitespace-nowrap font-bold text-ink-2">Hint {i + 1}</span>
              <span className="min-w-0">
                {/* The hint's own grey is the grey code gets elsewhere: a box here would only show as a gap before a full stop. */}
                <CodeText text={hint} inherit />
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1">
        {left > 0 && (
          <Button size="sm" onClick={onOpen} data-lab-hint-button>
            <Lightbulb className="size-4" strokeWidth={2.25} />
            {shown.length === 0 ? "Hint" : "Another hint"}
          </Button>
        )}
        <span className="text-[0.8125rem] font-medium text-ink-3">
          {shown.length === 0
            ? hints.length === 1
              ? "There is one hint if you get stuck."
              : `There are ${hints.length} hints if you get stuck. They start small.`
            : left === 0
              ? hints.length === 1
                ? "That is the only hint."
                : "That is the last hint."
              : `${shown.length} of ${hints.length} showing`}
        </span>
      </div>
    </div>
  );
}
