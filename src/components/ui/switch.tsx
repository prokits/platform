"use client";

import { Switch as RSwitch } from "radix-ui";
import { type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

export type SwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
  className?: string;
};

export function Switch({ checked, onChange, label, disabled, className }: SwitchProps) {
  const id = useId();
  return (
    <div className={cn("inline-flex items-center gap-2.5 text-sm", disabled && "opacity-50", className)}>
      <RSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        className={cn(
          "relative h-6 w-10 shrink-0 rounded-full bg-line-strong transition-colors duration-150 ease-out",
          "data-[state=checked]:bg-accent",
        )}
      >
        <RSwitch.Thumb
          className={cn(
            "block size-[1.125rem] translate-x-[3px] rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)]",
            "transition-transform duration-150 ease-out data-[state=checked]:translate-x-[19px]",
          )}
        />
      </RSwitch.Root>
      <label htmlFor={id} className="cursor-pointer font-semibold text-ink-2">
        {label}
      </label>
    </div>
  );
}
