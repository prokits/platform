/**
 * The Python worker: Pyodide, the simulation and the checks, all off the main thread.
 *
 * How Pyodide gets here, and why it is done this way:
 *
 * - Turbopack bundles this file (and the simulation core it imports) as a *classic* worker script.
 *   It strips `{ type: "module" }` from the Worker constructor, because its chunk loader relies on
 *   importScripts().
 * - Pyodide's own loader must not go through the bundler: it contains Node-only imports and builds
 *   URLs at run time. So it is not imported at all. `scripts/copy-pyodide.mjs` copies the runtime to
 *   `public/pyodide/`, and this worker pulls in `pyodide.js` from there with importScripts(), the
 *   documented way to use Pyodide in a classic worker. Only the *types* come from the npm package.
 * - That is also why `pyodide` is pinned to the 0.29 line: from 314.0 on, Pyodide ships as ES modules
 *   only and refuses to start in a classic worker. Move to it when Turbopack can emit module workers
 *   (then a dynamic import of pyodide.mjs with a turbopackIgnore comment replaces importScripts).
 *
 * Nothing is fetched from a CDN.
 */
import type { PyodideInterface } from "pyodide";
import { withCall } from "./call";
import { evaluateCheck } from "./checks";
import { HardwareSession, type Session, SimSession, createHost } from "./session";
import { SETPOINT_PY } from "./setpoint-py";
import type { CheckResult, FromWorker, LabError, LabWorld, RunRequest, ToWorker } from "./types";

/** The few parts of the worker global scope this file uses (the project compiles against the DOM lib only). */
type WorkerScope = {
  postMessage(message: unknown, transfer: Transferable[]): void;
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
  importScripts(...urls: string[]): void;
  loadPyodide?: (options: Record<string, unknown>) => Promise<PyodideInterface>;
};

type PyFunction = ((...args: unknown[]) => unknown) & { callPromising: (...args: unknown[]) => Promise<unknown> };

const scope = self as unknown as WorkerScope;
const post = (message: FromWorker, transfer: Transferable[] = []): void => scope.postMessage(message, transfer);

let session: Session | null = null;
let runProgram: PyFunction | null = null;
let checkExpression: PyFunction | null = null;
let readShape: PyFunction | null = null;

async function init(baseUrl: string): Promise<void> {
  const started = performance.now();
  try {
    scope.importScripts(`${baseUrl}pyodide.js`);
    if (!scope.loadPyodide) throw new Error("pyodide.js loaded but did not define loadPyodide.");
    const pyodide = await scope.loadPyodide({
      indexURL: baseUrl,
      // Anything Python prints outside a run (there should be nothing) stays out of the page's console.
      stdout: () => {},
      stderr: () => {},
    });
    pyodide.registerJsModule("_setpoint_host", createHost(() => session));
    const sitePackages = String(pyodide.runPython("import site; site.getsitepackages()[0]"));
    pyodide.FS.writeFile(`${sitePackages}/setpoint.py`, SETPOINT_PY);
    const setpoint = pyodide.pyimport("setpoint") as { _run: PyFunction; _check: PyFunction; _shape: PyFunction };
    runProgram = setpoint._run;
    readShape = setpoint._shape;
    checkExpression = setpoint._check;
    post({
      type: "ready",
      loadMs: Math.round(performance.now() - started),
      // JS Promise Integration lets synchronous Python wait on the real world, which a hardware run needs.
      jspi: typeof (WebAssembly as unknown as { Suspending?: unknown }).Suspending === "function",
      python: pyodide.version,
    });
  } catch (error) {
    post({ type: "init-error", message: error instanceof Error ? error.message : String(error) });
  }
}

type ProgramResult = { status: "ok" | "time-limit" | "error"; error?: LabError; saved?: Record<string, string> };

function crashed(error: unknown): ProgramResult {
  return {
    status: "error",
    error: {
      type: "Crash",
      title: "Python stopped unexpectedly",
      message: "Python itself gave up while running your program. This usually means a function called itself too many times. Check your loops and recursion, then run again.",
      detail: error instanceof Error ? error.message : String(error),
    },
  };
}

