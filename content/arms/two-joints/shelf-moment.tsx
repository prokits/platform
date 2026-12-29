"use client";

import type { CSSProperties } from "react";
import { Items } from "@/components/codelab/floor";
import { Label, Line, RoverGlyph, Stage, World, WorldScene } from "@/components/stage";
import { type RoverScene, resolveScene } from "@/lib/python";
import { DEFAULT_ROVER } from "@/lib/sim";

const SCENE = resolveScene("rover", { base: "plan-flat", shelf: true }) as RoverScene;
const PACKAGE = SCENE.items![0];

/** Where lesson 8.5's last lab (`to-the-shelf`, Realistic 1) leaves the rover at 14.4 s, read from its recording. */
const PARKED = { x: 0.852, y: -0.276, theta: -1.583 };
/** The nearest point of the rover's side, level with the package, and the front of the shelf, m. */
const SIDE = { x: PARKED.x - Math.sqrt(DEFAULT_ROVER.bodyRadius ** 2 - (PACKAGE.y - PARKED.y) ** 2), y: PACKAGE.y };
const SHELF_EDGE = 0.675;
const VIEW = { x: [0.4, 1.06], y: [-0.5, -0.06] } as const;

/** The end of lesson 8.5: the rover beside the bookshelf, and the package 12 cm from its side. */
export function ShelfMoment() {
  return (
    <Stage title="Beside the shelf, at 14.4 s" aspect={0.66 / 0.44} aspectMobile={0.66 / 0.44}>
      <World
        view={{ x: [...VIEW.x], y: [...VIEW.y] }}
        padding={0}
        grid={false}
        scaleBar={false}
        label="Part of the flat from above. The rover stands to the right of the bookshelf. The package is on the shelf, 12 cm from the rover's side."
      >
        <WorldScene world={{ ...SCENE.world, goals: [] }} />
        <RoverGlyph pose={PARKED} />
        <Line a={PACKAGE} b={SIDE} tone="ink" width={2.5} />
        <Line a={{ x: SIDE.x, y: SIDE.y - 0.014 }} b={{ x: SIDE.x, y: SIDE.y + 0.014 }} tone="ink" width={2.5} />
        <Items items={SCENE.items} />
        <Label at={{ x: (SHELF_EDGE + SIDE.x) / 2, y: PACKAGE.y }} dy={-14} tone="ink">
          12 cm
        </Label>
        {/* The shelf is dark on the light page and light on the dark one, so its names take the colour of the page. */}
        <g style={{ "--ink-2": "var(--bg)", "--sunken": "var(--wall)" } as CSSProperties}>
          <Label at={{ x: PACKAGE.x - 0.03, y: PACKAGE.y }} anchor="end">
            Package
          </Label>
          <Label at={{ x: 0.55, y: -0.1 }}>Bookshelf</Label>
        </g>
      </World>
    </Stage>
  );
}
