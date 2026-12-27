"use client";

/**
 * The lab machine in this browser: one at a time, shared by the terminal, the checks and the interactives of whatever
 * lesson is open. It is started by the first terminal that is shown, kept while the learner moves between lessons, and
 * switched off a while after the last terminal has gone.
 *
 * A reload starts again from the saved machine every learner begins with, then puts back the learner's home directory
 * and moves the clock on to where it was. The later chapters begin with another machine (states.ts): going there from an
 * earlier one, or back, switches machines and takes the home directory along.
 */
import { useSyncExternalStore } from "react";
import { type CheckResult, functionName, readCheck } from "./checks";
import { type DiskManifest, emptyDisk, servedDisk } from "./disk";
import { type Boot, Engine, HARDWARE, type Vm } from "./engine";
import { type Kept, forget, keep, recall } from "./keep";
import { type MachineName, machineFor } from "./states";

/** Where the machine's files are served from (lab/publish.mjs writes them to public/lab). */
const LAB = process.env.NEXT_PUBLIC_LAB_URL ?? "/lab";

type Index = {
  version: string;
  v86: string;
  disk: DiskManifest;
  /** A machine with a disk of its own names it; `second` is the size of its empty second disk. */
  states: Record<string, { file: string; bytes: number; time: number; disk?: DiskManifest; second?: number }>;
  /** What a restart needs: files, and the small program that starts the kernel, in base64. */
  boot?: { kernel: string; initrd: string; rom: { name: string; data: string } };
};

/** The scripts of one lesson, read from its lab/ folder, and the helpers they share (lab/agent/lib.sh). */
export type LabFiles = { id: string; lib: string; setup?: string; checks?: string; reference?: string };

export type MachineState = {
  phase: "off" | "loading" | "ready" | "failed";
  /** While loading, from 0 to 1. */
  progress: number;
  /** Why it failed, or what it is doing. */
  message: string;
  /** The lesson whose files are in place, once they are. */
  item: string | null;
  /** True while a reset or the reference is being put in place. */
  busy: boolean;
  /** Counts restarts, so that a terminal knows to clear its screen. */
  run: number;
};

const OFF: MachineState = { phase: "off", progress: 0, message: "", item: null, busy: false, run: 0 };
const ITEMS = "/usr/local/lib/course/items";
const HOME = "/home/learner";
/** A machine nobody is looking at stops after this long, and is thrown away after the second. */
const PAUSE_AFTER = 20_000;
const DROP_AFTER = 4 * 60_000;

let state = OFF;
const listeners = new Set<() => void>();
let engine: Engine | null = null;
let starting: Promise<void> | null = null;
let index: Index | null = null;
/** The machine that is on, or was last, and its saved state as it was downloaded. */
let name: MachineName = "core-start";
let image: { of: MachineName; bytes: ArrayBuffer } | null = null;
/** When each machine was last left. */
let times: Kept["times"] = {};
let size = { cols: 80, rows: 24 };
let sized = "";
let lab: LabFiles | null = null;
/** The home directory as it was when the open lesson was opened, for "Reset the machine". */
let arrived: Uint8Array | null = null;
let typed = false;
let viewers = 0;
let away: ReturnType<typeof setTimeout> | null = null;
let generation = 0;
/** Output from before a terminal was listening. */
let backlog: Uint8Array[] = [];
const outputs = new Set<(bytes: Uint8Array) => void>();

function set(change: Partial<MachineState>): void {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useMachine = (): MachineState => useSyncExternalStore(subscribe, () => state, () => OFF);

const url = (path: string) => `${LAB}/${path}`;

async function get(path: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(url(path), options);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

async function download(path: string, bytes: number, onProgress: (part: number) => void): Promise<ArrayBuffer> {
  const response = await get(path);
  if (!response.body) return response.arrayBuffer();
  const reader = response.body.getReader();
  let data = new Uint8Array(bytes);
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > data.length) {
      const larger = new Uint8Array(Math.max(length + value.length, data.length * 2));
      larger.set(data.subarray(0, length));
      data = larger;
    }
    data.set(value, length);
    length += value.length;
    onProgress(Math.min(1, length / bytes));
  }
  return data.buffer.slice(0, length);
}

