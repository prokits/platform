"use client";

import { useEffect } from "react";
import { useLabRun } from "@/components/codelab";
import { useGate } from "@/components/lesson";

/**
 * Holds the step until the code lab called `lab` has played one run to its end. For a lab that is only there to be
 * watched: it has no checks, so by itself it would not hold the step at all.
 */
export function RunGate({ lab, hint = "Run the program to continue." }: { lab: string; hint?: string }) {
  const run = useLabRun(lab);
  const gate = useGate({ hint });
  const ran = run !== null;

  useEffect(() => {
    if (ran) gate.pass();
  }, [ran, gate]);

  return null;
}
