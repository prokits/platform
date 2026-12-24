import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BatchRunner, ClipQuiz, LessonLab, type LessonLabProps } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { DRIFT, DRIFT_NO_START, HOME, LOST, LOST_NO_FRESH, PARTICLES, PARTICLES_FRESH, SEEN_WHEELS } from "./programs";
import { PICKUP_TILES, SPREAD_TILES, TWENTY_ROVERS, averageOrMiddle, belief, deadReckoning, drift, faceThePost, fromEstimate, goHome, lostRobot, particles, particlesFresh, pickupClip, realRovers, tenMinutes, toTheDock, toWorld } from "./labs";

export const metadata: Metadata = { title: "Where am I? (dev)" };

/** A lab of the chapter under a name of its own, so that nothing done here touches a learner's program. No step is held. */
const dev = (lab: LessonLabProps): LessonLabProps => ({ ...lab, id: `dev-${lab.id}`, storageKey: lab.storageKey && `dev-${lab.storageKey}`, gate: false });

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="display-sm mb-4 text-xl">{title}</h2>
      {children}
    </>
  );
}

/**
 * Development page for what chapter 7 adds to the code lab and the simulator: `task` (A8), the ghost (A9), dots and
 * clouds (A12), the estimate check and lane (C19), labs with no robot (C20), a rover the lesson drives (C21), random
 * starts and pickups (S24), the realistic rovers by name, the batch runner's tiles (W7) and 7.6's twenty starts. Each
 * lab is one of ./labs.ts, which scripts/test-where-am-i.mjs runs headless.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">Where am I?</h1>
      <p className="mt-2 text-ink-2">Chapter 7&apos;s labs: a violet ghost where the program believes it is, dots where the scanner looked, a cloud of guesses, and a rover that is picked up half way.</p>

      <Lesson>
        <Step>
          <Part title="7.1: one move">
            <p>With the solution the ghost sits on the rover for the whole 30 s, never more than 0.3 cm off.</p>
            <LessonLab {...dev(deadReckoning)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.1: go home">
            <p>It opens with the program from the first lab. Untouched, it starts from that lab&apos;s solution with one blank.</p>
            <LessonLab {...dev(goHome)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.1: three real rovers">
            <p>The same program on three rovers whose tyres do not match. They stop 49, 22 and 69 cm from the dock, each sure that it is home.</p>
            <LessonLab {...dev(realRovers)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.2: heading from the gyro">
            <p>Three minutes of wandering. The solution parks 8, 6 and 13 cm from the dock.</p>
            <LessonLab {...dev(drift)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.2: the gyro without the start">
            <p>Read only. The likeliest mistake: the gyro&apos;s zero taken for the room&apos;s. The rover still parks, because the whole estimate is turned about the dock. Only the ghost gives it away.</p>
            <LessonLab {...dev(drift)} id="dev-drift-no-start" storageKey={undefined} starter={DRIFT_NO_START} solution={undefined} hints={undefined} readOnly />
          </Part>
        </Step>

        <Step>
          <Part title="7.2: twenty rovers, by the wheels and by the gyro">
            <p>Above, 30 s with the heading from the wheels. Below, three minutes with the gyro&apos;s.</p>
            <BatchRunner layout="overlay" scene="dock-room" program={{ type: "python", code: HOME }} count={20} vary={TWENTY_ROVERS} maxTime={60} show={{ endpoints: true, spread: true }} miss="goal" unit="cm" />
            <BatchRunner layout="overlay" scene="dock-room" program={{ type: "python", code: DRIFT }} count={20} vary={TWENTY_ROVERS} maxTime={240} show={{ endpoints: true, spread: true }} miss="goal" unit="cm" />
          </Part>
        </Step>

        <Step>
          <Part title="7.2: ten minutes">
            <p>Read only. The gyro drifts about 1° a minute: 18, 20 and 20 cm from the dock.</p>
            <LessonLab {...dev(tenMinutes)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.3: a reading as a point in the room">
            <p>The lesson drives. Cyan dots gather along the walls, the sofa, the cabinet and the post.</p>
            <LessonLab {...dev(toWorld)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.3: drawn from the estimate">
            <p>The solution draws the same room from the program&apos;s own estimate.</p>
            <LessonLab {...dev(fromEstimate)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.3: drawn from the wheels alone">
            <p>Read only. The solution without its gyro line: the walls come out as fans, and the check fails.</p>
            <LessonLab {...dev(fromEstimate)} id="dev-frames-wheels" starter={SEEN_WHEELS} solution={undefined} hints={undefined} readOnly />
          </Part>
        </Step>

        <Step>
          <Part title="7.3: face the post">
            <LessonLab {...dev(faceThePost)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.4: belief, with no robot">
            <p>An editor, a console and the checks.</p>
            <LessonLab {...dev(belief)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.5: the score">
            <p>300 guesses, moved, weighed and picked four times a second. The solution finds the rover in all three.</p>
            <LessonLab {...dev(particles)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.5: how strict a score">
            <p>Thirty runs of the program above, in its room and with its checks.</p>
            <PredictPanel
              question="Which spread finds the rover most often?"
              options={[
                { label: "0.01 m, the scanner's own noise", feedback: "Strict sounds careful. Look at what happens in the first second." },
                { label: "0.10 m", correct: true },
                { label: "4 m", feedback: "Then a guess on the wrong side of the room scores nearly as well as the right one." },
              ]}
              explain="Too strict, and the first guess that happens to be near a likely place takes over before better ones can show. Too loose, and every guess scores about the same."
            >
              <BatchRunner layout="tiles" program={{ lab: "dev-particles", fallback: PARTICLES }} variants={SPREAD_TILES} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="7.5: fresh guesses">
            <p>As it starts, Seed 1 settles on the wrong spot and stays there, 1.2 m from the rover. With 15 fresh guesses at every update it is found too.</p>
            <LessonLab {...dev(particlesFresh)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.5: the same, solved">
            <p>Read only: the solution, for the squares below to run.</p>
            <LessonLab {...dev(particlesFresh)} id="dev-particles-solved" storageKey={undefined} starter={PARTICLES_FRESH} solution={undefined} hints={undefined} readOnly />
          </Part>
        </Step>

        <Step>
          <Part title="7.5: picked up">
            <p>Twenty runs of it. At 30 s each rover is lifted and set down somewhere else. Without fresh guesses 2 of 10 are found again, with 15 at every update all 10.</p>
            <BatchRunner layout="tiles" program={{ lab: "dev-particles-solved" }} variants={PICKUP_TILES} />
          </Part>
        </Step>

        <Step>
          <Part title="7.6: the lost robot">
            <p>Run practises on three starts. Run all twenty is the project: ten rovers left where they are set down, ten picked up at 30 s. It passes with 16.</p>
            <LessonLab {...dev(lostRobot)} />
          </Part>
        </Step>

        <Step>
          <Part title="7.6: average or middle">
            <p>The same program again, behind a prediction. As it starts it takes the average; the numbers on the chips are each start&apos;s error.</p>
            <PredictPanel
              question="With 15 fresh guesses scattered over the flat at every update, which comes closer to the rover: the cloud's average, or the middle x and the middle y?"
              options={[
                { label: "The average", feedback: "Where are the fresh guesses? All over the flat." },
                { label: "The middle", correct: true },
                { label: "No difference", feedback: "15 guesses in 300 is 5%. Far from the rover, they pull the average a long way." },
              ]}
              explain="Fresh guesses are like 4.3's wild readings: few, but far off, and they drag the average toward the middle of the flat. The median ignores how far off they are."
            >
              <LessonLab {...dev(averageOrMiddle)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="7.6: the same, solved">
            <p>Read only: the solution, to press Run all twenty on. It finds 19.</p>
            <LessonLab {...dev(lostRobot)} id="dev-lost-solved" starter={LOST} solution={undefined} hints={undefined} readOnly />
          </Part>
        </Step>

        <Step>
          <Part title="7.6: a pickup it never recovers from">
            <p>Read only, for the ClipQuiz: no fresh guesses, seed 25. The cloud sits on the rover until 30 s, the rover is set down 1.6 m away, and the cloud stays where it was.</p>
            <LessonLab {...dev(lostRobot)} id="dev-lost-clip" starter={LOST_NO_FRESH} solution={undefined} hints={undefined} project={undefined} variants={[{ label: "Seed 25", seed: 25, scene: { pickup: { at: 30 } } }]} readOnly />
            <p>The clip itself, from the same start. Its program brings its own two functions, so nobody&apos;s toolbox can change it.</p>
            <ClipQuiz {...pickupClip} id="dev-lost-robot-pickup" />
          </Part>
        </Step>

        <Step>
          <Part title="7.6: go to the dock">
            <p>Read only. From 60 s the rover drives straight at the dock, meets the bookshelf and stays there, sure of where it is.</p>
            <LessonLab {...dev(toTheDock)} />
          </Part>
        </Step>
      </Lesson>
    </main>
  );
}
