import type { DeviceLink } from "./link";
import type { Capabilities, DeviceInfo } from "./protocol";

/** An error meant to be shown to the learner as a Python exception, word for word. */
export class RobotApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RobotApiError";
  }
}

/** The robot's spec sheet under the names the learner-facing API uses (docs/authoring/robot-api.md). */
export type RobotConstants = {
  WHEEL_BASE: number;
  WHEEL_RADIUS: number;
  TICKS_PER_REV: number;
  MAX_SPEED: number;
  RANGE_MAX: number;
};

export type RobotMethod =
  | "wheels"
  | "drive"
  | "stop"
  | "led"
  | "beep"
  | "range"
  | "line"
  | "encoders"
  | "bumper"
  | "heading"
  | "scan"
  | "pose";

export type AbortReason = "estop" | "lost";

const num = (value: unknown, fallback?: number): number => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value === undefined && fallback !== undefined) return fallback;
  throw new RobotApiError("Expected a number.");
};

/**
 * The learner-facing `robot` object, backed by a real robot.
 *
 * This is the piece the code lab talks to: it has the exact methods of docs/authoring/robot-api.md,
 * with the same meanings as the simulator, and it raises the errors a learner should read. It is
 * synchronous where the API is (sensor reads return the latest telemetry and take no time), so a
 * worker can mirror it with plain messages: post `{ method, args }`, run `call(method, args)` on the
 * page, post the result back.
 *
 * Call `begin()` when a program starts and `end()` when it finishes, however it finishes.
 */
export class HardwareRobot {
  private link: DeviceLink;
  private release: (() => void) | null = null;
  private unsubscribe: (() => void) | null = null;
  private encoderZero: readonly [number, number] = [0, 0];
  private headingZero = 0;
  private zeroed = false;
  private abortListeners = new Set<(reason: AbortReason) => void>();

  constructor(link: DeviceLink) {
    this.link = link;
  }

  /** The connected robot's constants. Throws when nothing is connected. */
  constants(): RobotConstants {
    const info = this.info();
    return {
      WHEEL_BASE: info.wheelBase,
      WHEEL_RADIUS: info.wheelRadius,
      TICKS_PER_REV: info.ticksPerRev,
      MAX_SPEED: info.maxSpeed,
      RANGE_MAX: info.rangeMax,
    };
  }

  /** The robot's optional parts, for a UI that wants to warn before a program runs. */
  capabilities(): Capabilities {
    return this.info().caps;
  }

  /**
   * Start of a program: take hold of the robot so its watchdog is fed, and make encoder counts and
   * heading read zero from here. Returns the constants.
   */
  begin(): RobotConstants {
    const constants = this.constants();
    this.end();
    this.release = this.link.hold();
    this.zeroed = false;
    this.captureZero();
    this.unsubscribe = this.link.subscribe((event) => {
      if (event.type === "estop") this.abort("estop");
      else if (event.type === "status" && event.status.state !== "connected") this.abort("lost");
      else if (event.type === "telemetry" && !this.zeroed) this.captureZero();
    });
    return constants;
  }

  /** End of a program, for any reason: stop the robot and let go of it. Safe to call twice. */
  end(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    const release = this.release;
    this.release = null;
    release?.();
  }

  /** Be told when the program must stop because the learner hit Stop or the connection dropped. */
  onAbort(listener: (reason: AbortReason) => void): () => void {
    this.abortListeners.add(listener);
    return () => {
      this.abortListeners.delete(listener);
    };
  }

  private abort(reason: AbortReason): void {
    for (const listener of [...this.abortListeners]) listener(reason);
  }

  private captureZero(): void {
    const telemetry = this.link.telemetry;
    if (!telemetry) return;
    this.encoderZero = telemetry.encoders ?? [0, 0];
    this.headingZero = telemetry.heading ?? 0;
    this.zeroed = true;
  }

