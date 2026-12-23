"use client";

import { type ReactNode, useState } from "react";
import { CodeLab, type CheckSpec, type LabVariant, createMockRobot } from "@/components/codelab";
import { exampleById } from "@/components/codelab/examples";
import { PredictPanel } from "@/components/robot";

const wall = exampleById("wall-stop")!;
const motor = exampleById("motor-pid")!;

const WALL_STARTER = `
  # Drive up to the wall and stop 30 cm short of it.
  robot.wheels(0.5, 0.5)
  sleep(3)
  robot.stop()
  print("range:", round(robot.range(), 2))
`;

const ARM_STARTER = `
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
`;

const MOTOR_STARTER = `
  # P alone: watch where the weight ends up.
  TARGET = 1.5
  KP = 8.0

  while clock() < 4:
      error = TARGET - motor.angle()
      motor.set(KP * error)
      plot("error", error)
      sleep(0.01)
`;

const ROBOT_STARTER = `
  # This one runs on a robot as well as in the simulator.
  robot.led(0, 1, 0)
  robot.wheels(0.4, 0.4)
  while robot.range() > 0.4:
      sleep(0.02)
  robot.stop()
  robot.beep(880, 0.2)
  print("encoders:", robot.encoders())
`;

/* ---- Round 2: what chapters 1 and 2 lean on --------------------------------- */

const WALLS: LabVariant[] = [
  { label: "Wall at 1.0 m", scene: "wall-corridor-near" },
  { label: "Wall at 1.4 m", scene: "wall-corridor" },
  { label: "Wall at 1.8 m", scene: "wall-corridor-far" },
];

const WALL_CHECKS: CheckSpec[] = [
  { type: "trace", signal: "range", stat: "final", min: 0.25, max: 0.35, label: "Stop 25 to 35 cm from the wall" },
  { type: "no-collisions" },
  { type: "finish-within", seconds: 15 },
];

const WALL_HINTS = [
  "Which reading tells you how far the wall is? Should the rover keep driving while that number is big, or while it is small?",
  "A `while` line repeats its indented lines as long as its condition is true. Your condition can compare `robot.range()` with a number, and the line after the loop runs once the condition is false.",
  "To stop 0.5 m from a wall at quarter speed: `while robot.range() > 0.5:` then, indented, `robot.wheels(0.25, 0.25)` and `sleep(0.05)`; then, not indented, `robot.stop()`.",
];

const WALL_TIMED = `
  # Stop 0.30 m from the wall, wherever it is.
  # This drives for a time instead: right for one wall, wrong for the others.
  robot.wheels(0.5, 0.5)
  sleep(4.4)
  robot.stop()
`;

const WALL_SOLUTION = `
  while robot.range() > 0.3:
      robot.wheels(0.5, 0.5)
      sleep(0.05)
  robot.stop()
`;

const BOX_STARTER = `
  # Back away when the box is closer than 0.30 m. Otherwise stay still.
  while True:
      if robot.range() < ___:
          robot.wheels(___, ___)
      else:
          robot.stop()
      sleep(0.05)
`;

const BOX_SOLUTION = `
  while True:
      if robot.range() < 0.3:
          robot.wheels(-0.5, -0.5)
      else:
          robot.stop()
      sleep(0.05)
`;

const PROGRAM_B = `
  speed = 0.5        # fraction of full speed
  seconds = ___      # how long to drive
  robot.wheels(speed, speed)
  sleep(seconds)
  robot.stop()
`;

const NO_SLEEP = `
  robot.wheels(0.5, 0.5)
  robot.stop()
`;

const MISTAKES = `
  # Three slips a beginner makes. Run it and read the console.
  robot.wheels(50, 50)
  sleep(2400)
  robot.stop
`;

const LANES_STARTER = `
  # Drive at the wall and touch it, so every lane has something to show.
  robot.wheels(1, 1)
  while robot.range() > 0.05:
      plot("gap", robot.range())
      sleep(0.02)
  sleep(0.5)
  robot.wheels(-0.5, -0.5)
  sleep(1)
  robot.stop()
`;

const TURN_STARTER = `
  def forward(metres):
      robot.wheels(0.5, 0.5)
      sleep(metres / 0.25)
      robot.stop()

  # Try it (each check run replaces the lines below with its own test):
  forward(0.3)
`;

function Shows({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="-mb-6">
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      <p className="mt-1 max-w-[70ch] text-sm leading-snug text-ink-3">{children}</p>
    </div>
  );
}

