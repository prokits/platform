import { Lesson, Step } from "@/components/lesson";
import { GridSearch, PredictPanel } from "@/components/robot";

const SMALL = ["..........", "..#####...", "..#...#...", "..#...#...", "..#...#...", "......#..."];

/** Development page for chapter 8's GridSearch: a room as cells, and searches you can step through. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>8.1 step 2: the flat with a grid laid over it.</p>
          <GridSearch mode="map" gate={{ type: "tried-sizes" }} />
        </Step>
        <Step>
          <p>8.2 step 1: breadth-first search by hand in the small room.</p>
          <GridSearch mode="step" grid={SMALL} start={[0, 5]} goal={[4, 3]} gate={{ type: "steps", count: 5 }} />
        </Step>
        <Step>
          <p>8.2 step 3: oldest first, or newest?</p>
          <PredictPanel
            question="The search takes the newest cell off the frontier instead of the oldest. What route does it find?"
            options={[
              { label: "The same route", feedback: "Watch where the search goes first." },
              { label: "A longer route", correct: true },
              { label: "No route", feedback: "Every free cell is still found; the order changes." },
            ]}
            explain="Oldest first finds every cell one step away before any cell two steps away. Newest first follows one trail as far as it goes."
          >
            <GridSearch mode="run" switches={["newest-first"]} />
          </PredictPanel>
        </Step>
        <Step>
          <p>8.3 step 3: A* by hand, each cell showing steps so far + guess.</p>
          <GridSearch mode="step" grid={SMALL} start={[0, 5]} goal={[4, 3]} algorithm="astar" numbers="steps+guess" />
        </Step>
        <Step>
          <p>8.3 steps 7 and 8: a choice of search, and diagonal steps.</p>
          <GridSearch mode="run" algorithm="astar" switches={["algorithm", "diagonal"]} gate={{ type: "ran" }} />
        </Step>
        <Step>
          <p>8.4 step 5: growing the blocked cells.</p>
          <PredictPanel
            question="Grown by three cells, what happens?"
            options={[
              { label: "A longer route", feedback: "Look at the bay the dock is in." },
              { label: "No route at all", correct: true },
              { label: "The same route", feedback: "Growing only ever closes cells." },
            ]}
            explain="The bay is six cells wide. Three from the bookshelf and three from the wall close it."
          >
            <GridSearch mode="run" algorithm="astar" inflate={{ max: 3 }} gate={{ type: "tried", values: [0, 1, 2, 3] }} />
          </PredictPanel>
        </Step>
      </Lesson>
    </main>
  );
}
