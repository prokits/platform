/**
 * Complete, working programs for the playground and the dev pages. Each one passes its own checks,
 * and scripts/test-codelab.mjs runs them to make sure that stays true.
 */
import type { CheckSpec, LabKind, SceneName } from "@/lib/python";

export type Example = {
  id: string;
  title: string;
  /** One line under the title in the playground. */
  summary: string;
  kind: LabKind;
  scene: SceneName;
  code: string;
  checks: CheckSpec[];
};

const driveSquare = `import math

# Drive a square round the pillar: four sides, four left turns.
# Distance comes from the wheel encoders, turns from the gyro.

def forward(distance, speed=0.3):
    ticks = distance / (2 * math.pi * robot.WHEEL_RADIUS) * robot.TICKS_PER_REV
    start = robot.encoders()[0]
    robot.drive(speed, 0)
    while robot.encoders()[0] - start < ticks:
        sleep(0.01)
    robot.stop()

def turn_left(angle):
    goal = robot.heading() + angle
    while goal - robot.heading() > 0.01:
        rate = 4 * (goal - robot.heading())
        robot.drive(0, max(0.2, min(1.5, rate)))
        sleep(0.01)
    robot.stop()

for side in range(4):
    forward(1.2)
    turn_left(math.pi / 2)
    print("corner", side + 1)
`;

const wallStop = `# Stop 30 cm from the wall with a proportional controller:
# the further away the wall, the faster the rover drives.

TARGET = 0.30    # metres
KP = 1.5         # metres per second, per metre of error

while True:
    error = robot.range() - TARGET
    plot("error", error)
    if abs(error) < 0.005:
        break
    robot.drive(KP * error, 0)
    sleep(0.02)

robot.stop()
print("Stopped", round(robot.range(), 3), "m from the wall")
`;

const followLine = `# Follow the tape once round the loop.
# The four line sensors read 1.0 over bright floor and 0.0 over dark tape.

SPEED = 0.25                              # metres per second
GAIN = 60                                 # turn rate per metre of offset
SENSOR_Y = [0.03, 0.01, -0.01, -0.03]     # where each sensor sits, left to right

turn = 0.0
while clock() < 25:
    dark = [1 - reading for reading in robot.line()]
    seen = sum(dark)
    if seen > 0.05:
        # Where the tape is under the rover: positive means to the left.
        offset = sum(d * y for d, y in zip(dark, SENSOR_Y)) / seen
        turn = GAIN * offset
        plot("offset", offset)
    robot.drive(SPEED, turn)
    sleep(0.02)

robot.stop()
`;

const motorPid = `# Lift the weight to the target angle and hold it there.
# P alone stops short, because the weight keeps pulling. The I term closes the gap.

TARGET = 1.5                  # radians
KP, KI, KD = 8.0, 10.0, 0.8
DT = 0.01

integral = 0.0
while clock() < 4:
    error = TARGET - motor.angle()
    integral += error * DT
    u = KP * error + KI * integral - KD * motor.speed()
    motor.set(u)
    plot("error", error)
    plot("input", u)
    sleep(DT)
`;

const armWaypoints = `import math

# Touch each target in turn. joints_for() is the inverse kinematics of a two-link arm.

L1, L2 = arm.LINKS

def joints_for(x, y):
    c2 = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2)
    q2 = math.acos(max(-1.0, min(1.0, c2)))
    if x >= 0:
        q2 = -q2    # bend the elbow the other way on the right-hand side
    q1 = math.atan2(y, x) - math.atan2(L2 * math.sin(q2), L1 + L2 * math.cos(q2))
    return [q1, q2]

for x, y in [(0.35, 0.25), (-0.2, 0.42), (-0.38, 0.12)]:
    arm.move_joints(joints_for(x, y))
    tip_x, tip_y = arm.tip()
    print("tip at", round(tip_x, 3), round(tip_y, 3))
    sleep(0.3)
`;

export const EXAMPLES: Example[] = [
  {
    id: "drive-square",
    title: "Drive a square",
    summary: "Encoders for distance, the gyro for turns.",
    kind: "rover",
    scene: "square-course",
    code: driveSquare,
    checks: [{ type: "reach", goals: ["b", "c", "d", "a"], inOrder: true }, { type: "no-collisions" }],
  },
  {
    id: "wall-stop",
    title: "Stop before the wall",
    summary: "A proportional controller on the distance sensor.",
    kind: "rover",
    scene: "wall-stop",
    code: wallStop,
    checks: [{ type: "stopped-in", goal: "stop" }, { type: "no-collisions" }],
  },
  {
    id: "follow-line",
    title: "Follow a line",
    summary: "Steer from four reflectance sensors.",
    kind: "rover",
    scene: "line-loop",
    code: followLine,
    checks: [{ type: "reach", goals: ["halfway", "finish"], inOrder: true }],
  },
  {
    id: "motor-pid",
    title: "PID on the motor",
    summary: "Hold an angle against a constant load.",
    kind: "motor",
    scene: "arm-with-gravity",
    code: motorPid,
    checks: [
      { type: "settles", signal: "angle", target: 1.5, tolerance: 0.03, by: 2 },
      { type: "overshoot", signal: "angle", target: 1.5, maxPercent: 20 },
    ],
  },
  {
    id: "arm-waypoints",
    title: "Arm waypoints",
    summary: "Inverse kinematics, one target after another.",
    kind: "arm",
    scene: "reach-targets",
    code: armWaypoints,
    checks: [{ type: "reach", goals: ["t1", "t2", "t3"], inOrder: true }],
  },
];

export function exampleById(id: string): Example | undefined {
  return EXAMPLES.find((example) => example.id === id);
}
