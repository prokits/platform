import { Fragment } from "react";
import { WholeWords } from "@/components/lesson/inline-code";
import { cn } from "@/lib/cn";
import { keepUnits } from "@/lib/mdx/remark-keep-units.mjs";

/**
 * A sentence that may name pieces of code between backticks, the way lab messages and hints are written:
 * "Add brackets to run it: `robot.stop()`." The backticks are not shown; what is between them is set in the code font.
 * `boxed` gives the code a faint background, for text on a plain surface. `inherit` keeps the colour of the
 * sentence round it, for text that is already coloured (the lesson bar's red and green).
 *
 * Outside the code, a number keeps its unit on the same line ("14 s"), as the lessons' own prose does.
 */
export function CodeText({ text, boxed = false, inherit = false }: { text: string; boxed?: boolean; inherit?: boolean }) {
  const parts = text.split("`");
  // An odd number of backticks is not markup: show the text as it came.
  if (parts.length < 3 || parts.length % 2 === 0) return <>{keepUnits(text)}</>;
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 0 ? (
          <Fragment key={i}>{keepUnits(part)}</Fragment>
        ) : (
          <span key={i} className={cn("font-mono text-[0.92em] font-medium", boxed ? "rounded-xs bg-sunken px-1 py-px text-ink" : inherit ? "" : "text-ink-2")}>
            <WholeWords text={part} />
          </span>
        ),
      )}
    </>
  );
}
