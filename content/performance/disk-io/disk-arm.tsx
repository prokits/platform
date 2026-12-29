"use client";

import { useState } from "react";
import { Gate } from "@/components/linux/room/shared";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { reads, took, type Pattern } from "./arm";

const patterns = [
  { value: "row", label: "One after another" },
  { value: "random", label: "At random places" },
];
const parts = [
  { key: "arm", name: "Move the arm", colour: "bg-accent" },
  { key: "turn", name: "Wait for the platter", colour: "bg-orange" },
  { key: "read", name: "Read the block", colour: "bg-green" },
] as const;
const LONGEST = 20;
const HEAD = 45; // Where the head is, in degrees.
const radius = (track: number) => 88 - 56 * track;
const at = (r: number, degrees: number) => [110 + r * Math.cos((degrees * Math.PI) / 180), 110 + r * Math.sin((degrees * Math.PI) / 180)].map((n) => Math.round(n * 100) / 100);

/** Eight reads from a hard disk, with the time for the arm, for the platter and for reading. */
export function DiskArm() {
  const [pattern, setPattern] = useState<Pattern>("row");
  const [done, setDone] = useState(0);
  const [seen, setSeen] = useState<Pattern[]>([]);
  const all = reads(pattern);
  const now = all[done - 1];
  const total = all.slice(0, done).reduce((sum, read) => sum + took(read), 0);
  const [x, y] = at(radius(now?.track ?? 0.5), HEAD);

  function go(to: number) {
    setDone(to);
    if (to === all.length && !seen.includes(pattern)) setSeen([...seen, pattern]);
  }

  return (
    <figure className="not-prose min-w-0 text-sm text-ink" data-enter-passthrough>
      <Gate done={seen.length === 2} hint="Read all eight blocks in both ways." />
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="p-4">
          <p className="mb-1.5 font-bold">Where are the eight blocks?</p>
          <Segmented aria-label="Where are the eight blocks?" value={pattern} onChange={(value) => { setPattern(value as Pattern); setDone(0); }} options={patterns} className="flex w-full [&_button]:h-9 [&_button]:flex-1 [&_button]:px-1" />
        </div>
        <div className="grid items-center gap-4 border-y-2 border-line bg-stage p-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
          <svg viewBox="0 0 220 220" className="mx-auto w-full max-w-52" role="img" aria-label="A hard disk with a round platter and an arm that reads from it">
            <circle cx="110" cy="110" r="98" className="fill-surface stroke-line-strong" strokeWidth="2" />
            {[0, 0.25, 0.5, 0.75, 1].map((track) => <circle key={track} cx="110" cy="110" r={radius(track)} fill="none" className="stroke-line" strokeWidth="1.5" />)}
            <g className="transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `rotate(${now ? HEAD - now.angle : 0}deg)`, transformOrigin: "110px 110px" }}>
              {all.map((block, i) => {
                const [cx, cy] = at(radius(block.track), block.angle);
                return <circle key={i} cx={cx} cy={cy} r="7" className={i < done ? "fill-green" : "fill-ink-3"} />;
              })}
            </g>
            <circle cx="110" cy="110" r="13" className="fill-line-strong" />
            <g className="transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translate(${x}px, ${y}px)` }}>
              <line x1="0" y1="0" x2="110" y2="110" className="stroke-ink-2" strokeWidth="8" strokeLinecap="round" />
              <circle r="10" fill="none" className="stroke-accent" strokeWidth="4" />
            </g>
          </svg>
          <ol className="grid gap-1.5" aria-label="Time for each read">
            {all.map((read, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="tabular w-4 text-ink-3">{i + 1}</span>
                <span className="flex h-3.5 min-w-0 flex-1 overflow-hidden rounded-xs bg-sunken" aria-hidden>
                  {i < done && parts.map(({ key, colour }) => <span key={key} className={cn("h-full", colour, key === "read" && "min-w-0.5")} style={{ width: `${(100 * read[key]) / LONGEST}%` }} />)}
                </span>
                <span className="tabular w-16 text-right">{i < done ? `${took(read) < 1 ? took(read).toFixed(2) : took(read).toFixed(1)} ms` : ""}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="grid gap-3 p-4">
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
            {parts.map(({ key, name, colour }) => <li key={key} className="flex items-center gap-2"><span className={cn("size-3 rounded-xs", colour)} aria-hidden />{name}</li>)}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" disabled={done === all.length} onClick={() => go(done + 1)}>Read the next block</Button>
            <Button size="sm" disabled={done === all.length} onClick={() => go(all.length)}>Read all eight</Button>
          </div>
          <p role="status" className="min-h-[2lh] text-[0.9375rem]">
            {done === 0 ? "The disk has not read anything yet." : <>{done} {done === 1 ? "read" : "reads"} took <strong>{total.toFixed(1)} ms</strong>.{done === all.length && (pattern === "row" ? " The arm moved only once." : " For nearly all of this time, the disk did not read anything. It only moved.")}</>}
          </p>
        </div>
      </div>
    </figure>
  );
}
