import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClipQuiz, ExplainMoment, FlightRecorder, LessonLab, type LessonLabProps, OrderAndRun } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { awkwardPoses, bothViews, carryOut, dropClip, elbowDown, holdingOn, newObject, otherArm, pickOrder, reachOut, sortingArm, straightDown, twoJoints, twoViews, workingBackwards } from "./labs";
import { IK_PLUS, PICK_NO_WAIT, SORT_SET_JOINTS, STRAIGHT_TO_THE_END } from "./programs";

export const metadata: Metadata = { title: "Arms and hands (dev)" };

/** A lab of the chapter under a name of its own, so that nothing done here touches a learner's program. No step is held. */
const dev = (lab: LessonLabProps): LessonLabProps => ({ ...lab, id: `dev-${lab.id}`, program: lab.program && { lab: `dev-${lab.program.lab}` }, gate: false });
/** The lab with another program in it, to look at and not to change. */
const look = (lab: LessonLabProps, name: string, starter: string): LessonLabProps => ({ ...dev(lab), id: `dev-${lab.id}-${name}`, program: undefined, starter, solution: undefined, hints: undefined, saves: undefined, readOnly: true });

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="display-sm mb-4 text-xl">{title}</h2>
      {children}
    </>
  );
}

/**
 * Development page for what chapter 9 adds to the code lab: the arm on its bench driven from Python (A10, A13), its
 * picture, its lanes, the joint-space square and the bars beside it, and the sorting project. Each lab is one of
 * ./labs.ts, which scripts/test-arm-lab.mjs runs headless.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">Arms and hands</h1>
      <p className="mt-2 text-ink-2">Chapter 9&apos;s labs: the arm on its bench, driven from Python. The same machine as in the arm explorer, with its limits, its contacts and its fingers.</p>

      <Lesson>
        <Step>
          <Part title="9.1: where the hand is">
            <p>Two poses. The program works out where the hand will be, moves the arm there and asks it.</p>
            <LessonLab {...dev(twoJoints)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.1: same hand, other arm">
            <PredictPanel
              question="Shoulder −16.3°, elbow 90°. Where will the hand be?"
              options={[
                { label: "At (0.20, 0.15), where (90°, −90°) put it", correct: true },
                { label: "Below the table", feedback: "The upper arm points down a little, 16°, but the forearm points up, at −16.3° + 90° = 73.7°." },
                { label: "Nowhere: the arm can't take that pose", feedback: "Both angles are inside the limits, and every pose puts the hand somewhere." },
              ]}
              explain="One pose gives one hand position. One hand position can come from two poses, elbow up and elbow down, so working backwards from a place to the angles has to choose. That is the next lesson."
            >
              <LessonLab {...dev(otherArm)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="9.2: from a place to the angles">
            <p>Three pads, and one point the arm cannot reach.</p>
            <LessonLab {...dev(workingBackwards)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.2: under the table">
            <p>Read only. A plus for the minus: the arm touches the table on the way.</p>
            <LessonLab {...look(workingBackwards, "plus", IK_PLUS)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.3: straight down?">
            <PredictPanel
              question="What does the hand do on the way down?"
              options={[
                { label: "Goes straight down", feedback: "Each joint turns steadily from where it starts to where it ends. Watch the hand, not the joints." },
                { label: "Bows out to the right", correct: true },
                { label: "Bows out to the left", feedback: "Run it and watch which way the hand bows." },
              ]}
              explain="Both joints turned evenly, and both would have arrived together after 0.3 s. Joints turning evenly don't move the hand evenly along a line: its path is a curve, here bowing up to 2.2 cm to the right."
            >
              <LessonLab {...dev(straightDown)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="9.3: a straight line">
            <p>The joint-space square stands beside the picture. The line takes 1.90 s from the lower start and 2.40 s from the higher one.</p>
            <LessonLab {...dev(twoViews)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.3: every step asks for the end">
            <p>Read only. The likeliest mistake: a joint move after all, through the tall box&apos;s grey shape.</p>
            <LessonLab {...look(twoViews, "to-the-end", STRAIGHT_TO_THE_END)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.3: two views of your line">
            <p>The last run of the lab two steps up.</p>
            <FlightRecorder {...bothViews} source={{ lab: "dev-two-views" }} />
          </Part>
        </Step>

        <Step>
          <Part title="9.4: almost to full stretch">
            <PredictPanel
              question="The elbow can't turn faster than 2 rad/s. What happens near the end?"
              options={[
                { label: "Both joints slow down together; the hand stays on the line and falls a little behind", correct: true },
                { label: "The hand leaves the line", feedback: "The arm slows both joints by the same factor, so the hand keeps to the line." },
                { label: "Nothing", feedback: "Watch the elbow's bar from 0.335 m on." },
              ]}
              explain="Only a small delay, because the line ends 2 mm short of full stretch. Programs keep the hand's work away from the edge of the workspace, where a small error in the target asks for impossible speeds."
            >
              <LessonLab {...dev(reachOut)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="9.4: past the limit">
            <PredictPanel
              question="The arm holds a 2 N package and moves it out to 0.34 m. What happens?"
              options={[
                { label: "It holds the package out at 0.34 m", feedback: "2 × 0.34 = 0.68 N·m, and the shoulder gives 0.6." },
                { label: "The arm sinks until the package rests on the table", correct: true },
                { label: "The elbow gives way", feedback: "The package hangs at most 0.20 m across from the elbow: 0.40 N·m, inside the elbow's 0.5." },
              ]}
              explain="Near full stretch an arm is at its weakest for holding as well as its slowest for moving outward. Robots carry heavy things close to their bodies for the same reason people do."
            >
              <LessonLab {...dev(carryOut)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="9.4: the joint speeds">
            <p>The arm stands still. The console prints 15 lines.</p>
            <LessonLab {...dev(awkwardPoses)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.5: a pick, in order">
            <OrderAndRun {...pickOrder} id="dev-pick-order">
              Put the pick in order.
            </OrderAndRun>
          </Part>
        </Step>

        <Step>
          <Part title="9.5: pick(x, y)">
            <p>A box, a can and a box further out. Each run takes 3.6 to 3.9 s.</p>
            <LessonLab {...dev(holdingOn)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.5: no wait for the fingers">
            <p>Read only. The boxes are missed, and the can is held near its top.</p>
            <LessonLab {...look(holdingOn, "no-wait", PICK_NO_WAIT)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.6: the sorting arm">
            <p>Run practises on Feed 1. “Run all three” is the project: ten of ten in 62.7, 61.6 and 65.5 s.</p>
            <LessonLab {...dev(sortingArm)} />
          </Part>
        </Step>

        <Step>
          <Part title="9.6: elbow down over the bins">
            <PredictPanel
              question="The same sort, with elbow −1 over the bins too. What happens?"
              options={[
                { label: "The same as before", feedback: "On the left, −1 is elbow down." },
                { label: "The shoulder runs out of turn, and some items are let go short of their bins", correct: true },
                { label: "ik returns None", feedback: "The bins are in reach, and `ik` answers for either elbow." },
              ]}
              explain="On each side, use the elbow that is up there: −1 on the right, 1 on the left. The joint move between them flips the elbow, up and over."
            >
              <LessonLab {...dev(elbowDown)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="9.6: find a failure">
            <ClipQuiz {...dropClip} id={`dev-${dropClip.id}`} />
          </Part>
        </Step>

        <Step>
          <Part title="9.6: nobody waits for the swing">
            <p>Read only. The whole of the clip&apos;s run: every item falls back onto the pad.</p>
            <LessonLab {...look(sortingArm, "set-joints", SORT_SET_JOINTS)} project={undefined} />
          </Part>
        </Step>

        <Step>
          <Part title="9.6: explain a moment">
            <ExplainMoment lab="dev-sorting-arm" example="Here the arm is nearly straight, pointing up. The swing to the yellow bin turns the elbow from about −90° to +60° in one joint move, so it passes 0°, straight, on the way. A straight line across would pass over the shoulder, where the hand can't go." />
          </Part>
        </Step>

        <Step>
          <Part title="9.6: a new object">
            <p>It opens with your program from the project once that has passed, and with the course&apos;s until then.</p>
            <PredictPanel
              question="The fourth item is a bottle lying on its side. What happens to it?"
              options={[
                { label: "It is sorted like the rest", feedback: "Where does your `pick` put the fingertips, and where is the bottle's middle?" },
                { label: "It squirts out of the fingers, and the program carries on with the next item", correct: true },
                { label: "The program stops", feedback: "Your program checks what `pick` returns and looks again after a miss." },
              ]}
              explain="You know the fix from 9.5: grip a lying bottle through its middle, 2 cm up. Add it to your program if you like. Now picture a real sorting line: mugs on their sides, bananas, bags of rice, each needing a rule of its own. The next chapter asks whether a robot can learn what to do from examples instead."
            >
              <LessonLab {...dev(newObject)} />
            </PredictPanel>
          </Part>
        </Step>
      </Lesson>
    </main>
  );
}
