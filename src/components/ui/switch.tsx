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

/** An on/off switch. Its whole row is the target, 44 px tall, so a finger does not have to find the 24 px track. */
export function Switch({ checked, onChange, label, disabled, className }: SwitchProps) {
  const id = useId();
  return (
    <label htmlFor={id} className={cn("inline-flex min-h-11 cursor-pointer select-none items-center gap-2.5 pr-2 text-sm font-semibold text-ink-2", disabled && "pointer-events-none opacity-50", className)}>
      <RSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        // Enter on a switch is not an answer to the step: the lesson bar may take it as Continue.
        data-enter-passthrough
        className="relative h-6 w-10 shrink-0 rounded-full bg-line-strong transition-colors duration-150 ease-out data-[state=checked]:bg-accent"
      >
        <RSwitch.Thumb className="block size-[1.125rem] translate-x-[3px] rounded-full bg-white shadow-[0_1px_0_var(--ink-4)] transition-transform duration-150 ease-out data-[state=checked]:translate-x-[19px]" />
      </RSwitch.Root>
      {label}
    </label>
  );
}
