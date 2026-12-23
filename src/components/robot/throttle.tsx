"use client";

import { type PointerEvent, useContext, useEffect, useMemo, useRef } from "react";
import { useStepStatus } from "@/components/lesson";
import { useConst, useRedraw } from "@/components/stage";
import { StageVisibleContext } from "@/components/stage/use-frame";
import { cn } from "@/lib/cn";
import { isTyping } from "./drive-pad";

/** The wheel command at the top of the throttle, as a fraction of full speed: the same as the drive pad's limit. */
export const THROTTLE_FULL = 0.6;

/** Inside this much of the middle, the throttle falls to zero: a stop is easy to find without looking. */
const DETENT = 0.08;
/** One press of a key moves the throttle this far. */
const KEY_STEP = 0.05;
/** A held key waits this long, then moves a step this often, ms. */
const KEY_DELAY = 260;
const KEY_REPEAT = 45;

const KEYS: Record<string, 1 | -1> = { ArrowUp: 1, ArrowDown: -1, w: 1, s: -1 };

class ThrottleState {
  value = 0;
  put(value: number): boolean {
    const next = Math.min(1, Math.max(-1, value));
    if (next === this.value) return false;
    this.value = next;
    return true;
  }
}

export type ThrottleInput = {
  /** Where the throttle is: 1 is full forward, -1 full reverse, 0 stopped. Read it in a controller. */
  value: () => number;
  set: (value: number) => void;
};

/**
 * One number the learner holds with a hand: how hard to push, and which way. Give it to a <Throttle> and read it
 * in the simulator's controller. Unlike the drive pad it stays where it is left.
 */
export function useThrottle(): ThrottleInput {
  const redraw = useRedraw();
  const state = useConst(() => new ThrottleState());
  return useMemo<ThrottleInput>(
    () => ({
      value: () => state.value,
      set: (value) => {
        if (state.put(value)) redraw();
      },
    }),
    [state, redraw],
  );
}

export type ThrottleProps = {
  input: ThrottleInput;
  disabled?: boolean;
  /** Listen for the up and down arrow keys (and W and S) while this is on screen and its step is the current one. Defaults to true. */
  keyboard?: boolean;
  className?: string;
};

/**
 * A vertical throttle: full forward at the top, full reverse at the bottom, and a notch at zero that it falls into.
 * Drag it, or press the up and down arrow keys. It does not spring back.
 */
export function Throttle({ input, disabled = false, keyboard = true, className }: ThrottleProps) {
  const visible = useContext(StageVisibleContext);
  const status = useStepStatus();
  const live = !disabled && visible && (status ? status.current : true);
  const pointer = useRef<number | null>(null);

  // A throttle left open would drive the rover on while the learner reads the next step.
  useEffect(() => {
    if (!live) input.set(0);
  }, [live, input]);

  useEffect(() => {
    if (!live || !keyboard) return;
    let held: 1 | -1 | 0 = 0;
    let delay: ReturnType<typeof setTimeout> | undefined;
    let repeat: ReturnType<typeof setInterval> | undefined;
    const release = () => {
      held = 0;
      clearTimeout(delay);
      clearInterval(repeat);
    };
    /** Move one step. False once it has reached an end or dropped into the notch at zero, where a held key stops. */
    const step = (direction: 1 | -1): boolean => {
      const next = Math.min(1, Math.max(-1, Math.round((input.value() + direction * KEY_STEP) / KEY_STEP) * KEY_STEP));
      input.set(Math.abs(next) < 1e-9 ? 0 : next);
      return Math.abs(next) > 1e-9 && Math.abs(next) < 1;
    };
    const keyOf = (event: KeyboardEvent) => (event.key.length === 1 ? event.key.toLowerCase() : event.key);
    const onDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const direction = KEYS[keyOf(event)];
      if (!direction) return;
      // The arrow keys would otherwise scroll the room away.
      event.preventDefault();
      if (event.repeat) return;
      release();
      held = direction;
      if (!step(direction)) return;
      delay = setTimeout(() => {
        repeat = setInterval(() => {
          if (!step(direction)) release();
        }, KEY_REPEAT);
      }, KEY_DELAY);
    };
    const onUp = (event: KeyboardEvent) => {
      if (KEYS[keyOf(event)] === held) release();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", release);
      release();
    };
  }, [live, keyboard, input]);

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const knob = box.width * 0.72;
    const travel = Math.max(1, box.height - knob);
    const raw = 1 - (2 * (event.clientY - box.top - knob / 2)) / travel;
    const value = Math.min(1, Math.max(-1, raw));
    input.set(Math.abs(value) < DETENT ? 0 : Math.round(value * 100) / 100);
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0 || pointer.current !== null) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = event.pointerId;
    fromPointer(event);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current === event.pointerId) fromPointer(event);
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current === event.pointerId) pointer.current = null;
  };

  const value = disabled ? 0 : input.value();
  const percent = Math.round(Math.abs(value) * 100);
  // The knob is 72% of the track's width tall, so its travel is the track's height less that.
  const knobShift = `calc((var(--throttle-h) - var(--throttle-w) * 0.72 - 4px) * ${((1 - value) / 2).toFixed(4)})`;

  return (
    <div className={cn("flex shrink-0 flex-col items-center gap-1.5 [--throttle-h:10.5rem] [--throttle-w:3.5rem]", className)}>
      <span aria-hidden className="text-2xs font-bold text-ink-3">
        Forward
      </span>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Throttle"
        aria-orientation="vertical"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        aria-valuetext={percent === 0 ? "Stopped" : `${percent}% ${value > 0 ? "forward" : "reverse"}`}
        aria-disabled={disabled || undefined}
        data-throttle
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onContextMenu={(event) => event.preventDefault()}
        className={cn(
          "relative h-(--throttle-h) w-(--throttle-w) touch-none select-none rounded-2xl border-2 border-line-strong bg-sunken outline-offset-2 outline-accent transition-opacity duration-150 focus-visible:outline-2",
          disabled ? "opacity-45" : "cursor-grab active:cursor-grabbing",
        )}
      >
        {/* The slot the knob rides in, filled from zero out to the knob. */}
        <span aria-hidden className="absolute inset-y-[calc(var(--throttle-w)*0.36)] left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-line-strong" />
        <span
          aria-hidden
          className={cn("absolute left-1/2 h-[calc((var(--throttle-h)-var(--throttle-w)*0.72-4px)/2)] w-1.5 -translate-x-1/2 bg-accent", value >= 0 ? "bottom-1/2 origin-bottom" : "top-1/2 origin-top")}
          style={{ transform: `translateX(-50%) scaleY(${Math.abs(value).toFixed(4)})` }}
        />
        {/* The notch at zero. */}
        <span aria-hidden className="absolute inset-x-1.5 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-ink-4" />
        {/* The knob follows the hand exactly: no easing between the hand and the robot. */}
        <span
          aria-hidden
          className="tabular absolute inset-x-0.5 top-0 flex h-[calc(var(--throttle-w)*0.72)] items-center justify-center rounded-xl bg-accent text-sm font-bold text-white shadow-[0_3px_0_var(--accent-edge)]"
          style={{ transform: `translateY(${knobShift})` }}
        >
          {percent}
        </span>
      </div>
      <span aria-hidden className="text-2xs font-bold text-ink-3">
        Reverse
      </span>
    </div>
  );
}
