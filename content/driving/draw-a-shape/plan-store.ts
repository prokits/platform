"use client";

/**
 * The learner's plan, kept in the browser so a reload does not lose it and so the labs further down the page can
 * read it. One plan per browser, under one key in localStorage.
 */
import { useSyncExternalStore } from "react";
import { type Corner, START } from "./shape-model";

const KEY = "setpoint:draw-a-shape:plan";

/** A new plan: the start corner and nothing else. */
export const EMPTY: readonly Corner[] = [START];

const listeners = new Set<() => void>();
/** The text last read or written, and the plan it stands for: the same text always gives back the same array. */
let known: { raw: string | null; corners: readonly Corner[] } = { raw: null, corners: EMPTY };
/** Where the plan lives when the browser will not let the page store anything. */
let memory: string | null = null;
let blocked = false;

function read(): string | null {
  if (blocked) return memory;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

/** Whatever was stored, as corners. Anything that is not a list of number pairs counts as no plan. */
function parse(raw: string | null): readonly Corner[] {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || value.length === 0) return EMPTY;
    const corners: Corner[] = [];
    for (const pair of value) {
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((n) => typeof n === "number" && Number.isFinite(n))) return EMPTY;
      corners.push({ x: Math.round(pair[0] * 10) / 10, y: Math.round(pair[1] * 10) / 10 });
    }
    return corners;
  } catch {
    return EMPTY;
  }
}

function snapshot(): readonly Corner[] {
  const raw = read();
  if (raw !== known.raw) known = { raw, corners: parse(raw) };
  return known.corners;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab changed the plan.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Replace the plan. Every planner and lab on the page follows. */
export function savePlan(corners: readonly Corner[]): void {
  const raw = JSON.stringify(corners.map((corner) => [corner.x, corner.y]));
  memory = raw;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // Storage is full or blocked: the plan still works for this visit.
    blocked = true;
  }
  known = { raw, corners: [...corners] };
  for (const listener of [...listeners]) listener();
}

const empty = () => EMPTY;

/** The saved plan. The first paint always shows an empty one, as the server did; the saved one follows at once. */
export function usePlan(): readonly Corner[] {
  return useSyncExternalStore(subscribe, snapshot, empty);
}
