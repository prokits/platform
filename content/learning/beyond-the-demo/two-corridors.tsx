"use client";

import { CorridorFloor } from "@/components/robot/teach-recorder/courtyard";
import { FloorLine } from "@/components/robot/teach-recorder/picture";
import { Dot, Label, Line, RoverGlyph, Stage, World } from "@/components/stage";
import { BEAM_ANGLES, CorridorDrive, DT, varied } from "@/lib/learn/corridor";
import { corridorOf } from "@/lib/learn/corridors";
import { Driver } from "@/lib/learn/driver";

const LOOP = corridorOf("corridor-loop");
/** World 14 of the test's 20, and a drive in it in which a wheel skids and soon after a reading is lost. */
const WORLD = varied(LOOP, 5013);
const SEED = 315;
const TIME = 1.85;
const SKID_AT = 0.75;
/** The beam whose reading is lost at that moment: 40° to the left. */
const LOST = 3;
const VIEW = { x: [-0.1, 1.06] as [number, number], y: [-0.78, -0.1] as [number, number] };

/** The sample driver, from the corridor's own start to the moment of the picture. */
function drive(changed: boolean) {
  const rover = new CorridorDrive(LOOP, { seed: SEED, variation: changed ? WORLD : null });
  const driver = new Driver(LOOP.route, SEED);
  const trail: number[] = [];
  let skid = rover.rover.pose;
  let seen: number[] = [];
  for (let step = 0; ; step++) {
    const pose = rover.rover.pose;
    if (rover.due) {
      rover.look();
      seen = Array.from(rover.seen ?? []);
      rover.steer(driver.decide(pose));
    }
    trail.push(pose.x, pose.y);
    if (step === Math.round(SKID_AT / DT)) skid = { ...pose };
    if (step >= Math.round(TIME / DT)) return { pose: { ...pose }, trail, seen, skid };
    rover.step();
  }
}

const CLEAN = drive(false);
const CHANGED = drive(true);

/** The corridor the network learned in. */
export function CleanCorridor() {
  return (
    <Stage title="The corridor it learned in" aspect={1.7} aspectMobile={1.7}>
      <World view={VIEW} padding={0} grid={false} scaleBar={false} label="A corner of the corridor from above. The rover has driven in a smooth line along the middle, and its five beams each end at a wall.">
        <CorridorFloor world={LOOP.world} />
        <FloorLine points={CLEAN.trail} tone="green" />
        <Seen of={CLEAN} />
        <RoverGlyph pose={CLEAN.pose} />
      </World>
    </Stage>
  );
}

/** The same corner in one of the varied worlds, at the same moment of the same drive. */
export function VariedCorridor() {
  const { bounds, obstacles } = LOOP.world;
  const block = obstacles[0];
  const [right, bottom] = block.kind === "rect" ? [block.x + block.w / 2, block.y - block.h / 2] : [0, 0];
  return (
    <Stage title="One varied world" aspect={1.7} aspectMobile={1.7}>
      <World view={VIEW} padding={0} grid={false} scaleBar={false} label="The same corner in a varied world. The walls stand up to 2 cm from the dashed lines that mark their old places. The rover's line has a kink where a wheel skidded, and one beam runs straight through a wall because its reading was lost.">
        <CorridorFloor world={WORLD.world} />
        <Line a={{ x: -0.1, y: bounds.minY }} b={{ x: bounds.maxX, y: bounds.minY }} tone="orange" width={2} dashed="5 5" />
        <Line a={{ x: bounds.maxX, y: bounds.minY }} b={{ x: bounds.maxX, y: -0.1 }} tone="orange" width={2} dashed="5 5" />
        <Line a={{ x: -0.1, y: bottom }} b={{ x: right, y: bottom }} tone="orange" width={2} dashed="5 5" />
        <Line a={{ x: right, y: bottom }} b={{ x: right, y: -0.1 }} tone="orange" width={2} dashed="5 5" />
        <FloorLine points={CHANGED.trail} tone="green" />
        <Seen of={CHANGED} lost={LOST} />
        <RoverGlyph pose={CHANGED.pose} />
        <Dot at={CHANGED.skid} r={5} tone="orange" ring />
        <Label at={CHANGED.skid} dy={-18}>
          Skid
        </Label>
      </World>
    </Stage>
  );
}

/** The five beams as long as the scanner said. A lost one says "nothing within 1 m". */
function Seen({ of: { pose, seen }, lost }: { of: ReturnType<typeof drive>; lost?: number }) {
  return (
    <>
      {seen.map((far, i) => {
        const end = { x: pose.x + far * Math.cos(pose.theta + BEAM_ANGLES[i]), y: pose.y + far * Math.sin(pose.theta + BEAM_ANGLES[i]) };
        return (
          <g key={i}>
            <Line a={pose} b={end} tone="cyan" width={i === lost ? 3 : 2} dashed={i === lost ? "7 6" : undefined} opacity={i === lost ? 1 : 0.6} />
            <Dot at={end} r={3.5} tone="cyan" />
          </g>
        );
      })}
    </>
  );
}
