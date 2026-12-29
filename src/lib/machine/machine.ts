"use client";

/**
 * The lab in this browser: gull, and beside it desk in the lessons that need two computers. They are shared by the
 * terminal, the checks and the interactives of whatever lesson is open. They are started by the first terminal that is
 * shown, kept while the learner moves between lessons, and switched off a while after the last terminal has gone.
 *
 * A reload starts again from the saved machine every learner begins with, then puts back the learner's home directory
 * and moves the clock on to where it was. The later chapters begin with another gull (states.ts): going there from an
 * earlier one, or back, switches machines and takes the home directory along. desk has a home directory of its own.
 */
import { useSyncExternalStore } from "react";
import type { CheckResult } from "./checks";
import { Computer } from "./computer";
import { type Kept, forget, keep, recall } from "./keep";
import { LabNetwork, type Probe, type ProbeResult } from "./network";
import { type LabFiles, type Run, hostsOf, placeLab, runAnswer, runCheck, runScript } from "./scripts";
import { type Host, type MachineName, homeOf, machineFor, stopsAtMenu } from "./states";

export type { LabFiles } from "./scripts";

export type MachineState = {
  phase: "off" | "loading" | "ready" | "failed";
  /** While loading, from 0 to 1. */
  progress: number;
  /** Why it failed, or what it is doing. */
  message: string;
  /** The lesson whose files are in place, once they are. */
  item: string | null;
  /** True while a reset or the reference is being put in place, or desk is being switched on. */
  busy: boolean;
  /** Counts restarts, so that a terminal knows to clear its screen. */
  run: number;
  /** The computers of the open lesson, and the one whose terminal is in front. */
  hosts: Host[];
  front: Host;
  /** The computers whose home directory has grown too large to be kept. */
  full: Host[];
};

const AWAY = "gull is not up. Let it start all the way to its prompt, then check again.";
const OFF: MachineState = { phase: "off", progress: 0, message: "", item: null, busy: false, run: 0, hosts: ["gull"], front: "gull", full: [] };
/** A machine nobody is looking at stops after this long, and is thrown away after the second. */
const PAUSE_AFTER = 20_000;
const DROP_AFTER = 4 * 60_000;

let state = OFF;
const listeners = new Set<() => void>();
// The time server of the lab goes by gull's clock. Until gull is there, desk is told its own time, and never today's real date.
const network: LabNetwork = new LabNetwork({ now: () => gull.now() ?? desk.now() ?? 0 });
const gull = new Computer("gull", network);
const desk = new Computer("desk", network);
const computers: Record<Host, Computer> = { gull, desk };
const running = () => [gull, desk].filter((computer) => computer.engine);

let starting: Promise<void> | null = null;
/** The gull that is on, or was last. */
let name: MachineName = "core-start";
/** When each machine was last left. desk goes by gull's clock. */
let times: Kept["times"] = {};
/** The learner's home directories on gull, as they were last kept. */
let homes: Pick<Kept, "home" | "blank"> = { home: null };
const withHome = (home: Uint8Array | null): typeof homes => ({ ...homes, [homeOf(name)]: home });
let lab: LabFiles | null = null;
let viewers = 0;
let away: ReturnType<typeof setTimeout> | null = null;
let generation = 0;

