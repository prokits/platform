"use client";

import { useState } from "react";
import { CodeLab, createMockRobot } from "@/components/codelab";
import { exampleById } from "@/components/codelab/examples";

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
    </main>
  );
}
