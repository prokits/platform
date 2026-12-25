/**
 * The page's side of the Python runtime: a small pool of workers, and `startRun`.
 *
 * - Workers load Pyodide once and are reused, so every run after the first starts at once.
 * - A spare is kept warm. Stopping a run means terminating its worker, and the spare takes over
 *   while a replacement loads in the background.
 * - A watchdog ends a run whose worker goes quiet (a loop that never calls sleep()).
 * - For hardware runs this is where robot commands leave the worker's world and reach the adapter.
 */
import { KEEPALIVE_MS, type RobotAdapter, TELEMETRY_MS } from "./hardware";
import type { Batch, CheckSpec, FrameLayout, FromWorker, LabError, LabNote, LabWorld, ReportCause, RunOutcome, RunRequest, RunTarget, Scene, SearchRound, ToWorker } from "./types";
import type { RoverNoise } from "@/lib/sim";
import type { SearchPlan } from "@/lib/sim/reward-search";
import type { ToolboxEntry } from "./toolbox";

/**
 * Wall-clock milliseconds a simulated run may stay silent before the page ends it. Python stops a `while` loop that
 * never ends by itself after 4 s, and says which one it was; this is for whatever Python cannot stop.
 */
export const WATCHDOG_MS = 6000;
/** How much longer than its own limit the page gives a program with no robot, for the same reason. */
const NUMBERS_GRACE_MS = 1000;
/** The same for hardware runs, which report in every 50 ms while they sleep. */
export const HARDWARE_WATCHDOG_MS = 2000;
/** Simulated seconds a run may last unless the lab says otherwise. */
export const DEFAULT_MAX_TIME = 60;
/** The same for a program with no robot. Nothing is simulated there, so these are real seconds on the learner's own machine. */
export const NUMBERS_MAX_TIME = 5;

export const MESSAGES = {
  watchdog: (seconds: number): LabError => ({
    type: "Watchdog",
    title: "Stopped: the program stopped calling sleep()",
    message:
      `Python was busy for ${seconds} seconds without calling sleep(), so the run was stopped. ` +
      "Time only moves forward inside sleep(). If your program has a loop, put sleep(0.02) inside it.",
  }),
  search: (seconds: number): LabError => ({
    type: "Watchdog",
    title: "Stopped: the search did not get on",
    message: `Your \`reward(s)\` kept the search busy for ${seconds} s without an answer. Is there a loop in it that never ends?`,
  }),
  numbers: (seconds: number): LabError => ({
    type: "Watchdog",
    title: "Stopped: the program did not finish",
    message: `Your program ran for ${seconds} s without finishing. Is a loop missing its way out?`,
  }),
  pythonUnavailable: (detail?: string): LabError => ({
    type: "PythonUnavailable",
    title: "Python could not start",
    message: "Python did not load. Check your connection, then reload the page and run again.",
    detail,
  }),
  noJspi: (): LabError => ({
    type: "NoJSPI",
    title: "This browser cannot run code on a robot",
    message:
      "Running a program on a real robot needs a browser feature called JSPI (JavaScript Promise Integration), " +
      "which this browser does not have. Use a current version of Chrome or Edge. The simulator works in every browser.",
  }),
  noRobot: (detail?: string): LabError => ({
    type: "NoRobot",
    title: "No robot to run on",
    message: detail ?? "No robot is connected. Connect one, or switch back to the simulator.",
  }),
  robotAbort: (reason: string): LabError => ({
    type: "RobotStopped",
    title: "The robot stopped the run",
    message: reason,
  }),
} as const;

export type RuntimeStatus = "cold" | "loading" | "ready" | "failed";

type Slot = {
  worker: Worker;
  state: "loading" | "ready" | "busy" | "dead";
  jspi: boolean;
  ready: Promise<void>;
  listener: ((message: FromWorker) => void) | null;
  onCrash: (() => void) | null;
};

const send = (slot: Slot, message: ToWorker): void => slot.worker.postMessage(message);

class PythonRuntime {
  private slots: Slot[] = [];
  private listeners = new Set<() => void>();
  private status: RuntimeStatus = "cold";
  private spareTimer: ReturnType<typeof setTimeout> | null = null;
  /** Milliseconds from creating the first worker to Python being ready, including the download. */
  coldStartMs: number | null = null;
  /** Milliseconds the most recent worker took (later ones come from the browser's cache). */
  lastStartMs: number | null = null;
  pythonVersion: string | null = null;
  failure: string | null = null;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getStatus = (): RuntimeStatus => this.status;

