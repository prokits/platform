import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { FilterScope } from "@/components/robot/filter-scope";

/** Development page for FilterScope, inside a lesson so gates, predictions and the bar are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>The rover is parked 1 m from a wall. Its readings wobble.</p>
          <PredictPanel
            question="Take 200 readings and draw a bar chart of how often each value comes up. What shape will it be?"
            options={[
              { label: "Flat: every value equally often", feedback: "Small errors are much more common than large ones." },
              { label: "One hump, centred near 1.00 m", correct: true },
              { label: "Two humps, one each side of 1.00 m", feedback: "Nothing pushes readings away from the middle." },
              { label: "A single spike at exactly 1.00 m", feedback: "That would mean no wobble at all." },
            ]}
            explain="Most readings land close to the true distance and fewer land far from it, on either side."
          >
            <FilterScope signal="still" histogram />
          </PredictPanel>
        </Step>
        <Step>
          <p>Change the noise and the rate. Watch the hump.</p>
          <FilterScope signal="still" histogram sliders={["noise", "rate"]} gate={{ type: "moved", slider: "noise" }} />
        </Step>
        <Step>
          <p>A box slides in front of the rover at 2 s. Try both filters and different windows.</p>
          <FilterScope signal="step" filters={["none", "average", "median"]} outliers={0.05} sliders={["window"]} gate={{ type: "tried", filters: ["average", "median"], window: 5 }} />
        </Step>
        <Step>
          <p>Steady the signal: bring the filtered spread under 4 mm.</p>
          <FilterScope signal="still" filters={["none", "average", "median", "exponential"]} sliders={["window", "noise"]} gate={{ type: "std-below", value: 0.004 }} />
        </Step>
        <Step>
          <p>Driving at a wall, a filtered signal runs behind the real distance.</p>
          <FilterScope signal="approach" filters={["none", "average"]} initialWindow={9} sliders={["window"]} />
        </Step>
        <Step>
          <p>Everything at once: glitches on a still signal.</p>
          <FilterScope signal="still" filters={["none", "average", "median", "exponential"]} outliers={0.03} sliders={["window", "noise", "outliers", "rate"]} />
        </Step>
        <Step>
          <p>Make the filtered signal lag by 0.3 s.</p>
          <FilterScope signal="step" filters={["average", "median"]} sliders={["window", "rate"]} gate={{ type: "delay-above", seconds: 0.3 }} />
        </Step>
        <Step>
          <p>5.2: what a gain does to the wobble. Move the gain from 1 to 30.</p>
          <FilterScope signal="still" distance={0.3} gain={[1, 30]} sliders={["noise"]} gate={{ type: "moved", slider: "gain" }} title="Gain and noise" />
        </Step>
        <Step>
          <p>6.2: a warning light on one threshold flickers. Two thresholds, far enough apart, hold it.</p>
          <FilterScope signal="still" distance={0.3} truth={false} threshold={{ on: 0.3, gap: [0, 0.08] }} gate={{ type: "tried-thresholds" }} title="Warning light" />
        </Step>
      </Lesson>
    </main>
  );
}
