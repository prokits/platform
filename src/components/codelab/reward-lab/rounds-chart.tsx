"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { SearchRound } from "@/lib/python";
import { scoreText } from "@/lib/python/reward-verdict";
import { useLab } from "../controller";
import { type SearchController, bestLine, driven, keptOf } from "./controller";

/** Round numbers for an axis: 1, 2 or 5 times a power of ten apart, about `target` of them. */
function ticksOf(lo: number, hi: number, target: number): { at: number[]; label: (v: number) => string } {
  const raw = (hi - lo) / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = (raw / pow < 1.5 ? 1 : raw / pow < 3.5 ? 2 : raw / pow < 7.5 ? 5 : 10) * pow;
  const at: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) at.push(Math.abs(v) < step * 1e-6 ? 0 : v);
  const places = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return { at, label: (v) => (v < 0 ? "\u2212" : "") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places }) };
}

/** Where run `i` of a round sits across its column, −0.5 to 0.5: spread evenly, and the same every time. */
const aside = (i: number): number => ((i * 0.618034 + 0.31) % 1) - 0.5;

/** The marks of the chart, with their names. The same marks stand for the rovers in the picture. */
export function RoundsKey({ keep, pop, className }: { keep: number; pop: number; className?: string }) {
  const item = "inline-flex items-center gap-1.5 whitespace-nowrap";
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3.5 gap-y-0.5 text-xs font-semibold text-ink-3", className)} data-reward-key>
      <span className={item}>
        <span aria-hidden className="size-2 rounded-full bg-accent" />
        best {keep}
      </span>
      <span className={item}>
        <span aria-hidden className="size-2 rounded-full border-[1.5px] border-accent" />
        other {pop - keep}
      </span>
      <span className={item}>
        <svg aria-hidden viewBox="0 0 8 8" className="size-2 text-red">
          <path d="M1 1l6 6M1 7l6 -6" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        </svg>
        left the tape
      </span>
      <span className={item}>
        <span aria-hidden className="h-0.5 w-3.5 rounded-full bg-ink" />
        best so far
      </span>
    </div>
  );
}

/**
 * Ten columns of twenty dots: every dot is one run, at the height of its score. A round's dots come when its rovers have
 * stopped. Once the search is over a column can be pressed, to see that round's runs in the picture again.
 */
