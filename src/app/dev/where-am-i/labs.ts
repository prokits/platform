/**
 * Chapter 7's labs, ready to spread into `<CodeLab>`: each as docs/curriculum/chapters/07-where-am-i.md asks for it, with
 * the numbers of this simulator. The development page shows them, scripts/test-where-am-i.mjs runs every one with its
 * solution, and docs/authoring/where-am-i-labs.md writes them out as MDX (the same test holds the two together). The ids
 * are the ones the lessons should use; the page puts "dev-" in front, so that trying a lab there leaves a learner's own
 * program alone.
 */
import type { ClipQuizProps, LessonLabProps } from "@/components/codelab";
import {
  BELIEF,
  BELIEF_STARTER,
  DRIFT,
  DRIFT_TEN,
  FACE,
  FACE_STARTER,
  HOME,
  HOME_STARTER,
  LOST,
  LOST_CLIP,
  LOST_DOCK,
  LOST_MEDIAN,
  LOST_PLAIN,
  LOST_STARTER,
  PARTICLES,
  PARTICLES_FRESH,
  PARTICLES_STARTER,
  POINTS,
  POINTS_STARTER,
  RECKONING,
  RECKONING_STARTER,
  SEEN,
  SEEN_STARTER,
  WANDER_PILOT,
} from "./programs";

type Variants = NonNullable<LessonLabProps["variants"]>;

/** The chapter's three rovers, each with its own luck. */
export const REAL_ROVERS: Variants = [
  { label: "Realistic 1", noise: "realistic-1", seed: 1 },
  { label: "Realistic 2", noise: "realistic-2", seed: 2 },
  { label: "Realistic 3", noise: "realistic-3", seed: 3 },
];

/** Metres from the middle of the dock the rover started on, as Python. */
const FROM_DOCK = "math.hypot(sim.x - task.start[0], sim.y - task.start[1])";

/* ---- 7.1 dead-reckoning ---------------------------------------------------------------------------------------- */

export const deadReckoning: LessonLabProps = {
  id: "dead-reckoning",
  kind: "rover",
  scene: "dock-room",
  lesson: "7.1",
  maxTime: 60,
  recorder: ["est", "wheels"],
  saves: ["update_pose"],
  checks: [{ type: "estimate", within: 0.02 }],
  notes: [
    { when: "update_pose((0, 0, 0), 0, 100)[2] < 0", on: "fail", text: "When only the right wheel rolls, the rover turns left, and left is positive. Your `turn` comes out negative." },
    { when: "update_pose((0, 0, 0), 100, 100)[0] > 0.08", on: "fail", text: "Both wheels rolled {100 * TICK * 100:.1f} cm, and your `update_pose` moved the rover {update_pose((0, 0, 0), 100, 100)[0] * 100:.1f} cm. The middle moves the average of the two." },
    { when: "'update_pose(pose,left,right)' in ''.join(sim.source.split())", on: "fail", text: "`left` and `right` count from the start of the run. Pass the change since the last pass: `left - last_left`." },
  ],
  hints: [
    "The middle of the rover moves the average of the two wheels. It turns by their difference divided by the wheel base (3.1): right minus left, so a turn to the left is positive.",
    "A move of d at heading θ goes d·cos θ across and d·sin θ up (3.3). In Python: `math.cos(theta)`, with θ in radians, which is what the pose holds.",
    "`d = (left + right) / 2`, `turn = (right - left) / robot.WHEEL_BASE`, `x = x + d * math.cos(theta)`, `y = y + d * math.sin(theta)`",
  ],
  starter: RECKONING_STARTER,
  solution: RECKONING,
};

/**
 * Task 2 has a program of its own: Task 1's, finished, with the way home added. It saves nothing, because its
 * `update_pose` is the lesson's: the learner's own is Task 1's, and that is the one the toolbox should keep.
 */
export const goHome: LessonLabProps = {
  id: "dead-reckoning-home",
  kind: "rover",
  scene: "dock-room",
  lesson: "7.1",
  maxTime: 60,
  recorder: ["est", "wheels"],
  checks: [{ type: "stopped-in", goal: "dock" }],
  hints: [
    "Heading hold in 5.3 turned at gain × (setpoint − heading). Here, setpoint − heading is how far the rover must turn to face home.",
    "`turn_to_face(pose, HOME_X, HOME_Y)` gives that angle. Use the gain from 5.3, 3.",
    "`3 * turn_to_face(pose, HOME_X, HOME_Y)`",
  ],
  starter: HOME_STARTER,
  solution: HOME,
};

