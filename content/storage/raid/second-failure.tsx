"use client";

import { useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { Stage } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { createRng } from "@/lib/sim";

/*
 * Disks in mirrored pairs. A disk that fails is replaced, so N disks with a yearly rate p give N p failures a year. Each of
 * them leaves one partner alone for T hours, and that one fails within them with p T / 8760. Both are averages, and the
 * product takes every disk to have nothing to do with the others. F-A61: 30,000 hours, 8,760 / 30,000 = 29.2 %. F-A64: 1.3 %.
 */
const YEAR = 8760;
const DISKS = [2, 4, 10, 20, 50, 100, 200, 500, 1000];
const RATES = [0.5, 1, 1.3, 2, 3, 5, 10, 20, 29.2];
const HOURS = [1, 6, 12, 28, 72, 168, 720, 2190, YEAR];
const spans = ["1 hour", "6 hours", "12 hours", "28 hours", "3 days", "a week", "a month", "3 months", "a year"];
const START = { disks: 0, rate: 2, hours: 3 };

const random = createRng(1988);
const moments = Array.from({ length: 300 }, () => random.next());

/** The numbers are only estimates, so two digits are enough. */
function rough(value: number): string {
  if (value >= 999_500) return `${Number((value / 1e6).toPrecision(2))} million`;
  return Number(value.toPrecision(2)).toLocaleString("en-GB");
}
function often(perYear: number): string {
  if (perYear >= 1.45) return `${rough(perYear)} times a year`;
  return perYear > 0.75 ? "about once a year" : `once in ${rough(1 / perYear)} years`;
}

function Answer({ what, value, sum }: { what: string; value: string; sum: string }) {
  return (
    <div className="grid content-start gap-1">
      <p className="text-sm font-semibold text-ink-2">{what}</p>
      <p className="tabular text-xl leading-tight font-bold">{value}</p>
      <p className="tabular text-sm leading-snug text-ink-2">{sum}</p>
    </div>
  );
}

/** How often a disk fails, and how often the other disk of its mirror fails before the new disk is complete. */
export function SecondFailure() {
  const [set, setSet] = useState(START);
  const disks = DISKS[set.disks];
  const rate = RATES[set.rate];
  const hours = HOURS[set.hours];
  const fail = (disks * rate) / 100;
  const both = (fail * rate * hours) / 100 / YEAR;

  const gate = useGate({ hint: "Change the settings until a mirror loses both disks once in 100 years or more often." });
  const reached = both >= 0.01;
  useEffect(() => {
    if (reached && !gate.passed) gate.pass();
  }, [reached, gate]);

  const shown = moments.slice(0, Math.round(fail));
  const slider = (key: keyof typeof START, label: string, list: readonly unknown[], text: string) => (
    <Slider label={label} value={set[key]} min={0} max={list.length - 1} step={1} format={() => text} onChange={(value) => setSet((old) => ({ ...old, [key]: value }))} />
  );

  return (
    <div data-enter-passthrough>
      <Stage
        title="How often does a mirror fail?"
        aspect="auto"
        backdrop="plain"
        onReset={() => setSet(START)}
        caption="The picture shows an example of one year. The calculation assumes that a failure of one disk has no influence on the other disks."
        readouts={
          <div role="status" className="grid gap-4 px-4 py-4 sm:grid-cols-2 sm:px-5">
            <Answer what="A disk fails" value={often(fail)} sum={`${disks.toLocaleString("en-GB")} disks × ${rate} % = ${Number(fail.toPrecision(2))} per year`} />
            <Answer
              what={disks > 2 ? "One of the mirrors loses both disks" : "The mirror loses both disks"}
              value={often(both)}
              sum={`${Number(fail.toPrecision(2))} × ${rate} % × ${hours.toLocaleString("en-GB")} of 8,760 h`}
            />
          </div>
        }
        controlColumns={1}
        controls={
          <>
            {slider("disks", "Number of disks", DISKS, disks.toLocaleString("en-GB"))}
            {slider("rate", "Disks that fail within a year", RATES, `${rate} %${rate === 1.3 ? " (2026)" : rate === 29.2 ? " (1988)" : ""}`)}
            {slider("hours", "Time until the new disk is complete", HOURS, spans[set.hours])}
          </>
        }
      >
        <div className="px-4 pt-4 pb-3 sm:px-5">
          <div role="img" aria-label={`A year in which ${shown.length} disks fail. After each failure, the other disk of the mirror is alone for ${spans[set.hours]}.`} className="relative h-16 overflow-hidden rounded-md bg-sunken">
            {shown.map((at, i) => (
              <span key={i} className="absolute inset-y-0 border-l-2 border-orange" style={{ left: `${at * 100}%`, width: `max(2px, ${(hours / YEAR) * 100}%)` }}>
                <span className="absolute inset-x-0 bottom-0 h-1/2 bg-red/40" />
              </span>
            ))}
            {shown.length === 0 && <span className="absolute inset-0 grid place-items-center px-3 text-center text-sm font-semibold text-ink-2">In most years, no disk fails</span>}
          </div>
          <div aria-hidden className="mt-1.5 grid grid-cols-4 text-[13px] font-semibold text-ink-3">
            {["January", "April", "July", "October"].map((month) => <span key={month}>{month}</span>)}
          </div>
          <p className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] font-semibold text-ink-2">
            <span className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 w-0.5 bg-orange" />A disk fails</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="h-2 w-4 bg-red/40" />The other disk is alone</span>
          </p>
        </div>
      </Stage>
    </div>
  );
}
