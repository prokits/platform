"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type Part = {
  text: string;
  title: string;
  says: string;
  /** What was found on gull after Docker had done it (F-L88). */
  found: string[];
  /** The line for it in the learner's own container of 21.4. */
  own: string[];
};

const PARTS: Part[] = [
  {
    text: "-d --name api",
    title: "Run in the background, with a name",
    says: "The option -d starts the container in the background. The command docker ends immediately, and another program looks after the process. In your own container, systemd did this.",
    found: ["systemd(1)---containerd-shim(1459)---station-api(1484)"],
    own: ["systemctl start box"],
  },
  {
    text: "--hostname box",
    title: "Create the namespaces",
    says: "The option only sets the name of the computer inside the container. But Docker always creates six namespaces, also without any option.",
    found: ["mnt uts ipc pid net cgroup", "NSpid: 1484 1"],
    own: ["unshare --mount --uts --ipc --pid --fork", "hostname box"],
  },
  {
    text: "-p 8088:8080",
    title: "Connect the container to the network",
    says: "Docker creates a bridge with the name docker0, a veth pair, and some nftables rules. These are the two most important rules. Yours look nearly the same.",
    found: ["ip saddr 172.17.0.0/16 oifname != \"docker0\" masquerade", "tcp dport 8088 dnat to 172.17.0.2:8080"],
    own: ["ip saddr 172.20.0.0/24 oifname != \"br0\" masquerade", "tcp dport 8088 dnat to 172.20.0.2:8080"],
  },
  {
    text: "--memory 16m --cpus 0.2 --pids-limit 20",
    title: "Set the limits",
    says: "Docker creates a control group, and writes the three numbers into three files. If you do not use these options, there are no limits.",
    found: ["memory.max  16777216", "cpu.max     20000 100000", "pids.max    20"],
    own: ["MemoryMax=16M", "CPUQuota=20%", "TasksMax=20"],
  },
  {
    text: "--user 988 --cap-drop ALL",
    title: "Run without the rights of root",
    says: "The program runs as the user 988, without any capabilities. Without these options, it would run as root with 14 of the 41 capabilities. Your own container has no capabilities either.",
    found: ["Uid:    988", "CapEff: 0000000000000000", "CapBnd: 0000000000000000"],
    own: ["su -s /bin/sh station -c …", "NoNewPrivileges=yes"],
  },
  {
    text: "-v /var/lib/station:/var/lib/station:ro",
    title: "Use a directory of gull",
    says: "The container can read the readings of gull, but ro means that it cannot change them. When a container is deleted, its own files are lost too. So important data should always be in a directory outside of it.",
    found: ["/var/lib/station /var/lib/station ro"],
    own: ["mount --bind /var/lib/station …", "mount -o remount,bind,ro …"],
  },
  {
    text: "station-api",
    title: "Use an image",
    says: "This is the only part that is new. The image contains the same directory as your own container, with a size of 4.7 MB. The next sections explain how Docker creates and stores it.",
    found: ["overlay on / (lowerdir=…, upperdir=…)"],
    own: ["mount --bind . .", "pivot_root . old"],
  },
];

function Lines({ title, lines, tone }: { title: string; lines: string[]; tone: string }) {
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <p className="flex items-center gap-2 text-[0.8125rem] font-bold text-ink-2">
        <span aria-hidden className={cn("size-2.5 rounded-full", tone)} />
        {title}
      </p>
      <pre className="rounded-md bg-sunken px-2.5 py-2 font-mono text-[0.8125rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap">{lines.join("\n")}</pre>
    </div>
  );
}

/** One `docker run`, part by part: what was found on gull afterwards, and the learner's own line that does the same. */
export function DockerRun() {
  const [chosen, setChosen] = useState(3);
  const part = PARTS[chosen];
  return (
    <figure className="not-prose mx-auto max-w-[680px] text-ink">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="flex flex-wrap items-center gap-1.5 border-b-2 border-line bg-stage p-3 font-mono text-[0.8125rem] font-semibold sm:p-4 sm:text-sm">
          <span className="py-1.5 pr-0.5">docker run</span>
          {PARTS.map(({ text }, i) => (
            <button
              key={text}
              type="button"
              aria-pressed={i === chosen}
              onClick={() => setChosen(i)}
              className={cn(
                "min-h-9 max-w-full rounded-md border-2 px-2 py-1 text-left [overflow-wrap:anywhere]",
                i === chosen ? "border-accent bg-accent text-on-accent" : "border-line bg-surface hover:border-line-strong",
              )}
            >
              {text}
            </button>
          ))}
        </div>
        <div role="status" className="grid min-h-[22rem] content-start gap-3 p-3 text-sm leading-snug sm:min-h-[13.5rem] sm:p-4">
          <p>
            <strong className="block text-base">{part.title}</strong>
            {part.says}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Lines title="What Docker has done" lines={part.found} tone="bg-accent" />
            <Lines title="Your own lines" lines={part.own} tone="bg-green" />
          </div>
        </div>
      </div>
      <figcaption className="mt-2 px-1 text-sm text-ink-2">Some names and addresses are different, but both containers use the same functions of the kernel.</figcaption>
    </figure>
  );
}