export function DevLabs() {
  const [mock] = useState(() => createMockRobot({ name: "Mock rover" }));
  const [log, setLog] = useState<string[]>([]);
  const note = (text: string) => setLog((lines) => [...lines.slice(-5), text]);

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-10 px-4 py-10">
      <div>
        <h1 className="display text-3xl">Code lab</h1>
        <div className="mt-2 min-h-6 text-sm text-ink-3" data-dev-log>
          {log.length === 0 ? "Results from onResult and onPass show up here." : log[log.length - 1]}
        </div>
      </div>

      <CodeLab
        id="dev-rover"
        kind="rover"
        scene="wall-stop"
        starter={WALL_STARTER}
        solution={wall.code}
        checks={wall.checks}
        onResult={(r) => note(`onResult ${r.id}: ${r.status}, passed ${r.passed}, ${r.checks.filter((c) => c.pass).length}/${r.checks.length} checks, failed runs ${r.failedRuns}`)}
        onPass={(r) => note(`onPass ${r.id} in ${r.time.toFixed(2)} s`)}
      >
        <p>
          The rover has a distance sensor facing forward. Drive up to the wall and stop inside the circle, 30 cm short of it. Read the sensor with <code>robot.range()</code> rather than guessing a time.
        </p>
      </CodeLab>

      <CodeLab id="dev-arm" kind="arm" scene="pick-and-place" starter={ARM_STARTER} checks={[{ type: "placed", object: "block", zone: "tray" }]}>
        <p>Pick the block up and put it down in the tray.</p>
      </CodeLab>

      <CodeLab id="dev-motor" kind="motor" scene="arm-with-gravity" starter={MOTOR_STARTER} solution={motor.code} checks={motor.checks}>
        <p>The motor is lifting a weight. Hold the shaft at 1.5 rad, to within 0.03 rad.</p>
      </CodeLab>

      <CodeLab id="dev-robot" kind="rover" scene="wall-stop" starter={ROBOT_STARTER} hardware={mock}>
        <p>
          This lab has a pretend robot plugged in. Switch to <strong>Robot</strong> and the same program runs in real time against it.
        </p>
      </CodeLab>

      <Shows title="Variants and hints">
        One program, three corridors. Run it: the picture plays the first case while the others are worked out, and each chip gets its result. Choose a chip to watch that case. The hints open one at a time
        and cost nothing; the solution still unlocks after three runs that do not pass.
      </Shows>
      <CodeLab id="dev-walls" kind="rover" scene="wall-corridor" variants={WALLS} checks={WALL_CHECKS} hints={WALL_HINTS} maxTime={20} starter={WALL_TIMED} solution={WALL_SOLUTION}>
        <p>Drive toward the wall and stop with the front of the rover 0.25 to 0.35 m from it. The wall can be anywhere from 1 to 2 m ahead.</p>
      </CodeLab>

      <Shows title="Blanks">
        Each <code>___</code> is a gap for the learner. Pressing Run with one left says which line and puts the cursor there. On a phone each gap is a list to pick from, because this lab gives{" "}
        <code>blankChoices</code>.
      </Shows>
      <CodeLab
        id="dev-box"
        kind="rover"
        scene="sliding-box"
        variants={[
          { label: "Slow box", scene: "sliding-box-slow" },
          { label: "Box", scene: "sliding-box" },
          { label: "Fast box", scene: "sliding-box-fast" },
        ]}
        checks={[{ type: "no-collisions" }, { type: "trace", signal: "range", stat: "min", min: 0.2, label: "Never closer than 20 cm" }]}
        blankChoices={[["0.1", "0.3", "1.0"], ["-0.5", "0", "0.5"], ["-0.5", "0", "0.5"]]}
        maxTime={8}
        starter={BOX_STARTER}
        solution={BOX_SOLUTION}
      >
        <p>A box slides toward the rover. Back away when it is closer than 0.30 m; otherwise stay still.</p>
      </CodeLab>

      <CodeLab id="dev-blank" kind="rover" scene="pad-strip" checks={[{ type: "stopped-in", goal: "B" }]} maxTime={10} starter={PROGRAM_B}>
        <p>Pad B is 0.75 m from the start. Half speed is 0.25 m/s. Fill in how long to drive.</p>
      </CodeLab>

      <Shows title="Prediction lock">Inside a PredictPanel the lab&apos;s Run button waits for the prediction. Once it is locked in, running the code is what shows the answer.</Shows>
      <PredictPanel
        question={
          <>
            What happens with the <code>sleep(1)</code> line deleted?
          </>
        }
        options={[
          { label: "It drives forever" },
          { label: "It does not move at all", correct: true },
          { label: "It drives for one second anyway", feedback: "Nothing in the program lets a second pass." },
          { label: "Python shows an error" },
        ]}
        explain="The wheels were told to go, then at once told to stop, with no time in between. Commands take effect over time, and time only passes in sleep()."
      >
        <CodeLab id="dev-predict" kind="rover" scene="pad-strip" maxTime={10} readOnly starter={NO_SLEEP} />
      </PredictPanel>

      <Shows title="Plain-English messages">The lab runs this program and says, in the console, what each slip did: a wheel command out of range, a sleep far longer than the run, and a function named but not called.</Shows>
      <CodeLab id="dev-mistakes" kind="rover" scene="open-floor" maxTime={10} starter={MISTAKES} />

      <Shows title="Recorder strip">
        Rover labs show the wheel commands under the picture unless told otherwise. This one asks for more lanes. They share the playback bar&apos;s time: press or drag on a lane to go to that moment.
      </Shows>
      <CodeLab id="dev-lanes" kind="rover" scene="wall-stop" recorder={["wheels", "speed", "range", "bumper", "plot:gap"]} starter={LANES_STARTER} />

      <Shows title="The same function, different arguments">
        A variant with a <code>call</code> runs the program up to the <code># Try it</code> comment and then its own call. The third case has none, so it runs the program as written.
      </Shows>
      <CodeLab
        id="dev-calls"
        kind="rover"
        scene="open-floor"
        variants={[{ label: "Half a metre", call: "forward(0.5)" }, { call: "forward(1)" }, { label: "As written" }]}
        checks={[{ type: "expr", python: "sim.stopped and sim.collisions == 0", label: "Ends stopped, without touching anything" }]}
        starter={TURN_STARTER}
      />

      <Shows title="Phone">
        On a screen narrower than 640 px every lab above becomes something to read and run: no editor, each blank a field, and a strip at the bottom to send the lesson and the code to a laptop. Narrow this
        window to see it.
      </Shows>
    </main>
  );
}
