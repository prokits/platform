"use client";

import { Check, LoaderCircle } from "lucide-react";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
import { Gate, labControls, machineFailed } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { machine, useMachine } from "@/lib/machine/machine";

/** What amara types after `sudo`. */
const LINES = [
  "systemctl restart station-collect.service",
  "systemctl restart station-collect",
  "systemctl restart station-api.service",
  "systemctl restart station-api ssh",
  "systemctl edit station-collect.service",
  "systemctl stop ssh station-collect.service",
];

/** The rules, what gull's sudo said to each line on 5 January 2027, and what there is to see in that. */
const RULES: { command: string; recorded: string; why: ReactNode }[] = [
  {
    command: "systemctl restart station-collect.service",
    recorded: "yes no no no no no",
    why: <>Only the line that is in the rule. Without <code>.service</code> systemctl would do the same, but sudo knows nothing about units. It compares text.</>,
  },
  {
    command: "systemctl restart station-*",
    recorded: "yes yes yes yes no no",
    why: <>The star stands for any text, with spaces in it. So a second unit gets through, whatever its name, as long as the first begins with <code>station-</code>.</>,
  },
  {
    command: "systemctl * station-collect.service",
    recorded: "yes no no no yes yes",
    why: <>The name at the end looks like a fence. But the star takes every verb, and other units too. <code>edit</code> opens an editor that runs as root.</>,
  },
  {
    command: "systemctl",
    recorded: "yes yes yes yes yes yes",
    why: <>A command without arguments in the rule may have any arguments. That is all of systemd, <code>poweroff</code> included.</>,
  },
];
const ruleOf = (command: string) => `amara ALL=(root) NOPASSWD: /usr/bin/${command}`;

// sudo reads /etc/sudoers, so a file with nothing but this rule is put over it, in a mount namespace that only these
// commands see. The rules on the disk stay as they are, and nothing of all this is run: `-l` only asks.
const ASK = String.raw`
id amara > /dev/null && file=$(mktemp) || exit 1
trap 'rm -f "$file"' EXIT
IFS= read -r rule
printf 'Defaults env_reset\n%s\n' "$rule" > "$file" && chmod 440 "$file"
unshare --mount bash -c '
  mount --bind "$1" /etc/sudoers || exit 1
  while IFS= read -r line; do
    if printf "%s\n" "$line" | runuser -u amara -- xargs sudo -n -l -- > /dev/null 2>&1; then echo yes; else echo no; fi
  done' - "$file"`;

async function askSudo(command: string, lines: string[]): Promise<boolean[]> {
  const { code, text } = await machine.ask(ASK, { input: `${ruleOf(command)}\n${lines.join("\n")}\n`, seconds: 20 });
  const said = text.trim().split("\n");
  if (code !== 0 || said.length !== lines.length) throw new Error("sudo gave no answer");
  return said.map((word) => word === "yes");
}

type Seen = { ticks: ReadonlySet<number>; says: boolean[]; live: boolean };

