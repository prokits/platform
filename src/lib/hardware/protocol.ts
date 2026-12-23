/**
 * Setpoint Link, version 1: the codec.
 *
 * Pure functions and one small buffer class. No DOM, no timers, no imports, so it runs the same in the
 * page, in a worker and in Node. The wire format is specified in docs/hardware/protocol.md; the reference
 * firmware in firmware/ implements the robot's side of exactly these lines.
 */

export const LINK_VERSION = 1;
/** Serial speed every Setpoint firmware uses. */
export const DEFAULT_BAUD = 115200;
/** The robot stops by itself this long after the last wheel command. */
export const WATCHDOG_MS = 500;
export const DEFAULT_TELEMETRY_HZ = 20;
export const MAX_TELEMETRY_HZ = 50;
/** Longest line a robot has to accept, without the line ending. */
export const MAX_COMMAND_LENGTH = 48;
/** Longest line a host has to accept, without the line ending. */
export const MAX_LINE_LENGTH = 240;
export const MAX_BEEP_MS = 5000;
export const MAX_LINE_SENSORS = 8;
export const MAX_SCAN_POINTS = 720;
/** Scan readings per `C` line in the reference implementations. */
export const SCAN_CHUNK = 12;

/* -------------------------------------------------------------------------- */
/*  Numbers and checksums                                                     */
/* -------------------------------------------------------------------------- */

const NUMBER = /^[+-]?(?:\d{1,9}(?:\.\d{0,9})?|\.\d{1,9})$/;
const INTEGER = /^[+-]?\d{1,10}$/;

