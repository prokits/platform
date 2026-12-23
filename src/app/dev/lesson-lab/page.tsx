import { Lesson, Step } from "@/components/lesson";
import { LessonLab } from "@/components/codelab";

/** Development page: a code lab inside a lesson step, to exercise the gate and the wide layout. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>Park the rover on pad C, 0.6 m straight ahead.</p>
          <LessonLab
            id="dev-lesson-lab"
            kind="rover"
            scene="pad-strip"
            starter={`
              # Pad C is 0.6 m straight ahead. Full speed is 0.5 m/s.
              robot.wheels(0.5, 0.5)
              sleep(1)
              robot.stop()
            `}
            solution={`
              robot.wheels(0.5, 0.5)
              sleep(2.4)
              robot.stop()
            `}
            checks={[{ type: "stopped-in", goal: "C" }, { type: "no-collisions" }]}
            maxTime={10}
          />
        </Step>
        <Step>
          <p>The step after the lab.</p>
        </Step>
      </Lesson>
    </main>
  );
}
