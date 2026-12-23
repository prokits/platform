"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, type View, World, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { histogram, mean, stdDev } from "@/lib/sim/filters";
import { clamp } from "@/lib/math/vec";
import { BODY, BOX_SIDE, type Bars, Key, Scene, ScopeChart, type ScopeLane, boxOffset } from "./filter-scope/art";
import {
  APPROACH,
  type FilterName,
  STATS_SECONDS,
  Scope,
  type Signal,
  THRESHOLD_TRY_SECONDS,
  ThresholdLight,
  Tried,
  applyFilter,
  axisFor,
  commandFrom,
  lagAfter,
  statsSince,
  windowStep,
} from "./filter-scope/model";
import { GatePass } from "./motor-bench/gate-pass";
import { usePrediction } from "./prediction";

export type FilterScopeSlider = "window" | "noise" | "outliers" | "rate";

export type FilterScopeGate =
  /** The filtered signal's spread over the last two seconds is under `value` metres. For a still signal. */
  | { type: "std-below"; value: number }
  /** The filtered signal runs at least `seconds` behind the readings after a jump. For the "step" signal. */
  | { type: "delay-above"; seconds: number }
  /** Each of these filters has been on the scope for a couple of seconds, with a window of at least `window` readings. */
  | { type: "tried"; filters: FilterName[]; window?: number }
  /** The learner has moved this slider. "gain" and "gap" are the sliders that come with `gain` and `threshold`. */
  | { type: "moved"; slider: FilterScopeSlider | "gain" | "gap" }
  /** The light has been watched for five seconds with one threshold and five with two. */
  | { type: "tried-thresholds" };

export type FilterScopeProps = {
  /** "still": parked facing a wall. "step": a box slides in front of the sensor at 2 s, and out and in again every 3 s. "approach": driving at a wall at 0.25 m/s. */
  signal: Signal;
  /** The filters on offer, as a row of buttons when there is more than one. Defaults to none: the readings alone. */
  filters?: FilterName[];
  /** The ends of the window slider, in readings. Defaults to [1, 15]: with odd ends, only odd sizes are offered. */
  window?: [number, number];
  /** The window to start on. Defaults to 5. */
  initialWindow?: number;
  /** Readings a second. Defaults to 20. */
  rate?: number;
  /** Spread of the wobble in the readings, m. Defaults to 0.01. */
  noise?: number;
  /** Share of readings that are false short ones (0.03 to 0.30 m). Defaults to 0. */
  outliers?: number;
  /** Which settings the learner can change. */
  sliders?: FilterScopeSlider[];
  /** A bar chart of the readings beside the scope, with their mean and spread marked. */
  histogram?: boolean;
  /** Draw the real distance on the scope. Defaults to true. */
  truth?: boolean;
  /** How far away the wall is, m. Defaults to 1. */
  distance?: number;
  /**
   * A second trace under the scope: the speed a proportional controller would ask for from each reading, the gain
   * times how far the reading is from the real distance. The two numbers are the ends of the gain slider, in 1/s.
   */
  gain?: [number, number];
  /** Where the gain slider starts. Defaults to 4, or the nearest end of the slider. */
  initialGain?: number;
  /**
   * A warning light that is on while the signal is under `on` metres, with its history as a lane under the scope.
   * With `gap`, a "Two thresholds" switch and a slider for the gap between them over that range, m.
   */
  threshold?: { on: number; gap?: [number, number] };
  gate?: FilterScopeGate;
  /** Another seed deals other readings. */
  seed?: number;
  /** The name in the strip above the picture. Keep it to a word or two. */
  title?: string;
  caption?: ReactNode;
};

const FILTER_NAME: Record<FilterName, string> = { none: "None", average: "Average", median: "Median", exponential: "Smooth" };
/** What the violet line is called in the key and the readouts. */
const filteredName = (filter: FilterName, window: number): string =>
  filter === "none" ? "Unfiltered" : filter === "exponential" ? `Smoothed, like ${window}` : `${FILTER_NAME[filter]} of ${window}`;
const SLIDER_NAME: Record<FilterScopeSlider | "gain" | "gap", string> = { window: "window", noise: "noise", outliers: "glitches", rate: "sample rate", gain: "gain", gap: "gap" };
/** The rover's top speed, m/s: a command past it cannot be met. */
const TOP_SPEED = 0.5;

