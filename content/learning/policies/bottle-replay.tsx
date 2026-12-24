"use client";

import { useMemo, useState } from "react";
import { BenchLive } from "@/components/robot/arm-explorer/live";
import { Stage, World, useFrame, useReducedMotion } from "@/components/stage";
import { bench } from "@/lib/sim/bench-arm";
import { armRun, sortItems } from "@/lib/sim/bench-programs";
import { type BenchFrame, BenchSim } from "@/lib/sim/bench-sim";

const BENCH = bench("sorting-bench");
/** The part of lesson 9.6's last run to show, s: down to the bottle, the squirt, and the empty hand going up. */
const FROM = 19.2;
const TO = 22;
/** The moment to stand still on for someone who asked for less motion. */
const STILL = 21;
const REST = 1.4;
const DT = 0.01;

const VIEW = { x: [-0.06, 0.48] as [number, number], y: [-0.17, 0.23] as [number, number] };
const ASPECT = 0.54 / 0.4;

/** Lesson 9.6's sort on Feed 1 with the bottle as its fourth item, run in the bench simulator up to the miss. */
function record(): BenchFrame[] {
  const sim = new BenchSim(BENCH, { feed: { seed: 1, bottle: 4 } });
  const frames: BenchFrame[] = [];
  const run = armRun(sim, { dt: DT, limit: TO, onStep: (now) => now.t >= FROM && frames.push(now.frame()) });
  sortItems(sim, run, { limit: TO });
  return frames;
}

/** Step 1: the bottle getting away, over and over. */
export function BottleReplay() {
  const frames = useMemo(() => record(), []);
  return (
    <Stage title="Lesson 9.6, the fourth item" aspect={ASPECT} aspectMobile={ASPECT} className="mx-auto max-w-[520px]">
      <Loop frames={frames} />
    </Stage>
  );
}

function Loop({ frames }: { frames: BenchFrame[] }) {
  const still = useReducedMotion();
  const [t, setT] = useState(0);
  const length = frames.length * DT;
  useFrame((dt) => setT((now) => (now + dt > length + REST ? 0 : now + dt)), !still);
  const index = Math.min(frames.length - 1, Math.round((still ? STILL - FROM : t) / DT));
  const frame = frames[Math.max(0, index)];
  return (
    <World view={VIEW} padding={0} grid={false} scaleBar={false} label="The sorting bench from the side. A blue bottle lies on its side on the yellow pad. The fingers come down round it, close near the table, below the bottle's middle, and the bottle squirts out and rolls away to the right, off the table. The hand goes up empty.">
      <BenchLive bench={BENCH} frame={frame} />
    </World>
  );
}
