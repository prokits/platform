import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Lesson, Step } from "@/components/lesson";
import { PredictPanel, TeachRecorder } from "@/components/robot";

export const metadata: Metadata = { title: "Robots that learn (dev)" };

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="display-sm mb-4 text-xl">{title}</h2>
      {children}
    </>
  );
}

/**
 * Development page for chapter 10's `<TeachRecorder>`: each lesson's recorders as the lesson uses them, in order. Two
 * notebooks of their own ("dev-teach" for 10.2, 10.3 and 10.5, "dev-project" for 10.6), so that nothing done here
 * touches a learner's work. The same steps, to paste, are in docs/authoring/learning-labs.md. `?preview=all` shows all.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">Robots that learn</h1>
      <p className="mt-2 text-ink-2">Chapter 10&apos;s recorder: drive a corridor, teach a small network from the driving, test it, and teach it again where it failed.</p>

      <Lesson>
        <Step>
          <Part title="10.2 step 2: drive">
            <p>Drive three laps, keeping to the middle. Arrow keys or A and D; on a phone, the slider under the picture.</p>
            <TeachRecorder id="dev-teach" modes={["drive"]} gate="recorded" />
          </Part>
        </Step>

        <Step>
          <Part title="10.2 step 3: train">
            <TeachRecorder id="dev-teach" modes={["train"]} gate="trained" />
          </Part>
        </Step>

        <Step>
          <Part title="10.2 step 4: let it drive">
            <TeachRecorder id="dev-teach" modes={["test"]} gate="tested" />
          </Part>
        </Step>

        <Step>
          <Part title="10.2 step 5: the other way round">
            <PredictPanel
              question="Now start it the other way round, clockwise. What happens?"
              options={[
                { label: "It laps clockwise", feedback: "Every corner you drove turned left, with the block on your left. Clockwise, the block is on the right." },
                { label: "It touches a wall within a few seconds", correct: true },
                { label: "It turns round and goes anticlockwise", feedback: "Turning round in a corridor 0.4 m wide is nothing like anything in your laps." },
              ]}
              explain="Nothing in your three laps showed what to do with the block on the right. The network has no idea of a corridor. It has examples, and none of them look like this."
            >
              <TeachRecorder id="dev-teach" modes={["test"]} tests={[{ label: "Clockwise", way: "clockwise" }]} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="10.2 step 6: thirty starts">
            <PredictPanel
              question="Back to anticlockwise. The test starts the rover at 30 places along the corridor, each up to 6 cm off the middle and turned up to 45°. From how many does it get round?"
              guess={{ label: "Gets round from", unit: "of 30", min: 0, max: 30, step: 1, answer: "measured", tolerance: 3 }}
              explain="From the one start it was taught at, it laps. From 30 it was not, the sample driver's network gets round from 25. One lap is one start; a test is many."
            >
              <TeachRecorder id="dev-teach" modes={["test"]} tests={[{ label: "30 starts", starts: 30 }]} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="10.3 step 1: a failure, slowed down">
            <TeachRecorder id="dev-errors" from="dev-teach" modes={["replay"]} gate="watched" />
          </Part>
        </Step>

        <Step>
          <Part title="10.3 step 3: more of the same?">
            <PredictPanel
              question="One fix to try: drive more. Three more laps the same way, six in all. From how many of the same 30 starts will the new network get round?"
              options={[
                { label: "Many more", feedback: "Six careful laps are six laps near the middle." },
                { label: "About the same", correct: true },
                { label: "Fewer", feedback: "More examples from the same places seldom hurt much, and seldom help much either." },
              ]}
              explain="The network gets better at what it was already good at. The starts that fail need examples from places your driving never goes."
            >
              <TeachRecorder id="dev-errors" from="dev-teach" network="more-laps" tests={[{ label: "30 starts", starts: 30 }]} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="10.3 step 4: take over">
            <TeachRecorder id="dev-errors" from="dev-teach" network="takeovers" modes={["takeover", "train", "test"]} tests={[{ label: "30 starts", starts: 30 }]} gate="tested" />
          </Part>
        </Step>

        <Step>
          <Part title="10.3 step 5: the other way round">
            <TeachRecorder
              id="dev-errors"
              from="dev-teach"
              network="other-way"
              tests={[
                { label: "30 starts", starts: 30 },
                { label: "Clockwise", way: "clockwise" },
              ]}
              gate="tested"
            />
          </Part>
        </Step>

        <Step>
          <Part title="10.5 step 3: a floor that is a little different">
            <p>First the clean corridor, with the network from three laps.</p>
            <TeachRecorder id="dev-beyond" from="dev-teach" modes={["test"]} tests={[{ label: "20 starts", starts: 20 }]} gate="tested" />
          </Part>
        </Step>

        <Step>
          <PredictPanel
            question="The same 20 starts, each in a world a little different from the one it was taught in. From how many does it get round?"
            options={[
              { label: "About the same", feedback: "Every difference on the list changes what the network sees or what its turns do." },
              { label: "Fewer", correct: true },
              { label: "More", feedback: "Noise and lag make driving harder, not easier." },
            ]}
            explain="The differences between a simulator and the world that make working code fail are the sim-to-real gap. The network that had seen more situations, recoveries included, coped with more of them."
          >
            <TeachRecorder id="dev-beyond" from="dev-teach" modes={["test"]} networks={["laps", "everything"]} tests={[{ label: "20 varied worlds", starts: 20, varied: 5000 }]} gate="tested" />
          </PredictPanel>
        </Step>

        <Step>
          <Part title="10.6 step 2: teach">
            <TeachRecorder id="dev-project" scene="corridor-l" modes={["drive", "train"]} gate="trained" />
          </Part>
        </Step>

        <Step>
          <Part title="10.6 step 3: test">
            <TeachRecorder id="dev-project" scene="corridor-l" modes={["test"]} gate="tested" />
          </Part>
        </Step>

        <Step>
          <Part title="10.6 step 4: read a failure">
            <TeachRecorder id="dev-project" scene="corridor-l" modes={["replay"]} replay={{ run: "choose", write: true }} gate="explained" />
          </Part>
        </Step>

        <Step>
          <Part title="10.6 step 5: fix">
            <TeachRecorder id="dev-project" scene="corridor-l" modes={["improve"]} />
          </Part>
        </Step>

        <Step>
          <Part title="10.6 step 6: report">
            <TeachRecorder id="dev-project" scene="corridor-l" modes={["report"]} gate="reported" />
          </Part>
        </Step>
      </Lesson>
    </main>
  );
}
