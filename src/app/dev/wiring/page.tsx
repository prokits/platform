import { Lesson, Step } from "@/components/lesson";
import { WiringBoard } from "@/components/robot/wiring-board";

/** Development page for WiringBoard (Braitenberg vehicles), inside a lesson so gates and the bar are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>Watch mode: vehicle 2a starts beside a lamp.</p>
          <WiringBoard vehicle="2a" lamps={[{ x: 0, y: 0.15 }]} start={{ x: -0.6, y: 0, theta: 0 }} caption="It looks afraid. It is two wires." />
        </Step>
        <Step>
          <p>Diagram and floor together.</p>
          <WiringBoard vehicle="2a" view="both" lamps={[{ x: 0.3, y: 0.4 }]} start={{ x: -0.9, y: -0.2, theta: 0 }} />
        </Step>
        <Step>
          <p>Straight or crossed, with a one-tap prediction.</p>
          <WiringBoard vehicle="2a" choices={["2a", "2b"]} view="both" predict lamps={[{ x: 0.3, y: 0.4 }]} start={{ x: -0.9, y: -0.2, theta: 0 }} gate={{ type: "ran-all", vehicles: ["2a", "2b"] }} />
        </Step>
        <Step>
          <p>All four, with the table and naming.</p>
          <WiringBoard vehicle="2a" choices={["2a", "2b", "3a", "3b"]} view="both" table naming lamps={[{ x: 0.3, y: 0.4 }]} start={{ x: -0.9, y: -0.2, theta: 0 }} gate={{ type: "ran-all", vehicles: ["2a", "2b", "3a", "3b"] }} />
        </Step>
        <Step>
          <p>Two lamps to drag.</p>
          <WiringBoard vehicle="3a" choices={["3a", "2b"]} lamps={[{ x: 0.2, y: 0.5, draggable: true }, { x: 0.9, y: -0.5, draggable: true }]} start={{ x: -1.1, y: -0.3, theta: 0 }} gate={{ type: "stuck-between", speedBelow: 0.05, seconds: 2, farFrom: 0.3 }} />
        </Step>
      </Lesson>
    </main>
  );
}
