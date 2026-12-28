"use client";

import { type ReactNode, useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { agree, bits, dotted, number } from "@/components/linux/room/routes";
import { labControls } from "@/components/linux/room/shared";
import { Readout, Readouts, Stage } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";

const DESK = "10.20.0.3";
const START = { own: DESK, other: "10.20.0.2", length: 24 };
const CLOSE = "10.20.1.9";
const FAR = "10.20.77.9";

/** An address as four numbers, and under each its eight bits. */
function Address({ value, tone, label }: { value: number; tone: (bit: number) => string; label: string }) {
  const text = bits(value);
  return (
    <div role="img" aria-label={label} className="flex gap-1.5 font-mono font-semibold sm:gap-2.5">
      {dotted(value).split(".").map((part, group) => (
        <span key={group} className="grid flex-1 gap-0.5 text-center">
          <span className="text-sm leading-5 font-bold sm:text-base">{part}</span>
          <span className="flex text-[11px] leading-6 sm:text-sm sm:leading-6">
            {Array.from(text.slice(group * 8, group * 8 + 8), (bit, i) => (
              <span key={i} className={cn("flex-1", tone(group * 8 + i))}>{bit}</span>
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

function Field({ label, value, bad, onChange, children }: { label: string; value: string; bad: boolean; onChange: (value: string) => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <label className="flex items-center gap-2.5">
        <span className="w-14 text-sm font-bold">{label}</span>
        <input value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={bad || undefined} inputMode="decimal" maxLength={15}
          spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off"
          className={cn("w-40 rounded-md border-2 bg-bg px-2.5 py-1.5 font-mono text-base font-semibold", bad ? "border-red" : "border-line-strong")} />
      </label>
      {children}
    </div>
  );
}

/** Which bits of an address name the network, and whether another address is in the same one. */
export function Subnet() {
  const [set, setSet] = useState(START);
  const { length } = set;
  const own = number(set.own);
  const other = number(set.other);

  const same = own === undefined || other === undefined ? undefined : agree(own, other);
  const near = same !== undefined && same >= length;
  const longest = same === length;

  // The slider has to stay there: passing by on the way to another prefix is no answer. The nearer example is only one step
  // away from the start, so it does not count.
  const gate = useGate({ hint: `Choose ${FAR}, and move the slider to the longest prefix with which it is in the same network as desk (${DESK}).` });
  const found = longest && set.other.trim() !== CLOSE;
  useEffect(() => {
    if (!found || gate.passed) return;
    const timer = window.setTimeout(() => gate.pass(), 600);
    return () => window.clearTimeout(timer);
  }, [found, gate]);

  const size = 2 ** (32 - length);
  const first = own === undefined ? undefined : own - (own % size);
  const change = (part: Partial<typeof START>) => setSet((old) => ({ ...old, ...part }));

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Stage title="Same network?" aspect="auto" backdrop="plain" className={labControls} controlColumns={1}
        status={same === undefined ? null : near ? { tone: "green", text: "Yes" } : { tone: "red", text: "No" }}
        onReset={() => setSet(START)}
        caption="Under each number, you see its eight bits. From left to right, they stand for 128, 64, 32, 16, 8, 4, 2 and 1. For example, 77 is 64 + 8 + 4 + 1."
        readouts={
          // On a phone always in two rows, and room for the longest sentence above, so that the slider stays under the finger.
          <Readouts className="max-sm:grid max-sm:grid-cols-2">
            <Readout label="First address" value={first === undefined ? "?" : dotted(first)} />
            <Readout label="Last address" value={first === undefined ? "?" : dotted(first + size - 1)} />
            <Readout className="max-sm:col-span-2 max-sm:border-t max-sm:border-line" label="Room for computers" value={(size - 2).toLocaleString("en-GB")} />
          </Readouts>
        }
        controls={<Slider label="Prefix length" value={length} min={8} max={30} step={1} tone="accent" format={(n) => `/${n}`} onChange={(n) => change({ length: n })} />}>
        <div className="grid gap-3 p-3 sm:p-4">
          <Field label="desk" value={set.own} bad={own === undefined} onChange={(value) => change({ own: value })}>
            <span className="font-mono text-base font-bold text-accent">/{length}</span>
          </Field>
          {own !== undefined && (
            <div className="grid gap-1.5">
              <Address value={own} label={`${set.own}: ${length} bits for the network, ${32 - length} bits for the computer`}
                tone={(bit) => (bit < length ? "bg-accent-soft text-accent" : "bg-orange-soft text-orange")} />
              <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] font-semibold text-ink-2">
                <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-xs bg-accent" />Network part, {length} bits</span>
                <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-xs bg-orange" />Computer part, {32 - length} bits</span>
              </p>
            </div>
          )}
          <Field label="Other" value={set.other} bad={other === undefined} onChange={(value) => change({ other: value })}>
            <span role="group" aria-label="Examples" className="flex flex-wrap gap-1.5">
              {[START.other, CLOSE, FAR].map((address) => (
                <button key={address} type="button" aria-pressed={address === set.other} onClick={() => change({ other: address })}
                  className={cn("rounded-full border-2 px-2.5 font-mono text-[13px] font-bold", address === set.other ? "border-accent text-accent" : "border-line-strong text-ink-2 hover:text-ink")}>
                  {address}
                </button>
              ))}
            </span>
          </Field>
          {other !== undefined && own !== undefined && (
            <Address value={other} label={`${set.other}: ${near ? "all bits of the network part are the same" : `bit ${same! + 1} is different`}`}
              tone={(bit) => (bit >= length ? "text-ink-3" : bits(own)[bit] === bits(other)[bit] ? "bg-green-soft text-green" : "bg-red/20 text-red underline")} />
          )}
          <p role="status" className="min-h-[4.875rem] text-sm leading-snug sm:min-h-10">
            {same === undefined ? "An address has four numbers from 0 to 255, with dots between them."
              : longest ? <><strong>The first {length} bits are the same, but bit {length + 1} is different.</strong> So /{length} is the longest prefix with which these two addresses are in the same network.</>
              : near ? <><strong>The {length} bits of the network part are the same in both addresses.</strong> The bits after them may be different.</>
              : <><strong>Bit {same + 1} is different.</strong> With /{length}, this bit belongs to the network part, so the two addresses are in different networks.</>}
          </p>
        </div>
      </Stage>
    </div>
  );
}
