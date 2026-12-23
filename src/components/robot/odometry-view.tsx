"use client";

import type { ReactNode } from "react";
import { REALISTIC, type RoverNoise } from "@/lib/sim";
import { StepMode } from "./odometry-view/step";
import { StraightMode } from "./odometry-view/straight";
import { TrackMode } from "./odometry-view/track";

export type OdometryGate =
  /** Step mode: this many moves have been played. Defaults to 1. */
  | { type: "moved"; count?: number }
  /** Track mode: a full lap has been driven with the switch off, and one with it on. */
  | { type: "tried-both" }
  /** Straight mode: the drive has been run. Track mode: every lap has been driven. */
  | { type: "ran" };

export type OdometryViewProps = {
  /**
   * "step": one move at a time, worked out by the rule of `update_pose()`.
   * "straight": a straight drive on tyres that do not match, with the distance error and the heading error shown apart.
   * "track": a distance count round the taped station loop, which stripes can set right.
   */
  mode: "step" | "straight" | "track";
  /** Step: where the rover starts: x and y in metres, heading in degrees. Defaults to [1, 0.5, 30]. */
  pose?: [x: number, y: number, heading: number];
  /** Step: how far each wheel rolls in the first move, m, from −0.10 to 0.10. Defaults to [0.1, 0.1]. */
  wheels?: [left: number, right: number];
  /**
   * Step: answers kept back until the first move has been played, for a question asked beside the widget:
   * "x" hides the share across and the new x, "y" the share up and the new y, "theta" the turn and the new heading.
   * The sliders stay where `wheels` put them until then.
   */
  hide?: ("x" | "y" | "theta")[];
  /** Straight: how far the counts say the rover drives, m. Defaults to 2. */
  distance?: number;
  /** Straight: the right tyre is larger than the left by this fraction. Defaults to 0.006 (0.6%). */
  wheelBias?: number;
  /** Track: which rover. One of the course's three realistic rovers (the default is the first), a clean one, or your own seed and imperfections. */
  rover?: "realistic-1" | "realistic-2" | "realistic-3" | "clean" | { seed?: number; noise?: RoverNoise };
  /** Track: laps in a run. Defaults to 20. */
  laps?: number;
  /** Track: where the "Reset at the stripes" switch starts. Defaults to off. */
  resets?: boolean;
  gate?: OdometryGate;
  title?: string;
  caption?: ReactNode;
};

/**
 * Dead reckoning made visible (chapter 7): where the wheel counts say the rover is, against where it is.
 *
 *   <OdometryView mode="step" wheels={[0.03, 0.05]} hide={["theta"]} gate={{ type: "moved", count: 3 }} />
 *   <OdometryView mode="straight" distance={2} />
 *   <OdometryView mode="track" gate={{ type: "tried-both" }} />
 */
export function OdometryView({ mode, pose = [1, 0.5, 30], wheels = [0.1, 0.1], hide = [], distance = 2, wheelBias = 0.006, rover = "realistic-1", laps = 20, resets = false, gate, title, caption }: OdometryViewProps) {
  if (mode === "step") {
    const start = { x: pose[0], y: pose[1], theta: (pose[2] * Math.PI) / 180 };
    const roll = (value: number): number => Math.round(Math.min(0.1, Math.max(-0.1, value)) * 100) / 100;
    const first: [number, number] = [roll(wheels[0]), roll(wheels[1])];
    return (
      <StepMode
        // A different question is a different widget: nothing of the old one's moves should carry over.
        key={JSON.stringify([pose, first, hide])}
        start={start}
        wheels={first}
        hide={hide}
        moves={gate?.type === "moved" ? (gate.count ?? 1) : 1}
        gated={gate?.type === "moved"}
        title={title ?? "One move"}
        caption={caption}
      />
    );
  }
  if (mode === "straight") {
    return <StraightMode key={`${distance}|${wheelBias}`} distance={distance} wheelBias={wheelBias} gated={gate?.type === "ran"} title={title ?? "Two errors"} caption={caption} />;
  }
  const chosen =
    rover === "clean"
      ? { seed: 1, noise: {} }
      : typeof rover === "string"
        ? REALISTIC[Number(rover.slice(-1)) - 1]
        : { seed: rover.seed ?? 1, noise: rover.noise ?? {} };
  return (
    <TrackMode
      key={JSON.stringify([chosen, laps, resets])}
      rover={{ seed: chosen.seed, noise: chosen.noise }}
      laps={Math.max(1, Math.round(laps))}
      resets={resets}
      gate={gate?.type === "tried-both" ? "tried-both" : gate?.type === "ran" ? "ran" : null}
      title={title ?? "Station loop"}
      caption={caption}
    />
  );
}
