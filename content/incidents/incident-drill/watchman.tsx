"use client";

import { Archive, BellRing, Check, FileText, HardDrive, Monitor, type LucideIcon } from "lucide-react";
import { Gate, machineFailed, useReading } from "@/components/linux/room/shared";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { alarmsQuery, duration, events, readAlarms, type Question } from "./alarms";

const questions: { id: Question; name: string; asks: string; Icon: LucideIcon }[] = [
  { id: "display", name: "Display", asks: "Does the page show a new reading?", Icon: Monitor },
  { id: "readings", name: "Readings", asks: "Is the file of today growing?", Icon: FileText },
  { id: "disk", name: "Disk", asks: "Is less than 90% of the disk used?", Icon: HardDrive },
  { id: "backup", name: "Backup", asks: "Was there a backup in the last 24 hours?", Icon: Archive },
];
const nameOf = Object.fromEntries(questions.map(({ id, name }) => [id, name])) as Record<Question, string>;

/** The four questions of the watchman on gull, with their answers now, and every alarm so far. */
export function Watchman({ gate = false }: { gate?: boolean }) {
  const { ref, text } = useReading(alarmsQuery, "", "poll", 2000);
  const { phase } = useMachine();
  const alarms = text ? readAlarms(text) : null;
  const past = alarms ? events(alarms) : [];
  const begun = !!alarms?.lines.length;
  const open = alarms ? questions.filter(({ id }) => alarms.state[id]?.ok === false).length : 0;
  const waiting = phase === "failed" ? machineFailed : !alarms ? "Waiting for gull." : !begun ? "The watchman is not running yet." : "";

  return (
    <figure ref={ref} className="not-prose min-w-0 text-sm text-ink" data-enter-passthrough>
      {gate && <Gate done={past.length > 0} hint="Start the exercise with sudo ~/drill start, and wait for the first alarm." />}
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="flex min-h-12 items-center justify-between gap-3 border-b-2 border-line px-4 py-2">
          <p className="font-bold" role="status">
            {waiting || (open ? `${open} ${open === 1 ? "alarm is" : "alarms are"} open` : "No alarm is open")}
          </p>
          {alarms && <p className="tabular shrink-0 text-ink-2">{alarms.clock} <span className="text-ink-3">on gull</span></p>}
        </div>
        <ul className="divide-y-2 divide-line">
          {questions.map(({ id, name, asks, Icon }) => {
            const line = alarms?.state[id];
            const bad = line?.ok === false;
            return (
              <li key={id} className={cn("grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2.5", bad && "bg-red-soft")}>
                <Icon size={20} className={bad ? "text-red" : "text-accent"} aria-hidden />
                <div className="min-w-0">
                  <p className="font-bold">{name}</p>
                  <p className="leading-snug text-ink-2">{line ? line.reason : asks}</p>
                </div>
                {line && (
                  <span className={cn("tabular inline-flex items-center gap-1.5 text-right font-bold", bad ? "text-red" : "text-green")}>
                    {bad ? <BellRing size={16} aria-hidden /> : <Check size={16} strokeWidth={3} aria-hidden />}
                    {bad ? `Alarm, ${duration(alarms!.now - line.at)}` : "OK"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {past.length > 0 && (
          <div className="border-t-2 border-line bg-stage px-4 py-3">
            <p className="mb-1 font-bold">What has happened</p>
            <ol className="max-h-36 overflow-y-auto" tabIndex={0} aria-label="What has happened">
              {past.map((line, i) => (
                <li key={i} className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-2 py-0.5 leading-snug">
                  <span className="tabular text-ink-3">{line.time}</span>
                  <span><strong className={line.ok ? "text-green" : "text-red"}>{nameOf[line.question]} {line.ok ? "OK" : "alarm"}.</strong> {line.reason}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      <figcaption className="mt-2.5 px-1 leading-snug text-ink-3">These are the lines of the file /var/lib/watchman/log on gull. New answers appear here by themselves.</figcaption>
    </figure>
  );
}
