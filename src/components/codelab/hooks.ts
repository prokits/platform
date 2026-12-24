"use client";

import { type RefObject, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { LessonInfoContext } from "@/components/lesson/context";
import { type RuntimeStatus, runtime } from "@/lib/python";
import { PASSED_PREFIX, readPassing, watchSaved } from "./saved";

/**
 * The lesson this widget sits in, as the course numbers it: "3.4". Null outside a lesson (the playground, a dev page).
 * The toolbox uses it to choose which version of a function a program gets, and to say where one was written.
 */
export function useLessonLabel(): string | null {
  const info = useContext(LessonInfoContext);
  return info ? `${info.chapterNumber}.${info.lessonNumber}` : null;
}

const never = () => () => {};

/** False on the server and on the first paint, true from then on: for what only the browser can know. */
export function useAwake(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

/** The learner's own program that last passed the lab called `id`, kept current while both are on the page. Null when there is none. */
export function usePassing(id: string | undefined): string | null {
  const subscribe = useCallback((changed: () => void) => (id === undefined ? () => {} : watchSaved(PASSED_PREFIX + id, changed)), [id]);
  return useSyncExternalStore(
    subscribe,
    () => (id === undefined ? null : readPassing(id)),
    () => null,
  );
}

/** True once `value` has been true for `ms`. Keeps a spinner from flashing up for an instant. */
export function useDelayed(value: boolean, ms: number): boolean {
  // One token for each stretch of `value` being true, and the token whose wait is over.
  const token = useMemo(() => (value ? {} : null), [value]);
  const [waited, setWaited] = useState<object | null>(null);
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => setWaited(token), ms);
    return () => clearTimeout(timer);
  }, [token, ms]);
  return token !== null && waited === token;
}

/** Whether Python is loaded: "cold" until something asks for it. */
export function useRuntimeStatus(): RuntimeStatus {
  return useSyncExternalStore(runtime.subscribe, runtime.getStatus, () => "cold" as const);
}

/**
 * The same value until its contents change: for arrays and objects written inline in a lesson file,
 * which are new objects on every render.
 */
export function useStable<T>(value: T): T {
  const key = JSON.stringify(value ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => value, [key]);
}

/** Start loading Python a little before the element is on screen, so the first Run does not wait for all of it. */
export function useWarmPython(ref: RefObject<Element | null>, enabled = true): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    if (typeof IntersectionObserver === "undefined") {
      runtime.warm();
      return;
    }
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        runtime.warm();
        near.disconnect();
      },
      { rootMargin: "400px" },
    );
    near.observe(el);
    return () => near.disconnect();
  }, [ref, enabled]);
}
