"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useGate } from "@/components/lesson";
import { AngleArc, Arrow, Dot, Handle, Line, Readout, Readouts, RoverGlyph, Stage, type StageStatus, type View, World, WorldScene, useWorld } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { type Vec2, add, clamp, deg, fromAngle, rad } from "@/lib/math/vec";
import { type World as SimWorld } from "@/lib/sim/world";
import { acrossUp, missBetween, roverAddress, snap, tidy, wrapDegrees } from "./frame-explorer/geometry";
import { type Clutter, type LabelRequest, type Px, besideSegment, keepInside, placeLabels, textSize } from "./frame-explorer/labels";
import { usePrediction, usePredictionLock } from "./prediction";

export type FrameReadout = "across" | "up" | "ahead" | "left" | "x" | "y";

export type FrameExplorerGate =
  /** Every address given is within `tolerance` metres at the same moment, read to two decimals as the readouts show them. Reaching it once is enough. */
  | { type: "match"; ahead?: number; left?: number; x?: number; y?: number; tolerance: number }
  /** The learner has changed something. */
  | { type: "moved" };

export type FrameExplorerProps = {
  /** "across-and-up": one move, split into its share across the room and its share up. "two-addresses": one point, addressed from the room and from the rover. */
  mode: "across-and-up" | "two-addresses";
  /** Where the rover is, in metres from the middle of the floor. Give its direction as `heading` in degrees, or `theta` in radians. */
  rover?: { x?: number; y?: number; heading?: number; theta?: number; draggable?: boolean; rotatable?: boolean };
  /** Two addresses: the point on the floor, drawn as a pad. */
  point?: { x: number; y: number; draggable?: boolean };
  /** Across and up: the range of the distance slider, m. Defaults to [0, 1]. The mat grows to fit, so a long range makes a small rover. */
  distance?: [min: number, max: number];
  /** Across and up: the distance to begin with, m. Defaults to 1. */
  initialDistance?: number;
  /** Headings snap to this many degrees. Defaults to 5. */
  angleStep?: number;
  /** Readouts (and the lines that go with them) kept back. Inside a <PredictPanel> they appear once the learner has committed. */
  hide?: FrameReadout[];
  /** Across and up: also draw the same drive at this heading, in degrees, as a dashed line, and measure how far apart the two end. */
  compare?: number;
  /** The mat, m. `x` and `y` are its middle. Defaults to a mat that fits the mode. */
  floor?: { width: number; height: number; x?: number; y?: number };
  gate?: FrameExplorerGate;
  /** What the strip says once a "match" gate is met. Defaults to "That is it". */
  badge?: string;
  /** The name in the stage's strip. */
  title?: string;
  /** One line under the stage. */
  caption?: string;
};

/** Readouts sit two to a row on a phone, so four of them make a tidy block and none is left alone. */
const HALF = "max-sm:min-w-[45%]";
const POINT_R = 0.07;
const REACHED = ["point"];
const DRIVE_STEP = 0.05;

type Kept = { x: number; y: number; heading: number; px: number; py: number; d: number };

/** Passes the step's gate when `done` turns true. A component of its own, so an explorer with no gate registers none. */
function GatePass({ hint, done }: { hint: string; done: boolean }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}

/**
 * Frames, for people meeting them for the first time. One point has two addresses: where it is in the room and
 * where it is from the rover. One drive has two shares: how far it goes across the room and how far up.
 *
 *   <FrameExplorer mode="two-addresses" rover={{ heading: 30, draggable: true, rotatable: true }}
 *     point={{ x: 0.8, y: 0.4, draggable: true }} gate={{ type: "match", ahead: 0.5, left: 0, tolerance: 0.05 }} />
 *   <FrameExplorer mode="across-and-up" rover={{ heading: 30 }} gate={{ type: "moved" }} />
 */
