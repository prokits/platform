/**
 * The course machine in Node: boot it, restore it, type into it, and ask its agent questions.
 * Used by the build, the lab tests and `lab/session.mjs`.
 */
import { closeSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CourseDisk } from "../src/lib/machine/disk.ts";
import { Engine, HARDWARE, KERNEL_COMMAND_LINE } from "../src/lib/machine/engine.ts";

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

/** The later machine's second disk, 1 GB with nothing on it. */
export function emptyDisk(size = 1024 ** 3) {
  return new CourseDisk({ size, chunk: CHUNK, hasData: () => false, fetchChunk: async () => new Uint8Array(CHUNK) });
}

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
 * @param {{ time: number, state?: ArrayBuffer | Buffer, echo?: boolean, disk?: CourseDisk, second?: CourseDisk | null }} options `time` is the lab's clock. Without a
 * state the machine boots from its disk. `second` is its second disk, if it has one.
 */
export async function start({ time, state, echo = false, disk = imageDisk(), second = null }) {
  const vm = new V86({
    ...HARDWARE,
    wasm_path: join(v86, "v86.wasm"),
    bios: { buffer: file(join(LAB, "bios/seabios.bin")) },
    vga_bios: { buffer: file(join(LAB, "bios/vgabios.bin")) },
    hda: disk,
    ...(second && { hdb: second }),
    ...(state
      ? { initial_state: { buffer: state instanceof ArrayBuffer ? state : state.buffer.slice(state.byteOffset, state.byteOffset + state.byteLength) } }
      : { bzimage: { buffer: file(join(OUT, "disk/vmlinuz")) }, initrd: { buffer: file(join(OUT, "disk/initrd.img")) }, cmdline: KERNEL_COMMAND_LINE }),
  });
  const engine = new Engine(vm, { time, prefix: `n${process.pid}x` });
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
    },
  };
  return machine;
}

/** What a saved machine needs besides its state. */
const DISKS = {
  "core-start": () => ({ disk: imageDisk() }),
  "admin-start": () => ({ disk: imageDisk(join(OUT, "admin/root.img")), second: emptyDisk() }),
};

/** The small program the emulator's BIOS runs to start a kernel that is already in memory. v86 makes it, once. */
export async function bootRom() {
  const m = await start({ time: Date.now() });
  const [rom] = m.vm.v86.cpu.option_roms;
  await m.stop();
  return { name: rom.name, data: rom.data };
}

/** The machine as every learner first meets it, from the saved state. */
export async function restore(name = "core-start", options = {}) {
  const info = JSON.parse(readFileSync(join(OUT, "states", `${name}.json`), "utf8"));
  const m = await start({ time: info.time, state: readFileSync(join(OUT, "states", `${name}.state`)), ...DISKS[name](), ...options });
  m.engine.allowReboot(async () => ({ kernel: file(join(OUT, "disk/vmlinuz")), initrd: file(join(OUT, "disk/initrd.img")), rom: await bootRom() }));
  await m.engine.afterRestore(info.time);
  m.engine.send("\f");
  await m.waitFor(/learner@gull:~\$ $/, 20_000);
  return m;
}

/** Put a lesson's files in place, as the page does when the lesson is opened (src/lib/machine/machine.ts). */
export async function openLab(m, id, { reference = false } = {}) {
  const read = (name) => {
    try {
      return readFileSync(join(LAB, "../content", id, "lab", name), "utf8");
    } catch {
      return null;
    }
  };
  const folder = `/usr/local/lib/course/items/${id}`;
  await m.ask(`cat > /usr/local/lib/course/lib.sh; mkdir -p ${folder}`, { input: readFileSync(join(LAB, "agent/lib.sh"), "utf8") });
  const [setup, checks, solution] = ["setup.sh", "checks.sh", "reference.sh"].map(read);
  if (checks) await m.ask(`cat > ${folder}/checks.sh`, { input: checks });
  if (setup) {
    await m.ask(`cat > ${folder}/setup.sh`, { input: setup });
    await m.ask(`. /usr/local/lib/course/lib.sh; cd /home/learner; . ${folder}/setup.sh`, { seconds: 60 });
  }
  if (reference && solution) await runScript(m, solution);
  return { setup, checks, reference: solution };
}

/** Run a reference solution or a mistake, as the page runs "Show me the reference". */
export const runScript = (m, text) => m.ask(". /usr/local/lib/course/lib.sh; cd /home/learner; cat > /run/reference.sh; . /run/reference.sh", { input: text, seconds: 90 });
