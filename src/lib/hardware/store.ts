import { WebBluetoothTransport, requestBluetoothDevice } from "./bluetooth";
import { LinkError, describeOpenError, unsupportedError } from "./errors";
import { DeviceLink, type LinkStatus, type Telemetry, type WheelCommand } from "./link";
import { WebSerialTransport, rememberedSerialPorts, requestSerialPort, serialPortIdentity } from "./serial";
import { type HardwareSupport, detectSupport } from "./support";
import type { Transport, TransportKind } from "./transport";
import { VirtualRoverTransport, type VirtualRoverOptions } from "./virtual";
import { WebSocketTransport } from "./websocket";

/** How to reach a robot. `serial` and `bluetooth` open the browser's device chooser, so they need a click. */
export type ConnectRequest =
  | { kind: "serial"; baudRate?: number }
  | { kind: "bluetooth" }
  | { kind: "websocket"; url: string }
  | { kind: "virtual"; options?: VirtualRoverOptions };

/** The last robot this browser connected to, kept so that coming back is one click. */
export type RememberedDevice = {
  readonly kind: TransportKind;
  /** What to call it in the UI. */
  readonly label: string;
  /** Firmware name from its hello. */
  readonly name: string;
  readonly usbVendorId?: number | null;
  readonly usbProductId?: number | null;
  readonly bluetoothId?: string;
  readonly url?: string;
};

/** One line that crossed the wire, for the link monitor. */
export type WireLine = {
  readonly id: number;
  readonly direction: "tx" | "rx";
  readonly text: string;
  /** False for received lines that are not Setpoint Link. */
  readonly valid: boolean;
};

const STORAGE_KEY = "setpoint:hardware:last";
const HISTORY_LIMIT = 1500;
const WIRE_LIMIT = 200;

type Listener = () => void;

function channel(): { listen: (listener: Listener) => () => void; notify: () => void } {
  const listeners = new Set<Listener>();
  return {
    listen: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify: () => {
      for (const listener of [...listeners]) listener();
    },
  };
}

/**
 * The app's one connection to a robot, and everything a page wants to know about it.
 *
 * It is a plain object with subscribe/get pairs, made for `useSyncExternalStore` (see `react.ts`) but
 * usable from anywhere, for example to forward telemetry to a worker. Creating it touches no browser
 * API: that waits until the first subscriber or the first `connect`.
 */
export class DeviceStore {
  readonly link: DeviceLink;
  /** Recent telemetry, oldest first. Mutated in place: read it, do not keep it. */
  readonly history: Telemetry[] = [];

  private status = channel();
  private telemetry = channel();
  private command = channel();
  private support = channel();
  private remembered = channel();
  private wire = channel();
  private supportValue: HardwareSupport | null = null;
  private rememberedValue: RememberedDevice | null = null;
  private wireLines: WireLine[] = [];
  private wireSnapshot: readonly WireLine[] = [];
  private wireId = 0;
  private virtualTransport: VirtualRoverTransport | null = null;
  private started = false;
  private audio: AudioContext | null = null;

  constructor(link: DeviceLink = new DeviceLink()) {
    this.link = link;
    link.subscribe((event) => {
      switch (event.type) {
        case "status":
          if (event.status.state !== "connected" && event.status.state !== "connecting") this.virtualTransport = null;
          this.status.notify();
          break;
        case "telemetry":
          this.history.push(event.telemetry);
          if (this.history.length > HISTORY_LIMIT) this.history.splice(0, this.history.length - HISTORY_LIMIT);
          this.telemetry.notify();
          break;
        case "command":
          this.command.notify();
          break;
        case "wire":
          this.wireLines.push({ id: ++this.wireId, direction: event.direction, text: event.text, valid: event.valid });
          if (this.wireLines.length > WIRE_LIMIT) this.wireLines.splice(0, this.wireLines.length - WIRE_LIMIT);
          this.wireSnapshot = this.wireLines.slice();
          this.wire.notify();
          break;
        default:
          break;
      }
    });
  }

  /* ------------------------------ subscriptions ----------------------------- */

