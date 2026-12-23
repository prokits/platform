"use client";

import { Eye } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useGate } from "@/components/lesson";
import { Readout, Readouts, Stage, useConst } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import type { SceneInput } from "@/lib/python/types";
import { type Rover, wheelsToTwist } from "@/lib/sim";
import { DrivePad, useDriveInput } from "./drive-pad";
import { type DriveWatch, createDriveWatch, observe } from "./drive-watch";
import { FloorSensors, headingDegrees } from "./readings";
import { RoverRoom } from "./rover-room";
import { roverScene, sceneKey } from "./scene";
import { useOnScreen } from "./use-on-screen";
import { SIM_DT, useRoverSim } from "./use-rover-sim";

export type NumbersRow = "range" | "bumper" | "line" | "encoders" | "heading" | "speed";

export type NumbersGate =
  /** Standing still with at least `sensors` floor readings under `below`. */
  | { type: "stopped-on-dark"; sensors: number; below: number }
  /** The rover's centre has been inside the goal. */
  | { type: "reach"; goal: string }
  /** The rover has touched something. */
  | { type: "contact" };

export type NumbersOnlyDriverProps = {
  /** The room: a scene name ("dark-room") or a scene object, the same as a code lab takes. */
  scene: SceneInput;
  /** Which sensor readings the dashboard shows, in this order. */
  rows: NumbersRow[];
  /** Seconds of driving before "Give up and show me" appears. Defaults to 180. */
  revealAfter?: number;
  /** Hold the lesson's Continue button until this has happened. The room is shown when it does. */
  gate?: NumbersGate;
  /** Shown on the stage once the gate has been met. */
  badge?: string;
  /** Shown on the lesson bar while the gate is closed. A sensible one is written for you. */
  hint?: string;
  /** Wheel commands for the keys, and the most the stick can ask for. */
  jog?: { forward?: number; spin?: number };
  /** Show, beside each reading's name, the call that reads it in a program: `robot.range()`. */
  codeNames?: boolean;
  /** What the revealed room shows, for people who cannot see it. */
  label?: string;
};

function gateHolds(gate: NumbersGate, rover: Rover, watch: DriveWatch): boolean {
  switch (gate.type) {
    case "stopped-on-dark":

      return watch.still >= 0.5 && watch.line.filter((v) => v < gate.below).length >= gate.sensors;
    case "reach":
      return rover.reached.has(gate.goal);
    case "contact":
      return watch.touches > 0;
  }
}

function defaultHint(gate: NumbersGate): string {
  switch (gate.type) {
    case "stopped-on-dark":
      return "Find the dark patch of floor and stop the rover on it.";
    case "reach":
      return "Drive the rover to the goal.";
    case "contact":
      return "Drive until the bumper is pressed.";
  }
}

function LessonGate({ passed, hint }: { passed: boolean; hint: string }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (passed) gate.pass();
  }, [passed, gate]);
  return null;
}

/** Time spent driving, across resets: it decides when the way out is offered. */
class DriveClock {
  driven = 0;
  offered = false;
  passed = false;
  add(dt: number): void {
    this.driven += dt;
  }
  offer(): void {
    this.offered = true;
  }
  pass(): void {
    this.passed = true;
  }
}

type Reading = { key: string; label: string; value: ReactNode; big: ReactNode; unit?: string; alert?: boolean; tone?: "cyan" | "red"; gauge?: number; /** The call that reads this in a program. */ code?: string };

