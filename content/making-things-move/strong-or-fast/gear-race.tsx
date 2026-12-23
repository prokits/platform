"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { useOnScreen, usePrediction, usePredictionLock } from "@/components/robot";
import { Readout, Readouts, Stage, type StageStatus, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { CourseView, ROLL_ON } from "./course-view";
import { COURSES, type Call, type CourseId, type Race, RaceClock, callOptions, fastest, judge, momentAt, race, ratioName, verdict } from "./gear-race-model";
import { GearView } from "./gear-view";
import { CallRow, Scoreboard } from "./race-board";

export type GearRaceProps = {
  /** The courses on offer: "ramp" (2 m flat, then 1 m at 35°), "steep" (the same at 40°), "flat" (3 m, no ramp). More than one adds a switch. */
  courses?: CourseId[];
  /** Gear ratios to choose from. A single one makes this a run to watch: one button, no table. */
  ratios?: number[];
  /** The ratio picked to begin with. Defaults to the first. */
  start?: number;
  /** Show the close-up of the two gears. */
  gears?: boolean;
  /** Show power (torque × speed, W) at the motor and at the wheel, in place of the times for each stretch. */
  power?: boolean;
  /** How many times faster than real life a race is played. Times are always reported in real seconds. */
  speedup?: number;
  /** Hold Continue until this many ratios have been raced on the first course, one of them finishing in under `under` seconds. */
  gate?: { races: number; under?: number };
  title?: string;
  caption?: string;
};

const DEFAULT_COURSES: CourseId[] = ["ramp"];
const DEFAULT_RATIOS = [1, 1.5, 2, 3, 5];
/** True when the element the returned ref is on is wide enough to put the gears beside the course. */
function useWide(): [(element: HTMLElement | null) => void, boolean] {
  const [wide, setWide] = useState(false);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((element: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!element || typeof ResizeObserver === "undefined") return;
    observer.current = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= 540));
    observer.current.observe(element);
  }, []);
  return [ref, wide];
}

/** Passes the step's gate when `done` turns true. A component of its own, so a race with no gate registers none. */
function GatePass({ hint, done }: { hint: string; done: boolean }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}

type Raced = Partial<Record<CourseId, number[]>>;
type Run = { race: Race; call: Call | null; rival: number | null };

/**
 * A rover carrying its package drives a course at full command, through one pair of gears the learner picks.
 * Before each race they say what will happen; every result stays in the table, so the ratios can be compared.
 *
 *   <GearRace ratios={[1]} gears={false} speedup={1} />
 *   <GearRace gate={{ races: 3, under: 20 }} />
 *   <GearRace courses={["flat", "ramp"]} />
 *   <GearRace power start={3} />
 */
