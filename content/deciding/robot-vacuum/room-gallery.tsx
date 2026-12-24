"use client";

import { useMemo } from "react";
import { floorGrid } from "@/components/codelab/cover";
import { Drops, StoolSeats } from "@/components/codelab/floor";
import { RoverGlyph, Stage, World, WorldScene, useWorld } from "@/components/stage";
import { type RoverScene, resolveScene, roverParams } from "@/lib/python";
import type { CoverGrid } from "@/lib/sim";

type Room = { scene: string; title: string; caption: string; label: string };

/** Every room is drawn to the same scale: 3.2 × 2.6 m of view holds the largest the generator makes, 3.0 × 2.4 m. */
const VIEW = { x: [-1.6, 1.6], y: [-1.3, 1.3] } as { x: [number, number]; y: [number, number] };

/**
 * The brief's rooms, standing still: walls, boxes, stools, the stairs, the rover on its dock, and a tint on the floor
 * the coverage check counts. `<DriveRoom control="none">` would be the shared way to do this, and it does not draw
 * stairs or stool seats: those belong to the code lab's own picture, so this borrows the lab's pieces.
 *
 *   <RoomGallery rooms={[{ scene: "vacuum-practice", title: "Practice room", caption: "...", label: "..." }]} />
 */
export function RoomGallery({ rooms }: { rooms: Room[] }) {
  return (
    <div className="not-prose grid grid-cols-2 gap-3 sm:gap-5">
      {rooms.map((room) => (
        <StillRoom key={room.scene} {...room} />
      ))}
    </div>
  );
}

function StillRoom({ scene: name, title, caption, label }: Room) {
  const { scene, grid } = useMemo(() => {
    const scene = resolveScene("rover", name) as RoverScene;
    return { scene, grid: floorGrid(scene) };
  }, [name]);
  return (
    <Stage title={title} caption={caption} aspect={3.2 / 2.6} aspectMobile={3.2 / 2.6}>
      <World view={VIEW} grid={false} scaleBar={false} label={label}>
        <WorldScene world={scene.world} />
        <Reachable grid={grid} />
        <Drops world={scene.world} />
        <StoolSeats world={scene.world} />
        <RoverGlyph pose={scene.world.start} params={roverParams(scene)} />
      </World>
    </Stage>
  );
}

/** The floor the rover's centre can get to, as one tinted path: a rectangle for each run of cells along a row. */
function Reachable({ grid }: { grid: CoverGrid }) {
  const w = useWorld();
  const size = w.s(grid.cell);
  let d = "";
  for (let row = 0; row < grid.rows; row++) {
    const top = w.y(grid.minY + (row + 1) * grid.cell);
    let from = -1;
    for (let col = 0; col <= grid.cols; col++) {
      const on = col < grid.cols && grid.reachable[row * grid.cols + col] === 1;
      if (on && from < 0) from = col;
      if (!on && from >= 0) {
        const width = (col - from) * size;
        d += `M${w.x(grid.minX + from * grid.cell).toFixed(1)} ${top.toFixed(1)}h${width.toFixed(1)}v${size.toFixed(1)}h${(-width).toFixed(1)}z`;
        from = -1;
      }
    }
  }
  return <path d={d} fill="var(--accent)" fillOpacity={0.13} shapeRendering="crispEdges" />;
}
