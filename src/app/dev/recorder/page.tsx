import type { Metadata } from "next";
import { ClipQuiz, CodeLab, ExplainMoment, FlightRecorder, LessonLab } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";

export const metadata: Metadata = { title: "FlightRecorder, ClipQuiz, ExplainMoment (dev)" };

const STOP_LOOP = `
  while robot.range() > 0.3:
      robot.wheels(0.5, 0.5)
      sleep(0.05)
  robot.stop()
`;

/** A replay link made by "Copy a link to this run" in the first lab on this page, with its starter program. */
const STOP_LINK =
  "/replay#run=zLcpBCoMwEEbhqwz_KkIMKcVNFj2JG02GGppmZFJ0UXr3Yu32fe-Nlp8IF4tHrgkBKhsrLFrkygjYp1L6KKo5ydGjpF9ecmFSmeXldKp3Nh3dyLtrGCsR_WVfmEsz3g2WvBu601phXo13_gjn2F6ymm6ssCjTjIDEW68cRRNrfyg-Xw";

/**
 * Development page for the three widgets that sit on a finished run. Clips 1, 3 and 7 are lesson 4.6's own
 * (docs/curriculum/chapters/04-sensing.md), so they double as test cases. Add ?preview=all to open every step.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">Recorder widgets</h1>
      <p className="mt-2 text-ink-2">FlightRecorder, ClipQuiz and ExplainMoment: alone on a page first, then inside a lesson, where two of them hold Continue.</p>

      <h2 className="display-sm mt-10 mb-4 text-xl">FlightRecorder, full, on a code lab&apos;s last run</h2>
      <CodeLab id="dev-recorder-stop" kind="rover" scene="wall-corridor" starter={STOP_LOOP} recorder={["wheels", "range"]} checks={[{ type: "no-collisions" }]} maxTime={20} />
      <div className="mt-6">
        <FlightRecorder
          source={{ lab: "dev-recorder-stop" }}
          lanes={["wheels", "speed", "range"]}
          marks={[
            { t: 0, label: "The loop's first pass: both wheels get `0.5`." },
            { t: 2, label: "Two seconds in, half a metre along the corridor.", x: -1.1, y: 0.25 },
          ]}
          pickMoment={{
            prompt: "Find the moment the program tells the wheels to stop.",
            window: [4.3, 4.55],
            feedback: {
              inside: "The orange blocks end here: `robot.stop()` ran, and the range lane reads just under 0.30 m.",
              outside: "Look at the Wheels lane. The command is the orange block; find where it ends.",
            },
          }}
          caption="Runs of the lab above show up here. Marks 1 and 2 are the author's notes."
        />
      </div>

      <h2 className="display-sm mt-12 mb-4 text-xl">FlightRecorder, replay, from a link</h2>
      <FlightRecorder source={{ replay: STOP_LINK }} mode="replay" caption="World only: it plays once by itself when it comes on screen." />

      <h2 className="display-sm mt-12 mb-4 text-xl">ClipQuiz, alone (4.6, clip 1)</h2>
      <ClipQuiz
        id="dev-clip-same-command"
        replay={{ scene: "pad-strip", payload: true, duration: 3, code: "robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()\nsleep(1)" }}
        lanes={["wheels", "speed"]}
        question="The program parks on pad A when the rover is empty. Today it stops short. Why?"
        options={[
          { label: "The package slows the wheels, and the program only counts seconds", correct: true, feedback: "The program asked for two seconds, not for a distance. Loaded, two seconds is less ground.", lesson: "same-command" },
          { label: "The rover drives at an angle", feedback: "The trail is straight: both wheels turned at the same speed the whole way.", lesson: "whose-left" },
          { label: "The distance sensor misjudged the pad", feedback: "This program never calls `robot.range()`, so nothing it sensed could have changed what it did.", lesson: "blind-spots" },
        ]}
        cause={{ t: 2, label: "0.40 m, not 0.50 m: the package slowed the wheels, and a timed program cannot notice." }}
      />

      <h2 className="display-sm mt-12 mb-4 text-xl">Inside a lesson</h2>
      <Lesson>
        <Step>
          <p>Clip 3 of 4.6. A checkpoint never holds the step: Continue is open from the start.</p>
          <ClipQuiz
            id="dev-clip-arcs"
            replay={{ scene: "doorway", duration: 7, code: "robot.wheels(1, 1)\nsleep(6.2)\nrobot.stop()" }}
            lanes={["wheels", "speed"]}
            question="Both wheels got the same command. Why did it miss the doorway?"
            options={[
              { label: "One wheel covers slightly more ground, so the path is an arc", correct: true, feedback: "A 1% difference between the wheels is a curve of 32 cm over 3 m.", lesson: "arcs" },
              { label: "The sensor steered it left", feedback: "Nothing in this program reads a sensor. The wheels got `1, 1` and nothing else." },
              { label: "The command was too weak to drive straight", feedback: "The command was full speed. Strength was not the problem: the two wheels were not equal.", lesson: "strong-or-fast" },
            ]}
            cause={{ t: 5.86, label: "32 cm left over 3 m: the right wheel covers 1% more ground." }}
          />
        </Step>
        <Step>
          <p>Clip 7 of 4.6: a command and no motion.</p>
          <ClipQuiz
            id="dev-clip-stall"
            replay={{ scene: "pad-strip", payload: true, duration: 5, code: "robot.wheels(0.06, 0.06)\nsleep(5)\nrobot.stop()" }}
            lanes={["wheels", "speed"]}
            question="Empty, this program creeps 15 cm. With the package on, the rover does not move. Why?"
            options={[
              { label: "At this small command the motors push less than the load resists, so they stall", correct: true, feedback: "The Wheels lane shows a command the whole time; the Speed lane stays flat.", lesson: "strong-or-fast" },
              { label: "The rover is facing a wall", feedback: "The strip ahead is clear all the way to pad C.", lesson: "whose-left" },
              { label: "The distance sensor sees something too close to start", feedback: "The program never reads the sensor, so it cannot be waiting for it." },
            ]}
            cause={{ t: 1, label: "Command 0.06, wheel speed 0. Loaded, the wheels need a command above about 0.08 before they turn at all." }}
          />
        </Step>
        <Step>
          <p>A lab, then the written question a project ends with. Saving an answer opens the step.</p>
          <LessonLab
            id="dev-recorder-park"
            kind="rover"
            scene="pad-strip"
            gate={false}
            recorder={["wheels", "speed"]}
            starter={`
              robot.wheels(0.5, 0.5)
              sleep(4)
              robot.stop()
            `}
          />
          <div className="mt-6">
            <ExplainMoment
              lab="dev-recorder-park"
              gate="written"
              minWords={8}
              example="At 4.00 s the orange block ends: `robot.stop()` ran because `sleep(4)` was over, not because the rover knew where it was. It rolled a few more centimetres before the wheels were still."
            />
          </div>
        </Step>
        <Step>
          <p>The same run, with a moment to find. The step is held until the pick falls inside the window; after two misses the window is drawn.</p>
          <FlightRecorder
            source={{ lab: "dev-recorder-park" }}
            lanes={["wheels", "speed"]}
            pickMoment={{
              prompt: "Find the moment the wheels are told to stop.",
              window: [3.95, 4.1],
              feedback: { inside: "The command drops to zero here. The Speed lane takes a little longer to follow.", outside: "The Wheels lane is what the program asked for. Find where the orange block ends." },
            }}
          />
        </Step>
        <Step>
          <p>The step after the widgets.</p>
        </Step>
      </Lesson>
    </main>
  );
}
