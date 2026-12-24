"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { useFrame, useRedraw } from "@/components/stage";
import type { Job, RunPath } from "@/lib/learn/jobs";
import type { TestResult } from "@/lib/learn/tests";
import { EMPTY_NOTEBOOK, type Notebook, type Version, packNotebook, unpackNotebook } from "@/lib/learn/notebook";

/**
 * The notebooks of the `<TeachRecorder>`s, kept in this browser under `setpoint:teach:<id>`. Two recorders with the same
 * notebook, on one page or in two tabs, show the same work.
 */

const PREFIX = "setpoint:teach:";

export class NotebookStore {
  private readonly key: string;
  private book: Notebook = EMPTY_NOTEBOOK;
  private loaded = false;
  private readonly listeners = new Set<() => void>();

  constructor(id: string) {
    this.key = PREFIX + id;
  }

  subscribe = (listener: () => void): (() => void) => {
    if (this.listeners.size === 0) window.addEventListener("storage", this.elsewhere);
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) window.removeEventListener("storage", this.elsewhere);
    };
  };

  get = (): Notebook => {
    if (!this.loaded) {
      this.loaded = true;
      this.book = unpackNotebook(this.read());
    }
    return this.book;
  };

  change(next: (book: Notebook) => Notebook): void {
    const book = next(this.get());
    if (book === this.book) return;
    this.book = book;
    try {
      window.localStorage.setItem(this.key, packNotebook(book));
    } catch {
      // Storage is full or blocked: everything still works until the page is closed.
    }
    this.tell();
  }

  private read(): string | null {
    try {
      return window.localStorage.getItem(this.key);
    } catch {
      return null;
    }
  }

  /** Another tab wrote to the same notebook. */
  private elsewhere = (event: StorageEvent): void => {
    if (event.key !== this.key && event.key !== null) return;
    this.book = unpackNotebook(this.read());
    this.tell();
  };

  private tell(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

const stores = new Map<string, NotebookStore>();

function storeOf(id: string): NotebookStore {
  let store = stores.get(id);
  if (!store) stores.set(id, (store = new NotebookStore(id)));
  return store;
}

const nothing = () => () => {};

/** The notebook under this id. Empty on the server and until the page has woken up (`ready`). */
export function useNotebook(id: string): { book: Notebook; store: NotebookStore; ready: boolean } {
  const store = storeOf(id);
  const book = useSyncExternalStore(store.subscribe, store.get, () => EMPTY_NOTEBOOK);
  const ready = useSyncExternalStore(
    nothing,
    () => true,
    () => false,
  );
  return { book, store, ready };
}

/* -------------------------------------------------------------------------- */
/*  Work done between frames                                                  */
/* -------------------------------------------------------------------------- */

/** Of a frame's 16 ms, how much a job may take. */
const BUDGET_MS = 9;

class Task {
  private readonly job: Job<unknown>;
  private readonly most: number;
  private readonly ended: (value: unknown) => void;
  private over = false;

  constructor(job: Job<unknown>, most: number, ended: (value: unknown) => void) {
    this.job = job;
    this.most = most;
    this.ended = ended;
  }

  /** One frame's worth. */
  frame(): void {
    const began = performance.now();
    for (let k = 0; k < this.most && !this.over && (k === 0 || performance.now() - began < BUDGET_MS); k++) {
      const step = this.job.next();
      if (!step.done) continue;
      this.over = true;
      this.ended(step.value);
    }
  }
}

export type Worker = {
  /** True while a job is under way. */
  busy: boolean;
  /** Start a job; one that was running is dropped. `perFrame` caps the slices taken in one frame, so that a quick job can be watched. */
  start: <T>(job: Job<T>, ended: (value: T) => void, perFrame?: number) => void;
  stop: () => void;
};

/** Runs one long job at a time, a slice in every animation frame, while the widget is on screen. */
export function useWorker(onScreen: boolean, everyFrame?: () => void): Worker {
  const [task, setTask] = useState<Task | null>(null);
  useFrame(() => {
    task?.frame();
    everyFrame?.();
  }, task !== null && onScreen);
  const start = useCallback(<T,>(job: Job<T>, ended: (value: T) => void, perFrame = Infinity) => {
    const mine: Task = new Task(job, perFrame, (value) => {
      setTask((now) => (now === mine ? null : now));
      ended(value as T);
    });
    setTask(mine);
  }, []);
  const stop = useCallback(() => setTask(null), []);
  return { busy: task !== null, start, stop };
}

/* -------------------------------------------------------------------------- */
/*  Where the runs of a test went                                             */
/* -------------------------------------------------------------------------- */

const paths = new Map<string, readonly RunPath[]>();

/** The same for two networks taught from the same recordings: they are the same network. */
export const pathKey = (version: Version, key: string): string => `${version.takes.map((ref) => ref.stamp).join("|")}#${key}`;

/** The lines a test's runs drew, if they have been driven since the page was opened. They are not stored: driving them again takes a moment. */
export const pathsOf = (version: Version, key: string): readonly RunPath[] | undefined => paths.get(pathKey(version, key));
export const keepPaths = (version: Version, key: string, runs: readonly RunPath[]): void => void paths.set(pathKey(version, key), runs);

/* -------------------------------------------------------------------------- */
/*  Results to compare with                                                   */
/* -------------------------------------------------------------------------- */

const asides = new Map<string, TestResult>();

/** A test nobody pressed a button for: what the sample driver's network does with the same starts, or this network in the clean corridor. */
export type Aside = { key: string; make: () => Job<TestResult> };

/** Works out the asides that are wanted, one after another, while the widget is on screen. */
export function useAsides(wanted: readonly Aside[], onScreen: boolean): (key: string) => TestResult | undefined {
  const redraw = useRedraw();
  const worker = useWorker(onScreen);
  const next = wanted.find((aside) => !asides.has(aside.key));
  useFrame(() => {
    if (!next) return;
    worker.start(next.make(), (result) => {
      asides.set(next.key, result);
      redraw();
    });
  }, next !== undefined && !worker.busy && onScreen);
  return (key) => asides.get(key);
}
