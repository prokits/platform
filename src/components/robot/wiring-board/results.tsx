"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { type VehicleId, wiringOf } from "./vehicle";

/** The names the learner chooses from, and the vehicle each is usually given to. */
export const NAMES = ["Afraid", "Aggressive", "Loves it", "Explorer"] as const;
export type VehicleName = (typeof NAMES)[number];

export const USUAL_NAME: Record<VehicleId, VehicleName> = { "2a": "Afraid", "2b": "Aggressive", "3a": "Loves it", "3b": "Explorer" };

/** "Straight, faster": how a vehicle is described when no name has been given to it. */
export function wiringLabel(vehicle: VehicleId): string {
  const { crossed, slower } = wiringOf(vehicle);
  return `${crossed ? "Crossed" : "Straight"}, ${slower ? "slower" : "faster"} in light`;
}

export type RunResult = {
  /** One line on what the vehicle did, once its run has ended. */
  text?: string;
  turn?: "toward" | "away" | null;
};

export type ResultsProps = {
  vehicles: VehicleId[];
  current: VehicleId;
  results: Partial<Record<VehicleId, RunResult>>;
  /** Ask the learner to name each vehicle once it has run. */
  naming: boolean;
  names: Partial<Record<VehicleId, VehicleName>>;
  onName: (vehicle: VehicleId, name: VehicleName) => void;
  onSelect: (vehicle: VehicleId) => void;
};

/** A row per wiring that fills in as each one is run, and, with `naming`, a name for each chosen by the learner. */
export function Results({ vehicles, current, results, naming, names, onName, onSelect }: ResultsProps) {
  const allNamed = naming && vehicles.every((v) => names[v] !== undefined);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold text-ink">What each one did</p>
      <div role="list" className="flex flex-col overflow-hidden rounded-lg border-2 border-line">
        {vehicles.map((vehicle, i) => {
          const result = results[vehicle];
          const name = names[vehicle];
          const selected = vehicle === current;
          const asking = naming && selected && result?.text !== undefined && !allNamed;
          const match = name === USUAL_NAME[vehicle];
          return (
            <div role="listitem" key={vehicle} className={cn("flex flex-col gap-2 px-3.5 py-3", i > 0 && "border-t border-line", selected && "bg-accent-soft")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <button
                  type="button"
                  onClick={() => onSelect(vehicle)}
                  aria-pressed={selected}
                  data-enter-passthrough
                  className={cn(
                    "-mx-1.5 -my-1 rounded-sm px-1.5 py-1 text-left text-sm font-bold transition-[background-color,transform] duration-150 ease-out active:scale-[0.97]",
                    selected ? "text-accent" : "text-ink hover:bg-sunken",
                  )}
                >
                  {wiringLabel(vehicle)}
                </button>
                {naming && name && !asking && (
                  <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold", allNamed && match ? "bg-green-soft text-green" : "bg-violet-soft text-violet")}>
                    {allNamed && match && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
                    {name}
                  </span>
                )}
              </div>
              <p className={cn("text-sm leading-snug", result?.text ? "text-ink-2" : "text-ink-3")}>{result?.text ?? (result ? "Running" : "Not run yet")}</p>
              {allNamed && !match && (
                <p className="text-sm leading-snug text-ink-2">
                  Braitenberg&rsquo;s name for this one: <span className="font-bold text-ink">{USUAL_NAME[vehicle]}</span>
                </p>
              )}
              {asking && (
                <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={`A name for ${wiringLabel(vehicle)}`}>
                  <span className="text-sm font-semibold text-ink-2">What would you call it?</span>
                  {NAMES.map((option) => {
                    const picked = name === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={picked}
                        data-enter-passthrough
                        onClick={() => onName(vehicle, option)}
                        className={cn(
                          "pressable h-11 rounded-md border-2 px-3.5 text-sm font-bold [--edge-depth:2px] sm:h-9",
                          picked ? "border-violet bg-violet-soft text-violet [--edge:var(--violet)]" : "border-line-strong bg-surface text-ink [--edge:var(--line-strong)] hover:bg-sunken",
                        )}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
