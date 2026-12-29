"use client";

import "@xterm/xterm/css/xterm.css";
import { useEffect, useImperativeHandle, useRef } from "react";
import { cn } from "@/lib/cn";
import { machine, useMachine } from "@/lib/machine/machine";
import type { Host } from "@/lib/machine/states";

/** The terminal's colours. It is a dark panel in both themes, like the site's other instrument panels. */
const COLOURS = {
  // Clear, so the panel's own colour shows through in both themes.
  background: "#00000000",
  foreground: "#f2f4ff",
  cursor: "#52d6ea",
  cursorAccent: "#111634",
  selectionBackground: "#3a4584",
  black: "#1b2149",
  red: "#ff7a86",
  green: "#6fdd9b",
  yellow: "#ffd45c",
  blue: "#8ea6ff",
  magenta: "#c9a6ff",
  cyan: "#52d6ea",
  white: "#d9def8",
  brightBlack: "#8a95c9",
  brightRed: "#ff9aa3",
  brightGreen: "#94ecb7",
  brightYellow: "#ffe08a",
  brightBlue: "#afc0ff",
  brightMagenta: "#dcc6ff",
  brightCyan: "#8ce8f5",
  brightWhite: "#ffffff",
  scrollbarSliderBackground: "#3a4584",
  scrollbarSliderHoverBackground: "#5866ad",
  scrollbarSliderActiveBackground: "#5866ad",
  overviewRulerBorder: "#00000000",
};

export type TerminalHandle = { focus: () => void };

/** The learner's screen and keyboard on one computer. The machine itself lives in lib/machine and goes on without it. */
export function TerminalView({ on = "gull", className, handle, autoFocus = false }: { on?: Host; className?: string; handle?: React.RefObject<TerminalHandle | null>; autoFocus?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const screen = useRef<{ reset: () => void; focus: () => void; write: (text: string) => void } | null>(null);
  const { run } = useMachine();
  useImperativeHandle(handle, () => ({ focus: () => screen.current?.focus() }), []);

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    let gone = false;
    let undo = () => {};
    const stopWatching = machine.watch();

    void (async () => {
      const [{ Terminal }, { FitAddon }] = await Promise.all([import("@xterm/xterm"), import("@xterm/addon-fit")]);
      const family = getComputedStyle(box).fontFamily;
      // xterm measures each character once. Those that draw lines and boxes are in a font file of their own, which a
      // browser only fetches when it meets one.
      await Promise.all(["14px", "bold 14px"].map((style) => document.fonts.load(`${style} ${family}`, "aW\u2500\u2502\u251c\u25cf\u2191\u2026"))).catch(() => {});
      if (gone) return;
      const term = new Terminal({
        fontFamily: family,
        fontSize: window.innerWidth < 640 ? 12.5 : window.innerWidth < 1400 ? 13.5 : 14.5,
        lineHeight: 1.25,
        cursorBlink: true,
        scrollback: 5000,
        // The width of the scrollbar, which xterm has no plainer name for. It shows while there is something to scroll.
        overviewRuler: { width: 10 },
        theme: COLOURS,
        allowTransparency: true,
        // A command's output is content: let screen readers have it.
        screenReaderMode: true,
        macOptionIsMeta: true,
      });
      // For the sake of screen readers xterm lets these keys pass on to the browser too, and the lesson would scroll with them.
      term.attachCustomKeyEventHandler((event) => {
        if (["Home", "End", "PageUp", "PageDown"].includes(event.key)) event.preventDefault();
        return true;
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      term.open(box);
      const detach = machine.attach((bytes) => term.write(bytes), on);
      const typing = term.onData((text) => machine.send(text, on));
      const resized = term.onResize(({ cols, rows }) => machine.resize(cols, rows, on));
      const measure = () => {
        if (box.clientWidth < 40 || box.clientHeight < 40) return;
        fit.fit();
        machine.resize(term.cols, term.rows, on);
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(box);
      screen.current = term;
      if (autoFocus) term.focus();
      undo = () => {
        observer.disconnect();
        detach();
        typing.dispose();
        resized.dispose();
        term.dispose();
        screen.current = null;
      };
      // A terminal that is shown again (another lesson, or the dock reopened) starts from the shell's prompt.
      if (machine.get().phase === "ready") machine.redraw(on);
      void machine.start();
    })();

    return () => {
      gone = true;
      undo();
      stopWatching();
    };
  }, [autoFocus, on]);

  // On Windows and Linux, browsers keep Ctrl+W for themselves and close the tab. A shell uses it all the time, so ask first.
  useEffect(() => {
    if (/Mac|iP/.test(navigator.platform)) return;
    const ask = (event: BeforeUnloadEvent) => {
      if (host.current?.contains(document.activeElement)) event.preventDefault();
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, []);

  // The machine was restarted: what is on the screen belongs to the old one.
  useEffect(() => {
    screen.current?.reset();
    screen.current?.write(machine.pasting(on));
  }, [run, on]);

  // The padding is on a box of its own: xterm's fit counts its parent's padding as room for text.
  return (
    <div className={cn("h-full w-full", className)}>
      <div ref={host} className="font-mono h-full w-full overflow-hidden" />
    </div>
  );
}
