import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";

/**
 * The floor sensors as a row of small columns, left to right as they sit under the rover.
 * A full column is bright floor; an empty one is dark tape.
 */
export function FloorBars({ values, size = "sm" }: { values: number[]; size?: "sm" | "lg" }) {
  return (
    <span
      role="img"
      aria-label={`Floor brightness, left to right: ${values.map((v) => fmt(v, 1)).join(", ")}`}
      className={cn("inline-flex items-end align-middle", size === "lg" ? "gap-1.5" : "gap-1")}
    >
      {values.map((v, i) => (
        <span key={i} className={cn("relative overflow-hidden rounded-[3px] bg-line", size === "lg" ? "h-8 w-4" : "h-5 w-2.5")}>
          <span className="absolute inset-x-0 bottom-0 bg-cyan" style={{ height: `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%` }} />
        </span>
      ))}
    </span>
  );
}

/** A heading in radians as whole degrees between -180 and 180, counter-clockwise from "facing right". */
export function headingDegrees(theta: number): string {
  const turn = Math.PI * 2;
  const wrapped = ((((theta + Math.PI) % turn) + turn) % turn) - Math.PI;
  return fmt((wrapped * 180) / Math.PI, 0);
}
