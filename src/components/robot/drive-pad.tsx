"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { type PointerEvent, useContext, useEffect, useMemo, useRef } from "react";
import { mixStick } from "@/components/hardware/jog-pad";
import { useStepStatus } from "@/components/lesson";
import { useRedraw } from "@/components/stage";
import { StageVisibleContext } from "@/components/stage/use-frame";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";

export type DriveDirection = "forward" | "back" | "left" | "right";

const KEYS: Record<string, DriveDirection> = {
  ArrowUp: "forward",
  ArrowDown: "back",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "forward",
  s: "back",
  a: "left",
  d: "right",
};

/** How far the knob travels from the middle, as a fraction of the pad's radius. Matches the real robot's pad. */
const TRAVEL = 0.62;
const DEAD_ZONE = 0.1;

export type DriveOptions = {
  /** Wheel command when driving straight, as a fraction of full speed, and the most the stick can ask for. Defaults to 0.6. */
  forward?: number;
  /** Wheel command when the keys spin the rover on the spot (one wheel forwards, one back). Defaults to 0.5. */
  spin?: number;
};

export type DriveInput = {
  /** The wheel commands the learner is asking for right now, each -1..1. Read it in a controller. */
  wheels: () => { left: number; right: number };
  /** True while a key is held or the knob is off centre. */
  active: () => boolean;
  /** Where the knob is, each -1..1: x to the right, y forwards. Follows the keys too, so the pad shows what is held. */
  knob: () => { x: number; y: number };
  press: (direction: DriveDirection) => void;
  release: (direction: DriveDirection) => void;
  /** Move the knob. (0, 0) lets go. */
  stick: (x: number, y: number) => void;
  clear: () => void;
};

/**
 * What the learner's hands are asking the rover to do. Give it to a <DrivePad>, and read it in the
 * simulator's controller:
 *
 *   const drive = useDriveInput();
 *   const sim = useRoverSim({ world, controller: (robot) => { const c = drive.wheels(); robot.setWheels(c.left, c.right); } });
 *   <Stage controls={<DrivePad input={drive} />}> ... </Stage>
 */
export function useDriveInput(options: DriveOptions = {}): DriveInput {
  const { forward = 0.6, spin = 0.5 } = options;
  const redraw = useRedraw();
  const state = useRef({ held: new Set<DriveDirection>(), x: 0, y: 0 }).current;
  const gains = useRef({ forward, spin });
  useEffect(() => {
    gains.current = { forward, spin };
  });

  return useMemo<DriveInput>(() => {
    const fromKeys = () => ({
      f: (state.held.has("forward") ? 1 : 0) - (state.held.has("back") ? 1 : 0),
      t: (state.held.has("left") ? 1 : 0) - (state.held.has("right") ? 1 : 0),
    });
    return {
      active: () => state.held.size > 0 || state.x !== 0 || state.y !== 0,
      knob: () => {
        if (state.x !== 0 || state.y !== 0) return { x: state.x, y: state.y };
        const { f, t } = fromKeys();
        const length = Math.hypot(f, t) || 1;
        return { x: -t / length, y: f / length };
      },
      wheels: () => {
        const g = gains.current;
        if (state.x !== 0 || state.y !== 0) {
          // The same mixing as the real robot's pad, so the two feel alike.
          const { left, right } = mixStick(state.x, state.y);
          return { left: left * g.forward, right: right * g.forward };
        }
        const { f, t } = fromKeys();
        if (f === 0) return { left: -t * g.spin, right: t * g.spin };
        // Driving and steering together: an arc. The inner wheel slows to half the outer one.
        const base = f * g.forward;
        const bend = t * g.forward * 0.5;
        return { left: base - bend * f, right: base + bend * f };
      },
      press: (direction) => {
        if (state.held.has(direction)) return;
        state.held.add(direction);
        redraw();
      },
      release: (direction) => {
        if (state.held.delete(direction)) redraw();
      },
      stick: (x, y) => {
        if (state.x === x && state.y === y) return;
        state.x = x;
        state.y = y;
        redraw();
      },
      clear: () => {
        if (state.held.size === 0 && state.x === 0 && state.y === 0) return;
        state.held.clear();
        state.x = 0;
        state.y = 0;
        redraw();
      },
    };
  }, [state, redraw]);
}

/** True when a key press belongs to something the learner is typing in. */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable || Boolean(el.closest(".cm-editor"));
}

export type DrivePadProps = {
  input: DriveInput;
  disabled?: boolean;
  /**
   * Listen for the arrow keys and W A S D on the whole page while this pad is on screen and its step is the
   * one the learner is on. Defaults to true. Set false when another widget on the step needs those keys.
   */
  keyboard?: boolean;
  className?: string;
};

