import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[1.375rem] min-w-[1.375rem] items-center justify-center rounded-xs border border-line-strong bg-surface px-1.5 font-sans text-2xs font-bold text-ink-2 shadow-[0_1.5px_0_var(--line-strong)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