function readingsFor(rows: NumbersRow[], rover: Rover, watch: DriveWatch): Reading[] {
  return rows.flatMap((row): Reading[] => {
    switch (row) {
      case "range": {
        const text = fmt(watch.range, 2);
        return [{ key: row, label: "Distance ahead", value: text, big: text, unit: "m", tone: "cyan", gauge: watch.range / rover.params.rangeMax, code: "robot.range()" }];
      }
      case "bumper": {
        const text = rover.bumper ? "Pressed" : "Not pressed";
        return [{ key: row, label: "Bumper", value: text, big: text, alert: rover.bumper, tone: rover.bumper ? "red" : undefined, code: "robot.bumper()" }];
      }
      case "line":
        return [{ key: row, label: "Floor brightness", value: <FloorSensors values={watch.line} />, big: <FloorSensors values={watch.line} size="lg" numbers onPanel />, code: "robot.line()" }];
      case "encoders": {
        const [left, right] = rover.encoders();
        return [
          { key: "ticks-left", label: "Left wheel ticks", value: String(left), big: String(left), code: "robot.encoders()" },
          { key: "ticks-right", label: "Right wheel ticks", value: String(right), big: String(right), code: "robot.encoders()" },
        ];
      }
      case "heading": {
        const text = headingDegrees(rover.heading());
        return [{ key: row, label: "Heading", value: text, big: text, unit: "°", code: "robot.heading()" }];
      }
      case "speed": {
        const text = fmt(wheelsToTwist(rover.left, rover.right, rover.params.wheelBase).v, 2);
        return [{ key: row, label: "Speed", value: text, big: text, unit: "m/s" }];
      }
    }
  });
}

/** One instrument on the dark panel: a label, a large reading, and a bar under it when the reading has a range. */
function Instrument({ reading, className, code = false }: { reading: Reading; className?: string; code?: boolean }) {
  const text = typeof reading.big === "string";
  return (
    <div className={cn("flex min-h-[5.25rem] min-w-0 flex-col justify-between gap-2 rounded-lg border-[1.5px] bg-panel-raised px-3 py-2.5 sm:min-h-28 sm:px-4 sm:py-3.5", reading.alert ? "border-panel-red" : "border-panel-line", className)}>
      <dt className="min-w-0 text-xs font-semibold text-panel-ink-2 sm:text-sm">
        <span className="flex items-center gap-1.5">
          {reading.tone && <span className={cn("size-2 shrink-0 rounded-full", reading.tone === "red" ? "bg-panel-red" : "bg-panel-cyan")} />}
          <span className="truncate">{reading.label}</span>
        </span>
        {/* how a program reads this number */}
        {code && reading.code && <span className="mt-0.5 block truncate font-mono text-[0.6875rem] font-medium opacity-70 sm:text-xs">{reading.code}</span>}
      </dt>
      <dd className="min-w-0">
        <span className={cn("tabular block truncate font-bold leading-none", text ? (String(reading.big).length > 8 ? "text-lg sm:text-2xl" : "text-2xl sm:text-4xl") : "", reading.alert ? "text-panel-red" : "text-panel-ink")}>
          {reading.big}
          {reading.unit && <span className="ml-1 text-sm font-medium text-panel-ink-2 sm:text-lg">{reading.unit}</span>}
        </span>
        {reading.gauge !== undefined && (
          <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-panel-line sm:mt-3">
            <span className="block h-full origin-left rounded-full bg-panel-cyan" style={{ transform: `scaleX(${Math.min(1, Math.max(0, reading.gauge)).toFixed(3)})` }} />
          </span>
        )}
      </dd>
    </div>
  );
}

/**
 * Drive the rover with the room hidden, seeing only what its sensors report. When the learner finds what
 * they were sent for, or gives up, the room appears with the path they took drawn on it.
 *
 *   <NumbersOnlyDriver
 *     scene="dark-room"
 *     rows={["range", "bumper", "line", "encoders"]}
 *     gate={{ type: "stopped-on-dark", sensors: 3, below: 0.3 }}
 *   />
 */
export function NumbersOnlyDriver(props: NumbersOnlyDriverProps) {
  return <NumbersOnlyDriverInner key={sceneKey(props.scene)} {...props} />;
}

