/**
 * The boot menu. gull has no boot loader, because the page puts the kernel into its memory. In the lessons about booting
 * the page stands in for one: it shows GRUB's menu in the terminal, takes GRUB's keys, reads the kernel and the initramfs
 * from gull's own disk, and hands the kernel the line that the learner left in the `linux` command.
 */
import type { Ext4 } from "./ext4";

export type Choice = { kernel: Uint8Array; initrd: Uint8Array | null; cmdline: string };
type Entry = { title: string; body?: string[]; entries?: Entry[] };
export type Config = { entries: Entry[]; timeout: number; default: number };

const MARKED = "\x1b[7m";
const PLAIN = "\x1b[0m";
const CLEAR = "\x1b[2J\x1b[H";
const TITLE = "GNU GRUB  version 2.12";
const KEYS = /\x1b\[[0-9;]*[A-Za-z~]|\x1bO[A-Z]|[\s\S]/g;

const unquoted = (text: string) => text.trim().replace(/^(['"])(.*)\1$/, "$2");

/**
 * The entries of a grub.cfg as grub-mkconfig writes it. Its other commands are shown, and not carried out. gull is a PC with
 * a BIOS, so what is there for EFI only is left out, as GRUB would.
 */
export function parseConfig(text: string): Config {
  const config: Config = { entries: [], timeout: 5, default: 0 };
  const open: Entry[] = [];
  /** How many `if` are open since one that asks for EFI. */
  let efi = 0;
  for (const line of text.split("\n")) {
    const top = open.at(-1);
    if (efi || (!top && /^if \[ "\$grub_platform" = "efi" \]/.test(line))) {
      if (/^\s*if\s/.test(line)) efi++;
      else if (/^\s*fi\s*$/.test(line)) efi--;
      continue;
    }
    const block = /^\s*(menuentry|submenu)\s+(?:'([^']*)'|"([^"]*)"|(\S+)).*\{\s*$/.exec(line);
    if (block) {
      const entry: Entry = { title: block[2] ?? block[3] ?? block[4], ...(block[1] === "submenu" ? { entries: [] } : { body: [] }) };
      (top?.entries ?? config.entries).push(entry);
      open.push(entry);
    } else if (top && /^\s*\}\s*$/.test(line)) open.pop();
    else if (top?.body) top.body.push(line.trimStart());
    else if (!top) {
      const set = /^\s*set (timeout|default)=["']?(\d+)["']?\s*$/.exec(line);
      if (set) config[set[1] as "timeout" | "default"] = Number(set[2]);
    }
  }
  return config;
}

/**
 * What Debian's grub.cfg would say on gull. The disk is named by the identifier of its filesystem, there as here. Linux
 * asks its disks side by side, and once in fifty starts of gull the second one answers first and is /dev/sda.
 */
export function debianConfig(version: string, uuid: string, line: string): string {
  const entry = (title: string, more = "") => `menuentry '${title}' {
	load_video
	insmod gzio
	insmod ext2
	set root='hd0'
	echo	'Loading Linux ${version} ...'
	linux	/boot/vmlinuz-${version} root=UUID=${uuid} ro ${more}${line}
	echo	'Loading initial ramdisk ...'
	initrd	/boot/initrd.img-${version}
}
`;
  return `set default="0"
set timeout=5
${entry("Debian GNU/Linux")}submenu 'Advanced options for Debian GNU/Linux' {
${entry(`Debian GNU/Linux, with Linux ${version}`)}${entry(`Debian GNU/Linux, with Linux ${version} (recovery mode)`, "single ")}}
`;
}

/** Words to lines of at most `width`. */
function wrap(text: string, width: number): string[] {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    if (lines[last] && lines[last].length + 1 + word.length > width) lines.push(word);
    else lines[last] += lines[last] ? ` ${word}` : word;
  }
  return lines;
}

export class Grub {
  private readonly config: Config;
  private readonly disk: Ext4;
  private readonly write: (text: string) => void;
  private readonly size: () => { cols: number; rows: number };
  private readonly wait: boolean;

  /** The menus that were opened, the innermost last, and the line marked in each. */
  private menus: { entries: Entry[]; at: number }[];
  private editing: { lines: string[]; row: number; col: number; top: number } | null = null;
  /** Something is being loaded, or an error waits for a key. */
  private busy = false;
  private anyKey: (() => void) | null = null;
  private left: number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private done: (choice: Choice) => void = () => {};

  /** Without `wait` the first entry is started at once, and the menu only comes up after an error. */
  constructor(options: { config: Config; disk: Ext4; write: (text: string) => void; size: () => { cols: number; rows: number }; wait: boolean }) {
    this.config = options.config;
    this.disk = options.disk;
    this.write = options.write;
    this.size = options.size;
    this.wait = options.wait;
    this.menus = [{ entries: this.config.entries, at: Math.min(this.config.default, this.config.entries.length - 1) }];
    this.left = this.config.timeout;
  }

  /** Show the menu until something has been chosen and loaded. */
  choose(): Promise<Choice> {
    return new Promise((done) => {
      this.done = done;
      const start = () => void this.boot(this.chosen.body ?? this.chosen.entries![0].body!);
      if (!this.wait) return start();
      this.timer = setInterval(() => {
        this.left--;
        if (this.left > 0) return this.draw();
        this.quiet();
        start();
      }, 1000);
      this.draw();
    });
  }

  close(): void {
    this.quiet();
  }

  /** Any key stops the clock. */
  private quiet(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private get menu() {
    return this.menus.at(-1)!;
  }

  private get chosen(): Entry {
    return this.menu.entries[this.menu.at];
  }

  key(text: string): void {
    for (const key of text.match(KEYS) ?? []) {
      if (this.anyKey) {
        this.anyKey();
        return;
      }
      if (this.busy) return;
      this.quiet();
      if (this.editing) this.edit(key);
      else this.pick(key);
    }
  }

  private pick(key: string): void {
    const { menu, chosen } = this;
    if (key === "\x1b[A" || key === "\x1bOA" || key === "\x10") menu.at = Math.max(0, menu.at - 1);
    else if (key === "\x1b[B" || key === "\x1bOB" || key === "\x0e") menu.at = Math.min(menu.entries.length - 1, menu.at + 1);
    else if (key === "\r" || key === "\x1b[C" || key === "\x1bOC") {
      if (chosen.entries) this.menus.push({ entries: chosen.entries, at: 0 });
      else return void this.boot(chosen.body!);
    } else if (key === "\x1b") {
      if (this.menus.length > 1) this.menus.pop();
    } else if (key === "e" && chosen.body) this.editing = { lines: [`setparams '${chosen.title}'`, "", ...chosen.body], row: 0, col: 0, top: 0 };
    this.draw();
  }

  private edit(key: string): void {
    const e = this.editing!;
    const line = e.lines[e.row];
    const put = (row: number, col: number) => {
      e.row = Math.max(0, Math.min(e.lines.length - 1, row));
      e.col = Math.max(0, Math.min(e.lines[e.row].length, col));
    };
    if (key === "\x1b") this.editing = null;
    else if (key === "\x18" || key === "\x1b[21~") {
      const body = e.lines;
      this.editing = null;
      return void this.boot(body);
    } else if (key === "\x1b[A" || key === "\x1bOA" || key === "\x10") put(e.row - 1, e.col);
    else if (key === "\x1b[B" || key === "\x1bOB" || key === "\x0e") put(e.row + 1, e.col);
    else if (key === "\x1b[D" || key === "\x1bOD" || key === "\x02") {
      if (e.col > 0) put(e.row, e.col - 1);
      else if (e.row > 0) put(e.row - 1, Infinity);
    } else if (key === "\x1b[C" || key === "\x1bOC" || key === "\x06") {
      if (e.col < line.length) put(e.row, e.col + 1);
      else if (e.row < e.lines.length - 1) put(e.row + 1, 0);
    } else if (key === "\x01" || key === "\x1b[H" || key === "\x1bOH") put(e.row, 0);
    else if (key === "\x05" || key === "\x1b[F" || key === "\x1bOF") put(e.row, line.length);
    else if (key === "\x0b") {
      if (e.col < line.length) e.lines[e.row] = line.slice(0, e.col);
      else if (e.row < e.lines.length - 1) e.lines[e.row] += e.lines.splice(e.row + 1, 1)[0];
    } else if (key === "\x7f" || key === "\b") {
      if (e.col > 0) {
        e.lines[e.row] = line.slice(0, e.col - 1) + line.slice(e.col);
        e.col--;
      } else if (e.row > 0) {
        const before = e.lines[e.row - 1].length;
        e.lines[e.row - 1] += e.lines.splice(e.row, 1)[0];
        put(e.row - 1, before);
      }
    } else if (key === "\x04" || key === "\x1b[3~") {
      if (e.col < line.length) e.lines[e.row] = line.slice(0, e.col) + line.slice(e.col + 1);
      else if (e.row < e.lines.length - 1) e.lines[e.row] += e.lines.splice(e.row + 1, 1)[0];
    } else if (key === "\r") {
      e.lines.splice(e.row, 1, line.slice(0, e.col), line.slice(e.col));
      put(e.row + 1, 0);
    } else if (key >= " " && key.length === 1) {
      e.lines[e.row] = line.slice(0, e.col) + key + line.slice(e.col);
      e.col++;
    } else return;
    this.draw();
  }

  /** Do what the entry says: load the kernel, load the initramfs, start. An error waits for a key and goes back to the menu. */
  private async boot(body: string[]): Promise<void> {
    this.busy = true;
    this.write(`${CLEAR}\x1b[?25h`);
    let kernel: Uint8Array | null = null;
    let initrd: Uint8Array | null = null;
    let cmdline = "";
    const load = async (path: string) => {
      const name = path.replace(/^\([^)]*\)/, "");
      const data = await this.disk.file(name).catch(() => null);
      if (!data) throw new Error(`file \`${name}' not found.`);
      return data;
    };
    try {
      for (const line of body) {
        const [word, ...rest] = line.trim().split(/\s+/);
        if (word === "echo") this.write(`${unquoted(line.trim().slice(4))}\r\n`);
        if (/^linux(16|efi)?$/.test(word)) {
          if (!rest[0]) throw new Error("filename expected.");
          kernel = await load(rest[0]);
          if (new TextDecoder().decode(kernel.subarray(0x202, 0x206)) !== "HdrS") throw new Error("invalid magic number.");
          cmdline = [`BOOT_IMAGE=${rest[0]}`, ...rest.slice(1)].join(" ");
        } else if (/^initrd(16|efi)?$/.test(word)) {
          if (!kernel) throw new Error("you need to load the kernel first.");
          initrd = await load(rest[0] ?? "");
        }
      }
      if (!kernel) throw new Error("you need to load the kernel first.");
      this.done({ kernel, initrd, cmdline });
    } catch (error) {
      this.write(`error: ${(error as Error).message}\r\n\r\nPress any key to continue...`);
      await new Promise<void>((go) => (this.anyKey = go));
      this.anyKey = null;
      this.busy = false;
      this.menus.length = 1;
      this.draw();
    }
  }

  draw(): void {
    if (this.busy) return;
    const { cols, rows } = this.size();
    const width = Math.max(20, cols - 4);
    const inside = width - 2;
    const margin = " ".repeat(Math.max(0, Math.floor((cols - width) / 2)));
    const notes = this.editing
      ? wrap("Minimum Emacs-like screen editing is supported. Press Ctrl-x or F10 to boot, or ESC to discard edits and return to the GRUB menu.", width - 4)
      : [
          ...wrap("Use the \u2191 and \u2193 keys to select which entry is highlighted. Press enter to boot the selected OS, `e' to edit the commands before booting." + (this.menus.length > 1 ? " ESC to return previous menu." : ""), width - 4),
          ...(this.timer ? wrap(`The highlighted entry will be executed automatically in ${this.left}s.`, width - 4) : []),
        ];
    const height = Math.max(4, Math.min(12, rows - notes.length - 6));
    const lines: string[] = [];
    let cursor: { row: number; col: number } | null = null;

    if (this.editing) {
      // A long line goes on in the next row, and a backslash says so.
      const e = this.editing;
      const text = inside - 2;
      const shown: { text: string; row: number; from: number; more: boolean }[] = [];
      e.lines.forEach((line, row) => {
        const flat = line.replaceAll("\t", " ");
        for (let from = 0; from === 0 || from < flat.length; from += text) shown.push({ text: flat.slice(from, from + text), row, from, more: from + text < flat.length });
      });
      const at = shown.findLastIndex(({ row, from }) => row === e.row && from <= e.col);
      if (at < e.top) e.top = at;
      if (at >= e.top + height) e.top = at - height + 1;
      for (const { text: part, more } of shown.slice(e.top, e.top + height)) lines.push(` ${part.padEnd(text)}${more ? "\\" : " "}`);
      // Below the title, an empty line and the frame.
      cursor = { row: 3 + at - e.top, col: margin.length + 2 + e.col - shown[at].from };
    } else {
      const { entries, at } = this.menu;
      entries.forEach(({ title }, i) => {
        const line = `${i === at ? "*" : " "}${title}`.slice(0, inside).padEnd(inside);
        lines.push(i === at ? `${MARKED}${line}${PLAIN}` : line);
      });
    }
    while (lines.length < height) lines.push(" ".repeat(inside));

    const out = [
      `${" ".repeat(Math.max(0, Math.floor((cols - TITLE.length) / 2)))}${TITLE}`,
      "",
      `${margin}\u250c${"\u2500".repeat(inside)}\u2510`,
      ...lines.map((line) => `${margin}\u2502${line}\u2502`),
      `${margin}\u2514${"\u2500".repeat(inside)}\u2518`,
      "",
      ...notes.map((note) => `${margin}   ${note}`),
    ];
    // The cursor is only of use in the editor.
    this.write(`${CLEAR}\x1b[?25l${out.join("\r\n")}${cursor ? `\x1b[${cursor.row + 1};${cursor.col + 1}H\x1b[?25h` : ""}`);
  }
}
