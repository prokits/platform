/**
 * Chapter 9's labs, ready to spread into `<CodeLab>`: each as docs/curriculum/chapters/09-arms.md asks for it, with the
 * numbers of this simulator. The development page shows them, scripts/test-arm-lab.mjs runs every one with its solution,
 * and docs/authoring/arm-labs.md writes them out as MDX (the same test holds the two together).
 * The ids are the ones the lessons should use; the page puts "dev-" in front, so that trying a lab there leaves a
 * learner's own program alone.
 */
import type { ClipQuizProps, FlightRecorderProps, LessonLabProps, OrderAndRunProps } from "@/components/codelab";
import {
  CARRY_OUT,
  IK,
  IK_STARTER,
  JOINTS,
  JOINTS_STARTER,
  JOINT_MOVE,
  PICK,
  PICK_BEFORE,
  PICK_LINES,
  PICK_STARTER,
  REACH_OUT,
  SORT,
  SORT_ELBOW_DOWN,
  SORT_SET_JOINTS,
  SORT_STARTER,
  SORT_WITH_BOTTLES,
  SPEEDS,
  SPEEDS_STARTER,
  STRAIGHT,
  STRAIGHT_STARTER,
} from "./programs";

type Checks = NonNullable<LessonLabProps["checks"]>;
type Variants = NonNullable<LessonLabProps["variants"]>;

/* ---- 9.1 two-joints --------------------------------------------------------------------------------------------- */

export const twoJoints: LessonLabProps = {
  id: "two-joints",
  kind: "arm",
  scene: "arm-bench",
  lesson: "9.1",
  maxTime: 5,
  saves: ["hand_at"],
  variants: [
    { label: "60°, −60°", call: "check(60, -60)" },
    { label: "90°, −90°", call: "check(90, -90)" },
  ],
  checks: [
    { type: "expr", python: "math.dist(hand_at(*arm.joints()), arm.tip()) < 0.001", label: "hand_at agrees with where the arm's hand is", fail: "The hand is at ({arm.tip()[0]:.3f}, {arm.tip()[1]:.3f}). `hand_at` says ({hand_at(*arm.joints())[0]:.3f}, {hand_at(*arm.joints())[1]:.3f})." },
    { type: "expr", python: "math.dist(hand_at(math.radians(30), math.radians(60)), (0.130, 0.275)) < 0.002", label: "hand_at(30°, 60°) is (0.130, 0.275)", fail: "Yours gives ({hand_at(math.radians(30), math.radians(60))[0]:.3f}, {hand_at(math.radians(30), math.radians(60))[1]:.3f})." },
  ],
  notes: [
    { when: "math.dist(hand_at(math.radians(90), math.radians(-90)), (0, -0.05)) < 0.001", on: "fail", text: "The elbow angle is measured from the upper arm, so in the room the forearm points at `q1 + q2`." },
    { when: "math.dist(hand_at(0, 0), (0.15, 0.20)) < 0.001", on: "fail", text: "Across is cos, up is sin." },
    { when: "math.dist(hand_at(0, 0), (0.30, 0)) < 0.001", on: "fail", text: "The forearm is the second link, `L2`: 0.20 m." },
  ],
  hints: [
    "The forearm points at the shoulder angle plus the elbow angle: `q1 + q2`.",
    "Across uses cos and up uses sin, as in 3.3.",
    "`x = elbow_x + L2 * math.cos(q1 + q2)` and `y = elbow_y + L2 * math.sin(q1 + q2)`",
  ],
  blankChoices: [
    ["L2 * math.cos(q2)", "L2 * math.cos(q1 + q2)", "L2 * math.sin(q1 + q2)"],
    ["L2 * math.sin(q1 + q2)", "L2 * math.cos(q1 + q2)", "L2 * math.sin(q2)"],
  ],
  starter: JOINTS_STARTER,
  solution: JOINTS,
};

/** Step 7: the learner's own program on a pose that puts the hand where (90°, −90°) did. Goes inside a `<PredictPanel>`. */
export const otherArm: LessonLabProps = {
  id: "two-joints-other-arm",
  kind: "arm",
  program: { lab: "two-joints" },
  scene: "arm-bench",
  lesson: "9.1",
  maxTime: 5,
  readOnly: true,
  gate: "ran",
  variants: [{ label: "−16.3°, 90°", call: "check(-16.3, 90)" }],
  starter: JOINTS,
};

/* ---- 9.2 working-backwards -------------------------------------------------------------------------------------- */