function NumbersOnlyDriverInner({ scene: sceneInput, rows, revealAfter = 180, gate, badge, hint, jog, codeNames = false, label }: NumbersOnlyDriverProps) {
  const sceneId = sceneKey(sceneInput);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the key stands for the scene's value
  const scene = useMemo(() => roverScene(sceneInput), [sceneId]);
  const [frame, onScreen] = useOnScreen();
  const drive = useDriveInput(jog);
  const [revealed, setRevealed] = useState(false);
  const [passed, setPassed] = useState(false);
  const [offerReveal, setOfferReveal] = useState(false);

  const watches = useConst(() => new WeakMap<Rover, DriveWatch>());
  const watchOf = (rover: Rover): DriveWatch => {
    let watch = watches.get(rover);
    if (!watch) {
      watch = createDriveWatch(rover);
      watches.set(rover, watch);
    }
    return watch;
  };
  const clock = useConst(() => new DriveClock());

  const sim = useRoverSim({
    world: scene.world,
    params: scene.rover,
    noise: scene.noise,
    running: onScreen,
    controller: (robot) => {
      const c = drive.wheels();
      robot.setWheels(c.left, c.right);
    },
    onStep: (robot) => {
      const watch = watchOf(robot);
      observe(watch, robot, SIM_DT);
      if (drive.active()) clock.add(SIM_DT);
      if (!clock.offered && clock.driven >= revealAfter) {
        clock.offer();
        setOfferReveal(true);
      }
      if (gate && !clock.passed && gateHolds(gate, robot, watch)) {
        clock.pass();
        setPassed(true);
        setRevealed(true);
      }
    },
  });
  const { rover } = sim;
  const readings = readingsFor(rows, rover, watchOf(rover));
  const wide = readings.length > 4;
  const bounds = scene.world.bounds;
  const shape = scene.view ? (scene.view.x[1] - scene.view.x[0]) / (scene.view.y[1] - scene.view.y[0]) : (bounds.maxX - bounds.minX) / (bounds.maxY - bounds.minY);

  return (
    <div ref={frame}>
      {gate && <LessonGate passed={passed} hint={hint ?? defaultHint(gate)} />}
      <Stage
        aspect={revealed ? shape : "auto"}
        aspectMobile={revealed ? Math.min(shape, 1.7) : undefined}
        backdrop={revealed ? "scene" : "panel"}
        title={revealed ? "The room you were in" : "Sensors only"}
        status={revealed && passed && badge ? { tone: "green", text: badge } : null}
        onReset={sim.reset}
        controlColumns={1}
        readouts={
          revealed ? (
            <Readouts>
              {readings.map((r) => (
                <Readout key={r.key} label={r.label} value={r.value} unit={r.unit} tone={r.tone} />
              ))}
            </Readouts>
          ) : undefined
        }
        controls={
          <>
            <DrivePad input={drive} />
            {!revealed && offerReveal && (
              <div className="rise-enter flex justify-center sm:col-span-full">
                <Button variant="ghost" size="sm" onClick={() => setRevealed(true)}>
                  <Eye className="size-4" strokeWidth={2} /> Give up and show me
                </Button>
              </div>
            )}
          </>
        }
      >
        {revealed ? (
          <div className="absolute inset-0 opacity-100 transition-opacity duration-500 ease-out starting:opacity-0">
            <RoverRoom
              sim={sim}
              grid={scene.grid ?? 0.1}
              view={scene.view}
              beam={rows.includes("range")}
              range={watchOf(rover).range}
              lineSensors={rows.includes("line")}
              label={label ?? `${scene.title}: the room the rover was in, seen from above, with the path it took.`}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3.5 p-3.5 sm:gap-5 sm:p-6">
            <p className="text-balance text-center font-display text-[1.0625rem] font-bold leading-snug text-panel-ink sm:text-[1.375rem]">You can&rsquo;t see the room. Neither can the rover.</p>
            <dl className={cn("grid grid-cols-2 gap-2 sm:gap-3", wide && "sm:grid-cols-3")}>
              {readings.map((r, i) => (
                // The first reading takes two columns whenever that fills the last row.
                <Instrument key={r.key} reading={r} code={codeNames} className={cn(i === 0 && readings.length % 2 === 1 && "col-span-2", i === 0 && wide && (readings.length % 3 === 2 ? "sm:col-span-2" : "sm:col-span-1"))} />
              ))}
            </dl>
          </div>
        )}
      </Stage>
    </div>
  );
}