  subscribeStatus = (listener: Listener): (() => void) => {
    this.start();
    return this.status.listen(listener);
  };
  getStatus = (): LinkStatus => this.link.status;

  subscribeTelemetry = (listener: Listener): (() => void) => {
    this.start();
    return this.telemetry.listen(() => listener());
  };
  getTelemetry = (): Telemetry | null => this.link.telemetry;

  subscribeCommand = (listener: Listener): (() => void) => this.command.listen(listener);
  getCommand = (): WheelCommand => this.link.command;

  subscribeSupport = (listener: Listener): (() => void) => {
    this.start();
    return this.support.listen(listener);
  };
  /** Null until the store has started in a browser. */
  getSupport = (): HardwareSupport | null => this.supportValue;

  subscribeRemembered = (listener: Listener): (() => void) => {
    this.start();
    return this.remembered.listen(listener);
  };
  getRemembered = (): RememberedDevice | null => this.rememberedValue;

  subscribeWire = (listener: Listener): (() => void) => this.wire.listen(listener);
  getWire = (): readonly WireLine[] => this.wireSnapshot;

  /** The virtual rover, while it is the connected robot. Lets a page draw where it really is. */
  get virtual(): VirtualRoverTransport | null {
    return this.virtualTransport;
  }

  /* --------------------------------- start-up ------------------------------- */

