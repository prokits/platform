import { LinkError, describeOpenError, unsupportedError } from "./errors";
import { DEFAULT_BAUD } from "./protocol";
import { isWebSerialSupported } from "./support";
import type { Transport, TransportEvents } from "./transport";

/** USB vendor ids of the boards and USB-to-serial chips a rover is likely to use. */
const USB_VENDORS: { readonly [id: number]: string } = {
  0x2341: "Arduino",
  0x2a03: "Arduino",
  0x1a86: "CH340 board",
  0x10c4: "CP210x board",
  0x0403: "FTDI board",
  0x303a: "ESP32",
  0x2e8a: "Raspberry Pi Pico",
  0x239a: "Adafruit board",
  0x0d28: "micro:bit",
  0x1b4f: "SparkFun board",
  0x16c0: "Teensy",
};

export type SerialPortIdentity = { usbVendorId: number | null; usbProductId: number | null };

export function serialPortIdentity(port: SerialPort): SerialPortIdentity {
  const info = port.getInfo();
  return { usbVendorId: info.usbVendorId ?? null, usbProductId: info.usbProductId ?? null };
}

export function serialPortLabel(port: SerialPort): string {
  const { usbVendorId } = serialPortIdentity(port);
  const known = usbVendorId === null ? undefined : USB_VENDORS[usbVendorId];
  return known ? `${known} (USB)` : "USB serial device";
}

/**
 * Ask the learner to pick a port. Must be called from a click or key press.
 * Rejects with a `LinkError` of code `cancelled` when they close the chooser.
 */
export async function requestSerialPort(): Promise<SerialPort> {
  if (!isWebSerialSupported()) throw unsupportedError("serial");
  try {
    return await navigator.serial.requestPort();
  } catch (error) {
    throw describeOpenError(error, "serial");
  }
}

/**
 * Ports this site was already allowed to use, without showing a chooser. Pass the identity of the last
 * device to get that one back first.
 */
export async function rememberedSerialPorts(preferred?: SerialPortIdentity | null): Promise<SerialPort[]> {
  if (!isWebSerialSupported()) return [];
  try {
    const ports = await navigator.serial.getPorts();
    if (!preferred) return ports;
    const matches = (port: SerialPort) => {
      const id = serialPortIdentity(port);
      return id.usbVendorId === preferred.usbVendorId && id.usbProductId === preferred.usbProductId;
    };
    return [...ports.filter(matches), ...ports.filter((p) => !matches(p))];
  } catch {
    return [];
  }
}

export type SerialOptions = {
  /** Default 115200, which every Setpoint firmware uses. */
  baudRate?: number;
};

/** A USB cable, through the browser's Web Serial API (Chrome, Edge, Opera on a computer). */
export class WebSerialTransport implements Transport {
  readonly kind = "serial" as const;
  readonly port: SerialPort;
  readonly label: string;
  private baudRate: number;
  private events: TransportEvents | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private reading: Promise<void> | null = null;
  private closing = false;
  private onDisconnect = (): void => {
    this.lost(null);
  };

  constructor(port: SerialPort, options: SerialOptions = {}) {
    this.port = port;
    this.label = serialPortLabel(port);
    this.baudRate = options.baudRate ?? DEFAULT_BAUD;
  }

  async open(events: TransportEvents): Promise<void> {
    this.closing = false;
    try {
      await this.port.open({ baudRate: this.baudRate, dataBits: 8, stopBits: 1, parity: "none", flowControl: "none", bufferSize: 4096 });
    } catch (error) {
      throw describeOpenError(error, "serial");
    }
    this.events = events;
    try {
      // Boards with native USB (Pico, Leonardo, ESP32-S3) stay quiet until the host raises DTR.
      await this.port.setSignals({ dataTerminalReady: true });
    } catch {
      // Not every adapter has control lines. Carry on without.
    }
    if (!this.port.writable || !this.port.readable) {
      await this.port.close().catch(() => undefined);
      this.events = null;
      throw new LinkError("open-failed", "The port opened but cannot be read or written.", "Unplug the board, plug it back in, and connect again.");
    }
    this.writer = this.port.writable.getWriter();
    this.port.addEventListener("disconnect", this.onDisconnect);
    this.reading = this.readLoop();
  }

  private async readLoop(): Promise<void> {
    // A framing error or a full buffer ends one reader but leaves the port usable, so ask for another.
    // The port is gone for good once `readable` is null.
    while (!this.closing && this.port.readable) {
      const reader = this.port.readable.getReader();
      this.reader = reader;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value && value.length > 0) this.events?.onData(value);
        }
      } catch {
        // Fall through and look at port.readable again.
      } finally {
        this.reader = null;
        try {
          reader.releaseLock();
        } catch {
          // Already released.
        }
      }
    }
    if (!this.closing) this.lost(null);
  }

  private lost(error: LinkError | null): void {
    const events = this.events;
    if (!events || this.closing) return;
    this.events = null;
    void this.release();
    events.onClose(error);
  }

  async write(data: Uint8Array): Promise<void> {
    const writer = this.writer;
    if (!writer) throw new LinkError("lost", "The USB connection is closed.");
    // A stream writer queues by itself, so overlapping writes go out whole and in order.
    await writer.write(data);
  }

  async close(): Promise<void> {
    this.events = null;
    await this.release();
  }

  private async release(): Promise<void> {
    if (this.closing) return;
    this.closing = true;
    this.port.removeEventListener("disconnect", this.onDisconnect);
    try {
      await this.reader?.cancel();
    } catch {
      // The stream already failed.
    }
    try {
      await this.reading;
    } catch {
      // The read loop never throws, but be certain.
    }
    const writer = this.writer;
    this.writer = null;
    if (writer) {
      try {
        // abort() rather than close(): do not wait for bytes a dead device will never take.
        await writer.abort();
      } catch {
        // Already errored.
      }
      try {
        writer.releaseLock();
      } catch {
        // Already released.
      }
    }
    try {
      await this.port.close();
    } catch {
      // Already closed, or unplugged.
    }
  }
}
