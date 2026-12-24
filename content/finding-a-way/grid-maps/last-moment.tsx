"use client";

import { Label, Line, Path, RoverGlyph, Stage, World, WorldScene } from "@/components/stage";
import { type RoverScene, resolveScene } from "@/lib/python";

const SCENE = resolveScene("rover", "lost-flat") as RoverScene;

/**
 * The end of lesson 7.6's last lab (`lost-robot-dock`, Lost 3), read from its recording: where the rover was every half
 * second from 60 s, when it turns to the dock, until it stops sliding along the bookshelf.
 */
const WAY: [x: number, y: number][] = [
  [-0.822, 0.123], [-0.735, 0.011], [-0.598, -0.051], [-0.459, -0.108], [-0.321, -0.166], [-0.184, -0.226], [-0.045, -0.286],
  [0.094, -0.345], [0.232, -0.404], [0.335, -0.454], [0.334, -0.543], [0.333, -0.638], [0.332, -0.697], [0.332, -0.722], [0.335, -0.749],
];
const END = { x: 0.335, y: -0.749, theta: 0.043 };
const DOCK = SCENE.world.goals![0];

/** Where 7.6 left the rover: against the bookshelf, facing a dock it cannot reach. */
export function LastMoment() {
  return (
    <Stage title="The flat, at the end of lesson 7.6" status={{ tone: "red", text: "Contact" }} aspect={2.8 / 2.4} aspectMobile={2.8 / 2.4}>
      <World
        view={{ x: [-1.4, 1.4], y: [-1.2, 1.2] }}
        grid={false}
        scaleBar={false}
        label="The flat from above. The rover came from the left wall in a straight line toward the dock, met the left side of the bookshelf, slid down along it and stopped there. The dock is 59 cm further on, in the bay on the other side of the bookshelf."
      >
        <WorldScene world={SCENE.world} />
        <Path points={WAY.map(([x, y]) => ({ x, y }))} tone="accent" width={3} opacity={0.45} />
        <Line a={{ x: END.x, y: END.y }} b={{ x: DOCK.x - DOCK.r, y: DOCK.y }} tone="ink-4" width={2.5} dashed />
        <RoverGlyph pose={END} />
        <Label at={{ x: 0.8, y: -0.75 }} dy={16}>
          59 cm
        </Label>
        <Label at={{ x: 0.55, y: 0.6 }}>Bookshelf</Label>
      </World>
    </Stage>
  );
}
