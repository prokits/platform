import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";

/**
 * The floor sensors as a row of small tiles, left to right as they sit under the rover. Each tile is the shade
 * the sensor sees: white over bright floor, black over dark tape. `numbers` prints each reading under its tile.
 */
export function FloorSensors({ values, size = "sm", numbers = false, onPanel = false }: { values: number[]; size?: "sm" | "lg"; numbers?: boolean; onPanel?: boolean }) {
  return (
    <span
      role="img"
      aria-label={`Floor brightness, left to right: ${values.map((v) => fmt(v, 1)).join(", ")}`}
      className={cn("inline-flex items-start align-middle", size === "lg" ? "gap-1 sm:gap-2" : "gap-1")}
    >
      {values.map((v, i) => {
        const level = Math.round(Math.min(1, Math.max(0, v)) * 100);
        return (
          <span key={i} className="flex flex-col items-center gap-1">
            <span
              className={cn("block rounded-[5px] border-[1.5px]", onPanel ? "border-panel-line" : "border-line-strong", size === "lg" ? "size-5 sm:size-9" : "size-5")}
              style={{ backgroundColor: `color-mix(in srgb, #ffffff ${level}%, #10131f)` }}
            />
            {numbers && <span className={cn("tabular text-[0.6875rem] font-semibold leading-none", onPanel ? "text-panel-ink-2" : "text-ink-3")}>{fmt(v, 1)}</span>}
          </span>
        );
      })}
    </span>
  );
}

/** A heading in radians as whole degrees between -180 and 180, counter-clockwise from "facing right". */
export function headingDegrees(theta: number): string {
  const turn = Math.PI * 2;
  const wrapped = ((((theta + Math.PI) % turn) + turn) % turn) - Math.PI;
  return fmt((wrapped * 180) / Math.PI, 0);
}
