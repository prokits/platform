"use client";

import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { Block, Words } from "./scene";

type Year = "1994" | "today";

/** Slackware 1.1.2: what the floppies' lists say of each package, and nothing more is known of it. F-D16 */
const SLACKWARE = [
  { name: "xv300", said: "XV 3.00 GIF/TIFF/JPEG/PostScript Image Viewer." },
  { name: "libgr13", said: "Shared graphics libraries with GIF, TIFF, JPEG support. (these libraries are needed to run the XV image viewer)" },
  { name: "xf_lib", said: "Dynamic libraries, bitmaps and minimal fonts for XFree86 2.0." },
];
/** The libraries named in the program xv, and the package each comes in. The last two are in the base system. F-D16 */
const ASKS = [
  { file: "/lib/libgr.so.1", from: 1 },
  { file: "/lib/libX11.so.3", from: 2 },
  { file: "libm.so.4", from: null },
  { file: "libc.so.4", from: null },
];

/** Debian 13's records of the same three kinds of thing. F-D18 */
const DEBIAN = [
  { name: "jq", depends: "libc6 (>= 2.38), libjq1 (= 1.7.1-6+deb13u4)" },
  { name: "libjq1", depends: "libc6 (>= 2.38), libonig5 (>= 6.8.1)" },
  { name: "libonig5", depends: "libc6 (>= 2.4)" },
];
/** Installing jq in a clean Debian 13: `wanted` packages are on apt's list, `installed` ones are on the machine. F-D18 */
const STEPS: { reads: number | null; wanted: number[]; installed: number[]; said: string }[] = [
  { reads: 0, wanted: [0, 1], installed: [], said: "You want to install jq. apt reads its line Depends. It needs libc6, which is already on every system, and libjq1, which is missing. So apt writes libjq1 on its list." },
  { reads: 1, wanted: [0, 1, 2], installed: [], said: "Now apt reads the same line for libjq1. This package needs libonig5, which is missing too. So this one also goes on the list." },
  { reads: 2, wanted: [0, 1, 2], installed: [], said: "libonig5 only needs libc6, and this is already there. Now the list is complete, and apt downloads all three packages." },
  { reads: null, wanted: [0, 1], installed: [2], said: "libonig5 is installed first, because it does not need any of the other two." },
  { reads: null, wanted: [0], installed: [2, 1], said: "Then libjq1 is installed. Everything that it needs is there." },
  { reads: null, wanted: [], installed: [2, 1, 0], said: "jq is installed last. You can start it at once, and it works." },
];

const COLUMN = { from: 170, pitch: 154, w: 140, h: 84 };
const UP = 34;
const DOWN = 196;

