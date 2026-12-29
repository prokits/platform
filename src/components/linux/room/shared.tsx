"use client";

import { useEffect, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { machine, useMachine } from "@/lib/machine/machine";
import type { Host } from "@/lib/machine/states";

// Include the stage reset and the small segmented controls in the touch targets.
export const labControls =
  "[&_button:not([role=switch])]:min-h-10 [&_button:not([role=switch])]:min-w-10 motion-reduce:[&_button]:transition-none " +
  "motion-reduce:[&_button:active]:transform-none motion-reduce:[&_button:active]:scale-100";
export const machineFailed = "The machine could not start. Choose Try again in the terminal.";

export function Gate({ done, hint }: { done: boolean; hint: string }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (done && !gate.passed) gate.pass();
  }, [done, gate]);
  return null;
}

/** Only one request in flight, even if the guest is slow. Discard replies
 * from a previous machine, directory or visit to this step. `on` says which computer is asked. */
export function useReading(script: string, input = "", mode: "poll" | "search" = "poll", interval = 1000, on: Host = "gull") {
  const ref = useRef<HTMLDivElement>(null);
  const { phase, run, busy } = useMachine();
  const [sample, setSample] = useState<{ run: number; on: Host; input: string; text: string }>();
  useEffect(() => {
    const element = ref.current;
    if (!element || phase !== "ready" || busy) return;
    let visible = false;
    let disposed = false;
    let pending = false;
    let timer: number;
    async function poll() {
      window.clearTimeout(timer);
      if (disposed || document.hidden || !visible || pending) return;
      pending = true;
      const started = performance.now();
      try {
        const answer = await machine.ask(script, { input, on });
        if (!disposed && (answer.code === 0 || mode === "search")) {
          const text = answer.code === 0 ? answer.text : "The search did not finish. Try a shorter pattern.";
          setSample((old) => (old?.input === input && old.run === run && old.on === on && old.text === text ? old : { input, run, on, text }));
        }
      } catch {
        if (!disposed) setSample(mode === "search" ? { input, run, on, text: "The machine did not answer. Try again." } : undefined);
      } finally {
        pending = false;
        if (mode === "poll" && !disposed && visible && !document.hidden)
          timer = window.setTimeout(poll, Math.max(200, interval - (performance.now() - started)));
      }
    }
    function request() {
      window.clearTimeout(timer);
      timer = window.setTimeout(poll, mode === "search" ? 320 : 0);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      request();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", request);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", request);
    };
  }, [script, input, phase, run, busy, mode, interval, on]);
  const latest = phase === "ready" && sample?.run === run && sample.on === on ? sample : undefined;
  return { ref, latest, text: latest?.input === input ? latest.text : undefined };
}
