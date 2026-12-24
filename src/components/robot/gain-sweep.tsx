"use client";

import { Check, Lock, Play, X } from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, World, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { type GhostLine, HeadingScene, ParkScene, SweepPlot, TermBars } from "./gain-sweep/art";
import {
  type Behaviour,
  type GainName,
  type Gains,
  type Law,
  type Metrics,
  type PlantName,
  Run,
  type Sample,
  type Spec,
  behaviours,
  gainLabel,
  gainStops,
  headingWorld,
  measure,
  meets,
  nearestStop,
  parkWorld,
  plantOf,
  tidy,
} from "./gain-sweep/model";
import { GatePass } from "./motor-bench/gate-pass";
import { usePrediction, usePredictionLock } from "./prediction";

export type GainSweepShow = "slope" | "area" | "terms";

export type GainSweepGate =
  /** This many different settings have been run to the end; with `disturbed`, the `disturbance` button was pressed in one of them. */
  | { type: "tried"; count: number; disturbed?: boolean }
  /** A run has met `spec`. */
  | { type: "met-spec" }
  /** Each of these has happened in some run. */
  | { type: "saw"; behaviours: Behaviour[] }
  /** A run has finished with this gain at or above a value. */
  | { type: "tried-above"; gain: GainName; value: number };

export type GainSweepProps = {
  /** What is being controlled: the rover parking 0.30 m from a wall, the rover holding its heading to a doorway, or a lift raising a platform to a mark. */
  plant: PlantName;
  /** "on-off" replaces the controller with full ahead above the setpoint and full astern below it. Defaults to "pid". */
  law?: Law;
  /** Which gains get a slider, with the ends of each. A gain with no slider keeps its `initial` value. */
  gains?: Partial<Record<GainName, [number, number]>>;
  /** Where the gains start. Gains not named start at 0 (or at the low end of their slider). */
  initial?: Partial<Gains>;
  /** Sliders on a logarithmic scale that stops at round numbers: for a gain worth trying from 0.5 to 30. */
  log?: boolean;
  /** The rover carries its package (slower, and slower to respond), or the lift carries one (1.5 V of load). */
  payload?: boolean;
  /** Extra drawing: the slope of the curve at a scrubbed moment, the error shaded as it adds up, a bar for each term. */
  show?: GainSweepShow[];
  /** The label of a button that disturbs a run while it plays: "Knock it 20°", "Add a weight", "Shove it". */
  disturbance?: string;
  /** A target drawn on the plot: `overshoot` in percent of the step, `settle` in seconds, `band` and `error` in the signal's unit. */
  spec?: Spec;
  /** How many earlier runs stay on the plot. Defaults to 5. */
  ghosts?: number;
  /** Leave out the picture or the plot. Defaults to "both". The lift's picture is part of its plot. */
  view?: "plot" | "stage" | "both";
  /** Show a finished run with the starting gains before the learner has pressed anything. Defaults to true when there are no sliders or the widget sits in a <PredictPanel>. */
  prerun?: boolean;
  gate?: GainSweepGate;
  seed?: number;
  /** The name in the strip above the picture. Keep it to a word or two. */
  title?: string;
  caption?: ReactNode;
};

type Result = { id: number; gains: Gains; label: string; samples: Sample[]; metrics: Metrics; seen: Behaviour[]; ok: boolean | null; pushedAt: number | null; mine: boolean };

const TITLE: Record<PlantName, string> = { park: "Parking", heading: "Heading hold", lift: "Lift" };
const SLIDER_NAME: Record<GainName, string> = { kp: "P gain", ki: "I gain", kd: "D gain" };
const ORDER: GainName[] = ["kp", "ki", "kd"];
const BEHAVIOUR_NAME: Record<Behaviour, string> = { overshoot: "overshoot", oscillation: "a swing that does not die away", sag: "a gap that stays", contact: "a crash" };

const fixed = (value: number | null | undefined, decimals: number): string => (value === null || value === undefined || !Number.isFinite(value) ? "–" : value.toFixed(decimals));

/** The plot's height range: wide enough for every run on show. */
function rangeOf(plant: PlantName, setpoint: number, all: Sample[][]): [number, number] {
  const ys = all.flatMap((samples) => samples.map((s) => s.y));
  if (plant === "lift") return [0, Math.max(13, Math.ceil(Math.max(0, ...ys) + 0.6))];
  if (plant === "park") return [ys.length > 0 && Math.min(...ys) < 0.22 ? -0.04 : 0.2, 0.8];
  const most = Math.max(0, ...ys.map((v) => Math.abs(v - setpoint)));
  const half = [3, 6, 10, 15, 25, 40].find((h) => h >= most * 1.15) ?? 60;
  return [-half, half];
}