function set(change: Partial<MachineState>): void {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useMachine = (): MachineState => useSyncExternalStore(subscribe, () => state, () => OFF);

/** Run a script as root on one of the computers. */
const run: Run = (on, script, options) => {
  const { engine } = computers[on];
  if (!engine) return Promise.reject(new Error(`${on} is off.`));
  return engine.run(script, options);
};

/** Put the open lesson's scripts on the machines and do what it needs done before the learner starts. */
async function openLab(files: LabFiles | null): Promise<void> {
  gull.menu = stopsAtMenu(files?.id);
  if (!files) return;
  const result = await placeLab(files, run);
  if (result.code !== 0) console.warn(`setup of ${files.id}:`, result.code, result.text);
}

/** Say which computers the open lesson has. The terminal in front stays there if it can. */
function show(hosts: Host[]): void {
  set({ hosts, front: hosts.includes(state.front) ? state.front : "gull" });
}

async function begin(): Promise<void> {
  const mine = ++generation;
  const hosts = hostsOf(lab);
  show(hosts);
  set({ phase: "loading", progress: 0, message: "", item: null });
  const parts = hosts.map(() => 0);
  const options = (i: number) => ({
    onProgress(part: number) {
      parts[i] = part;
      if (mine === generation) set({ progress: parts.reduce((sum, p) => sum + p, 0) / parts.length });
    },
    onTrouble: (message: string) => mine === generation && set({ message }),
  });
  try {
    const kept = await recall();
    times = { ...kept?.times, ...times };
    if (kept) homes = { home: kept.home, blank: kept.blank };
    name = machineFor(lab?.id);
    const home = homes[homeOf(name)] ?? null;
    const time = times[name] ?? null;
    await Promise.all(
      hosts.map((host, i) =>
        host === "gull" ? gull.on(name, { time, home, ...options(i) }) : desk.on("desk-start", { time, home: kept?.desk ?? null, ...options(i) }),
      ),
    );
    if (mine !== generation) return;
    // desk was saved in the morning. It goes by gull's clock from the first second.
    if (desk.engine && gull.engine && gull.engine.now() > desk.engine.now()) await desk.engine.setClock(gull.engine.now());
    desk.home ??= kept?.desk ?? null;
    set({ progress: 0.97 });
    await openLab(lab);
    for (const computer of running()) await computer.clear();
    if (mine !== generation) return;
    set({ phase: "ready", progress: 1, item: lab?.id ?? null, run: state.run + 1, full: [] });
    for (const computer of running()) computer.redraw();
  } catch (error) {
    if (mine !== generation) return;
    console.error(error);
    await shutdown();
    set({ phase: "failed", message: "The machine could not be started. Check your connection and try again." });
    throw error;
  }
}

async function shutdown(): Promise<void> {
  generation++;
  starting = null;
  await Promise.all([gull.off(), desk.off()]);
}

/** Say whose home directory is too large to be kept. */
function measure(): void {
  const full = running().filter((computer) => computer.full).map((computer) => computer.host);
  if (full.join() !== state.full.join()) set({ full });
}

/** Switch to the machine of the open lesson, with the learner's files. */
async function change(): Promise<void> {
  await saving;
  // Nothing typed from here on would arrive at the other machine.
  const saved = save(true);
  set({ busy: true });
  await saved;
  await shutdown();
  set({ busy: false });
  starting = begin().catch(() => {
    starting = null;
  });
  await starting;
}

/** Switch desk on beside a gull that is running, or off again. */
async function changeDesk(wanted: boolean): Promise<void> {
  if (!wanted) {
    await saving;
    await save(true);
    await desk.off();
    return;
  }
  set({ message: "Starting desk, your workstation" });
  try {
    await desk.on("desk-start", { time: gull.engine?.now() ?? null, home: desk.home, onProgress: () => {}, onTrouble: (message) => set({ message }) });
    await desk.clear();
    desk.redraw();
  } finally {
    set({ message: "" });
  }
}

let saving: Promise<void> | null = null;
let soon: ReturnType<typeof setTimeout> | null = null;
/** Keep the learner's home directories and the lab's clock in this browser. `all` reads desk's again though nobody typed there. */
function save(all = false): Promise<void> {
  if (saving) return saving;
  const from = gull.engine;
  if (!from || from.away || state.phase !== "ready" || state.busy) return Promise.resolve();
  saving = (async () => {
    try {
      const home = await gull.pack();
      if (desk.engine && (desk.typed || all)) await desk.pack();
      if (from !== gull.engine) return;
      measure();
      times[name] = from.now();
      homes = withHome(home);
      await keep({ ...homes, desk: desk.home, times });
    } catch {
      // The machine was switched off meanwhile, or the browser will not store anything: the work lasts for this visit.
    } finally {
      saving = null;
    }
  })();
  return saving;
}

const typed = () => gull.typed || desk.typed;

if (typeof window !== "undefined") {
  setInterval(() => {
    if (typed()) void save();
  }, 20_000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && typed()) void save();
  });
}

