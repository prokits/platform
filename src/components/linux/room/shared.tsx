"use client";

import { useEffect, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { machine, useMachine } from "@/lib/machine/machine";

export function Gate({ done, hint }: { done: boolean; hint: string }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (done && !gate.passed) gate.pass();
  }, [done, gate]);
  return null;
}

/** Only one request in flight, even if the guest is slow. Discard replies
 * from a previous machine, directory or visit to this step. */
export function useReading(script: string, input = "") {
  const ref = useRef<HTMLDivElement>(null);
  const { phase, run, busy } = useMachine();
  const [sample, setSample] = useState<{ run: number; input: string; text: string }>();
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
        const answer = await machine.ask(script, { input });
        if (!disposed && answer.code === 0) {
          setSample((old) => (old?.input === input && old.run === run && old.text === answer.text ? old : { input, run, text: answer.text }));
        }
      } catch {
        if (!disposed) setSample(undefined);
      } finally {
        pending = false;
        if (!disposed && visible && !document.hidden) timer = window.setTimeout(poll, Math.max(200, 1000 - (performance.now() - started)));
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      void poll();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", poll);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", poll);
    };
  }, [script, input, phase, run, busy]);
  return { ref, text: phase === "ready" && sample?.run === run && sample.input === input ? sample.text : undefined };
}
