"use client";

import { createContext, useContext, useEffect, useReducer, useRef, useState } from "react";

/** True while the enclosing stage is on screen. Animation loops pause themselves when it is not. */
export const StageVisibleContext = createContext(true);

/**
 * Run `callback(dt, t)` once per animation frame, with dt in seconds.
 * Pauses when `active` is false, when the tab is hidden, and when the enclosing <Stage> scrolls off screen.
 * dt is capped at 50 ms so a simulation never takes a giant step after a stall.
 */
export function useFrame(callback: (dt: number, t: number) => void, active = true): void {
  const visible = useContext(StageVisibleContext);
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  });

  useEffect(() => {
    if (!active || !visible) return;
    let raf = 0;
    let last: number | null = null;
    let elapsed = 0;
    const loop = (now: number) => {
      if (last !== null) {
        const dt = Math.min(0.05, (now - last) / 1000);
        elapsed += dt;
        saved.current(dt, elapsed);
      }
      last = now;
      raf = requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      last = null;
      if (!document.hidden) raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, visible]);
}

/** Returns a function that re-renders the component. For mutable simulations stepped inside useFrame. */
export function useRedraw(): () => void {
  const [, redraw] = useReducer((n: number) => (n + 1) % 1_000_000, 0);
  return redraw;
}

/** Create a value once and keep it for the life of the component (for simulation objects). */
export function useConst<T>(create: () => T): T {
  const [value] = useState(create);
  return value;
}

/** True when the user asked the system to reduce motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
