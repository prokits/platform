import type { PassRule } from "./report";
import type { StartList, TeachTest } from "./tests";

/** Chapter 10's project (10.6), kept in one place so that the lesson, the study and the tests cannot disagree. No React here. */

export type TeachProject = PassRule & {
  /** The test every network is judged by. */
  test: TeachTest;
  /** The starts to take over from. */
  practice: StartList;
  /** Opened one at a time; each is offered once one more network has failed to pass. */
  hints: string[];
};

export const PROJECT: TeachProject = {
  test: { label: "50 starts", starts: 50, way: "both", seed: [4100, 4200], varied: [5000, 6000] },
  practice: { starts: 20, way: "both", seed: [7000, 7100] },
  atLeast: 45,
  orMore: 8,
  hints: [
    "Open two or three red tiles. Which way round were they going? Where did they go wrong?",
    "In our runs most failures went the other way round from the teaching laps. One lap that way gives the network examples of it.",
    "Take over from the practice starts when the network gets into trouble, and let go once it is back in the middle. Short takeovers teach recovering; long ones only teach more of your driving.",
    "If a change made the count fall, go back to the network before it and try a different change.",
  ],
};