export function FrameExplorer({
  mode,
  rover: roverInput,
  point: pointInput,
  distance = [0, 1],
  initialDistance,
  angleStep = 5,
  hide,
  compare,
  floor: floorInput,
  gate,
  badge = "That is it",
  title,
  caption,
}: FrameExplorerProps) {
  const triangle = mode === "across-and-up";
  const prediction = usePrediction();
  // Inside a PredictPanel the picture is the question: it holds still, with its answer kept back, until the learner
  // commits. Nothing runs here, so the panel only locks the guess in, and the answer is on show the moment it does.
  const { locked: asking, finish } = usePredictionLock();
  useEffect(() => {
    if (!asking) finish();
  }, [asking, finish]);

  const [dMin, dMax] = distance;
  const start: Kept = {
    x: roverInput?.x ?? 0,
    y: roverInput?.y ?? 0,
    heading: wrapDegrees(roverInput?.heading ?? deg(roverInput?.theta ?? 0)),
    px: pointInput?.x ?? 0.8,
    py: pointInput?.y ?? 0.4,
    d: clamp(initialDistance ?? Math.min(1, dMax), dMin, dMax),
  };
  const startKey = JSON.stringify(start);
  const [kept, setKept] = useState({ key: startKey, now: start, touched: false });
  let state = kept;
  if (kept.key !== startKey) {
    state = { key: startKey, now: start, touched: false };
    setKept(state);
  }
  const { x, y, heading, px, py, d } = state.now;
  const change = (next: Partial<Kept>) => setKept((k) => ({ key: k.key, now: { ...k.now, ...next }, touched: true }));

  // The mat: big enough for every drive the sliders allow, or for the rover and the point to roam.
  // A drive's mat is wider than it is tall: the label of the upright leg needs room past the end of a level drive.
  const floor = floorInput ?? (triangle ? { width: (dMax + 0.7) * 2, height: (dMax + 0.25) * 2, x: start.x, y: start.y } : { width: 3, height: 2 });
  const fx = floor.x ?? 0;
  const fy = floor.y ?? 0;
  const bounds = useMemo(() => ({ minX: fx - floor.width / 2, maxX: fx + floor.width / 2, minY: fy - floor.height / 2, maxY: fy + floor.height / 2 }), [fx, fy, floor.width, floor.height]);
  const inside = (p: Vec2, margin: number): Vec2 => ({ x: clamp(p.x, bounds.minX + margin, bounds.maxX - margin), y: clamp(p.y, bounds.minY + margin, bounds.maxY - margin) });

  const theta = rad(heading);
  const pose = { x, y, theta };
  const point = { x: px, y: py };
  const address = roverAddress(pose, point);
  const shares = acrossUp(d, theta);

  const hidden = (name: FrameReadout): boolean => (hide?.includes(name) ?? false) && (asking || !prediction.managed);
  const fixed = asking;
  const canTurn = !fixed && (triangle || (roverInput?.rotatable ?? false));
  const canMove = !fixed && !triangle && (roverInput?.draggable ?? false);
  const canPlace = !fixed && !triangle && (pointInput?.draggable ?? false);

  // The gate reads the numbers as the learner does, to two decimals: a tolerance of 0 means the readout shows the target exactly.
  const near = (value: number, target: number | undefined, tolerance: number) => target === undefined || Math.abs(Number(value.toFixed(2)) - target) <= tolerance + 1e-9;
  const matched = gate?.type === "match" && near(address.ahead, gate.ahead, gate.tolerance) && near(address.left, gate.left, gate.tolerance) && near(px, gate.x, gate.tolerance) && near(py, gate.y, gate.tolerance);
  // A gate that asks for a match is not met by the page as it loads: the learner has to bring it about.
  const met = matched && state.touched;
  const [everMet, setEverMet] = useState(false);
  if (met && !everMet) setEverMet(true);

  const sim = useMemo<SimWorld>(
    () => ({ bounds, obstacles: [], goals: triangle ? [] : [{ id: "point", x: px, y: py, r: POINT_R }], start: { x: 0, y: 0, theta: 0 } }),
    [bounds, triangle, px, py],
  );
  const view: View = { x: [bounds.minX, bounds.maxX], y: [bounds.minY, bounds.maxY] };
  const ratio = floor.width / floor.height;

  const status: StageStatus | null = met ? { tone: "green", text: badge } : null;
  const where = `${tidy(px)}, ${tidy(py)}`;
  const label = triangle
    ? `A rover on a mat, seen from above, facing ${degrees(heading)} and about to drive ${tidy(d)} m.${hidden("across") || hidden("up") ? "" : ` That drive goes ${tidy(shares.across)} m across the room and ${tidy(shares.up)} m up it.`}`
    : `A rover on a mat, seen from above, facing ${degrees(heading)}, and a pad at (${where}) in the room.${hidden("ahead") || hidden("left") ? "" : ` From the rover the pad is ${tidy(address.ahead)} m ahead and ${tidy(address.left)} m to its left.`}`;

  const turnTo = (degrees: number) => change({ heading: wrapDegrees(snap(degrees, angleStep)) });

  return (
    <Stage
      title={title ?? (triangle ? "Across and up" : "Two addresses")}
      status={status}
      aspect={clamp(ratio, 4 / 3, 2.6)}
      aspectMobile={clamp(ratio, 1, 2)}
      caption={caption}
      onReset={state.touched ? () => setKept({ key: startKey, now: start, touched: false }) : undefined}
      readouts={
        triangle ? (
          <Readouts>
            <Readout className={HALF} label="Heading" value={tidy(heading, 0)} unit="°" tone="accent" />
            <Readout className={HALF} label="Distance" value={tidy(d)} unit="m" tone="accent" />
            {compare === undefined ? (
              <>
                <Readout className={HALF} label="Across" value={hidden("across") ? "?" : tidy(shares.across)} unit={hidden("across") ? undefined : "m"} tone="ink" />
                <Readout className={HALF} label="Up" value={hidden("up") ? "?" : tidy(shares.up)} unit={hidden("up") ? undefined : "m"} tone="ink" />
              </>
            ) : (
              <Readout className={HALF} label="Gap at the end" value={tidy(missBetween(d, theta - rad(compare)))} unit="m" tone="red" />
            )}
          </Readouts>
        ) : (
          <div className="flex flex-wrap divide-x divide-line" role="group">
            <Address title="In the room" tone="bg-ink-2" pairs={[["x", hidden("x") ? null : px], ["y", hidden("y") ? null : py]]} />
            <Address title="From the rover" tone="bg-accent" pairs={[["ahead", hidden("ahead") ? null : address.ahead], ["left", hidden("left") ? null : address.left]]} />
          </div>
        )
      }
      controlColumns={triangle ? 2 : 1}
      controls={
        canTurn || triangle ? (
          <>
            {gate?.type === "match" && <GatePass hint="Move things until the numbers match." done={everMet} />}
            {gate?.type === "moved" && <GatePass hint="Change the heading or the distance to continue." done={state.touched} />}
            <Slider label="Heading" value={heading} onChange={turnTo} min={-180} max={180} step={angleStep} format={degrees} origin={0} tone="accent" disabled={!canTurn} />
            {triangle && <Slider label="Distance" value={d} onChange={(value) => change({ d: value })} min={dMin} max={dMax} step={DRIVE_STEP} unit="m" tone="accent" disabled={fixed} />}
          </>
        ) : gate ? (
          <>
            {gate.type === "match" && <GatePass hint="Move things until the numbers match." done={everMet} />}
            {gate.type === "moved" && <GatePass hint="Move the pad or the rover to continue." done={state.touched} />}
          </>
        ) : undefined
      }
    >
      <World view={view} grid={false} scaleBar={false} padding={14} label={label}>
        <WorldScene world={sim} grid={0.1} reached={met ? REACHED : undefined} />
        {triangle ? (
          <DriveShares pose={pose} d={d} heading={heading} shares={shares} compare={compare} showAcross={!hidden("across")} showUp={!hidden("up")} corner={{ x: bounds.minX, y: bounds.minY }} />
        ) : (
          <Addresses pose={pose} point={point} address={address} showRoom={!hidden("x") && !hidden("y")} showRover={!hidden("ahead") && !hidden("left")} nose={canTurn} />
        )}
        <RoverGlyph pose={pose} />
        {canPlace && <Handle at={point} label="The pad. Drag it, or use the arrow keys." tone="yellow" r={8} hint={!state.touched} onDrag={(p) => { const q = inside(p, POINT_R); change({ px: snap(q.x, 0.01), py: snap(q.y, 0.01) }); }} />}
        {canMove && <Handle at={pose} label="The rover. Drag it, or use the arrow keys." tone="accent" r={7} onDrag={(p) => { const q = inside(p, 0.1); change({ x: snap(q.x, 0.01), y: snap(q.y, 0.01) }); }} />}
        {canTurn && !triangle && (
          <Handle
            at={add(pose, fromAngle(theta, NOSE))}
            label="The way the rover faces. Drag it round the rover, or use the arrow keys."
            tone="accent"
            shape="diamond"
            r={7}
            step={0.02}
            onDrag={(p) => turnTo(deg(Math.atan2(p.y - y, p.x - x)))}
          />
        )}
        {/* Two drives are compared a degree at a time, which is a slider's work: a handle there would cover the gap it is about. */}
        {triangle && !fixed && compare === undefined && (
          <Handle
            at={add(pose, fromAngle(theta, Math.max(d, 0.12)))}
            label="Where the drive ends. Drag it to set the heading and the distance, or use the arrow keys."
            tone="accent"
            r={8}
            hint={!state.touched}
            step={0.05}
            onDrag={(p) => {
              const length = Math.hypot(p.x - x, p.y - y);
              change({ heading: wrapDegrees(snap(deg(Math.atan2(p.y - y, p.x - x)), angleStep)), d: clamp(snap(length, DRIVE_STEP), dMin, dMax) });
            }}
          />
        )}
      </World>
    </Stage>
  );
}

