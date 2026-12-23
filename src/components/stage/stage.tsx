"use client";

import { RotateCcw } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "@/components/ui/button";
import { StageVisibleContext } from "./use-frame";

export type StageProps = {
  /** The viewport: usually a <World>, a <Plot>, or a <Scene3D>. */
  children: ReactNode;
  /** Short name of what this is, shown top-left inside the viewport. Optional. */
  title?: ReactNode;
  /** Width / height of the viewport. Defaults to 16 / 10. */
  aspect?: number;
  /** Aspect on narrow screens. Defaults to a slightly taller version of `aspect`. */
  aspectMobile?: number;
  /** Sliders, switches and buttons, laid out under the viewport. */
  controls?: ReactNode;
  /** A strip of <Readout>s between the viewport and the controls. */
  readouts?: ReactNode;
  /** Extra buttons in the top-right corner of the viewport. */
  toolbar?: ReactNode;
  /** When given, a reset button appears in the top-right corner. */
  onReset?: () => void;
  /** One line under the stage. */
  caption?: ReactNode;
  /** Columns in the controls grid on wide screens. Defaults to 2. */
  controlColumns?: 1 | 2 | 3;
  className?: string;
};

/**
 * The frame around every interactive: a recessed viewport, then readouts, then controls.
 * It also tells animation loops inside it to pause while it is off screen.
 */
export function Stage({
  children,
  title,
  aspect = 16 / 10,
  aspectMobile,
  controls,
  readouts,
  toolbar,
  onReset,
  caption,
  controlColumns = 2,
  className,
}: StageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const style = {
    "--stage-aspect": String(aspect),
    "--stage-aspect-mobile": String(aspectMobile ?? Math.min(aspect, 1.25)),
  } as CSSProperties;

  return (
    <StageVisibleContext.Provider value={visible}>
      <figure ref={ref} className={cn("not-prose my-0", className)} data-stage>
        <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
          <div
            className="relative aspect-(--stage-aspect-mobile) w-full bg-sunken sm:aspect-(--stage-aspect)"
            style={style}
          >
            {children}
            {title && (
              <div className="pointer-events-none absolute left-3 top-3 rounded-sm bg-surface px-2.5 py-1 text-xs font-bold text-ink-2 ring-[1.5px] ring-line">
                {title}
              </div>
            )}
            {(toolbar || onReset) && (
              <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-surface p-0.5 ring-[1.5px] ring-line">
                {toolbar}
                {onReset && (
                  <IconButton label="Reset" size="sm" onClick={onReset}>
                    <RotateCcw strokeWidth={1.75} />
                  </IconButton>
                )}
              </div>
            )}
          </div>
          {readouts && <div className="border-t-2 border-line">{readouts}</div>}
          {controls && (
            <div
              className={cn(
                "grid gap-x-8 gap-y-4 border-t-2 border-line px-4 py-4 sm:px-5",
                controlColumns === 2 && "sm:grid-cols-2",
                controlColumns === 3 && "sm:grid-cols-3",
              )}
            >
              {controls}
            </div>
          )}
        </div>
        {caption && <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">{caption}</figcaption>}
      </figure>
    </StageVisibleContext.Provider>
  );
}

export type ReadoutTone = "ink" | "red" | "green" | "blue" | "violet" | "cyan" | "orange";

const readoutTones: Record<ReadoutTone, string> = {
  ink: "bg-ink",
  red: "bg-red",
  green: "bg-green",
  blue: "bg-blue",
  violet: "bg-violet",
  cyan: "bg-cyan",
  orange: "bg-orange",
};

/** A row of live values. Put <Readout>s inside. */
export function Readouts({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap divide-x divide-line overflow-hidden", className)} role="group">
      {children}
    </div>
  );
}

export type ReadoutProps = {
  label: ReactNode;
  /** Already formatted (use `fmt()` from @/lib/math/vec), so the width stays steady. */
  value: ReactNode;
  unit?: string;
  /** A colour swatch that ties this value to something drawn on the stage. */
  tone?: ReadoutTone;
  className?: string;
};

export function Readout({ label, value, unit, tone, className }: ReadoutProps) {
  return (
    <div className={cn("-ml-px flex min-w-[5.5rem] flex-1 flex-col gap-0.5 px-4 py-2.5", className)}>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
        {tone && <span className={cn("size-2 rounded-full", readoutTones[tone])} />}
        {label}
      </span>
      <span className="tabular text-base font-bold leading-tight text-ink">
        {value}
        {unit && <span className={cn("font-medium text-ink-3", unit === "°" || unit === "%" ? "ml-px" : "ml-1")}>{unit}</span>}
      </span>
    </div>
  );
}

/** A small status chip that sits inside the viewport, bottom-left: "Goal reached", "Collision", and so on. */
export function StageBadge({
  children,
  tone = "ink",
  inline = false,
  className,
}: {
  children: ReactNode;
  tone?: "ink" | "green" | "red" | "accent";
  /** Leave the placing to the parent, for a row of several badges. */
  inline?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rise-enter pointer-events-none inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold",
        !inline && "absolute bottom-3 left-3",
        tone === "ink" && "bg-surface text-ink ring-[1.5px] ring-line",
        tone === "green" && "bg-green text-bg",
        tone === "red" && "bg-red text-bg",
        tone === "accent" && "bg-accent text-on-accent",
        className,
      )}
    >
      {children}
    </div>
  );
}
