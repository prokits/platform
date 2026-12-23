import type { Metadata } from "next";
import { BatchRunner, LessonLab } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";

export const metadata: Metadata = { title: "BatchRunner (dev)" };

const SQUARE = `
  def forward(metres):
      robot.wheels(0.5, 0.5)
      sleep(metres / 0.25)
      robot.stop()

  def turn(degrees):
      rate = robot.MAX_SPEED / robot.WHEEL_BASE
      robot.wheels(-0.5, 0.5)
      sleep(degrees * 3.1416 / 180 / rate + 0.02)
      robot.stop()

  for side in range(4):
      forward(1.0)
      turn(90)
`;

/** Development page for BatchRunner: the four lesson steps that use it first, inside a lesson so the gate is exercised. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">BatchRunner</h1>
      <p className="mt-2 text-ink-2">Lanes and overlay, with behaviours and with the program of a code lab on the page. Add ?preview=all to open every step.</p>

      <Lesson>
        <Step>
          <p>Lesson 1.5, step 1. Three walls, one timed program: half speed for four seconds. The pad marks 0.30 m from each wall.</p>
          <BatchRunner
            scene="wall-corridor"
            program={{ type: "timed", steps: [[0.5, 0.5, 4]] }}
            variants={[
              { label: "Wall at 1.0 m", scene: { base: "wall-corridor-near", goals: [{ id: "stop", x: -0.9, y: 0, r: 0.05 }] } },
              { label: "Wall at 1.4 m", scene: { base: "wall-corridor", goals: [{ id: "stop", x: -0.5, y: 0, r: 0.05 }] } },
              { label: "Wall at 1.8 m", scene: { base: "wall-corridor-far", goals: [{ id: "stop", x: -0.1, y: 0, r: 0.05 }] } },
            ]}
            gate="ran"
          />
        </Step>
        <Step>
          <p>Lesson 2.1, step 1. The same program on an empty rover and a loaded one, with a ruler along each lane.</p>
          <BatchRunner
            scene="pad-strip"
            program={{ type: "timed", steps: [[0.5, 0.5, 2]] }}
            variants={[{ label: "Empty" }, { label: "Loaded", payload: true }]}
            show={{ ruler: true, distances: true }}
            caption="Half speed for two seconds, twice."
          />
        </Step>
        <Step>
          <p>Lesson 1.4, steps 7 and 8. Write the program, then the pad moves: the lanes run the code lab&apos;s program as it stands.</p>
          <LessonLab
            id="dev-pad-c"
            kind="rover"
            scene="pad-strip"
            starter={`
              # Pad C is 0.6 m from the start. Half speed is 0.25 m/s.
              robot.wheels(0.5, 0.5)
              sleep(2.4)
              robot.stop()
            `}
            checks={[{ type: "stopped-in", goal: "C" }]}
            maxTime={10}
            gate={false}
          />
          <BatchRunner
            scene={{ base: "pad-strip", view: { x: [-1.3, 0.4], y: [-0.34, 0.34] } }}
            program={{ lab: "dev-pad-c" }}
            variants={[
              { label: "Pad at 0.45 m", scene: { goals: [{ id: "C", x: -0.55, y: 0, r: 0.05, label: "C" }] } },
              { label: "Pad at 0.6 m", scene: { goals: [{ id: "C", x: -0.4, y: 0, r: 0.05, label: "C" }] } },
              { label: "Pad at 1.1 m", scene: { goals: [{ id: "C", x: 0.1, y: 0, r: 0.05, label: "C" }] } },
            ]}
            gate="ran"
          />
        </Step>
        <Step>
          <p>Lesson 3.5, step 3. Twenty rovers from the same box drive the square in the code lab above them.</p>
          <LessonLab id="dev-square" kind="rover" scene={{ base: "open-floor", title: "Square floor" }} starter={SQUARE} readOnly maxTime={30} gate={false} />
          <BatchRunner
            layout="overlay"
            scene={{ base: "open-floor", title: "Twenty squares" }}
            program={{ lab: "dev-square" }}
            count={20}
            vary={{ wheelBias: 0.005, wheelSlip: 0.02 }}
            show={{ endpoints: true, spread: true }}
            seed={7}
            unit="cm"
            miss="start"
            gate="ran"
          />
        </Step>
        <Step>
          <p>An overlay of a ready-made behaviour, with a pad to aim at.</p>
          <BatchRunner
            layout="overlay"
            scene="pad-strip"
            program={{ type: "timed", steps: [[0.5, 0.5, 2.4]] }}
            count={12}
            vary={{ wheelBias: 0.02, maxWheelSpeed: 0.05, start: [0.01, 0.02] }}
            show={{ spread: true, ruler: true }}
            unit="cm"
          />
        </Step>
        <Step>
          <p>The step after the runs.</p>
        </Step>
      </Lesson>
    </main>
  );
}