/** Step 8: the learner's Task 2 program on the three real rovers. The checks say how far off each ends, and none of them can pass: `gate` is "ran". Goes inside a `<PredictPanel>`. */
export const realRovers: LessonLabProps = {
  id: "dead-reckoning-real",
  storageKey: "dead-reckoning-home",
  kind: "rover",
  scene: "dock-room",
  lesson: "7.1",
  maxTime: 60,
  recorder: ["est", "wheels"],
  variants: REAL_ROVERS,
  gate: "ran",
  checks: [
    { type: "stopped-in", goal: "dock" },
    { type: "estimate", within: 0.02 },
  ],
  starter: HOME,
};

/* ---- 7.2 drift-and-landmarks ----------------------------------------------------------------------------------- */

export const drift: LessonLabProps = {
  id: "drift-and-landmarks",
  storageKey: "dead-reckoning-home",
  kind: "rover",
  scene: "dock-room",
  lesson: "7.2",
  maxTime: 240,
  recorder: ["est", "wheels"],
  variants: REAL_ROVERS,
  checks: [
    { type: "expr", python: "WANDER >= 180", label: "Wander for 3 minutes", fail: "Set `WANDER` to 180 first." },
    { type: "estimate", within: 0.15 },
    { type: "expr", python: `${FROM_DOCK} < 0.15 and sim.stopped`, label: "Park within 15 cm of the dock", fail: `The rover ended {${FROM_DOCK} * 100:.0f} cm from the dock.` },
  ],
  notes: [
    { when: "'robot.heading()' in sim.source and abs(theta - robot.heading()) < 0.05", on: "fail", text: "The gyro starts at 0. The rover starts facing `task.start[2]` in the room. Add the two." },
    { when: "'robot.heading()' in sim.source and abs(theta - pose[2]) > 0.01", on: "fail", text: "`theta` has the gyro's heading, and `pose` still has the wheels'. Put it back: `pose = (x, y, theta)`." },
  ],
  hints: [
    "`robot.heading()` is the gyro's heading. Where should it go in your pose?",
    "The gyro starts at 0 when the program starts, but the rover starts facing `task.start[2]` in the room. Add them.",
    "After `update_pose`: `theta = task.start[2] + robot.heading()`, then `pose = (x, y, theta)`.",
  ],
  starter: HOME,
  solution: DRIFT,
};

/** Step 6: ten minutes, to watch. Goes inside a `<PredictPanel>`. */
export const tenMinutes: LessonLabProps = {
  id: "drift-ten-minutes",
  kind: "rover",
  scene: "dock-room",
  lesson: "7.2",
  maxTime: 700,
  recorder: ["est"],
  variants: REAL_ROVERS,
  readOnly: true,
  gate: "ran",
  checks: [{ type: "stopped-in", goal: "dock" }],
  starter: DRIFT_TEN,
};

/** Step 5's twenty rovers: how each is built. */
export const TWENTY_ROVERS = { wheelBias: 0.005, wheelSlip: 0.02, gyroDrift: 0.0003 };

/* ---- 7.3 frames ------------------------------------------------------------------------------------------------- */

const POINT_ONE = "to_world((0.5, 0.2, math.pi / 6), 0.8, math.pi / 3)";
const POINT_TWO = "to_world((-0.3, 0.1, math.pi / 2), 0.5, -math.pi / 2)";
const lands = (call: string, x: string, y: string) => `abs(${call}[0] - ${x}) < 0.001 and abs(${call}[1] - ${y}) < 0.001`;
const gave = (call: string) => `\`to_world\` gave ({${call}[0]:.2f}, {${call}[1]:.2f}),`;

