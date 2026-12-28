/**
 * The course machine in Node: boot it, restore it, type into it, and ask its agent questions.
 * Used by the build, the lab tests and `lab/session.mjs`.
 */
import { execFileSync } from "node:child_process";
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setupScript } from "../src/lib/course/lab-setup.ts";
import { CourseDisk, emptyDisk } from "../src/lib/machine/disk.ts";
import { LabNetwork } from "../src/lib/machine/network.ts";
import { Engine, HARDWARE, KERNEL_COMMAND_LINE } from "../src/lib/machine/engine.ts";
import { hostsOf, placeLab, runScript } from "../src/lib/machine/scripts.ts";
import { hostOf, machineFor, memoryOf } from "../src/lib/machine/states.ts";

export const LAB = dirname(fileURLToPath(import.meta.url));
/** Set LAB_OUT to build a new machine beside the one in use. */
export const OUT = process.env.LAB_OUT ? resolve(process.env.LAB_OUT) : join(LAB, "out");
const require = createRequire(import.meta.url);
const v86 = dirname(require.resolve("v86/build/v86.wasm"));
const { V86 } = await import(join(v86, "libv86.mjs"));

const file = (path) => {
  const data = readFileSync(path);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
};

export const CHUNK = 256 * 1024;

export function imageDisk(path = join(OUT, "disk/root.img")) {
  const fd = openSync(path, "r");
  const { size } = statSync(path);
  const disk = new CourseDisk({
    size,
    chunk: CHUNK,
    fetchChunk: async (index) => {
      const data = new Uint8Array(CHUNK);
      readSync(fd, data, 0, CHUNK, index * CHUNK);
      return data;
    },
  });
  disk.closeFile = () => closeSync(fd);
  return disk;
}

/** The later machine's second disk has 1 GB and nothing on it. */
export const SECOND_DISK = 1024 ** 3;

/** Wait until `test` gives something, or fail with what the terminal last showed. */
async function until(test, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    const found = test();
    if (found) return found;
    if (Date.now() > end) throw new Error(`Timed out: ${what()}`);
    await new Promise((ok) => setTimeout(ok, 20));
  }
}

export const plain = (text) => text.replace(/\x1b\][^\x07]*\x07/g, "").replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, "").replace(/\x1b[()][A-Z0-9]/g, "").replace(/\r/g, "");

/**
 * @param {{ time: number, state?: ArrayBuffer | Buffer, echo?: boolean, disk?: CourseDisk, second?: CourseDisk | null, name?: string, network?: LabNetwork }} options
 * `time` is the lab's clock. Without a state the machine boots from its disk. `second` is its second disk, if it has one.
 * `name` is the saved machine it is or will be. `network` is the one it shares with another machine.
 */
