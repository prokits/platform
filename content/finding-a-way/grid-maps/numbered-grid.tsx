"use client";

import { Box, Disc, Dot, Label, Line, Stage, World, WorldScene } from "@/components/stage";
import { mapFromWorld, toCell, toXY } from "@/components/robot/grid-search/model";
import { GridLayer } from "@/components/robot/grid-search/picture";
import { type RoverScene, resolveScene } from "@/lib/python";

const SCENE = resolveScene("rover", "plan-flat") as RoverScene;
const MAP = mapFromWorld(SCENE.world, 0.1);
/** The room with nothing on the floor but its furniture: this picture is about places, not about the dock. */
const ROOM = { ...SCENE.world, goals: [] };
const CUP = { x: 0.38, y: -0.47 };
const CORNER = { x: MAP.left, y: MAP.top };

const fifths = (count: number) => Array.from({ length: Math.ceil(count / 5) }, (_, i) => i * 5);

/** The flat's grid with its corner, its numbering and one cup: how far across and how far down the cup is. */
export function NumberedGrid() {
  return (
    <Stage title="The flat in 10 cm cells" aspect={2.6 / 2.2} aspectMobile={2.6 / 2.2}>
      <World
        view={{ x: [-1.3, 1.3], y: [-1.1, 1.1] }}
        padding={{ top: 34, right: 16, bottom: 18, left: 36 }}
        grid={false}
        scaleBar={false}
        label="The flat from above with a grid of 26 columns and 22 rows over it. Every fifth column is numbered along the top, from 0 at the left, and every fifth row down the left side, from 0 at the top. The top-left corner is at (-1.30, 1.10). A cup stands at (0.38, -0.47), beside the bookshelf. One line runs to it from the left edge and one from the top edge, and its cell is outlined."
      >
        <WorldScene world={ROOM} grid={false} />
        <GridLayer map={MAP} shade />
        <Box center={toXY(MAP, toCell(MAP, CUP.x, CUP.y))} w={MAP.cell} h={MAP.cell} tone="accent" width={2.5} fill="soft" radius={2} />
        <Line a={{ x: MAP.left, y: CUP.y }} b={CUP} width={2} />
        <Line a={{ x: CUP.x, y: MAP.top }} b={CUP} width={2} />
        <Disc at={CUP} radius={0.03} fill="pink" />
        <Dot at={CORNER} r={5} ring />
        {fifths(MAP.cols).map((col) => (
          <Label key={`c${col}`} at={{ x: MAP.left + (col + 0.5) * MAP.cell, y: MAP.top }} dy={-19}>
            {col}
          </Label>
        ))}
        {fifths(MAP.count).map((row) => (
          <Label key={`r${row}`} at={{ x: MAP.left, y: MAP.top - (row + 0.5) * MAP.cell }} dx={-20}>
            {row}
          </Label>
        ))}
        <Label at={CORNER} dx={46} dy={15}>
          (−1.30, 1.10)
        </Label>
        <Label at={{ x: -0.55, y: CUP.y }} dy={-12}>
          x − LEFT
        </Label>
        <Label at={{ x: CUP.x, y: 0.3 }} dx={-32}>
          TOP − y
        </Label>
        <Label at={CUP} dx={-22} dy={18}>
          Cup
        </Label>
      </World>
    </Stage>
  );
}
