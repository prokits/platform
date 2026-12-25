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
import { causeOf } from "./causes";
import { evaluateCheck, stateNotes } from "./checks";
import { type RewardCalls, runSearch } from "./search";
import { HardwareSession, NumbersSession, type Session, SimSession, createHost } from "./session";
import { SETPOINT_PY } from "./setpoint-py";
import type { CheckResult, CheckSpec, FromWorker, LabError, LabNote, LabWorld, LoggedValue, RunCause, RunRequest, ToWorker } from "./types";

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
/** Seconds a `while` loop may go round without sleep() in the cases after one that was stopped for it. The first gets 4. */
const LATER_PATIENCE = 1;

let session: Session | null = null;
let runProgram: PyFunction | null = null;
let checkExpression: PyFunction | null = null;
let readShape: PyFunction | null = null;
let readValues: PyFunction | null = null;
let fillText: PyFunction | null = null;
let rewardCalls: RewardCalls | null = null;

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
    const setpoint = pyodide.pyimport("setpoint") as { _run: PyFunction; _check: PyFunction; _shape: PyFunction; _values: PyFunction; _fill: PyFunction; _reward_open: PyFunction; _reward_score: PyFunction; _reward_climb: PyFunction; _reward_close: PyFunction };
    runProgram = setpoint._run;
    readShape = setpoint._shape;
    checkExpression = setpoint._check;
    readValues = setpoint._values;
    fillText = setpoint._fill;
    rewardCalls = {
      open: (code, config) => String(setpoint._reward_open(code, config)),
      score: (block, room, count) => setpoint._reward_score(block, room, count) as number | string,
      climb: (every) => String(setpoint._reward_climb(every)),
      close: () => String(setpoint._reward_close()),
    };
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

type Judged = { checks: CheckResult[]; notes: string[] };

/** A sentence with `{...}` in it, filled in by Python from the learner's own values. Left as written when that fails. */
function filled(text: string, simJson: string): string {
  if (!text.includes("{")) return text;
  try {
    return String(fillText?.(text, simJson) ?? text);
  } catch {
    return text;
  }
}

function runChecks(specs: CheckSpec[], notes: LabNote[], scene: RunRequest["scene"], sim: SimSession | NumbersSession, status: "ok" | "time-limit"): Judged {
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
  const simText = (): string => (simJson ??= JSON.stringify(sim.simObject(facts)));
  const checks = specs.map((spec, index) => {
    if (spec.type !== "expr") return evaluateCheck(spec, index, facts, scene);
    let pass = false;
    let message: string;
    try {
      const verdict = JSON.parse(String(checkExpression?.(spec.python, simText()))) as { ok: boolean; error?: string };
      pass = verdict.ok;
      // The lesson's own sentence may quote the learner's values: "Your average was {round(average, 3)}".
      message = verdict.error ? `This could not be checked. ${verdict.error}.` : pass ? (spec.pass === undefined ? "Yes." : filled(spec.pass, simText())) : spec.fail !== undefined ? filled(spec.fail, simText()) : "This was not true when the program ended.";
    } catch (error) {
      message = `This could not be checked. ${error instanceof Error ? error.message : String(error)}`;
    }
    return { index, label: spec.label, pass, message, at: facts.programTime };
  });
  // Notes: what the lab has to say about this run beyond its checks. One that cannot be worked out says nothing.
  const passed = checks.every((check) => check.pass);
  // What the lab itself notices about the program's states comes first; the lesson's own remarks follow.
  const said: string[] = stateNotes(facts, checks);
  // A note can ask which checks passed: `sim.checks` is a list of True and False, in the order the lab lists them.
  let noteJson: string | null = null;
  const noteText = (): string => (noteJson ??= JSON.stringify({ ...sim.simObject(facts), checks: checks.map((check) => check.pass) }));
  said.push(...remarks(notes.filter((note) => note.on === undefined || note.on === (passed ? "pass" : "fail")), noteText));
  return { checks, notes: said };
}

/** What the notes that hold for this run say. One that cannot be worked out says nothing: it is the lab's, not the learner's. */
function remarks(notes: LabNote[], simText: () => string): string[] {
  const said: string[] = [];
  for (const note of notes) {
    try {
      const verdict = JSON.parse(String(checkExpression?.(note.when, simText()))) as { ok: boolean; error?: string };
      if (verdict.ok && !verdict.error) said.push(filled(note.text, simText()));
    } catch {
      // Python would not even read it.
    }
  }
  return said;
}

/** A program that stopped with an error is not judged. What the lab has to say about that kind of error (`on: "error"`) still goes with it. */
function afterError(notes: LabNote[], sim: SimSession | NumbersSession, error: LabError | undefined): Judged {
  const mine = notes.filter((note) => note.on === "error");
  if (mine.length === 0) return { checks: [], notes: [] };
  const text = JSON.stringify({ ...sim.simObject(sim.facts("ok")), checks: [], error: error?.type ?? "" });
  return { checks: [], notes: remarks(mine, () => text) };
}

/** Why a simulated run failed, for a report. The first of the author's causes that holds, else what the lab itself makes of it. */
function whyFailed(request: RunRequest, sim: SimSession, specs: CheckSpec[], judged: Judged, result: ProgramResult): RunCause | null {
  if (!request.causes || (result.status !== "error" && judged.checks.every((check) => check.pass))) return null;
  const facts = sim.facts(result.status === "time-limit" ? "time-limit" : "ok");
  const text = JSON.stringify({ ...sim.simObject(facts), checks: judged.checks.map((check) => check.pass), error: result.error?.type ?? "" });
  const own = causeOf(facts, specs, judged.checks, result.error);
  const [named] = remarks(request.causes, () => text);
  return named !== undefined ? { text: named, t: own?.t ?? facts.programTime } : own;
}

