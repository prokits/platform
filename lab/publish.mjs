#!/usr/bin/env node
/**
 * Turn the built disk and saved state into the files the page loads, in public/lab (not in version control):
 *
 *   index.json           what there is, and the version
 *   v86-VERSION/         the emulator and its BIOS files, from node_modules and lab/bios
 *   core-start-HASH.zst  the saved machine
 *   disk-HASH/N.gz       the disk in pieces of 256 KiB; pieces of zeros are left out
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
import { CHUNK, LAB, OUT } from "./harness.mjs";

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

// The saved machines.
const states = {};
let warm = [];
for (const name of readdirSync(join(OUT, "states")).filter((f) => f.endsWith(".json"))) {
  const info = JSON.parse(readFileSync(join(OUT, "states", name), "utf8"));
  const raw = readFileSync(join(OUT, "states", `${info.name}.state`));
  const packed = zstdCompressSync(raw, { params: { [constants.ZSTD_c_compressionLevel]: 17, [constants.ZSTD_c_nbWorkers]: availableParallelism(), [constants.ZSTD_c_contentSizeFlag]: 1 }, pledgedSrcSize: raw.length });
  const file = `${info.name}-${short(createHash("sha256").update(packed))}.zst`;
  writeFileSync(join(target, file), packed);
  keepNames.add(file);
  states[info.name] = { file, bytes: packed.length, time: info.time };
  console.log(`${file}: ${(packed.length / 1e6).toFixed(1)} MB from ${(raw.length / 1e6).toFixed(0)} MB`);
  if (info.name === "core-start") warm = info.warm ?? [];
}

// The disk.
const image = join(OUT, "disk/root.img");
const { size } = statSync(image);
const fd = openSync(image, "r");
const count = Math.ceil(size / CHUNK);
const used = new Uint8Array(Math.ceil(count / 8));
const zeros = Buffer.alloc(CHUNK);
const hash = createHash("sha256");
for (let i = 0; i < count; i++) {
  const data = Buffer.alloc(CHUNK);
  readSync(fd, data, 0, CHUNK, i * CHUNK);
  hash.update(data);
  if (!data.equals(zeros)) used[i >> 3] |= 1 << (i & 7);
}
const path = `disk-${short(hash)}`;
keepNames.add(path);
mkdirSync(join(target, path), { recursive: true });
let next = 0;
let bytes = 0;
let files = 0;
const have = new Set(readdirSync(join(target, path)));
await Promise.all(
  Array.from({ length: availableParallelism() }, async () => {
    while (next < count) {
      const i = next++;
      if (!((used[i >> 3] >> (i & 7)) & 1)) continue;
      files++;
      const file = join(target, path, `${i}.gz`);
      if (have.has(`${i}.gz`)) {
        bytes += statSync(file).size;
        continue;
      }
      const data = Buffer.alloc(CHUNK);
      readSync(fd, data, 0, CHUNK, i * CHUNK);
      const packed = await zip(data, { level: 9 });
      bytes += packed.length;
      writeFileSync(file, packed);
    }
  }),
);
closeSync(fd);
console.log(`${path}: ${files} pieces, ${(bytes / 1e6).toFixed(0)} MB`);

writeFileSync(join(target, "index.json"), `${JSON.stringify({ version: path, v86, disk: { path, size, chunk: CHUNK, used: Buffer.from(used).toString("base64"), warm }, states })}\n`);
for (const name of readdirSync(target)) if (!keepNames.has(name)) rmSync(join(target, name), { recursive: true, force: true });
