import type { Pose } from "@/lib/sim/diffdrive";
import { createRng, type Rng } from "@/lib/sim/rng";
import { DEFAULT_ROVER, Rover, type RoverNoise, type RoverParams } from "@/lib/sim/rover";
import { type World, room } from "@/lib/sim/world";
import { LinkError } from "./errors";
import {
  type Command,
  type DeviceInfo,
  ERROR,
  LINK_VERSION,
  LineSplitter,
  MAX_COMMAND_LENGTH,
  SCAN_CHUNK,
  WATCHDOG_MS,
  formatError,
  formatEvent,
  formatHello,
  formatOk,
  formatScan,
  formatTelemetry,
  parseCommand,
  toBytes,
  withChecksum,
} from "./protocol";
import type { Transport, TransportEvents } from "./transport";

/**
 * A small room for the virtual rover: four walls, a loop of dark tape to follow, a can in the
 * middle and a box in one corner to point the range sensor at.
 */
export function createDemoWorld(): World {
  const loop: { x: number; y: number }[] = [];
  const half = 0.55;
  const radius = 0.35;
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * Math.PI;
    loop.push({ x: half + radius * Math.cos(a), y: radius * Math.sin(a) });
  }
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI / 2 + (i / steps) * Math.PI;
    loop.push({ x: -half + radius * Math.cos(a), y: radius * Math.sin(a) });
  }
  return {
    bounds: room(2.4, 1.6),
    obstacles: [
      { kind: "circle", x: 0, y: 0, r: 0.1, label: "can" },
      { kind: "rect", x: 0.98, y: 0.58, w: 0.26, h: 0.2, angle: 0.4, label: "box" },
      { kind: "rect", x: -0.98, y: -0.62, w: 0.22, h: 0.16, angle: -0.25, label: "box" },
    ],
    tapes: [{ points: loop, width: 0.03, closed: true }],
    start: { x: -0.25, y: -radius, theta: 0 },
  };
}

/** How far from perfect the virtual rover is. About what a carefully built kit manages. */
export const VIRTUAL_NOISE: RoverNoise = {
  range: 0.004,
  wheelSlip: 0.02,
  wheelBias: 0.012,
  gyro: 0.004,
  gyroDrift: 0.0015,
  line: 0.015,
};

export type VirtualRoverOptions = {
  world?: World;
  params?: Partial<RoverParams>;
  /** Sensor and motor imperfections. Pass `false` for a perfect robot. */
  noise?: RoverNoise | false;
  seed?: number;
  /** Fit a 360° scanner with this many readings per revolution. Default 0: the reference kit has none. */
  scan?: number;
  /** Deliver bytes in ragged pieces, as a real serial port does. Default true. */
  ragged?: boolean;
  /** How long the pretend board takes to boot after the port opens, ms. Default 250. */
  bootMs?: number;
  /** Called when the rover beeps, so a page can make the sound. */
  onBeep?: (hz: number, ms: number) => void;
};

/**
 * The robot's side of Setpoint Link, in TypeScript: the same decisions the reference firmware makes,
 * driving a simulated rover instead of motors. It has no timers of its own. Feed it bytes with
 * `receive`, tell it the time with `tick`, and it calls `emit` with every line it would print.
 */
export class VirtualFirmware {
  readonly rover: Rover;
  readonly info: DeviceInfo;
  /** Status light, each channel 0 to 1. */
  led: [number, number, number] = [0, 0, 0];
  /** Robot clock when the current beep ends, ms. */
  beepUntil = 0;
  /** Telemetry rate, Hz. 0 is off. */
  rate = 0;

  private emit: (line: string) => void;
  private onBeep: ((hz: number, ms: number) => void) | null;
  private rng: Rng;
  private splitter = new LineSplitter(MAX_COMMAND_LENGTH);
  private clock = 0;
  private lastWheelsAt = 0;
  private armed = false;
  private nextTelemetryAt = 0;
  private nextScanAt = 0;
  private encoderZero: [number, number] = [0, 0];
  private headingZero = 0;
  private load = 0;

  constructor(rover: Rover, emit: (line: string) => void, options: { scan?: number; seed?: number; onBeep?: (hz: number, ms: number) => void } = {}) {
    this.rover = rover;
    this.emit = emit;
    this.onBeep = options.onBeep ?? null;
    this.rng = createRng((options.seed ?? 7) + 101);
    const p = rover.params;
    this.info = {
      protocol: LINK_VERSION,
      name: "virtual-rover",
      firmware: "1.0.0",
      wheelBase: p.wheelBase,
      wheelRadius: p.wheelRadius,
      ticksPerRev: p.ticksPerRev,
      maxSpeed: p.maxWheelSpeed,
      rangeMax: p.rangeMax,
      watchdogMs: WATCHDOG_MS,
      caps: {
        encoders: true,
        line: p.lineSensors.length,
        bumper: true,
        heading: true,
        led: true,
        beep: true,
        battery: true,
        scan: Math.max(0, Math.trunc(options.scan ?? 0)),
      },
    };
    this.headingZero = rover.heading();
  }

