"use client";

import { Eye, EyeOff, Link2, Lock, RotateCcw, TextCursorInput, TriangleAlert, Wrench } from "lucide-react";
import { Popover } from "radix-ui";
import { type ReactNode, useState, useSyncExternalStore } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";

/** The pieces of a lab's frame that the code lab and the reward lab share: the file tabs, the starter and solution buttons, the status line. */

/** Runs that do not pass before the solution can be opened. */
export const UNLOCK_AFTER = 3;

/** What a lab has to say about the last thing the learner did, on its status line until they do something else. */
export type Notice = { kind: "blank" | "link" | "toolbox" | "problem"; text: string };

export function NoticeIcon({ kind }: { kind: Notice["kind"] }) {
  if (kind === "blank") return <TextCursorInput className="size-4 text-accent" strokeWidth={2.5} />;
  if (kind === "toolbox") return <Wrench className="size-4 text-accent" strokeWidth={2.5} />;
  if (kind === "problem") return <TriangleAlert className="size-4 text-orange" strokeWidth={2.5} />;
  return <Link2 className="size-4 text-accent" strokeWidth={2.5} />;
}

const never = () => () => {};
/** True on Apple keyboards, where the run shortcut is Command rather than Control. False on the server. */
function useIsMac(): boolean {
  return useSyncExternalStore(
    never,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
}

/** What the status line says while nothing has happened: the keys that run the lab, or on a narrow one that it is ready. */
export function RunKeys({ does, ready }: { /** "runs the code" */ does: string; /** "Ready to run" */ ready: string }) {
  const mac = useIsMac();
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="@max-3xl/lab:hidden">
        <Kbd>{mac ? "⌘" : "Ctrl"}</Kbd> <Kbd>Enter</Kbd>
      </span>
      <span className="@max-3xl/lab:hidden">{does}</span>
      <span className="@3xl/lab:hidden">{ready}</span>
    </span>
  );
}

/** One line that says what the lab is doing right now. */
export function StatusLine({ icon, tone, notice, saved, className, children }: { icon?: ReactNode; tone: string; notice?: Notice["kind"]; /** Functions just saved to the toolbox, by name. */ saved?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex h-6 min-w-0 items-center gap-1.5 text-[0.8125rem] font-semibold", tone, className)} role="status" data-lab-status data-lab-notice={notice} data-lab-saved={saved}>
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="truncate">{children}</span>
    </div>
  );
}

export function FileTab({ active, onSelect, name, children }: { active: boolean; onSelect: () => void; name?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      data-lab-file={name}
      className={cn(
        "whitespace-nowrap rounded-sm px-2 py-1 font-mono text-xs font-medium transition-colors duration-150",
        active ? "bg-sunken text-ink" : "text-ink-3 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

const popoverClass =
  "z-50 w-[17rem] origin-(--radix-popover-content-transform-origin) rounded-lg bg-raised p-3.5 shadow-pop outline-none data-[state=open]:animate-pop-in motion-reduce:animate-none";
const quietButton =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] font-bold text-ink-2 transition-[transform,background-color,color] duration-150 ease-out " +
  "hover:bg-sunken hover:text-ink active:scale-[0.97] [&_svg]:size-4";

export function RestoreButton({ disabled, onRestore }: { disabled: boolean; onRestore: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <IconButton label="Restore starter code" size="sm" disabled={disabled}>
          <RotateCcw strokeWidth={2.25} />
        </IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} className={popoverClass}>
          <div className="text-sm font-bold text-ink">Restore the starter code?</div>
          <div className="mt-1 text-[0.8125rem] leading-snug text-ink-3">This replaces everything you have written in main.py.</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                setOpen(false);
                onRestore();
              }}
            >
              Restore starter code
            </Button>
            <Popover.Close asChild>
              <Button size="sm" variant="ghost">
                Keep my code
              </Button>
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function SolutionButton({ unlocked, open, short = false, failedRuns, onToggle, runs = "runs" }: { unlocked: boolean; open: boolean; /** Just "Hide" at every width: three tabs share the row. */ short?: boolean; failedRuns: number; onToggle: () => void; /** What this lab's runs are called: "searches". */ runs?: string }) {
  if (unlocked) {
    return (
      <button type="button" className={quietButton} onClick={onToggle} aria-label={open ? "Hide solution" : undefined} data-lab-solution="unlocked">
        {open ? <EyeOff strokeWidth={2.25} /> : <Eye strokeWidth={2.25} />}
        {open ? (
          // With its tab open there is one more name in this row: on a phone the button gives way.
          <span>
            Hide{!short && <span className="@max-md/lab:hidden"> solution</span>}
          </span>
        ) : (
          "Show solution"
        )}
      </button>
    );
  }
  const left = Math.max(1, UNLOCK_AFTER - failedRuns);
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className={cn(quietButton, "text-ink-3")} data-lab-solution="locked">
          <Lock strokeWidth={2.25} />
          Solution
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} className={popoverClass}>
          <div className="text-sm font-bold text-ink">Try it yourself first</div>
          <div className="mt-1 text-[0.8125rem] leading-snug text-ink-3">
            The solution unlocks after {UNLOCK_AFTER} {runs} that do not pass. {failedRuns === 0 ? "Getting it wrong is part of working it out." : `${left} more to go.`}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
