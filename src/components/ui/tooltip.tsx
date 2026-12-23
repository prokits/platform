"use client";

import { Tooltip as RTooltip } from "radix-ui";
import { type ReactElement, type ReactNode } from "react";

/** Wrap the app (or a region) once. After the first tooltip opens, neighbours open without delay. */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <RTooltip.Provider delayDuration={350} skipDelayDuration={400}>
      {children}
    </RTooltip.Provider>
  );
}

export function Tooltip({ label, children, side = "top" }: { label: ReactNode; children: ReactElement; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side={side}
          sideOffset={6}
          className="z-50 origin-[var(--radix-tooltip-content-transform-origin)] rounded-sm bg-ink px-2 py-1 text-xs font-medium text-bg data-[state=delayed-open]:animate-pop-in"
        >
          {label}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  );
}
