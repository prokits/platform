#!/usr/bin/env node
/**
 * Save space: make a disk image a clone of the one it was made from, with only the parts that differ written anew. It stays
 * the same byte for byte. An image is 2 GB, and those of the later machines differ from the first by 50 to 500 MB.
 * (APFS, Btrfs and XFS can do this. Elsewhere nothing is gained.)
 *
 *   node --import ./scripts/ts-hooks.mjs lab/share.mjs IMAGE BASE
 */
import { closeSync, fstatSync, openSync, readSync, renameSync, truncateSync, writeSync } from "node:fs";
import { clone } from "./harness.mjs";

const [image, base] = process.argv.slice(2);
const PART = 64 * 1024;
const copy = `${image}.new`;
clone(base, copy);
const [from, to] = [openSync(image, "r"), openSync(copy, "r+")];
const { size } = fstatSync(from);
truncateSync(copy, size);
const [a, b] = [Buffer.alloc(PART), Buffer.alloc(PART)];
let written = 0;
for (let at = 0; at < size; at += PART) {
  const n = readSync(from, a, 0, PART, at);
  b.fill(0);
  readSync(to, b, 0, PART, at);
  if (a.subarray(0, n).equals(b.subarray(0, n))) continue;
  writeSync(to, a, 0, n, at);
  written += n;
}
closeSync(from);
closeSync(to);
renameSync(copy, image);
console.log(`${image}: ${(written / 1e6).toFixed(0)} MB of its own`);