/**
 * Drive the simulated rover by hand: drag the knob, or hold the arrow keys or W A S D. The rover moves only
 * while something is held, and the knob springs back to the middle. It looks and mixes like the pad that
 * drives a real robot (`JogPad` in components/hardware), so a learner who connects one later meets the same control.
 * Put it in a <Stage>'s `controls`.
 */
export function DrivePad({ input, disabled = false, keyboard = true, className }: DrivePadProps) {
  const visible = useContext(StageVisibleContext);
  const status = useStepStatus();
  const listening = keyboard && !disabled && visible && (status ? status.current : true);
  const pointer = useRef<number | null>(null);

  useEffect(() => {
    if (!listening) {
      input.clear();
      return;
    }
    const keyOf = (event: KeyboardEvent) => (event.key.length === 1 ? event.key.toLowerCase() : event.key);
    const onDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const direction = KEYS[keyOf(event)];
      if (!direction) return;
      // The arrow keys would otherwise scroll the room out from under the rover.
      event.preventDefault();
      if (!event.repeat) input.press(direction);
    };
    const onUp = (event: KeyboardEvent) => {
      const direction = KEYS[keyOf(event)];
      if (direction) input.release(direction);
    };
    const onBlur = () => input.clear();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      input.clear();
    };
  }, [listening, input]);

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const reach = (box.width / 2) * TRAVEL;
    let x = (event.clientX - (box.left + box.width / 2)) / reach;
    let y = -(event.clientY - (box.top + box.height / 2)) / reach;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    if (length < DEAD_ZONE) {
      x = 0;
      y = 0;
    }
    input.stick(x, y);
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
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    input.stick(0, 0);
  };

  const knob = disabled ? { x: 0, y: 0 } : input.knob();
  const driving = !disabled && input.active();

  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-x-7 gap-y-3 sm:col-span-full", className)}>
      <div
        role="img"
        aria-label="Drive pad. Drag the knob to drive the rover, or hold the arrow keys."
        data-driving={driving || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onContextMenu={(event) => event.preventDefault()}
        className={cn(
          "relative aspect-square w-40 shrink-0 touch-none select-none rounded-full border-2 border-line-strong bg-sunken transition-opacity duration-150",
          disabled ? "opacity-45" : "cursor-grab data-[driving]:cursor-grabbing",
        )}
      >
        <span aria-hidden className="absolute left-1/2 top-[14%] h-[72%] w-0.5 -translate-x-1/2 rounded-full bg-line-strong" />
        <span aria-hidden className="absolute left-[14%] top-1/2 h-0.5 w-[72%] -translate-y-1/2 rounded-full bg-line-strong" />
        <ChevronUp aria-hidden strokeWidth={2.5} className="absolute left-1/2 top-1 size-5 -translate-x-1/2 text-ink-4" />
        <ChevronDown aria-hidden strokeWidth={2.5} className="absolute bottom-1 left-1/2 size-5 -translate-x-1/2 text-ink-4" />
        <ChevronLeft aria-hidden strokeWidth={2.5} className="absolute left-1 top-1/2 size-5 -translate-y-1/2 text-ink-4" />
        <ChevronRight aria-hidden strokeWidth={2.5} className="absolute right-1 top-1/2 size-5 -translate-y-1/2 text-ink-4" />
        {/* The knob follows the finger exactly: no easing between the hand and the robot. */}
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 size-[34%] rounded-full bg-accent shadow-[0_3px_0_var(--accent-edge)]"
          style={{ transform: `translate(calc(-50% + ${(knob.x * TRAVEL * 147).toFixed(1)}%), calc(-50% - ${(knob.y * TRAVEL * 147).toFixed(1)}%))` }}
        />
      </div>
      <p className="flex max-w-[15rem] flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-sm text-ink-3">
        <span className="[@media(hover:hover)_and_(pointer:fine)]:hidden">Drag the knob to drive. It stops when you let go.</span>
        {keyboard && (
          <span className="hidden flex-wrap items-center justify-center gap-x-1.5 gap-y-1 [@media(hover:hover)_and_(pointer:fine)]:flex">
            Hold the arrow keys or
            <span className="inline-flex gap-0.5">
              <Kbd>W</Kbd>
              <Kbd>A</Kbd>
              <Kbd>S</Kbd>
              <Kbd>D</Kbd>
            </span>
            or drag the knob.
          </span>
        )}
      </p>
    </div>
  );
}
