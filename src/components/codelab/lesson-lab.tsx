"use client";

import { Wide, useGate } from "@/components/lesson";
import { CodeLab, type CodeLabProps } from "./code-lab";

export type LessonLabProps = Omit<CodeLabProps, "onPass" | "onResult" | "hardware"> & {
  /** Hold the lesson's Continue button until a run passes. Defaults to true when the lab has checks. */
  gate?: boolean;
  /** Shown on the lesson bar while the gate is closed. */
  hint?: string;
  /** Keep the lab inside the text column, where it stacks its code and simulation, instead of letting it run wide. */
  narrow?: boolean;
};

/**
 * A code lab inside a lesson step. This is what `<CodeLab>` means in a lesson file: it runs wider than the text
 * so the code and the simulation sit side by side, and it holds Continue until a run passes its checks.
 */
export function LessonLab({ gate, hint, narrow = false, ...lab }: LessonLabProps) {
  const gated = gate ?? (lab.checks?.length ?? 0) > 0;
  const body = gated ? <GatedLab hint={hint} {...lab} /> : <CodeLab {...lab} />;
  return narrow ? body : <Wide>{body}</Wide>;
}

function GatedLab({ hint, ...lab }: CodeLabProps & { hint?: string }) {
  // What the bar asks for is what the lab asks for: every check, in every case, or in as many cases as `require` says.
  const cases = lab.variants?.length ?? 0;
  const asked = cases === 0 ? "Get every check to pass to continue." : lab.require !== undefined && lab.require < cases ? `Pass ${lab.require} of the ${cases} cases to continue.` : `Pass all ${cases} cases to continue.`;
  const gate = useGate({ hint: hint ?? asked });
  return <CodeLab {...lab} onPass={gate.pass} />;
}
