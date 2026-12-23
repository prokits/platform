/**
 * Lets Node run this project's TypeScript sources directly:
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-sim.mjs
 *
 * Node strips the types itself. What it cannot do is resolve the "@/..." alias (which means src/...) or imports written
 * without a file extension, so this file registers a resolve hook that does both. It tries, in order: the path as written,
 * then with .ts, then with .tsx, then /index.ts.
 *
 * The file plays two parts. Loaded with --import on the main thread, it registers itself as a module hook. Node then loads
 * it a second time on its hooks thread, where only the exported `resolve` function is used.
 */
import { register } from "node:module";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainThread } from "node:worker_threads";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

const isFile = (file) => existsSync(file) && statSync(file).isFile();

function findSource(base) {
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
    if (isFile(candidate)) return candidate;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  let base = null;
  if (specifier.startsWith("@/")) {
    base = path.join(src, specifier.slice(2));
  } else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
    const parent = fileURLToPath(context.parentURL);
    // Only project sources get the extension search; packages in node_modules resolve the normal way.
    if (!parent.includes(`${path.sep}node_modules${path.sep}`)) base = path.resolve(path.dirname(parent), specifier);
  }
  if (base !== null) {
    const file = findSource(base);
    // Naming the format spares Node from guessing it: package.json does not say the project is ES modules.
    if (file !== null) return { url: pathToFileURL(file).href, format: file.endsWith(".ts") ? "module-typescript" : undefined, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

if (isMainThread) register(import.meta.url);
