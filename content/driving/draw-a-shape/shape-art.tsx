"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { AngleArc, Dot, Line, Path, RoverGlyph, Stage, World, WorldScene, useWorld } from "@/components/stage";
import { IconButton } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { World as SimWorld } from "@/lib/sim";
import { type Corner, EXAMPLES, START, cornerText, insideAngle, sideCount, sideLength, turnAt } from "./shape-model";

/**
 * How a plan is drawn, wherever it appears: the outline in violet (the colour of plans), the rover on its first
 * corner facing along the first side, and a number beside each corner. Also the list of sides and angles that
 * goes with the picture.
 */

const ROVER_RADIUS = 0.09;
const START_POSE = { x: START.x, y: START.y, theta: 0 };

/** Text printed on the mat, in metres, with a halo in the mat's colour so it reads over dots and lines. */
function MatText({ at, dx = 0, dy = 0, tone = "var(--ink-2)", anchor = "middle", children }: { at: Corner; dx?: number; dy?: number; tone?: string; anchor?: "start" | "middle" | "end"; children: ReactNode }) {
  const w = useWorld();
  return (
    <text x={w.x(at.x) + dx} y={w.y(at.y) + dy} textAnchor={anchor} dominantBaseline="middle" fill={tone} stroke="var(--mat)" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke" className="tabular pointer-events-none text-xs font-bold">
      {children}
    </text>
  );
}

/**
 * Which way a corner's number goes, as a unit vector in metres: out of the shape, along the line that halves the
 * corner. At a corner that points inward that is into the notch. A plan with fewer than three corners has no
 * inside yet, so the number goes away from the middle of the corners.
 */
function numberSide(corners: readonly Corner[], i: number): Corner {
  const n = corners.length;
  const p = corners[i];
  const unit = (v: Corner): Corner | null => {
    const d = Math.hypot(v.x, v.y);
    return d < 1e-6 ? null : { x: v.x / d, y: v.y / d };
  };
  if (n >= 3) {
    const back = unit({ x: corners[(i + n - 1) % n].x - p.x, y: corners[(i + n - 1) % n].y - p.y });
    const on = unit({ x: corners[(i + 1) % n].x - p.x, y: corners[(i + 1) % n].y - p.y });
    const half = back && on ? unit({ x: back.x + on.x, y: back.y + on.y }) : null;
    // The rover goes round with the shape on its left, so a left turn is a corner that points outward.
    if (half) return turnAt(corners, i) >= 0 ? { x: -half.x, y: -half.y } : half;
    // A corner on a straight line: the right of the way the rover is going is outside.
    if (on) return { x: on.y, y: -on.x };
  }
  const middle = { x: corners.reduce((sum, c) => sum + c.x, 0) / n, y: corners.reduce((sum, c) => sum + c.y, 0) / n };
  return unit({ x: p.x - middle.x, y: p.y - middle.y }) ?? { x: -0.7, y: -0.7 };
}

/** The outline of a plan and its corner numbers. Draw it inside a `<World>`, over the mat. `reach` is how far a number sits from its corner, px. */
export function PlanArt({ corners, badSides = [], badCorners = [], active = -1, dots = false, reach = 19 }: { corners: readonly Corner[]; badSides?: readonly number[]; badCorners?: readonly number[]; active?: number; dots?: boolean; reach?: number }) {
  const w = useWorld();
  const n = corners.length;
  const points = corners.map((corner) => ({ x: corner.x, y: corner.y }));
  return (
    <g>
      {n >= 2 && <Path points={points} closed={n >= 3} tone="violet" width={3} fill={n >= 3 ? "soft" : undefined} />}
      {badSides.map((i) => (
        <Line key={i} a={points[i]} b={points[(i + 1) % n]} tone="red" width={4} />
      ))}
      {dots && points.slice(1).map((p, i) => <Dot key={i} at={p} r={4} tone="violet" />)}
      {points.map((p, i) => {
        const side = numberSide(points, i);
        // Corner 1 has the rover on it, so its number stands clear of the rover.
        const far = i === 0 ? w.s(ROVER_RADIUS) + reach - 8 : reach;
        const tone = badCorners.includes(i) ? "var(--red)" : i === active ? "var(--accent)" : "var(--violet)";
        return (
          <MatText key={i} at={p} dx={side.x * far} dy={-side.y * far} tone={tone}>
            {i + 1}
          </MatText>
        );
      })}
    </g>
  );
}

