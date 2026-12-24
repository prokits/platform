import { cn } from "@/lib/cn";
import type { Arrow, Band, StateTone } from "./model";

/** The diagram is drawn at this width, px, whatever it sits in: its labels are words and must stay readable. */
export const DIAGRAM_WIDTH = 292;
const BOX_W = 124;
const BOX_H = 44;
const GAP = 44;
/** Arrows that do not go to the next state down run in lanes at the right, this far apart. */
const LANE_STEP = 12;
const LANE_INSET = 8;
const CORNER = 8;

const toneVar = (tone: StateTone): string => `var(--${tone})`;

type Laid =
  | { kind: "down"; index: number; x: number; y1: number; y2: number; labelTop: number }
  | { kind: "side"; index: number; lane: number; y1: number; y2: number }
  | { kind: "none"; index: number };

/** Where every arrow goes. States are stacked in order; an arrow to the next state down is a straight one. */
function layout(states: readonly string[], arrows: readonly Arrow[]): { laid: Laid[]; lanes: number; height: number } {
  const row = new Map(states.map((s, i) => [s, i]));
  const centre = (i: number): number => i * (BOX_H + GAP) + BOX_H / 2;
  const sides: { index: number; from: number; to: number }[] = [];
  const laid: Laid[] = arrows.map((arrow, index) => {
    const from = row.get(arrow.from);
    const to = row.get(arrow.to);
    if (from === undefined || to === undefined || from === to) return { kind: "none", index };
    if (to === from + 1) {
      const y1 = centre(from) + BOX_H / 2;
      return { kind: "down", index, x: BOX_W / 2, y1, y2: y1 + GAP, labelTop: y1 + GAP / 2 };
    }
    sides.push({ index, from, to });
    return { kind: "side", index, lane: 0, y1: 0, y2: 0 };
  });
  // Short arrows take the inner lanes, so a long one goes round them instead of across.
  const order = [...sides].sort((a, b) => Math.abs(a.from - a.to) - Math.abs(b.from - b.to));
  const leaving = new Map<number, number>();
  order.forEach((side, lane) => {
    const nth = leaving.get(side.from) ?? 0;
    leaving.set(side.from, nth + 1);
    laid[side.index] = { kind: "side", index: side.index, lane, y1: centre(side.from) + 10 - nth * 13, y2: centre(side.to) - 12 };
  });
  return { laid, lanes: order.length, height: states.length * BOX_H + (states.length - 1) * GAP };
}

/** How tall the diagram of this many states is, px: for a frame that has to make room for it before it is drawn. */
export const diagramHeight = (states: number): number => Math.max(0, states * BOX_H + (states - 1) * GAP);

const laneX = (lane: number, lanes: number): number => DIAGRAM_WIDTH - LANE_INSET - (lanes - 1 - lane) * LANE_STEP;

/** A path out of the right of one box, along a lane and back into the right of another, with rounded corners. */
function sidePath(y1: number, y2: number, x: number): string {
  const dir = y2 > y1 ? 1 : -1;
  const r = Math.min(CORNER, Math.abs(y2 - y1) / 2);
  return `M ${BOX_W} ${y1} H ${x - r} Q ${x} ${y1} ${x} ${y1 + dir * r} V ${y2 - dir * r} Q ${x} ${y2} ${x - r} ${y2} H ${BOX_W + 7}`;
}

const headDown = (x: number, y: number): string => `M ${x - 5} ${y - 8} L ${x} ${y - 1} L ${x + 5} ${y - 8} Z`;
const headLeft = (x: number, y: number): string => `M ${x + 8} ${y - 5} L ${x + 1} ${y} L ${x + 8} ${y + 5} Z`;

export type StateDiagramProps = {
  states: readonly string[];
  arrows: readonly Arrow[];
  tones: Readonly<Record<string, StateTone>>;
  /** The state in charge. Leave it out for a diagram with nothing lit. */
  current?: string | null;
  /** States that have been in charge at some time: their dots are filled. */
  visited?: ReadonlySet<string>;
  /** How many times each arrow has been taken, by index. */
  taken?: readonly number[];
  /** The arrow just taken and how far its flash has faded, 0 to 1. */
  flash?: { arrow: number; k: number } | null;
  className?: string;
};

/**
 * A state machine drawn as a ladder: one box a state, top to bottom, and an arrow for every rule. The state in
 * charge is filled with its colour. An arrow to the next state down is a straight one with its rule beside it;
 * any other leaves the right of its box, with its rule on it, and goes round to the box it leads to.
 */
