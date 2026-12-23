import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { ScanView } from "@/components/robot/scan-view";

const corridor = { title: "Corridor", bounds: { minX: -1.5, maxX: 1.5, minY: -0.45, maxY: 0.45 }, obstacles: [], start: { x: -1, y: 0.04, theta: 0.07 }, scanner: 36 };

/** A room with a wall down its right-hand side and a doorway in it, level with the rover, which faces up the screen. */
const scanRoom = {
  title: "Scan room",
  bounds: { minX: -1.1, maxX: 1.3, minY: -0.9, maxY: 0.9 },
  obstacles: [
    { kind: "rect" as const, x: 0.55, y: 0.575, w: 0.06, h: 0.65 },
    { kind: "rect" as const, x: 0.55, y: -0.575, w: 0.06, h: 0.65 },
    { kind: "rect" as const, x: -0.6, y: 0.45, w: 0.24, h: 0.24 },
  ],
  start: { x: 0, y: 0, theta: Math.PI / 2 },
  scanner: 36,
};

const glassDoor = {
  title: "Glass door",
  bounds: { minX: -1, maxX: 1.2, minY: -0.6, maxY: 0.6 },
  obstacles: [
    { kind: "rect" as const, x: 0.3, y: 0.4, w: 0.06, h: 0.4 },
    { kind: "rect" as const, x: 0.3, y: -0.4, w: 0.06, h: 0.4 },
    { kind: "rect" as const, x: 0.3, y: 0, w: 0.02, h: 0.4, glass: true },
  ],
  start: { x: -0.6, y: 0, theta: 0 },
  rover: { rangeModel: "sonar" as const },
  scanner: 36,
};

/** Development page for ScanView, inside a lesson so gates, predictions and the bar are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>Three moments of a drive down a corridor that drifts to the left.</p>
          <ScanView
            scene={corridor}
            poses={[
              { label: "1.0 m along", x: -1, y: 0.04, theta: 0.07 },
              { label: "2.0 m along", x: -0.01, y: 0.14, theta: 0.14 },
              { label: "2.5 m along", x: 0.49, y: 0.22, theta: 0.18 },
            ]}
            views={["rays"]}
            view={{ x: [-1.5, 1.5], y: [-0.45, 0.45] }}
            readouts={["front", "left"]}
            gate={{ type: "moved" }}
          />
        </Step>
        <Step>
          <p>Thirty-six readings. One of them points at the doorway.</p>
          <ScanView scene={scanRoom} ask={{ prompt: "Tap the reading that points at the doorway", angle: 270, within: 15, at: { x: 0.55, y: 0 } }} gate={{ type: "tapped", angle: 270, within: 15, at: { x: 0.55, y: 0 } }} readouts={["nearest"]} />
        </Step>
        <Step>
          <p>The scan says the way ahead is open. The front sensor disagrees.</p>
          <PredictPanel
            question="The scan says the way ahead is open for 1.5 m. The front sensor says something is 0.80 m away. Which is right?"
            options={[
              { label: "The scan: it has 36 readings and the front sensor has one", feedback: "Number of readings does not decide this. Each sensor has its own blind spots." },
              { label: "The front sensor: there is something the scan cannot see", correct: true },
              { label: "Neither: they should agree, so the robot is broken", feedback: "Both work. They measure in different ways." },
            ]}
            explain="The scanner times light, which passes through glass. The front sensor times sound, which bounces off it."
          >
            <ScanView scene={glassDoor} views={["rays", "list"]} readouts={["front"]} draggableRover={false} />
          </PredictPanel>
        </Step>
        <Step>
          <p>Free play: drag the rover about.</p>
          <ScanView scene={scanRoom} views={["rays", "ring"]} readouts={["front", "left", "right", "behind"]} gate={{ type: "moved" }} />
        </Step>
        <Step>
          <p>The flat again, with an empty grid over it. The rover wanders by itself and scans once a second.</p>
          <ScanView mode="grid" scene="plan-flat" gate={{ type: "ran" }} />
        </Step>
        <Step>
          <p>The same wander, with a question first.</p>
          <PredictPanel
            question="After 30 seconds of scans, which cells will be marked?"
            options={[
              { label: "Every blocked cell on the map" },
              { label: "The faces of things the rover could see, and the walls", correct: true },
              { label: "Hardly any: the readings wobble too much" },
            ]}
            explain="A reading ends at the first solid thing it meets, so only faces get marked. The inside of the bookshelf never does."
          >
            <ScanView mode="grid" scene="plan-flat" duration={30} />
          </PredictPanel>
        </Step>
      </Lesson>
    </main>
  );
}
