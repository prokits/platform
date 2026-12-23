import { FloorSensors } from "@/components/robot";
import { cn } from "@/lib/cn";

export type PanelReading = {
  label: string;
  /** The reading as the dashboard prints it. Leave it out when `floor` is given. */
  value?: string;
  unit?: string;
  /** Floor brightness under the four sensors, left to right, drawn as the dashboard draws them. */
  floor?: number[];
  /** The dot beside the name: cyan for a measurement, red for contact. */
  tone?: "cyan" | "red";
  /** Draw it the way the dashboard draws a pressed bumper. */
  alert?: boolean;
  /** How full the bar under the reading is, 0 to 1. */
  gauge?: number;
  /** The call that reads this number in a program. */
  code?: string;
  /** A few words under the reading. */
  note?: string;
};

type Props = {
  readings: PanelReading[];
  /** One line across the top of the panel. */
  title?: string;
  /** What the panel shows, for people who cannot see it. */
  label: string;
};

/**
 * A still of the rover's dashboard: the same dark panel and the same instruments as the live one, holding
 * the readings a question is about.
 */
export function ReadingsPanel({ readings, title, label }: Props) {
  const wide = readings.length > 4;
  return (
    <figure className="not-prose my-0" aria-label={label}>
      <div className="flex flex-col gap-3.5 rounded-xl border-2 border-line bg-panel p-3.5 sm:gap-4 sm:p-5">
        {title && <p className="text-balance text-center font-display text-base leading-snug font-bold text-panel-ink sm:text-lg">{title}</p>}
        <dl className={cn("grid grid-cols-2 gap-2 sm:gap-3", wide && "sm:grid-cols-3")}>
          {readings.map((r, i) => (
            <div
              key={r.label}
              className={cn(
                "flex min-w-0 flex-col justify-between gap-2 rounded-lg border-[1.5px] bg-panel-raised px-3 py-2.5 sm:px-4 sm:py-3.5",
                r.alert ? "border-panel-red" : "border-panel-line",
                i === 0 && readings.length % 2 === 1 && "col-span-2",
                i === 0 && wide && (readings.length % 3 === 2 ? "sm:col-span-2" : "sm:col-span-1"),
              )}
            >
              <dt className="min-w-0 text-xs font-semibold text-panel-ink-2 sm:text-sm">
                <span className="flex items-center gap-1.5">
                  {r.tone && <span className={cn("size-2 shrink-0 rounded-full", r.tone === "red" ? "bg-panel-red" : "bg-panel-cyan")} />}
                  <span className="truncate">{r.label}</span>
                </span>
                {r.code && <span className="mt-1 block truncate font-mono text-xs font-medium text-panel-cyan sm:text-[0.8125rem]">{r.code}</span>}
              </dt>
              <dd className="min-w-0">
                {r.floor ? (
                  <FloorSensors values={r.floor} size="lg" numbers onPanel />
                ) : (
                  <span className={cn("tabular block truncate leading-none font-bold", (r.value ?? "").length > 8 ? "text-lg sm:text-2xl" : "text-2xl sm:text-[2rem]", r.alert ? "text-panel-red" : "text-panel-ink")}>
                    {r.value}
                    {r.unit && <span className="ml-1 text-sm font-medium text-panel-ink-2 sm:text-lg">{r.unit}</span>}
                  </span>
                )}
                {r.gauge !== undefined && (
                  <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-panel-line sm:mt-3">
                    <span className="block h-full origin-left rounded-full bg-panel-cyan" style={{ transform: `scaleX(${Math.min(1, Math.max(0, r.gauge)).toFixed(3)})` }} />
                  </span>
                )}
                {r.note && <span className="mt-2 block text-xs leading-snug font-medium text-panel-ink-2 sm:text-[0.8125rem]">{r.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </figure>
  );
}
