"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { EventKind } from "./events";

export type TimelineCard = { date: string; written: string; kind: EventKind; title: string; text: string; href?: string; at: number };

const KINDS: Record<EventKind, { name: string; dot: string; stroke: string }> = {
  release: { name: "Releases", dot: "bg-accent", stroke: "var(--accent)" },
  post: { name: "Posts", dot: "bg-violet", stroke: "var(--violet)" },
  document: { name: "Documents", dot: "bg-cyan", stroke: "var(--cyan)" },
  company: { name: "Companies", dot: "bg-orange", stroke: "var(--orange)" },
  court: { name: "Courts", dot: "bg-green", stroke: "var(--green)" },
  licence: { name: "Licence", dot: "bg-pink", stroke: "var(--pink)" },
};

/**
 * The cards are rows of one height, and the line beside them is as tall as all of them together. So where a card stands
 * and where its date falls are both fractions of that height, and nothing has to be measured.
 */
export function TimelineView({ title, cards, years, breaks }: { title: string; cards: TimelineCard[]; years: { year: number; at: number }[]; breaks: { from: number; to: number }[] }) {
  const [only, setOnly] = useState<EventKind | null>(null);
  const [near, setNear] = useState<number | null>(null);
  const kinds = (Object.keys(KINDS) as EventKind[]).filter((kind) => cards.some((card) => card.kind === kind));

  return (
    <figure className="not-prose" aria-label={title}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <p className="display-sm text-xl">{title}</p>
        {kinds.length > 1 && (
          <div className="flex flex-wrap gap-2 sm:ml-auto" role="group" aria-label="Show only">
            {kinds.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={only === kind}
                onClick={() => setOnly(only === kind ? null : kind)}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full border-2 px-3.5 text-sm font-bold transition-colors duration-150",
                  only === kind ? "border-ink bg-ink text-bg" : "border-line text-ink-2 hover:border-line-strong hover:text-ink",
                )}
              >
                <span className={cn("size-2.5 rounded-full", KINDS[kind].dot)} aria-hidden />
                {KINDS[kind].name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)]">
        <div className="relative" aria-hidden>
          <span className="absolute inset-y-0 left-11 w-1 rounded-full bg-line" />
          {/* where years are left out, the line is dotted */}
          {breaks.map(({ from, to }) => (
            <span key={from} className="absolute left-11 w-1 border-l-4 border-dotted border-line-strong bg-bg" style={{ top: `calc(${from * 100}% + 0.75rem)`, bottom: `calc(${(1 - to) * 100}% + 0.75rem)` }} />
          ))}
          {years.map(({ year, at }) => (
            <span key={year} className="absolute left-0 flex w-12 -translate-y-1/2 items-center" style={{ top: `${at * 100}%` }}>
              <span className="tabular text-sm font-bold text-ink-3">{year}</span>
              <span className="ml-auto h-1 w-2.5 rounded-full bg-line-strong" />
            </span>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-y-0 right-0 left-[2.875rem] h-full w-[calc(100%-2.875rem)] overflow-visible">
            {cards.map((card, i) => {
              const from = card.at * 100;
              const to = ((i + 0.5) / cards.length) * 100;
              const lit = near === i || only === card.kind;
              return (
                <path
                  key={card.title}
                  d={`M0 ${from} L86 ${to} H100`}
                  strokeLinejoin="round"
                  fill="none"
                  stroke={lit ? KINDS[card.kind].stroke : "var(--line-strong)"}
                  strokeWidth={lit ? 3 : 2}
                  vectorEffect="non-scaling-stroke"
                  className="transition-[stroke] duration-150"
                />
              );
            })}
          </svg>
          {cards.map((card) => (
            <span key={card.title} className={cn("absolute left-[2.875rem] size-3 -translate-1/2 rounded-full ring-2 ring-bg", KINDS[card.kind].dot)} style={{ top: `${card.at * 100}%` }} />
          ))}
        </div>

        <ol className="grid auto-rows-fr">
          {cards.map((card, i) => {
            const faded = only !== null && only !== card.kind;
            return (
              <li key={card.title} className={cn("py-1.5 transition-opacity duration-150", faded && "opacity-35")} onPointerEnter={() => setNear(i)} onPointerLeave={() => setNear(null)}>
                <Card card={card} lit={near === i} onFocus={(on) => setNear(on ? i : null)} />
              </li>
            );
          })}
        </ol>
      </div>
    </figure>
  );
}

function Card({ card, lit, onFocus }: { card: TimelineCard; lit: boolean; onFocus: (on: boolean) => void }) {
  const className = cn("flex h-full flex-col justify-center rounded-lg px-4 py-2.5 transition-colors duration-150 sm:px-5", lit && card.href ? "bg-accent-soft" : "bg-sunken");
  const body = (
    <>
      <span className="flex items-center gap-2 text-sm font-semibold text-ink-3">
        <span className={cn("size-2 shrink-0 rounded-full", KINDS[card.kind].dot)} aria-hidden />
        <time dateTime={card.date}>{card.written}</time>
      </span>
      <span className="mt-0.5 text-[1.0625rem] font-bold leading-snug">{card.title}</span>
      <span className="mt-0.5 text-[0.9375rem] leading-snug text-ink-2 text-pretty">{card.text}</span>
    </>
  );
  if (!card.href) return <div className={className}>{body}</div>;
  return (
    <Link href={card.href} className={className} onFocus={() => onFocus(true)} onBlur={() => onFocus(false)}>
      {body}
    </Link>
  );
}