/** The x and y axes of the planning square, printed on the mat with a number at each metre. */
export function PlanAxes({ size }: { size: number }) {
  const metres = Array.from({ length: Math.floor(size) }, (_, k) => k + 1);
  return (
    <g>
      <Path points={[{ x: 0, y: size }, { x: 0, y: 0 }, { x: size, y: 0 }]} tone="ink-3" width={1.5} />
      <Path points={[{ x: 0, y: size }, { x: size, y: size }, { x: size, y: 0 }]} tone="ink-4" width={1.25} />
      {metres.map((m) => (
        <g key={m}>
          <MatText at={{ x: m, y: 0 }} dy={13} tone="var(--ink-3)">
            {m}
          </MatText>
          <MatText at={{ x: 0, y: m }} dx={-11} tone="var(--ink-3)">
            {m}
          </MatText>
        </g>
      ))}
      <MatText at={{ x: size, y: 0 }} dy={13} tone="var(--ink-2)">
        x
      </MatText>
      <MatText at={{ x: 0, y: size }} dx={-11} tone="var(--ink-2)">
        y
      </MatText>
    </g>
  );
}

/** The rover standing on corner 1, facing along x. */
export function StartRover() {
  return <RoverGlyph pose={START_POSE} />;
}

const cell = "px-2 py-2 text-left align-middle first:pl-0 last:pr-0";

/**
 * A plan as a list, one row per side in the order the rover drives them: the side, its length, and the inside
 * angle of the corner it ends at. Turn angles are left out on purpose: working them out is the learner's job.
 */
