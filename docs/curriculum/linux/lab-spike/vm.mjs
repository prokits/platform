// Small harness: boot a v86 machine in Node and talk to it over the serial port.
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { V86 } = await import(join(ROOT, "node_modules/v86/build/libv86.mjs"));
const ab = (f) => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
export function boot(opts = {}) {
  const vm = new V86({
    wasm_path: join(ROOT, "node_modules/v86/build/v86.wasm"),
    bios: { buffer: ab(join(ROOT, "seabios.bin")) },
    vga_bios: { buffer: ab(join(ROOT, "vgabios.bin")) },
    memory_size: (opts.mem ?? 256) * 1024 * 1024,
    vga_memory_size: 2 * 1024 * 1024,
    autostart: true, disable_speaker: true, disable_keyboard: true, disable_mouse: true,
    ...opts.v86,
  });
  let log = ""; const t0 = Date.now();
  vm.add_listener("serial0-output-byte", (b) => { log += String.fromCharCode(b); if (opts.echo) process.stdout.write(String.fromCharCode(b)); });
  const clean = () => log.replace(/\x1b\][^\x07]*\x07/g, "").replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, "").replace(/\r/g, "");
  const waitFor = (re, ms = 120000, from = 0) => new Promise((ok, no) => {
    const start = Date.now();
    const id = setInterval(() => {
      const text = clean().slice(from); const m = re.exec(text);
      if (m) { clearInterval(id); ok(m); }
      else if (Date.now() - start > ms) { clearInterval(id); no(new Error(`timeout waiting for ${re}; last output:\n${clean().slice(-1500)}`)); }
    }, 25);
  });
  let n = 0;
  /** Run a command; resolves to { out, code, ms }. */
  const run = async (cmd, ms = 120000) => {
    const id = `__D${++n}_`; const from = clean().length; const start = Date.now();
    vm.serial0_send(`{ ${cmd}\n}; echo "${id}""$?"_\n`);
    const m = await waitFor(new RegExp(`\\n?${id}(\\d+)_`), ms, from);
    const text = clean().slice(from); const end = text.indexOf(m[0]);
    return { out: text.slice(0, end).split("\n").slice(1).filter((l) => !l.includes(`echo "${id}"`)).join("\n").trimEnd(), code: Number(m[1]), ms: Date.now() - start };
  };
  return { vm, waitFor, run, clean, elapsed: () => Date.now() - t0, len: () => clean().length };
}
export { ab, ROOT, writeFileSync, join };
