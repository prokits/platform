import { LinkError, type LinkProblem, describeOpenError, toProblem } from "./errors";
import {
  type Command,
  type DeviceInfo,
  type DeviceMessage,
  DEFAULT_TELEMETRY_HZ,
  ERROR,
  LINK_VERSION,
  LineSplitter,
  MAX_TELEMETRY_HZ,
  VERB,
  commandBody,
  driveToWheels,
  encodeCommand,
  parseLine,
  toBytes,
} from "./protocol";
import type { Transport, TransportKind } from "./transport";

/**
 * Where the connection is.
 *
 * - `unsupported`: resting, and this browser has no way to reach a real robot over USB or Bluetooth.
 * - `idle`: resting, ready to connect.
 * - `connecting`: opening the port and waiting for the robot's hello.
 * - `connected`: the robot answered; commands and telemetry flow.
 * - `lost`: it was connected and dropped by itself.
 * - `error`: an attempt to connect failed. `status.error` says why.
 */
export type LinkState = "unsupported" | "idle" | "connecting" | "connected" | "lost" | "error";

export type LinkStatus = {
  readonly state: LinkState;
  readonly transport: TransportKind | null;
  /** Name of the port or device, for example "Arduino (USB)". */
  readonly label: string | null;
  /** The robot's spec sheet, once connected. */
  readonly info: DeviceInfo | null;
  /** Why the state is `error`, `lost` or `unsupported`. */
  readonly error: LinkProblem | null;
  /** Connected, but no telemetry for a while. */
  readonly stale: boolean;
  /** Times the robot rebooted while connected. More than zero usually means the battery sags. */
  readonly restarts: number;
  /** A program or the jog pad is holding the link, so the watchdog is being fed. */
  readonly holding: boolean;
  /** Paused because the page is hidden. Wheel commands are ignored. */
  readonly suspended: boolean;
  /** Emergency stop was pressed. Wheel commands are ignored until the next `hold()`. */
  readonly stopped: boolean;
  /** Telemetry rate the robot agreed to, lines per second. */
  readonly telemetryHz: number;
};

/** The latest reading of everything the robot senses. A field is null when the robot lacks that part. */
export type Telemetry = {
  /** Robot clock, seconds since it booted. */
  readonly t: number;
  /** Host clock when the line arrived, ms (same clock as `performance.now()`). */
  readonly at: number;
  /** Counts telemetry lines since connecting. */
  readonly seq: number;
  /** Front range sensor, m. */
  readonly range: number | null;
  /** Encoder ticks, left then right. */
  readonly encoders: readonly [number, number] | null;
  /** Line sensors left to right: 1 is bright floor, 0 is dark tape. */
  readonly line: readonly number[] | null;
  readonly bumper: boolean | null;
  /** Gyro heading, rad, counter-clockwise positive, unbounded. */
  readonly heading: number | null;
  /** Battery voltage, V. */
  readonly battery: number | null;
  /** Latest complete 360° scan, m, starting straight ahead and going counter-clockwise. */
  readonly scan: readonly number[] | null;
};

export type WheelCommand = { readonly left: number; readonly right: number };

export type LinkEvent =
  | { type: "status"; status: LinkStatus }
  | { type: "telemetry"; telemetry: Telemetry }
  /** The wheel command the link is now holding. */
  | { type: "command"; command: WheelCommand }
  /** One line on the wire. `valid` is false for received lines that are not Setpoint Link. */
  | { type: "wire"; direction: "tx" | "rx"; text: string; valid: boolean }
  /** The robot's watchdog stopped the motors. */
  | { type: "watchdog" }
  /** The robot rebooted while connected. */
  | { type: "restart" }
  /** Emergency stop was pressed. Anything driving the robot should give up. */
  | { type: "estop" }
  /** A `# note` from the firmware. */
  | { type: "log"; text: string };

export type LinkOptions = {
  /** Telemetry rate to ask for. A transport's own preference wins when it has one. Default 20. */
  telemetryHz?: number;
  /** How often to repeat the wheel command while held, ms. Must be well under the watchdog. Default 150. */
  keepAliveMs?: number;
  /** How long to wait for the robot's hello, ms. Default 6000: boards that reset on connect need a moment. */
  helloTimeoutMs?: number;
  /** How long to wait for an acknowledgement before trying again, ms. Default 600. */
  ackTimeoutMs?: number;
  /** Never send wheel commands faster than this, ms apart. Newer commands replace waiting ones. Default 25. */
  minWheelIntervalMs?: number;
  /** Send checksums. Default true. */
  checksum?: boolean;
};

