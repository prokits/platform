"use client";

/** What a batch of runs runs: a ready-made behaviour, Python the lesson wrote, or the program of a code lab on the page. */
import { useMemo } from "react";
import { findBlanks } from "@/lib/python";
import type { Behaviour } from "@/lib/sim";
import { tidyCode } from "./code-lab";
import { useDelayed } from "./hooks";
import { type SharedLab, findLab, useLabCode, useSharedLab } from "./registry";

export type BatchProgram = Behaviour | { lab: string; fallback?: string };

/** How long to wait for a code lab to turn up on the page before saying it is missing, ms. */
const LAB_WAIT_MS = 1500;

/** True for a program with nothing to run in it: only blank lines and comments. */
function isBlank(code: string): boolean {
  return code.split("\n").every((line) => line.trim() === "" || line.trim().startsWith("#"));
}

export type ProgramInUse = {
  plan: BatchProgram;
  /** The code lab the program is in, when it is in one. */
  labId?: string;
  lab: SharedLab | null;
  /** Why nothing can run, once it is sure: the lab is not on the page, or is not about a rover. */
  problem: string | null;
  /** It is Python, so it runs in the worker. */
  python: boolean;
  /** The lab holds nothing to run, and the lesson gave a program to use instead. */
  useSpare: boolean;
  /** The Python as it stands at the moment of asking, or why it cannot run. `spare`: it is the lesson's own, in place of an empty lab. */
  read: () => { code: string; spare: boolean } | { problem: string };
};

export function useBatchProgram(program: BatchProgram): ProgramInUse {
  const programKey = JSON.stringify(program);
  const plan = useMemo(() => JSON.parse(programKey) as BatchProgram, [programKey]);
  const labId = "lab" in plan ? plan.lab : undefined;
  const fallback = "lab" in plan ? plan.fallback : undefined;
  const written = useLabCode(labId);
  const lab = useSharedLab(labId);
  const missing = useDelayed(labId !== undefined && lab === null, LAB_WAIT_MS);
  const absent = `There is no code lab called "${labId}" on this page.`;

  const read: ProgramInUse["read"] = () => {
    if (!("lab" in plan) && plan.type !== "python") return { problem: "This program is not Python." };
    const typed = "lab" in plan ? findLab(plan.lab)?.code() : tidyCode(plan.code);
    if (typed === undefined) return { problem: absent };
    const spare = fallback !== undefined && isBlank(typed);
    const code = spare ? tidyCode(fallback) : typed;
    if (findBlanks(code).length > 0) return { problem: "The program still has a blank in it. Fill it in, then run again." };
    return { code, spare };
  };

  return {
    plan,
    labId,
    lab,
    problem: lab !== null && lab.kind !== "rover" ? `The code lab "${labId}" does not drive a rover, so its program cannot run here.` : missing ? absent : null,
    python: "lab" in plan || plan.type === "python",
    useSpare: fallback !== undefined && written !== null && isBlank(written),
    read,
  };
}