export function RoundsChart({ lab, rounds: total, keep, pop }: { lab: SearchController; rounds: number; keep: number; pop: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((was) => (was && was.width === width && was.height === height ? was : { width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const all = useLab(lab, (l) => l.rounds);
  // A round's dots are out as soon as its rovers have stopped, a moment before the next round starts.
  const count = useLab(lab, (l) => (l.searching && l.inView?.settled ? Math.max(l.seen, l.inView.round.round + 1) : l.seen));
  const look = useLab(lab, (l) => l.look);
  const over = useLab(lab, (l) => l.phase === "ended");
  const now = useLab(lab, (l) => (l.searching ? (l.inView?.round.round ?? 0) : -1));
  const rounds = all.slice(0, count);

  return (
    <div ref={box} className="absolute inset-0" data-reward-chart={rounds.length}>
      {size && size.width > 60 && size.height > 60 && (
        <Chart width={size.width} height={size.height} rounds={rounds} total={total} keep={keep} pop={pop} look={look} now={now} onLook={over && rounds.length > 0 ? (round) => lab.lookAt(round) : undefined} />
      )}
    </div>
  );
}

function Chart({ width, height, rounds, total, keep, pop, look, now, onLook }: { width: number; height: number; rounds: readonly SearchRound[]; total: number; keep: number; pop: number; look: number | null; now: number; onLook?: (round: number) => void }) {
  const scores = rounds.flatMap((round) => round.scores);
  let lo = scores.length > 0 ? Math.min(...scores) : 0;
  let hi = scores.length > 0 ? Math.max(...scores) : 1;
  if (hi - lo < 1e-9 * Math.max(1, Math.abs(hi))) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.07;
  const ticks = ticksOf(lo, hi, 3);
  const widest = scores.length > 0 ? Math.max(...ticks.at.map((v) => ticks.label(v).length)) : 3;
  const m = { left: 12 + widest * 6.7, right: 8, top: 22, bottom: 22 };
  const column = (width - m.left - m.right) / total;
  const bottom = height - m.bottom;
  const x = (round: number): number => m.left + column * (round + 0.5);
  const y = (score: number): number => bottom - ((score - (lo - pad)) / (hi - lo + 2 * pad)) * (bottom - m.top);
  const r = Math.max(2.75, Math.min(4, column * 0.11));
  const best = bestLine(rounds);
  const line = best.map((score, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(score).toFixed(1)}`).join("");
  const last = rounds.length - 1;

  return (
    <>
      {(look ?? now) >= 0 && <div aria-hidden className={cn("absolute rounded-sm", look !== null ? "bg-accent-soft" : "bg-sunken")} style={{ left: m.left + column * (look ?? now) + 1, width: column - 2, top: m.top - 6, bottom: 2 }} />}
      <svg width={width} height={height} className="absolute inset-0 block" role="img" aria-label={rounds.length > 0 ? `The score of each run, round by round. The best so far is ${scoreText(best[last])} after round ${rounds.length}.` : "The score of each run, round by round. Empty until a search has run."}>
        <text x={6} y={13} className="fill-ink-3 text-xs font-semibold">
          Score
        </text>
        {scores.length > 0 &&
          ticks.at.map((v) => (
            <g key={v}>
              <line x1={m.left} x2={width - m.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
              <text x={m.left - 7} y={y(v) + 4} textAnchor="end" className="tabular fill-ink-3 text-2xs font-semibold">
                {ticks.label(v)}
              </text>
            </g>
          ))}
        <line x1={m.left} x2={width - m.right} y1={bottom} y2={bottom} stroke="var(--line-strong)" strokeWidth={1.5} />
        {Array.from({ length: total }, (_, i) => (
          <text key={i} x={x(i)} y={height - 7} textAnchor="middle" className={cn("tabular text-2xs font-semibold", i === look ? "fill-(--accent-ink)" : "fill-ink-3")}>
            {i + 1}
          </text>
        ))}
        {rounds.length > 0 ? (
          <text x={6} y={height - 7} className="fill-ink-3 text-2xs font-semibold">
            {m.left > 44 ? "Round" : ""}
          </text>
        ) : (
          <text x={(m.left + width - m.right) / 2} y={(m.top + bottom) / 2 + 4} textAnchor="middle" className="fill-ink-3 text-[0.8125rem] font-medium">
            {width < 420 ? `${total} rounds of ${pop} runs. Each run is a dot.` : `A search is ${total} rounds of ${pop} runs. Each run is a dot here.`}
          </text>
        )}
        {best.length > 1 && <path d={line} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" data-reward-best-line />}
        {rounds.map((round) => {
          const kept = keptOf(round, keep);
          return (
            <g key={round.round} className={round.round === last && !onLook ? "fade-enter" : undefined} data-reward-dots={round.round + 1}>
              {round.scores.map((score, i) => {
                const cx = x(round.round) + aside(i) * column * 0.68;
                const cy = y(score);
                if (kept.has(i)) return <circle key={i} cx={cx} cy={cy} r={r} fill="var(--accent)" stroke="var(--surface)" strokeWidth={1} />;
                if (round.facts[i].left !== null) return <path key={i} d={`M${cx - r * 0.75} ${cy - r * 0.75}l${r * 1.5} ${r * 1.5}M${cx - r * 0.75} ${cy + r * 0.75}l${r * 1.5} ${-r * 1.5}`} stroke="var(--red)" strokeWidth={1.75} strokeLinecap="round" opacity={0.75} />;
                return <circle key={i} cx={cx} cy={cy} r={r - 0.5} fill="none" stroke="var(--accent)" strokeWidth={1.25} opacity={0.65} />;
              })}
            </g>
          );
        })}
      </svg>
      {onLook &&
        rounds.map((round, i) => {
          const five = driven(round, (run) => keptOf(round, keep).has(run));
          return (
            <button
              key={i}
              type="button"
              onClick={() => onLook(i)}
              aria-pressed={look === i}
              aria-label={`Round ${i + 1}: best score ${scoreText(Math.max(...round.scores))}, its best ${keep} drove ${five.metres.toFixed(1)} m on average. Show its runs.`}
              className="absolute cursor-pointer rounded-sm transition-colors duration-150 hover:bg-accent/10 active:bg-accent/20"
              style={{ left: m.left + column * i + 1, width: column - 2, top: m.top - 6, bottom: 2 }}
              data-reward-column={i + 1}
            />
          );
        })}
    </>
  );
}
