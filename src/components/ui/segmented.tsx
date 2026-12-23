"use client";

import { ToggleGroup } from "radix-ui";
import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type SegmentedOption<T extends string> = { value: T; label: ReactNode; disabled?: boolean };

export type SegmentedProps<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  size?: "sm" | "md";
  className?: string;
  "aria-label": string;
};

/** Pick exactly one of a few options. Use for modes, not for navigation. */
export function Segmented<T extends string>({ value, onChange, options, size = "md", className, ...aria }: SegmentedProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => {
        if (v) onChange(v as T);
      }}
      aria-label={aria["aria-label"]}
      className={cn("inline-flex rounded-md bg-sunken p-1", className)}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          className={cn(
            "rounded-sm font-semibold text-ink-3 transition-[color,background-color,box-shadow,transform] duration-150 ease-out",
            "hover:text-ink active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40",
            "data-[state=on]:bg-raised data-[state=on]:text-ink data-[state=on]:shadow-[0_0_0_1.5px_var(--line-strong),0_1.5px_0_1.5px_var(--line-strong)]",
            size === "sm" ? "h-7 px-2.5 text-[0.8125rem]" : "h-8 px-3.5 text-sm",
          )}
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