const IK_30 = "[round(math.degrees(a), 1) for a in (ik(0.30, 0.0, -1) or [])]";
const NUMBERS: Checks[number] = { type: "expr", python: `${IK_30} == [36.3, -62.7]`, label: "ik(0.30, 0, -1) is (36.3°, −62.7°)", fail: `Yours gives {${IK_30} or None}.` };
const ON_THE_PAD: Checks = [{ type: "tip-at", target: "pad", tolerance: 0.002 }, { type: "no-collisions" }];
const ELBOW_UP: Checks[number] = { type: "expr", python: "arm.joints()[1] < 0", label: "Elbow up", fail: "The elbow is at {math.degrees(arm.joints()[1]):.0f}°. On the right, elbow up is a negative angle." };

export const workingBackwards: LessonLabProps = {
  id: "working-backwards",
  kind: "arm",
  scene: "arm-bench",
  lesson: "9.2",
  maxTime: 5,
  toolbox: ["hand_at"],
  saves: ["ik"],
  variants: [
    { label: "Pad 1", scene: { pad: [0.2, 0.15] }, call: "reach(0.20, 0.15, -1)", checks: [...ON_THE_PAD, ELBOW_UP, NUMBERS] },
    { label: "Pad 2", scene: { pad: [0.3, 0] }, call: "reach(0.30, 0.00, -1)", checks: [...ON_THE_PAD, ELBOW_UP, NUMBERS] },
    { label: "Pad 3, left", scene: { pad: [-0.25, 0] }, call: "reach(-0.25, 0.00, 1)", checks: [...ON_THE_PAD, NUMBERS] },
    { label: "Too far", scene: { pad: [0.4, 0] }, call: "reach(0.40, 0.00, -1)", checks: [{ type: "console", contains: "(0.4, 0.0) is out of reach" }, NUMBERS] },
  ],
  notes: [
    { when: "ik(0.20, 0.15, -1) is None", on: "fail", text: "Every point came out of reach. The law of cosines uses the squares of the lengths: `L1 * L1`." },
    { when: "'atan2(x, y)' in sim.source", on: "fail", text: "`math.atan2` takes up first, then across: `atan2(y, x)`." },
    { when: "abs(math.degrees(ik(0.20, 0.15, -1)[0]) + 16.3) < 1 and ik(0.20, 0.15, -1)[1] < 0", on: "fail", text: "The arm headed under the table. The shoulder's angle is the direction to the point minus the opening." },
    { when: "ik(0.20, 0.15, -1)[1] > 0", on: "fail", text: "Multiply by `elbow`: the program that calls `ik` chooses which way the elbow turns." },
    { when: "abs(math.degrees(ik(0.20, 0.15, -1)[0]) + 106.3) < 1", on: "fail", text: "The opening's two parts are the wrong way round. Up is the forearm's sine part, across is the upper arm and the forearm's cosine part." },
  ],
  hints: [
    "`d2` is already d². The law of cosines needs L1² and L2² as well: `L1 * L1`.",
    "The opening between the upper arm and the direction to the point is atan2(L2 × sin q2, L1 + L2 × cos q2).",
    "`c = ((d2 - L1 * L1 - L2 * L2) / (2 * L1 * L2))` and `opening = math.atan2(L2 * math.sin(q2), L1 + L2 * math.cos(q2))`",
  ],
  blankChoices: [
    ["d2 - L1 - L2", "L1 * L1 + L2 * L2 - d2", "d2 - L1 * L1 - L2 * L2"],
    ["L1 * L2", "2 * L1 * L2", "2 * (L1 + L2)"],
    ["L2 * math.cos(q2)", "L2 * math.sin(q2)", "L1 + L2 * math.cos(q2)"],
    ["L1 + L2 * math.cos(q2)", "L2 * math.cos(q2)", "L2 * math.sin(q2)"],
  ],
  starter: IK_STARTER,
  solution: IK,
};

/* ---- 9.3 two-views ---------------------------------------------------------------------------------------------- */

/** The tall-box bench: the small box at 0.20 m and the tall one 3 cm to its right. */
const TALL_BOX = { base: "arm-bench", items: [{ kind: "box", x: 0.2 }, { kind: "tall box", x: 0.265 }] } satisfies LessonLabProps["scene"];
/** Hand at (0.20, 0.15), elbow up. */
const LOW_START: [number, number] = [1.571, -1.571];
/** Hand at (0.20, 0.20), elbow up. */
const HIGH_START: [number, number] = [1.529, -1.274];

/** Step 1: a joint move down beside the tall box. Goes inside a `<PredictPanel>`. */
export const straightDown: LessonLabProps = {
  id: "two-views-joint-move",
  kind: "arm",
  scene: { ...TALL_BOX, start: LOW_START },
  lesson: "9.3",
  maxTime: 5,
  toolbox: ["ik"],
  readOnly: true,
  gate: "ran",
  starter: JOINT_MOVE,
};

