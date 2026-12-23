#!/usr/bin/env node
/**
 * Keep the shared dev server usable while several people edit files at once.
 *
 *   node scripts/dev-watchdog.mjs
 *
 * Turbopack sometimes kills the worker that compiles the stylesheet (seen when many files change at the same
 * moment) and then keeps serving the cached failure: every route answers 500 until src/app/globals.css changes.
 * This script loads a tiny page every few seconds and, when it answers 500, rewrites a comment at the end of
 * globals.css, which makes Turbopack compile it again. It never restarts the server.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CSS = join(ROOT, "src/app/globals.css");
const URL_ = process.env.WATCH_URL ?? "http://localhost:3210/dev/ping";
const MARK = /\n\/\* dev-heal (\d+) \*\/\n?$/;
const log = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`);

let lastHeal = 0;
function heal() {
  const css = readFileSync(CSS, "utf8");
  const n = Number(css.match(MARK)?.[1] ?? 0) + 1;
  writeFileSync(CSS, `${css.replace(MARK, "").replace(/\s+$/, "")}\n\n/* dev-heal ${n} */\n`);
  lastHeal = Date.now();
  log(`500 from the dev server: rewrote the stylesheet marker (heal ${n})`);
}

async function check() {
  try {
    const response = await fetch(URL_, { signal: AbortSignal.timeout(45_000) });
    if (response.status === 500 && Date.now() - lastHeal > 20_000) heal();
  } catch {
    // Not running, restarting, or busy compiling. Nothing to heal.
  }
}

log(`watching ${URL_}`);
for (;;) {
  await check();
  await new Promise((r) => setTimeout(r, 6_000));
}