/** A heading as the page prints it: −10°. */
const degrees = (value: number) => `${tidy(value, 0)}°`;

/** How far ahead of the rover's middle its turning handle sits, m. */
const NOSE = 0.34;

/** One address in the strip under the picture: a name, then its two numbers. A number that is held back shows as a question mark. */
function Address({ title, tone, pairs }: { title: string; tone: string; pairs: [name: string, value: number | null][] }) {
  return (
    <div className="-ml-px flex min-w-[9.5rem] flex-1 flex-col gap-1 px-4 py-2.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
        <span className={cn("size-2 rounded-full", tone)} />
        {title}
      </span>
      <span className="flex flex-wrap gap-x-4 gap-y-0.5">
        {pairs.map(([name, value]) => (
          <span key={name} className="tabular whitespace-nowrap text-base font-bold leading-tight text-ink">
            <span className="mr-1.5 text-sm font-semibold text-ink-2">{name}</span>
            {value === null ? "?" : tidy(value)}
            {value !== null && <span className="ml-1 font-medium text-ink-3">m</span>}
          </span>
        ))}
      </span>
    </div>
  );
}

type LabelTone = "ink" | "ink-2" | "ink-3" | "accent" | "red";

/** Text on the mat, centred on a pixel position, with a halo in the mat's own colour so it stays readable where it crosses a line. */
function PxLabel({ at, tone = "ink", italic, children }: { at: Px | undefined; tone?: LabelTone; italic?: boolean; children: ReactNode }) {
  if (!at) return null;
  return (
    <text
      x={at.x}
      y={at.y}
      textAnchor="middle"
      dominantBaseline="central"
      fill={`var(--${tone})`}
      stroke="var(--mat)"
      strokeWidth={4.5}
      strokeLinejoin="round"
      paintOrder="stroke"
      className={cn("tabular pointer-events-none text-xs font-semibold", italic && "italic")}
    >
      {children}
    </text>
  );
}

