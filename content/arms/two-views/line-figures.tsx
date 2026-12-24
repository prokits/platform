"use client";

import { ArmExplorer, usePrediction } from "@/components/robot";
import { BenchArm, BenchScene } from "@/components/robot/arm-explorer/art";
import { Dot, Label, Line, Stage, World } from "@/components/stage";
import { bench, solveHand } from "@/lib/sim/bench-arm";

const BENCH = bench({
  items: [
    { kind: "box", x: 0.2 },
    { kind: "tall box", x: 0.265 },
  ],
});
const FROM = { x: 0.2, y: 0.15 };
const TO = { x: 0.2, y: -0.04 };
const STEPS = 10;
const VIEW = { x: [-0.09, 0.33] as [number, number], y: [-0.13, 0.2] as [number, number] };
const ASPECT = 0.42 / 0.33;

/** The way down over the small box, cut into ten equal steps, with step 3 picked out and no height given for it. */
export function TenSteps() {
  const points = Array.from({ length: STEPS + 1 }, (_, i) => ({ x: FROM.x + ((TO.x - FROM.x) * i) / STEPS, y: FROM.y + ((TO.y - FROM.y) * i) / STEPS }));
  return (
    <Stage title="Ten steps down" aspect={ASPECT} aspectMobile={ASPECT}>
      <World
        view={VIEW}
        padding={0}
        grid={false}
        scaleBar={false}
        label="The arm from the side, with its hand above the small box. Eleven points, numbered 0 to 10, run straight down from the hand to a place over the box, all the same distance apart. Point 3 is picked out. The tall box stands to the right of the line."
      >
        <BenchScene bench={BENCH} />
        <BenchArm q={solveHand(FROM, -1).q} />
        <Line a={FROM} b={TO} tone="accent" width={1.5} />
        {points.map((at, i) => (
          <Dot key={i} at={at} r={i === 3 ? 7 : 3.5} tone="accent" />
        ))}
        <Label at={FROM} dy={-26}>
          0: (0.20, 0.15)
        </Label>
        <Label at={points[3]} dx={13} anchor="start" tone="ink">
          3
        </Label>
        <Label at={TO} dx={-12} anchor="end">
          10: (0.20, −0.04)
        </Label>
      </World>
    </Stage>
  );
}

const PAD: [number, number] = [0.23, 0.05];
const RED_BIN: [number, number] = [-0.12, 0.05];

/**
 * The swing from the right of the sorting bench to the red bin. The widget dots the route of a move before it is played,
 * which would answer the question, so until the learner has committed the move it is given ends where it starts.
 */
export function OverTheTop() {
  const asking = usePrediction().phase === "predict";
  return (
    <ArmExplorer
      mode="sliders"
      scene="sorting-bench"
      jointSpace
      pad={RED_BIN}
      play={{ from: PAD, to: asking ? PAD : RED_BIN, elbowFrom: -1, elbowTo: asking ? -1 : 1, how: "joint" }}
    />
  );
}
