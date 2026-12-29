"use client";

/**
 * One of the lab's two computers in this browser: switching it on from its saved state, its terminal and its home
 * directory. machine.ts decides which are on and what they do.
 */
import { type DiskManifest, emptyDisk, servedDisk } from "./disk";
import { Engine, HARDWARE, type Vm } from "./engine";
import type { LabNetwork } from "./network";
import { type Host, type MachineName, memoryOf } from "./states";

/** Where the machines' files are served from (lab/publish.mjs writes them to public/lab). */
const LAB = process.env.NEXT_PUBLIC_LAB_URL ?? "/lab";
const HOME = "/home/learner";
const encoder = new TextEncoder();
const latin = new TextDecoder("latin1");

type Index = {
  version: string;
  v86: string;
  disk: DiskManifest;
  /** A machine with a disk of its own names it; `second` is its second disk, or the size of an empty one. */
  states: Record<string, { file: string; bytes: number; time: number; disk?: DiskManifest; second?: number | DiskManifest }>;
  /** The small program that starts a kernel which is in memory already, in base64. */
  boot?: { rom: { name: string; data: string } };
};
type V86Class = new (options: Record<string, unknown>) => Vm;

let index: Promise<Index> | null = null;

const url = (path: string) => `${LAB}/${path}`;

