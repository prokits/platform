"use client";

import { type CSSProperties, type ReactNode } from "react";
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