  private update(): void {
    const alive = this.slots.filter((s) => s.state !== "dead");
    const next: RuntimeStatus = alive.some((s) => s.state !== "loading") ? "ready" : alive.length > 0 ? "loading" : this.failure ? "failed" : "cold";
    if (next === this.status) return;
    this.status = next;
    for (const listener of [...this.listeners]) listener();
  }

  /** Start loading Python if nothing has yet. Safe to call as often as you like. */
  warm(): void {
    if (typeof window === "undefined" || typeof Worker === "undefined") return;
    if (!this.slots.some((s) => s.state !== "dead")) this.spawn();
  }

  private spawn(): Slot {
    const started = performance.now();
    // Turbopack bundles worker.ts and everything it imports. See the header of worker.ts for how Pyodide itself is loaded.
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    let resolve!: () => void;
    let reject!: (error: Error) => void;
    const ready = new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    // A failed start is reported to whoever is waiting in acquire(); nobody else needs to hear about it.
    ready.catch(() => {});
    const slot: Slot = { worker, state: "loading", jspi: false, ready, listener: null, onCrash: null };

    const fail = (message: string) => {
      slot.state = "dead";
      worker.terminate();
      this.slots = this.slots.filter((s) => s !== slot);
      this.failure = message;
      console.error(`[setpoint] Python failed to start: ${message}\nIf /pyodide/pyodide.js is missing, run: node scripts/copy-pyodide.mjs`);
      reject(new Error(message));
      this.update();
    };

    worker.onmessage = (event: MessageEvent<FromWorker>) => {
      const message = event.data;
      if (message.type === "ready") {
        slot.state = "ready";
        slot.jspi = message.jspi;
        this.failure = null;
        this.pythonVersion = message.python;
        this.lastStartMs = Math.round(performance.now() - started);
        this.coldStartMs ??= this.lastStartMs;
        resolve();
        this.update();
      } else if (message.type === "init-error") {
        fail(message.message);
      } else {
        slot.listener?.(message);
      }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      if (slot.state === "loading") fail(event.message || "The Python worker could not be loaded.");
      else slot.onCrash?.();
    };

    this.slots.push(slot);
    send(slot, { type: "init", baseUrl: new URL("/pyodide/", window.location.href).href });
    this.update();
    return slot;
  }

  /** A worker with Python loaded and nothing to do. Waits for one if need be; rejects if Python cannot start. */
  async acquire(): Promise<Slot> {
    for (;;) {
      const idle = this.slots.find((s) => s.state === "ready");
      if (idle) {
        idle.state = "busy";
        this.scheduleSpare(1200);
        return idle;
      }
      const loading = this.slots.find((s) => s.state === "loading") ?? this.spawn();
      await loading.ready;
    }
  }

  release(slot: Slot): void {
    slot.listener = null;
    slot.onCrash = null;
    if (slot.state === "busy") slot.state = "ready";
    // Two idle workers are plenty.
    const idle = this.slots.filter((s) => s.state === "ready");
    for (const extra of idle.slice(2)) this.kill(extra, false);
  }

  /** End a worker now. Unless told otherwise, start warming its replacement straight away. */
  kill(slot: Slot, replace = true): void {
    slot.listener = null;
    slot.onCrash = null;
    slot.state = "dead";
    slot.worker.terminate();
    this.slots = this.slots.filter((s) => s !== slot);
    if (replace) this.scheduleSpare(0);
    this.update();
  }

  /** Keep one worker in reserve, so stopping a run never means waiting for Python again. */
  private scheduleSpare(delay: number): void {
    if (this.spareTimer !== null) clearTimeout(this.spareTimer);
    this.spareTimer = setTimeout(() => {
      this.spareTimer = null;
      const alive = this.slots.filter((s) => s.state !== "dead");
      const free = alive.filter((s) => s.state !== "busy");
      if (free.length === 0 && alive.length < 3) this.spawn();
    }, delay);
  }

  /** True when a worker is ready and waiting. */
  hasIdle(): boolean {
    return this.slots.some((s) => s.state === "ready");
  }
}

export const runtime = new PythonRuntime();

/* -------------------------------------------------------------------------- */
/*  Running a program                                                         */
/* -------------------------------------------------------------------------- */

