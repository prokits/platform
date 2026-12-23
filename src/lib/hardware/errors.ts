import type { TransportKind } from "./transport";

/** Why a connection or a command failed. Stable strings, safe to switch on. */
export type LinkErrorCode =
  /** The browser lacks the API this kind of connection needs. */
  | "unsupported"
  /** The learner closed the browser's device chooser. Not really an error. */
  | "cancelled"
  /** The browser or operating system refused access. */
  | "permission"
  /** Another program has the port open. */
  | "busy"
  /** The port, device or socket would not open. */
  | "open-failed"
  /** The page is not on https or localhost, or mixes https with ws://. */
  | "insecure"
  /** It opened, and then nothing came back. */
  | "no-answer"
  /** Bytes arrived that are not text. Usually the wrong baud rate. */
  | "garbage"
  /** Text arrived, but it is not Setpoint Link. */
  | "wrong-firmware"
  /** The robot speaks a protocol version this page does not. */
  | "version"
  /** The connection dropped. */
  | "lost"
  /** The robot did not acknowledge a command in time. */
  | "timeout"
  /** The robot answered `err`. */
  | "rejected"
  /** The robot lacks the part the command needs. */
  | "missing-part"
  /** A command was sent while nothing is connected. */
  | "not-connected";

/** A failure a learner can act on: what happened, and what to try next. */
export class LinkError extends Error {
  readonly code: LinkErrorCode;
  /** What to do about it. */
  readonly hint: string | null;

  constructor(code: LinkErrorCode, message: string, hint: string | null = null) {
    super(message);
    this.name = "LinkError";
    this.code = code;
    this.hint = hint;
  }
}

/** The plain-data form of a LinkError, for stores and message passing. */
export type LinkProblem = { code: LinkErrorCode; message: string; hint: string | null };

export function toProblem(error: LinkError): LinkProblem {
  return { code: error.code, message: error.message, hint: error.hint };
}

const NEEDS_CHROME = "Open this page in Chrome or Edge on a computer.";

export function unsupportedError(kind: TransportKind): LinkError {
  switch (kind) {
    case "serial":
      return new LinkError("unsupported", "This browser cannot talk to USB devices.", NEEDS_CHROME);
    case "bluetooth":
      return new LinkError("unsupported", "This browser cannot talk to Bluetooth devices.", NEEDS_CHROME);
    case "websocket":
      return new LinkError("unsupported", "This browser cannot open network sockets.", "Use a current browser.");
    case "virtual":
      return new LinkError("unsupported", "The virtual rover cannot run here.", null);
  }
}

function domName(error: unknown): string {
  if (typeof error === "object" && error !== null && "name" in error) {
    const name = (error as { name: unknown }).name;
    if (typeof name === "string") return name;
  }
  return "";
}

function domMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "";
}

/**
 * Turn whatever a browser API threw into something a learner can act on.
 * Browsers report very different failures with the same few DOMException names, so this looks at the
 * name, then at the wording, then falls back to saying honestly what the browser said.
 */
export function describeOpenError(error: unknown, kind: TransportKind): LinkError {
  if (error instanceof LinkError) return error;
  const name = domName(error);
  const message = domMessage(error);
  const lower = message.toLowerCase();

  if (name === "NotFoundError" || name === "AbortError") {
    // The chooser was closed without picking anything.
    if (lower.includes("no port selected") || lower.includes("cancel") || lower.includes("chooser") || name === "AbortError") {
      return new LinkError("cancelled", "No device was chosen.");
    }
    return new LinkError("open-failed", "The device is no longer there.", "Unplug it, plug it back in, and connect again.");
  }
  if (name === "SecurityError" || name === "NotAllowedError") {
    return new LinkError(
      "permission",
      "The browser blocked access to the device.",
      kind === "bluetooth"
        ? "Turn Bluetooth on, allow the browser to use it in your system settings, then connect again."
        : "Connecting has to start from a click on this page. If it still fails, check the site's permissions.",
    );
  }
  if (kind === "serial") {
    if (name === "InvalidStateError" || lower.includes("already open")) {
      return new LinkError("busy", "This page already has that port open.", "Disconnect first, or reload the page.");
    }
    if (name === "NetworkError" || lower.includes("failed to open")) {
      return new LinkError(
        "busy",
        "The port would not open.",
        "Another program probably has it: close the Arduino serial monitor, Thonny or any other tab using this board. On Linux, add yourself to the dialout group.",
      );
    }
  }
  if (kind === "bluetooth") {
    if (name === "NetworkError" || lower.includes("gatt")) {
      return new LinkError(
        "open-failed",
        "The robot was found but would not connect.",
        "Move closer, check it is powered and not connected to another device, then try again.",
      );
    }
    if (lower.includes("no services") || lower.includes("service")) {
      return new LinkError(
        "wrong-firmware",
        "That device has no Setpoint Bluetooth service.",
        "Flash the Setpoint ESP32 firmware, or pick a different device.",
      );
    }
  }
  return new LinkError(
    "open-failed",
    kind === "websocket" ? "Could not reach the robot on the network." : "Could not open the connection.",
    message ? `The browser said: ${message}` : null,
  );
}
