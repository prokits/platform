import { Lesson, Step } from "@/components/lesson";
import { BeliefBars, PredictPanel } from "@/components/robot";

/** Development page for chapter 7's BeliefBars: a chance for every place, sensed and moved by hand. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>7.4 step 1: a still picture. Ten places, a tenth each.</p>
          <BeliefBars steps={[]} />
        </Step>
        <Step>
          <p>7.4 step 2: one doorway reading, in two presses, inside a prediction.</p>
          <PredictPanel
            question="The sensor says: doorway. What happens to the bars?"
            options={[
              { label: "The doorway places go up and the wall places go down", correct: true },
              { label: "The wall places drop to 0", feedback: "The sensor is wrong 1 time in 10. The robot might be at a wall." },
              { label: "Every bar goes up", feedback: "They must still add to 1." },
            ]}
            explain="Multiply, then rescale: 0.21 at each doorway, 0.02 at each wall."
          >
            <BeliefBars steps={["doorway"]} byHand />
          </PredictPanel>
        </Step>
        <Step>
          <p>7.4 step 4: after that reading, a move.</p>
          <BeliefBars after={["doorway"]} steps={["move"]} gate={{ type: "done" }} />
        </Step>
        <Step>
          <p>7.4 step 5: and a second doorway reading.</p>
          <BeliefBars after={["doorway", "move"]} steps={["doorway"]} gate={{ type: "sensed" }} />
        </Step>
        <Step>
          <p>7.4 step 6: a hidden robot. Sense and move in turn until one bar reaches 0.6.</p>
          <BeliefBars robot={{ start: 4 }} gate={{ type: "one-above", value: 0.6 }} />
        </Step>
        <Step>
          <p>7.4 steps 7 and 8: the sensor is wrong once, at place 6. With the switch, every reading is taken as certain.</p>
          <BeliefBars robot={{ start: 4, wrongAt: [6] }} trustSwitch sensorSlider />
        </Step>
        <Step>
          <p>Perfect wheels and a trusted sensor: one wrong reading rules out every place.</p>
          <BeliefBars robot={{ start: 4, wrongAt: [6] }} sensorRight={1} moveNoise={{ exact: 1, short: 0, long: 0 }} />
        </Step>
        <Step>
          <p>A free corridor with ends: pick the reading, sense and move as you like.</p>
          <BeliefBars places={8} doorways={[2, 3, 6]} loop={false} />
        </Step>
      </Lesson>
    </main>
  );
}
