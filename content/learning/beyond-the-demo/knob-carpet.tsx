"use client";

import { useEffect } from "react";
import { usePrediction } from "@/components/robot/prediction";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { KNOBS } from "@/lib/learn/network";

/** Squares of 1 mm whose middles lie within 6 mm of one point: there are exactly 113 of them, one for each knob. */
const SQUARES = Array.from({ length: 169 }, (_, i) => ({ x: (i % 13) - 6, y: Math.floor(i / 13) - 6 })).filter(({ x, y }) => x * x + y * y <= 36);
/** A football pitch, m, and how much of its length 7 billion squares of 1 mm cover, m. */
const PITCH = { long: 105, wide: 68 };
const COVERED = 7e9 / 1e6 / PITCH.wide;

/** Step 1: every knob as a square of 1 mm. The small network's on a fingertip, drawn at once; the big one's when the learner has guessed. */
export function KnobCarpet() {
  const { phase, run, finish } = usePrediction();
  const shown = phase === "running" || phase === "done";
  useEffect(() => {
    if (phase !== "running") return;
    const timer = window.setTimeout(finish, 1500);
    return () => window.clearTimeout(timer);
  }, [phase, run, finish]);

  return (
    <div data-knob-carpet={shown ? "shown" : "hidden"} data-squares={SQUARES.length === KNOBS ? KNOBS : "wrong"}>
      <Stage title="One square millimetre for each knob" aspect="auto">
        <div className="grid gap-x-6 gap-y-5 px-4 py-4 sm:grid-cols-[1fr_1.5fr] sm:px-5 sm:py-5">
          <figure className="m-0 flex flex-col justify-between gap-2.5">
            <svg viewBox="0 0 31 30" className="mx-auto block w-full max-w-60 rounded-lg bg-surface" role="img" aria-label="A fingertip, much enlarged, with 113 small blue squares in a round patch on it.">
              <path d="M6.4 31C6.4 26.5 5.8 23 5.6 17C5.4 7.5 9 2.2 15.5 2.2S25.6 7.5 25.4 17C25.2 23 24.6 26.5 24.6 31z" fill="var(--crate-edge)" />
              <path d="M7.4 31C7.4 26.5 6.8 23 6.6 17C6.4 8.3 9.7 3 15.5 3S24.6 8.3 24.4 17C24.2 23 23.6 26.5 23.6 31z" fill="var(--crate)" />
              <path d="M8.2 24.6C12 26.3 19 26.3 22.8 24.6M9.5 26.6C13 27.8 18 27.8 21.5 26.6" fill="none" stroke="var(--crate-edge)" strokeWidth={0.55} strokeLinecap="round" />
              <g fill="var(--accent)">
                {SQUARES.map(({ x, y }) => (
                  <rect key={`${x} ${y}`} x={15.5 + x - 0.42} y={13.5 + y - 0.42} width={0.84} height={0.84} rx={0.12} />
                ))}
              </g>
            </svg>
            <Said title="The network of lesson 10.2" text="113 squares, on a fingertip" />
          </figure>
          <figure className="m-0 flex flex-col justify-between gap-2.5">
            <div className="relative">
              <svg viewBox="0 0 117 80" className={cn("block w-full transition-opacity duration-700 ease-(--ease-out)", shown ? "opacity-100" : "opacity-0")} role="img" aria-label={shown ? "A football pitch from above. Blue covers all of it but a strip 2 m wide at one end." : "Hidden until you have made your prediction."}>
                <Pitch />
              </svg>
              {!shown && <div className="absolute inset-0 grid place-items-center rounded-lg border-2 border-dashed border-line-strong px-4 text-center text-[0.9375rem] font-bold text-ink-2">How much ground?</div>}
            </div>
            <Said title="OpenVLA" text={shown ? "7 billion squares, on a football pitch" : "7 billion squares"} />
          </figure>
        </div>
      </Stage>
    </div>
  );
}

function Said({ title, text }: { title: string; text: string }) {
  return (
    <figcaption className="text-center text-[0.9375rem] leading-snug">
      <span className="block font-bold text-ink">{title}</span>
      <span className="text-ink-2">{text}</span>
    </figcaption>
  );
}

/** The pitch in metres, with 6 m of grass round it. */
function Pitch() {
  const { long, wide } = PITCH;
  const middle = wide / 2;
  return (
    <>
      <rect width={117} height={80} rx={3} fill="color-mix(in oklab, var(--green) 62%, var(--mat))" />
      <g transform="translate(6 6)">
        <rect width={COVERED} height={wide} fill="var(--accent)" />
        <g fill="none" stroke="var(--on-accent)" strokeWidth={0.7}>
          <rect width={long} height={wide} />
          <path d={`M${long / 2} 0V${wide}`} />
          <circle cx={long / 2} cy={middle} r={9.15} />
          {[0, 1].map((end) => (
            <g key={end} transform={end ? `translate(${long} 0) scale(-1 1)` : undefined}>
              <rect y={middle - 20.16} width={16.5} height={40.32} />
              <rect y={middle - 9.16} width={5.5} height={18.32} />
              <path d={`M16.5 ${middle - 7.3}A9.15 9.15 0 0 1 16.5 ${middle + 7.3}`} />
            </g>
          ))}
        </g>
      </g>
    </>
  );
}