/** Parse a plain decimal. Returns null for anything else: exponents, hex, "NaN", empty text. */
export function parseNumber(text: string): number | null {
  if (!NUMBER.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

export function parseInteger(text: string): number | null {
  if (!INTEGER.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}

/** Shortest plain decimal with at most `decimals` places: 0.5, -0.25, 1, 0. Never "-0" or an exponent. */
export function formatNumber(value: number, decimals = 3): string {
  if (!Number.isFinite(value)) return "0";
  let text = value.toFixed(decimals);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  return text === "-0" ? "0" : text;
}

/** XOR of every character code. The same sum NMEA uses for GPS sentences. */
export function checksum(text: string): number {
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum ^= text.charCodeAt(i) & 0xff;
  return sum;
}

/** Add the `*HH` checksum to a line body. */
export function withChecksum(body: string): string {
  return `${body}*${checksum(body).toString(16).toUpperCase().padStart(2, "0")}`;
}

export type Unframed = { ok: true; body: string; checked: boolean } | { ok: false };

/** Check and remove a trailing `*HH`. A line with no `*` passes unchecked; a wrong or malformed one fails. */
export function stripChecksum(line: string): Unframed {
  const star = line.indexOf("*");
  if (star === -1) return { ok: true, body: line, checked: false };
  if (star !== line.length - 3) return { ok: false };
  const digits = line.slice(star + 1);
  if (!/^[0-9a-fA-F]{2}$/.test(digits)) return { ok: false };
  const body = line.slice(0, star);
  if (parseInt(digits, 16) !== checksum(body)) return { ok: false };
  return { ok: true, body, checked: true };
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

function tokens(body: string): string[] {
  return body.split(" ").filter((part) => part.length > 0);
}

/* -------------------------------------------------------------------------- */
/*  Splitting a byte stream into lines                                        */
/* -------------------------------------------------------------------------- */

/**
 * Turns arbitrary chunks of bytes into whole lines.
 *
 * Bytes arrive however the transport likes: one at a time, three lines at once, a line cut in half.
 * A line that is too long or contains a byte outside printable ASCII is dropped whole, and the splitter
 * carries on at the next line ending. That is all the resynchronisation the protocol needs.
 */
export class LineSplitter {
  readonly maxLength: number;
  /** Bytes seen. */
  bytes = 0;
  /** Lines handed on. */
  lines = 0;
  /** Lines thrown away for being too long or not printable ASCII. */
  dropped = 0;
  /** How many of those were too long. */
  tooLong = 0;
  private buffer: number[] = [];
  private bad = false;

  constructor(maxLength: number = MAX_LINE_LENGTH) {
    this.maxLength = maxLength;
  }

  push(chunk: Uint8Array): string[] {
    const out: string[] = [];
    this.bytes += chunk.length;
    for (let i = 0; i < chunk.length; i++) {
      const byte = chunk[i];
      if (byte === 0x0a || byte === 0x0d) {
        if (this.bad) this.dropped += 1;
        else if (this.buffer.length > 0) {
          out.push(String.fromCharCode(...this.buffer));
          this.lines += 1;
        }
        this.buffer.length = 0;
        this.bad = false;
      } else if (this.bad) {
        // Already condemned: skip to the next line ending.
      } else if (byte < 0x20 || byte > 0x7e) {
        this.bad = true;
        this.buffer.length = 0;
      } else if (this.buffer.length >= this.maxLength) {
        this.bad = true;
        this.tooLong += 1;
        this.buffer.length = 0;
      } else {
        this.buffer.push(byte);
      }
    }
    return out;
  }

  /** True while a line is partly received. */
  get pending(): boolean {
    return this.bad || this.buffer.length > 0;
  }

  reset(): void {
    this.buffer.length = 0;
    this.bad = false;
    this.bytes = 0;
    this.lines = 0;
    this.dropped = 0;
    this.tooLong = 0;
  }
}

const encoder = new TextEncoder();

/** ASCII text to bytes. */
export function toBytes(text: string): Uint8Array {
  return encoder.encode(text);
}

/* -------------------------------------------------------------------------- */
/*  Host to robot                                                             */
/* -------------------------------------------------------------------------- */

export type Command =
  | { type: "hello" }
  | { type: "wheels"; left: number; right: number }
  | { type: "stop" }
  | { type: "led"; r: number; g: number; b: number }
  | { type: "beep"; hz: number; ms: number }
  | { type: "rate"; hz: number }
  | { type: "sample" }
  | { type: "zero" };

/** The one-letter name of each command on the wire. */
export const VERB: { readonly [K in Command["type"]]: string } = {
  hello: "H",
  wheels: "W",
  stop: "S",
  led: "L",
  beep: "B",
  rate: "R",
  sample: "T",
  zero: "Z",
};

/** The text of a command, without checksum or line ending. Values are clamped to what the protocol allows. */
export function commandBody(command: Command): string {
  switch (command.type) {
    case "hello":
      return "H";
    case "wheels":
      return `W ${formatNumber(clamp(command.left || 0, -1, 1))} ${formatNumber(clamp(command.right || 0, -1, 1))}`;
    case "stop":
      return "S";
    case "led":
      return `L ${formatNumber(clamp(command.r || 0, 0, 1), 2)} ${formatNumber(clamp(command.g || 0, 0, 1), 2)} ${formatNumber(clamp(command.b || 0, 0, 1), 2)}`;
    case "beep":
      return `B ${Math.round(clamp(command.hz || 0, 0, 20000))} ${Math.round(clamp(command.ms || 0, 0, MAX_BEEP_MS))}`;
    case "rate":
      return `R ${Math.trunc(clamp(command.hz || 0, 0, MAX_TELEMETRY_HZ))}`;
    case "sample":
      return "T";
    case "zero":
      return "Z";
  }
}

/** A command as one wire line, without the line ending. */
export function encodeCommand(command: Command, options: { checksum?: boolean } = {}): string {
  const body = commandBody(command);
  return options.checksum === false ? body : withChecksum(body);
}

export const ERROR = {
  unknownCommand: 1,
  badArguments: 2,
  lineTooLong: 3,
  badChecksum: 4,
  noSuchPart: 5,
} as const;

export const ERROR_TEXT: { readonly [code: number]: string } = {
  1: "unknown command",
  2: "bad arguments",
  3: "line too long",
  4: "bad checksum",
  5: "no such part",
};

export type CommandParse = { ok: true; command: Command } | { ok: false; code: number; verb: string };

/**
 * The robot's side: read one command line. This is what the virtual rover runs, and it mirrors the
 * parser in the reference firmware decision for decision.
 */
export function parseCommand(line: string): CommandParse {
  if (line.length > MAX_COMMAND_LENGTH) return { ok: false, code: ERROR.lineTooLong, verb: "?" };
  const unframed = stripChecksum(line);
  if (!unframed.ok) return { ok: false, code: ERROR.badChecksum, verb: "?" };
  const parts = tokens(unframed.body);
  if (parts.length === 0 || parts[0].length !== 1) return { ok: false, code: ERROR.unknownCommand, verb: "?" };
  const verb = parts[0].toUpperCase();
  if (!"HWSLBRTZ".includes(verb)) return { ok: false, code: ERROR.unknownCommand, verb: /^[A-Z]$/.test(verb) ? verb : "?" };
  const bad: CommandParse = { ok: false, code: ERROR.badArguments, verb };
  const args: number[] = [];
  for (const part of parts.slice(1)) {
    const value = parseNumber(part);
    if (value === null) return bad;
    args.push(value);
  }
  switch (verb) {
    case "H":
      return args.length === 0 ? { ok: true, command: { type: "hello" } } : bad;
    case "W":
      return args.length === 2
        ? { ok: true, command: { type: "wheels", left: clamp(args[0], -1, 1), right: clamp(args[1], -1, 1) } }
        : bad;
    case "S":
      return args.length === 0 ? { ok: true, command: { type: "stop" } } : bad;
    case "L":
      return args.length === 3
        ? { ok: true, command: { type: "led", r: clamp(args[0], 0, 1), g: clamp(args[1], 0, 1), b: clamp(args[2], 0, 1) } }
        : bad;
    case "B":
      if (args.length < 1 || args.length > 2 || args[0] < 0 || (args.length === 2 && args[1] < 0)) return bad;
      return {
        ok: true,
        command: {
          type: "beep",
          hz: Math.trunc(clamp(args[0], 0, 20000)),
          ms: Math.trunc(clamp(args.length === 2 ? args[1] : 100, 0, MAX_BEEP_MS)),
        },
      };
    case "R":
      if (args.length > 1 || (args.length === 1 && args[0] < 0)) return bad;
      return {
        ok: true,
        command: { type: "rate", hz: Math.trunc(clamp(args.length === 1 ? args[0] : DEFAULT_TELEMETRY_HZ, 0, MAX_TELEMETRY_HZ)) },
      };
    case "T":
      return args.length === 0 ? { ok: true, command: { type: "sample" } } : bad;
    default:
      return args.length === 0 ? { ok: true, command: { type: "zero" } } : bad;
  }
}

/* -------------------------------------------------------------------------- */
/*  Robot to host                                                             */
/* -------------------------------------------------------------------------- */

/** The optional parts a robot reports in its hello. */
export type Capabilities = {
  /** Wheel encoders. */
  encoders: boolean;
  /** Number of line sensors, 0 when there are none. */
  line: number;
  bumper: boolean;
  /** A gyro that reports heading. */
  heading: boolean;
  led: boolean;
  beep: boolean;
  /** Battery voltage sensing. */
  battery: boolean;
  /** Readings per revolution of a 360° scanner, 0 when there is none. */
  scan: number;
};

/** A robot's spec sheet, as it reports it. Lengths in metres, speeds in m/s. */
export type DeviceInfo = {
  /** Protocol version the robot speaks. */
  protocol: number;
  /** Firmware name. */
  name: string;
  /** Firmware version. */
  firmware: string;
  /** Distance between the wheels. */
  wheelBase: number;
  wheelRadius: number;
  /** Encoder counts per wheel revolution. 0 when the robot has no encoders. */
  ticksPerRev: number;
  /** Wheel rim speed at full command. */
  maxSpeed: number;
  /** Largest distance the range sensor reports. */
  rangeMax: number;
  watchdogMs: number;
  caps: Capabilities;
};

/** One telemetry line. A field is null when the robot did not send it. */
export type TelemetrySample = {
  /** Robot clock, milliseconds since it booted. */
  ms: number;
  /** Front range sensor, m. */
  range: number | null;
  /** Encoder ticks, left then right. */
  encoders: [number, number] | null;
  /** Line sensors left to right: 1 is bright floor, 0 is dark tape. */
  line: number[] | null;
  bumper: boolean | null;
  /** Gyro heading, rad, counter-clockwise positive, unbounded. */
  heading: number | null;
  /** Battery voltage, V. */
  battery: number | null;
};

export type DeviceMessage =
  | { type: "hello"; info: DeviceInfo }
  | { type: "telemetry"; sample: TelemetrySample }
  | { type: "scan"; ms: number; start: number; values: number[] }
  | { type: "ok"; verb: string; value: number | null }
  | { type: "error"; code: number; verb: string; text: string }
  | { type: "event"; name: string; detail: string }
  | { type: "log"; text: string };

function keyValues(parts: string[]): Map<string, string> | null {
  const map = new Map<string, string>();
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq <= 0) return null;
    map.set(part.slice(0, eq), part.slice(eq + 1));
  }
  return map;
}

function numberList(text: string, maxCount: number): number[] | null {
  const parts = text.split(",");
  if (parts.length === 0 || parts.length > maxCount) return null;
  const out: number[] = [];
  for (const part of parts) {
    const value = parseNumber(part);
    if (value === null) return null;
    out.push(value);
  }
  return out;
}

const TOKEN = /^[A-Za-z0-9._+-]{1,32}$/;

function parseHello(parts: string[]): DeviceMessage | null {
  const kv = keyValues(parts);
  if (!kv) return null;
  const need = (key: string, min: number, max: number): number | null => {
    const raw = kv.get(key);
    const value = raw === undefined ? null : parseNumber(raw);
    return value !== null && value >= min && value <= max ? value : null;
  };
  const optional = (key: string, fallback: number, min: number, max: number): number | null => {
    if (!kv.has(key)) return fallback;
    return need(key, min, max);
  };
  const protocol = need("link", 1, 9999);
  const wheelBase = need("wb", 0.001, 10);
  const wheelRadius = need("wr", 0.001, 10);
  const maxSpeed = need("vmax", 0.001, 100);
  const rangeMax = need("rmax", 0.01, 1000);
  const line = optional("line", 0, 0, MAX_LINE_SENSORS);
  const scan = optional("scan", 0, 0, MAX_SCAN_POINTS);
  const watchdogMs = optional("wdt", WATCHDOG_MS, 1, 60000);
  if (protocol === null || wheelBase === null || wheelRadius === null || maxSpeed === null || rangeMax === null) return null;
  if (line === null || scan === null || watchdogMs === null) return null;
  if (!Number.isInteger(protocol) || !Number.isInteger(line) || !Number.isInteger(scan)) return null;

  const listed = new Set((kv.get("caps") ?? "").split(",").filter((c) => c.length > 0));
  const encoders = listed.has("enc");
  const ticksPerRev = encoders ? need("tpr", 0.001, 1e7) : (optional("tpr", 0, 0, 1e7) ?? 0);
  if (ticksPerRev === null) return null;

  const name = kv.get("name") ?? "robot";
  const firmware = kv.get("fw") ?? "unknown";
  if (!TOKEN.test(name) || !TOKEN.test(firmware)) return null;

  return {
    type: "hello",
    info: {
      protocol,
      name,
      firmware,
      wheelBase,
      wheelRadius,
      ticksPerRev,
      maxSpeed,
      rangeMax,
      watchdogMs,
      caps: {
        encoders,
        line,
        bumper: listed.has("bump"),
        heading: listed.has("imu"),
        led: listed.has("led"),
        beep: listed.has("beep"),
        battery: listed.has("batt"),
        scan,
      },
    },
  };
}

function parseTelemetry(parts: string[]): DeviceMessage | null {
  if (parts.length < 1) return null;
  const ms = parseInteger(parts[0]);
  if (ms === null || ms < 0 || ms > 0xffffffff) return null;
  const kv = keyValues(parts.slice(1));
  if (!kv) return null;
  const sample: TelemetrySample = { ms, range: null, encoders: null, line: null, bumper: null, heading: null, battery: null };
  for (const [key, raw] of kv) {
    switch (key) {
      case "r": {
        const value = parseNumber(raw);
        if (value === null || value < 0 || value > 1000) return null;
        sample.range = value;
        break;
      }
      case "e": {
        const pair = raw.split(",");
        if (pair.length !== 2) return null;
        const left = parseInteger(pair[0]);
        const right = parseInteger(pair[1]);
        if (left === null || right === null) return null;
        sample.encoders = [left, right];
        break;
      }
      case "l": {
        const values = numberList(raw, MAX_LINE_SENSORS);
        if (!values || values.some((v) => v < -0.05 || v > 1.05)) return null;
        sample.line = values.map((v) => clamp(v, 0, 1));
        break;
      }
      case "b":
        if (raw !== "0" && raw !== "1") return null;
        sample.bumper = raw === "1";
        break;
      case "h": {
        const value = parseNumber(raw);
        if (value === null) return null;
        sample.heading = value;
        break;
      }
      case "v": {
        const value = parseNumber(raw);
        if (value === null || value < 0 || value > 1000) return null;
        sample.battery = value;
        break;
      }
      default:
        // A key from a newer robot. Ignore it.
        break;
    }
  }
  return { type: "telemetry", sample };
}

function parseScan(parts: string[]): DeviceMessage | null {
  if (parts.length !== 3) return null;
  const ms = parseInteger(parts[0]);
  const start = parseInteger(parts[1]);
  const values = numberList(parts[2], 64);
  if (ms === null || ms < 0 || start === null || start < 0 || start >= MAX_SCAN_POINTS || !values) return null;
  if (values.some((v) => v < 0 || v > 1000)) return null;
  return { type: "scan", ms, start, values };
}

/**
 * The host's side: read one line from the robot. Returns null for anything that is not a valid
 * Setpoint Link line, so the caller can count it and move on.
 */
export function parseLine(line: string): DeviceMessage | null {
  const unframed = stripChecksum(line);
  if (!unframed.ok) return null;
  const body = unframed.body;
  if (body.startsWith("#")) return { type: "log", text: body.slice(1).trim() };
  const parts = tokens(body);
  if (parts.length === 0) return null;
  switch (parts[0]) {
    case "hello":
      return parseHello(parts.slice(1));
    case "T":
      return parseTelemetry(parts.slice(1));
    case "C":
      return parseScan(parts.slice(1));
    case "ok": {
      if (parts.length < 2 || parts.length > 3 || !/^[A-Z]$/.test(parts[1])) return null;
      const value = parts.length === 3 ? parseNumber(parts[2]) : null;
      if (parts.length === 3 && value === null) return null;
      return { type: "ok", verb: parts[1], value };
    }
    case "err": {
      if (parts.length < 3) return null;
      const code = parseInteger(parts[1]);
      if (code === null || code < 0 || !/^[A-Z?]$/.test(parts[2])) return null;
      return { type: "error", code, verb: parts[2], text: parts.slice(3).join(" ") };
    }
    case "ev":
      if (parts.length < 2 || !TOKEN.test(parts[1])) return null;
      return { type: "event", name: parts[1], detail: parts.slice(2).join(" ") };
    default:
      return null;
  }
}

/* ------------------------- formatting, for the robot's side ---------------- */

export function formatHello(info: DeviceInfo): string {
  const caps: string[] = [];
  if (info.caps.encoders) caps.push("enc");
  if (info.caps.bumper) caps.push("bump");
  if (info.caps.heading) caps.push("imu");
  if (info.caps.led) caps.push("led");
  if (info.caps.beep) caps.push("beep");
  if (info.caps.battery) caps.push("batt");
  const parts = [`hello link=${info.protocol}`, `name=${info.name}`, `fw=${info.firmware}`];
  if (caps.length > 0) parts.push(`caps=${caps.join(",")}`);
  if (info.caps.line > 0) parts.push(`line=${info.caps.line}`);
  if (info.caps.scan > 0) parts.push(`scan=${info.caps.scan}`);
  parts.push(`wb=${formatNumber(info.wheelBase, 4)}`, `wr=${formatNumber(info.wheelRadius, 4)}`);
  if (info.caps.encoders) parts.push(`tpr=${formatNumber(info.ticksPerRev, 2)}`);
  parts.push(`vmax=${formatNumber(info.maxSpeed, 3)}`, `rmax=${formatNumber(info.rangeMax, 2)}`, `wdt=${Math.round(info.watchdogMs)}`);
  return parts.join(" ");
}

export function formatTelemetry(sample: TelemetrySample): string {
  const parts = [`T ${Math.trunc(sample.ms) >>> 0}`];
  if (sample.range !== null) parts.push(`r=${formatNumber(sample.range, 3)}`);
  if (sample.encoders) parts.push(`e=${Math.trunc(sample.encoders[0])},${Math.trunc(sample.encoders[1])}`);
  if (sample.line) parts.push(`l=${sample.line.map((v) => formatNumber(clamp(v, 0, 1), 2)).join(",")}`);
  if (sample.bumper !== null) parts.push(`b=${sample.bumper ? 1 : 0}`);
  if (sample.heading !== null) parts.push(`h=${formatNumber(sample.heading, 3)}`);
  if (sample.battery !== null) parts.push(`v=${formatNumber(sample.battery, 2)}`);
  return parts.join(" ");
}

export function formatScan(ms: number, start: number, values: readonly number[]): string {
  return `C ${Math.trunc(ms) >>> 0} ${start} ${values.map((v) => formatNumber(v, 2)).join(",")}`;
}

export function formatOk(verb: string, value?: number): string {
  return value === undefined ? `ok ${verb}` : `ok ${verb} ${formatNumber(value)}`;
}

export function formatError(code: number, verb: string): string {
  return `err ${code} ${verb} ${ERROR_TEXT[code] ?? "error"}`;
}

export function formatEvent(name: string, detail?: string): string {
  return detail ? `ev ${name} ${detail}` : `ev ${name}`;
}

/* -------------------------------------------------------------------------- */
/*  Geometry                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Forward speed (m/s) and turn rate (rad/s, counter-clockwise positive) to wheel commands as fractions
 * of full speed. When a wheel would exceed full speed both are scaled down together, so the robot
 * follows the curve it was asked for, only slower.
 */
export function driveToWheels(
  v: number,
  w: number,
  geometry: Pick<DeviceInfo, "wheelBase" | "maxSpeed">,
): { left: number; right: number } {
  const half = (w * geometry.wheelBase) / 2;
  let left = (v - half) / geometry.maxSpeed;
  let right = (v + half) / geometry.maxSpeed;
  const over = Math.max(Math.abs(left), Math.abs(right));
  if (over > 1) {
    left /= over;
    right /= over;
  }
  return { left: Number.isFinite(left) ? left : 0, right: Number.isFinite(right) ? right : 0 };
}

/** Encoder ticks to distance rolled by that wheel, m. */
export function ticksToMetres(ticks: number, info: Pick<DeviceInfo, "ticksPerRev" | "wheelRadius">): number {
  return info.ticksPerRev > 0 ? (ticks / info.ticksPerRev) * 2 * Math.PI * info.wheelRadius : 0;
}
