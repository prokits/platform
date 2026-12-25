import type { Metadata } from "next";
import { RewardLab, type RewardLabProps } from "@/components/codelab/reward-lab";
import { Lesson, Step, Term } from "@/components/lesson";
import { PredictPanel } from "@/components/robot";
import { firstReward, patchedReward, resultReward } from "./labs";

export const metadata: Metadata = { title: "You get what you reward (dev)" };

/** A lab of the lesson under a name of its own, so that nothing done here touches a learner's program. */
const dev = (lab: RewardLabProps): RewardLabProps => ({ ...lab, id: `dev-${lab.id}`, searches: "dev-reward-lab" });

/**
 * Development page for lesson 10.4's lab: the three searches as the lesson has them, step by step, each with its
 * prediction and its gate, and one lab by itself to try other rewards in. The labs are ./labs.ts, which
 * scripts/test-reward.mjs runs headless.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">You get what you reward</h1>
      <p className="mt-2 text-ink-2">Lesson 10.4&apos;s lab. A search tries 200 settings of a line follower, and keeps what the reward pays for.</p>

      <Lesson>
        <Step>
          <h2>A first reward</h2>
          <p>
            A first try: the rover should stay on the tape and steer smoothly. This reward pays 1 point every 0.02 s on the tape, a little less for turning hard, and nothing off it.
          </p>
          <PredictPanel
            gate="committed"
            question="The search will try 200 runs. What will the best one do?"
            options={[
              { label: "Follow the tape smoothly, lap after lap", feedback: "Look at what the reward pays for. Does any of it need the rover to move?" },
              { label: "Stand still on the tape", correct: true },
              { label: "Drive off the tape", feedback: "Off the tape the reward pays nothing, and the search keeps what pays." },
            ]}
            explain={
              <p>
                Standing on the tape with the wheels straight earns 1 every 0.02 s, and nothing in the reward says &ldquo;move&rdquo;. The search did nothing wrong: it found the best score there is. Earning a high reward in a way its writer didn&apos;t intend is <Term>reward hacking</Term>.
              </p>
            }
          >
            <RewardLab {...dev(firstReward)} />
          </PredictPanel>
        </Step>

        <Step>
          <h2>Patch it</h2>
          <p>Two new lines at the top: below 0.1 m/s, no reward. Write the limit in the blank.</p>
          <PredictPanel
            gate="committed"
            question="What will the best run do now?"
            options={[
              { label: "It follows the tape at a good speed", feedback: "Does the reward pay more for a fast step on the tape than a slow one?" },
              { label: "It drives about as slowly as the new rule allows", correct: true },
              { label: "It stands still again", feedback: "Standing still now earns nothing." },
            ]}
            explain="Slow is the surest way to stay on the tape, and the reward pays the same for every step on it, fast or slow. The patch moved the loophole."
          >
            <RewardLab {...dev(patchedReward)} />
          </PredictPanel>
        </Step>

        <Step>
          <h2>Pay for the result</h2>
          <p>What do you want? Distance along the tape. Write a reward for that.</p>
          <RewardLab {...dev(resultReward)}>Find a reward whose best run drives two laps, each under 13 s, without losing the tape.</RewardLab>
        </Step>

        <Step>
          <h2>Any reward</h2>
          <p>Not in the lesson: a lab with no blanks, for trying other rewards.</p>
          <RewardLab id="dev-rewards-any" searches="dev-rewards-any" starter={"def reward(s):\n    return s.speed * s.on_line\n"} />
        </Step>
      </Lesson>
    </main>
  );
}
