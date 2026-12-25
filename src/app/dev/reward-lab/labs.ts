/**
 * Lesson 10.4's labs, ready to spread into `<RewardLab>`: three labs with a program of their own, one for each reward.
 * The development page shows them, scripts/test-reward.mjs runs each one, and docs/authoring/reward-lab.md writes
 * them out as MDX (the same test holds the two together). The ids are the ones the lesson should use; the page puts
 * "dev-" in front, so that trying a lab there leaves a learner's own program alone.
 */
import type { RewardLabProps } from "@/components/codelab/reward-lab";

/** Step 2: the first reward. Read only, because the prediction is about exactly this one. */
export const firstReward: RewardLabProps = {
  id: "rewards-first",
  readOnly: true,
  starter: `
def reward(s):
    # Scored every 0.02 s of a run
    # s.on_line   bar within 2 cm
    # s.turn      rad/s
    if s.on_line:
        return 1 - 0.1 * abs(s.turn)
    return 0
`,
};

/** Step 3: the patch. The limit is the learner's to write. */
export const patchedReward: RewardLabProps = {
  id: "rewards-patch",
  starter: `
def reward(s):
    # Too slow: no reward
    if s.speed < ___:
        return 0
    if s.on_line:
        return 1 - 0.1 * abs(s.turn)
    return 0
`,
  solution: `
def reward(s):
    # Too slow: no reward
    if s.speed < 0.1:
        return 0
    if s.on_line:
        return 1 - 0.1 * abs(s.turn)
    return 0
`,
  blankChoices: [["0.1", "0.2", "0.3"]],
  prediction: {
    about: ["crawled", "drove", "lapped"],
    otherwise: "Your prediction is about a limit of 0.1 m/s. Write `0.1` in line 3 and search again.",
  },
};

/** Step 4: pay for the result. */
export const resultReward: RewardLabProps = {
  id: "rewards",
  starter: `
def reward(s):
    # What do you want? Pay for it
    # s.on_line   bar within 2 cm
    # s.speed     m/s
    # s.turn      rad/s
    # s.progress  m along the tape
    #             since last time
    # s.error     line_error()
    return ___
`,
  solution: `
def reward(s):
    return s.progress
`,
  hints: [
    "What do you want the rover to do? Say it as a number that grows while it does it.",
    "`s.progress` is how far along the tape the rover went since the last 0.02 s.",
    "`return s.progress`, and nothing else.",
  ],
  blankChoices: [["s.on_line", "s.speed", "s.progress", "-abs(s.error)"]],
  pass: { laps: 2, maxLapTime: 13 },
};
