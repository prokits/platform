"use client";

import { useSyncExternalStore } from "react";

/**
 * Learner progress, kept in this browser's localStorage. There is no account system yet;
 * this module is the single place to swap in a server-backed store later.
 */

export type LessonProgress = {
  /** Index of the furthest step reached. */
  step: number;
  /** Number of steps the lesson had when last opened. */
  steps: number;
  done: boolean;
  /** Epoch milliseconds of first completion. */
  doneAt?: number;
};

export type ProgressState = {
  version: 1;
  lessons: Record<string, LessonProgress>;
  /** The lesson most recently opened, for "Continue". */
  last?: string;
};

const KEY = "setpoint:progress";
const EMPTY: ProgressState = { version: 1, lessons: {} };

let state: ProgressState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load(): void {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProgressState;
      if (parsed && parsed.version === 1 && typeof parsed.lessons === "object") state = parsed;
    }
  } catch {
    // Unreadable or blocked storage: carry on with in-memory progress.
  }
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    try {
      state = event.newValue ? (JSON.parse(event.newValue) as ProgressState) : EMPTY;
    } catch {
      state = EMPTY;
    }
    listeners.forEach((l) => l());
  });
}

function commit(next: ProgressState): void {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: progress still works for this session.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  load();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot(): ProgressState {
  load();
  return state;
}

export const progress = {
  get: snapshot,

  /** Record that the learner opened a lesson and how far they are. Never moves backwards. */
  reach(lessonId: string, step: number, steps: number): void {
    load();
    const current = state.lessons[lessonId];
    if (current && current.step >= step && current.steps === steps && state.last === lessonId) return;
    commit({
      ...state,
      last: lessonId,
      lessons: {
        ...state.lessons,
        [lessonId]: { step: Math.max(step, current?.step ?? 0), steps, done: current?.done ?? false, doneAt: current?.doneAt },
      },
    });
  },

  complete(lessonId: string, steps: number): void {
    load();
    const current = state.lessons[lessonId];
    if (current?.done) return;
    commit({
      ...state,
      last: lessonId,
      lessons: { ...state.lessons, [lessonId]: { step: Math.max(steps - 1, 0), steps, done: true, doneAt: Date.now() } },
    });
  },

  resetLesson(lessonId: string): void {
    load();
    const lessons = { ...state.lessons };
    delete lessons[lessonId];
    commit({ ...state, lessons });
  },

  resetAll(): void {
    load();
    commit(EMPTY);
  },
};

/** Progress for the whole course. Empty on the server and during hydration, then the stored value. */
export function useProgress(): ProgressState {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

export function useLessonProgress(lessonId: string): LessonProgress | undefined {
  return useProgress().lessons[lessonId];
}

/** True once the stored progress has been read (i.e. after hydration on the client). */
export function useProgressReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