export const toWorld: LessonLabProps = {
  id: "frames-to-world",
  kind: "rover",
  scene: "particle-room",
  lesson: "7.3",
  autopilot: WANDER_PILOT,
  maxTime: 40,
  recorder: [],
  saves: ["to_world"],
  checks: [
    { type: "expr", python: lands(POINT_ONE, "0.5", "1.0"), label: "0.80 m at 60° from (0.50, 0.20), facing 30°, lands at (0.50, 1.00)", fail: `${gave(POINT_ONE)} not (0.50, 1.00).` },
    { type: "expr", python: lands(POINT_TWO, "0.2", "0.1"), label: "0.50 m at −90° from (−0.30, 0.10), facing 90°, lands at (0.20, 0.10)", fail: `${gave(POINT_TWO)} not (0.20, 0.10).` },
  ],
  hints: [
    "In the room, the reading points along θ + angle.",
    "Then across and up from the rover: across is `distance * math.cos(theta + angle)`, up is `distance * math.sin(theta + angle)`. Add them to `x` and `y`.",
    "`return (x + distance * math.cos(theta + angle), y + distance * math.sin(theta + angle))`",
  ],
  starter: POINTS_STARTER,
  solution: POINTS,
};

export const fromEstimate: LessonLabProps = {
  id: "frames-from-the-estimate",
  kind: "rover",
  scene: "particle-room",
  lesson: "7.3",
  autopilot: WANDER_PILOT,
  maxTime: 40,
  recorder: ["est"],
  toolbox: ["update_pose", "to_world"],
  variants: [REAL_ROVERS[0]],
  checks: [{ type: "estimate", within: 0.05 }],
  notes: [
    { when: "'to_world(robot.pose()' in ''.join(sim.source.split())", text: "Those dots were drawn from the simulator's truth. Draw them from `pose`, the robot's own estimate." },
    { when: "'to_world(task.start' in ''.join(sim.source.split())", text: "Every reading was drawn as if the rover had never left its start. Which pose does your program think it is at now?" },
  ],
  hints: ["Which pose should the dots be drawn from now?", "The one your program keeps up to date: `pose`.", "`to_world(pose, scan[i], angle)`"],
  starter: SEEN_STARTER,
  solution: SEEN,
};

const OVER_THE_BACK = "math.degrees(turn_to_face((0, 0, math.radians(170)), -0.985, -0.174))";

export const faceThePost: LessonLabProps = {
  id: "frames-turn-to-face",
  kind: "rover",
  scene: "particle-room",
  lesson: "7.3",
  maxTime: 10,
  toolbox: ["update_pose"],
  saves: ["turn_to_face"],
  checks: [
    { type: "final-heading", angle: 0.142, tolerance: 0.05, label: "Face the post" },
    {
      type: "expr",
      python: `abs(${OVER_THE_BACK} - 20) < 0.6`,
      label: "From 170°, a point in the direction −170° is 20° to the left",
      fail: `From 170°, a point in the direction −170° came out as {abs(${OVER_THE_BACK}):.0f}° to the {'left' if ${OVER_THE_BACK} > 0 else 'right'}.`,
    },
  ],
  hints: ["From the rover to the post is a move of `x - px` across and `y - py` up.", "`math.atan2(up, across)`: up first.", "`math.atan2(y - py, x - px)`"],
  starter: FACE_STARTER,
  solution: FACE,
};

/* ---- 7.4 belief -------------------------------------------------------------------------------------------------- */

export const belief: LessonLabProps = {
  id: "belief",
  kind: "python",
  lesson: "7.4",
  checks: [
    { type: "expr", python: "abs(sense([0.1] * 10, True)[1] - 0.214) < 0.001", label: "One doorway reading: each doorway place goes from 0.10 to 0.21", fail: "`sense` gave {sense([0.1] * 10, True)[1]:.2f}, not 0.21." },
    { type: "expr", python: "abs(sum(sense([0.1] * 10, False)) - 1) < 0.000001", label: "The bars still add to 1", fail: "After a wall reading the bars add to {sum(sense([0.1] * 10, False)):.2f}. Divide each by the total." },
    { type: "console", contains: "at place 8", label: "Five readings find the robot at place 8" },
  ],
  notes: [{ when: "min(sense([0.1] * 10, True)) == 0", text: "A place that does not fit the reading went to 0, and it can never come back. The sensor is wrong 1 time in 10: keep a little chance." }],
  hints: [
    "Where the reading fits, multiply by how often the sensor is right. Where it does not, by how often it is wrong.",
    "`RIGHT` and `1 - RIGHT`. Then divide each by the total.",
    "`belief[i] * RIGHT`, `belief[i] * (1 - RIGHT)`, `new[i] / total`",
  ],
  starter: BELIEF_STARTER,
  solution: BELIEF,
};

/* ---- 7.5 particles ------------------------------------------------------------------------------------------------ */

const seeds = (...list: number[]): Variants => list.map((seed) => ({ label: `Seed ${seed}`, seed }));

