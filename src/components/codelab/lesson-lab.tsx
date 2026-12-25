"use client";

import { Wide, useGate } from "@/components/lesson";
import { CodeLab, type CodeLabProps } from "./code-lab";

export type LessonLabProps = Omit<CodeLabProps, "onPass" | "onPassedBefore" | "onResult" | "hardware" | "watched"> & {
  /**
   * What holds the lesson's Continue button.
   * - `true`: a run that passes. The default when the lab, or any of its cases, has checks.
   * - `"ran"`: one run played to its end without an error, whatever the checks say. For a lab that is there to be
   *   watched or tried, which by itself would not hold the step at all. In a lab with a `project` it is the project's
   *   run that counts. Checks that do not hold are shown, with no advice to change the code.
   * - `false`: nothing. The default when there are no checks.
   */
  gate?: boolean | "ran";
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
  const gated = gate ?? [lab, ...(lab.variants ?? [])].some((part) => (part.checks?.length ?? 0) > 0);
  const body = gated === "ran" ? <RanLab hint={hint} {...lab} /> : gated ? <GatedLab hint={hint} {...lab} /> : <CodeLab {...lab} />;
  return narrow ? body : <Wide>{body}</Wide>;
}

/** Holds the step until the program has run: played to its end, with no error and not stopped half way. A lab with a project is run by the project's button. */
function RanLab({ hint, ...lab }: CodeLabProps & { hint?: string }) {
  const gate = useGate({ hint: hint ?? (lab.project ? `Press ${lab.project.label} to continue.` : "Run the program to continue.") });
  return (
    <CodeLab
      {...lab}
      watched
      onPassedBefore={gate.pass}
      onResult={(result) => {
        if (result.run === "practice") return;
        if (result.status === "ok" || result.status === "time-limit") gate.pass();
      }}
    />
  );
}

function GatedLab({ hint, ...lab }: CodeLabProps & { hint?: string }) {
  // What the bar asks for is what the lab asks for: every check, in every case, or in as many cases as `require` says.
  // A case with `checks: []` is there to be watched, and is not counted.
  const cases = lab.variants?.filter((one) => one.checks?.length !== 0).length ?? 0;
  let asked = cases <= 1 ? "Get every check to pass to continue." : lab.require !== undefined && lab.require < cases ? `Pass ${lab.require} of the ${cases} cases to continue.` : cases === 2 ? "Pass both cases to continue." : `Pass all ${cases} cases to continue.`;
  // A lab with a project is passed by the project: its own button, and its own worlds.
  const project = lab.project;
  if (project) {
    const n = project.tracks ?? project.rooms ?? project.buildings ?? project.variants?.length ?? 0;
    const noun = (project.noun?.trim() || "case").toLowerCase();
    const some = project.require !== undefined && project.require < n;
    asked = `Press ${project.label} and pass ${some ? `${project.require} of the ${n} ${noun}s` : n === 1 ? `the ${noun}` : n === 2 ? `both ${noun}s` : `all ${n} ${noun}s`} to continue.`;
  }
  const gate = useGate({ hint: hint ?? asked });
  // A lab passed in an earlier visit has done what the step asks, even when the learner left before pressing Continue.
  return <CodeLab {...lab} onPass={gate.pass} onPassedBefore={gate.pass} />;
}