export type RunOptions = {
  code: string;
  scene: Scene;
  checks: CheckSpec[];
  maxTime: number;
  noise?: RoverNoise;
  /** Run the program once in each of these, one after another, instead of in `scene`. Simulator only. */
  worlds?: LabWorld[];
  target: RunTarget;
  /** Needed when target is "hardware". */
  hardware?: RobotAdapter | null;
  /** The functions the program can import from `toolbox` (see toolbox.ts). Without the list, importing it is an error. */
  toolbox?: ToolboxEntry[];
  /** Names of top-level functions to hand back as text in each outcome's `saved`. */
  saves?: string[];
  /** Names of top-level variables whose final values come back in each outcome's `logged`. */
  log?: string[];
  /** Remarks to make about a run when their condition holds: see `LabNote`. */
  notes?: LabNote[];
  /** Say why each failed run failed (`outcome.cause`), for a report: these first, then what the lab itself makes of it. An empty list asks for the lab's alone. */
  causes?: ReportCause[];
  /** The program is a `reward(s)`: search with it, then drive the best settings in `scene`. */
  search?: SearchPlan;
};

export type RunCallbacks = {
  /** "starting": waiting for Python to load. "running": the program has been handed to Python. */
  onPhase: (phase: "starting" | "running") => void;
  /** The program is about to start in world `world` (always 0 without `worlds`). */
  onStarted: (world: number, layout: FrameLayout | null, robotName?: string) => void;
  /** `batch.world` says which world it belongs to. */
  onBatch: (batch: Batch) => void;
  /**
   * The program is over in one world. `duration` is the recording's length when the worker knows it.
   * A run that is cut short from outside (Python would not load, the watchdog, a crash) reports that outcome
   * for every world that had not finished.
   */
  onFinished: (world: number, outcome: RunOutcome, duration: number | undefined) => void;
  /** One round of a settings search has been scored. They all come before the drive starts. */
  onRound?: (round: SearchRound) => void;
  /** Every world has reported. `computeMs` is how long Python took for all of them. */
  onDone: (computeMs: number) => void;
};

export type RunHandle = {
  /** End the run now. Nothing more is reported: the caller decides what "stopped" looks like. */
  stop: () => void;
};

let nextRunId = 1;

const unavailable = (error: LabError): RunOutcome => ({ status: "unavailable", error, checks: [], programTime: 0 });

const CRASHED: RunOutcome = {
  status: "error",
  checks: [],
  programTime: 0,
  error: { type: "Crash", title: "Python stopped unexpectedly", message: "The Python worker crashed while running your program. Run again; if it keeps happening, look for very deep recursion." },
};