/**
 * A controller to tune by hand. The learner sets the gains, presses Run, and watches the signal head for its
 * setpoint; every run stays on the plot in grey, so one setting can be compared with the last.
 *
 *   <GainSweep plant="park" gains={{ kp: [0.5, 30] }} log initial={{ kp: 1 }} spec={{ settle: 3, band: 0.02 }} gate={{ type: "tried", count: 4 }} />
 *   <GainSweep plant="lift" gains={{ kd: [0, 1] }} initial={{ kp: 1.5 }} show={["slope", "terms"]}
 *     spec={{ overshoot: 3, settle: 1.3, band: 0.2 }} gate={{ type: "met-spec" }} />
 *
 * Inside a <PredictPanel> the sliders and Run stay locked until the learner has committed, with the starting
 * gains' run already on the plot; the first run they make afterwards is the outcome.
 */
export function GainSweep({ plant: plantName, law = "pid", gains: ranges = {}, initial = {}, log = false, payload = false, show = [], disturbance, spec, ghosts: keep = 5, view = "both", prerun, gate, seed = 11, title, caption }: GainSweepProps) {
  const plant = useMemo(() => plantOf(plantName, payload), [plantName, payload]);
  const lock = usePredictionLock();
  const inPanel = usePrediction().managed;
  const still = useReducedMotion();
  const redraw = useRedraw();
  const nextId = useRef(1);

  const sliders = ORDER.filter((g) => ranges[g] !== undefined);
  // The gains in play, for the term bars, and the ones a run is named by: those with a slider, since the rest never change.
  const named = ORDER.filter((g) => ranges[g] !== undefined || (initial[g] ?? 0) !== 0);
  const naming = sliders.length > 0 ? sliders : named.length > 0 ? named : (["kp"] as GainName[]);
  // A handful of numbers for each slider: not worth remembering between renders.
  const stops: Partial<Record<GainName, number[]>> = {};
  for (const g of ORDER) {
    const range = ranges[g];
    if (range) stops[g] = gainStops(range, log);
  }

  const band = spec?.band ?? plant.band;
  const resultOf = (run: Run, id: number): Result => {
    const metrics = measure(run, band);
    return { id, gains: run.gains, label: law === "on-off" ? "On-off" : gainLabel(run.gains, naming), samples: run.samples, metrics, seen: behaviours(run, metrics, band), ok: spec ? meets(metrics, spec) : null, pushedAt: run.pushedAt, mine: id > 0 };
  };

  const [gains, setGains] = useState<Gains>(() => {
    const start: Gains = { kp: 0, ki: 0, kd: 0 };
    for (const g of ORDER) {
      const list = stops[g];
      start[g] = list ? list[nearestStop(list, initial[g] ?? list[0], log)] : (initial[g] ?? 0);
    }
    return start;
  });
  const showFirst = prerun ?? (sliders.length === 0 || inPanel);
  const [results, setResults] = useState<Result[]>(() => (showFirst ? [resultOf(new Run(plantName, gains, { law, payload, seed }).finish(), 0)] : []));
  const [live, setLive] = useState<Run | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  const finish = (run: Run) => {
    const result = resultOf(run, nextId.current++);
    setResults((list) => [result, ...list].slice(0, keep + 1));
    setLive(null);
    lock.finish();
  };

  useFrame((dt) => {
    if (!live) return;
    live.advance(dt * plant.rate);
    if (live.done) finish(live);
    else redraw();
  }, live !== null);

  const start = () => {
    if (lock.locked || live) return;
    lock.begin();
    setScrub(null);
    setPicked(null);
    const run = new Run(plantName, gains, { law, payload, seed });
    // With reduced motion the run is not played: its whole trace appears at once.
    if (still) finish(run.finish());
    else setLive(run);
  };

  // What is on show: the run being played, or the newest finished one, with the others behind it.
  const current = live ? live.samples : (results[0]?.samples ?? []);
  const behind = live ? results.slice(0, keep) : results.slice(1, keep + 1);
  const newest = live ? null : (results[0] ?? null);
  const lines: GhostLine[] = behind.map((r) => ({ id: r.id, samples: r.samples, label: r.label }));
  const at = current.length > 0 ? current[scrub !== null && !live ? Math.min(scrub, current.length - 1) : current.length - 1] : null;
  const y = rangeOf(plantName, plant.setpoint, [current, ...behind.map((r) => r.samples)]);
  const step = plant.setpoint - plant.start;
  const ceiling = spec?.overshoot !== undefined && step !== 0 ? plant.setpoint + (step * spec.overshoot) / 100 : undefined;

  // Gates look at the runs the learner made, not at the one shown for them at the start.
  const mine = results.filter((r) => r.mine);
  const [tally, setTally] = useState<{ counted: number; settings: string[]; seen: Behaviour[]; met: boolean; above: boolean; pushed: boolean }>({ counted: 0, settings: [], seen: [], met: false, above: false, pushed: false });
  const latestMine = mine[0];
  if (latestMine && latestMine.id > tally.counted) {
    // Fold the newest run into what has been seen so far. Runs drop off the list after a while; the tally does not.
    setTally({
      counted: latestMine.id,
      settings: tally.settings.includes(latestMine.label) ? tally.settings : [...tally.settings, latestMine.label],
      seen: [...new Set([...tally.seen, ...latestMine.seen])],
      met: tally.met || latestMine.ok === true,
      above: tally.above || (gate?.type === "tried-above" && latestMine.gains[gate.gain] >= gate.value - 1e-9),
      pushed: tally.pushed || latestMine.pushedAt !== null,
    });
  }
  const triedCount = tally.settings.length;
  let done = false;
  let hint = "";
  if (gate?.type === "tried") {
    // With reduced motion a run is not played, so there is no moment to press the button in: it is not asked for.
    const pushNeeded = gate.disturbed === true && disturbance !== undefined && !still && !tally.pushed;
    const enough = triedCount >= gate.count;
    done = enough && !pushNeeded;
    hint = enough && pushNeeded ? `Press “${disturbance}” during a run.` : `Run ${gate.count} different settings${pushNeeded ? `, and press “${disturbance}” during one` : ""}. ${triedCount} so far.`;
  } else if (gate?.type === "met-spec") {
    done = tally.met;
    hint = "Find a setting that lands in the green target.";
  } else if (gate?.type === "saw") {
    const missing = gate.behaviours.filter((b) => !tally.seen.includes(b));
    done = missing.length === 0;
    hint = `Still to see: ${missing.map((b) => BEHAVIOUR_NAME[b]).join(", ")}.`;
  } else if (gate?.type === "tried-above") {
    done = tally.above;
    hint = `Run it with the ${SLIDER_NAME[gate.gain]} at ${tidy(gate.value)} or more.`;
  }

  const crash = plantName === "heading" ? "Hit the frame" : "Hit the wall";
  const status: StageStatus | null = live
    ? { tone: "accent", text: "Running" }
    : !newest
      ? null
      : newest.metrics.contact
        ? { tone: "red", text: crash }
        : newest.ok === true
          ? { tone: "green", text: "On target" }
          : newest.ok === false
            ? { tone: "ink", text: "Off target" }
            : newest.metrics.oscillating
              ? { tone: "ink", text: "Still swinging" }
              : null;

  const setGain = (g: GainName, index: number) => {
    const list = stops[g];
    if (list) setGains((now) => ({ ...now, [g]: list[index] }));
  };

  const withPicture = view !== "plot" && plantName !== "lift";
  const withPlot = view !== "stage" || plantName === "lift";
  const pose = at?.pose ?? { x: 0, y: 0, theta: 0 };
  const world = useMemo(() => (plantName === "park" ? parkWorld() : plantName === "heading" ? headingWorld() : null), [plantName]);
  const sum = at ? Math.abs(at.sum) : 0;

  const what = plantName === "park" ? "the gap between the rover and the wall, in metres" : plantName === "heading" ? "the rover's heading, in degrees" : "the platform's height, in centimetres";
  const plotLabel = `A plot of ${what}, against time over ${plant.duration} seconds, with a line at the setpoint${lines.length > 0 ? ` and ${lines.length} earlier ${lines.length === 1 ? "run" : "runs"} in grey` : ""}.${
    spec ? " A green band marks the target." : ""
  }${plantName === "lift" ? " At its left edge the lift is drawn on the same height scale." : ""}`;
  const sceneLabel =
    plantName === "park"
      ? "The rover seen from above, facing a wall, with a pad on the floor where its front is 0.30 metres from the wall."
      : "The rover seen from above in a long room, driving toward a doorway in a wall 3 metres ahead, with the path it has taken drawn behind it.";

  const table = results.length > 0 || live !== null;

  return (
    <Stage
      title={title ?? TITLE[plantName]}
      status={status}
      aspect="auto"
      caption={caption}
      readouts={
        <>
          {gate && <GatePass hint={hint} done={done} />}
          <Readouts>
            <Readout label={scrub !== null && !live ? "At" : "Time"} value={at ? fixed(at.t, 2) : "–"} unit="s" />
            {plantName === "park" && <Readout label="Gap" value={at ? fixed(at.y, 2) : "–"} unit="m" tone="accent" />}
            {plantName === "park" && <Readout label="Wheels" value={at ? fixed(at.aux, 2) : "–"} unit="m/s" tone="orange" />}
            {plantName === "heading" && <Readout label="Heading" value={at ? fixed(at.y, 1) : "–"} unit="°" tone="accent" />}
            {plantName === "heading" && <Readout label="Off the line" value={at ? fixed(at.aux, 1) : "–"} unit="cm" />}
            {plantName === "lift" && <Readout label="Height" value={at ? fixed(at.y, 1) : "–"} unit="cm" tone="accent" />}
            {plantName === "lift" && !show.includes("terms") && <Readout label="Motor" value={at ? fixed(at.u, 1) : "–"} unit="V" tone="orange" />}
            {show.includes("area") && <Readout label="Error added up" value={at ? fixed(sum, 2) : "–"} unit={`${plant.unit}·s`} tone="violet" />}
          </Readouts>
        </>
      }
      controls={
        <>
          {sliders.map((g) => {
            const list = stops[g] ?? [0];
            const index = nearestStop(list, gains[g], log);
            return (
              <Slider
                key={g}
                label={SLIDER_NAME[g]}
                value={index}
                onChange={(value) => setGain(g, value)}
                min={0}
                max={list.length - 1}
                step={1}
                tone="orange"
                disabled={lock.locked || live !== null}
                format={(value) => `${tidy(list[Math.round(value)] ?? 0)} ${plant.gainUnit[g]}`.trim()}
              />
            );
          })}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
            <Button variant="primary" onClick={start} disabled={lock.locked || live !== null} data-sweep-run>
              {lock.locked ? (
                <>
                  <Lock className="size-4" strokeWidth={2.5} /> {lock.reason}
                </>
              ) : (
                <>
                  <Play className="size-4 fill-current" strokeWidth={2.5} /> {live ? "Running" : sliders.length === 0 && results.length > 0 ? "Play it again" : results.some((r) => r.mine) ? "Run again" : "Run"}
                </>
              )}
            </Button>
            {disturbance && (
              <Button onClick={() => live?.push()} disabled={!live || live.pushedAt !== null} data-sweep-push>
                {disturbance}
              </Button>
            )}
          </div>
        </>
      }
    >
      {withPicture && world && (
        <div className="relative w-full" style={{ aspectRatio: plantName === "park" ? "1.8 / 0.56" : "4 / 1.2" }}>
          <World view={plantName === "park" ? { x: [-1.02, 0.78], y: [-0.28, 0.28] } : { x: [-2.25, 1.75], y: [-0.6, 0.6] }} grid={false} scaleBar={false} padding={0} label={sceneLabel}>
            {plantName === "park" ? (
              <ParkScene world={world} pose={pose} payload={payload} />
            ) : (
              <HeadingScene
                world={world}
                pose={pose}
                path={current.slice(0, (scrub !== null && !live ? scrub : current.length - 1) + 1).flatMap((s) => (s.pose ? [s.pose] : []))}
                earlier={behind.map((r) => r.samples.flatMap((s) => (s.pose ? [s.pose] : [])))}
              />
            )}
          </World>
        </div>
      )}
      {withPlot && (
        <div className={cn("relative w-full", plantName === "lift" ? "h-72 sm:h-80" : "h-56 sm:h-64", withPicture && "border-t-2 border-line")}>
          <SweepPlot
            plant={plant}
            samples={current}
            ghosts={lines}
            picked={picked}
            y={y}
            spec={spec ? { settle: spec.settle, band, ceiling } : null}
            area={show.includes("area")}
            slope={show.includes("slope")}
            scrub={live ? null : scrub}
            onScrub={live ? undefined : setScrub}
            lift={plantName === "lift" ? { height: at?.y ?? 0, payload, extra: live ? live.pushedAt !== null : (newest?.pushedAt ?? null) !== null && at !== null && at.t >= (newest?.pushedAt ?? 0) } : null}
            pushedAt={live ? live.pushedAt : (newest?.pushedAt ?? null)}
            pushLabel={disturbance}
            label={plotLabel}
          />
        </div>
      )}
      {show.includes("terms") && (
        <div className="border-t-2 border-line bg-surface">
          <TermBars sample={at} shown={named.length > 0 ? named : ["kp"]} limit={plant.limit} unit={plant.commandUnit} />
        </div>
      )}
      {table && (
        <div className="border-t-2 border-line bg-surface px-2 py-2 sm:px-3" role="group" aria-label="Runs so far">
          <div aria-hidden className="grid grid-cols-[1rem_minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] gap-x-2 px-2 pb-1 text-xs font-semibold text-ink-3">
            <span />
            <span>Run</span>
            {(plantName === "park" ? ["Settled, s", "Closest, m", "Shake, m/s"] : plantName === "heading" ? ["At the door, cm", "", "Heading, °"] : ["Highest, cm", "Settled, s", "Ends at, cm"]).map((name, k) => (
              <span key={k}>{name}</span>
            ))}
          </div>
          <ul className="flex flex-col">
            {live && (
              <li className="grid grid-cols-[1rem_minmax(0,1.3fr)_minmax(0,3fr)] items-center gap-x-2 px-2 py-1.5 text-sm font-bold text-ink">
                <span aria-hidden className="h-1 w-4 rounded-full bg-accent" />
                <span className="tabular truncate">{law === "on-off" ? "On-off" : gainLabel(live.gains, naming)}</span>
                <span className="font-normal text-ink-3">running</span>
              </li>
            )}
            {(live ? results.slice(0, keep) : results.slice(0, keep + 1)).map((r, k) => {
              const latest = !live && k === 0;
              const m = r.metrics;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    disabled={latest}
                    aria-pressed={latest ? undefined : picked === r.id}
                    onClick={() => setPicked(picked === r.id ? null : r.id)}
                    className={cn(
                      "grid w-full grid-cols-[1rem_minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] items-center gap-x-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors duration-150",
                      latest ? "font-bold text-ink" : picked === r.id ? "bg-sunken font-semibold text-ink" : "text-ink-2 [@media(hover:hover)]:hover:bg-sunken",
                    )}
                  >
                    <span aria-hidden className="h-1 w-4 rounded-full" style={{ background: latest ? "var(--accent)" : picked === r.id ? "var(--ink)" : "var(--ink-3)", opacity: latest || picked === r.id ? 1 : 0.5 }} />
                    <span className="tabular truncate">
                      {r.label}
                      {!r.mine && <span className="font-normal text-ink-3"> (start)</span>}
                    </span>
                    {plantName === "park" && (
                      <>
                        <span className="tabular">{m.settle === null ? "never" : fixed(m.settle, 1)}</span>
                        <span className={cn("tabular", m.contact && "text-red")}>{m.contact ? "hit" : fixed(m.peak, 2)}</span>
                        <span className="tabular">{fixed(m.shake, 2)}</span>
                      </>
                    )}
                    {plantName === "heading" && (
                      <>
                        <span className={cn("tabular col-span-2", m.contact && "text-red")}>{m.contact ? "hit the frame" : fixed(m.driftAtDoor, 1)}</span>
                        <span className="tabular">{fixed(-m.error, 1)}</span>
                      </>
                    )}
                    {plantName === "lift" && (
                      <>
                        <span className="tabular">{fixed(m.peak, 1)}</span>
                        <span className="tabular">{m.settle === null ? "never" : fixed(m.settle, 1)}</span>
                        <span className="tabular flex items-center gap-1.5">
                          {fixed(plant.setpoint - m.error, 1)}
                          {r.ok !== null && (r.ok ? <Check aria-label="on target" className="size-3.5 text-green" strokeWidth={3.25} /> : <X aria-label="off target" className="size-3.5 text-ink-3" strokeWidth={3} />)}
                        </span>
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Stage>
  );
}
