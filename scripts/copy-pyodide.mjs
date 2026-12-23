#!/usr/bin/env node
/**
 * Copy the Pyodide runtime out of node_modules into public/pyodide/, so the code lab
 * loads Python from our own origin and never from a CDN.
 *
 *   node scripts/copy-pyodide.mjs          copy if missing or out of date
 *   node scripts/copy-pyodide.mjs --force  copy unconditionally
 *
 * Runs on `pnpm install` (postinstall). public/pyodide/ does not need to be in version control
 * (add `/public/pyodide/` to .gitignore): the pinned `pyodide` version in package.json is the
 * single source of truth, and this script rebuilds the folder from it.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "package.json"));

/**
 * Everything the browser needs to boot Python. No packages: the course only uses the standard library.
 * `pyodide.js` is the classic-script loader: the worker pulls it in with importScripts() (see src/lib/python/worker.ts).
 */
const FILES = ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];
/** Nice to have (keeps devtools quiet), fine if absent. */
const OPTIONAL = ["pyodide.js.map"];

let source;
try {
  source = dirname(require.resolve("pyodide/package.json"));
} catch {
  console.error("copy-pyodide: the `pyodide` package is not installed. Run `pnpm install` first.");
  process.exit(1);
}

const { version } = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));
const target = join(root, "public", "pyodide");
const stamp = join(target, "version.json");
const force = process.argv.includes("--force");

const upToDate = () => {
  if (!existsSync(stamp)) return false;
  try {
    if (JSON.parse(readFileSync(stamp, "utf8")).version !== version) return false;
  } catch {
    return false;
  }
  return FILES.every((f) => existsSync(join(target, f)) && statSync(join(target, f)).size === statSync(join(source, f)).size);
};

if (!force && upToDate()) {
  console.log(`copy-pyodide: public/pyodide is already at ${version}`);
  process.exit(0);
}

mkdirSync(target, { recursive: true });
// Start clean, so files from a previous Pyodide version never linger next to the new ones.
for (const entry of readdirSync(target)) rmSync(join(target, entry), { recursive: true, force: true });
let bytes = 0;
for (const file of FILES) {
  const from = join(source, file);
  if (!existsSync(from)) {
    console.error(`copy-pyodide: ${file} is missing from pyodide@${version}. The package layout changed; update FILES in this script.`);
    process.exit(1);
  }
  copyFileSync(from, join(target, file));
  bytes += statSync(from).size;
}
for (const file of OPTIONAL) {
  const from = join(source, file);
  if (existsSync(from)) copyFileSync(from, join(target, file));
}
writeFileSync(stamp, `${JSON.stringify({ version, files: FILES }, null, 2)}\n`);
console.log(`copy-pyodide: copied pyodide ${version} to public/pyodide (${(bytes / 1024 / 1024).toFixed(1)} MB)`);
