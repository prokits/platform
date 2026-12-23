/**
 * The seam between the code lab and a real robot.
 *
 * `RobotAdapter` is everything the code lab needs from a robot, with no opinion about how the robot
 * is reached (USB serial, Bluetooth, WebSocket, or nothing at all). The device link lives elsewhere
 * (`src/lib/hardware`); this file must not import it. To plug a real robot in, wrap it in an object
 * with these methods and pass it to `<CodeLab hardware={adapter}>`.
 *
 * `createMockRobot` is a stand-in that behaves like a robot on the other end of a link: it moves in
 * real time, reports telemetry, and stops by itself when commands stop arriving.
 */
import { DEFAULT_ROVER, Rover, type RoverParams, type World, room } from "@/lib/sim";
import type { RobotCapabilities, RobotConstants, RobotTelemetry } from "./types";

export type RobotInfo = {
  /** Shown next to "Robot" in the lab. */
  name?: string;
  constants: RobotConstants;
  capabilities: RobotCapabilities;
};

export interface RobotAdapter {
  /**
   * A program is about to start. Return the robot's spec sheet and optional parts.
   * From here on encoder counts and heading must read zero-based (the API says "since the program started").
   * Throw an Error with a message a learner can read when there is nothing to run on ("No robot is connected.").
   */
  begin(): RobotInfo | Promise<RobotInfo>;
  /** The program is over, for any reason. Leave the robot stopped. Safe to call more than once. */
  end(): void;
  /** Wheel commands as a fraction of full speed, each -1..1. Latched: the code lab re-sends them while a program runs. */
  wheels(left: number, right: number): void;
  /** Same as wheels(0, 0). */
  stop(): void;
  led(r: number, g: number, b: number): void | Promise<void>;
  beep(hz: number, seconds: number): void | Promise<void>;
  /** The latest readings, or null before the first one arrives. Called about 50 times a second, so keep it cheap. */
  telemetry(): RobotTelemetry | null;
  /** Optional. Tell the code lab the run must end now: the stop button on the robot was pressed, or the link dropped. */
  onAbort?(listener: (reason: string) => void): () => void;
}

/** How often the page re-sends the latched wheel command, ms. Well inside the firmware's 500 ms watchdog. */
export const KEEPALIVE_MS = 150;
/** How often telemetry is forwarded to the running program, ms. */
export const TELEMETRY_MS = 20;

const FULL: RobotCapabilities = { encoders: true, line: 4, bumper: true, heading: true, led: true, beep: true, scan: 0 };

const MOCK_WORLD: World = {
  bounds: room(3, 2),
  obstacles: [{ kind: "rect", x: 1.2, y: 0, w: 0.2, h: 1.2 }],
  start: { x: -1, y: 0, theta: 0 },
};

export type MockRobot = RobotAdapter & {
  /** Every command the robot received, oldest first: for tests and demos. */
  readonly log: { t: number; op: string; args: number[] }[];
  /** Where the pretend robot is. A real robot cannot tell you this. */
  readonly rover: Rover;
};

/**
 * A pretend robot for development and tests. It runs the same physics as the simulator, but in real
 * time on the page, and it only ever tells the program what a real robot could: sensor readings.
 */
export function createMockRobot(options: { world?: World; capabilities?: Partial<RobotCapabilities>; params?: Partial<RoverParams>; name?: string } = {}): MockRobot {
  const capabilities: RobotCapabilities = { ...FULL, ...(options.capabilities ?? {}) };
  const world = options.world ?? MOCK_WORLD;
  let rover = new Rover(world, options.params ?? {});
  const log: MockRobot["log"] = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let last = 0;
  let lastCommand = 0;
  let zeroTicks: [number, number] = [0, 0];
  let zeroHeading = 0;
  let started = 0;

  const tick = () => {
    const t = performance.now();
    // Firmware watchdog: no command for 500 ms means stop.
    if (t - lastCommand > 500) rover.stop();
    let dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    while (dt > 1e-6) {
      const h = Math.min(dt, 0.01);
      rover.step(h);
      dt -= h;
    }
  };

  const record = (op: string, args: number[]) => log.push({ t: (performance.now() - started) / 1000, op, args });

  const adapter: MockRobot = {
    log,
    get rover() {
      return rover;
    },
    begin() {
      adapter.end();
      rover = new Rover(world, options.params ?? {});
      log.length = 0;
      started = performance.now();
      last = started;
      lastCommand = started;
      zeroTicks = rover.encoders();
      zeroHeading = rover.heading();
      timer = setInterval(tick, 10);
      const p = { ...DEFAULT_ROVER, ...(options.params ?? {}) };
      return {
        name: options.name ?? "Mock robot",
        constants: { WHEEL_BASE: p.wheelBase, WHEEL_RADIUS: p.wheelRadius, TICKS_PER_REV: p.ticksPerRev, MAX_SPEED: p.maxWheelSpeed, RANGE_MAX: p.rangeMax },
        capabilities,
      };
    },
    end() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      rover.stop();
      rover.left = 0;
      rover.right = 0;
    },
    wheels(left, right) {
      lastCommand = performance.now();
      const previous = log[log.length - 1];
      // Keep-alive repeats of the same command are not worth logging.
      if (!previous || previous.op !== "wheels" || previous.args[0] !== left || previous.args[1] !== right) record("wheels", [left, right]);
      rover.setWheels(left, right);
    },
    stop() {
      adapter.wheels(0, 0);
    },
    led(r, g, b) {
      record("led", [r, g, b]);
    },
    beep(hz, seconds) {
      record("beep", [hz, seconds]);
    },
    telemetry() {
      const ticks = rover.encoders();
      return {
        range: rover.range(),
        line: capabilities.line > 0 ? rover.line().slice(0, capabilities.line) : null,
        encoders: capabilities.encoders ? [ticks[0] - zeroTicks[0], ticks[1] - zeroTicks[1]] : null,
        bumper: capabilities.bumper ? rover.bumper : null,
        heading: capabilities.heading ? rover.heading() - zeroHeading : null,
        scan: capabilities.scan > 0 ? rover.scan(capabilities.scan) : null,
      };
    },
  };
  return adapter;
}
