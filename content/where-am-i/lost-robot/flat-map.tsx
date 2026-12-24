"use client";

import { Label, Stage, World, WorldScene } from "@/components/stage";
import { type RoverScene, resolveScene } from "@/lib/python";

const SCENE = resolveScene("rover", "lost-flat") as RoverScene;

/** Where each name goes, m: beside its thing, so that it covers none of it. */
const NAMES: { name: string; x: number; y: number }[] = [
  { name: "Table", x: -0.45, y: 0.62 },
  { name: "Pillar", x: -0.2, y: -0.74 },
  { name: "Cabinet", x: -0.74, y: -0.65 },
  { name: "Bookshelf", x: 0.55, y: 0.6 },
];

/** The project's map: the lab's own room standing still, with its furniture named and no rover in it. */
export function FlatMap() {
  return (
    <Stage title="The flat" caption="2.6 × 2.2 m, seen from above." aspect={2.8 / 2.4} aspectMobile={2.8 / 2.4}>
      <World view={{ x: [-1.4, 1.4], y: [-1.2, 1.2] }} grid={false} scaleBar={false} label="The flat from above, 2.6 by 2.2 m. A bookshelf stands out from the bottom wall and cuts off a bay on the right, with the dock in it. A cabinet stands by the left wall, a table with four thin legs at the top, and a pillar near the bottom.">
        <WorldScene world={SCENE.world} />
        {NAMES.map(({ name, x, y }) => (
          <Label key={name} at={{ x, y }}>
            {name}
          </Label>
        ))}
      </World>
    </Stage>
  );
}
