"use client";

import { ChevronDown, ChevronUp, EllipsisVertical, LoaderCircle } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import dynamic from "next/dynamic";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { LessonInfoContext } from "@/components/lesson/context";
import { machine, useMachine } from "@/lib/machine/machine";
import { ADDRESS } from "@/lib/machine/scripts";
import { type Host, stopsAtMenu } from "@/lib/machine/states";
import type { TerminalHandle } from "./terminal-view";

const TerminalView = dynamic(() => import("./terminal-view").then((m) => m.TerminalView), { ssr: false });

/** Tell the machine which lesson is open, so its files and checks are in place. */
export function useLab(): void {
  const lab = useContext(LessonInfoContext)?.lab;
  useEffect(() => {
    if (lab) void machine.open(lab);
  }, [lab]);
}

/**
 * The lab machine beside a lesson. On a wide screen it fills the right-hand half and stays put while the lesson
 * scrolls; on a narrow one it is a drawer above the lesson's bar.
 */
export function MachineDock() {
  useLab();
  const [open, setOpen] = useState(false);
  const terminal = useRef<TerminalHandle | null>(null);

  // A lesson can ask for the terminal ("type this"), and say on which computer: bring the drawer up on a phone and put
  // the cursor in it.
  useEffect(() => {
    const show = (event: Event) => {
      const on = (event as CustomEvent<Host | undefined>).detail;
      if (on) machine.show(on);
      setOpen(true);
      requestAnimationFrame(() => terminal.current?.focus());
    };
    window.addEventListener("setpoint:terminal", show);
    return () => window.removeEventListener("setpoint:terminal", show);
  }, []);

  // On a wide screen the lesson scrolls in its own half (globals.css). As long as nothing in it has the focus, browsers send
  // the keys that scroll to the page as a whole, which has nowhere to go.
  useEffect(() => {
    const scroll = (event: KeyboardEvent) => {
      const { body } = document;
      if (event.target !== body || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (getComputedStyle(body).overflowY !== "auto") return;
      const page = (event.key === " " && event.shiftKey ? -0.85 : 0.85) * body.clientHeight;
      const top = { " ": page, PageDown: page, PageUp: -page, ArrowDown: 48, ArrowUp: -48, Home: -body.scrollHeight, End: body.scrollHeight }[event.key];
      if (top === undefined) return;
      event.preventDefault();
      const still = event.repeat || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      body.scrollBy({ top, behavior: still ? "auto" : "smooth" });
    };
    window.addEventListener("keydown", scroll);
    return () => window.removeEventListener("keydown", scroll);
  }, []);

  // On a phone the drawer stands on the lesson's bar, which grows when it has something to say.
  useEffect(() => {
    const bar = document.querySelector(".lesson-bar");
    if (!bar) return;
    const root = document.documentElement;
    const watch = new ResizeObserver(() => root.style.setProperty("--lesson-bar", `${bar.getBoundingClientRect().height}px`));
    watch.observe(bar);
    return () => {
      watch.disconnect();
      root.style.removeProperty("--lesson-bar");
    };
  }, []);

  return (
    <aside data-dock data-open={open || undefined} aria-label="Terminal" className="machine-dock bg-panel text-panel-ink">
      <MachineBar
        leading={
          <button
            type="button"
            onClick={() => setOpen((was) => !was)}
            aria-expanded={open}
            className="dock-toggle -ml-1 inline-flex h-9 items-center gap-2 rounded-md px-2 text-[0.9375rem] font-bold text-panel-ink hover:bg-panel-raised"
          >
            {open ? <ChevronDown className="size-5" /> : <ChevronUp className="size-5" />}
            {open ? "Hide terminal" : "Open terminal"}
          </button>
        }
        onTab={() => requestAnimationFrame(() => terminal.current?.focus())}
        // The question stands under the bar, which is out of sight while the drawer is down.
        onAsk={() => setOpen(true)}
      />
      <div className="dock-body relative min-h-0 flex-1">
        <MachineScreen handle={terminal} />
      </div>
      <KeyBar onKey={() => terminal.current?.focus()} />
    </aside>
  );
}

/** The terminal itself, or what is happening instead. */
export function MachineScreen({ handle, autoFocus }: { handle?: React.RefObject<TerminalHandle | null>; autoFocus?: boolean }) {
  const { phase, progress, message, busy, hosts, front } = useMachine();
  return (
    <>
      {hosts.map((host) => (
        // The one behind goes on by itself and keeps what is on its screen.
        <div key={host} role={hosts.length > 1 ? "tabpanel" : undefined} aria-label={hosts.length > 1 ? `Terminal on ${host}` : undefined} hidden={host !== front} className="absolute inset-0">
          <TerminalView on={host} handle={host === front ? handle : undefined} autoFocus={autoFocus && host === front} className="pt-2.5 pr-1 pl-3 sm:pl-4" />
        </div>
      ))}
      {(phase !== "ready" || busy) && (
        <div className={cn("absolute inset-0 flex flex-col items-start justify-start gap-3 px-5 pt-5", phase === "ready" ? "bg-panel/92" : "bg-panel")} role="status">
          {phase === "failed" ? (
            <>
              <p className="max-w-[38ch] font-semibold">{message}</p>
              <button type="button" onClick={() => void machine.start()} className="h-9 rounded-md bg-panel-ink px-4 text-sm font-bold text-panel">
                Try again
              </button>
            </>
          ) : phase === "ready" ? (
            <p className="flex items-center gap-2.5 font-semibold">
              <LoaderCircle className="size-5 animate-spin text-panel-cyan motion-reduce:animate-none" /> {message || "Getting the machine ready"}
            </p>
          ) : (
            <>
              <p className="font-semibold">{hosts.length > 1 ? "Starting gull and desk, two Debian 13 computers" : "Starting gull, a Debian 13 server"}</p>
              <div className="h-1.5 w-56 overflow-hidden rounded-full bg-panel-line" role="progressbar" aria-label="Starting the machine" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                <div className="h-full origin-left rounded-full bg-panel-cyan transition-transform duration-300 ease-out" style={{ transform: `scaleX(${progress})` }} />
              </div>
              <p className="max-w-[40ch] text-sm text-panel-ink-2">{hosts.length > 1 ? "Both run in this page. The first start downloads about 50 MB; after that it takes a few seconds." : "The whole computer runs in this page. The first start downloads about 25 MB; after that it takes a second or two."}</p>
            </>
          )}
        </div>
      )}
    </>
  );
}

type Question = "reset" | "home" | "reference";

export function MachineBar({ leading, trailing, onTab, onAsk }: { leading?: ReactNode; trailing?: ReactNode; onTab?: () => void; onAsk?: () => void }) {
  const lab = useContext(LessonInfoContext)?.lab;
  const { phase, busy, hosts, front, full } = useMachine();
  const both = hosts.length > 1;
  const [ask, setAsk] = useState<Question | null>(null);
  /** The terminal gets the keyboard once the menu has closed, instead of the menu's button. */
  const toTerminal = useRef(false);
  const start = (question: Question) => {
    setAsk(question);
    onAsk?.();
  };
  const off = phase !== "ready" || busy;

  const restart = (hard = false) => {
    void machine.restart(hard);
    // The boot menu waits five seconds for a key.
    toTerminal.current = true;
  };

  const run = () => {
    if (ask === "reset") void machine.reset("arrived");
    if (ask === "home") void machine.reset("fresh");
    if (ask === "reference") void machine.reference();
    setAsk(null);
  };

  return (
    <div className="shrink-0 border-b border-panel-line">
      <div className="flex h-12 items-center gap-3 px-3 sm:px-4">
        {leading}
        {both && (
          <div role="tablist" aria-label="Computers" className="dock-tabs flex shrink-0 gap-1">
            {hosts.map((host) => (
              <button
                key={host}
                type="button"
                role="tab"
                aria-selected={host === front}
                onClick={() => {
                  machine.show(host);
                  onTab?.();
                }}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-md px-3 text-[0.9375rem] font-bold transition-colors duration-150",
                  host === front ? "bg-panel-line text-panel-ink" : "text-panel-ink-2 hover:bg-panel-raised hover:text-panel-ink",
                )}
              >
                {host}
              </button>
            ))}
          </div>
        )}
        <p className="dock-name flex min-w-0 items-center gap-2.5 text-[0.9375rem] font-bold">
          {!both && (
            <>
              <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", phase === "ready" ? "bg-panel-cyan" : phase === "failed" ? "bg-panel-red" : "bg-panel-ink-2")} />
              <span className="truncate">gull</span>
            </>
          )}
          <span className="truncate font-medium text-panel-ink-2 max-sm:hidden">
            {both && (front === "gull" ? "The server, " : "Your workstation, ")}
            {!both && "Debian 13, "}
            {ADDRESS[front]}
          </span>
        </p>
        <div className="ml-auto flex items-center gap-1">
          {trailing}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger aria-label="Machine menu" className="inline-flex size-9 items-center justify-center rounded-md text-panel-ink-2 hover:bg-panel-raised hover:text-panel-ink">
              <EllipsisVertical className="size-5" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                onCloseAutoFocus={(event) => {
                  if (!toTerminal.current) return;
                  toTerminal.current = false;
                  event.preventDefault();
                  onTab?.();
                }}
                className="z-50 w-72 rounded-xl border-2 border-line bg-surface p-1.5 text-ink shadow-[var(--shadow-pop)]">
                <div className="px-3 pt-2 pb-2.5 text-sm leading-relaxed text-ink-2">
                  {both && `On ${front} you`}
                  {!both && "You"} are <code className="font-mono font-semibold text-ink">learner</code>, password <code className="font-mono font-semibold text-ink">{front}-lab</code>.
                </div>
                <Item disabled={off} onSelect={() => start("reset")} title={both ? "Reset both computers" : "Reset the machine"} text="Back to the start of this lesson" />
                <Item disabled={off} onSelect={() => start("home")} title={both ? "Reset my home directories" : "Reset my home directory"} text="As it was on the first day" />
                {stopsAtMenu(lab?.id) && (
                  <>
                    <Item disabled={off} onSelect={() => restart()} title="Restart gull" text="Everything stops in order first" />
                    <Item disabled={off} onSelect={() => restart(true)} title="Cut gull's power" text="Off at once, and on again" />
                  </>
                )}
                {lab?.reference && <Item disabled={off} onSelect={() => start("reference")} title="Show me the reference" text="Do this lab's task for me" />}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
      {!ask && phase === "ready" && full.includes(front) && (
        <p role="status" className="border-t border-panel-line bg-panel-raised px-4 py-2.5 text-sm font-medium">
          Your home directory{both && ` on ${front}`} is over 20 MB, and this page keeps no more than that. Until you make room, new work in it is lost when you reload. <code className="font-mono font-semibold">du -sh ~/* | sort -h</code> shows what is large.
        </p>
      )}
      {ask && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-panel-line bg-panel-raised px-4 py-2.5 text-sm" role="alertdialog" aria-label="Are you sure?">
          <p className="min-w-0 flex-1 basis-60 font-medium">
            {ask === "reset" && (both ? "Everything you changed in this lesson is undone, on gull and on desk." : "Everything you changed on the machine in this lesson is undone.")}
            {ask === "home" && (both ? "Every file in your home directories on gull and on desk is replaced, including work from earlier lessons." : "Every file in your home directory is replaced, including work from earlier lessons.")}
            {ask === "reference" && (both ? "The task is done for you, on both computers. Look at the result, then try the next one yourself." : "The task is done for you on this machine. Look at the result, then try the next one yourself.")}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setAsk(null)} className="h-8 rounded-md px-3 font-bold text-panel-ink-2 hover:text-panel-ink">
              Cancel
            </button>
            <button type="button" autoFocus onClick={run} className="h-8 rounded-md bg-panel-ink px-3 font-bold text-panel">
              {ask === "reference" ? "Do it for me" : "Reset"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Item({ title, text, disabled, onSelect }: { title: string; text: string; disabled: boolean; onSelect: () => void }) {
  return (
    <DropdownMenu.Item
      disabled={disabled}
      onSelect={onSelect}
      className="cursor-default rounded-lg px-3 py-2 outline-none data-disabled:opacity-45 data-highlighted:bg-sunken"
    >
      <p className="text-[0.9375rem] font-bold">{title}</p>
      <p className="text-sm text-ink-3">{text}</p>
    </DropdownMenu.Item>
  );
}

const KEYS: { label: string; name: string; send: string }[] = [
  { label: "Esc", name: "Escape", send: "\u001b" },
  { label: "Tab", name: "Tab", send: "\t" },
  { label: "Ctrl+C", name: "Control C", send: "\u0003" },
  { label: "Ctrl+D", name: "Control D", send: "\u0004" },
  { label: "Up", name: "Up arrow", send: "\u001b[A" },
  { label: "Down", name: "Down arrow", send: "\u001b[B" },
  { label: "Left", name: "Left arrow", send: "\u001b[D" },
  { label: "Right", name: "Right arrow", send: "\u001b[C" },
  { label: "|", name: "Pipe", send: "|" },
  { label: "~", name: "Tilde", send: "~" },
  { label: "/", name: "Slash", send: "/" },
  { label: "-", name: "Hyphen", send: "-" },
];

const MENU_KEY = { label: "Ctrl+X", name: "Control X", send: "\u0018" };

/** Keys a phone's keyboard does not have. */
export function KeyBar({ onKey }: { onKey: () => void }) {
  const lab = useContext(LessonInfoContext)?.lab;
  const keys = stopsAtMenu(lab?.id) ? KEYS.toSpliced(2, 0, MENU_KEY) : KEYS;
  return (
    <div className="key-bar shrink-0 gap-1.5 overflow-x-auto border-t border-panel-line px-3 py-2">
      {keys.map((key) => (
        <button
          key={key.label}
          type="button"
          aria-label={key.name}
          // Keep the cursor, and with it the on-screen keyboard, in the terminal.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            machine.send(key.send, machine.get().front);
            onKey();
          }}
          className="h-9 min-w-10 shrink-0 rounded-md bg-panel-raised px-3 font-mono text-sm font-semibold text-panel-ink active:bg-panel-line"
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}
