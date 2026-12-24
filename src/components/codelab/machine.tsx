"use client";

import { StateDiagram, diagramHeight } from "@/components/robot/state-machine/diagram";
import { type Arrow, StateLog, type StateTone } from "@/components/robot/state-machine/model";
import { cn } from "@/lib/cn";
import type { Recording } from "@/lib/python";
import { useLabFrame } from "./controller";
import { CodeText } from "./inline";
import type { Playback } from "./playback";
import { textTones } from "./recorder";

/**
 * A lab's state machine, as the lesson draws it: the states in the order the diagram stacks them, the rules as
 * arrows with a few words on each, and a colour for any state that should have a particular one (green, red,
 * orange, violet, cyan, accent or yellow). The diagram lights up from what the program sends to `plot("state", ...)`,
 * so the names here have to be the program's own strings.
 */
export type LabMachine = {
  states: string[];
  arrows: Arrow[];
  colours?: Record<string, StateTone>;
};

/** The series a program names its state in. */
export const STATE_SERIES = "state";

/** An arrow's flash lasts this long, s of the viewer's time. */
const FLASH = 0.5;
/** Room round the diagram, and for the line under it, px. */
const PAD = 12;
const NOTE = 20;

/** How much room the panel takes, px: what the lab adds to its height when the diagram sits under the picture. */
export function machineHeight(machine: LabMachine): number {
  return diagramHeight(machine.states.length) + 2 * PAD + NOTE;
}

type Kept = { log: StateLog; next: number };
const logs = new WeakMap<readonly Arrow[], WeakMap<Recording, Kept>>();

/**
 * The record of a run's states up to time `t`: which is in charge, which have had a turn, which arrows were taken.
 * Null while the program has plotted no state by then. Playing forward adds the changes since the last call;
 * scrubbing back starts the record again, which for a run of a thousand changes is still no work to speak of.
 */
export function stateLogAt(recording: Recording | null, arrows: readonly Arrow[], t: number): StateLog | null {
  const runs = recording?.texts.get(STATE_SERIES);
  if (!recording || !runs || runs.length === 0 || runs[0].t > t + 1e-9) return null;
  let perArrows = logs.get(arrows);
  if (!perArrows) {
    perArrows = new WeakMap();
    logs.set(arrows, perArrows);
  }
  let kept = perArrows.get(recording);
  if (!kept || kept.log.time > t + 1e-9 || kept.next > runs.length || kept.log.bands[0].state !== runs[0].value) {
    kept = { log: new StateLog(arrows, runs[0].value), next: 1 };
    perArrows.set(recording, kept);
  }
  while (kept.next < runs.length && runs[kept.next].t <= t + 1e-9) {
    kept.log.feed(runs[kept.next].t, runs[kept.next].value);
    kept.next += 1;
  }
  kept.log.tick(t);
  return kept.log;
}

/**
 * The lab's state diagram, lit from the run in the picture: the box of the state in charge at the playback time is
 * filled, each arrow flashes as it is taken, and both follow the learner's scrubbing. It is the same diagram
 * `<StateMachineView>` draws, in the same colours as the state lane.
 */
export function MachinePanel({ lab, machine, className }: { lab: Playback & { readonly speed?: number }; machine: LabMachine; className?: string }) {
  useLabFrame(lab);
  const recording = lab.recording?.layout ? lab.recording : null;
  const runs = recording?.texts.get(STATE_SERIES);
  const { tones } = textTones(runs, machine);
  const log = stateLogAt(recording, machine.arrows, lab.t);
  const last = log?.last ?? null;
  const age = last ? (lab.t - last.t) / (FLASH * (lab.speed ?? 1)) : Infinity;
  const flash = last && last.arrow >= 0 && age < 1 ? { arrow: last.arrow, k: Math.max(0, age) } : null;
  // A state the diagram does not have: the program's string and the diagram's differ, which is worth saying.
  const stray = log && !machine.states.includes(log.current) ? log.current : null;
  // A run that is over and never said which state it was in leaves the diagram dark: say what would light it.
  const silent = recording !== null && recording.done && recording.outcome?.status !== "stopped" && !runs;

  return (
    <div className={cn("flex flex-col items-center bg-surface", className)} style={{ padding: `${PAD}px ${PAD}px 0` }} data-lab-machine={log?.current ?? ""} data-lab-machine-changes={log?.changes.length ?? 0}>
      <StateDiagram states={machine.states} arrows={machine.arrows} tones={tones} current={log?.current ?? null} visited={log?.visited} taken={log?.taken} flash={flash} />
      <div className="flex w-full items-center justify-center truncate text-center text-2xs font-semibold leading-none text-ink-3" style={{ height: NOTE + PAD }} aria-live="polite" data-lab-machine-note>
        {stray ? (
          <span className="truncate">
            The program is in <b className="font-bold text-ink">&lsquo;{stray}&rsquo;</b>, which the diagram does not have.
          </span>
        ) : silent ? (
          <span className="truncate">
            <CodeText text={'The diagram follows `plot("state", state)`.'} />
          </span>
        ) : null}
      </div>
    </div>
  );
}
