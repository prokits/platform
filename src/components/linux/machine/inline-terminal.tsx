"use client";

import { KeyBar, MachineBar, MachineScreen, useLab } from "./dock";
import type { TerminalHandle } from "./terminal-view";

export function InlineTerminal({ handle }: { handle: React.RefObject<TerminalHandle | null> }) {
  useLab();
  return (
    <div className="not-prose flex h-[26rem] flex-col overflow-hidden rounded-xl bg-panel text-panel-ink">
      <MachineBar onTab={() => requestAnimationFrame(() => handle.current?.focus())} />
      <div className="relative min-h-0 flex-1">
        <MachineScreen handle={handle} autoFocus />
      </div>
      <div className="sm:hidden [&>.key-bar]:flex">
        <KeyBar onKey={() => handle.current?.focus()} />
      </div>
    </div>
  );
}