function runChecks(request: RunRequest, sim: SimSession, status: "ok" | "time-limit"): CheckResult[] {
  const facts = sim.facts(status);
  // A check that compares the run with a list in the learner's program asks Python for the list.
  facts.shape = (variable) => {
    try {
      return JSON.parse(String(readShape?.(variable))) as { points: [number, number][] } | { error: string };
    } catch (error) {
      return { error: `The outline could not be read. ${error instanceof Error ? error.message : String(error)}` };
    }
  };
  let simJson: string | null = null;
  return request.checks.map((spec, index) => {
    if (spec.type !== "expr") return evaluateCheck(spec, index, facts, request.scene);
    let pass = false;
    let message: string;
    try {
      simJson ??= JSON.stringify(sim.simObject(facts));
      const verdict = JSON.parse(String(checkExpression?.(spec.python, simJson))) as { ok: boolean; error?: string };
      pass = verdict.ok;
      message = verdict.error ? `This could not be checked. ${verdict.error}.` : pass ? "Yes." : (spec.fail ?? "This was not true when the program ended.");
    } catch (error) {
      message = `This could not be checked. ${error instanceof Error ? error.message : String(error)}`;
    }
    return { index, label: spec.label, pass, message, at: facts.programTime };
  });
}

async function run(request: RunRequest): Promise<void> {
  const { runId } = request;
  if (!runProgram) {
    post({ type: "finished", runId, world: 0, duration: 0, outcome: { status: "unavailable", checks: [], programTime: 0, error: { type: "NotReady", title: "Python is not ready", message: "Python has not finished starting. Try again in a moment." } } });
    post({ type: "done", runId });
    return;
  }

  let result: ProgramResult;
  let broken = false;
  // What the lab adds to every world's settings: the toolbox to build, and the functions to hand back.
  const extra = { toolbox: request.toolbox, saves: request.saves };

  if (request.target === "hardware" && request.robot) {
    const hardware = new HardwareSession(runId, request.maxTime, request.robot, post);
    session = hardware;
    post({ type: "started", runId, world: 0, layout: null });
    try {
      result = JSON.parse(String(await runProgram.callPromising(request.code, JSON.stringify({ ...hardware.config(), ...extra })))) as ProgramResult;
    } catch (error) {
      result = crashed(error);
      broken = true;
    }
    if (result.status === "time-limit") hardware.out("system", `The run reached its ${request.maxTime} s time limit and was stopped.`);
    hardware.finish();
    const duration = hardware.clock();
    session = null;
    // Nothing a real robot does can be verified from here, so a hardware run reports no checks.
    post({ type: "finished", runId, world: 0, duration, outcome: { status: result.status, error: result.error, checks: [], programTime: duration, saved: result.saved } });
    post({ type: "done", runId, broken });
    return;
  }

  // One program, one world after another. A lab without variants has a single world.
  const worlds: LabWorld[] = request.worlds?.length ? request.worlds : [{ label: "", scene: request.scene, noise: request.noise }];
  for (let index = 0; index < worlds.length && !broken; index++) {
    const world = worlds[index];
    const sim = new SimSession(runId, world.scene, request.maxTime, world.noise, post, world.seed, index);
    session = sim;
    post({ type: "started", runId, world: index, layout: sim.layout });
    try {
      result = JSON.parse(String(runProgram(withCall(request.code, world.call), JSON.stringify({ ...sim.config(), ...extra })))) as ProgramResult;
    } catch (error) {
      result = crashed(error);
      broken = true;
    }
    if (result.status === "time-limit") sim.out("system", `The run reached its ${request.maxTime} s time limit and was stopped.`);
    sim.finish();
    const programTime = sim.facts("ok").programTime;
    const checks = result.status === "error" ? [] : runChecks({ ...request, scene: world.scene }, sim, result.status);
    session = null;
    post({ type: "finished", runId, world: index, duration: sim.duration(), outcome: { status: result.status, error: result.error, checks, programTime, saved: result.saved, used: [...sim.used] } });
  }
  post({ type: "done", runId, broken });
}

scope.onmessage = (event) => {
  const message = event.data;
  if (message.type === "init") void init(message.baseUrl);
  else if (message.type === "run") void run(message);
  else if (message.type === "telemetry") {
    if (session instanceof HardwareSession && session.runId === message.runId) session.setTelemetry(message.telemetry);
  }
};
