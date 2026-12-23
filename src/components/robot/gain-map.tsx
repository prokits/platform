"use client";

import { Eye } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, World, useFrame, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { ErrorStrip, type MapCellView, MapGrid, MapKey, TrackScene } from "./gain-map/art";
import { type Cell, GAIN_NAME, type MapAxis, type MapRover, type MapSetup, type Replay, axisValues, bestOf, isScored, mapTrack, replayOf, scoreCell, slowestOf, tidy, within } from "./gain-map/model";
import { GatePass } from "./motor-bench/gate-pass";
import { usePredictionLock } from "./prediction";

export type GainMapGate =
  /** A tested pair lapped within this many percent of the best lap on the map. */
  | { type: "within"; percent: number }
  /** Every test has been spent. */
  | { type: "used-budget" };

export type GainMapProps = {
  /** What is being tuned. "line": the line follower on chapter 5's test loop, scored by its second lap. */
  plant?: "line";
  /** Which rover drives the loop. "cargo" carries the full crate: motors ten times slower to respond. Defaults to "standard". */
  rover?: MapRover;
  /** Forward speed, m/s. Defaults to 0.5. */
  speed?: number;
  /** The two gains and the values to try for each. `x` runs across, `y` up. List the values: the interesting ones are not evenly spaced. */
  axes: { x: MapAxis; y: MapAxis };
  /** What a test is scored by. "lap-time": the second lap, since the first starts from rest. */
  score?: "lap-time";
  /** How many pairs may be tested before the map is shown. Defaults to 12. */
  budget?: number;
  /** "after-budget" (the default) shows the whole map when the tests run out. "on-request" waits for the learner to ask. */
  reveal?: "after-budget" | "on-request";
  gate?: GainMapGate;
  seed?: number;
  /** The name in the strip above the picture. Keep it to a word or two. */
  title?: string;
  caption?: ReactNode;
};

const fixed = (value: number | null | undefined, decimals: number): string => (value === null || value === undefined || !Number.isFinite(value) ? "–" : value.toFixed(decimals));

/** A lap is played back in about three seconds, and a run that left the tape is never over too quickly to see. */
function playTime(replay: Replay): number {
  return Math.min(4, Math.max(1.6, (replay.to - replay.from) / 4));
}

/**
 * Tuning as a search. A grid of gain pairs, all hidden; pressing one drives the test loop with that pair, plays
 * the lap, and colours the cell by its lap time. After a set number of tests the whole map is shown, with the
 * way the learner went through it.
 *
 *   <GainMap rover="cargo"
 *     axes={{ x: { gain: "kp", values: [1, 2, 3, 4, 6, 8, 12, 16] }, y: { gain: "kd", values: [0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1.2] } }}
 *     budget={12} gate={{ type: "within", percent: 2 }} />
 */
