"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { Disc, Dot, Handle, Label, Line, Readout, Readouts, RoverGlyph, Stage, World, WorldScene, useWorld } from "@/components/stage";
import { type Vec2, fmt } from "@/lib/math/vec";
import { DEFAULT_ROVER, type World as SimWorld } from "@/lib/sim";

/** The flat's table leg and the rover, m. Touching, their middles are this far apart. */
const LEG = 0.025;
const BODY = DEFAULT_ROVER.bodyRadius;
const REACH = LEG + BODY;

/** Each picture is a square of floor with a leg in its middle: the real one on the left, the grown one on the right. */
const HALF = 0.28;
const LEFT: Vec2 = { x: -HALF, y: 0 };
const RIGHT: Vec2 = { x: HALF, y: 0 };
const ROOM: SimWorld = {
  bounds: { minX: -2 * HALF, maxX: 2 * HALF, minY: -HALF, maxY: HALF },
  obstacles: [LEFT, RIGHT].map((leg) => ({ kind: "circle" as const, x: leg.x, y: leg.y, r: LEG })),
  goals: [],
  start: { x: 0, y: 0, theta: 0 },
};
/** How far the rover's middle may go from the leg's, so that its body stays on its own floor, m. */
const ROOMY = HALF - BODY - 0.012;
const START: Vec2 = { x: -0.15, y: -0.11 };

/** The way round the leg, in slices: which of them the rover's side has slid along. */
const SLICES = 48;
const ENOUGH = 0.9;
const NONE: readonly number[] = [];

const clamp = (v: number) => Math.max(-ROOMY, Math.min(ROOMY, v));
const sliceOf = (p: Vec2) => Math.floor(((Math.atan2(p.y, p.x) / (2 * Math.PI) + 1) % 1) * SLICES) % SLICES;
const touches = (p: Vec2) => Math.hypot(p.x, p.y) < REACH + 0.001;

/** The nearest place to `want` where the rover fits: on its floor, and not in the leg. Measured from the leg's middle. */
function fit(want: Vec2): Vec2 {
  const p = { x: clamp(want.x), y: clamp(want.y) };
  const away = Math.hypot(p.x, p.y);
  if (away >= REACH) return p;
  return away < 1e-6 ? { x: -REACH, y: 0 } : { x: (p.x / away) * REACH, y: (p.y / away) * REACH };
}

/** The slices slid along between two places that both touch. A jump across the leg is not a slide. */
function between(from: Vec2, to: Vec2): number[] {
  if (!touches(to)) return [];
  const end = sliceOf(to);
  if (!touches(from)) return [end];
  const turn = ((end - sliceOf(from) + SLICES * 1.5) % SLICES) - SLICES / 2;
  if (Math.abs(turn) > SLICES / 5) return [end];
  return Array.from({ length: Math.abs(turn) + 1 }, (_, i) => (end - Math.sign(turn) * i + SLICES) % SLICES);
}

/** One place, two pictures: the rover beside a table leg, and its middle beside the same leg grown by its radius. */
export function TwoPictures() {
  const [at, setAt] = useState(START);
  const [slid, setSlid] = useState(NONE);
  const gate = useGate({ hint: "Slide the rover all the way round the leg to continue." });
  const round = slid.length >= SLICES * ENOUGH;
  useEffect(() => {
    if (round) gate.pass();
  }, [round, gate]);

  const drag = (point: Vec2) => {
    const next = fit({ x: point.x - LEFT.x, y: point.y - LEFT.y });
    const fresh = between(at, next).filter((slice) => !slid.includes(slice));
    if (fresh.length > 0) setSlid([...slid, ...new Set(fresh)]);
    setAt(next);
  };
  const reset = () => {
    setAt(START);
    setSlid(NONE);
  };

  const touching = touches(at);
  const apart = Math.hypot(at.x, at.y);
  const rover = { x: LEFT.x + at.x, y: LEFT.y + at.y };

  return (
    <Stage
      title="One place, two pictures"
      aspect={2}
      aspectMobile={2}
      status={touching ? { tone: "accent", text: "Touching" } : null}
      onReset={reset}
      readouts={
        <Readouts>
          <Readout label="Between their middles" value={fmt(apart * 100, 1)} unit="cm" />
          <Readout label="Side of rover to leg" value={fmt(Math.max(0, apart - REACH) * 100, 1)} unit="cm" />
        </Readouts>
      }
    >
      <World
        view={{ x: [-2 * HALF, 2 * HALF], y: [-HALF, HALF] }}
        padding={8}
        grid={false}
        scaleBar={false}
        label={`Two pictures of the same place, from above. On the left the rover, 18 cm across, stands beside a table leg 5 cm across. On the right the rover is only a point, and the leg has grown by 9 cm all round. The rover's middle is ${fmt(apart * 100, 1)} cm from the middle of the leg${touching ? ", and its side touches it" : ""}.`}
      >
        <WorldScene world={ROOM} noBounds grid={false} />
        <Grown at={RIGHT} />
        <Line a={{ x: 0, y: -HALF }} b={{ x: 0, y: HALF }} tone="ink-4" width={2} />
        <g style={{ "--sunken": "var(--mat)" } as CSSProperties}>
          <Label at={{ x: LEFT.x, y: HALF }} dy={16}>
            The rover and the leg
          </Label>
          <Label at={{ x: RIGHT.x, y: HALF }} dy={16}>
            A point and a grown leg
          </Label>
        </g>
        <RoverGlyph pose={{ ...rover, theta: Math.PI / 2 }} opacity={0.9} />
        <Slid slices={slid} at={LEFT} />
        <Dot at={{ x: RIGHT.x + at.x, y: RIGHT.y + at.y }} r={7} tone="accent" />
        <Handle at={rover} onDrag={drag} label="The rover's middle" r={7} hint />
      </World>
    </Stage>
  );
}

/** What growing the leg by the rover's radius adds to it, in the light grey of a grown cell. */
function Grown({ at }: { at: Vec2 }) {
  const w = useWorld();
  return (
    <>
      <circle cx={w.x(at.x)} cy={w.y(at.y)} r={w.s(REACH)} fill="var(--cell-grown)" />
      <Disc at={at} radius={REACH} tone="ink-3" width={1.5} />
    </>
  );
}

/** Where the rover's middle has been while its side slid along the leg. */
function Slid({ slices, at }: { slices: readonly number[]; at: Vec2 }) {
  const w = useWorld();
  const r = w.s(REACH);
  const point = (slice: number) => {
    const a = (slice / SLICES) * 2 * Math.PI;
    return `${(w.x(at.x) + r * Math.cos(a)).toFixed(1)} ${(w.y(at.y) - r * Math.sin(a)).toFixed(1)}`;
  };
  const d = slices.map((slice) => `M${point(slice)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 ${point(slice + 1)}`).join("");
  return <path d={d} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" />;
}
