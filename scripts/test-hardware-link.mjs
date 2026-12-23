#!/usr/bin/env node
/**
 * Tests for the hardware link (src/lib/hardware).
 *
 *   node scripts/test-hardware-link.mjs [--filter=text] [--wire]
 *
 * Runs the real TypeScript sources: Node strips the types, and the small resolver below teaches it the
 * "@/…" alias and extensionless imports. No browser, no hardware, no extra dependencies.
 *
 * What it covers:
 *   1. the codec round-trips every command and every kind of line
 *   2. the line splitter survives garbage and any way of cutting the stream into chunks
 *   3. the virtual firmware obeys the protocol (deterministic, no timers)
 *   4. DeviceLink drives the virtual rover end to end in real time, including the watchdog
 *   5. DeviceLink says the right thing when the other end is silent, garbled, wrong, or reboots
 *   6. the WebSocket transport, against a fake socket
 *   7. the reference firmware itself (firmware/tests), compiled for a pretend board, when a C++
 *      compiler and python3 are installed. Skip with --no-firmware.
 *   8. the hardware page's own data: its wiring tables against the firmware's pins, and the zip download
 *
 * --wire prints the lines that cross the wire during the end-to-end tests.
 */
import { registerHooks } from "node:module";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

function resolveSource(base) {
  for (const candidate of [base, `${base}.ts`, path.join(base, "index.ts")]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    let file = null;
    if (specifier.startsWith("@/")) {
      file = resolveSource(path.join(src, specifier.slice(2)));
    } else if (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith("file:")) {
      const parent = fileURLToPath(context.parentURL);
      if (parent.startsWith(src)) file = resolveSource(path.resolve(path.dirname(parent), specifier));
    }
    if (file) return { url: pathToFileURL(file).href, format: "module-typescript", shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const P = await import("@/lib/hardware/protocol");
const { DeviceLink } = await import("@/lib/hardware/link");
const { LinkError } = await import("@/lib/hardware/errors");
const { VirtualFirmware, VirtualRoverTransport, createDemoWorld, wireBytes } = await import("@/lib/hardware/virtual");
const { WebSocketTransport, normaliseSocketUrl, isBlockedMixedContent } = await import("@/lib/hardware/websocket");
const { HardwareRobot, RobotApiError } = await import("@/lib/hardware/robot");
const { DeviceStore } = await import("@/lib/hardware/store");
const { Rover } = await import("@/lib/sim/rover");
const { createRng } = await import("@/lib/sim/rng");

/* --------------------------------- harness --------------------------------- */

const filter = process.argv.find((a) => a.startsWith("--filter="))?.slice(9) ?? "";
const showWire = process.argv.includes("--wire");
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

class AssertionError extends Error {}
function assert(condition, message) {
  if (!condition) throw new AssertionError(message);
}
function equal(actual, expected, message = "") {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new AssertionError(`${message ? `${message}: ` : ""}expected ${e}, got ${a}`);
}
function near(actual, expected, tolerance, message = "") {
  if (!(Math.abs(actual - expected) <= tolerance)) {
    throw new AssertionError(`${message ? `${message}: ` : ""}expected ${expected} ± ${tolerance}, got ${actual}`);
  }
}
async function rejects(promise, code, message = "") {
  try {
    await promise;
  } catch (error) {
    assert(error instanceof LinkError, `${message}: expected a LinkError, got ${error}`);
    if (code) equal(error.code, code, message || "error code");
    return error;
  }
  throw new AssertionError(`${message || "promise"}: expected a rejection`);
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(predicate, timeoutMs, what) {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new AssertionError(`timed out after ${timeoutMs} ms waiting for ${what}`);
    await sleep(5);
  }
}
const bytes = (text) => P.toBytes(text);
const ascii = (data) => String.fromCharCode(...data);

/** Collects a link's events so tests can ask what happened. */
function watch(link) {
  const log = { states: [], events: [], wire: [], telemetry: [] };
  link.subscribe((event) => {
    if (event.type === "status") {
      if (log.states.at(-1) !== event.status.state) log.states.push(event.status.state);
    } else if (event.type === "telemetry") log.telemetry.push(event.telemetry);
    else if (event.type === "wire") {
      log.wire.push(`${event.direction === "tx" ? ">" : "<"} ${event.text}`);
      if (showWire) console.log(`      ${event.direction === "tx" ? ">" : "<"} ${event.text}`);
    } else log.events.push(event.type);
  });
  return log;
}

/** A transport whose robot side is a function, for rehearsing misbehaviour. */
function scripted(onWrite, { kind = "serial", onOpen } = {}) {
  const transport = {
    kind,
    label: "Scripted device",
    events: null,
    written: "",
    async open(events) {
      transport.events = events;
      onOpen?.(transport);
    },
    async write(data) {
      if (!transport.events) throw new LinkError("lost", "closed");
      const text = ascii(data);
      transport.written += text;
      onWrite?.(text, transport);
    },
    async close() {
      transport.events = null;
    },
    say(text) {
      transport.events?.onData(bytes(text));
    },
    sayBytes(data) {
      transport.events?.onData(data);
    },
  };
  return transport;
}

const HELLO_BODY = "hello link=1 name=test-bot fw=0.1 caps=enc,led wb=0.12 wr=0.03 tpr=20 vmax=0.4 rmax=4 wdt=500";

/* ------------------------------ 1. the codec ------------------------------- */

test("checksum is the XOR of the characters, in two upper-case hex digits", () => {
  equal(P.checksum(""), 0);
  equal(P.checksum("H"), 0x48);
  equal(P.withChecksum("H"), "H*48");
  equal(P.withChecksum("W 0.5 0.5"), `W 0.5 0.5*${(0x57 ^ 0x20 ^ 0x30 ^ 0x2e ^ 0x35 ^ 0x20 ^ 0x30 ^ 0x2e ^ 0x35).toString(16).toUpperCase().padStart(2, "0")}`);
  equal(P.stripChecksum("H*48"), { ok: true, body: "H", checked: true });
  equal(P.stripChecksum("H"), { ok: true, body: "H", checked: false });
  equal(P.stripChecksum("H*49").ok, false, "wrong sum");
  equal(P.stripChecksum("H*4").ok, false, "short sum");
  equal(P.stripChecksum("H*4G").ok, false, "not hex");
  equal(P.stripChecksum("H*48 ").ok, false, "trailing text");
  equal(P.stripChecksum("a*b*48").ok, false, "two stars");
});

test("numbers are plain decimals and nothing else", () => {
  equal(P.formatNumber(0.5), "0.5");
  equal(P.formatNumber(-0.25), "-0.25");
  equal(P.formatNumber(1), "1");
  equal(P.formatNumber(-0.0001), "0");
  equal(P.formatNumber(0.1 + 0.2), "0.3");
  equal(P.formatNumber(1e-9), "0");
  equal(P.formatNumber(NaN), "0");
  equal(P.formatNumber(123456.789, 2), "123456.79");
  for (const good of ["0", "1", "-1", "+0.5", "0.5", ".5", "5.", "-12.125"]) assert(P.parseNumber(good) !== null, `should parse ${good}`);
  for (const bad of ["", "-", ".", "1e3", "0x10", "NaN", "Infinity", "1,5", "1 ", " 1", "--1", "1.2.3", "１"]) {
    equal(P.parseNumber(bad), null, `should reject "${bad}"`);
  }
  equal(P.parseInteger("-42"), -42);
  equal(P.parseInteger("4.2"), null);
});

test("every command round-trips through encode and the robot-side parser", () => {
  const rng = createRng(11);
  const q = (x, d) => Number(x.toFixed(d));
  for (let i = 0; i < 400; i++) {
    const commands = [
      { type: "hello" },
      { type: "stop" },
      { type: "sample" },
      { type: "zero" },
      { type: "wheels", left: q(rng.range(-1, 1), 3), right: q(rng.range(-1, 1), 3) },
      { type: "led", r: q(rng.next(), 2), g: q(rng.next(), 2), b: q(rng.next(), 2) },
      { type: "beep", hz: Math.round(rng.range(0, 5000)), ms: Math.round(rng.range(0, 5000)) },
      { type: "rate", hz: Math.round(rng.range(0, 50)) },
    ];
    for (const command of commands) {
      for (const sum of [true, false]) {
        const line = P.encodeCommand(command, { checksum: sum });
        assert(line.length <= P.MAX_COMMAND_LENGTH, `"${line}" is longer than a robot must accept`);
        assert(/^[\x20-\x7e]+$/.test(line), "printable ASCII only");
        const parsed = P.parseCommand(line);
        assert(parsed.ok, `"${line}" did not parse`);
        equal(parsed.command, command, line);
      }
    }
  }
});

test("commands are clamped, not rejected, when out of range", () => {
  equal(P.commandBody({ type: "wheels", left: 7, right: -7 }), "W 1 -1");
  equal(P.commandBody({ type: "wheels", left: NaN, right: Infinity }), "W 0 1");
  equal(P.commandBody({ type: "rate", hz: 999 }), "R 50");
  equal(P.commandBody({ type: "beep", hz: 440, ms: 99999 }), "B 440 5000");
  equal(P.parseCommand("W 3 -3").command, { type: "wheels", left: 1, right: -1 });
  equal(P.parseCommand("L 2 -1 0.5").command, { type: "led", r: 1, g: 0, b: 0.5 });
});

test("a person can type commands by hand: lower case, extra spaces, no checksum, defaults", () => {
  equal(P.parseCommand("w 0.5  -0.5").command, { type: "wheels", left: 0.5, right: -0.5 });
  equal(P.parseCommand("  h ").command, { type: "hello" });
  equal(P.parseCommand("R").command, { type: "rate", hz: 20 });
  equal(P.parseCommand("R 12.9").command, { type: "rate", hz: 12 });
  equal(P.parseCommand("B 440").command, { type: "beep", hz: 440, ms: 100 });
  equal(P.parseCommand("B 0").command, { type: "beep", hz: 0, ms: 100 });
});

test("bad commands get the right error code and letter", () => {
  const E = P.ERROR;
  equal(P.parseCommand("X"), { ok: false, code: E.unknownCommand, verb: "X" });
  equal(P.parseCommand("hello"), { ok: false, code: E.unknownCommand, verb: "?" });
  equal(P.parseCommand("W 0.5"), { ok: false, code: E.badArguments, verb: "W" });
  equal(P.parseCommand("W a b"), { ok: false, code: E.badArguments, verb: "W" });
  equal(P.parseCommand("W 1e3 0"), { ok: false, code: E.badArguments, verb: "W" });
  equal(P.parseCommand("S 1"), { ok: false, code: E.badArguments, verb: "S" });
  equal(P.parseCommand("R -5"), { ok: false, code: E.badArguments, verb: "R" });
  equal(P.parseCommand("B -1 100"), { ok: false, code: E.badArguments, verb: "B" });
  equal(P.parseCommand("W 0.5 0.5*00"), { ok: false, code: E.badChecksum, verb: "?" });
  equal(P.parseCommand(`W ${"0".repeat(60)} 0`), { ok: false, code: E.lineTooLong, verb: "?" });
  equal(P.parseCommand(""), { ok: false, code: E.unknownCommand, verb: "?" });
  equal(P.formatError(E.badArguments, "W"), "err 2 W bad arguments");
});

test("hello round-trips, with and without optional parts", () => {
  const full = {
    protocol: 1,
    name: "rover-arduino",
    firmware: "1.0.0",
    wheelBase: 0.14,
    wheelRadius: 0.033,
    ticksPerRev: 360,
    maxSpeed: 0.5,
    rangeMax: 2,
    watchdogMs: 500,
    caps: { encoders: true, line: 4, bumper: true, heading: true, led: true, beep: true, battery: true, scan: 36 },
  };
  const line = P.withChecksum(P.formatHello(full));
  assert(line.length <= P.MAX_LINE_LENGTH, "hello fits in a line");
  equal(P.parseLine(line), { type: "hello", info: full });

  const bare = { ...full, name: "robot", firmware: "unknown", ticksPerRev: 0, caps: { encoders: false, line: 0, bumper: false, heading: false, led: false, beep: false, battery: false, scan: 0 } };
  equal(P.parseLine("hello link=1 wb=0.14 wr=0.033 vmax=0.5 rmax=2"), { type: "hello", info: bare });
  equal(P.parseLine("hello link=1 wb=0.14 wr=0.033 vmax=0.5 rmax=2 future=yes caps=warp").info.caps.encoders, false, "unknown keys and caps are ignored");
  equal(P.parseLine("hello link=7 wb=0.14 wr=0.033 vmax=0.5 rmax=2").info.protocol, 7, "other versions still parse, so the host can refuse them by name");
  for (const bad of [
    "hello",
    "hello link=1",
    "hello link=1 wb=0 wr=0.033 vmax=0.5 rmax=2",
    "hello link=1 wb=0.14 wr=0.033 vmax=0.5",
    "hello link=1.5 wb=0.14 wr=0.033 vmax=0.5 rmax=2",
    "hello link=1 wb=0.14 wr=0.033 vmax=0.5 rmax=2 caps=enc",
    "hello link=1 wb=0.14 wr=0.033 vmax=0.5 rmax=2 line=99",
    "hello link=1 wb=0.14 wr=0.033 vmax=0.5 rmax=2 name=has/slash",
    "hello link=1 wb wr=0.033 vmax=0.5 rmax=2",
  ]) {
    equal(P.parseLine(bad), null, `should reject "${bad}"`);
  }
});

test("telemetry round-trips for every combination of parts", () => {
  const rng = createRng(5);
  for (let i = 0; i < 500; i++) {
    const n = 1 + Math.floor(rng.next() * 8);
    const sample = {
      ms: Math.floor(rng.next() * 4e9),
      range: rng.next() < 0.9 ? Number(rng.range(0, 4).toFixed(3)) : null,
      encoders: rng.next() < 0.7 ? [Math.round(rng.range(-1e6, 1e6)), Math.round(rng.range(-1e6, 1e6))] : null,
      line: rng.next() < 0.7 ? Array.from({ length: n }, () => Number(rng.next().toFixed(2))) : null,
      bumper: rng.next() < 0.7 ? rng.next() < 0.5 : null,
      heading: rng.next() < 0.7 ? Number(rng.range(-50, 50).toFixed(3)) : null,
      battery: rng.next() < 0.7 ? Number(rng.range(5, 9).toFixed(2)) : null,
    };
    const line = P.withChecksum(P.formatTelemetry(sample));
    assert(line.length <= P.MAX_LINE_LENGTH, "telemetry fits in a line");
    equal(P.parseLine(line), { type: "telemetry", sample }, line);
  }
  equal(P.parseLine("T 5 r=1 zz=9 e=1,2").sample.encoders, [1, 2], "unknown keys are ignored");
});

test("malformed telemetry is rejected whole, never half-read", () => {
  for (const bad of [
    "T",
    "T x r=1",
    "T -5 r=1",
    "T 5 r=abc",
    "T 5 r=-1",
    "T 5 r=1e2",
    "T 5 r=NaN",
    "T 5 e=1",
    "T 5 e=1,2,3",
    "T 5 e=1.5,2",
    "T 5 l=0.5,2",
    "T 5 l=",
    "T 5 l=0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9",
    "T 5 b=2",
    "T 5 b=true",
    "T 5 h=",
    "T 5 v=-3",
    "T 5 r",
    "T 5 =1",
    "T 5 r=1*00",
    "t 5 r=1",
  ]) {
    equal(P.parseLine(bad), null, `should reject "${bad}"`);
  }
});

test("scan, ok, err, ev and log lines", () => {
  equal(P.parseLine(P.formatScan(1234, 12, [0.5, 1.25, 2])), { type: "scan", ms: 1234, start: 12, values: [0.5, 1.25, 2] });
  equal(P.parseLine("C 1 0 1,x"), null);
  equal(P.parseLine("C 1 0"), null);
  equal(P.parseLine(P.formatOk("S")), { type: "ok", verb: "S", value: null });
  equal(P.parseLine(P.formatOk("R", 20)), { type: "ok", verb: "R", value: 20 });
  equal(P.parseLine("ok"), null);
  equal(P.parseLine("ok SS"), null);
  equal(P.parseLine(P.formatError(5, "L")), { type: "error", code: 5, verb: "L", text: "no such part" });
  equal(P.parseLine("err 4 ? bad checksum"), { type: "error", code: 4, verb: "?", text: "bad checksum" });
  equal(P.parseLine("err x L"), null);
  equal(P.parseLine(P.formatEvent("watchdog")), { type: "event", name: "watchdog", detail: "" });
  equal(P.parseLine("# booting, please wait"), { type: "log", text: "booting, please wait" });
  equal(P.parseLine("Distance: 12 cm"), null, "another sketch's chatter is not a message");
  equal(P.parseLine(""), null);
});

test("drive() keeps the curve when it has to slow down", () => {
  const g = { wheelBase: 0.14, maxSpeed: 0.5 };
  equal(P.driveToWheels(0, 0, g), { left: 0, right: 0 });
  equal(P.driveToWheels(0.25, 0, g), { left: 0.5, right: 0.5 });
  const spin = P.driveToWheels(0, 1, g);
  near(spin.left, -0.14, 1e-9);
  near(spin.right, 0.14, 1e-9, "positive turn rate is counter-clockwise: right wheel forward");
  const fast = P.driveToWheels(2, 4, g);
  near(Math.max(Math.abs(fast.left), Math.abs(fast.right)), 1, 1e-9, "saturates at full speed");
  const slow = P.driveToWheels(0.2, 0.4, g);
  near(fast.left / fast.right, slow.left / slow.right, 1e-9, "same ratio, so same curve");
  equal(P.driveToWheels(NaN, 0, g), { left: 0, right: 0 });
  near(P.ticksToMetres(360, { ticksPerRev: 360, wheelRadius: 0.033 }), 2 * Math.PI * 0.033, 1e-12);
});

/* --------------------------- 2. the line splitter -------------------------- */

test("splitter: any way of cutting the stream gives the same lines", () => {
  const stream = bytes("T 1 r=1\r\nok S\n\n\rhello link=1 wb=0.1 wr=0.03 vmax=0.5 rmax=2\nT 2 r=0.5");
  const whole = new P.LineSplitter().push(stream);
  equal(whole, ["T 1 r=1", "ok S", "hello link=1 wb=0.1 wr=0.03 vmax=0.5 rmax=2"], "CR, LF, CRLF and blank lines");
  for (let cut = 0; cut <= stream.length; cut++) {
    const s = new P.LineSplitter();
    equal([...s.push(stream.slice(0, cut)), ...s.push(stream.slice(cut))], whole, `cut at ${cut}`);
    assert(s.pending, "the unfinished last line is still waiting");
  }
  const one = new P.LineSplitter();
  const out = [];
  for (const b of stream) out.push(...one.push(Uint8Array.of(b)));
  equal(out, whole, "one byte at a time");
});

test("splitter: too long or non-printable lines are dropped, and the next line is fine", () => {
  const s = new P.LineSplitter(16);
  equal(s.push(bytes(`${"x".repeat(17)}\nok S\n`)), ["ok S"]);
  equal(s.dropped, 1);
  equal(s.push(bytes(`${"x".repeat(16)}\n`)), ["x".repeat(16)], "exactly the limit is allowed");
  equal(s.push(Uint8Array.of(0x6f, 0x6b, 0x00, 0x20, 0x53, 0x0a)), [], "a NUL condemns the line");
  equal(s.push(Uint8Array.of(0xff, 0xfe, 0x0a, 0x6f, 0x6b, 0x0a)), ["ok"]);
  equal(s.push(bytes("tab\there\nok\n")), ["ok"], "tabs are not allowed either");
  equal(s.dropped, 4);
});

test("splitter + parser fuzz: garbage never produces a message, and never loses the lines around it", () => {
  const rng = createRng(2024);
  for (let round = 0; round < 60; round++) {
    const expected = [];
    const parts = [];
    for (let i = 0; i < 40; i++) {
      if (rng.next() < 0.5) {
        // A burst of line noise. It may contain line endings; whatever follows starts on a fresh line.
        const noise = new Uint8Array(1 + Math.floor(rng.next() * 300));
        for (let k = 0; k < noise.length; k++) noise[k] = Math.floor(rng.next() * 256);
        parts.push(noise, bytes("\n"));
      }
      const sample = {
        ms: i * 50,
        range: Number(rng.range(0, 2).toFixed(3)),
        encoders: [Math.round(rng.range(-9999, 9999)), Math.round(rng.range(-9999, 9999))],
        line: [Number(rng.next().toFixed(2)), Number(rng.next().toFixed(2))],
        bumper: rng.next() < 0.5,
        heading: null,
        battery: null,
      };
      expected.push(sample);
      parts.push(bytes(`${P.withChecksum(P.formatTelemetry(sample))}${rng.next() < 0.5 ? "\n" : "\r\n"}`));
    }
    const stream = Uint8Array.from(parts.flatMap((p) => [...p]));
    const splitter = new P.LineSplitter();
    const got = [];
    for (let at = 0; at < stream.length; ) {
      const size = 1 + Math.floor(rng.next() * (rng.next() < 0.2 ? 200 : 12));
      for (const line of splitter.push(stream.slice(at, at + size))) {
        const message = P.parseLine(line);
        if (message) got.push(message);
      }
      at += size;
    }
    equal(got.length, expected.length, `round ${round}: message count`);
    for (let i = 0; i < expected.length; i++) equal(got[i], { type: "telemetry", sample: expected[i] }, `round ${round} line ${i}`);
  }
});

test("parser fuzz: one flipped bit in a checksummed line is always caught", () => {
  const rng = createRng(77);
  const line = P.withChecksum("T 10234 r=0.532 e=1200,-1180 l=0.98,0.12,0.97 b=0 h=1.571 v=7.42");
  const original = JSON.stringify(P.parseLine(line));
  assert(original !== "null", "the clean line parses");
  let changed = 0;
  for (let i = 0; i < 3000; i++) {
    const data = bytes(line);
    data[Math.floor(rng.next() * data.length)] ^= 1 << Math.floor(rng.next() * 7);
    const text = ascii(data);
    const lines = new P.LineSplitter().push(bytes(`${text}\n`));
    for (const candidate of lines) {
      const message = P.parseLine(candidate);
      if (message !== null && JSON.stringify(message) !== original) changed += 1;
    }
  }
  equal(changed, 0, "corrupted lines that were accepted with different contents");
});

test("parser fuzz: random printable text and random bytes never throw", () => {
  const rng = createRng(9);
  const alphabet = "THWSLBRZCokerhlv=,.-+*# 0123456789";
  for (let i = 0; i < 20000; i++) {
    let text = "";
    const length = Math.floor(rng.next() * 60);
    for (let k = 0; k < length; k++) text += alphabet[Math.floor(rng.next() * alphabet.length)];
    P.parseLine(text);
    P.parseCommand(text);
  }
});

/* --------------------------- 3. virtual firmware --------------------------- */

function bench(options = {}) {
  const lines = [];
  const rover = new Rover(createDemoWorld(), {}, {}, 3);
  const firmware = new VirtualFirmware(rover, (line) => lines.push(line), options);
  const messages = () => lines.splice(0).map((line) => {
    const message = P.parseLine(line);
    assert(message, `the firmware sent a line the host cannot read: "${line}"`);
    assert(P.stripChecksum(line).checked, `the firmware sent a line without a checksum: "${line}"`);
    return message;
  });
  const send = (body) => firmware.receive(bytes(`${P.withChecksum(body)}\n`));
  const run = (ms) => {
    for (let t = 0; t < ms; t += 10) firmware.tick(10);
  };
  return { rover, firmware, messages, send, run, lines };
}

test("firmware: boots with a hello and stays quiet until asked", () => {
  const b = bench();
  b.firmware.boot();
  const [hello, ...rest] = b.messages();
  equal(hello.type, "hello");
  equal(hello.info.protocol, P.LINK_VERSION);
  equal(rest.length, 0);
  b.run(1000);
  equal(b.messages().length, 0, "no telemetry before R");
});

test("firmware: R sets the telemetry rate, T asks for one line", () => {
  const b = bench();
  b.firmware.boot();
  b.messages();
  b.send("T");
  equal(b.messages().map((m) => m.type), ["telemetry"]);
  b.send("R 20");
  equal(b.messages()[0], { type: "ok", verb: "R", value: 20 });
  b.run(1000);
  const lines = b.messages();
  assert(lines.every((m) => m.type === "telemetry"), "only telemetry");
  equal(lines.length, 20, "20 Hz for one second");
  equal(lines.at(-1).sample.ms - lines[0].sample.ms, 950, "spaced 50 ms apart");
  b.send("R 999");
  equal(b.messages()[0], { type: "ok", verb: "R", value: 50 }, "the rate is capped and the cap is reported");
  b.send("R 0");
  b.messages();
  b.run(500);
  equal(b.messages().length, 0, "R 0 turns it off");
});

test("firmware: W drives, and the watchdog stops the robot 500 ms after the last W", () => {
  const b = bench();
  b.firmware.boot();
  b.send("R 50");
  b.messages();
  b.send("W 0.5 0.5");
  b.run(400);
  const moving = b.messages().filter((m) => m.type === "telemetry");
  assert(moving.at(-1).sample.encoders[0] > 100, "the wheels turned");
  assert(!moving.some((m) => m.type === "event"), "no watchdog yet");
  b.run(200);
  const after = b.messages();
  assert(after.some((m) => m.type === "event" && m.name === "watchdog"), "watchdog fired between 400 and 600 ms");
  b.run(600);
  const settled = b.messages().filter((m) => m.type === "telemetry");
  equal(settled.at(-1).sample.encoders, settled.at(-10).sample.encoders, "the wheels have stopped");
  assert(!b.messages().some((m) => m.type === "event"), "the watchdog reports once, not forever");
});

test("firmware: repeating W keeps it moving; S stops at once and disarms the watchdog", () => {
  const b = bench();
  b.firmware.boot();
  b.send("R 20");
  b.messages();
  for (let i = 0; i < 20; i++) {
    b.send("W 0.4 0.4");
    b.run(150);
  }
  let seen = b.messages();
  assert(!seen.some((m) => m.type === "event"), "no watchdog while W keeps arriving");
  const before = seen.filter((m) => m.type === "telemetry").at(-1).sample.encoders[0];
  assert(before > 1000, "it drove for three seconds");
  b.send("S");
  equal(b.messages()[0], { type: "ok", verb: "S", value: null });
  b.run(1500);
  seen = b.messages();
  assert(!seen.some((m) => m.type === "event"), "no watchdog after a clean stop");
  b.send("W 0 0");
  b.run(1000);
  assert(!b.messages().some((m) => m.type === "event"), "a zero command does not arm the watchdog");
});

test("firmware: H stops the motors and says hello; Z zeroes; L and B acknowledge", () => {
  const b = bench();
  b.firmware.boot();
  b.messages();
  b.send("W 1 1");
  b.run(300);
  b.send("H");
  equal(b.messages().map((m) => m.type), ["hello"]);
  equal([b.rover.cmdLeft, b.rover.cmdRight], [0, 0], "hello stops the motors");
  b.run(800);
  assert(!b.messages().some((m) => m.type === "event"), "and disarms the watchdog");
  b.send("T");
  assert(b.messages()[0].sample.encoders[0] > 0, "the encoders counted");
  b.send("Z");
  b.send("T");
  const [ok, t] = b.messages();
  equal(ok, { type: "ok", verb: "Z", value: null });
  equal(t.sample.encoders, [0, 0]);
  near(t.sample.heading, 0, 1e-9);
  b.send("L 1 0.5 0");
  b.send("B 440 200");
  equal(b.messages(), [{ type: "ok", verb: "L", value: null }, { type: "ok", verb: "B", value: null }]);
  equal(b.firmware.led, [1, 0.5, 0]);
});

test("firmware: bad input gets an err line and never an exception", () => {
  const b = bench();
  b.firmware.boot();
  b.messages();
  b.firmware.receive(bytes("X\nW 1\nW 0.5 0.5*00\n"));
  equal(b.messages().map((m) => `${m.code} ${m.verb}`), ["1 X", "2 W", "4 ?"]);
  b.firmware.receive(bytes(`${"W".repeat(100)}\n`));
  equal(b.messages().map((m) => m.code), [3]);
  const rng = createRng(4);
  for (let i = 0; i < 300; i++) {
    const noise = new Uint8Array(1 + Math.floor(rng.next() * 200));
    for (let k = 0; k < noise.length; k++) noise[k] = Math.floor(rng.next() * 256);
    b.firmware.receive(noise);
    b.firmware.tick(10);
  }
  b.messages();
  b.firmware.receive(bytes("\nT\n"));
  equal(b.messages().at(-1).type, "telemetry", "still answering after 300 bursts of garbage");
  equal([b.rover.cmdLeft, b.rover.cmdRight], [0, 0], "and the garbage did not start the motors");
});

test("firmware: a command split across writes is still one command", () => {
  const b = bench();
  b.firmware.boot();
  b.messages();
  const line = `${P.withChecksum("W 0.25 -0.25")}\n`;
  for (const ch of line) b.firmware.receive(bytes(ch));
  near(b.rover.cmdLeft, 0.125, 1e-9);
  near(b.rover.cmdRight, -0.125, 1e-9);
});

test("firmware: a scanner sends its sweep in pieces that add up", () => {
  const b = bench({ scan: 36 });
  b.firmware.boot();
  equal(b.messages()[0].info.caps.scan, 36);
  b.send("R 20");
  b.messages();
  b.run(200);
  const pieces = b.messages().filter((m) => m.type === "scan");
  equal(pieces.map((p) => p.start), [0, 12, 24]);
  equal(pieces.reduce((n, p) => n + p.values.length, 0), 36);
});

/* ------------------- 4. DeviceLink and the virtual rover ------------------- */

async function connected(options = {}, linkOptions = {}) {
  const transport = new VirtualRoverTransport({ bootMs: 30, ...options });
  const link = new DeviceLink(linkOptions);
  const log = watch(link);
  const info = await link.connect(transport);
  return { transport, link, log, info };
}

test("link: connects, learns the robot's spec sheet, and telemetry flows at 20 Hz", async () => {
  const { transport, link, log, info } = await connected();
  try {
    equal(log.states, ["connecting", "connected"]);
    equal(info.name, "virtual-rover");
    equal(info.caps, { encoders: true, line: 4, bumper: true, heading: true, led: true, beep: true, battery: true, scan: 0 });
    equal([info.wheelBase, info.wheelRadius, info.ticksPerRev, info.maxSpeed, info.rangeMax], [0.14, 0.033, 360, 0.5, 2]);
    equal(link.status.telemetryHz, 20);
    assert(log.wire.some((l) => l.startsWith("> H*")), "it said hello with a checksum");
    await until(() => link.telemetry !== null, 500, "first telemetry");
    const first = log.telemetry.length;
    await sleep(1000);
    near(log.telemetry.length - first, 20, 4, "lines in one second");
    const t = link.telemetry;
    near(t.range, 1.2 - -0.25 - 0.09, 0.03, "range to the far wall, with a little noise");
    equal(t.line.length, 4);
    assert(t.line[1] < 0.3 && t.line[2] < 0.3, "the two middle sensors start over the tape");
    assert(t.line[0] > 0.7 && t.line[3] > 0.7, "the two outer sensors start over bare floor");
    equal(t.bumper, false);
    near(t.battery, 7.9, 0.1);
    equal(t.scan, null);
    assert(t.seq > 0 && t.at > 0 && t.t > 0);
  } finally {
    await link.disconnect();
  }
  equal(link.status.state, "idle");
  equal(link.telemetry, null, "telemetry is cleared on disconnect");
  equal([transport.rover.cmdLeft, transport.rover.cmdRight], [0, 0]);
});

test("link: a wheel command without hold() is ended by the firmware watchdog", async () => {
  const { transport, link, log } = await connected();
  try {
    await until(() => link.telemetry !== null, 500, "telemetry");
    const start = link.telemetry.encoders[0];
    assert(link.wheels(0.6, 0.6), "command accepted");
    equal(link.command, { left: 0.6, right: 0.6 });
    await sleep(250);
    assert(link.telemetry.encoders[0] > start + 50, "the robot is moving");
    assert(!log.events.includes("watchdog"), "too early for the watchdog");
    await until(() => log.events.includes("watchdog"), 600, "the watchdog");
    equal(link.command, { left: 0, right: 0 }, "the link knows the robot stopped itself");
    await sleep(700);
    const a = link.telemetry.encoders[0];
    await sleep(300);
    equal(link.telemetry.encoders[0], a, "the wheels are still, once the motors have coasted down");
    equal(transport.rover.cmdLeft, 0);
    equal(log.wire.filter((l) => l.startsWith("> W")).length, 1, "wheel commands sent");
  } finally {
    await link.disconnect();
  }
});

test("link: hold() feeds the watchdog; letting go stops the robot", async () => {
  const { transport, link, log } = await connected();
  try {
    await until(() => link.telemetry !== null, 500, "telemetry");
    const release = link.hold();
    equal(link.status.holding, true);
    link.wheels(0.5, 0.5);
    await sleep(1600);
    assert(!log.events.includes("watchdog"), "no watchdog in 1.6 s of holding");
    const sent = log.wire.filter((l) => l.startsWith("> W 0.5")).length;
    assert(sent >= 8 && sent <= 14, `the command was repeated about every 150 ms (${sent} times)`);
    assert(transport.rover.pose.x > -0.25 + 0.3, `it drove about 0.4 m: 0.25 m/s for 1.6 s (x = ${transport.rover.pose.x.toFixed(2)})`);
    release();
    equal(link.status.holding, false);
    equal(link.command, { left: 0, right: 0 });
    await until(() => log.wire.some((l) => l.startsWith("< ok S")), 300, "the stop to be acknowledged");
    equal(transport.rover.cmdLeft, 0, "stopped by S, not by waiting for the watchdog");
    await sleep(700);
    assert(!log.events.includes("watchdog"), "a clean stop never trips the watchdog");
    release();
  } finally {
    await link.disconnect();
  }
});

test("link: drive(v, w) uses the robot's geometry, and the gyro and encoders agree", async () => {
  const { transport, link } = await connected({ noise: false });
  try {
    await until(() => link.telemetry !== null, 500, "telemetry");
    await link.zero();
    const release = link.hold();
    link.drive(0, 2);
    equal(link.command, { left: -0.28, right: 0.28 });
    await sleep(1000);
    release();
    await sleep(300);
    const t = link.telemetry;
    assert(t.heading > 1.4 && t.heading < 2.3, `turned about 2 rad counter-clockwise (heading ${t.heading})`);
    assert(t.encoders[0] < -50 && t.encoders[1] > 50, "left wheel backwards, right wheel forwards");
    near(t.encoders[0], -t.encoders[1], 3, "a perfect robot spins symmetrically");
    const fromEncoders = ((t.encoders[1] - t.encoders[0]) / 360) * 2 * Math.PI * 0.033 / 0.14;
    near(fromEncoders, t.heading, 0.05, "heading worked out from the encoders matches the gyro");
    near(transport.rover.pose.x, -0.25, 0.01, "it turned on the spot");
  } finally {
    await link.disconnect();
  }
});

test("link: wheel commands are coalesced, never queued", async () => {
  const { link, log } = await connected();
  try {
    const release = link.hold();
    for (let i = 0; i < 500; i++) link.wheels(i / 500, i / 500);
    await sleep(120);
    const sent = log.wire.filter((l) => l.startsWith("> W"));
    assert(sent.length <= 6, `500 commands in one go produced ${sent.length} lines`);
    assert(sent.at(-1).startsWith("> W 0.998 0.998"), "and the last one sent is the newest");
    release();
  } finally {
    await link.disconnect();
  }
});

test("link: led, beep, zero and the telemetry rate are acknowledged", async () => {
  const beeps = [];
  const { transport, link } = await connected({ onBeep: (hz, ms) => beeps.push([hz, ms]) });
  try {
    await link.led(1, 0.5, 0);
    equal(transport.firmware.led, [1, 0.5, 0]);
    await link.beep(440, 0.2);
    await link.beep();
    equal(beeps, [[440, 200], [880, 100]]);
    equal(await link.setTelemetryRate(5), 5);
    equal(link.status.telemetryHz, 5);
    equal(await link.setTelemetryRate(500), 50, "the robot's cap comes back");
    await link.zero();
  } finally {
    await link.disconnect();
  }
  await rejects(link.led(1, 1, 1), "not-connected");
  equal(link.wheels(1, 1), false, "wheel commands are refused when nothing is connected");
});

test("link: emergency stop throws holders off and ignores commands until someone takes hold again", async () => {
  const { transport, link, log } = await connected();
  try {
    const release = link.hold();
    link.wheels(0.8, 0.8);
    await sleep(200);
    link.emergencyStop();
    equal(link.status.stopped, true);
    equal(link.status.holding, false);
    assert(log.events.includes("estop"));
    await until(() => transport.rover.cmdLeft === 0, 300, "the robot to stop");
    equal(link.wheels(0.8, 0.8), false, "ignored while stopped");
    release();
    await sleep(300);
    equal(transport.rover.cmdLeft, 0, "still stopped");
    const again = link.hold();
    equal(link.status.stopped, false);
    assert(link.wheels(0.3, 0.3), "accepted after taking hold again");
    await until(() => transport.rover.cmdLeft > 0, 300, "the robot to move again");
    again();
  } finally {
    await link.disconnect();
  }
});

test("link: a hidden page stops the robot and commands are ignored until it is visible again", async () => {
  const { transport, link } = await connected();
  try {
    const release = link.hold();
    link.wheels(0.5, 0.5);
    await sleep(150);
    link.suspend();
    equal(link.status.suspended, true);
    await until(() => transport.rover.cmdLeft === 0, 300, "the robot to stop");
    equal(link.wheels(0.5, 0.5), false);
    await sleep(400);
    equal(transport.rover.cmdLeft, 0, "the keep-alive is paused too");
    link.resume();
    assert(link.wheels(0.5, 0.5));
    await until(() => transport.rover.cmdLeft > 0, 300, "the robot to move again");
    release();
  } finally {
    await link.disconnect();
  }
});

test("link: a 360° scan is assembled from its pieces", async () => {
  const { link, info } = await connected({ scan: 36, noise: false });
  try {
    equal(info.caps.scan, 36);
    await until(() => link.telemetry?.scan != null, 1500, "a complete scan");
    const scan = link.telemetry.scan;
    equal(scan.length, 36);
    near(scan[0], 1.2 + 0.25, 0.02, "straight ahead: the far wall, measured from the centre");
    near(scan[18], 1.2 - 0.25, 0.02, "straight behind: the near wall");
    near(scan[27], 0.8 - 0.35, 0.02, "to the right: the wall the tape runs along");
  } finally {
    await link.disconnect();
  }
});

test("link: pulling the plug is reported as lost, and a new connection works straight after", async () => {
  const { transport, link, log } = await connected();
  const release = link.hold();
  link.wheels(0.5, 0.5);
  await sleep(100);
  transport.unplug();
  equal(link.status.state, "lost");
  equal(link.status.error.code, "lost");
  assert(link.status.error.message.length > 10 && link.status.error.hint, "says what happened and what to do");
  equal(link.wheels(1, 1), false);
  release();
  await rejects(link.zero(), "not-connected");
  const again = new VirtualRoverTransport({ bootMs: 30 });
  await link.connect(again);
  equal(link.status.state, "connected");
  equal(link.status.error, null);
  equal(log.states, ["connecting", "connected", "lost", "connecting", "connected"]);
  await until(() => link.telemetry !== null, 500, "telemetry on the new connection");
  await link.disconnect();
});

test("link: a robot that reboots mid-session is noticed and its telemetry restarted", async () => {
  const { transport, link, log } = await connected();
  try {
    await until(() => log.telemetry.length > 5, 800, "telemetry");
    transport.firmware.boot();
    await until(() => log.events.includes("restart"), 500, "the reboot to be noticed");
    equal(link.status.restarts, 1);
    const count = log.telemetry.length;
    await until(() => log.telemetry.length > count + 5, 800, "telemetry to resume");
    equal(link.status.state, "connected");
  } finally {
    await link.disconnect();
  }
});

test("link: a reboot whose hello was lost is found by the health check", async () => {
  const { transport, link, log } = await connected();
  try {
    await until(() => log.telemetry.length > 3, 800, "telemetry");
    // Reboot silently: the rate is forgotten and nothing announces it.
    transport.firmware.rate = 0;
    await until(() => link.status.stale, 2500, "the link to notice the silence");
    await until(() => !link.status.stale, 2500, "the link to recover");
    equal(link.status.restarts, 1);
    equal(link.status.state, "connected");
  } finally {
    await link.disconnect();
  }
});

test("link: connecting again while connected replaces the connection cleanly", async () => {
  const { transport, link } = await connected();
  const second = new VirtualRoverTransport({ bootMs: 30 });
  await link.connect(second);
  equal(link.status.state, "connected");
  await until(() => link.telemetry !== null, 500, "telemetry");
  const seq = link.telemetry.seq;
  await sleep(200);
  assert(link.telemetry.seq > seq, "telemetry comes from the new robot");
  link.wheels(0.5, 0.5);
  await sleep(100);
  equal(transport.rover.cmdLeft, 0, "the old robot is not being driven");
  assert(second.rover.cmdLeft > 0, "the new one is");
  await link.disconnect();
});

test("link: disconnecting during the handshake cancels quietly", async () => {
  const link = new DeviceLink();
  const log = watch(link);
  const attempt = link.connect(new VirtualRoverTransport({ bootMs: 2000 }));
  await sleep(50);
  equal(link.status.state, "connecting");
  await link.disconnect();
  const error = await rejects(attempt, "cancelled");
  assert(error instanceof LinkError);
  equal(link.status.state, "idle");
  equal(link.status.error, null);
  equal(log.states, ["connecting", "idle"]);
});

test("robot API: a program's view of the hardware", async () => {
  const { link } = await connected({ noise: false });
  const robot = new HardwareRobot(link);
  try {
    await until(() => link.telemetry !== null, 500, "telemetry");
    const release = link.hold();
    link.wheels(0.5, 0.5);
    await sleep(300);
    release();
    await sleep(200);
    assert(link.telemetry.encoders[0] > 50, "the encoders have history");

    const constants = robot.begin();
    equal(constants, { WHEEL_BASE: 0.14, WHEEL_RADIUS: 0.033, TICKS_PER_REV: 360, MAX_SPEED: 0.5, RANGE_MAX: 2 });
    equal(robot.encoders(), [0, 0], "encoders read zero at the start of a program");
    near(robot.heading(), 0, 1e-9);
    assert(robot.range() > 0.2 && robot.range() <= 2);
    equal(robot.line().length, 4);
    equal(robot.bumper(), false);
    robot.call("wheels", [0.5, 0.5]);
    await sleep(700);
    assert(robot.call("encoders")[0] > 100, "wheels() latches: still moving after 700 ms because the program holds the link");
    robot.call("stop");
    for (const [method, text] of [["scan", "This robot has no 360° scanner."], ["pose", "A real robot does not know where it is. robot.pose() only works in the simulator."]]) {
      try {
        robot.call(method);
        assert(false, `${method} should raise`);
      } catch (error) {
        assert(error instanceof RobotApiError, `${method} raises a RobotApiError`);
        equal(error.message, text);
      }
    }
    const aborts = [];
    robot.onAbort((reason) => aborts.push(reason));
    link.emergencyStop();
    equal(aborts, ["estop"]);
    robot.end();
    robot.end();
  } finally {
    await link.disconnect();
  }
  try {
    robot.range();
    assert(false, "should raise when disconnected");
  } catch (error) {
    equal(error.message, "No robot is connected.");
  }
});

test("robot API: a missing part raises an error that names it", async () => {
  const transport = scripted((text, t) => {
    if (text.includes("H*")) t.say(`${P.withChecksum("hello link=1 name=bare fw=1 wb=0.1 wr=0.03 vmax=0.4 rmax=1")}\n`);
    if (text.includes("R 20")) t.say("ok R 20\nT 100 r=0.5\n");
  });
  const link = new DeviceLink();
  await link.connect(transport);
  const robot = new HardwareRobot(link);
  robot.begin();
  equal(robot.range(), 0.5);
  const expected = {
    line: "This robot has no line sensor.",
    encoders: "This robot has no wheel encoders.",
    bumper: "This robot has no bumper.",
    heading: "This robot has no gyro.",
    scan: "This robot has no 360° scanner.",
  };
  for (const [method, message] of Object.entries(expected)) {
    try {
      robot.call(method);
      assert(false, `${method} should raise`);
    } catch (error) {
      equal(error.message, message);
    }
  }
  for (const [method, message] of [["led", "This robot has no LED."], ["beep", "This robot has no buzzer."]]) {
    try {
      await robot.call(method, [1, 1, 1]);
      assert(false, `${method} should raise`);
    } catch (error) {
      equal(error.message, message);
    }
  }
  await rejects(link.led(1, 1, 1), "missing-part");
  robot.end();
  await link.disconnect();
  assert(transport.written.includes("S*"), "it stopped the robot on the way out");
});

test("store: connects the virtual rover, keeps history and the wire log, and never throws", async () => {
  const store = new DeviceStore(new DeviceLink());
  let statusChanges = 0;
  store.subscribeStatus(() => statusChanges++);
  equal(store.getSupport(), null, "no browser here, so support stays unknown");
  equal(await store.connect({ kind: "serial" }), false, "Web Serial does not exist in Node");
  equal(store.getStatus().state, "unsupported");
  equal(store.getStatus().error.code, "unsupported");
  equal(await store.connect({ kind: "websocket", url: "not a url at all" }), false);
  equal(store.getStatus().state, "error");
  equal(await store.connect({ kind: "virtual" }), false, "the virtual rover needs a page too");
  assert(statusChanges >= 2, "subscribers heard about it");
});

/* ----------------------- 5. when the other end misbehaves ------------------ */

test("link: silence is reported as no answer", async () => {
  const link = new DeviceLink({ helloTimeoutMs: 700 });
  const transport = scripted();
  const error = await rejects(link.connect(transport), "no-answer");
  assert(/said nothing/.test(error.message) && /firmware|cable/.test(error.hint), "explains itself");
  equal(link.status.state, "error");
  equal(link.status.error.code, "no-answer");
  assert((transport.written.match(/H\*48/g) ?? []).length >= 2, "it kept asking");
  equal(transport.events, null, "and closed the port afterwards");
});

test("link: binary noise is reported as a baud-rate problem", async () => {
  const link = new DeviceLink({ helloTimeoutMs: 700 });
  const rng = createRng(1);
  const transport = scripted((_, t) => {
    const noise = new Uint8Array(64);
    for (let i = 0; i < noise.length; i++) noise[i] = i % 9 === 0 ? 0x0a : 128 + Math.floor(rng.next() * 127);
    t.sayBytes(noise);
  });
  const error = await rejects(link.connect(transport), "garbage");
  assert(/115200/.test(error.hint), "names the right speed");
});

test("link: another sketch's text is reported as the wrong firmware", async () => {
  const link = new DeviceLink({ helloTimeoutMs: 700 });
  const transport = scripted((_, t) => t.say("Distance: 12 cm\r\nDistance: 13 cm\r\n"));
  await rejects(link.connect(transport), "wrong-firmware");
});

test("link: a robot speaking another protocol version is refused by name", async () => {
  const link = new DeviceLink({ helloTimeoutMs: 700 });
  const transport = scripted((text, t) => {
    if (text.includes("H*")) t.say("hello link=2 name=future fw=9 wb=0.1 wr=0.03 vmax=0.4 rmax=1\n");
  });
  const error = await rejects(link.connect(transport), "version");
  assert(error.message.includes("Setpoint Link 2"), error.message);
  equal(link.status.state, "error");
});

test("link: a board that resets on connect and boots late still connects", async () => {
  const link = new DeviceLink();
  let booted = false;
  const transport = scripted(
    (text, t) => {
      if (!booted) return;
      if (text.includes("H*")) t.say(`${P.withChecksum(HELLO_BODY)}\n`);
      if (text.includes("R 20")) t.say("ok R 20\n");
    },
    { onOpen: (t) => setTimeout(() => { booted = true; t.say(`\x00\xf8garbage from the bootloader\n${P.withChecksum(HELLO_BODY)}\n`); }, 1300) },
  );
  const started = Date.now();
  const info = await link.connect(transport);
  equal(info.name, "test-bot");
  assert(Date.now() - started >= 1250, "it waited for the board to boot");
  await sleep(700);
  equal(link.status.restarts, 0, "answers to our own repeated hellos are not counted as reboots");
  await link.disconnect();
});

test("link: a lost acknowledgement is retried; a refusal is reported", async () => {
  const link = new DeviceLink({ ackTimeoutMs: 150 });
  let ledSeen = 0;
  const transport = scripted((text, t) => {
    for (const line of text.split("\n")) {
      if (line.startsWith("H*")) t.say(`${P.withChecksum(HELLO_BODY)}\n`);
      else if (line.startsWith("R ")) t.say("ok R 20\n");
      else if (line.startsWith("L ")) {
        ledSeen += 1;
        if (ledSeen === 1) t.say("err 4 ? bad checksum\n");
        else t.say("ok L\n");
      } else if (line.startsWith("Z")) t.say("err 2 Z bad arguments\n");
    }
  });
  await link.connect(transport);
  await link.led(1, 0, 0);
  equal(ledSeen, 2, "sent twice");
  const error = await rejects(link.zero(), "rejected");
  assert(error.message.includes("bad arguments"));
  await rejects(link.beep(), "missing-part", "this robot listed no buzzer");
  await link.disconnect();
});

test("link: a noisy cable loses some lines but never invents data", async () => {
  const inner = new VirtualRoverTransport({ bootMs: 30, noise: false });
  const rng = createRng(123);
  // Corrupt roughly one byte in 150 on the way to the host, and one command in 12 on the way to the robot.
  const noisy = {
    kind: "serial",
    label: "Noisy cable",
    open: (events) =>
      inner.open({
        onClose: events.onClose,
        onData: (chunk) => {
          const copy = chunk.slice();
          for (let i = 0; i < copy.length; i++) if (rng.next() < 1 / 150) copy[i] = Math.floor(rng.next() * 256);
          events.onData(copy);
        },
      }),
    write: (data) => {
      const copy = data.slice();
      if (rng.next() < 1 / 12) copy[Math.floor(rng.next() * copy.length)] ^= 0x10;
      return inner.write(copy);
    },
    close: () => inner.close(),
  };
  const link = new DeviceLink();
  const log = watch(link);
  await link.connect(noisy);
  const release = link.hold();
  link.wheels(0.4, 0.4);
  await sleep(2500);
  release();
  await until(() => inner.rover.cmdLeft === 0, 700, "the robot to stop, by a stop that got through or by its watchdog");
  assert(log.telemetry.length > 20, `most telemetry got through (${log.telemetry.length} lines)`);
  let last = -Infinity;
  for (const t of log.telemetry) {
    assert(t.range >= 0 && t.range <= 2, `range in bounds (${t.range})`);
    assert(t.line.length === 4 && t.line.every((v) => v >= 0 && v <= 1), "line readings in bounds");
    assert(Number.isInteger(t.encoders[0]) && t.encoders[0] >= last, `encoder never jumps backwards (${t.encoders[0]} after ${last})`);
    assert(t.encoders[0] < 5000, `encoder never jumps ahead (${t.encoders[0]})`);
    last = t.encoders[0];
  }
  assert(inner.rover.pose.x > 0.2, "and the robot still drove");
  await link.disconnect();
});

/* ------------------------------ 6. WebSocket ------------------------------- */

test("websocket: addresses are tidied and mixed content is caught before the browser hides the reason", () => {
  equal(normaliseSocketUrl(" 192.168.1.42:81 "), "ws://192.168.1.42:81/");
  equal(normaliseSocketUrl("http://rover.local/link"), "ws://rover.local/link");
  equal(normaliseSocketUrl("https://rover.example/link"), "wss://rover.example/link");
  for (const bad of ["", "   ", "ftp://x", "ws://"]) {
    try {
      normaliseSocketUrl(bad);
      assert(false, `"${bad}" should be refused`);
    } catch (error) {
      assert(error instanceof LinkError && error.hint, `"${bad}" gets a helpful error`);
    }
  }
  equal(isBlockedMixedContent("ws://192.168.1.42:81/", "https:"), true);
  equal(isBlockedMixedContent("ws://localhost:8765/", "https:"), false);
  equal(isBlockedMixedContent("ws://127.0.0.1:8765/", "https:"), false);
  equal(isBlockedMixedContent("wss://rover.example/", "https:"), false);
  equal(isBlockedMixedContent("ws://192.168.1.42:81/", "http:"), false);
});

function fakeSocket(behaviour) {
  const sockets = [];
  const create = (url) => {
    const socket = {
      url,
      binaryType: "blob",
      readyState: 0,
      sent: [],
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null,
      send(data) {
        socket.sent.push(data);
        behaviour?.onSend?.(socket, data);
      },
      close() {
        socket.readyState = 3;
        socket.onclose?.({});
      },
      open() {
        socket.readyState = 1;
        socket.onopen?.({});
      },
    };
    sockets.push(socket);
    setTimeout(() => behaviour?.onCreate?.(socket), 5);
    return socket;
  };
  return { create, sockets };
}

test("websocket: carries the link, in text or binary frames cut anywhere", async () => {
  const rover = new VirtualRoverTransport({ bootMs: 10, ragged: false });
  const fake = fakeSocket({
    onCreate: (socket) => {
      void rover.open({
        onClose: () => undefined,
        // Send half the chunks as text frames and half as binary, as different servers do.
        onData: (chunk) => socket.onmessage?.({ data: chunk.length % 2 ? ascii(chunk) : chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) }),
      });
      socket.open();
    },
    onSend: (_, data) => void rover.write(typeof data === "string" ? bytes(data) : data),
  });
  const transport = new WebSocketTransport("rover.local:81", { create: fake.create });
  equal(transport.label, "rover.local:81");
  const link = new DeviceLink();
  const info = await link.connect(transport);
  equal(info.name, "virtual-rover");
  equal(fake.sockets[0].binaryType, "arraybuffer");
  assert(typeof fake.sockets[0].sent[0] === "string", "text frames by default");
  await until(() => link.telemetry !== null, 500, "telemetry");
  fake.sockets[0].close();
  equal(link.status.state, "lost");
  await rover.close();
});

test("websocket: an address nobody answers fails with advice, not a hang", async () => {
  const refused = fakeSocket({ onCreate: (socket) => socket.close() });
  const link = new DeviceLink();
  const error = await rejects(link.connect(new WebSocketTransport("ws://10.0.0.99:81", { create: refused.create })), "open-failed");
  assert(/Wi-Fi/.test(error.hint));
  equal(link.status.state, "error");
  const silent = fakeSocket();
  await rejects(link.connect(new WebSocketTransport("ws://10.0.0.99:81", { create: silent.create, timeoutMs: 200 })), "open-failed");
});

/* --------------------- 7. the reference firmware, on a desk ----------------- */

// The real firmware sources, run against a pretend board and read back with the codec above.
let firmwareNote = "firmware checks skipped (--no-firmware)";
if (!process.argv.includes("--no-firmware")) {
  const { registerFirmwareTests } = await import("../firmware/tests/host-tests.mjs");
  firmwareNote = registerFirmwareTests({ test, assert, equal, near, P });
}

/* ------------------------ 8. the hardware page's data ----------------------- */

// The wiring tables on /hardware are typed in by hand. These checks keep them honest against the
// firmware they describe, and make sure the firmware download is a zip that opens.
const { BOARDS, FIRMWARE_FILES } = await import("@/app/hardware/boards");
const { zip, crc32 } = await import("@/app/hardware/zip");

test("page: every pin in the wiring tables is the pin the firmware uses", () => {
  const pins = (text) => text.match(/A?\d+/g) ?? [];
  for (const board of BOARDS) {
    const file = board.id === "pico" ? "main.py" : "config.h";
    const source = readFileSync(path.join(root, "firmware", board.folder, file), "utf8");
    const setting = (name) => {
      const pattern = board.id === "pico" ? new RegExp(`^${name}\\s*=\\s*([^#\\n]+)`, "m") : new RegExp(`^#define\\s+${name}\\s+([^/\\n]+)`, "m");
      const found = source.match(pattern);
      assert(found, `${board.folder}/${file} has no ${name}`);
      return found[1].trim();
    };
    const rows = [...board.driver, ...board.sensor, ...board.optional].filter((row) => row.setting);
    assert(rows.length >= 12, `${board.id}: expected the pins to be tied to settings`);
    for (const row of rows) equal(pins(row.pin), pins(setting(row.setting)), `${board.name}, ${row.setting}`);
  }
});

test("page: the example serial-monitor lines are lines the codec accepts", () => {
  for (const board of BOARDS) {
    const replies = board.transcript.filter((line) => line.startsWith("< ")).map((line) => P.parseLine(line.slice(2)));
    equal(replies.map((m) => m?.type), ["hello", "ok", "telemetry", "telemetry", "event"], `${board.id}: what the robot says`);
    equal(replies[0].info.name, board.folder, `${board.id}: the hello names this firmware`);
    assert(replies[2].sample.range > 0 && replies[2].sample.range < 2, "a believable range");
    for (const line of board.transcript.filter((l) => l.startsWith("> "))) {
      assert(P.parseCommand(line.slice(2)).ok, `${board.id}: "${line}" is a command the firmware accepts`);
    }
  }
});

test("page: the firmware download lists files that exist, and none of the tests", () => {
  for (const file of FIRMWARE_FILES) {
    assert(existsSync(path.join(root, file)), `${file} is missing`);
    assert(!file.includes("/tests/"), `${file} should not ship`);
  }
  for (const board of BOARDS) {
    assert(FIRMWARE_FILES.includes(`firmware/${board.folder}/${board.entry}`), `${board.entry} is in the download`);
    assert(FIRMWARE_FILES.includes(`firmware/${board.folder}/README.md`), `${board.folder} has its README in the download`);
  }
  equal(readFileSync(path.join(root, "firmware/rover-arduino/setpoint_link.h"), "utf8") === readFileSync(path.join(root, "firmware/rover-esp32/setpoint_link.h"), "utf8"), true, "the two copies of setpoint_link.h are identical");
});

test("page: the zip writer produces an archive that standard tools accept", () => {
  equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926, "CRC-32 check value");
  const entries = FIRMWARE_FILES.map((file) => ({ name: `setpoint-firmware/${file}`, data: new Uint8Array(readFileSync(path.join(root, file))) }));
  const archive = zip(entries);
  const view = new DataView(archive.buffer);
  equal(view.getUint32(0, true), 0x04034b50, "starts with a local file header");
  const end = archive.length - 22;
  equal(view.getUint32(end, true), 0x06054b50, "ends with the end-of-central-directory record");
  equal(view.getUint16(end + 10, true), entries.length, "entry count");
  equal(view.getUint32(view.getUint32(end + 16, true), true), 0x02014b50, "the central directory is where the record says");
  equal([...zip(entries)].length, archive.length, "the same files give the same archive");
  if (spawnSync("unzip", ["-v"]).status !== 0) return;
  const dir = mkdtempSync(path.join(tmpdir(), "setpoint-zip-"));
  try {
    const file = path.join(dir, "firmware.zip");
    writeFileSync(file, archive);
    const check = spawnSync("unzip", ["-t", file], { encoding: "utf8" });
    equal(check.status, 0, `unzip -t: ${check.stdout}${check.stderr}`);
    const unpack = spawnSync("unzip", ["-q", file, "-d", dir], { encoding: "utf8" });
    equal(unpack.status, 0, "unzip");
    for (const file of FIRMWARE_FILES) {
      equal(readFileSync(path.join(dir, "setpoint-firmware", file), "utf8"), readFileSync(path.join(root, file), "utf8"), `${file} survives the round trip`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/* ----------------------------------- run ----------------------------------- */

const selected = tests.filter((t) => t.name.includes(filter));
let failed = 0;
const startedAt = Date.now();
for (const { name, fn } of selected) {
  const t0 = Date.now();
  try {
    await fn();
    console.log(`  ok    ${name} (${Date.now() - t0} ms)`);
  } catch (error) {
    failed += 1;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${error instanceof AssertionError ? error.message : (error?.stack ?? error)}`);
  }
}
console.log(`\n${selected.length - failed} passed, ${failed} failed, ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
if (firmwareNote) console.log(`note: ${firmwareNote}`);
// wireBytes is exported for other scripts; touch it so a rename is noticed here.
assert(wireBytes("H").length === 5, "wireBytes");
process.exit(failed ? 1 : 0);
