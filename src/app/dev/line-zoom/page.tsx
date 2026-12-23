import { Lesson, Step } from "@/components/lesson";
import { LineSensorZoom } from "@/components/robot/line-sensor-zoom";

/** Development page for LineSensorZoom, inside a lesson so its gate and the bar are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>Drag the rover across the tape and turn it. Watch the four readings and the steering signal.</p>
          <LineSensorZoom gate={{ type: "visited", regions: ["dead", "slope", "flat", "lost"] }} />
        </Step>
        <Step>
          <p>Wider tape, no curve.</p>
          <LineSensorZoom tapeWidth={0.06} showCurve={false} initialOffset={0} initialAngle={15} gate={{ type: "moved" }} />
        </Step>
      </Lesson>
    </main>
  );
}