async function get(path: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(url(path), options);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

/** What there is to load. Asked again after a failure, and once for both computers. */
function contents(): Promise<Index> {
  index ??= get("index.json", { cache: "no-cache" })
    .then((response) => response.json() as Promise<Index>)
    .catch((error) => {
      index = null;
      throw error;
    });
  return index;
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

async function bootRom(): Promise<{ name: string; data: Uint8Array }> {
  const { rom } = (await contents()).boot!;
  return { name: rom.name, data: Uint8Array.from(atob(rom.data), (c) => c.charCodeAt(0)) };
}

export class Computer {
  readonly host: Host;
  engine: Engine | null = null;
  /** The engine of a start that is not finished yet. */
  private waking: Engine | null = null;
  /** Something was typed since its home directory was last kept. */
  typed = false;
  /** Its home directory as it was last kept, and as it was when the open lesson was opened. */
  home: Uint8Array | null = null;
  arrived: Uint8Array | null = null;
  /** The home directory is too large to be kept. `home` is then what it last had when it was not. */
  full = false;
  /** Whether a restart stops at the boot menu. */
  menu = false;

  private readonly network: LabNetwork;
  /** Its saved state, as it was downloaded. */
  private image: { of: MachineName; bytes: ArrayBuffer } | null = null;
  private size = { cols: 80, rows: 24 };
  private sized = "";
  /** Output from before a terminal was listening. */
  private backlog: Uint8Array[] = [];
  private readonly outputs = new Set<(bytes: Uint8Array) => void>();
  /** Whether the shell takes several pasted lines in one go. It says so at each prompt, and a new terminal has not heard it. */
  private wholePaste = true;
  private lately = "";
  /** Counts the times it was switched on or off, so that a start that is no longer wanted can stop. */
  private generation = 0;

  constructor(host: Host, network: LabNetwork) {
    this.host = host;
    this.network = network;
  }

  /** The time on its clock, from the moment it wakes up: it asks the network for the time before it is ready. */
  now(): number | undefined {
    return (this.engine ?? this.waking)?.now();
  }

  /** Switch it on from a saved state, with a home directory, and wait until its agent answers. */
  async on(name: MachineName, options: { time: number | null; home: Uint8Array | null; onProgress: (part: number) => void; onTrouble: (message: string) => void }): Promise<void> {
    const mine = ++this.generation;
    const wanted = () => {
      if (mine !== this.generation) throw new Error("cancelled");
    };
    this.backlog = [];
    this.sized = "";
    this.wholePaste = true;
    this.lately = "";
    const { states, v86, disk: first } = await contents();
    const saved = states[name];
    const disk = saved.disk ?? first;
    const [{ V86 }, bytes] = await Promise.all([
      import(/* webpackIgnore: true */ /* turbopackIgnore: true */ new URL(url(`${v86}/libv86.mjs`), window.location.href).href) as Promise<{ V86: V86Class }>,
      this.image?.of === name ? this.image.bytes : download(saved.file, saved.bytes, (part) => mine === this.generation && options.onProgress(0.9 * part)),
    ]);
    this.image = { of: name, bytes };
    wanted();

    const served = (of: DiskManifest) => {
      const drive = servedDisk(of, async (path) => unzip(await get(path)));
      drive.onerror = () => mine === this.generation && options.onTrouble("A part of the machine's disk could not be loaded. Check your connection.");
      return drive;
    };
    const drive = served(disk);

    const vm = new V86({
      ...HARDWARE,
      memory_size: memoryOf(name),
      wasm_path: url(`${v86}/v86.wasm`),
      bios: { url: url(`${v86}/seabios.bin`) },
      vga_bios: { url: url(`${v86}/vgabios.bin`) },
      hda: drive,
      ...(saved.second && { hdb: typeof saved.second === "number" ? emptyDisk(saved.second) : served(saved.second) }),
      initial_state: { buffer: bytes },
    });
    const engine = new Engine(vm, { time: saved.time, prefix: `p${Date.now().toString(36)}x`, network: this.network, station: this.host === "gull" });
    this.waking = engine;
    engine.onOutput((out) => {
      this.listen(out);
      if (this.outputs.size === 0) this.backlog.push(out);
      for (const send of this.outputs) send(out);
    });
    try {
      await new Promise<void>((ok) => vm.add_listener("emulator-ready", () => ok()));
      wanted();
      options.onProgress(0.94);
      // The learner's `sudo reboot`. The terminal's size is forgotten by the machine that comes back.
      engine.allowReboot({
        rom: bootRom,
        disk: drive.read,
        menu: () => this.menu,
        onUp: () => {
          this.sized = "";
          if (this.engine === engine) void this.applySize().catch(() => {});
        },
      });
      // The machine wakes up believing no time has passed since it was saved. That is true of its first start.
      await engine.afterRestore(Math.max(options.time ?? 0, saved.time));
      if (options.home) await this.unpack(engine, options.home);
      wanted();
    } catch (error) {
      void engine.destroy();
      throw error;
    } finally {
      if (this.waking === engine) this.waking = null;
    }
    this.home = options.home;
    this.arrived = options.home;
    this.full = false;
    this.typed = false;
    this.engine = engine;
    for (const send of this.outputs) send(encoder.encode(this.pasting()));
    // The pieces of disk the first commands need, a few at a time, without holding anything up.
    void (async () => {
      for (const chunk of disk.warm ?? []) if (mine === this.generation) await drive.warm(chunk).catch(() => {});
    })();
  }

  async off(): Promise<void> {
    this.generation++;
    const old = this.engine;
    this.engine = null;
    if (old) await old.destroy();
  }

  // The terminal.

  /** Listen to it. Gives back a function that stops. */
  attach(listener: (bytes: Uint8Array) => void): () => void {
    this.outputs.add(listener);
    for (const bytes of this.backlog.splice(0)) listener(bytes);
    listener(encoder.encode(this.pasting()));
    return () => this.outputs.delete(listener);
  }

  /** What a terminal has to be told that was not listening from the beginning: how to hand over a paste. */
  pasting(): string {
    return `\x1b[?2004${this.wholePaste ? "h" : "l"}`;
  }

  private listen(out: Uint8Array): void {
    const text = this.lately + latin.decode(out);
    const on = text.lastIndexOf("\x1b[?2004h");
    const off = text.lastIndexOf("\x1b[?2004l");
    if (on !== off) this.wholePaste = on > off;
    this.lately = text.slice(-7);
  }

  send(text: string): void {
    this.typed = true;
    this.engine?.send(text);
  }

  /** Ask whatever is in front to draw itself again: the shell its prompt, an editor its page. */
  redraw(): void {
    this.engine?.send("\f");
  }

  /** The saved screen is empty. Forget what came out so far and have the shell draw its prompt at the terminal's real size. */
  async clear(): Promise<void> {
    await this.applySize();
    this.backlog = [];
  }

  resize(cols: number, rows: number, ready: boolean): void {
    this.size = { cols, rows };
    if (ready) void this.applySize().catch(() => {});
  }

  private async applySize(): Promise<void> {
    const want = `${this.size.cols}x${this.size.rows}`;
    if (!this.engine || want === this.sized) return;
    this.sized = want;
    await this.engine.resize(this.size.cols, this.size.rows);
  }

  // The home directory.

  /** Read it off the machine. If it is over 20 MB, or cannot be read, the one that was kept before stays the one to keep. */
  async pack(): Promise<Uint8Array | null> {
    const from = this.engine;
    if (!from) return this.home;
    this.typed = false;
    // tar says 1 when a file changed while it was read, which is no reason to lose the rest.
    // -S keeps the holes of a sparse file. Without it, a practice disk of 3 TB in here never comes to an end.
    const answer = await from.run(
      `[ "$(du -sm --exclude=.cache ${HOME} | cut -f 1)" -le 20 ] || exit 3
tar -C ${HOME} --exclude=./.cache --exclude=./.sudo_as_admin_successful --warning=no-file-changed -Sczf - . 2>/dev/null; [ $? -le 1 ]`,
      { seconds: 30 },
    );
    const home = answer.code === 0 && answer.bytes.length > 0 ? answer.bytes : this.home;
    if (from === this.engine) {
      this.home = home;
      this.full = answer.code === 3;
    }
    return home;
  }

  /**
   * Put a home directory in place of the one that is there, and have the waiting shell start afresh so that it reads its
   * files again. That is four seconds quicker than a new login. The space in front keeps the line out of the history.
   */
  private async unpack(into: Engine, home: Uint8Array): Promise<void> {
    await into.run(
      `rm -rf /run/course-home && mkdir /run/course-home && tar -C /run/course-home -xzf - || exit 1
find ${HOME} -mindepth 1 -delete; cp -a /run/course-home/. ${HOME}/ && rm -rf /run/course-home`,
      { input: home, seconds: 40 },
    );
    await new Promise<void>((ok) => {
      const decoder = new TextDecoder();
      let seen = "";
      const done = () => {
        clearTimeout(timer);
        stop();
        ok();
      };
      // bash turns bracketed paste off when it takes a line, and on again when the next prompt is there.
      const stop = into.onOutput((bytes) => {
        seen += decoder.decode(bytes, { stream: true });
        if (/\x1b\[\?2004l[^]*\x1b\[\?2004h/.test(seen)) done();
      });
      const timer = setTimeout(done, 6_000);
      into.send(" exec -l bash\r");
    });
  }
}
