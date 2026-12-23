import { Lesson, NumericAnswer, Step } from "@/components/lesson";
import { OdometryView, PredictPanel } from "@/components/robot";

/** Development page for chapter 7's OdometryView: one move, a straight drive with two ghosts, and a count round the station loop. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>7.1 step 2: both wheels roll 0.10 m. The new x is kept back until the move is played.</p>
          <NumericAnswer answer={1.09} tolerance={0.01} unit="m">
            What is the rover&apos;s new x?
          </NumericAnswer>
          <OdometryView mode="step" wheels={[0.1, 0.1]} hide={["x"]} />
        </Step>
        <Step>
          <p>7.1 step 3: a move that turns, inside a prediction, then free play.</p>
          <PredictPanel question="The left wheel rolls 0.03 m and the right 0.05 m. How many degrees does the rover turn?" guess={{ label: "It turns", unit: "°", min: 0, max: 20, step: 0.1, answer: "measured", tolerance: 0.3 }} explain="It turns by the difference over the wheel base: (0.05 − 0.03) ÷ 0.14 = 0.143 rad, which is 8.2°.">
            <OdometryView mode="step" wheels={[0.03, 0.05]} hide={["theta"]} gate={{ type: "moved", count: 3 }} />
          </PredictPanel>
        </Step>
        <Step>
          <p>7.2 step 2: 2 m on equal commands, the right tyre 0.6% larger.</p>
          <PredictPanel
            question="Two ghosts follow the rover. One has only the distance error, one only the heading error. Which ends further from the rover?"
            options={[
              { label: "The distance ghost", feedback: "Its counts are off by 0.3%: 6 mm in 2 m." },
              { label: "The heading ghost", correct: true },
              { label: "They end about the same distance away", feedback: "Watch the readouts: one is under a centimetre." },
            ]}
            explain="The tyre difference turns the rover 2.5° for every metre it drives, and the counts miss that turn."
          >
            <OdometryView mode="straight" distance={2} />
          </PredictPanel>
        </Step>
        <Step>
          <p>7.2 step 3: twice as far, with a button of its own.</p>
          <OdometryView mode="straight" distance={4} gate={{ type: "ran" }} />
        </Step>
        <Step>
          <p>7.2 step 7: count round the station loop, with and without the stripes.</p>
          <OdometryView mode="track" gate={{ type: "tried-both" }} />
        </Step>
        <Step>
          <p>A clean rover, three laps, stripes on from the start.</p>
          <OdometryView mode="track" rover="clean" laps={3} resets gate={{ type: "ran" }} />
        </Step>
      </Lesson>
    </main>
  );
}
