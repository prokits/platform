import { Lesson, Step } from "@/components/lesson";
import { DriveRoom, NumbersOnlyDriver, PredictPanel } from "@/components/robot";

/**
 * Development page for the shared rover widgets, inside a lesson so the bar, gates and keys are exercised too.
 * Everything here is written the way a lesson file writes it: plain-data props only.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>This is a rover. Drive it onto the pad.</p>
          <DriveRoom scene="first-room" gate={{ type: "reach", goal: "pad" }} badge="On the pad" label="A rover in a room with a crate in the way and a round pad to reach." />
        </Step>
        <Step>
          <PredictPanel
            question="Now the rover will drive itself. It will head toward the crate. What will it do when it gets close?"
            options={[
              { label: "Drive straight into the crate", feedback: "It would, if it could not measure the gap. It has a distance sensor pointing forward." },
              { label: "Turn away before it touches", correct: true },
              { label: "Plan a path around the crate to the pad", feedback: "It has no map and no idea where the pad is. It turns when one number gets small, and that is all." },
              { label: "Stop and wait for you", feedback: "Nothing tells it to wait. It keeps doing what its rule says." },
            ]}
            explain="It measures the distance ahead 20 times a second. Under 0.35 m it turns left; otherwise it drives forward."
            duration={12}
          >
            <DriveRoom
              scene="first-room"
              control="auto"
              behaviour={{ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }}
              show={{ range: true }}
              readouts={["range", "rule", "contacts"]}
            />
          </PredictPanel>
        </Step>
        <Step>
          <p>Change the two numbers in its rule while it runs.</p>
          <DriveRoom
            scene="first-room"
            control="auto"
            behaviour={{ type: "wander", speed: 0.4, near: 0.35, clear: 0.6 }}
            sliders={{ near: [0.1, 0.8], loopRate: [0.5, 20] }}
            show={{ range: true }}
            readouts={["range", "rule", "contacts"]}
            gate={{ type: "contact" }}
            hint="Slow the rule down until the rover hits something."
          />
        </Step>
        <Step>
          <p>Find the dark patch of floor and stop on it.</p>
          <NumbersOnlyDriver scene="dark-room" rows={["range", "bumper", "line", "encoders"]} revealAfter={15} codeNames gate={{ type: "stopped-on-dark", sensors: 3, below: 0.3 }} badge="On the dark patch" />
        </Step>
        <Step>
          <PredictPanel
            question="This program drives for one second and stops. How far from the start will the rover's centre be?"
            guess={{ label: "Distance from the start", unit: "m", min: 0, max: 1, step: 0.01, answer: 0.25, tolerance: 0.03 }}
            explain="Full speed is 0.5 m/s, and the program asks for half of it: 0.25 m in one second."
            scene="pad-strip"
            behaviour={{ type: "timed", steps: [[0.5, 0.5, 1]] }}
          />
        </Step>
        <Step>
          <p>A box slides toward the rover, which carries a package and stops when the gap is under 0.3 m.</p>
          <DriveRoom
            scene="sliding-box"
            control="auto"
            payload
            behaviour={{ type: "stop-at", speed: 0.3, distance: 0.3 }}
            show={{ range: true, turningCentre: true }}
            readouts={["range", "speed", "heading", "bumper"]}
            codeNames
          />
        </Step>
        <Step>
          <p>A sonar-model sensor: it hears the crate, loses the slanted wall, and gets nothing from the cushion. The pane is glass.</p>
          <DriveRoom
            scene={{
              title: "Sonar room",
              bounds: { minX: -1.5, maxX: 1.5, minY: -1, maxY: 1 },
              obstacles: [
                { kind: "rect", x: 0.2, y: 0.55, w: 0.3, h: 0.3 },
                { kind: "rect", x: 0.3, y: -0.5, w: 0.22, h: 0.36, soft: true },
                { kind: "circle", x: -0.4, y: -0.6, r: 0.12, soft: true },
                { kind: "wall", a: { x: 0.7, y: -0.2 }, b: { x: 1.3, y: 0.6 } },
                { kind: "wall", a: { x: -0.3, y: 0.2 }, b: { x: -0.3, y: 0.9 }, glass: true },
              ],
              start: { x: -1.1, y: 0, theta: 0 },
              rover: { rangeModel: "sonar", rangeRate: 20 },
            }}
            show={{ range: true }}
            readouts={["range", "heading", "bumper"]}
            codeNames
          />
        </Step>
      </Lesson>
    </main>
  );
}
