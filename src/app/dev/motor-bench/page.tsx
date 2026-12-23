import { Lesson, Step } from "@/components/lesson";
import { MotorBench } from "@/components/robot/motor-bench";

/** Development page for MotorBench (chapter 2's test stand), inside a lesson so gates and the bar are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>Speed mode as lesson 2.1 uses it: the package switch, a step button and the gate.</p>
          <MotorBench mode="speed" payloadSwitch stepButton={0.5} gate={{ type: "stepped-both" }} caption="The command jumps. The wheel does not." />
        </Step>
        <Step>
          <p>The same with the lag marked on each step.</p>
          <MotorBench mode="speed" payloadSwitch stepButton={0.5} lagMarker />
        </Step>
        <Step>
          <p>Speed mode with nothing but the command slider.</p>
          <MotorBench mode="speed" />
        </Step>
        <Step>
          <p>A command too weak to start the motor.</p>
          <MotorBench mode="speed" stepButton={0.05} />
        </Step>
        <Step>
          <p>Load mode at a fixed 6 V, with the gate that looks for the stall.</p>
          <MotorBench mode="load" gate={{ type: "found-stall", within: 10 }} />
        </Step>
        <Step>
          <p>Load mode with the voltage slider and the ends of the line named.</p>
          <MotorBench mode="load" voltageSlider={[3, 6]} lineLabels />
        </Step>
        <Step>
          <p>Servo mode: drag the horn away and let go.</p>
          <MotorBench mode="servo" gate={{ type: "dragged", degrees: 20 }} />
        </Step>
      </Lesson>
    </main>
  );
}
