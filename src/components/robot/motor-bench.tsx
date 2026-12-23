"use client";

import { LoadBench } from "./motor-bench/load";
import { ServoBench } from "./motor-bench/servo";
import { SpeedBench } from "./motor-bench/speed";

export type MotorBenchGate =
  /** Speed mode: the motor has been stepped once with the package off and once with it on. */
  | { type: "stepped-both" }
  /** Load mode: the mass is left within `within` grams of the stall mass, with the motor on and stalled. */
  | { type: "found-stall"; within: number }
  /** Servo mode: the horn has been dragged at least `degrees` from the setpoint and let go. */
  | { type: "dragged"; degrees: number };

export type MotorBenchProps = {
  /** "speed": what a command really does over time. "load": the torque and speed trade. "servo": a motor that holds an angle. */
  mode: "speed" | "load" | "servo";
  /** Speed mode: show the "Package load" switch (a flywheel on the shaft, and the package's drag). */
  payloadSwitch?: boolean;
  /** Speed mode: show a "Step to 50%" button for this fraction of full command, 0 to 1. */
  stepButton?: number;
  /** Speed mode: mark where a step reaches 63% of its final speed, with the time it took (the motor's lag). */
  lagMarker?: boolean;
  /** Speed mode: seconds of history on the plot. Defaults to 3. */
  timeWindow?: number;
  /** Load mode: a voltage slider between these two values, for example [3, 6]. Absent: fixed at 6 V. */
  voltageSlider?: [number, number];
  /** Load mode: lightest and heaviest hanging mass, g. Defaults to [0, 600], in steps of 10. */
  massRange?: [number, number];
  /** Load mode: name the two ends of the line, "No-load speed" and "Stall torque". */
  lineLabels?: boolean;
  /** Holds Continue until the learner has done the thing this mode is for. A gate for another mode is ignored. */
  gate?: MotorBenchGate;
  /** The name in the stage's strip. Defaults to "Test stand", or "Servo" in servo mode. */
  title?: string;
  /** One line under the stage. */
  caption?: string;
};

const DEFAULT_MASSES: [number, number] = [0, 600];

/**
 * One of the rover's wheel motors on a test stand, in three set-ups.
 *
 *   <MotorBench mode="speed" payloadSwitch stepButton={0.5} gate={{ type: "stepped-both" }} />
 *   <MotorBench mode="load" gate={{ type: "found-stall", within: 10 }} />
 *   <MotorBench mode="servo" gate={{ type: "dragged", degrees: 20 }} />
 *
 * The motor is the one in src/lib/sim/bench-motor.ts, stepped at 1/100 s: 2.5 rad/s per volt up to 6 V, a lag of
 * 0.03 s (0.10 s with the package), stalled by 0.10 N·m, and as a servo pushing back with 0.5 V per degree of error.
 */
export function MotorBench({ mode, payloadSwitch = false, stepButton, lagMarker = false, timeWindow = 3, voltageSlider, massRange = DEFAULT_MASSES, lineLabels = false, gate, title, caption }: MotorBenchProps) {
  if (mode === "load") {
    const within = gate?.type === "found-stall" ? gate.within : null;
    // A new range or gate is a new experiment, so the bench starts again.
    return <LoadBench key={`${massRange.join("-")}-${within}`} voltageSlider={voltageSlider} massRange={massRange} within={within} lineLabels={lineLabels} title={title ?? "Test stand"} caption={caption} />;
  }
  if (mode === "servo") {
    return <ServoBench degrees={gate?.type === "dragged" ? gate.degrees : null} title={title ?? "Servo"} caption={caption} />;
  }
  return <SpeedBench key={timeWindow} payloadSwitch={payloadSwitch} stepButton={stepButton} gate={gate?.type === "stepped-both"} lagMarker={lagMarker} timeWindow={timeWindow} title={title ?? "Test stand"} caption={caption} />;
}
