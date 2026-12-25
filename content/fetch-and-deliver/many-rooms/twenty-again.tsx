"use client";

import { Check, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { BUILDING_SEEDS } from "@/lib/python/building-pool";
import { createRng } from "@/lib/sim";
import { sample } from "./draw";
import { LESSON_BUILDINGS, NOT_DELIVERED } from "./runs";

const SEED = 3;
/** Draws that fit in the picture. */
const MOST = 61;
/** 11 of 20, give or take 2. */
const FROM = 9;
const TO = 13;

const delivered = (building: number) => !NOT_DELIVERED.has(building);
const count = (buildings: readonly number[]) => buildings.filter(delivered).length;

/** The chart, px: a column for each count from 0 to 20. */
const W = 660;
const H = 190;
const FLOOR = 152;
const col = (k: number) => 30 + k * 30;

/** Step 3: the same twenty tiles, drawn again and again from the 136 buildings, and a dot for each count. */
export function TwentyAgain() {
  // Every draw is made beforehand: starting again gives the same ones.
  const all = useMemo(() => {
    const rng = createRng(SEED);
    return [LESSON_BUILDINGS, ...Array.from({ length: MOST - 1 }, () => sample(rng, BUILDING_SEEDS, 20).sort((a, b) => a - b))];
  }, []);
  const [made, setMade] = useState(1);
  const draws = all.slice(0, made);
  const now = draws[made - 1];
  const more = (n: number) => setMade((k) => Math.min(MOST, k + n));

  const counts = draws.map(count);
  const inside = counts.filter((k) => k >= FROM && k <= TO).length;
  const tallest = Math.max(...Array.from({ length: 21 }, (_, k) => counts.filter((one) => one === k).length));
  // Dots shrink a little once a column would grow out of the picture.
  const pitch = Math.min(17, (FLOOR - 30) / tallest);
  const r = Math.min(7.5, pitch * 0.46);
  const stacked = counts.map((k, i) => ({ k, high: counts.slice(0, i).filter((one) => one === k).length }));

  return (
    <Stage
      title={made === 1 ? "The lesson's twenty" : `Draw ${draws.length}`}
      status={{ tone: "ink", text: `${count(now)} of 20 delivered` }}
      aspect="auto"
      backdrop="plain"
      onReset={() => setMade(1)}
      controlColumns={2}
      controls={
        <>
          <Button variant="primary" onClick={() => more(1)} disabled={made >= MOST}>
            Draw another twenty
          </Button>
          <Button onClick={() => more(10)} disabled={made >= MOST}>
            Draw ten times
          </Button>
        </>
      }
    >
      <div className="px-3 pb-1 pt-3.5 sm:px-5">
        <ul key={draws.length} className="grid grid-cols-10 gap-1 sm:gap-1.5" aria-label="The buildings of this draw">
          {now.map((building) => {
            const good = delivered(building);
            return (
              <li key={building} className={cn("flex h-10 flex-col items-center justify-center gap-0.5 rounded-md sm:h-11", good ? "bg-green-soft" : "bg-red-soft")}>
                <span aria-hidden>{good ? <Check className="size-3.5 text-green" strokeWidth={3.25} /> : <X className="size-3.5 text-red" strokeWidth={3.25} />}</span>
                <span className="tabular text-[0.6875rem] font-semibold leading-none text-ink">{building}</span>
                <span className="sr-only">{good ? "delivered" : "not delivered"}</span>
              </li>
            );
          })}
        </ul>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 block w-full" role="img" aria-label={`${draws.length} draws of twenty. The counts run from ${Math.min(...counts)} to ${Math.max(...counts)}, and ${inside} of them lie from ${FROM} to ${TO}.`}>
          <rect x={col(FROM) - 15} y={6} width={(TO - FROM + 1) * 30} height={FLOOR - 6} rx={10} fill="var(--accent-soft)" />
          <line x1={14} x2={W - 14} y1={FLOOR} y2={FLOOR} stroke="var(--line-strong)" strokeWidth={2.5} strokeLinecap="round" />
          {Array.from({ length: 21 }, (_, k) => (
            <g key={k}>
              <line x1={col(k)} x2={col(k)} y1={FLOOR} y2={FLOOR + (k % 5 ? 4 : 8)} stroke="var(--line-strong)" strokeWidth={2} />
              {k % 5 === 0 && (
                <text x={col(k)} y={FLOOR + 32} textAnchor="middle" className="tabular fill-ink-2 text-[24px] font-semibold sm:text-[17px]">
                  {k}
                </text>
              )}
            </g>
          ))}
          {stacked.map(({ k, high }, i) => {
            const last = i === draws.length - 1;
            return <circle key={i} cx={col(k)} cy={FLOOR - 3 - pitch / 2 - high * pitch} r={last ? r - 0.5 : r} fill={i === 0 ? "var(--accent)" : "var(--ink-4)"} stroke={last ? "var(--ink)" : "none"} strokeWidth={2.5} />;
          })}
        </svg>
        <p className="tabular pb-3 pt-2 text-[0.8125rem] font-medium leading-snug text-ink-2">
          <span className="font-bold text-ink">How many of the 20 delivered.</span> A dot for each draw, and the blue one is the lesson&apos;s. The blue band is 11, give or take 2: {inside} of {draws.length} {draws.length === 1 ? "draw is" : "draws are"} in it.
        </p>
      </div>
    </Stage>
  );
}
