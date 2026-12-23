import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { FrameExplorer } from "@/components/robot/frame-explorer";

/** Development page for FrameExplorer, inside a lesson so gates and the bar are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>Two addresses: put the pad 0.5 m straight ahead of the rover, then turn the rover.</p>
          <FrameExplorer
            mode="two-addresses"
            rover={{ x: -0.9, y: -0.5, heading: 20, draggable: true, rotatable: true }}
            point={{ x: 0.6, y: 0.55, draggable: true }}
            gate={{ type: "match", ahead: 0.5, left: 0, tolerance: 0.05 }}
          />
        </Step>
        <Step>
          <p>A prediction: the shares stay hidden until the guess is locked in.</p>
          <PredictPanel
            question="The rover faces 30° and drives 1 m. How far across does it end up?"
            guess={{ label: "Across", unit: "m", min: 0, max: 1, step: 0.01, answer: 0.87, tolerance: 0.05 }}
            explain="For each metre it drives at 30°, 0.87 m goes across and 0.5 m goes up."
          >
            <FrameExplorer mode="across-and-up" rover={{ heading: 30 }} hide={["across", "up"]} />
          </PredictPanel>
        </Step>
        <Step>
          <p>Across and up, free play.</p>
          <FrameExplorer mode="across-and-up" rover={{ heading: 30 }} gate={{ type: "moved" }} />
        </Step>
        <Step>
          <p>Aim: turn the rover until the pad is straight ahead.</p>
          <FrameExplorer
            mode="two-addresses"
            rover={{ x: -1, y: -0.6, heading: 0, rotatable: true }}
            point={{ x: -0.4, y: 0.2 }}
            angleStep={1}
            gate={{ type: "match", left: 0, tolerance: 0.01 }}
            badge="Straight ahead"
          />
        </Step>
        <Step>
          <p>Two degrees off over three metres.</p>
          <FrameExplorer
            mode="across-and-up"
            rover={{ x: -1.6, y: -0.1, heading: 2 }}
            distance={[0, 3]}
            initialDistance={3}
            angleStep={1}
            compare={0}
            floor={{ width: 4, height: 1.3, x: 0.1 }}
            title="A small angle, a long drive"
          />
        </Step>
        <Step>
          <p>7.3: one reading, with its room address kept back for a guess.</p>
          <PredictPanel
            question="The beam ends at a point in the room. What is that point's y?"
            guess={{ label: "Room y", unit: "m", min: -1, max: 1.5, step: 0.05, answer: 1, tolerance: 0.05 }}
            explain="Facing 30°, a beam at 60° to the left points at 90° in the room: straight up the screen. 0.80 m up from (0.50, 0.20) is (0.50, 1.00)."
          >
            <FrameExplorer mode="reading" rover={{ x: 0.5, y: 0.2, heading: 30 }} beam={{ distance: 0.8, angle: 60 }} hide={["x", "y"]} />
          </PredictPanel>
        </Step>
        <Step>
          <p>7.3: move and turn the rover; the room address never changes.</p>
          <FrameExplorer mode="reading" rover={{ x: 0.5, y: 0.2, heading: 30, draggable: true, rotatable: true }} beam={{ distance: 0.8, angle: 60 }} gate={{ type: "moved" }} />
        </Step>
        <Step>
          <p>7.3: which way is it? Up ÷ across against atan2.</p>
          <FrameExplorer mode="direction" point={{ x: -0.5, y: 0.5 }} gate={{ type: "moved" }} />
        </Step>
      </Lesson>
    </main>
  );
}
