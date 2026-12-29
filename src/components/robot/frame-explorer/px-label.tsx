import type { ReactNode } from "react";
import { textVar } from "@/components/stage";
import { cn } from "@/lib/cn";
import type { Px } from "./labels";

export type LabelTone = "ink" | "ink-2" | "ink-3" | "accent" | "red" | "cyan";

/** Text on the mat, centred on a pixel position, with a halo in the mat's own colour so it stays readable where it crosses a line. */
export function PxLabel({ at, tone = "ink", italic, children }: { at: Px | undefined; tone?: LabelTone; italic?: boolean; children: ReactNode }) {
  if (!at) return null;
  return (
    <text
      x={at.x}
      y={at.y}
      textAnchor="middle"
      dominantBaseline="central"
      fill={textVar(tone)}
      stroke="var(--mat)"
      strokeWidth={4.5}
      strokeLinejoin="round"
      paintOrder="stroke"
      className={cn("tabular pointer-events-none text-xs font-semibold", italic && "italic")}
    >
      {children}
    </text>
  );
}
