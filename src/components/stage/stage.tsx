"use client";

import { Check, RotateCcw, X } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "@/components/ui/button";
import { StageVisibleContext } from "./use-frame";

/** A short message in the stage's top strip: what has just happened in the picture. */
export type StageStatus = { tone: "ink" | "green" | "red" | "accent"; text: ReactNode };

export type StageProps = {
  /** The viewport: usually a <World>, a <Plot>, or a <Scene3D>. */
  children: ReactNode;
  /** Short name of what this is, shown in the strip above the viewport. Optional. */
  title?: ReactNode;
  /** What has just happened, shown in the strip above the viewport: "On the pad", "Contact". */
  status?: StageStatus | null;
  /** Width / height of the viewport. Defaults to 16 / 10. "auto" lets the content set the height, for a panel of readings. */
  aspect?: number | "auto";
  /** Aspect on narrow screens. Defaults to a slightly taller version of `aspect`. */
  aspectMobile?: number;
  /** Sliders, switches and buttons, laid out under the viewport. */
  controls?: ReactNode;
  /** A strip of <Readout>s between the viewport and the controls. */
  readouts?: ReactNode;
  /** Extra buttons at the right of the strip above the viewport. */
  toolbar?: ReactNode;
  /** When given, a reset button appears at the right of the strip above the viewport. */
  onReset?: () => void;
  /** One line under the stage. */
  caption?: ReactNode;
  /** Columns in the controls grid on wide screens. Defaults to 2. */
  controlColumns?: 1 | 2 | 3;
  /**
   * "panel" makes the viewport a dark instrument panel, for the moments when the room cannot be seen.
   * "plain" leaves it the colour of the card, for a chart or a table that is not a picture of a place.
   */
  backdrop?: "scene" | "panel" | "plain";
  className?: string;
};

const statusTones: Record<StageStatus["tone"], string> = {
  ink: "bg-sunken text-ink",
  green: "bg-green-soft text-green",
  red: "bg-red-soft text-red",
  accent: "bg-accent-soft text-accent",
};

/**
 * The frame around every interactive: a strip for its name and state, the picture, then readouts, then controls.
 * Nothing sits on top of the picture: the reset button and status messages live in the strip.
 * It also tells animation loops inside it to pause while it is off screen.
 */
export function Stage({
  children,
  title,
  status,
  aspect = 16 / 10,
  aspectMobile,
  controls,
  readouts,
  toolbar,
  onReset,
  caption,
  controlColumns = 2,
  backdrop = "scene",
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

  // Labels inside the picture are cut out of the backdrop with a halo in its colour.
  const style = {
    "--stage-aspect": String(aspect),
    "--stage-aspect-mobile": String(aspectMobile ?? (aspect === "auto" ? aspect : Math.min(aspect, 1.25))),
    ...(backdrop === "plain" ? {} : { "--sunken": backdrop === "panel" ? "var(--panel)" : "var(--stage)" }),
  } as CSSProperties;
  const strip = Boolean(title || status || toolbar || onReset);

  return (
    <StageVisibleContext.Provider value={visible}>
      <figure ref={ref} className={cn("not-prose my-0", className)} data-stage>
        <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
          {strip && (
            <div className="flex min-h-11 items-center gap-2 border-b-2 border-line py-1 pl-3.5 pr-1.5">
              {title && <div className="min-w-0 truncate text-sm font-bold text-ink-2">{title}</div>}
              {status && (
                <div key={String(status.tone)} role="status" className={cn("rise-enter inline-flex min-w-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold", statusTones[status.tone])}>
                  {status.tone === "green" && <Check className="size-4 shrink-0" strokeWidth={2.75} />}
                  {status.tone === "red" && <X className="size-4 shrink-0" strokeWidth={2.75} />}
                  <span className="truncate">{status.text}</span>
                </div>
              )}
              <div className="ml-auto flex shrink-0 items-center gap-0.5">
                {toolbar}
                {onReset && (
                  <IconButton label="Start again" size="sm" onClick={onReset}>
                    <RotateCcw strokeWidth={2} />
                  </IconButton>
                )}
              </div>
            </div>
          )}
          <div className={cn("relative w-full", aspect !== "auto" && "aspect-(--stage-aspect-mobile) sm:aspect-(--stage-aspect)", backdrop === "panel" ? "bg-panel" : backdrop === "plain" ? "bg-surface" : "bg-stage")} style={style}>
            {children}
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

export type ReadoutTone = "ink" | "accent" | "yellow" | "red" | "green" | "blue" | "violet" | "cyan" | "orange";

const readoutTones: Record<ReadoutTone, string> = {
  ink: "bg-ink",
  accent: "bg-accent",
  yellow: "bg-yellow",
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
  /** The call that reads this value in a program, shown small under the label: "robot.range()". */
  code?: string;
  className?: string;
};

export function Readout({ label, value, unit, tone, code, className }: ReadoutProps) {
  return (
    // A readout that names its call is never narrower than the call, so the row wraps before the name is cut.
    <div className={cn("-ml-px flex flex-1 flex-col gap-0.5 px-4 py-2.5", code ? "min-w-max" : "min-w-[5.5rem]", className)}>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
        {tone && <span className={cn("size-2 rounded-full", readoutTones[tone])} />}
        {label}
      </span>
      {code && <span className="whitespace-nowrap font-mono text-[0.6875rem] font-medium leading-tight text-ink-3">{code}</span>}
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
