"use client";

import { BenchArm, BenchScene, HandPath } from "@/components/robot/arm-explorer/art";
import { Label, Stage, World } from "@/components/stage";
import { BENCH_ARM, BIN, type Joints, bench, handOf, solveHand } from "@/lib/sim/bench-arm";

const BENCH_TOP = BENCH_ARM.table.y;
const ITEM_X = 0.23;
const BENCH = bench({ base: "sorting-bench", items: [{ kind: "can", colour: "blue", x: ITEM_X }] });
const BLUE = BENCH.bins.find((bin) => bin.colour === "blue") ?? BENCH.bins[0];

/** The heights the program sends the hand to: closing on an item, and carrying it. */
const GRIP_Y = -0.04;
const CARRY_Y = 0.05;

/** One trip of the hand: straight up from the item, then a joint move that ends over the blue bin. */
const TRIP = (() => {
  const from = solveHand({ x: ITEM_X, y: CARRY_Y }, -1).q;
  const to = solveHand({ x: BLUE.x, y: CARRY_Y }, 1).q;
  const swing = Array.from({ length: 61 }, (_, i) => {
    const t = i / 60;
    const q: Joints = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    return handOf(q);
  });
  return [{ x: ITEM_X, y: GRIP_Y }, ...swing];
})();

const VIEW = { x: [-0.39, 0.33] as [number, number], y: [-0.17, 0.38] as [number, number] };
const ASPECT = (VIEW.x[1] - VIEW.x[0]) / (VIEW.y[1] - VIEW.y[0]);

/** The sorting bench standing still: a can on the pad, the open gripper over it, and the way the hand will take to the blue bin. */
export function SortingBench() {
  return (
    <Stage title="Sorting bench" caption="The thin line is the hand's way on one trip, from the pad to the blue bin." aspect={ASPECT} aspectMobile={ASPECT}>
      <World
        view={VIEW}
        padding={0}
        grid={false}
        scaleBar={false}
        label="The bench from the side. The arm stands on its post in the middle. On the right a blue can stands on a yellow pad, with the open gripper above it. On the left are three bins sunk into the table, each between two upright lips: red nearest the arm, then blue, then yellow. A thin line goes straight up from the can, over the top of the arm in a high arch, and ends above the blue bin."
      >
        <BenchScene bench={BENCH} />
        <HandPath points={TRIP} />
        <BenchArm q={solveHand({ x: ITEM_X, y: CARRY_Y }, -1).q} />
        <Label at={{ x: BLUE.x, y: BENCH_TOP + BIN.height }} dy={-14}>
          Bins
        </Label>
        <Label at={{ x: ITEM_X, y: BENCH_TOP - BENCH_ARM.table.thick }} dy={12}>
          Pad
        </Label>
      </World>
    </Stage>
  );
}
