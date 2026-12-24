"use client";

import { Children, type ReactElement, type ReactNode, cloneElement, isValidElement } from "react";
import type { LessonLabProps } from "@/components/codelab";
import { asPython, bestGain, useAnswers } from "./answers";

/** The smallest gain that gets round the test loop at 0.25 m/s in the simulator, rad/s: 0.80 leaves the tape at 7.5 s. */
const LAPS_FROM = 0.82;

/**
 * Hands the learner's nine answers to the code lab, so that nobody has to copy and paste a list. The lesson file writes
 * an ordinary `<CodeLab>`, which keeps the checkers and the lesson's own index able to find it, with a case named
 * `label` that says what to do while there are no answers. Once there are nine, that case drives with them:
 *
 *   <MyAnswersLab label="Your answers"><CodeLab id="policies" ... /></MyAnswersLab>
 *
 * The list is in the case, not in the program: the learner's saved program stays as it is when the answers change.
 */
export function MyAnswersLab({ label, children }: { label: string; children: ReactNode }) {
  const { examples, sample } = useAnswers();
  const lab = Children.toArray(children).find((child): child is ReactElement<Partial<LessonLabProps>> => isValidElement(child));
  if (!lab) return null;
  if (!examples) return lab;
  // A policy too gentle for the corners is off the tape before 8 s: there is no use in watching it lean on the wall.
  const mine = sample ? { call: "drive(SAMPLE)" } : { call: `MINE = ${asPython(examples)}; drive(MINE)`, ...(bestGain(examples) < LAPS_FROM ? { maxTime: 10 } : {}) };
  return cloneElement(
    lab,
    { variants: lab.props.variants?.map((variant) => (variant.label === label ? { ...variant, ...mine } : variant)) },
    <>
      {lab.props.children}
      {sample && <p>You are using the sample answers, so for now both cases drive with the same nine.</p>}
    </>,
  );
}