/** The drive, and the right triangle that splits it into its share across the room and its share up. */
function DriveShares({ pose, d, heading, shares, compare, showAcross, showUp, corner: matCorner }: { pose: { x: number; y: number; theta: number }; d: number; heading: number; shares: { across: number; up: number }; compare?: number; showAcross: boolean; showUp: boolean; corner: Vec2 }) {
  const w = useWorld();
  const from = { x: pose.x, y: pose.y };
  const end = add(from, fromAngle(pose.theta, d));
  const corner = { x: end.x, y: from.y };
  const other = compare === undefined ? null : add(from, fromAngle(rad(compare), d));
  // Comparing two drives is about the gap between their ends, so the triangle steps aside.
  const legs = showAcross && showUp && !other;
  const a = w.p(from);
  const c = w.p(corner);
  const e = w.p(end);
  const upward = shares.up >= 0;
  const rightward = shares.across >= 0;
  const big = Math.abs(shares.across) > 0.12 && Math.abs(shares.up) > 0.12;
  const reference = Math.min(0.45, Math.max(0.25, d * 0.4));
  const arc = w.s(reference) * 0.72;
  const angled = !other && Math.abs(heading) >= 5;
  const compass = compassAt(w, matCorner);

  // Labels go outside the triangle when there is room: under the bottom leg when the drive goes up, and beyond the upright one.
  const acrossText = `across ${tidy(shares.across)}`;
  const upText = `up ${tidy(shares.up)}`;
  const gapText = other ? `${tidy(missBetween(d, pose.theta - rad(compare ?? 0)))} m apart` : "";
  const clutter: Clutter = {
    width: w.width,
    height: w.height,
    segments: [{ a, b: e }],
    circles: [
      { ...a, r: w.s(0.09) + 4 },
      { ...e, r: other ? 8 : 14 },
    ],
    boxes: other ? [] : [{ x: compass.x + 19, y: compass.y - 17, w: 54, h: 50 }],
  };
  if (!other) clutter.segments?.push({ a, b: w.p(add(from, { x: reference, y: 0 })), faint: true });
  const requests: LabelRequest[] = [];
  const angleText = degrees(heading);
  if (angled) {
    // The angle is named inside its wedge when the wedge has room for it, and otherwise just outside, past the line it is measured from.
    const size = textSize(angleText);
    const mid = pose.theta / 2;
    const side = upward ? 1 : -1;
    const past = pose.theta + side * Math.asin(Math.min(1, 16 / (arc + 16)));
    requests.push({
      key: "angle",
      ...size,
      candidates: [
        { x: a.x + (arc + 14) * Math.cos(mid), y: a.y - (arc + 14) * Math.sin(mid) },
        { x: a.x + arc + 6, y: a.y + side * 13 },
        { x: a.x + (arc + 16) * Math.cos(past), y: a.y - (arc + 16) * Math.sin(past) },
        { x: a.x + (arc + 30) * Math.cos(mid), y: a.y - (arc + 30) * Math.sin(mid) },
      ],
    });
  }
  if (legs) {
    clutter.segments?.push({ a, b: c }, { a: c, b: e });
    // the right-angle mark, tucked inside the corner
    if (big) clutter.circles?.push({ x: c.x - (rightward ? 5 : -5), y: c.y - (upward ? 5 : -5), r: 8 });
    // A leg shorter than the rover is wide is hidden under it, and so is anything written beside it.
    if (Math.abs(shares.across) >= 0.2) {
      const size = textSize(acrossText);
      requests.push({ key: "across", ...size, candidates: besideSegment(a, c, size, { toward: { x: 0, y: upward ? 1 : -1 }, ts: [0.55, 0.75, 1, 0.35], gap: 8 }) });
    }
    if (Math.abs(shares.up) >= 0.12) {
      const size = textSize(upText);
      // With no room beside the upright leg, the label goes past the end of it.
      const beyond = keepInside({ x: e.x, y: e.y + (upward ? -27 : 27) }, size, w);
      requests.push({ key: "up", ...size, candidates: [...besideSegment(c, e, size, { toward: { x: rightward ? 1 : -1, y: 0 }, gap: 8 }), beyond] });
    }
  }
  if (other) {
    const o = w.p(other);
    clutter.segments?.push({ a, b: o, faint: true });
    clutter.circles?.push({ ...o, r: 7 });
    const size = textSize(gapText);
    const span = Math.hypot(e.x - o.x, e.y - o.y);
    // Past the reference drive's end, on the side away from this one; with the two ends together, underneath.
    const away = span < 0.5 ? { x: 0, y: 1 } : { x: (o.x - e.x) / span, y: (o.y - e.y) / span };
    const past = (base: Px, sign: number) => keepInside({ x: base.x + away.x * sign * (14 + size.w / 2), y: base.y + away.y * sign * (10 + size.h) }, size, w);
    requests.push({ key: "gap", ...size, candidates: [past(o, 1), past(e, -1), ...besideSegment(o, e, size, { toward: { x: -1, y: 0 }, gap: 10 })] });
  }
  const places = placeLabels(requests, clutter);

  return (
    <g>
      {/* which way the room's x and y run: every "across" is along x, every "up" along y */}
      {!other && <Compass at={compass} />}
      {legs && d > 0.02 && <path d={`M${a.x} ${a.y}L${c.x} ${c.y}L${e.x} ${e.y}Z`} fill="var(--accent)" opacity={0.13} />}
      {legs && big && <path d={`M${c.x - (rightward ? 10 : -10)} ${c.y}v${upward ? -10 : 10}h${rightward ? 10 : -10}`} fill="none" stroke="var(--ink-2)" strokeWidth={2} strokeLinejoin="round" />}
      {legs && (
        <>
          <Line a={from} b={corner} tone="ink-2" width={4} />
          <Line a={corner} b={end} tone="ink-2" width={4} />
        </>
      )}
      {/* the heading is measured from the room's x direction, counter-clockwise */}
      {!other && <Line a={from} b={add(from, { x: reference, y: 0 })} tone="ink-3" width={2} dashed="1 5" />}
      {angled && <AngleArc at={from} from={0} to={pose.theta} radius={arc} tone="accent" />}
      {other && (
        <>
          <Line a={from} b={other} tone="ink-3" width={3} dashed="1 7" />
          <Dot at={other} r={4.5} tone="ink-3" />
          <Line a={other} b={end} tone="red" width={4} />
        </>
      )}
      <Arrow from={from} to={end} tone="accent" width={4} head={12} />
      <PxLabel at={places.angle} tone="accent">
        {angleText}
      </PxLabel>
      <PxLabel at={places.across}>{acrossText}</PxLabel>
      <PxLabel at={places.up}>{upText}</PxLabel>
      <PxLabel at={places.gap} tone="red">
        {gapText}
      </PxLabel>
    </g>
  );
}

