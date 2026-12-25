"use client";

import { useMemo, useState } from "react";
import { ASPECT, CorridorPicture } from "@/components/robot/teach-recorder/picture";
import { RoverGlyph, Stage, useWorld } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { type Way, corridorOf } from "@/lib/learn/corridors";
import { type Route, routePoint } from "@/lib/learn/route";

/** How far apart the points of the drawn line are, m. */
const STEP = 0.02;
/** Straights shorter than this have no room for an arrowhead between their bends, m. */
const ROOM = 0.35;

type Bend = { x: number; y: number; left: boolean; odd: boolean };

/** The middle of every bend, which way it goes, and whether it is the only one that goes that way. */
function bendsOf(route: Route): Bend[] {
  const bends = route.laid.filter((piece) => piece.bend !== 0);
  const lefts = bends.filter((piece) => piece.bend > 0).length;
  return bends.map((piece) => {
    const { x, y } = routePoint(route, piece.s + piece.length / 2);
    const left = piece.bend > 0;
    return { x, y, left, odd: (left ? lefts : bends.length - lefts) === 1 };
  });
}

/** Step 1: the project's corridor from above, its middle line, and which way each bend goes, either way round. */
export function CorridorPlan() {
  const [way, setWay] = useState<Way>("anticlockwise");
  const corridor = corridorOf("corridor-l", way);
  const bends = useMemo(() => bendsOf(corridor.route), [corridor]);
  const lefts = bends.filter((bend) => bend.left).length;
  return (
    <Stage
      title="The L corridor"
      status={{ tone: "ink", text: `${lefts} left, ${bends.length - lefts} right` }}
      aspect={ASPECT.wide}
      aspectMobile={ASPECT.phone}
      controlColumns={1}
      caption="L is a left-hand bend and R a right-hand one. Blue marks the bend that goes against the others."
      controls={
        <div className="flex">
          <Segmented
            aria-label="Which way round"
            value={way}
            onChange={setWay}
            options={[
              { value: "anticlockwise", label: "Anticlockwise" },
              { value: "clockwise", label: "Clockwise" },
            ]}
          />
        </div>
      }
    >
      <CorridorPicture
        corridor={corridor}
        label={`The corridor from above: a loop round an L-shaped courtyard with trees. The rover faces ${way}. That way round it meets ${lefts} left-hand and ${bends.length - lefts} right-hand bends. The bend that goes against the others is in the inner corner of the L.`}
      >
        <MiddleLine route={corridor.route} />
        {bends.map((bend) => (
          <BendMark key={`${bend.x.toFixed(2)} ${bend.y.toFixed(2)}`} bend={bend} />
        ))}
        <RoverGlyph pose={corridor.route.start} />
      </CorridorPicture>
    </Stage>
  );
}

/** The line down the middle, with an arrowhead on every straight that has room for one. */
function MiddleLine({ route }: { route: Route }) {
  const w = useWorld();
  const count = Math.round(route.length / STEP);
  const line = Array.from({ length: count }, (_, i) => routePoint(route, (i / count) * route.length));
  const d = line.map(({ x, y }, i) => `${i === 0 ? "M" : "L"}${w.x(x).toFixed(1)} ${w.y(y).toFixed(1)}`).join("");
  // The rover stands on the first straight, and the chevrons of the start line are just ahead of it.
  const heads = route.laid.filter((piece, i) => piece.bend === 0 && piece.length > ROOM && i > 0).map((piece) => routePoint(route, piece.s + piece.length / 2));
  const size = Math.max(5, w.s(0.04));
  return (
    <g fill="none" stroke="var(--ink-3)" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={`${d}Z`} strokeWidth={3} strokeDasharray="1 8" />
      {heads.map(({ x, y, theta }) => (
        <path key={`${x.toFixed(2)} ${y.toFixed(2)}`} d={`M${-size} ${-size}L0 0L${-size} ${size}`} strokeWidth={3.5} transform={`translate(${w.x(x).toFixed(1)} ${w.y(y).toFixed(1)}) rotate(${((-theta * 180) / Math.PI).toFixed(1)})`} />
      ))}
    </g>
  );
}

/** A disc on a bend with the way it goes. The odd one out is bigger and blue. */
function BendMark({ bend: { x, y, left, odd } }: { bend: Bend }) {
  const w = useWorld();
  const r = Math.max(odd ? 13 : 10, w.s(odd ? 0.085 : 0.062));
  return (
    <g transform={`translate(${w.x(x).toFixed(1)} ${w.y(y).toFixed(1)})`} aria-hidden>
      <circle r={r} fill={odd ? "var(--accent)" : "var(--mat)"} stroke={odd ? "var(--mat)" : "var(--ink-3)"} strokeWidth={2.5} />
      <text textAnchor="middle" dominantBaseline="central" fontSize={r * 1.15} fontWeight={800} fill={odd ? "var(--on-accent)" : "var(--ink)"}>
        {left ? "L" : "R"}
      </text>
    </g>
  );
}