export const particles: LessonLabProps = {
  id: "particles",
  kind: "rover",
  scene: { base: "particle-room", start: "random" },
  noise: "realistic-1",
  lesson: "7.5",
  autopilot: WANDER_PILOT,
  maxTime: 60,
  recorder: ["est"],
  toolbox: ["update_pose"],
  saves: ["score"],
  variants: seeds(2, 3, 4),
  checks: [{ type: "estimate", at: 60, within: 0.15, heading: 0.26, label: "Found by 60 s, within 15 cm and 15°" }],
  notes: [
    { when: "score(1.2, 1.0, 0.1) > 1", on: "fail", text: "A guess that expects 1.20 m scores {score(1.2, 1.0, 0.1):.1f} when the scanner reads 1.00 m, more than a guess that is right. Square the difference, so that too far and too near count the same." },
    { when: "score(1.0, 1.0, 0.1) < 0.99", on: "fail", text: "A guess that expects exactly what the scanner reads scores {score(1.0, 1.0, 0.1):.2f}. It should score 1." },
    { when: "score(1.0, 1.3, 0.1) > 0.9 and score(1.0, 1.0, 0.1) > 0.99", on: "fail", text: "A reading that is off by three spreads still scores {score(1.0, 1.3, 0.1):.2f}. Divide the difference by the spread." },
  ],
  hints: [
    "How many spreads apart are the two readings? `(measured - expected) / spread`",
    "The score is `math.exp` of minus half that number squared.",
    "`return math.exp(-((measured - expected) / spread) ** 2 / 2)`",
  ],
  starter: PARTICLES_STARTER,
  solution: PARTICLES,
};

export const particlesFresh: LessonLabProps = {
  ...particles,
  id: "particles-fresh",
  storageKey: "particles",
  saves: undefined,
  variants: seeds(2, 3, 4, 1),
  notes: [{ when: "''.join(sim.source.split()).endswith(',0)')", on: "fail", text: "How many fresh guesses does your last line ask for?" }],
  hints: [
    "Resampling can only copy guesses that are there. Put a few new ones in after it.",
    "`random.randrange(N)` picks which guess to replace. `task.random_pose()` makes the new one.",
    "`for k in range(fresh):` and, under it, `guesses[random.randrange(N)] = task.random_pose()`. Then `localise(0.10, 15)`.",
  ],
  starter: PARTICLES,
  solution: PARTICLES_FRESH,
};

const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Step 7's thirty tiles: three spreads, ten starts each. */
export const SPREAD_TILES = ["localise(0.01, 0)", "localise(0.10, 0)", "localise(4.0, 0)"].flatMap((call) => TEN.map((seed) => ({ call, seed })));
/** Step 10's twenty: picked up at 30 s, without fresh guesses and with. */
export const PICKUP_TILES = ["localise(0.10, 0)", "localise(0.10, 15)"].flatMap((call) => TEN.map((seed) => ({ call, seed, scene: { pickup: { at: 30 } } })));

/* ---- 7.6 lost-robot ------------------------------------------------------------------------------------------------ */

const pickedUp = { pickup: { at: 30 } };
/** The project's twenty starts: ten left where they are set down, ten picked up at 30 s and set down somewhere else. */
export const TWENTY_STARTS: Variants = [...TEN.map((n) => ({ label: `Lost ${n}`, seed: n })), ...TEN.map((n) => ({ label: `Picked up ${n}`, seed: n + 10, scene: pickedUp }))];