  /**
   * Look at the browser once: what it supports, what was connected last time, and when the page hides.
   * Runs by itself on the first subscription. Does nothing on the server.
   */
  start(): void {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    const support = detectSupport();
    this.supportValue = support;
    if (!support.serial && !support.bluetooth) {
      this.link.setSupported(false, {
        code: "unsupported",
        message: "This browser cannot talk to robots over USB or Bluetooth.",
        hint: "Open this page in Chrome or Edge on a computer. The virtual rover works here.",
      });
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (isRemembered(parsed)) this.rememberedValue = parsed;
      }
    } catch {
      // Private mode, or storage switched off. Nothing to remember.
    }
    // A robot must not keep driving behind a tab nobody is looking at. Background tabs also slow
    // timers to a crawl, which would starve the watchdog and make the robot stutter.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") this.link.suspend();
      else this.link.resume();
    });
    window.addEventListener("pagehide", () => this.link.suspend());
    window.addEventListener("pageshow", () => {
      if (document.visibilityState !== "hidden") this.link.resume();
    });
    // Notify after the current render settles, so a subscriber added during hydration sees the change.
    queueMicrotask(() => {
      this.support.notify();
      this.remembered.notify();
      this.status.notify();
    });
  }

  /* -------------------------------- connecting ------------------------------ */

  /**
   * Connect to a robot. Never throws: resolves true when connected, false otherwise, with the reason
   * left in `getStatus().error` (nothing is recorded when the learner just closed the chooser).
   */
  async connect(request: ConnectRequest): Promise<boolean> {
    this.start();
    let transport: Transport;
    let remember: Omit<RememberedDevice, "label" | "name"> = { kind: request.kind };
    try {
      switch (request.kind) {
        case "serial": {
          const port = await requestSerialPort();
          transport = new WebSerialTransport(port, { baudRate: request.baudRate });
          remember = { kind: "serial", ...serialPortIdentity(port) };
          break;
        }
        case "bluetooth": {
          const device = await requestBluetoothDevice();
          transport = new WebBluetoothTransport(device);
          remember = { kind: "bluetooth", bluetoothId: device.id };
          break;
        }
        case "websocket": {
          const socket = new WebSocketTransport(request.url);
          transport = socket;
          remember = { kind: "websocket", url: socket.url };
          break;
        }
        case "virtual":
          transport = this.makeVirtual(request.options);
          break;
      }
    } catch (cause) {
      this.link.reportFailure(cause instanceof LinkError ? cause : describeOpenError(cause, request.kind), request.kind);
      return false;
    }
    return this.open(transport, remember);
  }

  /** Connect to the remembered robot again. Skips the chooser when the browser still has permission. */
  async reconnect(): Promise<boolean> {
    this.start();
    const last = this.rememberedValue;
    if (!last) return false;
    try {
      switch (last.kind) {
        case "serial": {
          const [port] = await rememberedSerialPorts({ usbVendorId: last.usbVendorId ?? null, usbProductId: last.usbProductId ?? null });
          if (!port) return this.connect({ kind: "serial" });
          return this.open(new WebSerialTransport(port), { kind: "serial", ...serialPortIdentity(port) });
        }
        case "bluetooth": {
          // getDevices() is still behind a flag in most browsers; fall back to the chooser without it.
          const bluetooth = typeof navigator !== "undefined" ? navigator.bluetooth : undefined;
          const known = bluetooth && typeof bluetooth.getDevices === "function" ? await bluetooth.getDevices() : [];
          const device = known.find((d) => d.id === last.bluetoothId);
          if (!device) return this.connect({ kind: "bluetooth" });
          return this.open(new WebBluetoothTransport(device), { kind: "bluetooth", bluetoothId: device.id });
        }
        case "websocket":
          if (!last.url) return false;
          return this.connect({ kind: "websocket", url: last.url });
        case "virtual":
          return this.connect({ kind: "virtual" });
      }
    } catch (cause) {
      this.link.reportFailure(cause instanceof LinkError ? cause : describeOpenError(cause, last.kind), last.kind);
      return false;
    }
  }

  private async open(transport: Transport, remember: Omit<RememberedDevice, "label" | "name">): Promise<boolean> {
    this.history.length = 0;
    this.wireLines = [];
    this.wireSnapshot = [];
    if (transport instanceof VirtualRoverTransport) this.virtualTransport = transport;
    try {
      const info = await this.link.connect(transport);
      const friendly = remember.kind === "virtual" ? "Virtual rover" : remember.kind === "websocket" ? transport.label : info.name;
      this.setRemembered({ ...remember, label: friendly, name: info.name });
      return true;
    } catch {
      // The link has already put the reason in its status.
      return false;
    }
  }

  async disconnect(): Promise<void> {
    await this.link.disconnect();
  }

  /** Forget the remembered robot. */
  forget(): void {
    this.setRemembered(null);
  }

  private setRemembered(value: RememberedDevice | null): void {
    this.rememberedValue = value;
    try {
      if (value) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage is unavailable. It still works for this visit.
    }
    this.remembered.notify();
  }

  private makeVirtual(options: VirtualRoverOptions = {}): VirtualRoverTransport {
    if (typeof window === "undefined") throw unsupportedError("virtual");
    return new VirtualRoverTransport({ onBeep: (hz, ms) => this.playTone(hz, ms), ...options });
  }

  /** The virtual rover has no buzzer of its own, so the page beeps for it. */
  private playTone(hz: number, ms: number): void {
    try {
      const Context = window.AudioContext;
      if (!Context) return;
      this.audio ??= new Context();
      const audio = this.audio;
      if (audio.state === "suspended") void audio.resume();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const end = audio.currentTime + Math.min(ms, 2000) / 1000;
      oscillator.type = "square";
      oscillator.frequency.value = Math.min(Math.max(hz, 40), 8000);
      gain.gain.setValueAtTime(0.04, audio.currentTime);
      gain.gain.setValueAtTime(0.04, Math.max(audio.currentTime, end - 0.01));
      gain.gain.linearRampToValueAtTime(0, end);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(end);
    } catch {
      // No sound is not worth an error.
    }
  }
}

function isRemembered(value: unknown): value is RememberedDevice {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  const kinds: unknown[] = ["serial", "bluetooth", "websocket", "virtual"];
  return kinds.includes(v.kind) && typeof v.label === "string" && typeof v.name === "string";
}

type Globals = typeof globalThis & { __setpointDeviceStore?: DeviceStore };

/**
 * The shared store. Kept on `globalThis` so that a hot reload in development does not orphan an open
 * port behind a second copy of this module.
 */
export function getDeviceStore(): DeviceStore {
  const globals = globalThis as Globals;
  globals.__setpointDeviceStore ??= new DeviceStore();
  return globals.__setpointDeviceStore;
}

/** The app-wide connection. Import this anywhere; it is safe during server rendering. */
export const device: DeviceStore = getDeviceStore();
