"use client";

import { type CSSProperties, Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { cn } from "@/lib/cn";
import { type Arrow, type Band, type Mark, bandsOf, beside, columnsClear, lineEnds, place, readMarks } from "./annotate";

const TONES = {
  accent: { band: "bg-accent-soft", solid: "bg-accent text-on-accent", dot: "bg-accent", line: "text-accent" },
  orange: { band: "bg-orange-soft", solid: "bg-orange text-bg", dot: "bg-orange", line: "text-orange" },
  green: { band: "bg-green-soft", solid: "bg-green text-bg", dot: "bg-green", line: "text-green" },
  violet: { band: "bg-violet-soft", solid: "bg-violet text-bg", dot: "bg-violet", line: "text-violet" },
  cyan: { band: "bg-cyan-soft", solid: "bg-cyan text-bg", dot: "bg-cyan", line: "text-cyan" },
  pink: { band: "bg-pink-soft", solid: "bg-pink text-bg", dot: "bg-pink", line: "text-pink" },
} as const;
const ORDER = Object.keys(TONES) as (keyof typeof TONES)[];

export type OutputPart = {
  /** One to three words, written beside the arrow. */
  label: string;
  /** What this part tells you, in full sentences. Words between backticks are set as code. */
  note?: string;
  tone?: keyof typeof TONES;
};

type Drawn = { arrows: Arrow[]; height: number; numbers: boolean };
type Beside = { arrows: Arrow[]; size: number };

export type AnnotatedOutputProps = {
  /** The command that printed it, shown above with its prompt. */
  command?: string;
  prompt?: string;
  /**
   * The output, copied from the machine, with each part between guillemets after its key: `«size:4096» «name:api.d»`.
   * Take the spaces in front of a right-aligned number in as well. Parts with one key on lines that follow each other
   * become one column.
   */
  output: string;
  /** What each key stands for, in the order of the notes. */
  parts: Record<string, OutputPart>;
  caption?: string;
};

/** Plex Mono: every character is 0.6 of the font size wide. */
const ADVANCE = 0.6;
const LINE = 1.75;
/** Below this size in pixels a single line is numbered and wraps, and a table scrolls sideways. */
const SMALLEST = 9.5;

/**
 * Output from a terminal with its parts coloured, an arrow from a name to each of them, and what each one means below.
 * For output a reader sees for the first time: the columns of `ls -l`, an error message, a line of a log.
 *
 * Where nothing stands under a part, its name is written below with an arrow, or its number if there is no room for the
 * names. Where each part ends a line of its own, the names are written beside the lines. Otherwise, and where a line is
 * too long for the screen, the numbers stand in front of the lines.
 */
export function AnnotatedOutput({ command, prompt = "learner@gull:~$", output, parts, caption }: AnnotatedOutputProps) {
  const { lines, marks: found } = useMemo(() => readMarks(output), [output]);
  const bands = useMemo(() => bandsOf(found), [found]);
  const names = Object.keys(parts);
  if (process.env.NODE_ENV !== "production") {
    const missing = [...names.filter((name) => !bands.some((band) => band.name === name)).map((name) => `"${name}" is not in the output`), ...bands.filter((band) => !parts[band.name]).map((band) => `"${band.name}" is not in the parts`)];
    if (missing.length) throw new Error(`<AnnotatedOutput>: ${missing.join(", ")}`);
  }
  const tone = (name: string) => TONES[parts[name]?.tone ?? ORDER[names.indexOf(name) % ORDER.length]];

  const cols = Math.max(...lines.map((line) => line.length));
  const arrows = columnsClear(lines, bands);
  const ends = useMemo(() => (arrows ? null : lineEnds(lines, bands)), [arrows, lines, bands]);
  const box = useRef<HTMLDivElement>(null);
  const widths = useRef<Record<string, number>>({});
  const [drawn, setDrawn] = useState<Drawn | "lines" | null>(null);
  // null until it has been measured, false when the names do not fit.
  const [side, setSide] = useState<Beside | false | null>(null);
  const [hot, setHot] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !(arrows || ends)) return;
    const measure = () => {
      const width = el.clientWidth;
      if (width === 0) return;
      const size = Math.min(15, width / (cols * ADVANCE));
      for (const label of el.querySelectorAll<HTMLElement>("[data-label]")) widths.current[label.dataset.label!] = label.offsetWidth;
      if (ends) return setSide(beside(ends, cols, widths.current, width, LINE, ADVANCE) ?? false);
      if (size < SMALLEST && new Set(found.map((mark) => mark.row)).size === 1) return setDrawn("lines");
      const step = Math.max(size, SMALLEST) * ADVANCE;
      const room = Math.max(width, cols * step);
      const wanted = [...new Map(bands.map((band) => [band.name, band])).values()].map((band) => ({ name: band.name, x: ((band.from + band.to) / 2) * step, width: widths.current[band.name] ?? 0 }));
      const named = place(wanted, room);
      const spots = named ?? place(wanted.map((one) => ({ ...one, width: 20 })), room);
      setDrawn(spots ? { ...spots, numbers: !named } : "lines");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    void document.fonts.ready.then(measure);
    return () => observer.disconnect();
  }, [arrows, ends, bands, cols, found]);

  const behind = ends !== null && side !== false;
  const inFront = !behind && (!arrows || drawn === "lines");
  const layout = behind ? (side ? { ...side, height: 0, numbers: false } : null) : drawn === "lines" ? null : drawn;
  const numbered = inFront || (layout?.numbers ?? false);
  const faded = (name: string) => cn("transition-opacity duration-150", hot && hot !== name && "opacity-30");
  const point = (name: string) => ({
    onPointerEnter: (event: React.PointerEvent) => event.pointerType === "mouse" && setHot(name),
    onPointerLeave: () => setHot(null),
  });
  const notes = names.filter((name) => numbered || parts[name].note);

  return (
    <figure className="not-prose overflow-hidden rounded-xl border-2 border-line bg-surface" data-annotated>
      <div className="px-5 pt-5 pb-5 sm:px-6">
        {command && (
          <p className="mb-2 font-mono text-[0.875rem] leading-[1.7] wrap-anywhere">
            <span className="text-ink-3 select-none">{prompt} </span>
            <span className="font-semibold">
              {/* A line may end between two words, but not after the hyphen of an option. */}
              {command.split(" ").map((word, i) => <Fragment key={i}>{i > 0 && " "}<span className="inline-block max-w-full">{word}</span></Fragment>)}
            </span>
          </p>
        )}
        <div ref={box} className="@container">
          {inFront ? (
            <Numbered lines={lines} found={found} names={names} tone={tone} faded={faded} point={point} />
          ) : (
            <div className="-mx-1 overflow-x-auto overflow-y-hidden px-1" tabIndex={behind ? undefined : 0}>
              <div className="relative">
                <pre
                  data-text
                  className="relative font-mono whitespace-pre text-ink-3"
                  style={{ fontSize: side ? side.size : behind ? 14 : `clamp(${SMALLEST}px, calc(100cqw / ${(cols * ADVANCE).toFixed(1)}), 15px)`, lineHeight: LINE, height: `${lines.length * LINE}em` }}
                >
                  {bands.map((band) => (
                    <span key={`${band.name} ${band.top} ${band.from}`} aria-hidden className={cn("absolute rounded-[0.3em]", tone(band.name).band, faded(band.name))} style={bandStyle(band, bands)} {...point(band.name)} />
                  ))}
                  <code className="pointer-events-none relative">
                    {lines.map((line, row) => (
                      <span key={row}>
                        {split(line, found.filter((mark) => mark.row === row)).map((piece, i) => (
                          <span key={i} className={piece.name ? "font-medium text-ink" : undefined}>
                            {piece.text}
                          </span>
                        ))}
                        {row < lines.length - 1 && "\n"}
                      </span>
                    ))}
                  </code>
                </pre>
                <div aria-hidden className={cn(behind ? "pointer-events-none absolute inset-0" : "relative", !layout && "invisible")} style={behind ? undefined : { height: layout?.height ?? "6rem" }}>
                  <svg className="absolute inset-0 size-full overflow-visible" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    {layout?.arrows.map((arrow, i) => (
                      <g key={arrow.name} className={cn(tone(arrow.name).line, faded(arrow.name))}>
                        <path d={arrow.line} pathLength={1} className="pen" style={{ "--pen": i } as CSSProperties} />
                        <path d={arrow.head} pathLength={1} className="pen" style={{ "--pen": i + 3 } as CSSProperties} />
                      </g>
                    ))}
                  </svg>
                  {names.map((name) => {
                    const arrow = layout?.arrows.find((one) => one.name === name);
                    return (
                      <span
                        key={name}
                        data-label={name}
                        className={cn("font-hand pointer-events-auto absolute top-0 left-0 text-base leading-6 font-semibold whitespace-nowrap", tone(name).line, faded(name), layout?.numbers && "invisible")}
                        style={arrow ? { transform: `translate(${arrow.left}px, ${arrow.top}px)` } : undefined}
                        {...point(name)}
                      >
                        {parts[name].label}
                      </span>
                    );
                  })}
                  {layout?.numbers &&
                    layout.arrows.map((arrow) => (
                      <span key={arrow.name} className="absolute top-0 left-0 flex" style={{ transform: `translate(${arrow.left}px, ${arrow.top + 2}px)` }}>
                        <Badge n={names.indexOf(arrow.name) + 1} className={cn(tone(arrow.name).solid, faded(arrow.name))} />
                      </span>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {notes.length > 0 && (
        <dl className="grid gap-x-5 gap-y-2.5 border-t-2 border-line px-5 py-4 text-[0.9375rem] leading-relaxed sm:grid-cols-[max-content_1fr] sm:px-6">
          {notes.map((name) => (
            <div key={name} className="contents" {...point(name)}>
              <dt className={cn("flex items-center gap-2 self-start font-bold", faded(name))}>
                {numbered ? <Badge n={names.indexOf(name) + 1} className={tone(name).solid} /> : <span aria-hidden className={cn("size-2.5 rounded-full", tone(name).dot)} />}
                {parts[name].label}
              </dt>
              <dd className={cn("text-ink-2", numbered ? "max-sm:-mt-2 max-sm:pl-7" : "max-sm:-mt-2 max-sm:pl-[1.125rem]", faded(name))}>{parts[name].note && <CodeText text={parts[name].note} />}</dd>
            </div>
          ))}
        </dl>
      )}
      {caption && <figcaption className="border-t-2 border-line px-5 py-3 text-sm text-ink-3 sm:px-6">{caption}</figcaption>}
    </figure>
  );
}

/** A little wider than its text, unless the next part begins right there. */
function bandStyle(band: Band, bands: Band[]): CSSProperties {
  const left = bands.some((other) => other.to === band.from && other.top === band.top) ? 0.02 : -0.17;
  const right = bands.some((other) => other.from === band.to && other.top === band.top) ? 0.02 : -0.17;
  return {
    left: `calc(${band.from}ch + ${left}em)`,
    width: `calc(${band.to - band.from}ch - ${(left + right).toFixed(2)}em)`,
    top: `${band.top * LINE + 0.1}em`,
    height: `${(band.bottom - band.top + 1) * LINE - 0.2}em`,
  };
}

function Badge({ n, className }: { n: number; className: string }) {
  return <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-full font-sans text-xs font-bold tabular-nums", className)}>{n}</span>;
}

/** A line cut into its parts and what stands between them. */
function split(line: string, marks: Mark[]): { text: string; name?: string }[] {
  const pieces: { text: string; name?: string }[] = [];
  let at = 0;
  for (const mark of marks) {
    if (mark.from > at) pieces.push({ text: line.slice(at, mark.from) });
    pieces.push({ text: line.slice(mark.from, mark.to), name: mark.name });
    at = mark.to;
  }
  if (at < line.length) pieces.push({ text: line.slice(at) });
  return pieces;
}

type Look = { tone: (name: string) => (typeof TONES)[keyof typeof TONES]; faded: (name: string) => string; point: (name: string) => object };

/** The same with numbers in front of the lines. Long lines wrap. */
function Numbered({ lines, found, names, tone, faded, point }: { lines: string[]; found: Mark[]; names: string[] } & Look) {
  return (
    <div className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 font-mono text-[0.875rem] leading-[1.75]">
      {lines.map((line, row) => {
        const here = found.filter((mark) => mark.row === row);
        // A part that goes on over several lines has its number at the first.
        const starts = [...new Set(here.map((mark) => mark.name))].filter((name) => !found.some((mark) => mark.name === name && mark.row === row - 1));
        return (
          <div key={row} className="contents">
            <span aria-hidden className="flex h-[1.75em] items-center gap-1">
              {starts.map((name) => (
                <Badge key={name} n={names.indexOf(name) + 1} className={cn(tone(name).solid, faded(name))} />
              ))}
            </span>
            <code className="wrap-anywhere whitespace-pre-wrap text-ink-3">
              {line === "" ? " " : split(line, here).map((piece, i) =>
                piece.name ? (
                  <span key={i} className={cn("rounded-[0.3em] box-decoration-clone px-[0.15em] py-[0.1em] font-medium text-ink", tone(piece.name).band, faded(piece.name))} {...point(piece.name)}>
                    {piece.text}
                  </span>
                ) : (
                  <span key={i}>{piece.text}</span>
                ),
              )}
            </code>
          </div>
        );
      })}
    </div>
  );
}