/** One program with two libraries, installed from the floppies of 1994 and by apt. */
export function PackageScene() {
  const [year, setYear] = useState<Year>("1994");
  const [on, setOn] = useState<number[]>([0]);
  const [last, setLast] = useState(0);
  const [step, setStep] = useState(0);

  const old = year === "1994";
  const packages = old ? SLACKWARE : DEBIAN;
  const installed = old ? on : STEPS[step].installed;
  const asks = ASKS.map((ask) => ({ ...ask, found: ask.from === null || on.includes(ask.from) }));
  const missing = (i: number) => (old ? on.includes(0) && asks.some((ask) => ask.from === i && !ask.found) : STEPS[step].wanted.includes(i));
  const works = asks.every((ask) => ask.found);
  const toggle = (i: number) => {
    setOn(on.includes(i) ? on.filter((one) => one !== i) : [...on, i]);
    setLast(i);
  };

  return (
    <Stage
      title="Install a program with everything that it needs"
      aspect={640 / 344}
      aspectMobile={640 / 344}
      onReset={() => {
        setOn([0]);
        setLast(0);
        setStep(0);
      }}
      controlColumns={1}
      controls={
        <div className="flex flex-col gap-5">
          <Segmented
            className="self-start"
            aria-label="Which system"
            value={year}
            onChange={setYear}
            options={[
              { value: "1994", label: "Slackware, 1994" },
              { value: "today", label: "Debian 13" },
            ]}
          />
          {old ? (
            <>
              <div className="flex flex-col gap-2.5">
                <p className="text-sm font-semibold text-ink-2">Install these packages</p>
                <div className="flex flex-wrap gap-2.5">
                  {SLACKWARE.map(({ name }, i) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={on.includes(i)}
                      onClick={() => toggle(i)}
                      className={cn("inline-flex h-11 items-center gap-2 rounded-md border-2 px-3.5 font-mono text-sm font-semibold transition-colors duration-150", on.includes(i) ? "border-accent bg-accent-soft text-accent" : "border-line-strong hover:bg-sunken")}
                    >
                      <span className={cn("grid size-4.5 place-items-center rounded-xs border-2", on.includes(i) ? "border-accent bg-accent text-on-accent" : "border-line-strong")}>
                        {on.includes(i) && <Check className="size-3" strokeWidth={4} aria-hidden />}
                      </span>
                      {name}
                    </button>
                  ))}
                </div>
                <p className="min-h-22 font-mono text-[0.8125rem] leading-relaxed text-ink-2 sm:min-h-12">
                  <span className="font-semibold text-ink">{SLACKWARE[last].name}:</span> {SLACKWARE[last].said}
                </p>
              </div>
              <div>
                <p className="text-[0.9375rem] font-semibold" aria-live="polite">
                  {!on.includes(0) ? "xv is not installed." : works ? "xv works. All four files that it needs are there." : "xv does not start. It needs these four files, and at least one is missing:"}
                </p>
                <ul className="mt-2 grid gap-1.5 font-mono text-[0.8125rem] sm:grid-cols-2">
                  {asks.map(({ file, found }) => (
                    <li key={file} className={cn("flex items-center gap-2.5", on.includes(0) ? (found ? "text-ink-2" : "font-semibold text-orange") : "text-ink-3")}>
                      <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", found ? "bg-green-soft text-green" : "bg-orange-soft text-orange")}>
                        {found ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : <X className="size-3.5" strokeWidth={3} aria-hidden />}
                      </span>
                      {file}
                      <span className="sr-only">{found ? "found" : "missing"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <>
              <div className="min-h-52 sm:min-h-36">
                <div className="rounded-lg bg-sunken px-4 py-3 font-mono text-[0.8125rem] leading-relaxed">
                  {STEPS[step].reads !== null ? (
                    <>
                      <p>Package: {DEBIAN[STEPS[step].reads].name}</p>
                      <p>Depends: {DEBIAN[STEPS[step].reads].depends}</p>
                    </>
                  ) : (
                    <p>Setting up {DEBIAN[STEPS[step].installed.at(-1)!].name}:i386 ...</p>
                  )}
                </div>
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-2" aria-live="polite">
                  {STEPS[step].said}
                </p>
              </div>
              <div className="flex gap-3">
                <Button onClick={() => setStep(step - 1)} disabled={step === 0}>
                  <ArrowLeft className="size-4" strokeWidth={2.5} aria-hidden />
                  Back
                </Button>
                <Button variant="primary" onClick={() => setStep(step + 1)} disabled={step === STEPS.length - 1}>
                  Next
                  <ArrowRight className="size-4" strokeWidth={2.5} aria-hidden />
                </Button>
              </div>
            </>
          )}
        </div>
      }
      caption={old ? "The descriptions of the packages are from the disks of Slackware 1.1.2. The names of the four files are stored inside the program xv." : "This is what happens on a Debian 13 on which none of the three packages is installed. The order is the real one."}
    >
      <svg
        viewBox="0 0 640 344"
        className="block size-full"
        role="img"
        aria-label={`On the machine: the base system${installed.map((i) => `, ${packages[i].name}`).join("")}. Not on the machine: ${packages.filter((_, i) => !installed.includes(i)).map((one) => one.name).join(", ") || "nothing"}.`}
      >
        <Words lines={old ? ["The", "floppies"] : ["Debian’s", "archive"]} x={86} y={66} size={21} fill="var(--ink-2)" />
        <Block x={COLUMN.from - 18} y={UP + COLUMN.h + 4} w={474} h={14} r={7} depth={6} face="var(--mat)" edge="var(--mat-edge)" />
        <Block x={16} y={DOWN + COLUMN.h + 6} w={608} h={42} r={14} face="var(--wall)" edge="var(--wall-edge)" />
        <Words lines={["Your machine"]} x={320} y={DOWN + COLUMN.h + 28} size={20} fill="var(--mat)" />
        <Block x={28} y={DOWN} w={124} h={COLUMN.h} r={10} depth={5} shadow={false} face="var(--raised)" edge="var(--line-strong)" />
        <Words lines={["base", "system"]} x={90} y={DOWN + 31} size={20} fill="var(--ink-2)" />

        {packages.map(({ name }, i) => {
          const x = COLUMN.from + i * COLUMN.pitch;
          const here = installed.includes(i);
          const needed = !here && missing(i);
          const reading = !old && STEPS[step].reads === i;
          return (
            <g key={i}>
              <Slot x={x} y={here ? UP : DOWN} waits={!needed ? undefined : !old && i === 0 ? "asked for" : "needed"} />
              <g className="transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `translateY(${here ? DOWN : UP}px)` }}>
                <Block x={x} y={0} w={COLUMN.w} h={COLUMN.h} r={10} depth={5} shadow={false} face={reading ? "var(--accent)" : "var(--crate)"} edge={reading ? "var(--accent-edge)" : "var(--crate-edge)"} />
                <rect x={x + COLUMN.w / 2 - 12} y={0} width={24} height={26} fill={reading ? "var(--accent-edge)" : "var(--crate-tape)"} />
                <Words lines={[name]} x={x + COLUMN.w / 2} y={52} size={23} fill={reading ? "var(--on-accent)" : "var(--panel)"} mono />
              </g>
            </g>
          );
        })}
      </svg>
    </Stage>
  );
}

/** Where a package is not: orange when something on the machine is waiting for it. */
function Slot({ x, y, waits }: { x: number; y: number; waits?: string }) {
  return (
    <g>
      <rect x={x + 3} y={y + 3} width={COLUMN.w - 6} height={COLUMN.h - 6} rx={10} fill="none" stroke={waits ? "var(--orange)" : "var(--line-strong)"} strokeWidth={waits ? 4 : 3} strokeDasharray="7 8" strokeLinecap="round" />
      {waits && <Words lines={[waits]} x={x + COLUMN.w / 2} y={y + COLUMN.h / 2} size={20} fill="var(--orange)" />}
    </g>
  );
}