export function GearRace({ courses = DEFAULT_COURSES, ratios = DEFAULT_RATIOS, start: first, gears = true, power = false, speedup = 4, gate, title = "Gear race", caption }: GearRaceProps) {
  const [courseId, setCourseId] = useState<CourseId>(courses[0]);
  const [ratio, setRatio] = useState(first !== undefined && ratios.includes(first) ? first : ratios[0]);
  const [raced, setRaced] = useState<Raced>({});
  const [run, setRun] = useState<Run | null>(null);
  const [phase, setPhase] = useState<"idle" | "running" | "over">("idle");
  const clock = useConst(() => new RaceClock());
  const redraw = useRedraw();
  const reduced = useReducedMotion();
  const [frame, onScreen] = useOnScreen();
  const [panes, wide] = useWide();
  const lock = usePredictionLock();
  const managed = usePrediction().managed;

  const course = COURSES[courseId];
  const watch = ratios.length === 1;
  const done = raced[courseId] ?? [];
  // The time to beat: the best of the other ratios raced on this course.
  const rivalRatio = fastest(done.filter((r) => r !== ratio), course);
  const rival = rivalRatio === null ? null : race(rivalRatio, course).total;
  const options = callOptions(course, rival, !watch && !managed);

  const end = (finished: Run) => {
    setPhase("over");
    setRaced((all) => ({ ...all, [courseId]: [...new Set([...(all[courseId] ?? []), finished.race.ratio])] }));
    lock.finish();
  };

  const start = (call: Call | null) => {
    const next: Run = { race: race(ratio, course), call, rival };
    setRun(next);
    clock.restart();
    lock.begin();
    if (reduced) {
      clock.finish(next.race);
      end(next);
    } else {
      setPhase("running");
    }
    redraw();
  };

  useFrame((dt) => {
    if (run && clock.advance(dt, run.race, speedup)) end(run);
    redraw();
  }, phase === "running" && onScreen);

  const rest = () => {
    clock.restart();
    setPhase("idle");
  };

  const live = phase !== "idle" && run ? run : null;
  const moment = live ? momentAt(live.race, clock.seconds) : null;
  const over = phase === "over" && live ? live : null;
  const stalled = moment?.where === "stalled";
  const arrived = moment?.where === "done";
  const distance = (moment?.distance ?? 0) + (arrived ? ROLL_ON * (1 - (1 - clock.settle) ** 2) : 0);
  const drive = moment?.drive ?? null;
  const right = over && over.call ? judge(over.call, over.race, over.rival) : null;
  const best = over?.race.total != null && (over.rival === null || over.race.total < over.rival);

  const status: StageStatus | null = !over
    ? null
    : over.race.total === null
      ? { tone: "red", text: "Stalled" }
      : watch
        ? { tone: "green", text: `${fmt(over.race.total, 1)} s` }
        : { tone: best ? "green" : "ink", text: best ? `${fmt(over.race.total, 1)} s, the best so far` : `${fmt(over.race.total, 1)} s` };

  const line = lock.locked
    ? "Make your prediction first."
    : over
      ? verdict(over.race, over.rival, !watch)
      : phase === "running"
        ? moment?.where === "ramp"
          ? "On the ramp."
          : "On the flat."
        : watch
          ? "The package is on. The command is 100%."
          : options.length > 1
            ? `What will ${ratioName(ratio)} do?`
            : `Race ${ratioName(ratio)} to set a time.`;

  const hill = course.ramp > 0 ? `then a ramp ${course.ramp} metres long at ${course.angle} degrees up to a delivery pad` : "with a delivery pad at the end";
  const label = `Side view of a course: ${course.flat} metres of flat ground, ${hill}. The rover, carrying a package, ${
    stalled ? "has stopped at the foot of the ramp with its motors on" : arrived ? "is on the pad" : live ? `is ${fmt(distance, 1)} metres along` : "is at the start"
  }.`;

  const passed = gate ? (raced[courses[0]]?.length ?? 0) >= gate.races && (gate.under === undefined || (raced[courses[0]] ?? []).some((r) => (race(r, COURSES[courses[0]]).total ?? Infinity) < (gate.under ?? 0))) : false;
  const hint = gate ? (gate.under === undefined ? `Race ${gate.races} gear ratios.` : `Race ${gate.races} gear ratios, and get one to the pad in under ${gate.under} s.`) : "";

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={status}
        aspect={gears ? 2.7 : 2.6}
        aspectMobile={gears ? 1.3 : 2.3}
        caption={caption}
        onReset={() => {
          setRaced({});
          setRun(null);
          rest();
        }}
        toolbar={<span className="tabular mr-1 whitespace-nowrap text-xs font-bold text-ink-3">{speedup === 1 ? "Real time" : `${speedup}× speed`}</span>}
        controlColumns={1}
        readouts={
          <Readouts>
            <Readout label="Race clock" value={fmt(moment?.clock ?? 0, 1)} unit="s" />
            {power ? (
              <>
                <Readout label="Motor power" value={fmt(drive?.motorPower ?? 0, 3)} unit="W" />
                <Readout label="Wheel power" value={fmt(drive?.wheelPower ?? 0, 3)} unit="W" />
              </>
            ) : (
              <>
                <Readout label="Speed" value={fmt((drive?.speed ?? 0) * 100, 1)} unit="cm/s" />
                <Readout label="Load on motor" value={fmt(drive?.motorTorque ?? 0, 3)} unit="N·m" />
              </>
            )}
          </Readouts>
        }
        controls={
          <div className="flex flex-col gap-3">
            {gate && <GatePass hint={hint} done={passed} />}
            {courses.length > 1 && (
              <Segmented
                aria-label="Course"
                className="self-start"
                value={courseId}
                onChange={(id) => {
                  if (phase === "running") return;
                  setCourseId(id);
                  rest();
                }}
                options={courses.map((id) => ({ value: id, label: COURSES[id].name, disabled: phase === "running" }))}
              />
            )}
            {!watch && (
              <Scoreboard
                course={course}
                ratios={ratios}
                selected={ratio}
                onSelect={(next) => {
                  setRatio(next);
                  rest();
                }}
                raced={done}
                busy={phase === "running"}
                power={power}
              />
            )}
            <CallRow line={line} right={right} options={watch ? [{ call: null, label: "Full speed" }] : options} chosen={live?.call ?? null} busy={phase === "running"} locked={lock.locked} onCall={start} />
          </div>
        }
      >
        <div ref={panes} className={cn("absolute inset-0 flex", wide ? "flex-row" : "flex-col")}>
          {gears && (
            <div className={cn("relative min-h-0 min-w-0 border-line", wide ? "basis-[36%] border-r-2" : "basis-[54%] border-b-2")}>
              <GearView ratio={ratio} turn={clock.turn} powered={phase === "running" || stalled} motorSpeed={drive?.motorSpeed ?? 0} wheelSpeed={drive?.wheelSpeed ?? 0} stacked={wide} />
            </div>
          )}
          <div className="relative min-h-0 min-w-0 flex-1">
            <CourseView course={course} distance={distance} arrived={arrived} label={label} />
          </div>
        </div>
      </Stage>
    </div>
  );
}