export const twoViews: LessonLabProps = {
  id: "two-views",
  kind: "arm",
  scene: TALL_BOX,
  lesson: "9.3",
  maxTime: 5,
  beside: "joint-space",
  toolbox: ["ik"],
  saves: ["move_straight"],
  variants: [
    { label: "From (0.20, 0.15)", scene: { start: LOW_START } },
    { label: "From (0.20, 0.20)", scene: { start: HIGH_START } },
  ],
  checks: [
    { type: "tip-at", x: 0.2, y: -0.04, tolerance: 0.003 },
    { type: "no-collisions" },
    { type: "finish-within", seconds: 3 },
  ],
  notes: [
    { when: "sim.time == 0", on: "fail", text: "The loop ran without `sleep()`, so no time passed and the arm didn't move. Each step needs its 0.02 s." },
    { when: "sim.time > 0 and '(x0-x)*t' in sim.source.replace(' ', '')", on: "fail", text: "Your line runs from the end back to the start. At `t` = 0 you want (x0, y0)." },
    { when: "'ik(x,y,elbow)' in ''.join(sim.source.split())", on: "fail", text: "Every step asked for the end, so the arm took the joint path. Step from (x0, y0) toward (x, y): `x0 + (x - x0) * t`." },
  ],
  hints: [
    "At step `i` the hand should be a fraction `t` of the way from (x0, y0) to (x, y).",
    "`x0 + (x - x0) * t` is `x0` when `t` is 0 and `x` when `t` is 1.",
    "`q = ik(x0 + (x - x0) * t, y0 + (y - y0) * t, elbow)`",
  ],
  blankChoices: [
    ["x", "x0 + (x - x0) * t", "x + (x0 - x) * t"],
    ["y + (y0 - y) * t", "y", "y0 + (y - y0) * t"],
  ],
  starter: STRAIGHT_STARTER,
  solution: STRAIGHT,
};

/** Step 5: the lab's last run in both views. */
export const bothViews: FlightRecorderProps = { source: { lab: "two-views" }, beside: "joint-space", lanes: ["joints"] };

/* ---- 9.4 awkward-poses ------------------------------------------------------------------------------------------ */

/** Hand at (0.20, 0), elbow up. */
const SHOULDER_HEIGHT: [number, number] = [1.186, -1.955];
/** Hand at (0.20, 0.05), elbow up. */
const CARRY_START: [number, number] = [1.4, -1.911];

/** Step 3: out to 2 mm short of full stretch. Goes inside a `<PredictPanel>`. */
export const reachOut: LessonLabProps = {
  id: "awkward-poses-stretch",
  kind: "arm",
  scene: { base: "arm-bench", start: SHOULDER_HEIGHT },
  lesson: "9.4",
  maxTime: 5,
  beside: "speed",
  recorder: ["speed"],
  toolbox: ["move_straight"],
  readOnly: true,
  gate: "ran",
  starter: REACH_OUT,
};

/** Step 5: 2 N carried out to where the shoulder cannot hold it. Goes inside a `<PredictPanel>`. */
export const carryOut: LessonLabProps = {
  id: "awkward-poses-carry",
  kind: "arm",
  scene: { base: "arm-bench", start: CARRY_START, holding: "package" },
  lesson: "9.4",
  maxTime: 5,
  beside: "effort",
  recorder: ["effort"],
  toolbox: ["move_straight"],
  readOnly: true,
  gate: "ran",
  starter: CARRY_OUT,
};

export const awkwardPoses: LessonLabProps = {
  id: "awkward-poses",
  kind: "arm",
  scene: "arm-bench",
  lesson: "9.4",
  maxTime: 5,
  consoleLines: 8,
  toolbox: ["ik"],
  checks: [
    { type: "console", contains: "x 0.2 shoulder 0.52 elbow 0.72 rad/s", label: "At 0.20 m: shoulder 0.52, elbow 0.72 rad/s" },
    { type: "console", contains: "x 0.3 shoulder 0.67 elbow 1.13 rad/s", label: "At 0.30 m: shoulder 0.67, elbow 1.13 rad/s" },
    { type: "console", contains: "x 0.34 shoulder 1.4 elbow 2.44 rad/s", label: "At 0.34 m: shoulder 1.4, elbow 2.44 rad/s" },
  ],
  notes: [
    { when: "abs(elbow) < 0.01", on: "fail", text: "Those are the turns in 0.001 s. Divide by `DT` for radians per second." },
    { when: "shoulder == elbow", on: "fail", text: "Both columns are the same. The elbow is `[1]`." },
    { when: "shoulder < 0 and abs(elbow) > 0.01", on: "fail", text: "The shoulder turns clockwise as the hand goes out, so its change is negative. A speed is its size: `abs()`." },
  ],
  hints: [
    "A speed is how far something turned divided by how long it took: (after − before) ÷ DT.",
    "`before[1]` is the elbow's angle; `abs` keeps the speed positive.",
    "`shoulder = abs(after[0] - before[0]) / DT` and `elbow = abs(after[1] - before[1]) / DT`",
  ],
  blankChoices: [
    ["abs(after[0] - before[0])", "abs(after[0] - before[0]) / DT", "(after[0] - before[0]) / DT"],
    ["abs(after[1] - before[1]) / DT", "abs(after[0] - before[0]) / DT", "abs(after[1] - before[1])"],
  ],
  starter: SPEEDS_STARTER,
  solution: SPEEDS,
};

