"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { ASPECT, Beams, Bump, CorridorPicture, FloorLine, TakeTrail } from "@/components/robot/teach-recorder/picture";
import { lineOf } from "@/components/robot/teach-recorder/playback";
import { useWorker } from "@/components/robot/teach-recorder/store";
import { useOnScreen } from "@/components/robot/use-on-screen";
import { RoverGlyph, Stage } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { BEAM_NAMES } from "@/lib/learn/corridor";
import { type Job, gather, teachFrom } from "@/lib/learn/jobs";
import { EMPTY_NOTEBOOK, type Take, rowsOf } from "@/lib/learn/notebook";
import { type Run, runNetwork } from "@/lib/learn/session";
import { runChip, startsOf } from "@/lib/learn/tests";
import type { Pose } from "@/lib/sim";
import { LOOP, closestExample, firstLook, inCm } from "./readings";

type Failure = { start: number; pose: Pose; seen: number[]; closest: ReturnType<typeof closestExample>; run: Run; end: Pose };
type Found = { laps: Take; failures: Failure[] };

/** The sample driver's three laps, the network taught from them, and its runs from the 30 starts of the step before: the ones that failed. */
function* findFailures(): Job<Found> {
  const takes = yield* gather(EMPTY_NOTEBOOK, "corridor-loop", "laps");
  const { knobs } = yield* teachFrom(takes, { id: "laps", quiet: true });
  const rows = rowsOf(takes);
  const failures: Failure[] = [];
  for (const [i, from] of startsOf("corridor-loop", { starts: 30 }).entries()) {
    const run = runNetwork(knobs, from, true);
    yield;
    if (run.outcome === "round") continue;
    const seen = firstLook(from);
    const { x, y, theta } = run.frames;
    const last = x.length - 1;
    failures.push({ start: i + 1, pose: from.start, seen, closest: closestExample(rows, seen), run, end: { x: x[last], y: y[last], theta: theta[last] } });
  }
  return { laps: takes[0], failures };
}

/** Worked out once for the page. */
let kept: Found | null = null;

/** Step 7: the five starts the sample driver's network fails from, what it read there, and the nearest thing to that in its examples. */
export function FiveFailures() {
  const [frame, onScreen] = useOnScreen();
  const [found, setFound] = useState<Found | null>(null);
  const [chosen, setChosen] = useState("0");
  const { start } = useWorker(onScreen);
  useEffect(() => {
    start(kept ? already(kept) : findFailures(), (made) => {
      kept = made;
      setFound(made);
    });
  }, [start]);

  const failure = found?.failures[Number(chosen)] ?? null;
  const line = useMemo(() => (failure ? lineOf(failure.run) : []), [failure]);
  return (
    <div ref={frame} data-five-failures={failure ? "ready" : "working"}>
      <Stage
        title="Failed starts"
        status={failure ? { tone: "red", text: runChip(failure.run.outcome, failure.run.time) } : { tone: "accent", text: "Finding the failures" }}
        aspect={ASPECT.wide}
        aspectMobile={ASPECT.phone}
        controlColumns={1}
        caption="The dashed outline is where it touched the block. Ringed in orange: the reading furthest from the most similar example."
        readouts={failure ? <Compared failure={failure} /> : undefined}
        controls={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-sm font-semibold text-ink-2">Start</span>
            <Segmented aria-label="Which failed start to look at" value={chosen} onChange={setChosen} options={(found?.failures ?? []).map((one, i) => ({ value: String(i), label: String(one.start) }))} />
          </div>
        }
      >
        <CorridorPicture
          corridor={LOOP}
          label={failure ? `The corridor from above, with the laps the network learned from in green down its middle. At start ${failure.start} the rover is set down at the solid blue disc. Its blue line leads to the block, which it touches after ${failure.run.time.toFixed(1)} seconds.` : "The corridor from above."}
        >
          {found && <TakeTrail trail={found.laps.trail} tone="green" opacity={0.4} width={3} />}
          {failure && (
            <>
              <Beams pose={failure.pose} seen={failure.seen} />
              <RoverGlyph pose={failure.end} ghost />
              <RoverGlyph pose={failure.pose} />
              <FloorLine points={line} tone="accent" />
              <Bump at={failure.end} world={LOOP.world} />
            </>
          )}
        </CorridorPicture>
      </Stage>
    </div>
  );
}

function* already(found: Found): Job<Found> {
  yield;
  return found;
}

/** The five readings at the start over those of the most similar example, the reading that differs most picked out. */
function Compared({ failure: { seen, closest } }: { failure: Failure }) {
  const row = (name: string, values: readonly number[]): ReactNode => (
    <tr>
      <th scope="row" className="py-1.5 pr-1 text-left text-[0.8125rem] font-semibold leading-tight text-ink-2 sm:text-sm">
        {name}
      </th>
      {values.map((value, i) => (
        <td key={i} className="px-0.5 py-1 text-center">
          <span className={cn("tabular inline-block min-w-9 rounded-full px-1.5 py-0.5 text-base font-bold text-ink", i === closest.worst && "bg-orange-soft ring-2 ring-orange")}>{inCm(value)}</span>
        </td>
      ))}
    </tr>
  );
  return (
    <div className="px-3.5 py-2.5 sm:px-5">
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">The five readings at this start and in the example most like it, in centimetres. The two that differ most are ringed.</caption>
        <thead>
          <tr>
            <th scope="col" className="w-[24%] text-left align-bottom text-xs font-semibold text-ink-3">
              In cm
            </th>
            {BEAM_NAMES.map((name) => (
              <th key={name} scope="col" className="px-0.5 pb-1 text-center align-bottom text-xs font-semibold leading-tight text-ink-3">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row("This start", seen)}
          {row("Most similar example", closest.seen)}
        </tbody>
      </table>
    </div>
  );
}