  /** Robot clock, ms since boot. */
  get time(): number {
    return this.clock;
  }

  private send(body: string): void {
    this.emit(withChecksum(body));
  }

  /** Power-on: everything off, then announce who we are. */
  boot(): void {
    this.clock = 0;
    this.rate = 0;
    this.armed = false;
    this.rover.stop();
    this.led = [0, 0, 0];
    this.splitter.reset();
    this.send(formatHello(this.info));
  }

  /** Bytes from the host. */
  receive(bytes: Uint8Array): void {
    const before = this.splitter.tooLong;
    const lines = this.splitter.push(bytes);
    // Garbage is dropped in silence; a line that was merely too long is worth telling a person about.
    for (let i = before; i < this.splitter.tooLong; i++) this.send(formatError(ERROR.lineTooLong, "?"));
    for (const line of lines) {
      const parsed = parseCommand(line);
      if (!parsed.ok) this.send(formatError(parsed.code, parsed.verb));
      else this.run(parsed.command);
    }
  }

  private run(command: Command): void {
    switch (command.type) {
      case "hello":
        this.rover.stop();
        this.armed = false;
        this.send(formatHello(this.info));
        break;
      case "wheels":
        this.rover.setWheels(command.left, command.right);
        this.lastWheelsAt = this.clock;
        this.armed = command.left !== 0 || command.right !== 0;
        break;
      case "stop":
        this.rover.stop();
        this.armed = false;
        this.send(formatOk("S"));
        break;
      case "led":
        this.led = [command.r, command.g, command.b];
        this.send(formatOk("L"));
        break;
      case "beep":
        this.beepUntil = command.hz > 0 ? this.clock + command.ms : 0;
        if (command.hz > 0 && command.ms > 0) this.onBeep?.(command.hz, command.ms);
        this.send(formatOk("B"));
        break;
      case "rate":
        this.rate = command.hz;
        // The first line comes one period from now, then they are evenly spaced.
        this.nextTelemetryAt = this.clock + (command.hz > 0 ? 1000 / command.hz : 0);
        this.nextScanAt = this.clock;
        this.send(formatOk("R", this.rate));
        break;
      case "sample":
        this.sendTelemetry();
        break;
      case "zero": {
        const [left, right] = this.rover.encoders();
        this.encoderZero = [left, right];
        this.headingZero = this.rover.heading();
        this.send(formatOk("Z"));
        break;
      }
    }
  }

  /** Let `ms` of robot time pass: move, check the watchdog, send whatever telemetry is due. */
  tick(ms: number): void {
    let remaining = Math.min(Math.max(ms, 0), 250);
    this.clock += remaining;
    while (remaining > 0) {
      const step = Math.min(remaining, 10);
      this.rover.step(step / 1000);
      remaining -= step;
    }
    const p = this.rover.params;
    const effort = (Math.abs(this.rover.cmdLeft) + Math.abs(this.rover.cmdRight)) / (2 * p.maxWheelSpeed);
    this.load += (effort - this.load) * 0.2;

    if (this.armed && this.clock - this.lastWheelsAt > WATCHDOG_MS) {
      this.rover.stop();
      this.armed = false;
      this.send(formatEvent("watchdog"));
    }
    if (this.rate > 0 && this.clock >= this.nextTelemetryAt) {
      const period = 1000 / this.rate;
      this.nextTelemetryAt += period;
      if (this.nextTelemetryAt < this.clock) this.nextTelemetryAt = this.clock + period;
      this.sendTelemetry();
    }
    const count = this.info.caps.scan;
    if (this.rate > 0 && count > 0 && this.clock >= this.nextScanAt) {
      this.nextScanAt = this.clock + 200;
      const scan = this.rover.scan(count);
      for (let start = 0; start < count; start += SCAN_CHUNK) {
        this.send(formatScan(this.clock, start, scan.slice(start, start + SCAN_CHUNK)));
      }
    }
  }

