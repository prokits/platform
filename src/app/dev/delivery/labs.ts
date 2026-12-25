/**
 * Chapter 11's labs, ready to spread into the widgets: each as the lessons use it, with the numbers of this simulator.
 * The page /dev/delivery shows them, scripts/test-delivery.mjs runs them, and docs/authoring/delivery-labs.md writes
 * them out as MDX.
 */
import type { BatchRunnerProps, ClipQuizProps, ExplainMomentProps, FlightRecorderProps, LessonLabProps } from "@/components/codelab";
import { LESSON_TWENTY } from "@/lib/python/building-pool";
import { DELIVER_REFERENCE, DELIVER_STARTER, FIRST_DELIVERY, FIRST_DELIVERY_FACE } from "./programs";

type Checks = NonNullable<LessonLabProps["checks"]>;

/** What every delivery has to do. */
export const DELIVERY_CHECKS: Checks = [{ type: "expr", python: "sim.delivered", label: "The package is on the table", pass: "Delivered at {sim.delivered_at:.1f} s.", fail: "The package isn't on the table." }, { type: "no-collisions" }];

/** Simulated seconds a delivery may take: over twice what the slowest building needs. */
export const DELIVERY_TIME = 120;

const errand = {
  kind: "rover",
  scene: "delivery-practice",
  rover: "arm",
  toolbox: ["go_to", "pick", "place"],
  maxTime: DELIVERY_TIME,
  recorder: ["state", "wheels", "bumper", "est"],
  checks: DELIVERY_CHECKS,
} satisfies Partial<LessonLabProps>;

/* ---- 11.1 many-rooms -------------------------------------------------------------------------------------------- */

/**
 * Read and lent to the batches, not written: they run with the course's own functions, so that the lesson's counts hold
 * for every learner.
 */
const shown = { ...errand, lesson: "11.1", readOnly: true, courseToolbox: true, gate: false } satisfies Partial<LessonLabProps>;
export const firstDelivery: LessonLabProps = { ...shown, id: "first-delivery", starter: FIRST_DELIVERY };
export const firstDeliveryFace: LessonLabProps = { ...shown, id: "first-delivery-face", starter: FIRST_DELIVERY_FACE };

/** The lesson's twenty buildings, the same for both programs. */
export const twenty: NonNullable<BatchRunnerProps["variants"]> = LESSON_TWENTY.map((seed) => ({ label: `Building ${seed}`, scene: `building-${seed}`, seed }));

/** The first run of the commonest cause, for 6.4's five steps: it stops at the table, on the dock spot and a quarter turn off. */
const turned = { scene: `building-${LESSON_TWENTY[0]}`, code: FIRST_DELIVERY, seed: LESSON_TWENTY[0], duration: DELIVERY_TIME };
export const theTurn: { record: FlightRecorderProps; quiz: ClipQuizProps } = {
  record: {
    source: { clip: turned },
    lanes: ["state", "wheels", "est"],
    marks: [
      { t: 14.4, label: "It leaves the shelf with the package: `to table`." },
      { t: 20.65, label: "The last change of state, to `place`. The arm refuses, and the program stops." },
    ],
  },
  quiz: {
    id: "many-rooms-refused",
    replay: turned,
    lanes: ["state", "wheels", "est"],
    speed: 4,
    question: "Why did the arm refuse?",
    options: [
      { label: "The rover stopped on the dock spot facing the wrong way, and nothing turned it to the dock's heading", correct: true, feedback: "`go_to` stops as soon as the spot is near enough, whichever way it came in. The dock asks for a heading too, and no line of the program does.", lesson: "follow-the-plan" },
      { label: "The table was out of reach", feedback: "The rover stood 3 cm from the dock spot, and the arm needs 5 cm or less. It never got as far as trying.", lesson: "awkward-poses" },
      { label: "The estimate was wrong", feedback: "The estimate was never more than about 1 cm from the truth. Look at which way the rover points.", lesson: "drift-and-landmarks" },
    ],
    cause: { t: 20.65, label: "Stopped on the dock spot, 88° from the dock's heading." },
  },
};