/** Readings in the bar chart of a prediction: the question is about 200 of them. */
const PREDICT_READINGS = 200;
/** How much faster than life the readings come while a prediction's bar chart fills. */
const PREDICT_SPEED = 3;
/** With no bar chart to fill, how long a prediction's run is watched before it counts as seen, s. */
const PREDICT_SECONDS = 6;

const metres = (value: number | null | undefined, decimals = 3): string => (value === null || value === undefined || !Number.isFinite(value) ? "–" : value.toFixed(decimals));

/**
 * A distance sensor's readings over time, and what a filter makes of them: less wobble, more lag.
 * The rover sits on a table facing a wall; each reading is a cyan dot on the scope under it, the real distance a
 * thin line and the filtered signal a violet one.
 *
 *   <FilterScope signal="still" histogram sliders={["noise", "rate"]} gate={{ type: "moved", slider: "noise" }} />
 *   <FilterScope signal="step" filters={["none", "average", "median"]} outliers={0.05} sliders={["window"]}
 *     gate={{ type: "tried", filters: ["average", "median"], window: 5 }} />
 *
 * Inside a <PredictPanel> the bar chart stays empty until the learner has committed, then fills with 200 readings.
 */
export function FilterScope({
  signal,
  filters = ["none"],
  window: windowRange = [1, 15],
  initialWindow = 5,
  rate: rate0 = 20,
  noise: noise0 = 0.01,
  outliers: outliers0 = 0,
  sliders = [],
  histogram: withBars = false,
  truth = true,
  distance = 1,
  gain: gainRange,
  initialGain,
  threshold,
  gate,
  seed = 1,
  title = "Readings",
  caption,
}: FilterScopeProps) {
  const scope = useConst(() => new Scope({ signal, distance, rate: rate0, noise: noise0, outliers: outliers0, seed }));
  const tried = useConst(() => new Tried());
  const light = useConst(() => new ThresholdLight());
  const redraw = useRedraw();
  const paged = useReducedMotion();
  const prediction = usePrediction();
  const asking = prediction.managed && prediction.phase === "predict";
  const answering = prediction.managed && prediction.phase === "running";

  const step = windowStep(windowRange);
  const [filter, setFilter] = useState<FilterName>(filters[0] ?? "none");
  const [size, setSize] = useState(() => clamp(Math.round((initialWindow - windowRange[0]) / step) * step + windowRange[0], windowRange[0], windowRange[1]));
  const [noise, setNoise] = useState(noise0);
  const [outliers, setOutliers] = useState(outliers0);
  const [rate, setRate] = useState(rate0);
  const [moved, setMoved] = useState<(FilterScopeSlider | "gain" | "gap")[]>([]);
  const touch = (slider: FilterScopeSlider | "gain" | "gap") => setMoved((list) => (list.includes(slider) ? list : [...list, slider]));
  const [gain, setGain] = useState(() => (gainRange ? clamp(initialGain ?? 4, gainRange[0], gainRange[1]) : 0));
  const [two, setTwo] = useState(false);
  // The gap starts small, where two thresholds are barely better than one: widening it is the learner's find.
  const [gap, setGap] = useState(() => (threshold?.gap ? clamp(0.01, threshold.gap[0], threshold.gap[1]) : 0));

  const choosing = filters.length > 1;
  const window = filter === "none" ? 1 : size;
  const least = gate?.type === "tried" ? (gate.window ?? 1) : 1;

  // A prediction's run starts the count afresh, so the bars that answer it are built in front of the learner.
  useEffect(() => {
    if (prediction.managed && prediction.run > 0) scope.clearCollected();
  }, [prediction.managed, prediction.run, scope]);

  useFrame((dt) => {
    const before = scope.time;
    scope.advance(answering && withBars ? dt * PREDICT_SPEED : dt);
    if (!asking) tried.note(filter, window, least, scope.time - before, scope.lastJump(scope.time)?.at ?? null);
    if (threshold) {
      // The light watches what a rule would: the filtered signal when a filter is on, the readings when not.
      const watched = applyFilter(
        scope.readings.map((r) => r.raw),
        filter,
        window,
      );
      light.feed(scope.readings, watched, threshold.on, two ? gap : 0);
      if (!asking) light.note(scope.time - before, two);
    }
    if (answering && (withBars ? scope.collected.length >= PREDICT_READINGS : scope.time >= PREDICT_SECONDS)) prediction.finish();
    redraw();
  }, !scope.ended);

  const restart = () => {
    scope.restart();
    light.reset();
    redraw();
  };

  const readings = scope.readings;
  // A few hundred readings at most, so filtering them again on every frame costs nothing worth saving.
  const raws = readings.map((r) => r.raw);
  const filtered = applyFilter(raws, filter, window);

  const usedGap = two ? gap : 0;
  const command = gainRange ? commandFrom(readings, gain) : null;
  const commandStats = command ? statsSince(readings, command, scope.time - STATS_SECONDS) : null;
  const lane: ScopeLane | null = threshold ? { kind: "light", marks: asking ? [] : light.marks } : command ? { kind: "command", values: command, full: TOP_SPEED * 1.5, limit: TOP_SPEED } : null;

  const now = scope.time;
  const latest = readings.length > 0 ? readings[readings.length - 1] : null;
  const latestFiltered = filtered.length > 0 ? filtered[filtered.length - 1] : null;
  const axis = axisFor(signal, distance, outliers0 > 0 || sliders.includes("outliers"));

  const rawStats = statsSince(readings, raws, now - STATS_SECONDS);
  const filteredStats = statsSince(readings, filtered, now - STATS_SECONDS);
  const lag = signal === "step" ? lagAfter(readings, filtered, scope.lastJump(now)) : null;
  // While the newest jump has not been caught up with, the readout keeps the last lag that was measured.
  const [lastLag, setLastLag] = useState<number | null>(null);
  const lagNow = lag?.seconds ?? null;
  if (lagNow !== null && lagNow !== lastLag) setLastLag(lagNow);
  const lagShown = lagNow ?? lastLag;

  const collected = scope.collected;
  let bars: Bars | null = null;
  if (withBars) {
    const [low, high] = axis.y;
    const span = high - low;
    const h = histogram(collected, low, high, Math.round(span / (span < 0.5 ? 0.004 : 0.02)));
    const enough = collected.length > 4;
    bars = { counts: h.counts, edges: h.edges, peak: h.peak, mean: enough ? mean(collected) : null, spread: enough ? stdDev(collected) : null };
  }

  // The picture: where everything is along the table.
  const approach = signal === "approach";
  const roverX = approach ? APPROACH.from - scope.truthAt(now) : 0;
  const wallX = BODY + (approach ? APPROACH.from : distance);
  const sensor = roverX + BODY;
  const boxFace = BODY + distance / 2;
  const jump = scope.lastJump(now);
  const box = signal === "step" ? { faceX: boxFace, y: boxOffset(scope.boxIn(now), jump ? now - jump.at : Infinity, scope.nextJumpAt(now) - now) } : null;
  // More table below the rover than above it: that is where the tape is printed. The box needs room to wait above.
  const view: View = { x: [-0.3, wallX + 0.22], y: signal === "step" ? [-0.34, 0.34] : [-0.31, 0.25] };

  const behind = approach && filter !== "none" && latest && latestFiltered !== null && now > 0.5 ? latestFiltered - latest.truth : null;

  // Gates.
  let done = false;
  let hint = "";
  let doneText = "";
  if (gate?.type === "std-below") {
    done = !asking && filteredStats !== null && filteredStats.count >= rate * STATS_SECONDS * 0.9 && filteredStats.spread < gate.value;
    hint = `Bring the filtered spread under ${gate.value.toFixed(3)} m.`;
    doneText = "Steady enough";
  } else if (gate?.type === "delay-above") {
    done = !asking && lagNow !== null && lagNow >= gate.seconds - 1e-6;
    hint = `Make the filtered signal run ${gate.seconds.toFixed(2)} s behind.`;
    doneText = "Lag reached";
  } else if (gate?.type === "tried") {
    done = gate.filters.every((f) => tried.has(f, signal === "step"));
    const names = gate.filters.map((f) => FILTER_NAME[f].toLowerCase());
    hint = `Watch ${names.length === 2 ? `both the ${names[0]} and the ${names[1]}` : `the ${names.join(", the ")}`}${least > 1 ? ` with a window of ${least} or more` : ""}.`;
    doneText = gate.filters.length === 2 ? "Both tried" : "All tried";
  } else if (gate?.type === "moved") {
    done = moved.includes(gate.slider);
    hint = `Move the ${SLIDER_NAME[gate.slider]} slider.`;
  } else if (gate?.type === "tried-thresholds") {
    done = light.tried;
    hint = light.single < THRESHOLD_TRY_SECONDS ? "Watch the light with one threshold for a few seconds." : "Switch on two thresholds and watch the light.";
    doneText = "Both tried";
  }

  const status: StageStatus | null =
    answering && withBars
      ? { tone: "accent", text: `${Math.min(PREDICT_READINGS, collected.length)} of ${PREDICT_READINGS}` }
      : scope.ended
        ? { tone: "ink", text: "Stopped" }
        : done && doneText
          ? { tone: "green", text: doneText }
          : null;

  const frozen = asking;
  const filterLine = choosing ? filteredName(filter, size) : null;
  const where = approach ? "driving at a wall" : signal === "step" ? `facing a wall ${distance} m away, with a box that slides in front of it and away again` : `parked facing a wall ${distance} m away`;
  const sceneLabel = `A rover seen from above, ${where}. A cyan dot along its beam marks where the latest reading says the nearest thing is${choosing ? ", and a violet tick where the filtered signal says it is" : ""}.`;
  // Nothing in here that changes with every reading: the numbers are in the readouts under the picture.
  const laneLabel = threshold
    ? ` A line marks ${two && gap > 0 ? "each of the two thresholds" : "the threshold"}, and a strip under the chart shows when the warning light was on, in red, and off, in green.`
    : command
      ? " Under it, a second trace: the speed a controller would ask for from each reading."
      : "";
  const chartLabel = `A scrolling chart of the sensor's readings over the last six seconds, as dots${truth ? ", with the real distance as a line" : ""}${choosing ? ` and the filtered signal (${filterLine}) as a heavier line` : ""}.${laneLabel}${
    withBars ? (asking ? " Beside it, an empty bar chart waiting for your prediction." : " Beside it, a bar chart of how often each distance was read: the bars pile up into one hump around the real distance.") : ""
  }`;

  return (
    <Stage
      title={title}
      status={status}
      aspect={withBars ? 1.42 : command ? 1.26 : 1.5}
      aspectMobile={command ? 0.72 : 0.84}
      caption={caption}
      onReset={restart}
      readouts={
        <>
          {gate && <GatePass hint={hint} done={done} />}
          <Readouts>
            {signal === "still" && !withBars && !threshold && <Readout label={<Key colour="reading">Reading spread</Key>} value={metres(rawStats?.spread)} unit="m" />}
            {signal === "still" && choosing && <Readout label={<Key colour="filtered">Filtered spread</Key>} value={metres(filteredStats?.spread)} unit="m" />}
            {withBars && <Readout label="Readings" value={asking ? "–" : String(collected.length)} />}
            {withBars && <Readout label="Mean" value={asking ? "–" : metres(bars?.mean)} unit="m" />}
            {withBars && <Readout label="Spread" value={asking ? "–" : metres(bars?.spread)} unit="m" />}
            {signal === "step" && <Readout label={<Key colour="reading">Reading</Key>} value={metres(latest?.raw, 2)} unit="m" />}
            {signal === "step" && choosing && <Readout label={<Key colour="filtered">Filtered</Key>} value={metres(latestFiltered, 2)} unit="m" />}
            {signal === "step" && choosing && <Readout label="Lag" value={lagShown === null ? "–" : lagShown.toFixed(2)} unit="s" />}
            {approach && <Readout label={<Key colour="true">Real distance</Key>} value={metres(latest?.truth, 2)} unit="m" />}
            {approach && choosing && <Readout label={<Key colour="filtered">Filtered</Key>} value={metres(latestFiltered, 2)} unit="m" />}
            {approach && choosing && <Readout label="Behind by" value={behind === null ? "–" : metres(Math.max(0, behind), 2)} unit="m" />}
            {command && <Readout label="Speed wobble" tone="orange" value={metres(commandStats?.spread, 2)} unit="m/s" />}
            {threshold && <Readout label="Light" tone={light.on ? "red" : "green"} value={asking ? "–" : light.on ? "On" : "Off"} />}
            {threshold && <Readout label="Light changes" value={asking ? "–" : light.describe(now).value} unit={light.describe(now).unit} />}
          </Readouts>
        </>
      }
      controls={
        choosing || sliders.length > 0 || gainRange || threshold?.gap ? (
          <>
            {gainRange && (
              <Slider
                label="Gain"
                value={gain}
                onChange={(value) => {
                  setGain(value);
                  touch("gain");
                }}
                min={gainRange[0]}
                max={gainRange[1]}
                step={gainRange[1] - gainRange[0] > 10 ? 1 : 0.5}
                tone="orange"
                disabled={frozen}
                format={(value) => `${value} /s`}
              />
            )}
            {threshold?.gap && (
              <>
                <Switch
                  checked={two}
                  onChange={(on) => {
                    setTwo(on);
                    light.settle(scope.time);
                  }}
                  label="Two thresholds"
                  disabled={frozen}
                />
                <Slider
                  label="Gap between them"
                  value={gap}
                  onChange={(value) => {
                    setGap(value);
                    light.settle(scope.time);
                    touch("gap");
                  }}
                  min={threshold.gap[0]}
                  max={threshold.gap[1]}
                  step={0.005}
                  disabled={frozen || !two}
                  format={(value) => (two ? `${(value * 100).toFixed(1).replace(/\.0$/, "")} cm` : "one threshold")}
                />
              </>
            )}
            {choosing && (
              <div className="sm:col-span-full">
                {/* On a phone the buttons share the row's width, so four of them fit. */}
                <Segmented<FilterName>
                  aria-label="Filter"
                  value={filter}
                  onChange={setFilter}
                  options={filters.map((f) => ({ value: f, label: FILTER_NAME[f], disabled: frozen }))}
                  className="flex w-full sm:inline-flex sm:w-auto [&>button]:flex-1 [&>button]:px-1.5 sm:[&>button]:flex-none sm:[&>button]:px-3.5"
                />
              </div>
            )}
            {sliders.includes("window") && (
              <Slider
                label="Window"
                value={size}
                onChange={(value) => {
                  setSize(value);
                  touch("window");
                }}
                min={windowRange[0]}
                max={windowRange[1]}
                step={step}
                tone="violet"
                disabled={frozen || filter === "none"}
                format={(value) => (filter === "none" ? "no filter" : `${value} ${value === 1 ? "reading" : "readings"} (${(value / rate).toFixed(2)} s)`)}
              />
            )}
            {sliders.includes("noise") && (
              <Slider
                label="Noise"
                value={noise}
                onChange={(value) => {
                  setNoise(value);
                  scope.setNoise(value, outliers);
                  scope.clearCollected();
                  touch("noise");
                }}
                min={0}
                max={0.02}
                step={0.001}
                tone="cyan"
                disabled={frozen}
                format={(value) => `${value.toFixed(3)} m`}
              />
            )}
            {sliders.includes("outliers") && (
              <Slider
                label="Glitches"
                value={Math.round(outliers * 100)}
                onChange={(value) => {
                  setOutliers(value / 100);
                  scope.setNoise(noise, value / 100);
                  scope.clearCollected();
                  touch("outliers");
                }}
                min={0}
                max={20}
                step={1}
                tone="cyan"
                disabled={frozen}
                format={(value) => (value === 0 ? "none" : `${value} in 100 readings`)}
              />
            )}
            {sliders.includes("rate") && (
              <Slider
                label="Sample rate"
                value={rate}
                onChange={(value) => {
                  setRate(value);
                  scope.setRate(value);
                  touch("rate");
                }}
                min={5}
                max={50}
                step={5}
                tone="cyan"
                disabled={frozen}
                format={(value) => `${value} a second`}
              />
            )}
          </>
        ) : undefined
      }
    >
      <div className="absolute inset-0 flex flex-col">
        <div className="relative min-h-0 basis-0 grow-[31]">
          <World view={view} grid={false} scaleBar={false} padding={0} label={sceneLabel}>
            <Scene
              roverX={roverX}
              wallX={wallX}
              box={box}
              reading={latest ? sensor + latest.raw : null}
              filtered={choosing && filter !== "none" && latestFiltered !== null ? sensor + latestFiltered : null}
              ruler={approach ? { zero: wallX, length: APPROACH.from, direction: -1 } : { zero: BODY, length: distance, direction: 1 }}
            />
          </World>
        </div>
        <div className="relative min-h-0 basis-0 grow-[69] border-t-2 border-line">
          <ScopeChart
            readings={readings}
            filtered={choosing ? filtered : null}
            now={now}
            truth={truth ? (t) => scope.truthAt(t) : null}
            axis={axis}
            lag={choosing && filter !== "none" ? lag : null}
            bars={bars ? { ...bars, hidden: asking } : null}
            paged={paged}
            names={{ reading: "Reading", truth: truth ? "Real distance" : null, filtered: filterLine }}
            thresholds={threshold ? (usedGap > 0 ? [threshold.on - usedGap / 2, threshold.on + usedGap / 2] : [threshold.on]) : undefined}
            lane={lane}
            label={chartLabel}
          />
        </div>
      </div>
    </Stage>
  );
}

/** Kept with the scope so a lesson can name the box's size without repeating the number. */
export const FILTER_SCOPE_BOX = BOX_SIDE;
