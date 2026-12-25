"use client";

import { type RefObject, useCallback, useEffect, useMemo, useRef } from "react";
import { useConst } from "@/components/stage";
import { type SharedLab, readShareLink } from "@/lib/python";
import { Cell, type LabController, TextStore } from "./controller";
import type { EditorHandle } from "./editor";
import type { Notice } from "./frame";
import { type LogRow, readRows } from "./log";
import { type Progress, STORAGE_PREFIX, progressIn, readSaved, saveLab, watchSaved } from "./saved";

/**
 * A lab's program: the text in its editor, where it is kept, and how it comes back. The code lab and the reward lab
 * share all of this, so that a program is saved, restored, sent to a laptop and shared between two labs in one way.
 */

/** Code written inside an MDX template literal arrives indented, with a blank first line. Straighten it. */
export function tidyCode(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/^(?:[ ]*\n)+/, "").replace(/\s+$/, "").split("\n");
  const indents = lines.filter((line) => line.trim() !== "").map((line) => line.length - line.trimStart().length);
  const cut = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(Math.min(cut, line.length - line.trimStart().length)).trimEnd()).join("\n") + "\n";
}

/**
 * How tall the code pane has to be to show this program whole, as a CSS length: the pane's 40 px bar, the editor's
 * 24 px of padding, its lines (1.7 × 0.84375 rem each, see the editor's theme) and 10 px for a scrollbar under a
 * line too long for the screen. At least three lines, so a one-line program still looks like a program.
 */
export function heightToRead(code: string): string {
  const lines = Math.max(3, code.split("\n").length);
  return `calc(74px + ${lines} * 1.434375rem)`;
}

/** A "Send me a link" address this page was opened with, read before anything else can change the address. */
let arrived: SharedLab | null = typeof window === "undefined" ? null : readShareLink(window.location.hash);

/** The code a link brought for this lab, once. Takes the code out of the address bar, so a reload does not bring it back over later work. */
function claimShared(id: string): string | null {
  const live = readShareLink(window.location.hash);
  const found = live?.lab === id ? live : arrived?.lab === id ? arrived : null;
  if (!found) return null;
  arrived = null;
  if (live?.lab === id) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  return found.code;
}

export type ProgramOptions = {
  /** The lab's own id, and the name its program is kept under when that is another one. */
  id: string;
  storageKey?: string;
  /** Tidied. What the lab opens with. */
  starter: string;
  /** The program cannot be changed, and nothing is saved. */
  readOnly: boolean;
  lab: LabController;
  notice: Cell<Notice | null>;
  /** The lab's own frame, brought into view when a link brings a program for it. */
  rootRef: RefObject<HTMLElement | null>;
  editorRef: RefObject<EditorHandle | null>;
  /** The phone's view of the code is on screen in place of the editor. */
  phone: boolean;
  /** The rows of the lab's run log, when it keeps one with the program. */
  rows?: Cell<LogRow[]> | null;
  /** The learner passed this lab in an earlier visit. Called once, after the page has loaded. */
  onPassedBefore?: () => void;
};

export type Program = {
  doc: TextStore;
  /** Save now: the program, and this lab's own progress. */
  persist: () => void;
  /** Save now if something is waiting to be saved. */
  flush: () => void;
  /** Every edit comes through here, from the editor or from a blank's field on a phone. */
  changed: (text: string) => void;
  /** Put a whole new program in place: the saved one, the starter, the one a link brought. */
  replace: (text: string, undoable?: boolean) => void;
  /** This lab has been passed. */
  markPassed: () => void;
  /** So many of the lab's hints are open. */
  markHints: (open: number) => void;
  /** The program came in a link, so it is the learner's to look at before it runs. */
  fromLink: () => boolean;
};