/* ---- 11.2 deliver ------------------------------------------------------------------------------------------------ */

/** Buildings in a draw, and how many of them a delivery has to be made in. */
export const DRAW = 20;
export const PASS_LINE = 16;

export const deliverLab: LessonLabProps = {
  ...errand,
  id: "deliver",
  lesson: "11.2",
  starter: DELIVER_STARTER,
  solution: DELIVER_REFERENCE,
  project: { label: "Run all", noun: "Building", buildings: DRAW, require: PASS_LINE },
  blankChoices: [
    ["pick(0.21, SURFACE)", "pick(arm.look()[2], SURFACE)", "pick(arm.tip()[0], SURFACE)"],
    ["0.15", "0.25", "0.35"],
  ],
  hints: [
    "The first gap: `arm.look()` hands back a colour, a kind and an x. Pick at that x, as in the sorting arm.",
    "The second gap: the table begins 0.175 m across when the rover is docked exactly, and up to 5 cm further when it isn't. Past 0.30 m the shoulder gives way.",
    "After Run all, start with the cause that has the most tiles. Press it and watch the last few seconds: what was the program doing, and what did the rover do?",
    "Touching the bookshelf on the way out: `go_to` drives while it turns, so it swings wide as it leaves. Turn away from the shelf with `face` first, or lower `SPEED` in the Toolbox tab.",
  ],
  notes: [
    { when: "'the package' in sim.arm_touched", on: "fail", text: "The rover never parks exactly on its dock, so the package was {sim.parked['shelf']['x']:.3f} m across this time. `arm.look()` says where it is: pick at that x." },
    { when: "sim.package == 'shelf' and not sim.arm_touched and 'table' in sim.parked", on: "fail", text: "The rover left without the package. `arm.look()` says how far across it is: pick at that x." },
    { when: "sim.package == 'floor' and 'table' in sim.parked", on: "fail", text: "The package fell beside the table. The table began {sim.parked['table']['edge']:.3f} m across this time: let go further in, and no further than 0.30 m." },
    { when: "sim.error == 'TypeError' and sim.package == 'shelf'", on: "error", text: "If it was `pick` that stopped: it was sent somewhere the arm cannot reach. `arm.look()` says where the package is." },
    { when: "sim.error == 'TypeError' and sim.holding", on: "error", text: "`place` was sent further than the arm can reach. Let go within 0.30 m." },
    { when: "sim.wheels_locked", on: "fail", text: "The wheels stay locked while the arm is out. Bring it up before you drive: `arm.move_joints(UP)`." },
    { when: "sim.error == 'NotDocked' and any(p['off'] > 0.3 for p in sim.parked.values())", on: "error", text: "Drive first: `dock(\"shelf\", pose)` comes before anything the arm does there." },
    {
      when: "sim.error == 'NotDocked' and any(0.05 < p['off'] <= 0.3 for p in sim.parked.values())",
      on: "error",
      text: "Your `go_to` stopped {max(p['off'] for p in sim.parked.values()) * 100:.0f} cm from the dock spot, and the arm needs 5 cm or less. Open the Toolbox tab and make it stop later: `to_go < 0.03`.",
    },
  ],
};

/** What the project ends with. The example is one of the failures the program with the two gaps filled still has. */
export const explainFailure: ExplainMomentProps = {
  lab: "deliver",
  minWords: 25,
  gate: "written",
  prompt: "Press a cause in the report, scrub to the moment it went wrong, and explain what happened and why. If every building delivered, choose the moment a rover came nearest to touching something.",
  example:
    "At 11.8 s in Building 93, in 'to table', the rover touched the bookshelf. It had just picked up the package and was setting off. `go_to` drives while it turns, and its first waypoint was behind it, so it swung wide and its side brushed the shelf. I made it turn away from the shelf with `face` before it drives, and in the same 20 buildings it no longer touches.",
};
