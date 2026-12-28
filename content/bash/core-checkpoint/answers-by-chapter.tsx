"use client";

import { useContext, useEffect } from "react";
import { useStored, writeStored } from "@/components/codelab/replay-run";
import { StepApiContext, useStepStatus } from "@/components/lesson/context";
import { findCourse } from "@/lib/course";

const key = "setpoint:linux:core-checkpoint:first-2";
const chapters = findCourse("linux")!.chapters;
// One primary chapter per step, in the order of the questions.
const topics = ["command-line", "filesystem", "permissions", "text-processing", "text-processing", "processes", "processes", "bash", "bash", "bash"];

export function FirstAttempt() {
  const step = useContext(StepApiContext)?.index;
  const tone = useStepStatus()?.ui.feedback?.tone;
  const saved = useStored(key);

  useEffect(() => {
    if (step === undefined || !tone) return;
    const marks = (saved ?? "").padEnd(topics.length, "-").split("");
    if (marks[step] !== "-") return;
    marks[step] = tone === "correct" ? "1" : "0";
    writeStored(key, marks.join(""));
  }, [step, tone, saved]);

  return null;
}

export function AnswersByChapter() {
  const marks = useStored(key);
  const status = useStepStatus();
  if (!marks || !(status?.done || status?.ui.feedback?.tone === "correct")) return null;

  return (
    <table>
      <thead>
        <tr>
          <th>Chapter</th>
          <th>Right first time</th>
          <th>Skipped</th>
        </tr>
      </thead>
      <tbody>
        {chapters.map(({ title, slug }) => {
          const answers = topics.flatMap((topic, i) => (topic === slug ? [marks[i]] : []));
          if (!answers.length) return null;
          return (
            <tr key={slug}>
              <td>{title}</td>
              <td>{answers.filter((a) => a === "1").length} of {answers.length}</td>
              <td>{answers.filter((a) => a === "-").length}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
