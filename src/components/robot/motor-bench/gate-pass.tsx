"use client";

import { useEffect } from "react";
import { useGate } from "@/components/lesson";

/** Passes the step's gate when `done` turns true. A component of its own, so a bench with no gate registers none. */
export function GatePass({ hint, done }: { hint: string; done: boolean }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}
