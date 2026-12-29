"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";

/** Where the backups stand on the time axis, in per cent of its width. The axis is not to scale: the last hours need room. */
const NIGHTS = [
  { day: "3 January", at: 5 },
  { day: "4 January", at: 34 },
  { day: "5 January", at: 63 },
];

type State = "right" | "wrong" | "missing" | "older" | "growing";
type Lane = { name: string; note: string; parts: { from: number; to: number; state: State }[]; good: boolean[] };

const LANES: Lane[] = [
  { name: "station.conf", note: "deleted today", parts: [{ from: 0, to: 88, state: "right" }, { from: 88, to: 100, state: "missing" }], good: [true, true, true] },
  { name: "/srv/team", note: "deleted today", parts: [{ from: 0, to: 88, state: "right" }, { from: 88, to: 100, state: "missing" }], good: [true, true, true] },
  { name: "2026-12-08.csv", note: "overwritten with zeros today", parts: [{ from: 0, to: 88, state: "right" }, { from: 88, to: 100, state: "wrong" }], good: [true, true, true] },
  { name: "sites-available/station", note: "wrong directory since 4 January, 16:20", parts: [{ from: 0, to: 50, state: "right" }, { from: 50, to: 100, state: "wrong" }], good: [true, true, false] },
  { name: "/etc/hosts", note: "new line for the webcam today", parts: [{ from: 0, to: 79, state: "older" }, { from: 79, to: 100, state: "right" }], good: [false, false, false] },
  { name: "2027-01-05.csv", note: "grows all day", parts: [{ from: 59, to: 100, state: "growing" }], good: [false, false, false] },
];

const colours: Record<State, string> = {
  right: "bg-green",
  wrong: "bg-orange",
  missing: "border-2 border-dashed border-line-strong",
  older: "bg-line-strong",
  growing: "bg-green",
};
const LEGEND: { state: State; text: string }[] = [
  { state: "right", text: "as it should be" },
  { state: "wrong", text: "wrong contents" },
  { state: "missing", text: "missing" },
  { state: "older", text: "without the new line" },
];

const TOLD = [
  "On 3 January, the first four files were still right. But this backup does not contain the line for the webcam or the readings of today, because both are newer.",
  "On 4 January, the first four files were right too. This is the newest backup with the right settings for the website. The line for the webcam and the readings of today are missing here as well.",
  "The backup of 5 January contains the right version of the first three files. But the settings of the website were already wrong. The line for the webcam is missing, and the readings of today end at 3:00.",
];

/** Six files over three days, and the three backups as lines across them. Which backup has the right version of which file? */
export function SnapshotLanes() {
  const [night, setNight] = useState<number>();
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={seen.size === NIGHTS.length} hint="Look at each of the three backups." />
      <Stage
        title="Six files"
        aspect="auto"
        backdrop="plain"
        controlColumns={1}
        status={night === undefined ? null : { tone: "ink", text: `${LANES.filter((lane) => lane.good[night]).length} of ${LANES.length} are right in it` }}
        caption="Time goes from left to right. The picture is not to scale, because most of it happened in the last hours."
        readouts={
          <p role="status" className="min-h-[9.5rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[5.75rem] sm:px-5">
            <CodeText text={night === undefined ? "The three vertical lines are the backups. Choose one of them to see which files it contains in the right version." : TOLD[night]} />
          </p>
        }
        controls={
          <div role="group" aria-label="Backup" className="flex flex-wrap items-center gap-2">
            <span aria-hidden className="mr-1 text-sm font-bold">Backup of</span>
            {NIGHTS.map(({ day }, i) => (
              <button
                key={day}
                type="button"
                aria-pressed={night === i}
                aria-label={day}
                onClick={() => {
                  setNight(i);
                  setSeen((old) => new Set(old).add(i));
                }}
                className={cn("h-10 rounded-md border-2 px-3 text-sm font-bold", night === i ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-2 hover:text-ink")}
              >
                {day.replace("uary", "")}
              </button>
            ))}
          </div>
        }
      >
        <div className="px-4 pt-3 pb-4 sm:px-5">
          <div aria-hidden className="relative h-9 text-xs leading-tight font-semibold text-ink-2">
            {NIGHTS.map(({ day, at }, i) => (
              <span key={day} className={cn("absolute bottom-1 -translate-x-1/2 text-center whitespace-nowrap first:translate-x-[-1rem]", night === i && "font-bold text-accent")} style={{ left: `${at}%` }}>
                {day.replace("uary", "")}<span className="block">03:00</span>
              </span>
            ))}
            <span className="absolute right-0 bottom-1">now</span>
          </div>
          <div className="relative">
            {NIGHTS.map(({ day, at }, i) => (
              <span key={day} aria-hidden className={cn("absolute inset-y-0 w-0.5 -translate-x-1/2", night === i ? "bg-accent" : "bg-line-strong")} style={{ left: `${at}%` }} />
            ))}
            <ul className="relative grid gap-3 py-2.5">
              {LANES.map(({ name, note, parts, good }) => (
                <li key={name}>
                  <p className="mb-1 text-[13px] leading-snug">
                    <span className="bg-surface py-px pr-1.5">
                      <code className="font-mono font-bold">{name}</code>
                      <span className="text-ink-2">, {note}</span>
                    </span>
                    {night !== undefined && <span className="sr-only">. In this backup: {good[night] ? "right" : "not right"}</span>}
                  </p>
                  <div aria-hidden className="relative h-5">
                    {parts.map(({ from, to, state }) => (
                      <span key={from} className={cn("absolute inset-y-0 rounded-xs", colours[state])}
                        style={{ left: `${from}%`, width: `calc(${to - from}% - ${to < 100 ? 2 : 0}px)`, clipPath: state === "growing" ? "polygon(0 88%, 100% 0, 100% 100%, 0 100%)" : undefined }} />
                    ))}
                    {night !== undefined && (
                      <span className={cn("absolute top-1/2 grid size-6 -translate-1/2 place-items-center rounded-full border-2 bg-surface", good[night] ? "border-green text-green" : "border-red text-red")} style={{ left: `${NIGHTS[night].at}%` }}>
                        {good[night] ? <Check className="size-3.5" strokeWidth={4} /> : <X className="size-3.5" strokeWidth={4} />}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-ink-2">
            {LEGEND.map(({ state, text }) => (
              <li key={state} className="flex items-center gap-1.5"><span aria-hidden className={cn("h-3 w-5 rounded-xs", colours[state])} />{text}</li>
            ))}
          </ul>
        </div>
      </Stage>
    </div>
  );
}