export async function start({ time, state, echo = false, disk = imageDisk(), second = null, name = "core-start", network }) {
  const vm = new V86({
    ...HARDWARE,
    memory_size: memoryOf(name),
    wasm_path: join(v86, "v86.wasm"),
    bios: { buffer: file(join(LAB, "bios/seabios.bin")) },
    vga_bios: { buffer: file(join(LAB, "bios/vgabios.bin")) },
    hda: disk,
    ...(second && { hdb: second }),
    ...(state
      ? { initial_state: { buffer: state instanceof ArrayBuffer ? state : state.buffer.slice(state.byteOffset, state.byteOffset + state.byteLength) } }
      : { bzimage: { buffer: file(join(OUT, "disk/vmlinuz")) }, initrd: { buffer: file(join(OUT, "disk/initrd.img")) }, cmdline: KERNEL_COMMAND_LINE }),
  });
  const engine = new Engine(vm, { time, prefix: `n${process.pid}x`, network, station: hostOf(name) === "gull" });
  let text = "";
  const decoder = new TextDecoder();
  engine.onOutput((bytes) => {
    const part = decoder.decode(bytes, { stream: true });
    text += part;
    if (echo) process.stdout.write(part);
  });
  await new Promise((ok) => vm.add_listener("emulator-ready", ok));

  const machine = {
    vm,
    disk,
    engine,
    screen: () => plain(text),
    raw: () => text,
    waitFor: (pattern, ms = 120_000, from = 0) => until(() => pattern.exec(plain(text).slice(from)), ms, () => `${pattern}\n--- last output ---\n${plain(text).slice(-1500)}`),
    /** Ask the agent; throws when the script fails, unless `ok` is false. */
    ask: async (script, options = {}) => {
      const answer = await engine.run(script, options);
      if (options.ok !== false && answer.code !== 0) throw new Error(`exit ${answer.code}: ${script}\n${answer.text}`);
      return answer.text;
    },
    /** Type a line at the learner's prompt and wait for the next prompt. Gives back what appeared in between. */
    type: async (line, ms = 60_000) => {
      const from = plain(text).length;
      engine.send(`${line}\r`);
      await machine.waitFor(/\n[^\n]*(learner|root)@[a-z]+:[^\n]*[$#] $/, ms, from);
      return plain(text).slice(from);
    },
    stop: async () => {
      await engine.destroy();
      disk.closeFile?.();
      second?.closeFile?.();
    },
  };
  return machine;
}

/** Copy a disk image. The copy shares its parts with the original until they are changed, where the file system can do that. */
export function clone(from, to) {
  // Not copyFile with COPYFILE_FICLONE: on macOS that writes all of it again.
  execFileSync("cp", [process.platform === "darwin" ? "-c" : "--reflink=auto", from, to]);
}

/** What each saved machine needs besides its state. */
export const DISKS = {
  "core-start": () => ({ name: "core-start", disk: imageDisk() }),
  "admin-start": () => ({ name: "admin-start", disk: imageDisk(join(OUT, "admin/root.img")), second: emptyDisk(SECOND_DISK) }),
  "net-start": () => ({ name: "net-start", disk: imageDisk(join(OUT, "net/root.img")), second: imageDisk(join(OUT, "net/second.img")) }),
  "blank-start": () => ({ name: "blank-start", disk: imageDisk(join(OUT, "blank/root.img")), second: emptyDisk(SECOND_DISK) }),
  "internals-start": () => ({ name: "internals-start", disk: imageDisk(join(OUT, "internals/root.img")), second: emptyDisk(SECOND_DISK) }),
  "desk-start": () => ({ name: "desk-start", disk: imageDisk(join(OUT, "desk/root.img")) }),
};

/** The small program the emulator's BIOS runs to start a kernel that is already in memory. v86 makes it, once. */
export async function bootRom() {
  const m = await start({ time: Date.now() });
  const [{ name, data }] = m.vm.v86.cpu.option_roms;
  await m.stop();
  return { name, data };
}

/** The machine as every learner first meets it, from the saved state. */
export async function restore(name = "core-start", options = {}) {
  const info = JSON.parse(readFileSync(join(OUT, "states", `${name}.json`), "utf8"));
  const m = await start({ time: info.time, state: readFileSync(join(OUT, "states", `${name}.state`)), ...DISKS[name](), ...options });
  m.engine.allowReboot({ rom: bootRom, disk: m.disk.read, menu: () => options.menu ?? false });
  await m.engine.afterRestore(info.time);
  m.engine.send("\f");
  await m.waitFor(new RegExp(`learner@${hostOf(name)}:~\\$ $`), 20_000);
  return m;
}

/** gull and desk, both on, on one network. `name` says which gull. */
export async function restorePair(name = machineFor("networking/")) {
  let gull = null;
  const network = new LabNetwork({ now: () => gull?.engine.now() ?? 0 });
  gull = await restore(name, { network });
  const desk = await restore("desk-start", { network });
  // desk was saved in the morning, whatever the hour on gull. In the page too it goes by gull's clock.
  if (gull.engine.now() > desk.engine.now()) await desk.engine.setClock(gull.engine.now());
  return { gull, desk };
}

/** A lesson's scripts, as the page gets them (src/lib/course/server.ts). */
export function labFiles(id) {
  const read = (name) => {
    const path = join(LAB, "../content", id, "lab", name);
    return existsSync(path) ? readFileSync(path, "utf8") : undefined;
  };
  return { id, lib: readFileSync(join(LAB, "agent/lib.sh"), "utf8"), setup: setupScript(join(LAB, "../content"), id), checks: read("checks.sh"), reference: read("reference.sh") };
}

/**
 * The computers of a lesson as the learner finds them: from their saved states, with the lesson's files in place.
 * `run` is what the scripts are run with (src/lib/machine/scripts.ts), and `probe` sends a packet from the stranger.
 */
export async function openLesson(id, { reference = false } = {}) {
  const files = labFiles(id);
  const both = hostsOf(files).length > 1;
  const machines = both ? await restorePair(machineFor(id)) : { gull: await restore(machineFor(id)) };
  const run = (on, script, options) => machines[on].engine.run(script, options);
  const placed = await placeLab(files, run);
  if (placed.code !== 0) throw new Error(`setup of ${id}: exit ${placed.code}\n${placed.text.slice(-1500)}`);
  if (reference && files.reference) {
    const done = await runScript(files.reference, run);
    if (done.code !== 0) throw new Error(`reference of ${id}: exit ${done.code}\n${done.text.slice(-1500)}`);
  }
  return {
    ...machines,
    files,
    run,
    probe: (what) => machines.gull.engine.network.probe(what),
    stop: async () => {
      for (const machine of Object.values(machines)) await machine.stop();
    },
  };
}
