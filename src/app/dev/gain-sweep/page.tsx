import { Lesson, Step } from "@/components/lesson";
import { GainSweep } from "@/components/robot/gain-sweep";
import { PredictPanel } from "@/components/robot/predict";

/** Development page for GainSweep: one step for each way the chapter-5 lessons use it. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>5.2: park 0.30 m from the wall. Try four gains.</p>
          <GainSweep plant="park" gains={{ kp: [0.5, 30] }} log initial={{ kp: 1 }} spec={{ settle: 3, band: 0.02 }} gate={{ type: "tried", count: 4 }} />
        </Step>
        <Step>
          <p>5.3: hold a heading to the doorway, and knock it.</p>
          <GainSweep plant="heading" gains={{ kp: [0.1, 50] }} log initial={{ kp: 0.2 }} disturbance="Knock it 20°" gate={{ type: "tried", count: 3, disturbed: true }} />
        </Step>
        <Step>
          <p>5.5: would a smaller gain cure the overshoot?</p>
          <PredictPanel
            question="Will a smaller gain stop it going past the mark?"
            options={[
              { label: "Yes: a gentler push arrives gently", feedback: "Try 0.5: it still goes past, and takes longer to get there." },
              { label: "Partly: less overshoot, but slower", correct: true },
              { label: "No: a smaller gain overshoots more", feedback: "Less push means less speed on arrival, so a little less overshoot." },
            ]}
            explain="P only pulls back once the platform is past the mark."
          >
            <GainSweep plant="lift" gains={{ kp: [0.25, 5] }} initial={{ kp: 1.5 }} />
          </PredictPanel>
        </Step>
        <Step>
          <p>5.5: the slope of the curve, on the run with a gain of 1.5.</p>
          <GainSweep plant="lift" initial={{ kp: 1.5 }} show={["slope"]} />
        </Step>
        <Step>
          <p>5.5: add D until it lands in the target.</p>
          <GainSweep plant="lift" gains={{ kd: [0, 1] }} initial={{ kp: 1.5, kd: 0 }} show={["slope", "terms"]} spec={{ overshoot: 3, settle: 1.3, band: 0.2 }} gate={{ type: "met-spec" }} />
        </Step>
        <Step>
          <p>5.5: D on a noisy sensor.</p>
          <GainSweep plant="park" gains={{ kd: [0, 1] }} initial={{ kp: 4, kd: 0 }} gate={{ type: "tried-above", gain: "kd", value: 0.5 }} />
        </Step>
        <Step>
          <p>5.6: the package, and the I term.</p>
          <GainSweep plant="lift" payload gains={{ ki: [0, 2] }} initial={{ kp: 1.5, kd: 0.25, ki: 0 }} show={["area", "terms"]} spec={{ overshoot: 5, settle: 2, band: 0.2 }} disturbance="Add a weight" gate={{ type: "tried", count: 3 }} />
        </Step>
        <Step>
          <p>On-off control, for comparison.</p>
          <GainSweep plant="park" law="on-off" gate={{ type: "saw", behaviours: ["oscillation"] }} prerun={false} />
        </Step>
      </Lesson>
    </main>
  );
}