/** The values the lab logs: what each named top-level variable held when the program ended. */
function loggedValues(names: string[] | undefined): Record<string, LoggedValue> | undefined {
  if (!names || names.length === 0) return undefined;
  try {
    return JSON.parse(String(readValues?.(JSON.stringify(names)))) as Record<string, LoggedValue>;
  } catch {
    return undefined;
  }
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

  if (request.search && rewardCalls) {
    // The program is a reward: nothing is driven until the search has found something to drive.
    try {
      runSearch({ ...request, search: request.search }, rewardCalls, post, (current) => (session = current));
    } catch (error) {
      post({ type: "finished", runId, world: 0, duration: 0, outcome: { ...crashed(error), checks: [], programTime: 0 } });
      broken = true;
    }
    session = null;
    post({ type: "done", runId, broken });
    return;
  }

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
  // One case has gone round a loop for ever: the next is stopped sooner, so that nobody waits out every case in turn.
  let hurry: { patience?: number } = {};
  for (let index = 0; index < worlds.length && !broken; index++) {
    const world = worlds[index];
    const maxTime = world.maxTime ?? request.maxTime;
    if (world.scene.kind === "python") {
      // No robot: nothing is simulated and there is nothing to play back, only what the program printed and left in its variables.
      const numbers = new NumbersSession(runId, maxTime, post, world.seed, index);
      session = numbers;
      post({ type: "started", runId, world: index, layout: null });
      try {
        result = JSON.parse(String(runProgram(withCall(request.code, world.call), JSON.stringify({ ...numbers.config(), ...hurry, ...extra })))) as ProgramResult;
      } catch (error) {
        result = crashed(error);
        broken = true;
      }
      if (result.error?.type === "Stuck") hurry = { patience: LATER_PATIENCE };
      numbers.finish();
      const judged: Judged = result.status === "error" ? afterError(request.notes ?? [], numbers, result.error) : runChecks(world.checks ?? request.checks, request.notes ?? [], world.scene, numbers, "ok");
      const logged = loggedValues(request.log);
      session = null;
      post({
        type: "finished",
        runId,
        world: index,
        duration: 0,
        outcome: {
          status: result.status,
          error: result.error,
          // A run that takes no simulated time shows its results at once.
          checks: judged.checks.map((check) => ({ ...check, at: 0 })),
          programTime: numbers.facts("ok").programTime,
          saved: result.saved,
          ...(judged.notes.length > 0 ? { notes: judged.notes } : {}),
          ...(logged ? { logged } : {}),
          ...(world.checks !== undefined && world.checks.length === 0 ? { unjudged: true } : {}),
        },
      });
      continue;
    }
    const sim = new SimSession(runId, world.scene, maxTime, world.noise, post, world.seed, index);
    // A world with checks of its own is judged by those; one with an empty list is played and not judged.
    const specs = world.checks ?? request.checks;
    // Laps are a race: the run is over when the last one asked for is done.
    sim.lapsWanted = specs.reduce((most, spec) => (spec.type === "laps" && spec.count >= 1 ? Math.max(most, Math.round(spec.count)) : most), 0);
    session = sim;
    post({ type: "started", runId, world: index, layout: sim.layout });
    try {
      result = JSON.parse(String(runProgram(withCall(request.code, world.call), JSON.stringify({ ...sim.config(), ...hurry, ...extra })))) as ProgramResult;
    } catch (error) {
      result = crashed(error);
      broken = true;
    }
    if (result.error?.type === "Stuck") hurry = { patience: LATER_PATIENCE };
    if (result.status === "time-limit" && sim.fellAt !== null) {
      // Over the edge: the run is over, and it is judged as a run that ended, not as one that ran out of time.
      result = { ...result, status: "ok" };
      sim.out("system", `The rover fell down the stairs at ${sim.fellAt.toFixed(1)} s, so the run ends here.`);
    } else if (result.status === "time-limit" && sim.lapsDone) {
      // Ending at the finish line is finishing, not running out of time.
      result = { ...result, status: "ok" };
      sim.out("system", sim.lapsWanted === 1 ? "The lap is done, so the run ends here." : `All ${sim.lapsWanted} laps are done, so the run ends here.`);
    } else if (result.status === "time-limit") sim.out("system", `The run reached its ${maxTime} s time limit and was stopped.`);
    sim.finish();
    const programTime = sim.facts("ok").programTime;
    const judged: Judged = result.status === "error" ? afterError(request.notes ?? [], sim, result.error) : runChecks(specs, request.notes ?? [], world.scene, sim, result.status);
    const logged = loggedValues(request.log);
    const cause = whyFailed(request, sim, specs, judged, result);
    session = null;
    post({
      type: "finished",
      runId,
      world: index,
      duration: sim.duration(),
      outcome: {
        status: result.status,
        error: result.error,
        checks: judged.checks,
        programTime,
        saved: result.saved,
        used: [...sim.used],
        ...(cause ? { cause } : {}),
        ...(judged.notes.length > 0 ? { notes: judged.notes } : {}),
        ...(logged ? { logged } : {}),
        ...(world.checks !== undefined && world.checks.length === 0 ? { unjudged: true } : {}),
      },
    });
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