export function PlanTable({ corners, badSides = [], badCorners = [], active = -1, onRemove }: { corners: readonly Corner[]; badSides?: readonly number[]; badCorners?: readonly number[]; active?: number; onRemove?: (index: number) => void }) {
  const n = corners.length;
  const closed = n >= 3;
  return (
    <table className="tabular w-full border-collapse text-sm text-ink">
      <thead>
        <tr className="border-b-2 border-line text-xs font-bold text-ink-3">
          <th scope="col" className={cell}>
            Side
          </th>
          <th scope="col" className={cell}>
            Length
          </th>
          <th scope="col" className={cell}>
            Ends at
          </th>
          <th scope="col" className={cell}>
            Inside angle there
          </th>
          {onRemove && <th scope="col" className={cn(cell, "w-8")} aria-label="Remove" />}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: sideCount(corners) }, (_, i) => {
          const end = (i + 1) % n;
          return (
            <tr key={i} className={cn("border-b border-line last:border-b-0", end === active && end !== 0 && "bg-accent-soft")}>
              <td className={cn(cell, "whitespace-nowrap font-semibold")}>
                {i + 1} to {end + 1}
              </td>
              <td className={cn(cell, "whitespace-nowrap", badSides.includes(i) && "font-bold text-red")}>{sideLength(corners, i).toFixed(2)} m</td>
              <td className={cn(cell, "whitespace-nowrap", badCorners.includes(end) && "font-bold text-red")}>
                Corner {end + 1}
                <span className="ml-1.5 text-ink-3 max-sm:hidden">{cornerText(corners[end])}</span>
              </td>
              <td className={cell}>{closed ? `${insideAngle(corners, end).toFixed(1)}°` : "–"}</td>
              {onRemove && (
                <td className={cn(cell, "w-8")}>
                  {end !== 0 && (
                    <IconButton label={`Remove corner ${end + 1}`} size="sm" onClick={() => onRemove(end)} data-enter-passthrough>
                      <X strokeWidth={2.5} />
                    </IconButton>
                  )}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* -------------------------------------------------------------------------- */
/*  The gallery                                                               */
/* -------------------------------------------------------------------------- */

const GALLERY_MAT: SimWorld = { bounds: { minX: -0.5, maxX: 2.1, minY: -0.5, maxY: 2.1 }, obstacles: [], start: START_POSE };
const GALLERY_VIEW = { x: [-0.5, 2.1] as [number, number], y: [-0.5, 2.1] as [number, number] };

/** Four shapes that follow the project's rules, each on its own small mat, with its corners listed underneath. */
export function ShapeGallery() {
  return (
    <Stage
      title="Four shapes that fit the rules"
      aspect={3.4}
      aspectMobile={1}
      controlColumns={1}
      controls={
        <ul className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
          {EXAMPLES.map((example) => (
            <li key={example.name} className="text-sm leading-snug text-ink">
              <span className="font-bold">{example.name}</span>
              <span className="ml-1.5 text-ink-3">{example.corners.length} corners</span>
              <span className="mt-0.5 block font-mono text-[0.8125rem] text-ink-2">{example.corners.map(cornerText).join(", ")}</span>
            </li>
          ))}
        </ul>
      }
    >
      <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 sm:grid-cols-4 sm:grid-rows-1">
        {EXAMPLES.map((example) => (
          <div key={example.name} className="flex min-h-0 min-w-0 flex-col">
            <div className="relative min-h-0 flex-1">
              <World view={GALLERY_VIEW} grid={false} scaleBar={false} padding={9} label={`${example.name}: a closed outline with ${example.corners.length} corners at ${example.corners.map(cornerText).join(", ")}, in metres. The rover stands on the first corner, facing along the first side.`}>
                <WorldScene world={GALLERY_MAT} />
                <PlanArt corners={example.corners} dots reach={13} />
                <StartRover />
              </World>
            </div>
            <div className="pb-2 text-center text-xs font-bold text-ink-2">{example.name}</div>
          </div>
        ))}
      </div>
    </Stage>
  );
}

/* -------------------------------------------------------------------------- */
/*  Inside angle and turn, side by side                                       */
/* -------------------------------------------------------------------------- */

const CORNER_MAT: SimWorld = { bounds: { minX: -0.2, maxX: 1.2, minY: -0.1, maxY: 1.1 }, obstacles: [], start: START_POSE };
const CORNER_VIEW = { x: [-0.2, 1.2] as [number, number], y: [-0.1, 1.1] as [number, number] };
const RAD = Math.PI / 180;

/** One corner of a shape with the rover on it: the inside angle in violet, the turn the rover makes in orange. */
function CornerPanel({ at, turn, caption }: { at: Corner; turn: number; caption: string }) {
  const inside = 180 - turn;
  const from = { x: at.x - 0.62, y: at.y };
  const to = { x: at.x + 0.58 * Math.cos(turn * RAD), y: at.y + 0.58 * Math.sin(turn * RAD) };
  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <div className="relative min-h-0 flex-1">
        <World view={CORNER_VIEW} grid={false} scaleBar={false} padding={9} label={`A corner of a shape, seen from above. The rover arrives along one side and leaves along the next. The inside angle is ${inside} degrees, and the rover turns ${Math.abs(turn)} degrees to the ${turn > 0 ? "left" : "right"}.`}>
          <WorldScene world={CORNER_MAT} />
          <AngleArc at={at} from={turn * RAD} to={Math.PI} radius={30} tone="violet" label={`${inside}°`} />
          <AngleArc at={at} from={0} to={turn * RAD} radius={48} tone="orange" fill={false} width={2.5} label={`${turn > 0 ? "" : "−"}${Math.abs(turn)}°`} />
          {/* straight on, the way the rover was heading */}
          <Line a={at} b={{ x: at.x + 0.6, y: at.y }} tone="ink-3" width={1.5} dashed />
          <Path points={[from, at, to]} tone="violet" width={3} />
          <RoverGlyph pose={{ x: at.x, y: at.y, theta: 0 }} />
        </World>
      </div>
      <div className="px-2 pb-2 text-center text-xs font-bold text-ink-2">{caption}</div>
    </div>
  );
}

/** Two corners: one that bends to the rover's left, and one that points into the shape, where it has to turn right. */
export function CornerFigure() {
  return (
    <Stage title="Inside angle and turn" aspect={2.15} aspectMobile={0.95} caption="Violet is the inside angle of the shape. Orange is how far the rover turns. The dashed line is straight on.">
      <div className="absolute inset-0 grid grid-cols-1 grid-rows-2 sm:grid-cols-2 sm:grid-rows-1">
        <CornerPanel at={{ x: 0.55, y: 0.25 }} turn={120} caption="Inside 60°: turn left, turn(120)" />
        <CornerPanel at={{ x: 0.5, y: 0.68 }} turn={-90} caption="Inside 270°: turn right, turn(-90)" />
      </div>
    </Stage>
  );
}
