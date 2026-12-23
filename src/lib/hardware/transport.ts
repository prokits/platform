import type { LinkError } from "./errors";

export type TransportKind = "serial" | "bluetooth" | "websocket" | "virtual";

/** What a transport tells the link while it is open. */
export type TransportEvents = {
  /** Bytes from the robot, in whatever chunks they happened to arrive. */
  onData: (chunk: Uint8Array) => void;
  /** The connection ended by itself (cable pulled, robot switched off). Not called after `close()`. */
  onClose: (error: LinkError | null) => void;
};

/**
 * A two-way byte stream to a robot. The link does not care what carries the bytes.
 *
 * Implementations must queue writes so that two overlapping `write` calls go out whole and in order,
 * and must turn failures into `LinkError`s that say what to do next.
 */
export interface Transport {
  readonly kind: TransportKind;
  /** A human name for what is at the other end, for example "Arduino (USB)". */
  readonly label: string;
  /** Telemetry rate that suits this kind of connection. The link uses its default when absent. */
  readonly telemetryHz?: number;
  open(events: TransportEvents): Promise<void>;
  write(data: Uint8Array): Promise<void>;
  close(): Promise<void>;
}

export const TRANSPORT_NAME: { readonly [K in TransportKind]: string } = {
  serial: "USB",
  bluetooth: "Bluetooth",
  websocket: "Network",
  virtual: "Virtual rover",
};
