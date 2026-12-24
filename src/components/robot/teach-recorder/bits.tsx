"use client";

import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Pose } from "@/lib/sim";
import { between } from "./picture";

/** Real time cut into the simulator's hundredths of a second, with the part of the next one that has already gone by. */
export class Clock {
  private owed = 0;
  /** Whole steps due after `dt` seconds at this speed. */
  take(dt: number, speed: number): number {
    this.owed += dt * speed * 100;
    const whole = Math.floor(this.owed + 1e-9);
    this.owed -= whole;
    return whole;
  }
  /** How far into the next step it is, 0 to 1. */
  get share(): number {
    return Math.min(1, Math.max(0, this.owed));
  }
  clear(): void {
    this.owed = 0;
  }
}

/** Where to draw a rover that moves in steps: between the step before and this one. */
export class Mover {
  private before: Pose | null = null;
  private now: Pose | null = null;

  moved(pose: Pose): void {
    this.before = this.now;
    this.now = { ...pose };
  }
  at(share: number): Pose | null {
    if (!this.now) return null;
    return this.before ? between(this.before, this.now, share) : this.now;
  }
  clear(): void {
    this.before = null;
    this.now = null;
  }
}

/** The line under the buttons: what has just happened, or what to do next. */
export function Message({ children, tone = "plain", live = true }: { children: ReactNode; tone?: "plain" | "warning"; live?: boolean }) {
  return (
    <div
      role={live ? "status" : undefined}
      data-teach-message
      className={cn("text-[0.9375rem] font-medium leading-snug text-ink-2 text-pretty", tone === "warning" && "rounded-lg bg-orange-soft px-3.5 py-2.5 text-ink")}
    >
      {children}
    </div>
  );
}

/** A row of buttons, the one to press next first. */
export function Buttons({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2.5">{children}</div>;
}

export function Locked({ reason }: { reason: string }) {
  return (
    <>
      <Lock aria-hidden className="size-4" strokeWidth={2.5} /> {reason}
    </>
  );
}

export const count = (n: number): string => n.toLocaleString("en-GB");
export const plural = (n: number, one: string, many = `${one}s`): string => `${count(n)} ${n === 1 ? one : many}`;
export const cm = (metres: number): string => (Math.max(0, metres) * 100).toFixed(1);
/** Seconds a machine took, to two figures or so: "0.07 s", "1.4 s". */
export const took = (ms: number): string => `${ms < 995 ? Math.max(0.01, ms / 1000).toFixed(2) : (ms / 1000).toFixed(1)} s`;
