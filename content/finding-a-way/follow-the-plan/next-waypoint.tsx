"use client";

import { useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { Arrow, Disc, Dot, Handle, Label, Readout, Readouts, RoverGlyph, Stage, World, WorldScene } from "@/components/stage";
import { grow, mapFromWorld, search, toCell, toXY } from "@/components/robot/grid-search/model";
import { GridLayer, RouteLine } from "@/components/robot/grid-search/picture";
import { type RoverScene, resolveScene } from "@/lib/python";
import { type Vec2, fmt } from "@/lib/math/vec";
import { DEFAULT_ROVER } from "@/lib/sim";

const SCENE = resolveScene("rover", "plan-flat") as RoverScene;
const MAP = grow(mapFromWorld(SCENE.world, 0.1), 1);
const START = SCENE.world.start;
const DOCK = SCENE.world.goals![0];
const LOOKAHEAD = 0.15;

/** The route the learner's program plans on the grown map: 43 steps, from the rover's cell to the dock's. */
const ROUTE = search(MAP, toCell(MAP, START.x, START.y), toCell(MAP, DOCK.x, DOCK.y), { algorithm: "astar" }).route!;
const WAYPOINTS = ROUTE.map((cell) => toXY(MAP, cell));

/** The part of the flat on show: the table and the route's first corner. */
const VIEW = { x: [-1.3, 0.4], y: [0.02, 1.1] } as const;
/** The rover stays where its aim is still in the picture. */
const FLOOR = { x: [-1.18, 0.08], y: [0.14, 0.98] } as const;
/** The waypoint in the route's first corner. The step opens once the aim is well past it. */
const CORNER = 6;

const clamp = (v: number, [low, high]: readonly [number, number]) => Math.max(low, Math.min(high, v));
const away = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** The rule of `follow`: from the waypoint beside the rover, move on until one is at least the lookahead away. */
function aimFrom(at: Vec2): number {
  let i = 0;
  for (let k = 1; k < WAYPOINTS.length; k++) if (away(at, WAYPOINTS[k]) < away(at, WAYPOINTS[i]) - 1e-9) i = k;
  while (i < WAYPOINTS.length - 1 && away(at, WAYPOINTS[i]) < LOOKAHEAD) i++;
  return i;
}

/** The start of the planned route, a rover to drag along it, and the waypoint the rover aims at from there. */
export function NextWaypoint() {
  const [at, setAt] = useState<Vec2>({ x: START.x, y: START.y });
  const [turned, setTurned] = useState(false);
  const gate = useGate({ hint: "Take the rover round the first corner to continue." });
  useEffect(() => {
    if (turned) gate.pass();
  }, [turned, gate]);

  const drag = (to: Vec2) => {
    const next = { x: clamp(to.x, FLOOR.x), y: clamp(to.y, FLOOR.y) };
    setAt(next);
    if (aimFrom(next) >= CORNER + 5) setTurned(true);
  };

  const i = aimFrom(at);
  const aim = WAYPOINTS[i];
  const gap = away(at, aim);
  const theta = Math.atan2(aim.y - at.y, aim.x - at.x);
  /** A place on the way from the rover's middle to its aim, m from the middle. */
  const toward = (d: number): Vec2 => ({ x: at.x + d * Math.cos(theta), y: at.y + d * Math.sin(theta) });

  return (
    <Stage
      title="The start of the route"
      aspect={1.7 / 1.08}
      aspectMobile={1.7 / 1.08}
      onReset={() => setAt({ x: START.x, y: START.y })}
      readouts={
        <Readouts>
          <Readout label="Aims at cell" value={`(${ROUTE[i][0]}, ${ROUTE[i][1]})`} />
          <Readout label="Distance to it" value={fmt(gap * 100, 0)} unit="cm" />
        </Readouts>
      }
    >
      <World
        view={{ x: [...VIEW.x], y: [...VIEW.y] }}
        padding={0}
        grid={false}
        scaleBar={false}
        label={`The top-left part of the flat from above, with the grown map shaded over it. The planned route runs down past the table, then right, with a dot on every waypoint. A circle of 15 cm goes round the rover's middle. The rover aims at the first waypoint outside it, in cell (${ROUTE[i][0]}, ${ROUTE[i][1]}), ${fmt(gap * 100, 0)} cm away.`}
      >
        <WorldScene world={SCENE.world} grid={false} />
        <GridLayer map={MAP} shade />
        <RouteLine points={WAYPOINTS} />
        {WAYPOINTS.map((point, k) => (
          <g key={k}>
            <Dot at={point} r={5} tone="ink" />
            <Dot at={point} r={3.5} tone="yellow" />
          </g>
        ))}
        <Disc at={at} radius={LOOKAHEAD} tone="accent" fill="soft" fillOpacity={0.45} width={2} dashed />
        <RoverGlyph pose={{ ...at, theta }} />
        <Arrow from={toward(DEFAULT_ROVER.bodyRadius)} to={toward(gap - 0.022)} tone="orange" width={3} head={8} />
        <Dot at={aim} r={9} ring tone="ink" />
        <Dot at={aim} r={5.5} tone="yellow" />
        <Label at={aim} dx={25} dy={16}>
          Aim
        </Label>
        <Handle at={at} onDrag={drag} label="The rover" r={7} step={0.05} hint />
      </World>
    </Stage>
  );
}
