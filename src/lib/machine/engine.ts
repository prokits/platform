/**
 * What the page and the build both need from a running machine: its terminal, the sensor on its second serial port,
 * the check agent on its third, and the lab's clock. The page wraps this in a store (machine.ts); the build drives it
 * from Node (lab/harness.mjs).
 */
import { AgentLink, type AgentAnswer } from "./agent";
import { Ext4, type ReadAt } from "./ext4";
import { debianConfig, Grub, parseConfig } from "./grub";
import { LabNetwork } from "./network";
import { STEP_MS, linesByDay, needsRetry, numbers, weather } from "./weather";

/** The part of v86 used here (its own types are loose, and the build loads another copy of it). */
export type Vm = {
  add_listener: (event: string, listener: (value: never) => void) => void;
  remove_listener: (event: string, listener: (value: never) => void) => void;
  bus: { send: (event: string, frame: Uint8Array) => void };
  serial_send_bytes: (port: number, bytes: Uint8Array) => void;
  save_state: () => Promise<ArrayBuffer>;
  destroy: () => Promise<void>;
  run: () => void;
  stop: () => Promise<void>;
  is_running: () => boolean;
  /** The emulated computer itself. v86 has no public way to set its hardware clock or to give it a kernel later. */
  v86: { cpu: Cpu };
};

type Cpu = {
  devices: { rtc: { rtc_time: number; last_update: number } } & Record<"uart0" | "uart1" | "uart2", { input: number[] }>;
  reboot_internal: () => void;
  bzimage: ArrayBuffer | null;
  initrd: ArrayBuffer | null;
  cmdline: string;
  option_roms: { name: string; data: Uint8Array }[];
};

/**
 * What a restart needs. There is no boot loader on the machine's disk, so the page reads the kernel and the initramfs
 * from it and puts them in the machine's memory, with a small program for the BIOS that starts the kernel (`rom`).
 */
export type Restart = {
  rom: () => Promise<{ name: string; data: Uint8Array }>;
  disk: ReadAt;
  /** Whether to stop at the boot menu. Asked at each restart. */
  menu?: () => boolean;
  /** The machine is up again and can be asked things. */
  onUp?: () => void;
};

const encoder = new TextEncoder();

export class Engine {
  readonly vm: Vm;
  readonly agent: AgentLink;
  readonly network: LabNetwork;
  private readonly detach: () => void;
  private readonly listeners = new Set<(bytes: Uint8Array) => void>();
  private base = 0;
  private at = 0;
  private request = "";
  private unanswered = -1;
  private pending: number[] = [];
  private flushing = false;
  private readonly station: boolean;
  /** The boot menu, while the machine stands at it. */
  private grub: Grub | null = null;
  /** Between a reset and the start of the kernel the machine stands still, and must not be set going from outside. */
  halted = false;
  /** Counts them, so that one that takes its time notices that another has begun. */
  private restarts = 0;
  private size = { cols: 80, rows: 24 };

  /** `station` says whether this is gull, with a sensor on its serial port and readings to keep up. */
  constructor(vm: Vm, options: { time: number; prefix?: string; network?: LabNetwork; station?: boolean }) {
    this.vm = vm;
    this.station = options.station ?? true;
    this.tick(options.time);
    this.network = options.network ?? new LabNetwork({ now: () => this.now() });
    this.detach = this.network.attach(vm);
    this.agent = new AgentLink((bytes) => vm.serial_send_bytes(2, bytes), options.prefix);
    vm.add_listener("serial0-output-byte", (byte: never) => this.output(byte));
    vm.add_listener("serial1-output-byte", (byte: never) => this.sensor(byte));
    vm.add_listener("serial2-output-byte", (byte: never) => this.agent.receive(byte));
  }

  destroy(): Promise<void> {
    this.restarts++;
    this.grub?.close();
    this.detach();
    this.agent.close();
    return this.vm.destroy();
  }

  async afterRestore(time: number): Promise<void> {
    // The exported image lost ping's file capability. Allow the learner's group to use echo sockets, not raw sockets.
    await this.run('gid=$(id -g learner) && echo "$gid $gid" > /proc/sys/net/ipv4/ping_group_range');
    await this.setClock(time);
  }

