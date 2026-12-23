import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { RangeProbe } from "@/components/robot/range-probe";

/** Development page for RangeProbe, inside a lesson so gates, predictions and the bar are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>Time of flight: a click goes out, the echo comes back.</p>
          <PredictPanel
            question="Sound covers 343 m every second. The wall is 1 m away. How long until the echo comes back?"
            options={[
              { label: "2.9 ms", feedback: "That gets the sound to the wall. It has to come back too." },
              { label: "5.8 ms", correct: true },
              { label: "343 ms", feedback: "In 343 ms sound travels about 118 m." },
              { label: "1 second", feedback: "Sound is much faster than that over a metre." },
            ]}
            explain="One metre there and one metre back is 2 m, and 2 ÷ 343 is 0.00583 s."
          >
            <RangeProbe timeOfFlight />
          </PredictPanel>
        </Step>
        <Step>
          <p>Turn the wall: at what angle does the echo go?</p>
          <PredictPanel
            question="Turn the wall away from square-on. At what angle does the sensor stop hearing it?"
            guess={{ label: "Angle when the echo is lost", unit: "°", min: 0, max: 90, step: 1, answer: "measured", tolerance: 5 }}
            explain="Past about 20° every bit of the sound leaves sideways, and none of it comes back to the sensor."
          >
            <RangeProbe objects={["wall"]} wallAngle={[-80, 80]} gate={{ type: "found", spots: ["angled-wall"] }} />
          </PredictPanel>
        </Step>
        <Step>
          <p>More blind spots: drag things into the beam.</p>
          <RangeProbe sensor="both" objects={["wall", "glass", "cushion", "post"]} gate={{ type: "found", spots: ["glass", "cushion", "too-close"] }} />
        </Step>
        <Step>
          <p>A doorway that looks like a wall.</p>
          <PredictPanel
            question="The rover drives straight at the middle of a 0.5 m doorway. From 1.5 m away, what does the sonar read?"
            options={[
              { label: "2.00 m: it sees through the gap" },
              { label: "About 1.5 m: it hears the wall around the doorway", correct: true },
              { label: "Half one, half the other" },
            ]}
            explain="The cone is 30° wide. At 1.5 m it is 0.8 m across, wider than the gap, so the door frame answers first."
          >
            <RangeProbe sensor="both" objects={["doorway"]} />
          </PredictPanel>
        </Step>
        <Step>
          <p>Free play: a laser alone, a chair leg, and a distance slider.</p>
          <RangeProbe sensor="lidar" objects={["post"]} distance={[0.1, 2]} gate={{ type: "moved" }} />
        </Step>
        <Step>
          <p>Free play with the stopwatch: move the wall and send clicks.</p>
          <RangeProbe timeOfFlight distance={[0.05, 2]} wallAngle={[-80, 80]} />
        </Step>
      </Lesson>
    </main>
  );
}
