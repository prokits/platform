/** The logic of an H-bridge: four switches round a motor, and what each combination does. No React in here. */

export type SwitchId = "upperLeft" | "upperRight" | "lowerLeft" | "lowerRight";
export type Switches = Record<SwitchId, boolean>;

export const ALL_OPEN: Switches = { upperLeft: false, upperRight: false, lowerLeft: false, lowerRight: false };

export const SWITCH_NAMES: Record<SwitchId, string> = {
  upperLeft: "Upper left switch",
  upperRight: "Upper right switch",
  lowerLeft: "Lower left switch",
  lowerRight: "Lower right switch",
};

/**
 * What the bridge is doing.
 * "forward" and "reverse": current runs through the motor, one way or the other.
 * "brake": both ends of the motor are joined to the same rail. "short": the battery is joined straight across.
 * "idle": no circuit is complete.
 */
export type BridgeState = "idle" | "forward" | "reverse" | "brake" | "short";

export function bridgeState(s: Switches): BridgeState {
  if ((s.upperLeft && s.lowerLeft) || (s.upperRight && s.lowerRight)) return "short";
  if (s.upperLeft && s.lowerRight) return "forward";
  if (s.upperRight && s.lowerLeft) return "reverse";
  if ((s.lowerLeft && s.lowerRight) || (s.upperLeft && s.upperRight)) return "brake";
  return "idle";
}

/** Which side the battery is shorted through. Only meaningful in the "short" state. */
export function shortedSide(s: Switches): "left" | "right" {
  return s.upperLeft && s.lowerLeft ? "left" : "right";
}

/** Which rail a braking motor's ends are joined by. Only meaningful in the "brake" state. */
export function brakeRail(s: Switches): "upper" | "lower" {
  return s.lowerLeft && s.lowerRight ? "lower" : "upper";
}

export const BRIDGE_STATUS: Record<BridgeState, string> = {
  idle: "",
  forward: "Forward",
  reverse: "Reverse",
  brake: "Braking",
  short: "Short circuit",
};

/** One sentence about what is happening, for the line under the picture. */
export function bridgeLine(s: Switches, turning: boolean): string {
  const closed = Object.values(s).filter(Boolean).length;
  switch (bridgeState(s)) {
    case "forward":
      return "Current runs through the motor from left to right. It spins one way.";
    case "reverse":
      return "Current runs through the motor from right to left. It spins the other way.";
    case "brake":
      return "Both ends of the motor are joined together. It brakes.";
    case "short":
      return "This connects the battery straight across. Real drivers make this impossible.";
    default:
      if (closed === 0) return turning ? "Every switch is open. Nothing drives the motor, so it coasts." : "Every switch is open. Tap two switches to make a path through the motor.";
      return "One closed switch makes no path from the top of the battery to the bottom. Close a second.";
  }
}

/** Seconds to cover 63% of a change in speed: driven, braked, and left to coast. */
const DRIVE_LAG = 0.25;
const BRAKE_LAG = 0.06;
const COAST_LAG = 0.9;
/** Shaft speed when driven, rad/s. Slow enough to see which way it turns. */
export const BRIDGE_SPEED = 5;

/** The motor in the picture: its mark turns one way or the other, stops fast when braked and slowly when let go. */
export class BridgeMotor {
  angle = 0;
  speed = 0;

  step(state: BridgeState, dt: number): void {
    const target = state === "forward" ? BRIDGE_SPEED : state === "reverse" ? -BRIDGE_SPEED : 0;
    const lag = target !== 0 ? DRIVE_LAG : state === "brake" ? BRAKE_LAG : COAST_LAG;
    const decay = Math.exp(-dt / lag);
    this.angle += target * dt + (this.speed - target) * lag * (1 - decay);
    this.speed = target + (this.speed - target) * decay;
    if (Math.abs(this.speed) < 0.02 && target === 0) this.speed = 0;
  }

  get turning(): boolean {
    return Math.abs(this.speed) > 0.3;
  }

  rest(): void {
    this.speed = 0;
  }
}