export function startRun(options: RunOptions, callbacks: RunCallbacks): RunHandle {
  const runId = nextRunId++;
  let over = false;
  let slot: Slot | null = null;
  const cleanups: (() => void)[] = [];
  let sentAt = 0;

  const cleanup = () => {
    for (const fn of cleanups.splice(0)) fn();
  };

  const worlds = options.target === "sim" && options.worlds?.length ? options.worlds : undefined;
  const total = worlds?.length ?? 1;
  const reported = new Set<number>();

  /** The run is over. `failure` is how it ended for every world that had not reported by itself. */
  const finish = (failure?: RunOutcome) => {
    if (over) return;
    over = true;
    cleanup();
    for (let world = 0; world < total && failure; world++) if (!reported.has(world)) callbacks.onFinished(world, failure, undefined);
    callbacks.onDone(sentAt ? Math.round(performance.now() - sentAt) : 0);
  };

  void (async () => {
    if (!runtime.hasIdle()) callbacks.onPhase("starting");
    try {
      slot = await runtime.acquire();
    } catch (error) {
      finish(unavailable(MESSAGES.pythonUnavailable(error instanceof Error ? error.message : undefined)));
      return;
    }
    const mine = slot;
    if (over) {
      runtime.release(mine);
      return;
    }

    const request: RunRequest = {
      type: "run",
      runId,
      code: options.code,
      scene: options.scene,
      checks: options.checks,
      maxTime: options.maxTime,
      noise: options.noise,
      worlds,
      target: options.target,
      toolbox: options.toolbox,
      saves: options.saves,
      log: options.log,
      notes: options.notes,
      causes: options.causes,
      search: options.search,
    };
    let robotName: string | undefined;

    if (options.target === "hardware") {
      const adapter = options.hardware;
      if (!adapter) {
        runtime.release(mine);
        finish(unavailable(MESSAGES.noRobot()));
        return;
      }
      if (!mine.jspi) {
        runtime.release(mine);
        finish(unavailable(MESSAGES.noJspi()));
        return;
      }
      try {
        const info = await adapter.begin();
        robotName = info.name;
        request.robot = { constants: info.constants, capabilities: info.capabilities, telemetry: adapter.telemetry() };
      } catch (error) {
        adapter.end();
        runtime.release(mine);
        finish(unavailable(MESSAGES.noRobot(error instanceof Error ? error.message : undefined)));
        return;
      }
      if (over) {
        adapter.end();
        runtime.release(mine);
        return;
      }
      // Commands are latched, and the firmware stops the wheels after 500 ms of silence: keep saying it.
      let latched: [number, number] = [0, 0];
      const keepalive = setInterval(() => {
        if (latched[0] !== 0 || latched[1] !== 0) adapter.wheels(latched[0], latched[1]);
      }, KEEPALIVE_MS);
      const telemetry = setInterval(() => send(mine, { type: "telemetry", runId, telemetry: adapter.telemetry() }), TELEMETRY_MS);
      const offAbort = adapter.onAbort?.((reason) => {
        if (over) return;
        runtime.kill(mine);
        finish({ status: "error", error: MESSAGES.robotAbort(reason), checks: [], programTime: 0 });
      });
      cleanups.push(() => {
        clearInterval(keepalive);
        clearInterval(telemetry);
        offAbort?.();
        // However the run ended, the robot ends up stopped.
        adapter.stop();
        adapter.end();
      });
      mine.listener = (message) => {
        if (message.type === "hw" && message.runId === runId) {
          const c = message.command;
          if (c.op === "wheels") {
            latched = [c.left, c.right];
            adapter.wheels(c.left, c.right);
          } else if (c.op === "led") void adapter.led(c.r, c.g, c.b);
          else void adapter.beep(c.hz, c.seconds);
        }
        handle(message);
      };
    } else {
      mine.listener = (message) => handle(message);
    }

    // The watchdog: a worker that says nothing for too long is stuck in Python without sleeping.
    // A program with no robot never sleeps, and may print while it is stuck: it gets its seconds in each world, whatever it says.
    const numbers = (worlds?.[0]?.scene ?? options.scene).kind === "python";
    let limit = options.target === "hardware" ? HARDWARE_WATCHDOG_MS : WATCHDOG_MS;
    let lastBeat = performance.now();
    let suspect = false;
    const watchdog = setInterval(() => {
      if (performance.now() - lastBeat <= limit) {
        suspect = false;
        return;
      }
      // Give messages that are already queued one more tick to arrive before deciding.
      if (!suspect) {
        suspect = true;
        return;
      }
      runtime.kill(mine);
      finish({ status: "killed", error: options.search ? MESSAGES.search(Math.round(limit / 1000)) : numbers ? MESSAGES.numbers((limit - NUMBERS_GRACE_MS) / 1000) : MESSAGES.watchdog(Math.round(limit / 1000)), checks: [], programTime: 0 });
    }, 250);
    cleanups.push(() => clearInterval(watchdog));

    mine.onCrash = () => {
      runtime.kill(mine);
      finish(CRASHED);
    };

    function handle(message: FromWorker): void {
      if (over || !("runId" in message) || message.runId !== runId) return;
      if (!numbers || message.type !== "batch") {
        lastBeat = performance.now();
        suspect = false;
      }
      if (numbers && message.type === "started") limit = 1000 * (worlds?.[message.world]?.maxTime ?? options.maxTime) + NUMBERS_GRACE_MS;
      if (message.type === "started") callbacks.onStarted(message.world, message.layout, robotName);
      else if (message.type === "batch") callbacks.onBatch(message);
      else if (message.type === "round") callbacks.onRound?.(message);
      else if (message.type === "finished") {
        reported.add(message.world);
        callbacks.onFinished(message.world, message.outcome, message.duration);
      } else if (message.type === "done") {
        if (message.broken) runtime.kill(mine);
        else runtime.release(mine);
        // Python gave up part of the way through: the worlds it never got to ended with it.
        finish(reported.size < total ? CRASHED : undefined);
      }
    }

    callbacks.onPhase("running");
    sentAt = performance.now();
    lastBeat = sentAt;
    send(mine, request);
  })();

  return {
    stop() {
      if (over) return;
      over = true;
      cleanup();
      if (slot && slot.state === "busy") runtime.kill(slot);
    },
  };
}
