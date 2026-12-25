"use client";

import { Slider as RSlider } from "radix-ui";
import { type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";

export type SliderProps = {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  /** Shown to the left of the value. Can contain math or a coloured swatch. */
  label?: ReactNode;
  /** Unit shown after the value, for example "m/s" or "°". */
  unit?: string;
  /** Decimal places in the readout. Defaults to what the step implies. */
  decimals?: number;
  /** Custom readout. Overrides unit and decimals. */
  format?: (value: number) => string;
  /** Colours the filled part of the track, to tie a slider to something on the stage. */
  tone?: "ink" | "accent" | "red" | "green" | "blue" | "violet" | "cyan" | "orange";
  /** Draw a notch at this value (for example 0 on a slider that goes negative). */
  origin?: number;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

const fills: Record<NonNullable<SliderProps["tone"]>, string> = {
  ink: "bg-ink",
  accent: "bg-accent",
  red: "bg-red",
  green: "bg-green",
  blue: "bg-blue",
  violet: "bg-violet",
  cyan: "bg-cyan",
  orange: "bg-orange",
};

function decimalsFor(step: number): number {
  const s = String(step);
  const i = s.indexOf(".");
  return i === -1 ? 0 : s.length - i - 1;
}

/** A slider with a round knob big enough to grab on a phone. */
export function Slider({
  value,
  onChange,
  min,
  max,
  step = 0.01,
  label,
  unit,
  decimals,
  format,
  tone = "ink",
  origin,
  disabled,
  className,
  ...aria
}: SliderProps) {
  const id = useId();
  const text = format ? format(value) : `${fmt(value, decimals ?? decimalsFor(step))}${unit ? ` ${unit}` : ""}`;
  const span = max - min;
  const originPct = origin === undefined ? null : ((origin - min) / span) * 100;
  // With an origin, the fill grows out from it in either direction rather than from the left edge.
  const from = origin === undefined ? min : origin;
  const lo = ((Math.min(from, value) - min) / span) * 100;
  const hi = ((Math.max(from, value) - min) / span) * 100;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {/* A locked slider fades, but what it is set to can still be read. */}
      {(label !== undefined || text) && (
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <label id={id} className={cn("min-w-0 truncate font-semibold", disabled ? "text-ink-3" : "text-ink-2")}>
            {label}
          </label>
          <output className={cn("tabular shrink-0 font-bold", disabled ? "text-ink-3" : "text-ink")}>{text}</output>
        </div>
      )}
      <RSlider.Root
        className={cn("relative flex h-7 w-full touch-none select-none items-center", disabled && "opacity-50")}
        value={[value]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={(v) => onChange(v[0])}
      >
        <RSlider.Track className="relative h-2 w-full grow rounded-full bg-line">
          <span
            className={cn("absolute inset-y-0 rounded-full", fills[tone])}
            style={{ left: `${lo}%`, width: `${Math.max(0, hi - lo)}%` }}
          />
          {originPct !== null && (
            <span className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-4" style={{ left: `${originPct}%` }} />
          )}
        </RSlider.Track>
        <RSlider.Thumb
          // The knob is the element with the slider role, so the name and the spoken value belong on it.
          aria-label={aria["aria-label"]}
          aria-labelledby={aria["aria-label"] === undefined && label !== undefined ? id : undefined}
          aria-valuetext={text || undefined}
          className={cn(
            "relative block size-6 rounded-full border-2 border-ink bg-white shadow-[0_2px_0_var(--ink)]",
            "transition-transform duration-150 ease-out hover:scale-110 active:scale-95",
            "before:absolute before:-inset-3 before:content-['']",
          )}
        />
      </RSlider.Root>
    </div>
  );
}
