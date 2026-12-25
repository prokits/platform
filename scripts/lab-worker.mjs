/**
 * The code lab's own worker in this process, for scripts that run lab programs without a browser: the same Python, the
 * same simulator and the same checks as on a page, at a few hundred times the speed. Import it under the repo's hooks:
 *
 *   node --import ./scripts/ts-hooks.mjs <script>
 */
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";

const listeners = new Set();
globalThis.self = {
  postMessage: (message) => {
    for (const listener of [...listeners]) listener(message);
  },
  importScripts: () => {},
  loadPyodide: (options) => loadPyodide({ ...options, indexURL: fileURLToPath(new URL("../node_modules/pyodide/", import.meta.url)) }),
  onmessage: null,
};

const { resolveScene, resolveWorlds, withRover } = await import("@/lib/python/scenes");
const { Recording } = await import("@/lib/python/recording");
const { COURSE_TOOLBOX } = await import("@/lib/python/course-toolbox");
const { courseVersions, resolveToolbox, toolboxImports } = await import("@/lib/python/toolbox");
await import("@/lib/python/worker");

await new Promise((resolve, reject) => {
  const on = (message) => {
    if (message.type === "ready") {
      listeners.delete(on);
      resolve();
    } else if (message.type === "init-error") reject(new Error(message.message));
  };
  listeners.add(on);
  self.onmessage({ data: { type: "init", baseUrl: "" } });
});

let nextRun = 1;

/**
 * Run a program the way a lab with these props would. One entry for each world: { label, outcome, recording, scene, ms }.
 * `saved` is what the learner's own toolbox holds, `each` hears of a world as soon as it is finished.
 */
export async function runLab(props) {
  const kind = props.kind ?? "rover";
  const worlds = props.worlds ?? resolveWorlds(kind, withRover(resolveScene(kind, props.scene), props.rover), props.variants, props.noise);
  const names = toolboxImports(props.code);
  const lesson = props.lesson ?? null;
  const { entries } = props.courseToolbox ? courseVersions(names, lesson, COURSE_TOOLBOX) : resolveToolbox(names, lesson, props.saved ?? {}, COURSE_TOOLBOX);
  const runId = nextRun++;
  const out = worlds.map((world) => ({ label: world.label, outcome: null, recording: new Recording(), scene: world.scene, ms: 0 }));
  let since = performance.now();
  await new Promise((resolve) => {
    const on = (message) => {
      if (message.runId !== runId) return;
      if (message.type === "started") out[message.world].recording.start(message.layout);
      else if (message.type === "batch") out[message.world].recording.append(message);
      else if (message.type === "finished") {
        const take = out[message.world];
        take.recording.finish(message.outcome, message.duration);
        take.outcome = message.outcome;
        const now = performance.now();
        take.ms = now - since;
        since = now;
        props.each?.(take, message.world);
      } else if (message.type === "done") {
        listeners.delete(on);
        resolve();
      }
    };
    listeners.add(on);
    self.onmessage({
      data: { type: "run", runId, code: props.code, scene: worlds[0].scene, worlds, checks: props.checks ?? [], maxTime: props.maxTime ?? 60, target: props.target ?? "sim", toolbox: entries, notes: props.notes, saves: props.saves, causes: props.causes },
    });
  });
  return out;
}

/** What a run printed, as lines. */
export const printed = (take) => take.recording.console.filter((line) => line.stream === "stdout").map((line) => line.text.replace(/\n$/, "")).join("\n").split("\n");
/** What the lab itself wrote in the console: "0.11 The arm touched the tall box.", without its lines about the toolbox. */
export const noted = (take) => take.recording.console.filter((line) => line.stream === "system" && !line.text.startsWith("Using the course's")).map((line) => `${line.t.toFixed(2)} ${line.text.trim()}`);
