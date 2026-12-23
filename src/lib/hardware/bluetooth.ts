import { LinkError, describeOpenError, unsupportedError } from "./errors";
import { isWebBluetoothSupported } from "./support";
import type { Transport, TransportEvents } from "./transport";

/** Nordic UART Service: the de facto "serial port over Bluetooth LE". */
export const NUS_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
/** On Nordic and ESP32 firmware the central writes here. */
export const NUS_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
/** On Nordic and ESP32 firmware the peripheral notifies here. */
export const NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

/** Bytes that fit in one packet on the smallest allowed connection (ATT MTU 23). */
const PACKET = 20;

/**
 * Ask the learner to pick a Bluetooth robot. Must be called from a click or key press.
 * Rejects with a `LinkError` of code `cancelled` when they close the chooser.
 */
export async function requestBluetoothDevice(): Promise<BluetoothDevice> {
  if (!isWebBluetoothSupported()) throw unsupportedError("bluetooth");
  try {
    return await navigator.bluetooth.requestDevice({
      // Some boards advertise the service, some only a name. Accept either.
      filters: [{ services: [NUS_SERVICE] }, { namePrefix: "Setpoint" }, { namePrefix: "BBC micro:bit" }],
      optionalServices: [NUS_SERVICE],
    });
  } catch (error) {
    throw describeOpenError(error, "bluetooth");
  }
}

/** A robot over Bluetooth LE, through the Nordic UART Service (ESP32 and micro:bit class boards). */
export class WebBluetoothTransport implements Transport {
  readonly kind = "bluetooth" as const;
  readonly device: BluetoothDevice;
  readonly label: string;
  /** Bluetooth packets are small; ten lines a second keeps the link comfortable. */
  readonly telemetryHz = 10;
  private events: TransportEvents | null = null;
  private toRobot: BluetoothRemoteGATTCharacteristic | null = null;
  private fromRobot: BluetoothRemoteGATTCharacteristic | null = null;
  private withoutResponse = false;
  private chain: Promise<void> = Promise.resolve();
  private onNotify = (event: Event): void => {
    const view = (event.target as BluetoothRemoteGATTCharacteristic).value;
    if (!view || view.byteLength === 0) return;
    // Copy: the browser reuses the buffer for the next packet.
    this.events?.onData(new Uint8Array(view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength)));
  };
  private onDisconnected = (): void => {
    const events = this.events;
    if (!events) return;
    this.detach();
    events.onClose(null);
  };

  constructor(device: BluetoothDevice) {
    this.device = device;
    this.label = device.name ? `${device.name} (Bluetooth)` : "Bluetooth robot";
  }

  async open(events: TransportEvents): Promise<void> {
    const gatt = this.device.gatt;
    if (!gatt) throw new LinkError("open-failed", "That Bluetooth device cannot be connected to.", "Pick a different device.");
    try {
      const server = await gatt.connect();
      const service = await server.getPrimaryService(NUS_SERVICE);
      const characteristics = await service.getCharacteristics();
      // Nordic and micro:bit give the two characteristics opposite jobs, so choose by what each can do.
      const fromRobot = characteristics.find((c) => c.properties.notify || c.properties.indicate);
      const toRobot = characteristics.find((c) => c !== fromRobot && (c.properties.write || c.properties.writeWithoutResponse));
      if (!fromRobot || !toRobot) {
        throw new LinkError("wrong-firmware", "That device has a serial service this page cannot use.", "Flash the Setpoint firmware for your board.");
      }
      this.fromRobot = fromRobot;
      this.toRobot = toRobot;
      this.withoutResponse = toRobot.properties.writeWithoutResponse;
      this.events = events;
      this.chain = Promise.resolve();
      fromRobot.addEventListener("characteristicvaluechanged", this.onNotify);
      this.device.addEventListener("gattserverdisconnected", this.onDisconnected);
      await fromRobot.startNotifications();
    } catch (error) {
      this.detach();
      try {
        gatt.disconnect();
      } catch {
        // Never connected.
      }
      throw describeOpenError(error, "bluetooth");
    }
  }

  write(data: Uint8Array): Promise<void> {
    // GATT allows one operation at a time, so every packet waits for the one before.
    const run = this.chain.then(async () => {
      const characteristic = this.toRobot;
      if (!characteristic) throw new LinkError("lost", "The Bluetooth connection is closed.");
      for (let offset = 0; offset < data.length; offset += PACKET) {
        const packet = data.slice(offset, offset + PACKET);
        if (this.withoutResponse) await characteristic.writeValueWithoutResponse(packet);
        else await characteristic.writeValueWithResponse(packet);
      }
    });
    this.chain = run.catch(() => undefined);
    return run;
  }

  async close(): Promise<void> {
    const fromRobot = this.fromRobot;
    this.detach();
    try {
      await fromRobot?.stopNotifications();
    } catch {
      // Already gone.
    }
    try {
      this.device.gatt?.disconnect();
    } catch {
      // Already disconnected.
    }
  }

  private detach(): void {
    this.events = null;
    this.fromRobot?.removeEventListener("characteristicvaluechanged", this.onNotify);
    this.device.removeEventListener("gattserverdisconnected", this.onDisconnected);
    this.fromRobot = null;
    this.toRobot = null;
  }
}
