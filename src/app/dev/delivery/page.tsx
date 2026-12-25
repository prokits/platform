import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BatchRunner, ClipQuiz, ExplainMoment, FlightRecorder, LessonLab, type LessonLabProps } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { deliverLab, explainFailure, firstDelivery, firstDeliveryFace, theTurn, twenty } from "./labs";

export const metadata: Metadata = { title: "Fetch and deliver (dev)" };

/** A lab of the chapter under a name of its own, so that nothing done here touches a learner's program. No step is held. */
const dev = (lab: LessonLabProps): LessonLabProps => ({ ...lab, id: `dev-${lab.id}`, gate: false });

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="display-sm mb-4 text-xl">{title}</h2>
      {children}
    </>
  );
}

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">Fetch and deliver</h1>
      <Lesson>
        <Step>
          <Part title="11.1, step 1: it delivered">
            <LessonLab {...dev(firstDelivery)} />
          </Part>
        </Step>
        <Step>
          <Part title="11.1, step 2: twenty buildings it has never seen">
            <PredictPanel question="In how many of 20 new buildings will it deliver?" guess={{ label: "Buildings", min: 0, max: 20, step: 1, unit: "of 20", answer: "measured", tolerance: 2 }} gate="committed">
              <BatchRunner layout="tiles" program={{ lab: "dev-first-delivery" }} variants={twenty} report="rate" gate="ran" />
            </PredictPanel>
          </Part>
        </Step>
        <Step>
          <Part title="11.1, step 5: failures, sorted">
            <BatchRunner layout="tiles" program={{ lab: "dev-first-delivery" }} variants={twenty} report gate="ran" />
          </Part>
        </Step>
        <Step>
          <Part title="11.1, step 6: one failure, five steps">
            <FlightRecorder {...theTurn.record} />
            <div className="mt-8">
              <ClipQuiz {...theTurn.quiz} />
            </div>
          </Part>
        </Step>
        <Step>
          <Part title="11.1, step 7: the fix, measured">
            <LessonLab {...dev(firstDeliveryFace)} />
            <div className="mt-8">
              <BatchRunner layout="tiles" program={{ lab: "dev-first-delivery-face" }} variants={twenty} report={{ before: "dev-first-delivery" }} gate="ran" />
            </div>
          </Part>
        </Step>
        <Step>
          <Part title="11.2, steps 3 to 6: the delivery">
            <LessonLab {...dev(deliverLab)} />
          </Part>
          <div className="mt-8">
            <ExplainMoment {...explainFailure} lab="dev-deliver" gate={undefined} />
          </div>
        </Step>
      </Lesson>
    </main>
  );
}
