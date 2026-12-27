"use client";

import { useState } from "react";
import { DocumentCard } from "@/components/linux/history/document";
import { Segmented } from "@/components/ui/segmented";
import { script, unit } from "./cron.json";

// F-A45. Line numbers in the two files, as read on gull with lab/session.mjs.
const jobs = {
  Start: {
    script: [22, 23, 30, 68, 69],
    unit: [7, 8],
    before: "The helper gets the PID file as well as the program. It has to check whether cron is already running.",
    after: "Both read the options from the same file. With -f the process the manager starts stays in the foreground.",
  },
  Status: {
    script: [23, 85, 86],
    unit: [],
    before: "A fresh copy of the script has to find the process. It returns the status it gets from the helper.",
    after: "No status command in the unit. The manager can report on the process it started, including how it exited.",
  },
  Stop: {
    script: [72, 73, 74, 75],
    unit: [10],
    before: "Save the result of killproc before doing anything else. Remove a leftover PID file only on success.",
    after: "The manager already knows how to send a signal. This line tells it to stop only the main process.",
  },
  Restart: {
    script: [77, 78, 79],
    unit: [11],
    before: "Run this script twice more. There is no test of the result of stop before start.",
    after: "The manager handles a requested restart anyway. This line asks for another start after a failure, even if nobody asks.",
  },
  Reload: {
    script: [81, 82, 83],
    unit: [],
    before: "The script reports success without sending a signal. The comment says why.",
    after: "The unit offers no reload operation. Cron still notices changes to its schedules itself.",
  },
  Boot: {
    script: [6, 10],
    unit: [4, 15],
    before: "The header names prerequisites and the runlevels in which cron should start.",
    after: "After sets an order. WantedBy says which target should ask for cron when you enable it.",
  },
};

type Job = keyof typeof jobs;
const options = (Object.keys(jobs) as Job[]).map((value) => ({ value, label: value }));

function Lines({ file, numbers }: { file: string[]; numbers?: number[] }) {
  return (
    <div className="py-2 font-mono text-[0.8125rem] leading-relaxed">
      {(numbers ?? file.map((_, i) => i + 1)).map((n) => (
        <div key={n} className="flex gap-3 px-3">
          <span className="w-5 shrink-0 select-none text-right text-ink-3" aria-hidden>{n}</span>
          <code className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] [tab-size:2]">
            {numbers ? file[n - 1].trimStart() : file[n - 1]}
          </code>
        </div>
      ))}
    </div>
  );
}

export function CronComparison() {
  const [job, setJob] = useState<Job>("Start");
  const task = jobs[job];
  const files = [
    { name: "/etc/init.d/cron", file: script, numbers: task.script, note: task.before },
    { name: "cron.service", file: unit, numbers: task.unit, note: task.after },
  ];
  return (
    <DocumentCard source="https://packages.debian.org/trixie/cron" caption="Cron on gull. The numbers are the lines in each file.">
      <div className="@container">
        <Segmented
          aria-label="Compare cron by task"
          className="grid! grid-cols-3 gap-1 rounded-none! p-2! @min-[30rem]:grid-cols-6"
          value={job}
          onChange={setJob}
          options={options}
        />
        <div aria-live="polite" className="grid divide-y-2 divide-line @min-[41rem]:grid-cols-2 @min-[41rem]:divide-x-2 @min-[41rem]:divide-y-0">
          {files.map(({ name, file, numbers, note }) => (
            <div key={name} className="flex min-w-0 flex-col">
              <div className="flex items-baseline justify-between bg-accent-soft px-4 py-2 text-sm">
                <span className="font-mono font-semibold">{name}</span>
                <span className="text-ink-2">{file.length} lines</span>
              </div>
              {numbers.length > 0 && <Lines file={file} numbers={numbers} />}
              <p className="px-4 pt-3 pb-4 text-[0.9375rem] leading-relaxed text-ink-2">{note}</p>
            </div>
          ))}
        </div>
        {files.map(({ name, file }) => (
          <details key={name} className="border-t-2 border-line">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold hover:bg-sunken">
              All {file.length} lines of <code>{name}</code>
            </summary>
            <Lines file={file} />
          </details>
        ))}
      </div>
    </DocumentCard>
  );
}