/** One rule for amara and six command lines. The learner says which of them get through, then gull's own sudo does. */
export function RuleMatch({ gate = false }: { gate?: boolean }) {
  const { phase, busy, hosts } = useMachine();
  const [rule, setRule] = useState(0);
  const [ticks, setTicks] = useState<ReadonlySet<number>>(new Set());
  const [seen, setSeen] = useState<Record<number, Seen>>({});
  const [asking, setAsking] = useState(false);
  const [trouble, setTrouble] = useState("");
  const [own, setOwn] = useState("");
  const [heard, setHeard] = useState<{ line: string; yes: boolean }>();
  const latest = useRef(0);

  const { command, recorded, why } = RULES[rule];
  const known = seen[rule];
  const chosen = known?.ticks ?? ticks;
  const ready = phase === "ready" && !busy && hosts.includes("gull");
  const right = known ? known.says.filter((yes, i) => yes === chosen.has(i)).length : 0;

  function pick(next: number) {
    latest.current++;
    setRule(next);
    setTicks(new Set());
    setHeard(undefined);
    setTrouble("");
    setAsking(false);
  }

  function tick(i: number) {
    const next = new Set(ticks);
    if (!next.delete(i)) next.add(i);
    setTicks(next);
  }

  async function ask() {
    const mine = ++latest.current;
    setTrouble("");
    setAsking(true);
    try {
      const says = ready ? await askSudo(command, LINES) : recorded.split(" ").map((word) => word === "yes");
      if (mine === latest.current) setSeen((old) => ({ ...old, [rule]: { ticks, says, live: ready } }));
    } catch {
      if (mine === latest.current) setTrouble("gull's sudo did not answer. Try again.");
    } finally {
      if (mine === latest.current) setAsking(false);
    }
  }

  async function askOwn(event: FormEvent) {
    event.preventDefault();
    const line = own.trim().replace(/^sudo\s+/, "");
    if (!line || asking || !ready) return;
    const mine = ++latest.current;
    setTrouble("");
    setAsking(true);
    try {
      const [yes] = await askSudo(command, [line]);
      if (mine === latest.current) setHeard({ line, yes });
    } catch {
      if (mine === latest.current) setTrouble("gull's sudo did not answer. Try again.");
    } finally {
      if (mine === latest.current) setAsking(false);
    }
  }

  return (
    <div className="min-w-0" data-enter-passthrough>
      {gate && <Gate done={Object.keys(seen).length >= 2} hint="Ask sudo about two of the four rules." />}
      <Stage
        title="A rule for amara"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={known ? { tone: right === LINES.length ? "green" : "ink", text: `${right} of ${LINES.length} as you said` } : null}
        caption={<>{phase === "failed" && `${machineFailed} `}{known && !known.live ? "These answers were recorded on gull. " : ""}sudo is only asked. Nothing is run, and the rules on gull stay as they are.</>}
      >
        <div role="group" aria-label="Rule" className="grid gap-1.5 border-b-2 border-line p-3 sm:grid-cols-2 sm:px-4">
          {RULES.map(({ command: text }, i) => (
            <button
              key={text}
              type="button"
              aria-pressed={i === rule}
              onClick={() => pick(i)}
              className={cn(
                "flex items-center justify-between gap-2 rounded-md border-2 px-2.5 py-1.5 text-left font-mono text-[12.5px] leading-snug font-semibold [overflow-wrap:anywhere]",
                i === rule ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-2 hover:text-ink",
              )}
            >
              {text}
              {seen[i] && <Check className="size-4 shrink-0 text-green" strokeWidth={3} aria-label="asked" />}
            </button>
          ))}
        </div>
        <div className="grid gap-2.5 p-3 sm:px-4">
          <p className="rounded-md bg-sunken px-3 py-2 font-mono text-[13px] leading-5 [overflow-wrap:anywhere]">
            amara ALL=(root) NOPASSWD: <span className="inline-block font-bold">/usr/bin/{command}</span>
          </p>
          <p id="rule-match-lines" className="text-sm font-bold">{known ? "What sudo says to each line" : "Tick what sudo lets amara do with this rule"}</p>
          <ul aria-labelledby="rule-match-lines" className="grid gap-1.5">
            {LINES.map((line, i) => {
              const ticked = chosen.has(i);
              const yes = known?.says[i];
              const agreed = yes === ticked;
              return (
                <li key={line}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={ticked}
                    disabled={Boolean(known) || asking}
                    onClick={() => tick(i)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md border-2 px-2.5 py-1.5 text-left text-[13px]",
                      known ? (agreed ? "border-green bg-green-soft" : "border-red bg-red-soft") : ticked ? "border-accent" : "border-line hover:border-line-strong",
                    )}
                  >
                    <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-xs border-2", ticked ? "border-accent bg-accent text-on-accent" : "border-line-strong bg-surface")}>
                      {ticked && <Check className="size-3.5" strokeWidth={3.5} />}
                    </span>
                    <code className="min-w-0 flex-1 font-mono leading-snug [overflow-wrap:anywhere]">sudo {line}</code>
                    {known && (
                      <span className="shrink-0 text-right leading-tight font-bold">
                        <span className={agreed ? "text-green" : "text-red"}>{yes ? "Yes" : "No"}</span>
                        {!agreed && <span className="block text-xs font-semibold text-ink-2">you said {ticked ? "yes" : "no"}</span>}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {!known && (
            <Button variant="primary" size="sm" disabled={asking || busy} onClick={() => void ask()} className="justify-self-start">
              {asking ? <><LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />Asking</> : "Ask sudo"}
            </Button>
          )}
          <div role="status" className="grid gap-2 text-sm leading-snug empty:hidden">
            {known && <p>{why}</p>}
            {trouble && <p className="font-semibold text-red">{trouble}</p>}
          </div>
        </div>
        {known && (
          <form onSubmit={(event) => void askOwn(event)} className="grid gap-1.5 border-t-2 border-line p-3 sm:px-4">
            <label htmlFor="rule-match-own" className="text-sm font-bold">A line of your own, with this rule</label>
            <div className="flex gap-2">
              <input
                id="rule-match-own"
                value={own}
                onChange={(event) => setOwn(event.target.value)}
                placeholder="sudo systemctl"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                autoComplete="off"
                maxLength={200}
                className="min-w-0 flex-1 rounded-md border-2 border-line-strong bg-bg px-3 py-1.5 font-mono text-base sm:text-sm"
              />
              <Button type="submit" size="sm" disabled={!ready || asking || !own.trim()}>Ask</Button>
            </div>
            <p role="status" className="min-h-5 text-sm leading-snug [overflow-wrap:anywhere]">
              {heard ? <><strong className={heard.yes ? "text-green" : "text-red"}>{heard.yes ? "Yes" : "No"}</strong> to <code className="font-mono text-[13px]">sudo {heard.line}</code></> : !ready && "gull answers this once it is on."}
            </p>
          </form>
        )}
      </Stage>
    </div>
  );
}
