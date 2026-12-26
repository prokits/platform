"use client";

import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import {
  BatchRunner,
  type BatchRunnerProps,
  ClipQuiz,
  type ClipQuizProps,
  CodeLab,
  type CodeLabProps,
  ExplainMoment,
  type ExplainMomentProps,
  FlightRecorder,
  type FlightRecorderProps,
  type LabResult,
  LessonLab,
  type LessonLabProps,
  OrderAndRun,
  type OrderAndRunProps,
  useLabCode,
  useLabRun,
} from "@/components/codelab";
import { Lesson, Option, Quiz, Step } from "@/components/lesson";
import { type LessonInfo, LessonInfoProvider } from "@/components/lesson/context";
import { DrawPrediction, type DrawPredictionProps, PredictPanel, type PredictPanelProps } from "@/components/robot";
import { runtime } from "@/lib/python";
import { readSpec } from "../spec";

/**
 * What `?spec=` holds, or names (spec.ts). One widget, optionally with a code lab above it (for `program={{ lab }}`), inside a
 * <PredictPanel>, or as the first step of a two-step lesson (to see the gate hold and open the Continue button).
 */
type Spec = {
  order?: Omit<OrderAndRunProps, "children"> & { text?: string };
  batch?: BatchRunnerProps;
  draw?: DrawPredictionProps;
  clip?: ClipQuizProps;
  recorder?: FlightRecorderProps;
  explain?: ExplainMomentProps;
  /** A lesson question, for seeing what its feedback looks like on the lesson bar. */
  quiz?: { question: string; options: { label: string; correct?: boolean; feedback?: string }[] };
  lab?: Omit<CodeLabProps, "children">;
  /** A code lab the way a lesson file gets it: wide, and holding the step. */
  lessonLab?: Omit<LessonLabProps, "children">;
  /** A second lesson lab, in the widget's place (so inside `predict`, if there is one): for two labs under one `storageKey`. */
  second?: Omit<LessonLabProps, "children">;
  predict?: Omit<PredictPanelProps, "children">;
  step?: boolean;
  /** The id of a lab on the page: what another widget can read of it is written out in a `data-probe` element. */
  probe?: string;
  /** Pretend the page is this lesson ("3.4"), for widgets that ask which lesson they are in: the toolbox does. */
  lesson?: string;
};

/** Just enough of a lesson for a widget to find out its number. */
function pretendLesson(label: string): LessonInfo {
  const [chapter, lesson] = label.split(".").map(Number);
  return { id: "dev", title: "Dev page", summary: "", minutes: 1, chapterTitle: "Dev", chapterNumber: chapter || 0, lessonNumber: lesson || 0, hardware: false, course: "robotics", backHref: "/", next: null };
}

/** What the registry says about a lab, as attributes a test can read. */
function Probe({ id }: { id: string }) {
  const code = useLabCode(id);
  const run = useLabRun(id);
  return (
    <output
      data-probe={id}
      data-code={code ?? ""}
      data-found={code !== null}
      data-run-code={run?.code ?? ""}
      data-run-status={run?.result.status ?? ""}
      data-run-seconds={run ? run.result.time.toFixed(2) : ""}
      data-run-takes={run?.takes.length ?? 0}
      data-run-frames={run?.takes[0]?.count ?? 0}
      hidden
    />
  );
}

const never = () => () => {};

export function WidgetFixture() {
  // The query string is only known in the browser, so nothing renders until then.
  const search = useSyncExternalStore(
    never,
    () => window.location.search,
    () => null,
  );
  const spec = useMemo<Spec | null>(() => {
    if (search === null) return null;
    try {
      return JSON.parse(readSpec(new URLSearchParams(search)) ?? "") as Spec;
    } catch {
      return null;
    }
  }, [search]);
  useEffect(() => {
    window.__labResults = [];
    window.__python = runtime;
  }, []);
  if (search === null) return null;
  if (!spec) return <main className="p-6 text-sm">Give this page ?spec= with JSON that holds order, batch or draw.</main>;

  let widget: ReactNode = null;
  if (spec.order) {
    const { text, ...props } = spec.order;
    widget = (
      <OrderAndRun {...props} onResult={(result: LabResult) => window.__labResults?.push(result)}>
        {text ? <p>{text}</p> : null}
      </OrderAndRun>
    );
  } else if (spec.batch) widget = <BatchRunner {...spec.batch} />;
  else if (spec.draw) widget = <DrawPrediction {...spec.draw} />;
  else if (spec.clip) widget = <ClipQuiz {...spec.clip} />;
  else if (spec.recorder) widget = <FlightRecorder {...spec.recorder} />;
  else if (spec.explain) widget = <ExplainMoment {...spec.explain} />;
  else if (spec.quiz)
    widget = (
      <Quiz>
        <p>{spec.quiz.question}</p>
        {spec.quiz.options.map((option) => (
          <Option key={option.label} correct={option.correct} feedback={option.feedback}>
            {option.label}
          </Option>
        ))}
      </Quiz>
    );
  if (spec.second) widget = <LessonLab {...spec.second} />;
  if (spec.predict) widget = <PredictPanel {...spec.predict}>{widget}</PredictPanel>;

  let body = (
    <>
      {spec.lab ? <CodeLab {...spec.lab} /> : null}
      {spec.lessonLab ? <LessonLab {...spec.lessonLab} /> : null}
      {widget}
      {spec.probe ? <Probe id={spec.probe} /> : null}
    </>
  );
  if (spec.lesson) body = <LessonInfoProvider info={pretendLesson(spec.lesson)}>{body}</LessonInfoProvider>;
  if (spec.step) {
    return (
      <Lesson>
        <Step>{body}</Step>
        <Step>
          <p data-next-step>The next step.</p>
        </Step>
      </Lesson>
    );
  }
  return <main className="mx-auto w-full max-w-[720px] px-5 py-8">{body}</main>;
}