/* ---- 9.5 holding-on --------------------------------------------------------------------------------------------- */

/** Step 5: the pick, in order. */
export const pickOrder: Omit<OrderAndRunProps, "children"> = {
  id: "pick-order",
  kind: "arm",
  scene: { base: "arm-bench", items: [{ kind: "box", colour: "red", x: 0.23 }] },
  maxTime: 10,
  recorder: ["grip"],
  before: PICK_BEFORE,
  lines: PICK_LINES,
  checks: [
    { type: "console", contains: "red box", label: "The fingers hold the red box at the end" },
    { type: "no-collisions" },
  ],
};

const held = (name: string): Checks => [{ type: "console", contains: `Holding: ${name}` }, { type: "console", contains: `Still holding: ${name}` }, { type: "no-collisions" }];

export const holdingOn: LessonLabProps = {
  id: "holding-on",
  kind: "arm",
  scene: "arm-bench",
  lesson: "9.5",
  maxTime: 10,
  recorder: ["grip"],
  toolbox: ["ik", "move_straight"],
  saves: ["pick"],
  variants: [
    { label: "Box", scene: { items: [{ kind: "box", colour: "red", x: 0.23 }] }, call: "test(0.23)", checks: held("red box") },
    { label: "Can", scene: { items: [{ kind: "can", colour: "blue", x: 0.21 }] }, call: "test(0.21)", checks: held("blue can") },
    { label: "Box further out", scene: { items: [{ kind: "box", colour: "yellow", x: 0.26 }] }, call: "test(0.26)", checks: held("yellow box") },
  ],
  notes: [
    { when: "sim.collisions > 0", on: "fail", text: "The fingertips touched the table. They meet 5 cm below the wrist, so for a grip 1 cm up the wrist goes to `y + 0.06`." },
    { when: "'return arm.holding' in sim.source and 'return arm.holding(' not in sim.source", on: "fail", text: "`arm.holding` without brackets is the function itself. Call it: `arm.holding()`." },
    { when: "arm.holding() is None and 'sleep(0.2)' not in sim.source", on: "fail", text: "The fingers take 0.2 s to close. Wait for them before you lift." },
    { when: "arm.holding() is None and 'sleep(0.2)' in sim.source and sim.collisions == 0", on: "fail", text: "The fingers closed above the item. A box is 3 cm tall and a can 4 cm: grip 1 cm above the table." },
  ],
  hints: [
    "The fingertips meet 5 cm below the wrist. For them to be 1 cm above the surface at height `y`, where must the wrist be?",
    "`pick` should hand back what the fingers hold: `arm.holding()`.",
    "`move_straight(x, y + 0.06, elbow, 0.10)` and `return arm.holding()`",
  ],
  blankChoices: [
    ["y + 0.05", "y + 0.06", "y + 0.10"],
    ["arm.holding", "True", "arm.holding()"],
  ],
  starter: PICK_STARTER,
  solution: PICK,
};

/* ---- 9.6 sorting-arm -------------------------------------------------------------------------------------------- */

const FEEDS: Variants = [1, 2, 3].map((seed) => ({ label: `Feed ${seed}`, scene: { feed: { seed } } }));
/** The fourth item of Feed 1 is a blue bottle lying on its side, at 0.24 m. */
const BOTTLE: Variants[number] = { label: "Bottle", scene: { feed: { seed: 1, bottle: 4 } }, checks: [] };

const SORTING = {
  kind: "arm",
  scene: "sorting-bench",
  lesson: "9.6",
  maxTime: 180,
  recorder: ["state", "grip"],
  toolbox: ["ik", "move_straight", "pick"],
} as const satisfies Partial<LessonLabProps>;

