"use client";

import { useEffect, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { useGate } from "@/components/lesson";
import { Block, Words } from "@/components/linux/history/scene";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/*
 * What df and du say while a log loses its name, its bytes and the program that writes it, in any order. Each state was
 * tried on gull with df -m and du -xsm on /: 1931 MB in all, 1671 in use without the log, and 180 more with it.
 */
const DISK = 1931;
const REST = 1671;
const LOG = 180;
const TILES = 9;

type State = { named: boolean; open: boolean; full: boolean };
const START: State = { named: true, open: true, full: true };

const commands: { text: string; needs: keyof State; then: Partial<State> }[] = [
  { text: "rm sensor-debug.log", needs: "named", then: { named: false } },
  { text: ": > /proc/PID/fd/3", needs: "open", then: { full: false } },
  { text: "systemctl stop sensor-debug", needs: "open", then: { open: false } },
];

function said({ named, open, full }: State): string {
  if (named && open) {
    return full
      ? "The file has a name, and the program has it open as descriptor 3. Both commands count its 180 MB."
      : "The file is empty now, so its blocks are free. It still has its name, and the program goes on.";
  }
  if (named) return full ? "The program has ended. But the file still has a name, so its space is not freed." : "The file still has a name, but it is empty, so it does not use any blocks.";
  if (open) {
    return full
      ? "The file has no name any more, so `du` cannot find it. But the program still has it open, so its blocks are in use, and `df` counts them."
      : "The space is free again, and the program is still running. Its descriptor leads to an empty file without a name.";
  }
  return "The file has no name, and no program has it open. So the filesystem has deleted it, and its blocks are free.";
}

const ease = "motion-safe:transition-opacity motion-safe:duration-200";

/** A name in its directory, a program with its descriptor, and the file that both lead to. */
function Scene({ named, open, full }: State) {
  const there = named || open;
  const tile = 21;
  const left = 180 - (TILES * tile + (TILES - 1) * 3) / 2;
  return (
    <svg aria-hidden viewBox="0 0 360 226" className="mx-auto w-full max-w-[470px]">
      <Block x={12} y={14} w={160} h={70} r={11} depth={6} face="var(--crate)" edge="var(--crate-edge)">
        <Words lines={["/var/log"]} x={24} y={29} size={12.5} fill="var(--visor)" anchor="start" mono />
      </Block>
      <rect className={cn(ease, named && "opacity-0")} x={21} y={44} width={142} height={29} rx={6} fill="none" stroke="var(--visor)" strokeWidth={2} strokeDasharray="5 4" />
      <Block x={216} y={14} w={132} h={70} r={11} depth={6} shadow={open} face={open ? "var(--accent)" : "var(--stage)"} edge={open ? "var(--accent-edge)" : "var(--stage)"}>
        {!open && <rect x={217} y={15} width={130} height={68} rx={10} fill="none" stroke="var(--ink-4)" strokeWidth={2} strokeDasharray="5 4" />}
        <Words lines={["sensor-debug"]} x={282} y={open ? 33 : 40} size={14} fill={open ? "var(--on-accent)" : "var(--ink-2)"} />
        <Words lines={[open ? "descriptor 3" : "ended"]} x={282} y={open ? 58 : 59} size={12.5} weight={600} fill={open ? "var(--on-accent)" : "var(--ink-2)"} />
      </Block>

      <g fill="none" strokeWidth={4} strokeLinecap="round">
        <path className={cn(ease, !named && "opacity-0")} d="M92 74 C92 112 128 100 128 136" stroke="var(--cyan)" />
        <path className={cn(ease, !open && "opacity-0")} d="M282 90 C282 116 232 104 232 136" stroke="var(--accent)" />
      </g>
      <g className={cn(ease, !named && "opacity-0")}>
        <Block x={21} y={44} w={142} h={26} r={6} depth={3} shadow={false} face="var(--raised)" edge="var(--line-strong)">
          <Words lines={["sensor-debug.log"]} x={92} y={57.5} size={12.5} fill="var(--ink)" mono />
        </Block>
      </g>

      <g className={cn(ease, !there && "opacity-0")}>
        <Block x={52} y={136} w={256} h={70} r={11} depth={6} face="var(--raised)" edge="var(--line-strong)" />
      </g>
      <Words lines={[there ? "The file" : "Free blocks"]} x={left} y={155} size={13.5} fill="var(--ink)" anchor="start" />
      <Words lines={[full && there ? "180 MB" : there ? "0 bytes" : "180 MB"]} x={360 - left} y={155} size={13.5} fill="var(--ink)" anchor="end" />
      {Array.from({ length: TILES }, (_, i) => (
        <g key={i}>
          <rect x={left + i * (tile + 3) + 1} y={172} width={tile - 2} height={tile - 2} rx={4} fill="none" stroke="var(--ink-4)" strokeWidth={1.75} strokeDasharray="4 3" />
          <rect className={cn(ease, !(there && full) && "opacity-0")} x={left + i * (tile + 3)} y={171} width={tile} height={tile} rx={5} fill="var(--orange)" />
        </g>
      ))}
    </svg>
  );
}

function Count({ command, does, with: has, tone }: { command: string; does: string; with: boolean; tone: string }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
      <p className="text-sm leading-snug">
        <code className="font-mono font-bold">{command}</code> <span className="text-ink-2">{does}</span>
      </p>
      <p className="tabular text-right text-lg font-bold leading-none">{has ? "1.9G" : "1.7G"}</p>
      <div aria-hidden className="col-span-2 flex h-4 overflow-hidden rounded-xs bg-sunken ring-2 ring-line ring-inset">
        <div className="bg-ink-4" style={{ width: `${(100 * REST) / DISK}%` }} />
        <div className={cn("border-l-2 border-surface", tone, ease, !has && "opacity-0")} style={{ width: `${(100 * LOG) / DISK}%` }} />
      </div>
    </div>
  );
}

