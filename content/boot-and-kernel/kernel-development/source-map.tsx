"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/* Lines in the source of Linux 7.4, counted from the archive on kernel.org. F-L79. */
type Part = { path: string; lines: number; tone: "drivers" | "arch" | "core" | "rest"; note: string };
const PARTS: Part[] = [
  { path: "drivers/gpu", lines: 8796537, tone: "drivers", note: "Graphics cards. A large part of this code was created automatically. It consists of long lists that describe the chips of AMD." },
  { path: "other drivers", lines: 7668605, tone: "drivers", note: "More than a hundred other directories, for example for disks, sensors, batteries and keyboards." },
  { path: "drivers/net", lines: 5390977, tone: "drivers", note: "Network cards and WiFi adapters. gull uses one of these drivers, which is called virtio_net." },
  { path: "drivers/media", lines: 1594919, tone: "drivers", note: "Cameras, TV receivers and other devices for video." },
  { path: "drivers/scsi", lines: 1076568, tone: "drivers", note: "Controllers for disks. The kernel uses this code for the disks of gull." },
  { path: "drivers/clk", lines: 884364, tone: "drivers", note: "The clocks inside the chips of phones and small computers. They give the parts of a chip their speed." },
  { path: "drivers/pinctrl", lines: 615799, tone: "drivers", note: "Many pins of a chip can be used for different things. This code sets what each pin does." },
  { path: "drivers/usb", lines: 587498, tone: "drivers", note: "USB controllers, and some of the devices that you can connect to them." },
  { path: "drivers/infiniband", lines: 445409, tone: "drivers", note: "Very fast networks that connect the computers inside a data centre." },
  { path: "arch/arm64", lines: 1522124, tone: "arch", note: "Everything that is special about 64-bit ARM processors. They are in phones, in the Raspberry Pi and in some servers." },
  { path: "arch/arm", lines: 1123387, tone: "arch", note: "Older ARM processors with 32 bits, and descriptions of many hundred small computers." },
  { path: "arch/powerpc", lines: 526455, tone: "arch", note: "Processors of IBM, which are also in old Macs." },
  { path: "arch/x86", lines: 483430, tone: "arch", note: "Processors of normal PCs, with 32 and 64 bits. The code that receives a system call is also here." },
  { path: "other arch", lines: 1299138, tone: "arch", note: "All other kinds of processor, for example RISC-V and the mainframes of IBM." },
  { path: "fs", lines: 1730540, tone: "core", note: "All filesystems. The code of ext4, from our story, is a small part of it." },
  { path: "net", lines: 1320766, tone: "core", note: "TCP, IP and other network protocols, and the firewall nftables." },
  { path: "kernel", lines: 598708, tone: "core", note: "Processes, signals, the scheduler and cgroups. You learned about them in chapters 6 and 17." },
  { path: "mm", lines: 236604, tone: "core", note: "The memory: page faults, the page cache and the OOM killer. Chapter 18 was about this part." },
  { path: "tools", lines: 2619613, tone: "rest", note: "Tests, and programs such as perf. They come with the kernel, but they do not run inside it." },
  { path: "Documentation", lines: 1737568, tone: "rest", note: "The documentation of the kernel." },
  { path: "sound", lines: 1729434, tone: "rest", note: "Drivers for sound cards." },
  { path: "include", lines: 1493230, tone: "rest", note: "Header files. They describe the functions and data that the other parts of the kernel share." },
  { path: "everything else", lines: 1119045, tone: "rest", note: "The smaller directories, for example lib, scripts, rust, security, crypto and block." },
];
const TOTAL = PARTS.reduce((sum, { lines }) => sum + lines, 0);
const tones = {
  drivers: { box: "bg-accent text-on-accent", dot: "bg-accent", name: "Drivers", share: 0 },
  arch: { box: "bg-violet text-bg", dot: "bg-violet", name: "Processors", share: 0 },
  core: { box: "bg-green text-bg", dot: "bg-green", name: "Core", share: 0 },
  rest: { box: "bg-orange text-bg", dot: "bg-orange", name: "Other", share: 0 },
};
for (const { tone, lines } of PARTS) tones[tone].share += lines / TOTAL;

type Box = { part: Part; x: number; y: number; w: number; h: number };
const sum = (parts: Part[]) => parts.reduce((all, { lines }) => all + lines, 0);