export const machine = {
  get: () => state,

  /** Start the machine if it is not on. Safe to call at any time. */
  start(): Promise<void> {
    starting ??= begin().catch(() => {
      starting = null;
    });
    return starting;
  },

  /** Say which lesson is open. On a machine that is on, its files are put in place now. */
  async open(files: LabFiles): Promise<void> {
    if (lab?.id === files.id && lab.setup === files.setup && lab.checks === files.checks) return;
    lab = files;
    if (state.phase === "off") show(hostsOf(files));
    await starting;
    if (!gull.engine || state.phase !== "ready" || lab !== files) return;
    // A gull that was left at its boot menu or in a rescue shell cannot take the files either.
    if (machineFor(files.id) !== name || gull.engine.away) return change();
    const hosts = hostsOf(files);
    try {
      if (!hosts.includes("desk") && desk.engine) await changeDesk(false);
      set({ busy: true });
      gull.arrived = await gull.pack();
      if (desk.engine) desk.arrived = await desk.pack();
      else if (hosts.includes("desk")) await changeDesk(true);
      measure();
      show(hosts);
      await openLab(files);
    } catch (error) {
      console.error(error);
      if (lab === files) set({ message: "The lesson's files could not be put in place. Reload the page to try again." });
    } finally {
      if (lab === files) set({ busy: false, item: files.id });
    }
  },

  /** Bring one computer's terminal to the front. */
  show(host: Host): void {
    if (state.hosts.includes(host)) set({ front: host });
  },

  /** Listen to a terminal. Gives back a function that stops. */
  attach: (listener: (bytes: Uint8Array) => void, host: Host = "gull"): (() => void) => computers[host].attach(listener),

  /** What the learner types. */
  send(text: string, host: Host = "gull"): void {
    computers[host].send(text);
    // A command was run: keep what it did, once it has had time to do it.
    if (text.includes("\r")) {
      if (soon) clearTimeout(soon);
      soon = setTimeout(() => void save(), 2_500);
    }
  },

  /** Restart gull from outside. `hard` cuts the power. */
  async restart(hard = false): Promise<void> {
    await machine.start();
    await gull.engine?.restart(hard);
  },

  /** Hear every frame on the lab's network. Gives back a function that stops. */
  tap: (listener: (frame: Uint8Array) => void): (() => void) => network.tap(listener),

  redraw: (host: Host = "gull"): void => computers[host].redraw(),
  /** What a terminal that has just been emptied needs to hear. */
  pasting: (host: Host = "gull"): string => computers[host].pasting(),

  resize: (cols: number, rows: number, host: Host = "gull"): void => computers[host].resize(cols, rows, state.phase === "ready"),

  /** Run a script as root and get what it printed. For checks and interactives, not for what a learner types. */
  async ask(script: string, options: { input?: string; seconds?: number; on?: Host } = {}) {
    await machine.start();
    const { on = "gull", ...rest } = options;
    const { engine } = computers[on];
    if (!engine) throw new Error(state.message || "The machine is off.");
    return engine.run(script, rest);
  },

  /** A stranger on the network sends one packet to a machine. Says what comes back. */
  async probe(what: Probe): Promise<ProbeResult> {
    await machine.start();
    return network.probe(what);
  },

  async check(name: string): Promise<CheckResult> {
    await machine.start();
    if (!lab) return { ok: false, stages: [], notes: [], error: "This check is not available on this machine." };
    if (gull.engine?.away) return { ok: false, stages: [], notes: [], error: AWAY };
    const result = await runCheck(lab, name, run, (probe) => network.probe(probe));
    if (typed()) void save();
    return result;
  },

  /** The right answer to a question about this machine, worked out on it. */
  async answer(name: string): Promise<{ value: string }> {
    await machine.start();
    if (!lab) throw new Error("This question is not available on this machine.");
    if (gull.engine?.away) throw new Error(AWAY);
    return runAnswer(lab, name, run);
  },

  /** Back to the start of this lesson. `home` says whose home directories it starts with. */
  async reset(home: "arrived" | "fresh" = "arrived"): Promise<void> {
    if (state.busy) return;
    const fresh = home === "fresh";
    if (gull.engine) times[name] = gull.engine.now();
    set({ busy: true });
    await saving;
    homes = fresh ? { home: null } : withHome(gull.arrived);
    const others = fresh ? null : desk.engine ? desk.arrived : desk.home;
    await shutdown();
    try {
      desk.home = others;
      if (fresh) await forget();
      await keep({ ...homes, desk: others, times });
      starting = begin();
      await starting;
    } catch {
      starting = null;
    } finally {
      set({ busy: false });
    }
  },

  /** Do the lesson's task for the learner, by running its reference solution. */
  async reference(): Promise<boolean> {
    if (!gull.engine || !lab?.reference || state.busy) return false;
    set({ busy: true });
    try {
      const done = await runScript(lab.reference, run);
      for (const computer of running()) computer.typed = true;
      return done.code === 0;
    } finally {
      set({ busy: false });
    }
  },

  save,

  /** A terminal came into view, or went. The machine is not left running for nobody. */
  watch(): () => void {
    viewers++;
    if (away) clearTimeout(away);
    away = null;
    if (gull.engine && !gull.engine.halted && !gull.engine.vm.is_running()) {
      const time = gull.engine.now();
      for (const { engine } of running()) {
        engine!.vm.run();
        // On gull this also writes the readings it missed while it stood still.
        void engine!.setClock(time).catch(() => {});
      }
    }
    return () => {
      viewers--;
      if (viewers > 0) return;
      if (typed()) void save();
      away = setTimeout(async () => {
        await saving;
        if (viewers > 0 || !gull.engine) return;
        await Promise.all(running().map(({ engine }) => engine!.vm.stop()));
        away = setTimeout(() => {
          if (viewers > 0) return;
          void shutdown();
          set({ ...OFF, run: state.run });
        }, DROP_AFTER);
      }, PAUSE_AFTER);
    };
  },
};
