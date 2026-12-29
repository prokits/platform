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
    before: "A helper starts the program. It also gets the name of the PID file, because it first has to check whether cron is already running.",
    after: "systemd runs this command itself. With the option -f, cron stays in the foreground, so it stays a child of systemd. Both files take more options from /etc/default/cron.",
  },
  Status: {
    script: [23, 85, 86],
    unit: [],
    before: "A helper looks for the process, using the PID file and the name of the program. The script passes the answer on.",
    after: "The unit has no line for this. systemd has started the process itself, so it knows whether the process is running and how it has ended.",
  },
  Stop: {
    script: [72, 73, 74, 75],
    unit: [10],
    before: "A helper ends the process, and line 73 keeps the result. Only if the helper was successful does the script delete the PID file.",
    after: "systemd knows how to end a process. This line says that it should end only cron itself, and not the jobs that cron has started.",
  },
  Restart: {
    script: [77, 78, 79],
    unit: [11],
    before: "The script runs itself twice, first with stop and then with start. It does not check whether stop was successful.",
    after: "systemd can restart every service when you ask for it. This line is for the case that nobody asks: if cron fails, systemd starts it again.",
  },
  Reload: {
    script: [81, 82, 83],
    unit: [],
    before: "The script does nothing here and reports success. The comment says why: cron notices changes by itself.",
    after: "The unit has no line for this. cron still notices by itself when its lists of jobs have changed.",
  },
  Boot: {
    script: [6, 10],
    unit: [4, 15],
    before: "These comments say what has to be ready before cron starts, and in which runlevels cron should run.",
    after: "Line 4 says what comes before cron. Line 15 says which target asks for cron when the computer starts, if you have enabled the unit.",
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
    <DocumentCard source="https://packages.debian.org/trixie/cron" caption="The two descriptions of cron on gull. The numbers in front of the lines are the line numbers in each file.">
      <div className="@container">
        <Segmented
          aria-label="Task to compare"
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
