"use client";

import { cn } from "@/lib/cn";
import { useWireLog } from "@/lib/hardware/react";

/**
 * The last few lines that crossed the wire, exactly as a serial monitor would show them. Lines the
 * page sent are marked with ">" and drawn in the command colour; lines from the robot with "<".
 */
export function WireMonitor({ lines = 12, className }: { lines?: number; className?: string }) {
  const log = useWireLog();
  const shown = log.slice(-lines);
  return (
    <div className={cn("rounded-md bg-sunken px-3.5 py-3", className)}>
      {/* Not a live region: it changes twenty times a second. */}
      <ol aria-label="Lines on the wire, oldest first" className="flex flex-col justify-end overflow-hidden font-mono text-[0.8125rem] leading-[1.45rem]" style={{ height: `${lines * 1.45}rem` }}>
        {shown.length === 0 && <li className="text-ink-3">Nothing yet.</li>}
        {shown.map((line) => (
          <li key={line.id} className={cn("truncate whitespace-pre", line.direction === "tx" ? "text-orange" : line.valid ? "text-ink-2" : "text-red")}>
            <span aria-hidden className="select-none text-ink-4">
              {line.direction === "tx" ? "> " : "< "}
            </span>
            <span className="sr-only">{line.direction === "tx" ? "Sent: " : "Received: "}</span>
            {line.text}
          </li>
        ))}
      </ol>
    </div>
  );
}
