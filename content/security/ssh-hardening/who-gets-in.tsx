"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { Gate, labControls, machineFailed, useReading } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { ASK, login, type Method, onlyTheKey, parse, RECORDED } from "./logins";

const METHODS: { method: Method; label: string }[] = [
  { method: "key", label: "with a key" },
  { method: "password", label: "with a password" },
];

/** One login over SSH as the questions that gull asks about it, answered from its settings and files as they are now. */
export function WhoGetsIn({ gate = false }: { gate?: boolean }) {
  const { phase } = useMachine();
  const { ref, latest } = useReading(ASK, "", "poll", 3000);
  const [name, setName] = useState("pat");
  const [method, setMethod] = useState<Method>("key");
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());

  const live = latest && parse(latest.text);
  const reading = live || parse(RECORDED)!;
  const account = reading.accounts.find((one) => one.name === name) ?? reading.accounts[0];
  const { answers, stops, hears } = login(account, method, reading);

  // Where a list is in force already, a missing key is never the only thing. Then looking at four logins is enough.
  const all = reading.accounts.flatMap((one) => METHODS.map((way) => ({ id: `${one.name} ${way.method}`, found: onlyTheKey(login(one, way.method, reading)) })));
  const found = all.filter(({ id, found }) => found && seen.has(id)).length;
  const done = all.filter(({ found }) => found).length < 2 ? seen.size >= 4 : found >= 2;

  function look(nextName: string, nextMethod: Method) {
    setName(nextName);
    setMethod(nextMethod);
    setSeen((old) => new Set(old).add(`${nextName} ${nextMethod}`));
  }

  const choice = (on: boolean) =>
    cn(
      "rounded-md border-2 px-2.5 py-1 text-[13px] font-semibold",
      on ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-2 hover:text-ink",
    );

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      {gate && <Gate done={done} hint="Find two logins that are only stopped by question 3." />}
      <Stage
        title="A login from desk"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={reading.error ? null : stops < 0 ? { tone: "accent", text: "Login works" } : { tone: "ink", text: `Stopped by question ${stops + 1}` }}
        caption={
          <>
            {phase === "failed" && `${machineFailed} `}
            {live ? "The answers come from the settings and files of gull, and they are updated every few seconds. The page does not really log in." : "This is a recorded example. When the machine has started, you see the answers for your own gull."}
          </>
        }
      >
        <div className="grid gap-2 border-b-2 border-line p-3 sm:px-4">
          <div role="group" aria-label="Account" className="flex flex-wrap gap-1.5">
            {reading.accounts.map((one) => (
              <button key={one.name} type="button" aria-pressed={one === account} onClick={() => look(one.name, method)} className={cn(choice(one === account), "font-mono")}>
                {one.name}
              </button>
            ))}
          </div>
          <div role="group" aria-label="How" className="flex flex-wrap gap-1.5">
            {METHODS.map((way) => (
              <button key={way.method} type="button" aria-pressed={way.method === method} onClick={() => look(account.name, way.method)} className={choice(way.method === method)}>
                {way.label}
              </button>
            ))}
          </div>
        </div>
        {reading.error ? (
          <p className="p-3 text-sm leading-snug [overflow-wrap:anywhere] sm:px-4">
            <strong className="text-red">There is a mistake in the settings of the SSH server.</strong> The message is: <code className="font-mono text-[13px]">{reading.error}</code>
          </p>
        ) : (
          <>
            <ol className="grid gap-1.5 p-3 sm:px-4">
              {answers.map(({ question, yes, source, says, note }, i) => {
                const after = stops >= 0 && i > stops;
                return (
                  <li
                    key={i}
                    className={cn(
                      "flex gap-2.5 rounded-md border-2 px-2.5 py-1.5",
                      i === stops ? "border-red bg-red-soft" : after ? "border-dashed border-line" : "border-line",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2",
                        after ? "border-line-strong text-ink-2" : yes ? "border-green bg-green-soft text-green" : "border-red text-red",
                      )}
                    >
                      {yes ? <Check className="size-3" strokeWidth={4} /> : <X className="size-3" strokeWidth={4} />}
                    </span>
                    <div className="grid min-w-0 flex-1 gap-0.5 text-[13px] leading-snug">
                      <p>
                        <span className="font-bold">{i + 1}. {question}</span>{" "}
                        <strong className={after ? "text-ink-2" : yes ? "text-green" : "text-red"}>{yes ? "Yes" : "No"}</strong>
                        {after && <span className="text-ink-2">{yes ? ", but the login has already failed" : ", so this would stop the login too"}</span>}
                      </p>
                      <p className="[overflow-wrap:anywhere] text-ink-2">
                        <code className="font-mono text-[12.5px] font-semibold text-ink">{says}</code> <span className="whitespace-nowrap">({source})</span>
                        {note && <span className="block">{note}</span>}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div role="status" className="grid gap-1 border-t-2 border-line p-3 text-sm sm:px-4">
              <p className="font-bold">{stops < 0 ? "desk shows the prompt of gull" : "desk shows this message"}</p>
              <p className="rounded-md bg-sunken px-3 py-2 font-mono text-[12.5px] leading-snug [overflow-wrap:anywhere]">{hears}</p>
              {reading.unread && (
                <p className="leading-snug font-semibold">
                  These are the settings in the files. But the file <code className="font-mono text-[13px] [overflow-wrap:anywhere]">{reading.unread}</code> has changed, and the running SSH server has not read it yet.
                </p>
              )}
            </div>
          </>
        )}
      </Stage>
    </div>
  );
}