export function GainMap({ rover = "standard", speed = 0.5, axes, budget = 12, reveal = "after-budget", gate, seed = 1, title = "Gain map", caption }: GainMapProps) {
  const lock = usePredictionLock();
  const still = useReducedMotion();
  const setup: MapSetup = useMemo(() => ({ rover, speed, seed }), [rover, speed, seed]);
  const track = mapTrack();
  const xs = axisValues(axes.x);
  const ys = axisValues(axes.y);
  const xGain = axes.x.gain;
  const yGain = axes.y.gain;
  const pairAt = (i: number, j: number): { kp: number; kd: number } => {
    const gains = { kp: 0, kd: 0 };
    gains[xGain] = xs[i];
    gains[yGain] = ys[j];
    return gains;
  };
  // The grid as text, so the effect below can depend on its values and not on the array the lesson passed.
  const gridKey = `${xGain}:${xs.join(",")}|${yGain}:${ys.join(",")}`;

  const [tests, setTests] = useState<{ i: number; j: number }[]>([]);
  const [selected, setSelected] = useState<{ i: number; j: number } | null>(null);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [clock, setClock] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fresh, setFresh] = useState(false);
  // Once shown, the whole map stays shown until the learner starts again.
  const [revealed, setRevealed] = useState(false);

  // Every cell is scored in the background, a few at a time, so the colours are on one scale from the first test
  // and the whole map can appear at once. A lap takes a few milliseconds to work out.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const [xPart, yPart] = gridKey.split("|");
    const [gx, xList] = xPart.split(":");
    const [, yList] = yPart.split(":");
    const pending: [number, number][] = [];
    for (const a of xList.split(",").map(Number)) {
      for (const b of yList.split(",").map(Number)) {
        const [kp, kd] = gx === "kp" ? [a, b] : [b, a];
        if (!isScored(setup, kp, kd)) pending.push([kp, kd]);
      }
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const work = () => {
      const until = performance.now() + 8;
      while (pending.length > 0 && performance.now() < until) {
        const [kp, kd] = pending.pop()!;
        scoreCell(setup, kp, kd);
      }
      if (pending.length > 0) timer = setTimeout(work, 24);
      else setReady(true);
    };
    timer = setTimeout(work, pending.length > 0 ? 150 : 0);
    return () => {
      if (timer !== null) clearTimeout(timer);
    };
  }, [gridKey, setup]);

  const spent = tests.length >= budget;
  const order = (i: number, j: number): number => tests.findIndex((t) => t.i === i && t.j === j) + 1;

  // Once the background pass is done every cell is known; before that, only the ones the learner has tested.
  const all: Cell[] = [];
  const views: MapCellView[][] = ys.map((_, j) =>
    xs.map((__, i) => {
      const { kp, kd } = pairAt(i, j);
      const n = order(i, j);
      const known = ready || n > 0 || revealed;
      const cell = known ? scoreCell(setup, kp, kd) : null;
      if (cell) all.push(cell);
      const pending = playing && fresh && selected !== null && selected.i === i && selected.j === j;
      return { open: n > 0 || revealed, order: n, cell, pending, near: false, best: false };
    }),
  );
  const best = ready || revealed ? bestOf(all) : null;
  const scale = { best: best?.score ?? 11, slowest: slowestOf(all) ?? 16 };
  const percent = gate?.type === "within" ? gate.percent : null;
  if (revealed && best) {
    views.forEach((row) =>
      row.forEach((view) => {
        if (!view.cell) return;
        view.best = view.cell === best;
        view.near = percent !== null && within(view.cell, best, percent);
      }),
    );
  }

  // What the learner has found so far: their tests whose result is in (the one being played does not count yet).
  const done = tests.filter((_, k) => !(playing && fresh && k === tests.length - 1)).map((t) => views[t.j][t.i].cell!);
  const mine = bestOf(done);
  const found = percent !== null && best !== null && done.some((cell) => within(cell, best, percent));

  const finish = () => {
    setPlaying(false);
    lock.finish();
    if (reveal === "after-budget" && spent) setRevealed(true);
  };

  useFrame((dt) => {
    if (!playing || !replay) return;
    const next = clock + (dt * (replay.to - replay.from)) / playTime(replay);
    if (next >= replay.to) {
      setClock(replay.to);
      finish();
    } else setClock(next);
  }, playing);

  const pick = (i: number, j: number) => {
    if (lock.locked) return;
    const tested = order(i, j) > 0;
    if (!tested && !revealed && spent) return;
    const { kp, kd } = pairAt(i, j);
    if (!ready) {
      // The background pass has not finished (the learner was quick): score what is left now, so the colours have their scale.
      for (let b = 0; b < ys.length; b++) for (let a = 0; a < xs.length; a++) scoreCell(setup, pairAt(a, b).kp, pairAt(a, b).kd);
      setReady(true);
    }
    const next = replayOf(setup, kp, kd);
    const isNew = !tested && !revealed;
    if (isNew) {
      setTests((list) => [...list, { i, j }]);
      lock.begin();
    }
    setSelected({ i, j });
    setReplay(next);
    setFresh(isNew);
    if (still) {
      // With reduced motion the lap is not played: its whole path appears at once.
      setClock(next.to);
      setPlaying(false);
      if (isNew) lock.finish();
      if (isNew && reveal === "after-budget" && tests.length + 1 >= budget) setRevealed(true);
    } else {
      setClock(next.from);
      setPlaying(true);
    }
  };

  const reset = () => {
    setTests([]);
    setSelected(null);
    setReplay(null);
    setPlaying(false);
    setFresh(false);
    setRevealed(false);
  };

  // The part of the replay that has been played.
  let shown = 0;
  if (replay) {
    while (shown < replay.samples.length && replay.samples[shown].t <= clock + 1e-9) shown++;
  }
  const path = replay ? replay.samples.slice(0, shown) : [];

  const at = selected ? views[selected.j][selected.i] : null;
  const atGains = selected ? pairAt(selected.i, selected.j) : null;
  const result = at && !at.pending ? at.cell : null;
  const pairName = atGains ? `${GAIN_NAME.kp} ${tidy(atGains.kp)}, ${GAIN_NAME.kd} ${tidy(atGains.kd)}` : "";

  const status: StageStatus | null = playing
    ? { tone: "accent", text: fresh ? "Testing" : "Replaying" }
    : result
      ? result.score === null
        ? { tone: "red", text: "Left the tape" }
        : revealed && found && at?.near
          ? { tone: "green", text: `Lap ${result.score.toFixed(2)} s` }
          : { tone: "ink", text: `Lap ${result.score.toFixed(2)} s` }
      : null;

  const left = Math.max(0, budget - tests.length);
  let message: ReactNode;
  if (revealed && best && best.score !== null) {
    const bestName = `${GAIN_NAME.kp} ${tidy(best.kp)}, ${GAIN_NAME.kd} ${tidy(best.kd)}`;
    if (!mine || mine.score === null) message = `None of your tests finished two laps. The best lap on the map is ${best.score.toFixed(2)} s, at ${bestName}. Start again to search with ${budget} new tests.`;
    else {
      const off = ((mine.score - best.score) / best.score) * 100;
      const gap = off < 0.05 ? "the best lap on the map" : `${off.toFixed(1)}% off the best lap on the map, ${best.score.toFixed(2)} s at ${bestName}`;
      message =
        percent === null || found
          ? `Your best test lapped in ${mine.score.toFixed(2)} s: ${gap}.${percent !== null ? ` The green outline holds every pair within ${percent}%.` : ""} Press any pair to watch its lap.`
          : `Your best test lapped in ${mine.score.toFixed(2)} s: ${gap}. Start again to search with ${budget} new tests.`;
    }
  } else if (playing && fresh) message = `Testing ${pairName}.`;
  else if (result && result.score === null) message = `${pairName} left the tape after ${fixed(result.left, 1)} s.${spent && !revealed ? " No tests left." : ""}`;
  else if (result) message = `${pairName} lapped in ${fixed(result.score, 2)} s.${spent && !revealed ? " No tests left." : ""}`;
  else message = `Press a pair of gains to test it. Each test costs a lap, and you have ${budget}.`;

  const gateDone = gate?.type === "within" ? found : gate?.type === "used-budget" ? spent && !playing : false;
  const hint = gate?.type === "within" ? `Find a pair that laps within ${gate.percent}% of the best.` : "Use all of your tests.";
  const { minX, maxX, minY, maxY } = track.world.bounds;
  const rim = 0.07;

  return (
    <Stage
      title={title}
      status={status}
      aspect="auto"
      caption={caption}
      onReset={tests.length > 0 || revealed ? reset : undefined}
      readouts={
        <>
          {gate && <GatePass hint={hint} done={gateDone} />}
          <Readouts>
            <Readout label="Tests left" value={String(left)} />
            <Readout label={GAIN_NAME.kp} value={atGains ? tidy(atGains.kp) : "–"} tone="orange" />
            <Readout label={GAIN_NAME.kd} value={atGains ? tidy(atGains.kd) : "–"} tone="orange" />
            <Readout label="Lap" value={result ? (result.score === null ? "off" : fixed(result.score, 2)) : "–"} unit={result && result.score !== null ? "s" : undefined} tone="accent" />
            <Readout label="Your best" value={mine ? fixed(mine.score, 2) : "–"} unit={mine ? "s" : undefined} tone="green" />
          </Readouts>
        </>
      }
      controls={
        reveal === "on-request" && !revealed ? (
          <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
            <Button onClick={() => setRevealed(true)} disabled={tests.length === 0 || playing} data-map-reveal>
              <Eye className="size-4" strokeWidth={2.5} /> Show the whole map
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="@container/map w-full" data-gain-map data-ready={ready || undefined} data-revealed={revealed || undefined}>
        <div className="flex flex-col @xl/map:flex-row">
          <div className="flex min-w-0 flex-col @xl/map:w-[41%]">
            {/* On a narrow screen the loop is kept small, so the map below it is on screen while a lap plays. */}
            <div className="relative mx-auto w-full max-w-[17rem] @xl/map:max-w-none" style={{ aspectRatio: `${maxX - minX + 2 * rim} / ${maxY - minY + 2 * rim}` }}>
              <World
                view={{ x: [minX - rim, maxX + rim], y: [minY - rim, maxY + rim] }}
                grid={false}
                scaleBar={false}
                padding={0}
                label={`The test loop seen from above: a rounded rectangle of dark tape in a walled room, with the ${rover === "cargo" ? "rover carrying its crate" : "rover"} on the start line${path.length > 1 ? " and the lap it has driven drawn behind it" : ""}.`}
              >
                <TrackScene track={track} path={path} rover={rover} />
              </World>
            </div>
            <div className="flex flex-1 flex-col border-t-2 border-line bg-surface">
              <div className="px-3 pt-2 text-xs font-bold text-ink-2">Steering error over the lap</div>
              <ErrorStrip samples={replay?.samples ?? []} shown={shown} span={replay ? [replay.from, replay.to] : [0, 1]} />
            </div>
          </div>
          <div className="min-w-0 flex-1 border-t-2 border-line bg-surface p-3 @xl/map:border-t-0 @xl/map:border-l-2">
            <MapGrid
              x={{ gain: xGain, values: xs }}
              y={{ gain: yGain, values: ys }}
              cells={views}
              selected={selected}
              scale={scale}
              revealed={revealed}
              disabled={lock.locked || (spent && !revealed)}
              reason={lock.locked ? lock.reason : "No tests left"}
              path={revealed ? tests : []}
              onPick={pick}
            />
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t-2 border-line bg-surface px-3 py-3">
          <MapKey scale={scale} revealed={revealed} percent={percent} />
          <p className="text-sm font-medium text-ink-2" aria-live="polite" data-map-message>
            {message}
          </p>
        </div>
      </div>
    </Stage>
  );
}
