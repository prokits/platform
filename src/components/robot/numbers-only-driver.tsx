"use client";

import { Check, Eye } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useGate } from "@/components/lesson";
import { Readout, Readouts, Stage, StageBadge, useConst } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import type { SceneInput } from "@/lib/python/types";
import { type Rover, wheelsToTwist } from "@/lib/sim";
import { DrivePad, useDriveInput } from "./drive-pad";
import { type DriveWatch, createDriveWatch, observe } from "./drive-watch";
import { FloorBars, headingDegrees } from "./readings";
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

type Reading = { key: string; label: string; value: ReactNode; big: ReactNode; unit?: string; alert?: boolean; tone?: "cyan" | "red" };

function readingsFor(rows: NumbersRow[], rover: Rover, watch: DriveWatch): Reading[] {
  return rows.flatMap((row): Reading[] => {
    switch (row) {
      case "range": {
        const text = fmt(watch.range, 2);
        return [{ key: row, label: "Distance ahead", value: text, big: text, unit: "m", tone: "cyan" }];
      }
      case "bumper": {
        const text = rover.bumper ? "Pressed" : "Not pressed";
        return [{ key: row, label: "Bumper", value: text, big: text, alert: rover.bumper, tone: rover.bumper ? "red" : undefined }];
      }
      case "line":
        return [{ key: row, label: "Floor brightness", value: <FloorBars values={watch.line} />, big: <FloorBars values={watch.line} size="lg" /> }];
      case "encoders": {
        const [left, right] = rover.encoders();
        return [
          { key: "ticks-left", label: "Left wheel ticks", value: String(left), big: String(left) },
          { key: "ticks-right", label: "Right wheel ticks", value: String(right), big: String(right) },
        ];
      }
      case "heading": {
        const text = headingDegrees(rover.heading());
        return [{ key: row, label: "Heading", value: text, big: text, unit: "°" }];
      }
      case "speed": {
        const text = fmt(wheelsToTwist(rover.left, rover.right, rover.params.wheelBase).v, 2);
        return [{ key: row, label: "Speed", value: text, big: text, unit: "m/s" }];
      }
    }
  });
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

function NumbersOnlyDriverInner({ scene: sceneInput, rows, revealAfter = 180, gate, badge, hint, jog, label }: NumbersOnlyDriverProps) {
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

  return (
    <div ref={frame}>
      {gate && <LessonGate passed={passed} hint={hint ?? defaultHint(gate)} />}
      <Stage
        aspect={16 / 10}
        aspectMobile={revealed ? 1.25 : 1}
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
            {passed && badge && (
              <StageBadge tone="green">
                <Check className="size-4" strokeWidth={2.5} /> {badge}
              </StageBadge>
            )}
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col gap-3 p-3.5 sm:gap-4 sm:p-6">
            <p className="text-balance px-10 text-center text-[0.9375rem] font-bold leading-snug text-ink sm:text-lg">You can&rsquo;t see the room. Neither can the rover.</p>
            <dl className={cn("grid min-h-0 flex-1 grid-cols-2 gap-2 sm:gap-3", readings.length > 4 && "sm:grid-cols-3")}>
              {readings.map((r) => (
                <div
                  key={r.key}
                  className={cn(
                    "flex min-w-0 flex-col justify-between gap-1 rounded-lg border-2 bg-surface px-3 py-2 sm:px-4 sm:py-3",
                    r.alert ? "border-red" : "border-line",
                  )}
                >
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-ink-3 sm:text-sm">
                    {r.tone && <span className={cn("size-2 shrink-0 rounded-full", r.tone === "red" ? "bg-red" : "bg-cyan")} />}
                    <span className="truncate">{r.label}</span>
                  </dt>
                  <dd className={cn("tabular text-xl font-bold leading-none sm:text-3xl", r.alert ? "text-red" : "text-ink")}>
                    {r.big}
                    {r.unit && <span className="ml-1 text-sm font-medium text-ink-3 sm:text-base">{r.unit}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Stage>
    </div>
  );
}
