#!/usr/bin/env node
/**
 * Turn the built disk and saved state into the files the page loads, in public/lab (not in version control):
 *
 *   index.json           what there is, and the version
 *   v86-VERSION/         the emulator and its BIOS files, from node_modules and lab/bios
 *   NAME-HASH.zst        a saved machine
 *   disk-HASH/N.gz       its disk in pieces of 256 KiB; pieces of zeros are left out, and so are pieces of a later
 *                        machine's disk that are the same as in the one it was made from
 *   vmlinuz-HASH, initrd-HASH   for a machine that is restarted
 *
 *   node --import ./scripts/ts-hooks.mjs lab/publish.mjs
 *
 * Every name but index.json changes with its content, so everything else may be cached for ever.
 */
import { createHash } from "node:crypto";
import { closeSync, copyFileSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { constants, gzip, zstdCompressSync } from "node:zlib";
import { CHUNK, LAB, OUT, SECOND_DISK, bootRom } from "./harness.mjs";

const zip = promisify(gzip);
const target = resolve(LAB, "../public/lab");
mkdirSync(target, { recursive: true });
const keepNames = new Set(["index.json"]);
const short = (hash) => hash.digest("hex").slice(0, 10);

// The emulator.
const require = createRequire(import.meta.url);
const build = dirname(require.resolve("v86/build/v86.wasm"));
const { version: v86Version } = JSON.parse(readFileSync(join(build, "../package.json"), "utf8"));
const v86 = `v86-${v86Version}`;
mkdirSync(join(target, v86), { recursive: true });
for (const name of ["libv86.mjs", "v86.wasm"]) copyFileSync(join(build, name), join(target, v86, name));
for (const name of ["seabios.bin", "vgabios.bin"]) copyFileSync(join(LAB, "bios", name), join(target, v86, name));
keepNames.add(v86);

// The disks. A piece of a later one that is the same as in the one below it is served from there.
const zeros = Buffer.alloc(CHUNK);
const workers = Array.from({ length: availableParallelism() });

/** Where the pieces of the disk below are. */
const layer = ({ path, base, own }) => (base ? { path, base, own } : path);

async function publishDisk(image, base) {
  const { size } = statSync(image);
  const fd = openSync(image, "r");
  const below = base && openSync(base.image, "r");
  const read = (from, i) => {
    const data = Buffer.alloc(CHUNK);
    readSync(from, data, 0, CHUNK, i * CHUNK);
    return data;
  };
  const count = Math.ceil(size / CHUNK);
  const used = new Uint8Array(Math.ceil(count / 8));
  const own = new Uint8Array(used.length);
  const hash = createHash("sha256");
  for (let i = 0; i < count; i++) {
    const data = read(fd, i);
    hash.update(data);
    if (data.equals(zeros)) continue;
    used[i >> 3] |= 1 << (i & 7);
    if (!below || !data.equals(read(below, i))) own[i >> 3] |= 1 << (i & 7);
  }
  const path = `disk-${short(hash)}`;
  keepNames.add(path);
  mkdirSync(join(target, path), { recursive: true });
  let next = 0;
  let bytes = 0;
  let files = 0;
  const have = new Set(readdirSync(join(target, path)));
  await Promise.all(
    workers.map(async () => {
      while (next < count) {
        const i = next++;
        if (!((own[i >> 3] >> (i & 7)) & 1)) continue;
        files++;
        const file = join(target, path, `${i}.gz`);
        if (have.has(`${i}.gz`)) {
          bytes += statSync(file).size;
          continue;
        }
        const packed = await zip(read(fd, i), { level: 9 });
        bytes += packed.length;
        writeFileSync(file, packed);
      }
    }),
  );
  closeSync(fd);
  if (below) closeSync(below);
  console.log(`${path}: ${files} pieces, ${(bytes / 1e6).toFixed(0)} MB`);
  const text = (bits) => Buffer.from(bits).toString("base64");
  return { image, manifest: { path, size, chunk: CHUNK, used: text(used), ...(base && { base: layer(base.manifest), own: text(own) }) } };
}

const core = await publishDisk(join(OUT, "disk/root.img"));
const admin = await publishDisk(join(OUT, "admin/root.img"), core);
const blank = await publishDisk(join(OUT, "blank/root.img"), core);
const DISK = {
  "core-start": () => ({ disk: core }),
  "admin-start": () => ({ disk: admin, second: SECOND_DISK }),
  "net-start": async () => ({ disk: await publishDisk(join(OUT, "net/root.img"), admin), second: (await publishDisk(join(OUT, "net/second.img"))).manifest }),
  "blank-start": () => ({ disk: blank, second: SECOND_DISK }),
  "internals-start": async () => ({ disk: await publishDisk(join(OUT, "internals/root.img"), blank), second: SECOND_DISK }),
  "desk-start": async () => ({ disk: await publishDisk(join(OUT, "desk/root.img"), core) }),
};

// The saved machines.
const states = {};
for (const name of readdirSync(join(OUT, "states")).filter((f) => f.endsWith("-start.json"))) {
  const info = JSON.parse(readFileSync(join(OUT, "states", name), "utf8"));
  const raw = readFileSync(join(OUT, "states", `${info.name}.state`));
  const packed = zstdCompressSync(raw, { params: { [constants.ZSTD_c_compressionLevel]: 17, [constants.ZSTD_c_nbWorkers]: availableParallelism(), [constants.ZSTD_c_contentSizeFlag]: 1 }, pledgedSrcSize: raw.length });
  const file = `${info.name}-${short(createHash("sha256").update(packed))}.zst`;
  writeFileSync(join(target, file), packed);
  keepNames.add(file);
  const { disk, second } = await DISK[info.name]();
  states[info.name] = { file, bytes: packed.length, time: info.time, disk: { ...disk.manifest, warm: info.warm }, ...(second && { second }) };
  console.log(`${file}: ${(packed.length / 1e6).toFixed(1)} MB from ${(raw.length / 1e6).toFixed(0)} MB`);
}

// The small program that starts a kernel. The page reads the kernel and the initramfs themselves from the machine's disk.
const rom = await bootRom();
const boot = { rom: { name: rom.name, data: Buffer.from(rom.data).toString("base64") } };

writeFileSync(join(target, "index.json"), `${JSON.stringify({ version: core.manifest.path, v86, disk: states["core-start"].disk, boot, states })}\n`);
for (const name of readdirSync(target)) if (!keepNames.has(name)) rmSync(join(target, name), { recursive: true, force: true });
process.exit(0);
