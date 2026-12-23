"use client";

import { Switch as RSwitch } from "radix-ui";
import { type CSSProperties, type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

/** The picture beside its chart on a laptop, above it on a phone. */
export function Panes({ scene, chart, phone = 50, laptop = 44 }: { scene: ReactNode; chart: ReactNode; /** The picture's share of the height on a phone, and of the width on a laptop, %. */ phone?: number; laptop?: number }) {
  const style = { "--pane": String(phone), "--pane-wide": String(laptop) } as CSSProperties;
  return (
    <div className="absolute inset-0 flex flex-col sm:flex-row" style={style}>
      <div className="relative min-h-0 min-w-0 basis-0 grow-(--pane) sm:grow-(--pane-wide)">{scene}</div>
      <div className="relative min-h-0 min-w-0 basis-0 grow-[calc(100-var(--pane))] border-t-2 border-line sm:grow-[calc(100-var(--pane-wide))] sm:border-l-2 sm:border-t-0">{chart}</div>
    </div>
  );
}

/** A readout's label with a dot in the colour of the thing it measures in the picture. */
export function Keyed({ colour, children }: { colour: "accent" | "orange"; children: ReactNode }) {
  return (
    <>
      <span className={cn("size-2 shrink-0 rounded-full", colour === "accent" ? "bg-accent" : "bg-orange")} />
      {children}
    </>
  );
}

/** An on/off switch whose whole row can be tapped, so it is a full-size target on a phone. */
export function RowSwitch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (checked: boolean) => void; label: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className={cn("inline-flex min-h-11 cursor-pointer select-none items-center gap-2.5 pr-2 text-sm font-semibold text-ink-2", disabled && "pointer-events-none opacity-50")}>
      <RSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        data-enter-passthrough
        className="relative h-6 w-10 shrink-0 rounded-full bg-line-strong transition-colors duration-150 ease-out data-[state=checked]:bg-accent"
      >
        <RSwitch.Thumb className="block size-[1.125rem] translate-x-[3px] rounded-full bg-white shadow-[0_1px_0_var(--ink-4)] transition-transform duration-150 ease-out data-[state=checked]:translate-x-[19px]" />
      </RSwitch.Root>
      {label}
    </label>
  );
}
