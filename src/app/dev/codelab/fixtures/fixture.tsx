"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CodeLab, type CodeLabProps, type LabResult, type LabVariant, createMockRobot } from "@/components/codelab";
import { EXAMPLES } from "@/components/codelab/examples";
import { PredictPanel, type PredictPanelProps } from "@/components/robot";
import { type CheckSpec, runtime } from "@/lib/python";
import { readSpec } from "../spec";

type Fixture = Omit<CodeLabProps, "id" | "children"> & {
  text?: string;
  /** Put the lab inside a <PredictPanel> with these props. */
  predict?: Omit<PredictPanelProps, "children">;
};

/** Lesson 1.5's three corridors: the same program has to stop short of the wall in each. */
const WALLS: LabVariant[] = [
  { label: "Wall at 1.0 m", scene: "wall-corridor-near" },
  { label: "Wall at 1.4 m", scene: "wall-corridor" },
  { label: "Wall at 1.8 m", scene: "wall-corridor-far" },
];
const WALL_CHECKS: CheckSpec[] = [
  { type: "trace", signal: "range", stat: "final", min: 0.25, max: 0.35, label: "Stop 25 to 35 cm from the wall" },
  { type: "no-collisions" },
];
const WALL_HINTS = [
  "Which reading tells you how far the wall is? Should the rover keep driving while that number is big, or while it is small?",
  "A `while` line repeats its indented lines as long as its condition is true. Compare `robot.range()` with a number.",
  "To stop 0.5 m from a wall at quarter speed: `while robot.range() > 0.5:` then, indented, `robot.wheels(0.25, 0.25)` and `sleep(0.05)`; then, not indented, `robot.stop()`.",
];

const FAILING_STARTER = `
  # Not far enough: this stops well short of the circle.
  robot.wheels(0.5, 0.5)
  sleep(1)
  robot.stop()
`;

