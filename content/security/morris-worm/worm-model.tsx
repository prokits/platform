"use client";

import { useMemo, useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { count, FULL, MACHINES, outbreak, pretends, ROUNDS } from "./worm";

const choices = [
  { value: "0", label: "Never" },
  { value: "50", label: "1 in 50" },
  { value: "7", label: "1 in 7" },
  { value: "1", label: "Always" },
];

const look = (copies: number) =>
  copies === 0
    ? "bg-[var(--stage-dot)] [--edge:transparent]"
    : copies >= FULL
      ? "bg-red text-bg [--edge:var(--red-edge)]"
      : copies >= 5
        ? "bg-violet text-bg [--edge:color-mix(in_srgb,var(--violet)_65%,black)]"
        : "bg-accent text-on-accent [--edge:var(--accent-edge)]";

const key = [
  { copies: 1, text: "1 to 4 copies" },
  { copies: 5, text: `5 to ${FULL - 1}` },
  { copies: FULL, text: `${FULL} copies, cannot work any more` },
];

/** How a guess about one number decides between a worm that nobody notices and a network that stands still. */
export function WormModel() {
  const [every, setEvery] = useState("7");
  const [taught, setTaught] = useState(false);
  const [round, setRound] = useState(0);
  const rounds = useMemo(() => outbreak(Number(every), taught), [every, taught]);
  const copies = rounds[round];
  const { infected, full, copies: all } = count(copies);

  return (
    <figure className="not-prose mx-auto max-w-[530px] text-sm text-ink">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="grid gap-3 px-4 pt-4 pb-2 sm:px-5">
          <div>
            <p className="mb-1.5 font-bold" id="worm-anyway">A computer answers yes. Does the worm copy itself anyway?</p>
            <Segmented aria-label="A computer answers yes. Does the worm copy itself anyway?" value={every} onChange={setEvery} options={choices} className="flex w-full [&_button]:h-10 [&_button]:flex-1 [&_button]:px-1" />
          </div>
          <Switch label="Ten computers always answer yes" checked={taught} onChange={setTaught} />
          <Slider label="Round" value={round} onChange={setRound} min={0} max={ROUNDS} step={1} tone="accent" format={(n) => `${n} of ${ROUNDS}`} />
        </div>
        <div className="border-y-2 border-line bg-stage px-3 py-4 sm:px-5">
          <div className="grid grid-cols-10 gap-x-1.5 gap-y-2 sm:grid-cols-12" aria-hidden>
            {copies.map((n, machine) => (
              <span
                key={machine}
                className={cn(
                  "tabular grid h-8 place-items-center rounded-sm text-[0.8125rem] font-bold shadow-[0_3px_0_var(--edge)]",
                  look(n),
                  taught && pretends(machine) && "outline-2 outline-offset-2 outline-ink outline-dashed",
                )}
              >
                {n || ""}
              </span>
            ))}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[0.8125rem] font-semibold">
            {key.map(({ copies: n, text }) => (
              <li key={n} className="flex items-center gap-1.5"><span className={cn("size-3.5 rounded-xs", look(n))} aria-hidden />{text}</li>
            ))}
            {taught && <li className="flex items-center gap-1.5"><span className="size-3 rounded-xs outline-2 outline-ink outline-dashed" aria-hidden />always answers yes</li>}
          </ul>
        </div>
        <dl role="status" className="grid grid-cols-3 divide-x-2 divide-line text-center">
          {[
            ["Infected", `${infected} of ${MACHINES}`],
            ["Copies", all.toLocaleString("en-GB")],
            ["Cannot work", String(full)],
          ].map(([name, value]) => (
            <div key={name} className="px-1 py-3">
              <dt className="text-[0.8125rem] font-semibold text-ink-2">{name}</dt>
              <dd className="tabular mt-0.5 text-lg font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <figcaption className="mt-2.5 px-1 leading-snug text-ink-3">
        This is a simple model with invented numbers. In each round, every copy asks one computer, which is chosen by chance. With {FULL} copies, a computer is so busy that it cannot do anything else.
      </figcaption>
    </figure>
  );
}