const ZERO: WheelCommand = { left: 0, right: 0 };

const RESTING: Omit<LinkStatus, "state" | "error"> = {
  transport: null,
  label: null,
  info: null,
  stale: false,
  restarts: 0,
  holding: false,
  suspended: false,
  stopped: false,
  telemetryHz: 0,
};

const now = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());
const unit = (value: number): number => (Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0);

type Pending = {
  verb: string;
  resolve: (value: number | null) => void;
  reject: (error: LinkError) => void;
  /** Give up waiting for this answer: send again, or fail if out of tries. */
  expire: () => void;
  timer: ReturnType<typeof setTimeout>;
};

type Timer = ReturnType<typeof setTimeout>;

/**
 * A connection to one robot.
 *
 * Plain class, no React, no DOM: hand it a `Transport` and it does the handshake, sends commands,
 * parses telemetry and keeps the robot safe. The app has one shared instance (see `store.ts`), but
 * nothing stops you making your own, for example in a test.
 *
 * Safety model, in three rules:
 * 1. A wheel command sent without `hold()` moves the robot for at most 500 ms: the firmware watchdog ends it.
 * 2. While something holds the link, the latest wheel command is repeated to feed the watchdog.
 *    When the last holder lets go, the robot is stopped.
 * 3. `emergencyStop()` stops the robot, throws every holder off, and ignores wheel commands until
 *    someone deliberately takes hold again.
 */
export class DeviceLink {
  private readonly options: Required<LinkOptions>;
  private listeners = new Set<(event: LinkEvent) => void>();
  private current: LinkStatus = { ...RESTING, state: "idle", error: null };
  /** Whether this browser can reach real hardware at all. Decides between `idle` and `unsupported`. */
  private supported = true;

  private transport: Transport | null = null;
  /** Bumped on every connect and disconnect, so late callbacks from an old connection are ignored. */
  private session = 0;
  private splitter = new LineSplitter();
  private unrecognised = 0;
  private recognised = 0;

  private helloWaiter: { resolve: (info: DeviceInfo) => void; reject: (error: LinkError) => void } | null = null;
  /** When each unanswered hello was sent. An answer is only expected for a second and a half. */
  private helloAsks: number[] = [];
  private pending: Pending[] = [];

  private queue: string[] = [];
  private wheelDirty = false;
  private pumping = false;
  private lastWheelSentAt = -Infinity;
  private wheelTimer: Timer | null = null;
  private latched: WheelCommand = ZERO;

  private holds = new Set<object>();
  private keepAliveTimer: Timer | null = null;
  private healthTimer: Timer | null = null;

  private latest: Telemetry | null = null;
  private seq = 0;
  private lastTelemetryAt = 0;
  private scanBuffer: number[] = [];
  private scanFilled = 0;
  private latestScan: readonly number[] | null = null;

  constructor(options: LinkOptions = {}) {
    this.options = {
      telemetryHz: options.telemetryHz ?? DEFAULT_TELEMETRY_HZ,
      keepAliveMs: options.keepAliveMs ?? 150,
      helloTimeoutMs: options.helloTimeoutMs ?? 6000,
      ackTimeoutMs: options.ackTimeoutMs ?? 600,
      minWheelIntervalMs: options.minWheelIntervalMs ?? 25,
      checksum: options.checksum ?? true,
    };
  }

  /* ------------------------------ reading state ----------------------------- */

  /** Current status. A new object each time something changes, so it is safe as a store snapshot. */
  get status(): LinkStatus {
    return this.current;
  }

  /** The connected robot's spec sheet, or null. */
  get info(): DeviceInfo | null {
    return this.current.info;
  }

  /** Latest telemetry, or null before the first line and after disconnecting. */
  get telemetry(): Telemetry | null {
    return this.latest;
  }

  /** The wheel command the link is holding right now. */
  get command(): WheelCommand {
    return this.latched;
  }

  get connected(): boolean {
    return this.current.state === "connected";
  }