  private info(): DeviceInfo {
    const info = this.link.info;
    if (!info || !this.link.connected) {
      const lost = this.link.status.state === "lost";
      throw new RobotApiError(lost ? "The connection to the robot was lost." : "No robot is connected.");
    }
    return info;
  }

  private reading() {
    this.info();
    const telemetry = this.link.telemetry;
    if (!telemetry) throw new RobotApiError("The robot has not sent any readings yet. Wait a moment and try again.");
    return telemetry;
  }

  /* --------------------------------- acting --------------------------------- */

  wheels(left: number, right: number): void {
    this.info();
    this.link.wheels(left, right);
  }

  drive(v: number, w: number): void {
    this.info();
    this.link.drive(v, w);
  }

  stop(): void {
    this.info();
    this.link.wheels(0, 0);
  }

  /** Resolves when the robot has confirmed. A program does not need to wait for it. */
  async led(r: number, g: number, b: number): Promise<void> {
    if (!this.info().caps.led) throw new RobotApiError("This robot has no LED.");
    await this.link.led(r, g, b).catch(() => undefined);
  }

  async beep(hz = 880, seconds = 0.1): Promise<void> {
    if (!this.info().caps.beep) throw new RobotApiError("This robot has no buzzer.");
    await this.link.beep(hz, seconds).catch(() => undefined);
  }

  /* --------------------------------- sensing -------------------------------- */

  range(): number {
    const { range } = this.reading();
    if (range === null) throw new RobotApiError("This robot has no distance sensor.");
    return range;
  }

  line(): number[] {
    if (this.info().caps.line === 0) throw new RobotApiError("This robot has no line sensor.");
    const { line } = this.reading();
    if (!line) throw new RobotApiError("The line sensor has not sent a reading yet.");
    return [...line];
  }

  encoders(): [number, number] {
    if (!this.info().caps.encoders) throw new RobotApiError("This robot has no wheel encoders.");
    const { encoders } = this.reading();
    if (!encoders) throw new RobotApiError("The encoders have not sent a reading yet.");
    return [encoders[0] - this.encoderZero[0], encoders[1] - this.encoderZero[1]];
  }

  bumper(): boolean {
    if (!this.info().caps.bumper) throw new RobotApiError("This robot has no bumper.");
    return this.reading().bumper ?? false;
  }

  heading(): number {
    if (!this.info().caps.heading) throw new RobotApiError("This robot has no gyro.");
    const { heading } = this.reading();
    if (heading === null) throw new RobotApiError("The gyro has not sent a reading yet.");
    return heading - this.headingZero;
  }

  scan(): number[] {
    if (this.info().caps.scan === 0) throw new RobotApiError("This robot has no 360° scanner.");
    const { scan } = this.reading();
    if (!scan) throw new RobotApiError("The scanner has not finished its first sweep yet.");
    return [...scan];
  }

  pose(): never {
    throw new RobotApiError("A real robot does not know where it is. robot.pose() only works in the simulator.");
  }

  /**
   * Run one API call by name, for message passing from a worker. Sensor reads and wheel commands
   * return at once; `led` and `beep` return a promise you may ignore.
   */
  call(method: RobotMethod, args: readonly unknown[] = []): unknown {
    switch (method) {
      case "wheels":
        return this.wheels(num(args[0]), num(args[1]));
      case "drive":
        return this.drive(num(args[0]), num(args[1]));
      case "stop":
        return this.stop();
      case "led":
        return this.led(num(args[0]), num(args[1]), num(args[2]));
      case "beep":
        return this.beep(num(args[0], 880), num(args[1], 0.1));
      case "range":
        return this.range();
      case "line":
        return this.line();
      case "encoders":
        return this.encoders();
      case "bumper":
        return this.bumper();
      case "heading":
        return this.heading();
      case "scan":
        return this.scan();
      case "pose":
        return this.pose();
      default:
        throw new RobotApiError(`robot.${String(method)} does not exist.`);
    }
  }
}