/** Cut the longer side in two so that both halves weigh about the same, until one part is left. */
function divide(parts: Part[], x: number, y: number, w: number, h: number): Box[] {
  if (parts.length === 1) return [{ part: parts[0], x, y, w, h }];
  const all = sum(parts);
  let at = 1;
  while (at < parts.length - 1 && Math.abs(sum(parts.slice(0, at + 1)) - all / 2) < Math.abs(sum(parts.slice(0, at)) - all / 2)) at++;
  const share = sum(parts.slice(0, at)) / all;
  return w * 1.25 > h
    ? [...divide(parts.slice(0, at), x, y, w * share, h), ...divide(parts.slice(at), x + w * share, y, w * (1 - share), h)]
    : [...divide(parts.slice(0, at), x, y, w, h * share), ...divide(parts.slice(at), x, y + h * share, w, h * (1 - share))];
}
const order = (tone: Part["tone"][]) => PARTS.filter((p) => tone.includes(p.tone)).sort((a, b) => tone.indexOf(a.tone) - tone.indexOf(b.tone) || b.lines - a.lines);
const left = tones.drivers.share * 100;
const middle = ((tones.arch.share + tones.core.share) / (1 - tones.drivers.share)) * 100;
const BOXES = [
  ...divide(order(["drivers"]), 0, 0, left, 100),
  ...divide(order(["arch"]), left, 0, 100 - left, (tones.arch.share / (1 - tones.drivers.share)) * 100),
  ...divide(order(["core"]), left, (tones.arch.share / (1 - tones.drivers.share)) * 100, 100 - left, (tones.core.share / (1 - tones.drivers.share)) * 100),
  ...divide(order(["rest"]), left, middle, 100 - left, 100 - middle),
];

const label = ({ path }: Part) => path.replace(/^(drivers|arch)\//, "");
/** Whether the longest word of the label has room. `letter` is the width of one letter in percent of the map's. */
const fits = (part: Part, w: number, h: number, letter: number) =>
  h > 6 && Math.max(...label(part).split(" ").map((word) => word.length)) * letter + 1.5 <= w;

/** The source of Linux as a map: a part's area is its number of lines. */
export function SourceMap() {
  const [chosen, setChosen] = useState("drivers/gpu");
  const part = PARTS.find(({ path }) => path === chosen) ?? PARTS[0];
  return (
    <figure className="not-prose mx-auto max-w-[620px] text-sm text-ink">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="relative aspect-[4/5] bg-surface sm:aspect-[8/5]">
          {BOXES.map(({ part: p, x, y, w, h }) => (
            <button
              key={p.path}
              type="button"
              aria-pressed={p.path === chosen}
              onClick={() => setChosen(p.path)}
              className="absolute p-px"
              style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
            >
              <span className={cn("block size-full overflow-hidden rounded-sm p-1 text-left text-[0.6875rem] leading-tight font-bold sm:text-xs", tones[p.tone].box, p.path === chosen && "outline-3 -outline-offset-3 outline-ink")}>
                <span className={cn(!fits(p, w, h, 1.9) && "max-sm:sr-only", !fits(p, w, h, 1.12) && "sm:sr-only")}>{label(p)}</span>
              </span>
            </button>
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t-2 border-line px-3 py-2.5 text-[0.8125rem] font-semibold sm:px-4">
          {Object.values(tones).map(({ name, dot, share }) => (
            <li key={name} className="flex items-center gap-1.5"><span className={cn("size-3 rounded-xs", dot)} aria-hidden />{name}<span className="tabular text-ink-2">{Math.round(share * 100)}%</span></li>
          ))}
        </ul>
        <div role="status" className="min-h-[6.5rem] border-t-2 border-line px-3 py-3 leading-snug sm:min-h-[5.25rem] sm:px-4">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-base font-bold">
            <span className="font-mono">{part.path}</span>
            <span className="tabular">{(part.lines / 1e6).toFixed(1)} million lines, {((part.lines / TOTAL) * 100).toFixed(1)}%</span>
          </p>
          <p className="mt-1">{part.note}</p>
        </div>
      </div>
      <figcaption className="mt-2.5 px-1 leading-snug text-ink-3">The {(TOTAL / 1e6).toFixed(1)} million lines of Linux 7.4. The larger the area of a part, the more lines it has.</figcaption>
    </figure>
  );
}