export const lostRobot: LessonLabProps = {
  id: "lost-robot",
  kind: "rover",
  scene: "lost-flat",
  noise: "realistic-1",
  lesson: "7.6",
  maxTime: 60,
  recorder: ["est"],
  toolbox: ["update_pose", "score"],
  variants: [TWENTY_STARTS[0], TWENTY_STARTS[1], TWENTY_STARTS[10]],
  checks: [
    { type: "estimate", at: 60, within: 0.2, heading: 0.35, label: "Found at 60 s, within 20 cm and 20°" },
    { type: "distance", min: 4, label: "Explores: drives at least 4 m" },
  ],
  project: { label: "Run all twenty", noun: "Start", variants: TWENTY_STARTS, require: 16 },
  notes: [
    { when: "passes > 5 and last_left == 0 and last_right == 0", on: "fail", text: "`last_left` and `last_right` never changed, so every update moved the guesses by all the counts since the start. Keep the new counts after each update." },
    { when: "FRESH == 0", on: "fail", text: "`FRESH` is 0. Resampling can only copy guesses that are there: a rover set down somewhere else needs a few new ones." },
  ],
  hints: [
    "Start with the filter alone: fill the first block and put `pass` in the second. The rover stands still, and the cloud should narrow to the few places in the flat that look like where it stands.",
    "In the first block: read the encoders, call `update_filter` with the counts since the last update, keep the new counts, then plot `guesses` and the three `est_` values from `estimate(guesses)`.",
    "Now the wander: 6.3's explore, back up and turn, at the loop's level, so it runs every pass.",
    "Picked-up runs failing? Check `FRESH`. Still short of 20? Try 12 readings (`range(0, 36, 3)`), 500 guesses and the median.",
  ],
  starter: LOST_STARTER,
  solution: LOST,
};

/** Fifteen of the N guesses are 1 m away: an average moves, a middle does not. */
const SOME_FAR = "estimate([(0, 0, 0)] * (N - 15) + [(1, 1, 0)] * 15)";

/** Step 5: the same program and the same twenty starts, with the average swapped for the middle. Goes inside a `<PredictPanel>`. */
export const averageOrMiddle: LessonLabProps = {
  ...lostRobot,
  id: "lost-robot-middle",
  storageKey: "lost-robot",
  checks: [
    ...(lostRobot.checks ?? []),
    { type: "expr", python: `abs(${SOME_FAR}[0]) < 0.001 and abs(${SOME_FAR}[1]) < 0.001`, label: "`estimate` gives the middle x and the middle y", fail: `With 15 of the guesses a metre away, \`estimate\` moved {${SOME_FAR}[0] * 100:.0f} cm. The middle one would not move.` },
  ],
  hints: [
    "4.3 took the middle of five readings: sort them, then pick the one half way along. Here, sort the x of every guess.",
    "Two lists, `xs` and `ys`: append each guess's x and y in the loop. After the loop, `xs = sorted(xs)`, and the middle one is `xs[N // 2]`.",
    "`return (xs[N // 2], ys[N // 2], math.atan2(s, c))`",
  ],
  starter: LOST_PLAIN,
  solution: LOST_MEDIAN,
};

/** Step 6: a pickup it never recovers from. Seed 25 is set down 1.6 m from where it was lifted. */
export const pickupClip: ClipQuizProps = {
  id: "lost-robot-pickup",
  replay: { scene: { base: "lost-flat", pickup: { at: 30 } }, noise: "realistic-1", seed: 25, duration: 60, code: LOST_CLIP },
  lanes: ["est", "range"],
  question: "The rover is picked up at 30 s and set down somewhere else. Why did the estimate stay where it was?",
  options: [
    { label: "There were no guesses near the new place, and resampling can only copy what is there", correct: true, feedback: "`FRESH` is 0 in this program. Every guess was a copy of one near the old place.", lesson: "particles" },
    { label: "The scanner stopped working", feedback: "Its readings changed at once. Look at the scan as the rover is set down.", lesson: "scans" },
    { label: "The rover was not moved far enough", feedback: "It was set down 1.6 m away, far from every guess." },
  ],
  cause: { t: 30.5, label: "Set down 1.6 m away. Every guess is still by the table, and only copies of those can come next." },
};

/** Step 9: it knows where it is, and drives straight at the dock. Goes inside a `<PredictPanel>`. */
export const toTheDock: LessonLabProps = {
  id: "lost-robot-dock",
  kind: "rover",
  scene: "lost-flat",
  noise: "realistic-1",
  lesson: "7.6",
  maxTime: 120,
  recorder: ["est", "bumper"],
  toolbox: ["update_pose", "score"],
  variants: [{ label: "Lost 3", seed: 3 }],
  readOnly: true,
  gate: "ran",
  checks: [
    { type: "estimate", at: 120, within: 0.2, heading: 0.35, label: "Knows where it is at 120 s" },
    { type: "reach", goal: "dock" },
  ],
  starter: LOST_DOCK,
};

/** Every lab, in the chapter's order. */
export const LABS: LessonLabProps[] = [deadReckoning, goHome, realRovers, drift, tenMinutes, toWorld, fromEstimate, faceThePost, belief, particles, particlesFresh, lostRobot, averageOrMiddle, toTheDock];
