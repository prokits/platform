"use client";

import { Tabs } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { Plot, type PlotSeries, type PlotTone } from "@/components/stage";
import { cn } from "@/lib/cn";
import { type LabError, type PlotSample, countUntil } from "@/lib/python";
import { type LabController, useLab, useLabFrame } from "./controller";
import { ghostTake } from "./ghosts";
import { CodeText } from "./inline";

/** The most lines kept in the page at once. Older ones are still in the recording. */
const SHOWN_LINES = 400;
const PLOT_TONES: PlotTone[] = ["blue", "orange", "violet", "green", "cyan", "red"];
const PLOT_POINTS = 1500;

export function ErrorCard({ error, onGoToLine }: { error: LabError; onGoToLine?: (line: number) => void }) {
  return (
    <div className="mx-3 my-1 rounded-md bg-red-soft px-3 py-2.5 font-sans" role="alert" data-lab-error={error.type}>
      <div className="text-[0.8125rem] font-bold leading-snug text-red">{error.title}</div>
      <div className="mt-1 text-[0.8125rem] leading-snug text-ink">
        <CodeText text={error.message} boxed />
      </div>
      {error.detail && <div className="mt-1.5 break-words font-mono text-xs leading-snug text-ink-3">{error.detail}</div>}
      {error.trace && error.trace.length > 1 && (
        <div className="mt-2 flex flex-col gap-0.5 border-t border-line-strong pt-2">
          {error.trace.map((frame, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onGoToLine?.(frame.line)}
              className="flex min-w-0 items-baseline gap-2 rounded-xs text-left font-mono text-xs leading-snug text-ink-2 hover:text-ink"
            >
              <span className="tabular shrink-0 font-sans font-semibold text-ink-3">Line {frame.line}</span>
              <span className="truncate">{frame.source}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Console({ lab, onGoToLine, shown, timed = true }: { lab: LabController; onGoToLine?: (line: number) => void; shown: boolean; /** Each line has the moment it was printed beside it. */ timed?: boolean }) {
  // Re-render when the number of visible lines changes, not on every frame.
  const count = useLab(lab, (l) => (l.recording ? countUntil(l.recording.console, l.t) : 0));
  // A new run, or another world of the same run: either way a different console.
  const run = useLab(lab, (l) => `${l.runs}:${l.shown}`);
  const error = useLab(lab, (l) => l.outcome?.error ?? null);
  const recording = lab.recording;
  const lines = recording ? recording.console.slice(Math.max(0, count - SHOWN_LINES), count) : [];
  const hidden = Math.max(0, count - SHOWN_LINES);

  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  useEffect(() => {
    pinned.current = true;
  }, [run]);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Follow new output. An error is read from its first line, so bring its top into view rather than its end.
    const card = error ? el.querySelector<HTMLElement>("[data-lab-error]") : null;
    if (card) el.scrollTop = Math.max(0, card.offsetTop - 8);
    else if (pinned.current) el.scrollTop = el.scrollHeight;
    // `shown`: the console keeps its lines while the Plot tab is open, and finds its place again when it comes back.
  }, [count, error, run, shown]);

  const empty = lines.length === 0 && !error;
  return (
    <div
      ref={scroller}
      onScroll={(event) => {
        const el = event.currentTarget;
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
      }}
      className="scroll-quiet absolute inset-0 overflow-y-auto py-2 font-mono text-[0.8125rem] leading-[1.6]"
      tabIndex={0}
      role="log"
      aria-label="Console output"
      data-lab-console
    >
      {empty && <div className="px-3 font-sans text-[0.8125rem] text-ink-3">Anything your program prints shows up here.</div>}
      {hidden > 0 && <div className="px-3 pb-1 font-sans text-xs text-ink-3">{hidden} earlier lines are not shown.</div>}
      {lines.map((line, i) => (
        <div key={hidden + i} className="flex gap-3 px-3">
          {timed && (
            <button
              type="button"
              onClick={() => lab.seek(line.t)}
              title={`Jump to ${line.t.toFixed(2)} s`}
              aria-label={`Jump to ${line.t.toFixed(2)} seconds`}
              tabIndex={-1}
              className="tabular w-10 shrink-0 select-none self-start text-right text-ink-3 hover:text-ink"
            >
              {line.t.toFixed(2)}
            </button>
          )}
          <span className={cn("min-w-0 whitespace-pre-wrap break-words", line.stream === "stdout" && "text-ink", line.stream === "stderr" && "text-red", line.stream === "system" && "font-sans text-ink-3")}>
            {line.text === "" ? " " : line.stream === "system" ? <CodeText text={line.text} /> : line.text}
          </span>
        </div>
      ))}
      {error && <ErrorCard error={error} onGoToLine={onGoToLine} />}
    </div>
  );
}

function thin<T>(points: T[]): T[] {
  if (points.length <= PLOT_POINTS) return points;
  const stride = Math.ceil(points.length / PLOT_POINTS);
  const out: T[] = [];
  for (let i = 0; i < points.length; i += stride) out.push(points[i]);
  if (out[out.length - 1] !== points[points.length - 1]) out.push(points[points.length - 1]);
  return out;
}

const thinned = new WeakMap<PlotSample[], PlotSample[]>();
/** An earlier run's plotted values, thinned once: they never change. */
function ghostPlot(points: PlotSample[]): PlotSample[] {
  let out = thinned.get(points);
  if (!out) thinned.set(points, (out = thin(points)));
  return out;
}

function Plots({ lab }: { lab: LabController }) {
  useLabFrame(lab);
  const recording = lab.recording;
  // Numbers are lines on this chart. Text (a state's name) is bands in a lane of the recorder strip, not a line here.
  const names = recording?.chartedNames ?? [];
  if (!recording || names.length === 0) {
    const text = recording ? [...recording.texts.keys()] : [];
    const drawn = recording ? [...recording.dots.keys(), ...recording.clouds.keys(), ...recording.routes.keys(), ...recording.grids.keys()] : [];
    const estimate = Boolean(recording?.plots.has("est_x") || recording?.plots.has("est_y") || recording?.plots.has("est_theta"));
    return (
      <div className="absolute inset-0 px-3 py-2 text-[0.8125rem] leading-snug text-ink-3" data-lab-plots-empty>
        {text.length > 0 ? (
          <>
            <span className="font-mono text-ink-2">plot(&quot;{text[0]}&quot;, ...)</span> was given text, which is drawn as bands of colour under the picture. A number you plot is charted here.
          </>
        ) : estimate ? (
          <>
            <span className="font-mono text-ink-2">est_x</span>, <span className="font-mono text-ink-2">est_y</span> and <span className="font-mono text-ink-2">est_theta</span> say where your program believes the rover is. That is the violet ghost in the picture. Any other
            number you plot is charted here.
          </>
        ) : drawn.length > 0 ? (
          <>
            <span className="font-mono text-ink-2">plot(&quot;{drawn[0]}&quot;, ...)</span> was given places in the room, which are drawn in the picture. A number you plot is charted here.
          </>
        ) : (
          <>
            Nothing plotted yet. Call <span className="font-mono text-ink-2">plot(&quot;name&quot;, value)</span> inside your loop to chart a value over time.
          </>
        )}
      </div>
    );
  }
  let lo = Infinity;
  let hi = -Infinity;
  let span = recording.duration;
  const fit = (points: PlotSample[]) => {
    for (const point of points) {
      if (point.y < lo) lo = point.y;
      if (point.y > hi) hi = point.y;
    }
  };
  // The same names as plotted by earlier runs, as thin grey lines under this run's.
  const series: PlotSeries[] = [];
  for (const ghost of lab.ghosts) {
    const take = ghostTake(ghost, lab.shown);
    if (!take) continue;
    const bold = ghost.run === lab.emphasis;
    for (const name of names) {
      const points = take.plots.get(name);
      if (!points || points.length === 0) continue;
      fit(points);
      span = Math.max(span, take.duration);
      series.push({ id: `ghost-${ghost.run}-${name}`, tone: bold ? "ink" : "ink-3", points: ghostPlot(points), width: bold ? 2 : 1.25 });
    }
  }
  names.forEach((name, i) => {
    const points = recording.plots.get(name) ?? [];
    // The axis is fitted to the whole run, so it holds still while the line is drawn.
    fit(points);
    series.push({ id: name, label: name, tone: PLOT_TONES[i % PLOT_TONES.length], points: thin(points.slice(0, countUntil(points, lab.t))), width: 2 });
  });
  if (!Number.isFinite(lo)) {
    lo = 0;
    hi = 1;
  }
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.12;
  return (
    <div className="contents" data-lab-plots data-lab-plot-ghosts={series.length - names.length}>
      <Plot x={[0, Math.max(1, span)]} y={[lo - pad, hi + pad]} series={series} cursor={lab.t} label="The values your program plotted, over time." />
    </div>
  );
}

export const tabClass =
  "relative inline-flex h-9 items-center gap-1.5 px-1 text-[0.8125rem] font-bold text-ink-3 transition-colors duration-150 hover:text-ink " +
  "data-[state=active]:text-ink after:absolute after:inset-x-0 after:bottom-[-1px] after:h-0.5 after:rounded-full data-[state=active]:after:bg-accent";

/** The console of a lab with no robot: it has no chart to share its place with and no moments to jump to, so it is all there is. */
export function ConsolePanel({ lab, onGoToLine, className }: { lab: LabController; onGoToLine?: (line: number) => void; className?: string }) {
  return (
    <div className={cn("flex min-h-0 flex-col bg-surface", className)} data-lab-output="console">
      <div className="flex h-10 shrink-0 items-center border-b border-line px-3 text-[0.8125rem] font-bold text-ink">Console</div>
      <div className="relative min-h-0 flex-1">
        <Console lab={lab} onGoToLine={onGoToLine} shown timed={false} />
      </div>
    </div>
  );
}

/** What the program printed, and what it plotted, in step with playback. A fixed height, so nothing below it moves. */
export function OutputPanel({ lab, onGoToLine, className }: { lab: LabController; onGoToLine?: (line: number) => void; className?: string }) {
  const [tab, setTab] = useState("console");
  // Once the learner has picked a tab, it is theirs: only an error moves it after that.
  const [byHand, setByHand] = useState(false);
  const plots = useLab(lab, (l) => l.recording?.charted ?? 0);
  const error = useLab(lab, (l) => Boolean(l.outcome?.error));
  // The whole program has run and it plotted nothing.
  const bare = useLab(lab, (l) => Boolean(l.recording?.done) && l.recording?.charted === 0);
  const plotted = plots > 0;
  const [seen, setSeen] = useState({ plotted: false, error: false, bare: false });
  if (seen.plotted !== plotted || seen.error !== error || seen.bare !== bare) {
    setSeen({ plotted, error, bare });
    // An error is always worth seeing, whichever tab was open.
    if (error && !seen.error) setTab("console");
    else if (!byHand && !error) {
      // A program that starts to plot is asking for its chart to be looked at. One that plots nothing has only its console.
      if (plotted && !seen.plotted) setTab("plot");
      else if (bare && !seen.bare) setTab("console");
    }
  }
  const pick = (value: string) => {
    setByHand(true);
    setTab(value);
  };

  return (
    <Tabs.Root value={tab} onValueChange={pick} data-lab-output={tab} className={cn("flex min-h-0 flex-col border-t border-line bg-surface", className)}>
      <Tabs.List className="flex shrink-0 items-center gap-4 border-b border-line px-3" aria-label="Program output">
        <Tabs.Trigger value="console" className={tabClass}>
          Console
        </Tabs.Trigger>
        <Tabs.Trigger value="plot" className={tabClass}>
          Plot
          {plots > 0 && <span className="tabular rounded-full bg-sunken px-1.5 text-2xs font-bold leading-4 text-ink-2">{plots}</span>}
        </Tabs.Trigger>
      </Tabs.List>
      {/* Kept in the page while the plot is showing: what was printed is still there to be read, and searched for. */}
      <Tabs.Content value="console" forceMount className="relative min-h-0 flex-1 outline-none data-[state=inactive]:hidden" tabIndex={-1}>
        <Console lab={lab} onGoToLine={onGoToLine} shown={tab === "console"} />
      </Tabs.Content>
      <Tabs.Content value="plot" className="relative min-h-0 flex-1 outline-none" tabIndex={-1}>
        <Plots lab={lab} />
      </Tabs.Content>
    </Tabs.Root>
  );
}
