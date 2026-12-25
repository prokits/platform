"use client";

import { ArrowDown, Check } from "lucide-react";
import { FloorLine } from "@/components/robot/teach-recorder/picture";
import { RoverGlyph, Stage, World, WorldScene } from "@/components/stage";
import { cn } from "@/lib/cn";
import type { Pose } from "@/lib/sim";
import { LoopDriver, TICK } from "@/lib/sim/reward-search";

/** Every try drives into the loop's first corner at this speed, for this long, with this D gain. Only the P gain differs. */
const SPEED = 0.5;
const SECONDS = 2.4;
const D_GAIN = 0.2;
const KEEP = 2;
/** Four gains far apart, and four near the two that scored best. */
const ROUNDS = [
  { name: "Try four gains, far apart", gains: [0.3, 0.7, 1.1, 1.5] },
  { name: "Try four more, near the best two", gains: [1.2, 1.4, 1.6, 1.8] },
];
const VIEW = { x: [-0.03, 1.01] as [number, number], y: [-0.61, 0.03] as [number, number] };

type Try = { gain: number; way: Float32Array; pose: Pose; score: number; kept: boolean };

const DRIVER = new LoopDriver();

/** One run of the lab's own line follower. The score is the share of the time its bar was on the tape, out of 100. */
function attempt(gain: number): Omit<Try, "kept"> {
  const { states, way } = DRIVER.run({ kp: gain, kd: D_GAIN, speed: SPEED }, SECONDS);
  let on = 0;
  for (let i = 0; i < states.count; i++) on += states.onLine[i];
  const last = way.length - 2;
  const [x, y] = [way[last], way[last + 1]];
  // It faces the way it came: from the last point a few centimetres back.
  let back = last - 2;
  while (back > 0 && Math.hypot(x - way[back], y - way[back + 1]) < 0.04) back -= 2;
  return { gain, way, pose: { x, y, theta: Math.atan2(y - way[back + 1], x - way[back]) }, score: Math.round((100 * on * TICK) / SECONDS) };
}

const TRIED: Try[][] = ROUNDS.map(({ gains }) => {
  const tries = gains.map(attempt);
  const best = [...tries].sort((a, b) => b.score - a.score).slice(0, KEEP);
  return tries.map((one) => ({ ...one, kept: best.includes(one) }));
});

/** Step 1: two rounds of a small search, as the drives themselves: try, score, keep the best, try near those. */
export function TryScoreKeep() {
  return (
    <Stage
      title="Try, score, keep the best"
      aspect="auto"
      caption="Every rover here drives for 2.4 s at 0.5 m/s, each with its own P gain. Its score is how much of that time it was on the tape, out of 100."
    >
      <div className="flex flex-col gap-3 px-3 py-4 sm:px-4">
        {ROUNDS.map(({ name }, i) => (
          <section key={name} className="flex flex-col gap-2.5">
            {i > 0 && <ArrowDown className="mx-auto size-6 text-ink-3" strokeWidth={2.5} aria-hidden />}
            <p className="text-[0.9375rem] font-bold text-ink">{name}</p>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-4">
              {TRIED[i].map((one) => (
                <Drive key={one.gain} of={one} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Stage>
  );
}

function Drive({ of: { gain, way, pose, score, kept } }: { of: Try }) {
  const lost = way.length / 2 - 1 < Math.round(SECONDS / 0.2);
  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <div className={cn("relative aspect-[1.6] overflow-hidden rounded-md border-[3px]", kept ? "border-green" : "border-transparent opacity-75")}>
        <World
          view={VIEW}
          padding={0}
          grid={false}
          scaleBar={false}
          label={`Gain ${gain}: the rover ${lost ? "ran off the tape in the corner" : "followed the tape round the corner"}. Score ${score}${kept ? ", kept" : ""}.`}
        >
          <WorldScene world={DRIVER.track.world} />
          <FloorLine points={way} tone="accent" width={3} />
          <RoverGlyph pose={pose} />
        </World>
      </div>
      <div className="flex min-h-7 items-center justify-between gap-1 px-0.5">
        <span className="leading-tight">
          <span className="tabular block text-base font-bold text-ink">Score {score}</span>
          <span className="tabular block text-[0.8125rem] font-medium text-ink-3">Gain {gain}</span>
        </span>
        {kept && (
          <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[0.8125rem] font-bold text-green">
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
            Kept
          </span>
        )}
      </div>
    </li>
  );
}
