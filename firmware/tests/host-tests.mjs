/**
 * Desktop checks for the reference firmware.
 *
 * The real firmware sources (the two .ino sketches with setpoint_link.h, and the Pico's main.py) are
 * compiled or imported unchanged and run against a pretend board: see mock/Arduino.h, host.cpp and
 * pico_host.py. Everything they print is read back with the TypeScript codec, so the two ends of the
 * protocol are checked against each other rather than against a second description of it.
 *
 * This is run by scripts/test-hardware-link.mjs, which passes in its test harness and the codec.
 * It needs clang++ (or g++) for the sketches and python3 for the Pico firmware, and skips whichever
 * is missing. It proves the logic. It proves nothing about real pins, timers, radios or wiring.
 */
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const firmware = path.resolve(here, "..");

const OPTIONAL = ["HAS_ENCODERS", "HAS_LINE", "HAS_BUMPER", "HAS_BUZZER", "HAS_BATTERY"];

function have(command, args = ["--version"]) {
  return spawnSync(command, args, { encoding: "utf8" }).status === 0;
}

/** Compile one sketch for the pretend board. Returns the path of the program. */
function buildSketch(compiler, work, sketch, { full, defines = [], edit = (text) => text }) {
  const dir = path.join(work, `${sketch}-${full ? "full" : "default"}-${defines.join("")}`);
  cpSync(path.join(firmware, sketch), dir, { recursive: true });
  let config = readFileSync(path.join(dir, "config.h"), "utf8");
  if (full) for (const name of OPTIONAL) config = config.replace(new RegExp(`#define ${name} 0`), `#define ${name} 1`);
  writeFileSync(path.join(dir, "config.h"), edit(config));
  const out = path.join(dir, "rover");
  const result = spawnSync(
    compiler,
    ["-std=c++17", "-Wall", "-Wextra", "-Werror", "-O1", "-I", path.join(here, "mock"), "-I", dir, `-DSKETCH="${sketch}.ino"`, ...defines.map((d) => `-D${d}`), path.join(here, "host.cpp"), "-o", out],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(`${sketch} did not compile:\n${result.stderr}`);
  return out;
}

/**
 * Register the firmware tests. `kit` is { test, assert, equal, near, P } from the main test script.
 * Returns a note describing what was skipped, or null.
 */
export function registerFirmwareTests({ test, assert, equal, near, P }) {
  const compiler = ["clang++", "g++"].find((c) => have(c)) ?? null;
  const python = have("python3") ? "python3" : null;
  const work = mkdtempSync(path.join(tmpdir(), "setpoint-firmware-"));
  process.on("exit", () => rmSync(work, { recursive: true, force: true }));

  const targets = [];
  if (compiler) {
    const uno = { linePins: [14, 15, 16], bright: 80, dark: 850, bumper: 17, battery: 19, batteryRaw: 512, batteryVolts: (512 * 15000) / 1023 / 1000, name: "rover-arduino", bareCaps: ["led"], cost: true };
    const programs = new Map();
    const program = (key, make) => {
      if (!programs.has(key)) programs.set(key, make());
      return programs.get(key);
    };
    const sketchTarget = (label, sketch, spec, options) => ({
      label,
      ...spec,
      run: (script, full = true) => {
        const exe = program(`${label}-${full}`, () => buildSketch(compiler, work, sketch, { ...options, full }));
        const result = spawnSync(exe, [], { input: `${script.join("\n")}\n`, encoding: "utf8" });
        if (result.status !== 0) throw new Error(`${label} crashed: ${result.stderr || result.signal}`);
        return result.stdout.split("\n").filter((line) => line.length > 0);
      },
    });
    targets.push(sketchTarget("Uno sketch, pin-change interrupts", "rover-arduino", uno, { defines: ["__AVR_ATmega328P__"] }));
    targets.push(sketchTarget("Uno sketch, attachInterrupt", "rover-arduino", uno, {}));
    targets.push(
      sketchTarget(
        "ESP32 sketch, USB only",
        "rover-esp32",
        { linePins: [32, 33, 36], bright: 300, dark: 3500, bumper: 13, battery: 39, batteryRaw: 2048, batteryVolts: (2048 * 13200) / 4095 / 1000, name: "rover-esp32", bareCaps: ["led"], cost: true },
        { edit: (config) => config.replace("#define USE_BLE 1", "#define USE_BLE 0") },
      ),
    );
  }
  if (python) {
    targets.push({
      label: "Pico main.py",
      linePins: [26, 27, 28],
      bright: 5000,
      dark: 55000,
      bumper: 16,
      battery: 3,
      batteryRaw: 30000,
      batteryVolts: (30000 * 3.3 * 3) / 65535,
      name: "rover-pico",
      bareCaps: ["led", "batt"],
      cost: false,
      run: (script, full = true) => {
        const result = spawnSync(python, ["-I", path.join(here, "pico_host.py"), ...(full ? ["full"] : [])], { input: `${script.join("\n")}\n`, encoding: "utf8" });
        if (result.status !== 0) throw new Error(`Pico firmware crashed:\n${result.stderr}`);
        return result.stdout.split("\n").filter((line) => line.length > 0);
      },
    });
  }

  /** Read a transcript: every firmware line must be valid Setpoint Link with a correct checksum. */
  const read = (lines) =>
    lines.map((line) => {
      if (line.startsWith("~")) return { type: "harness", text: line.slice(2) };
      const message = P.parseLine(line);
      assert(message !== null, `the firmware printed a line the host cannot read: "${line}"`);
      assert(P.stripChecksum(line).checked, `the firmware printed a line with no checksum: "${line}"`);
      assert(line.length <= P.MAX_LINE_LENGTH, "line fits the protocol's limit");
      return message;
    });
  const state = (messages) => {
    const text = messages.filter((m) => m.type === "harness" && m.text.startsWith("motors=")).at(-1)?.text;
    assert(text, "the harness reported the board's state");
    const [, left, right, led, hz, ms] = text.match(/^motors=(-?\d+),(-?\d+) led=(\d) tone=(\d+),(-?\d+)$/).map(Number);
    return { left, right, led, hz, ms };
  };
  const telemetry = (messages) => messages.filter((m) => m.type === "telemetry").map((m) => m.sample);
  const events = (messages) => messages.filter((m) => m.type === "event").map((m) => m.name);
  const sum = (body) => `>${P.withChecksum(body)}`;

  for (const target of targets) {
    const name = (what) => `firmware (${target.label}): ${what}`;

    test(name("boots with a hello that describes the robot"), () => {
      const [hello, ...rest] = read(target.run(["@300"]));
      equal(hello.type, "hello");
      equal(rest.length, 0, "and then stays quiet until asked");
      equal(hello.info.protocol, P.LINK_VERSION);
      equal(hello.info.name, target.name);
      equal(hello.info.firmware, "1.0.0");
      equal(hello.info.caps, { encoders: true, line: 3, bumper: true, heading: false, led: true, beep: true, battery: true, scan: 0 });
      equal([hello.info.wheelBase, hello.info.wheelRadius, hello.info.ticksPerRev, hello.info.maxSpeed, hello.info.rangeMax, hello.info.watchdogMs], [0.13, 0.0325, 40, 0.5, 2, 500]);
    });

    test(name("with the shipped settings it reports only the parts it has"), () => {
      const messages = read(target.run([">H", ">L 1 1 1", ">B 440 100", ">T"], false));
      const hello = messages[0].info;
      const expected = { encoders: false, line: 0, bumper: false, heading: false, led: target.bareCaps.includes("led"), beep: false, battery: target.bareCaps.includes("batt"), scan: 0 };
      equal(hello.caps, expected);
      equal(hello.ticksPerRev, 0);
      equal(messages[2], { type: "ok", verb: "L", value: null });
      equal(messages[3], { type: "error", code: P.ERROR.noSuchPart, verb: "B", text: "no such part" });
      const sample = messages[4].sample;
      equal([sample.encoders, sample.line, sample.bumper, sample.heading], [null, null, null, null]);
      equal(sample.range, 2, "no sensor answering reads as nothing in range");
    });

    test(name("telemetry starts on R, at the rate asked, evenly spaced"), () => {
      const messages = read(target.run([">R 20", "@1000", ">R 999", "@200", ">R 0", "@300", ">R", "@100"])).slice(1);
      equal(messages[0], { type: "ok", verb: "R", value: 20 });
      const first = messages.slice(1, messages.findIndex((m, i) => i > 0 && m.type === "ok"));
      assert(first.every((m) => m.type === "telemetry"), "only telemetry between the two acknowledgements");
      near(first.length, 20, 1, "lines in the first second");
      const times = first.map((m) => m.sample.ms);
      // A loop that takes a millisecond may stamp a line a millisecond late, but the schedule must not drift.
      for (let i = 1; i < times.length; i++) near(times[i] - times[i - 1], 50, 1, "spacing in ms");
      near(times.at(-1) - times[0], 50 * (times.length - 1), 1, "no drift over the second");
      const oks = messages.filter((m) => m.type === "ok");
      equal(oks.map((m) => m.value), [20, 50, 0, 20], "the rate is capped at 50, and a bare R means 20");
      const afterOff = messages.slice(messages.indexOf(oks[2]) + 1, messages.indexOf(oks[3]));
      equal(afterOff.length, 0, "R 0 silences it");
    });

    test(name("the distance sensor is timed correctly and reads rmax when nothing answers"), () => {
      // 5831 us there and back is one metre; 583 us is ten centimetres.
      const messages = read(target.run(["echo 5831", "@200", ">T", "echo 583", "@200", ">T", "echo 30000", "@300", ">T", "echo 0", "@300", ">T"]));
      const ranges = telemetry(messages).map((s) => s.range);
      near(ranges[0], 1.0, 0.003, "one metre");
      near(ranges[1], 0.1, 0.003, "ten centimetres");
      equal(ranges[2], 2, "beyond rmax is reported as rmax");
      equal(ranges[3], 2, "no echo is reported as rmax");
    });

    test(name("W drives each wheel; the watchdog stops them 500 ms after the last W"), () => {
      const messages = read(target.run([sum("W 0.5 -0.25"), "?", "@400", "?", "mark a", "@150", "?", "mark b", "@1500", "?"]));
      const reports = messages.filter((m) => m.type === "harness" && m.text.startsWith("motors=")).map((m) => state([m]));
      near(reports[0].left, 500, 6, "left forward at half power");
      near(reports[0].right, -250, 6, "right backward at quarter power");
      near(reports[1].left, 500, 6, "still driving at 400 ms");
      equal([reports[2].left, reports[2].right], [0, 0], "stopped by 550 ms");
      equal([reports[3].left, reports[3].right], [0, 0]);
      const markA = messages.findIndex((m) => m.text === "mark a");
      const markB = messages.findIndex((m) => m.text === "mark b");
      equal(events(messages.slice(0, markA)), [], "no watchdog before 400 ms");
      equal(events(messages.slice(markA, markB)), ["watchdog"], "it fires between 400 and 550 ms");
      equal(events(messages.slice(markB)), [], "and reports once");
    });

    test(name("repeating W keeps it going; S, H and W 0 0 stop without tripping the watchdog"), () => {
      const script = [];
      for (let i = 0; i < 10; i++) script.push(sum("W 0.4 0.4"), "@150");
      script.push("?", sum("S"), "?", "@800", sum("W 1 1"), "@100", sum("H"), "?", "@800", sum("W 0.3 0.3"), sum("W 0 0"), "?", "@800");
      const messages = read(target.run(script));
      equal(events(messages), [], "the watchdog never fired");
      const reports = messages.filter((m) => m.type === "harness").map((m) => state([m]));
      near(reports[0].left, 400, 6, "driving after 1.5 s of repeated commands");
      equal([reports[1].left, reports[2].left, reports[3].left], [0, 0, 0], "stopped after S, after H and after W 0 0");
      equal(messages.filter((m) => m.type === "ok").map((m) => m.verb), ["S"]);
      equal(messages.filter((m) => m.type === "hello").length, 2, "boot hello, then the answer to H");
    });

    if (target.cost) {
      test(name("a command read by a slow loop is not mistaken for an old one"), () => {
        // Each byte takes 1.5 ms to read, so the clock moves on while the W line is coming in.
        const messages = read(target.run(["cost 1500", sum("W 0.5 0.5"), "?", "@300", "?", "@300", "?"]));
        const reports = messages.filter((m) => m.type === "harness").map((m) => state([m]));
        near(reports[0].left, 500, 6, "driving straight after the command");
        near(reports[1].left, 500, 6, "still driving 300 ms later");
        equal(reports[2].left, 0, "and stopped by the watchdog after that");
        equal(events(messages), ["watchdog"]);
      });
    }

    test(name("encoders count every edge, in the direction the wheel was told to turn"), () => {
      const messages = read(target.run([sum("W 0.5 0.5"), "enc L 12", "enc R 7", ">T", sum("W -0.5 0.5"), "enc L 5", "enc R 3", ">T", sum("W 0 0"), "enc L 2", ">T", ">Z", ">T"]));
      const counts = telemetry(messages).map((s) => s.encoders);
      equal(counts, [[12, 7], [7, 10], [5, 10], [0, 0]], "forward, reverse on the left, coasting keeps the last direction, then zeroed");
      assert(messages.some((m) => m.type === "ok" && m.verb === "Z"), "Z is acknowledged");
    });

    test(name("line sensors, bumper and battery are scaled into the protocol's units"), () => {
      const [a, b, c] = target.linePins;
      const middle = Math.round((target.bright + target.dark) / 2);
      const messages = read(
        target.run([
          `adc ${a} ${target.bright}`, `adc ${b} ${target.dark}`, `adc ${c} ${middle}`, `adc ${target.battery} ${target.batteryRaw}`, ">T",
          `adc ${a} 0`, `adc ${b} 999999`, `pin ${target.bumper} 0`, ">T", `pin ${target.bumper} 1`, ">T",
        ]),
      );
      const [first, second, third] = telemetry(messages);
      equal(first.line.slice(0, 2), [1, 0], "bright floor is 1, dark tape is 0");
      near(first.line[2], 0.5, 0.011, "half way is a half");
      equal(second.line.slice(0, 2), [1, 0], "readings beyond the calibration points are clamped");
      equal([first.bumper, second.bumper, third.bumper], [false, true, false], "the bumper switch pulls its pin low when pressed");
      near(first.battery, target.batteryVolts, 0.011, "battery volts");
    });

    test(name("the light and the buzzer do as they are told"), () => {
      const messages = read(target.run([">L 0 1 0", "?", ">L 0.2 0.4 0.49", "?", ">B 440 200", "?", ">B 0", "?", ">B 30"]));
      const reports = messages.filter((m) => m.type === "harness").map((m) => state([m]));
      equal([reports[0].led, reports[1].led], [1, 0], "a single light is on when any channel reaches a half");
      equal(reports[2].hz, 440);
      near(reports[2].ms, 200, 5);
      equal(reports[3].hz, 0, "B 0 silences it");
      equal(messages.filter((m) => m.type === "ok").map((m) => m.verb), ["L", "L", "B", "B", "B"]);
    });

    test(name("bad input gets the documented error, and garbage is ignored"), () => {
      const messages = read(
        target.run([
          ">X", ">hello", ">W 1", ">W a b", ">W 0.5 0.5*00", ">W 0.5 0.5*0", ">S 1", ">R -1", `>W ${"0".repeat(60)} 0`,
          "x00ff80c3a9570a", "xfffefd", ">T", "x57203120", "x310a", "?",
        ]),
      ).slice(1);
      equal(
        messages.filter((m) => m.type === "error").map((m) => `${m.code} ${m.verb} ${m.text}`),
        ["1 X unknown command", "1 ? unknown command", "2 W bad arguments", "2 W bad arguments", "4 ? bad checksum", "4 ? bad checksum", "2 S bad arguments", "2 R bad arguments", "3 ? line too long"],
      );
      equal(telemetry(messages).length, 0, "the T after unfinished garbage is swallowed with it, as the protocol says");
      near(state(messages).left, 1000, 6, "and a command split across two packets is still one command");
    });

    test(name("agrees with the TypeScript parser on 600 random lines"), () => {
      // A small, repeatable random number generator, so a failure can be reproduced.
      let seed = 12345;
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const pick = (list) => list[Math.floor(random() * list.length)];
      const verbs = [..."HWSLBRTZHWSLBRTZXQ5hwslbrtz", "WW", "ok"];
      const values = ["0", "1", "-1", "0.5", "-0.25", "1.5", "20", "440", "abc", "1e3", "+.5", "5.", ".", "--1", "0.123", "99999", "0.001", "-0.001", "50.9", "1234567890", "0x10", "7.", "-", "+"];
      const lines = [];
      for (let i = 0; i < 600; i++) {
        const parts = [pick(verbs)];
        const count = Math.floor(random() * 5);
        for (let k = 0; k < count; k++) parts.push(pick(values));
        let line = parts.join(random() < 0.2 ? "  " : " ");
        const roll = random();
        if (roll < 0.3) line = P.withChecksum(line);
        else if (roll < 0.4) line = `${line}*${pick(["00", "FF", "5", "ZZ", "123"])}`;
        if (random() < 0.05) line = ` ${line} `;
        lines.push(line);
      }
      const script = [];
      lines.forEach((line, i) => script.push(`mark ${i}`, `>${line}`));
      script.push("mark end");
      const transcript = target.run(script);
      let index = -1;
      const replies = lines.map(() => []);
      for (const line of transcript) {
        if (line.startsWith("~ mark ")) index = line === "~ mark end" ? -1 : Number(line.slice(7));
        else if (index >= 0) replies[index].push(line);
      }
      const describe = (message) => {
        if (message.type === "ok") return message.value === null ? `ok ${message.verb}` : `ok ${message.verb} ${message.value}`;
        if (message.type === "error") return `err ${message.code} ${message.verb}`;
        return message.type;
      };
      lines.forEach((line, i) => {
        const parsed = P.parseCommand(line);
        let expected;
        if (!parsed.ok) expected = [`err ${parsed.code} ${parsed.verb}`];
        else {
          const c = parsed.command;
          expected = { hello: ["hello"], wheels: [], stop: ["ok S"], led: ["ok L"], beep: ["ok B"], rate: [`ok R ${c.hz}`], sample: ["telemetry"], zero: ["ok Z"] }[c.type];
        }
        // Telemetry that was already streaming, and watchdog notices, are not replies to this line.
        const wantsSample = parsed.ok && parsed.command.type === "sample";
        const got = read(replies[i]).map(describe).filter((text) => text !== "event" && (wantsSample || text !== "telemetry"));
        equal(wantsSample ? got.slice(0, 1) : got, expected, `reply to "${line}"`);
      });
    });
  }

  const skipped = [];
  if (!compiler) skipped.push("no C++ compiler found, so the Arduino and ESP32 sketches were not checked");
  if (!python) skipped.push("python3 not found, so the Pico firmware was not checked");
  return skipped.length ? skipped.join("; ") : null;
}