export function useProgram({ id, storageKey, starter, readOnly, lab, notice, rootRef, editorRef, phone, rows = null, onPassedBefore }: ProgramOptions): Program {
  const key = STORAGE_PREFIX + (storageKey ?? id);
  const doc = useConst(() => new TextStore(starter));
  /** This lab's own progress, as last read from the browser or made since: a pass, and how many hints are open. */
  const saved = useRef<Progress>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const linked = useRef(false);

  /**
   * Another lab on this page saved the program this one shares (the same `storageKey`): show it here as it now
   * stands, and its log. The two labs are two views of one program, so the learner never finds an old copy.
   */
  const follow = useCallback(() => {
    if (readOnly) return;
    const stored = readSaved(key);
    const code = typeof stored?.code === "string" ? stored.code : starter;
    if (code !== doc.value) {
      editorRef.current?.setDoc(code, { undoable: false });
      doc.replace(code);
      notice.set(null);
    }
    if (rows) rows.set(readRows(stored?.log));
  }, [key, doc, rows, notice, readOnly, starter, editorRef]);

  const persist = useCallback(() => {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (readOnly) return;
    // The program and the log are the key's; the runs that failed, the hints opened and the pass are this lab's own.
    saveLab(
      key,
      id,
      { code: doc.value, starter, log: !rows ? "keep" : rows.value.length > 0 ? rows.value : undefined },
      { failed: lab.failedRuns || undefined, passed: saved.current.passed || undefined, hints: saved.current.hints || undefined },
      follow,
    );
  }, [key, id, lab, doc, rows, readOnly, starter, follow]);

  useEffect(() => watchSaved(key, follow), [key, follow]);

  const saveSoon = useCallback(() => {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(persist, 400);
  }, [persist]);

  const flush = useCallback(() => {
    if (saveTimer.current !== null) persist();
  }, [persist]);

  const changed = useCallback(
    (text: string) => {
      doc.set(text);
      notice.set(null);
      saveSoon();
    },
    [doc, notice, saveSoon],
  );

  const replace = useCallback(
    (text: string, undoable = false) => {
      editorRef.current?.setDoc(text, { undoable });
      doc.replace(text);
      saveSoon();
    },
    [doc, saveSoon, editorRef],
  );

  // After hydration, bring back what the learner had. The first paint always shows the starter, like the server did.
  useEffect(() => {
    if (readOnly) return;
    const stored = readSaved(key);
    if (stored) {
      // The program and the log are shared by every lab under this key. How far the learner got is this lab's own.
      const mine = progressIn(stored, key, id);
      saved.current = { ...mine };
      if (typeof stored.code === "string" && stored.code !== doc.value) replace(stored.code);
      if (typeof mine.failed === "number" && mine.failed > 0) lab.restoreFailedRuns(mine.failed);
      if (mine.passed) {
        lab.restorePassed();
        onPassedBefore?.();
      }
      if (typeof mine.hints === "number" && mine.hints > 0) lab.showHints(mine.hints);
      if (rows) rows.set(readRows(stored.log));
    }
    // "Send me a link" from a phone: the link's code replaces what this browser had, as an edit that can be undone.
    const shared = claimShared(id);
    if (shared !== null) {
      linked.current = true;
      if (shared !== doc.value) {
        replace(shared, true);
        persist();
      }
      notice.set({ kind: "link", text: "This is the code from your link." });
      rootRef.current?.scrollIntoView({ block: "nearest" });
    }
    // Once, on mount: a different key remounts the lab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The author changed the starter while the learner had not touched it: follow.
  const lastStarter = useRef(starter);
  useEffect(() => {
    if (lastStarter.current === starter) return;
    const untouched = doc.value === lastStarter.current;
    lastStarter.current = starter;
    if (untouched) replace(starter);
  }, [starter, doc, replace]);

  // Coming back from the phone view (the screen was turned, or "Edit here"): the editor starts from the
  // starter, so give it the program as it stands.
  useEffect(() => {
    if (!phone) editorRef.current?.setDoc(doc.value, { undoable: false });
  }, [phone, doc, editorRef]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const markPassed = useCallback(() => {
    saved.current.passed = true;
  }, []);
  const markHints = useCallback((open: number) => {
    saved.current.hints = open;
  }, []);
  const fromLink = useCallback(() => linked.current, []);

  return useMemo(() => ({ doc, persist, flush, changed, replace, markPassed, markHints, fromLink }), [doc, persist, flush, changed, replace, markPassed, markHints, fromLink]);
}