/** Where the compass mark's elbow sits, in pixels: tucked into the mat's near corner. */
function compassAt(w: { x: (wx: number) => number; y: (wy: number) => number }, corner: Vec2): Px {
  return { x: w.x(corner.x) + 20, y: w.y(corner.y) - 18 };
}

/** A small mark printed in the mat's corner: which way the room's x and y run. */
function Compass({ at: o }: { at: Px }) {
  const size = 26;
  return (
    <g aria-hidden>
      <path d={`M${o.x} ${o.y - size}V${o.y}H${o.x + size}`} fill="none" stroke="var(--ink-3)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${o.x + size + 7} ${o.y}l-8 -4.5v9z`} fill="var(--ink-3)" />
      <path d={`M${o.x} ${o.y - size - 7}l-4.5 8h9z`} fill="var(--ink-3)" />
      <text x={o.x + size + 12} y={o.y + 4} className="text-xs font-semibold italic" fill="var(--ink-3)">
        x
      </text>
      <text x={o.x + 8} y={o.y - size - 1} className="text-xs font-semibold italic" fill="var(--ink-3)">
        y
      </text>
    </g>
  );
}

/** One pad, addressed twice: along the room's x and y from the middle of the mat, and ahead and left from the rover. */
function Addresses({ pose, point, address, showRoom, showRover, nose }: { pose: { x: number; y: number; theta: number }; point: Vec2; address: { ahead: number; left: number }; showRoom: boolean; showRover: boolean; nose: boolean }) {
  const w = useWorld();
  const from = { x: pose.x, y: pose.y };
  const foot = add(from, fromAngle(pose.theta, address.ahead));
  const origin = { x: 0, y: 0 };
  const along = { x: point.x, y: 0 };
  const axis = 0.3;
  // In pixels, where y runs down the screen.
  const ahead = { x: Math.cos(pose.theta), y: -Math.sin(pose.theta) };
  const left = { x: -Math.sin(pose.theta), y: -Math.cos(pose.theta) };
  const leftSide = address.left >= 0 ? 1 : -1;
  const aheadSide = address.ahead >= 0 ? 1 : -1;

  const o = w.p(origin);
  const al = w.p(along);
  const pt = w.p(point);
  const fr = w.p(from);
  const ft = w.p(foot);
  const tipX = w.p({ x: axis, y: 0 });
  const tipY = w.p({ x: 0, y: axis });
  // The axis letters are labels like the others, so they step out of the way of whatever is drawn past the arrows.
  const letter = { w: 12, h: 14 };
  const below = point.y >= 0 ? 1 : -1;
  const outward = point.x >= 0 ? -1 : 1;

  const aheadText = `ahead ${tidy(address.ahead)}`;
  const leftText = `left ${tidy(address.left)}`;
  const xText = `x ${tidy(point.x)}`;
  const yText = `y ${tidy(point.y)}`;
  const clutter: Clutter = {
    width: w.width,
    height: w.height,
    segments: [
      { a: o, b: tipX },
      { a: o, b: tipY },
    ],
    circles: [
      { ...fr, r: w.s(0.09) + 5 },
      { ...pt, r: w.s(POINT_R) + 8 },
      { ...o, r: 6 },
    ],
  };
  if (nose) clutter.circles?.push({ x: fr.x + ahead.x * w.s(NOSE), y: fr.y + ahead.y * w.s(NOSE), r: 11 });
  if (showRover) clutter.segments?.push({ a: fr, b: ft }, { a: ft, b: pt });
  if (showRoom) clutter.segments?.push({ a: o, b: al, faint: true }, { a: al, b: pt, faint: true });

  const requests: LabelRequest[] = [
    { key: "letterX", ...letter, candidates: [{ x: tipX.x + 3, y: tipX.y + 14 * below }, { x: tipX.x + 3, y: tipX.y - 14 * below }, { x: tipX.x + 12, y: tipX.y }] },
    { key: "letterY", ...letter, candidates: [{ x: tipY.x + 13 * outward, y: tipY.y + 3 }, { x: tipY.x - 13 * outward, y: tipY.y + 3 }, { x: tipY.x, y: tipY.y - 12 }] },
  ];
  if (showRover && Math.abs(address.ahead) > 0.22) {
    const size = textSize(aheadText);
    requests.push({ key: "ahead", ...size, candidates: besideSegment(fr, ft, size, { toward: { x: -left.x * leftSide, y: -left.y * leftSide }, ts: [0.6, 0.4, 0.8], gap: 8 }) });
  }
  if (showRover && Math.abs(address.left) > 0.16) {
    const size = textSize(leftText);
    requests.push({ key: "left", ...size, candidates: besideSegment(ft, pt, size, { toward: { x: ahead.x * aheadSide, y: ahead.y * aheadSide }, ts: [0.5, 0.3, 0.7], gap: 8 }) });
  }
  if (showRoom && Math.abs(point.x) > 0.45) {
    const size = textSize(xText);
    requests.push({ key: "x", ...size, candidates: besideSegment(o, al, size, { toward: { x: 0, y: point.y >= 0 ? 1 : -1 }, ts: [0.62, 0.8, 0.45], gap: 8 }) });
  }
  if (showRoom && Math.abs(point.y) > 0.16) {
    const size = textSize(yText);
    requests.push({ key: "y", ...size, candidates: besideSegment(al, pt, size, { toward: { x: point.x >= 0 ? 1 : -1, y: 0 }, ts: [0.5, 0.3, 0.7], gap: 8 }) });
  }
  const places = placeLabels(requests, clutter);

  return (
    <g>
      {/* the room's frame: printed on the mat, at its middle */}
      {showRoom && (
        <>
          <Line a={origin} b={along} tone="ink-3" width={3} dashed="1 7" />
          <Line a={along} b={point} tone="ink-3" width={3} dashed="1 7" />
        </>
      )}
      <Arrow from={origin} to={{ x: axis, y: 0 }} tone="ink-2" width={3} head={9} />
      <Arrow from={origin} to={{ x: 0, y: axis }} tone="ink-2" width={3} head={9} />
      <Dot at={origin} r={4} tone="ink-2" />
      <PxLabel at={places.letterX} tone="ink-2" italic>
        x
      </PxLabel>
      <PxLabel at={places.letterY} tone="ink-2" italic>
        y
      </PxLabel>
      {/* the rover's frame: rides on the rover and turns with it */}
      {showRover && (
        <>
          <Line a={from} b={foot} tone="accent" width={3.5} />
          <Line a={foot} b={point} tone="accent" width={3.5} />
        </>
      )}
      <PxLabel at={places.x} tone="ink-2">
        {xText}
      </PxLabel>
      <PxLabel at={places.y} tone="ink-2">
        {yText}
      </PxLabel>
      <PxLabel at={places.ahead} tone="accent">
        {aheadText}
      </PxLabel>
      <PxLabel at={places.left} tone="accent">
        {leftText}
      </PxLabel>
    </g>
  );
}