/** Two ways to count one disk. They part when a file has lost its name and somebody still has it open. */
export function TwoCounts() {
  const [state, setState] = useState(START);
  const { named, open, full } = state;
  const gate = useGate({ hint: "Delete the name of the log file, and then free its space while the program is running." });
  const reached = !named && open && !full;
  useEffect(() => {
    if (reached && !gate.passed) gate.pass();
  }, [reached, gate]);

  const inUse = full && (named || open);
  const found = full && named;
  return (
    <div data-enter-passthrough>
      <Stage
        title="One log file, two results"
        aspect="auto"
        status={inUse !== found ? { tone: "red", text: "Different results" } : reached ? { tone: "green", text: "The space is free" } : null}
        onReset={() => setState(START)}
        caption="The numbers were measured on gull. The grey part stands for all the other files."
        readouts={
          <div className="grid gap-4 px-4 py-4 sm:px-5">
            <Count command="df -h /" does="counts the blocks in use" with={inUse} tone="bg-orange" />
            <Count command="du -xsh /" does="counts files with a name" with={found} tone="bg-cyan" />
            <p role="status" className="min-h-[6em] text-[0.9375rem] leading-normal sm:min-h-[4.5em]">
              <CodeText text={said(state)} />
            </p>
          </div>
        }
        controlColumns={1}
        controls={
          <div className="flex flex-wrap gap-3">
            {commands.map(({ text, needs, then }) => {
              const off = !state[needs] || (then.full === false && !full);
              // It stays in the order of the Tab key when it has done its work, so that the keyboard does not lose its place.
              return (
                <Button key={text} size="sm" aria-disabled={off || undefined} className="font-mono aria-disabled:text-ink-4 max-sm:w-full" onClick={() => !off && setState({ ...state, ...then })}>
                  {text}
                </Button>
              );
            })}
          </div>
        }
      >
        <div className="px-2 pt-3 pb-4 sm:px-4">
          <Scene {...state} />
        </div>
      </Stage>
    </div>
  );
}
