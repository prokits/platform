"use client";

import { type ReactNode, useMemo, useSyncExternalStore } from "react";
import { useLessonLabel } from "@/components/codelab/hooks";
import { Stage } from "@/components/stage";
import { fmt } from "@/lib/math/vec";
import type { SceneInput } from "@/lib/python/types";
import { DEFAULT_ROVER } from "@/lib/sim";
import type { Behaviour } from "@/lib/sim/behaviours";
import { type TraceSample, TRACE_RATE, keptRun, loopSpan, runRule, subscribeKeptRuns, traceSpan } from "./drive-trace";
import { TraceStrip } from "./drive-trace-view";
import { roverScene, sceneKey } from "./scene";

export type TraceCompareProps = {
  /** The room both runs were made in. */
  scene: SceneInput;
  /** The name a `<DriveRoom record="…">` on an earlier step of this lesson kept the learner's run under. */
  yours: string;
  /** The rule to lay beside it. */
  behaviour: Behaviour;
  /** How many times a second the rule looks. Defaults to 20. */
  loopRate?: number;
  /** The distance both were holding, m, and how far either side still counts. */
  setpoint: number;
  band: number;
  title?: ReactNode;
  caption?: ReactNode;
};

const YOU = "var(--accent)";
const RULE = "var(--ink-2)";

function heldIn(samples: TraceSample[], setpoint: number, band: number): number {
  return samples.filter((s) => Math.abs(s.value - setpoint) <= band + 1e-9).length / TRACE_RATE;
}

/** Times the command changed direction. A stop in between does not count as a direction. */
function reversalsIn(samples: TraceSample[]): number {
  let count = 0;
  let last = 0;
  for (const s of samples) {
    const direction = s.command > 0.005 ? 1 : s.command < -0.005 ? -1 : 0;
    if (direction === 0) continue;
    if (last !== 0 && direction !== last) count += 1;
    last = direction;
  }
  return count;
}

/**
 * The learner's own run and a rule's, on the same strip: one round of the room each. The learner's comes from a
 * `<DriveRoom record="hand">` earlier in the lesson; the rule's is worked out here.
 *
 *   <TraceCompare scene="pushed-box" yours="hand" behaviour={{ type: "hold-distance", law: "on-off", target: 0.3, speed: 0.5 }} setpoint={0.3} band={0.05} />
 */
export function TraceCompare({ scene: sceneInput, yours, behaviour, loopRate = 20, setpoint, band, title = "You and the rule", caption }: TraceCompareProps) {
  const sceneId = sceneKey(sceneInput);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the key stands for the scene's value
  const scene = useMemo(() => roverScene(sceneInput), [sceneId]);
  const lesson = useLessonLabel();
  const mine = useSyncExternalStore(
    subscribeKeptRuns,
    () => keptRun(lesson, yours),
    () => null,
  );

  const round = loopSpan(scene.world) || 14;
  // The learner's first round includes the drive up to the box, so it is set against the rule's first round. Any later one against the rule's second.
  const which = mine && mine.round === 0 ? 0 : 1;
  const behaviourKey = JSON.stringify(behaviour);
  const rule = useMemo(() => {
    const run = runRule(scene, JSON.parse(behaviourKey) as Behaviour, { duration: (which + 1) * round, loopRate });
    return run.log.slice(which * round, (which + 1) * round);
  }, [scene, behaviourKey, loopRate, which, round]);

  const spec = { signal: "range" as const, setpoint, band };
  const full = scene.rover?.maxWheelSpeed ?? DEFAULT_ROVER.maxWheelSpeed;
  const rows = [...(mine ? [{ name: "You", samples: mine.samples, colour: YOU }] : []), { name: "The rule", samples: rule, colour: RULE }];
  const lines = rows.map((row) => ({ samples: row.samples, colour: row.colour }));

  return (
    <Stage
      title={title}
      aspect="auto"
      backdrop="plain"
      caption={caption}
      readouts={
        // Two runs by two numbers: a small table reads better than four loose readouts.
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-3">
              <th className="py-2 pl-4 font-semibold sm:pl-5">
                <span className="sr-only">Run</span>
              </th>
              <th className="px-3 py-2 text-right font-semibold">In the band</th>
              <th className="py-2 pr-4 text-right font-semibold sm:pr-5">Reversals</th>
            </tr>
          </thead>
          <tbody className="tabular font-bold text-ink">
            {rows.map((row) => (
              <tr key={row.name} className="border-t border-line">
                <th scope="row" className="py-2 pl-4 text-left font-bold sm:pl-5">
                  <span aria-hidden className="mr-2 inline-block size-2.5 rounded-full" style={{ background: row.colour }} />
                  {row.name}
                </th>
                <td className="px-3 py-2 text-right">
                  {fmt(heldIn(row.samples, setpoint, band), 1)} <span className="font-medium text-ink-3">s</span>
                </td>
                <td className="py-2 pr-4 text-right sm:pr-5">{reversalsIn(row.samples)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div className="px-4 py-4 sm:px-5" data-trace-compare data-yours={mine ? "kept" : "none"}>
        <TraceStrip
          spec={spec}
          lines={lines}
          from={0}
          window={round}
          span={traceSpan(spec, 2)}
          full={full}
          ends={["0 s", `${fmt(round, 0)} s`]}
          wheelLanes={mine ? ["Your throttle", "The rule's wheels"] : ["The rule's wheels"]}
          label={`One ${fmt(round, 0)} second round of the room: ${mine ? "your distance ahead and the rule's" : "the rule's distance ahead"}, against the ${fmt(setpoint, 2)} m to hold, with the wheel commands under them.`}
        />
        {!mine && <p className="mt-3 text-sm text-ink-3">Hold the distance by hand in the step above, and your run is drawn here beside the rule&rsquo;s.</p>}
      </div>
    </Stage>
  );
}