export function StateDiagram({ states, arrows, tones, current = null, visited, taken, flash = null, className }: StateDiagramProps) {
  const { laid, lanes, height } = layout(states, arrows);
  const inner = lanes > 0 ? laneX(0, lanes) - 8 : DIAGRAM_WIDTH;
  const spoken = `A state machine with ${states.length} states: ${states.join(", ")}. ${arrows.map((a) => `From ${a.from} to ${a.to}: ${a.label}.`).join(" ")}${current ? ` The state in charge is ${current}.` : ""}`;

  return (
    <div className={cn("relative shrink-0", className)} style={{ width: DIAGRAM_WIDTH, height }} role="img" aria-label={spoken} data-machine-state={current ?? undefined}>
      <svg className="absolute inset-0 overflow-visible" width={DIAGRAM_WIDTH} height={height} aria-hidden>
        {laid.map((l) => {
          if (l.kind === "none") return null;
          const lit = flash?.arrow === l.index ? 1 - flash.k : 0;
          const used = (taken?.[l.index] ?? 0) > 0;
          const d = l.kind === "down" ? `M ${l.x} ${l.y1} V ${l.y2 - 7}` : sidePath(l.y1, l.y2, laneX(l.lane, lanes));
          const head = l.kind === "down" ? headDown(l.x, l.y2) : headLeft(BOX_W, l.y2);
          return (
            <g key={l.index} data-machine-arrow={l.index} data-taken={used ? "" : undefined}>
              <path d={d} fill="none" stroke={used ? "var(--ink-3)" : "var(--line-strong)"} strokeWidth={2} strokeLinecap="round" />
              <path d={head} fill={used ? "var(--ink-3)" : "var(--line-strong)"} />
              {lit > 0 && (
                <g opacity={lit}>
                  <path d={d} fill="none" stroke="var(--ink)" strokeWidth={3.5} strokeLinecap="round" />
                  <path d={head} fill="var(--ink)" stroke="var(--ink)" strokeWidth={1.5} strokeLinejoin="round" />
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {states.map((state, i) => {
        const on = state === current;
        const tone = tones[state] ?? "accent";
        return (
          <div
            key={state}
            className={cn(
              "absolute left-0 flex items-center gap-2 rounded-xl border-2 px-2.5 text-sm font-bold transition-colors duration-150 ease-out",
              on ? "text-bg" : "border-line-strong bg-surface text-ink-2",
            )}
            style={{ top: i * (BOX_H + GAP), width: BOX_W, height: BOX_H, ...(on ? { background: toneVar(tone), borderColor: toneVar(tone) } : null) }}
            data-machine-box={state}
            data-on={on ? "" : undefined}
          >
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full border-2"
              style={on ? { borderColor: "var(--bg)", background: "var(--bg)" } : { borderColor: toneVar(tone), background: visited?.has(state) ? toneVar(tone) : "transparent" }}
            />
            <span className="whitespace-nowrap">{state}</span>
          </div>
        );
      })}

      {laid.map((l) => {
        if (l.kind === "none") return null;
        const lit = flash?.arrow === l.index ? 1 - flash.k : 0;
        const ring = lit > 0 ? { boxShadow: `0 0 0 2px color-mix(in srgb, var(--ink) ${Math.round(lit * 100)}%, transparent)` } : null;
        const place =
          l.kind === "down"
            ? { left: l.x + 12, top: l.labelTop, maxWidth: inner - l.x - 12 }
            : { left: BOX_W + 12, top: l.y1, maxWidth: inner - BOX_W - 12 };
        return (
          <span
            key={l.index}
            aria-hidden
            className={cn("absolute -translate-y-1/2 rounded-md bg-surface px-1.5 py-0.5 text-xs font-semibold leading-tight", lit > 0 || (taken?.[l.index] ?? 0) > 0 ? "text-ink" : "text-ink-3")}
            style={{ ...place, ...ring }}
          >
            {arrows[l.index].label}
          </span>
        );
      })}
    </div>
  );
}

export type StateLaneProps = {
  bands: readonly Band[];
  tones: Readonly<Record<string, StateTone>>;
  /** The time now, s: where the last band ends. */
  time: number;
  /** The time the lane's full width stands for, s. */
  span: number;
  className?: string;
};

/** A run's states as bands of colour along a time line, in the colours of the diagram's boxes. */
export function StateLane({ bands, tones, time, span, className }: StateLaneProps) {
  // A ten-minute run gets a tick every two minutes: more would run into each other on a phone.
  const every = span <= 20 ? 5 : span <= 60 ? 10 : span <= 240 ? 30 : 120;
  const ticks = Array.from({ length: Math.floor(span / every) + 1 }, (_, i) => i * every);
  const pct = (t: number): string => `${(Math.min(span, Math.max(0, t)) / span) * 100}%`;
  return (
    <div className={className} data-machine-lane>
      <div className="relative h-4 overflow-hidden rounded-md bg-sunken" aria-hidden>
        {bands.map((band, i) => {
          const end = band.end ?? time;
          if (end <= band.start) return null;
          return <span key={i} className="absolute inset-y-0" style={{ left: pct(band.start), width: `max(1px, ${((Math.min(span, end) - band.start) / span) * 100}%)`, background: toneVar(tones[band.state] ?? "accent") }} />;
        })}
      </div>
      <div className="relative mt-1 h-4 text-2xs font-semibold tabular text-ink-3" aria-hidden>
        {ticks.map((t) => (
          <span key={t} className={cn("absolute top-0", t === 0 ? "" : t >= span ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: pct(t) }}>
            {t === 0 ? "0 s" : t}
          </span>
        ))}
      </div>
    </div>
  );
}