const FIXTURES: Record<string, Fixture> = {
  // Every example, under its own id, with its checks.
  ...Object.fromEntries(EXAMPLES.map((e) => [e.id, { kind: e.kind, scene: e.scene, starter: e.code, checks: e.checks, text: e.summary } satisfies Fixture])),
  "arm-place": {
    kind: "arm",
    scene: "pick-and-place",
    text: "Pick the block up and put it down in the tray.",
    checks: [{ type: "placed", object: "block", zone: "tray" }, { type: "expr", python: "arm.holding() is None", label: "The gripper ends up empty" }],
    starter: `
      import math
      L1, L2 = arm.LINKS

      def joints_for(x, y):
          c2 = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2)
          q2 = math.acos(max(-1.0, min(1.0, c2)))
          if x >= 0:
              q2 = -q2
          q1 = math.atan2(y, x) - math.atan2(L2 * math.sin(q2), L1 + L2 * math.cos(q2))
          return [q1, q2]

      arm.move_joints(joints_for(0.30, 0.30))
      arm.grip(True)
      arm.move_joints(joints_for(-0.32, 0.28))
      arm.grip(False)
      print("holding:", arm.holding())
    `,
  },
  "motor-step": {
    kind: "motor",
    scene: "position-step",
    text: "Turn the shaft to 2 rad and hold it there.",
    checks: [
      { type: "settles", signal: "angle", target: 2, tolerance: 0.05, by: 1.5 },
      { type: "overshoot", signal: "angle", target: 2, maxPercent: 10 },
    ],
    starter: `
      TARGET = 2.0
      KP, KD = 6.0, 0.8

      while clock() < 3:
          error = TARGET - motor.angle()
          motor.set(KP * error - KD * motor.speed())
          plot("error", error)
          sleep(0.01)
    `,
  },
  // One program, several worlds. The first reads the sensor and passes everywhere; the second drives for a time
  // that only suits the middle wall.
  walls: {
    kind: "rover",
    scene: "wall-corridor",
    variants: WALLS,
    checks: WALL_CHECKS,
    maxTime: 15,
    hints: WALL_HINTS,
    text: "Stop with the front of the rover 0.25 to 0.35 m from the wall, wherever the wall is.",
    starter: `
      while robot.range() > 0.3:
          robot.wheels(0.5, 0.5)
          sleep(0.05)
      robot.stop()
    `,
  },
  "walls-timed": {
    kind: "rover",
    scene: "wall-corridor",
    variants: WALLS,
    checks: WALL_CHECKS,
    maxTime: 15,
    starter: `
      robot.wheels(0.5, 0.5)
      sleep(4.4)
      robot.stop()
    `,
    solution: `
      while robot.range() > 0.3:
          robot.wheels(0.5, 0.5)
          sleep(0.05)
      robot.stop()
    `,
  },
  // Lesson 1.4, program B: one number to fill in.
  blank: {
    kind: "rover",
    scene: "pad-strip",
    checks: [{ type: "stopped-in", goal: "B" }],
    maxTime: 10,
    text: "Pad B is 0.75 m from the start. How long must the rover drive at half speed?",
    starter: `
      speed = 0.5        # fraction of full speed
      seconds = ___      # how long to drive
      robot.wheels(speed, speed)
      sleep(seconds)
      robot.stop()
    `,
  },
  // Lesson 1.5, task 2: back away from a box that slides closer, at three speeds.
  box: {
    kind: "rover",
    scene: "sliding-box",
    variants: [
      { label: "Slow box", scene: "sliding-box-slow" },
      { label: "Box", scene: "sliding-box" },
      { label: "Fast box", scene: "sliding-box-fast" },
    ],
    checks: [{ type: "no-collisions" }, { type: "trace", signal: "range", stat: "min", min: 0.2, label: "Never closer than 20 cm" }],
    maxTime: 8,
    blankChoices: [["0.1", "0.3", "1.0"], ["-0.5", "0", "0.5"], ["-0.5", "0", "0.5"]],
    starter: `
      while True:
          if robot.range() < ___:
              robot.wheels(___, ___)
          else:
              robot.stop()
          sleep(0.05)
    `,
  },
  // Inside a <PredictPanel>: Run waits for the prediction.
  predict: {
    kind: "rover",
    scene: "pad-strip",
    maxTime: 10,
    predict: {
      question: "What happens with the sleep(1) line deleted?",
      options: [{ label: "It drives forever" }, { label: "It does not move at all", correct: true }, { label: "Python shows an error" }],
      explain: "The wheels were told to go, then at once told to stop, with no time in between.",
    },
    starter: `
      robot.wheels(0.5, 0.5)
      robot.stop()
    `,
  },
  "predict-guess": {
    kind: "rover",
    scene: "pad-strip",
    maxTime: 10,
    measure: "distance",
    predict: {
      question: "How far does it drive?",
      guess: { label: "Distance", unit: "m", min: 0, max: 1, step: 0.05, answer: "measured", tolerance: 0.05 },
    },
    starter: `
      robot.wheels(0.5, 0.5)
      sleep(2)
      robot.stop()
    `,
  },
  "syntax-error": { kind: "rover", scene: "open-floor", starter: `robot.wheels(0.5, 0.5)\nprint("hello"\nsleep(1)\n` },
  "runtime-error": {
    kind: "rover",
    scene: "open-floor",
    starter: `
      def report():
          print("distance", distnce)

      distance = 0.5
      robot.wheels(0.4, 0.4)
      sleep(1)
      report()
    `,
  },
  "infinite-loop": { kind: "rover", scene: "open-floor", starter: `robot.wheels(0.3, 0.3)\nsleep(0.5)\nwhile True:\n    pass\n` },
  "busy-loop": { kind: "rover", scene: "open-floor", starter: `robot.wheels(0.3, 0.3)\nwhile robot.range() > 0.2:\n    robot.led(1, 0, 0)\n` },
  "time-cap": { kind: "rover", scene: "open-floor", maxTime: 3, starter: `robot.wheels(0.3, -0.3)\nwhile True:\n    sleep(0.1)\n` },
  "long-run": {
    kind: "rover",
    scene: "open-floor",
    checks: [{ type: "finish-within", seconds: 40 }],
    starter: `
      robot.drive(0.2, 0.6)
      for second in range(30):
          print("second", second)
          sleep(1)
      robot.stop()
    `,
  },
  failing: { kind: "rover", scene: "wall-stop", starter: FAILING_STARTER, solution: EXAMPLES[1].code, checks: EXAMPLES[1].checks, text: "Stop inside the circle, 30 cm short of the wall." },
  collide: {
    kind: "rover",
    scene: "wall-stop",
    checks: [{ type: "stopped-in", goal: "stop" }, { type: "no-collisions" }],
    starter: `robot.wheels(1, 1)\nsleep(6)\nrobot.stop()\n`,
  },
  hardware: {
    kind: "rover",
    scene: "wall-stop",
    starter: `
      robot.led(0, 1, 0)
      robot.wheels(0.5, 0.5)
      sleep(1)
      robot.stop()
      print("encoders", robot.encoders())
      try:
          robot.pose()
      except Exception as error:
          print("pose:", error)
    `,
  },
  "hardware-spin": { kind: "rover", scene: "wall-stop", starter: `robot.wheels(0.5, 0.5)\nwhile True:\n    pass\n` },
  custom: {
    kind: "rover",
    scene: {
      title: "Two posts",
      bounds: { minX: -1, maxX: 1, minY: -0.6, maxY: 0.6 },
      obstacles: [
        { kind: "circle", x: 0, y: 0.25, r: 0.08 },
        { kind: "circle", x: 0, y: -0.25, r: 0.08 },
      ],
      goals: [{ id: "gap", x: 0.6, y: 0, r: 0.15, label: "Through" }],
      start: { x: -0.7, y: 0, theta: 0 },
    },
    checks: [{ type: "reach", goal: "gap" }, { type: "no-collisions" }],
    starter: `robot.wheels(1, 1)\nsleep(2.6)\nrobot.stop()\n`,
  },
  edit: { kind: "rover", scene: "open-floor", starter: `print("starter")\n` },
  readonly: { kind: "rover", scene: "square-course", readOnly: true, starter: EXAMPLES[0].code },
  "bad-scene": { kind: "rover", scene: "position-step", starter: `sleep(1)\n` },
  // Earlier runs stay in the picture, faint: change one number and compare.
  "ghosts-motor": {
    kind: "motor",
    scene: "position-step",
    ghosts: 3,
    maxTime: 4,
    text: "Try a few values of KP and compare the runs.",
    starter: `
      TARGET = 2.0
      KP = 2
      KD = 0.2

      while clock() < 3:
          error = TARGET - motor.angle()
          motor.set(KP * error - KD * motor.speed())
          plot("error", error)
          sleep(0.01)
    `,
  },
  "ghosts-rover": {
    kind: "rover",
    scene: "open-floor",
    ghosts: 2,
    maxTime: 10,
    starter: `
      robot.wheels(0.5, 0.3)
      sleep(2)
      robot.stop()
    `,
  },
  speed: {
    kind: "motor",
    scene: "speed-step",
    checks: [{ type: "settles", signal: "speed", target: 12, tolerance: 0.5, by: 1.5 }],
    starter: `
      TARGET = 12.0
      KP, KI = 0.5, 4.0
      integral = 0.0
      while clock() < 3:
          error = TARGET - motor.speed()
          integral += error * 0.01
          motor.set(KP * error + KI * integral)
          sleep(0.01)
    `,
  },
};

