"use client";

import { ChevronsLeftRight } from "lucide-react";
import { type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, useRef } from "react";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";
import { KEY_TURN } from "@/lib/learn/driver";
import { MAX_TURN } from "@/lib/learn/network";

/** Within this much of the middle the slider means straight on. */
const DEAD = 0.05;

const KEYS: Record<string, "left" | "right"> = { ArrowLeft: "left", ArrowRight: "right", a: "left", d: "right" };
const keyOf = (event: KeyboardEvent): string => (event.key.length === 1 ? event.key.toLowerCase() : event.key);

/** What the learner's hands ask of the steering: the arrow keys (or A and D), or a slider that springs back. */
export class Wheel {
  private readonly held = new Set<"left" | "right">();
  private slid: number | null = null;

  press(key: "left" | "right"): void {
    this.held.add(key);
  }
  release(key: "left" | "right"): void {
    this.held.delete(key);
  }
  /** The slider is held, this far to the right (−1 to 1). */
  slide(to: number): void {
    this.slid = Math.min(1, Math.max(-1, to));
  }
  /** The slider springs back. */
  letGo(): void {
    this.slid = null;
  }
  clear(): void {
    this.held.clear();
    this.slid = null;
  }

  /** The turn asked for, rad/s, to the left positive. Null while nobody is steering. */
  get turn(): number | null {
    if (this.slid !== null) return Math.abs(this.slid) < DEAD ? 0 : -this.slid * MAX_TURN;
    if (this.held.size === 0) return null;
    return ((this.held.has("left") ? 1 : 0) - (this.held.has("right") ? 1 : 0)) * KEY_TURN;
  }
  get sliding(): boolean {
    return this.slid !== null;
  }
}

/**
 * A key went down on an element that has the focus. True when it steers. The arrow keys do not scroll the page then, and
 * do again as soon as the focus is somewhere else.
 */
export function keyDown(wheel: Wheel, event: KeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  const key = KEYS[keyOf(event)];
  // Up and down do nothing here, but a page that jumps under a moving rover is worse than a dead key.
  if (key || event.key === "ArrowUp" || event.key === "ArrowDown") event.preventDefault();
  if (!key || event.repeat) return false;
  wheel.press(key);
  return true;
}

export function keyUp(wheel: Wheel, event: KeyboardEvent): void {
  const key = KEYS[keyOf(event)];
  if (key) wheel.release(key);
}

export type SteerSliderProps = {
  wheel: Wheel;
  /** The turn to show while nobody is steering: the sample driver's or the network's own. */
  turn: number;
  disabled?: boolean;
  /** Told whenever the slider moves. */
  steered: () => void;
  /** The slider has lost the focus. */
  onBlur?: (event: FocusEvent<HTMLDivElement>) => void;
};

/** Steering for a thumb: drag it to a side to turn, let go and it springs back to straight on. It shows what the keys do too. */
export function SteerSlider({ wheel, turn, disabled = false, steered, onBlur }: SteerSliderProps) {
  const pointer = useRef<number | null>(null);

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const knob = box.height * 1.35;
    wheel.slide((event.clientX - (box.left + box.width / 2)) / Math.max(1, (box.width - knob) / 2));
    steered();
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    wheel.letGo();
    steered();
  };

  const asked = disabled ? turn : (wheel.turn ?? turn);
  const at = Math.min(1, Math.max(-1, -asked / MAX_TURN));
  const side = at < -0.02 ? "left" : at > 0.02 ? "right" : null;
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="w-9 text-right text-xs font-bold text-ink-3">
        Left
      </span>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Steering"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(at * 100)}
        aria-valuetext={side ? `${Math.round(Math.abs(at) * 100)}% to the ${side}` : "Straight on"}
        aria-disabled={disabled || undefined}
        data-teach-steer
        onKeyDown={(event) => {
          if (keyDown(wheel, event)) steered();
        }}
        onKeyUp={(event) => keyUp(wheel, event)}
        onBlur={onBlur}
        data-teach-hands=""
        onPointerDown={(event) => {
          if (disabled || event.button !== 0 || pointer.current !== null) return;
          // The picture keeps the focus, so the keys go on working.
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          pointer.current = event.pointerId;
          follow(event);
        }}
        onPointerMove={(event) => {
          if (pointer.current === event.pointerId) follow(event);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onContextMenu={(event) => event.preventDefault()}
        className={cn(
          "@container relative h-13 min-w-0 flex-1 touch-none select-none rounded-2xl border-2 border-line-strong bg-sunken outline-offset-2 outline-accent focus-visible:outline-3 sm:h-11",
          disabled ? "opacity-60" : "cursor-grab active:cursor-grabbing",
        )}
      >
        <span aria-hidden className="absolute inset-x-6 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-line-strong" />
        <span aria-hidden className="absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-ink-4" />
        {/* The knob is under the thumb at every moment: nothing eases between the hand and the rover. */}
        <span
          aria-hidden
          className={cn("absolute inset-y-0.5 left-1/2 grid aspect-[1.35] place-items-center rounded-xl text-on-accent shadow-[0_3px_0_var(--accent-edge)]", disabled ? "bg-ink-4 !shadow-none" : "bg-accent")}
          style={{ transform: `translateX(calc(-50% + ${at.toFixed(3)} * (50cqw - 2.2rem)))` }}
        >
          <ChevronsLeftRight className="size-5" strokeWidth={2.5} />
        </span>
      </div>
      <span aria-hidden className="w-9 text-xs font-bold text-ink-3">
        Right
      </span>
    </div>
  );
}

/** How to steer, in the words that fit the device. */
export function SteerHint({ children }: { children?: ReactNode }) {
  return (
    <p className="text-sm font-medium leading-snug text-ink-3">
      <span className="[@media(hover:hover)_and_(pointer:fine)]:hidden">Hold the slider to one side to turn. It springs back when you let go.</span>
      <span className="hidden [@media(hover:hover)_and_(pointer:fine)]:inline">
        Hold <Kbd>←</Kbd> <Kbd>→</Kbd> or <Kbd>A</Kbd> <Kbd>D</Kbd> to turn, or drag the slider.
      </span>
      {children && <> {children}</>}
    </p>
  );
}
