import type { Metadata } from "next";
import { OrderAndRun } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";

export const metadata: Metadata = { title: "OrderAndRun (dev)" };

/** Development page for OrderAndRun: alone on a page, and inside lesson steps, where it holds Continue. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">OrderAndRun</h1>
      <p className="mt-2 text-ink-2">Alone on a page first, then inside a lesson. Add ?preview=all to open every step.</p>

      <h2 className="display-sm mt-10 mb-4 text-xl">Alone, kept in the text column</h2>
      <OrderAndRun narrow kind="rover" scene="wall-corridor" lines={["while robot.range() > 0.3:", "    robot.wheels(0.5, 0.5)", "    sleep(0.05)", "robot.stop()"]}>
        Put these in order so the rover stops 0.30 m from the wall.
      </OrderAndRun>

      <h2 className="display-sm mt-12 mb-4 text-xl">Inside a lesson</h2>
      <Lesson>
        <Step>
          <OrderAndRun
            kind="rover"
            scene="pad-strip"
            lines={["robot.wheels(0.5, 0.5)", "sleep(3)", "robot.stop()", "sleep(1)", "robot.wheels(-0.5, -0.5)", "sleep(3)", "robot.stop()"]}
            explain="Each command stays in force until the next one replaces it, and time passes only inside sleep()."
          >
            Drive to pad B, pause one second, then drive back to the start.
          </OrderAndRun>
        </Step>
        <Step>
          <p>A function, with the call that tries it fixed below the lines. A check decides, so any order that turns the rover 90° counts.</p>
          <OrderAndRun
            kind="rover"
            scene="open-floor"
            after="turn(90)"
            checks={[{ type: "final-heading", angle: 1.571, tolerance: 0.05 }]}
            recorder={["wheels", "heading"]}
            lines={[
              "def turn(degrees):",
              "    radians = degrees * 3.1416 / 180",
              "    rate = robot.MAX_SPEED / robot.WHEEL_BASE",
              "    robot.wheels(-0.5, 0.5)",
              "    sleep(radians / rate + 0.02)",
              "    robot.stop()",
            ]}
          >
            Put this function in order, then run turn(90).
          </OrderAndRun>
        </Step>
        <Step>
          <p>The bench motor, switched fully on and off by the program.</p>
          <OrderAndRun
            kind="motor"
            scene={{ base: "speed-step", title: "Bench motor", target: 7.5, tolerance: 1.5, duration: 1 }}
            maxTime={3}
            lines={["for i in range(100):", "    motor.set(6)", "    sleep(0.005)", "    motor.set(0)", "    sleep(0.005)"]}
          >
            Run the motor at half speed for one second using only full on and off.
          </OrderAndRun>
        </Step>
        <Step>
          <p>Two lines do not belong, and the program prints.</p>
          <OrderAndRun
            narrow
            kind="rover"
            scene="pad-strip"
            checks={[{ type: "stopped-in", goal: "A" }]}
            lines={["robot.wheels(0.5, 0.5)", "sleep(2)", "robot.stop()", 'print("parked")']}
            distractors={["sleep(20)", "robot.wheels(0, 0.5)"]}
          >
            Park on pad A, 0.5 m ahead. Leave out the lines that do not help.
          </OrderAndRun>
        </Step>
        <Step>
          <p>The step after the puzzles.</p>
        </Step>
      </Lesson>
    </main>
  );
}
