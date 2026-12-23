"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";
import type { DeviceLink } from "@/lib/hardware/link";

/** How far the knob travels from the middle, as a fraction of the pad's radius. */
const TRAVEL = 0.62;
/** Turning on the spot at full stick is twitchy on a small robot, so turns get a little less than forwards. */
const TURN_GAIN = 0.6;
const DEAD_ZONE = 0.1;

const KEYS: Record<string, { x: number; y: number }> = {
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: 1 },
  s: { x: 0, y: -1 },
  a: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
};

/** Stick position to wheel commands: up is forwards, right turns clockwise. */
export function mixStick(x: number, y: number): { left: number; right: number } {
  const turn = x * TURN_GAIN;
  const left = y + turn;
  const right = y - turn;
  const scale = Math.max(1, Math.abs(left), Math.abs(right));
  return { left: left / scale, right: right / scale };
}

export type JogPadProps = {
  link: DeviceLink;
  /** Largest wheel command the pad will send, 0 to 1. */
  limit: number;
  disabled?: boolean;
  className?: string;
};

/**
 * Drive by hand. Drag the knob, or focus the pad and hold the arrow keys or W A S D.
 *
 * It is a dead-man control: the robot moves only while a finger or a key is down. The pad takes hold
 * of the link on the way down and lets go on the way up, and the link stops the robot when nobody
 * holds it. If the page freezes or the tab closes mid-drive, the firmware's watchdog stops the robot.
 */
export function JogPad({ link, limit, disabled = false, className }: JogPadProps) {
  const hintId = useId();
  const pad = useRef<HTMLDivElement>(null);
  const release = useRef<(() => void) | null>(null);
  const keys = useRef(new Set<string>());
  const pointer = useRef<number | null>(null);
  const limitRef = useRef(limit);
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const [driving, setDriving] = useState(false);

  useEffect(() => {
    limitRef.current = limit;
  }, [limit]);

  const send = useCallback(
    (x: number, y: number) => {
      setStick({ x, y });
      const { left, right } = mixStick(x, y);
      link.wheels(left * limitRef.current, right * limitRef.current);
    },
    [link],
  );

  const begin = useCallback(() => {
    if (release.current) return;
    release.current = link.hold();
    setDriving(true);
  }, [link]);

  /** Take the hands off the robot: forget the keys and the finger, and give the link back. */
  const drop = useCallback(() => {
    keys.current.clear();
    const id = pointer.current;
    pointer.current = null;
    if (id !== null && pad.current?.hasPointerCapture(id)) pad.current.releasePointerCapture(id);
    release.current?.();
    release.current = null;
  }, []);

  /** Let go of everything and centre the knob. Safe to call at any time, any number of times. */
  const letGo = useCallback(() => {
    drop();
    setStick({ x: 0, y: 0 });
    setDriving(false);
  }, [drop]);

  // An emergency stop, a lost connection or a hidden page ends the drive from outside: forget the
  // finger that is still down, so the robot does not lurch when things come back.
  useEffect(() => {
    const off = link.subscribe((event) => {
      if (event.type === "estop") letGo();
      else if (event.type === "status" && (event.status.state !== "connected" || event.status.suspended)) letGo();
    });
    return () => {
      off();
      letGo();
    };
  }, [link, letGo]);

  // Disabled from outside mid-drive: let the robot go at once. The knob is drawn centred below.
  useEffect(() => {
    if (disabled) drop();
  }, [disabled, drop]);
  const knob = disabled ? { x: 0, y: 0 } : stick;
  const active = driving && !disabled;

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
    send(x, y);
  };

  const fromKeys = () => {
    let x = 0;
    let y = 0;
    for (const key of keys.current) {
      x += KEYS[key].x;
      y += KEYS[key].y;
    }
    send(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0 || pointer.current !== null) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = event.pointerId;
    keys.current.clear();
    begin();
    fromPointer(event);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId || !release.current) return;
    fromPointer(event);
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current === event.pointerId) letGo();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === " ") {
      event.preventDefault();
      letGo();
      link.stop();
      return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!(key in KEYS)) return;
    // Arrow keys would otherwise scroll the page out from under the robot.
    event.preventDefault();
    if (event.repeat || pointer.current !== null) return;
    keys.current.add(key);
    begin();
    fromKeys();
  };

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!keys.current.delete(key)) return;
    if (keys.current.size === 0) letGo();
    else fromKeys();
  };

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div
        ref={pad}
        role="application"
        aria-roledescription="jog pad"
        aria-label="Drive the robot"
        aria-describedby={hintId}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : 0}
        data-driving={active || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={letGo}
        onContextMenu={(event) => event.preventDefault()}
        className={cn(
          "relative aspect-square w-full max-w-56 touch-none select-none rounded-full border-2 border-line-strong bg-sunken",
          "outline-offset-4 transition-opacity duration-150",
          disabled ? "opacity-45" : "cursor-grab data-[driving]:cursor-grabbing",
        )}
      >
        <span aria-hidden className="absolute left-1/2 top-[14%] h-[72%] w-0.5 -translate-x-1/2 rounded-full bg-line-strong" />
        <span aria-hidden className="absolute left-[14%] top-1/2 h-0.5 w-[72%] -translate-y-1/2 rounded-full bg-line-strong" />
        <ChevronUp aria-hidden strokeWidth={2.5} className="absolute left-1/2 top-1.5 size-5 -translate-x-1/2 text-ink-4" />
        <ChevronDown aria-hidden strokeWidth={2.5} className="absolute bottom-1.5 left-1/2 size-5 -translate-x-1/2 text-ink-4" />
        <ChevronLeft aria-hidden strokeWidth={2.5} className="absolute left-1.5 top-1/2 size-5 -translate-y-1/2 text-ink-4" />
        <ChevronRight aria-hidden strokeWidth={2.5} className="absolute right-1.5 top-1/2 size-5 -translate-y-1/2 text-ink-4" />
        {/* The knob follows the finger exactly: no easing between the hand and the robot. */}
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 size-[34%] rounded-full bg-accent shadow-[0_3px_0_var(--accent-edge)]"
          style={{ transform: `translate(calc(-50% + ${(knob.x * TRAVEL * 147).toFixed(1)}%), calc(-50% - ${(knob.y * TRAVEL * 147).toFixed(1)}%))` }}
        />
      </div>
      <p id={hintId} className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-sm text-ink-3">
        Drag, or hold
        <span className="inline-flex gap-0.5">
          <Kbd>W</Kbd>
          <Kbd>A</Kbd>
          <Kbd>S</Kbd>
          <Kbd>D</Kbd>
        </span>
        or the arrow keys.
        <span className="basis-full">It stops when you let go.</span>
      </p>
    </div>
  );
}
