"use client";

/**
 * What the replay widgets share that is not a picture: a run worked out of sight from a program and a world, a
 * value kept in the browser, and "has this element come near the screen yet".
 */
import { type RefObject, useEffect, useState, useSyncExternalStore } from "react";
import { type LabWorld, type Recording, type ToolboxEntry, computeRuns } from "@/lib/python";

/* -------------------------------------------------------------------------- */
/*  A run, computed out of sight                                              */
/* -------------------------------------------------------------------------- */

/** One program in one world. Keep the object the same between renders (`useMemo`): a new object is a new run. */
export type RunJob = { code: string; world: LabWorld; maxTime: number; toolbox?: ToolboxEntry[] };

export type ComputedRun = {
  /** "starting" while Python itself is still loading, "running" while the program runs. */
  status: "idle" | "starting" | "running" | "ready" | "failed";
  /** The finished recording, once `ready`. */
  take: Recording | null;
  /** Why there is no recording, or what the program died of. In the lab's own words. */
  problem: string | null;
};

/** Runs `job` in Python, out of sight, once `enabled`, and hands back its recording. */
export function useComputedRun(job: RunJob | null, enabled = true): ComputedRun {
  const [done, setDone] = useState<{ job: RunJob; take: Recording } | null>(null);
  const [loading, setLoading] = useState<RunJob | null>(null);

  useEffect(() => {
    if (!job || !enabled) return;
    const handle = computeRuns(
      { code: job.code, worlds: [job.world], maxTime: job.maxTime, toolbox: job.toolbox },
      ({ takes }) => setDone({ job, take: takes[0] }),
      (phase) => setLoading(phase === "starting" ? job : null),
    );
    return () => handle.stop();
  }, [job, enabled]);

  if (!job || !enabled) return { status: "idle", take: null, problem: null };
  if (done?.job !== job) return { status: loading === job ? "starting" : "running", take: null, problem: null };
  const outcome = done.take.outcome;
  if (outcome?.status === "unavailable" || !done.take.layout) {
    return { status: "failed", take: null, problem: outcome?.error?.message ?? "Python could not load. Check your connection and reload the page." };
  }
  return { status: "ready", take: done.take, problem: outcome?.error ? `${outcome.error.title}. ${outcome.error.message}` : null };
}

/* -------------------------------------------------------------------------- */
/*  Coming on screen                                                          */
/* -------------------------------------------------------------------------- */

/**
 * True once the element has come this near the screen, and from then on. `rootMargin` reaches out past the screen
 * (to get ready early); `threshold` asks for that much of the element to be showing (to start something the
 * learner should see).
 */
export function useSeen(ref: RefObject<Element | null>, options: { rootMargin?: string; threshold?: number } = {}): boolean {
  const [seen, setSeen] = useState(false);
  const { rootMargin, threshold } = options;
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = setTimeout(() => setSeen(true), 0);
      return () => clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin, threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, seen, rootMargin, threshold]);
  return seen;
}

/* -------------------------------------------------------------------------- */
/*  A value kept in the browser                                               */
/* -------------------------------------------------------------------------- */

const listeners = new Set<() => void>();
/** What the browser would not keep, for as long as the page is open. */
const unkept = new Map<string, string>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readStored(key: string | null): string | null {
  if (key === null) return null;
  try {
    return window.localStorage.getItem(key) ?? unkept.get(key) ?? null;
  } catch {
    return unkept.get(key) ?? null;
  }
}

/** Keep a value under `key` (null forgets it) and tell every `useStored` on the page. A full or blocked store is not an error: the widget still works, and remembers until the page is closed. */
export function writeStored(key: string, value: string | null): void {
  unkept.delete(key);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    if (value !== null) unkept.set(key, value);
  }
  for (const listener of [...listeners]) listener();
}

/** What the browser has under `key`. Null on the server, on the first paint, and when there is nothing. */
export function useStored(key: string | null): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readStored(key),
    () => null,
  );
}