export const sortingArm: LessonLabProps = {
  ...SORTING,
  id: "sorting-arm",
  saves: ["place"],
  variants: [FEEDS[0]],
  checks: [
    { type: "expr", python: "sim.sorted == 10", label: "All ten items in the right bins", fail: "{sim.sorted} of 10 went into the right bin." },
    { type: "expr", python: "sim.dropped == 0", label: "Nothing dropped", fail: "{sim.dropped} landed somewhere else than in a bin." },
    { type: "no-collisions" },
    { type: "finish-within", seconds: 180 },
  ],
  project: { label: "Run all three", noun: "Feed", variants: FEEDS },
  notes: [
    { when: "sim.sorted == 0 and 'arm.set_joints(' in sim.source", on: "fail", text: "Your items fell back onto the pad. `set_joints` starts a move and returns at once; `move_joints` waits until the arm arrives." },
    { when: "sim.collisions > 0 and 'elbow = 1' not in sim.source", on: "fail", text: "On the left, elbow up is 1." },
    { when: "sim.error == 'TypeError' and 'while seen' not in sim.source", on: "error", text: "`arm.look()` returned `None` because the pad was empty. Wait for the next item: keep looking, with `sleep(0.05)` between." },
    { when: "'while seen' in sim.source and sim.source.count('seen = arm.look()') < 2", on: "fail", text: "The loop never gets a new answer. Look again inside it and keep what you get: `seen = arm.look()`." },
    { when: "sim.error == 'KeyError'", on: "error", text: "`task.bins` has one bin per colour. Use `colour`, not the item's full name." },
  ],
  hints: [
    "Press Run and watch the first item: down on a line, up on a line, a swing, and the fingers open over the bin of its colour?",
    "`arm.look()` returns `None` until an item is on the pad. Keep asking, with `sleep(0.05)` between, until it doesn't.",
    "`task.bins[colour]` is that bin's (x, lip height): pass both to `place`.",
    "`place` must let the swing finish before the fingers open: `arm.move_joints` waits, `arm.set_joints` doesn't.",
  ],
  blankChoices: [
    ["arm.set_joints([q[0], q[1]])", "arm.move_joints([q[0], q[1]])", "arm.move_joints([x, y])"],
    ["seen is not None", "arm.holding() is None", "seen is None"],
    ["arm.look()", "seen = arm.look()", "seen = None"],
    ["task.bins[name]", "task.bins[kind]", "task.bins[colour]"],
    ["place(x, TABLE)", "place(bin_x, lip_y)", "pick(bin_x, lip_y)"],
  ],
  starter: SORT_STARTER,
  solution: SORT,
};

/** Step 5: the same sort with the elbow that is up on the right used on the left too. Goes inside a `<PredictPanel>`. */
export const elbowDown: LessonLabProps = {
  ...SORTING,
  id: "sorting-arm-elbow",
  variants: [FEEDS[0]],
  readOnly: true,
  gate: "ran",
  starter: SORT_ELBOW_DOWN,
};

/** Step 9: the learner's own program on a feed with a bottle in it. Goes inside a `<PredictPanel>`. */
export const newObject: LessonLabProps = {
  ...SORTING,
  id: "sorting-arm-bottle",
  program: { lab: "sorting-arm" },
  variants: [BOTTLE],
  gate: "ran",
  starter: SORT,
  solution: SORT_WITH_BOTTLES,
};

/** Every lab, in the chapter's order. */
export const LABS: LessonLabProps[] = [twoJoints, otherArm, workingBackwards, straightDown, twoViews, reachOut, carryOut, awkwardPoses, holdingOn, sortingArm, elbowDown, newObject];

/** Step 6: the fingers open while the swing has only begun. */
export const dropClip: ClipQuizProps = {
  id: "sorting-arm-drop",
  replay: { scene: "sorting-bench", duration: 6, code: SORT_SET_JOINTS },
  lanes: ["state", "joints", "grip"],
  question: "Why did the can land back on the pad?",
  options: [
    { label: "The grip was too weak", feedback: "It held the can all the way up. Look at when the fingers opened.", lesson: "holding-on" },
    { label: "`set_joints` starts the swing and returns at once, so the fingers opened before the arm had gone anywhere", correct: true, feedback: "`arm.move_joints` waits until the arm arrives, so the fingers open over the bin.", lesson: "two-views" },
    { label: "The bin was in the wrong place", feedback: "The arm never got there.", lesson: "working-backwards" },
  ],
  cause: { t: 2.76, label: "Fingers open: the swing has only begun" },
};

export const CLIPS: ClipQuizProps[] = [dropClip];