  private sendTelemetry(): void {
    const [left, right] = this.rover.encoders();
    this.send(
      formatTelemetry({
        ms: this.clock,
        range: this.rover.range(),
        encoders: [left - this.encoderZero[0], right - this.encoderZero[1]],
        line: this.rover.line(),
        bumper: this.rover.bumper,
        heading: this.rover.heading() - this.headingZero,
        // Two lithium cells that sag a little when the motors pull current.
        battery: 7.9 - 0.4 * this.load + this.rng.gauss(0.01),
      }),
    );
  }
}

const now = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

/**
 * A robot that lives in the page. It speaks real Setpoint Link bytes through the same `Transport`
 * interface as a serial port, so the codec, the link and the UI are all exercised with no hardware,
 * and a learner without a robot still has something to drive.
 */
export class VirtualRoverTransport implements Transport {
  readonly kind = "virtual" as const;
  readonly label = "Virtual rover";
  readonly world: World;
  readonly rover: Rover;
  readonly firmware: VirtualFirmware;

  private events: TransportEvents | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private bootTimer: ReturnType<typeof setTimeout> | null = null;
  private booted = false;
  private lastTick = 0;
  private outbox: number[] = [];
  private ragged: boolean;
  private bootMs: number;
  private rng: Rng;
  private noise: RoverNoise;
  private seed: number;

  constructor(options: VirtualRoverOptions = {}) {
    this.world = options.world ?? createDemoWorld();
    this.noise = options.noise === false ? {} : (options.noise ?? VIRTUAL_NOISE);
    this.seed = options.seed ?? 7;
    this.rover = new Rover(this.world, { ...DEFAULT_ROVER, ...options.params }, this.noise, this.seed);
    this.firmware = new VirtualFirmware(
      this.rover,
      (line) => {
        for (let i = 0; i < line.length; i++) this.outbox.push(line.charCodeAt(i));
        this.outbox.push(0x0a);
      },
      { scan: options.scan, seed: this.seed, onBeep: options.onBeep },
    );
    this.ragged = options.ragged ?? true;
    this.bootMs = options.bootMs ?? 250;
    this.rng = createRng(this.seed + 31);
  }

  /** Where the rover really is. A real robot cannot tell you this; you would have to look at it. */
  pose(): Pose {
    return { ...this.rover.pose };
  }

  /** Pick the rover up and put it back where it started. */
  reset(): void {
    this.rover.stop();
    this.rover.left = 0;
    this.rover.right = 0;
    this.rover.pose = { ...this.world.start };
    this.rover.bumper = false;
  }

  async open(events: TransportEvents): Promise<void> {
    if (this.events) throw new LinkError("busy", "The virtual rover is already connected.");
    this.events = events;
    this.booted = false;
    this.outbox.length = 0;
    // Like a board that resets when its port opens: silent while it boots, then it says hello.
    this.bootTimer = setTimeout(() => {
      this.bootTimer = null;
      this.booted = true;
      this.lastTick = now();
      this.firmware.boot();
      this.flush();
    }, this.bootMs);
    this.timer = setInterval(() => this.step(), 10);
  }

  async write(data: Uint8Array): Promise<void> {
    if (!this.events) throw new LinkError("lost", "The virtual rover is not connected.");
    if (!this.booted) return;
    this.advance();
    this.firmware.receive(data);
    this.flush();
  }

  async close(): Promise<void> {
    if (this.timer !== null) clearInterval(this.timer);
    if (this.bootTimer !== null) clearTimeout(this.bootTimer);
    this.timer = null;
    this.bootTimer = null;
    this.events = null;
    this.booted = false;
    // Nobody is feeding the watchdog any more, so the rover stops, as the real one would.
    this.rover.stop();
    this.rover.left = 0;
    this.rover.right = 0;
  }

  /** Pull the plug, to rehearse what a lost connection looks like. */
  unplug(): void {
    const events = this.events;
    if (!events) return;
    void this.close();
    events.onClose(null);
  }

  private advance(): void {
    const t = now();
    const elapsed = t - this.lastTick;
    this.lastTick = t;
    this.firmware.tick(elapsed);
  }

  private step(): void {
    if (!this.booted) return;
    this.advance();
    this.flush();
  }

  /** Hand the waiting bytes to the host, cut at an arbitrary point when `ragged` is on. */
  private flush(): void {
    const events = this.events;
    if (!events || this.outbox.length === 0) return;
    let count = this.outbox.length;
    if (this.ragged && count > 3 && this.rng.next() < 0.6) {
      count = 1 + Math.floor(this.rng.next() * (count - 1));
    }
    const chunk = Uint8Array.from(this.outbox.splice(0, count));
    events.onData(chunk);
  }
}

/** Bytes for a line, as the virtual firmware would send them. Handy in tests. */
export function wireBytes(body: string): Uint8Array {
  return toBytes(`${withChecksum(body)}\n`);
}
