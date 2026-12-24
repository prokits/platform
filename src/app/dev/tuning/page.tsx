import type { Metadata } from "next";
import { BatchRunner, CodeLab, LessonLab } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot/predict";
import { D_CHECKS, D_NOTES, D_SOLUTION, D_STARTER, I_CHECKS, I_NOTES, I_SOLUTION, I_STARTER, P_ONLY, SAG, WINDUP_CHECKS, WINDUP_NOTES, WINDUP_SOLUTION, WINDUP_STARTER } from "./lift";

export const metadata: Metadata = { title: "Run log, lap timer, race, the lift (dev)" };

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
 *
 * The last five steps are the package lift of lessons 5.5 and 5.6 as a motor lab (their programs, checks and notes
 * are in ./lift.ts, which scripts/test-lift.mjs runs as well). /dev/tuning?preview=all shows every step at once.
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
        <Step>
          <h2 className="display-sm mb-2 text-xl">The lift: lessons 5.5 and 5.6</h2>
          <p>
            The package lift as a motor lab: heights in centimetres, the command lane with the 6 V limit, the shaded gap, and two tasks that share one program.
            The programs, checks and notes are in <code>lift.ts</code> beside this page, and <code>scripts/test-lift.mjs</code> pins their numbers. To see every
            step at once, open <code>/dev/tuning?preview=all</code>.
          </p>
          <h2 className="display-sm mb-4 text-xl">5.5, step 1: P control alone</h2>
          <p>Read-only, and it runs by itself. The platform goes to 12 cm and settles at 10 cm after about 1.8 s.</p>
          <LessonLab id="dev-lift-p" kind="motor" scene="lift-empty" readOnly autoRun maxTime={3} recorder={["command"]} starter={P_ONLY} />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">5.5, step 7: add the D term</h2>
          <LessonLab
            id="dev-lift-d"
            kind="motor"
            scene="lift-empty"
            maxTime={3}
            ghosts={3}
            recorder={["command"]}
            checks={D_CHECKS}
            notes={D_NOTES}
            hints={[
              "Without D it peaks at 12 cm. Add a little braking and run; add more if it still goes over.",
              "Try 0.1, 0.25 and 0.5 and compare the ghosts: one goes over, one crawls in.",
              "`KD = 0.25`",
            ]}
            starter={D_STARTER}
            solution={D_SOLUTION}
          >
            Fill in the gain of the D term. Try 0, 0.25, 0.5 and 2.
          </LessonLab>
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">5.6, step 1: the same controller, with the package on</h2>
          <p>Read-only, and it runs by itself. It rises to 9.0 cm and stays there. The gap to the 10 cm line is shaded.</p>
          <LessonLab id="dev-lift-sag" kind="motor" scene={{ base: "lift-package", shade: true }} readOnly autoRun maxTime={4} recorder={["command"]} starter={SAG} />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">5.6, task 1: the running total</h2>
          <LessonLab
            id="dev-lift-i"
            storageKey="dev-the-i-term-lift"
            kind="motor"
            scene={{ base: "lift-package", duration: 5 }}
            maxTime={5}
            ghosts={3}
            recorder={["command"]}
            checks={I_CHECKS}
            notes={I_NOTES}
            hints={[
              "Each pass, the total should grow by this pass's error times the time between passes.",
              "The loop runs every 0.02 s. So add `error * 0.02` to what the total already was.",
              "`total = total + error * 0.02`",
            ]}
            starter={I_STARTER}
            solution={I_SOLUTION}
          >
            Fill in the running total.
          </LessonLab>
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">5.6, step 9: windup, then task 2</h2>
          <p>
            The second lab shares task 1&apos;s <code>storageKey</code>, so it opens with the program the learner wrote there. The prediction comes first; the first run
            afterwards is task 1&apos;s program again, and shows the answer. Then the learner changes it until the two checks pass.
          </p>
          <PredictPanel
            question="Why did the package fly to 12 cm before settling?"
            options={[
              { label: "The I term piled up while the motor was already at full power on the way up", correct: true },
              { label: "The D term is too big", feedback: "D was the same in 5.5 and did not overshoot. Something new is pushing." },
              { label: "The package is too heavy", feedback: "Heavier would sag more, not shoot higher." },
            ]}
            explain="For the first half second the motor is at its 6 V limit, and the error is large the whole time, so the total piles up. When the package reaches 10 cm, the total is worth 4.6 V, three times what the package needs, and it takes a second or more to drain."
          >
            <LessonLab
              id="dev-lift-windup"
              storageKey="dev-the-i-term-lift"
              kind="motor"
              scene={{ base: "lift-package", duration: 5 }}
              maxTime={5}
              ghosts={3}
              recorder={["command"]}
              checks={WINDUP_CHECKS}
              notes={WINDUP_NOTES}
              hints={[
                "Where does the total pile up? Look at the command lane: it sits at 6 V for the first half second.",
                "Work out the command first. Then add to the total only if the command is inside the motor's limit.",
                "`if abs(command) < motor.MAX_INPUT:` and, under it, `total = total + error * 0.02`",
              ]}
              starter={WINDUP_STARTER}
              solution={WINDUP_SOLUTION}
            >
              Work out the command first. Then add to the total only while the command is inside the motor&apos;s limit.
            </LessonLab>
          </PredictPanel>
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