  /** Listen to everything. Returns the function that stops listening. */
  subscribe(listener: (event: LinkEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onStatus(listener: (status: LinkStatus) => void): () => void {
    return this.subscribe((event) => {
      if (event.type === "status") listener(event.status);
    });
  }

  onTelemetry(listener: (telemetry: Telemetry) => void): () => void {
    return this.subscribe((event) => {
      if (event.type === "telemetry") listener(event.telemetry);
    });
  }

  /**
   * Tell the link whether this browser can reach real hardware. When it cannot, the resting state is
   * `unsupported` instead of `idle`. Network and virtual robots can still connect from there.
   */
  setSupported(supported: boolean, problem: LinkProblem | null = null): void {
    this.supported = supported;
    if (this.current.state === "idle" || this.current.state === "unsupported") {
      this.setStatus({ ...RESTING, state: supported ? "idle" : "unsupported", error: supported ? null : problem });
    }
  }

  /**
   * Record a failure that happened before there was a transport to connect, for example the browser
   * lacking Web Serial. A closed device chooser (`cancelled`) is not a failure and changes nothing.
   */
  reportFailure(error: LinkError, kind: TransportKind): void {
    if (error.code === "cancelled" || this.transport || this.current.state === "connecting") return;
    this.setStatus({ ...RESTING, state: error.code === "unsupported" ? "unsupported" : "error", transport: kind, error: toProblem(error) });
  }

  /* ------------------------------- connecting ------------------------------- */

  /**
   * Open a transport and shake hands. Resolves with the robot's spec sheet once it is connected.
   * Rejects with a `LinkError`; the same error is left in `status.error` unless the learner simply
   * closed the device chooser.
   */
  async connect(transport: Transport): Promise<DeviceInfo> {
    if (this.transport || this.current.state === "connecting") await this.disconnect();
    const session = ++this.session;
    this.resetSession();
    this.setStatus({ ...RESTING, state: "connecting", transport: transport.kind, label: transport.label, error: null });

    try {
      await transport.open({
        onData: (chunk) => {
          if (session === this.session) this.receive(chunk);
        },
        onClose: (error) => {
          if (session === this.session) this.handleLost(error);
        },
      });
    } catch (cause) {
      const error = describeOpenError(cause, transport.kind);
      if (session === this.session) {
        if (error.code === "cancelled") this.setStatus(this.resting());
        else this.setStatus({ ...RESTING, state: "error", transport: transport.kind, label: transport.label, error: toProblem(error) });
      }
      throw error;
    }
    if (session !== this.session) {
      void transport.close().catch(() => undefined);
      throw new LinkError("cancelled", "Connecting was cancelled.");
    }
    this.transport = transport;
    // The transport may only know its real name once it is open.
    this.setStatus({ ...this.current, label: transport.label });

    let info: DeviceInfo;
    try {
      info = await this.handshake(session);
      if (info.protocol !== LINK_VERSION) {
        throw new LinkError(
          "version",
          `This robot speaks Setpoint Link ${info.protocol}. This page speaks version ${LINK_VERSION}.`,
          info.protocol > LINK_VERSION ? "Reload the page to get the latest version of the course." : "Flash the current firmware onto the robot.",
        );
      }
    } catch (cause) {
      const error = cause instanceof LinkError ? cause : new LinkError("open-failed", "Could not finish connecting.");
      if (session === this.session) {
        this.session += 1;
        this.teardown();
        void transport.close().catch(() => undefined);
        if (error.code === "cancelled") this.setStatus(this.resting());
        else this.setStatus({ ...RESTING, state: "error", transport: transport.kind, label: transport.label, error: toProblem(error) });
      }
      throw error;
    }

    this.lastTelemetryAt = now();
    this.setStatus({ ...this.current, state: "connected", info, error: null });
    this.healthTimer = setInterval(() => this.checkHealth(), 500);
    await this.applyTelemetryRate(session);
    return info;
  }

  /** Stop the robot and close the connection. Safe to call in any state. */
  async disconnect(): Promise<void> {
    const transport = this.transport;
    const wasConnected = this.current.state === "connected";
    this.session += 1;
    this.helloWaiter?.reject(new LinkError("cancelled", "Connecting was cancelled."));
    this.helloWaiter = null;
    this.teardown();
    this.setStatus(this.resting());
    if (!transport) return;
    if (wasConnected) {
      // Best effort. If this does not get through, the watchdog stops the robot half a second later.
      const goodbye = `${this.encode({ type: "stop" })}\n${this.encode({ type: "rate", hz: 0 })}\n`;
      await Promise.race([transport.write(toBytes(goodbye)).catch(() => undefined), delay(250)]);
    }
    await transport.close().catch(() => undefined);
  }

  private resting(): LinkStatus {
    return { ...RESTING, state: this.supported ? "idle" : "unsupported", error: null };
  }

  private resetSession(): void {
    this.splitter = new LineSplitter();
    this.unrecognised = 0;
    this.recognised = 0;
    this.helloAsks = [];
    this.latest = null;
    this.seq = 0;
    this.scanBuffer = [];
    this.scanFilled = 0;
    this.latestScan = null;
  }

  /** Forget everything about the current connection except the status, which the caller sets. */
  private teardown(): void {
    this.transport = null;
    if (this.keepAliveTimer !== null) clearInterval(this.keepAliveTimer);
    if (this.healthTimer !== null) clearInterval(this.healthTimer);
    if (this.wheelTimer !== null) clearTimeout(this.wheelTimer);
    this.keepAliveTimer = null;
    this.healthTimer = null;
    this.wheelTimer = null;
    this.holds.clear();
    this.queue = [];
    this.wheelDirty = false;
    const gone = new LinkError("lost", "The connection closed before the robot answered.");
    for (const request of this.pending.splice(0)) {
      clearTimeout(request.timer);
      request.reject(gone);
    }
    this.latest = null;
    this.setLatched(ZERO);
  }

  private handshake(session: number): Promise<DeviceInfo> {
    return new Promise<DeviceInfo>((resolve, reject) => {
      let retry: Timer | null = null;
      let deadline: Timer | null = null;
      const finish = () => {
        if (retry !== null) clearInterval(retry);
        if (deadline !== null) clearTimeout(deadline);
        this.helloWaiter = null;
      };
      this.helloWaiter = {
        resolve: (info) => {
          finish();
          resolve(info);
        },
        reject: (error) => {
          finish();
          reject(error);
        },
      };
      const ask = () => {
        if (session === this.session) this.askHello();
      };
      ask();
      retry = setInterval(ask, 500);
      deadline = setTimeout(() => {
        this.helloWaiter?.reject(this.diagnoseSilence());
      }, this.options.helloTimeoutMs);
    });
  }

  /** Nothing said hello. Work out the most likely reason from what did arrive. */
  private diagnoseSilence(): LinkError {
    const kind = this.current.transport;
    if (this.splitter.bytes === 0) {
      return new LinkError(
        "no-answer",
        "The connection opened, but the robot said nothing.",
        kind === "serial"
          ? "Check that the Setpoint firmware is on the board and that you picked the right port. A charge-only USB cable also looks like this."
          : "Check that the robot is switched on and running the Setpoint firmware.",
      );
    }
    if (this.unrecognised > 0 && this.unrecognised >= this.splitter.dropped) {
      return new LinkError(
        "wrong-firmware",
        "Something is talking on this connection, but it is not Setpoint firmware.",
        "Flash the Setpoint firmware for your board, then connect again.",
      );
    }
    return new LinkError(
      "garbage",
      "The robot is sending bytes this page cannot read.",
      "That is almost always the wrong speed. The firmware must open its serial port at 115200 baud.",
    );
  }

  private async applyTelemetryRate(session: number): Promise<void> {
    const hz = Math.min(MAX_TELEMETRY_HZ, Math.max(0, Math.trunc(this.transport?.telemetryHz ?? this.options.telemetryHz)));
    try {
      const applied = await this.request({ type: "rate", hz });
      if (session === this.session) this.setStatus({ ...this.current, telemetryHz: applied ?? hz });
    } catch {
      // Still connected. The health check will notice the silence and ask again.
    }
  }

  /** Change the telemetry rate. Resolves with the rate the robot actually applied. */
  async setTelemetryRate(hz: number): Promise<number> {
    this.requireConnected();
    const session = this.session;
    const applied = (await this.request({ type: "rate", hz })) ?? Math.trunc(hz);
    if (session === this.session) this.setStatus({ ...this.current, telemetryHz: applied });
    return applied;
  }

  private checkHealth(): void {
    if (this.current.state !== "connected" || this.current.telemetryHz <= 0) return;
    const quiet = now() - this.lastTelemetryAt;
    if (quiet > 1500) {
      if (!this.current.stale) this.setStatus({ ...this.current, stale: true });
      // Is anyone still there? A hello in reply also tells us the robot rebooted and forgot the rate.
      const last = this.helloAsks.at(-1);
      if (last === undefined || now() - last > 1000) this.askHello();
    }
  }

  private handleLost(error: LinkError | null): void {
    const { transport, label } = this.current;
    const wasConnected = this.current.state === "connected";
    const problem =
      error ??
      new LinkError(
        "lost",
        "The connection to the robot dropped.",
        transport === "serial"
          ? "Check the cable, then reconnect. If it drops the moment the motors start, the battery is sagging."
          : transport === "bluetooth"
            ? "Move closer or check the robot's battery, then reconnect."
            : "Reconnect when the robot is back.",
      );
    if (this.helloWaiter) {
      // Lost during the handshake: let connect() report it as a failed attempt.
      this.helloWaiter.reject(problem);
      return;
    }
    this.session += 1;
    this.teardown();
    this.setStatus({ ...RESTING, state: wasConnected ? "lost" : "error", transport, label, error: toProblem(problem) });
  }

  /* -------------------------------- receiving ------------------------------- */

  private receive(chunk: Uint8Array): void {
    for (const line of this.splitter.push(chunk)) {
      const message = parseLine(line);
      if (!message) this.unrecognised += 1;
      else this.recognised += 1;
      this.emit({ type: "wire", direction: "rx", text: line, valid: message !== null });
      if (message) this.dispatch(message);
    }
  }

  private dispatch(message: DeviceMessage): void {
    switch (message.type) {
      case "hello":
        this.handleHello(message.info);
        break;
      case "telemetry": {
        const s = message.sample;
        this.lastTelemetryAt = now();
        this.latest = {
          t: s.ms / 1000,
          at: this.lastTelemetryAt,
          seq: ++this.seq,
          range: s.range,
          encoders: s.encoders,
          line: s.line,
          bumper: s.bumper,
          heading: s.heading,
          battery: s.battery,
          scan: this.latestScan,
        };
        if (this.current.stale) this.setStatus({ ...this.current, stale: false });
        this.emit({ type: "telemetry", telemetry: this.latest });
        break;
      }
      case "scan":
        this.handleScan(message.start, message.values);
        break;
      case "ok": {
        const index = this.pending.findIndex((p) => p.verb === message.verb);
        if (index !== -1) {
          const [request] = this.pending.splice(index, 1);
          clearTimeout(request.timer);
          request.resolve(message.value);
        }
        break;
      }
      case "error": {
        const index = this.pending.findIndex((p) => p.verb === message.verb);
        if (message.verb === "?" && this.pending.length > 0) {
          // A line arrived damaged and the robot could not tell which. Send the oldest unanswered
          // command again now instead of waiting out its timer; every command is safe to repeat.
          const oldest = this.pending[0];
          clearTimeout(oldest.timer);
          oldest.expire();
        } else if (index !== -1) {
          const [request] = this.pending.splice(index, 1);
          clearTimeout(request.timer);
          request.reject(
            message.code === ERROR.noSuchPart
              ? new LinkError("missing-part", "This robot does not have that part.")
              : new LinkError("rejected", `The robot refused the command: ${message.text || `error ${message.code}`}.`),
          );
        }
        break;
      }
      case "event":
        if (message.name === "watchdog") {
          // The robot stopped itself, so the link is no longer holding a speed either.
          if (this.holds.size === 0) this.setLatched(ZERO);
          this.emit({ type: "watchdog" });
        }
        break;
      case "log":
        this.emit({ type: "log", text: message.text });
        break;
    }
  }

  private askHello(): void {
    this.helloAsks.push(now());
    // The empty line first pushes out anything the robot had half-received.
    this.sendRaw(`\n${this.encode({ type: "hello" })}`);
  }

  private handleHello(info: DeviceInfo): void {
    // A hello we asked for moments ago is an answer. Any other means the robot just booted.
    const cutoff = now() - 1500;
    this.helloAsks = this.helloAsks.filter((at) => at >= cutoff);
    const asked = this.helloAsks.shift() !== undefined;
    if (this.helloWaiter) {
      this.helloWaiter.resolve(info);
      return;
    }
    if (this.current.state !== "connected") return;
    const rebooted = !asked || this.current.stale;
    this.setStatus({ ...this.current, info, restarts: this.current.restarts + (rebooted ? 1 : 0) });
    if (rebooted) {
      this.emit({ type: "restart" });
      this.lastTelemetryAt = now();
      void this.applyTelemetryRate(this.session);
    }
  }

  private handleScan(start: number, values: number[]): void {
    const count = this.current.info?.caps.scan ?? 0;
    if (count <= 0 || start + values.length > count) return;
    if (this.scanBuffer.length !== count) {
      this.scanBuffer = new Array<number>(count).fill(0);
      this.scanFilled = 0;
    }
    // Pieces must arrive in order. A gap means one was lost: wait for the next scan to start.
    if (start !== this.scanFilled) {
      this.scanFilled = 0;
      if (start !== 0) return;
    }
    for (let i = 0; i < values.length; i++) this.scanBuffer[start + i] = values[i];
    this.scanFilled = start + values.length;
    if (this.scanFilled === count) {
      this.latestScan = this.scanBuffer.slice();
      this.scanFilled = 0;
    }
  }

  /* --------------------------------- sending -------------------------------- */

  private encode(command: Command): string {
    return encodeCommand(command, { checksum: this.options.checksum });
  }

  /** Write text straight to the transport, outside the queue. Used by the handshake. */
  private sendRaw(text: string): void {
    const transport = this.transport;
    if (!transport) return;
    for (const line of text.split("\n")) {
      if (line) this.emit({ type: "wire", direction: "tx", text: line, valid: true });
    }
    void transport.write(toBytes(`${text}\n`)).catch(() => undefined);
  }

  private enqueue(command: Command, urgent = false): void {
    const line = this.encode(command);
    if (urgent) this.queue.unshift(line);
    else this.queue.push(line);
    void this.pump();
  }

  /** One writer at a time. Queued commands go first; the wheel command is a single slot, never a backlog. */
  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    try {
      while (this.transport && (this.queue.length > 0 || this.wheelDirty)) {
        const transport = this.transport;
        let line: string;
        const queued = this.queue.shift();
        if (queued !== undefined) {
          line = queued;
        } else {
          this.wheelDirty = false;
          this.lastWheelSentAt = now();
          line = this.encode({ type: "wheels", left: this.latched.left, right: this.latched.right });
        }
        this.emit({ type: "wire", direction: "tx", text: line, valid: true });
        try {
          await transport.write(toBytes(`${line}\n`));
        } catch {
          // The transport reports its own death through onClose. Nothing more to send.
          break;
        }
      }
    } finally {
      this.pumping = false;
    }
  }

  /** Send a command that the robot acknowledges, trying again if the answer does not come. */
  private request(command: Command, attempts = 3): Promise<number | null> {
    const verb = VERB[command.type];
    const session = this.session;
    return new Promise<number | null>((resolve, reject) => {
      const attempt = (left: number) => {
        if (session !== this.session || !this.transport) {
          reject(new LinkError("not-connected", "No robot is connected."));
          return;
        }
        const expire = () => {
          const index = this.pending.indexOf(entry);
          if (index !== -1) this.pending.splice(index, 1);
          if (left > 1) attempt(left - 1);
          else reject(new LinkError("timeout", `The robot did not answer "${commandBody(command)}".`, "Check the connection."));
        };
        const entry: Pending = { verb, resolve, reject, expire, timer: setTimeout(expire, this.options.ackTimeoutMs) };
        this.pending.push(entry);
        this.enqueue(command, command.type === "stop");
      };
      attempt(attempts);
    });
  }

  private requireConnected(): DeviceInfo {
    const info = this.current.info;
    if (this.current.state !== "connected" || !info) throw new LinkError("not-connected", "No robot is connected.", "Connect a robot first.");
    return info;
  }

  private setLatched(command: WheelCommand): void {
    if (command.left === this.latched.left && command.right === this.latched.right) return;
    this.latched = command;
    this.emit({ type: "command", command });
  }

  /* --------------------------------- driving -------------------------------- */

  /**
   * Command each wheel as a fraction of full speed, −1 to 1.
   *
   * Returns false when the command was not sent: nothing connected, the page is hidden, or emergency
   * stop is latched. Without a `hold()` the robot moves for at most half a second.
   */
  wheels(left: number, right: number): boolean {
    if (this.current.state !== "connected" || this.current.suspended || this.current.stopped) return false;
    this.setLatched({ left: unit(left), right: unit(right) });
    this.scheduleWheels();
    return true;
  }

  /** Command forward speed (m/s) and turn rate (rad/s, counter-clockwise positive), using the robot's own geometry. */
  drive(v: number, w: number): boolean {
    const info = this.current.info;
    if (!info) return false;
    const { left, right } = driveToWheels(v, w, info);
    return this.wheels(left, right);
  }

  /** Stop the wheels. The same as `wheels(0, 0)`, but acknowledged and sent ahead of everything else. */
  stop(): void {
    this.setLatched(ZERO);
    this.wheelDirty = false;
    if (this.current.state !== "connected") return;
    this.request({ type: "stop" }).catch(() => undefined);
    // Belt and braces: a zero wheel command follows the stop, so one damaged line cannot keep the robot moving.
    this.wheelDirty = true;
    void this.pump();
  }

  /**
   * Stop now and stay stopped: throws every holder off and ignores wheel commands until the next `hold()`.
   * Emits an `estop` event so that a running program can end itself.
   */
  emergencyStop(): void {
    this.holds.clear();
    this.updateKeepAlive();
    this.stop();
    if (this.current.state === "connected") this.setStatus({ ...this.current, stopped: true, holding: false });
    this.emit({ type: "estop" });
  }

  /**
   * Take hold of the robot for as long as you are actively commanding it: while a program runs, or
   * while a finger is on the jog pad. The link then repeats the latest wheel command to feed the
   * firmware watchdog. Call the returned function to let go; when the last holder does, the robot stops.
   */
  hold(): () => void {
    const token = {};
    this.holds.add(token);
    if (this.current.stopped || !this.current.holding) {
      this.setStatus({ ...this.current, stopped: false, holding: this.current.state === "connected" });
    }
    this.updateKeepAlive();
    return () => {
      // False when an emergency stop or a disconnect already threw this holder off.
      if (!this.holds.delete(token)) return;
      if (this.holds.size === 0) {
        this.stop();
        if (this.current.holding) this.setStatus({ ...this.current, holding: false });
      }
      this.updateKeepAlive();
    };
  }

  /** Pause for a hidden page: stop the robot and ignore wheel commands until `resume()`. */
  suspend(): void {
    if (this.current.suspended) return;
    this.stop();
    this.setStatus({ ...this.current, suspended: true });
    this.updateKeepAlive();
  }

  resume(): void {
    if (!this.current.suspended) return;
    this.setStatus({ ...this.current, suspended: false });
    this.updateKeepAlive();
  }

  private scheduleWheels(): void {
    this.wheelDirty = true;
    const wait = this.options.minWheelIntervalMs - (now() - this.lastWheelSentAt);
    if (wait <= 0) {
      void this.pump();
    } else if (this.wheelTimer === null) {
      this.wheelDirty = false;
      this.wheelTimer = setTimeout(() => {
        this.wheelTimer = null;
        if (this.current.state !== "connected") return;
        this.wheelDirty = true;
        void this.pump();
      }, wait);
    } else {
      // A send is already booked; it will pick up the newest command.
      this.wheelDirty = false;
    }
  }

  private updateKeepAlive(): void {
    const wanted = this.holds.size > 0 && this.current.state === "connected" && !this.current.suspended;
    if (wanted && this.keepAliveTimer === null) {
      this.keepAliveTimer = setInterval(() => {
        if (this.current.state !== "connected" || this.current.suspended || this.current.stopped) return;
        this.wheelDirty = true;
        void this.pump();
      }, this.options.keepAliveMs);
    } else if (!wanted && this.keepAliveTimer !== null) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  /* ------------------------------ lights and sound -------------------------- */

  /** Status light, each channel 0 to 1. Rejects with code `missing-part` when the robot has none. */
  async led(r: number, g: number, b: number): Promise<void> {
    const info = this.requireConnected();
    if (!info.caps.led) throw new LinkError("missing-part", "This robot has no LED.");
    await this.request({ type: "led", r, g, b });
  }

  /** Beep. Resolves when the robot has started the tone, not when it ends. */
  async beep(hz = 880, seconds = 0.1): Promise<void> {
    const info = this.requireConnected();
    if (!info.caps.beep) throw new LinkError("missing-part", "This robot has no buzzer.");
    await this.request({ type: "beep", hz, ms: seconds * 1000 });
  }

  /** Zero the encoder counts and the heading on the robot. */
  async zero(): Promise<void> {
    this.requireConnected();
    await this.request({ type: "zero" });
  }

  /* --------------------------------- plumbing ------------------------------- */

  private setStatus(next: LinkStatus): void {
    this.current = next;
    this.emit({ type: "status", status: next });
  }

  private emit(event: LinkEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch (error) {
        // A broken listener must never take the link down with it.
        console.error(error);
      }
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
