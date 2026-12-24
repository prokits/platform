import { Lesson, Step } from "@/components/lesson";
import { GripLab, PredictPanel } from "@/components/robot";

/** Development page for GripLab, inside a lesson so gates and predictions are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>9.5 step 1: a box, a squeeze and a friction coefficient.</p>
          <GripLab item="box" squeeze={{ min: 0, max: 8 }} mu={{ min: 0.1, max: 1 }} gate={{ type: "lifted", outcomes: ["held", "slid"] }} />
        </Step>
        <Step>
          <p>9.5 step 3: the bottle on its side, gripped at different heights.</p>
          <GripLab item="bottle" height={{ min: 0, max: 0.04 }} gate={{ type: "lifted", heights: 3 }} />
        </Step>
        <Step>
          <p>9.5 step 3: will it hold 1 cm above the table?</p>
          <PredictPanel
            question="Gripped 1 cm above the table, 1 cm below the bottle's middle. Will it hold?"
            options={[
              { label: "Yes: 5 N is more than the 3.33 N it needs", feedback: "That is about carrying its weight. Look at the cones first." },
              { label: "No: the surface is tilted 30°, outside the 16.7° cone, and the fingers squeeze it out", correct: true },
              { label: "Only if the fingers squeeze harder", feedback: "A harder squeeze pushes it out harder. The push lies outside the cone whatever its size." },
            ]}
            explain="The tilt under each fingertip is the angle whose sine is 1 cm ÷ 2 cm: 30°. Outside the cone the contacts slide, and the squeeze itself pushes the bottle out."
          >
            <GripLab item="bottle" height={0.01} />
          </PredictPanel>
        </Step>
        <Step>
          <p>9.5 step 4: rubber fingertips.</p>
          <GripLab item="bottle" height={0.01} mu={1} />
        </Step>
        <Step>
          <p>A can, with the squeeze to set.</p>
          <GripLab item="can" squeeze={{ min: 0, max: 8 }} readouts={["weight", "carry"]} />
        </Step>
        <Step>
          <p>Everything at once on the bottle.</p>
          <GripLab item="bottle" squeeze={{ min: 0, max: 8 }} mu={{ min: 0.1, max: 1 }} height={{ min: 0, max: 0.04 }} readouts={["weight", "carry", "tilt", "cone"]} gate={{ type: "lifted", outcomes: ["held", "slid", "squirted"] }} />
        </Step>
        <Step>
          <p>A mistake in the setup: a grasp above the box.</p>
          <GripLab item="box" height={0.05} />
        </Step>
      </Lesson>
    </main>
  );
}
