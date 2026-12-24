"use client";

import { Pause, Play } from "lucide-react";
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";
import { Readout, Readouts, RoverGlyph, Stage, type StageStatus, type View, World, WorldScene, useFrame, useRedraw, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { roverParams, roverView } from "@/lib/python/scenes";
import type { SceneInput } from "@/lib/python/types";
import { CELL_KEYS_HINT, cellKeys } from "../grid-search/keys";
import type { Cell } from "../grid-search/model";
import { PickedCell } from "../grid-search/picture";
import { GatePass } from "../motor-bench/gate-pass";
import { usePredictionLock } from "../prediction";
import { roverScene, sceneKey } from "../scene";
import { useOnScreen } from "../use-on-screen";
import type { Wander } from "../wander";
import { MARKED, MappingRun } from "./mapping";

/** How the lesson drives the rover: the careful wander, with any of its numbers changed. */
export type ScanAutopilot = { type: "wander" } & Partial<Pick<Wander, "speed" | "near" | "clear" | "turn">>;

export type ScanGridProps = {
  scene: SceneInput;
  /** Readings in a scan. Defaults to the scene's scanner, or 36. */
  beams?: number;
  /** Spread of the wobble in each reading, m. Defaults to the scene's own, or 0.01. */
  noise?: number;
  autopilot?: ScanAutopilot;
  /** How long the rover wanders, s. Defaults to 30. */
  duration?: number;
  /** The part of a long room to show. Defaults to the scene's own view. */
  view?: { x: [number, number]; y: [number, number] };
  gate?: { type: "ran" };
  title?: string;
  caption?: ReactNode;
};

/** What the picture shows under the marks. */
type Show = "room" | "marks" | "map";

const SHOWS: { value: Show; label: string }[] = [
  { value: "room", label: "Room" },
  { value: "marks", label: "Marks" },
  { value: "map", label: "Against the map" },
];
const SPEEDS = [
  { value: "1", label: "1×" },
  { value: "4", label: "4×" },
];

/** The side of a cell, m: the grid chapter 8 plans on. */
const CELL = 0.1;
/** Seconds between scans. */
const EVERY = 1;
/** How long a scan's rays stay in the picture, s of the rover's time. */
const LINGER = 0.7;
const PAIR = "max-sm:min-w-[45%]";

const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en-GB")} ${count === 1 ? one : many}`;
const B = ({ children }: { children: ReactNode }) => <b className="tabular font-bold text-ink">{children}</b>;

/**
 * ScanView's grid mode: the rover wanders the room by itself over an empty grid, scanning once a second, and the cell
 * each reading ends in is marked. Light after one reading, dark after two or more.
 */
export function ScanGrid({ scene: sceneInput, beams: beamCount, noise: noiseInput, autopilot, duration = 30, view: viewInput, gate, title, caption }: ScanGridProps) {
  const lock = usePredictionLock();
  const redraw = useRedraw();
  const [frame, onScreen] = useOnScreen();

  const key = sceneKey(sceneInput);
  // The lesson file passes the scene as a literal: resolve it once per distinct value.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const scene = useMemo(() => roverScene(sceneInput), [key]);
  const beams = beamCount ?? (scene.scanner && scene.scanner > 0 ? scene.scanner : 36);
  const noise = noiseInput ?? scene.noise?.range ?? 0.01;
  const wander = autopilot ? { speed: autopilot.speed, near: autopilot.near, clear: autopilot.clear, turn: autopilot.turn } : {};
  const wanderKey = JSON.stringify(wander);

  const runKey = [key, beams, noise, duration, wanderKey].join("|");
  const make = () =>
    new MappingRun({
      world: scene.world,
      params: roverParams(scene),
      beams,
      noise,
      cell: CELL,
      duration,
      every: EVERY,
      wander: JSON.parse(wanderKey) as Partial<Wander>,
      seed: 4,
    });
  const [kept, setKept] = useState(() => ({ key: runKey, run: make(), playing: false }));
  let now = kept;
  if (kept.key !== runKey) {
    now = { key: runKey, run: make(), playing: false };
    setKept(now);
  }
  const { run, playing } = now;

  const [speed, setSpeed] = useState(1);
  const [show, setShow] = useState<Show>("room");
  const [picked, setPicked] = useState<Cell | null>(null);
  const [ran, setRan] = useState(false);

  useFrame((dt) => {
    // A long gap between frames (a tab left and come back to) is not made up in one jump.
    run.advance(Math.min(dt, 0.1) * speed);
    if (run.done) {
      setKept((k) => ({ ...k, playing: false }));
      setRan(true);
      lock.finish();
    }
    redraw();
  }, playing && !run.done && onScreen);

  const started = run.time > 0;
  const play = () => {
    lock.begin();
    setPicked(null);
    if (run.done) setKept({ key: runKey, run: make(), playing: true });
    else setKept({ ...now, playing: !playing });
  };
  const reset = () => {
    setKept({ key: runKey, run: make(), playing: false });
    setPicked(null);
  };

  const { map } = run;
  const count = run.counts();
  const shot = run.last;
  const bare = useMemo(() => ({ ...scene.world, obstacles: [] }), [scene]);
  const view: View = viewInput ?? roverView(scene);
  const ratio = (view.x[1] - view.x[0]) / (view.y[1] - view.y[0]);
  const pickedMarks = picked ? run.marksAt(picked[0], picked[1]) : 0;
  const pickedSolid = picked ? map.rows[picked[1]][picked[0]] !== "." : false;

  const status: StageStatus | null = run.done ? { tone: "green", text: "Wander finished" } : playing ? { tone: "accent", text: "Scanning" } : null;

  let working: ReactNode;
  if (picked) {
    working = (
      <>
        Cell{" "}
        <B>
          ({picked[0]}, {picked[1]})
        </B>
        : {pickedMarks === 0 ? "no reading has ended here" : <B>{plural(pickedMarks, "reading has", "readings have")} ended here</B>}
        {pickedMarks === 1 ? ", which is not enough to mark it" : ""}. The map says it is {pickedSolid ? "blocked" : "free"}.
      </>
    );
  } else if (!shot) {
    working = (
      <>
        The grid is empty. Once a second the rover takes a scan of {beams} readings, and the cell each reading ends in gets a mark: light after one, dark after {MARKED === 2 ? "two" : MARKED} or more.
      </>
    );
  } else if (run.done) {
    const walls = run.wrongAtWalls();
    working = (
      <>
        <B>{plural(run.scans, "scan")}</B>, and <B>{plural(count.marked, "cell")}</B> marked. Of the <B>{count.wrong}</B> marked where the map says free, <B>{walls}</B> run along the walls. Tap a cell to see how many readings ended in it.
      </>
    );
  } else {
    const off = shot.ends.length - shot.onMap;
    working = (
      <>
        Scan <B>{shot.number}</B>: <B>{shot.onMap}</B> of its {beams} readings ended in a cell.
        {off > 0 ? ` ${off} ended just beyond a wall, off the map${shot.missed > 0 ? `, and ${shot.missed} met nothing in reach` : ""}.` : shot.missed > 0 ? ` ${shot.missed} met nothing in reach.` : ""}
      </>
    );
  }

  const describe = `${scene.title} seen from above with a grid of ${map.cols} by ${map.count} cells over it. The rover has taken ${plural(run.scans, "scan")}. ${plural(count.marked, "cell is", "cells are")} marked: ${count.found} of the map's ${count.blocked} blocked cells, and ${count.wrong} the map says are free.`;

  return (
    <div ref={frame}>
      <Stage
        title={title ?? scene.title}
        status={status}
        aspect={Math.min(2.4, Math.max(1, ratio))}
        aspectMobile={Math.min(2, Math.max(0.95, ratio))}
        caption={caption}
        onReset={started ? reset : undefined}
        controlColumns={1}
        readouts={
          <>
            {gate && <GatePass hint="Let the rover wander to the end to continue." done={ran} />}
            <Readouts>
              <Readout className={PAIR} label="Scans taken" value={String(run.scans)} unit={`of ${run.scansDue}`} tone="cyan" />
              <Readout className={PAIR} label="Cells marked" value={String(count.marked)} />
              <Readout className={PAIR} label={`Of the map's ${count.blocked} blocked cells, found`} value={String(count.found)} tone="green" />
              <Readout className={PAIR} label="Marked where the map says free" value={String(count.wrong)} tone="red" />
            </Readouts>
          </>
        }
        controls={
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-3 sm:col-span-full">
              <Button variant={playing ? "secondary" : "primary"} onClick={play} disabled={lock.locked} data-scan-run>
                {playing ? <Pause aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4" strokeWidth={2.5} />}
                {lock.locked ? lock.reason : playing ? "Pause" : run.done ? "Run again" : started ? "Carry on" : "Run"}
              </Button>
              <Segmented aria-label="Speed" value={String(speed)} onChange={(value) => setSpeed(Number(value))} options={SPEEDS} />
              <Segmented aria-label="What the picture shows" value={show} onChange={setShow} options={SHOWS} className="[&>button]:whitespace-nowrap [&>button]:max-sm:px-2.5" />
            </div>
            <Key compare={show === "map"} />
            <p className="rounded-xl border-2 border-line px-3.5 py-2.5 text-sm font-medium leading-relaxed text-ink-2 sm:col-span-full" aria-live={playing ? "off" : "polite"} data-scan-work>
              {working}
            </p>
          </>
        }
      >
        <div
          className="absolute inset-0 -outline-offset-4"
          role="group"
          aria-label={`The grid. ${CELL_KEYS_HINT}`}
          tabIndex={0}
          onKeyDown={cellKeys({ cols: map.cols, rows: map.count, picked, first: run.cellAt(run.rover.pose) ?? [0, 0], disabled: lock.locked, pick: setPicked })}
          data-scan-grid={show}
          data-scan-count={run.scans}
          data-scan-done={run.done ? "" : undefined}
          data-scan-playing={playing ? "" : undefined}
          data-scan-picked={picked ? `${picked[0]},${picked[1]}` : undefined}
        >
          <World
            view={view}
            grid={false}
            scaleBar={false}
            padding={14}
            label={describe}
            cursor="pointer"
            onPointer={(point, phase) => {
              if (phase !== "down" || lock.locked) return;
              const cell = run.cellAt(point);
              if (!cell) return;
              setPicked((p) => (p && p[0] === cell[0] && p[1] === cell[1] ? null : cell));
            }}
          >
            <WorldScene world={show === "room" ? scene.world : bare} grid={false} />
            <Marks run={run} compare={show === "map"} />
            <Trail run={run} />
            {shot && <Flash run={run} />}
            {picked && <PickedCell map={map} cell={picked} />}
            <RoverGlyph pose={run.rover.pose} />
          </World>
        </div>
      </Stage>
    </div>
  );
}

/** The grid, the marks in it and, when comparing, the map's own blocked cells behind them. */
function Marks({ run, compare }: { run: MappingRun; compare: boolean }) {
  const w = useWorld();
  const { map } = run;
  const size = w.s(map.cell);
  const x0 = w.x(map.left);
  const y0 = w.y(map.top);
  const box = (col: number, row: number) => `M${(x0 + col * size).toFixed(1)} ${(y0 + row * size).toFixed(1)}h${size.toFixed(1)}v${size.toFixed(1)}h${(-size).toFixed(1)}z`;

  let lines = "";
  for (let c = 0; c <= map.cols; c++) lines += `M${(x0 + c * size).toFixed(1)} ${y0.toFixed(1)}v${(map.count * size).toFixed(1)}`;
  for (let r = 0; r <= map.count; r++) lines += `M${x0.toFixed(1)} ${(y0 + r * size).toFixed(1)}h${(map.cols * size).toFixed(1)}`;

  const solid = (col: number, row: number) => map.rows[row]?.[col] !== undefined && map.rows[row][col] !== ".";
  let once = "";
  let marked = "";
  let agreed = "";
  let differ = "";
  let truth = "";
  let edge = "";
  for (let row = 0; row < map.count; row++) {
    for (let col = 0; col < map.cols; col++) {
      const n = run.marksAt(col, row);
      const blocked = solid(col, row);
      if (n > 0 && n < MARKED) once += box(col, row);
      else if (n >= MARKED) {
        if (!compare) marked += box(col, row);
        else if (blocked) agreed += box(col, row);
        else differ += box(col, row);
      }
      if (!compare || !blocked) continue;
      truth += box(col, row);
      // The outline of what the map says is blocked: every side of a blocked cell that faces a free one, or the map's edge.
      const x = x0 + col * size;
      const y = y0 + row * size;
      if (!solid(col, row - 1)) edge += `M${x.toFixed(1)} ${y.toFixed(1)}h${size.toFixed(1)}`;
      if (!solid(col, row + 1)) edge += `M${x.toFixed(1)} ${(y + size).toFixed(1)}h${size.toFixed(1)}`;
      if (!solid(col - 1, row)) edge += `M${x.toFixed(1)} ${y.toFixed(1)}v${size.toFixed(1)}`;
      if (!solid(col + 1, row)) edge += `M${(x + size).toFixed(1)} ${y.toFixed(1)}v${size.toFixed(1)}`;
    }
  }
  return (
    <g>
      {truth && <path d={truth} fill="var(--cell-grown)" opacity={0.7} data-scan-truth />}
      {once && <path d={once} fill="var(--cell-grown)" data-scan-once />}
      {marked && <path d={marked} fill="var(--cell-blocked)" data-scan-marked />}
      {agreed && <path d={agreed} fill="var(--green)" opacity={0.62} data-scan-marked="found" />}
      {differ && <path d={differ} fill="var(--red)" opacity={0.5} data-scan-marked="free" />}
      <path d={lines} fill="none" stroke="var(--cell-line)" strokeWidth={size < 9 ? 0.5 : 0.75} opacity={size < 9 ? 0.7 : 1} />
      {edge && <path d={edge} fill="none" stroke="var(--ink)" strokeWidth={1.75} strokeLinecap="square" opacity={0.75} />}
    </g>
  );
}

/** Where the rover has been. */
function Trail({ run }: { run: MappingRun }) {
  const w = useWorld();
  if (run.trail.length < 2) return null;
  let d = "";
  for (let i = 0; i < run.trail.length; i++) d += `${i === 0 ? "M" : "L"}${w.x(run.trail[i].x).toFixed(1)} ${w.y(run.trail[i].y).toFixed(1)}`;
  return <path d={d} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={0.3} data-scan-trail />;
}

/** The newest scan: a ray to where each reading ended, fading as the rover drives on. */
function Flash({ run }: { run: MappingRun }) {
  const w = useWorld();
  const shot = run.last;
  if (!shot) return null;
  const fade = Math.max(0, 1 - (run.time - shot.at) / LINGER);
  if (fade <= 0) return null;
  const o = w.p(shot.from);
  let rays = "";
  for (const end of shot.ends) rays += `M${o.x.toFixed(1)} ${o.y.toFixed(1)}L${w.x(end.x).toFixed(1)} ${w.y(end.y).toFixed(1)}`;
  return (
    <g opacity={fade} data-scan-flash>
      <path d={rays} fill="none" stroke="var(--cyan)" strokeWidth={1.25} strokeLinecap="round" opacity={0.5} />
      {shot.ends.map((end, i) => (
        <circle key={i} cx={w.x(end.x)} cy={w.y(end.y)} r={2.5} fill="var(--cyan)" />
      ))}
    </g>
  );
}

/** A shade as it looks on the floor: the swatch has the mat's colour under it, as the cells do. */
const shade = (overlay: string): CSSProperties => ({ background: `linear-gradient(${overlay}, ${overlay}), var(--mat)` });

/** What the shades mean. */
function Key({ compare }: { compare: boolean }) {
  const item = (swatch: string, text: string, style?: CSSProperties) => (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn("size-3.5 shrink-0 rounded-[3px] border border-line-2", swatch)} style={style} />
      {text}
    </span>
  );
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-ink-3 sm:col-span-full" data-scan-key>
      {item("", "One reading ended here", shade("var(--cell-grown)"))}
      {compare ? (
        <>
          {item("", "Marked: the map agrees", { background: "var(--green)", opacity: 0.62 })}
          {item("", "Marked: the map says free", { background: "var(--red)", opacity: 0.5 })}
          {item("border-ink", "Blocked on the map", shade("var(--cell-grown)"))}
        </>
      ) : (
        item("", "Two or more: marked", shade("var(--cell-blocked)"))
      )}
    </div>
  );
}
