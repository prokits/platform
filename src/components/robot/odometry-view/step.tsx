"use client";

import { Footprints } from "lucide-react";
import { type ReactNode, useState } from "react";
import { RoverGlyph, Stage, type StageStatus, World, WorldScene, useFrame, useReducedMotion, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { DEFAULT_ROVER, type Pose } from "@/lib/sim";
import { GatePass } from "../motor-bench/gate-pass";
import { usePredictionLock } from "../prediction";
import { FLOOR, MoveDiagram, PoseLine, Rulers, WorkRow, degrees, minus, num, plus, wrap } from "./art";
import { type Move, moveAt, moveBy, slideAt } from "./model";

export type StepHide = "x" | "y" | "theta";

export type StepModeProps = {
  start: Pose;
  wheels: [number, number];
  hide: StepHide[];
  /** Moves to make before the step opens. */
  moves?: number;
  gated: boolean;
  title: string;
  caption?: ReactNode;
};

/** The furthest a wheel can be told to roll in one move, m. */
const ROLL = 0.1;
/** How long a full move takes to play, s: a slide and then a turn. */
const PLAY = 0.75;
/** Half the width and height the picture asks for, m. The picture pads this out to its own shape. */
const HALF = { x: 0.5, y: 0.33 };
/** The camera moves on once the rover is nearer than this to the edge of what was asked for, m. */
const EDGE = { x: 0.14, y: 0.12 };
/** How quickly the camera catches up with the rover, s. */
const PAN = 0.11;

const HIDDEN = "?";

/**
 * One move at a time. Two sliders say how far each wheel rolls; Move plays it by the rule the lesson writes as
 * `update_pose()`, and the working beside the picture is that rule with this move's numbers in it.
 */
export function StepMode({ start, wheels, hide, moves: wanted = 1, gated, title, caption }: StepModeProps) {
  const reduced = useReducedMotion();
  const lock = usePredictionLock();
  const [left, setLeft] = useState(wheels[0]);
  const [right, setRight] = useState(wheels[1]);
  const [moves, setMoves] = useState<Move[]>([]);
  // How far through its playing the newest move is: 1 when nothing is moving.
  const [k, setK] = useState(1);
  // The working shows the move just made until a slider is touched, then the move the sliders describe.
  const [showing, setShowing] = useState<"next" | "last">("next");
  const [cam, setCam] = useState({ x: start.x, y: start.y });

  const last = moves[moves.length - 1];
  const settled = last ? last.to : start;
  const playing = k < 1;
  const pose = last && playing ? moveAt(last, k) : settled;
  const next = moveBy(settled, left, right);
  // The question's numbers stay as they were asked until the move has been played.
  const asking = hide.length > 0 && moves.length === 0;
  const held = (what: StepHide): boolean => asking && hide.includes(what);
  const shown = showing === "last" && last ? last : next;

  // The camera follows only when the rover nears the edge, so most moves are seen against a still floor.
  const off = Math.abs(settled.x - cam.x) > HALF.x - EDGE.x || Math.abs(settled.y - cam.y) > HALF.y - EDGE.y;
  const [target, setTarget] = useState(cam);
  if (!playing && off && (target.x !== settled.x || target.y !== settled.y)) setTarget({ x: settled.x, y: settled.y });
  const panning = Math.abs(target.x - cam.x) > 0.0005 || Math.abs(target.y - cam.y) > 0.0005;

  useFrame((dt) => {
    if (playing) {
      const done = k + dt / (PLAY * (last && last.d !== 0 && last.turn !== 0 ? 1 : 0.6)) >= 1;
      setK(done ? 1 : k + dt / (PLAY * (last && last.d !== 0 && last.turn !== 0 ? 1 : 0.6)));
      if (done && last) {
        if (hide.length > 0 && moves.length === 1) lock.report(hide[0] === "x" ? last.to.x : hide[0] === "y" ? last.to.y : (last.turn * 180) / Math.PI);
        lock.finish();
      }
      return;
    }
    if (panning) {
      const ease = reduced ? 1 : 1 - Math.exp(-dt / PAN);
      setCam({ x: cam.x + (target.x - cam.x) * ease, y: cam.y + (target.y - cam.y) * ease });
    }
  }, playing || panning);

  const move = () => {
    if (playing) return;
    lock.begin();
    setMoves([...moves, next]);
    setShowing("last");
    if (reduced) {
      setK(1);
      if (hide.length > 0 && moves.length === 0) lock.report(hide[0] === "x" ? next.to.x : hide[0] === "y" ? next.to.y : (next.turn * 180) / Math.PI);
      lock.finish();
    } else setK(0);
  };
  const reset = () => {
    setLeft(wheels[0]);
    setRight(wheels[1]);
    setMoves([]);
    setK(1);
    setShowing("next");
    setCam({ x: start.x, y: start.y });
    setTarget({ x: start.x, y: start.y });
  };
  const slide = (set: (value: number) => void) => (value: number) => {
    set(Math.round(value * 100) / 100);
    setShowing("next");
  };

  // The treads roll with the wheels: everything rolled so far, and the part of this move already played.
  const rolled = moves.reduce(
    (sum, m, i) => {
      const share = i === moves.length - 1 && playing ? slideAt(m, k) : 1;
      return { left: sum.left + m.left * share, right: sum.right + m.right * share };
    },
    { left: 0, right: 0 },
  );
  const trail = [start, ...moves.map((m) => m.to)];
  const status: StageStatus | null = moves.length > 0 ? { tone: "ink", text: `Move ${moves.length}` } : null;
  const still = left === 0 && right === 0;

  const from = shown.from;
  const d = num(shown.d, 2, 3);
  const heading = degrees(wrap(from.theta), 1);
  const working = (
    <div className="@container/work flex items-start gap-3.5 rounded-xl border-2 border-line p-3 sm:col-span-full sm:gap-5 sm:p-4" data-odometry-work>
      <MoveDiagram move={shown} turn={!held("theta")} className="w-28 shrink-0 @[34rem]/work:w-40" />
      <div className="min-w-0 flex-1">
        <div className="mb-2 text-sm font-bold text-ink-2">{showing === "last" && last ? `Move ${moves.length}` : "The next move"}</div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 @[34rem]/work:grid-cols-2">
          <WorkRow name="Forward" swatch="accent" sum={`(${plus(num(shown.left), shown.right, num(shown.right))}) ÷ 2`} value={`${d} m`} />
          <WorkRow
            name="Turn"
            swatch="orange"
            sum={held("theta") ? "the difference ÷ the wheel base" : `(${minus(num(shown.right), shown.left, num(shown.left))}) ÷ ${num(DEFAULT_ROVER.wheelBase)} = ${num(shown.turn, 3)} rad`}
            value={held("theta") ? HIDDEN : degrees(shown.turn)}
          />
          <WorkRow name="Across" swatch="ink" sum={held("x") ? "forward × cos of the heading" : `${d} × cos ${heading}`} value={held("x") ? HIDDEN : `${num(shown.across, 3)} m`} />
          <WorkRow name="Up" swatch="ink" sum={held("y") ? "forward × sin of the heading" : `${d} × sin ${heading}`} value={held("y") ? HIDDEN : `${num(shown.up, 3)} m`} />
          <PoseLine
            name="Ends at"
            className="@[34rem]/work:col-span-2"
            x={held("x") ? null : num(shown.to.x, 3)}
            y={held("y") ? null : num(shown.to.y, 3)}
            heading={held("theta") ? null : degrees(wrap(shown.to.theta))}
          />
        </div>
      </div>
    </div>
  );

  const label = `A rover on a mat, seen from above, at x ${num(pose.x)} m, y ${num(pose.y)} m, facing ${degrees(wrap(pose.theta), 0)}. ${
    moves.length === 0 ? "It has not moved yet." : `It has made ${moves.length} move${moves.length === 1 ? "" : "s"}.`
  }`;

  return (
    <Stage
      title={title}
      status={status}
      aspect="auto"
      onReset={moves.length > 0 ? reset : undefined}
      caption={caption}
      readouts={
        <>
          {gated && <GatePass hint={wanted > 1 ? `Make ${wanted} moves to continue.` : "Make a move to continue."} done={moves.length >= wanted && !playing} />}
          <PoseLine name="The rover now" swatch className="px-4 py-2.5" x={num(pose.x, 3)} y={num(pose.y, 3)} heading={degrees(wrap(pose.theta))} />
        </>
      }
      controls={
        <>
          {/* Side by side even on a phone, so the picture, the sliders and Move fit on one screen. */}
          <div className="grid grid-cols-2 gap-x-5 gap-y-1 sm:col-span-full sm:gap-x-8">
            <div className="col-span-2 text-xs font-semibold text-ink-3">How far each wheel rolls</div>
            <Slider label="Left" aria-label="How far the left wheel rolls" value={left} onChange={slide(setLeft)} min={-ROLL} max={ROLL} step={0.01} origin={0} tone="orange" unit="m" disabled={asking || playing} />
            <Slider label="Right" aria-label="How far the right wheel rolls" value={right} onChange={slide(setRight)} min={-ROLL} max={ROLL} step={0.01} origin={0} tone="orange" unit="m" disabled={asking || playing} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-full">
            <Button variant="primary" onClick={move} disabled={lock.locked || playing || still} data-odometry-move>
              <Footprints aria-hidden className="size-4" strokeWidth={2.5} />
              {lock.locked ? lock.reason : "Move"}
            </Button>
            {still && <span className="text-sm font-medium text-ink-3">Both wheels at 0: nothing to play.</span>}
          </div>
          {working}
          {moves.length > 0 && <History moves={moves} playing={playing} />}
        </>
      }
    >
      <div className="relative aspect-[1.5] w-full sm:aspect-[2.3]" data-odometry="step">
        <World view={{ x: [cam.x - HALF.x, cam.x + HALF.x], y: [cam.y - HALF.y, cam.y + HALF.y] }} grid={false} scaleBar={false} padding={0} label={label}>
          <WorldScene world={FLOOR} noBounds grid={0.1} />
          <Rulers />
          <Path points={trail} />
          {/* where the sliders would take it next */}
          {!asking && !playing && !still && <RoverGlyph pose={next.to} tone="violet" ghost />}
          <RoverGlyph pose={pose} wheelTravel={rolled} />
        </World>
      </div>
    </Stage>
  );
}

/** Where the rover has been: a line through every place a move ended, with a mark at each. */
function Path({ points }: { points: Pose[] }) {
  const w = useWorld();
  if (points.length < 2) return null;
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${w.x(p.x).toFixed(1)} ${w.y(p.y).toFixed(1)}`).join("");
  return (
    <g>
      <path d={d} fill="none" stroke="var(--accent)" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {points.slice(0, -1).map((p, i) => (
        <circle key={i} cx={w.x(p.x)} cy={w.y(p.y)} r={3.5} fill="var(--mat)" stroke="var(--accent)" strokeWidth={2} />
      ))}
    </g>
  );
}

const SHOWN = 4;

/** The moves so far, newest last, so the learner sees them add up. A move still being played is listed once it has ended. */
function History({ moves, playing }: { moves: Move[]; playing: boolean }) {
  const ended = playing ? moves.slice(0, -1) : moves;
  const first = Math.max(0, ended.length - SHOWN);
  if (ended.length === 0) return null;
  return (
    <div className="sm:col-span-full">
      <table className="tabular w-full border-separate border-spacing-0 text-left text-sm">
        <thead>
          <tr className="text-xs text-ink-3">
            {["Move", "Forward", "Turned", "Ends at"].map((name) => (
              <th key={name} scope="col" className="pb-1 pr-3 font-semibold last:pr-0">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="font-semibold text-ink">
          {first > 0 && (
            <tr className="text-ink-3">
              <td colSpan={4} className="py-0.5 text-xs font-medium">
                {first} earlier move{first === 1 ? "" : "s"}
              </td>
            </tr>
          )}
          {ended.slice(first).map((m, i) => (
            <tr key={first + i}>
              <td className="py-0.5 pr-3 text-ink-3">{first + i + 1}</td>
              <td className="py-0.5 pr-3">{num(m.d, 2, 3)} m</td>
              <td className="py-0.5 pr-3">{degrees(m.turn)}</td>
              <td className="py-0.5">
                ({num(m.to.x)}, {num(m.to.y)}), {degrees(wrap(m.to.theta), 0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