declare global {
  interface Window {
    __labResults?: LabResult[];
    __labPasses?: LabResult[];
    __mockRobot?: ReturnType<typeof createMockRobot>;
    __python?: typeof runtime;
  }
}

const never = () => () => {};

export function Fixture() {
  // The query string is only known in the browser, so nothing renders until then.
  const search = useSyncExternalStore(
    never,
    () => window.location.search,
    () => null,
  );
  const query = useMemo(() => (search === null ? null : new URLSearchParams(search)), [search]);
  const [mock] = useState(() => createMockRobot({ name: "Mock rover" }));
  useEffect(() => {
    window.__labResults = [];
    window.__labPasses = [];
    window.__mockRobot = mock;
    window.__python = runtime;
  }, [mock]);
  if (!query) return null;

  const name = query.get("lab") ?? "wall-stop";
  // ?spec= describes a lab on the spot: see spec.ts. The test script uses it to run the examples in the authoring docs.
  let fixture: Fixture | undefined = FIXTURES[name];
  const spec = readSpec(query);
  if (spec) {
    try {
      fixture = JSON.parse(spec) as Fixture;
    } catch {
      fixture = undefined;
    }
  }
  if (!fixture) {
    return (
      <main className="p-6 text-sm">
        No fixture called “{name}”. Try: {Object.keys(FIXTURES).join(", ")}.
      </main>
    );
  }
  const { text, predict, ...props } = fixture;
  const width = query.get("w");
  const robot = name.startsWith("hardware") || query.get("robot") === "1";
  const lab = (
    <CodeLab
      id={`fixture-${name}`}
      {...props}
      autoRun={query.get("auto") === "1"}
      height={query.get("h") ? Number(query.get("h")) : props.height}
      hardware={robot ? mock : undefined}
      onResult={(result) => window.__labResults?.push(result)}
      onPass={(result) => window.__labPasses?.push(result)}
    >
      {text && query.get("text") !== "0" ? <p>{text}</p> : null}
    </CodeLab>
  );
  return (
    <main className="mx-auto w-full px-4 py-6" style={{ maxWidth: `${(width ? Number(width) : 1200) + 32}px` }}>
      {predict ? <PredictPanel {...predict}>{lab}</PredictPanel> : lab}
    </main>
  );
}
