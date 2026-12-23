"use client";

import { Circle, CircleCheck, CircleX } from "lucide-react";
import { cn } from "@/lib/cn";
import type { LabWorld, RunOutcome } from "@/lib/python";
import { type LabController, useLab } from "./controller";

/** Why a world did not pass, in one line: its error, or the first check that failed. */
function reason(outcome: RunOutcome | null | undefined): string {
  if (!outcome) return "";
  if (outcome.error) return outcome.error.title;
  return outcome.checks.find((check) => !check.pass)?.message ?? "";
}

/**
 * One chip for each world the program runs in. A chip shows whether the program passed there, and choosing
 * it puts that world in the picture: its scene before a run, its replay afterwards.
 * One row that scrolls sideways when the chips do not fit, so its height never changes.
 */
export function VariantChips({ lab, worlds }: { lab: LabController; worlds: LabWorld[] }) {
  const shown = useLab(lab, (l) => l.shown);
  const verdicts = useLab(lab, (l) => l.verdicts);
  return (
    <div className="scroll-quiet flex h-11 shrink-0 items-center gap-1.5 overflow-x-auto border-t border-line bg-surface px-3" role="group" aria-label="The cases this program is run in" data-lab-variants>
      {worlds.map((world, i) => {
        const verdict = verdicts[i] === "p" ? "pass" : verdicts[i] === "f" ? "fail" : "pending";
        const selected = i === shown;
        const why = verdict === "fail" ? reason(lab.takes[i]?.outcome) : "";
        const said = verdict === "pass" ? "passed" : verdict === "fail" ? `did not pass${why ? `. ${why}` : ""}` : "not judged yet";
        return (
          <button
            key={world.label}
            type="button"
            aria-pressed={selected}
            aria-label={`${world.label}${world.call && world.call !== world.label ? `, ${world.call}` : ""}: ${said}`}
            title={why || undefined}
            onClick={() => lab.select(i)}
            data-variant={verdict}
            className={cn(
              // The chip is 32 px tall; the invisible layer behind it makes the place to tap 44 px.
              "relative inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full pl-2 pr-3 text-[0.8125rem] font-bold",
              "transition-[background-color,color,box-shadow,transform] duration-150 ease-out after:absolute after:-inset-y-1.5 after:inset-x-0 active:scale-[0.97]",
              selected ? "bg-accent-soft text-ink shadow-[inset_0_0_0_1.5px_var(--accent)]" : "bg-sunken text-ink-2 hover:text-ink",
            )}
          >
            <span key={verdict} className={cn("flex size-4 items-center justify-center", verdict !== "pending" && "animate-pop-in motion-reduce:animate-none")} aria-hidden>
              {verdict === "pass" ? (
                <CircleCheck className="size-4 text-green" strokeWidth={2.5} />
              ) : verdict === "fail" ? (
                <CircleX className="size-4 text-red" strokeWidth={2.5} />
              ) : (
                <Circle className="size-3.5 text-ink-4" strokeWidth={2.5} />
              )}
            </span>
            {world.label}
            {/* A case that tries the learner's function shows the call it makes. */}
            {world.call && world.call !== world.label && <span className="font-mono text-xs font-medium text-ink-3">{world.call}</span>}
          </button>
        );
      })}
    </div>
  );
}
