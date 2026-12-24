import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { ArmExplorer } from "@/components/robot/arm-explorer";

const tallBox = {
  start: [1.571, -1.571] as [number, number],
  items: [
    { kind: "box" as const, x: 0.2 },
    { kind: "tall box" as const, x: 0.265 },
  ],
};

/** The right-hand half of the bench, where the tall box stands. */
const near = { x: [-0.12, 0.4] as [number, number], y: [-0.14, 0.34] as [number, number] };

/** Development page for ArmExplorer, inside a lesson so gates and predictions are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>9.1: two joints, two sliders.</p>
          <ArmExplorer mode="sliders" readouts={["angles", "hand"]} gate={{ type: "moved" }} />
        </Step>
        <Step>
          <p>9.1: everywhere the hand can be.</p>
          <ArmExplorer mode="sliders" workspace readouts={["distance"]} gate={{ type: "swept" }} />
        </Step>
        <Step>
          <p>9.2: drag the hand; two answers.</p>
          <ArmExplorer mode="drag" showOther pad={[0.2, 0.15]} readouts={["angles"]} gate={{ type: "dragged", bothElbows: true }} />
        </Step>
        <Step>
          <p>9.2: at table height, does the other answer work?</p>
          <PredictPanel
            question="The hand is at (0.25, −0.04), with the elbow up. Would the other answer work here?"
            options={[
              { label: "Works as well as elbow up", feedback: "Look at where the elbow would go." },
              { label: "The shoulder would have to turn to −61°, past its limit, with the elbow under the table", correct: true },
              { label: "No answer at all: the point is out of reach", feedback: "The arm is there now, so the point can be reached." },
            ]}
            explain="Both answers put the hand on the point. Only one of them is a pose the arm can take."
          >
            <ArmExplorer mode="drag" showOther hand={[0.25, -0.04]} readouts={["angles"]} />
          </PredictPanel>
        </Step>
        <Step>
          <p>9.3: joint space, with the tall box in the way of a joint move.</p>
          <ArmExplorer mode="sliders" scene={tallBox} view={near} jointSpace obstacles play={{ from: [0.2, 0.15], to: [0.2, -0.04], how: "joint" }} gate={{ type: "moved" }} />
        </Step>
        <Step>
          <p>9.3: the same trip on a straight line.</p>
          <ArmExplorer mode="sliders" scene={tallBox} view={near} jointSpace obstacles play={{ from: [0.2, 0.15], to: [0.2, -0.04], how: "straight", speed: 0.1 }} gate={{ type: "ran" }} />
        </Step>
        <Step>
          <p>9.3: over the top.</p>
          <PredictPanel
            question="The elbow goes from −96.8° to +139.5°. What does the arm do on the way?"
            options={[
              { label: "Swings up and over, nearly straight up in the middle", correct: true },
              { label: "Sweeps low across the table", feedback: "The elbow passes through 0° on the way, and at that moment the arm is straight. Which way is it pointing then?" },
              { label: "Nothing: the elbow can't change sides", feedback: "The elbow turns from −149° to 149°, so it can pass through 0°." },
            ]}
            explain="In joint space this is a straight line across the elbow's 0° line; in the room, a high arch."
          >
            <ArmExplorer mode="sliders" scene="sorting-bench" jointSpace play={{ from: [0.23, 0.05], to: [-0.12, 0.05], elbowFrom: -1, elbowTo: 1, how: "joint" }} />
          </PredictPanel>
        </Step>
        <Step>
          <p>9.4: reach out steadily.</p>
          <ArmExplorer mode="stretch" gate={{ type: "ran" }} />
        </Step>
        <Step>
          <p>A bottle in the fingers: what each joint has to hold.</p>
          <ArmExplorer mode="drag" scene={{ holding: "bottle" }} load={2} hand={[0.25, 0.1]} readouts={["hand"]} />
        </Step>
        <Step>
          <p>A mistake in the setup: the hand is asked to start out of reach.</p>
          <ArmExplorer mode="drag" hand={[0.5, 0.5]} />
        </Step>
      </Lesson>
    </main>
  );
}
