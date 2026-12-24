import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClipQuiz, LessonLab, type LessonLabProps, OrderAndRun } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";
import { GridSearch, PredictPanel } from "@/components/robot";
import { INFLATE_ONE_SIDED, REPLAN_NOT, SEARCH_STANDS_STILL } from "./programs";
import { CLIPS, aStar, boxOnTheRoute, followThePlan, gridMaps, howFarAhead, planForABody, planForAPoint, replan, robotSize, search, searchOrder, toTheShelf } from "./labs";

export const metadata: Metadata = { title: "Finding a way (dev)" };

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
 * Development page for what chapter 8 adds to the code lab and the simulator: the map a lesson gives (A8, S25), routes
 * and grids on the stage (A12), boxes that appear (S26), the flat with its shelf, `program={{ lab }}`, and the
 * checkpoint's clips. Each lab is one of ./labs.ts, which scripts/test-finding-a-way.mjs runs headless.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">Finding a way</h1>
      <p className="mt-2 text-ink-2">Chapter 8&apos;s labs: a map the program is given, a yellow route and a grey grid drawn over the room, a box that drops onto the route, and eight runs that fail.</p>

      <Lesson>
        <Step>
          <Part title="8.1: the map, printed">
            <p>The rover stays where it is. The console prints the map with the rover and the dock on it.</p>
            <LessonLab {...dev(gridMaps)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.2: the loop, in order">
            <OrderAndRun {...searchOrder} id="dev-search-order">
              Put the loop of the search in order.
            </OrderAndRun>
          </Part>
        </Step>

        <Step>
          <Part title="8.2: the walk back">
            <p>The solution finds 6 steps after 20 cells in the small room, and 35 steps after 469 in the flat. The grid under it is the widget the lesson steps through, on the same map: its counts are the console&apos;s.</p>
            <LessonLab {...dev(search)} />
            <div className="mt-6">
              <GridSearch mode="run" speed={240} switches={["algorithm"]} inflate={{ max: 3 }} />
            </div>
          </Part>
        </Step>

        <Step>
          <Part title="8.2: a walk that never ends">
            <p>Read only. The same link followed for ever: the lab stops it after 4 s and says where it was going round.</p>
            <LessonLab {...look(search, "stands-still", SEARCH_STANDS_STILL)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.3: the guess and the priority">
            <p>31 cells to breadth-first search&apos;s 437 on the open floor, 206 to 469 on the way to the dock.</p>
            <LessonLab {...dev(aStar)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.4: planned for a point">
            <p>Read only. The route is free all the way, and the rover&apos;s side meets the table&apos;s leg at 1.9 s.</p>
            <PredictPanel
              question="Every cell on this route is free. Will the rover reach the dock?"
              options={[
                { label: "It docks", feedback: "Look at where the route passes the table's legs." },
                { label: "It touches something on the way", correct: true },
                { label: "It won't start", feedback: "Every cell on the route is free. It starts happily." },
              ]}
              explain="Every cell on the route is free, but the rover is 18 cm across and a cell is 10 cm. With its middle in a free cell beside a leg, its side is in the leg. And once it is wedged, its wheels keep turning and counting (6.3), so its estimate walks on to the dock without it."
            >
              <LessonLab {...dev(planForAPoint)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="8.4: grow the map">
            <p>The solution shades the grown cells light grey and draws the route that keeps off them: 43 steps, 47, and none.</p>
            <LessonLab {...dev(robotSize)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.4: grown on one side">
            <p>Read only. The likeliest mistake with the ranges: the walls grow up and to the left only.</p>
            <LessonLab {...look(robotSize, "one-sided", INFLATE_ONE_SIDED)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.4: planned for a body">
            <p>Read only. The same driver on the grown map docks on all three rovers.</p>
            <LessonLab {...dev(planForABody)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.5: how far ahead?">
            <PredictPanel
              question="Which lookahead touches something?"
              options={[
                { label: "0.05 m: it aims too close", feedback: "Aiming close makes it hug the route, corners and all. Slow, not dangerous." },
                { label: "0.40 m: it cuts the corners", correct: true },
                { label: "Neither: the route is clear", feedback: "Clear for a rover whose middle stays on it." },
              ]}
              explain="Too short and the rover turns hard at every corner. Too long and it cuts across them, out of the cells the plan made safe."
            >
              <LessonLab {...dev(howFarAhead)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="8.5: drive the plan">
            <p>The solution docks in about 16.5 s on all three rovers.</p>
            <LessonLab {...dev(followThePlan)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.5: a box on the route">
            <p>Read only. It opens with your program from the lab above once that has passed, and with the course&apos;s until then.</p>
            <PredictPanel
              question="At 3 s a box is put down on the route. What does the rover do?"
              options={[
                { label: "It drives round the box", feedback: "What in `follow` would tell it the box is there?" },
                { label: "It stops in front of the box", feedback: "Nothing in `follow` reads the range sensor." },
                { label: "It pushes into the box", correct: true },
              ]}
              explain="The plan was right for the map it was made on. The map is wrong now, and nothing in the program looks."
            >
              <LessonLab {...dev(boxOnTheRoute)} />
            </PredictPanel>
          </Part>
        </Step>

        <Step>
          <Part title="8.5: see it, mark it, plan again">
            <p>The solution stops at 3.4 s with the box ahead, marks it, and goes round.</p>
            <LessonLab {...dev(replan)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.5: planning again for nothing">
            <p>Read only. With the test the wrong way round the rover replans for walls the map has, and never for the box.</p>
            <LessonLab {...look(replan, "not", REPLAN_NOT)} />
          </Part>
        </Step>

        <Step>
          <Part title="8.5: the shelf">
            <p>It opens with your program from the lab before last once that has passed. One line changes.</p>
            <LessonLab {...dev(toTheShelf)} />
          </Part>
        </Step>

        {CLIPS.map((clip, i) => (
          <Step key={clip.id}>
            <Part title={`8.6: clip ${i + 1}`}>
              <ClipQuiz {...clip} id={`dev-${clip.id}`} />
            </Part>
          </Step>
        ))}
      </Lesson>
    </main>
  );
}