  // The terminal.

  onOutput(listener: (bytes: Uint8Array) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Bytes come one at a time; hand them on in batches, once the emulator has let go. */
  private output(byte: number): void {
    this.pending.push(byte);
    if (this.flushing) return;
    this.flushing = true;
    setTimeout(() => {
      this.flushing = false;
      const bytes = Uint8Array.from(this.pending);
      this.pending = [];
      this.show(bytes);
    }, 0);
  }

  private show(bytes: Uint8Array): void {
    for (const listener of this.listeners) listener(bytes);
  }

  send(text: string): void {
    if (this.grub) this.grub.key(text);
    else this.vm.serial_send_bytes(0, encoder.encode(text));
  }

  /** Nobody in the machine answers the page: it is starting, or it was started into something without the agent. */
  get away(): boolean {
    return this.agent.away;
  }

  // The lab's clock. The page keeps its own copy, because the sensor's answers depend on it.

  now(): number {
    return this.base + (performance.now() - this.at);
  }

  private tick(time: number): void {
    this.base = time;
    this.at = performance.now();
  }

  /** The hardware clock, which the kernel reads once when it starts. The emulator's would give today's real date. */
  setHardwareClock(time: number): void {
    const { rtc } = this.vm.v86.cpu.devices;
    rtc.rtc_time = time;
    rtc.last_update = Date.now();
  }

  /**
   * Let the learner restart the machine. The emulator stands still while the files are read from its disk, and at the
   * boot menu.
   */
  allowReboot({ rom, disk, menu, onUp }: Restart): void {
    const { cpu } = this.vm.v86;
    const reset = cpu.reboot_internal;
    cpu.reboot_internal = () => {
      const mine = ++this.restarts;
      this.halted = true;
      this.agent.restarted();
      this.grub?.close();
      this.grub = null;
      // At once, though there is nothing yet to start: the emulator only stops at the end of its turn, and by then Linux
      // would have tried its next way to restart, a triple fault, which v86 does not survive.
      reset.call(cpu);
      void (async () => {
        await this.vm.stop();
        const files = await Ext4.open(disk);
        const written = await files.file("/boot/grub/grub.cfg");
        const config = parseConfig(written ? new TextDecoder().decode(written) : debianConfig(KERNEL, files.uuid, KERNEL_PARAMETERS));
        const grub = new Grub({ config, disk: files, write: (text) => this.show(encoder.encode(text)), size: () => this.size, wait: menu?.() ?? false });
        this.grub = grub;
        const { kernel, initrd, cmdline } = await grub.choose();
        const option = await rom();
        if (mine !== this.restarts) return;
        this.grub = null;
        cpu.bzimage = kernel.buffer as ArrayBuffer;
        cpu.initrd = initrd ? (initrd.buffer as ArrayBuffer) : null;
        cpu.cmdline = cmdline;
        cpu.option_roms = [option];
        this.setHardwareClock(this.now());
        reset.call(cpu);
        // A reset leaves what the old system had not read yet in the serial ports. The new agent would take half a
        // request for a whole one, and wait for the rest for ever.
        for (const port of ["uart0", "uart1", "uart2"] as const) cpu.devices[port].input.length = 0;
        this.halted = false;
        this.vm.run();
        await this.agent.run("true");
        if (mine === this.restarts) onUp?.();
      })().catch((error) => {
        if (mine === this.restarts) console.error("restart:", error);
      });
    };
  }

  /**
   * What Ctrl+Alt+Del does on a machine with a keyboard: the system stops everything in order and starts again. `hard`
   * cuts the power, and what had not reached the disk is lost. A system that does not answer gets that too.
   */
  async restart(hard = false): Promise<void> {
    const cut = () => this.vm.v86.cpu.reboot_internal();
    if (hard || this.away) return cut();
    await Promise.race([this.agent.run("systemctl reboot"), new Promise((_, no) => setTimeout(no, 4000))]).catch(cut);
  }

  /**
   * Move the machine's clock to `time`, and write the readings that would have been stored since the last one, so that
   * a machine restored from an hour ago has an hour of readings and no gap.
   */
  async setClock(time: number): Promise<void> {
    if (!this.station) {
      const asked = performance.now();
      await this.agent.run(`date -u -s "@${(time / 1000).toFixed(3)}" > /dev/null`);
      this.base = time;
      this.at = (asked + performance.now()) / 2;
      this.setHardwareClock(this.now());
      return;
    }
    const last = await this.agent.run(`f=$(ls /var/lib/station/readings/????-??-??.csv | tail -n 1); tail -n 1 "$f" | cut -c 1-20`);
    const written = Date.parse(last.text.trim());
    // What a collector that was not running has missed stays missing: only the time the machine was away is filled in.
    const from = this.now() - written > 5 * 60_000 ? Math.floor(this.now() / STEP_MS) * STEP_MS : written;
    const rows: string[] = [];
    if (Number.isFinite(written) && time > from) {
      for (const [day, lines] of linesByDay(from + STEP_MS, Math.floor(time / STEP_MS) * STEP_MS)) for (const line of lines) rows.push(`${day}|${line}`);
    }
    // At once, because the network's time server goes by this clock: a machine that keeps its time by that server asks it as
    // soon as its clock is changed, and would put it back.
    this.tick(time);
    const answer = await this.agent.run({
      script: `cd /var/lib/station/readings 2> /dev/null && awk -F'|' '{ f = $1 ".csv"; if (!(f in seen)) { seen[f] = 1; if ((getline line < f) <= 0) print "time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag" >> f; close(f) } print $2 >> f }'
date -u -s "@${(time / 1000).toFixed(3)}" > /dev/null
cd /var/lib/station/readings 2> /dev/null && for f in $(find . -name '????-??-??.csv' -newermt "@${Math.floor(from / 1000) || 0}"); do chown --reference=. "$f"; touch "$f"; done
date +%s.%3N`,
      input: rows.length ? `${rows.join("\n")}\n` : "",
    });
    // The machine's clock has gone on since it was set.
    this.tick(Number(answer.text) * 1000 || time);
    this.setHardwareClock(this.now());
  }

  // The sensor: "R" on a line of its own asks for a reading.

  private sensor(byte: number): void {
    if (byte !== 10) {
      this.request = (this.request + String.fromCharCode(byte)).slice(-16);
      return;
    }
    const asked = this.request.trim();
    this.request = "";
    if (asked !== "R" || !this.station) return;
    const t = Math.round(this.now() / STEP_MS) * STEP_MS;
    if (needsRetry(t) && this.unanswered !== t) {
      this.unanswered = t;
      return;
    }
    this.vm.serial_send_bytes(1, encoder.encode(`$WX,${numbers(weather(t))}\r\n`));
  }

  // Asking the machine things.

  run(script: string, options: { input?: Uint8Array | string; seconds?: number } = {}): Promise<AgentAnswer> {
    return this.agent.run({ script, ...options });
  }

  /** Tell the terminal its size, as a terminal emulator would. A serial line has no way to say it by itself. */
  async resize(cols: number, rows: number): Promise<void> {
    this.size = { cols, rows };
    if (this.grub) return this.grub.draw();
    await this.agent.run(`stty -F /dev/ttyS0 cols ${cols} rows ${rows}`);
  }
}

/**
 * v86's settings, the same for a first boot and for a restored state: a state only fits the machine it came from. The
 * network card keeps the address it was saved with, so that it is the same card after a restart.
 */
export const HARDWARE = {
  memory_size: 256 * 1024 * 1024,
  vga_memory_size: 2 * 1024 * 1024,
  uart1: true,
  uart2: true,
  uart3: true,
  net_device: { type: "virtio" as const },
  preserve_mac_from_state_image: true,
  disable_speaker: true,
  disable_keyboard: true,
  disable_mouse: true,
  autostart: true,
};

/** gull's kernel, and what it is told besides where its root is: the console, and what makes no sense in an emulator. */
const KERNEL = "6.1.0-59-686";
const KERNEL_PARAMETERS = "console=ttyS0 quiet spectre_v2=off pti=off mitigations=off init_on_free=on net.ifnames=0 random.trust_cpu=on";
export const KERNEL_COMMAND_LINE = `root=/dev/sda rw ${KERNEL_PARAMETERS}`;
