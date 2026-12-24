"use client";

import { Pause, Play, StepForward } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import type { Vec2 } from "@/lib/math/vec";
import { Readout, Readouts, RoverGlyph, Stage, type StageStatus, World, WorldScene, useConst, useFrame, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { SceneInput } from "@/lib/python/types";
import { tidy } from "./frame-explorer/geometry";
import { type Algorithm, type Cell, GridSearcher, Pace, grow, mapFromRows, mapFromWorld, onMap, routeCells, routeSteps, tally, toCell, toXY } from "./grid-search/model";
import { CELL_KEYS_HINT, cellKeys } from "./grid-search/keys";
import { type CellNumbers, CellNumbersLayer, GridLayer, Marker, PickedCell, RouteLine, SearchLayer, roomFromMap } from "./grid-search/picture";
import { GatePass } from "./motor-bench/gate-pass";
import { usePredictionLock } from "./prediction";
import { roverScene, sceneKey } from "./scene";
import { useOnScreen } from "./use-on-screen";

export type GridSearchSwitch = "newest-first" | "algorithm" | "diagonal";

export type GridSearchGate =
  /** Map mode: every cell size has been shown. */
  | { type: "tried-sizes" }
  /** The learner has checked at least this many cells, with Step or Play. */
  | { type: "steps"; count: number }
  /** A search has run to its end. */
  | { type: "ran" }
  /** A search has run to its end at each of these amounts of growth. */
  | { type: "tried"; values: number[] };

export type GridSearchProps = {
  /**
   * "map": the room with a grid laid over it and a switch for the cell size. "step": a search the learner advances
   * one cell at a time. "run": a search that plays to its end with a counter climbing.
   */
  mode: "map" | "step" | "run";
  /** "scene" (the default): the scene's own map. Or rows written out, top row first, "#" blocked and "." free. */
  grid?: "scene" | string[];
  /** The room, by name or as an object. Defaults to "plan-flat". Not used when `grid` is rows. */
  scene?: SceneInput;
  /** Map mode: the cell sizes on offer, m. Defaults to 5, 10 and 20 cm. Every other mode uses 10 cm. */
  cellSizes?: number[];
  /** Where the search starts, as (col, row). Defaults to the cell the scene's rover starts in. */
  start?: [number, number];
  /** Where it is going, as (col, row). Defaults to the cell holding the scene's first goal. */
  goal?: [number, number];
  /** Defaults to "bfs", breadth-first search. */
  algorithm?: Algorithm;
  /** Controls shown under the picture: "Take the newest cell first", a choice of search, "Diagonal steps". */
  switches?: GridSearchSwitch[];
  /** Grow the blocked cells by this many cells; `{ max }` gives the learner a slider from 0. */
  inflate?: number | { max: number };
  /** What a found cell shows. Defaults to "steps" in step mode and "none" otherwise. */
  numbers?: "none" | "steps" | "steps+guess";
  /** Cells checked per second while playing. Defaults to 60 in run mode and 5 in step mode. */
  speed?: number;
  gate?: GridSearchGate;
  title?: string;
  caption?: ReactNode;
};

type Settings = { cell: number; algorithm: Algorithm; newestFirst: boolean; diagonal: boolean; growth: number };
type Run = { key: string; searcher: GridSearcher; ghost: Vec2[] | null; playing: boolean };

/** Readouts sit two to a row on a phone. */
const PAIR = "max-sm:min-w-[45%]";
const SEARCHES: { value: Algorithm; label: string }[] = [
  { value: "bfs", label: "Breadth-first" },
  { value: "astar", label: "A*" },
  { value: "greedy", label: "Greedy" },
];
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const cellText = (cell: Cell) => `(${cell[0]}, ${cell[1]})`;
const cm = (metres: number) => `${Number((metres * 100).toFixed(1))} cm`;
const steps = (count: number) => (Math.abs(count - Math.round(count)) < 1e-9 ? String(Math.round(count)) : count.toFixed(1));
const plural = (count: number, one: string, many = `${one}s`) => `${steps(count)} ${count === 1 ? one : many}`;
const B = ({ children }: { children: ReactNode }) => <b className="tabular font-bold text-ink">{children}</b>;

/**
 * A grid you can search by hand: see a room become cells, check one cell at a time, and compare searches by how many
 * cells they check. Its counts are the ones the course's own Python prints (see grid-search/model.ts).
 */
export function GridSearch({
  mode,
  grid = "scene",
  scene = "plan-flat",
  cellSizes = [0.05, 0.1, 0.2],
  start: startInput,
  goal: goalInput,
  algorithm = "bfs",
  switches = [],
  inflate = 0,
  numbers: numbersInput,
  speed,
  gate,
  title,
  caption,
}: GridSearchProps) {
  const lock = usePredictionLock();
  const redraw = useRedraw();
  const pace = useConst(() => new Pace());
  const [frame, onScreen] = useOnScreen();

  const hand = Array.isArray(grid);
  const rowsKey = hand ? grid.join("/") : "";
  const key = sceneKey(scene);
  // The lesson file passes the scene and the rows as literals: resolve each once per distinct value.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const resolved = useMemo(() => roverScene(scene), [key]);

  const slider = typeof inflate === "object" ? Math.max(1, Math.round(inflate.max)) : null;
  const sizes = cellSizes.length > 0 ? cellSizes : [0.1];
  const first: Settings = {
    cell: mode === "map" ? (sizes.includes(0.1) ? 0.1 : sizes[0]) : 0.1,
    algorithm,
    newestFirst: false,
    diagonal: false,
    growth: typeof inflate === "number" ? Math.max(0, Math.round(inflate)) : 0,
  };
  const firstKey = JSON.stringify(first);
  const [kept, setKept] = useState({ key: firstKey, settings: first });
  let settings = kept.settings;
  if (kept.key !== firstKey) {
    settings = first;
    setKept({ key: firstKey, settings: first });
  }
  const change = (next: Partial<Settings>) => setKept((k) => ({ key: k.key, settings: { ...k.settings, ...next } }));

  const base = useMemo(() => (hand ? mapFromRows(rowsKey.split("/")) : mapFromWorld(resolved.world, settings.cell)), [hand, rowsKey, resolved, settings.cell]);
  const map = useMemo(() => grow(base, settings.growth), [base, settings.growth]);
  const floor = useMemo(() => (hand ? roomFromMap(base) : resolved.world), [hand, base, resolved]);
  const count = tally(map);

  const dock = resolved.world.goals?.[0];
  const from: Cell = startInput ?? (hand ? [0, map.count - 1] : toCell(base, resolved.world.start.x, resolved.world.start.y));
  const to: Cell = goalInput ?? (hand || !dock ? [map.cols - 1, 0] : toCell(base, dock.x, dock.y));
  const ownStart = !hand && !startInput;
  const ownGoal = !hand && !goalInput && !!dock;
  const startName = ownStart ? "the rover" : "S";
  const goalName = ownGoal ? `the ${(dock?.label ?? "goal").toLowerCase()}` : "G";

  const searchKey = [hand ? rowsKey : key, settings.cell, settings.growth, from.join(","), to.join(","), settings.algorithm, settings.newestFirst, settings.diagonal].join("|");
  const make = () => new GridSearcher(map, from, to, { algorithm: settings.algorithm, newestFirst: settings.newestFirst && settings.algorithm === "bfs", diagonal: settings.diagonal });
  const [run, setRun] = useState<Run>(() => ({ key: searchKey, searcher: make(), ghost: null, playing: false }));
  let now = run;
  if (run.key !== searchKey) {
    // A switch changed: start again, and keep the route just found as a faint ghost to compare against.
    const last = run.searcher.route();
    const replay = mode === "run" && !lock.locked && (run.playing || run.searcher.done);
    now = { key: searchKey, searcher: make(), ghost: last ? last.map((cell) => toXY(run.searcher.map, cell)) : run.ghost, playing: replay };
    setRun(now);
  }
  const searcher = now.searcher;

  const [seen, setSeen] = useState<{ sizes: number[]; growths: number[]; ran: boolean; checked: number }>({ sizes: [first.cell], growths: [], ran: false, checked: 0 });
  const [picked, setPicked] = useState<Cell | null>(null);
  const [order, setOrder] = useState(false);

  // What a question wrapped round this is about: with a switch or a slider on show, a run answers it only once the
  // learner has moved one of them (all the way, for the slider).
  const answers = (switches.length === 0 && slider === null) || settings.newestFirst || settings.diagonal || settings.algorithm !== algorithm || (slider !== null && settings.growth === slider);

  /** The search has just reached its end. */
  const ended = () => {
    setRun((r) => ({ ...r, playing: false }));
    setSeen((s) => ({ ...s, ran: true, growths: s.growths.includes(settings.growth) ? s.growths : [...s.growths, settings.growth] }));
    if (answers) lock.finish();
  };
  /** Check up to `cells` cells. */
  const advance = (cells: number) => {
    let did = 0;
    while (did < cells && searcher.step()) did++;
    if (did > 0 && mode === "step") setSeen((s) => ({ ...s, checked: s.checked + did }));
    if (searcher.done) ended();
    redraw();
  };

  const rate = Math.max(1, speed ?? (mode === "run" ? 60 : 5));
  useFrame((dt) => {
    const due = pace.take(dt, rate);
    if (due > 0) advance(due);
  }, now.playing && !searcher.done && onScreen);

  const stepOnce = () => {
    lock.begin();
    setPicked(null);
    advance(1);
  };
  const play = () => {
    lock.begin();
    pace.clear();
    setPicked(null);
    if (searcher.done) setRun({ ...now, searcher: make(), playing: true });
    else setRun({ ...now, playing: !now.playing });
  };
  const reset = () => {
    pace.clear();
    setKept({ key: firstKey, settings: first });
    setRun({ key: searchKey, searcher: make(), ghost: null, playing: false });
    setPicked(null);
    setOrder(false);
  };
  const setCell = (cell: number) => {
    change({ cell });
    setPicked(null);
    setSeen((s) => (s.sizes.includes(cell) ? s : { ...s, sizes: [...s.sizes, cell] }));
  };

  const route = searcher.route();
  const startFree = map.rows[from[1]]?.[from[0]] === ".";
  const goalFree = map.rows[to[1]]?.[to[0]] === ".";
  const routePoints = route ? route.map((cell) => toXY(map, cell)) : null;
  const length = route ? routeCells(route) * map.cell : 0;
  const started = searcher.checked > 0;
  const numbers: CellNumbers = order ? "order" : (numbersInput ?? (mode === "step" ? "steps" : "none"));
  const pickedKey = picked && onMap(map, picked[0], picked[1]) ? searcher.key(picked) : null;
  const pickedSteps = pickedKey === null ? undefined : searcher.stepsTo(pickedKey);
  const way = mode !== "map" && pickedKey !== null && pickedSteps !== undefined && !route ? searcher.wayTo(pickedKey).map((cell) => toXY(map, cell)) : null;

  const passed =
    gate?.type === "tried-sizes"
      ? sizes.every((size) => seen.sizes.includes(size))
      : gate?.type === "steps"
        ? seen.checked >= gate.count
        : gate?.type === "ran"
          ? seen.ran
          : gate?.type === "tried"
            ? gate.values.every((value) => seen.growths.includes(value))
            : false;
  const hint =
    gate?.type === "tried-sizes"
      ? "Try every cell size to continue."
      : gate?.type === "steps"
        ? `Check ${plural(gate.count, "cell")} to continue.`
        : gate?.type === "tried"
          ? `Run the search with the blocked cells grown by ${gate.values.join(", ").replace(/, ([^,]*)$/, " and $1")} to continue.`
          : "Let the search run to its end to continue.";

  const status: StageStatus | null = mode === "map" || !searcher.done ? null : route ? { tone: "green", text: "Route found" } : { tone: "red", text: "No route" };

  const rule =
    settings.algorithm === "astar"
      ? "the frontier cell with the smallest steps so far plus guess"
      : settings.algorithm === "greedy"
        ? "the frontier cell with the smallest guess"
        : settings.newestFirst
          ? "the newest cell on the frontier"
          : "the oldest cell on the frontier";
  const lastKey = searcher.order.length > 0 ? searcher.order[searcher.order.length - 1] : null;
  const lastCell = lastKey === null ? null : searcher.cellOf(lastKey);
  const lastSteps = lastKey === null ? 0 : (searcher.stepsTo(lastKey) ?? 0);
  const working: ReactNode =
    picked && mode === "map" ? (
      <>
        Cell <B>{cellText(picked)}</B>: column {picked[0]}, row {picked[1]}. Its middle is at{" "}
        <B>
          ({tidy(toXY(map, picked).x)}, {tidy(toXY(map, picked).y)})
        </B>{" "}
        in the room, and it is {map.rows[picked[1]][picked[0]] === "." ? "free" : "blocked"}.
      </>
    ) : mode === "map" ? (
      <>Columns count from the left edge and rows from the top, both from 0. Tap a cell to see its column, its row and where its middle is in the room.</>
    ) : picked && pickedSteps !== undefined && pickedKey !== null ? (
      <>
        Cell <B>{cellText(picked)}</B> is <B>{plural(pickedSteps, "step")}</B> from {startName}
        {searcher.foundFrom(pickedKey) ? (
          <>
            . It was found from <B>{cellText(searcher.foundFrom(pickedKey) ?? picked)}</B>
          </>
        ) : null}
        {way ? "; the dotted line is the way back." : "."}
      </>
    ) : picked ? (
      <>
        Cell <B>{cellText(picked)}</B> has not been found{map.rows[picked[1]]?.[picked[0]] === "." ? " yet" : ": it is blocked"}.
      </>
    ) : !started ? (
      <>
        {startName === "S" ? "S" : "The rover's cell"} is on the frontier: found, but not checked yet. {mode === "step" ? "Step" : "Each turn"} takes {rule} and checks it.
      </>
    ) : searcher.done && route ? (
      <>
        Checked {goalName}: the route is <B>{plural(routeSteps(route), "step")}</B>
        {settings.diagonal ? (
          <>
            , <B>{length.toFixed(2)} m</B> long
          </>
        ) : null}
        , found after checking <B>{plural(searcher.checked, "cell")}</B>.
      </>
    ) : searcher.done && !startFree ? (
      <>
        {startName === "S" ? "S is" : "The rover's own cell is"} blocked now, so the search has nowhere to go{goalFree ? "" : `, and ${goalName === "G" ? "G's cell" : `${goalName}'s cell`} is blocked too`}: there is no route.
      </>
    ) : searcher.done ? (
      <>
        The frontier is empty after <B>{plural(searcher.checked, "cell")}</B>, and {goalName} was never found: there is no route.
      </>
    ) : lastCell ? (
      <>
        Checked <B>{cellText(lastCell)}</B>, {plural(lastSteps, "step")} from {startName}
        {settings.algorithm !== "bfs" ? <>, with a guess of {steps(searcher.guess(lastCell))} to go</> : null}.{" "}
        {searcher.lastFound === 0 ? "Nothing new beside it." : `It found ${plural(searcher.lastFound, "new cell")} beside it.`}
      </>
    ) : null;

  const describe =
    `${hand ? "A small room" : resolved.title} seen from above as a grid of ${map.cols} by ${map.count} cells, ${count.blocked + count.grown} of them blocked. ` +
    (mode === "map"
      ? `Each cell is ${cm(map.cell)} across.`
      : `The search has checked ${plural(searcher.checked, "cell")} and ${searcher.frontierSize} wait on the frontier. ${
          searcher.done ? (route ? `The route from ${startName} to ${goalName} is ${plural(routeSteps(route), "step")}.` : "There is no route.") : ""
        }`);

  const ratio = map.cols / map.count;
  const controls = (
    <>
      {mode === "map" && sizes.length > 1 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:col-span-full">
          <span className="text-sm font-bold text-ink-2">Cell size</span>
          <Segmented aria-label="Cell size" value={String(settings.cell)} onChange={(value) => setCell(Number(value))} options={sizes.map((size) => ({ value: String(size), label: cm(size), disabled: lock.locked }))} />
        </div>
      )}
      {mode !== "map" && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 sm:col-span-full">
          {mode === "step" && (
            <Button variant="primary" onClick={stepOnce} disabled={lock.locked || searcher.done || now.playing} data-grid-step>
              <StepForward aria-hidden className="size-4" strokeWidth={2.5} />
              {lock.locked ? lock.reason : "Step"}
            </Button>
          )}
          <Button variant={mode === "run" && !now.playing ? "primary" : "secondary"} onClick={play} disabled={lock.locked} data-grid-play>
            {now.playing ? <Pause aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4" strokeWidth={2.5} />}
            {mode === "run" && lock.locked ? lock.reason : now.playing ? "Pause" : searcher.done ? (mode === "run" ? "Run again" : "Play again") : mode === "run" ? (started ? "Carry on" : "Run") : "Play"}
          </Button>
          {switches.includes("algorithm") && <Segmented aria-label="Which search" value={settings.algorithm} onChange={(value) => change({ algorithm: value })} options={SEARCHES.map((option) => ({ ...option, disabled: lock.locked }))} />}
          {switches.includes("newest-first") && (
            <Switch checked={settings.newestFirst && settings.algorithm === "bfs"} onChange={(value) => change({ newestFirst: value })} label="Take the newest cell first" disabled={lock.locked || settings.algorithm !== "bfs"} />
          )}
          {switches.includes("diagonal") && <Switch checked={settings.diagonal} onChange={(value) => change({ diagonal: value })} label="Diagonal steps" disabled={lock.locked} />}
          {mode === "step" && numbersInput !== "none" && <Switch checked={order} onChange={setOrder} label="Show the order checked" disabled={lock.locked} />}
        </div>
      )}
      {slider !== null && mode !== "map" && (
        <Slider
          className="sm:col-span-full"
          label="Grow the blocked cells by"
          value={settings.growth}
          onChange={(value) => change({ growth: Math.round(value) })}
          min={0}
          max={slider}
          step={1}
          format={(value) => plural(value, "cell")}
          tone="ink"
          disabled={lock.locked}
        />
      )}
      <p className="rounded-xl border-2 border-line px-3.5 py-2.5 text-sm font-medium leading-relaxed text-ink-2 sm:col-span-full" aria-live={now.playing ? "off" : "polite"} data-grid-work>
        {working}
        {now.ghost && mode === "run" && !picked ? " The faint dotted line is the route from the run before." : ""}
      </p>
    </>
  );

  return (
    <div ref={frame}>
      <Stage
        title={title ?? (hand ? "A small room" : resolved.title)}
        status={status}
        aspect={clamp(ratio, 1, 2.4)}
        aspectMobile={clamp(ratio, 0.95, 2)}
        caption={caption}
        onReset={started || now.ghost || JSON.stringify(settings) !== firstKey ? reset : undefined}
        controlColumns={1}
        controls={controls}
        readouts={
          <>
            {gate && <GatePass hint={hint} done={passed} />}
            {mode === "map" ? (
              <Readouts>
                <Readout className={PAIR} label="Cells" value={`${map.cols} × ${map.count} = ${count.cells.toLocaleString("en-GB")}`} />
                <Readout className={PAIR} label="Blocked" value={(count.blocked + count.grown).toLocaleString("en-GB")} />
                <Readout className={PAIR} label="Free" value={count.free.toLocaleString("en-GB")} />
              </Readouts>
            ) : (
              <Readouts>
                <Readout className={PAIR} label="Cells checked" value={String(searcher.checked)} unit={`of ${count.free} free`} tone="violet" />
                <Readout className={PAIR} label="On the frontier" value={String(searcher.frontierSize)} tone="cyan" />
                <Readout className={PAIR} label="Route" value={route ? plural(routeSteps(route), "step") : searcher.done ? "none" : "not yet"} tone="yellow" />
                {(mode === "run" || settings.diagonal) && <Readout className={PAIR} label="Its length" value={route ? length.toFixed(2) : "–"} unit={route ? "m" : undefined} tone="yellow" />}
              </Readouts>
            )}
          </>
        }
      >
        <div
          className="absolute inset-0 -outline-offset-4"
          role="group"
          aria-label={`The grid. ${CELL_KEYS_HINT}`}
          tabIndex={0}
          onKeyDown={cellKeys({ cols: map.cols, rows: map.count, picked, first: from, disabled: lock.locked, pick: setPicked })}
          data-grid={mode}
          data-grid-checked-count={searcher.checked}
          data-grid-done={searcher.done ? (route ? "route" : "none") : undefined}
          data-grid-playing={now.playing ? "" : undefined}
          data-grid-picked={picked ? `${picked[0]},${picked[1]}` : undefined}
        >
          <World
            view={{ x: [floor.bounds.minX, floor.bounds.maxX], y: [floor.bounds.minY, floor.bounds.maxY] }}
            grid={false}
            scaleBar={false}
            padding={14}
            label={describe}
            cursor="pointer"
            onPointer={(point, phase) => {
              if (phase !== "down" || lock.locked) return;
              const cell = toCell(map, point.x, point.y);
              if (point.x < map.left || point.y > map.top || !onMap(map, cell[0], cell[1])) return;
              setPicked((p) => (p && p[0] === cell[0] && p[1] === cell[1] ? null : cell));
            }}
          >
            <WorldScene world={floor} grid={false} />
            <GridLayer map={map} shade={!hand} />
            {mode !== "map" && <SearchLayer searcher={searcher} />}
            {now.ghost && !now.playing && <RouteLine points={now.ghost} ghost />}
            {routePoints && <RouteLine points={routePoints} />}
            {way && <RouteLine points={way} tone="violet" />}
            {mode !== "map" && <CellNumbersLayer searcher={searcher} numbers={numbers} />}
            {picked && onMap(map, picked[0], picked[1]) && <PickedCell map={map} cell={picked} />}
            {mode !== "map" && !ownGoal && <Marker map={map} cell={to} letter="G" tone="yellow" />}
            {ownStart ? <RoverGlyph pose={resolved.world.start} /> : mode !== "map" && <Marker map={map} cell={from} letter="S" tone="accent" />}
          </World>
        </div>
      </Stage>
    </div>
  );
}
