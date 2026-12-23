"use client";

import { Check, Copy, Plus, TriangleAlert } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { Handle, Readout, Readouts, Stage, type StageStatus, World, WorldScene } from "@/components/stage";
import { Button } from "@/components/ui/button";
import type { Vec2 } from "@/lib/math/vec";
import type { World as SimWorld } from "@/lib/sim";
import { EMPTY, savePlan, usePlan } from "./plan-store";
import { PlanArt, PlanAxes, PlanTable, StartRover } from "./shape-art";
import { type Corner, GRID, MAX_CORNERS, MIN_CORNERS, SIZE, START, cornerText, isFree, perimeter, place, problems, toPython } from "./shape-model";

/** The mat: the planning square with a border wide enough for the axis numbers and for a finger on an edge corner. */
const EDGE = 0.25;
const MAT: SimWorld = { bounds: { minX: -EDGE, maxX: SIZE + EDGE, minY: -EDGE, maxY: SIZE + EDGE }, obstacles: [], start: { x: START.x, y: START.y, theta: 0 } };
const VIEW = { x: [-EDGE, SIZE + EDGE] as [number, number], y: [-EDGE, SIZE + EDGE] as [number, number] };
/** A press that moves less than this, m, is a tap and adds a corner. */
const TAP = 0.06;
const HINT = "Plan a shape with 3 to 8 corners and nothing left to fix to continue.";
/** Where the "Add a corner" button tries to put a new corner, as steps from the last one. */
const NEARBY: [number, number][] = [[0, 0.5], [-0.5, 0], [0.5, 0], [0, -0.5], [-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [0, 1], [-1, 0], [1, 0]];

/** Holds the step's gate open while `done` is true, and shuts it again if a finished plan is broken. A component of its own, so the hook is only called inside a step. */
function GatePass({ done }: { done: boolean }) {
  const gate = useGate({ hint: HINT });
  useEffect(() => {
    if (done) gate.pass();
    else gate.reset();
  }, [done, gate]);
  return null;
}

/**
 * Plan a closed shape for the rover to draw. Tap the mat to add corners, drag them (or use the arrow keys) to move
 * them, and read each side's length and each corner's inside angle from the list. The plan is kept in the browser,
 * and the labs further down the page drive it.
 *
 *   <ShapePlanner />
 */
export function ShapePlanner() {
  const corners = usePlan();
  const n = corners.length;
  const [active, setActive] = useState(-1);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** Where the press that may turn out to be a tap began. */
  const pressed = useRef<Vec2 | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const found = problems(corners);
  const faults = found.filter((problem) => problem.kind !== "few");
  const valid = found.length === 0;
  const badSides = faults.flatMap((problem) => problem.sides);
  const badCorners = faults.flatMap((problem) => problem.corners);

  const append = (corner: Corner) => {
    savePlan([...corners, corner]);
    setActive(n);
    setNotice(null);
  };

  const tap = (point: Vec2) => {
    if (point.x < -GRID || point.y < -GRID || point.x > SIZE + GRID || point.y > SIZE + GRID) return setNotice(`Corners have to stay inside the ${SIZE} m square.`);
    if (n >= MAX_CORNERS) return setNotice(`${MAX_CORNERS} corners is the most. Remove one before you add another.`);
    const corner = place(n, point);
    if (!isFree(corners, corner)) return setNotice("There is already a corner there.");
    append(corner);
  };

  const addNearby = () => {
    if (n >= MAX_CORNERS) return setNotice(`${MAX_CORNERS} corners is the most. Remove one before you add another.`);
    const last = corners[n - 1];
    for (const [dx, dy] of n === 1 ? [[1, 0] as [number, number]] : NEARBY) {
      const raw = { x: last.x + dx, y: last.y + dy };
      if (raw.x < 0 || raw.y < 0 || raw.x > SIZE || raw.y > SIZE) continue;
      const corner = place(n, raw);
      if (isFree(corners, corner)) return append(corner);
    }
    setNotice("There is no free spot next to the last corner. Tap the mat instead.");
  };

  const move = (index: number, point: Vec2) => {
    const corner = place(index, point);
    setActive(index);
    // Two corners cannot share a grid point, and a drag that has not reached the next point changes nothing.
    if (!isFree(corners, corner)) return;
    savePlan(corners.map((old, i) => (i === index ? corner : old)));
    setNotice(null);
  };

  const remove = (index: number) => {
    if (index <= 0 || index >= n) return;
    const next = corners.filter((_, i) => i !== index);
    let moved = false;
    if (index === 1 && next.length > 1) {
      // The corner that is now second has to sit on the x axis.
      const onAxis = place(1, next[1]);
      moved = onAxis.x !== next[1].x || onAxis.y !== next[1].y;
      next[1] = onAxis;
    }
    savePlan(next);
    setActive(-1);
    setNotice(moved ? "The new corner 2 was moved onto the x axis." : null);
  };

  const reset = () => {
    savePlan(EMPTY);
    setActive(-1);
    setNotice(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toPython(corners));
      setCopied(true);
    } catch {
      setNotice("This browser would not copy. Select the line and copy it by hand.");
    }
  };

  const status: StageStatus | null = valid ? { tone: "green", text: "Plan ready" } : faults.length > 0 ? { tone: "red", text: `${faults.length} to fix` } : null;
  const guide =
    n === 1
      ? "Tap the mat to place corner 2. It lands on the x axis, so the first side runs straight ahead."
      : n < MIN_CORNERS
        ? "Tap the mat to place corner 3."
        : "The last side closes the shape back to corner 1. Tap to add a corner, drag one to move it.";
  const shown = active > 0 && active < n ? active : -1;

  return (
    <Stage
      title="Shape planner"
      status={status}
      aspect={1.35}
      aspectMobile={1}
      onReset={n > 1 ? reset : undefined}
      controlColumns={1}
      readouts={
        <Readouts>
          <Readout label="Corners" value={String(n)} tone="violet" />
          <Readout label="All the way round" value={perimeter(corners).toFixed(2)} unit="m" />
          <Readout label={shown > 0 ? `Corner ${shown + 1} is at` : "Last corner moved"} value={shown > 0 ? cornerText(corners[shown]) : "–"} tone={shown > 0 ? "accent" : undefined} />
        </Readouts>
      }
      controls={
        <>
          <GatePass done={valid} />
          <div className="flex flex-col gap-1.5" role="status">
            {notice && <p className="text-sm font-semibold leading-snug text-ink">{notice}</p>}
            {faults.map((problem, i) => (
              <p key={i} className="flex items-start gap-2 text-sm font-semibold leading-snug text-red">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} />
                {problem.text}
              </p>
            ))}
            {faults.length === 0 && !notice && <p className="text-sm leading-snug text-ink-2">{guide}</p>}
          </div>
          {n >= 2 && <PlanTable corners={corners} badSides={badSides} badCorners={badCorners} active={shown} onRemove={remove} />}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
            <Button variant="secondary" size="sm" onClick={addNearby} data-enter-passthrough>
              <Plus className="size-4" strokeWidth={2.5} />
              Add a corner
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void copy()} disabled={n < 2} data-enter-passthrough data-copied={copied ? "true" : "false"}>
              {copied ? <Check className="size-4 text-green" strokeWidth={3} /> : <Copy className="size-4" strokeWidth={2.5} />}
              {copied ? "Copied" : "Copy as Python"}
            </Button>
            <code className="min-w-0 basis-full select-all break-words rounded-sm bg-sunken px-2.5 py-1.5 font-mono text-[0.8125rem] leading-relaxed text-ink" data-plan-python>
              {toPython(corners)}
            </code>
          </div>
        </>
      }
    >
      <World
        view={VIEW}
        grid={false}
        scaleBar={false}
        cursor="crosshair"
        label={`A planning mat ${SIZE} metres square with a dot every 10 centimetres. The rover stands on corner 1 at (0, 0), facing along the x axis. The plan has ${n} ${n === 1 ? "corner" : "corners"}: ${corners.map(cornerText).join(", ")}.`}
        onPointer={(point, phase) => {
          if (phase === "down") pressed.current = point;
          else if (phase === "up") {
            const from = pressed.current;
            pressed.current = null;
            if (from && Math.hypot(point.x - from.x, point.y - from.y) < TAP) tap(point);
          } else if (phase === "leave") pressed.current = null;
        }}
      >
        <WorldScene world={MAT} />
        <PlanAxes size={SIZE} />
        <PlanArt corners={corners} badSides={badSides} badCorners={badCorners} active={shown} />
        <StartRover />
        {corners.map((corner, i) =>
          i === 0 ? null : (
            <g
              key={i}
              onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
                if (event.key !== "Delete" && event.key !== "Backspace") return;
                event.preventDefault();
                remove(i);
              }}
            >
              <Handle
                at={corner}
                onDrag={(point) => move(i, point)}
                onDragStart={() => setActive(i)}
                label={`Corner ${i + 1}. Drag it, or press the arrow keys to move it 10 centimetres at a time${i === 1 ? " along the x axis" : ""}. Delete removes it.`}
                tone={i === shown ? "accent" : "violet"}
                r={8}
                step={GRID}
              />
            </g>
          ),
        )}
      </World>
    </Stage>
  );
}
