import type { Metadata } from "next";
import { BatchRunner, CodeLab, LessonLab } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";

export const metadata: Metadata = { title: "Run log, lap timer, race (dev)" };

/** Lesson 5.2's lab: park 0.30 m from the dock wall with one gain. */
const PARK = `
  KP = 4        # m/s of speed for each metre of error

  while True:
      error = robot.range() - 0.30
      robot.drive(KP * error, 0)
      plot("error", error)
      sleep(0.05)
`;

/** Lessons 5.7 and 5.8: the PD line follower, as the learner first meets it (no D yet). */
const FOLLOW = `
  from toolbox import line_error

  KP = 3        # rad/s of turn for a full-strength error of 1
  KD = 0        # rad/s of turn for each unit per second of change

  prev = line_error()
  while True:
      error = line_error()
      rate = (error - prev) / 0.02
      robot.drive(0.5, KP * error + KD * rate)
      plot("error", error)
      prev = error
      sleep(0.02)
`;

const TUNED = FOLLOW.replace("KD = 0 ", "KD = 0.4");
const RACER = FOLLOW.replace("KP = 3", "KP = 4").replace("KD = 0 ", "KD = 0.6");

/**
 * Development page for what chapter 5's labs add to the code lab: the run log (C17), checks of a case's own (C3),
 * notes, the lap timer and lap checks (C8), 16× and "Skip to the result", and a project run (C9). The three labs
 * are lessons 5.2, 5.7 and 5.8 as planned in docs/curriculum/chapters/05-feedback.md, so they double as test cases.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">Tuning labs</h1>
      <p className="mt-2 text-ink-2">The run log, checks that differ by case, the lap timer, and a race over tracks drawn when Race is pressed.</p>

      <Lesson>
        <Step>
          <h2 className="display-sm mb-4 text-xl">5.2: one gain, logged run by run</h2>
          <p>Change `KP` and run again: each run adds a row under the code. Tap a row to put its number back. Try 1, 4, 10 and 50.</p>
          <LessonLab
            id="dev-tuning-park"
            kind="rover"
            scene="dock-wall"
            starter={PARK}
            maxTime={6}
            log={["KP"]}
            recorder={["wheels", "range"]}
            gate={false}
            checks={[
              { type: "settles", signal: "range-true", target: 0.3, tolerance: 0.02, by: 3 },
              {
                type: "trace",
                signal: "speed",
                stat: "std",
                after: 3,
                max: 0.05,
                label: "Wheels calm once parked",
                fail: "The wheel speed wobbled by about {value:1} m/s after parking. Your gain multiplies the sensor's noise.",
              },
              { type: "no-collisions" },
            ]}
            variants={[
              { label: "Empty" },
              { label: "Package on", payload: true },
              {
                label: "Box that moves",
                scene: "moving-box",
                maxTime: 12,
                checks: [{ type: "no-collisions" }, { type: "trace", signal: "range-true", stat: "final", near: 0.3, tolerance: 0.05, label: "Back at 0.30 m when the box stops" }],
              },
            ]}
            notes={[{ when: "KP >= 10", on: "fail", text: "At `KP = {KP}`, a reading that is 1 cm out moves the speed command by {KP * 0.01:.2f} m/s." }]}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">5.7: the lap timer, and a case that is not judged</h2>
          <p>The cargo rover, two laps each way under 11.9 s. “Crate off” is played and not checked. `KD = 0.4` passes.</p>
          <LessonLab
            id="dev-tuning-loop"
            kind="rover"
            scene="test-loop"
            starter={FOLLOW}
            solution={TUNED}
            maxTime={26}
            toolbox={["line_error"]}
            lesson="5.7"
            log={["KP", "KD"]}
            recorder={["wheels", "line"]}
            storageKey="dev-pd-line-follower"
            checks={[
              { type: "laps", count: 2, maxLapTime: 11.9, label: "Two laps, each under 11.9 s" },
              { type: "stays-on-line", maxOff: 0.5 },
            ]}
            variants={[
              { label: "Anticlockwise", rover: "cargo" },
              { label: "Clockwise", scene: "test-loop-clockwise", rover: "cargo" },
              { label: "Crate off", checks: [] },
            ]}
            notes={[
              { when: "0 <= sim.source.find('prev = error') < sim.source.find('rate =')", on: "fail", text: "Your rate was 0 on every pass: `prev = error` runs before the rate is worked out." },
              { when: "max(sim.values('speed')) < 0.45", on: "fail", text: "Keep 0.5 m/s and calm the weave with `KD`." },
            ]}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">5.8: practice, then Race</h2>
          <p>Run practises on two tracks, each lap against its par. Race draws three tracks and runs all of them: only a race passes the lab.</p>
          <LessonLab
            id="dev-tuning-race"
            kind="rover"
            scene="race-a"
            rover="cargo"
            starter={FOLLOW}
            solution={RACER}
            maxTime={75}
            toolbox={["line_error"]}
            lesson="5.8"
            log={["KP", "KD"]}
            recorder={["wheels", "line"]}
            storageKey="dev-pd-line-follower"
            checks={[
              { type: "laps", count: 3, maxLapTime: "par" },
              { type: "stays-on-line", maxOff: 0.5 },
            ]}
            variants={[{ label: "Race A" }, { label: "Race B", scene: "race-b" }]}
            project={{ label: "Race", noun: "Track", tracks: 3 }}
            realism={{ label: "Real sensors", noise: { line: 0.03 } }}
            consoleLines={3}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">A project of written-out worlds</h2>
          <p>Twelve seeds of one room, run in the background with a progress line. Stop cancels it.</p>
          <LessonLab
            id="dev-tuning-seeds"
            kind="rover"
            scene="dock-wall"
            starter={PARK}
            maxTime={6}
            checks={[{ type: "settles", signal: "range-true", target: 0.3, tolerance: 0.02, by: 3 }, { type: "no-collisions" }]}
            project={{ label: "Test 12", noun: "Rover", require: 10, variants: Array.from({ length: 12 }, (_, i) => ({ label: `Rover ${i + 1}`, seed: 20 + i, payload: i % 3 === 0 })) }}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">BatchRunner: a line about each run, and seeds by name</h2>
          <BatchRunner
            scene={{ base: "outlier-corridor", goals: [{ id: "stop", x: -0.4, y: 0, r: 0.05, noun: "mark" }] }}
            program={{ type: "python", code: "reading = robot.range()\nwhile reading > 0.3:\n    robot.wheels(0.5, 0.5)\n    sleep(0.05)\n    reading = robot.range()\nrobot.stop()" }}
            seeds={[1, 2, 4]}
            notes={[{ when: "True", text: "Stopped on a reading of {reading:.2f} m." }]}
            show={{ distances: true }}
            maxTime={12}
          />
        </Step>
      </Lesson>

      <h2 className="display-sm mt-12 mb-4 text-xl">A tall console, and a plot that opens by itself</h2>
      <CodeLab
        id="dev-tuning-console"
        kind="rover"
        scene="wall-1m"
        consoleLines={12}
        starter={`
          for i in range(12):
              print(round(robot.range(), 3))
              sleep(0.05)
          for i in range(40):
              plot("range", robot.range())
              sleep(0.05)
        `}
      />
    </main>
  );
}
