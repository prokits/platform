"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type Part = {
  id: string;
  name: string;
  /** One or two sentences on its job inside the servo. */
  does: string;
  /** Where its marker sits on the photo, as a percentage of the width and the height. */
  x: number;
  y: number;
};

const PARTS: Part[] = [
  { id: "motor", name: "Motor", does: "The silver can. It turns electricity into spin: fast, and weak.", x: 34.5, y: 55 },
  {
    id: "gears",
    name: "Gears",
    does: "Four white gears in a row. They trade the motor's speed for torque. The last one carries the output shaft, where the horn fits.",
    x: 76,
    y: 84,
  },
  {
    id: "potentiometer",
    name: "Potentiometer",
    does: "The brown disc with a brass shaft. It is the position sensor: it turns with the output shaft and reports the angle as a voltage.",
    x: 17,
    y: 52,
  },
  {
    id: "board",
    name: "Control board",
    does: "The green board with a chip. It compares the angle asked for with the angle measured, and drives the motor to close the gap.",
    x: 27,
    y: 89,
  },
];

/** Where the photo came from: a Wikimedia Commons file page. The picture is cropped from it. */
const SOURCE = "https://commons.wikimedia.org/wiki/File:SERV-05-ST_TEARDOWN_03_(14335250591).jpg";

/**
 * A photo of a hobby servo taken apart, with a numbered marker on each of its four working parts.
 * Tap a marker, or a name under the photo, to pick the part out and read what it does.
 */
export function ServoParts() {
  const [picked, setPicked] = useState<string | null>(null);
  const part = PARTS.find((p) => p.id === picked);

  return (
    <figure className="not-prose mx-auto my-0 w-full" data-servo-parts data-picked={picked ?? ""}>
      <div className="relative overflow-hidden rounded-xl border-2 border-line bg-sunken">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/media/making-things-move/servos/servo-teardown.webp"
          alt="A hobby servo taken apart and laid out on brown paper. On the left, a small green circuit board with its three-wire lead, a brown potentiometer with a brass shaft, and a silver motor. Along the top, the three pieces of the black case. Along the bottom right, four white plastic gears in a row."
          width={1440}
          height={660}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
        {PARTS.map((p, i) => {
          const on = p.id === picked;
          return (
            <button
              key={p.id}
              type="button"
              aria-label={`${i + 1}, ${p.name}`}
              aria-pressed={on}
              onClick={() => setPicked(p.id)}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              className={cn(
                "absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[0.75rem] font-bold leading-none sm:size-8 sm:text-[0.9375rem] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                on ? "z-10 scale-125 border-on-accent bg-accent text-on-accent" : "border-line-strong bg-surface text-ink",
                picked && !on && "opacity-70",
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PARTS.map((p, i) => {
          const on = p.id === picked;
          return (
            <button
              key={p.id}
              type="button"
              data-servo-part={p.id}
              aria-pressed={on}
              onClick={() => setPicked(p.id)}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-lg border-2 px-3 py-2 text-left text-[0.9375rem] font-semibold leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                on ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface text-ink-2",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-[0.8125rem] font-bold leading-none",
                  on ? "bg-accent text-on-accent" : "bg-sunken text-ink-2",
                )}
              >
                {i + 1}
              </span>
              {p.name}
            </button>
          );
        })}
      </div>

      <p aria-live="polite" className="mt-3 min-h-[4.5em] px-1 text-[1.0625rem] leading-relaxed text-ink-2 sm:min-h-[3em]">
        {part ? (
          <>
            <strong className="font-bold text-ink">{part.name}.</strong> {part.does}
          </>
        ) : (
          "Tap a part to see what it does."
        )}
      </p>

      <figcaption className="px-1 text-sm leading-snug text-ink-4">
        Photo: oomlout, CC BY-SA 2.0, cropped. Source:{" "}
        <a href={SOURCE} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink-2">
          Wikimedia Commons
        </a>
      </figcaption>
    </figure>
  );
}