async function unzip(response: Response): Promise<Uint8Array> {
  const stream = response.body!.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

type V86Class = new (options: Record<string, unknown>) => Vm;

/** Switch a machine on from the saved state, and wait until its agent answers. */
async function power(time: number | null): Promise<Engine> {
  const mine = generation;
  index ??= (await (await get("index.json", { cache: "no-cache" })).json()) as Index;
  const { states, v86 } = index;
  const of = name;
  const saved = states[of];
  const disk = saved.disk ?? index.disk;
  const [{ V86 }, bytes] = await Promise.all([
    import(/* webpackIgnore: true */ /* turbopackIgnore: true */ new URL(url(`${v86}/libv86.mjs`), window.location.href).href) as Promise<{ V86: V86Class }>,
    image?.of === of ? image.bytes : download(saved.file, saved.bytes, (part) => mine === generation && set({ progress: 0.9 * part })),
  ]);
  image = { of, bytes };
  if (mine !== generation) throw new Error("cancelled");

  const drive = servedDisk(disk, async (path) => unzip(await get(path)));
  drive.onerror = () => mine === generation && set({ message: "A part of the machine's disk could not be loaded. Check your connection." });

  const vm = new V86({
    ...HARDWARE,
    wasm_path: url(`${v86}/v86.wasm`),
    bios: { url: url(`${v86}/seabios.bin`) },
    vga_bios: { url: url(`${v86}/vgabios.bin`) },
    hda: drive,
    ...(saved.second && { hdb: emptyDisk(saved.second) }),
    initial_state: { buffer: bytes },
  });
  const made = new Engine(vm, { time: saved.time, prefix: `p${Date.now().toString(36)}x` });
  made.onOutput((out) => {
    if (outputs.size === 0) backlog.push(out);
    for (const send of outputs) send(out);
  });
  await new Promise<void>((ok) => vm.add_listener("emulator-ready", () => ok()));
  if (mine !== generation) {
    void made.destroy();
    throw new Error("cancelled");
  }
  set({ progress: 0.94 });
  // The learner's `sudo reboot`. The terminal's size is forgotten by the machine that comes back.
  made.allowReboot(loadBoot, () => {
    sized = "";
    if (made === engine) void applySize().catch(() => {});
  });
  // The machine wakes up believing no time has passed since it was saved. That is true of its first start.
  await made.afterRestore(Math.max(time ?? 0, saved.time));
  // The pieces of disk the first commands need, a few at a time, without holding anything up.
  void (async () => {
    for (const chunk of disk.warm ?? []) if (mine === generation) await drive.warm(chunk).catch(() => {});
  })();
  return made;
}

async function loadBoot(): Promise<Boot> {
  const { kernel, initrd, rom } = index!.boot!;
  const [k, i] = await Promise.all([get(kernel), get(initrd)].map(async (file) => (await file).arrayBuffer()));
  return { kernel: k, initrd: i, rom: { name: rom.name, data: Uint8Array.from(atob(rom.data), (c) => c.charCodeAt(0)) } };
}

const pack = `tar -C ${HOME} --exclude=./.cache --exclude=./.sudo_as_admin_successful --warning=no-file-changed -czf - .`;

async function packHome(from: Engine): Promise<Uint8Array | null> {
  // tar says 1 when a file changed while it was read, which is no reason to lose the rest.
  const answer = await from.run(`[ "$(du -sm ${HOME} | cut -f 1)" -le 20 ] || exit 3; ${pack} 2>/dev/null; [ $? -le 1 ]`, { seconds: 30 });
  return answer.code === 0 && answer.bytes.length > 0 ? answer.bytes : null;
}

/** Put a home directory in place of the one that is there, and log the learner in again so the shell reads it. */
async function unpackHome(into: Engine, home: Uint8Array): Promise<void> {
  await into.run(`rm -rf /run/course-home && mkdir /run/course-home && tar -C /run/course-home -xzf - || exit 1
find ${HOME} -mindepth 1 -delete; cp -a /run/course-home/. ${HOME}/ && rm -rf /run/course-home`, { input: home, seconds: 40 });
  await login(into);
}

/** End the learner's session and wait for the new one. Its prompt is what the terminal shows next. */
async function login(on: Engine): Promise<void> {
  await on.run(
    `old=$(pgrep -u learner -t ttyS0 -x bash | head -n 1); pkill -KILL -t ttyS0; for i in $(seq 1 60); do new=$(pgrep -u learner -t ttyS0 -x bash | head -n 1)
[ -n "$new" ] && [ "$new" != "$old" ] && break; sleep 0.1; done; sleep 0.4`,
    { seconds: 15 },
  );
}

/** Put the open lesson's scripts on the machine and do what it needs done before the learner starts. */
async function openLab(on: Engine, files: LabFiles | null): Promise<void> {
  if (!files) return;
  const folder = `${ITEMS}/${files.id}`;
  await on.run(`cat > /usr/local/lib/course/lib.sh; mkdir -p ${folder}`, { input: files.lib });
  if (files.checks) await on.run(`cat > ${folder}/checks.sh`, { input: files.checks });
  if (files.setup) await on.run(`cat > ${folder}/setup.sh`, { input: files.setup });
  if (files.setup) {
    const result = await on.run(`. /usr/local/lib/course/lib.sh; cd ${HOME}; . ${folder}/setup.sh`, { seconds: 60 });
    if (result.code !== 0) console.warn(`setup of ${files.id}:`, result.code, result.text);
  }
}

async function applySize(): Promise<void> {
  const want = `${size.cols}x${size.rows}`;
  if (!engine || want === sized) return;
  sized = want;
  await engine.resize(size.cols, size.rows);
}

async function begin(): Promise<void> {
  const mine = ++generation;
  set({ phase: "loading", progress: 0, message: "", item: null });
  backlog = [];
  sized = "";
  try {
    const kept = await recall();
    times = { ...kept?.times, ...times };
    name = machineFor(lab?.id);
    const made = await power(times[name] ?? null);
    engine = made;
    if (kept?.home) await unpackHome(made, kept.home);
    set({ progress: 0.97 });
    arrived = kept?.home ?? null;
    await openLab(made, lab);
    await applySize();
    if (mine !== generation) return;
    // The saved screen is empty. Ctrl+L makes the shell draw its prompt at the terminal's real size.
    backlog = [];
    set({ phase: "ready", progress: 1, item: lab?.id ?? null, run: state.run + 1 });
    made.send("\f");
  } catch (error) {
    if (mine !== generation) return;
    console.error(error);
    set({ phase: "failed", message: "The machine could not be started. Check your connection and try again." });
    throw error;
  }
}

async function shutdown(): Promise<void> {
  generation++;
  const old = engine;
  engine = null;
  starting = null;
  if (!old) return;
  await old.destroy();
}

/** Switch to the machine of the open lesson, with the learner's files. */
async function change(): Promise<void> {
  await saving;
  // Nothing typed from here on would arrive at the other machine.
  const saved = save();
  set({ busy: true });
  await saved;
  await shutdown();
  set({ busy: false });
  starting = begin().catch(() => {
    starting = null;
  });
  await starting;
}

let saving: Promise<void> | null = null;
let soon: ReturnType<typeof setTimeout> | null = null;
/** Keep the learner's home directory and the lab's clock in this browser. */
function save(): Promise<void> {
  if (saving) return saving;
  const from = engine;
  if (!from || state.phase !== "ready" || state.busy) return Promise.resolve();
  typed = false;
  saving = (async () => {
    try {
      const home = await packHome(from);
      if (from !== engine) return;
      times[name] = from.now();
      await keep({ home, times });
    } catch {
      // The machine was switched off meanwhile, or the browser will not store anything: the work lasts for this visit.
    } finally {
      saving = null;
    }
  })();
  return saving;
}

if (typeof window !== "undefined") {
  setInterval(() => {
    if (typed) void save();
  }, 20_000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && typed) void save();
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
    await starting;
    const on = engine;
    if (!on || state.phase !== "ready" || lab !== files) return;
    if (machineFor(files.id) !== name) return change();
    set({ busy: true });
    try {
      arrived = await packHome(on);
      await openLab(on, files);
    } finally {
      if (lab === files) set({ busy: false, item: files.id });
    }
  },

  /** Listen to the terminal. Gives back a function that stops. */
  attach(listener: (bytes: Uint8Array) => void): () => void {
    outputs.add(listener);
    for (const bytes of backlog.splice(0)) listener(bytes);
    return () => outputs.delete(listener);
  },

  /** What the learner types. */
  send(text: string): void {
    typed = true;
    engine?.send(text);
    // A command was run: keep what it did, once it has had time to do it.
    if (text.includes("\r")) {
      if (soon) clearTimeout(soon);
      soon = setTimeout(() => void save(), 2_500);
    }
  },

  /** Ask whatever is in front to draw itself again: the shell its prompt, an editor its page. */
  redraw(): void {
    engine?.send("\f");
  },

  resize(cols: number, rows: number): void {
    size = { cols, rows };
    if (state.phase === "ready") void applySize().catch(() => {});
  },

  /** Run a script as root and get what it printed. For checks and interactives, not for what a learner types. */
  async ask(script: string, options: { input?: string; seconds?: number } = {}) {
    await machine.start();
    if (!engine) throw new Error(state.message || "The machine is off.");
    return engine.run(script, options);
  },

  async check(name: string): Promise<CheckResult> {
    const id = lab?.id;
    if (!id) return { ok: false, stages: [], notes: [], error: "This check is not available on this machine." };
    const call = functionName("check", name);
    const answer = await machine.ask(
      `. /usr/local/lib/course/lib.sh; . ${ITEMS}/${id}/checks.sh || exit 127; declare -F ${call} > /dev/null || exit 127; ${call} "$@"; printf '\\001E\\n'`,
      { seconds: 30 },
    );
    if (typed) void save();
    return readCheck(answer.text, answer.code);
  },

  /** The right answer to a question about this machine, worked out on it, and the function that did. */
  async answer(name: string): Promise<{ value: string; code: string }> {
    const call = functionName("answer", name);
    const answer = await machine.ask(
      `. /usr/local/lib/course/lib.sh; . ${ITEMS}/${lab?.id}/checks.sh || exit 127; declare -F ${call} > /dev/null || exit 127; ${call}; printf '\\n\\001'; declare -f ${call}`,
    );
    if (answer.code !== 0) throw new Error("This question is not available on this machine.");
    const [value, code = ""] = answer.text.split("\n\u0001");
    return { value: value.trim(), code: code.trim() };
  },

  /** Back to the start of this lesson. `home` says whose home directory it starts with. */
  async reset(home: "arrived" | "fresh" = "arrived"): Promise<void> {
    if (state.busy) return;
    const files = home === "arrived" ? arrived : null;
    if (engine) times[name] = engine.now();
    set({ busy: true });
    await saving;
    await shutdown();
    try {
      if (home === "fresh") await forget();
      await keep({ home: files, times });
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
    const on = engine;
    if (!on || !lab?.reference || state.busy) return false;
    set({ busy: true });
    try {
      const done = await on.run(`. /usr/local/lib/course/lib.sh; cd ${HOME}; cat > /run/reference.sh; . /run/reference.sh`, { input: lab.reference, seconds: 90 });
      typed = true;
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
    if (engine && !engine.vm.is_running()) {
      engine.vm.run();
      // Write the readings it missed while it stood still.
      void engine.setClock(engine.now()).catch(() => {});
    }
    return () => {
      viewers--;
      if (viewers > 0) return;
      if (typed) void save();
      away = setTimeout(async () => {
        await saving;
        if (viewers > 0 || !engine) return;
        await engine.vm.stop();
        away = setTimeout(() => {
          if (viewers > 0) return;
          void shutdown();
          set({ ...OFF, run: state.run });
        }, DROP_AFTER);
      }, PAUSE_AFTER);
    };
  },
};
